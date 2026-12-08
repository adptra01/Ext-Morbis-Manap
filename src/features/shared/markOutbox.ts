/**
 * markOutbox — antrean tulis mark M-KLAIM yang TAHAN mati/offline.
 *
 * Masalah yang diselesaikan: dulu toggle mark memakai POST fire-and-forget.
 * Kalau jaringan putus / PC dimatikan / tab ditutup sebelum response, mark
 * tidak pernah sampai ke pusat — dan tidak ada yang mencoba lagi. Sekarang
 * setiap klik ditulis ke `chrome.storage.local` (bukan localStorage halaman)
 * sehingga service worker bisa mengirim ulang TANPA tab M-KLAIM dibuka,
 * termasuk setelah browser/PC hidup lagi.
 *
 * Aturan:
 * - Satu key per (mark, id_visit) → beberapa tab tidak saling menimpa.
 * - Intent terbaru menang: mark→unmark→mark saat offline hanya menyisakan
 *   satu intent final (tidak menumpuk).
 * - Gagal jaringan/5xx → backoff 5s…2j, TIDAK PERNAH dibuang otomatis.
 * - Gagal permanen (400/422 = payload ditolak server) → `failed`, berhenti
 *   otomatis dan tampil di UI; user bisa kirim ulang / buang manual.
 */

export interface MarkOutboxInfo {
  norm?: string | null;
  nama?: string | null;
  noReg?: string | null;
  user?: string | null;
  visitDatetime?: string | null;
  poli?: string | null;
}

export interface MarkOutboxEntry {
  mark: string;
  idVisit: string;
  marked: boolean;
  info: MarkOutboxInfo;
  /** Waktu intent terakhir dibuat. */
  at: number;
  /** Jumlah percobaan kirim yang gagal (bukan jumlah klik). */
  tries: number;
  /** Jangan kirim sebelum waktu ini (epoch ms). */
  nextAt: number;
  lastStatus: number | null;
  lastError?: string;
  /** true = server menolak permanen (mis. 422); berhenti sampai user kirim ulang. */
  failed: boolean;
}

export type OutboxState = 'pending' | 'failed';

/** Batas data yang disimpan: payload identitas minimal. */
export interface OutboxArea {
  get(keys: string | string[] | null): Promise<Record<string, unknown>>;
  set(items: Record<string, unknown>): Promise<void>;
  remove(keys: string | string[]): Promise<void>;
}

export const OUTBOX_PREFIX = 'morbis_outbox_';
const MAX_BACKOFF_MS = 2 * 60 * 60 * 1000;

/** Jeda percobaan berikutnya, berurutan (indeks = tries-1). */
export const OUTBOX_BACKOFF_MS: readonly number[] = [
  5000,
  15000,
  60000,
  300000,
  900000,
  1800000,
  3600000,
  MAX_BACKOFF_MS,
];

export function outboxKey(mark: string, idVisit: string): string {
  return OUTBOX_PREFIX + mark + '_' + idVisit;
}

export function backoffMs(tries: number): number {
  const i = Math.max(0, Math.min(Math.trunc(tries) - 1, OUTBOX_BACKOFF_MS.length - 1));
  return OUTBOX_BACKOFF_MS[i] ?? MAX_BACKOFF_MS;
}

/** 400/422 = payload ditolak; mengulang tidak akan menolong. */
export function isPermanentStatus(status: number): boolean {
  return status === 400 || status === 422;
}

/** Hanya field non-kosong — server mempertahankan field yang tidak dikirim. */
function cleanInfo(info: MarkOutboxInfo): MarkOutboxInfo {
  const out: MarkOutboxInfo = {};
  for (const key of ['norm', 'nama', 'noReg', 'user', 'visitDatetime', 'poli'] as const) {
    const v = info[key];
    if (typeof v === 'string' && v.trim() !== '') out[key] = v.trim();
  }
  return out;
}

export function parseOutboxEntry(raw: unknown): MarkOutboxEntry | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  if (typeof o.mark !== 'string' || typeof o.idVisit !== 'string' || !o.mark || !o.idVisit) {
    return null;
  }
  if (typeof o.marked !== 'boolean') return null;
  return {
    mark: o.mark,
    idVisit: o.idVisit,
    marked: o.marked,
    info: (o.info && typeof o.info === 'object' ? o.info : {}) as MarkOutboxInfo,
    at: typeof o.at === 'number' ? o.at : 0,
    tries: typeof o.tries === 'number' ? o.tries : 0,
    nextAt: typeof o.nextAt === 'number' ? o.nextAt : 0,
    lastStatus: typeof o.lastStatus === 'number' ? o.lastStatus : null,
    lastError: typeof o.lastError === 'string' ? o.lastError : undefined,
    failed: o.failed === true,
  };
}

/* ── Adapter storage ── */

let memoryStore: Map<string, unknown> | null = null;

/** Adapter in-memory untuk unit test / lingkungan tanpa chrome.storage. */
export function memoryOutboxArea(): OutboxArea {
  if (!memoryStore) memoryStore = new Map();
  const store = memoryStore;
  return {
    async get(keys) {
      const out: Record<string, unknown> = {};
      if (keys === null) {
        for (const [k, v] of store) out[k] = v;
        return out;
      }
      for (const k of Array.isArray(keys) ? keys : [keys]) {
        if (store.has(k)) out[k] = store.get(k);
      }
      return out;
    },
    async set(items) {
      for (const [k, v] of Object.entries(items)) store.set(k, v);
    },
    async remove(keys) {
      for (const k of Array.isArray(keys) ? keys : [keys]) store.delete(k);
    },
  };
}

/** Reset store memory (unit test). */
export function resetMemoryOutbox(): void {
  memoryStore = null;
}

function chromeArea(): OutboxArea | null {
  try {
    const local = globalThis.chrome?.storage?.local;
    if (!local) return null;
    return {
      get: (keys) =>
        local.get(keys as string | string[] | null) as Promise<Record<string, unknown>>,
      set: (items) => local.set(items) as Promise<void>,
      remove: (keys) => local.remove(keys as string | string[]) as Promise<void>,
    };
  } catch {
    return null;
  }
}

export function defaultOutboxArea(): OutboxArea {
  return chromeArea() ?? memoryOutboxArea();
}

/* ── Operasi antrean ── */

/**
 * Serialisasi read-modify-write di konteks JS ini (satu tab/SW). Klik ganda
 * cepat bisa membuat dua `enqueue` membaca nilai lama bersamaan lalu saling
 * menimpa dengan urutan acak — rantai ini menjaga intent terakhir menang.
 * (Lintas konteks ditangani `ackIfUnchanged` saat SW meng-ACK.)
 */
let opChain: Promise<unknown> = Promise.resolve();
function serialized<T>(fn: () => Promise<T>): Promise<T> {
  const next = opChain.then(fn, fn);
  opChain = next.catch(() => undefined);
  return next;
}

export function enqueue(
  mark: string,
  idVisit: string,
  marked: boolean,
  info: MarkOutboxInfo = {},
  area: OutboxArea = defaultOutboxArea(),
  now = Date.now(),
): Promise<MarkOutboxEntry> {
  return serialized(async () => {
    const key = outboxKey(mark, idVisit);
    const raw = await area.get(key);
    const existing = parseOutboxEntry(raw[key]);
    const entry: MarkOutboxEntry = {
      mark,
      idVisit,
      marked,
      // Identitas lama dipertahankan bila klik berikutnya tidak membawa info
      // (mis. klik dari halaman lain yang kolomnya tak lengkap).
      info: { ...(existing?.info ?? {}), ...cleanInfo(info) },
      at: now,
      // Intent baru = kesempatan baru: reset backoff agar langsung dicoba.
      tries: 0,
      nextAt: now,
      lastStatus: null,
      lastError: undefined,
      failed: false,
    };
    await area.set({ [key]: entry });
    return entry;
  });
}

export async function readEntry(
  mark: string,
  idVisit: string,
  area: OutboxArea = defaultOutboxArea(),
): Promise<MarkOutboxEntry | null> {
  const key = outboxKey(mark, idVisit);
  const raw = await area.get(key);
  return parseOutboxEntry(raw[key]);
}

export async function listAll(area: OutboxArea = defaultOutboxArea()): Promise<MarkOutboxEntry[]> {
  const all = await area.get(null);
  const out: MarkOutboxEntry[] = [];
  for (const [k, v] of Object.entries(all)) {
    if (!k.startsWith(OUTBOX_PREFIX)) continue;
    const e = parseOutboxEntry(v);
    if (e) out.push(e);
  }
  return out.sort((a, b) => a.at - b.at);
}

export function isDue(entry: MarkOutboxEntry, now = Date.now()): boolean {
  return !entry.failed && entry.nextAt <= now;
}

export async function listDue(
  now = Date.now(),
  area: OutboxArea = defaultOutboxArea(),
): Promise<MarkOutboxEntry[]> {
  return (await listAll(area)).filter((e) => isDue(e, now));
}

export async function ack(
  mark: string,
  idVisit: string,
  area: OutboxArea = defaultOutboxArea(),
): Promise<void> {
  await serialized(() => area.remove(outboxKey(mark, idVisit)));
}

/**
 * ACK hanya bila intent belum berubah sejak dikirim. Tanpa ini, klik user
 * yang terjadi saat POST masih berjalan bisa terhapus oleh ACK respons lama.
 * Mengembalikan true bila entry benar-benar dibuang.
 */
export function ackIfUnchanged(
  sent: MarkOutboxEntry,
  area: OutboxArea = defaultOutboxArea(),
): Promise<boolean> {
  return serialized(async () => {
    const key = outboxKey(sent.mark, sent.idVisit);
    const raw = await area.get(key);
    const current = parseOutboxEntry(raw[key]);
    if (!current) return false;
    if (current.at !== sent.at || current.marked !== sent.marked) return false;
    await area.remove(key);
    return true;
  });
}

/** Catat kegagalan; permanen (400/422) → failed, selain itu retry berjadwal. */
export function fail(
  mark: string,
  idVisit: string,
  status: number | null,
  error?: string,
  area: OutboxArea = defaultOutboxArea(),
  now = Date.now(),
): Promise<MarkOutboxEntry | null> {
  return serialized(async () => {
    const key = outboxKey(mark, idVisit);
    const raw = await area.get(key);
    const e = parseOutboxEntry(raw[key]);
    if (!e) return null;
    const tries = e.tries + 1;
    const permanent = status !== null && isPermanentStatus(status);
    const next: MarkOutboxEntry = {
      ...e,
      tries,
      lastStatus: status,
      lastError: error,
      failed: permanent,
      nextAt: permanent ? Number.MAX_SAFE_INTEGER : now + backoffMs(tries),
    };
    await area.set({ [key]: next });
    return next;
  });
}

/** Buang manual entry yang gagal permanen (keputusan user). */
export async function discard(
  mark: string,
  idVisit: string,
  area: OutboxArea = defaultOutboxArea(),
): Promise<void> {
  await ack(mark, idVisit, area);
}

/**
 * Kirim ulang sekarang: reset backoff/semua status gagal (termasuk failed
 * permanen) untuk satu mark atau seluruh antrean. Intent tidak diubah.
 */
export function retryAll(
  mark?: string,
  area: OutboxArea = defaultOutboxArea(),
  now = Date.now(),
): Promise<number> {
  return serialized(async () => {
    const entries = (await listAll(area)).filter((e) => !mark || e.mark === mark);
    let n = 0;
    for (const e of entries) {
      if (!e.failed && e.nextAt <= now) continue; // sudah akan dicoba
      await area.set({
        [outboxKey(e.mark, e.idVisit)]: {
          ...e,
          tries: 0,
          failed: false,
          lastStatus: null,
          lastError: undefined,
          nextAt: now,
        },
      });
      n++;
    }
    return n;
  });
}

/** Status per id_visit untuk satu jenis mark (dipakai chip/popover). */
export async function statesByMark(
  mark: string,
  area: OutboxArea = defaultOutboxArea(),
): Promise<Record<string, OutboxState>> {
  const out: Record<string, OutboxState> = {};
  for (const e of await listAll(area)) {
    if (e.mark !== mark) continue;
    out[e.idVisit] = e.failed ? 'failed' : 'pending';
  }
  return out;
}

export async function pendingIds(
  mark: string,
  area: OutboxArea = defaultOutboxArea(),
): Promise<Set<string>> {
  const set = new Set<string>();
  for (const e of await listAll(area)) {
    if (e.mark === mark && !e.failed) set.add(e.idVisit);
  }
  return set;
}

export async function countPending(area: OutboxArea = defaultOutboxArea()): Promise<number> {
  return (await listAll(area)).filter((e) => !e.failed).length;
}

/**
 * Bersihkan entry milik mark yang sudah tidak dikenal (slug lama) — TIDAK
 * membuang entry valid walau sangat tua: syarat user "jangan hilang sampai
 * terkirim". Hanya slug yang tidak ada di daftar yang dibuang.
 */
export async function pruneUnknownMarks(
  knownMarks: readonly string[],
  area: OutboxArea = defaultOutboxArea(),
): Promise<number> {
  const known = new Set(knownMarks);
  let removed = 0;
  for (const e of await listAll(area)) {
    if (known.has(e.mark)) continue;
    await ack(e.mark, e.idVisit, area);
    removed++;
  }
  return removed;
}

/** Dengar perubahan antrean (chrome.storage.onChanged). Kembalikan unsubscribe. */
export function subscribeOutbox(cb: () => void): () => void {
  try {
    const ev = globalThis.chrome?.storage?.onChanged;
    if (!ev) return () => void 0;
    const handler = (
      changes: Record<string, chrome.storage.StorageChange>,
      areaName: string,
    ): void => {
      if (areaName !== 'local') return;
      if (Object.keys(changes).some((k) => k.startsWith(OUTBOX_PREFIX))) cb();
    };
    ev.addListener(handler);
    return () => ev.removeListener(handler);
  } catch {
    return () => void 0;
  }
}
