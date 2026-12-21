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
  /** Waktu kegagalan terakhir diterapkan (epoch ms) — umur entry failed untuk
   *  pruning dihitung dari sini, bukan dari `at`, supaya entry lama yang
   *  baru saja gagal lagi tidak langsung terbuang. Absen pada entry lama. */
  failedAt?: number;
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
    failedAt: typeof o.failedAt === 'number' ? o.failedAt : undefined,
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
  cachedDefaultArea = null;
  listCache.clear();
  cacheInvalidatorBound = false;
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

let cachedDefaultArea: OutboxArea | null = null;

/**
 * Wrapper default tunggal: identitas stabil ini yang dipakai cache daftar
 * entry di bawah (wrapper chrome.storage.local yang sama dibungkus ulang
 * tidak mengubah semantik apa pun).
 */
export function defaultOutboxArea(): OutboxArea {
  if (!cachedDefaultArea) cachedDefaultArea = chromeArea() ?? memoryOutboxArea();
  return cachedDefaultArea;
}

/* ── Cache daftar entry (menghindari get(null) + parse penuh per panggilan) ──
 * Batas keamanan yang disengaja:
 * - hanya untuk area yang sama (identifikasi objek);
 * - diinvalidasi setiap mutasi lewat modul ini (enqueue/ack/fail/retry/…)
 *   dan oleh chrome.storage.onChanged (context lain, mis. SW, yang menulis);
 * - TTL singkat 1 dtk sebagai jaring pengaman bila invalidasi tak sampai.
 * statesByMark/pendingIds/listDue dalam satu siklus beruntun (mis.
 * applyCentral) jadi cukup membaca storage sekali. */
const LIST_CACHE_TTL_MS = 1000;
const listCache = new Map<OutboxArea, { at: number; entries: MarkOutboxEntry[] }>();

function invalidateListCache(area?: OutboxArea): void {
  if (area) listCache.delete(area);
  else listCache.clear();
}

let cacheInvalidatorBound = false;
function bindCacheInvalidator(): void {
  if (cacheInvalidatorBound) return;
  cacheInvalidatorBound = true;
  try {
    const ev = globalThis.chrome?.storage?.onChanged;
    ev?.addListener((changes, areaName) => {
      if (areaName !== 'local') return;
      if (Object.keys(changes).some((k) => k.startsWith(OUTBOX_PREFIX))) listCache.clear();
    });
  } catch {
    /* tanpa chrome.storage — TTL singkat yang menjaga */
  }
}

function cloneEntries(entries: MarkOutboxEntry[]): MarkOutboxEntry[] {
  return entries.map((e) => ({ ...e, info: { ...e.info } }));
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
    invalidateListCache(area);
    return entry;
  });
}

/**
 * Perbarui info identitas entry yang MASIH ada TANPA menyentuh intent.
 * Dipakai setelah enqueue langsung: info pasien menyusul di latar, sehingga
 * `at`/`marked`/`tries`/`nextAt`/`failed`/`failedAt`/`lastStatus` harus tetap
 * agar `ackIfUnchanged`/`failIfUnchanged` untuk POST yang sedang berjalan
 * tidak menolak responsnya. Entry yang sudah ter-ACK/dibuang → false.
 */
export function updateInfo(
  mark: string,
  idVisit: string,
  info: MarkOutboxInfo = {},
  area: OutboxArea = defaultOutboxArea(),
): Promise<boolean> {
  return serialized(async () => {
    const key = outboxKey(mark, idVisit);
    const raw = await area.get(key);
    const entry = parseOutboxEntry(raw[key]);
    if (!entry) return false;
    // Field lama dipertahankan bila info baru kosong (cleanInfo membuang kosong).
    const merged: MarkOutboxEntry = {
      ...entry,
      info: { ...entry.info, ...cleanInfo(info) },
    };
    await area.set({ [key]: merged });
    invalidateListCache(area);
    return true;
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
  const hit = listCache.get(area);
  if (hit && Date.now() - hit.at < LIST_CACHE_TTL_MS) return cloneEntries(hit.entries);
  bindCacheInvalidator();
  const all = await area.get(null);
  const out: MarkOutboxEntry[] = [];
  for (const [k, v] of Object.entries(all)) {
    if (!k.startsWith(OUTBOX_PREFIX)) continue;
    const e = parseOutboxEntry(v);
    if (e) out.push(e);
  }
  out.sort((a, b) => a.at - b.at);
  listCache.set(area, { at: Date.now(), entries: out });
  return cloneEntries(out);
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
  await serialized(async () => {
    await area.remove(outboxKey(mark, idVisit));
    invalidateListCache(area);
  });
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
    invalidateListCache(area);
    return true;
  });
}

/** Terapkan satu kegagalan ke entry (murni — dipakai fail & failIfUnchanged). */
function applyFail(
  e: MarkOutboxEntry,
  status: number | null,
  error: string | undefined,
  now: number,
): MarkOutboxEntry {
  const tries = e.tries + 1;
  const permanent = status !== null && isPermanentStatus(status);
  return {
    ...e,
    tries,
    lastStatus: status,
    lastError: error,
    failed: permanent,
    failedAt: now,
    nextAt: permanent ? Number.MAX_SAFE_INTEGER : now + backoffMs(tries),
  };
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
    const next = applyFail(e, status, error, now);
    await area.set({ [key]: next });
    invalidateListCache(area);
    return next;
  });
}

/**
 * Catat kegagalan HANYA bila intent belum berubah sejak dikirim — cerminan
 * `ackIfUnchanged`. Tanpa ini, kegagalan respons lama bisa menandai intent
 * BARU (klik saat POST berjalan) sebagai failed/backoff. Bila intent sudah
 * berubah, kegagalan lama diabaikan (null) dan intent baru tetap apa adanya
 * (enqueue sudah menjadwalkannya untuk dicoba pada flush berikutnya).
 */
export function failIfUnchanged(
  sent: MarkOutboxEntry,
  status: number | null,
  error?: string,
  area: OutboxArea = defaultOutboxArea(),
  now = Date.now(),
): Promise<MarkOutboxEntry | null> {
  return serialized(async () => {
    const key = outboxKey(sent.mark, sent.idVisit);
    const raw = await area.get(key);
    const current = parseOutboxEntry(raw[key]);
    if (!current) return null;
    if (current.at !== sent.at || current.marked !== sent.marked) return null;
    const next = applyFail(current, status, error, now);
    await area.set({ [key]: next });
    invalidateListCache(area);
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
 * Buang entry HANYA bila masih berstatus failed. Dipakai jalur forget/
 * rekonsiliasi: entry pending (intent baru yang mungkin baru saja dibuat
 * user) tidak pernah ikut terhapus.
 */
export function discardIfFailed(
  mark: string,
  idVisit: string,
  area: OutboxArea = defaultOutboxArea(),
): Promise<boolean> {
  return serialized(async () => {
    const key = outboxKey(mark, idVisit);
    const raw = await area.get(key);
    const e = parseOutboxEntry(raw[key]);
    if (!e?.failed) return false;
    await area.remove(key);
    invalidateListCache(area);
    return true;
  });
}

export const FAILED_ENTRY_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * Housekeeping: buang entry FAILED yang umurnya melewati batas wajar.
 * Umur dihitung dari `failedAt` (gagal terakhir) bila ada — entry lama yang
 * baru gagal lagi tidak langsung terbuang — dengan fallback `at` untuk
 * entry lama tanpa failedAt. Entry pending tidak pernah disentuh.
 * Mengembalikan jumlah yang dibuang.
 */
export function pruneExpiredFailed(
  now = Date.now(),
  area: OutboxArea = defaultOutboxArea(),
  maxAgeMs = FAILED_ENTRY_MAX_AGE_MS,
): Promise<number> {
  return serialized(async () => {
    const entries = await listAll(area);
    let removed = 0;
    for (const e of entries) {
      const ageBase = typeof e.failedAt === 'number' ? e.failedAt : e.at;
      if (!e.failed || now - ageBase <= maxAgeMs) continue;
      await area.remove(outboxKey(e.mark, e.idVisit));
      removed++;
    }
    if (removed > 0) invalidateListCache(area);
    return removed;
  });
}

/** Entry yang siap dikirim ulang sekarang (intent tidak diubah). */
function resetForRetry(e: MarkOutboxEntry, now: number): MarkOutboxEntry {
  return {
    ...e,
    tries: 0,
    failed: false,
    failedAt: undefined,
    lastStatus: null,
    lastError: undefined,
    nextAt: now,
  };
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
      await area.set({ [outboxKey(e.mark, e.idVisit)]: resetForRetry(e, now) });
      n++;
    }
    if (n > 0) invalidateListCache(area);
    return n;
  });
}

/**
 * Kirim ulang SATU entry (mis. chip failed yang diklik user) — tanpa
 * menyentuh antrean lain. Mengembalikan true bila entry ditemukan & direset.
 */
export function retryOne(
  mark: string,
  idVisit: string,
  area: OutboxArea = defaultOutboxArea(),
  now = Date.now(),
): Promise<boolean> {
  return serialized(async () => {
    const key = outboxKey(mark, idVisit);
    const raw = await area.get(key);
    const e = parseOutboxEntry(raw[key]);
    if (!e) return false;
    await area.set({ [key]: resetForRetry(e, now) });
    invalidateListCache(area);
    return true;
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

export async function countPending(
  area: OutboxArea = defaultOutboxArea(),
  filter?: (e: MarkOutboxEntry) => boolean,
): Promise<number> {
  return (await listAll(area)).filter((e) => !e.failed && (!filter || filter(e))).length;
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
