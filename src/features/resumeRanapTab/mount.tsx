/* ── RI resume: fetch form data, render React, submit ke endpoint ── */

import { createRoot, type Root } from 'react-dom/client';
import { confirmExt } from '../../ui/web';
import { App } from './App';
import { ErrorBoundary } from './ErrorBoundary';
import type { RanapFormData, IcdItem } from './types';
import { logResumeHistory, loadLast } from '../shared/resumeHistory.js';
import { ranapToSnap } from './snap.js';
import { restoreBreaks } from '../shared/noteText.js';

const FORM_URL = '/admisi/detail-rawat-inap/edit-resume-ri';
const ENDPOINT = '/rekam-medik/control/edit-resume-rawat-inap';

let reactRoot: Root | null = null;
let overlayBtn: HTMLButtonElement | null = null;
let cachedData: RanapFormData | null = null;

function val(doc: Document, name: string): string {
  const el = doc.querySelector<HTMLInputElement>(`[name="${name}"]`);
  return el?.value ?? '';
}
function ta(doc: Document, name: string): string {
  const el = doc.querySelector<HTMLTextAreaElement>(`textarea[name="${name}"]`);
  return restoreBreaks(el?.textContent?.trim() ?? el?.value?.trim() ?? '');
}

function arrVal(doc: Document, name: string): string[] {
  return Array.from(doc.querySelectorAll<HTMLInputElement>(`[name="${name}"]`))
    .map((el) => el.value)
    .filter(Boolean);
}

function extractIcdItems(doc: Document, prefix: string, ids: string[]): IcdItem[] {
  const items: IcdItem[] = [];
  let i = 1;
  while (doc.querySelector(`#${prefix}${i}`)) {
    const kodeEl = doc.querySelector<HTMLInputElement>(`#kode_${prefix}${i}`);
    const namaEl = doc.querySelector<HTMLInputElement>(`#${prefix}${i}`);
    items.push({
      kode: kodeEl?.value ?? '',
      nama: namaEl?.value ?? '',
      id: ids[i - 1] ?? '',
    });
    i++;
  }
  return items;
}

function parseFormHtml(html: string): RanapFormData {
  const doc = new DOMParser().parseFromString(html, 'text/html');

  const idsSekunder = arrVal(doc, 'id_diagnosa_sekunder[]');
  const idsTindakan = arrVal(doc, 'id_tindakan[]');
  const idsNosokomial = arrVal(doc, 'id_nosokomial[]');

  return {
    id_visit: val(doc, 'id_visit'),
    id_resume_inap: val(doc, 'id_resume_inap'),
    id_user: val(doc, 'id_user'),
    id_bed: val(doc, 'id_bed'),
    unit: val(doc, 'unit'),
    noreg: val(doc, 'noreg'),
    norm: val(doc, 'norm'),
    pasien: val(doc, 'pasien'),
    // Ringkasan
    dokter_bersama: val(doc, 'dokter_bersama'),
    alasan_rawat: val(doc, 'alasan_rawat'),
    anamnesa: ta(doc, 'anamnesa'),
    riwayat_penyakit: ta(doc, 'riwayat_penyakit'),
    // Vital
    tensi: val(doc, 'tensi'),
    nadi: val(doc, 'nadi'),
    suhu: val(doc, 'suhu'),
    spo2: val(doc, 'spo2'),
    nafas: val(doc, 'nafas'),
    gcs_e: val(doc, 'gcs_e'),
    gcs_m: val(doc, 'gcs_m'),
    gcs_v: val(doc, 'gcs_v'),
    // Pemeriksaan & Diagnosa
    fisik_text: ta(doc, 'fisik_text'),
    laborat: ta(doc, 'laborat'),
    diagnosa_primary: ta(doc, 'diagnosa_primary'),
    diagnosa_skunder: ta(doc, 'diagnosa_skunder'),
    diagnosa_tindakan: ta(doc, 'diagnosa_tindakan'),
    tindakan: ta(doc, 'tindakan'),
    terapi_pengobatan: ta(doc, 'terapi_pengobatan'),
    obat_plg: ta(doc, 'obat_plg'),
    tindakan_dua: ta(doc, 'tindakan_dua'),
    jenis_kasus: val(doc, 'jenis_kasus'),
    // ICD
    kode_diagnosa_utama: doc.querySelector<HTMLInputElement>('#kode_diagnosa_utama')?.value ?? '',
    diagnosa_utama_nama: doc.querySelector<HTMLInputElement>('#diagnosa_utama')?.value ?? '',
    id_diagnosa_utama: val(doc, 'id_diagnosa_utama'),
    icd_sekunder: extractIcdItems(doc, 'diagnosa_sekunder', idsSekunder),
    icd_tindakan: extractIcdItems(doc, 'tindakan', idsTindakan),
    icd_nosokomial: extractIcdItems(doc, 'nosokomial', idsNosokomial),
    // Kondisi pulang
    ku: val(doc, 'ku'),
    kes: val(doc, 'kes'),
    td_pulang: val(doc, 'td_pulang'),
    nadi_pulang: val(doc, 'nadi_pulang'),
    suhu_pulang: val(doc, 'suhu_pulang'),
    rr_pulang: val(doc, 'rr_pulang'),
    spo2_pulang: val(doc, 'spo2_pulang'),
    catatan_keluar: ta(doc, 'catatan_keluar'),
    keadaan_keluar: val(doc, 'keadaan_keluar'),
    cara_keluar: val(doc, 'cara_keluar'),
    penyebab_kematian: ta(doc, 'penyebab_kematian'),
    instruksi_pulang: ta(doc, 'instruksi_pulang'),
    // Keluar
    tgl_keluar: val(doc, 'tgl_keluar'),
    jadwal_kontrol: val(doc, 'jadwal_kontrol'),
    pemeriksaan_lanjut: val(doc, 'pemeriksaan_lanjut'),
    kelas: val(doc, 'kelas'),
    id_kelas: val(doc, 'id_kelas'),
  };
}

async function fetchFormData(): Promise<RanapFormData | null> {
  const idVisit = new URLSearchParams(location.search).get('id_visit');
  if (!idVisit) return null;

  const fetchText = async (url: string, attempt = 0): Promise<string | null> => {
    try {
      const resp = await fetch(url, { credentials: 'same-origin', cache: 'no-store' });
      if (!resp.ok) {
        // Server SIMRS kadang 404 sesaat untuk halaman valid → retry 1x.
        if (attempt === 0) {
          await new Promise((r) => setTimeout(r, 350));
          return fetchText(url, 1);
        }
        return null;
      }
      return await resp.text();
    } catch (e) {
      if (attempt === 0) {
        await new Promise((r) => setTimeout(r, 350));
        return fetchText(url, 1);
      }
      console.error('[RI] fetch failed:', e);
      return null;
    }
  };

  // 1. Dapatkan resume ID dari halaman daftar resume (pola toleran —
  //    format inline onclick server bisa berubah: edit(123,), edit('123'),
  //    data-id="123", dsb).
  const listUrls = [
    `/admisi/detail-rawat-inap/resume-ri?idVisit=${encodeURIComponent(idVisit)}`,
    `/admisi/detail-rawat-inap/resume-ri?id_visit=${encodeURIComponent(idVisit)}`,
    `/rekam-medik/resume-rawat-inap?id_visit=${encodeURIComponent(idVisit)}`,
  ];

  let listHtml: string | null = null;
  let resumeId = '';
  for (const lUrl of listUrls) {
    const res = await fetchText(lUrl);
    if (res !== null) {
      listHtml = res;
      resumeId =
        res.match(/edit\(\s*['"]?(\d+)/)?.[1] ??
        res.match(/edit-resume[^0-9]*(\d{4,})/i)?.[1] ??
        res.match(/name=["']id_resume_inap["'][^>]*value=["'](\d+)/i)?.[1] ??
        res.match(/id[=\s]+['"]?(\d+)/i)?.[1] ??
        res.match(/data-id\s*=\s*["'](\d+)/i)?.[1] ??
        '';
      if (resumeId) break;
    }
  }

  if (listHtml === null) return null;

  if (!resumeId) {
    console.warn('[RI] no existing resume found, using empty form');
  }

  // 2. Fetch halaman form dengan ID resume
  const urls: string[] = [];
  if (resumeId) {
    urls.push(
      `${location.origin}/rekam-medik/resume-rawat-inap?id=${encodeURIComponent(resumeId)}&id_visit=${encodeURIComponent(idVisit)}`,
    );
    urls.push(
      `${location.origin}/admisi/detail-rawat-inap/edit-resume-ri?idVisit=${encodeURIComponent(idVisit)}&id=${encodeURIComponent(resumeId)}`,
    );
  }
  urls.push(
    `${location.origin}/rekam-medik/resume-rawat-inap?id_visit=${encodeURIComponent(idVisit)}`,
  );
  urls.push(
    `${location.origin}/admisi/detail-rawat-inap/edit-resume-ri?idVisit=${encodeURIComponent(idVisit)}`,
  );

  let data: RanapFormData | null = null;
  for (const url of urls) {
    const html = await fetchText(url);
    if (html !== null) {
      const d = parseFormHtml(html);
      // Form fallback HARUS miliki id_visit yang diminta — kalau tidak,
      // ini form pasien lain dan simpan berikutnya menimpa data salah.
      if (d.id_visit && d.id_visit === idVisit) {
        data = d;
        break;
      }
      // Form lama tanpa id_visit: terima hanya bila ada id_resume_inap
      // (endpoint kadang mengembalikan form tanpa hidden id_visit).
      if (!d.id_visit && d.id_resume_inap && (d.norm || d.noreg)) {
        data = d;
        break;
      }
    }
  }

  if (!data) {
    console.warn('[RI] form kosong (bukan form RI valid) untuk semua endpoint fallback', idVisit);
    return null;
  }
  return data;
}

function serializeFormData(data: RanapFormData): string {
  const pairs: [string, string][] = [];
  const add = (name: string, v: string) => {
    if (v) pairs.push([name, v]);
  };

  add('id_visit', data.id_visit);
  add('id_resume_inap', data.id_resume_inap);
  add('id_user', data.id_user);
  add('id_bed', data.id_bed);
  add('unit', data.unit);
  add('noreg', data.noreg);
  add('norm', data.norm);
  add('pasien', data.pasien);
  add('dokter_bersama', data.dokter_bersama);
  add('alasan_rawat', data.alasan_rawat);
  add('anamnesa', data.anamnesa);
  add('riwayat_penyakit', data.riwayat_penyakit);
  add('tensi', data.tensi);
  add('nadi', data.nadi);
  add('suhu', data.suhu);
  add('spo2', data.spo2);
  add('nafas', data.nafas);
  add('gcs_e', data.gcs_e);
  add('gcs_m', data.gcs_m);
  add('gcs_v', data.gcs_v);
  add('fisik_text', data.fisik_text);
  add('laborat', data.laborat);
  add('diagnosa_primary', data.diagnosa_primary);
  add('diagnosa_skunder', data.diagnosa_skunder);
  add('diagnosa_tindakan', data.diagnosa_tindakan);
  add('tindakan', data.tindakan);
  add('terapi_pengobatan', data.terapi_pengobatan);
  add('obat_plg', data.obat_plg);
  add('tindakan_dua', data.tindakan_dua);
  add('jenis_kasus', data.jenis_kasus);
  add('id_diagnosa_utama', data.id_diagnosa_utama);
  data.icd_sekunder.forEach((item) => add('id_diagnosa_sekunder[]', item.id));
  data.icd_tindakan.forEach((item) => add('id_tindakan[]', item.id));
  data.icd_nosokomial.forEach((item) => add('id_nosokomial[]', item.id));
  add('ku', data.ku);
  add('kes', data.kes);
  add('td_pulang', data.td_pulang);
  add('nadi_pulang', data.nadi_pulang);
  add('suhu_pulang', data.suhu_pulang);
  add('rr_pulang', data.rr_pulang);
  add('spo2_pulang', data.spo2_pulang);
  add('catatan_keluar', data.catatan_keluar);
  add('keadaan_keluar', data.keadaan_keluar);
  add('cara_keluar', data.cara_keluar);
  add('penyebab_kematian', data.penyebab_kematian);
  add('instruksi_pulang', data.instruksi_pulang);
  add('tgl_keluar', data.tgl_keluar);
  add('jadwal_kontrol', data.jadwal_kontrol);
  add('pemeriksaan_lanjut', data.pemeriksaan_lanjut);
  add('kelas', data.kelas);
  add('id_kelas', data.id_kelas);
  add('save', 'Simpan');
  return pairs.map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`).join('&');
}

function closeOverlay() {
  if (reactRoot) {
    try {
      reactRoot.unmount();
    } catch {}
    reactRoot = null;
  }
  const c = document.getElementById('ext-ri-container');
  if (c) c.remove();
  const sh = (document.getElementById('morbis-manap-root') as HTMLElement | null)?.shadowRoot;
  const sc = sh?.getElementById('ext-ri-shadow-container') as HTMLElement | null;
  if (sc) {
    try {
      const r = (sc as unknown as { _reactRoot?: unknown })._reactRoot as
        { unmount?: () => void } | undefined;
      r?.unmount?.();
    } catch {}
    sc.remove();
  }
  document.body.classList.remove('ext-ri-open');
  if (overlayBtn) {
    overlayBtn.disabled = false;
    overlayBtn.style.display = '';
  }
  const sbClose = document.querySelector('[data-scroll-buttons]') as HTMLElement | null;
  if (sbClose) sbClose.style.display = '';
}

function mountReactApp(data: RanapFormData) {
  document.body.classList.add('ext-ri-open');
  if (!document.getElementById('morbis-resume-fonts')) {
    const link = document.createElement('link');
    link.id = 'morbis-resume-fonts';
    link.rel = 'stylesheet';
    link.href =
      'https://fonts.googleapis.com/css2?family=Atkinson+Hyperlegible:ital,wght@0,400;0,700;1,400;1,700&family=Lexend:wght@400;500;600;700&family=Roboto:wght@400;500;600;700&display=swap';
    document.head.appendChild(link);
  }
  // keep legacy ext-ri-container creation for fallback
  let container = document.getElementById('ext-ri-container') as HTMLDivElement | null;
  if (!container) {
    container = document.createElement('div');
    container.id = 'ext-ri-container';
    container.className = 'ri-modal';
    container.style.cssText =
      'position:fixed;inset:0;z-index:2147483647;background:rgba(0,0,0,.4);display:flex;align-items:center;justify-content:center';
    document.body.appendChild(container);
  }

  const getShadow = (): ShadowRoot | null => {
    let host = document.getElementById('morbis-manap-root') as HTMLElement | null;
    if (host?.shadowRoot) return host.shadowRoot;
    if (host && !host.shadowRoot) return null;
    host = document.createElement('div');
    host.id = 'morbis-manap-root';
    host.style.cssText =
      'position:fixed;inset:0;z-index:2147483647;pointer-events:none;display:block';
    document.body.appendChild(host);
    const sr = host.attachShadow({ mode: 'open' });
    const app = document.createElement('div');
    app.id = 'app';
    sr.appendChild(app);
    const ms = document.createElement('style');
    ms.id = 'morbis-shadow-reset';
    ms.textContent = `:host{display:block}#app{isolation:isolate;color-scheme:light}`;
    sr.appendChild(ms);
    try {
      let css0: string = typeof SHADOW_CSS !== 'undefined' ? (SHADOW_CSS as string) : '';
      css0 = css0.replace(/@import[^;]+;/g, '');
      if (css0 && 'adoptedStyleSheets' in sr && 'CSSStyleSheet' in window) {
        try {
          const sheet = new (
            window as unknown as { CSSStyleSheet: new () => CSSStyleSheet }
          ).CSSStyleSheet();
          (sheet as unknown as { replaceSync: (s: string) => void }).replaceSync(css0);
          (sr as unknown as { adoptedStyleSheets: CSSStyleSheet[] }).adoptedStyleSheets = [
            ...(sr as unknown as { adoptedStyleSheets: CSSStyleSheet[] }).adoptedStyleSheets,
            sheet as unknown as CSSStyleSheet,
          ];
        } catch {
          const ss2 = document.createElement('style');
          ss2.textContent = css0;
          sr.appendChild(ss2);
        }
      } else if (css0) {
        const ss2 = document.createElement('style');
        ss2.textContent = css0;
        sr.appendChild(ss2);
      }
    } catch {}
    return sr;
  };
  const shadowRoot = getShadow();
  const cssRaw: string = typeof SHADOW_CSS !== 'undefined' ? (SHADOW_CSS as string) : '';
  const css = cssRaw.replace(/@import[^;]+;/g, '');
  if (shadowRoot && !shadowRoot.getElementById('morbis-ri-shadow-css')) {
    const ss = document.createElement('style');
    ss.id = 'morbis-ri-shadow-css';
    // Modal container rules — single class, must live INSIDE the shadow root
    // (document.head styles can't pierce shadow DOM) and match the shadow form.
    ss.textContent =
      css +
      `
      .ri-modal {
        background: #f8f6f3;
        border-radius: 16px;
        box-shadow: 0 25px 60px rgba(0,0,0,.25);
        width: 96%;
        max-width: 1140px;
        max-height: 90vh;
        display: flex;
        flex-direction: column;
        overflow: hidden;
        animation: ri-up .25s ease;
        font-family: 'Roboto', 'Atkinson Hyperlegible', 'Segoe UI', system-ui, -apple-system, Arial, sans-serif;
        font-size: 16px;
        line-height: 1.6;
        color: #1a1d23;
      }
      /* Paksa Roboto 16px/1.6 di atas CSS host (termasuk yang !important):
         menang di light-DOM fallback & elemen yang tidak inherit font
         (button native). Kode ICD (.font-mono) dikecualikan. */
      .ri-modal,
      .ri-modal *:not(.font-mono) {
        font-family: 'Roboto', 'Atkinson Hyperlegible', 'Segoe UI', system-ui, -apple-system, Arial, sans-serif !important;
        font-size: 16px !important;
        line-height: 1.6 !important;
      }
      /* Dropdown bawaan browser (option/optgroup): render native, paksa eksplisit. */
      .ri-modal option,
      .ri-modal optgroup {
        font-family: 'Roboto', 'Atkinson Hyperlegible', 'Segoe UI', system-ui, -apple-system, Arial, sans-serif !important;
        font-size: 16px !important;
      }
      .ri-modal *,
      .ri-modal *::before,
      .ri-modal *::after {
        box-sizing: border-box;
      }
      .ri-modal input,
      .ri-modal select,
      .ri-modal textarea {
        all: unset;
        box-sizing: border-box;
        font-family: inherit;
        font-size: inherit;
        color: inherit;
        cursor: default;
        height: auto;
        min-height: 32px;
        width: 100%;
        border: 1px solid hsl(214.3 31.8% 91.4%);
        border-radius: 6px;
        background: white;
        padding: 4px 10px;
        outline: none;
        transition: border-color 0.15s, box-shadow 0.15s;
      }
      .ri-modal input:focus,
      .ri-modal select:focus,
      .ri-modal textarea:focus {
        border-color: hsl(221.2 83.2% 53.3%);
        box-shadow: 0 0 0 2px hsl(221.2 83.2% 53.3% / 0.15);
      }
      .ri-modal textarea {
        resize: vertical;
        min-height: 80px;
        padding: 8px 10px;
      }
      .ri-modal select {
        cursor: pointer;
        appearance: none;
        background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%23666' stroke-width='2'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E");
        background-repeat: no-repeat;
        background-position: right 8px center;
        padding-right: 28px;
      }
      .ri-modal h1,
      .ri-modal h2,
      .ri-modal h3 {
        font-family: 'Lexend', system-ui, sans-serif;
      }
    `;
    shadowRoot.appendChild(ss);
  }
  if (!document.getElementById('ext-ri-css')) {
    const s = document.createElement('style');
    s.id = 'ext-ri-css';
    s.textContent =
      css +
      `
        .ri-modal {
        border-radius: 16px;
        box-shadow: 0 25px 60px rgba(0,0,0,.25);
        width: 96%;
        max-width: 1140px;
        max-height: 90vh;
        display: flex;
        flex-direction: column;
        overflow: hidden;
        animation: ri-up .25s ease;
        font-family: 'Roboto', 'Atkinson Hyperlegible', 'Segoe UI', system-ui, -apple-system, Arial, sans-serif;
        font-size: 16px;
        line-height: 1.6;
        color: #1a1d23;
      }
      /* Paksa Roboto 16px/1.6 di atas CSS host (termasuk yang !important):
         menang di light-DOM fallback & elemen yang tidak inherit font
         (button native). Kode ICD (.font-mono) dikecualikan. */
      .ri-modal,
      .ri-modal *:not(.font-mono) {
        font-family: 'Roboto', 'Atkinson Hyperlegible', 'Segoe UI', system-ui, -apple-system, Arial, sans-serif !important;
        font-size: 16px !important;
        line-height: 1.6 !important;
      }
      /* Dropdown bawaan browser (option/optgroup): render native, paksa eksplisit. */
      .ri-modal option,
      .ri-modal optgroup {
        font-family: 'Roboto', 'Atkinson Hyperlegible', 'Segoe UI', system-ui, -apple-system, Arial, sans-serif !important;
        font-size: 16px !important;
      }
      .ri-modal *,
      .ri-modal .ri-modal *::before,
      .ri-modal .ri-modal *::after {
        box-sizing: border-box;
      }
      /* Neutralize host page button/input/select/textarea defaults */
      .ri-modal .ri-modal button,
      .ri-modal .ri-modal input,
      .ri-modal .ri-modal select,
      .ri-modal .ri-modal textarea {
        all: unset;
        box-sizing: border-box;
        font-family: inherit;
        font-size: inherit;
        color: inherit;
        cursor: default;
      }
      .ri-modal .ri-modal button {
        cursor: pointer;
        min-height: 32px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 6px;
        white-space: nowrap;
        border-radius: 6px;
        font-weight: 500;
        font-size: 12px;
        line-height: 18px;
        padding: 4px 10px;
        transition: background-color 0.15s, color 0.15s;
      }
      .ri-modal .ri-modal button:disabled {
        pointer-events: none;
        opacity: 0.5;
      }
      .ri-modal .ri-modal input,
      .ri-modal .ri-modal select,
      .ri-modal .ri-modal textarea {
        height: auto;
        min-height: 32px;
        width: 100%;
        border: 1px solid hsl(214.3 31.8% 91.4%);
        border-radius: 6px;
        background: white;
        padding: 4px 10px;
        outline: none;
        transition: border-color 0.15s, box-shadow 0.15s;
      }
      .ri-modal .ri-modal input:focus,
      .ri-modal .ri-modal select:focus,
      .ri-modal .ri-modal textarea:focus {
        border-color: hsl(221.2 83.2% 53.3%);
        box-shadow: 0 0 0 2px hsl(221.2 83.2% 53.3% / 0.15);
      }
      .ri-modal .ri-modal textarea {
        resize: vertical;
        min-height: 80px;
        padding: 8px 10px;
      }
      .ri-modal .ri-modal select {
        cursor: pointer;
        appearance: none;
        background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%23666' stroke-width='2'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E");
        background-repeat: no-repeat;
        background-position: right 8px center;
        padding-right: 28px;
      }
      .ri-modal .ri-modal h1,
      .ri-modal .ri-modal h2,
      .ri-modal .ri-modal h3 {
        font-family: 'Lexend', system-ui, sans-serif;
      }
      /* ── Radix Select portal (renders outside .ri-modal) ── */
      [data-radix-select-viewport] {
        padding: 4px;
      }
      [data-radix-select-viewport] [role="option"] {
        all: unset;
        display: flex;
        align-items: center;
        padding: 6px 8px;
        border-radius: 4px;
        cursor: pointer;
        font-size: 12px;
        line-height: 18px;
        font-family: 'Roboto', 'Atkinson Hyperlegible', 'Segoe UI', system-ui, -apple-system, Arial, sans-serif;
        color: #1a1d23;
      }
      [data-radix-select-viewport] [role="option"]:focus,
      [data-radix-select-viewport] [role="option"][data-highlighted] {
        background: hsl(210 40% 96.1%);
        color: hsl(222.2 47.4% 11.2%);
      }
      [data-radix-popper-content-wrapper] {
        z-index: 2147483646 !important;
      }
      @keyframes ri-up{from{opacity:0;transform:translateY(20px)}to{opacity:1;transform:translateY(0)}}
    `;
    document.head.appendChild(s);
  }

  const mountTarget = (() => {
    const sr = shadowRoot ?? getShadow();
    if (!sr) return container;
    // shadow aktif → legacy ext-ri-container jangan tampil (overlay ganda)
    container.style.display = 'none';
    const app = sr.getElementById('app');
    let sc = sr.getElementById('ext-ri-shadow-container') as HTMLElement | null;
    if (!sc) {
      sc = document.createElement('div');
      sc.id = 'ext-ri-shadow-container';
      sc.style.cssText =
        'position:fixed;inset:0;z-index:2147483647;background:rgba(0,0,0,.4);display:flex;align-items:center;justify-content:center;pointer-events:auto';
      (app ?? sr).appendChild(sc);
    }
    sc.style.display = 'flex';
    if (overlayBtn) overlayBtn.style.display = 'none';
    const sb = document.querySelector('[data-scroll-buttons]') as HTMLElement | null;
    if (sb) sb.style.display = 'none';
    return sc;
  })();

  reactRoot = createRoot(mountTarget);

  const handleSave = async (formData: RanapFormData): Promise<void> => {
    const body = serializeFormData(formData);
    const resp = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
      credentials: 'same-origin',
    });
    const text = await resp.text();
    if (!resp.ok) throw new Error('HTTP ' + resp.status);
    const phpPattern = /(?:Notice|Warning|Fatal error|Parse error)/i;
    if (phpPattern.test(text) && text.length < 300) throw new Error('PHP error');
    cachedData = null;

    // Riwayat: catat snapshot sesudah simpan (nama petugas dibaca di module).
    logResumeHistory({
      idVisit: formData.id_visit,
      idResume: formData.id_resume_inap,
      tipe: 'ranap',
      aksi: formData.id_resume_inap ? 'ubah' : 'buat',
      before: loadLast(formData.id_visit, 'ranap') ?? {},
      after: ranapToSnap(formData),
    });
  };

  reactRoot.render(
    <ErrorBoundary onError={() => setTimeout(closeOverlay, 0)}>
      <App data={data} onSave={handleSave} onClose={closeOverlay} />
    </ErrorBoundary>,
  );

  setTimeout(() => {
    const scope: ParentNode =
      (shadowRoot?.getElementById('ext-ri-shadow-container') as ParentNode) ?? container;
    scope.querySelectorAll('textarea').forEach((tx) => {
      const t = tx as HTMLTextAreaElement;
      t.addEventListener('input', () => {
        t.style.height = 'auto';
        t.style.height = t.scrollHeight + 'px';
      });
      t.dispatchEvent(new Event('input'));
    });
  }, 0);
}

function isFeatureEnabledSync(): boolean {
  return document.documentElement.getAttribute('data-ext-resume-ranap') === '1';
}

// ponytail: poll attribute — init.ts (ISOLATED) mungkin belum set data-ext-resume-ranap
// saat MAIN world script load karena config async. Poll max 5s lalu give up.
function waitForFeature(timeoutMs = 5000): Promise<boolean> {
  if (isFeatureEnabledSync()) return Promise.resolve(true);
  return new Promise((resolve) => {
    const t0 = Date.now();
    const iv = setInterval(() => {
      if (isFeatureEnabledSync()) {
        clearInterval(iv);
        resolve(true);
      } else if (Date.now() - t0 > timeoutMs) {
        clearInterval(iv);
        resolve(false);
      }
    }, 200);
  });
}

async function init() {
  if (!location.href.startsWith(location.origin + '/v2/m-klaim/detail-v2-refaktor')) return;
  if (!(await waitForFeature())) return;
  const loginPaths = ['/login', '/auth', '/signin', '/masuk', '/keluar', '/logout'];
  if (
    loginPaths.some((p) => location.pathname.toLowerCase().includes(p)) ||
    document.querySelectorAll('input[type="password"]').length > 0
  )
    return;
  const idVisit = new URLSearchParams(location.search).get('id_visit');
  if (!idVisit) return;
  const jenis =
    document.querySelector<HTMLInputElement>('input[name=jenis]')?.value ??
    document.querySelector<HTMLSelectElement>('select[name=jenis]')?.value ??
    '';
  if (!jenis.toUpperCase().includes('INAP')) return;
  if (document.getElementById('ext-ri-container')) return;

  overlayBtn = document.createElement('button');
  overlayBtn.id = 'ext-ri-float-btn';
  overlayBtn.textContent = 'RI';
  overlayBtn.title = 'Resume Rawat Inap';
  overlayBtn.style.cssText =
    'position:fixed;right:16px;top:calc(50% + 52px);transform:translateY(-50%);z-index:2147483645;' +
    'width:44px;height:44px;border-radius:10px;border:none;background:#059669;color:#fff;' +
    'font-size:13px;font-weight:700;cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,.2)';

  overlayBtn.onclick = async () => {
    if (overlayBtn!.disabled) return;
    overlayBtn!.disabled = true;
    try {
      // Cache HARUS sesuai id_visit — SPA navigation ke pasien lain
      // tidak reload halaman, kalau tidak akan memakai data pasien sebelumnya.
      const idSekarang = new URLSearchParams(location.search).get('id_visit');
      if (!cachedData || (idSekarang && cachedData.id_visit !== idSekarang)) {
        // Cache tanpa hidden id_visit (form legacy) tidak boleh dipakai untuk
        // pasien lain setelah navigasi SPA.
        cachedData = await fetchFormData();
      }
      if (!cachedData) {
        void confirmExt({
          title: 'Data belum termuat',
          message:
            'Form resume rawat inap gagal dimuat dari server (jaringan/server sibuk atau sesi kedaluwarsa). Klik tombol RI sekali lagi untuk mencoba ulang.',
          variant: 'danger',
          okLabel: 'OK',
          hideCancel: true,
        });
        overlayBtn!.disabled = false;
        return;
      }
      mountReactApp(cachedData);
    } catch (e) {
      console.error('[RI] error:', e);
      void confirmExt({
        title: 'Gagal',
        message: e instanceof Error ? e.message : String(e),
        variant: 'danger',
        okLabel: 'OK',
        hideCancel: true,
      });
      overlayBtn!.disabled = false;
    }
  };
  document.body.appendChild(overlayBtn);
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => init());
else init().catch((e) => console.error('[RI] init error:', e));
