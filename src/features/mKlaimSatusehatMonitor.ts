/**
 * mKlaimSatusehatMonitor — Monitoring Keselarasan RME – SATUSEHAT – E-Klaim
 * di halaman Detail Kunjungan M-KLAIM.
 *
 * Membaca perbandingan dari API Reports (bridge) dan menampilkan status
 * kesiapan sebelum klaim dilanjutkan. Tidak mengandalkan HTTP 200 kirim saja;
 * status "siap" hanya saat komponen relevan lolos pemeriksaan kesesuaian.
 */
import { getMorbisGlobals } from './shared/types.js';
import { whenFeatureEnabled } from './shared/featureGate.js';
import { injectCSS } from '../shared/ui/index.js';
import { ensureCasemixBase } from './shared/casemixApi.js';
import {
  fetchSatusehatMonitoring,
  type SatusehatMonitorPayload,
  type SatusehatMonitorComponent,
} from './shared/casemixApi.js';

const g = getMorbisGlobals();
const PANEL_ID = 'ext-satusehat-monitor';

function qs<T extends Element = Element>(sel: string, root: ParentNode = document): T | null {
  return root.querySelector(sel) as T | null;
}

function esc(s: unknown): string {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getIdVisit(): string {
  try {
    return new URLSearchParams(location.search).get('id_visit')?.trim() || '';
  } catch {
    return '';
  }
}

function textFromSelectors(selectors: string[]): string {
  for (const sel of selectors) {
    const el = qs<HTMLElement>(sel);
    const v = (el?.textContent || (el as HTMLInputElement | null)?.value || '').trim();
    if (v) return v;
  }
  return '';
}

function getPageContext() {
  const idVisit = getIdVisit();
  const sep = textFromSelectors(['#no_sep', 'input[name="no_sep"]', '[data-sep]']);
  const norm = textFromSelectors(['#norm', 'input[name="norm"]', '#no_rm', 'input[name="no_rm"]']);
  const nama = textFromSelectors(['#nama', 'input[name="nama"]', '#nama_pasien', '.nama-pasien']);
  return { idVisit, sep, norm, nama };
}

function statusPill(status: SatusehatMonitorComponent['status']): string {
  if (status === 'sesuai') return '<span class="ssm-pill ssm-pill-ok"><b>✓</b> Sesuai</span>';
  if (status === 'tidak_sesuai')
    return '<span class="ssm-pill ssm-pill-bad"><b>!</b> Tidak sesuai</span>';
  return '<span class="ssm-pill ssm-pill-unk"><b>…</b> Belum tersedia</span>';
}

function fmtSourceCell(v?: {
  value?: string;
  detail?: string;
  updated_at?: string | null;
}): string {
  const value = esc(v?.value || '-');
  const detail = esc(v?.detail || '');
  return `<strong>${value}</strong>${detail ? `<small>${detail}</small>` : ''}`;
}

function overallLabel(overall?: string): { text: string; cls: string; icon: string } {
  if (overall === 'sesuai') return { text: 'Sesuai', cls: 'ok', icon: '✓' };
  if (overall === 'belum_sesuai') return { text: 'Belum Sesuai', cls: 'bad', icon: '!' };
  return { text: 'Belum Lengkap', cls: 'warn', icon: '!' };
}

function renderPanel(payload: SatusehatMonitorPayload | null, err?: string): string {
  const ctx = getPageContext();
  const summary = payload?.summary;
  const ov = overallLabel(summary?.overall);
  const components = payload?.components || [];
  const logs = payload?.logs || [];
  const sources = payload?.sources;

  const rows = components.length
    ? components
        .map((c) => {
          const rowCls = c.status === 'tidak_sesuai' ? ' class="ssm-row-bad"' : '';
          return `<tr${rowCls}>
            <td><strong>${esc(c.name)}</strong><small>${esc(c.subtitle || '')}</small></td>
            <td>${fmtSourceCell(c.rme)}</td>
            <td>${fmtSourceCell(c.satusehat)}</td>
            <td>${fmtSourceCell(c.eklaim)}</td>
            <td>${statusPill(c.status)}</td>
          </tr>`;
        })
        .join('')
    : `<tr><td colspan="5" class="ssm-empty">${err ? esc(err) : 'Data monitoring belum tersedia.'}</td></tr>`;

  const logHtml = logs.length
    ? logs
        .slice(0, 8)
        .map(
          (l) => `<li>
            <span class="ssm-log-dot ${esc(l.status || 'neutral')}"></span>
            <time>${esc(l.at || '-')}</time>
            <div><strong>${esc(l.title || '-')}</strong><small>${esc(l.detail || '')}</small></div>
            <span class="ssm-pill ${l.status === 'ok' ? 'ssm-pill-ok' : l.status === 'error' ? 'ssm-pill-bad' : 'ssm-pill-unk'}">${esc(l.status || '-')}</span>
          </li>`,
        )
        .join('')
    : '<li class="ssm-log-empty">Belum ada log kirim/verifikasi untuk kunjungan ini.</li>';

  const ready = summary?.ready_for_claim;
  const actionNote = !payload
    ? 'Tidak dapat memuat data monitoring. Periksa koneksi ke Reports API.'
    : ready
      ? 'Semua komponen relevan sudah sesuai. Data siap dilanjutkan ke proses klaim (bukan jaminan klaim disetujui).'
      : `Masih ada ${summary?.mismatch || 0} komponen tidak sesuai dan ${summary?.unknown || 0} komponen belum tersedia. Sinkronkan sebelum klaim dilanjutkan.`;

  return `
  <div class="ssm-wrap card" id="${PANEL_ID}" data-id-visit="${esc(ctx.idVisit)}">
    <div class="ssm-head">
      <div>
        <p class="ssm-eyebrow">MONITORING PER KUNJUNGAN</p>
        <h3 class="ssm-title">Monitoring Keselarasan RME – SATUSEHAT – E-Klaim</h3>
        <p class="ssm-sub">Bandingkan RME terbaru, data yang diterima SATUSEHAT, dan E-Klaim setelah revisi sebelum klaim dilanjutkan.</p>
      </div>
      <div class="ssm-head-actions">
        <button type="button" class="ssm-btn ssm-btn-light" id="ssm-refresh">↻ Bandingkan Ulang</button>
        <a class="ssm-btn ssm-btn-light" id="ssm-open-reports" href="#" target="_blank" rel="noopener">Buka Reports</a>
      </div>
    </div>

    <div class="ssm-summary">
      <div class="ssm-overall">
        <div class="ssm-overall-icon ${ov.cls}" aria-hidden="true">${ov.icon}</div>
        <div>
          <span class="ssm-label">Status keselarasan data</span>
          <div class="ssm-overall-title ${ov.cls}">${ov.text}</div>
          <div class="ssm-overall-meta"><strong>${summary?.matched ?? 0}</strong> dari <strong>${summary?.total ?? 0}</strong> komponen sesuai
            ${summary?.mismatch ? ` · <strong class="ssm-red">${summary.mismatch}</strong> perlu sinkronisasi` : ''}
            ${summary?.unknown ? ` · <strong class="ssm-amber">${summary.unknown}</strong> belum tersedia` : ''}
          </div>
        </div>
      </div>
      <div class="ssm-metrics">
        <div class="ssm-metric blue"><span class="ssm-metric-icon">▣</span><div><span>RME Terbaru</span><strong>${esc(sources?.rme?.last_at || 'Belum terhubung')}</strong><small>${esc(sources?.rme?.label || 'Sumber SIMRS/RME')}</small></div></div>
        <div class="ssm-metric green"><span class="ssm-metric-icon">☁</span><div><span>SATUSEHAT Diterima</span><strong>${esc(sources?.satusehat?.last_at || 'Belum ada')}</strong><small>${esc(sources?.satusehat?.label || 'Status kirim SATUSEHAT')}</small></div></div>
        <div class="ssm-metric purple"><span class="ssm-metric-icon">✓</span><div><span>E-Klaim Setelah Revisi</span><strong>${esc(sources?.eklaim?.last_at || 'Belum ada')}</strong><small>${esc(sources?.eklaim?.label || 'Revisi BPJS terakhir')}</small></div></div>
      </div>
    </div>

    <div class="ssm-table-wrap">
      <table class="ssm-table">
        <thead><tr>
          <th>Komponen</th><th>RME Terbaru</th><th>SATUSEHAT Diterima</th><th>E-Klaim Setelah Revisi</th><th>Hasil</th>
        </tr></thead>
        <tbody>${rows}</tbody>
      </table>
      <div class="ssm-note"><span class="ssm-info">i</span> Perbandingan memakai status/ketersediaan data yang tercatat. Status 100% hanya jika semua komponen relevan lolos pemeriksaan kesesuaian (bukan jaminan klaim disetujui BPJS).</div>
    </div>

    <div class="ssm-bottom">
      <div class="ssm-log card-like">
        <div class="ssm-card-head"><span>Log Pengiriman & Verifikasi</span><small>ID Visit: ${esc(ctx.idVisit || '-')}</small></div>
        <ol class="ssm-log-list">${logHtml}</ol>
      </div>
      <div class="ssm-ready card-like ${ready ? 'is-ready' : 'not-ready'}">
        <div class="ssm-ready-icon">${ready ? '✓' : '!'}</div>
        <div class="ssm-ready-title">Status sebelum klaim</div>
        <div class="ssm-ready-state">${ready ? 'Siap dilanjutkan' : 'Belum siap dilanjutkan'}</div>
        <p class="ssm-ready-desc">${esc(actionNote)}</p>
        <div class="ssm-progress"><span style="width:${summary && summary.total ? Math.round((summary.matched / summary.total) * 100) : 0}%"></span></div>
        <div class="ssm-progress-label"><span>Komponen sesuai</span><strong>${summary?.matched ?? 0} / ${summary?.total ?? 0}</strong></div>
      </div>
    </div>
  </div>`;
}

function ensureStyles() {
  injectCSS(
    'ext-satusehat-monitor-style',
    `
  #${PANEL_ID}{margin:14px 0;padding:16px 18px;border:1px solid #dce3ef;border-radius:10px;background:#fff;box-shadow:0 2px 6px rgba(19,37,80,.04);font-size:13px;color:#15213a}
  #${PANEL_ID} .ssm-head{display:flex;justify-content:space-between;gap:16px;align-items:flex-start;margin-bottom:14px;flex-wrap:wrap}
  #${PANEL_ID} .ssm-eyebrow{margin:0 0 4px;color:#2468d8;font-size:10px;font-weight:800;letter-spacing:1px}
  #${PANEL_ID} .ssm-title{margin:0;color:#10205d;font-size:20px;line-height:1.25}
  #${PANEL_ID} .ssm-sub{margin:6px 0 0;color:#66738b;font-size:12px}
  #${PANEL_ID} .ssm-head-actions{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
  #${PANEL_ID} .ssm-btn{display:inline-flex;align-items:center;gap:6px;padding:8px 12px;border-radius:7px;border:1px solid #ccd6e5;background:#fff;color:#40506d;font-size:12px;font-weight:700;cursor:pointer;text-decoration:none}
  #${PANEL_ID} .ssm-btn:hover{filter:brightness(.97)}
  #${PANEL_ID} .ssm-summary{display:grid;grid-template-columns:minmax(240px,.9fr) minmax(0,2.1fr);gap:14px;padding:12px 0;border-top:1px solid #e7ebf2;border-bottom:1px solid #e7ebf2;margin-bottom:14px}
  #${PANEL_ID} .ssm-overall{display:flex;gap:12px;align-items:center;padding-right:14px;border-right:1px solid #e7ebf2}
  #${PANEL_ID} .ssm-overall-icon{width:42px;height:42px;border-radius:50%;display:grid;place-items:center;color:#fff;font-size:22px;font-weight:800;flex:0 0 42px}
  #${PANEL_ID} .ssm-overall-icon.warn{background:#e99519;box-shadow:0 0 0 4px #fff4df}
  #${PANEL_ID} .ssm-overall-icon.bad{background:#d92d36;box-shadow:0 0 0 4px #ffe8e8}
  #${PANEL_ID} .ssm-overall-icon.ok{background:#079b5a;box-shadow:0 0 0 4px #e7f8ef}
  #${PANEL_ID} .ssm-label{display:block;color:#66738b;font-size:11px;margin-bottom:4px}
  #${PANEL_ID} .ssm-overall-title{font-size:20px;font-weight:800;margin-bottom:4px}
  #${PANEL_ID} .ssm-overall-title.warn{color:#b45309}
  #${PANEL_ID} .ssm-overall-title.bad{color:#c22c2c}
  #${PANEL_ID} .ssm-overall-title.ok{color:#087846}
  #${PANEL_ID} .ssm-overall-meta{font-size:12px;color:#4a5870}
  #${PANEL_ID} .ssm-red{color:#d92d36} #${PANEL_ID} .ssm-amber{color:#c77b12}
  #${PANEL_ID} .ssm-metrics{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}
  #${PANEL_ID} .ssm-metric{display:flex;gap:10px;align-items:center;padding:10px 12px;border-radius:8px;border:1px solid #dce3ef;min-width:0}
  #${PANEL_ID} .ssm-metric.blue{background:#edf4ff;border-color:#cfe0ff}
  #${PANEL_ID} .ssm-metric.green{background:#e7f8ef;border-color:#c5eed8}
  #${PANEL_ID} .ssm-metric.purple{background:#f3efff;border-color:#ded2ff}
  #${PANEL_ID} .ssm-metric-icon{font-size:20px;line-height:1}
  #${PANEL_ID} .ssm-metric span{display:block;font-size:11px;font-weight:700;color:#34415d;margin-bottom:4px}
  #${PANEL_ID} .ssm-metric strong{display:block;font-size:12px;color:#17264a}
  #${PANEL_ID} .ssm-metric small{display:block;font-size:10px;color:#75819a;margin-top:3px}
  #${PANEL_ID} .ssm-table-wrap{overflow-x:auto;border:1px solid #e7ebf2;border-radius:8px}
  #${PANEL_ID} .ssm-table{width:100%;border-collapse:collapse;min-width:760px}
  #${PANEL_ID} .ssm-table th{background:#f0f3f9;color:#384762;font-size:11px;font-weight:800;padding:10px 12px;border-bottom:1px solid #dce3ef;text-align:left}
  #${PANEL_ID} .ssm-table td{padding:10px 12px;border-bottom:1px solid #e7ebf2;vertical-align:middle;font-size:12px}
  #${PANEL_ID} .ssm-table td strong{display:block;color:#25334f}
  #${PANEL_ID} .ssm-table td small{display:block;color:#78849a;font-size:10px;margin-top:3px}
  #${PANEL_ID} .ssm-row-bad{background:#fff1f1}
  #${PANEL_ID} .ssm-row-bad td strong{color:#a61e27}
  #${PANEL_ID} .ssm-pill{display:inline-flex;align-items:center;gap:5px;padding:4px 9px;border-radius:20px;font-size:10px;font-weight:800;white-space:nowrap}
  #${PANEL_ID} .ssm-pill-ok{color:#087846;background:#def7e9}
  #${PANEL_ID} .ssm-pill-bad{color:#b4232b;background:#ffe1e2}
  #${PANEL_ID} .ssm-pill-unk{color:#52617a;background:#edf1f6}
  #${PANEL_ID} .ssm-note{display:flex;gap:8px;align-items:center;padding:10px 12px;background:#fbfcfe;border-top:1px solid #e7ebf2;color:#66738b;font-size:10px}
  #${PANEL_ID} .ssm-info{width:16px;height:16px;border-radius:50%;background:#5483c9;color:#fff;display:grid;place-items:center;font-weight:800;font-size:10px;flex:0 0 16px}
  #${PANEL_ID} .ssm-bottom{display:grid;grid-template-columns:minmax(0,2fr) minmax(260px,.9fr);gap:14px;margin-top:14px}
  #${PANEL_ID} .card-like{border:1px solid #e7ebf2;border-radius:8px;background:#fff}
  #${PANEL_ID} .ssm-card-head{display:flex;justify-content:space-between;gap:10px;padding:10px 12px;border-bottom:1px solid #e7ebf2;font-weight:700;color:#18284c}
  #${PANEL_ID} .ssm-card-head small{color:#66738b;font-weight:500}
  #${PANEL_ID} .ssm-log-list{list-style:none;margin:0;padding:0}
  #${PANEL_ID} .ssm-log-list li{display:grid;grid-template-columns:14px 150px minmax(0,1fr) auto;gap:10px;align-items:start;padding:10px 12px;border-bottom:1px solid #eef2f6;font-size:11px}
  #${PANEL_ID} .ssm-log-list li:last-child{border-bottom:0}
  #${PANEL_ID} .ssm-log-dot{width:9px;height:9px;border-radius:50%;background:#94a3b8;margin-top:4px}
  #${PANEL_ID} .ssm-log-dot.ok{background:#079b5a} #${PANEL_ID} .ssm-log-dot.error{background:#d92d36} #${PANEL_ID} .ssm-log-dot.revisi{background:#2468d8}
  #${PANEL_ID} .ssm-log-list time{color:#66738b;white-space:nowrap}
  #${PANEL_ID} .ssm-log-list strong{display:block;color:#25334f}
  #${PANEL_ID} .ssm-log-list small{display:block;color:#78849a;margin-top:2px}
  #${PANEL_ID} .ssm-log-empty{padding:14px 12px;color:#66738b}
  #${PANEL_ID} .ssm-ready{padding:18px 16px;text-align:center}
  #${PANEL_ID} .ssm-ready-icon{width:38px;height:38px;border-radius:50%;margin:0 auto 10px;display:grid;place-items:center;background:#e99519;color:#fff;font-size:20px;font-weight:800}
  #${PANEL_ID} .ssm-ready.is-ready .ssm-ready-icon{background:#079b5a}
  #${PANEL_ID} .ssm-ready-title{font-size:14px;font-weight:800;color:#18284c}
  #${PANEL_ID} .ssm-ready-state{font-size:18px;font-weight:800;margin:6px 0;color:#c22c2c}
  #${PANEL_ID} .ssm-ready.is-ready .ssm-ready-state{color:#087846}
  #${PANEL_ID} .ssm-ready-desc{font-size:11px;color:#66738b;line-height:1.5;margin:0 0 12px}
  #${PANEL_ID} .ssm-progress{height:8px;background:#edf1f6;border-radius:999px;overflow:hidden}
  #${PANEL_ID} .ssm-progress span{display:block;height:100%;background:linear-gradient(90deg,#2fbf7a,#079b5a)}
  #${PANEL_ID} .ssm-progress-label{display:flex;justify-content:space-between;margin-top:8px;font-size:11px;color:#52617a}
  #${PANEL_ID} .ssm-empty{padding:18px;text-align:center;color:#66738b}
  @media (max-width: 1100px){#${PANEL_ID} .ssm-summary,#${PANEL_ID} .ssm-bottom{grid-template-columns:1fr}#${PANEL_ID} .ssm-overall{border-right:0;border-bottom:1px solid #e7ebf2;padding:0 0 12px}}
  @media (max-width: 800px){#${PANEL_ID} .ssm-metrics{grid-template-columns:1fr}#${PANEL_ID} .ssm-log-list li{grid-template-columns:14px 1fr;grid-auto-rows:auto}#${PANEL_ID} .ssm-log-list time{grid-column:2}}
  `,
  );
}

async function loadAndRender(container: HTMLElement): Promise<void> {
  const ctx = getPageContext();
  if (!ctx.idVisit) {
    container.innerHTML = renderPanel(null, 'ID visit tidak ditemukan di halaman ini.');
    return;
  }
  container.innerHTML = '<div class="ssm-empty">Memuat monitoring keselarasan data…</div>';
  try {
    const base = await ensureCasemixBase();
    void base; // ensure base resolved/cached for getJson
    const payload = await fetchSatusehatMonitoring({
      id_visit: ctx.idVisit,
      sep: ctx.sep,
      norm: ctx.norm,
    });
    container.innerHTML = renderPanel(
      payload,
      payload ? undefined : 'API Reports tidak merespons / belum terhubung.',
    );
  } catch (e) {
    container.innerHTML = renderPanel(null, e instanceof Error ? e.message : 'Gagal memuat data.');
  }
  wireActions(container);
}

function wireActions(container: HTMLElement): void {
  const refresh = container.querySelector<HTMLButtonElement>('#ssm-refresh');
  refresh?.addEventListener('click', () => {
    void loadAndRender(container);
  });
  const open = container.querySelector<HTMLAnchorElement>('#ssm-open-reports');
  if (open) {
    void ensureCasemixBase()
      .then((base) => {
        const b = base.replace(/\/+$/, '');
        open.href = b + '/admin/satusehat-readiness';
      })
      .catch(() => {
        open.href = '#';
      });
  }
}

function findAnchor(): HTMLElement | null {
  // Prefer area near existing klaim detail content / resume history / forms.
  const candidates = [
    '#ext-resume-history-root',
    '#ext-mklaim-verif-log',
    '.card-body',
    '.content-wrapper .content',
    '.container-fluid',
    'main',
  ];
  for (const sel of candidates) {
    const el = qs<HTMLElement>(sel);
    if (el) return el;
  }
  return document.body;
}

function mount(): void {
  if (document.getElementById(PANEL_ID)) return;
  const idVisit = getIdVisit();
  if (!idVisit) return;
  ensureStyles();
  const anchor = findAnchor();
  if (!anchor) return;

  const container = document.createElement('div');
  container.id = PANEL_ID + '-container';
  // Place before anchor content or at top of anchor.
  if (anchor.id === 'ext-resume-history-root') {
    anchor.parentElement?.insertBefore(container, anchor);
  } else if (anchor.classList.contains('card-body') || anchor.classList.contains('content')) {
    anchor.insertBefore(container, anchor.firstChild);
  } else {
    anchor.insertBefore(container, anchor.firstChild);
  }
  void loadAndRender(container);
}

function start(): void {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mount, { once: true });
  } else {
    mount();
  }
}

if (typeof g.featureModules !== 'undefined') {
  g.featureModules['satusehatKlaimMonitor'] = {
    id: 'satusehatKlaimMonitor',
    name: 'Monitoring Keselarasan RME–SATUSEHAT–E-Klaim',
    description:
      'Bandingkan RME terbaru, data SATUSEHAT diterima, dan E-Klaim setelah revisi sebelum klaim dilanjutkan (admin/casemix).',
    match: {
      oneOf: [{ pathname: '/v2/m-klaim/detail' }, { prefix: '/v2/m-klaim/detail' }],
    },
    run: () => start(),
  };
}

whenFeatureEnabled('satusehatKlaimMonitor', start);
