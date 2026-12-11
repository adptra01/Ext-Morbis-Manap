/**
 * farmasiMarkApi — klien mark farmasi (resep) ke DB pusat Reports SIMRS.
 *
 * Kontrak dengan markOutbox/markOutboxFlush:
 * - Slug mark farmasi: 'farmasi-prb' | 'farmasi-iter1' | 'farmasi-iter2'.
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

export const FARMASI_MARK_SLUGS = ['farmasi-prb', 'farmasi-iter1', 'farmasi-iter2'] as const;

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
 * Status mark ketiga jenis farmasi untuk SATU resep (dipanggil saat halaman
 * resep dibuka) → `{ <slug>: true }` hanya untuk yang bertanda.
 *
 * Kontrak offline (samakan dengan fetchMarkBatch casemix di markApi.ts):
 * `Promise<Record<string, boolean> | null>` — Record (boleh `{}` = tidak ada
 * yang bertanda) HANYA bila ketiga slug berhasil dimuat (getJson non-null dan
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
