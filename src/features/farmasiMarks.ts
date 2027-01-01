/**
 * farmasiMarks — "Tandai Farmasi" di halaman detail/edit resep
 * (/inventory/resep/penerimaan/detail & /inventory/penjualan-resep-edit/detail).
 *
 * Satu tombol dropdown (PRB / Iter 1x / Iter 2x / Umum / Pre-Op / Post Op / TEST) yang
 * eksklusif: memilih satu menghapus mark lain, klik opsi aktif = batal tandai. Terpilih tampil
 * sebagai badge merah di anak pertama #ext-antrian-bar (bar penjualanResepAntrian
 * di-render ulang via innerHTML, jadi badge dipulihkan MutationObserver yang
 * idempotent) — atau di baris fitur sendiri bila bar belum ada.
 *
 * Data (kontrak bersama semua unit): slug/label dari rumah tunggal
 * `shared/farmasiMarkApi`; kunci = ID_RESEP (input #id_resep →
 * input[name=nomor_resep|id_resep] → ?id=).
 * Tulis lokal DULU (markStorage) lalu enqueue ke markOutbox; service worker
 * mengirim ke pusat dengan retry. Baca pusat saat halaman dimuat lewat
 * fetchFarmasiMarkBatch (shared/farmasiMarkApi) — null/throw = offline, lokal saja.
 *
 * Halaman cetak copy resep / salinan resep
 * (/all-cetak/resep/cetak-copy-resep) adalah cabang khusus di start():
 * body di-rebuild memakai format global resep farmasi
 * (`shared/resepPrintFormat`: header + obat + antrian + mark, mengikuti
 * format resep asli) bila struktur native dikenali; selain itu hanya
 * menyisipkan badge label (farmasiPrintMark) ke root cetak `.halaman` —
 * tanpa dropdown/observer (halaman itu TIDAK auto-print; cetak dipicu
 * tombol Cetak `cetak()`).
 *
 * Role: admin & apotek (allowedRoles di background.ts).
 */
import { getMorbisGlobals } from './shared/types.js';
import {
  decideFeatureGate,
  whenFeatureEnabled,
  type FeatureGateConfig,
} from './shared/featureGate.js';
import { injectCSS } from '../shared/ui/index.js';
import { readPetugas } from './shared/resumeHistory.js';
import {
  loadMarkMap,
  setMark,
  removeMark,
  clearUnmark,
  readUnmarks,
  resolveMark,
  forgetMark,
} from './shared/markStorage.js';
import {
  enqueue,
  pendingIds,
  readEntry,
  subscribeOutbox,
  updateInfo,
  type MarkOutboxEntry,
} from './shared/markOutbox.js';
import {
  fetchFarmasiMarkBatch,
  FARMASI_MARK_SLUGS,
  FARMASI_MARK_LABELS,
  type FarmasiMarkSlug,
} from './shared/farmasiMarkApi.js';
import {
  installFarmasiMarkPrintBadge,
  removeFarmasiMarkPrintBadge,
  resolveFarmasiMarkLabelForIds,
  resolveFarmasiMarkLabelForPrint,
} from './shared/farmasiPrintMark.js';
import {
  attachResepQueueNumber,
  buildResepMedListHtml,
  buildResepPrintHeader,
  type ResepPrintHeader,
  installResepPrintFormatStyle,
  normalizeResepPrintIds,
  resepPrintMarkHtml,
  resepPrintPasienRow,
  resepPrintTxt,
  scheduleTelaahBiodataSync,
  startResepPrintMarkLabel,
  type ResepPrintMed,
} from './shared/resepPrintFormat.js';

/* ── Kontrak slug/label + logika murni (di-unit-test tanpa DOM) ───────────
 * Slug/label di-IMPORT dari rumah tunggal shared/farmasiMarkApi — alias di
 * bawah dipertahankan untuk pemanggil/test lama. */

export type FarmasiSlug = FarmasiMarkSlug;

/** Urutan prioritas bila pusat/lokal basi menandai >1 slug sekaligus. */
export const FARMASI_SLUGS: readonly FarmasiSlug[] = FARMASI_MARK_SLUGS;

export const FARMASI_LABELS: Record<FarmasiSlug, string> = FARMASI_MARK_LABELS;

/** Peta kehadiran kosong yang diturunkan dari konstanta bersama. */
export function emptyFarmasiPresence(): Record<FarmasiSlug, boolean> {
  const out = {} as Record<FarmasiSlug, boolean>;
  for (const slug of FARMASI_MARK_SLUGS) out[slug] = false;
  return out;
}

export function isFarmasiSlug(v: string): v is FarmasiSlug {
  return (FARMASI_SLUGS as readonly string[]).includes(v);
}

/** Label tampil sebuah slug; slug asing → ''. */
export function labelForSlug(slug: string): string {
  return isFarmasiSlug(slug) ? FARMASI_LABELS[slug] : '';
}

/** Label tombol pemicu: tanpa mark "Tandai Farmasi", dengan mark = labelnya. */
export function farmasiTriggerLabel(active: FarmasiSlug | null): string {
  return active ? FARMASI_LABELS[active] : 'Tandai Farmasi';
}

/** Slug aktif (prioritas urutan FARMASI_SLUGS) dari peta kehadiran per slug. */
export function activeSlugFromPresence(
  presence: Partial<Record<string, boolean>>,
): FarmasiSlug | null {
  for (const slug of FARMASI_SLUGS) {
    if (presence[slug]) return slug;
  }
  return null;
}

/** Klik opsi aktif = batal (null); klik opsi lain = ganti ke opsi itu. */
export function nextActiveSlug(
  current: FarmasiSlug | null,
  clicked: FarmasiSlug,
): FarmasiSlug | null {
  return current === clicked ? null : clicked;
}

/**
 * Peta kehadiran SETELAH klik: selalu eksklusif (paling banyak satu true).
 * Turunan langsung dari nextActiveSlug + activeSlugFromPresence.
 */
export function toggleExclusivePresence(
  presence: Partial<Record<string, boolean>>,
  clicked: FarmasiSlug,
): Record<FarmasiSlug, boolean> {
  const next = nextActiveSlug(activeSlugFromPresence(presence), clicked);
  const out = emptyFarmasiPresence();
  if (next) out[next] = true;
  return out;
}

/** Pesan terlihat bila ID resep tak ditemukan (klik tidak boleh terasa diam). */
export const RESEP_ID_NOT_FOUND_MESSAGE =
  '[MORBIS Ext] Penanda farmasi tidak bisa disimpan: ID resep tidak ditemukan di halaman ini. ' +
  'Buka dari halaman detail resep pasien.';

/** Kandidat ID_RESEP pertama yang terisi (setelah trim). */
export function pickResepId(candidates: Array<string | null | undefined>): string {
  for (const c of candidates) {
    const v = (c ?? '').trim();
    if (v) return v;
  }
  return '';
}

export type DropdownDirection = 'down' | 'up';

export interface AnchorRect {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

/**
 * Arah dropdown: "down" bila ruang bawah cukup untuk popover (+margin),
 * selain itu "up" — pola yang sama dengan popover mKlaimMarkBar.
 */
export function resolveDropdownDirection(
  rect: Pick<AnchorRect, 'bottom'>,
  viewportHeight: number,
  popoverHeight: number,
  margin = 10,
): DropdownDirection {
  return viewportHeight - rect.bottom >= popoverHeight + margin ? 'down' : 'up';
}

/**
 * Indeks fokus berikutnya untuk navigasi keyboard popover (murni).
 * ArrowDown/ArrowUp membungkus (wrap) di kedua ujung; Home/End ke ujung;
 * current=-1 (belum ada fokus) → ArrowDown ke 0, ArrowUp ke terakhir.
 * Tombol lain / count<=0 → null (tidak ada navigasi).
 */
export function nextPopoverIndex(current: number, key: string, count: number): number | null {
  if (count <= 0) return null;
  const last = count - 1;
  switch (key) {
    case 'ArrowDown':
      return current < 0 ? 0 : (current + 1) % count;
    case 'ArrowUp':
      return current <= 0 ? last : current - 1;
    case 'Home':
      return 0;
    case 'End':
      return last;
    default:
      return null;
  }
}

/** Posisi popover fixed: rata-kanan tombol, diclam ke viewport, arah responsif. */
export function computePopoverPosition(
  rect: AnchorRect,
  viewport: { width: number; height: number },
  popover: { width: number; height: number },
): { left: number; top: number; direction: DropdownDirection } {
  const direction = resolveDropdownDirection(rect, viewport.height, popover.height);
  const maxLeft = Math.max(8, viewport.width - popover.width - 8);
  const left = Math.max(8, Math.min(rect.right - popover.width, maxLeft));
  const top = direction === 'down' ? rect.bottom + 4 : Math.max(8, rect.top - popover.height - 4);
  return { left, top, direction };
}

export type CentralAction = 'set-central' | 'forget' | 'none';

/**
 * Keputusan gabung pusat untuk SATU resep (versi tunggal applyCentral
 * mKlaimMarks): pusat true & belum unmark lokal → cerminan `fromCentral`;
 * pusat tidak ada & mark lokal `fromCentral` & tidak pending → lupakan.
 */
export function decideCentralAction(args: {
  centralHas: boolean;
  localPresent: boolean;
  localFromCentral: boolean;
  hasUnmark: boolean;
  hasPending: boolean;
  /** Slug LAIN sudah punya mark klik user lokal untuk resep yang sama. */
  hasOtherUserMark?: boolean;
}): CentralAction {
  if (args.centralHas) {
    // Cermin pusat JANGAN ditambahkan di samping mark klik user lain:
    // keduanya akan bersaing di label cetak, dan cermin membawa markedAt
    // waktu fetch (bukan waktu mark server) sehingga bisa menang palsu.
    return args.hasUnmark || args.localPresent || args.hasOtherUserMark ? 'none' : 'set-central';
  }
  return args.localPresent && args.localFromCentral && !args.hasPending ? 'forget' : 'none';
}

export type FarmasiOutboxStatus = 'pending' | 'failed';

/**
 * Deteksi kegagalan ENQUEUE dari hasil Promise.allSettled: ADA yang rejected
 * → 'failed'; semua fulfilled (atau tidak ada job) → null. Ini bukan status
 * akhir UI: status sebenarnya ('pending'/'failed'/null) diturunkan dari ISI
 * outbox lewat outboxStatusFromEntries (+ outboxFailedResepId untuk kegagalan
 * enqueue yang tidak boleh hilang saat pembacaan kosong).
 */
export function settledOutboxStatus(
  results: readonly PromiseSettledResult<unknown>[],
): FarmasiOutboxStatus | null {
  return results.some((r) => r.status === 'rejected') ? 'failed' : null;
}

/**
 * Status antrean yang mencerminkan ISI outbox (bukan cuma hasil sesaat
 * enqueue): entry failed menang; selain itu pending bila masih ada entry;
 * tidak ada entry = null (sudah ter-ACK / tidak pernah masuk antrean).
 */
export function outboxStatusFromEntries(
  entries: readonly (MarkOutboxEntry | null)[],
): FarmasiOutboxStatus | null {
  let pending = false;
  for (const entry of entries) {
    if (!entry) continue;
    if (entry.failed) return 'failed';
    pending = true;
  }
  return pending ? 'pending' : null;
}

export interface PasienInfo {
  norm: string;
  nama: string;
}

export interface PasienInfoCacheEntry extends PasienInfo {
  resepId: string;
  at: number;
}

/** Cache envelope pasien per resep: sekali per sesi halaman, TTL pendek. */
export const PASIEN_INFO_CACHE_TTL_MS = 5 * 60 * 1000;

export function makePasienInfoCacheEntry(
  resepId: string,
  info: PasienInfo,
  now = Date.now(),
): PasienInfoCacheEntry {
  return { resepId, norm: info.norm, nama: info.nama, at: now };
}

/** Entri cache segar untuk resep ini? (resep berganti / TTL lewat → null). */
export function cachedPasienInfo(
  entry: PasienInfoCacheEntry | null,
  resepId: string,
  now = Date.now(),
): PasienInfo | null {
  if (!entry || entry.resepId !== resepId) return null;
  if (now - entry.at >= PASIEN_INFO_CACHE_TTL_MS) return null;
  return { norm: entry.norm, nama: entry.nama };
}

/** Keterangan status antrean untuk title tombol (kosong bila tak ada status). */
export function outboxStatusTitle(status: FarmasiOutboxStatus | null, marked = false): string {
  if (status === 'pending') {
    return marked
      ? 'Belum disinkronkan ke server — akan dicoba otomatis (atau pakai Sinkron Penanda Farmasi)'
      : 'Belum disinkronkan (pembatalan penanda) — akan dicoba otomatis (atau pakai Sinkron Penanda Farmasi)';
  }
  if (status === 'failed')
    return 'Gagal sinkron ke server — akan dicoba ulang otomatis (atau pakai Sinkron Penanda Farmasi)';
  if (marked) return 'Sudah disinkronkan';
  return '';
}

/** Label status singkat untuk badge/indikator. */
export function outboxStatusLabel(status: FarmasiOutboxStatus | null): string {
  if (status === 'pending') return 'Belum sinkron';
  if (status === 'failed') return 'Gagal sinkron';
  return 'Sudah sinkron';
}

/** Halaman cetak copy resep MORBIS (jalur cetak native, bukan generate Ext). */
export function isCopyResepPrintPage(pathname: string): boolean {
  return pathname.includes('/all-cetak/resep/cetak-copy-resep');
}

/** ID_RESEP dari query halaman copy resep. Terima `id` (utama), lalu
 *  `id_resep`/`penjualan` sebagai fallback agar mark tetap terbaca walau
 *  URL cetak memakai nama param yang berbeda. */
export function parseCopyResepId(search: string): string {
  try {
    const params = new URLSearchParams(search);
    return (params.get('id') || params.get('id_resep') || params.get('penjualan') || '').trim();
  } catch {
    return '';
  }
}

/**
 * Halaman salinan resep MORBIS (/inventory/print/cetak-resep?id_resep=...).
 * BUKAN cetak-resep-asli (resepAsliPrint) dan bukan copy resep all-cetak.
 */
export function isSalinanResepPrintPage(pathname: string): boolean {
  const p = pathname.replace(/\/+$/, '');
  return p === '/inventory/print/cetak-resep' || p.endsWith('/inventory/print/cetak-resep');
}

/** ID_RESEP dari query halaman salinan resep (`?id_resep=<ID_RESEP>`). */
export function parseSalinanResepId(search: string): string {
  try {
    const params = new URLSearchParams(search);
    return (params.get('id_resep') || params.get('id') || params.get('penjualan') || '').trim();
  } catch {
    return '';
  }
}

/* ── DOM / state ─────────────────────────────────────────────────────────── */

const ROW_ID = 'ext-farmasi-mark-row';
const BTN_ID = 'ext-farmasi-mark-btn';
const SYNC_BTN_ID = 'ext-farmasi-mark-sync-btn';
const SYNC_STATUS_ID = 'ext-farmasi-mark-sync-status';
const POP_ID = 'ext-farmasi-mark-popover';
const BADGE_ID = 'ext-farmasi-mark-badge';
const LOCAL_BADGE_ID = 'ext-farmasi-mark-local-badge';
const OWN_FIELDSET_ID = 'ext-farmasi-mark-fieldset';
const CSS_ID = 'ext-farmasi-mark-styles';

const g = getMorbisGlobals();

let started = false;
let runGen = 0;
let observer: MutationObserver | null = null;
let observerTimer: number | undefined;
/** Target observer saat ini: fieldset antrian bila ada, else body (fallback). */
let observerEl: Element | null = null;
let centralCache: Record<string, boolean> | null = null;
let centralFetchedFor = '';
let centralInflightFor = '';
let centralTriedFor = '';
let centralTriedAt = 0;
/** Jeda antar-percobaan pusat yang gagal (offline): jangan spam fetch. */
const CENTRAL_RETRY_MS = 15000;
let pasienCache: PasienInfoCacheEntry | null = null;
/** Status antrean terakhir yang diketahui, diturunkan dari ISI outbox:
 *  pending selama entry masih ada (belum di-ACK SW), failed bila ada entry
 *  failed, null bila antrean untuk resep ini kosong. Di-paint ulang oleh
 *  paintAll (paintButton/paintBadges) agar tidak menempel basi. */
let outboxStatus: FarmasiOutboxStatus | null = null;
/** Resep pemilik outboxStatus. Navigasi SPA antar-resep tanpa reload tidak
 *  boleh mewarisi status pending/failed milik resep sebelumnya. */
let outboxStatusResepId: string | null = null;
/** Resep yang enqueue-nya rejected: failed ini tidak boleh dihapus refresh
 *  kosong; clear hanya saat enqueue berikutnya sukses (atau stop). */
let outboxFailedResepId: string | null = null;
/** Seq guard refreshOutboxStatus: hasil baca lama tidak menimpa hasil baru. */
let outboxRefreshSeq = 0;
let outboxUnsubscribe: (() => void) | null = null;
/** Handler beforeprint halaman copy resep (dilepas di stop). */
let copyPrintBeforePrint: (() => void) | null = null;
const OUTBOX_ATTR = 'data-ext-farmasi-outbox';

function el(tag: string, css?: string, text?: string): HTMLElement {
  const node = document.createElement(tag);
  if (css) node.style.cssText = css;
  if (text) node.textContent = text;
  return node;
}

/** ID_RESEP: #id_resep → input[name=nomor_resep]/[name=id_resep] → query
 *  ?id= / ?id_resep= / ?penjualan=. */
function resolveResepId(): string {
  try {
    const val = (sel: string): string =>
      document.querySelector<HTMLInputElement>(sel)?.value?.trim() || '';
    const search = typeof location !== 'undefined' ? location.search : '';
    const q = new URLSearchParams(search);
    return pickResepId([
      val('#id_resep'),
      val('input[name="nomor_resep"]'),
      val('input[name="id_resep"]'),
      q.get('id'),
      q.get('id_resep'),
      q.get('penjualan'),
    ]);
  } catch {
    return '';
  }
}

/** Kehadiran efektif per slug (lokal selalu menang; tombstone menutup pusat). */
function effectivePresence(resepId: string): Record<FarmasiSlug, boolean> {
  const out = emptyFarmasiPresence();
  // Cache pusat hanya untuk resep yang fetch-nya selesai. Navigasi SPA ke
  // resep lain sebelum refreshCentral sempat membersihkan cache tidak boleh
  // mewarisi mark pusat milik resep sebelumnya.
  const cacheForThis = centralCache && centralFetchedFor === resepId ? centralCache : null;
  for (const slug of FARMASI_SLUGS) {
    const localHas = resepId in loadMarkMap(slug);
    const centralHas = cacheForThis ? !!cacheForThis[slug] : null;
    out[slug] = resolveMark(slug, resepId, localHas, centralHas);
  }
  return out;
}

function currentActiveSlug(resepId: string): FarmasiSlug | null {
  return resepId ? activeSlugFromPresence(effectivePresence(resepId)) : null;
}

/* ── CSS (suntik sekali) ─────────────────────────────────────────────────── */

let cssInjected = false;
function ensureCss(): void {
  if (cssInjected) return;
  injectCSS(
    CSS_ID,
    `
    #${BTN_ID} {
      display:inline-flex;align-items:center;gap:4px;margin:2px 6px 2px 0;
      padding:6px 12px;font-size:13px;font-weight:600;line-height:1.4;
      color:#1e293b;background:#f8fafc;border:1px solid #cbd5e1;border-radius:6px;
      cursor:pointer;user-select:none;
    }
    #${BTN_ID}:hover { background:#e2e8f0; }
    #${BTN_ID}.active {
      background:#dc2626 !important;border-color:#dc2626 !important;color:#fff !important;
      box-shadow:0 2px 6px rgba(220,38,38,.35);
    }
    #${SYNC_BTN_ID} {
      display:inline-flex;align-items:center;gap:4px;margin:2px 6px 2px 0;
      padding:6px 10px;font-size:12px;font-weight:600;line-height:1.4;
      color:#0f766e;background:#f0fdfa;border:1px solid #99f6e4;border-radius:6px;
      cursor:pointer;user-select:none;
    }
    #${SYNC_BTN_ID}:hover { background:#ccfbf1; }
    #${SYNC_BTN_ID}[disabled] { opacity:.7;cursor:wait; }
    #${SYNC_STATUS_ID} {
      font-size:12px;color:#475569;margin-left:2px;white-space:nowrap;
    }
    /* Status antrean kirim: putus-putus = belum masuk antrean, merah = gagal. */
    #${BTN_ID}[${OUTBOX_ATTR}="pending"] { border-style:dashed; }
    #${BTN_ID}[${OUTBOX_ATTR}="failed"] {
      border:2px dashed #7f1d1d !important;background:#fee2e2 !important;
      color:#b91c1c !important;
    }
    .ext-farmasi-badge[${OUTBOX_ATTR}="pending"] { border-style:dashed; opacity:.85; }
    .ext-farmasi-badge[${OUTBOX_ATTR}="failed"] {
      background:#7f1d1d;border-color:#450a0a;border-style:dashed;
    }
    /* Spinner status pending: masih menunggu SW meng-ACK (terkirim ke pusat). */
    @keyframes ext-farmasi-spin { to { transform:rotate(360deg); } }
    #${BTN_ID}[${OUTBOX_ATTR}="pending"]::after,
    .ext-farmasi-badge[${OUTBOX_ATTR}="pending"]::after {
      content:"";display:inline-block;width:9px;height:9px;margin-left:6px;
      vertical-align:middle;border:2px solid currentColor;border-right-color:transparent;
      border-radius:50%;animation:ext-farmasi-spin .8s linear infinite;
    }
    @media (prefers-reduced-motion: reduce) {
      #${BTN_ID}[${OUTBOX_ATTR}="pending"]::after,
      .ext-farmasi-badge[${OUTBOX_ATTR}="pending"]::after {
        animation:none; /* tetap ada cincin sebagai indikator, tanpa rotasi */
      }
    }
    .ext-farmasi-badge {
      display:inline-block;padding:2px 8px;margin-right:6px;vertical-align:middle;
      font-size:11px;font-weight:800;line-height:1.3;letter-spacing:.02em;
      color:#fff;background:#dc2626;border:1px solid #b91c1c;border-radius:4px;
      white-space:nowrap;
    }
    #${POP_ID} {
      position:fixed;z-index:2147483600;width:190px;background:#fff;
      border:1px solid #cbd5e1;border-radius:8px;box-shadow:0 10px 28px rgba(15,23,42,.22);
      padding:6px;display:none;font-family:system-ui,-apple-system,sans-serif;
    }
    .ext-farmasi-pop-item {
      display:flex;align-items:center;gap:8px;width:100%;box-sizing:border-box;
      padding:7px 9px;font-size:13px;font-weight:600;color:#1e293b;text-align:left;
      background:transparent;border:none;border-radius:5px;cursor:pointer;
    }
    .ext-farmasi-pop-item:hover { background:#f1f5f9; }
    .ext-farmasi-pop-item.active { background:#fee2e2;color:#b91c1c; }
    /* UI fitur tidak ikut tercetak; badge cetak (ext-farmasi-mark)
       disisipkan farmasiPrintMark ke root dokumen. */
    @media print {
      #${ROW_ID}, #${POP_ID}, .ext-farmasi-badge { display:none !important; }
    }`,
  );
  cssInjected = true;
}

/* ── Paint (idempotent — aman dipanggil dari observer tanpa loop) ───────── */

function paintBodyDataset(active: FarmasiSlug | null): void {
  try {
    if (!document.body?.dataset) return;
    if (active) {
      const label = FARMASI_LABELS[active];
      if (document.body.dataset.extFarmasiMark !== label)
        document.body.dataset.extFarmasiMark = label;
    } else if (document.body.dataset.extFarmasiMark !== undefined) {
      delete document.body.dataset.extFarmasiMark;
    }
  } catch {
    /* body belum ada */
  }
}

/** Terapkan status outbox terakhir ke satu elemen (atribut dihapus bila null). */
function syncOutboxAttr(elm: HTMLElement | null): void {
  if (!elm) return;
  if (outboxStatus) {
    if (elm.getAttribute(OUTBOX_ATTR) !== outboxStatus) elm.setAttribute(OUTBOX_ATTR, outboxStatus);
    // Status pending juga dibaca aksesibilitas (spinner visual saja tidak cukup).
    if (outboxStatus === 'pending') {
      if (elm.getAttribute('aria-busy') !== 'true') elm.setAttribute('aria-busy', 'true');
    } else if (elm.hasAttribute('aria-busy')) {
      elm.removeAttribute('aria-busy');
    }
  } else {
    if (elm.hasAttribute(OUTBOX_ATTR)) elm.removeAttribute(OUTBOX_ATTR);
    if (elm.hasAttribute('aria-busy')) elm.removeAttribute('aria-busy');
  }
}

function ensureBadgeEl(id: string): HTMLSpanElement {
  let badge = document.getElementById(id) as HTMLSpanElement | null;
  if (!badge) {
    badge = document.createElement('span') as HTMLSpanElement;
    badge.id = id;
    badge.className = 'ext-farmasi-badge';
  }
  return badge;
}

function paintBadges(active: FarmasiSlug | null): void {
  const label = active ? FARMASI_LABELS[active] : '';

  // Badge utama: anak pertama #ext-antrian-bar (kiri nomor antrian). Bar
  // di-render ulang via innerHTML → elemen lama hilang, buat/tempatkan ulang.
  const bar = document.getElementById('ext-antrian-bar');
  let barBadge = document.getElementById(BADGE_ID) as HTMLElement | null;
  if (bar && active) {
    if (!barBadge || barBadge.parentElement !== bar) barBadge = ensureBadgeEl(BADGE_ID);
    if (barBadge.textContent !== label) barBadge.textContent = label;
    if (barBadge.getAttribute('data-ext-farmasi-slug') !== active)
      barBadge.setAttribute('data-ext-farmasi-slug', active);
    syncOutboxAttr(barBadge);
    if (bar.firstChild !== barBadge) bar.prepend?.(barBadge);
  } else if (barBadge) {
    barBadge.remove();
  }

  // Fallback: badge di row sendiri hanya bila bar belum ada (hindari dobel).
  const localBadge = document.getElementById(LOCAL_BADGE_ID) as HTMLElement | null;
  if (localBadge) {
    const show = !!active && !bar;
    const wantDisplay = show ? '' : 'none';
    if (localBadge.style.display !== wantDisplay) localBadge.style.display = wantDisplay;
    if (show && localBadge.textContent !== label) localBadge.textContent = label;
    if (show && active && localBadge.getAttribute('data-ext-farmasi-slug') !== active)
      localBadge.setAttribute('data-ext-farmasi-slug', active);
    syncOutboxAttr(localBadge);
  }
}

function paintButton(active: FarmasiSlug | null): void {
  const btn = document.getElementById(BTN_ID) as HTMLButtonElement | null;
  if (!btn) return;
  const text = farmasiTriggerLabel(active) + ' ▾';
  if (btn.textContent !== text) btn.textContent = text;
  const wantClass = 'btn ext-farmasi-mark-btn' + (active ? ' active' : '');
  if (btn.className !== wantClass) btn.className = wantClass;
  btn.setAttribute('aria-expanded', isPopoverOpen() ? 'true' : 'false');
  syncOutboxAttr(btn);
  const baseTitle = active
    ? `Ditandai ${FARMASI_LABELS[active]} — klik untuk mengganti/batalkan`
    : 'Tandai farmasi: PRB / Iter 1x / Iter 2x / Umum / Pre-Op / Post Op / TEST';
  const extraTitle = outboxStatusTitle(outboxStatus, !!active);
  const title = extraTitle ? `${baseTitle} — ${extraTitle}` : baseTitle;
  if (btn.title !== title) btn.title = title;
}

function paintPopoverItems(active: FarmasiSlug | null): void {
  const pop = document.getElementById(POP_ID);
  if (!pop) return;
  (pop.querySelectorAll?.('.ext-farmasi-pop-item') ?? []).forEach((item) => {
    const slug = item.getAttribute('data-ext-farmasi-slug') ?? '';
    const isActive = slug !== '' && slug === active;
    const wantClass = 'ext-farmasi-pop-item' + (isActive ? ' active' : '');
    if (item.className !== wantClass) item.className = wantClass;
    item.setAttribute('aria-checked', isActive ? 'true' : 'false');
    const text = (isActive ? '✓ ' : '') + labelForSlug(slug);
    if (item.textContent !== text) item.textContent = text;
  });
}

function paintAll(): void {
  const resepId = resolveResepId();
  // Navigasi SPA antar-resep tanpa reload: status milik resep lama tidak boleh
  // menempel. Reset + jadwalkan refresh. choose() men-set pasangan
  // status/resep lebih dulu, sehingga paintAll di sana tidak memicu refresh
  // yang membaca outbox sebelum enqueue (flicker).
  const ownerResepId = resepId || null;
  if (ownerResepId !== outboxStatusResepId) {
    outboxStatusResepId = ownerResepId;
    outboxStatus = null;
    if (resepId) void refreshOutboxStatus(resepId);
  }
  const active = currentActiveSlug(resepId);
  paintButton(active);
  paintPopoverItems(active);
  paintBadges(active);
  paintBodyDataset(active);
  if (resepId) void refreshCentral(resepId);
}

/**
 * Sinkronkan status UI dengan ISI outbox untuk resep ini. entry masih ada =
 * pending (belum ter-ACK SW); failed = failed; kosong = null. `failed` dari
 * kegagalan enqueue (outboxFailedResepId) menang atas bacaan kosong.
 *
 * Guard: seq mencegah hasil baca lama menimpa hasil baru; resep aktif dicek
 * SETELAH await agar hasil resep lama tidak ter-paint ke resep baru (SPA),
 * dan hasil basi langsung dijadwalkan ulang untuk resep yang aktif sekarang.
 * paintAll TIDAK memanggil fungsi ini (hanya sebaliknya) agar tidak loop.
 */
async function refreshOutboxStatus(resepId: string): Promise<void> {
  if (!started || !resepId) return;
  const seq = ++outboxRefreshSeq;
  const entries = await Promise.all(
    FARMASI_SLUGS.map((slug) => readEntry(slug, resepId).catch(() => null)),
  );
  if (!started) return;
  if (seq !== outboxRefreshSeq) return; // sudah ada refresh yang lebih baru
  const activeResepId = resolveResepId();
  if (activeResepId !== resepId) {
    // Resep berganti saat menunggu storage: buang hasil lama, kejar resep aktif.
    if (activeResepId) void refreshOutboxStatus(activeResepId);
    return;
  }
  outboxStatusResepId = resepId;
  const next = outboxFailedResepId === resepId ? 'failed' : outboxStatusFromEntries(entries);
  if (next === outboxStatus) return;
  outboxStatus = next;
  paintAll();
}

/* ── Popover (fixed, arah responsif, tutup luar/Escape, resize recalc) ─── */

function isPopoverOpen(): boolean {
  const pop = document.getElementById(POP_ID);
  return !!pop && pop.style.display !== 'none' && pop.style.display !== '';
}

function positionPopover(): void {
  const btn = document.getElementById(BTN_ID);
  const pop = document.getElementById(POP_ID) as HTMLElement | null;
  if (!btn || !pop) return;
  const rect = btn.getBoundingClientRect();
  const pos = computePopoverPosition(
    { top: rect.top, bottom: rect.bottom, left: rect.left, right: rect.right },
    { width: window.innerWidth, height: window.innerHeight },
    { width: pop.offsetWidth || 190, height: pop.offsetHeight || 150 },
  );
  pop.style.left = pos.left + 'px';
  pop.style.top = pos.top + 'px';
  pop.setAttribute('data-direction', pos.direction);
}

/* Listener scroll hanya hidup selama popover terbuka (attach/detach berpasangan,
 * flag scrollBound mencegah bind berlipat). */
let scrollBound = false;

function onWindowScroll(): void {
  if (isPopoverOpen()) positionPopover();
}

function attachScrollListener(): void {
  if (scrollBound) return;
  try {
    window.addEventListener('scroll', onWindowScroll, { passive: true });
    scrollBound = true;
  } catch {
    /* window tanpa addEventListener (stub test) */
  }
}

function detachScrollListener(): void {
  if (!scrollBound) return;
  try {
    window.removeEventListener('scroll', onWindowScroll);
  } catch {
    /* abaikan */
  }
  scrollBound = false;
}

function popoverItems(): HTMLElement[] {
  const pop = document.getElementById(POP_ID);
  if (!pop) return [];
  return Array.from(pop.querySelectorAll('.ext-farmasi-pop-item'));
}

function focusItem(elm: HTMLElement | undefined): void {
  if (!elm) return;
  try {
    elm.focus({ preventScroll: true });
  } catch {
    try {
      elm.focus();
    } catch {
      /* stub test */
    }
  }
}

function openPopover(): void {
  const pop = document.getElementById(POP_ID);
  if (!pop) return;
  const active = currentActiveSlug(resolveResepId());
  paintPopoverItems(active);
  pop.style.display = 'block';
  positionPopover();
  attachScrollListener();
  paintButton(active);
  // Fokus awal (best effort): item terpilih saat ini, else item pertama.
  const items = popoverItems();
  focusItem(items.find((i) => i.getAttribute('data-ext-farmasi-slug') === active) ?? items[0]);
}

function closePopover(): void {
  detachScrollListener();
  const pop = document.getElementById(POP_ID);
  if (pop && pop.style.display !== 'none') pop.style.display = 'none';
  const btn = document.getElementById(BTN_ID);
  if (btn) btn.setAttribute('aria-expanded', 'false');
  // Kembalikan fokus ke tombol pemicu bila fokus sedang di dalam popover.
  try {
    if (pop && btn && pop.contains(document.activeElement)) focusItem(btn);
  } catch {
    /* abaikan */
  }
}

function onDocumentClick(e: MouseEvent): void {
  const target = e.target as Node | null;
  if (!target) return;
  const pop = document.getElementById(POP_ID);
  const btn = document.getElementById(BTN_ID);
  if ((pop && pop.contains(target)) || (btn && btn.contains(target))) return;
  closePopover();
}

function onDocumentKeydown(e: KeyboardEvent): void {
  if (e.key === 'Escape') {
    closePopover();
    return;
  }
  if (!isPopoverOpen()) return;
  const key = e.key;
  if (
    key !== 'ArrowDown' &&
    key !== 'ArrowUp' &&
    key !== 'Home' &&
    key !== 'End' &&
    key !== 'Enter' &&
    key !== ' '
  )
    return;
  const items = popoverItems();
  if (!items.length) return;
  const focusedIdx = items.indexOf(document.activeElement as HTMLElement);
  if (key === 'Enter' || key === ' ') {
    // Pilih item terfokus (klik sintetik memicu handler choose yang sama).
    if (focusedIdx >= 0) {
      e.preventDefault();
      items[focusedIdx].click();
    }
    return;
  }
  const next = nextPopoverIndex(focusedIdx, key, items.length);
  if (next !== null) {
    e.preventDefault();
    focusItem(items[next]);
  }
}

function onWindowResize(): void {
  if (isPopoverOpen()) positionPopover();
}

/** Pemicu flush best-effort ke service worker (durable outbox tetap sumber
 *  kebenaran; alarm heartbeat tetap jadi jaring pengaman). */
function requestFarmasiFlush(): void {
  try {
    const rt = (
      globalThis as {
        chrome?: { runtime?: { sendMessage?: (m: unknown) => unknown | Promise<unknown> } };
      }
    ).chrome?.runtime;
    const r = rt?.sendMessage?.({ type: 'MARKS_FLUSH', mode: 'farmasi', limit: 20 });
    void (r as Promise<unknown> | undefined)?.catch?.(() => {});
  } catch {
    /* best-effort: heartbeat/background akan menyusul */
  }
}

async function runManualFarmasiSync(): Promise<void> {
  const btn = document.getElementById(SYNC_BTN_ID) as HTMLButtonElement | null;
  const status = document.getElementById(SYNC_STATUS_ID) as HTMLSpanElement | null;
  if (!btn || btn.dataset.syncing === '1') return;
  btn.dataset.syncing = '1';
  btn.disabled = true;
  if (status) status.textContent = 'Menyinkronkan...';
  try {
    const rt = (
      globalThis as {
        chrome?: { runtime?: { sendMessage?: (m: unknown) => Promise<unknown> } };
      }
    ).chrome?.runtime;
    const res = (await rt?.sendMessage?.({
      type: 'MARKS_FLUSH',
      mode: 'farmasi',
      limit: 50,
    })) as
      | { ok?: boolean; sent?: number; failed?: number; pending?: number; error?: string }
      | undefined;
    if (status) {
      if (res?.ok) {
        status.textContent = `Sinkron: terkirim ${res.sent ?? 0}, gagal ${res.failed ?? 0}, sisa ${res.pending ?? 0}`;
      } else {
        status.textContent = `Gagal sinkron: ${res?.error || 'tidak ada respons'}`;
      }
    }
  } catch (e) {
    if (status) status.textContent = `Gagal sinkron: ${e instanceof Error ? e.message : 'error'}`;
  } finally {
    btn.dataset.syncing = '';
    btn.disabled = false;
    const resepId = resolveResepId();
    if (resepId) void refreshOutboxStatus(resepId);
  }
}

/** Jaringan kembali online: segarkan status lalu picu flush best-effort. */
function onWindowOnline(): void {
  const resepId = resolveResepId();
  if (resepId) void refreshOutboxStatus(resepId);
  requestFarmasiFlush();
}

/* ── Info pasien best-effort untuk payload outbox ───────────────────────── */

function pickStr(env: Record<string, unknown>, ...keys: string[]): string {
  for (const k of keys) {
    const v = env[k];
    if (v != null && String(v).trim() !== '') return String(v).trim();
  }
  return '';
}

function pasienFromDom(): { norm: string; nama: string } {
  const val = (sel: string): string =>
    document.querySelector<HTMLInputElement>(sel)?.value?.trim() || '';
  let normQ = '';
  let namaQ = '';
  try {
    const p = new URLSearchParams(typeof location !== 'undefined' ? location.search : '');
    normQ = p.get('norm') ?? '';
    namaQ = p.get('nama') ?? '';
  } catch {
    /* abaikan */
  }
  return {
    norm: pickResepId([val('#norm'), val('#no_rm'), normQ]),
    nama: pickResepId([val('#nama_pasien'), val('#nama'), namaQ]),
  };
}

/** Timeout fetch envelope pasien (pola AbortController+setTimeout casemixApi.fetchTimeout). */
export const PASIEN_INFO_FETCH_TIMEOUT_MS = 5000;

function safePasienFromDom(): PasienInfo {
  try {
    return pasienFromDom();
  } catch {
    return { norm: '', nama: '' };
  }
}

export async function fetchPasienInfo(resepId: string): Promise<PasienInfo> {
  // Cache per resepId + TTL: klik berulang sesi yang sama tidak fetch ulang.
  // Hanya envelope yang benar-benar dijawab server (resp.ok + json ter-parse)
  // yang boleh mengisi cache — termasuk hasil kosong dari envelope valid.
  // Gagal/timeout/abort/json rusak TIDAK di-cache, supaya klik berikutnya
  // mencoba fetch lagi (satu kegagalan jaringan tidak mengunci TTL 5 menit).
  const hit = cachedPasienInfo(pasienCache, resepId);
  if (hit) return hit;
  const fromDom = safePasienFromDom();
  let norm = fromDom.norm;
  let nama = fromDom.nama;
  // Timeout keras 5 dtk (AbortController ala casemixApi.fetchTimeout): fetch
  // envelope yang macet tidak boleh menggantung pemanggil selamanya.
  const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = ctrl
    ? setTimeout(() => {
        try {
          ctrl.abort();
        } catch {
          /* abaikan */
        }
      }, PASIEN_INFO_FETCH_TIMEOUT_MS)
    : undefined;
  let envelopeAnswered = false;
  try {
    const resp = await fetch(
      '/inventory/resep/akses/penerimaan?type=ajax&opsi=data-resep-new&q=1&id=' +
        encodeURIComponent(resepId),
      {
        credentials: 'include',
        cache: 'no-store',
        ...(ctrl ? { signal: ctrl.signal } : {}),
      },
    );
    if (resp.ok) {
      const env = (await resp.json()) as Record<string, unknown>;
      if (!norm) norm = pickStr(env, 'NO_RM', 'NORM', 'no_rm', 'norm');
      if (!nama) nama = pickStr(env, 'NAMA_PAS', 'NAMA_PASIEN', 'nama_pasien', 'NAMA');
      // Sampai sini server benar-benar menjawab & json ter-parse → boleh cache.
      envelopeAnswered = true;
    }
  } catch {
    /* envelope gagal/timeout — payload pasien opsional, tetap enqueue */
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
  // Gagal jawab: jangan timpa cache (klik berikutnya fetch lagi).
  if (envelopeAnswered) pasienCache = makePasienInfoCacheEntry(resepId, { norm, nama });
  return { norm, nama };
}

/* ── Pusat: baca sekali per resep, gabung ala applyCentral versi tunggal ── */

async function applyCentralForResep(
  resepId: string,
  central: Record<string, boolean>,
): Promise<void> {
  // Mark klik user (non-cermin) yang sudah ada untuk resep ini: pusat tidak
  // boleh menambah cermin slug lain di sampingnya (lihat decideCentralAction).
  const userMarkSlugs = new Set<FarmasiSlug>();
  for (const slug of FARMASI_SLUGS) {
    const existing = loadMarkMap(slug)[resepId];
    if (existing && !existing.fromCentral) userMarkSlugs.add(slug);
  }
  for (const slug of FARMASI_SLUGS) {
    const item = loadMarkMap(slug)[resepId];
    const action = decideCentralAction({
      centralHas: !!central[slug],
      localPresent: !!item,
      localFromCentral: !!item?.fromCentral,
      hasUnmark: readUnmarks(slug)[resepId] !== undefined,
      hasPending: (await pendingIds(slug).catch(() => new Set<string>())).has(resepId),
      hasOtherUserMark: [...userMarkSlugs].some((s) => s !== slug),
    });
    if (action === 'set-central') {
      setMark(slug, resepId, undefined, Date.now(), true);
    } else if (action === 'forget') {
      forgetMark(slug, resepId);
    }
  }
}

async function refreshCentral(resepId: string): Promise<void> {
  if (!resepId || centralFetchedFor === resepId || centralInflightFor === resepId) return;
  if (centralTriedFor === resepId && Date.now() - centralTriedAt < CENTRAL_RETRY_MS) return;
  // Resep berganti (navigasi SPA tanpa reload): cache pusat pasien lama dibuang.
  if (centralFetchedFor !== resepId) centralCache = null;
  centralTriedFor = resepId;
  centralTriedAt = Date.now();
  centralInflightFor = resepId;
  try {
    // Kontrak baru: null = ada slug gagal dimuat/offline (bukan "kosong").
    const fetched = await fetchFarmasiMarkBatch(resepId);
    // Fitur bisa di-stop (toggle OFF) saat fetch masih berjalan: jangan tulis
    // cache/paint setelah teardown, dan jangan pakai hasil run yang sudah basi.
    if (!started || centralInflightFor !== resepId) return;
    if (fetched === null) return; // offline/gagal — pakai lokal saja, jangan tandai fetched
    centralCache = fetched;
    centralFetchedFor = resepId;
    await applyCentralForResep(resepId, fetched);
    paintAll();
  } catch {
    /* throw = offline — state lokal tetap dipakai */
  } finally {
    if (centralInflightFor === resepId) centralInflightFor = '';
  }
}

/* ── Klik opsi: eksklusif + toggle-off, lokal dulu lalu enqueue ─────────── */

function choose(clicked: FarmasiSlug): void {
  const resepId = resolveResepId();
  if (!resepId) {
    try {
      alert(RESEP_ID_NOT_FOUND_MESSAGE);
    } catch {
      /* tanpa alert (test) */
    }
    return;
  }
  // Generasi sesi: stop()/start ulang saat alur async berjalan tidak boleh
  // melanjutkan paint/update ke UI yang baru.
  const gen = runGen;

  const presenceBefore = effectivePresence(resepId);
  const after = toggleExclusivePresence(presenceBefore, clicked);
  const next = activeSlugFromPresence(after);

  // 1) Lokal DULU (sinkron): set yang dipilih, lepas yang lain yang aktif.
  for (const slug of FARMASI_SLUGS) {
    if (slug === next) {
      setMark(slug, resepId);
      clearUnmark(slug, resepId);
    } else if (presenceBefore[slug]) {
      removeMark(slug, resepId);
    }
  }
  // Status pending terlihat sejak klik (paintAll menyinkronkannya ke tombol/badge).
  outboxStatus = 'pending';
  // Pasangan status↔resep diset lebih dulu agar paintAll tidak menganggap ini
  // navigasi resep dan memicu refresh yang membaca outbox sebelum enqueue.
  outboxStatusResepId = resepId;
  // Invalidasi refresh yang mungkin masih membaca state SEBELUM klik ini.
  outboxRefreshSeq += 1;
  paintAll();
  closePopover();

  // 2) Antrekan SEGERA dari data yang sudah ada di DOM — tanpa menunggu
  //    envelope pasien. Info pasien menyusul di latar lewat updateInfo.
  const domInfo = safePasienFromDom();
  const payload = {
    norm: domInfo.norm || undefined,
    nama: domInfo.nama || undefined,
    user: readPetugas(),
  };
  void (async () => {
    let enqueueFailed: boolean;
    try {
      const jobs: Promise<unknown>[] = [];
      for (const slug of FARMASI_SLUGS) {
        if (slug === next) jobs.push(enqueue(slug, resepId, true, payload));
        else if (presenceBefore[slug]) jobs.push(enqueue(slug, resepId, false, payload));
      }
      const results = await Promise.allSettled(jobs);
      if (!started || gen !== runGen) return;
      // Kegagalan enqueue TIDAK ditelan diam: settledOutboxStatus → failed terlihat.
      enqueueFailed = settledOutboxStatus(results) === 'failed';
      if (enqueueFailed) {
        // failed karena enqueue rejected harus bertahan sampai enqueue sukses
        // berikutnya — refresh kosong tidak boleh menghapusnya.
        outboxFailedResepId = resepId;
        outboxStatusResepId = resepId;
        outboxStatus = 'failed';
        paintAll();
      } else if (outboxFailedResepId === resepId) {
        outboxFailedResepId = null;
      }
    } catch {
      if (!started || gen !== runGen) return;
      enqueueFailed = true;
      outboxFailedResepId = resepId;
      outboxStatusResepId = resepId;
      outboxStatus = 'failed';
      paintAll();
    }

    if (!started || gen !== runGen) return;

    // Antrean sudah durable di outbox. Picu flush best-effort sekarang agar
    // mark cepat sampai ke server; bila gagal/offline, heartbeat/alarm akan
    // menyusul tanpa menghapus antrean.
    if (!enqueueFailed) {
      requestFarmasiFlush();
      await refreshOutboxStatus(resepId);
    }
    if (!started || gen !== runGen) return;

    // Info pasien best-effort di latar: timeout 5 dtk + cache di fetchPasienInfo.
    try {
      const info = await fetchPasienInfo(resepId);
      if (!started || gen !== runGen) return;
      if (info.norm || info.nama) {
        await Promise.allSettled(
          FARMASI_SLUGS.map((slug) =>
            updateInfo(slug, resepId, { norm: info.norm, nama: info.nama }),
          ),
        );
        if (!started || gen !== runGen) return;
        if (!enqueueFailed) await refreshOutboxStatus(resepId);
      }
    } catch {
      /* info pasien opsional — antrean sudah tersimpan */
    }
  })();
}

/* ── Mount (pola cpptReader.mount + ownHost) ─────────────────────────────── */

/** Fieldset sendiri bila section Antrian Farmasi tidak ada di halaman. */
function ownHost(): HTMLElement | null {
  try {
    if (!document.body) return null;
    const fieldset = document.createElement('fieldset');
    fieldset.id = OWN_FIELDSET_ID;
    fieldset.style.cssText = 'margin-top:6px;';
    fieldset.innerHTML = '<legend>Penanda Farmasi</legend>';

    const td = Array.from(document.querySelectorAll<HTMLTableCellElement>('td[valign="top"]')).find(
      (c) => c.querySelector('fieldset#perhatian, fieldset[id="perhatian"]'),
    );
    if (td) {
      td.appendChild(fieldset);
      return fieldset;
    }
    const form = document.querySelector('form');
    if (form) {
      form.prepend(fieldset);
      return fieldset;
    }
    const panel = document.querySelector('.card-body, .panel-body, .form-horizontal');
    if (panel) {
      panel.prepend(fieldset);
      return fieldset;
    }
    fieldset.style.cssText =
      'position:fixed;top:60px;right:12px;z-index:9999;background:#fff;border:1px solid #ccc;border-radius:8px;padding:8px;box-shadow:0 2px 8px rgba(0,0,0,.15);';
    document.body.appendChild(fieldset);
    return fieldset;
  } catch {
    return null;
  }
}

function buildPopover(): HTMLElement {
  const pop = el('div');
  pop.id = POP_ID;
  pop.style.display = 'none';
  // display diatur open/closePopover; CSS #ext-farmasi-mark-popover hanya styling.
  pop.setAttribute('role', 'menu');
  pop.setAttribute('aria-label', 'Tandai Farmasi');
  for (const slug of FARMASI_SLUGS) {
    const item = document.createElement('button');
    item.type = 'button';
    item.className = 'ext-farmasi-pop-item';
    item.setAttribute('data-ext-farmasi-slug', slug);
    item.setAttribute('role', 'menuitemradio');
    item.setAttribute('aria-checked', 'false');
    item.textContent = FARMASI_LABELS[slug];
    item.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      choose(slug);
    });
    pop.appendChild(item);
  }
  return pop;
}

function mount(allowOwn: boolean): boolean {
  if (document.getElementById(ROW_ID)) return true;

  // Dahulukan section Antrian Farmasi (dibuat penjualanResepAntrian/farmasiAntrolShift,
  // bisa muncul belakangan) — baru buat fieldset sendiri bila memang tak ada.
  let host = document.getElementById('ext-antrian-fieldset');
  if (!host) {
    if (!allowOwn) return false;
    host = ownHost();
  }
  if (!host) return false;

  const row = el('div', 'display:flex;flex-wrap:wrap;align-items:center;margin-top:4px;');
  row.id = ROW_ID;

  const localBadge = document.createElement('span');
  localBadge.id = LOCAL_BADGE_ID;
  localBadge.className = 'ext-farmasi-badge';
  localBadge.style.display = 'none';
  row.appendChild(localBadge);

  const btn = document.createElement('button');
  btn.id = BTN_ID;
  btn.type = 'button';
  btn.className = 'btn ext-farmasi-mark-btn';
  btn.setAttribute('aria-haspopup', 'menu');
  btn.setAttribute('aria-expanded', 'false');
  btn.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (isPopoverOpen()) closePopover();
    else openPopover();
  });
  row.appendChild(btn);

  const syncBtn = document.createElement('button');
  syncBtn.id = SYNC_BTN_ID;
  syncBtn.type = 'button';
  syncBtn.className = 'btn ext-farmasi-mark-sync-btn';
  syncBtn.textContent = '↻ Sinkron Penanda';
  syncBtn.title = 'Kirim antrean penanda farmasi ke server sekarang';
  syncBtn.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    void runManualFarmasiSync();
  });
  row.appendChild(syncBtn);

  const syncStatus = document.createElement('span');
  syncStatus.id = SYNC_STATUS_ID;
  row.appendChild(syncStatus);

  host.appendChild(row);

  if (!document.getElementById(POP_ID)) {
    document.body?.appendChild(buildPopover());
  }

  // paintAll juga menyinkronkan status antrean resep ini (termasuk entry
  // pending dari sesi sebelumnya) saat pasangan resep↔status belum cocok.
  paintAll();
  return true;
}

/* ── start/stop (pola cpptReader) ────────────────────────────────────────── */

function scheduleObservePaint(gen: number): void {
  if (observerTimer !== undefined) return;
  observerTimer = window.setTimeout(() => {
    observerTimer = undefined;
    if (!started || gen !== runGen) return;
    // Fieldset bisa baru saja muncul (atau target lama terlepas): persempit
    // pengamatan SEBELUM paint. Setelah target=fieldset, mutasi di luar
    // fieldset (tabel obat dsb.) tidak lagi mengantrekan paint ini.
    retargetObserver();
    // Bar antrian bisa di-render ulang (innerHTML) kapan saja: pastikan row
    // masih ada (di host antrian bila sudah muncul) + badge jadi anak pertama.
    if (!document.getElementById(ROW_ID)) mount(false);
    paintAll();
  }, 120);
}

/**
 * Target observer dipersempit ke #ext-antrian-fieldset bila ada (badge hanya
 * perlu dipulihkan saat fieldset/bar di-render ulang di dalamnya); fallback
 * body hanya selama fieldset belum ada. Dipindah begitu fieldset muncul:
 * disconnect target lama lalu observe yang baru (satu instance, tanpa dobel).
 */
function retargetObserver(): void {
  if (!observer) return;
  try {
    const fieldset = document.getElementById('ext-antrian-fieldset');
    const target = fieldset ?? document.body;
    if (!target || observerEl === target) return;
    observer.disconnect();
    observer.observe(target, { childList: true, subtree: true });
    observerEl = target;
  } catch {
    /* DOM stub (unit test) */
  }
}

/* ── Copy/salinan resep: rebuild format global ─────────────────────────
 * Halaman native copy resep: tabel metadata (label | : nilai) lalu tabel
 * obat per item 3 baris (baris "R/n", baris nama+"Jml:", baris aturan) —
 * dan server mencetak tiap item DUA kali. Parser di bawah membaca pola itu
 * lalu me-dedupe item identik berbasis key (urutan pertama dipertahankan)
 * agar daftar obat hasil rebuild mengikuti format resep asli (satu daftar).
 * Bila struktur tak dikenali (obat kosong) → jalur badge lama persis
 * seperti semula.
 *
 * Catatan wiring badge: jalur copy/salinan di file ini memasang badge manual
 * (kesempatan kedua 8 dtk + beforeprint) alih-alih memakai
 * `wireResepPrintMarkBadge` global karena tiap jalur butuh anchor dan
 * lifecycle sendiri (listener dilepas saat stop lewat copyPrintBeforePrint,
 * guard gen/started, host di-query ulang). Helper global tidak mengekspos
 * kebutuhan itu; menyatukannya berarti mengubah kontrak bersama untuk empat
 * pemakaian dengan perilaku berbeda. */

/** Escape HTML untuk builder tabel copy (salinan esc resepPrintFormat). */
function copyEsc(s: unknown): string {
  return String(s ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string,
  );
}

/** Kop default format global bila halaman native tidak punya blok kop. */
const DEFAULT_PRINT_HEADER: ResepPrintHeader = {
  logoSrc: '/assets/images/logo/Kota Jambi.png',
  hospitalName: 'RSUD H. ABDUL MANAP',
  subHtml:
    'Jl. Sk. Rd. Syahbudin, Mayang Mangurai, Alam Barajo, Kota Jambi<br/>Telp: (0741) 5910190',
};

/** Root cetak yang didukung rebuild: `.halaman` (copy/resep asli) atau `.page` (salinan/telaah native). */
function isPrintRoot(el: Element): boolean {
  return el.classList.contains('halaman') || el.classList.contains('page');
}

/**
 * Root cetak halaman: `.halaman`/`.page` bila ada; kalau tidak, blok terluar
 * yang memuat tabel cetak (halaman native tanpa class root baku), fallback body.
 */
function findPrintRoot(): Element | null {
  try {
    const direct = document.querySelector('.halaman, .page');
    if (direct) return direct;
    const body = document.body;
    if (!body) return null;
    const blocks = Array.from(body.querySelectorAll('div, section, main, center'));
    const withTable = blocks.filter((el) => el.querySelector('table'));
    return withTable.find((el) => !withTable.some((o) => o !== el && o.contains(el))) ?? body;
  } catch {
    return null;
  }
}

/**
 * Baca kop native halaman cetak (logo, nama RS, baris alamat) lalu lengkapi
 * dengan default RS. Dipakai bersama oleh rebuild copy dan fallback
 * header-only salinan agar kedua jalur menghasilkan header yang sama.
 */
function readNativePrintHeader(host: Element): ResepPrintHeader {
  const kop = host.querySelector('.kop') || host.querySelector('#head-cetak-logo');
  let { logoSrc, hospitalName, subHtml } = DEFAULT_PRINT_HEADER;
  if (!kop) return { logoSrc, hospitalName, subHtml };
  const img = kop.querySelector('img') || document.querySelector('#logo img');
  logoSrc = img?.getAttribute('src') || logoSrc;
  const namaEl = kop.querySelector('.nama') || kop.querySelector('b');
  hospitalName = (namaEl ? resepPrintTxt(namaEl) : '') || hospitalName;
  const alamatLines = Array.from(kop.querySelectorAll('.alamat'))
    .map((el) => resepPrintTxt(el))
    .filter(Boolean);
  if (alamatLines.length) subHtml = alamatLines.map(copyEsc).join('<br/>');
  return { logoSrc, hospitalName, subHtml };
}

/* ── Tabel copy/salinan (milik jalur copy di file ini, BUKAN global) ──
 * Baris metadata & tabel bawah mengikuti format resep asli, dengan
 * rantai label gabungan agar terbaca di halaman copy resep
 * (mis. "Nama Dokter", "Unit Asal", "Tanggal Resep"). Header, daftar
 * obat, antrian, dan mark tetap dari modul global resepPrintFormat. */

type CopyPrintRow = [string, string, string];

/** Baris metadata pasien/dokter + teks diagnosa dari peta label halaman. */
function copyBuildRows(
  metaMap: Map<string, string>,
  noSep: string,
  diagnosisUtama: string[],
  diagnosisSekunder: string[],
): { patientRows: CopyPrintRow[]; doctorRows: CopyPrintRow[]; diagnosisText: string } {
  const getMeta = (label: string): string => metaMap.get(label) ?? '';
  const look = (re: RegExp): string => {
    for (const k of metaMap.keys()) if (re.test(k)) return metaMap.get(k) || '';
    return '';
  };

  const jk = getMeta('Jenis Kelamin');
  const jkShort = /^perempuan$/i.test(jk) ? 'P' : /^laki-laki$/i.test(jk) ? 'L' : jk;
  const pasienJK = (getMeta('Nama Pasien') || '-') + (jk ? ' (' + jkShort + ')' : '');
  const ruangVal = getMeta('Ruangan') || getMeta('Ruangan/Poli') || getMeta('Unit Asal') || '';
  const dokterRuang =
    (getMeta('Dokter Pengirim') || getMeta('Dokter') || getMeta('Nama Dokter') || '-') +
    (ruangVal ? ' / ' + ruangVal : '');

  const alergi = look(/alergi/i);
  const bb = look(/berat|\bbb\b/i);
  const bbTxt = bb ? (/\bkg\b/i.test(bb) ? bb : bb + ' kg') : '- kg';
  const alergiBB = (alergi ? alergi : '-') + ' / ' + (bb ? 'BB ' + bbTxt : bbTxt);

  const patientRows: CopyPrintRow[] = [
    ['Pasien', pasienJK, ''],
    ['No. RM', getMeta('No. RM'), ''],
    ['No. SEP', noSep || getMeta('No. SEP') || getMeta('No SEP') || getMeta('No.SEP') || '-', ''],
    ['No. Kartu', getMeta('No. Kartu') || getMeta('No.Kartu') || '-', ''],
    [
      'Tgl. Lahir',
      getMeta('Tanggal Lahir') || getMeta('Tanggal lahir') || getMeta('Tgl. Lahir/Umur') || '-',
      '',
    ],
    ['Alergi & BB', alergiBB, ''],
    ['Alamat', getMeta('Alamat') || '-', 'long'],
  ];

  const doctorRows: CopyPrintRow[] = [
    ['Dokter', dokterRuang, ''],
    ['SIP', getMeta('SIP') || getMeta('SIP Dokter') || '-', ''],
    ['No Resep', getMeta('No. Resep') || getMeta('No Resep') || '-', ''],
    ['Ruangan', ruangVal || '-', ''],
    [
      'Tanggal',
      getMeta('Tanggal') || getMeta('Tanggal & Jam') || getMeta('Tanggal Resep') || '-',
      '',
    ],
    ['Penjamin', getMeta('Penjamin') || '-', ''],
  ];

  const diagValues = [
    ...(diagnosisUtama.length ? [diagnosisUtama.join(', ')] : []),
    ...(diagnosisSekunder.length ? [diagnosisSekunder.join(', ')] : []),
  ];
  // Tanpa data detail, pakai Diagnosa dari halaman cetak (bila ada).
  const diagMeta = look(/^diagnosa/i);
  const diagnosisText = diagValues.join(', ') || (diagMeta && diagMeta !== '-' ? diagMeta : '');

  return { patientRows, doctorRows, diagnosisText };
}

/** Kepala kolom tabel admin dari tabel sumber (filter sel kosong, tambah Paraf). */
function copyAdminHeads(adminTable: Element | null | undefined): string[] {
  const heads: string[] = adminTable
    ? Array.from(adminTable.querySelectorAll('tr:first-child td'))
        .map((td) => resepPrintTxt(td))
        .filter(Boolean)
    : ['Hitung', 'Timbang', 'Kemas'];
  if (!heads.some((h) => /paraf/i.test(h))) heads.push('Paraf');
  return heads;
}

/** Daftar baku checklist telaah (halaman tanpa form checklist). */
const COPY_DEFAULT_TELAAH_RESEP: string[][] = [
  ['1', 'Kejelasan Tulisan'],
  ['2', 'Benar nama pasien'],
  ['3', 'Benar nama obat'],
  ['4', 'Benar dosis'],
  ['5', 'Benar waktu dan frekuensi pemberian'],
  ['6', 'Benar aturan minum obat'],
  ['7', 'Ada atau tidaknya interaksi obat'],
  ['8', 'Ada atau tidaknya kontraindikasi'],
  ['9', 'Ada atau tidaknya polifarmasi'],
  ['10', 'Ada atau tidaknya duplikasi'],
];

const COPY_DEFAULT_TELAAH_OBAT: string[][] = [
  ['1', 'Benar identitas pasien'],
  ['2', 'Benar ketepatan obat'],
  ['3', 'Benar dosis'],
  ['4', 'Benar rute pemberian'],
  ['5', 'Benar waktu pemberian'],
  ['6', 'Kesesuaian obat dengan formularium'],
];

/** Isi checklist kosong dengan daftar baku. */
function copyEnsureChecklistDefaults(telaahResep: string[][], telaahObat: string[][]): void {
  if (!telaahResep.length) telaahResep.push(...COPY_DEFAULT_TELAAH_RESEP.map((r) => [...r]));
  if (!telaahObat.length) telaahObat.push(...COPY_DEFAULT_TELAAH_OBAT.map((r) => [...r]));
}

/** Teks footer cetak dari halaman (fallback baku). */
function copyFooterText(page: Element): string {
  const footerEl = Array.from(page.querySelectorAll('center, strong')).find((el) =>
    /Obat tidak boleh diganti/i.test(resepPrintTxt(el)),
  );
  return footerEl ? resepPrintTxt(footerEl) : 'Obat tidak boleh diganti tanpa sepengetahuan Dokter';
}

/**
 * Adaptive density: ukur ulang di 0/400/1500ms (font/gambar/data async
 * siap belakangan) — sekali ukur terlalu awal bisa melewati 241mm.
 */
function copySettleDensity(page: Element): void {
  // A4: 297mm ≈ 1122px. scrollHeight = konten + padding preview; meluap
  // hanya bila konten melebihi area cetak A4 (297mm - margin 16mm).
  // Target lama (866) milik kertas sempit 105x241mm → A4 selalu compact/ultra.
  const TARGET = 1120;
  const settle = (): void => {
    page.classList.remove('compact', 'ultra');
    if (page.scrollHeight > TARGET) {
      page.classList.add('compact');
      void (page as HTMLElement).offsetHeight;
      if (page.scrollHeight > TARGET) {
        page.classList.remove('compact');
        page.classList.add('ultra');
      }
    }
  };
  settle();
  setTimeout(settle, 400);
  setTimeout(settle, 1500);
}

/** CSS kartu metadata (dipakai copy resep dan salinan resep). */
const COPY_META_CSS = [
  '.tm-card{background:#fff;padding:2px 0 4px;margin-bottom:4px;font-size:11px;border-bottom:0.5pt solid #333}',
  '.tm-card--small .tm-label{font-size:9px!important}',
  '.tm-card--small .tm-val{font-size:10px!important}',
  '.tm-col{display:flex;flex-direction:column;gap:3px}',
  '.tm-row{display:grid;grid-template-columns:35% 65%;column-gap:4px;align-items:start}',
  '.tm-card--left .tm-row{grid-template-columns:20% 65%}',
  '.tm-card--right .tm-row{grid-template-columns:30% 65%}',
  '.tm-label{color:#5b6470;font-size:10px;line-height:1.25;text-align:left}',
  '.tm-val{color:#000;line-height:1.25;word-wrap:break-word;overflow-wrap:anywhere}',
  '.tm-row.long{display:grid}',
  '.tm-row.long .tm-label{display:block}',
  '.tm-meta-grid{display:grid;grid-template-columns:minmax(0,1.5fr) minmax(0,1fr);gap:6px;align-items:start}',
];

/** Salinan: samakan ukuran cetak/preview dengan format native A4
 *  (Times New Roman 9pt, margin 8mm) tanpa mengubah struktur/label. */
function scaleCopyPrintCss(css: string): string {
  const pxToPt: Record<string, string> = { '11': '9', '10': '8.2', '9': '8', '8': '7.5' };
  return css
    .replace(/width:105mm!important/g, 'width:210mm!important')
    .replace(/max-height:241mm/g, 'max-height:none')
    .replace(/padding:0 3mm/g, 'padding:0 8mm')
    .replace(/@page\{size:105mm 241mm;margin:0\}/g, '@page{size:A4 portrait;margin:8mm}')
    .replace(/font-family:Arial,Helvetica,sans-serif/g, 'font-family:"Times New Roman",Times,serif')
    .replace(/font-size:(\d+(?:\.\d+)?)px/g, (m, n: string) =>
      pxToPt[n] ? `font-size:${pxToPt[n]}pt` : m,
    );
}

/** CSS body format global (metadata, tabel, catatan, footer) — pasangan installResepPrintFormatStyle. */
function installCopyBodyStyle(besar = false): void {
  const SID = 'ext-resep-print-body-style';
  if (document.getElementById(SID)) return;
  document.head.appendChild(
    Object.assign(document.createElement('style'), {
      id: SID,
      textContent: (besar ? scaleCopyPrintCss : (x: string) => x)(
        [
          '/* PRINT: 105x241mm */',
          '#telaah-resep{display:none!important}',
          'body{background:#e6e6e6}',
          '.halaman{box-sizing:border-box;width:105mm!important;max-width:220mm!important;height:auto!important;max-height:241mm;margin:0 auto!important;padding:8mm!important;background:#fff;box-shadow:0 1px 6px rgba(0,0,0,.25)}',
          '@page{size:105mm 241mm;margin:0}',
          '.halaman *{box-sizing:border-box;font-size:11px!important}',
          '.halaman{font-family:Arial,Helvetica,sans-serif;font-size:11px;line-height:1.25;color:#000;background:#fff;-webkit-print-color-adjust:exact;print-color-adjust:exact}',
          /* Metadata cards */
          ...COPY_META_CSS,
          /* Main 2-col */
          '.t-main{display:grid;grid-template-columns:62% 38%;gap:6px;align-items:start}',
          '.t-main.t-main-single{grid-template-columns:100%}',
          '.t-left,.t-right{display:flex;flex-direction:column;gap:5px;min-width:0}',
          '.t-right .t-check{margin-bottom:0}',
          /* Catatan */
          '.t-catatan{margin-bottom:8px;border:1px solid #f87171;border-radius:4px;padding:4px 6px;background:#fef2f2}',
          '.t-catatan-title{font-weight:700;font-size:10px;color:#b91c1c;margin-bottom:2px}',
          '.t-catatan-body{font-size:11px;color:#7f1d1d;line-height:1.35;white-space:normal}',
          /* Baris obat gaya telaah: putus-putus + Jml pojok kanan. Prefix
             .halaman .t-meds (0,3,0) agar menang dari CSS global
             .halaman .med-jml hijau dsb. (0,2,0) yang dipasang sesudahnya. */
          '.halaman .t-meds .med{display:flex;flex-wrap:wrap;align-items:baseline;gap:0 2mm;padding:1.6mm 0;border-bottom:.5px dotted #999;margin-bottom:0}',
          '.halaman .t-meds .med-line{display:flex;flex:1 1 100%;align-items:baseline;gap:0 1.5mm;min-width:0;text-align:left}',
          '.halaman .t-meds .med-no{width:9mm;flex:none;font-weight:700}',
          '.halaman .t-meds .med-name{flex:1;min-width:0;font-weight:400}',
          '.halaman .t-meds .med-jml{flex:none;white-space:nowrap;margin-left:auto;font-weight:400;color:#000}',
          '.halaman .t-meds .med-aturan{flex-basis:100%;margin:0 0 0 11mm;font-size:8.5pt;color:#000}',
          '.halaman .t-meds .med-jadiracik{margin-left:11mm;font-size:8.5pt;font-weight:400}',
          /* Tables */
          'table{width:100%;border-collapse:collapse;font-size:10px}',
          '.halaman th,.halaman td{border:0.5pt solid #333;padding:1px 3px;font-weight:400;font-size:10px!important;line-height:1.2}',
          'thead th{font-weight:400}',
          '.yt{width:32px;text-align:center}',
          '.num{width:16px;text-align:center}',
          '.l{text-align:left}',
          '.c{text-align:center}',
          '.half{width:50%}',
          '.third{width:33.333%}',
          '.twothird{width:66.667%}',
          '.blk{height:40px;padding:.5pt 3px}',
          '.blk2{min-height:10px}',
          '.blk3{min-height:35px}',
          '.blk4{height:40px;padding:.5pt 3px}',
          '.t-lampiran{margin-top:0}',
          '.t-sub{text-align:center;font-size:10px!important;margin:3px 0}',
          /* Footer */
          '.t-footer{margin-top:10px;text-align:center;font-weight:700;font-style:italic;font-size:11px}',
          '.t-print{margin-top:24px;display:flex;gap:8px}',
          '.t-btn{border:1px solid #d1d5db;background:#fff;border-radius:6px;padding:6px 14px;font-size:11px;cursor:pointer}',
          '.t-btn:hover{background:#f9fafb}',
          '@media print{body{background:#fff}.halaman{margin:0!important;padding:0!important;box-shadow:none!important;min-height:0!important}.no-print{display:none!important}}',
          /* ADAPTIVE DENSITY (body) */
          '.halaman.compact .tm-card{padding:1px 0 2px;margin-bottom:2px}',
          '.halaman.compact .tm-col{gap:2px}',
          '.halaman.compact .tm-label{font-size:9px!important}',
          '.halaman.compact .tm-val{font-size:10px!important}',
          '.halaman.compact .t-main{gap:4px}',
          '.halaman.compact .t-left,.halaman.compact .t-right{gap:3px}',
          '.halaman.compact .blk{height:30px}',
          '.halaman.compact .blk3{min-height:25px}',
          '.halaman.compact .blk4{height:30px}',
          '.halaman.compact .t-lampiran{margin-top:0}',
          '.halaman.compact .t-footer{margin-top:6px}',
          '.halaman.ultra .tm-card{padding:1px 0;margin-bottom:1px}',
          '.halaman.ultra .tm-col{gap:1px}',
          '.halaman.ultra .tm-label{font-size:8px!important}',
          '.halaman.ultra .tm-val{font-size:9px!important}',
          '.halaman.ultra .t-main{gap:3px}',
          '.halaman.ultra .t-left,.halaman.ultra .t-right{gap:2px}',
          '.halaman.ultra .blk{height:30px}',
          '.halaman.ultra .blk3{min-height:20px}',
          '.halaman.ultra .blk4{height:30px}',
          '.halaman.ultra .t-lampiran{margin-top:0}',
          '.halaman.ultra .t-footer{margin-top:4px;font-size:10px!important}',
        ].join('\n'),
      ),
    }),
  );
}

/** Shell halaman cetak A4 + tipografi native untuk halaman yang tidak
 *  di-rebuild (copy badge-only): print preview mengikuti salinan, struktur
 *  dan tabel native lama tidak disentuh. */
function installResepPrintShellStyle(): void {
  const SID = 'ext-resep-print-shell';
  if (document.getElementById(SID)) return;
  document.head.appendChild(
    Object.assign(document.createElement('style'), {
      id: SID,
      textContent: [
        '/* PRINT: shell A4 native (tanpa rebuild) */',
        '@page{size:A4 portrait;margin:8mm}',
        'body{background:#e6e6e6}',
        '.halaman,.page,.ext-print-root{box-sizing:border-box;width:100%!important;max-width:220mm!important;height:auto!important;max-height:none!important;margin:0 auto!important;padding:8mm!important;background:#fff;box-shadow:0 1px 6px rgba(0,0,0,.25);font-family:"Times New Roman",Times,serif;font-size:9pt;line-height:1.25;color:#000}',
        '.halaman *,.page *,.ext-print-root *{box-sizing:border-box}',
        '.halaman .t-hname,.page .t-hname,.ext-print-root .t-hname{font-size:14pt!important}',
        '.halaman .t-hsub,.page .t-hsub,.ext-print-root .t-hsub{font-size:8pt!important}',
        '.halaman .t-title,.page .t-title,.ext-print-root .t-title{font-size:11.5pt!important;text-decoration:underline;text-transform:uppercase}',
        '@media print{body{background:#fff}.halaman,.page,.ext-print-root{margin:0!important;padding:0!important;box-shadow:none!important;min-height:0!important;max-width:none!important;width:auto!important}}',
      ].join('\n'),
    }),
  );
}

/** Tipografi salinan mengikuti format native A4 (judul 11.5pt garis bawah,
 *  nama RS 14pt, sub-header 8pt) — hanya ukuran, struktur tetap format global. */
function installSalinanTypoStyle(): void {
  if (document.getElementById('ext-resep-salinan-typo')) return;
  document.head.appendChild(
    Object.assign(document.createElement('style'), {
      id: 'ext-resep-salinan-typo',
      textContent: [
        '.halaman .t-hname,.page .t-hname{font-size:14pt!important}',
        '.halaman .t-hsub,.page .t-hsub{font-size:8pt!important}',
        '.halaman .t-title,.page .t-title{font-size:11.5pt!important;text-decoration:underline}',
      ].join('\n'),
    }),
  );
}

/** Salinan resep: CSS kerangka halaman telaah A4 (Times 9pt, margin 8mm,
 *  kop/judul/pasien/daftar resep/kotak) — dipasang hanya di halaman salinan. */
function installSalinanTelaahStyle(): void {
  const SID = 'ext-resep-salinan-telaah';
  if (document.getElementById(SID)) return;
  document.head.appendChild(
    Object.assign(document.createElement('style'), {
      id: SID,
      textContent: [
        '/* PRINT: salinan resep — kerangka A4 telaah */',
        '@page{size:A4 portrait;margin:8mm}',
        'body{background:#e6e6e6}',
        '.halaman,.page{box-sizing:border-box;width:100%;max-width:210mm;min-height:297mm;margin:12px auto!important;padding:8mm!important;background:#fff;box-shadow:0 1px 6px rgba(0,0,0,.25);font-family:"Times New Roman",Times,serif;font-size:9pt;line-height:1.25;color:#000}',
        '.halaman *,.page *{box-sizing:border-box}',
        '.halaman [hidden],.page [hidden]{display:none!important}',
        '.halaman .judul,.page .judul{text-align:center;font-weight:bold;font-size:11.5pt;margin:2.5mm 0 2mm;text-decoration:underline;text-transform:uppercase}',
        /* Biodata pasien|dokter: pola kartu copy resep, ukuran native. */
        '.halaman .tm-meta-grid,.page .tm-meta-grid{display:grid;grid-template-columns:minmax(0,1.5fr) minmax(0,1fr);gap:6mm;align-items:start}',
        '.halaman .tm-card,.page .tm-card{background:#fff;padding:.5mm 0 1mm;margin-bottom:1mm;font-size:9pt}',
        '.halaman .tm-col,.page .tm-col{display:flex;flex-direction:column;gap:.6mm}',
        '.halaman .tm-row,.page .tm-row{display:grid;grid-template-columns:35% 65%;column-gap:1mm;align-items:start}',
        '.halaman .tm-card--left .tm-row,.page .tm-card--left .tm-row{grid-template-columns:20% 65%}',
        '.halaman .tm-card--right .tm-row,.page .tm-card--right .tm-row{grid-template-columns:30% 65%}',
        '.halaman .tm-label,.page .tm-label{color:#000;font-size:9pt!important;line-height:1.25;text-align:left}',
        '.halaman .tm-val,.page .tm-val{color:#000;font-size:9pt!important;line-height:1.25;word-wrap:break-word;overflow-wrap:anywhere}',
        '.halaman .tm-row.long,.page .tm-row.long{display:grid}',
        '.halaman .tm-row.long .tm-label,.page .tm-row.long .tm-label{display:block}',
        '.halaman .main,.page .main{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,76mm);column-gap:4mm;align-items:start;width:100%}',
        '.halaman .main.main--single,.page .main.main--single{grid-template-columns:minmax(0,1fr)}',
        '.halaman .main>div,.page .main>div{min-width:0}',
        '.halaman .rx-judul,.page .rx-judul{font-weight:bold;border-bottom:1px solid #000;padding-bottom:1mm;margin-bottom:1.5mm}',
        '.halaman .rx,.page .rx{display:flex;gap:2mm;padding:1.6mm 0;border-bottom:.5px dotted #999}',
        '.halaman .rx .no,.page .rx .no{width:9mm;flex:none;font-weight:bold}',
        '.halaman .rx .isi,.page .rx .isi{flex:1;min-width:0;overflow-wrap:break-word}',
        '.halaman .rx .sig,.page .rx .sig{display:inline;font-size:8.5pt;margin-left:2mm}',
        '.halaman .rx .racik-meta,.page .rx .racik-meta{font-size:8pt;color:#222;margin-top:.4mm}',
        '.halaman .rx .racik-item,.page .rx .racik-item{display:flex;justify-content:space-between;gap:2mm}',
        '.halaman .rx .jml,.page .rx .jml{flex:none;white-space:nowrap}',
        '.halaman .rx-catatan,.page .rx-catatan{margin-top:2mm;font-size:8.5pt;font-style:italic}',
        '.halaman table.kotak,.page table.kotak{width:100%;max-width:100%;border-collapse:collapse;font-size:8.2pt;margin-bottom:2.2mm}',
        '.halaman table.kotak.fixed,.page table.kotak.fixed{table-layout:fixed}',
        '.halaman table.kotak th,.halaman table.kotak td,.page table.kotak th,.page table.kotak td{border:1px solid #000;padding:.4mm 1.2mm;vertical-align:middle;overflow-wrap:break-word;word-break:normal;font-weight:400}',
        '.halaman table.kotak thead th,.page table.kotak thead th{font-weight:bold;text-align:left}',
        '.halaman table.kotak .judul-kotak,.page table.kotak .judul-kotak{text-align:center!important;font-weight:bold}',
        '.halaman table.kotak .wrap-any,.page table.kotak .wrap-any{overflow-wrap:anywhere}',
        '.halaman table.kotak .ruang td,.page table.kotak .ruang td{height:6mm;text-align:center}',
        '.halaman .bawah-kiri,.page .bawah-kiri{margin-top:3mm;width:100%}',
        '.halaman .hts,.page .hts{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));border:1px solid #000;width:100%}',
        '.halaman .hts .nk,.page .hts .nk{min-width:0;min-height:19mm;padding:.8mm 1.2mm;font-size:8.5pt}',
        '.halaman .hts .nk+.nk,.page .hts .nk+.nk{border-left:1px solid #000}',
        '.halaman .pr,.page .pr{display:block;margin-bottom:.8mm}',
        '.halaman .who,.page .who{display:flex;align-items:center;gap:1.4mm;min-width:0}',
        '.halaman .qr,.page .qr{display:block;flex:none;width:10mm;height:10mm;background:#f2f2f2}',
        '.halaman .nm2,.page .nm2{font-size:7pt;line-height:1.15;word-break:break-word;overflow-wrap:anywhere;min-width:0;text-align:left}',
        '.halaman .dokter,.page .dokter{display:flex;align-items:center;gap:3mm;margin-top:3mm;padding-top:2mm;border-top:1px solid #000}',
        '.halaman .dokter .nm,.page .dokter .nm{font-size:9pt;line-height:1.25;min-width:0}',
        '.halaman .ttd-space,.page .ttd-space{height:16mm}',
        '.halaman .dokter-nama,.page .dokter-nama{font-weight:bold;text-decoration:underline}',
        '.halaman .dokter-sip,.page .dokter-sip{font-size:7.5pt;font-style:italic}',
        '.halaman .paraf,.page .paraf{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);border:1px solid #000;margin-top:3mm;width:100%}',
        '.halaman .paraf .k,.page .paraf .k{min-width:0;min-height:18mm;padding:.8mm 1.2mm;font-size:8pt;text-align:center}',
        '.halaman .paraf .k+.k,.page .paraf .k+.k{border-left:1px solid #000}',
        '.halaman .paraf-space,.page .paraf-space{height:10mm}',
        '.halaman .t-footer,.page .t-footer{margin-top:3mm;text-align:center;font-weight:700;font-style:italic;font-size:9pt}',
        '.halaman .toolbar,.page .toolbar{width:100%;max-width:210mm;margin:12px auto 0;padding:0 4px;text-align:right}',
        '.halaman .toolbar button,.page .toolbar button{font:13px Arial,sans-serif;padding:7px 16px;cursor:pointer;border:1px solid #555;background:#fff;border-radius:4px}',
        '.halaman .toolbar button:hover,.page .toolbar button:hover{background:#f3f3f3}',
        '@media print{body{background:#fff}.halaman,.page{margin:0!important;padding:0!important;box-shadow:none!important;max-width:none!important;min-height:0!important;width:auto!important}.toolbar{display:none!important}.rx,.bawah-kiri,.dokter,.paraf{page-break-inside:avoid}}',
      ].join('\n'),
    }),
  );
}

interface CopyPrintData {
  header: ResepPrintHeader;
  title: string;
  /** Salinan: tanpa kotak tabel kosong (admin/lampiran/telaah/bawah). */
  minimal?: boolean;
  patientRows: CopyPrintRow[];
  doctorRows: CopyPrintRow[];
  diagnosisText: string;
  meds: ResepPrintMed[];
  catatan: string;
  adminHeads: string[];
  telaahResep: string[][];
  telaahObat: string[][];
  footerText: string;
  farmasiMarkHtml: string;
  /** Metadata mentah halaman (label → nilai) untuk kotak salinan. */
  metaMap?: Map<string, string>;
}

const copyMetaLine = (label: string, value: string, vClass = '', rowClass = ''): string =>
  '<div class="tm-row' +
  (rowClass ? ' ' + rowClass : '') +
  '">' +
  '<span class="tm-label">' +
  copyEsc(label) +
  ':</span>' +
  '<span class="tm-val' +
  (vClass ? ' ' + vClass : '') +
  '">' +
  (value && value.trim() ? copyEsc(value) : '-') +
  '</span>' +
  '</div>';

/** Kartu biodata pasien (pola copy resep) + baris diagnosa. */
function buildCopyPatientCard(rows: CopyPrintRow[], diagnosisText: string): string {
  return (
    '<section class="tm-card tm-card--small tm-card--left">' +
    '<div class="tm-col">' +
    rows.map(([l, v, rc]) => copyMetaLine(l, v, '', rc)).join('') +
    '<div class="tm-row long">' +
    '<span class="tm-label">Diagnosa:</span>' +
    '<span class="tm-val long-val">' +
    (diagnosisText ? copyEsc(diagnosisText) : '-') +
    '</span>' +
    '</div>' +
    '</div>' +
    '</section>'
  );
}

/** Kartu biodata dokter (pola copy resep). */
function buildCopyDoctorCard(rows: CopyPrintRow[]): string {
  return (
    '<section class="tm-card tm-card--right">' +
    '<div class="tm-col">' +
    rows.map(([l, v]) => copyMetaLine(l, v)).join('') +
    '</div>' +
    '</section>'
  );
}

/** Satu container biodata 2 kolom kiri-kanan (pasien | dokter). */
function buildCopyMetaGridHtml(
  patientRows: CopyPrintRow[],
  doctorRows: CopyPrintRow[],
  diagnosisText: string,
): string {
  return (
    '<div class="tm-meta-grid">' +
    buildCopyPatientCard(patientRows, diagnosisText) +
    buildCopyDoctorCard(doctorRows) +
    '</div>'
  );
}

const copyCheckTable = (title: string, rows: string[][]): string =>
  '<table class="t-check">' +
  '<thead><tr>' +
  '<th class="l" colspan="2">' +
  copyEsc(title) +
  '</th>' +
  '<th class="yt">Y/T</th>' +
  '</tr></thead><tbody>' +
  rows
    .map(
      ([num, item]) =>
        '<tr><td class="num">' +
        copyEsc(num) +
        '</td><td>' +
        copyEsc(item) +
        '</td><td class="yt"></td></tr>',
    )
    .join('') +
  '</tbody></table>';

/** HTML cetak lengkap format global (header + obat global; tabel bawah mengikuti resep asli). */
/**
 * Salinan resep: kerangka cetak halaman telaah A4 — kop, judul bergaris
 * bawah, data pasien 2 kolom, daftar resep + tanda tangan dokter di kiri,
 * kotak pelayanan/harga/keterangan di kanan. Isi memakai data hasil parsing.
 */
function buildSalinanTelaahHtml(data: CopyPrintData): string {
  // Baris obat gaya telaah: no | isi (+ sig) | Jml di pojok kanan.
  const rxHtml = data.meds
    .map((m) => {
      const no = '<span class="no">' + copyEsc(m.no) + '</span>';
      const name = m.raw
        ? '<span style="font-family:monospace;white-space:pre-wrap">' + copyEsc(m.name) + '</span>'
        : copyEsc(m.name);
      const sig = m.aturan ? '<div class="sig">' + copyEsc(m.aturan) + '</div>' : '';
      const jml = m.jml ? '<span class="jml">Jml: ' + copyEsc(m.jml) + '</span>' : '';
      if (m.subMeds && m.subMeds.length) {
        const items = m.subMeds
          .map(
            (sm) =>
              '<div class="racik-item"><span>' +
              copyEsc(sm.name) +
              '</span>' +
              (sm.jml ? '<span class="jml">Jml: ' + copyEsc(sm.jml) + '</span>' : '') +
              '</div>',
          )
          .join('');
        return (
          '<div class="rx">' +
          no +
          '<div class="isi"><div class="racik-meta">' +
          items +
          '</div>' +
          sig +
          '</div>' +
          jml +
          '</div>'
        );
      }
      return '<div class="rx">' + no + '<div class="isi">' + name + sig + '</div>' + jml + '</div>';
    })
    .join('');

  const catatan = data.catatan.trim()
    ? '<div class="rx-catatan">Catatan: ' +
      copyEsc(data.catatan)
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean)
        .join('<br/>') +
      '</div>'
    : '';

  return (
    buildResepPrintHeader(data.header) +
    data.farmasiMarkHtml +
    '<div class="judul">' +
    copyEsc(data.title) +
    '</div>' +
    buildCopyMetaGridHtml(data.patientRows, data.doctorRows, data.diagnosisText) +
    '<div class="main main--single">' +
    '<div>' +
    '<div class="rx-judul">Daftar Resep</div>' +
    rxHtml +
    catatan +
    '</div></div>' +
    (data.footerText.trim() ? '<div class="t-footer">' + copyEsc(data.footerText) + '</div>' : '') +
    '<div class="toolbar no-print"><button type="button" class="t-print-btn">Cetak</button></div>'
  );
}

function buildCopyPrintHtml(data: CopyPrintData): string {
  if (data.minimal === true) return buildSalinanTelaahHtml(data);
  const patientMetaHtml = buildCopyPatientCard(data.patientRows, data.diagnosisText);
  const doctorMetaHtml = buildCopyDoctorCard(data.doctorRows);

  const adminHtml =
    '<table class="t-admin">' +
    '<thead><tr>' +
    data.adminHeads.map((h) => '<th class="c">' + copyEsc(h) + '</th>').join('') +
    '</tr></thead><tbody><tr>' +
    Array.from({ length: data.adminHeads.length })
      .map(() => '<td class="blk"></td>')
      .join('') +
    '</tr></tbody></table>';

  // Grid lampiran 3 kolom: Srt. Rujuk Balik | Surat Iter | Hasil Lab.
  const lampiranHtml =
    '<table class="t-admin t-lampiran">' +
    '<thead><tr>' +
    '<th class="c third">Srt. Rujuk Balik</th>' +
    '<th class="c third">Surat Iter</th>' +
    '<th class="c third">Hasil Lab</th>' +
    '</tr></thead><tbody>' +
    '<tr><td class="blk"></td><td class="blk"></td><td class="blk"></td></tr>' +
    '</tbody></table>';

  const bawahHtml =
    '<table class="t-check">' +
    '<thead>' +
    '<tr><th class="c" colspan="2">Perubahan resep</th></tr>' +
    '<tr><th class="c half">Tertulis</th><th class="c half">Menjadi</th></tr>' +
    '</thead><tbody>' +
    '<tr><td class="blk4"></td><td class="blk4"></td></tr>' +
    '<tr><td class="c">Apoteker</td><td class="c">Disetujui Dokter</td></tr>' +
    '<tr><td class="blk4"></td><td class="blk4"></td></tr>' +
    '<tr><td class="c" colspan="2">Waktu Tunggu</td></tr>' +
    '<tr><td class="third">Masuk</td><td></td></tr>' +
    '<tr><td>Diserahkan</td><td></td></tr>' +
    '<tr><td class="twothird">Paraf Pasien/Keluarga</td><td class="blk3"></td></tr>' +
    '</tbody></table>';

  const rightHtml =
    (data.telaahResep.length ? copyCheckTable('Telaah Resep', data.telaahResep) : '') +
    (data.telaahObat.length ? copyCheckTable('Telaah Obat', data.telaahObat) : '') +
    bawahHtml;

  return (
    buildResepPrintHeader(data.header) +
    data.farmasiMarkHtml +
    '<div class="t-title">' +
    copyEsc(data.title) +
    '</div>' +
    '<div class="tm-meta-grid">' +
    patientMetaHtml +
    doctorMetaHtml +
    '</div>' +
    '<main class="t-main">' +
    '<section class="t-left">' +
    '<div class="t-meds">' +
    buildResepMedListHtml(data.meds) +
    '</div>' +
    (data.catatan.trim() !== ''
      ? '<div class="t-catatan"><div class="t-catatan-title">Catatan</div><div class="t-catatan-body">' +
        copyEsc(data.catatan)
          .split('\n')
          .map((l) => l.trim())
          .filter(Boolean)
          .join('<br/>') +
        '</div></div>'
      : '') +
    adminHtml +
    lampiranHtml +
    '</section>' +
    '<section class="t-right">' +
    rightHtml +
    '</section>' +
    '</main>' +
    '<footer class="t-footer">' +
    copyEsc(data.footerText) +
    '</footer>' +
    '<div class="t-print no-print"><button type="button" class="t-btn">Cetak</button></div>'
  );
}

interface CopyParsedPage {
  metaMap: Map<string, string>;
  meds: ResepPrintMed[];
}

function parseCopyPage(host: Element, dedupe = true): CopyParsedPage {
  const metaMap = new Map<string, string>();
  // Biodata native berupa div, bukan tabel:
  // <div class="row"><span>Label</span><b>:</b><span>Nilai</span></div>
  host.querySelectorAll('.pasien .row').forEach((row) => {
    const parsed = resepPrintPasienRow(row);
    if (parsed && !metaMap.has(parsed[0])) metaMap.set(parsed[0], parsed[1]);
  });
  host.querySelectorAll('table').forEach((t) => {
    t.querySelectorAll('tr').forEach((tr) => {
      const tds = tr.querySelectorAll('td');
      if (tds.length < 2) return;
      const label = resepPrintTxt(tds[0]);
      const value = resepPrintTxt(tds[1]).replace(/^:\s*/, '');
      if (label && !metaMap.has(label)) metaMap.set(label, value);
    });
  });

  const meds: ResepPrintMed[] = [];
  let pending: ResepPrintMed | null = null;
  const flush = (): void => {
    if (pending && pending.name) meds.push({ ...pending });
    pending = null;
  };
  host.querySelectorAll('table tr').forEach((tr) => {
    const cells = Array.from(tr.querySelectorAll('td, th')).map((c) => resepPrintTxt(c));
    const c0 = cells[0] ?? '';
    const c1 = cells[1] ?? '';
    if (/^R\/\d+$/i.test(c0)) {
      flush();
      pending = { no: c0, name: '', jml: '', aturan: '' };
      // Salinan native: nama+Jml sebaris dengan R/n (copy native: baris berikut).
      const mjSame = c1.match(/^(.*?)\s*Jml\.?\s*:?\s*(.+)$/i);
      if (mjSame) {
        // Baris "Jml: 30" saja (prefix kosong) tidak boleh menghapus nama.
        const sameName = mjSame[1].trim();
        if (sameName) pending.name = sameName;
        pending.jml = mjSame[2].trim();
      } else if (c1) {
        pending.name = c1;
      }
      // Varian tabel 3/4 kolom sebaris (R/n | nama | jml | aturan): sel ke-3
      // berbentuk kuantitas dipakai sebagai Jml bila belum terisi, sel ke-4
      // sebagai aturan. Baris aturan murni ("1x1 pagi") tidak tertukar.
      if (
        !pending.jml &&
        cells.length > 2 &&
        cells[2] &&
        /^[\d.,/]+\s*[a-zA-Z]{0,10}$/.test(cells[2])
      ) {
        pending.jml = cells[2];
      }
      if (!pending.aturan && cells.length > 3 && cells[3]) {
        pending.aturan = cells[3].replace(/^(?:-\s*)+/, '').trim();
      }
      return;
    }
    if (!pending || !c1) return;
    const mj = c1.match(/^(.*?)\s*Jml\.?\s*:?\s*(.+)$/i);
    if (mj && !pending.jml && !pending.aturan) {
      // Sama seperti di atas: hanya set nama bila regex menghasilkan nama.
      const name = mj[1].trim();
      if (name) pending.name = name;
      pending.jml = mj[2].trim();
    } else if (!pending.name) {
      pending.name = c1;
    } else if (!pending.aturan) {
      pending.aturan = c1.replace(/^(?:-\s*)+/, '').trim();
    }
  });
  flush();

  // Halaman salinan/copy dengan markup div .rx (bukan tabel obat):
  // <div class="rx"><span class="no">R/1</span><div class="isi">Obat<div class="sig">1x1</div></div><span class="jml">Jml: 1</span></div>
  // Racikan: bahan per .racik-item (nama + Jml masing-masing) di dalam .isi,
  // Jml total adalah .jml ANAK LANGSUNG .rx — bukan .jml pertama di dalamnya
  // (itu milik bahan pertama).
  if (!meds.length) {
    const stripJmlPrefix = (v: string): string => v.replace(/^Jml\.?\s*:?\s*/i, '').trim();
    host.querySelectorAll('.rx').forEach((rx) => {
      const no = resepPrintTxt(rx.querySelector('.no'));
      const isi = rx.querySelector('.isi');
      if (!no || !isi) return;
      const aturan = resepPrintTxt(isi.querySelector('.sig'));
      const directJmlEl = Array.from(rx.children).find((el) => el.classList.contains('jml'));
      const totalJml = directJmlEl ? stripJmlPrefix(resepPrintTxt(directJmlEl)) : '';
      const racikItems = Array.from(isi.querySelectorAll('.racik-item'));
      if (racikItems.length) {
        const subMeds = racikItems
          .map((item) => {
            const clone = item.cloneNode(true) as Element;
            clone.querySelectorAll('.jml').forEach((el) => el.remove());
            return {
              name: resepPrintTxt(clone),
              jml: stripJmlPrefix(resepPrintTxt(item.querySelector('.jml'))),
            };
          })
          .filter((s) => s.name || s.jml);
        if (subMeds.length) meds.push({ no, name: '', jml: totalJml, aturan, subMeds });
        return;
      }
      const isiClone = isi.cloneNode(true) as Element;
      isiClone.querySelectorAll('.sig').forEach((el) => el.remove());
      const innerJml = stripJmlPrefix(resepPrintTxt(isiClone.querySelector('.jml')));
      isiClone.querySelectorAll('.jml').forEach((el) => el.remove());
      const name = resepPrintTxt(isiClone);
      if (name) meds.push({ no, name, jml: totalJml || innerJml, aturan });
    });
  }

  // Copy: dedupe berbasis key (bukan hanya item sebelumnya) karena server
  // copy native mencetak item yang sama berulang, kadang tidak berurutan;
  // urutan pertama dipertahankan. Salinan memakai data obat asli apa adanya.
  if (!dedupe) return { metaMap, meds };
  const seen = new Set<string>();
  const deduped = meds.filter((m) => {
    const key = JSON.stringify([m.no, m.name, m.jml, m.aturan]);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  return { metaMap, meds: deduped };
}

interface CopyDetailData {
  noSep: string;
  catatan: string;
  diagnosisUtama: string[];
  diagnosisSekunder: string[];
}

/** Diagnosa/catatan/noSep dari halaman detail resep (pola resepAsliPrint). */
async function fetchCopyDetailData(resepId: string): Promise<CopyDetailData> {
  const out: CopyDetailData = { noSep: '', catatan: '', diagnosisUtama: [], diagnosisSekunder: [] };
  try {
    const resp = await fetch(
      '/inventory/resep/penerimaan/detail?id=' + encodeURIComponent(resepId),
      {
        credentials: 'include',
        // Tanpa batas waktu, rebuild halaman cetak menggantung selama server
        // detail tidak menjawab dan pengguna tidak bisa mencetak hasil rebuild.
        signal: AbortSignal.timeout(8000),
      },
    );
    if (resp.ok) {
      const html = await resp.text();
      const doc = new DOMParser().parseFromString(html, 'text/html');
      const inVal = (name: string): string => {
        const el =
          doc.querySelector<HTMLInputElement>('#' + name) ||
          doc.querySelector<HTMLInputElement>('input[name="' + name + '"]') ||
          doc.querySelector<HTMLInputElement>('input[id*="' + name + '"]') ||
          doc.querySelector<HTMLTextAreaElement>('textarea#' + name) ||
          doc.querySelector<HTMLTextAreaElement>('textarea[name="' + name + '"]');
        return el?.value?.trim() || '';
      };
      out.noSep = inVal('no_sep') || out.noSep;
      out.catatan = inVal('catatan') || out.catatan;

      const fieldsets = Array.from(doc.querySelectorAll('fieldset#perhatian'));
      const fs = fieldsets.find((f) => {
        const leg = f.querySelector('legend');
        return leg && /riwayat\s*diagnosa\s*pasien/i.test(resepPrintTxt(leg));
      });
      if (fs) {
        const allLis = Array.from(fs.querySelectorAll('li'))
          .map((li) => resepPrintTxt(li))
          .filter(Boolean);
        let sekunderStartIdx = -1;
        const strongs = Array.from(fs.querySelectorAll('strong, b'));
        for (const s of strongs) {
          if (/diagnosa\s*sekunder/i.test(resepPrintTxt(s))) {
            const parentLi = s.closest('li');
            if (parentLi) {
              const idx = Array.from(fs.querySelectorAll('li')).indexOf(parentLi);
              if (idx >= 0) sekunderStartIdx = idx;
            }
            break;
          }
        }
        if (sekunderStartIdx >= 0 && sekunderStartIdx < allLis.length) {
          out.diagnosisUtama = allLis.slice(0, sekunderStartIdx);
          out.diagnosisSekunder = allLis
            .slice(sekunderStartIdx)
            .filter((v) => v && !/tidak ada/i.test(v));
        } else if (allLis.length) {
          out.diagnosisUtama = allLis;
        }
      }
    }
  } catch {
    /* detail page tidak terjangkau — biarkan fallback */
  }
  if (!out.catatan) {
    try {
      const envResp = await fetch(
        '/inventory/resep/akses/penerimaan?type=ajax&opsi=data-resep-new&q=1&id=' +
          encodeURIComponent(resepId),
        { credentials: 'include', cache: 'no-store', signal: AbortSignal.timeout(8000) },
      );
      if (envResp.ok) {
        const env = await envResp.json();
        const c = String(env?.CATATAN ?? '').trim();
        if (c) out.catatan = c;
      }
    } catch {
      /* skip */
    }
  }
  return out;
}

/**
 * Rebuild halaman copy/salinan memakai format global resep farmasi.
 * Mengembalikan false bila host berubah/tak layak — pemanggil lanjut
 * ke jalur badge lama.
 */
async function runCopyPrintRebuild(
  parsed: CopyParsedPage,
  resepId: string,
  gen: number,
): Promise<boolean> {
  const hostNow = (): Element | null => {
    try {
      return (
        document.querySelector('.halaman') ||
        document.querySelector('.page') ||
        document.body ||
        null
      );
    } catch {
      return null;
    }
  };
  // Root cetak yang didukung: copy memakai `.halaman`, salinan native bisa
  // memakai `.page`. Selain root itu jangan rebuild (body bisa berisi UI lain).
  const initialHost = hostNow();
  if (!initialHost || !isPrintRoot(initialHost)) return false;

  const idResepInput = hostNow()?.querySelector<HTMLInputElement>(
    '#id_resep, input[name="id_resep"]',
  );
  const markIds = normalizeResepPrintIds([resepId, idResepInput?.value?.trim() ?? '']);
  const markLabelPromise = startResepPrintMarkLabel(markIds);
  const detail = await fetchCopyDetailData(resepId);
  if (!started || gen !== runGen) return false;
  const host = hostNow();
  if (!host || host !== initialHost || !isPrintRoot(host)) return false;

  let { diagnosisUtama } = detail;
  const { diagnosisSekunder } = detail;
  if (!diagnosisUtama.length) {
    const d = parsed.metaMap.get('Diagnosa') ?? '';
    if (d)
      diagnosisUtama = d
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
  }
  const { patientRows, doctorRows, diagnosisText } = copyBuildRows(
    parsed.metaMap,
    detail.noSep,
    diagnosisUtama,
    diagnosisSekunder,
  );

  const chkForm = host.querySelector<HTMLFormElement>('#form_checklist_telaah_resep');
  const readCheck = (title: string): string[][] => {
    const rows: string[][] = [];
    if (!chkForm) return rows;
    const tbl = Array.from(chkForm.querySelectorAll('table')).find((t) => {
      const th = resepPrintTxt(t.querySelector('tr td'));
      return th === title;
    });
    if (!tbl) return rows;
    tbl.querySelectorAll('tr').forEach((tr, i) => {
      if (i === 0) return;
      const tds = tr.querySelectorAll('td');
      if (tds.length < 2) return;
      const num = resepPrintTxt(tds[0]);
      const item = resepPrintTxt(tds[1]);
      if (num && item && item !== title) rows.push([num, item]);
    });
    return rows;
  };
  const telaahResep = readCheck('Telaah Resep');
  const telaahObat = readCheck('Telaah Obat');
  copyEnsureChecklistDefaults(telaahResep, telaahObat);

  const footerText = copyFooterText(host);
  const farmasiMarkHtml = resepPrintMarkHtml(await markLabelPromise);
  if (!started || gen !== runGen) return false;
  const host2 = hostNow();
  if (!host2 || host2 !== host) return false;

  // Tabel admin native (Hitung/Timbang/Kemas/Paraf) = tabel resep-item kedua,
  // pola yang sama dengan resepAsliPrint.
  const adminTable = Array.from(host.querySelectorAll('table.resep-item'))[1] ?? null;

  const salinan = isSalinanResepPrintPage(window.location.pathname);
  host.innerHTML = buildCopyPrintHtml({
    header: readNativePrintHeader(host),
    title: salinan ? 'Salinan Resep' : 'Copy Resep',
    minimal: salinan,
    patientRows,
    doctorRows,
    diagnosisText,
    meds: parsed.meds,
    catatan: detail.catatan,
    adminHeads: copyAdminHeads(adminTable),
    telaahResep,
    telaahObat,
    footerText,
    farmasiMarkHtml,
    metaMap: parsed.metaMap,
  });

  // Tombol Cetak dipasang via listener — inline onclick bisa diblokir CSP
  // halaman SIMRS sehingga tombol tampak mati.
  host.querySelectorAll('.t-btn, .t-print-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      try {
        window.print();
      } catch {
        /* abaikan */
      }
    });
  });

  attachResepQueueNumber(host, resepId);
  // Biodata pasien/dokter mengikuti halaman telaah (salinan & copy).
  scheduleTelaahBiodataSync(host, resepId, () => started && gen === runGen, {
    diagnosa: diagnosisText,
    sip: [...doctorRows, ...patientRows].find(([l]) => /^sip/i.test(l))?.[1],
  });
  copySettleDensity(host);
  // Body dulu, format global TERAKHIR: `.halaman *{font-size:11px!important}`
  // di body tidak boleh menimpa `.t-antrian{font-size:36px!important}` header
  // (specificity sama → urutan sumber menang).
  if (salinan) {
    installSalinanTelaahStyle();
    installResepPrintFormatStyle();
    installSalinanTypoStyle();
  } else {
    installCopyBodyStyle(true);
    installResepPrintFormatStyle();
    installSalinanTypoStyle();
  }

  // Mark sesudah rebuild: kesempatan kedua 8 dtk + beforeprint lokal
  // (didaftarkan sebagai copyPrintBeforePrint agar dilepas saat stop).
  const onBeforePrint = (): void => {
    if (!started || gen !== runGen) return;
    try {
      const label = resolveFarmasiMarkLabelForIds([resepId]);
      const h = hostNow();
      if (!h) return;
      if (label) installFarmasiMarkPrintBadge(h, label, h.querySelector('.t-main'));
      else removeFarmasiMarkPrintBadge(h);
    } catch {
      /* abaikan — badge yang sudah ada tetap terpakai */
    }
  };
  try {
    window.addEventListener('beforeprint', onBeforePrint);
    copyPrintBeforePrint = onBeforePrint;
  } catch {
    /* window stub tanpa addEventListener */
  }
  void startResepPrintMarkLabel(markIds, 8000)
    .then((label) => {
      if (!started || gen !== runGen) return;
      const h = hostNow();
      if (!h) return;
      if (label) installFarmasiMarkPrintBadge(h, label, h.querySelector('.t-main'));
      else removeFarmasiMarkPrintBadge(h);
    })
    .catch(() => undefined);
  return true;
}

/**
 * Cabang halaman salinan resep: header global + kartu metadata pasien/dokter
 * ditambahkan di atas body native. Isi body (daftar obat, tabel server)
 * tidak di-rebuild dan tidak diberi tabel tambahan dari ekstensi.
 */
function runSalinanPrint(): void {
  const gen = runGen;
  let resepId = '';
  try {
    resepId = parseSalinanResepId(typeof location !== 'undefined' ? location.search : '');
  } catch {
    /* location tak terbaca — resepId tetap kosong */
  }
  if (!resepId) return;
  let host: Element | null = null;
  try {
    host =
      document.querySelector('.halaman') ||
      document.querySelector('.page') ||
      document.body ||
      null;
  } catch {
    /* query tak terbaca — host tetap null */
  }
  const hostEl = host as HTMLElement | null;
  if (!hostEl || hostEl.getAttribute('ext-salinan-proc')) return;
  const isPrintRootHost = hostEl.classList.contains('halaman') || hostEl.classList.contains('page');
  if (!isPrintRootHost) {
    // Struktur tak dikenali: jangan rebuild layout, tapi tetap coba pasang badge mark
    // (salinan sering dibuka dengan struktur root berbeda-beda).
    hostEl.setAttribute('ext-salinan-proc', '1');
    runCopyPrintBadgeOnly();
    return;
  }
  hostEl.setAttribute('ext-salinan-proc', '1');

  // Samakan dengan halaman copy resep bila daftar obat native terbaca;
  // kalau tidak, minimal header + metadata global di atas body native.
  let parsed: CopyParsedPage | null;
  try {
    // Salinan: daftar obat asli halaman (urutan & kemunculan dipertahankan).
    parsed = parseCopyPage(hostEl, false);
  } catch {
    parsed = null;
  }
  if (parsed && parsed.meds.length) {
    void runCopyPrintRebuild(parsed, resepId, gen)
      .then((ok) => {
        if (!ok && started && gen === runGen) runSalinanHeaderOnly(resepId, gen);
      })
      .catch(() => {
        if (started && gen === runGen) runSalinanHeaderOnly(resepId, gen);
      });
    return;
  }
  runSalinanHeaderOnly(resepId, gen);
}

/** Header + metadata global di atas body native salinan. */
function runSalinanHeaderOnly(resepId: string, gen: number): void {
  if (!started || gen !== runGen) return;
  const hostNow = (): Element | null => {
    try {
      return (
        document.querySelector('.halaman') ||
        document.querySelector('.page') ||
        document.body ||
        null
      );
    } catch {
      return null;
    }
  };
  const host = hostNow();
  // Header global hanya untuk root cetak: CSS header di-scope ke `.halaman`/`.page`,
  // jadi host body-only akan mendapat header tanpa styling. Jangan sentuh halaman native.
  if (!host || (!host.classList.contains('halaman') && !host.classList.contains('page'))) return;

  const idResepInput = host.querySelector<HTMLInputElement>('#id_resep, input[name="id_resep"]');
  const markIds = normalizeResepPrintIds([resepId, idResepInput?.value?.trim() ?? '']);
  const markLabelPromise = startResepPrintMarkLabel(markIds);

  // Kop native → header global (default RS bila tidak ada kop).
  const kop = host.querySelector('.kop') || host.querySelector('#head-cetak-logo');
  const header = readNativePrintHeader(host);

  const tmp = document.createElement('div');
  tmp.innerHTML = buildResepPrintHeader(header);
  const headerEl = tmp.firstElementChild;
  if (!headerEl) return;
  if (kop) kop.replaceWith(headerEl);
  else host.prepend(headerEl);

  const titleEl = document.createElement('div');
  titleEl.className = 't-title';
  titleEl.textContent = 'Salinan Resep';
  headerEl.after(titleEl);

  // Kerangka & tipografi halaman telaah A4; metadata memakai .pasien/.row.
  // Daftar obat native tetap dipertahankan.
  installSalinanTelaahStyle();
  try {
    const parsed = parseCopyPage(host, false);
    const { patientRows, doctorRows, diagnosisText } = copyBuildRows(parsed.metaMap, '', [], []);
    const metaHost = document.createElement('div');
    metaHost.innerHTML = buildCopyMetaGridHtml(patientRows, doctorRows, diagnosisText);
    const metaBlock =
      Array.from(host.querySelectorAll('.head-nota')).find(
        (el) => !/\bR\/\d/.test(el.textContent || ''),
      ) || host.querySelector('.pasien');
    if (metaBlock && metaHost.children.length) {
      metaBlock.replaceWith(...Array.from(metaHost.children));
      scheduleTelaahBiodataSync(host, resepId, () => started && gen === runGen, {
        diagnosa: diagnosisText,
        sip: [...doctorRows, ...patientRows].find(([l]) => /^sip/i.test(l))?.[1],
      });
    }
  } catch {
    /* struktur tak dikenali — biarkan metadata native */
  }
  // Judul native (mis. <center>SALINAN RESEP</center>) diganti judul global.
  Array.from(host.querySelectorAll('center, h1, h2')).forEach((el) => {
    if (/salinan\s+resep/i.test((el.textContent || '').trim())) el.remove();
  });

  installResepPrintFormatStyle();
  // Judul/header mengikuti ukuran format native A4 (Times 9-14pt).
  installSalinanTypoStyle();
  attachResepQueueNumber(host, resepId);

  const anchor = headerEl.nextElementSibling;
  const installBadge = (label: string): void => {
    if (!started || gen !== runGen) return;
    try {
      if (label) installFarmasiMarkPrintBadge(host, label, anchor);
      else removeFarmasiMarkPrintBadge(host);
    } catch {
      /* abaikan — halaman tanpa badge lebih baik daripada error */
    }
  };
  void markLabelPromise.then(installBadge).catch(() => undefined);
  void startResepPrintMarkLabel(markIds, 8000)
    .then(installBadge)
    .catch(() => undefined);
  const onBeforePrint = (): void => {
    if (!started || gen !== runGen) return;
    try {
      installBadge(resolveFarmasiMarkLabelForIds(markIds));
    } catch {
      /* abaikan — badge yang sudah ada tetap terpakai */
    }
  };
  try {
    window.addEventListener('beforeprint', onBeforePrint);
    copyPrintBeforePrint = onBeforePrint;
  } catch {
    /* window stub tanpa addEventListener */
  }
}

/** Cabang copy/salinan: coba rebuild format global; gagal → badge lama. */
function runCopyPrint(): void {
  const gen = runGen;
  let resepId = '';
  try {
    resepId = parseCopyResepId(typeof location !== 'undefined' ? location.search : '');
  } catch {
    /* location tak terbaca — resepId tetap kosong */
  }
  if (!resepId) return;
  let host: Element | null = null;
  try {
    host = document.querySelector('.halaman');
  } catch {
    /* query tak terbaca — host tetap null */
  }
  // Guard ringan seperti `ext-salinan-proc` di jalur salinan: satu proses per
  // host cetak, supaya start ulang/observer tidak menimpa halaman berulang.
  if (host?.getAttribute('ext-copy-proc')) return;
  host?.setAttribute('ext-copy-proc', '1');
  let parsed: CopyParsedPage | null = null;
  try {
    if (host) parsed = parseCopyPage(host);
  } catch {
    parsed = null;
  }
  if (parsed && parsed.meds.length) {
    void runCopyPrintRebuild(parsed, resepId, gen)
      .then((ok) => {
        if (!ok && started && gen === runGen) runCopyPrintBadgeOnly();
      })
      .catch(() => {
        if (started && gen === runGen) runCopyPrintBadgeOnly();
      });
    return;
  }
  runCopyPrintBadgeOnly();
}

/**
 * Cabang halaman cetak copy resep: pasang badge label mark di root cetak
 * `.halaman` (fallback body). Lokal dulu (sinkron, tanpa jaringan), lalu pusat
 * multi-id (timeout 3 dtk) agar mark dari PC lain ikut tercetak; helper badge
 * idempoten sehingga label pusat hanya memperbarui badge yang sudah ada.
 * Tanpa mark → halaman persis seperti semula (tidak ada elemen kosong);
 * badge cermin basi dilepas bila pusat otoritatif menyatakan mark sudah hilang.
 * Halaman ini TIDAK auto-print (cetak() dari tombol); karena itu `beforeprint`
 * menegaskan mark lokal terbaru tepat sebelum dialog cetak.
 */
function runCopyPrintBadgeOnly(): void {
  const gen = runGen;
  let resepId: string;
  try {
    resepId = parseCopyResepId(typeof location !== 'undefined' ? location.search : '');
  } catch {
    resepId = '';
  }
  if (!resepId) return;

  // Layout & print preview mengikuti salinan walau body tidak di-rebuild.
  installResepPrintShellStyle();
  try {
    const root = findPrintRoot();
    root?.classList.add('ext-print-root');
    // Class density halaman sempit tidak relevan di A4.
    root?.classList.remove('compact', 'ultra');
  } catch {
    /* root tak terbaca — biarkan halaman apa adanya */
  }

  // Selalu cari host saat memasang: root cetak bisa di-render ulang (referensi
  // lama bisa terlepas) dan body bisa belum ada saat start. Pakai root yang
  // sama dengan yang diberi shell A4 (findPrintRoot: .halaman/.page/blok
  // tabel terluar) — badge di luar blok itu tidak ikut area cetak yang sama.
  const hostNow = (): Element | null => {
    try {
      return findPrintRoot() || document.body || null;
    } catch {
      return null;
    }
  };
  const idResepInput = document.querySelector<HTMLInputElement>(
    '#id_resep, input[name="id_resep"]',
  );
  const markIds = normalizeResepPrintIds([resepId, idResepInput?.value?.trim() ?? '']);
  const installLocal = (): void => {
    if (!started || gen !== runGen) return;
    try {
      const label = resolveFarmasiMarkLabelForIds(markIds);
      if (!label) return;
      const host = hostNow();
      if (host) installFarmasiMarkPrintBadge(host, label);
    } catch {
      /* halaman cetak tanpa badge lebih baik daripada error */
    }
  };

  // 1) Mark lokal segera (sinkron) — tidak menunggu jaringan.
  try {
    if (document.body) installLocal();
    else document.addEventListener('DOMContentLoaded', installLocal, { once: true });
  } catch {
    installLocal();
  }

  // 2) Mark dari PC lain: lokal kosong → pusat multi-id, batas 3 dtk.
  // Label '' dari resolver berarti pusat SUKSES menyatakan tidak ada mark
  // (resolver mengembalikan label lokal user bila ada). Badge cermin basi yang
  // terlanjur dipasang lokal (mis. di-unmark di PC lain) harus dilepas.
  void resolveFarmasiMarkLabelForPrint(markIds, { timeoutMs: 3000 })
    .then((label) => {
      if (!started || gen !== runGen) return;
      const host = hostNow();
      if (!host) return;
      if (label) installFarmasiMarkPrintBadge(host, label);
      else removeFarmasiMarkPrintBadge(host);
    })
    .catch(() => undefined);

  // 3) Mark lokal terbaru tepat sebelum cetak (mis. baru dipilih di tab lain).
  const onBeforePrint = (): void => {
    if (!started || gen !== runGen) return;
    try {
      const label = resolveFarmasiMarkLabelForIds(markIds);
      const host = hostNow();
      if (!host) return;
      if (label) installFarmasiMarkPrintBadge(host, label);
      else removeFarmasiMarkPrintBadge(host);
    } catch {
      /* abaikan — badge yang sudah ada tetap terpakai */
    }
  };
  try {
    window.addEventListener('beforeprint', onBeforePrint);
    copyPrintBeforePrint = onBeforePrint;
  } catch {
    /* window stub tanpa addEventListener */
  }
}

function start(): void {
  if (started) return;
  started = true;
  const gen = ++runGen;

  // Cabang khusus halaman cetak copy resep & salinan resep: tanpa UI dropdown.
  try {
    const pathname = typeof location !== 'undefined' ? location.pathname : '';
    if (isSalinanResepPrintPage(pathname)) {
      runSalinanPrint();
      return;
    }
    if (isCopyResepPrintPage(pathname)) {
      runCopyPrint();
      return;
    }
  } catch {
    /* pathname tak terbaca (stub) — lanjut mode normal */
  }
  try {
    ensureCss();
  } catch {
    /* head belum siap — mount tetap dicoba, CSS menyusul saat start berikut */
  }

  // Listener global: klik luar / Escape menutup popover; resize hitung ulang.
  // (Scroll di-attach hanya selama popover terbuka — lihat open/closePopover.)
  try {
    document.addEventListener('click', onDocumentClick);
    document.addEventListener('keydown', onDocumentKeydown);
    window.addEventListener('resize', onWindowResize);
    // Jaringan kembali: kirim antrean + segarkan status dari isi outbox.
    window.addEventListener('online', onWindowOnline);
  } catch {
    /* DOM stub (unit test) tanpa addEventListener — logika murni tetap jalan */
  }

  // Perubahan storage dari SW (ACK/kegagalan) langsung memutakhirkan status UI.
  if (!outboxUnsubscribe) {
    outboxUnsubscribe = subscribeOutbox(() => {
      const resepId = resolveResepId();
      if (resepId) void refreshOutboxStatus(resepId);
    });
  }

  // Dorong flush best-effort saat halaman detail dibuka (membantu antrean lama).
  requestFarmasiFlush();

  // Observer: pulihkan badge setelah renderActionBar menimpa innerHTML bar.
  // Target awal dipersempit retargetObserver(): fieldset bila sudah ada,
  // else body — lalu dipindah ke fieldset begitu fieldset muncul.
  try {
    if (typeof MutationObserver !== 'undefined' && document.body) {
      observer = new MutationObserver(() => scheduleObservePaint(gen));
      observerEl = null;
      retargetObserver();
    }
  } catch {
    observer = null;
    observerEl = null;
  }

  // Section antrian bisa muncul belakangan — coba berkala (pola cpptReader):
  // 6 tick pertama (~3s) hanya menempel ke section antrian; setelah itu boleh
  // membuat fieldset sendiri agar fitur tetap jalan tanpa section antrian.
  let attempts = 0;
  const tick = (): void => {
    if (!started || gen !== runGen) return;
    attempts += 1;
    let ok: boolean;
    try {
      ok = mount(attempts > 6);
    } catch {
      ok = false;
    }
    retargetObserver();
    if (ok || attempts >= 20) return;
    window.setTimeout(tick, 500);
  };
  try {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', tick, { once: true });
    } else {
      tick();
    }
  } catch {
    tick();
  }
}

function stop(): void {
  started = false;
  runGen += 1;
  if (observerTimer !== undefined) {
    try {
      window.clearTimeout(observerTimer);
    } catch {
      /* abaikan */
    }
    observerTimer = undefined;
  }
  observer?.disconnect();
  observer = null;
  observerEl = null;
  centralCache = null;
  centralFetchedFor = '';
  centralInflightFor = '';
  centralTriedFor = '';
  centralTriedAt = 0;
  pasienCache = null;
  outboxStatus = null;
  outboxStatusResepId = null;
  outboxFailedResepId = null;
  outboxRefreshSeq += 1;
  outboxUnsubscribe?.();
  outboxUnsubscribe = null;
  detachScrollListener();
  try {
    document.removeEventListener('click', onDocumentClick);
    document.removeEventListener('keydown', onDocumentKeydown);
    window.removeEventListener('resize', onWindowResize);
    window.removeEventListener('online', onWindowOnline);
    if (copyPrintBeforePrint) {
      window.removeEventListener('beforeprint', copyPrintBeforePrint);
      copyPrintBeforePrint = null;
    }
  } catch {
    /* abaikan */
  }
  document.getElementById(ROW_ID)?.remove();
  document.getElementById(OWN_FIELDSET_ID)?.remove();
  document.getElementById(POP_ID)?.remove();
  document.getElementById(BADGE_ID)?.remove();
  document.getElementById(LOCAL_BADGE_ID)?.remove();
  document.querySelector('.ext-farmasi-mark-wrap')?.remove();
  paintBodyDataset(null);
}

/* ── Registrasi fitur ────────────────────────────────────────────────────── */

if (typeof g.featureModules !== 'undefined') {
  g.featureModules['farmasiMarks'] = {
    id: 'farmasiMarks',
    name: 'Penanda Farmasi (PRB/Iter/Umum/Pre-Op/Post Op/Test)',
    description:
      'Tandai resep PRB / Iter 1x / Iter 2x / Umum / Pre-Op / Post Op / TEST di detail/edit resep (badge merah + drop cetak), sinkron lintas-PC',
    match: {
      oneOf: [
        { pathname: '/inventory/resep/penerimaan/detail' },
        { prefix: '/inventory/resep/penerimaan/detail' },
        { pathname: '/inventory/penjualan-resep-edit/detail' },
        { prefix: '/inventory/penjualan-resep-edit/detail' },
        { pathname: '/all-cetak/resep/cetak-copy-resep' },
        { prefix: '/all-cetak/resep/cetak-copy-resep' },
        { pathname: '/inventory/print/cetak-resep' },
      ],
    },
    run: () => start(),
  };
}

whenFeatureEnabled('farmasiMarks', start);

// Toggle di popup/sidepanel berlaku seketika — sidepanel tidak me-reload tab.
try {
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local' || !changes['extensionConfig']) return;
    const cfg = changes['extensionConfig'].newValue as FeatureGateConfig | null | undefined;
    if (decideFeatureGate('farmasiMarks', cfg)) start();
    else stop();
  });
} catch {
  /* page world tanpa chrome.storage — gate di titik injeksi */
}
