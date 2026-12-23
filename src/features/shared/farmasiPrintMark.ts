/**
 * farmasiPrintMark — label mark farmasi (PRB / ITER 1X / ITER 2X / UMUM / PRE-OP / POST OP / TEST) untuk
 * dokumen cetak yang digenerate Ext (Cetak Resep Asli).
 *
 * Kontrak data (Unit U1 `farmasiMarks`): mark disimpan via helper generik
 * `markStorage` dengan slug bersama (rumah tunggal: `shared/farmasiMarkApi`)
 * dan id = ID_RESEP (string). Pembacaan label sinkron memakai loadMarkMap;
 * `resolveFarmasiMarkLabelForPrint` menambah jalur pusat (multi-id) khusus
 * halaman cetak: lokal dulu, lalu fetch timeout, lalu cermin fromCentral.
 * Badge DOM dipasang lewat installFarmasiMarkPrintBadge (idempoten).
 *
 * Aturan pilih bila satu resep ter-mark di lebih dari satu slug: entri dengan
 * `markedAt` (field waktu pada MarkItem) terbaru menang. Bila waktu sama /
 * tidak tersedia / tidak valid, tie-break prioritas mengikuti urutan
 * FARMASI_MARK_SLUGS bersama (indeks terkecil = prioritas tertinggi).
 */
import {
  forgetMarkCentral,
  loadMarkMap,
  readUnmarks,
  resolveMark,
  saveMarkMap,
} from './markStorage.js';
import type { MarkMap } from './markStorage.js';
import {
  FARMASI_MARK_SLUGS,
  FARMASI_MARK_LABELS,
  fetchFarmasiMarkMapForIds,
  type FarmasiMarkCentralHit,
  type FarmasiMarkCentralMap,
  type FarmasiMarkSlug,
} from './farmasiMarkApi.js';

// Re-export konstanta bersama agar pemanggil lama farmasiPrintMark tetap jalan.
export { FARMASI_MARK_SLUGS, FARMASI_MARK_LABELS, type FarmasiMarkSlug };

/** Satu hit mark: slug yang memuat resep + waktu mark bila diketahui. */
export interface FarmasiMarkHit {
  slug: FarmasiMarkSlug;
  markedAt?: number;
}

const hitTime = (h: FarmasiMarkHit): number =>
  typeof h.markedAt === 'number' && Number.isFinite(h.markedAt) ? h.markedAt : -Infinity;

/**
 * Normalisasi daftar id cetak: trim, buang kosong, unique, urutan dipertahankan.
 * Menerima satu id (string) atau array id (mis. query + input cadangan).
 */
export function normalizePrintIds(ids: string | readonly string[]): string[] {
  const raw = typeof ids === 'string' ? [ids] : ids;
  const out: string[] = [];
  const seen = new Set<string>();
  for (const value of raw) {
    const id = String(value ?? '').trim();
    if (!id || seen.has(id)) continue;
    seen.add(id);
    out.push(id);
  }
  return out;
}

/**
 * Logika murni (tanpa storage): pilih label dari daftar hit.
 * Terbaru menang; seri / waktu tak tersedia → prioritas urutan FARMASI_MARK_SLUGS
 * (prb > iter1 > iter2 > umum > pre-op > post op > test).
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
 * Baca semua slug dari storage SEKALI per slug (sinkron, default
 * localStorage), kumpulkan hit untuk SEMUA kandidat id, lalu pilih label
 * dengan aturan yang sama (markedAt terbaru menang). Dipakai juga oleh
 * `beforeprint` agar badge lokal langsung terpasang tanpa jaringan.
 */
export function resolveFarmasiMarkLabelForIds(
  ids: string | readonly string[],
  s?: Parameters<typeof loadMarkMap>[1],
): string {
  const list = normalizePrintIds(ids);
  if (!list.length) return '';
  const maps: Partial<Record<FarmasiMarkSlug, MarkMap>> = {};
  for (const slug of FARMASI_MARK_SLUGS) {
    maps[slug] = loadMarkMap(slug, s);
  }
  const hits: FarmasiMarkHit[] = [];
  for (const slug of FARMASI_MARK_SLUGS) {
    const map = maps[slug];
    if (!map) continue;
    for (const id of list) {
      const item = map[id];
      if (item) hits.push({ slug, markedAt: item.markedAt });
    }
  }
  return pickFarmasiMarkLabel(hits);
}

/**
 * Baca semua slug dari storage (sinkron, default localStorage) lalu pilih
 * label untuk `resepId`. `s` diteruskan ke loadMarkMap — hanya untuk test
 * dengan storage palsu; pemanggil produksi mengabaikannya.
 */
export function resolveFarmasiMarkLabel(
  resepId: string,
  s?: Parameters<typeof loadMarkMap>[1],
): string {
  return resolveFarmasiMarkLabelForIds(resepId, s);
}

/**
 * Pilih label dari peta mark pusat (hasil fetchFarmasiMarkMapForIds), tanpa
 * menyentuh storage. Hit dicocokkan per slug/id; markedAt dari server dipakai
 * untuk tie-break "terbaru menang".
 */
export function resolveFarmasiMarkLabelFromCentral(
  ids: string | readonly string[],
  map: FarmasiMarkCentralMap | null | undefined,
): string {
  if (!map) return '';
  const list = normalizePrintIds(ids);
  if (!list.length) return '';
  const hits: FarmasiMarkHit[] = [];
  for (const slug of FARMASI_MARK_SLUGS) {
    const byId = map[slug];
    if (!byId) continue;
    for (const id of list) {
      const hit = byId[id];
      if (hit) hits.push({ slug, markedAt: hit.markedAt });
    }
  }
  return pickFarmasiMarkLabel(hits);
}

export interface ResolveFarmasiMarkLabelForPrintOptions {
  /** Batas tunggu jaringan; lewat batas → label lokal/'', tak pernah throw. */
  timeoutMs?: number;
  fetcher?: typeof fetch;
  /** Store lokal; null eksplisit = jangan baca/tulis (test/isolasi). */
  store?: Parameters<typeof loadMarkMap>[1];
  /** Waktu acuan TTL/tombstone/cermin (default Date.now()). */
  now?: number;
}

type PrintStore = Parameters<typeof loadMarkMap>[1];

interface LocalPrintHit extends FarmasiMarkHit {
  id: string;
  fromCentral: boolean;
}

/**
 * Bungkus fetcher agar abort internal (race timeout) ikut membatalkan request
 * yang sedang berjalan. Signal milik pemanggil (getJson/fetchTimeout) tetap
 * dihormati. AbortSignal.any dipakai bila tersedia; fallback listener manual
 * selalu dilepas setelah request selesai.
 */
function withAbortSignal(fetcher: typeof fetch, signal: AbortSignal): typeof fetch {
  return async (input, init) => {
    const outer = init?.signal ?? null;
    if (typeof AbortSignal !== 'undefined' && typeof AbortSignal.any === 'function') {
      return fetcher(input, {
        ...init,
        signal: outer ? AbortSignal.any([signal, outer]) : signal,
      });
    }

    const ctrl = new AbortController();
    const onAbort = (): void => ctrl.abort();
    const signals: AbortSignal[] = outer ? [signal, outer] : [signal];
    for (const s of signals) {
      if (s.aborted) ctrl.abort();
      else s.addEventListener('abort', onAbort, { once: true });
    }
    try {
      return await fetcher(input, { ...init, signal: ctrl.signal });
    } finally {
      for (const s of signals) s.removeEventListener('abort', onAbort);
    }
  };
}

/**
 * Tulis SATU cermin pusat ke storage lokal dengan `markedAt` dari server
 * (bukan waktu fetch) agar tie-break label lokal tetap sama dengan pusat.
 * Mark klik user tidak ditimpa. Store null eksplisit = no-op.
 */
function mirrorCentralHit(
  slug: FarmasiMarkSlug,
  id: string,
  store: PrintStore,
  now: number,
  markedAt?: number,
): void {
  if (store === null) return;
  const map = loadMarkMap(slug, store, now);
  const existing = map[id];
  if (existing && !existing.fromCentral) return;
  map[id] = { idVisit: id, markedAt: markedAt ?? now, fromCentral: true };
  saveMarkMap(slug, map, store);
}

/** Baca semua slug sekali, kumpulkan hit lokal (id + status cermin). */
function collectLocalPrintHits(
  list: readonly string[],
  store: PrintStore,
  now: number,
): { hits: LocalPrintHit[]; maps: Partial<Record<FarmasiMarkSlug, MarkMap>> } {
  const maps: Partial<Record<FarmasiMarkSlug, MarkMap>> = {};
  const hits: LocalPrintHit[] = [];
  for (const slug of FARMASI_MARK_SLUGS) {
    const map = loadMarkMap(slug, store, now);
    maps[slug] = map;
    for (const id of list) {
      const item = map[id];
      if (!item) continue;
      hits.push({ slug, id, markedAt: item.markedAt, fromCentral: !!item.fromCentral });
    }
  }
  return { hits, maps };
}

/**
 * Label mark farmasi untuk dokumen cetak, tahan PC lain.
 *
 * - Mark klik user (ada hit lokal non-cermin) → label lokal instan, tanpa
 *   jaringan.
 * - Lokal kosong / semua hit hanyalah cermin → pusat otoritatif: hit pusat
 *   difilter tombstone unmark, dicerminkan dengan `marked_at` server, dan
 *   cermin lokal yang sudah tidak ada di pusat di-forget (PC lain unmark).
 * - Timeout/gagal jaringan → label lokal (termasuk cermin) atau ''; fetch
 *   yang telat setelah timeout tidak pernah menulis cermin.
 */
export async function resolveFarmasiMarkLabelForPrint(
  ids: string | readonly string[],
  opts: ResolveFarmasiMarkLabelForPrintOptions = {},
): Promise<string> {
  const list = normalizePrintIds(ids);
  if (!list.length) return '';

  const now = opts.now ?? Date.now();
  const { hits: localHits, maps: localMaps } = collectLocalPrintHits(list, opts.store, now);
  const localLabel = pickFarmasiMarkLabel(localHits);
  // Mark klik user menang dan tidak perlu ditunggu pusat.
  if (localLabel && localHits.some((h) => !h.fromCentral)) return localLabel;

  const timeoutMs =
    typeof opts.timeoutMs === 'number' && Number.isFinite(opts.timeoutMs)
      ? Math.max(0, opts.timeoutMs)
      : 3000;

  const ctrl = new AbortController();
  const fetcher = withAbortSignal(opts.fetcher ?? fetch, ctrl.signal);
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<null>((resolve) => {
    timer = globalThis.setTimeout(() => {
      ctrl.abort();
      resolve(null);
    }, timeoutMs);
  });
  const request = fetchFarmasiMarkMapForIds(list, fetcher).catch(() => null);
  const map = await Promise.race([request, timeout]);
  if (timer !== undefined) {
    globalThis.clearTimeout(timer);
  }
  // Timeout/gagal: hasil pusat tidak tersedia — cermin lokal tetap dipakai.
  if (!map) return localLabel;

  const unmarks: Partial<Record<FarmasiMarkSlug, Record<string, number>>> = {};
  for (const slug of FARMASI_MARK_SLUGS) unmarks[slug] = readUnmarks(slug);

  // Filter otoritatif: tombstone unmark menutup mark pusat yang basi.
  const effective: FarmasiMarkCentralMap = {};
  const centralHits: FarmasiMarkHit[] = [];
  for (const slug of FARMASI_MARK_SLUGS) {
    const byId = map[slug];
    if (!byId) continue;
    const kept: Record<string, FarmasiMarkCentralHit> = {};
    for (const id of list) {
      const hit = byId[id];
      if (!hit) continue;
      // localHas=false: tombstone aktif → false walau pusat punya mark.
      if (!resolveMark(slug, id, false, true, now, unmarks[slug])) continue;
      kept[id] = hit;
      centralHits.push({ slug, markedAt: hit.markedAt });
    }
    if (Object.keys(kept).length > 0) effective[slug] = kept;
  }

  // Cermin memakai marked_at server; mark user tidak disentuh.
  for (const slug of FARMASI_MARK_SLUGS) {
    const byId = effective[slug];
    if (!byId) continue;
    for (const [id, hit] of Object.entries(byId)) {
      mirrorCentralHit(slug, id, opts.store, now, hit.markedAt);
    }
  }

  // Cermin yang sudah tidak ada di pusat (PC lain unmark) dibuang.
  for (const slug of FARMASI_MARK_SLUGS) {
    const localMap = localMaps[slug];
    if (!localMap) continue;
    for (const id of list) {
      if (!localMap[id]?.fromCentral) continue;
      if (effective[slug]?.[id]) continue;
      forgetMarkCentral(slug, id, opts.store);
    }
  }

  return pickFarmasiMarkLabel(centralHits);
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
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string,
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

/**
 * Pasang (atau perbarui) badge mark farmasi di `host` secara idempoten.
 * Label kosong → tidak melakukan apa pun dan return false. Bila badge sudah
 * ada, isinya hanya diganti saat teks berbeda (mis. label pusat yang datang
 * belakangan); HTML selalu dibangun ulang lewat farmasiMarkPrintHtml agar
 * tetap ter-escape. Wrapper `.ext-farmasi-mark-wrap` disisipkan sebelum
 * `before` bila elemen itu memang anak langsung `host`, selain itu di awal
 * host (mis. tepat sesudah header).
 */
export function installFarmasiMarkPrintBadge(
  host: Element,
  label: string,
  before?: Element | null,
): boolean {
  const text = label.trim();
  if (!text) return false;

  const html = farmasiMarkPrintHtml(text);
  const existing = host.querySelector('.ext-farmasi-mark');
  if (existing) {
    if ((existing.textContent || '').trim() !== text) existing.outerHTML = html;
    return true;
  }

  const wrap = document.createElement('div');
  wrap.className = 'ext-farmasi-mark-wrap';
  wrap.innerHTML = html;
  // Anchor hanya sah bila anak langsung host. Anchor basi (elemen sudah
  // di-remove/render ulang SPA) → jatuh ke sesudah header `.t-head` bila ada,
  // baru prepend — badge tidak boleh loncat ke sebelum header.
  let anchorEl: Element | null = before && before.parentElement === host ? before : null;
  if (!anchorEl) {
    const head = host.querySelector('.t-head');
    anchorEl =
      head?.nextElementSibling && head.nextElementSibling.parentElement === host
        ? head.nextElementSibling
        : null;
  }
  if (anchorEl) host.insertBefore(wrap, anchorEl);
  else host.prepend(wrap);
  return true;
}

/**
 * Hapus badge mark farmasi milik fitur di dalam `host` (wrapper dan/atau
 * badge lepas). Return true bila ada yang dihapus; aman/idempoten bila tidak
 * ada. Elemen lain di host tidak disentuh.
 */
export function removeFarmasiMarkPrintBadge(host: Element): boolean {
  const nodes = Array.from(host.querySelectorAll('.ext-farmasi-mark-wrap, .ext-farmasi-mark'));
  if (nodes.length === 0) return false;
  for (const node of nodes) node.remove();
  return true;
}
