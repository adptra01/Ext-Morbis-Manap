/**
 * farmasiMarks — "Tandai Farmasi" di halaman detail/edit resep
 * (/inventory/resep/penerimaan/detail & /inventory/penjualan-resep-edit/detail).
 *
 * Satu tombol dropdown (PRB / Iter 1x / Iter 2x) yang eksklusif: memilih satu
 * menghapus dua lainnya, klik opsi aktif = batal tandai. Terpilih tampil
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
 * Drop cetak: mark terpilih menyetel `body[data-ext-farmasi-mark="<label>"]`;
 * CSS @media print menampilkan label itu (fixed, merah) di dokumen native.
 * Halaman cetak copy resep (/all-cetak/resep/cetak-copy-resep) adalah cabang
 * khusus di start(): hanya menyisipkan badge label (farmasiPrintMark) ke root
 * cetak `.halaman` — tanpa dropdown/observer (halaman itu TIDAK auto-print;
 * cetak dipicu tombol Cetak `cetak()`).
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
import { enqueue, pendingIds } from './shared/markOutbox.js';
import {
  fetchFarmasiMarkBatch,
  FARMASI_MARK_SLUGS,
  FARMASI_MARK_LABELS,
  type FarmasiMarkSlug,
} from './shared/farmasiMarkApi.js';
import { resolveFarmasiMarkLabel, farmasiMarkPrintHtml } from './shared/farmasiPrintMark.js';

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
  '[MORBIS Ext] Mark farmasi tidak bisa disimpan: ID resep tidak ditemukan di halaman ini. ' +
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
}): CentralAction {
  if (args.centralHas) {
    return args.hasUnmark || args.localPresent ? 'none' : 'set-central';
  }
  return args.localPresent && args.localFromCentral && !args.hasPending ? 'forget' : 'none';
}

export type FarmasiOutboxStatus = 'pending' | 'failed';

/**
 * Status akhir enqueue dari hasil Promise.allSettled: ADA yang rejected →
 * 'failed'; semua fulfilled (atau tidak ada job) → null (atribut status
 * dihapus). Status 'pending' hanya hidup selama enqueue berjalan.
 */
export function settledOutboxStatus(
  results: readonly PromiseSettledResult<unknown>[],
): FarmasiOutboxStatus | null {
  return results.some((r) => r.status === 'rejected') ? 'failed' : null;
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

/**
 * Balapan promise asal melawan batas waktu: selesai sebelum batas → nilai
 * asal; timeout ATAU asal menolak → fallback (tidak pernah reject). Handler
 * penolak dipasang pada promise asal SEGERA, jadi rejection telat dari
 * promise yang kalah balapan tidak menjadi unhandled rejection.
 */
export function withTimeout<T>(source: Promise<T>, ms: number, fallback: T): Promise<T> {
  const guarded: Promise<T> = source.then(
    (v) => v,
    () => fallback,
  );
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<T>((resolve) => {
    timer = setTimeout(() => resolve(fallback), ms);
  });
  return Promise.race([guarded, timeout]).finally(() => {
    if (timer !== undefined) clearTimeout(timer);
  });
}

/** Keterangan status antrean untuk title tombol (kosong bila tak ada status). */
export function outboxStatusTitle(status: FarmasiOutboxStatus | null): string {
  if (status === 'pending') return 'Menunggu terkirim ke pusat (otomatis, tahan offline)';
  if (status === 'failed')
    return 'Gagal menyimpan ke antrean kirim — klik pilihan lagi untuk coba ulang';
  return '';
}

/** Halaman cetak copy resep MORBIS (jalur cetak native, bukan generate Ext). */
export function isCopyResepPrintPage(pathname: string): boolean {
  return pathname.includes('/all-cetak/resep/cetak-copy-resep');
}

/** ID_RESEP dari query halaman copy resep (`?id=<ID_RESEP>`); kosong bila tak ada. */
export function parseCopyResepId(search: string): string {
  try {
    return (new URLSearchParams(search).get('id') ?? '').trim();
  } catch {
    return '';
  }
}

/* ── DOM / state ─────────────────────────────────────────────────────────── */

const ROW_ID = 'ext-farmasi-mark-row';
const BTN_ID = 'ext-farmasi-mark-btn';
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
let flushRequestedAt = 0;
/** Status enqueue terakhir yang diketahui: pending selama berjalan, failed
 *  bila ada yang rejected, null bila terakhir sukses/tidak ada. Di-paint
 *  ulang oleh paintAll (paintButton/paintBadges) agar tidak menempel basi. */
let outboxStatus: FarmasiOutboxStatus | null = null;
const OUTBOX_ATTR = 'data-ext-farmasi-outbox';

function el(tag: string, css?: string, text?: string): HTMLElement {
  const node = document.createElement(tag);
  if (css) node.style.cssText = css;
  if (text) node.textContent = text;
  return node;
}

/** ID_RESEP: #id_resep → input[name=nomor_resep]/[name=id_resep] → query ?id=. */
function resolveResepId(): string {
  try {
    const val = (sel: string): string =>
      document.querySelector<HTMLInputElement>(sel)?.value?.trim() || '';
    const search = typeof location !== 'undefined' ? location.search : '';
    return pickResepId([
      val('#id_resep'),
      val('input[name="nomor_resep"]'),
      val('input[name="id_resep"]'),
      new URLSearchParams(search).get('id'),
    ]);
  } catch {
    return '';
  }
}

/** Kehadiran efektif per slug (lokal selalu menang; tombstone menutup pusat). */
function effectivePresence(resepId: string): Record<FarmasiSlug, boolean> {
  const out = emptyFarmasiPresence();
  for (const slug of FARMASI_SLUGS) {
    const localHas = resepId in loadMarkMap(slug);
    const centralHas = centralCache ? !!centralCache[slug] : null;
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
  cssInjected = true;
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
    /* Drop cetak dokumen native (copy resep): label merah mencolok. */
    @media print {
      #${ROW_ID}, #${POP_ID}, .ext-farmasi-badge { display:none !important; }
      body[data-ext-farmasi-mark]::after {
        content:attr(data-ext-farmasi-mark);
        position:fixed;top:12px;right:12px;z-index:2147483600;
        padding:6px 14px;border:3px solid #dc2626;border-radius:6px;
        color:#dc2626;background:#fff;
        font:800 22px/1.2 system-ui,-apple-system,sans-serif;letter-spacing:.04em;
        -webkit-print-color-adjust:exact;print-color-adjust:exact;
      }
    }`,
  );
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
  } else if (elm.hasAttribute(OUTBOX_ATTR)) {
    elm.removeAttribute(OUTBOX_ATTR);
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
    : 'Tandai farmasi: PRB / Iter 1x / Iter 2x';
  const extraTitle = outboxStatusTitle(outboxStatus);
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
  const active = currentActiveSlug(resepId);
  paintButton(active);
  paintPopoverItems(active);
  paintBadges(active);
  paintBodyDataset(active);
  if (resepId) void refreshCentral(resepId);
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

/** Minta service worker mengirim antrean sekarang (debounce 3 dtk, pola mKlaimMarks). */
function requestFlush(): void {
  const now = Date.now();
  if (now - flushRequestedAt < 3000) return;
  flushRequestedAt = now;
  try {
    const p = chrome.runtime.sendMessage({ type: 'MARKS_FLUSH' }) as unknown;
    if (p && typeof (p as Promise<unknown>).catch === 'function') {
      (p as Promise<unknown>).catch(() => undefined);
    }
  } catch {
    /* SW tidak siap — alarm 1 menit tetap mengirim */
  }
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
/** Balapan di choose(): enqueue maksimal menunggu info pasien selama ini. */
export const PASIEN_INFO_RACE_MS = 2500;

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
  for (const slug of FARMASI_SLUGS) {
    const item = loadMarkMap(slug)[resepId];
    const action = decideCentralAction({
      centralHas: !!central[slug],
      localPresent: !!item,
      localFromCentral: !!item?.fromCentral,
      hasUnmark: readUnmarks(slug)[resepId] !== undefined,
      hasPending: (await pendingIds(slug).catch(() => new Set<string>())).has(resepId),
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
  paintAll();
  closePopover();

  // 2) Antrekan ke outbox (payload pasien best-effort) → SW flush + retry.
  //    Kegagalan enqueue TIDAK ditelan diam: settledOutboxStatus → failed terlihat.
  void (async () => {
    try {
      // Info pasien best-effort DIBALAPKAN 2,5 dtk: kalah/timeout → info DOM
      // (atau kosong) dan enqueue LANGSUNG jalan — fetch envelope yang macet
      // tidak boleh lagi menahan POST toggle. Promise asal yang kalah tetap
      // menyelesaikan cache-nya di latar (handler diam di withTimeout).
      const domInfo = safePasienFromDom();
      const info = await withTimeout(
        fetchPasienInfo(resepId).catch(() => domInfo),
        PASIEN_INFO_RACE_MS,
        domInfo,
      );
      const payload = {
        norm: info.norm || undefined,
        nama: info.nama || undefined,
        user: readPetugas(),
      };
      const jobs: Promise<unknown>[] = [];
      for (const slug of FARMASI_SLUGS) {
        if (slug === next) jobs.push(enqueue(slug, resepId, true, payload));
        else if (presenceBefore[slug]) jobs.push(enqueue(slug, resepId, false, payload));
      }
      const results = await Promise.allSettled(jobs);
      outboxStatus = settledOutboxStatus(results);
      if (results.some((r) => r.status === 'fulfilled')) requestFlush();
    } catch {
      outboxStatus = 'failed';
    }
    // Repaint penuh: atribut status + title tombol ikut hasil terakhir;
    // sukses berikutnya men-set pending lalu null → failed tidak menempel basi.
    paintAll();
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
    fieldset.innerHTML = '<legend>Mark Farmasi</legend>';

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
  host.appendChild(row);

  if (!document.getElementById(POP_ID)) {
    document.body?.appendChild(buildPopover());
  }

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

/**
 * Cabang halaman cetak copy resep: sisipkan badge label mark sebagai anak
 * pertama root cetak `.halaman` (fallback body) HANYA bila resep itu bertanda.
 * Tanpa mark → halaman persis seperti semula (tidak ada elemen kosong).
 * Halaman cetak terverifikasi tidak auto-print (cetak() hanya dari tombol),
 * jadi penyisipan saat document_idle cukup sebelum user menekan Cetak.
 */
function runCopyPrint(): void {
  const insert = (): void => {
    try {
      const resepId = parseCopyResepId(typeof location !== 'undefined' ? location.search : '');
      if (!resepId) return;
      const html = farmasiMarkPrintHtml(resolveFarmasiMarkLabel(resepId));
      if (!html) return;
      const host = document.querySelector('.halaman') || document.body;
      if (!host) return;
      if (host.querySelector(':scope > .ext-farmasi-mark-wrap')) return; // idempotent
      const wrap = document.createElement('div');
      wrap.className = 'ext-farmasi-mark-wrap';
      wrap.innerHTML = html;
      host.prepend(wrap);
    } catch {
      /* halaman cetak tanpa badge lebih baik daripada error */
    }
  };
  try {
    if (document.body) insert();
    else document.addEventListener('DOMContentLoaded', insert, { once: true });
  } catch {
    insert();
  }
}

function start(): void {
  if (started) return;
  started = true;
  const gen = ++runGen;

  // Cabang khusus halaman cetak copy resep: badge saja, tanpa UI dropdown.
  try {
    const pathname = typeof location !== 'undefined' ? location.pathname : '';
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
  } catch {
    /* DOM stub (unit test) tanpa addEventListener — logika murni tetap jalan */
  }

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
  detachScrollListener();
  try {
    document.removeEventListener('click', onDocumentClick);
    document.removeEventListener('keydown', onDocumentKeydown);
    window.removeEventListener('resize', onWindowResize);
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
    name: 'Mark Farmasi (PRB/Iter)',
    description:
      'Tandai resep PRB / Iter 1x / Iter 2x di detail/edit resep (badge merah + drop cetak), sinkron lintas-PC',
    match: {
      oneOf: [
        { pathname: '/inventory/resep/penerimaan/detail' },
        { prefix: '/inventory/resep/penerimaan/detail' },
        { pathname: '/inventory/penjualan-resep-edit/detail' },
        { prefix: '/inventory/penjualan-resep-edit/detail' },
        { pathname: '/all-cetak/resep/cetak-copy-resep' },
        { prefix: '/all-cetak/resep/cetak-copy-resep' },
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
