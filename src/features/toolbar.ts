import { getMorbisGlobals } from './shared/types.js';
import { initBpjsRevisionHistory } from './shortcutButtons.js';
import { colors, injectCSS } from '../shared/ui/index.js';

const g = getMorbisGlobals();

injectCSS(
  'ext-toolbar-styles',
  `@media print{[data-toolbar]{display:none!important}}
  [data-toolbar] { display:flex; align-items:center; gap:12px; flex-wrap:wrap; padding:12px 16px; margin:12px 0; background:${colors.secondary}; border-radius:8px; border:1px solid ${colors.border}; }
  [data-toolbar] .ext-toolbar-label { color:${colors.mutedForeground}; font-weight:600; font-size:13px; }
  .ext-toolbar-link {
    display:inline-flex; align-items:center; justify-content:center;
    padding:10px 20px; color:#fff !important; border:none; border-radius:6px;
    text-decoration:none; font-size:14px; font-weight:600; cursor:pointer;
    transition:all 0.2s; box-shadow:0 2px 4px rgba(0,0,0,0.2);
  }
  .ext-toolbar-link:hover { transform:translateY(-2px); box-shadow:0 4px 8px rgba(0,0,0,0.3); }
  .ext-toolbar-link:active { transform:translateY(0); }
  .ext-toolbar-btn {
    display:inline-flex; align-items:center; justify-content:center;
    padding:10px 20px; color:#fff !important; border:none; border-radius:6px;
    font-size:14px; font-weight:600; cursor:pointer; transition:all 0.2s;
    box-shadow:0 2px 4px rgba(0,0,0,0.2);
  }
  .ext-toolbar-btn:hover { transform:translateY(-2px); box-shadow:0 4px 8px rgba(0,0,0,0.3); }
  .ext-toolbar-btn:active { transform:translateY(0); }
  .ext-toolbar-batch { background:#ef4444; }
  .ext-toolbar-batch:hover { background:#dc2626; }
  .ext-toolbar-upload { background:#2563eb; }
  .ext-toolbar-upload:hover { background:#1d4ed8; }
  /* Billing tools — toggle melekat di bawah tombol RJ/RI, panel di bawahnya */
  .ext-bt-anchor{position:relative;flex-basis:100%;display:block}
  .ext-bt-fab{display:inline-flex;align-items:center;justify-content:center;padding:10px 20px;background:#2c3e50;color:#fff;border:none;border-radius:6px;font-size:14px;font-weight:600;cursor:pointer}
  .ext-bt-fab:hover{background:#34495e}
  .ext-bt-panel{position:absolute;top:calc(100% + 6px);left:0;width:300px;background:#fff;border-radius:10px;box-shadow:0 5px 20px rgba(0,0,0,.2);border:1px solid #ddd;overflow:hidden;z-index:9999;display:none;animation:ext-bt-slide .3s ease-out;font:13px/1.5 'Segoe UI',Tahoma,sans-serif;color:#1c2530}
  @keyframes ext-bt-slide{from{opacity:0;transform:translateY(20px)}to{opacity:1;transform:translateY(0)}}
  .ext-bt-head{background:#2c3e50;color:#fff;padding:12px 15px;font-weight:700;font-size:14px;display:flex;justify-content:space-between;align-items:center}
  .ext-bt-head .x{cursor:pointer;font-size:18px}
  .ext-bt-body{padding:15px}
  .ext-bt-info{font-size:12px;color:#444;margin-bottom:12px;border-bottom:1px dashed #ccc;padding-bottom:10px}
  .ext-bt-info span{display:block;margin-bottom:4px}
  .ext-bt-group{display:flex;flex-direction:column;gap:8px}
  .ext-bt-btn{padding:10px;border:none;border-radius:5px;cursor:pointer;font-weight:700;font-size:13px;color:#fff;width:100%;box-sizing:border-box}
  .ext-bt-btn:hover{opacity:.9}
  .ext-bt-batal{background:#dc3545}.ext-bt-edit{background:#0d6efd}.ext-bt-verif{background:#198754}
  .ext-bt-status{font-size:12px;color:#b91c1c;margin-top:8px;font-weight:600}
  @media print{.ext-bt-anchor{display:none!important}}
`,
);

const TOOLBAR_URLS = {
  rajal: '/admisi/pelaksanaan_pelayanan/halaman-utama',
  ranap: '/admisi/detail-rawat-inap/resume-ri',
  dokumenPasien: '/admisi/pelaksanaan_pelayanan/dokumen-pasien',
  // Edit Resume Rajal harus ke halaman daftar/histori /rj dulu (bukan
  // langsung ke form rm-rawat-jalan-new) — permintaan user 2026-11-06.
  editResumeRajalList: '/admisi/pelaksanaan_pelayanan/rj',
  editResumeRanap: '/admisi/detail-rawat-inap/resume-ri',
  triageIgd: '/admisi/pelaksanaan_pelayanan/triage_terintegrasi',
  spri: '/admisi/detail-rawat-inap/surat-pengantar-ri',
  pengkajianIgd: '/admisi/pelaksanaan_pelayanan/pengkajian_awal_rj/igd',
};

const BTN_STYLES = {
  rajal: { text: 'Pelayanan Rawat Jalan', bg: colors.primary, hover: colors.primaryHover },
  ranap: { text: 'Pelayanan Rawat Inap', bg: colors.success, hover: '#16a34a' },
  dokumenPasien: { text: 'Dokumen Pasien', bg: '#8b5cf6', hover: '#7c3aed' },
  editResume: { text: 'Edit Resume', bg: colors.warning, hover: '#d97706' },
  triageIgd: { text: 'Triage IGD', bg: '#ec4899', hover: '#db2777' },
  spri: { text: 'SPRI', bg: '#0891b2', hover: '#0e7490' },
  pengkajianIgd: { text: 'Pengkajian Awal IGD', bg: '#d946ef', hover: '#c026d3' },
  backMklaim: { text: 'Kembali ke M-KLAIM', bg: colors.error, hover: '#dc2626' },
};

function extractParam(name: string): string | null {
  return new URLSearchParams(window.location.search).get(name);
}

function getJenisKunjungan(): string | null {
  const input = document.querySelector<HTMLInputElement>('input[name="jenis"]');
  if (input) return input.value.trim().toUpperCase();
  const sel = document.querySelector<HTMLSelectElement>('select[name="jenis"]');
  if (sel) return sel.value.trim().toUpperCase();
  return null;
}

function isRawatJalan(): boolean {
  const j = getJenisKunjungan();
  return !!j && (j.includes('JALAN') || j === 'RAWAT JALAN');
}

function isRawatInap(): boolean {
  const j = getJenisKunjungan();
  return !!j && (j.includes('INAP') || j === 'RAWAT INAP');
}

function extractIdVisit(): string | null {
  return extractParam('id_visit');
}

/** Halaman verifikasi billing native: sumber form pembayaran #formPembayaran. */
function isBillingVerifPage(): boolean {
  return window.location.pathname.includes('/billing/verifikasi-billing/index');
}

/** Halaman pembayaran billing native (form pembayaran umum/asuransi). */
function isBillingPembayaranPage(): boolean {
  return window.location.pathname.includes('/billing/pembayaran-new/index');
}

/** Halaman form billing native yang memakai #formPembayaran. */
function isBillingFormPage(): boolean {
  return isBillingVerifPage() || isBillingPembayaranPage();
}

/** Identitas billing dari URL/DOM halaman billing (fallback endpoint edit). */
function billingFallback(): { norm: string; idBilling: string; idPasien: string; pasien: string } {
  const val = (sel: string): string =>
    document.querySelector<HTMLInputElement>(sel)?.value?.trim() || '';
  const digits = (v: string): string => v.replace(/\D/g, '');
  return {
    norm: digits(
      val('#norm') ||
        val('#noRm') ||
        val('input[name="noRm"]') ||
        extractParam('norm') ||
        extractParam('id_pasien') ||
        '',
    ),
    idBilling: digits(
      extractParam('id_billing') || val('input[name="id_billing"]') || val('#id_billing') || '',
    ),
    idPasien: digits(extractParam('id_pasien') || ''),
    pasien: (
      extractParam('pasien') ||
      extractParam('nama') ||
      val('#pasien') ||
      val('#nama') ||
      ''
    ).trim(),
  };
}

function extractIdKunjungan(): string | null {
  const fromUrl = extractParam('id_kunjungan');
  if (fromUrl) return fromUrl;
  const hidden = (document.getElementById('id_kunjungan') as HTMLInputElement)?.value;
  if (hidden) return hidden;
  const named = document.querySelector<HTMLInputElement>('input[name="id_kunjungan"]')?.value;
  return named || null;
}

function buildUrl(path: string, qs: string): string {
  return `${window.location.origin}${path}?${qs}`;
}

function rajalUrl(): string | null {
  const id = extractIdVisit();
  return id ? buildUrl(TOOLBAR_URLS.rajal, `id_visit=${id}&page=101&status_periksa=belum`) : null;
}

function ranapUrl(): string | null {
  const id = extractIdVisit();
  return id ? buildUrl(TOOLBAR_URLS.ranap, `idVisit=${id}`) : null;
}

function dokumenPasienUrl(): string | null {
  const id = extractIdVisit();
  return id ? buildUrl(TOOLBAR_URLS.dokumenPasien, `id_visit=${id}&page=85&id_kunjungan=`) : null;
}

function editResumeUrl(): string | null {
  const id = extractIdVisit();
  if (!id) return null;
  if (isRawatJalan()) {
    // Pasien rawat jalan: ke halaman daftar/histori /rj (page=6), bukan
    // langsung ke form rm-rawat-jalan-new — pola:
    // /admisi/pelaksanaan_pelayanan/rj?id_visit=…&page=6&status_periksa=belum&id_kunjungan=…
    const kunj = extractIdKunjungan();
    const qs = `id_visit=${id}&page=6&status_periksa=belum` + (kunj ? `&id_kunjungan=${kunj}` : '');
    return buildUrl(TOOLBAR_URLS.editResumeRajalList, qs);
  }
  if (isRawatInap()) return buildUrl(TOOLBAR_URLS.editResumeRanap, `idVisit=${id}`);
  return null;
}

function triageIgdUrl(): string | null {
  if (!isRawatInap()) return null;
  const id = extractIdVisit();
  return id
    ? buildUrl(TOOLBAR_URLS.triageIgd, `id_visit=${id}&status_periksa=belum&page=51`)
    : null;
}

function spriUrl(): string | null {
  if (!isRawatInap()) return null;
  const id = extractIdVisit();
  return id ? buildUrl(TOOLBAR_URLS.spri, `id_visit=${id}`) : null;
}

function pengkajianIgdUrl(): string | null {
  const id = extractIdVisit();
  return id ? buildUrl(TOOLBAR_URLS.pengkajianIgd, `id_visit=${id}&page=87&jenis=igd`) : null;
}

function mklaimBaseUrl(): string {
  return `${window.location.origin}/v2/m-klaim`;
}

function isTargetPage(): boolean {
  const url = window.location.href;
  // Halaman verifikasi/pembayaran billing: billingEditTools (edit/batal verif)
  // ikut hadir di sini agar tidak perlu balik ke daftar/detail M-KLAIM.
  if (isBillingFormPage()) return !!extractIdVisit();
  // Support both URL patterns:
  // - /v2/m-klaim/detail-v2-refaktor (casemix API pattern)
  // - /admisi/pelaksanaan_pelayanan (SIMRS refaktor pattern)
  const pattern1 = url.includes('/v2/m-klaim/detail-v2-refaktor');
  const pattern2 =
    url.includes('/admisi/pelaksanaan_pelayanan/rm-rawat-jalan-new') ||
    url.includes('/admisi/pelaksanaan_pelayanan/rj');
  if (!pattern1 && !pattern2) return false;

  // Check required params based on pattern
  if (pattern1) {
    for (const p of ['id_visit', 'tanggalAwal', 'tanggalAkhir']) {
      if (!extractParam(p)) return false;
    }
  } else if (pattern2) {
    // For /admisi/pelaksanaan_pelayanan pattern, check id_visit
    if (!extractParam('id_visit')) return false;
  }
  return true;
}

function createLink(
  url: string,
  def: (typeof BTN_STYLES)[keyof typeof BTN_STYLES],
  sameTab = false,
): HTMLAnchorElement {
  const a = document.createElement('a');
  a.href = url;
  a.textContent = def.text;
  a.className = 'ext-toolbar-link';
  a.style.background = def.bg;
  a.addEventListener('mouseenter', () => {
    a.style.background = def.hover;
  });
  a.addEventListener('mouseleave', () => {
    a.style.background = def.bg;
  });
  a.addEventListener('click', (e) => {
    e.preventDefault();
    const mode = g.currentConfig?.features?.openDetailInNewTab?.mode || 'new-tab';
    if (sameTab || mode === 'same-tab') {
      window.location.href = url;
    } else {
      window.open(url, '_blank');
    }
  });
  return a;
}

function createBtn(
  text: string,
  bg: string,
  hover: string,
  onClick: () => void,
  className: string,
): HTMLButtonElement {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.textContent = text;
  btn.className = `ext-toolbar-btn ${className}`;
  btn.style.background = bg;
  btn.addEventListener('mouseenter', () => {
    btn.style.background = hover;
  });
  btn.addEventListener('mouseleave', () => {
    btn.style.background = bg;
  });
  btn.addEventListener('click', onClick);
  return btn;
}

/** --- Batal verif / edit billing: detail M-KLAIM & verifikasi billing --- */

import { parseBillingRow, type BillingRowInfo } from './shared/billingTools.js';

interface BillingInfo extends BillingRowInfo {
  idVisit: string;
  idPasien: string;
  pasien: string;
  /** billing-edit mengembalikan false bila sudah dibayar / tidak bisa diedit. */
  editable: boolean;
}

interface BillingEditData {
  ID_BILLING?: string;
  ID_PASIEN?: string;
  NAMA_PAS?: string;
}

async function getJson<T>(url: string): Promise<T | null> {
  try {
    const r = await fetch(url, { credentials: 'include', cache: 'no-store' });
    if (!r.ok) return null;
    return (await r.json()) as T;
  } catch {
    return null;
  }
}

/** Status verifikasi dari baris tabel yang benar-benar punya id_visit ini. */
async function fetchVerified(idVisit: string, norm: string): Promise<BillingRowInfo | null> {
  for (let page = 1; page <= 3; page++) {
    const p = new URLSearchParams({
      'search[no_Rm]': norm,
      'search[status]': 'Semua',
      page: String(page),
    });
    try {
      const r = await fetch(
        '/billing/verif-pembayaran/billing-pembayaran-table-verifikasi?' + p.toString(),
        { credentials: 'include', cache: 'no-store' },
      );
      if (!r.ok) return null;
      const row = parseBillingRow(await r.text(), idVisit);
      if (row) return row;
    } catch {
      return null;
    }
  }
  return null;
}

/**
 * Sumber kebenaran id_billing = endpoint asli form edit, di-query by id_visit
 * (bukan scan tabel per NORM/SEP yang bisa kena kunjungan lain).
 */
async function fetchBillingInfo(): Promise<BillingInfo | null> {
  const idVisit = extractParam('id_visit');
  if (!idVisit) return null;
  const fallback = billingFallback();
  const data = await getJson<BillingEditData | false>(
    '/admisi/search?opsi=billing-edit&q=' + encodeURIComponent(idVisit),
  );
  // no_Rm di tabel verifikasi adalah NORM tampilan (#norm / #noRm), BUKAN
  // ID_PASIEN internal dari endpoint billing-edit. Pakai NORM halaman dulu,
  // lalu URL untuk halaman verifikasi/pembayaran billing.
  const norm = (
    document.querySelector<HTMLInputElement>('#norm')?.value ||
    fallback.norm ||
    String((data && data.ID_PASIEN) || '')
  ).replace(/\D/g, '');
  const row = norm ? await fetchVerified(idVisit, norm) : null;
  // id_billing dari endpoint edit harus sama dengan baris kunjungan ini —
  // kalau beda, jangan tampilkan UI (bisa edit/verif billing pasien lain).
  if (row && data && data.ID_BILLING && row.idBilling !== String(data.ID_BILLING)) return null;
  if (!data || !data.ID_BILLING) {
    // Billing sudah dibayar tapi masih bisa dibatalkan verifikasinya.
    if (!row) return null;
    return {
      ...row,
      idVisit,
      idPasien: fallback.idPasien || norm,
      pasien:
        document.querySelector<HTMLInputElement>('#nama')?.value?.trim() || fallback.pasien || '',
      editable: false,
    };
  }
  return {
    idBilling: String(data.ID_BILLING),
    verified: row?.verified ?? false,
    idVisit,
    idPasien: String(data.ID_PASIEN || fallback.idPasien || ''),
    pasien: String(data.NAMA_PAS || fallback.pasien || ''),
    editable: true,
  };
}

function billingEditUrl(i: BillingInfo): string {
  return (
    window.location.origin +
    '/billing/billing-edit?id_billing=' +
    encodeURIComponent(i.idBilling) +
    '&id_pasien=' +
    encodeURIComponent(i.idPasien) +
    '&id_visit=' +
    encodeURIComponent(i.idVisit) +
    '&pasien=' +
    encodeURIComponent(i.pasien)
  );
}

function billingVerifUrl(i: BillingInfo): string {
  return (
    window.location.origin +
    '/billing/verifikasi-billing/index?id_visit=' +
    encodeURIComponent(i.idVisit) +
    '&id_pasien=' +
    encodeURIComponent(i.idPasien) +
    '&id_billing=' +
    encodeURIComponent(i.idBilling) +
    '&pasien=' +
    encodeURIComponent(i.pasien)
  );
}

/** --- Billing tools: toggle 💰 → panel (Edit Billing redirect ke halaman native) --- */

let billingToolsMounted = false;
let billingPanelState: BillingInfo | null = null;
/** Iframe tersembunyi sumber form asli (dipakai verifikasi BPJS). */
let billingSourceFrame: HTMLIFrameElement | null = null;
/** Guard reentrancy: double-click Simpan/Verif tidak boleh dua POST. */
let billingBusy = false;

function billingStatus(panel: HTMLElement, msg: string): void {
  let el = panel.querySelector<HTMLElement>('.ext-bt-status');
  if (!el) {
    el = document.createElement('div');
    el.className = 'ext-bt-status';
    panel.appendChild(el);
  }
  el.textContent = msg;
}

function renderPanelInfo(infoEl: HTMLElement, info: BillingInfo | null): void {
  infoEl.textContent = '';
  const add = (k: string, v: string): void => {
    const s = document.createElement('span');
    const b = document.createElement('strong');
    b.textContent = k + ': ';
    s.append(b, document.createTextNode(v || '-'));
    infoEl.appendChild(s);
  };
  const fallback = billingFallback();
  add('Pasien', info?.pasien || fallback.pasien || '');
  add(
    'RM',
    document.querySelector<HTMLInputElement>('#norm')?.value?.trim() ||
      fallback.norm ||
      info?.idPasien ||
      '',
  );
  add('ID Visit', info?.idVisit || extractParam('id_visit') || '');
  add('ID Billing', info?.idBilling || '');
}

/** Load form asli di iframe tersembunyi — dipakai sbg sumber field, bukan UI. */
let billingLoadSeq = 0;

type BillingTotalFn = (no?: string | number) => void;

function getBillingTotalFn(doc: Document): BillingTotalFn | null {
  const win = doc.defaultView;
  if (!win) return null;
  const w = win as Window & { hitungTotal?: BillingTotalFn };
  if (typeof w.hitungTotal !== 'function') return null;
  return w.hitungTotal.bind(win);
}

/** Field input yang memengaruhi total: frekuensi (qty), diskon, harga (freight), total. */
const BILLING_TOTAL_FIELDS = /\[(frekuensi|diskon|harga|total)\]$/;

/** Hapus atribut readonly pada input billing agar bisa diedit. */
function unlockBillingInputs(doc: Document): void {
  try {
    const rows = doc.querySelectorAll<HTMLTableRowElement>('#tblBilling tbody tr');
    rows.forEach((row) => {
      row
        .querySelectorAll<HTMLInputElement>(
          'input[name^="billing["], input.total_tagihan, .total_tagihan input',
        )
        .forEach((input) => {
          if (input.readOnly || input.hasAttribute('readonly')) {
            input.readOnly = false;
            input.removeAttribute('readonly');
          }
        });
    });
  } catch {
    /* abaikan */
  }
}

/**
 * Tempel listener change/blur/input ke input frekuensi/diskon/harga/total
 * per baris #tblBilling, lalu panggil hitungTotal milik halaman iframe
 * (scope contentWindow) dengan indeks baris dari nama input
 * (billing[<idx>][...] → hitungTotal(<idx>)). Ada guard dataset agar
 * listener tidak ditambah dua kali.
 */
function attachBillingTotalRecalc(doc: Document, attempt = 0): void {
  try {
    const fn = getBillingTotalFn(doc);
    if (!fn) {
      // hitungTotal belum terdefinisi; coba lagi beberapa kali.
      if (attempt < 20) setTimeout(() => attachBillingTotalRecalc(doc, attempt + 1), 100);
      return;
    }
    const rows = doc.querySelectorAll<HTMLTableRowElement>('#tblBilling tbody tr');
    rows.forEach((row) => {
      const inputs = row.querySelectorAll<HTMLInputElement>('input[name^="billing["]');
      inputs.forEach((input) => {
        const name = input.name || '';
        if (!BILLING_TOTAL_FIELDS.test(name) || input.dataset.extRecalc) return;
        input.dataset.extRecalc = '1';
        const h = () => {
          const m = name.match(/billing\[(\d+)\]/);
          try {
            if (m) fn(m[1]);
            else fn();
          } catch {
            /* abaikan */
          }
        };
        input.addEventListener('change', h);
        input.addEventListener('blur', h);
        input.addEventListener('input', h);
      });
    });
    // Refresh total keseluruhan seketika setelah muat.
    setTimeout(() => {
      try {
        fn();
      } catch {
        /* abaikan */
      }
    }, 150);
  } catch {
    /* abaikan */
  }
}

function loadSourceDoc(url: string, waitForRows = true): Promise<Document | null> {
  return new Promise((resolve) => {
    const fr = billingSourceFrame;
    if (!fr) return resolve(null);
    const seq = ++billingLoadSeq;
    let done = false;
    let hardTimer = 0;
    const settle = (doc: Document | null): void => {
      if (done || seq !== billingLoadSeq) return; // load lama → buang
      done = true;
      fr.removeEventListener('load', finish);
      window.clearTimeout(hardTimer);
      resolve(doc);
    };
    const finish = (): void => {
      if (done || seq !== billingLoadSeq) return;
      // Form MORBIS mengisi header/baris via AJAX setelah load.
      const start = Date.now();
      let readyAt = 0;
      const poll = (): void => {
        if (done || seq !== billingLoadSeq) return;
        try {
          const d = fr.contentDocument;
          if (!waitForRows) {
            if (d?.getElementById('formPembayaran')) {
              if (!readyAt) readyAt = Date.now();
              const klaim = d.querySelector<HTMLInputElement>('input[name="klaim_bpjs"]');
              const checklist = d.querySelector<HTMLInputElement>(
                'input[name="total_checklist"]',
              )?.value;
              if ((klaim && checklist) || Date.now() - readyAt > 2500) return settle(d);
            }
          } else if (d?.getElementById('form_billing')) {
            const no = d.querySelector<HTMLInputElement>('#noBilling');
            if (no?.value) {
              if (!readyAt) readyAt = Date.now();
              if (
                d.querySelectorAll('input[name^="billing["]').length ||
                Date.now() - readyAt > 1200
              ) {
                // Auto-recalculate totals when frequency/discount/freight
                // fields change: hook the page's own hitungTotal().
                unlockBillingInputs(d);
                attachBillingTotalRecalc(d);
                return settle(d);
              }
            }
          }
        } catch {
          /* frame belum siap */
        }
        if (Date.now() - start > 6000) return settle(fr.contentDocument);
        window.setTimeout(poll, 100);
      };
      poll();
    };
    fr.addEventListener('load', finish);
    fr.src = url;
    hardTimer = window.setTimeout(() => settle(fr.contentDocument), 8000);
  });
}

function billingNum(v: string): number {
  return Number(String(v).replace(/[^\d.-]/g, '')) || 0;
}

/**
 * Verifikasi di halaman verifikasi-billing native: jalankan tombol Simpan
 * asli agar validasi & alur AJAX halaman tetap sama (bukan iframe halaman
 * yang sama). Dialog konfirmasi & validasi adalah milik halaman native.
 * Fallback ke iframe bila #save tidak ada.
 */
function triggerNativeVerify(panel: HTMLElement): void {
  const save = document.getElementById('save') as HTMLInputElement | null;
  if (!save) {
    void verifFromPanel(panel);
    return;
  }
  if (save.disabled) {
    billingStatus(panel, 'Tombol Simpan halaman sedang nonaktif.');
    return;
  }
  if (billingBusy) return;
  billingBusy = true;
  billingStatus(panel, 'Ikuti konfirmasi/validasi Simpan halaman native.');
  try {
    save.click();
  } catch (e) {
    billingBusy = false;
    billingStatus(panel, 'Verifikasi billing gagal: ' + String(e));
    return;
  }
  // Native #save punya loader + konfirmasi/reload sendiri; lepas guard beberapa detik.
  window.setTimeout(() => {
    billingBusy = false;
  }, 3000);
}

async function refreshBillingPanel(
  panel: HTMLElement,
  group: HTMLElement,
  infoEl: HTMLElement,
): Promise<void> {
  const info = await fetchBillingInfo();
  billingPanelState = info;
  renderPanelInfo(infoEl, info);
  group.textContent = '';
  if (!info) {
    billingStatus(panel, 'Data billing tidak ditemukan untuk kunjungan ini.');
    return;
  }
  const button = (text: string, cls: string, fn: () => void): void => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'ext-bt-btn ' + cls;
    b.textContent = text;
    b.addEventListener('click', () => void fn());
    group.appendChild(b);
  };
  if (info.verified) {
    button(
      '❌ Batal Verif Billing',
      'ext-bt-batal',
      () => void batalVerifFromPanel(panel, group, infoEl),
    );
  } else if (info.editable) {
    // Edit Billing langsung ke halaman edit native MORBIS di tab yang sama
    // (permintaan user 2026-12-14) — modal editor kustom tidak dibuka lagi.
    button('✏️ Edit Billing', 'ext-bt-edit', () => {
      const current = billingPanelState;
      if (current) window.location.assign(billingEditUrl(current));
    });
    button('✅ Verif Billing', 'ext-bt-verif', () => {
      if (isBillingVerifPage()) triggerNativeVerify(panel);
      else if (isBillingPembayaranPage()) {
        // Di halaman pembayaran jangan klik #save native (itu menyimpan
        // pembayaran, bukan verifikasi). Buka form verifikasi native.
        const current = billingPanelState;
        if (current) {
          billingStatus(panel, 'Membuka halaman verifikasi billing…');
          window.location.assign(billingVerifUrl(current));
        }
      } else void verifFromPanel(panel);
    });
  } else {
    billingStatus(panel, 'Billing sudah dibayar / tidak bisa diedit.');
  }
}

async function batalVerifFromPanel(
  panel: HTMLElement,
  group: HTMLElement,
  infoEl: HTMLElement,
): Promise<void> {
  const info = billingPanelState;
  if (!info || !info.verified) return;
  if (!window.confirm(`Batalkan verifikasi billing ${info.pasien} (visit ${info.idVisit})?`))
    return;
  billingStatus(panel, 'Memproses batal verif…');
  try {
    const r = await fetch(
      '/billing/verifikasi-billing/control/batal-control?id=' + encodeURIComponent(info.idVisit),
      // Script SIMRS membaca $_GET['id'], tapi kita kirim POST + id di body
      // juga: menutup vektor CSRF lewat <img src> lintas situs.
      {
        method: 'POST',
        credentials: 'include',
        cache: 'no-store',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: 'id=' + encodeURIComponent(info.idVisit),
      },
    );
    const j = (await r.json()) as { status?: string; message?: string };
    const ok = String(j.status) === '1';
    billingStatus(
      panel,
      String(j.message ?? (ok ? 'Batal verif berhasil.' : 'Batal verif gagal.')),
    );
    if (ok && isBillingFormPage()) {
      // Halaman billing native memegang state form sendiri → reload agar
      // tombol/field mengikuti status verifikasi terbaru.
      window.setTimeout(() => window.location.reload(), 1200);
      return;
    }
    await refreshBillingPanel(panel, group, infoEl);
  } catch (e) {
    billingStatus(panel, 'Batal verif gagal: ' + String(e));
  }
}

/** Verifikasi BPJS klaim penuh: form asli di-load silent, klaim = total tagihan. */
async function verifFromPanel(panel: HTMLElement): Promise<void> {
  const info = billingPanelState;
  if (!info || billingBusy) return;
  billingBusy = true;
  try {
    // Guard yang sama dengan tombol "Verif Billing" di halaman asli.
    try {
      const cek = await fetch('/billing/pembayaran-new/cek-resep', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: 'id_visit=' + encodeURIComponent(info.idVisit),
      });
      const j = (await cek.json()) as { JUMLAH?: number };
      if (
        Number(j.JUMLAH) > 0 &&
        !window.confirm('Ada resep belum diproses farmasi. Lanjutkan verifikasi?')
      )
        return;
    } catch {
      /* cek-resep gagal → lanjut seperti native */
    }

    billingStatus(panel, 'Memuat form verifikasi…');
    const doc = await loadSourceDoc(billingVerifUrl(info), false);
    if (!doc) {
      billingStatus(panel, 'Form verifikasi gagal dimuat.');
      return;
    }
    const form = doc.getElementById('formPembayaran') as HTMLFormElement | null;
    if (!form) {
      billingStatus(panel, 'Form verifikasi tidak tersedia.');
      return;
    }
    // total_checklist = total tagihan keseluruhan (termasuk jasa dokter).
    // Formatnya "1.234.567" — billingNum() yang buang pemisah ribuan.
    const raw = doc.querySelector<HTMLInputElement>('input[name="total_checklist"]')?.value || '';
    const total = billingNum(raw);
    if (!raw || !total || !Number.isFinite(total)) {
      billingStatus(panel, 'Total tagihan tidak terbaca — verifikasi dibatalkan.');
      return;
    }
    if (
      !window.confirm(
        `Verifikasi BPJS klaim penuh?\nPasien: ${info.pasien}\nVisit: ${info.idVisit}\nKlaim: Rp ${new Intl.NumberFormat('id-ID').format(total)}`,
      )
    )
      return;

    const klaim = doc.querySelector<HTMLInputElement>('input[name="klaim_bpjs"]');
    if (klaim) klaim.value = String(total);
    const sisa = doc.querySelector<HTMLInputElement>('input[name="sisaTagihan"]');
    if (sisa) sisa.value = '0';
    const body = new URLSearchParams();
    new FormData(form).forEach((v, k) => {
      if (typeof v === 'string') body.append(k, v);
    });
    if (klaim) body.set('klaim_bpjs', String(total));
    if (sisa) body.set('sisaTagihan', '0');
    body.append('save', '1');

    billingStatus(panel, 'Memproses verifikasi BPJS…');
    const r = await fetch('/billing/verifikasi-billing/control/bayar-control-new', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
    });
    const j = (await r.json()) as { status?: string; message?: string };
    billingStatus(
      panel,
      String(j.status) === '1'
        ? String(j.message ?? 'Verifikasi BPJS berhasil.')
        : String(j.message ?? 'Verifikasi BPJS gagal.'),
    );
  } catch (e) {
    billingStatus(panel, 'Verifikasi BPJS gagal: ' + String(e));
  } finally {
    billingBusy = false;
    const fr = billingSourceFrame;
    if (fr) fr.src = 'about:blank';
  }
}

function mountBillingTools(bar: HTMLElement): void {
  if (billingToolsMounted || !document.body) return;
  billingToolsMounted = true;

  const anchor = document.createElement('span');
  anchor.className = 'ext-bt-anchor';
  const fab = document.createElement('button');
  fab.type = 'button';
  fab.className = 'ext-bt-fab';
  fab.title = 'M-Klaim Tools — Billing';
  fab.setAttribute('aria-label', 'Buka tools billing');
  fab.textContent = '💰 Billing Tools';

  const panel = document.createElement('div');
  panel.className = 'ext-bt-panel';
  const head = document.createElement('div');
  head.className = 'ext-bt-head';
  const title = document.createElement('span');
  title.textContent = '💰 M-Klaim Tools Extension';
  const closeHead = document.createElement('span');
  closeHead.className = 'x';
  closeHead.textContent = '×';
  head.append(title, closeHead);
  const bodyEl = document.createElement('div');
  bodyEl.className = 'ext-bt-body';
  const infoEl = document.createElement('div');
  infoEl.className = 'ext-bt-info';
  const group = document.createElement('div');
  group.className = 'ext-bt-group';
  bodyEl.append(infoEl, group);
  panel.append(head, bodyEl);
  anchor.append(fab, panel);
  bar.appendChild(anchor);

  const source = document.createElement('iframe');
  source.className = 'ext-bt-source';
  source.title = 'Sumber form billing (internal)';
  source.style.cssText = 'display:none;';
  billingSourceFrame = source;

  document.body.append(source);
  fab.addEventListener('click', () => {
    const open = panel.style.display !== 'block';
    panel.style.display = open ? 'block' : 'none';
    if (open) void refreshBillingPanel(panel, group, infoEl);
  });
  closeHead.addEventListener('click', () => {
    panel.style.display = 'none';
  });
}

function billingToolsEnabled(): boolean {
  return (
    !!g.currentConfig?.features?.billingEditTools?.enabled &&
    g.ExtensionCore.isFeatureAllowed('billingEditTools')
  );
}

function anyFeatureEnabled(): boolean {
  const cfg = g.currentConfig;
  if (!cfg?.extensionEnabled) return false;
  const ok = (key: string) => cfg.features?.[key]?.enabled && g.ExtensionCore.isFeatureAllowed(key);
  return ok('shortcutButtons') || ok('batchDelete') || ok('batchUpload') || ok('billingEditTools');
}

function renderToolbar(): void {
  if (!anyFeatureEnabled()) return;
  if (!isTargetPage() || document.querySelector('[data-toolbar]')) return;
  if (!extractIdVisit()) return;
  const loginPaths = ['/login', '/auth', '/signin', '/masuk', '/keluar', '/logout'];
  if (
    loginPaths.some((p) => window.location.pathname.toLowerCase().includes(p)) ||
    document.querySelectorAll('input[type="password"]').length > 0
  )
    return;

  const billingForm = isBillingFormPage();
  // Halaman billing native hanya menampilkan billingEditTools (bukan
  // shortcut M-KLAIM/batch yang pola URL-nya memang bukan halaman ini).
  if (billingForm && !billingToolsEnabled()) return;

  const bar = document.createElement('div');
  bar.dataset.toolbar = 'true';

  const label = document.createElement('span');
  label.textContent = 'Tools:';
  label.className = 'ext-toolbar-label';
  bar.appendChild(label);

  const shortcutOk =
    !billingForm &&
    g.currentConfig?.features?.shortcutButtons?.enabled &&
    g.ExtensionCore.isFeatureAllowed('shortcutButtons');

  if (shortcutOk) {
    if (g.currentConfig?.extensionEnabled)
      bar.appendChild(createLink(mklaimBaseUrl(), BTN_STYLES.backMklaim, true));

    const eResume = editResumeUrl();
    if (eResume) bar.appendChild(createLink(eResume, BTN_STYLES.editResume));

    const dUrl = dokumenPasienUrl();
    if (dUrl) bar.appendChild(createLink(dUrl, BTN_STYLES.dokumenPasien));

    if (isRawatJalan() || isRawatInap()) {
      const rj = rajalUrl();
      if (rj) bar.appendChild(createLink(rj, BTN_STYLES.rajal));
    }
    if (isRawatInap()) {
      const spri = spriUrl();
      if (spri) bar.appendChild(createLink(spri, BTN_STYLES.spri));
      const pkIgd = pengkajianIgdUrl();
      if (pkIgd) bar.appendChild(createLink(pkIgd, BTN_STYLES.pengkajianIgd));
      const ri = ranapUrl();
      if (ri) bar.appendChild(createLink(ri, BTN_STYLES.ranap));
    }

    const tId = triageIgdUrl();
    if (tId) bar.appendChild(createLink(tId, BTN_STYLES.triageIgd));
  }

  if (
    !billingForm &&
    g.currentConfig?.features?.batchDelete?.enabled &&
    g.ExtensionCore.isFeatureAllowed('batchDelete')
  ) {
    bar.appendChild(
      createBtn(
        'Hapus Dokumen',
        '#ef4444',
        '#dc2626',
        () => (g as any).batchDeleteShowModal?.(),
        'ext-toolbar-batch',
      ),
    );
  }
  if (
    !billingForm &&
    g.currentConfig?.features?.batchUpload?.enabled &&
    g.ExtensionCore.isFeatureAllowed('batchUpload')
  ) {
    bar.appendChild(
      createBtn(
        'Upload Dokumen Ulang',
        '#2563eb',
        '#1d4ed8',
        () => (g as any).batchUploadShowModal?.(),
        'ext-toolbar-upload',
      ),
    );
  }

  if (billingToolsEnabled()) {
    mountBillingTools(bar);
  }

  if (billingForm) {
    // Tempel di atas #formPembayaran (bukan di dalam form) supaya toolbar
    // tidak ikut struktur field native.
    const form = document.getElementById('formPembayaran');
    const host = form?.parentElement;
    if (form && host) host.insertBefore(bar, form);
    else document.body.prepend(bar);
    return;
  }

  const selectors = [
    '.form-horizontal',
    'form',
    '.container-fluid',
    '.container',
    '.content',
    '.main-content',
    '#content',
    '.page-content',
  ];
  let target: HTMLElement | null = null;
  for (const sel of selectors) {
    target = document.querySelector<HTMLElement>(sel);
    if (target) break;
  }
  if (!target) target = document.body;
  if (target.firstChild) target.insertBefore(bar, target.firstChild);
  else target.appendChild(bar);
  if (shortcutOk) initBpjsRevisionHistory(bar);
}

function scheduleToolbar(): void {
  const fire = () => setTimeout(renderToolbar, 500);
  if (document.readyState === 'complete') fire();
  else window.addEventListener('load', fire);
  // Partial halaman detail dimuat lewat AJAX (kadang setelah 'load') —
  // coba lagi sekali sebentar, renderToolbar idempotent.
  setTimeout(renderToolbar, 3000);
}
scheduleToolbar();
