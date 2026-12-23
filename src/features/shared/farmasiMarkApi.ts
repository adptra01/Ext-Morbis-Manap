/**
 * farmasiMarkApi — klien mark farmasi (resep) ke DB pusat Reports SIMRS.
 *
 * Kontrak dengan markOutbox/markOutboxFlush:
 * - Slug mark farmasi: 'farmasi-prb' | 'farmasi-iter1' | 'farmasi-iter2' |
 *   'farmasi-umum' | 'farmasi-preop' | 'farmasi-postop' | 'farmasi-test'.
 * - id entry outbox = resep_id.
 * - Bentuk request toggle SAMA dengan markToggleRequest di markApi.ts
 *   (`{ path, body }` sinkron) supaya flush cukup memilih endpoint tanpa
 *   mengubah klasifikasi ACK/failed/backoff.
 *
 * Base URL & transport TIDAK di-resolve di sini: path relatif dikirim lewat
 * getJson/postCentralStatus milik casemixApi, jadi override localStorage
 * 'ext-farmasi-app-base', fallback dev.rsudkotajambi.id/rs, allowlist host,
 * timeout, dan kill-switch HTTPS berlaku persis sama dengan mark casemix.
 */
import { getJson } from './casemixApi.js';

// Urutan = prioritas tie-break label cetak bila markedAt sama: PRB tertinggi,
// TEST terendah. Server (FarmasiMark::JENIS) memakai urutan yang sama.
export const FARMASI_MARK_SLUGS = [
  'farmasi-prb',
  'farmasi-iter1',
  'farmasi-iter2',
  'farmasi-umum',
  'farmasi-preop',
  'farmasi-postop',
  'farmasi-test',
] as const;

export type FarmasiMarkSlug = (typeof FARMASI_MARK_SLUGS)[number];

/**
 * Label tampil per slug — rumah tunggal konstanta farmasi di Ext. Modul lain
 * (farmasiMarks, farmasiPrintMark) IMPORT dari sini; jangan definisikan ulang
 * literal slug/label di tempat lain. Urutan kunci mengikuti FARMASI_MARK_SLUGS.
 */
export const FARMASI_MARK_LABELS: Record<FarmasiMarkSlug, string> = {
  'farmasi-prb': 'PRB',
  'farmasi-iter1': 'ITER 1X',
  'farmasi-iter2': 'ITER 2X',
  'farmasi-umum': 'UMUM',
  'farmasi-preop': 'PRE-OP',
  'farmasi-postop': 'POST OP',
  'farmasi-test': 'TEST',
};

export type FarmasiMarkAction = 'toggle' | 'list' | 'export';

/** Identitas opsional yang dikirim bersama toggle (null = tidak menimpa pusat). */
export interface FarmasiMarkInfo {
  norm?: string | null;
  nama?: string | null;
  user?: string | null;
}

/** Respons list pusat (mirror casemix): `{ ok, marks: { <resep_id>: {...} } }`. */
export interface FarmasiMarkListResponse {
  ok?: boolean;
  marks?: Record<string, unknown> | null;
}

/** Satu hit mark pusat: hanya waktu mark yang dipakai halaman cetak. */
export interface FarmasiMarkCentralHit {
  markedAt?: number;
}

/** Peta slug → id resep → hit pusat (hasil fetch multi-id). */
export type FarmasiMarkCentralMap = Partial<
  Record<FarmasiMarkSlug, Record<string, FarmasiMarkCentralHit>>
>;

export function isFarmasiMarkSlug(slug: string): slug is FarmasiMarkSlug {
  return (FARMASI_MARK_SLUGS as readonly string[]).includes(slug);
}

/** Path relatif; base reports di-resolve casemixApi saat request dikirim. */
export function farmasiMarkPath(slug: string, action: FarmasiMarkAction): string {
  return '/api/farmasi/mark/' + encodeURIComponent(slug) + '/' + action;
}

export function farmasiMarkListPath(slug: string, resepId: string): string {
  return farmasiMarkPath(slug, 'list') + '?ids=' + encodeURIComponent(resepId);
}

/** Path list banyak id (satu query `ids=id1,id2,...`; server membatasi 500). */
export function farmasiMarkListPathMany(slug: string, ids: readonly string[]): string {
  return farmasiMarkPath(slug, 'list') + '?ids=' + encodeURIComponent(ids.join(','));
}

export function farmasiMarkExportPath(
  slug: string,
  tanggalAwal: string,
  tanggalAkhir: string,
): string {
  return (
    farmasiMarkPath(slug, 'export') +
    '?tanggalAwal=' +
    encodeURIComponent(tanggalAwal) +
    '&tanggalAkhir=' +
    encodeURIComponent(tanggalAkhir)
  );
}

/**
 * Murni: satu resep dianggap bertanda untuk satu slug bila respons sukses
 * dan resep_id ada di `marks`. Respons gagal/null → false (tidak throw).
 */
export function hasFarmasiMark(res: FarmasiMarkListResponse | null, resepId: string): boolean {
  const id = String(resepId ?? '').trim();
  if (!id || !res || res.ok === false) return false;
  const marks = res.marks;
  if (!marks || typeof marks !== 'object') return false;
  return Object.prototype.hasOwnProperty.call(marks, id);
}

/**
 * Status mark semua jenis farmasi untuk SATU resep (dipanggil saat halaman
 * resep dibuka) → `{ <slug>: true }` hanya untuk yang bertanda.
 *
 * Kontrak offline (samakan dengan fetchMarkBatch casemix di markApi.ts):
 * `Promise<Record<string, boolean> | null>` — Record (boleh `{}` = tidak ada
 * yang bertanda) HANYA bila semua slug berhasil dimuat (getJson non-null dan
 * `ok !== false`). Bila ADA slug yang gagal (getJson null / `ok === false` /
 * throw) atau resepId kosong → `null` (= offline / tidak tahu): pemanggil
 * WAJIB memperlakukannya sebagai "belum fetched" — jangan menandai fetched,
 * jangan menghapus mark lokal. Tidak pernah throw.
 */
export async function fetchFarmasiMarkBatch(
  resepId: string,
): Promise<Record<string, boolean> | null> {
  const id = String(resepId ?? '').trim();
  if (!id) return null;
  const results = await Promise.all(
    FARMASI_MARK_SLUGS.map(async (slug) => {
      let res: FarmasiMarkListResponse | null;
      try {
        res = await getJson<FarmasiMarkListResponse>(farmasiMarkListPath(slug, id));
      } catch {
        res = null; // defensif: getJson saat ini tak throw, tapi kontrak null tetap dijaga
      }
      const loaded = res !== null && res.ok !== false;
      return [slug, loaded, loaded && hasFarmasiMark(res, id)] as const;
    }),
  );
  if (results.some(([, loaded]) => !loaded)) return null;
  const out: Record<string, boolean> = {};
  for (const [slug, , marked] of results) if (marked) out[slug] = true;
  return out;
}

/** Batas id per request list multi-id (server lebih longgar: 500). */
const FARMASI_MARK_LIST_MAX = 100;

/** `marked_at` server "Y-m-d H:i:s" → epoch ms; invalid/non-object → undefined. */
function parseCentralMarkedAt(value: unknown): number | undefined {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined;
  const raw = (value as { marked_at?: unknown }).marked_at;
  if (typeof raw !== 'string') return undefined;
  const text = raw.trim();
  if (!text) return undefined;
  // Date.parse tidak wajib menerima pemisah spasi (non-ISO) — ganti ke 'T'.
  const t = Date.parse(text.includes(' ') ? text.replace(' ', 'T') : text);
  return Number.isFinite(t) ? t : undefined;
}

/**
 * Mark pusat untuk BANYAK resep sekaligus (dipakai halaman cetak yang hanya
 * punya id, bukan state mark lokal). Satu request per slug (paralel).
 *
 * Kontrak offline sama dengan fetchFarmasiMarkBatch: map HANYA dikembalikan
 * bila semua slug berhasil dimuat; ADA slug gagal → null. Id dinormalisasi
 * (trim, unique) dan dikirim per potongan maks 100 id (chunk berurutan per
 * slug); kosong → null tanpa request. Tidak pernah throw.
 */
export async function fetchFarmasiMarkMapForIds(
  ids: readonly string[],
  fetcher: typeof fetch = fetch,
): Promise<FarmasiMarkCentralMap | null> {
  const list = [...new Set(ids.map((id) => String(id ?? '').trim()).filter(Boolean))];
  if (!list.length) return null;
  // Pecah per FARMASI_MARK_LIST_MAX id — JANGAN potong diam-diam: id yang
  // terpotong akan tampak "tidak bertanda" oleh pemanggil (dan cermin
  // lokalnya bisa di-forget oleh resolver cetak).
  const chunks: string[][] = [];
  for (let i = 0; i < list.length; i += FARMASI_MARK_LIST_MAX) {
    chunks.push(list.slice(i, i + FARMASI_MARK_LIST_MAX));
  }

  const results = await Promise.all(
    FARMASI_MARK_SLUGS.map(async (slug) => {
      const merged: Record<string, unknown> = {};
      let loadedAll = true;
      for (const chunk of chunks) {
        let res: FarmasiMarkListResponse | null;
        try {
          res = await getJson<FarmasiMarkListResponse>(
            farmasiMarkListPathMany(slug, chunk),
            fetcher,
          );
        } catch {
          res = null; // defensif: getJson saat ini tak throw, tapi kontrak null tetap dijaga
        }
        if (res === null || res.ok === false) {
          loadedAll = false;
          break;
        }
        if (res.marks && typeof res.marks === 'object' && !Array.isArray(res.marks)) {
          Object.assign(merged, res.marks);
        }
      }
      return [
        slug,
        loadedAll,
        loadedAll ? ({ ok: true, marks: merged } as FarmasiMarkListResponse) : null,
      ] as const;
    }),
  );
  if (results.some(([, loaded]) => !loaded)) return null;

  const out: FarmasiMarkCentralMap = {};
  for (const [slug, , res] of results) {
    const marks = res?.marks;
    if (!marks || typeof marks !== 'object' || Array.isArray(marks)) continue;
    const byId: Record<string, FarmasiMarkCentralHit> = {};
    for (const [id, value] of Object.entries(marks)) {
      // Key yang ADA di marks = hit (samakan dengan hasFarmasiMark/fetchFarmasiMarkBatch);
      // markedAt hanya diisi bila value object non-array dengan marked_at valid.
      const markedAt = parseCentralMarkedAt(value);
      byId[id] = markedAt === undefined ? {} : { markedAt };
    }
    out[slug] = byId;
  }
  return out;
}

/**
 * Path + body toggle farmasi (bentuk sama dengan markToggleRequest casemix:
 * sinkron `{ path, body }`, dikirim markOutboxFlush via postCentralStatus).
 * Server menilai hasil toggle dari status HTTP; `norm`/`nama`/`user`
 * identitas opsional.
 */
export function farmasiMarkToggleRequest(
  slug: string,
  resepId: string,
  marked: boolean,
  info: FarmasiMarkInfo = {},
): { path: string; body: Record<string, unknown> } {
  return {
    path: farmasiMarkPath(slug, 'toggle'),
    body: {
      resep_id: resepId,
      marked,
      norm: info.norm ?? null,
      nama: info.nama ?? null,
      user: info.user ?? null,
    },
  };
}
