/**
 * antrianPoliklinikDisplay — ambil alih tampilan TV
 * `/public/display/antrian-poliklinik` menjadi papan antrian per poli.
 *
 * Prinsip:
 * - endpoint & logika antrian TIDAK diubah. Kita hanya membaca
 *   `/public/display/antrian-poliklinik/data?opsi=get_data` (sumber yang sama
 *   dengan halaman asli) dan merender ulang UI-nya;
 * - satu kartu = satu poli, beberapa dokter = beberapa lane di dalam kartu;
 * - default = global (Semua Poli), tab/filter untuk fokus ke satu poli;
 * - rotasi otomatis opsional: overview 4 kartu (2×2) di TV penuh dan layar
 *   dibagi dua memanjang, turun ke 2 kartu (2×1) saat layar pendek dan 1 kartu
 *   saat sangat sempit; fokus per poli tetap tersedia lewat tab atau `?poli=`;
 * - nama pasien disamarkan dan NORM tidak ditampilkan.
 *
 * Query param yang didukung (menyesuaikan TV tanpa mengubah backend):
 *   ?poli=KLINIK%20MATA   fokus ke satu poli saat load
 *   ?rotate=1             aktifkan rotasi halaman overview
 *   ?interval=15          interval rotasi detik (5–120, default 15)
 *
 * Jalan di ISOLATED world agar `whenFeatureEnabled` bisa membaca config.
 * Fetch relatif tetap memakai origin halaman (host sudah ada di host_permissions).
 */
import { whenFeatureEnabled } from './shared/featureGate.js';
import {
  groupByPoli,
  laneStatus,
  maskPatientName,
  nextQueueNumber,
  parseQueueSnapshot,
  type PoliGroup,
  type PoliQueueStatus,
  type QueueLane,
  type QueueSnapshot,
} from './shared/antrianPoliklinikModel.js';

const ROOT_ID = 'ext-poli-queue-board';
const DATA_URL = '/public/display/antrian-poliklinik/data';
const POLL_MS = 5000;

type BoardDensity = 'wide' | 'compact' | 'short' | 'tiny';

/**
 * Kepadatan mengikuti ruang yang benar-benar tersedia, bukan lebar saja.
 * TV penuh 1920×1080 dan layar belah dua memanjang (960×1080) → 4 kartu
 * (2×2), sehingga kartu lebih tinggi dan nomor lebih besar. Layar belah dua
 * melebar/pendek (1920×540, 960×540) → 2 kartu bersampingan (2×1) agar kartu
 * memakai hampir seluruh tinggi dan lane dokter kedua tidak perlu di-scroll.
 */
function currentDensity(): BoardDensity {
  const w = window.innerWidth;
  const h = window.innerHeight;
  if (w < 760 || h < 460) return 'tiny';
  if (h < 650) return 'short';
  if (w < 1400 || h < 800) return 'compact';
  return 'wide';
}

function overviewPageSize(density: BoardDensity): number {
  if (density === 'wide' || density === 'compact') return 4;
  if (density === 'short') return 2;
  return 1;
}

function overviewColumns(density: BoardDensity): number {
  return density === 'tiny' ? 1 : 2;
}

const CSS = `
html.pq-active body > *:not(#ext-poli-queue-board) { display: none !important; }
#ext-poli-queue-board {
  /* Palet "Linen and harbour blue" (dealt untuk klinik) + Rethink Sans. */
  --bg:#F3F1EC; --card:#FFFFFF; --surface:#E9E5DC;
  --ink:#1D2530; --muted:#5A6270;
  --line:rgba(29,37,48,.13); --line-strong:rgba(29,37,48,.24);
  --accent:#2C5877; --accent-soft:#EDF1F4; --accent-ink:#FFFFFF;
  --warm:#9A6A1F; --quiet:#8A8F96;
  --r-lg:20px; --r-md:12px; --r-sm:8px;
  position: fixed; inset: 0; z-index: 2147483000;
  display: grid; grid-template-rows: auto auto minmax(0,1fr) auto;
  background: var(--bg); color: var(--ink); overflow: hidden;
  font-family: "Rethink Sans", "Segoe UI Variable Text", "Segoe UI", system-ui, -apple-system, sans-serif;
  font-variant-numeric: tabular-nums;
  font-feature-settings: "tnum" 1;
  -webkit-font-smoothing: antialiased;
}
#ext-poli-queue-board * { box-sizing: border-box; }

/* ---------- Header: tipografi di atas kertas, bukan bar warna ---------- */
.pq-header {
  display: flex; align-items: center; gap: 28px;
  padding: 18px 24px 16px; border-bottom: 1px solid var(--line);
}
.pq-brand { display: flex; align-items: center; gap: 14px; min-width: 0; }
.pq-logo { width: 52px; height: 52px; object-fit: contain; flex: none; }
.pq-brand-text { min-width: 0; }
.pq-brand .pq-eyebrow {
  display: block; margin-bottom: 4px;
  font-size: 13px; font-weight: 500; color: var(--muted);
}
.pq-brand h1 {
  margin: 0; font-size: clamp(24px, 1.4vw + 10px, 36px);
  font-weight: 500; line-height: 1.04; letter-spacing: -0.032em;
}
.pq-clock { margin-left: auto; text-align: right; }
.pq-clock strong {
  display: block; font-size: clamp(28px, 3.4vmin, 44px);
  font-weight: 500; line-height: 1; letter-spacing: -0.03em;
}
.pq-clock span { display: block; margin-top: 5px; font-size: 13px; color: var(--muted); }
.pq-actions {
  display: flex; gap: 8px; flex-wrap: wrap; justify-content: flex-end;
  padding-left: 24px; border-left: 1px solid var(--line);
}
.pq-btn {
  height: 40px; padding: 0 14px; border: 1px solid var(--line-strong);
  background: transparent; color: var(--ink); border-radius: 10px;
  font: 500 13px/1 inherit; cursor: pointer; white-space: nowrap;
  transition: background .16s ease, border-color .16s ease, transform .16s ease;
}
.pq-btn:hover { background: var(--surface); }
.pq-btn:active { transform: scale(.98); }
.pq-btn[aria-pressed="true"] { background: var(--ink); border-color: var(--ink); color: var(--bg); }
.pq-btn:focus-visible, .pq-tab:focus-visible, .pq-page-btn:focus-visible {
  outline: 2px solid var(--accent); outline-offset: 2px;
}

/* ---------- Filter: kata dengan garis bawah, bukan chip ---------- */
.pq-tabs {
  display: flex; gap: 2px; padding: 0 16px;
  border-bottom: 1px solid var(--line);
  overflow-x: auto; overscroll-behavior-x: contain;
  scrollbar-width: none;
}
.pq-tabs::-webkit-scrollbar { display: none; }
.pq-tab {
  margin-bottom: -1px; padding: 13px 12px 12px;
  border: 0; border-bottom: 2px solid transparent; background: none;
  color: var(--muted); font: 500 15px/1 inherit; cursor: pointer; white-space: nowrap;
  transition: color .16s ease, border-color .16s ease;
}
.pq-tab:hover { color: var(--ink); }
.pq-tab[aria-pressed="true"] { color: var(--ink); border-bottom-color: var(--ink); }

/* ---------- Main & grid ---------- */
.pq-main { display: flex; flex-direction: column; gap: 12px; min-height: 0; padding: 14px 24px 8px; }
.pq-page-info {
  display: flex; align-items: center; gap: 10px;
  min-height: 26px; font-size: 13px; color: var(--muted);
}
.pq-page-info .pq-spacer { margin-left: auto; }
.pq-page-count { color: var(--ink); font-weight: 500; }
.pq-page-btn {
  height: 28px; min-width: 28px; padding: 0 8px;
  border: 1px solid var(--line-strong); border-radius: var(--r-sm);
  background: transparent; color: var(--ink);
  font: 500 15px/1 inherit; cursor: pointer;
  transition: background .16s ease, border-color .16s ease;
}
.pq-page-btn:hover { background: var(--surface); }
.pq-grid {
  display: grid; grid-template-columns: repeat(2, minmax(0,1fr));
  grid-auto-rows: minmax(0,1fr); gap: 16px;
  flex: 1 1 auto; min-height: 0; overflow: hidden; align-content: stretch;
}
.pq-grid[data-cols="1"] { grid-template-columns: minmax(0,1fr); }
.pq-grid.is-focus { grid-template-columns: minmax(0,1fr); }

/* ---------- Kartu poli: permukaan putih, hairline, tanpa bayangan ---------- */
.pq-card {
  display: flex; flex-direction: column; min-height: 0; height: 100%;
  overflow: hidden; background: var(--card);
  border: 1px solid var(--line); border-radius: var(--r-lg);
  transition: transform .18s ease, border-color .18s ease;
}
.pq-card:hover { transform: translateY(-2px); border-color: var(--line-strong); }
.pq-card-head {
  display: flex; align-items: baseline; justify-content: space-between; gap: 12px;
  padding: 16px 20px 12px; border-bottom: 1px solid var(--line);
}
.pq-card-head h2 {
  margin: 0; font-size: clamp(19px, 1.6vmin + 8px, 26px);
  font-weight: 500; line-height: 1.15; letter-spacing: -0.022em;
}
.pq-card-head span { font-size: 13px; color: var(--muted); white-space: nowrap; }

/* Lane = baris tipografi dengan hairline, bukan kotak berwarna. */
.pq-lanes {
  display: flex; flex-direction: column; flex: 1 1 auto;
  min-height: 0; overflow: auto; padding: 2px 20px;
  scrollbar-width: thin; scrollbar-color: var(--line-strong) transparent;
}
.pq-lane {
  display: flex; flex-direction: column; justify-content: center; gap: 4px;
  flex: 1 1 auto; min-height: 0; padding: 10px 0;
}
.pq-lane + .pq-lane { border-top: 1px solid var(--line); }
/* Kartu overview dengan lebih dari satu dokter: angka tetap besar tetapi
   dipadatkan agar kedua lane muat tanpa scroll. */
.pq-lanes--overview { overflow: hidden; }
[data-density] .pq-lanes--overview .pq-lane { padding: 4px 0; gap: 2px; }
.pq-lanes--overview .pq-number { font-size: clamp(40px, 6.2vmin, 68px); }
.pq-lanes--duo { display: grid; grid-template-columns: repeat(2, minmax(0,1fr)); gap: 0 36px; align-content: stretch; }
.pq-lanes--duo .pq-lane { padding: 24px 0; }
.pq-lanes--duo .pq-lane + .pq-lane { border-top: 0; border-left: 1px solid var(--line); padding-left: 36px; }
.pq-lanes--grid { display: grid; grid-template-columns: repeat(2, minmax(0,1fr)); gap: 0 32px; align-content: start; }
.pq-lanes--grid .pq-lane { padding: 16px 0; }
.pq-lanes--grid .pq-lane:nth-child(even) { border-left: 1px solid var(--line); padding-left: 32px; }
.pq-lanes--grid .pq-lane:nth-child(-n+2) { border-top: 0; }

.pq-lane-head { display: flex; align-items: center; justify-content: space-between; gap: 14px; }
.pq-doctor {
  font-size: clamp(14px, 1.2vmin + 4px, 18px); font-weight: 500; color: var(--ink);
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}
.pq-badge {
  display: inline-flex; align-items: center; gap: 7px;
  font-size: 13px; font-weight: 500; color: var(--muted); white-space: nowrap;
}
.pq-badge::before {
  content: ""; width: 7px; height: 7px; border-radius: 50%;
  background: currentColor; flex: none;
}
.pq-lane--calling .pq-badge { color: var(--accent); }
.pq-lane--examining .pq-badge { color: var(--accent); }
.pq-lane--waiting .pq-badge { color: var(--warm); }
.pq-lane--finished .pq-badge, .pq-lane--inactive .pq-badge { color: var(--quiet); }
.pq-lane--calling .pq-badge::before {
  box-shadow: 0 0 0 0 rgba(44,88,119,.35);
  animation: pqPulse 2.6s ease-out infinite;
}
@keyframes pqPulse {
  0% { box-shadow: 0 0 0 0 rgba(44,88,119,.32); }
  70% { box-shadow: 0 0 0 7px rgba(44,88,119,0); }
  100% { box-shadow: 0 0 0 0 rgba(44,88,119,0); }
}

.pq-lane-body {
  display: flex; align-items: flex-end; justify-content: space-between;
  gap: 20px; flex-wrap: wrap;
}
.pq-number-wrap { min-width: 0; }
.pq-label { display: block; margin-bottom: 3px; font-size: 12px; font-weight: 500; color: var(--muted); }
.pq-number {
  font-size: clamp(52px, 7vmin, 76px); font-weight: 500;
  line-height: .96; letter-spacing: -0.045em; color: var(--ink);
}
.pq-lane--calling .pq-number { color: var(--accent); }
.pq-patient { margin-top: 4px; font-size: clamp(13px, 1.2vmin + 4px, 17px); color: var(--muted); }
.pq-patient--empty { opacity: .55; }
.pq-flash .pq-number { animation: pqPop 1.5s cubic-bezier(.2,.8,.2,1); }
@keyframes pqPop {
  0% { opacity: 0; transform: translateY(7px); }
  100% { opacity: 1; transform: none; }
}

.pq-side { display: flex; align-items: flex-end; gap: 24px; text-align: right; padding-bottom: 4px; }
.pq-stat { display: flex; flex-direction: column; gap: 2px; }
.pq-stat + .pq-stat { padding-left: 24px; border-left: 1px solid var(--line); }
.pq-stat > span { font-size: 12px; font-weight: 500; color: var(--muted); }
.pq-stat strong {
  font-size: clamp(28px, 3.6vmin, 44px); font-weight: 500;
  line-height: 1; letter-spacing: -0.035em; color: var(--ink);
}
.pq-stat .pq-unit { font-size: 13px; font-weight: 400; color: var(--muted); }
.pq-sisa-row { display: flex; align-items: baseline; justify-content: flex-end; gap: 4px; }

.pq-card-foot {
  display: flex; justify-content: space-between; gap: 12px;
  padding: 10px 20px; border-top: 1px solid var(--line);
  font-size: 12px; color: var(--muted);
}
.pq-empty { padding: 24px; text-align: center; font-size: clamp(18px, 2.2vmin, 24px); color: var(--muted); }

/* ---------- Footer: satu baris tenang ---------- */
.pq-footer {
  display: flex; align-items: center; justify-content: space-between; gap: 18px;
  padding: 12px 24px; border-top: 1px solid var(--line);
  font-size: 13px; color: var(--muted);
}
.pq-footer .pq-summary { color: var(--ink); }
.pq-footer .pq-sync { white-space: nowrap; }

/* ---------- Fokus satu poli ---------- */
.is-focus .pq-card-head h2 { font-size: clamp(24px, 3vmin, 34px); }
.is-focus .pq-doctor { font-size: clamp(16px, 1.8vmin, 22px); white-space: normal; }
.is-focus .pq-number { font-size: clamp(64px, 8.4vmin, 96px); }
.is-focus .pq-patient { font-size: clamp(15px, 1.6vmin, 19px); }
.is-focus .pq-stat strong { font-size: clamp(32px, 4vmin, 48px); }

/* ---------- Layar setengah ---------- */
[data-density="compact"] .pq-header { padding: 10px 16px 9px; gap: 18px; }
[data-density="compact"] .pq-logo { width: 42px; height: 42px; }
[data-density="compact"] .pq-brand .pq-eyebrow { font-size: 12px; margin-bottom: 2px; }
[data-density="compact"] .pq-brand h1 { font-size: clamp(20px, 2.4vmin, 28px); }
[data-density="compact"] .pq-clock strong { font-size: clamp(24px, 3vmin, 34px); }
[data-density="compact"] .pq-clock span { font-size: 11px; margin-top: 3px; }
[data-density="compact"] .pq-actions { padding-left: 16px; }
[data-density="compact"] .pq-btn { height: 32px; padding: 0 10px; font-size: 12px; border-radius: 8px; }
[data-density="compact"] .pq-tabs { padding: 0 10px; }
[data-density="compact"] .pq-tab { padding: 10px 9px 9px; font-size: 13px; }
[data-density="compact"] .pq-main { padding: 10px 16px 6px; gap: 8px; }
[data-density="compact"] .pq-page-info { min-height: 22px; font-size: 12px; }
[data-density="compact"] .pq-page-btn { height: 24px; min-width: 24px; font-size: 13px; }
[data-density="compact"] .pq-grid { gap: 12px; }
[data-density="compact"] .pq-card { border-radius: 16px; }
[data-density="compact"] .pq-card-head { padding: 11px 14px 9px; }
[data-density="compact"] .pq-card-head h2 { font-size: clamp(17px, 2.2vmin, 22px); }
[data-density="compact"] .pq-card-head span { font-size: 12px; }
[data-density="compact"] .pq-lanes { padding: 2px 14px; }
[data-density="compact"] .pq-lane { padding: 7px 0; gap: 4px; }
[data-density="compact"] .pq-doctor { font-size: clamp(13px, 1.5vmin, 16px); }
[data-density="compact"] .pq-badge { font-size: 12px; gap: 6px; }
[data-density="compact"] .pq-label { font-size: 11px; margin-bottom: 2px; }
[data-density="compact"] .pq-number { font-size: clamp(44px, 6.2vmin, 64px); }
[data-density="compact"] .is-focus .pq-number { font-size: clamp(56px, 8vmin, 84px); }
[data-density="compact"] .pq-patient { font-size: clamp(12px, 1.4vmin, 15px); }
[data-density="compact"] .pq-side { gap: 18px; }
[data-density="compact"] .pq-stat + .pq-stat { padding-left: 18px; }
[data-density="compact"] .pq-stat > span { font-size: 11px; }
[data-density="compact"] .pq-stat strong { font-size: clamp(24px, 3.2vmin, 34px); }
[data-density="compact"] .pq-card-foot { padding: 7px 14px; font-size: 11px; }
[data-density="compact"] .pq-footer { padding: 8px 16px; font-size: 12px; }
[data-density="compact"] .pq-footer .pq-hint { display: none; }

[data-density="short"] .pq-header { padding: 8px 16px 7px; gap: 16px; }
[data-density="short"] .pq-logo { width: 36px; height: 36px; }
[data-density="short"] .pq-brand .pq-eyebrow { font-size: 11px; margin-bottom: 1px; }
[data-density="short"] .pq-brand h1 { font-size: clamp(19px, 3.4vmin, 24px); }
[data-density="short"] .pq-clock strong { font-size: clamp(22px, 4.2vmin, 28px); }
[data-density="short"] .pq-clock span { font-size: 10px; margin-top: 2px; }
[data-density="short"] .pq-actions { padding-left: 14px; gap: 6px; }
[data-density="short"] .pq-btn { height: 28px; padding: 0 9px; font-size: 11px; }
[data-density="short"] .pq-tabs { padding: 0 10px; }
[data-density="short"] .pq-tab { padding: 9px 8px 8px; font-size: 12px; }
[data-density="short"] .pq-main { padding: 8px 16px 4px; gap: 6px; }
[data-density="short"] .pq-page-info { min-height: 20px; font-size: 11px; }
[data-density="short"] .pq-page-btn { height: 22px; min-width: 22px; font-size: 12px; }
[data-density="short"] .pq-grid { gap: 10px; }
[data-density="short"] .pq-card { border-radius: 14px; }
[data-density="short"] .pq-card-head { padding: 9px 14px 7px; }
[data-density="short"] .pq-card-head h2 { font-size: clamp(16px, 3.4vmin, 20px); }
[data-density="short"] .pq-card-head span { font-size: 11px; }
[data-density="short"] .pq-lanes { padding: 2px 14px; }
[data-density="short"] .pq-lane { padding: 5px 0; gap: 3px; }
[data-density="short"] .pq-doctor { font-size: clamp(12px, 2.2vmin, 15px); }
[data-density="short"] .pq-badge { font-size: 11px; gap: 5px; }
[data-density="short"] .pq-badge::before { width: 6px; height: 6px; }
[data-density="short"] .pq-label { font-size: 10px; margin-bottom: 1px; }
[data-density="short"] .pq-number { font-size: clamp(40px, 9vmin, 52px); }
[data-density="short"] .is-focus .pq-number { font-size: clamp(48px, 12vmin, 64px); }
[data-density="short"] .pq-patient { font-size: clamp(11px, 2vmin, 14px); margin-top: 2px; }
[data-density="short"] .pq-side { gap: 14px; padding-bottom: 2px; }
[data-density="short"] .pq-stat + .pq-stat { padding-left: 14px; }
[data-density="short"] .pq-stat > span { font-size: 10px; }
[data-density="short"] .pq-stat strong { font-size: clamp(22px, 4.6vmin, 30px); }
[data-density="short"] .pq-stat .pq-unit { font-size: 11px; }
[data-density="short"] .pq-card-foot { padding: 5px 14px; font-size: 10px; }
[data-density="short"] .pq-footer { padding: 6px 16px; font-size: 11px; }
[data-density="short"] .pq-footer .pq-hint { display: none; }

[data-density="tiny"] .pq-header { padding: 6px 10px; gap: 10px; }
[data-density="tiny"] .pq-logo { width: 34px; height: 34px; }
[data-density="tiny"] .pq-brand h1 { font-size: 18px; }
[data-density="tiny"] .pq-clock span { display: none; }
[data-density="tiny"] .pq-actions { padding-left: 10px; }
[data-density="tiny"] .pq-btn:not(:first-child) { display: none; }
[data-density="tiny"] .pq-tabs { padding: 0 6px; }
[data-density="tiny"] .pq-main { padding: 6px 10px 3px; }
[data-density="tiny"] .pq-grid { gap: 8px; }
[data-density="tiny"] .pq-footer { padding: 5px 10px; font-size: 10px; }
[data-density="tiny"] .pq-footer .pq-hint { display: none; }

@media (prefers-reduced-motion: reduce) {
  .pq-card, .pq-btn, .pq-tab, .pq-page-btn { transition: none; }
  .pq-card:hover { transform: none; }
  .pq-lane--calling .pq-badge::before, .pq-flash .pq-number { animation: none; }
}
`;

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

/**
 * Tipografi dari dealer skill (Rethink Sans). Bila TV offline atau CSP rumah
 * sakit memblokir Google Fonts, fallback ke Segoe UI tetap rapi.
 */
let fontsRequested = false;
function ensureFontLinks(): void {
  if (fontsRequested || document.getElementById('pq-font-links')) return;
  fontsRequested = true;
  const head = document.head ?? document.documentElement;
  const preconnect = (href: string, anonymous = false): HTMLLinkElement => {
    const link = el('link');
    link.rel = 'preconnect';
    link.href = href;
    if (anonymous) link.crossOrigin = 'anonymous';
    return link;
  };
  const sheet = el('link');
  sheet.id = 'pq-font-links';
  sheet.rel = 'stylesheet';
  sheet.href =
    'https://fonts.googleapis.com/css2?family=Rethink+Sans:wght@400..700&display=swap';
  head.append(preconnect('https://fonts.googleapis.com'), preconnect('https://fonts.gstatic.com', true), sheet);
}

const STATUS_RANK: Record<PoliQueueStatus, number> = {
  calling: 0,
  examining: 1,
  waiting: 2,
  not_called: 3,
  finished: 4,
  inactive: 5,
};

/** Versi tampilan: kalimat biasa, bukan kapital semua (aturan tipografi skill). */
const STATUS_TEXT: Record<PoliQueueStatus, string> = {
  calling: 'Sedang dipanggil',
  examining: 'Sedang diperiksa',
  waiting: 'Menunggu panggilan',
  not_called: 'Belum dipanggil',
  finished: 'Antrian selesai',
  inactive: 'Poli tidak melayani',
};

const ACRONYMS = new Set([
  'THT', 'IGD', 'UGD', 'ICU', 'NICU', 'PICU', 'HCU', 'VK', 'KB', 'KIA',
  'PONEK', 'PONED', 'HD', 'CAPD', 'VCT', 'PTRM', 'MTBS', 'IPWL', 'BPJS',
]);

function titleCase(value: string): string {
  return value
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toLocaleUpperCase('id-ID') + word.slice(1).toLocaleLowerCase('id-ID'))
    .join(' ');
}

/** "KLINIK THT" → "Klinik THT", "KLINIK MATA" → "Klinik Mata". */
function displayPoliName(value: string): string {
  return value
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => {
      const upper = word.toLocaleUpperCase('id-ID');
      return ACRONYMS.has(upper) ? upper : titleCase(word);
    })
    .join(' ');
}

/** "dr. IVAN KURNIAWAN" → "dr. Ivan Kurniawan", "Sp.B" tetap. */
function displayDoctorName(value: string): string {
  return value.replace(/\b[A-Z]{2,}\b/g, (word) => {
    if (/^(DR|DRG|PROF|SP)$/.test(word)) return word.toLocaleLowerCase('id-ID');
    return titleCase(word);
  });
}

function formatCount(value: number | null): string {
  return value === null ? '—' : String(value);
}

function clampInt(raw: string | null, min: number, max: number, fallback: number): number {
  if (raw === null || raw.trim() === '') return fallback;
  const n = Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
}

whenFeatureEnabled('antrianPoliklinikDisplay', function () {
  if (document.getElementById(ROOT_ID)) return;

  const params = new URLSearchParams(location.search);
  const state = {
    snapshot: null as QueueSnapshot | null,
    activePoli: params.get('poli')?.trim() || null,
    rotate: params.get('rotate') === '1',
    intervalMs: clampInt(params.get('interval'), 5, 120, 15) * 1000,
    page: 0,
    failed: false,
    density: currentDensity(),
    lastNumbers: new Map<string, string | null>(),
  };

  const root = el('div');
  root.id = ROOT_ID;
  root.dataset.density = state.density;
  const style = el('style');
  style.textContent = CSS;
  root.appendChild(style);

  const header = el('header', 'pq-header');
  const brand = el('div', 'pq-brand');
  const logo = el('img', 'pq-logo') as HTMLImageElement;
  logo.src = '/assets/images/logo/Kota%20Jambi.png';
  logo.alt = 'Logo RSUD H. Abdul Manap';
  logo.loading = 'eager';
  logo.decoding = 'async';
  logo.addEventListener('error', () => { logo.style.display = 'none'; }, { once: true });
  const brandText = el('div', 'pq-brand-text');
  brandText.appendChild(el('span', 'pq-eyebrow', 'RSUD H. Abdul Manap'));
  brandText.appendChild(el('h1', undefined, 'Antrian Poliklinik'));
  brand.append(logo, brandText);
  const clock = el('div', 'pq-clock');
  const time = el('strong', undefined, '--:--:--');
  const date = el('span', undefined, '');
  clock.append(time, date);
  const actions = el('div', 'pq-actions');
  const rotateBtn = el('button', 'pq-btn');
  rotateBtn.type = 'button';
  const soundBtn = el('button', 'pq-btn', 'Suara panggilan');
  soundBtn.type = 'button';
  const fullscreenBtn = el('button', 'pq-btn', 'Layar penuh');
  fullscreenBtn.type = 'button';
  actions.append(rotateBtn, soundBtn, fullscreenBtn);
  header.append(brand, clock, actions);

  const tabs = el('nav', 'pq-tabs');
  tabs.setAttribute('aria-label', 'Filter poli');

  const main = el('main', 'pq-main');
  const pageInfo = el('div', 'pq-page-info');
  const grid = el('div', 'pq-grid');
  main.append(pageInfo, grid);

  const footer = el('footer', 'pq-footer');
  const summary = el('span', 'pq-summary', 'Menunggu data antrian…');
  const hint = el('span', 'pq-hint', 'Mohon perhatikan nomor antrian Anda');
  const sync = el('span', 'pq-sync', 'Diperbarui otomatis');
  footer.append(summary, hint, sync);

  root.append(header, tabs, main, footer);
  let rotationTimer: number | undefined;
  let clockTimer: number | undefined;

  function groups(): PoliGroup[] {
    return groupByPoli(state.snapshot?.lanes ?? []);
  }

  function pageCount(): number {
    const pageSize = overviewPageSize(state.density);
    return Math.max(1, Math.ceil(groups().length / pageSize));
  }

  function renderTabs(allGroups: PoliGroup[]): void {
    tabs.textContent = '';
    const options: Array<{ label: string; value: string | null }> = [
      { label: 'Semua poli', value: null },
      ...allGroups.map((group) => ({ label: displayPoliName(group.name), value: group.name })),
    ];
    for (const option of options) {
      const isActive =
        option.value === null ? state.activePoli === null : state.activePoli === option.value;
      const button = el('button', 'pq-tab', option.label);
      button.type = 'button';
      button.setAttribute('aria-pressed', String(isActive));
      button.addEventListener('click', () => {
        state.activePoli = option.value;
        state.page = 0;
        restartRotation();
        render();
      });
      tabs.appendChild(button);
    }
  }

  function buildLane(lane: QueueLane, snapshot: QueueSnapshot): HTMLElement {
    const key = `${lane.poli}|${lane.idDokter}`;
    const current = lane.pasien?.noAntrian ?? null;
    const previous = state.lastNumbers.get(key);
    // Flash sekali saat nomor berubah; kartu memang direbuild tiap poll.
    const justChanged = previous !== undefined && current !== null && previous !== current;
    state.lastNumbers.set(key, current);

    const status = laneStatus(lane, snapshot.last);
    const item = el('div', `pq-lane pq-lane--${status}`);
    if (justChanged) item.classList.add('pq-flash');

    const head = el('div', 'pq-lane-head');
    head.append(
      el('span', 'pq-doctor', displayDoctorName(lane.dokter || '-')),
      el('span', 'pq-badge', STATUS_TEXT[status]),
    );

    const body = el('div', 'pq-lane-body');
    const mainInfo = el('div', 'pq-number-wrap');
    const patientName = lane.pasien ? maskPatientName(lane.pasien.nama) : '';
    mainInfo.append(
      el('span', 'pq-label', 'Nomor antrian'),
      el('div', 'pq-number', current ?? '—'),
      el(
        'div',
        patientName ? 'pq-patient' : 'pq-patient pq-patient--empty',
        patientName ? `Pasien · ${patientName}` : 'Pasien · —',
      ),
    );

    const side = el('div', 'pq-side');
    const nextStat = el('div', 'pq-stat');
    nextStat.append(
      el('span', undefined, 'Berikutnya'),
      el('strong', undefined, nextQueueNumber(current) ?? '—'),
    );
    const sisaStat = el('div', 'pq-stat');
    sisaStat.appendChild(el('span', undefined, 'Sisa'));
    const sisaRow = el('div', 'pq-sisa-row');
    sisaRow.appendChild(el('strong', undefined, formatCount(lane.sisa)));
    if (lane.sisa !== null) sisaRow.appendChild(el('span', 'pq-unit', 'pasien'));
    sisaStat.appendChild(sisaRow);
    side.append(nextStat, sisaStat);
    body.append(mainInfo, side);
    item.append(head, body);
    return item;
  }

  function buildCard(group: PoliGroup, snapshot: QueueSnapshot, focus: boolean): HTMLElement {
    const card = el('article', 'pq-card');
    const head = el('div', 'pq-card-head');
    head.append(
      el('h2', undefined, displayPoliName(group.name)),
      el('span', undefined, `${group.lanes.length} dokter`),
    );

    const lanes = el('div', 'pq-lanes');
    if (focus && group.lanes.length === 2) lanes.classList.add('pq-lanes--duo');
    else if (focus && group.lanes.length > 2) lanes.classList.add('pq-lanes--grid');
    else if (!focus && group.lanes.length > 1) lanes.classList.add('pq-lanes--overview');
    // Prioritaskan lane yang sedang dipanggil/diperiksa agar selalu terlihat
    // walau kartu perlu scroll saat dokter dalam satu poli banyak.
    const ordered = [...group.lanes].sort(
      (a, b) => STATUS_RANK[laneStatus(a, snapshot.last)] - STATUS_RANK[laneStatus(b, snapshot.last)],
    );
    for (const lane of ordered) lanes.appendChild(buildLane(lane, snapshot));

    const foot = el('div', 'pq-card-foot');
    foot.append(
      el('span', 'pq-foot-sisa', `Sisa ${formatCount(group.remaining)} pasien`),
      el('span', 'pq-foot-total', `Total hari ini ${formatCount(group.total)} pasien`),
    );

    card.append(head, lanes, foot);
    return card;
  }

  function renderPageInfo(totalGroups: number): void {
    pageInfo.textContent = '';
    const pages = pageCount();
    if (state.activePoli) {
      pageInfo.appendChild(el('span', undefined, `Fokus poli · ${displayPoliName(state.activePoli)}`));
      return;
    }
    pageInfo.appendChild(
      el(
        'span',
        undefined,
        `${Math.min(overviewPageSize(state.density), totalGroups)} dari ${totalGroups} poli`,
      ),
    );
    if (pages <= 1) return;
    pageInfo.appendChild(el('span', 'pq-spacer'));
    const prev = el('button', 'pq-page-btn', '‹');
    prev.type = 'button';
    prev.setAttribute('aria-label', 'Halaman sebelumnya');
    prev.addEventListener('click', () => goPage(-1));
    const label = el('span', 'pq-page-count', `${state.page + 1} / ${pages}`);
    const next = el('button', 'pq-page-btn', '›');
    next.type = 'button';
    next.setAttribute('aria-label', 'Halaman berikutnya');
    next.addEventListener('click', () => goPage(1));
    pageInfo.append(prev, label, next);
  }

  function render(): void {
    const snapshot = state.snapshot;
    if (!snapshot) {
      grid.textContent = '';
      grid.appendChild(el('div', 'pq-empty', 'Memuat data antrian…'));
      return;
    }
    const allGroups = groups();
    renderTabs(allGroups);

    const focus = state.activePoli !== null;
    let shown: PoliGroup[];
    if (focus) {
      const key = state.activePoli?.toLocaleLowerCase('id-ID');
      shown = allGroups.filter((group) => group.name.toLocaleLowerCase('id-ID') === key);
      grid.classList.add('is-focus');
      delete grid.dataset.cols;
    } else {
      const pages = pageCount();
      if (state.page >= pages) state.page = 0;
      const pageSize = overviewPageSize(state.density);
      shown = allGroups.slice(state.page * pageSize, (state.page + 1) * pageSize);
      grid.classList.remove('is-focus');
      grid.dataset.cols = String(
        Math.min(overviewColumns(state.density), Math.max(1, shown.length)),
      );
    }

    grid.textContent = '';
    if (shown.length === 0) {
      grid.appendChild(el('div', 'pq-empty', 'Belum ada data antrian untuk poli ini.'));
    } else {
      for (const group of shown) grid.appendChild(buildCard(group, snapshot, focus));
    }
    renderPageInfo(allGroups.length);

    const totalLane = snapshot.lanes.length;
    const totalWaiting = allGroups.reduce((n, g) => n + g.remaining, 0);
    summary.textContent = `${allGroups.length} poli · ${totalLane} dokter · ${totalWaiting} pasien menunggu`;
    sync.textContent = state.failed
      ? 'Koneksi data terganggu, mencoba lagi…'
      : `Diperbarui ${new Date().toLocaleTimeString('id-ID', { hour12: false })}`;
  }

  function goPage(delta: number): void {
    const pages = pageCount();
    state.page = (state.page + delta + pages) % pages;
    restartRotation();
    render();
  }

  function restartRotation(): void {
    if (rotationTimer !== undefined) window.clearInterval(rotationTimer);
    rotationTimer = undefined;
    rotateBtn.setAttribute('aria-pressed', String(state.rotate));
    rotateBtn.textContent = state.rotate
      ? `Rotasi aktif · ${Math.round(state.intervalMs / 1000)} dtk`
      : 'Rotasi mati';
    if (!state.rotate || state.activePoli) return;
    rotationTimer = window.setInterval(() => goPage(1), state.intervalMs);
  }

  async function refresh(): Promise<void> {
    try {
      const response = await fetch(`${DATA_URL}?opsi=get_data&_=${Date.now()}`, {
        cache: 'no-store',
        credentials: 'same-origin',
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      state.snapshot = parseQueueSnapshot(await response.json());
      state.failed = false;
    } catch {
      state.failed = true; // data terakhir tetap ditampilkan
    }
    render();
  }

  function updateClock(): void {
    const now = new Date();
    time.textContent = now.toLocaleTimeString('id-ID', { hour12: false });
    date.textContent = now.toLocaleDateString('id-ID', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  }

  rotateBtn.addEventListener('click', () => {
    state.rotate = !state.rotate;
    if (state.rotate) {
      state.activePoli = null;
      state.page = 0;
    }
    restartRotation();
    render();
  });

  soundBtn.addEventListener('click', () => {
    const confirm = document.querySelector<HTMLElement>('.swal-button--confirm');
    if (confirm) {
      confirm.click();
      soundBtn.textContent = 'Suara aktif';
    } else {
      soundBtn.textContent = 'Suara aktif';
    }
  });

  fullscreenBtn.addEventListener('click', () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void document.documentElement.requestFullscreen?.();
  });

  // Resize/DPI change: susun ulang jumlah kartu per halaman. Dibungkus rAF
  // supaya drag jendela tidak memicu rebuild DOM puluhan kali per detik.
  let resizeFrame = 0;
  window.addEventListener('resize', () => {
    if (resizeFrame) return;
    resizeFrame = window.requestAnimationFrame(() => {
      resizeFrame = 0;
      const density = currentDensity();
      if (density !== state.density) {
        state.density = density;
        root.dataset.density = density;
        state.page = 0;
        restartRotation();
      }
      const pages = pageCount();
      if (state.page >= pages) state.page = 0;
      render();
    });
  });

  const start = (): void => {
    ensureFontLinks();
    document.documentElement.classList.add('pq-active');
    (document.body ?? document.documentElement).appendChild(root);
    updateClock();
    void refresh();
    clockTimer = window.setInterval(updateClock, 1000);
    window.setInterval(() => void refresh(), POLL_MS);
    restartRotation();
  };

  // document_start: tunggu body tersedia sebelum append root.
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start, { once: true });
  } else {
    start();
  }

  // Guard untuk watch mode/HMR bila script pernah di-inject dua kali.
  window.addEventListener('beforeunload', () => {
    if (clockTimer !== undefined) window.clearInterval(clockTimer);
    if (rotationTimer !== undefined) window.clearInterval(rotationTimer);
    if (resizeFrame) window.cancelAnimationFrame(resizeFrame);
  });
});
