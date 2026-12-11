/**
 * farmasiPrintMark — label mark farmasi (PRB / ITER 1X / ITER 2X) untuk
 * dokumen cetak yang digenerate Ext (Cetak Resep Asli & Telaah Resep).
 *
 * Kontrak data (Unit U1 `farmasiMarks`): mark disimpan via helper generik
 * `markStorage` dengan slug 'farmasi-prb' | 'farmasi-iter1' | 'farmasi-iter2'
 * dan id = ID_RESEP (string). Helper ini hanya MEMBACA mapping secara
 * sinkron (loadMarkMap) — tidak menulis storage dan tidak menyentuh central.
 *
 * Aturan pilih bila satu resep ter-mark di lebih dari satu slug: entri dengan
 * `markedAt` (field waktu pada MarkItem) terbaru menang. Bila waktu sama /
 * tidak tersedia / tidak valid, tie-break prioritas tetap
 * prb > iter1 > iter2 — urutan FARMASI_MARK_SLUGS di bawah adalah urutan
 * prioritas itu (indeks terkecil = prioritas tertinggi).
 */
import { loadMarkMap } from './markStorage.js';
import type { MarkMap } from './markStorage.js';

export const FARMASI_MARK_SLUGS = ['farmasi-prb', 'farmasi-iter1', 'farmasi-iter2'] as const;

export type FarmasiMarkSlug = (typeof FARMASI_MARK_SLUGS)[number];

export const FARMASI_MARK_LABELS: Record<FarmasiMarkSlug, string> = {
  'farmasi-prb': 'PRB',
  'farmasi-iter1': 'ITER 1X',
  'farmasi-iter2': 'ITER 2X',
};

/** Satu hit mark: slug yang memuat resep + waktu mark bila diketahui. */
export interface FarmasiMarkHit {
  slug: FarmasiMarkSlug;
  markedAt?: number;
}

const hitTime = (h: FarmasiMarkHit): number =>
  typeof h.markedAt === 'number' && Number.isFinite(h.markedAt) ? h.markedAt : -Infinity;

/**
 * Logika murni (tanpa storage): pilih label dari daftar hit.
 * Terbaru menang; seri / waktu tak tersedia → prioritas prb > iter1 > iter2.
 */
export function pickFarmasiMarkLabel(hits: readonly FarmasiMarkHit[]): string {
  let best: FarmasiMarkHit | null = null;
  for (const hit of hits) {
    if (!(FARMASI_MARK_SLUGS as readonly string[]).includes(hit.slug)) continue;
    if (!best) {
      best = hit;
      continue;
    }
    const t = hitTime(hit);
    const bt = hitTime(best);
    if (t > bt) {
      best = hit;
    } else if (
      t === bt &&
      FARMASI_MARK_SLUGS.indexOf(hit.slug) < FARMASI_MARK_SLUGS.indexOf(best.slug)
    ) {
      best = hit;
    }
  }
  return best ? FARMASI_MARK_LABELS[best.slug] : '';
}

/**
 * Logika murni dari map yang sudah dimuat: kembalikan label terpilih untuk
 * `resepId`, atau '' bila tidak ada slug yang memuat id tersebut.
 * (TTL/purge entri basi adalah urusan loadMarkMap, bukan fungsi ini.)
 */
export function resolveFarmasiMarkLabelFromMaps(
  resepId: string,
  maps: Partial<Record<FarmasiMarkSlug, MarkMap>>,
): string {
  const id = resepId.trim();
  if (!id) return '';
  const hits: FarmasiMarkHit[] = [];
  for (const slug of FARMASI_MARK_SLUGS) {
    const item = maps[slug]?.[id];
    if (item) hits.push({ slug, markedAt: item.markedAt });
  }
  return pickFarmasiMarkLabel(hits);
}

/**
 * Baca ketiga slug dari storage (sinkron, default localStorage) lalu pilih
 * label untuk `resepId`. `s` diteruskan ke loadMarkMap — hanya untuk test
 * dengan storage palsu; pemanggil produksi mengabaikannya.
 */
export function resolveFarmasiMarkLabel(
  resepId: string,
  s?: Parameters<typeof loadMarkMap>[1],
): string {
  const id = resepId.trim();
  if (!id) return '';
  const maps: Partial<Record<FarmasiMarkSlug, MarkMap>> = {};
  for (const slug of FARMASI_MARK_SLUGS) {
    maps[slug] = loadMarkMap(slug, s);
  }
  return resolveFarmasiMarkLabelFromMaps(id, maps);
}

/**
 * HTML badge/line mark untuk dokumen cetak yang digenerate Ext.
 * '' bila label kosong — pemanggil menyisipkannya begitu saja sehingga
 * tanpa mark output identik seperti sebelumnya (tanpa elemen kosong).
 * Inline styling aman-cetak: teks tebal merah terbaca di kertas, dengan
 * !important agar tidak kalah dari CSS cetak halaman (`.halaman *`).
 */
export function farmasiMarkPrintHtml(label: string): string {
  const text = label.trim();
  if (!text) return '';
  const safe = text.replace(
    /[&<>"']/g,
    (c) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string,
  );
  return (
    '<div class="ext-farmasi-mark" style="' +
    'font-weight:800;color:#b91c1c;border:1.5px solid #b91c1c;background:#fff;' +
    'text-align:center;font-size:15px!important;line-height:1.3;letter-spacing:.08em;' +
    'padding:3px 8px;margin:0 0 6px;-webkit-print-color-adjust:exact;print-color-adjust:exact' +
    '">' +
    safe +
    '</div>'
  );
}
