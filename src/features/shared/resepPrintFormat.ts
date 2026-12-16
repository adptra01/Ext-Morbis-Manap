/**
 * resepPrintFormat — format resep farmasi GLOBAL bersama.
 *
 * Cakupan global HANYA header, body isi obat (daftar obat), antrian,
 * dan mark farmasi:
 * - Header: logo | nama RS + sub-header | nomor antrian, CSS header
 *   (termasuk override density compact/ultra untuk header).
 * - Body obat: render daftar obat (tunggal & racikan) + CSS daftar
 *   obat (termasuk override density compact/ultra untuk obat).
 * - Antrian: fetch nomor antrian non-blocking ke `.t-antrian` header.
 * - Mark farmasi: label (lokal dulu, lalu pusat) + HTML badge cetak +
 *   jaring pengaman 8 dtk & `beforeprint` (resolver di
 *   `shared/farmasiPrintMark`).
 *
 * Format di modul ini adalah format resep asli yang sudah pas —
 * ditarik verbatim dari `resepAsliPrint` tanpa perubahan tampilan.
 * Calon pemakai berikutnya: telaah resep, copy resep
 * (`farmasiMarks` cabang copyPrint), dan salinan resep — adapter
 * tiap halaman cukup memetakan obat halamannya ke `ResepPrintMed`
 * lalu memakai `buildResepPrintHeader` + `buildResepMedListHtml` +
 * `installResepPrintFormatStyle` + `attachResepQueueNumber` +
 * `wireResepPrintMarkBadge`. Tabel-tabel lain di bawah header
 * (metadata, admin/lampiran/checklist/bawah) tetap milik file fitur
 * pemanggil sehingga bisa disesuaikan per halaman.
 */

import {
  farmasiMarkPrintHtml,
  installFarmasiMarkPrintBadge,
  normalizePrintIds,
  removeFarmasiMarkPrintBadge,
  resolveFarmasiMarkLabelForIds,
  resolveFarmasiMarkLabelForPrint,
} from './farmasiPrintMark.js';

/** Teks elemen ter-normalisasi (globalisasi utilitas lama per file). */
export function resepPrintTxt(el: Element | null | undefined): string {
  return (el?.textContent || '').replace(/\s+/g, ' ').trim();
}

function resepFormatEsc(s: unknown): string {
  return String(s ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string,
  );
}

/** Format nomor antrian header: "T-12" → "T-\n12" (baris kedua besar). */
export function formatResepAntrian(v: string): string {
  return v ? resepFormatEsc(v.replace(/^(.*?)(\d+)$/, '$1\n$2')) : '-';
}

export interface ResepPrintHeader {
  logoSrc: string;
  hospitalName: string;
  /** HTML sub-header yang SUDAH di-escape pemanggil (boleh berisi <br/>). '' = tanpa sub. */
  subHtml: string;
}

/** HTML header 3 kolom bersama (placeholder antrian diisi non-blocking). */
export function buildResepPrintHeader(header: ResepPrintHeader): string {
  return (
    '<header class="t-head">' +
    '<img class="t-logo" alt="Logo" src="' +
    resepFormatEsc(header.logoSrc) +
    '"/>' +
    '<div class="t-bhead">' +
    '<h1 class="t-hname">' +
    resepFormatEsc(header.hospitalName) +
    '</h1>' +
    (header.subHtml ? '<div class="t-hsub">' + header.subHtml + '</div>' : '') +
    '</div>' +
    '<div class="t-antrian">' +
    formatResepAntrian('') +
    '</div>' +
    '</header>'
  );
}

/** Nomor antrian non-blocking dari app antrian via resep_id (pola resep asli). */
export function attachResepQueueNumber(page: Element, resepId: string): void {
  if (!resepId) return;
  void (async () => {
    try {
      let base = 'http://dev.rsudkotajambi.id/rs';
      try {
        const ov = localStorage.getItem('ext-farmasi-app-base');
        if (ov && /^https?:\/\//.test(ov)) base = ov.replace(/\/+$/, '');
      } catch {
        /* noop */
      }
      const resp = await fetch(base + '/api/queue/lookup?resep_id=' + encodeURIComponent(resepId), {
        cache: 'no-store',
        credentials: 'omit',
        signal: AbortSignal.timeout(8000),
      });
      if (!resp.ok) return;
      const j = await resp.json();
      if (j?.ok && j?.found && j?.queue?.queue_number) {
        const el = page.querySelector<HTMLElement>('.t-antrian');
        if (el && el.isConnected) {
          el.textContent = j.queue.queue_number.replace(/^(.*?)(\d+)$/, '$1\n$2');
        }
      }
    } catch {
      /* noop */
    }
  })();
}

/** Satu item obat ter-normalisasi untuk render daftar obat global. */
export interface ResepPrintMed {
  no: string;
  name: string;
  jml: string;
  aturan: string;
  subMeds?: { name: string; jml: string }[];
  raw?: boolean;
}

/**
 * Render daftar obat (body) — format resep asli apa adanya:
 * racikan = bahan per baris + `.med-jadiracik` + aturan sekali;
 * tunggal = nama + ", Jml: ..." satu baris + aturan di baris bawah.
 */
export function buildResepMedListHtml(meds: ResepPrintMed[]): string {
  const esc = resepFormatEsc;
  return meds
    .map((m) => {
      if (m.subMeds && m.subMeds.length) {
        const lines = m.subMeds
          .map((s, i) => {
            const jml = s.jml ? ', Jml: ' + esc(s.jml) : '';
            return (
              '<div class="med-line' +
              (i > 0 ? ' indent' : '') +
              '">' +
              (i === 0 ? '<span class="med-no">' + esc(m.no) + '</span> ' : '') +
              '<span class="med-name">' +
              esc(s.name) +
              '</span>' +
              jml +
              '</div>'
            );
          })
          .join('');
        const jadi = m.jml ? '<div class="med-jadiracik">Jml ' + esc(m.jml) + '</div>' : '';
        const atr = m.aturan ? '<div class="med-aturan">' + esc(m.aturan) + '</div>' : '';
        return '<div class="med">' + lines + jadi + atr + '</div>';
      }
      const jml = m.jml ? ', Jml: ' + esc(m.jml) : '';
      const atr = m.aturan ? '<div class="med-aturan">' + esc(m.aturan) + '</div>' : '';
      const raw = m.raw ? ' style="font-family:monospace;font-size:10px;white-space:pre-wrap"' : '';
      return (
        '<div class="med">' +
        '<div class="med-line"' +
        raw +
        '>' +
        '<span class="med-no">' +
        esc(m.no) +
        '</span> ' +
        '<span class="med-name">' +
        esc(m.name) +
        '</span>' +
        jml +
        '</div>' +
        atr +
        '</div>'
      );
    })
    .join('');
}

/** Normalisasi kandidat id resep untuk mark farmasi (trim, buang kosong/duplikat). */
export function normalizeResepPrintIds(ids: string | readonly string[]): string[] {
  return normalizePrintIds(ids);
}

/**
 * Mulai resolver label mark farmasi sejak awal (lokal instan, lalu
 * pusat dengan timeout) — dipanggil adapter di awal `apply()` supaya
 * jaringan berjalan paralel dengan pengumpulan data cetak.
 */
export function startResepPrintMarkLabel(markIds: string[], timeoutMs = 3000): Promise<string> {
  return resolveFarmasiMarkLabelForPrint(markIds, { timeoutMs });
}

/** HTML badge mark farmasi untuk disisipkan sesudah header ('' bila tak ada mark). */
export function resepPrintMarkHtml(label: string): string {
  return farmasiMarkPrintHtml(label);
}

/**
 * Jaring pengaman badge mark farmasi: label pusat yang datang terlambat
 * tetap dipasang setelah render (kesempatan kedua 8 dtk); `beforeprint`
 * memakai pembacaan lokal sinkron agar cetak tidak menunggu jaringan.
 * Badge dipasang sebelum `anchorSelector` (default `.t-main` sesudah header).
 */
export function wireResepPrintMarkBadge(
  page: Element,
  markIds: string[],
  anchorSelector = '.t-main',
): void {
  void resolveFarmasiMarkLabelForPrint(markIds, { timeoutMs: 8000 }).then((label) => {
    if (label) installFarmasiMarkPrintBadge(page, label, page.querySelector(anchorSelector));
    else removeFarmasiMarkPrintBadge(page);
  });
  window.addEventListener('beforeprint', () => {
    const label = resolveFarmasiMarkLabelForIds(markIds);
    if (label) installFarmasiMarkPrintBadge(page, label, page.querySelector(anchorSelector));
    else removeFarmasiMarkPrintBadge(page);
  });
}

/** CSS global format resep: header + daftar obat (termasuk density compact/ultra-nya). */
export function installResepPrintFormatStyle(): void {
  const SID = 'ext-resep-print-format-style';
  if (document.getElementById(SID)) return;
  document.head.appendChild(
    Object.assign(document.createElement('style'), {
      id: SID,
      textContent: [
        '/* Format resep farmasi global: header + daftar obat */',
        /* Header */
        '.t-head{display:flex;align-items:center;padding-bottom:6px;border-bottom:1.5px solid #000;margin-bottom:8px;gap:10px}',
        '.t-logo{width:50px;height:50px;object-fit:contain;object-position:left top;flex:none}',
        '.t-bhead{flex:1;font-size:11px;min-width:0}',
        '.t-hname{font-size:12px;font-weight:800;margin:0 0 2px;letter-spacing:-.01em}',
        '.t-hsub{line-height:1.2;font-size:10px}',
        '.t-antrian{flex:none;text-align:right;font-size:36px!important;font-weight:800;color:#198754;letter-spacing:-.02em;font-variant-numeric:tabular-nums;line-height:1;white-space:pre-line;min-width:0;overflow-wrap:anywhere}',
        /* Daftar obat */
        '.t-meds{margin-bottom:8px;font-size:11px;min-width:0}',
        '.med{margin-bottom:6px}',
        '.med-line{font-size:11px;line-height:1.35;text-align:left}',
        '.med-line.indent{margin-left:0}',
        '.med-no{font-weight:400}',
        '.med-name{font-weight:600}',
        '.med-jml{white-space:nowrap;font-weight:600;color:#047857}',
        '.med-aturan{margin-left:0;font-size:10px;color:#374151;margin-top:1px}',
        '.med-jadiracik{margin-top:3px;padding-top:1px;font-size:11px;font-weight:700}',
        /* Density compact/ultra — header + daftar obat */
        '.halaman.compact .t-head{padding-bottom:4px;margin-bottom:6px;gap:8px}',
        '.halaman.compact .t-logo{width:45px;height:45px}',
        '.halaman.compact .t-hname{font-size:11px!important}',
        '.halaman.compact .t-antrian{font-size:30px!important}',
        '.halaman.compact .t-meds{margin-bottom:4px}',
        '.halaman.compact .med{margin-bottom:3px}',
        '.halaman.ultra .t-head{padding-bottom:3px;margin-bottom:4px;gap:6px}',
        '.halaman.ultra .t-logo{width:40px;height:40px}',
        '.halaman.ultra .t-hname{font-size:10px!important}',
        '.halaman.ultra .t-antrian{font-size:26px!important}',
        '.halaman.ultra .t-meds{margin-bottom:2px}',
        '.halaman.ultra .med{margin-bottom:2px}',
        '.halaman.ultra .med-line{font-size:10px!important}',
      ].join('\n'),
    }),
  );
}
