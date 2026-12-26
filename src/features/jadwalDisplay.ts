/**
 * Takeover redesign display jadwal dokter (/public/jadwal) meniru pola
 * ketersediaanBedDisplay: root sendiri full-screen, halaman asli disembunyikan.
 *
 * Data jadwal dokter dari API resmi (yang benar/lengkap):
 * - GET https://dev.rsudkotajambi.id/rs/api/jadwal-dokter (semua dokter,
 *   difilter hari ini WIB, slot digabung per dokter) tiap 60 dtk —
 *   fetch langsung, fallback proxy background PROXY_FETCH (anti-CORS),
 *   dan fallback terakhir fragmen lama GET /public/jadwal/data.
 * Elemen native di-hidden tapi script asli tetap jalan di belakang.
 * Fail-safe: root dipasang hanya setelah fetch pertama berhasil.
 */
import { whenFeatureEnabled } from './shared/featureGate';

const STYLE_ID = 'ext-jadwal-display-style';
const ROOT_ID = 'ext-own-root';
const POLL_MS = 60_000;
const CLOCK_MS = 1_000;

type StatusTab = 'all' | 'hadir' | 'tidak' | 'live';

interface Row {
  no: string;
  name: string;
  jam: string;
  poli: string;
  status: string;
}

interface State {
  rows: Row[];
  query: string;
  poli: string | 'all';
  tab: StatusTab;
  failed: boolean;
  lastSync: Date | null;
}

function refineName(raw: string): string {
  const t = raw.replace(/\s+/g, ' ').trim().replace(/,(\S)/g, ', $1');
  const letters = t.replace(/[^A-Za-z]/g, '');
  if (!letters) return t;
  const upper = (letters.match(/[A-Z]/g) || []).length;
  if (upper / letters.length < 0.6) return t;
  return t.replace(/[A-Za-z]+/g, (w, offset: number, full: string) => {
    if (w !== w.toUpperCase()) return w;
    if (w === 'DR') return 'dr';
    if (w.length <= 1) return w;
    if (w.length === 2) {
      if (offset > 0 && full[offset - 1] === '.') return w;
      return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
    }
    return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
  });
}

function parseRange(jam: string): [number, number] | null {
  const ms = Array.from(jam.matchAll(/(\d{1,2})[:.](\d{2})/g));
  if (ms.length < 2) return null;
  return [
    parseInt(ms[0][1], 10) * 60 + parseInt(ms[0][2], 10),
    parseInt(ms[1][1], 10) * 60 + parseInt(ms[1][2], 10),
  ];
}

function is24Jam(jam: string): boolean {
  return /^0{1,2}[:.]0{2}\s*-\s*23[:.]59$/.test(jam.trim());
}

function jakartaMinutes(): number {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Jakarta',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(new Date());
  const h = parseInt(parts.find((p) => p.type === 'hour')?.value || '0', 10) % 24;
  const m = parseInt(parts.find((p) => p.type === 'minute')?.value || '0', 10);
  return h * 60 + m;
}

type Derived = 'live' | 'upcoming' | 'done';
function derivedOf(row: Row): Derived {
  if (is24Jam(row.jam)) return 'live';
  const r = parseRange(row.jam);
  if (!r) return 'upcoming';
  const now = jakartaMinutes();
  if (now < r[0]) return 'upcoming';
  if (now > r[1]) return 'done';
  return 'live';
}

function isHadir(row: Row): boolean {
  return /hadir/i.test(row.status) && !/tidak/i.test(row.status);
}
function isTidak(row: Row): boolean {
  return /tidak|libur|cuti/i.test(row.status);
}

function parseRows(html: string): Row[] {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  let trs = Array.from(doc.querySelectorAll('table.tabel tbody tr'));
  if (trs.length === 0) trs = Array.from(doc.querySelectorAll('table tbody tr'));
  const rows: Row[] = [];
  for (const tr of trs) {
    const tds = Array.from(tr.querySelectorAll('td'));
    if (tds.length < 5) continue;
    const cell = (i: number) => (tds[i]?.textContent || '').replace(/\s+/g, ' ').trim();
    const row: Row = { no: cell(0), name: cell(1), jam: cell(2), poli: cell(3), status: cell(4) };
    if (!row.name && !row.poli) continue;
    rows.push(row);
  }
  return rows;
}

const API_JADWAL_DOKTER = 'https://dev.rsudkotajambi.id/rs/api/jadwal-dokter';

interface ApiSlot {
  HARI?: string;
  JAM_MULAI?: string;
  JAM_SELESAI?: string;
}
interface ApiDokter {
  NAMA_DOKTER?: string;
  SPESIALISASI?: string;
  JADWAL?: ApiSlot[];
}

function todayNameJakarta(): string {
  return new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', weekday: 'long' })
    .format(new Date())
    .toUpperCase();
}

function toMinutes(t: string | undefined): number | null {
  const m = (t || '').trim().match(/^(\d{1,2}):(\d{2})/);
  if (!m) return null;
  return parseInt(m[1], 10) * 60 + parseInt(m[2], 10);
}

function fmtDot(min: number): string {
  const h = String(Math.floor(min / 60)).padStart(2, '0');
  const m = String(min % 60).padStart(2, '0');
  return `${h}.${m}`;
}

/** API jadwal-dokter -> baris hari ini (slot per dokter digabung: mulai terawal s.d. selesai terakir). */
function parseApiRows(payload: unknown): Row[] | null {
  if (!payload || typeof payload !== 'object') return null;
  const data = (payload as { data?: unknown }).data;
  if (!Array.isArray(data)) return null;
  const today = todayNameJakarta();
  const byDoctor = new Map<string, { name: string; poli: string; start: number; end: number }>();
  for (const item of data as ApiDokter[]) {
    const name = (item?.NAMA_DOKTER || '').replace(/\s+/g, ' ').trim();
    if (!name || !Array.isArray(item.JADWAL)) continue;
    const poli = (item.SPESIALISASI || '').replace(/\s+/g, ' ').trim() || '—';
    for (const slot of item.JADWAL) {
      if ((slot?.HARI || '').toUpperCase() !== today) continue;
      const a = toMinutes(slot.JAM_MULAI);
      const b = toMinutes(slot.JAM_SELESAI);
      if (a === null || b === null) continue;
      const key = `${name}|${poli}`;
      const prev = byDoctor.get(key);
      if (prev) {
        prev.start = Math.min(prev.start, a);
        prev.end = Math.max(prev.end, b);
      } else {
        byDoctor.set(key, { name, poli, start: a, end: b });
      }
    }
  }
  const merged = Array.from(byDoctor.values()).sort(
    (x, y) => x.start - y.start || x.name.localeCompare(y.name, 'id'),
  );
  const now = jakartaMinutes();
  return merged.map((d, i) => ({
    no: `${i + 1}.`,
    name: d.name,
    jam: `${fmtDot(d.start)} - ${fmtDot(d.end)}`,
    poli: d.poli,
    status: now >= d.start && now <= d.end ? 'Hadir' : now < d.start ? 'Terjadwal' : 'Selesai',
  }));
}

async function fetchApiRows(): Promise<Row[] | null> {
  const parse = (txt: string): Row[] | null => {
    try {
      return parseApiRows(JSON.parse(txt));
    } catch {
      return null;
    }
  };
  // 1) fetch langsung (host_permissions https dev)
  try {
    const r = await fetch(API_JADWAL_DOKTER, {
      headers: { Accept: 'application/json' },
      cache: 'no-store',
    });
    if (r.ok) {
      const rows = parse(await r.text());
      if (rows) return rows;
    }
  } catch {
    /* lanjut ke proxy */
  }
  // 2) proxy background (bebas CORS halaman)
  try {
    const resp = (await chrome.runtime.sendMessage({
      type: 'PROXY_FETCH',
      url: API_JADWAL_DOKTER,
      method: 'GET',
      data: {},
    })) as { success?: boolean; html?: string } | undefined;
    if (resp?.success && typeof resp.html === 'string') {
      const rows = parse(resp.html);
      if (rows) return rows;
    }
  } catch {
    /* fallback terakhir di pollData */
  }
  return null;
}

function fmtClock(d: Date): string {
  return d.toLocaleTimeString('id-ID', { timeZone: 'Asia/Jakarta', hour12: false });
}
function fmtDate(d: Date): string {
  return d.toLocaleDateString('id-ID', {
    timeZone: 'Asia/Jakarta',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  cls?: string,
  textContent?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (textContent !== undefined) node.textContent = textContent;
  return node;
}

let fontRequested = false;
function ensureFonts(): void {
  if (fontRequested || document.getElementById('pq-jd-fonts')) return;
  fontRequested = true;
  const head = document.head || document.documentElement;
  const pre1 = el('link');
  pre1.rel = 'preconnect';
  pre1.href = 'https://fonts.googleapis.com';
  const pre2 = el('link');
  pre2.rel = 'preconnect';
  pre2.href = 'https://fonts.gstatic.com';
  pre2.crossOrigin = 'anonymous';
  const css = el('link');
  css.id = 'pq-jd-fonts';
  css.rel = 'stylesheet';
  css.href = 'https://fonts.googleapis.com/css2?family=Rethink+Sans:wght@400..700&display=swap';
  head.append(pre1, pre2, css);
}

const CSS = `
body.ext-own-takeover > *:not(#${ROOT_ID}) { display:none !important; }
#${ROOT_ID}{
  --bg:#F3F1EC; --card:#FFFFFF; --surface:#E9E5DC;
  --ink:#1D2530; --muted:#5A6270;
  --line:rgba(29,37,48,.13); --line-strong:rgba(29,37,48,.24);
  --accent:#2C5877; --accent-ink:#FFFFFF;
  --ok:#2E6B4F; --ok-bg:#EDF5F0;
  --warn:#9A6A1F; --warn-bg:#F7F1E6;
  --bad:#A1493B; --bad-bg:#F8EEEC;
  --off:#7A8088; --off-bg:#EFEDEA;
  --r:20px;
  position:fixed; inset:0; z-index:2147483000;
  display:grid; grid-template-rows:auto auto minmax(0,1fr) auto;
  background:var(--bg); color:var(--ink); overflow:hidden;
  font-family:"Rethink Sans","Segoe UI Variable Text","Segoe UI",system-ui,sans-serif;
  font-variant-numeric:tabular-nums; font-feature-settings:"tnum" 1;
  -webkit-font-smoothing:antialiased;
}
#${ROOT_ID} *, #${ROOT_ID} *::before, #${ROOT_ID} *::after { box-sizing:border-box; }

.jd-main{min-height:0;overflow:hidden;padding:16px 24px 10px}
.jd-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:14px;align-content:start}
  .jd-track{display:flex;height:100%;transition:transform .7s cubic-bezier(.22,.61,.36,1)}
  .jd-slide{flex:0 0 100%;min-width:0;display:flex;flex-direction:column;overflow:hidden;padding-left:14px;padding-right:14px}
  .jd-slide-head{display:flex;align-items:baseline;gap:12px;margin:6px 0 16px 0;padding-top:8px}
  .jd-slide-poli{font-size:22px;font-weight:650;line-height:1.3;letter-spacing:-.02em;color:var(--ink);padding-top:2px}
  .jd-slide-count{font-size:13px;color:var(--muted)}
  .jd-slide .jd-grid{flex:1;min-height:0;overflow:hidden;align-content:start}
  .jd-pagination{display:flex;align-items:center;gap:14px;padding:10px 24px;border-top:1px solid var(--line)}
  .jd-page-btn{width:40px;height:40px;flex:0 0 auto;border:1px solid var(--line-strong);background:var(--card);color:var(--ink);border-radius:999px;font-size:20px;line-height:1;cursor:pointer}
  .jd-page-btn:hover{background:var(--surface)}
  .jd-page-btn:focus-visible,.jd-dot:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
  .jd-dots{display:flex;gap:6px;align-items:center;justify-content:center;flex-wrap:wrap;flex:1}
  .jd-dot{width:10px;height:10px;border-radius:999px;border:1px solid var(--line-strong);background:transparent;padding:0;cursor:pointer;transition:all .25s ease}
  .jd-dot.is-active{width:26px;background:var(--accent);border-color:var(--accent)}
  .jd-page-label{font-size:13px;color:var(--muted);font-variant-numeric:tabular-nums;white-space:nowrap}
  .jd-progress{height:3px;background:var(--surface);margin:0 24px 10px 24px;border-radius:999px;overflow:hidden;flex:0 0 auto}
  .jd-progress > i{display:block;height:100%;background:var(--accent);width:0%}
  .jd-card{display:flex;flex-direction:column;min-width:0;background:var(--card);border:1px solid var(--line);border-radius:var(--r);padding:16px 18px;transition:transform .18s,border-color .18s}
.jd-card:hover{transform:translateY(-2px);border-color:var(--line-strong)}
.jd-card-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;margin-bottom:18px}
.jd-name{margin:0;font-size:18px;font-weight:600;line-height:1.2;letter-spacing:-.02em;color:var(--ink)}
.jd-poli{margin-top:8px;font-size:13px;line-height:1.4;color:var(--muted)}
.jd-badge{display:inline-flex;align-items:center;gap:6px;padding:5px 10px;border-radius:999px;font-size:12px;font-weight:600;white-space:nowrap;border:1px solid transparent}
.jd-badge::before{content:"";width:6px;height:6px;border-radius:50%;background:currentColor}
.jd-badge.hadir{color:var(--ok);background:var(--ok-bg);border-color:rgba(46,107,79,.14)}
.jd-badge.tidak{color:var(--bad);background:var(--bad-bg);border-color:rgba(161,73,59,.14)}
.jd-badge.other{color:var(--off);background:var(--off-bg);border-color:rgba(90,98,112,.16)}
.jd-badge.is-live::before{animation:jd-pulse 1.8s ease-in-out infinite}
@keyframes jd-pulse{0%,100%{opacity:1}50%{opacity:.35}}
.jd-jamrow{display:flex;align-items:flex-end;justify-content:space-between;gap:16px;margin-bottom:10px}
.jd-jam{font-size:clamp(26px,2.6vw,36px);font-weight:600;line-height:1;letter-spacing:-.03em;color:var(--ink);white-space:nowrap}
.jd-card.is-done .jd-jam{color:var(--off)}
.jd-cap{text-align:right;font-size:13px;color:var(--muted);padding-bottom:2px}
.jd-cap strong{display:block;font-size:16px;font-weight:600;color:var(--ink);letter-spacing:-.02em}
.jd-bar{height:6px;background:var(--surface);border-radius:999px;overflow:hidden;margin-bottom:10px}
.jd-bar > span{display:block;height:100%;border-radius:999px;background:var(--accent);transition:width .4s ease}
.jd-card.is-live .jd-bar > span{background:var(--ok)}
.jd-card.is-done .jd-bar > span{background:var(--off)}
.jd-card.is-tidak .jd-bar > span{background:var(--bad)}
.jd-meta{display:flex;justify-content:space-between;gap:10px;font-size:12px;color:var(--muted)}
.jd-meta strong{color:var(--ink);font-weight:500}
.jd-empty{padding:40px 24px;text-align:center;color:var(--muted);font-size:15px;border:1px dashed var(--line-strong);border-radius:var(--r);background:rgba(255,255,255,.35)}
.jd-footer{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:12px 24px;border-top:1px solid var(--line);font-size:13px;color:var(--muted)}
.jd-footer .sum{color:var(--ink)}
@media (max-width:1100px){
  .jd-main,.jd-footer{padding-left:16px;padding-right:16px}
}
@media (max-width:760px){
  .jd-grid{grid-template-columns:1fr}
}
@media (prefers-reduced-motion: reduce){
  .jd-card,.jd-bar > span,.jd-track{transition:none}
  .jd-card:hover{transform:none}
  .jd-badge.is-live::before{animation:none}
}
`;

function mount(): void {
  if (document.getElementById(ROOT_ID)) return;
  const style = el('style');
  style.id = STYLE_ID;
  style.textContent = CSS;

  const state: State = {
    rows: [],
    query: '',
    poli: 'all',
    tab: 'all',
    failed: false,
    lastSync: null,
  };
  let built = false;
  let retries = 0;

  const root = el('div');
  root.id = ROOT_ID;
  root.setAttribute('role', 'application');
  root.setAttribute('aria-label', 'Jadwal dokter poli');
  root.appendChild(style);

  // Header (pola ketersediaan bed)
  const header = el('header', 'ext-display-header');
  const brand = el('div', 'ext-display-brand');
  const logo = el('img', 'ext-display-logo') as HTMLImageElement;
  logo.src = '/assets/images/logo/Kota%20Jambi.png';
  logo.alt = 'Logo RSUD H. Abdul Manap';
  logo.addEventListener(
    'error',
    () => {
      logo.style.display = 'none';
    },
    { once: true },
  );
  const brandText = el('div', 'ext-display-brand-text');
  brandText.append(
    el('span', 'ext-display-eyebrow', 'RSUD H. Abdul Manap'),
    el('h1', undefined, 'Jadwal dokter poli'),
  );
  brand.append(logo, brandText);
  const clock = el('div', 'ext-display-clock');
  const clockTime = el('strong', undefined, '--:--:--');
  const clockDate = el('span', undefined, '-');
  clock.append(clockTime, clockDate);
  const actions = el('div', 'ext-display-actions');
  const fullBtn = el('button', 'ext-display-btn', 'Layar penuh');
  fullBtn.type = 'button';
  actions.append(fullBtn);
  const right = el('div', 'ext-display-right');
  right.append(clock, actions);
  header.append(brand, right);

  // Main: track slide per poli (animasi geser + pagination)
  const main = el('main', 'jd-main');
  const track = el('div', 'jd-track');
  main.appendChild(track);

  const pagination = el('div', 'jd-pagination');
  const prevBtn = el('button', 'jd-page-btn', '\u2039');
  prevBtn.type = 'button';
  prevBtn.setAttribute('aria-label', 'Halaman sebelumnya');
  const dots = el('div', 'jd-dots');
  const pageLabel = el('span', 'jd-page-label', '');
  const nextBtn = el('button', 'jd-page-btn', '\u203a');
  nextBtn.type = 'button';
  nextBtn.setAttribute('aria-label', 'Halaman berikutnya');
  pagination.append(prevBtn, dots, pageLabel, nextBtn);
  const progress = el('div', 'jd-progress');
  const progressFill = el('i', '');
  progress.appendChild(progressFill);

  // Footer
  const footer = el('footer', 'jd-footer');
  const footSum = el('span', 'sum', 'Memuat data...');
  const footSync = el('span', undefined, 'Pembaruan otomatis');
  footer.append(footSum, footSync);

  root.append(header, main, pagination, progress, footer);

  function updateClock(): void {
    const now = new Date();
    clockTime.textContent = fmtClock(now);
    clockDate.textContent = fmtDate(now);
  }

  function visibleRows(): Row[] {
    const q = state.query.toLocaleLowerCase('id-ID').trim();
    return state.rows.filter((r) => {
      if (state.poli !== 'all' && r.poli !== state.poli) return false;
      if (state.tab === 'hadir' && !isHadir(r)) return false;
      if (state.tab === 'tidak' && !isTidak(r)) return false;
      if (state.tab === 'live' && !(isHadir(r) && derivedOf(r) === 'live')) return false;
      if (q) {
        const hay = `${r.name} ${r.poli}`.toLocaleLowerCase('id-ID');
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function badgeOf(row: Row): { cls: string; label: string; live: boolean } {
    if (isHadir(row))
      return { cls: 'hadir', label: row.status || 'Hadir', live: derivedOf(row) === 'live' };
    if (isTidak(row)) return { cls: 'tidak', label: row.status || 'Tidak hadir', live: false };
    return { cls: 'other', label: row.status || '—', live: false };
  }

  function stateText(row: Row): string {
    if (isTidak(row)) return 'Tidak hadir hari ini';
    if (is24Jam(row.jam)) return 'Praktik 24 jam';
    const d = derivedOf(row);
    if (d === 'live') return 'Sedang praktik';
    if (d === 'upcoming') return 'Belum mulai';
    return 'Selesai praktik';
  }

  function progressPct(row: Row): number {
    if (is24Jam(row.jam)) return Math.round((jakartaMinutes() / 1440) * 100);
    const r = parseRange(row.jam);
    if (!r) return 0;
    const now = jakartaMinutes();
    if (now <= r[0]) return 0;
    if (now >= r[1]) return 100;
    return Math.round(((now - r[0]) / (r[1] - r[0])) * 100);
  }

  const SLIDE_PAGE_SIZE = 8;
  const SLIDE_MS = 6000;
  let pagesList: Array<{ poli: string; rows: Row[] }> = [];
  let currentPage = 0;
  let cycleStart = Date.now();
  let slideTimer = 0;

  function buildPages(rows: Row[]): Array<{ poli: string; rows: Row[] }> {
    const groups = new Map<string, Row[]>();
    for (const r of rows) {
      const key = r.poli || '—';
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push(r);
    }
    const out: Array<{ poli: string; rows: Row[] }> = [];
    for (const [poli, list] of groups) {
      for (let i = 0; i < list.length; i += SLIDE_PAGE_SIZE) {
        out.push({ poli, rows: list.slice(i, i + SLIDE_PAGE_SIZE) });
      }
    }
    return out;
  }

  function goToPage(idx: number, animate = true): void {
    if (pagesList.length === 0) return;
    currentPage = ((idx % pagesList.length) + pagesList.length) % pagesList.length;
    track.style.transition = animate ? '' : 'none';
    track.style.transform = `translateX(-${currentPage * 100}%)`;
    if (!animate) {
      void track.offsetWidth;
      track.style.transition = '';
    }
    cycleStart = Date.now();
    dots
      .querySelectorAll('.jd-dot')
      .forEach((d, i) => d.classList.toggle('is-active', i === currentPage));
    const pg = pagesList[currentPage];
    pageLabel.textContent = pg ? `${pg.poli} · Hal. ${currentPage + 1} / ${pagesList.length}` : '';
    // auto-slide: jadwalkan geser berikutnya (timer direset tiap pindah halaman)
    window.clearTimeout(slideTimer);
    if (pagesList.length > 1) {
      slideTimer = window.setTimeout(() => goToPage(currentPage + 1), SLIDE_MS);
    }
  }

  prevBtn.addEventListener('click', () => goToPage(currentPage - 1));
  nextBtn.addEventListener('click', () => goToPage(currentPage + 1));

  function makeCard(r: Row): HTMLElement {
    const b = badgeOf(r);
    const d = derivedOf(r);
    const cls = `jd-card${d === 'live' && isHadir(r) ? ' is-live' : ''}${d === 'done' ? ' is-done' : ''}${isTidak(r) ? ' is-tidak' : ''}`;
    const card = el('article', cls);
    const head = el('div', 'jd-card-head');
    const left = el('div');
    left.append(el('h2', 'jd-name', refineName(r.name)), el('div', 'jd-poli', r.poli));
    const badge = el('span', `jd-badge ${b.cls}${b.live ? ' is-live' : ''}`, b.label);
    head.append(left, badge);

    const jamRow = el('div', 'jd-jamrow');
    jamRow.appendChild(el('div', 'jd-jam', is24Jam(r.jam) ? '24 JAM' : r.jam));
    const cap = el('div', 'jd-cap');
    cap.append(el('strong', r.poli), document.createTextNode('poli'));
    jamRow.appendChild(cap);

    const bar = el('div', 'jd-bar');
    const fill = el('span');
    fill.style.width = `${isTidak(r) ? 100 : progressPct(r)}%`;
    bar.appendChild(fill);

    const meta = el('div', 'jd-meta');
    const leftMeta = el('span');
    leftMeta.append(document.createTextNode('Status '), el('strong', undefined, stateText(r)));
    const rightMeta = el('span');
    rightMeta.append(document.createTextNode('No. urut '), el('strong', undefined, r.no || '—'));
    meta.append(leftMeta, rightMeta);

    card.append(head, jamRow, bar, meta);
    return card;
  }

  function renderGrid(): void {
    const rows = visibleRows();
    track.textContent = '';
    dots.textContent = '';
    if (rows.length === 0) {
      pagesList = [];
      const slide = el('section', 'jd-slide');
      slide.appendChild(
        el(
          'div',
          'jd-empty',
          state.rows.length === 0
            ? 'Tidak Ada Jadwal Dokter Hari Ini'
            : 'Tidak ada data yang cocok dengan filter.',
        ),
      );
      track.appendChild(slide);
      track.style.transform = 'translateX(0)';
      pageLabel.textContent = '';
      progressFill.style.width = '0%';
      return;
    }
    pagesList = buildPages(rows);
    if (currentPage > pagesList.length - 1) currentPage = pagesList.length - 1;
    if (currentPage < 0) currentPage = 0;
    pagesList.forEach((pg, pi) => {
      const slide = el('section', 'jd-slide');
      slide.setAttribute('aria-label', `${pg.poli} halaman ${pi + 1}`);
      const head = el('div', 'jd-slide-head');
      head.append(
        el('span', 'jd-slide-poli', pg.poli),
        el('span', 'jd-slide-count', `${pg.rows.length} dokter`),
      );
      const g = el('div', 'jd-grid');
      pg.rows.forEach((r) => g.appendChild(makeCard(r)));
      slide.append(head, g);
      track.appendChild(slide);
    });
    pagesList.forEach((pg, i) => {
      const dot = el('button', 'jd-dot');
      dot.type = 'button';
      dot.setAttribute('aria-label', `Ke halaman ${i + 1}: ${pg.poli}`);
      dot.title = `${pg.poli} · ${i + 1}/${pagesList.length}`;
      dot.addEventListener('click', () => goToPage(i));
      dots.appendChild(dot);
    });
    goToPage(currentPage, false);
  }

  function renderFooter(): void {
    const vis = visibleRows();
    const hadir = vis.filter(isHadir).length;
    footSum.textContent = `${vis.length} dokter ditampilkan · ${hadir} hadir dari ${state.rows.length} dokter`;
  }

  function render(): void {
    renderGrid();
    renderFooter();
  }

  function setSync(ok: boolean): void {
    state.failed = !ok;
    state.lastSync = new Date();
    footSync.textContent = ok
      ? `Diperbarui ${fmtClock(state.lastSync)}`
      : 'Koneksi data terganggu, mencoba lagi...';
  }

  async function pollData(): Promise<boolean> {
    // Sumber utama: API jadwal dokter (data benar untuk hari ini, semua poli).
    const apiRows = await fetchApiRows();
    if (apiRows) {
      state.rows = apiRows;
      return true;
    }
    // Fallback terakhir: fragmen lama /public/jadwal/data (hanya IGD saat ini).
    try {
      const res = await fetch('/public/jadwal/data', {
        credentials: 'same-origin',
        cache: 'no-store',
      });
      if (!res.ok) return false;
      state.rows = parseRows(await res.text());
      return true;
    } catch {
      return false;
    }
  }

  async function refresh(): Promise<void> {
    const ok = await pollData();
    setSync(ok);
    if (ok) render();
  }

  fullBtn.addEventListener('click', () => {
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => {});
    } else {
      const target = root as HTMLElement & { webkitRequestFullscreen?: () => void };
      const p = target.requestFullscreen
        ? target.requestFullscreen()
        : target.webkitRequestFullscreen?.();
      void Promise.resolve(p).catch(() => {});
    }
  });
  document.addEventListener('fullscreenchange', () => {
    fullBtn.textContent = document.fullscreenElement ? 'Keluar layar penuh' : 'Layar penuh';
  });

  async function init(): Promise<void> {
    if (built) return;
    const ok = await pollData().catch(() => false);
    if (ok && document.body) {
      built = true;
      ensureFonts();
      document.body.classList.add('ext-own-takeover');
      document.body.appendChild(root);
      setSync(true);
      updateClock();
      render();
      window.setInterval(updateClock, CLOCK_MS);
      window.setInterval(() => void refresh(), POLL_MS);
      // progress tipis siklus auto-slide (6 detik)
      window.setInterval(() => {
        progressFill.style.width =
          pagesList.length > 1
            ? `${(((Date.now() - cycleStart) % SLIDE_MS) / SLIDE_MS) * 100}%`
            : '100%';
      }, 250);
    } else if (retries < 5) {
      retries++;
      window.setTimeout(() => {
        void init();
      }, 3000);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener(
      'DOMContentLoaded',
      () => {
        void init();
      },
      { once: true },
    );
  } else {
    void init();
  }
}

whenFeatureEnabled('jadwalDisplay', mount);
