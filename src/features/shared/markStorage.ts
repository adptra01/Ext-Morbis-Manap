/**
 * markStorage — penyimpanan lokal generik untuk mark M-KLAIM tambahan
 * (labor, radiologi, batal-berobat, readmisi, pulang-sendiri, anamnesa,
 * billing). Satu implementasi dipakai semua mark, dibedakan oleh `mark`
 * (slug) — bukan satu file storage per mark.
 */
import { RECONCILE_GRACE_MS } from './preOpStorage.js';

export interface MarkItem {
  idVisit: string;
  markedAt: number;
  fromCentral?: boolean;
}

export type MarkMap = Record<string, MarkItem>;

const TTL_MS = 30 * 24 * 60 * 60 * 1000;
/**
 * Tombstone unmark TIDAK lagi 30 detik. Dulu setelah 30 dtk mark pusat boleh
 * menang lagi sehingga mark "hidup sendiri" bila POST unmark belum sampai
 * (offline / PC mati). Sekarang tombstone bertahan sampai ada bukti dari
 * server: ACK unmark, atau refresh pusat yang sukses menunjukkan mark sudah
 * tidak ada DAN antrean sudah kosong (lihat reconcileTombstones / applyCentral).
 */
const TOMBSTONE_MS = TTL_MS;

const key = (mark: string): string => 'morbis_mark_' + mark + '_markers';

interface Store {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
}

function store(): Store | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
}

// Tombstone unmark HARUS persist: kalau cuma di-memory, reload/30 detik
// membuat central mark (masih true) menang lagi → mark "hidup" sendiri.
const UNMARK_KEY = (mark: string): string => 'morbis_mark_' + mark + '_unmarks';
const memoryUnmarks: Record<string, Record<string, number>> = {};

function unmarkStore(): Pick<Storage, 'getItem' | 'setItem'> | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

function loadUnmarks(mark: string): Record<string, number> {
  const ls = unmarkStore();
  let obj: Record<string, number> = {};
  if (ls) {
    try {
      const raw = ls.getItem(UNMARK_KEY(mark));
      if (raw) obj = JSON.parse(raw) as Record<string, number>;
    } catch {
      /* abaikan */
    }
  } else {
    obj = memoryUnmarks[mark] ?? {};
  }
  // JSON 'null'/array/skalar (data lama/rusak) → anggap kosong; tanpa guard
  // ini Object.entries melempar & resolveMark ikut gagal.
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) obj = {};
  const out: Record<string, number> = {};
  for (const [id, at] of Object.entries(obj)) {
    if (typeof at === 'number' && Date.now() - at < TOMBSTONE_MS) out[id] = at;
  }
  return out;
}

function saveUnmarks(mark: string, all: Record<string, number>): void {
  const ls = unmarkStore();
  if (ls) {
    try {
      ls.setItem(UNMARK_KEY(mark), JSON.stringify(all));
    } catch {
      /* kuota */
    }
  } else {
    memoryUnmarks[mark] = all;
  }
}

export function markUnmarked(mark: string, idVisit: string): void {
  const all = loadUnmarks(mark);
  all[idVisit] = Date.now();
  saveUnmarks(mark, all);
}
export function clearUnmark(mark: string, idVisit: string): void {
  const all = loadUnmarks(mark);
  delete all[idVisit];
  saveUnmarks(mark, all);
}
export function readUnmarks(mark: string): Record<string, number> {
  return loadUnmarks(mark);
}

/**
 * Penentu status mark: lokal menang, tombstone unmark menutup pusat basi.
 * `unmarks` opsional: siklus scan meneruskan map yang dibaca SEKALI per
 * scan (default tetap readUnmarks() untuk pemanggil lain).
 */
export function resolveMark(
  mark: string,
  idVisit: string,
  localHas: boolean,
  centralHas: boolean | null,
  now = Date.now(),
  unmarks?: Record<string, number>,
): boolean {
  if (localHas) return true;
  const at = (unmarks ?? readUnmarks(mark))[idVisit];
  if (at !== undefined && now - at < TOMBSTONE_MS) return false;
  if (centralHas === null) return false;
  return centralHas;
}

export function loadMarkMap(mark: string, s: Store | null = store(), now = Date.now()): MarkMap {
  try {
    const raw = s?.getItem(key(mark));
    if (!raw) return {};
    const obj = JSON.parse(raw) as Record<string, Partial<MarkItem>>;
    const out: MarkMap = {};
    for (const [id, v] of Object.entries(obj)) {
      if (v && typeof v.markedAt === 'number' && now - v.markedAt < TTL_MS) {
        out[id] = { idVisit: id, markedAt: v.markedAt, fromCentral: !!v.fromCentral };
      }
    }
    return out;
  } catch {
    return {};
  }
}

export function saveMarkMap(mark: string, map: MarkMap, s: Store | null = store()): void {
  try {
    const clean: Record<string, MarkItem> = {};
    for (const [id, v] of Object.entries(map)) {
      clean[id] = { idVisit: id, markedAt: v.markedAt, fromCentral: !!v.fromCentral };
    }
    s?.setItem(key(mark), JSON.stringify(clean));
  } catch {
    /* storage penuh */
  }
}

export function setMark(
  mark: string,
  idVisit: string,
  s: Store | null = store(),
  now = Date.now(),
  fromCentral = false,
): void {
  const map = loadMarkMap(mark, s, now);
  const existing = map[idVisit];
  // Mark hasil klik user TIDAK boleh "diturunkan" jadi cerminan pusat —
  // kalau diturunkan, rekonsiliasi berikutnya bisa menghapus mark milik
  // user hanya karena PC lain belum melihatnya.
  if (fromCentral && existing && !existing.fromCentral) return;
  // Cerminan yang sudah ada tidak di-refresh markedAt-nya: umur entry
  // dipakai tenggang rekonsiliasi (mark basi harus bisa kedaluwarsa).
  if (fromCentral && existing) return;
  map[idVisit] = { idVisit, markedAt: now, fromCentral };
  saveMarkMap(mark, map, s);
}

export interface BulkMarkOptions {
  store?: Store | null;
  now?: number;
  fromCentral?: boolean;
}

/**
 * Set banyak mark dengan SATU load + SATU save (menghindari Θ(N²) JSON.parse/
 * stringify bila dipanggil per id). Semantik per id IDENTIK `setMark`:
 * cerminan pusat tidak menimpa/merefresh entry yang sudah ada; mark user
 * menimpa entry lama. Mengembalikan jumlah entry yang benar-benar ditulis.
 */
export function setMarks(mark: string, ids: Iterable<string>, opts: BulkMarkOptions = {}): number {
  // Semantik store null sama seperti setMark: eksplisit null = tanpa storage
  // (no-op), BUKAN fallback ke store() default.
  const s = opts.store !== undefined ? opts.store : store();
  if (!s) return 0;
  const now = opts.now ?? Date.now();
  const fromCentral = opts.fromCentral ?? false;
  const map = loadMarkMap(mark, s, now);
  let changed = 0;
  for (const idVisit of ids) {
    if (typeof idVisit !== 'string' || !idVisit) continue;
    const existing = map[idVisit];
    if (fromCentral && existing) continue; // dua guard setMark lama jadi satu
    map[idVisit] = { idVisit, markedAt: now, fromCentral };
    changed++;
  }
  if (changed > 0) saveMarkMap(mark, map, s);
  return changed;
}

export function removeMark(mark: string, idVisit: string, s: Store | null = store()): void {
  // Baca mentah (tanpa TTL purge): unmark harus menghapus entri apa pun,
  // termasuk yang sudah lewat TTL.
  const map: MarkMap = {};
  try {
    const raw = s?.getItem(key(mark));
    if (raw) {
      const obj = JSON.parse(raw) as Record<string, Partial<MarkItem>>;
      for (const [id, v] of Object.entries(obj)) {
        if (v && typeof v.markedAt === 'number') {
          map[id] = { idVisit: id, markedAt: v.markedAt, fromCentral: !!v.fromCentral };
        }
      }
    }
  } catch {
    /* abaikan */
  }
  if (idVisit in map) {
    delete map[idVisit];
    saveMarkMap(mark, map, s);
  }
  markUnmarked(mark, idVisit);
}

export function collectStaleMark(
  map: MarkMap,
  centralHas: (id: string) => boolean,
  now = Date.now(),
): string[] {
  return Object.values(map)
    .filter((v) => v.fromCentral && !centralHas(v.idVisit) && now - v.markedAt > RECONCILE_GRACE_MS)
    .map((v) => v.idVisit);
}

export function forgetMarkCentral(
  mark: string,
  idVisit: string,
  s: Store | null = store(),
): boolean {
  const map = loadMarkMap(mark, s);
  if (!map[idVisit]?.fromCentral) return false;
  delete map[idVisit];
  saveMarkMap(mark, map, s);
  return true;
}

/**
 * Lupakan mark lokal TANPA antre unmark. Dipakai rekonsiliasi: mark itu
 * sudah tidak ada di pusat (PC lain meng-unmark) atau memang basi, jadi
 * tidak ada yang perlu dikirim. Berbeda dari `removeMark` yang menulis
 * tombstone + antrean.
 */
export function forgetMark(mark: string, idVisit: string, s: Store | null = store()): boolean {
  const map = loadMarkMap(mark, s);
  if (!(idVisit in map)) return false;
  delete map[idVisit];
  saveMarkMap(mark, map, s);
  return true;
}

/**
 * Buang banyak mark dengan SATU load + SATU save. Semantik per id IDENTIK
 * `forgetMark` lama — terverifikasi dari kode lama: forgetMark TIDAK
 * menyentuh tombstone unmark (itu `clearUnmark`, dan `removeMark` yang
 * MENULIS tombstone), jadi bulk ini juga tidak mengubah unmarks sama sekali.
 * Mengembalikan jumlah entry yang benar-benar dibuang.
 */
export function forgetMarks(
  mark: string,
  ids: Iterable<string>,
  s: Store | null = store(),
): number {
  const map = loadMarkMap(mark, s);
  let removed = 0;
  for (const idVisit of ids) {
    if (typeof idVisit !== 'string' || !idVisit) continue;
    if (!(idVisit in map)) continue;
    delete map[idVisit];
    removed++;
  }
  if (removed > 0) saveMarkMap(mark, map, s);
  return removed;
}

/**
 * Id lokal yang harus dibuang karena tidak ada di pusat DAN tidak punya
 * antrean kirim. Dua sumber:
 * - entry `fromCentral` (dulu ditarik dari pusat) → PC lain meng-unmark;
 * - entry klik user yang sudah lewat tenggang & sudah terkirim (ACK) →
 *   berarti PC lain meng-unmark setelah itu; tanpa ini unmark lintas-PC
 *   tidak pernah sampai ke PC ini.
 * Entry yang masih punya antrean (termasuk saat offline) SELALU aman.
 */
export function collectAbsentMarks(
  map: MarkMap,
  centralHas: (id: string) => boolean,
  hasPending: (id: string) => boolean,
  now = Date.now(),
  graceMs = RECONCILE_GRACE_MS,
): string[] {
  const out: string[] = [];
  for (const [id, item] of Object.entries(map)) {
    if (!item) continue;
    if (centralHas(id)) continue;
    if (hasPending(id)) continue;
    if (now - item.markedAt < graceMs) continue; // baru dibuat — beri kesempatan
    out.push(id);
  }
  return out;
}

/**
 * Buang tombstone yang sudah tidak relevan: mark TIDAK ada di pusat dan
 * TIDAK ada di antrean. Tanpa ini tombstone unmark bertahan 30 hari dan
 * menutupi mark baru yang sah dari PC lain.
 * Mengembalikan jumlah yang dibuang.
 */
export function reconcileTombstones(
  mark: string,
  centralHas: (id: string) => boolean,
  hasPending: (id: string) => boolean,
): number {
  const unmarks = loadUnmarks(mark);
  let removed = 0;
  for (const id of Object.keys(unmarks)) {
    if (centralHas(id) || hasPending(id)) continue;
    delete unmarks[id];
    removed++;
  }
  if (removed > 0) saveUnmarks(mark, unmarks);
  return removed;
}
