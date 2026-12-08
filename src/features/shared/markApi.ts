/**
 * markApi — klien HTTP generik untuk mark M-KLAIM tambahan. Endpoint
 * memakai slug mark: /api/casemix/mark/{mark}/{toggle|list|export}.
 *
 * Penulisan (toggle) TIDAK lagi fire-and-forget di sini: klik user masuk
 * ke antrean durable `markOutbox`, lalu service worker mengirimnya dengan
 * retry sampai server menjawab 2xx. Modul ini hanya menyediakan bentuk
 * request + pembacaan.
 */
import { getJson, normalizeIds, type CentralPreOpMark } from './casemixApi.js';

export type CentralMark = CentralPreOpMark;

export interface MarkInfo {
  norm?: string;
  nama?: string;
  noReg?: string;
  user?: string;
  visitDatetime?: string;
  poli?: string;
}

const base = (mark: string): string => '/api/casemix/mark/' + encodeURIComponent(mark);

/** Path + body toggle — dipakai service worker (pengirim antrean). */
export function markToggleRequest(
  mark: string,
  idVisit: string,
  marked: boolean,
  info: MarkInfo = {},
): { path: string; body: Record<string, unknown> } {
  return {
    path: base(mark) + '/toggle',
    body: {
      id_visit: idVisit,
      marked,
      norm: info.norm ?? null,
      nama: info.nama ?? null,
      no_reg: info.noReg ?? null,
      user: info.user ?? null,
      visit_datetime: info.visitDatetime ?? null,
      poli: info.poli ?? null,
    },
  };
}

/** Path discovery semua mark N hari terakhir (tanpa perlu tahu id). */
export function markRecentPath(mark: string, daysBack = 30, now = new Date()): string {
  const start = new Date(now.getTime() - Math.max(1, daysBack) * 86400000);
  const fmt = (d: Date): string =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  return (
    base(mark) +
    '/export?tanggalAwal=' +
    encodeURIComponent(fmt(start)) +
    '&tanggalAkhir=' +
    encodeURIComponent(fmt(now))
  );
}

export async function fetchMarkBatch(
  mark: string,
  ids: string[],
): Promise<Record<string, CentralMark> | null> {
  const q = normalizeIds(ids).join(',');
  if (!q) return {};
  const res = await getJson<{ ok?: boolean; marks?: Record<string, CentralMark> }>(
    base(mark) + '/list?ids=' + encodeURIComponent(q),
  );
  if (res === null) return null; // jaringan gagal — bedakan dari "konfirmasi kosong"
  if (res.ok === false) return null;
  return res.marks ?? {};
}

/**
 * Semua mark rentang N hari terakhir — discovery tanda PC lain.
 * Bentuk respons server: `{ ok, data: [{ id_visit, ... }] }`
 * (bukan `marks` seperti endpoint list; versi lama salah baca sehingga
 * discovery tidak pernah berfungsi).
 */
export async function fetchMarkRecent(
  mark: string,
  daysBack = 30,
): Promise<Record<string, CentralMark> | null> {
  const res = await getJson<{
    ok?: boolean;
    data?: Array<CentralMark & { id_visit?: string }>;
  }>(markRecentPath(mark, daysBack));
  if (res === null) return null;
  if (res.ok === false || !Array.isArray(res.data)) return {};
  const out: Record<string, CentralMark> = {};
  for (const row of res.data) {
    const id = String(row?.id_visit ?? '').trim();
    if (id) out[id] = row;
  }
  return out;
}

/** Id saja (tanpa PII) untuk cache prefetch service worker. */
export async function fetchMarkRecentIds(mark: string, daysBack = 30): Promise<string[] | null> {
  const marks = await fetchMarkRecent(mark, daysBack);
  return marks === null ? null : Object.keys(marks);
}
