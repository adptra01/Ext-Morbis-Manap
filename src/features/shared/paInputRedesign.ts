/**
 * paInputRedesign — merapikan BODY form input-hasil PA (bukan navigasi).
 *
 * Struktur MORBIS asli:
 *   fieldset "Data Pasien" berisi label/input inline (Data Keluarga, tanggal,
 *   lokasi, Saran, ICD-O, Catatan, dst) + tabel #tblDistribusi berisi textarea
 *   hasil per spesimen.
 *
 * Redesign (mengacu prototype_redesign_input_hasil_pa_morbis.html):
 *   1. Kartu Data Pasien: strip ringkasan read-only + grid 3 kolom
 *      (Data Keluarga | Asal Rujukan & Nomor PA | Info Klinis Spesimen).
 *   2. Kartu Hasil Pemeriksaan: tabel dirapikan jadi kartu per baris.
 *   3. Kartu ICD-O, Saran & Catatan dipindah ke bawah tabel.
 *   4. Action bar bawah dibuat sticky.
 *
 * Prinsip aman: SEMUA kontrol asli (name/id/event) tetap di dalam <form>;
 * node hanya dipindahkan, tidak diganti/di-clone. Idempoten.
 */

const STYLE_ID = 'ext-pa-input-redesign-style';
const MARK_ATTR = 'data-pa-redesign';

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  return node;
}

function normLabel(text: string): string {
  return (text || '')
    .replace(/\*/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/:$/, '')
    .trim()
    .toLowerCase();
}

function isHiddenNode(node: Node): boolean {
  if (node.nodeType !== Node.ELEMENT_NODE) return false;
  const elem = node as HTMLElement;
  if (elem.tagName === 'INPUT' && (elem as HTMLInputElement).type === 'hidden') return true;
  if (elem.hasAttribute('hidden')) return true;
  if (elem.tagName === 'SCRIPT' || elem.tagName === 'STYLE') return true;
  const style = elem.getAttribute('style') || '';
  return /display\s*:\s*none/i.test(style);
}

function ensureStyle(): void {
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = `
    /* ===== Morbis PA input redesign (body form saja) ===== */
    #form_pemeriksaan.pa-redesign { margin: 0; }
    #form_pemeriksaan.pa-redesign .data-input { width: 100% !important; }

    /* --- Kartu dasar --- */
    #form_pemeriksaan.pa-redesign .pa-ext-card {
      background: #fff;
      border: 1px solid #cbd5e1;
      border-radius: 10px;
      box-shadow: 0 1px 2px rgba(15, 23, 42, .05);
      margin: 0 0 16px;
      overflow: hidden;
    }
    #form_pemeriksaan.pa-redesign .pa-ext-card-head {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 10px 14px;
      background: #f8fafc;
      border-bottom: 1px solid #e2e8f0;
    }
    #form_pemeriksaan.pa-redesign .pa-ext-card-title {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 12px;
      font-weight: 700;
      letter-spacing: .02em;
      text-transform: uppercase;
      color: #1e293b;
    }
    #form_pemeriksaan.pa-redesign .pa-ext-card-num {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 20px;
      height: 20px;
      border-radius: 4px;
      background: #1e293b;
      color: #fff;
      font-size: 11px;
      font-weight: 700;
    }
    #form_pemeriksaan.pa-redesign .pa-ext-card-sub {
      font-size: 11px;
      color: #64748b;
    }

    /* --- Fieldset Data Pasien jadi kartu --- */
    #form_pemeriksaan.pa-redesign fieldset.pa-ext-card {
      padding: 0;
    }
    #form_pemeriksaan.pa-redesign fieldset.pa-ext-card > legend {
      display: block;
      width: 100%;
      box-sizing: border-box;
      padding: 10px 14px;
      background: #f8fafc;
      border-bottom: 1px solid #e2e8f0;
      font-size: 12px;
      font-weight: 700;
      letter-spacing: .02em;
      text-transform: uppercase;
      color: #1e293b;
    }

    /* Strip ringkasan pasien */
    #form_pemeriksaan.pa-redesign .pa-ext-summary {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 12px;
      padding: 10px 14px;
      background: #f8fafc;
      border-bottom: 1px solid #e2e8f0;
    }
    @media (max-width: 900px) {
      #form_pemeriksaan.pa-redesign .pa-ext-summary { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    }
    #form_pemeriksaan.pa-redesign .pa-ext-summary .pa-ext-field label {
      display: block;
      font-size: 11px;
      font-weight: 500;
      color: #64748b;
      margin: 0 0 2px;
    }
    #form_pemeriksaan.pa-redesign .pa-ext-summary .pa-ext-field span {
      display: block;
      font-size: 12px;
      font-weight: 600;
      color: #0f172a;
      padding: 0 !important;
    }

    /* Grid 3 kolom */
    #form_pemeriksaan.pa-redesign .pa-ext-grid {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 20px;
      padding: 14px;
    }
    @media (max-width: 1100px) {
      #form_pemeriksaan.pa-redesign .pa-ext-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    }
    @media (max-width: 760px) {
      #form_pemeriksaan.pa-redesign .pa-ext-grid { grid-template-columns: minmax(0, 1fr); }
    }
    #form_pemeriksaan.pa-redesign .pa-ext-col-title {
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: .04em;
      color: #64748b;
      border-bottom: 1px solid #e2e8f0;
      padding-bottom: 4px;
      margin: 0 0 10px;
    }
    #form_pemeriksaan.pa-redesign .pa-ext-col > .pa-ext-field + .pa-ext-field {
      margin-top: 10px;
    }

    /* Field group */
    #form_pemeriksaan.pa-redesign .pa-ext-field > label {
      display: block;
      font-size: 11px;
      font-weight: 600;
      color: #334155;
      margin: 0 0 4px;
      width: auto !important;
      float: none !important;
    }
    #form_pemeriksaan.pa-redesign .pa-ext-field :is(input:not([type="checkbox"]):not([type="radio"]):not([type="hidden"]):not([type="button"]):not([type="submit"]):not([type="reset"]):not([type="file"]), textarea, select) {
      display: block;
      width: 100% !important;
      max-width: 100%;
      min-width: 0 !important;
      box-sizing: border-box;
      padding: 6px 10px;
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      background: #fff;
      color: #0f172a;
      font-size: 12px;
      line-height: 1.4;
      height: auto;
    }
    #form_pemeriksaan.pa-redesign .pa-ext-field :is(input:not([type="checkbox"]):not([type="radio"]):not([type="hidden"]):not([type="button"]):not([type="submit"]):not([type="reset"]):not([type="file"]), textarea, select):focus {
      outline: none;
      border-color: #059669;
      box-shadow: 0 0 0 3px rgba(5, 150, 105, .15);
    }
    #form_pemeriksaan.pa-redesign .pa-ext-field textarea { resize: vertical; min-height: 56px; }
    #form_pemeriksaan.pa-redesign .pa-ext-field .pa-rte-wrap { margin-top: 2px; }

    /* Sisa node tersembunyi (hidden input, div display:none) tetap di form */
    #form_pemeriksaan.pa-redesign .pa-ext-stash { display: none !important; }

    /* --- Aksi tambahan (Edit Tanggal Pengajuan dll) --- */
    #form_pemeriksaan.pa-redesign fieldset.pa-ext-card:has(+ [data-ext-lab-actions]) {
      margin-bottom: 0;
      border-bottom-left-radius: 0;
      border-bottom-right-radius: 0;
    }
    #form_pemeriksaan.pa-redesign ~ [data-ext-lab-actions],
    #form_pemeriksaan.pa-redesign [data-ext-lab-actions] {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      padding: 10px 14px;
      margin: 0 0 16px !important;
      background: #f8fafc;
      border: 1px solid #cbd5e1;
      border-top: 0;
      border-radius: 0 0 10px 10px;
    }

    /* --- Header section hasil + tabel jadi kartu --- */
    #form_pemeriksaan.pa-redesign .pa-ext-section-head {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      margin: 0 0 10px;
    }
    #form_pemeriksaan.pa-redesign .pa-ext-section-head .pa-ext-card-title { font-size: 13px; }
    #form_pemeriksaan.pa-redesign .pa-ext-count {
      padding: 2px 8px;
      border-radius: 999px;
      background: #f1f5f9;
      border: 1px solid #cbd5e1;
      color: #334155;
      font-size: 11px;
      font-weight: 600;
    }

    #form_pemeriksaan.pa-redesign #tblDistribusi {
      display: block;
      width: 100% !important;
      border-collapse: separate;
      border-spacing: 0;
      background: transparent;
    }
    #form_pemeriksaan.pa-redesign #tblDistribusi > thead { display: none; }
    #form_pemeriksaan.pa-redesign #tblDistribusi > tbody { display: block; }
    #form_pemeriksaan.pa-redesign #tblDistribusi > tbody > tr { display: block; }
    #form_pemeriksaan.pa-redesign #tblDistribusi > tbody > tr > td {
      border: 0 !important;
      background: transparent !important;
      padding: 0 !important;
    }

    /* Baris utama pemeriksaan = kepala kartu */
    #form_pemeriksaan.pa-redesign #tblDistribusi > tbody > tr.pa-ext-exam-main {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 10px 14px;
      align-items: start;
      background: #fff;
      border: 1px solid #cbd5e1;
      border-bottom: 0;
      border-radius: 10px 10px 0 0;
      margin: 0;
      padding: 12px 14px;
      text-align: left;
      box-shadow: 0 1px 2px rgba(15, 23, 42, .05);
    }
    #form_pemeriksaan.pa-redesign #tblDistribusi > tbody > tr.pa-ext-exam-main.pa-ext-exam-standalone {
      border-bottom: 1px solid #cbd5e1;
      border-radius: 10px;
      margin-bottom: 12px;
    }
    #form_pemeriksaan.pa-redesign #tblDistribusi > tbody > tr.pa-ext-exam-main > td {
      min-width: 0;
      font-weight: 400;
    }
    /* No + nama pemeriksaan rapat di kiri: nomor menempati gutter sempit,
       nama mulai tepat setelahnya (bukan di kolom 1fr berikutnya). */
    #form_pemeriksaan.pa-redesign #tblDistribusi > tbody > tr.pa-ext-exam-main > td:nth-child(1) {
      grid-area: 1 / 1 / 2 / 2;
      width: 2.4em;
      align-self: center;
      font-weight: 700;
      color: #1e293b;
      z-index: 1;
    }
    #form_pemeriksaan.pa-redesign #tblDistribusi > tbody > tr.pa-ext-exam-main > td:nth-child(2) {
      grid-area: 1 / 1 / 2 / 5;
      padding-left: 2.6em !important;
      font-weight: 700;
      color: #0f172a;
    }
    #form_pemeriksaan.pa-redesign #tblDistribusi > tbody > tr.pa-ext-exam-main::before {
      content: '';
      grid-area: 1 / 1 / 2 / 5;
      align-self: end;
      height: 0;
      margin-bottom: -6px;
      border-bottom: 1px solid #e2e8f0;
      pointer-events: none;
    }
    #form_pemeriksaan.pa-redesign #tblDistribusi > tbody > tr.pa-ext-exam-main > td:nth-child(1),
    #form_pemeriksaan.pa-redesign #tblDistribusi > tbody > tr.pa-ext-exam-main > td:nth-child(2) {
      padding-bottom: 8px !important;
    }
    #form_pemeriksaan.pa-redesign #tblDistribusi > tbody > tr.pa-ext-exam-main > td:nth-child(2) p {
      margin: 0;
      font-size: 12.5px;
      line-height: 1.35;
    }
    #form_pemeriksaan.pa-redesign #tblDistribusi > tbody > tr.pa-ext-exam-main > td:nth-child(3) { grid-area: 2 / 1 / 3 / 2; }
    #form_pemeriksaan.pa-redesign #tblDistribusi > tbody > tr.pa-ext-exam-main > td:nth-child(4) { grid-area: 2 / 2 / 3 / 3; }
    #form_pemeriksaan.pa-redesign #tblDistribusi > tbody > tr.pa-ext-exam-main > td:nth-child(5) { grid-area: 2 / 3 / 3 / 4; }
    #form_pemeriksaan.pa-redesign #tblDistribusi > tbody > tr.pa-ext-exam-main > td:nth-child(6) { grid-area: 2 / 4 / 3 / 5; }
    #form_pemeriksaan.pa-redesign #tblDistribusi > tbody > tr.pa-ext-exam-main > td:nth-child(7) {
      grid-area: 3 / 1 / 4 / 5;
      margin-top: 2px;
    }
    #form_pemeriksaan.pa-redesign #tblDistribusi > tbody > tr.pa-ext-exam-main > td:nth-child(n + 3):nth-child(-n + 7)::before {
      display: block;
      font-size: 10px;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: .04em;
      color: #64748b;
      margin-bottom: 3px;
    }
    #form_pemeriksaan.pa-redesign #tblDistribusi > tbody > tr.pa-ext-exam-main > td:nth-child(3)::before { content: 'Samakan Dengan'; }
    #form_pemeriksaan.pa-redesign #tblDistribusi > tbody > tr.pa-ext-exam-main > td:nth-child(4)::before { content: 'Dokter Tujuan'; }
    #form_pemeriksaan.pa-redesign #tblDistribusi > tbody > tr.pa-ext-exam-main > td:nth-child(5)::before { content: 'Dokter Konsul'; }
    #form_pemeriksaan.pa-redesign #tblDistribusi > tbody > tr.pa-ext-exam-main > td:nth-child(6)::before { content: 'Lokasi Jaringan'; }
    #form_pemeriksaan.pa-redesign #tblDistribusi > tbody > tr.pa-ext-exam-main > td:nth-child(7)::before { content: 'Makroskopis'; }
    #form_pemeriksaan.pa-redesign #tblDistribusi > tbody > tr.pa-ext-exam-main > td :is(input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]), select) {
      display: block;
      width: 100%;
      box-sizing: border-box;
      min-width: 0 !important;
      padding: 5px 8px;
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      font-size: 12px;
      height: auto;
    }
    #form_pemeriksaan.pa-redesign #tblDistribusi > tbody > tr.pa-ext-exam-main > td .flex {
      display: block;
    }

    /* Baris lanjutan Mikroskopik / Kesimpulan menyatu di bawah kartu */
    #form_pemeriksaan.pa-redesign #tblDistribusi > tbody > tr.pa-ext-exam-sub {
      background: #fff;
      border: 1px solid #cbd5e1;
      border-top: 0;
      border-radius: 0;
      margin: 0;
      padding: 8px 14px 4px;
      box-shadow: 0 1px 2px rgba(15, 23, 42, .05);
    }
    #form_pemeriksaan.pa-redesign #tblDistribusi > tbody > tr.pa-ext-exam-sub.pa-ext-exam-sub-last {
      border-radius: 0 0 10px 10px;
      margin-bottom: 12px;
      padding-bottom: 12px;
    }
    /* Sel pembungkus Mikroskopik/Kesimpulan: wajib block 100%, kalau tetap
       table-cell browser membuat anonymous table yang menyusut (~685px). */
    #form_pemeriksaan.pa-redesign #tblDistribusi > tbody > tr.pa-ext-exam-sub > td {
      display: block !important;
      width: 100% !important;
      max-width: none !important;
    }
    #form_pemeriksaan.pa-redesign #tblDistribusi > tbody > tr.pa-ext-exam-sub table.table-no-colour,
    #form_pemeriksaan.pa-redesign #tblDistribusi > tbody > tr.pa-ext-exam-sub table.table-no-colour > tbody {
      display: block;
      width: 100%;
    }
    #form_pemeriksaan.pa-redesign #tblDistribusi > tbody > tr.pa-ext-exam-sub table.table-no-colour > tbody > tr {
      display: block;
      border: 0 !important;
      background: transparent !important;
      margin: 0 !important;
      padding: 0 !important;
      box-shadow: none;
      border-radius: 0;
    }
    #form_pemeriksaan.pa-redesign #tblDistribusi > tbody > tr.pa-ext-exam-sub table.table-no-colour > tbody > tr > td {
      display: block;
      border: 0 !important;
      padding: 0 !important;
      width: auto !important;
      max-width: none !important;
      background: transparent !important;
    }
    #form_pemeriksaan.pa-redesign #tblDistribusi > tbody > tr.pa-ext-exam-sub table.table-no-colour > tbody > tr > td:last-child {
      width: 100% !important;
    }
    #form_pemeriksaan.pa-redesign #tblDistribusi > tbody > tr.pa-ext-exam-sub .pa-rte-wrap {
      width: 100%;
      max-width: none;
    }
    #form_pemeriksaan.pa-redesign #tblDistribusi > tbody > tr.pa-ext-exam-sub table.table-no-colour > tbody > tr > td:first-child {
      padding-top: 8px !important;
      margin-bottom: 4px;
      font-weight: 700;
      font-size: 11px;
      letter-spacing: .03em;
      text-transform: uppercase;
      color: #475569;
    }

    /* ProseMirror editor di dalam form input */
    #form_pemeriksaan.pa-redesign .pa-rte-wrap,
    #form_pemeriksaan.pa-redesign .pa-rte-content {
      width: 100% !important;
      max-width: 100% !important;
      min-width: 0 !important;
      box-sizing: border-box;
      flex: 1 1 auto;
    }
    #form_pemeriksaan.pa-redesign .pa-rte-content .ProseMirror {
      width: 100% !important;
      box-sizing: border-box;
      min-height: 90px;
    }

    /* --- Sticky action bar bawah --- */
    #form_pemeriksaan.pa-redesign + .field-group {
      position: sticky;
      bottom: 0;
      z-index: 40;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 10px;
      padding: 10px 14px;
      margin-top: 16px;
      background: rgba(255, 255, 255, .96);
      border-top: 1px solid #cbd5e1;
      box-shadow: 0 -4px 14px rgba(15, 23, 42, .08);
      backdrop-filter: blur(4px);
    }
    #form_pemeriksaan.pa-redesign + .field-group input.tombol {
      padding: 7px 16px;
      border-radius: 6px;
      border: 1px solid #cbd5e1;
      background: #fff;
      color: #334155;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      height: auto;
    }
    #form_pemeriksaan.pa-redesign + .field-group input.tombol:hover { background: #f1f5f9; }
    #form_pemeriksaan.pa-redesign + .field-group input#simpan {
      background: #059669;
      border-color: #047857;
      color: #fff;
    }
    #form_pemeriksaan.pa-redesign + .field-group input#simpan:hover { background: #047857; }
    #form_pemeriksaan.pa-redesign + .field-group input#cetak {
      background: #1e293b;
      border-color: #0f172a;
      color: #fff;
    }
    #form_pemeriksaan.pa-redesign + .field-group input#cetak:hover { background: #0f172a; }
  `;
  document.head.appendChild(style);
}

interface GroupEntry {
  node: HTMLElement;
  label: string;
}

const COLUMNS: Array<{ id: string; title: string; match: RegExp }> = [
  { id: 'keluarga', title: 'Data Keluarga', match: /^(nama|alamat) keluarga\b|^nama istri\b/ },
  {
    id: 'rujukan',
    title: 'Asal Rujukan & Nomor PA',
    match: /^(nama rs|dokter pengirim luar rs|no pa|diterima tanggal|tanggal hasil)\b/,
  },
  {
    id: 'klinis',
    title: 'Info Klinis Spesimen',
    match: /^(lokasi|cara peroleh(an)?|keterangan klinis)\b/,
  },
];

const SUMMARY_MATCH = /^(tanggal|no\.? lab|no\.? rm|nama pasien)$/;
const EXTRA_MATCH = /^(saran|icd-?o|catatan)\b/;

function makeCardHead(num: string, title: string, sub?: string): HTMLElement {
  const head = el('div', 'pa-ext-card-head');
  const titleBox = el('div', 'pa-ext-card-title');
  const badge = el('span', 'pa-ext-card-num');
  badge.textContent = num;
  const text = el('span');
  text.textContent = title;
  titleBox.append(badge, text);
  head.appendChild(titleBox);
  if (sub) {
    const subEl = el('span', 'pa-ext-card-sub');
    subEl.textContent = sub;
    head.appendChild(subEl);
  }
  return head;
}

/** Kelompokkan anak fieldset: tiap label membuka grup berisi kontrol setelahnya. */
function groupFieldsetChildren(fieldset: HTMLFieldSetElement): {
  groups: GroupEntry[];
  stash: HTMLElement;
} {
  const stash = el('div', 'pa-ext-stash');
  const groups: GroupEntry[] = [];
  let current: HTMLElement | null = null;
  const nodes = Array.from(fieldset.childNodes);
  const startGroup = (): HTMLElement => {
    const g = el('div', 'pa-ext-field');
    g.dataset.label = '';
    groups.push({ node: g, label: '' });
    return g;
  };
  for (const node of nodes) {
    if (node.nodeType === Node.ELEMENT_NODE && (node as Element).tagName === 'LEGEND') continue;
    if (node.nodeType === Node.TEXT_NODE) {
      if (!(node.textContent || '').trim()) {
        stash.appendChild(node);
      } else {
        (current ?? startGroup()).appendChild(node);
        if (!current) current = groups[groups.length - 1].node;
      }
      continue;
    }
    const elem = node.nodeType === Node.ELEMENT_NODE ? (node as HTMLElement) : null;
    if (elem && elem.tagName === 'LABEL') {
      const label = normLabel(elem.textContent || '');
      // Heading "Data Keluarga" bawaan server: tidak perlu (kartu sudah punya judul kolom).
      if (/^data keluarga$/.test(label)) {
        stash.appendChild(node);
        current = null;
        continue;
      }
      current = el('div', 'pa-ext-field');
      current.dataset.label = label;
      current.appendChild(node);
      groups.push({ node: current, label });
      continue;
    }
    // Textarea yang disembunyikan paRichEditor tetap satu unit dengan
    // wrapper editornya (jangan dipindah ke stash terpisah).
    const mountedRte = elem instanceof HTMLTextAreaElement && elem.dataset.extRteMounted === '1';
    if (!elem || elem.tagName === 'BR' || (!mountedRte && isHiddenNode(elem))) {
      stash.appendChild(node);
      continue;
    }
    // Elemen terlihat tanpa label pembuka: buat grup bebas agar kontrol
    // (mis. <div class="form-group">) tidak terkubur di stash hidden.
    if (current) current.appendChild(node);
    else {
      startGroup().appendChild(node);
    }
  }
  fieldset.appendChild(stash);
  return { groups, stash };
}

function buildPatientCard(fieldset: HTMLFieldSetElement, groups: GroupEntry[]): void {
  fieldset.classList.add('pa-ext-card', 'pa-ext-card-pasien');

  const summary = el('div', 'pa-ext-summary');
  const grid = el('div', 'pa-ext-grid');
  const cols = new Map<string, HTMLElement>();
  for (const col of COLUMNS) {
    const box = el('div', 'pa-ext-col');
    const title = el('h3', 'pa-ext-col-title');
    title.textContent = col.title;
    box.appendChild(title);
    grid.appendChild(box);
    cols.set(col.id, box);
  }

  for (const g of groups) {
    if (SUMMARY_MATCH.test(g.label)) {
      summary.appendChild(g.node);
      continue;
    }
    const col = COLUMNS.find((c) => c.match.test(g.label));
    (cols.get(col ? col.id : 'klinis') as HTMLElement).appendChild(g.node);
  }

  fieldset.insertBefore(summary, fieldset.querySelector('.pa-ext-stash'));
  fieldset.insertBefore(grid, fieldset.querySelector('.pa-ext-stash'));
}

function buildExtraCard(form: HTMLFormElement, groups: GroupEntry[]): void {
  if (document.getElementById('pa-ext-section-tambahan')) return;
  const extras = groups.filter((g) => EXTRA_MATCH.test(g.label));
  if (!extras.length) return;
  const card = el('section', 'pa-ext-card pa-ext-card-tambahan');
  card.id = 'pa-ext-section-tambahan';
  card.appendChild(makeCardHead('3', 'ICD-O, Saran & Catatan'));
  const body = el('div', 'pa-ext-grid');
  const icd = el('div');
  icd.style.gridColumn = '1 / -1';
  const twoCol = el('div');
  twoCol.style.display = 'grid';
  twoCol.style.gridTemplateColumns = 'repeat(2, minmax(0, 1fr))';
  twoCol.style.gap = '16px';
  twoCol.style.gridColumn = '1 / -1';
  for (const g of extras) {
    if (/^icd-?o$/.test(g.label)) icd.appendChild(g.node);
    else twoCol.appendChild(g.node);
  }
  body.append(icd, twoCol);
  card.appendChild(body);
  const dataList =
    form.querySelector('#tblDistribusi')?.closest('.data-list') || form.querySelector('.data-list');
  const host = dataList && form.contains(dataList) ? dataList : null;
  if (host?.parentElement) host.parentElement.insertBefore(card, host.nextSibling);
  else form.appendChild(card);
}

function tagResultRows(form: HTMLFormElement): HTMLElement[] {
  const table = form.querySelector('#tblDistribusi');
  if (!table) return [];
  const rows = Array.from(table.querySelectorAll<HTMLElement>(':scope > tbody > tr'));
  rows.forEach((tr) =>
    tr.classList.remove(
      'pa-ext-exam-main',
      'pa-ext-exam-sub',
      'pa-ext-exam-sub-last',
      'pa-ext-exam-standalone',
    ),
  );
  const headerLabels = Array.from(table.querySelectorAll(':scope > thead th')).map((th) =>
    (th.textContent || '').trim(),
  );
  const fallbackLabels = [
    'No',
    'Nama Pemeriksaan',
    'Samakan Dengan',
    'Dokter Tujuan',
    'Dokter Konsul',
    'Lokasi Jaringan',
    'Makroskopis',
  ];
  const cellLabels = headerLabels.length ? headerLabels : fallbackLabels;
  const mains: HTMLElement[] = [];
  let main: HTMLElement | null = null;
  let subs: HTMLElement[] = [];
  const closeGroup = (): void => {
    if (!main) return;
    if (subs.length) subs[subs.length - 1].classList.add('pa-ext-exam-sub-last');
    else main.classList.add('pa-ext-exam-standalone');
    main = null;
  };
  for (const tr of rows) {
    const spanTd = tr.querySelector(':scope > td[colspan]');
    // Hanya baris satu-sel dengan colspan > 1 yang dianggap baris lanjutan.
    const isSub =
      tr.children.length === 1 &&
      !!spanTd &&
      (parseInt(spanTd.getAttribute('colspan') || '1', 10) || 1) > 1;
    if (isSub) {
      tr.classList.add('pa-ext-exam-sub');
      if (main) subs.push(tr);
    } else {
      closeGroup();
      main = tr;
      subs = [];
      tr.classList.add('pa-ext-exam-main');
      Array.from(tr.children).forEach((cell, ci) => {
        const label = cellLabels[ci];
        if (!label) return;
        cell.querySelectorAll('input, select, textarea').forEach((ctrl) => {
          if (!ctrl.getAttribute('aria-label')) ctrl.setAttribute('aria-label', label);
        });
      });
      mains.push(tr);
    }
  }
  closeGroup();
  return mains;
}

function buildResultsHead(form: HTMLFormElement, mains: HTMLElement[]): void {
  const table = form.querySelector('#tblDistribusi');
  if (!table) return;
  const head = el('div', 'pa-ext-section-head');
  const title = el('div', 'pa-ext-card-title');
  const badge = el('span', 'pa-ext-card-num');
  badge.textContent = '2';
  const text = el('span');
  text.textContent = 'Hasil Pemeriksaan Patologi Anatomi';
  title.append(badge, text);
  const count = el('span', 'pa-ext-count');
  count.textContent = `${mains.length} Pemeriksaan`;
  head.append(title, count);
  const scroller = table.closest<HTMLElement>('div[style*="overflow"]');
  if (scroller && form.contains(scroller)) scroller.style.overflow = 'visible';
  const host = table.closest('.data-list') || table;
  if (form.contains(host) && host.parentElement) host.before(head);
  else table.before(head);
}

/** Segarkan penandaan baris + hitungan (aman dipanggil berulang). */
function refreshResultsSection(form: HTMLFormElement): void {
  const mains = tagResultRows(form);
  const existing = form.querySelector('.pa-ext-section-head');
  if (existing) {
    const count = existing.querySelector('.pa-ext-count');
    if (count) count.textContent = `${mains.length} Pemeriksaan`;
    return;
  }
  buildResultsHead(form, mains);
}

/** Entry point: panggil berulang aman (idempoten). */
export function applyPaInputRedesign(): void {
  if (!document.documentElement.getAttribute('data-ext-lab-history')) return;
  const form = document.querySelector<HTMLFormElement>('#form_pemeriksaan');
  if (!form) return;
  ensureStyle();

  if (form.getAttribute(MARK_ATTR) !== '1') {
    try {
      const fieldsets = Array.from(form.querySelectorAll('fieldset'));
      const byLegend = fieldsets.filter((fs) =>
        /Data Pasien/i.test(fs.querySelector(':scope > legend')?.textContent || ''),
      );
      const candidates = byLegend.length
        ? byLegend
        : fieldsets.filter((fs) => /Data Pasien/i.test(fs.textContent || ''));
      // Fieldset terdalam (hindari fieldset luar yang membungkus semuanya).
      const fieldset = candidates.pop();
      if (fieldset && !fieldset.querySelector('.pa-ext-summary')) {
        const { groups } = groupFieldsetChildren(fieldset);
        buildPatientCard(fieldset, groups);
        buildExtraCard(form, groups);
      }
      form.setAttribute(MARK_ATTR, '1');
      form.classList.add('pa-redesign');
    } catch (err) {
      // MARK belum dipasang: percobaan berikutnya boleh mengulang.
      window.console.warn('[paInputRedesign] gagal menerapkan redesign', err);
      return;
    }
  }
  // Bagian hasil selalu disegarkan (baris bisa berubah dari server/AJAX).
  refreshResultsSection(form);
}
