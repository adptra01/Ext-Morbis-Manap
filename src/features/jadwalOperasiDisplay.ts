/**
 * Takeover redesign display jadwal operasi (/public/jadwal-operasi)
 * meniru pola ketersediaanBedDisplay (root sendiri, halaman asli hidden).
 *
 * Data tetap dari endpoint native yang sama:
 * - GET /public/jadwal-operasi/data (fragmen berisi #table_scroll) tiap 60 dtk
 * Struktur baris asli: NO | Pasien | Kode Booking | Tindakan | Mulai | Selesai | Status
 * Elemen native di-hidden tapi script asli tetap jalan di belakang.
 * Fail-safe: root dipasang hanya setelah fetch pertama berhasil.
 */
import { whenFeatureEnabled } from './shared/featureGate';

const ROOT_ID = 'ext-own-root';
const POLL_MS = 60_000;
const CLOCK_MS = 1_000;

type StatusTab = 'all' | 'berlangsung' | 'terjadwal' | 'selesai';
type StatusKind = 'berlangsung' | 'terjadwal' | 'selesai';

interface Row {
  no: string;
  pasien: string;
  kode: string;
  tindakan: string;
  mulai: string;
  selesai: string;
  status: string;
}

interface State {
  rows: Row[];
  query: string;
  tab: StatusTab;
  failed: boolean;
  lastSync: Date | null;
}

function classify(status: string): StatusKind {
  if (/selesai/i.test(status)) return 'selesai';
  if (/berlangsung|sedang|dikerjakan|di ruang operasi/i.test(status)) return 'berlangsung';
  return 'terjadwal';
}

function parseMinutesOf(t: string): number | null {
  const m = t.trim().match(/(\d{1,2})[:.](\d{2})/);
  if (!m) return null;
  return parseInt(m[1], 10) * 60 + parseInt(m[2], 10);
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

function progressPct(row: Row): number {
  if (classify(row.status) === 'selesai') return 100;
  const a = parseMinutesOf(row.mulai);
  const b = parseMinutesOf(row.selesai);
  if (a === null || b === null || b <= a) return 0;
  const now = jakartaMinutes();
  if (now <= a) return 0;
  if (now >= b) return 100;
  return Math.round(((now - a) / (b - a)) * 100);
}

function parseRows(html: string): Row[] {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  let trs = Array.from(doc.querySelectorAll('#table_scroll tbody tr'));
  if (trs.length === 0) trs = Array.from(doc.querySelectorAll('tbody tr'));
  const rows: Row[] = [];
  for (const tr of trs) {
    const tds = Array.from(tr.querySelectorAll('td'));
    if (tds.length < 7) continue;
    const cell = (i: number) => (tds[i]?.textContent || '').replace(/\s+/g, ' ').trim();
    const row: Row = {
      no: cell(0),
      pasien: cell(1),
      kode: cell(2),
      tindakan: cell(3),
      mulai: cell(4),
      selesai: cell(5),
      status: cell(6),
    };
    if (!row.pasien && !row.tindakan && !row.kode) continue;
    rows.push(row);
  }
  return rows;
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
  if (fontRequested || document.getElementById('pq-op-fonts')) return;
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
  css.id = 'pq-op-fonts';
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
.op-tab:focus-visible,.op-search:focus-visible{outline:2px solid var(--accent);outline-offset:2px}

.op-toolbar{display:flex;align-items:center;gap:12px;padding:12px 24px;border-bottom:1px solid var(--line);flex-wrap:wrap}
.op-summary{display:flex;gap:8px;flex-wrap:wrap;margin-right:auto}
.op-chip{display:inline-flex;align-items:center;gap:8px;padding:8px 12px;border:1px solid var(--line);border-radius:999px;background:var(--card);font-size:13px;color:var(--muted)}
.op-chip strong{font-size:15px;font-weight:600;color:var(--ink);letter-spacing:-.01em}
.op-chip.ok strong{color:var(--ok)} .op-chip.warn strong{color:var(--warn)}
.op-filters{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.op-search{height:38px;padding:0 12px;border:1px solid var(--line-strong);border-radius:10px;background:var(--card);color:var(--ink);font:500 13px/1 inherit;width:min(300px,40vw)}
.op-search::placeholder{color:var(--muted)}
.op-tabs{display:flex;gap:2px}
.op-tab{height:38px;padding:0 12px;border:1px solid transparent;border-radius:10px;background:transparent;color:var(--muted);font:500 13px/1 inherit;cursor:pointer;transition:all .16s}
.op-tab:hover{color:var(--ink);background:var(--surface)}
.op-tab[aria-pressed="true"]{color:var(--ink);background:var(--card);border-color:var(--line-strong)}

.op-main{min-height:0;overflow:auto;padding:16px 24px 10px}
.op-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(320px,1fr));gap:14px;align-content:start}
.op-card{display:flex;flex-direction:column;min-width:0;background:var(--card);border:1px solid var(--line);border-radius:var(--r);padding:16px 18px;transition:transform .18s,border-color .18s}
.op-card:hover{transform:translateY(-2px);border-color:var(--line-strong)}
.op-card-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;margin-bottom:14px}
.op-name{margin:0;font-size:18px;font-weight:600;line-height:1.2;letter-spacing:-.02em;color:var(--ink)}
.op-action{margin-top:8px;font-size:14px;color:var(--muted);line-height:1.4}
.op-badge{display:inline-flex;align-items:center;gap:6px;padding:5px 10px;border-radius:999px;font-size:12px;font-weight:600;white-space:nowrap;border:1px solid transparent}
.op-badge::before{content:"";width:6px;height:6px;border-radius:50%;background:currentColor}
.op-badge.berlangsung{color:var(--warn);background:var(--warn-bg);border-color:rgba(154,106,31,.16)}
.op-badge.berlangsung::before{animation:op-pulse 1.8s ease-in-out infinite}
.op-badge.selesai{color:var(--ok);background:var(--ok-bg);border-color:rgba(46,107,79,.14)}
.op-badge.terjadwal{color:var(--accent);background:var(--surface);border-color:var(--line)}
@keyframes op-pulse{0%,100%{opacity:1}50%{opacity:.35}}
.op-jamrow{display:flex;align-items:flex-end;justify-content:space-between;gap:16px;margin-bottom:10px}
.op-jam{font-size:clamp(26px,2.6vw,36px);font-weight:600;line-height:1;letter-spacing:-.03em;color:var(--ink);white-space:nowrap;font-variant-numeric:tabular-nums}
.op-card.is-selesai .op-jam{color:var(--off)}
.op-cap{text-align:right;font-size:13px;color:var(--muted);padding-bottom:2px}
.op-cap strong{display:block;font-size:16px;font-weight:600;color:var(--ink);letter-spacing:-.02em;font-variant-numeric:tabular-nums}
.op-bar{height:6px;background:var(--surface);border-radius:999px;overflow:hidden;margin-bottom:10px}
.op-bar > span{display:block;height:100%;border-radius:999px;background:var(--accent);transition:width .4s ease}
.op-card.is-berlangsung .op-bar > span{background:var(--warn)}
.op-card.is-selesai .op-bar > span{background:var(--ok)}
.op-meta{display:flex;justify-content:space-between;gap:10px;font-size:12px;color:var(--muted)}
.op-meta strong{color:var(--ink);font-weight:500}
.op-meta .op-kode{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;max-width:55%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.op-empty{padding:48px 24px;text-align:center;color:var(--muted);border:1px dashed var(--line-strong);border-radius:var(--r);background:rgba(255,255,255,.35)}
.op-empty strong{display:block;font-size:20px;font-weight:600;color:var(--ink);margin-bottom:6px}
.op-footer{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:12px 24px;border-top:1px solid var(--line);font-size:13px;color:var(--muted)}
.op-footer .sum{color:var(--ink)}
@media (max-width:1100px){
  .op-toolbar,.op-main,.op-footer{padding-left:16px;padding-right:16px}
}
@media (max-width:760px){
  .op-search{width:100%}
  .op-grid{grid-template-columns:1fr}
}
@media (prefers-reduced-motion: reduce){
  .op-card,.op-tab,.op-bar > span{transition:none}
  .op-card:hover{transform:none}
  .op-badge.berlangsung::before{animation:none}
}
`;

function mount(): void {
  if (document.getElementById(ROOT_ID)) return;

  const state: State = { rows: [], query: '', tab: 'all', failed: false, lastSync: null };
  let built = false;
  let retries = 0;

  const style = el('style');
  style.textContent = CSS;

  const root = el('div');
  root.id = ROOT_ID;
  root.setAttribute('role', 'application');
  root.setAttribute('aria-label', 'Jadwal operasi');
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
    el('h1', undefined, 'Jadwal operasi'),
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

  // Toolbar
  const toolbar = el('div', 'op-toolbar');
  const summary = el('div', 'op-summary');
  const filters = el('div', 'op-filters');
  const search = el('input', 'op-search') as HTMLInputElement;
  search.type = 'search';
  search.placeholder = 'Cari pasien, tindakan, atau kode booking...';
  search.setAttribute('aria-label', 'Cari pasien, tindakan, atau kode booking');
  const tabs = el('div', 'op-tabs');
  filters.append(search, tabs);
  toolbar.append(summary, filters);

  // Main
  const main = el('main', 'op-main');
  const grid = el('div', 'op-grid');
  main.appendChild(grid);

  // Footer
  const footer = el('footer', 'op-footer');
  const footSum = el('span', 'sum', 'Memuat data...');
  const footSync = el('span', undefined, 'Pembaruan otomatis');
  footer.append(footSum, footSync);

  root.append(header, toolbar, main, footer);

  function updateClock(): void {
    const now = new Date();
    clockTime.textContent = fmtClock(now);
    clockDate.textContent = fmtDate(now);
  }

  function visibleRows(): Row[] {
    const q = state.query.toLocaleLowerCase('id-ID').trim();
    return state.rows.filter((r) => {
      if (state.tab !== 'all' && classify(r.status) !== state.tab) return false;
      if (q) {
        const hay = `${r.pasien} ${r.tindakan} ${r.kode}`.toLocaleLowerCase('id-ID');
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function renderSummary(): void {
    const total = state.rows.length;
    const berlangsung = state.rows.filter((r) => classify(r.status) === 'berlangsung').length;
    const terjadwal = state.rows.filter((r) => classify(r.status) === 'terjadwal').length;
    const selesai = state.rows.filter((r) => classify(r.status) === 'selesai').length;
    summary.textContent = '';
    const items: Array<[string, string, string]> = [
      [String(total), 'Total jadwal', ''],
      [String(berlangsung), 'Berlangsung', 'warn'],
      [String(terjadwal), 'Terjadwal', ''],
      [String(selesai), 'Selesai', 'ok'],
    ];
    for (const [val, label, cls] of items) {
      const chip = el('span', `op-chip ${cls}`.trim());
      chip.append(el('strong', undefined, val), document.createTextNode(' ' + label));
      summary.appendChild(chip);
    }
  }

  function renderTabs(): void {
    tabs.textContent = '';
    const opts: Array<[StatusTab, string]> = [
      ['all', 'Semua'],
      ['berlangsung', 'Berlangsung'],
      ['terjadwal', 'Terjadwal'],
      ['selesai', 'Selesai'],
    ];
    for (const [val, label] of opts) {
      const b = el('button', 'op-tab', label);
      b.type = 'button';
      b.setAttribute('aria-pressed', String(state.tab === val));
      b.addEventListener('click', () => {
        state.tab = val;
        render();
      });
      tabs.appendChild(b);
    }
  }

  function renderGrid(): void {
    const rows = visibleRows();
    grid.textContent = '';
    if (rows.length === 0) {
      const empty = el('div', 'op-empty');
      empty.append(
        el(
          'strong',
          undefined,
          state.rows.length === 0
            ? 'Tidak Ada Jadwal Operasi Hari Ini'
            : 'Tidak ada data yang cocok dengan filter.',
        ),
        document.createTextNode('Informasi akan diperbarui secara otomatis'),
      );
      grid.appendChild(empty);
      return;
    }
    for (const r of rows) {
      const kind = classify(r.status);
      const card = el('article', `op-card is-${kind}`);
      const head = el('div', 'op-card-head');
      const left = el('div');
      left.append(
        el('h2', 'op-name', r.pasien || 'Pasien'),
        el('div', 'op-action', r.tindakan || '—'),
      );
      head.append(left, el('span', `op-badge ${kind}`, r.status || kind));

      const jamRow = el('div', 'op-jamrow');
      const jamText = r.mulai && r.selesai ? `${r.mulai} – ${r.selesai}` : r.mulai || '—';
      jamRow.appendChild(el('div', 'op-jam', jamText));
      const cap = el('div', 'op-cap');
      cap.append(el('strong', r.mulai || '—'), document.createTextNode('mulai'));
      jamRow.appendChild(cap);

      const bar = el('div', 'op-bar');
      const fill = el('span');
      fill.style.width = `${progressPct(r)}%`;
      bar.appendChild(fill);

      const meta = el('div', 'op-meta');
      const leftMeta = el('span');
      leftMeta.append(document.createTextNode('No. urut '), el('strong', undefined, r.no || '—'));
      const kodeMeta = el('span', 'op-kode', r.kode || '—');
      meta.append(leftMeta, kodeMeta);

      card.append(head, jamRow, bar, meta);
      grid.appendChild(card);
    }
  }

  function renderFooter(): void {
    const vis = visibleRows();
    const berlangsung = vis.filter((r) => classify(r.status) === 'berlangsung').length;
    footSum.textContent = `${vis.length} jadwal ditampilkan · ${berlangsung} berlangsung dari ${state.rows.length} total`;
  }

  function render(): void {
    renderSummary();
    renderTabs();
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
    try {
      const res = await fetch('/public/jadwal-operasi/data', {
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

  search.addEventListener('input', () => {
    state.query = search.value;
    renderGrid();
    renderFooter();
  });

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

whenFeatureEnabled('jadwalOperasiDisplay', mount);
