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
            const jml = s.jml ? '<span class="med-jml">Jml: ' + esc(s.jml) + '</span>' : '';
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
      const jml = m.jml ? '<span class="med-jml">Jml: ' + esc(m.jml) + '</span>' : '';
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
 *
 * Mengembalikan cleanup opsional untuk melepas listener `beforeprint` dan
 * membatalkan pemasangan badge dari promise yang masih berjalan. Halaman
 * cetak umumnya sekali pakai (di-reload per dokumen), jadi pemanggil boleh
 * mengabaikan nilai kembalian ini; pemanggil yang punya lifecycle sendiri
 * (mis. start/stop fitur) wajib menyimpannya dan memanggilnya saat stop.
 */
export function wireResepPrintMarkBadge(
  page: Element,
  markIds: string[],
  anchorSelector = '.t-main',
): () => void {
  let active = true;
  void resolveFarmasiMarkLabelForPrint(markIds, { timeoutMs: 8000 }).then((label) => {
    if (!active) return;
    if (label) installFarmasiMarkPrintBadge(page, label, page.querySelector(anchorSelector));
    else removeFarmasiMarkPrintBadge(page);
  });
  const onBeforePrint = (): void => {
    const label = resolveFarmasiMarkLabelForIds(markIds);
    if (label) installFarmasiMarkPrintBadge(page, label, page.querySelector(anchorSelector));
    else removeFarmasiMarkPrintBadge(page);
  };
  window.addEventListener('beforeprint', onBeforePrint);
  return () => {
    active = false;
    window.removeEventListener('beforeprint', onBeforePrint);
  };
}

/** CSS global format resep: header + daftar obat (termasuk density compact/ultra-nya). */
export function installResepPrintFormatStyle(): void {
  const SID = 'ext-resep-print-format-style';
  const existing = document.getElementById(SID);
  if (existing) {
    // Jaga urutan: style global dipakai setelah style body halaman.
    // Specificity `.halaman *` = (0,1,0) (universal tidak menambah nilai);
    // selector base di bawah sudah ber-prefix `.halaman` (0,2,0) sehingga
    // menang tanpa bergantung urutan. Pemindahan ini tetap dipertahankan
    // untuk aturan lain yang specificity-nya sama.
    document.head.appendChild(existing);
    return;
  }
  // Prefix root cetak untuk SEMUA selector base: `.halaman` menaikkan
  // specificity di atas `.halaman *{font-size:11px!important}` dari style body
  // self-contained (bukan sekadar urutan sumber). `.page` dipertahankan karena
  // telaahResepPrint berakar `.page` dan harus tetap mendapat format header
  // yang sama; density tetap khusus `.halaman.compact/.ultra` seperti semula.
  const base = (sel: string): string => `.halaman ${sel},.page ${sel}`;
  document.head.appendChild(
    Object.assign(document.createElement('style'), {
      id: SID,
      textContent: [
        '/* Format resep farmasi global: header + daftar obat */',
        /* Header */
        base('.t-head') +
          '{display:flex;align-items:center;padding-bottom:6px;border-bottom:1.5px solid #000;margin-bottom:8px;gap:10px}',
        base('.t-logo') +
          '{width:50px;height:50px;object-fit:contain;object-position:left top;flex:none}',
        base('.t-bhead') + '{flex:1;font-size:11px;min-width:0}',
        base('.t-hname') + '{font-size:12px;font-weight:800;margin:0 0 2px;letter-spacing:-.01em}',
        base('.t-hsub') + '{line-height:1.2;font-size:10px}',
        base('.t-title') +
          '{text-align:center;font-weight:700;font-size:12px;letter-spacing:.3px;margin:2px 0 6px;text-transform:uppercase}',
        base('.t-antrian') +
          '{flex:none;text-align:right;font-size:36px!important;font-weight:800;color:#198754;letter-spacing:-.02em;font-variant-numeric:tabular-nums;line-height:1;white-space:pre-line;min-width:0;overflow-wrap:anywhere}',
        /* Daftar obat */
        base('.t-meds') + '{margin-bottom:8px;font-size:11px;min-width:0}',
        base('.med') + '{margin-bottom:6px}',
        base('.med-line') + '{font-size:11px;line-height:1.35;text-align:left}',
        base('.med-line.indent') + '{margin-left:0}',
        base('.med-no') + '{font-weight:400}',
        base('.med-name') + '{font-weight:600}',
        base('.med-jml') + '{white-space:nowrap;font-weight:600;color:#047857}',
        base('.med-aturan') + '{margin-left:0;font-size:10px;color:#374151;margin-top:1px}',
        base('.med-jadiracik') + '{margin-top:3px;padding-top:1px;font-size:11px;font-weight:700}',
        /* Density compact/ultra — header + daftar obat (specificity lebih
           tinggi dari base: .halaman.compact .t-antrian (0,3,0) > (0,2,0)) */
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

/* ---------- Biodata pasien/dokter dari halaman telaah ---------- */

/** Baris biodata: [label, nilai, class baris opsional]. */
export type ResepPrintMetaRow = [label: string, value: string, rowClass?: string];

const metaEsc = (s: unknown): string =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string,
  );

/**
 * Satu baris biodata native `.pasien .row` → [label, nilai] (null bila tak ada
 * label). Struktur: `<span>Label</span><b>:</b><span>Nilai</span>`; varian
 * `<b>Label:</b><span>Nilai</span>` (label di <b>, satu span = nilai) juga
 * didukung. Dipakai bersama fetchTelaahBiodata, parser copy/salinan, dan
 * resep asli agar ketiga jalur membaca biodata dengan cara yang sama.
 */
export function resepPrintPasienRow(row: Element): [label: string, value: string] | null {
  const spans = row.querySelectorAll('span');
  const bText = resepPrintTxt(row.querySelector('b')).replace(/:$/, '').trim();
  const first = spans.length >= 2 ? resepPrintTxt(spans[0]).replace(/:$/, '').trim() : '';
  const label = first || bText;
  if (!label) return null;
  const value = spans.length ? resepPrintTxt(spans[spans.length - 1]) : '';
  return [label, value === ':' ? '' : value];
}

/**
 * Biodata pasien/dokter dari halaman telaah (kolom .pasien > div).
 * Struktur native: <div class="row"><span>Label</span><b>:</b><span>Nilai</span></div>.
 * Bila kolom pembungkus tak ada (baris langsung di bawah .pasien), semua baris
 * dibaca sebagai satu kolom kiri — lebih baik daripada tidak terbaca sama sekali.
 */
export async function fetchTelaahBiodata(
  resepId: string,
): Promise<{ left: ResepPrintMetaRow[]; right: ResepPrintMetaRow[] } | null> {
  if (!resepId) return null;
  try {
    const resp = await fetch(
      '/inventory/print/telaah-resep-manap-new?id_resep=' + encodeURIComponent(resepId),
      { credentials: 'include', cache: 'no-store', signal: AbortSignal.timeout(8000) },
    );
    if (!resp.ok) return null;
    const doc = new DOMParser().parseFromString(await resp.text(), 'text/html');
    const left: ResepPrintMetaRow[] = [];
    const right: ResepPrintMetaRow[] = [];
    const pushRow = (target: ResepPrintMetaRow[], row: Element): void => {
      const parsed = resepPrintPasienRow(row);
      if (parsed) target.push([parsed[0], parsed[1], '']);
    };
    doc.querySelectorAll('.pasien > div').forEach((col, idx) => {
      const target = idx === 0 ? left : right;
      col.querySelectorAll('.row').forEach((row) => pushRow(target, row));
    });
    if (!left.length && !right.length) {
      doc.querySelectorAll('.pasien .row').forEach((row) => pushRow(left, row));
    }
    if (!left.length && !right.length) return null;
    return { left, right };
  } catch {
    return null;
  }
}

/**
 * Grid biodata pola telaah (2 kartu kiri|kanan). Diagnosa/SIP yang kosong atau
 * tidak ada di telaah diisi dari data halaman cetak (kanan dulu, lalu kiri).
 */
export function buildTelaahMetaGridHtml(
  left: ResepPrintMetaRow[],
  right: ResepPrintMetaRow[],
  fills: { diagnosa?: string; sip?: string } = {},
): string {
  const fill = (re: RegExp, label: string, value: string | undefined): void => {
    if (!value || value === '-') return;
    for (const rows of [right, left]) {
      const row = rows.find(([l]) => re.test(l));
      if (row) {
        if (!row[1] || row[1] === '-') row[1] = value;
        return;
      }
    }
    right.push([label, value, '']);
  };
  fill(/^diagnosa/i, 'Diagnosa', fills.diagnosa);
  fill(/^sip/i, 'SIP', fills.sip);

  const card = (rows: ResepPrintMetaRow[], side: 'left' | 'right'): string =>
    '<section class="tm-card tm-card--' +
    side +
    '"><div class="tm-col">' +
    rows
      .map(
        ([label, value]) =>
          '<div class="tm-row"><span class="tm-label">' +
          metaEsc(label) +
          ':</span><span class="tm-val">' +
          metaEsc(value) +
          '</span></div>',
      )
      .join('') +
    '</div></section>';
  return '<div class="tm-meta-grid">' + card(left, 'left') + card(right, 'right') + '</div>';
}

/** Ambil biodata telaah tanpa menahan render; grid diganti bila berhasil & masih hidup. */
export function scheduleTelaahBiodataSync(
  host: Element,
  resepId: string,
  isAlive: () => boolean,
  fills: { diagnosa?: string; sip?: string } = {},
): void {
  void fetchTelaahBiodata(resepId)
    .then((rows) => {
      if (!rows || !isAlive()) return;
      const grid = host.querySelector('.tm-meta-grid');
      if (!grid || !grid.isConnected) return;
      grid.outerHTML = buildTelaahMetaGridHtml(rows.left, rows.right, fills);
    })
    .catch(() => undefined);
}
