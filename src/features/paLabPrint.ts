import { whenFeatureEnabled } from './shared/featureGate.js';
import { neutralizeToUpper, FREE_TEXT_CSS } from './shared/freeText.js';
import {
  loadTypo,
  saveTypo,
  resetTypo,
  applyTypoVars,
  resolveTypo,
  TYPO_GROUPS,
  type PaTypo,
} from './shared/paTypo.js';
import {
  normalizeBlockIndent,
  normalizeCombinedDashItems,
  normalizeGluedListMarker,
  inlineDashAlignPrefix,
  parseIndentedListLine,
  shouldRestoreInitialRomanMarker,
  splitListMarker,
} from './shared/paList.js';
import { decodePaEntities } from './shared/paEntities.js';
import { applyInlineMarkdown } from './shared/paInline.js';
import { mountPaRichEditors } from './shared/paRichEditor.js';
whenFeatureEnabled('paLabPrint', function () {
  'use strict';

  /** Buang elemen/atribut berbahaya dari HTML rich sebelum masuk dokumen.
   *  Textarea PA bisa berisi HTML lama atau hasil tempel; handler inline
   *  (onerror/onload) akan tereksekusi begitu HTML masuk dokumen hidup. */
  function sanitizeRichHtml(html: string): string {
    const tpl = document.createElement('template');
    tpl.innerHTML = String(html ?? '');
    tpl.content
      .querySelectorAll('script,iframe,object,embed,link,meta,base,form')
      .forEach((n) => n.remove());
    tpl.content.querySelectorAll('*').forEach((el) => {
      for (const a of Array.from(el.attributes)) {
        if (/^on/i.test(a.name)) el.removeAttribute(a.name);
        else if (/^(href|src|action|xlink:href)$/i.test(a.name) && /^\s*javascript:/i.test(a.value))
          el.removeAttribute(a.name);
      }
    });
    return tpl.innerHTML;
  }

  // Free text (gabung di fitur ini): netralkan pemaksa besar-kecil huruf
  // MORBIS `toUpper(this)` (keypress/blur di ~31 field input-hasil-pa)
  // agar ejaan bebas (Sp.OG(K), pH, …) tersimpan apa adanya. Berjalan di
  // SEMUA halaman bundle ini dimuat (input + cetak); logic cetak +
  // tipografi di bawah hanya jalan di halaman print (gate isPrintPage).
  function freeTextNow(): void {
    try {
      neutralizeToUpper(window as unknown as { toUpper?: unknown });
    } catch {
      /* abaikan */
    }
    try {
      if (document.head && !document.getElementById('ext-free-text-style')) {
        const s = document.createElement('style');
        s.id = 'ext-free-text-style';
        s.textContent = FREE_TEXT_CSS;
        document.head.appendChild(s);
      }
    } catch {
      /* head belum ada — dicoba lagi oleh interval */
    }
  }
  freeTextNow();
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', freeTextNow);
  }
  // Penjaga murah: timpa ulang bila halaman mendefinisikan ulang toUpper.
  window.setInterval(freeTextNow, 3000);

  // Tipografi + rebuild cetak HANYA di halaman print. PENTING: bundle ini
  // juga dimuat di halaman input (untuk freeText di atas) — tanpa gate
  // ini apply() akan me-rebuild body form input (merusak halaman)!
  const isPrintPage = window.location.pathname.includes('/laboratorium/print/');

  // Aktifkan Tiptap editor di halaman input (bukan cetak print)
  if (!isPrintPage) {
    if (window.location.pathname.includes('/laboratorium/input-hasil/')) {
      const startRte = () => mountPaRichEditors();
      if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', startRte);
      } else {
        startRte();
      }
      const rteTimer = window.setInterval(startRte, 2000);
      window.addEventListener('pagehide', (e) => {
        if (!e.persisted) window.clearInterval(rteTimer);
      });
    }
    return;
  }

  /**
   * paLabPrint.ts — Redesign halaman cetak Laporan Hasil Pemeriksaan
   * Patologi Anatomik (PA) agar SAMA PERSIS dengan format prioritas
   * "hasil_cetak_sama_v2" (A4 card putih, Roboto 9pt, kop flex, info
   * pasien grid 2 kolom, section underline, TTD kanan 300px).
   *
   * Pola cetak resep: EKSTRAK data dari DOM asli → REBUILD body
   * memakai struktur/class prioritas → inject CSS prioritas VERBATIM.
   * Karena struktur DOM = struktur prioritas, styling dijamin identik.
   *
   * Pemetaan DOM asli → prioritas:
   *   #logo img + 3×h1.kop-atas + teks alamat → .head-cetak/.kop-text/.kop-alamat
   *   .head-cetak-instansi                    → judul (teks sama)
   *   .table-outer (6 baris × label:val|label:val) → 12× .info-item
   *   .contentlab td (seluruh isi, multi-p/bare-text) → .section-judul + .section-isi
   *   2 tabel signature (terima kasih/tgl/QR/nama/NIP) → .ttd-box
   *   #SCETAK(input onclick=cetak()) + a export word → .btn-print + .btn-back
   *
   * Dijaga: <script> asli di-body di-re-append (cetak() harus hidup),
   * id #SCETAK dipertahankan (cetak() mengaksesnya), href export word asli.
   * <style>/<link> asli di-head dibuang agar tidak melawan CSS prioritas.
   *
   * Gate: atribut data-ext-pa-print di <html> di-set init.js (world
   * ISOLATED) dari config fitur 'paLabPrint'. Content script ini world:MAIN
   * (tanpa chrome.*), jadi polling atribut.
   */
  async function apply() {
    const PAGE_GUARD = 'ext-pa-print-proc';
    if (document.documentElement.getAttribute(PAGE_GUARD)) return;
    document.documentElement.setAttribute(PAGE_GUARD, '1'); // kunci awal (ada fetch async)

    // Tipografi dinamis 5 grup (kop/pasien/judul/isi/ttd): muat simpanan,
    // terapkan sebagai CSS variable (live + cetak sama/WYSIWYG).
    const typoStore = (): Storage | null => {
      try {
        return window.localStorage ?? null;
      } catch {
        return null;
      }
    };
    let typo: PaTypo = loadTypo(typoStore());
    const applyTypo = (): void => {
      try {
        applyTypoVars(document.documentElement.style, typo);
      } catch {
        /* abaikan */
      }
    };
    applyTypo();

    const txt = (el: Element | null | undefined): string => cleanPhpNoise(el?.textContent || '');

    // Server kadang membocorkan PHP notice/warning ke HTML cetak, mis.
    // "Notice: Undefined index: ID_DETAIL_BILING in .../table-manap.php
    //  on line 202". Sampah ini harus dibuang saat ekstraksi agar tidak
    // tercetak maupun ter-export ke Word. Pola dibatasi ke signature
    // PHP (keyword + "Undefined …"/".php on line N") agar teks medis
    // asli tidak tersentuh.
    function stripTags(s: string): string {
      return s.replace(/<[^>]+>/g, ' ');
    }

    // Normalisasi nama RS di titik ekstraksi (kop, info pasien, export
    // Word):
    //   1) gelar salah "KH." (Kiai Haji; default server saat field
    //      "RS Luar" kosong) → "H." (Haji): "RSUD KH. Abdul Manap"
    //      → "RSUD H. Abdul Manap".
    //   2) spasi setelah gelar: "H.ABDUL MANAP" (bentuk kop server
    //      tanpa spasi) → "H. ABDUL MANAP".
    // Pola dibatasi: gelar (KH/H) yang langsung diikuti "Abdul Manap"
    // (nama RS ini) — teks medis lain tidak tersentuh.
    function fixRsName(s: string): string {
      return s.replace(/\b(?:KH\.?|H\.)\s*(?=ABDUL\s+MANAP)/gi, 'H. ');
    }

    function cleanPhpNoise(s: string): string {
      const cleaned = fixRsName(s)
        .replace(
          /\b(?:Notice|Warning|Fatal error|Parse error|Deprecated)\s*:[\s\S]*?\.php\s*on\s*line\s*\d+/gi,
          ' ',
        )
        .replace(/\b(?:Notice|Warning)\s*:\s*Undefined\s+(?:index|variable)\s*:.*$/gi, ' ');
      // 2 pass: server bisa meng-encode entity dua kali (&amp;lt; → &lt; → <),
      // termasuk simbol input form (&amp;plusmn; → &plusmn; → ±).
      return decodePaEntities(decodePaEntities(cleaned)).replace(/\s+/g, ' ').trim();
    }

    // Section yang diproses sebagai rich/source HTML (untuk split marker & override input).
    const RICH_SECTIONS = ['makroskopik', 'mikroskopik', 'kesimpulan', 'catatan', 'saran'];
    // Section yang dirender langsung sebagai rawHtml rich; Makro/Mikro/Kesimpulan
    // memakai parser daftar terstruktur agar hanging indent seragam.
    const RAW_HTML_SECTIONS = ['catatan', 'saran'];

    function decodeEscapedRichTags(html: string): string {
      let out = html;
      for (let pass = 0; pass < 2; pass++) {
        out = out.replace(
          /&lt;(\/?(?:p|div|br|ol|ul|li|b|strong|i|em|u|span|blockquote|font)\b[^&]*?)&gt;/gi,
          '<$1>',
        );
      }
      return out;
    }

    /**
     * Normalisasi fragmen HTML rich editor:
     * - decode entitas tag rich yang terkirim sebagai teks,
     * - buang notice/warning PHP,
     * - ubah newline mentah (\n/\n\n, termasuk dekat tag) menjadi <br>/spacer,
     * - buang font-family/font-size/line-height copy-paste (tetap ikut ⚙️ Gaya),
     * - ubah blok kosong & trailing <br> menjadi .rich-blank-line.
     */
    function upgradeRomanParagraphsToOl(root: HTMLElement): void {
      const blocks = Array.from(root.children).filter((el) =>
        ['P', 'DIV'].includes(el.tagName),
      ) as HTMLElement[];

      let currentOl: HTMLOListElement | null = null;

      for (const block of blocks) {
        if (block.closest('li')) {
          currentOl = null;
          continue;
        }
        const rawText = (block.textContent || '').replace(/\u00a0/g, ' ').trimStart();
        const m = rawText.match(/^([IVXLC]+)\.\s+/);

        const isRomanItem = m !== null && (m[1] === 'I' || currentOl !== null);

        if (!isRomanItem) {
          currentOl = null;
          continue;
        }

        const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
        while (walker.nextNode()) {
          const textNode = walker.currentNode as Text;
          if (!(textNode.nodeValue || '').trim()) continue;
          textNode.nodeValue = (textNode.nodeValue || '').replace(/^\s*[IVXLC]+\.\s+/, '');
          break;
        }

        if (!currentOl) {
          currentOl = document.createElement('ol');
          currentOl.className = 'rich-roman';
          block.before(currentOl);
        }

        const li = document.createElement('li');
        li.innerHTML = block.innerHTML.trim();
        currentOl.appendChild(li);
        block.remove();
      }
    }

    function normalizeRichFragment(html: string): string {
      let out = decodeEscapedRichTags(fixRsName(html))
        .replace(
          /\b(?:Notice|Warning|Fatal error|Parse error|Deprecated)\s*:[\s\S]*?\.php\s*on\s*line\s*\d+/gi,
          '',
        )
        .replace(/\b(?:Notice|Warning)\s*:\s*Undefined\s+(?:index|variable)\s*:[^<\n]*/gi, '')
        .replace(/\r\n?/g, '\n');

      // 1. Konversi newline mentah: \n\n -> br + spacer, lalu \n sisanya -> br.
      out = out
        .replace(
          /\n{2,}/g,
          (match) =>
            '<br>' + '<span class="rich-blank-line">&nbsp;</span>'.repeat(match.length - 1),
        )
        .replace(/(<\/(?:p|div|li|ol|ul|blockquote)>|<(?:ol|ul)>)\n/gi, '$1')
        .replace(/\n(<(?:p|div|li|ol|ul|blockquote)\b|<\/(?:ol|ul)>)/gi, '$1')
        .replace(/\n/g, '<br>');

      const wrap = document.createElement('div');
      wrap.innerHTML = sanitizeRichHtml(out);

      // 2. Bersihkan font bawaan copy-paste agar tetap ikut ⚙️ Gaya.
      wrap.querySelectorAll<HTMLElement>('[style]').forEach((el) => {
        el.style.removeProperty('font-family');
        el.style.removeProperty('font-size');
        el.style.removeProperty('line-height');
        if (!el.getAttribute('style')?.trim()) el.removeAttribute('style');
      });
      wrap.querySelectorAll('font').forEach((f) => {
        f.removeAttribute('face');
        f.removeAttribute('size');
      });

      // 3. Tangani blok kosong dan <br> di akhir <p>, <div>, maupun <li>.
      wrap.querySelectorAll('p, div, li').forEach((block) => {
        if (block.classList.contains('rich-blank-line')) return;

        if (block.tagName !== 'LI' && !block.closest('li')) {
          const text = (block.textContent || '').replace(/\u00a0/g, '').trim();
          const hasMedia = block.querySelector('img, table, hr');
          if (!text && !hasMedia) {
            const spacer = document.createElement('div');
            spacer.className = 'rich-blank-line';
            spacer.innerHTML = '&nbsp;';
            block.replaceWith(spacer);
            return;
          }
        }

        let trailingBrs = 0;
        while (block.lastChild) {
          const last = block.lastChild;
          if (last.nodeType === Node.TEXT_NODE && !(last.nodeValue || '').trim()) {
            last.remove();
            continue;
          }
          if (last.nodeName === 'BR') {
            trailingBrs++;
            last.remove();
            continue;
          }
          break;
        }
        for (let k = 0; k < trailingBrs; k++) {
          const spacer = document.createElement('div');
          spacer.className = 'rich-blank-line';
          spacer.innerHTML = '&nbsp;';
          block.after(spacer);
        }
      });

      // 4. <br><br> beruntun di tengah paragraf/item daftar.
      upgradeRomanParagraphsToOl(wrap);

      return wrap.innerHTML
        .replace(/(?:<br\s*\/?>\s*){2,}/gi, (match) => {
          const count = (match.match(/<br/gi) || []).length;
          return '<br>' + '<span class="rich-blank-line">&nbsp;</span>'.repeat(count - 1);
        })
        .trim();
    }

    /** Buang label "CATATAN:" / "SARAN:" di awal fragmen (termasuk <br> sesudahnya). */
    function stripLeadingSectionLabel(node: Node, labelRe: RegExp): void {
      const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
      let firstText: Text | null = null;
      while (walker.nextNode()) {
        const t = walker.currentNode as Text;
        if ((t.nodeValue || '').trim()) {
          firstText = t;
          break;
        }
      }
      if (!firstText || !firstText.nodeValue) return;
      firstText.nodeValue = firstText.nodeValue.replace(labelRe, '');
      if (!firstText.nodeValue.trim()) {
        const parent = firstText.parentElement;
        firstText.remove();
        if (
          parent &&
          parent !== node &&
          !(parent.textContent || '').trim() &&
          !parent.querySelector('img')
        ) {
          parent.remove();
        }
      }
      // Hapus <br> tepat setelah label (mis. "<p><b>CATATAN:</b><br>Isi...</p>").
      if (node instanceof Element) {
        while (node.firstChild?.nodeName === 'BR') node.firstChild.remove();
      }
    }

    /**
     * Pisahkan HTML rich section menjadi bucket per section: isi utama,
     * Catatan, Saran, dan ICD-O. CATATAN/SARAN yang dirender server di dalam
     * <td> KESIMPULAN ikut dipindahkan ke section virtualnya masing-masing.
     */
    function splitRichHtmlByMarkers(html: string, baseTitle: string): Record<string, string> {
      const wrap = document.createElement('div');
      wrap.innerHTML = sanitizeRichHtml(html);

      const baseKey = normTitle(baseTitle);
      const buckets: Record<string, HTMLElement> = {
        [baseKey]: document.createElement('div'),
      };
      let curKey = baseKey;

      Array.from(wrap.childNodes).forEach((node) => {
        const text = (node.textContent || '').trim();
        const markerText = text.replace(/^\*+/, '').replace(/\*+$/, '').trim();
        if (/^catatan\s*:/i.test(markerText)) {
          curKey = 'catatan';
          buckets[curKey] ??= document.createElement('div');
          const clone = node.cloneNode(true);
          stripLeadingSectionLabel(clone, /^\s*\*{0,2}\s*catatan\s*:?\s*\*{0,2}\s*:?\s*/i);
          if (
            (clone.textContent || '').trim() ||
            (clone instanceof Element && !!clone.querySelector('img, br'))
          ) {
            buckets[curKey].appendChild(clone);
          }
          return;
        }
        if (/^saran\s*:/i.test(markerText)) {
          curKey = 'saran';
          buckets[curKey] ??= document.createElement('div');
          const clone = node.cloneNode(true);
          stripLeadingSectionLabel(clone, /^\s*\*{0,2}\s*saran\s*:?\s*\*{0,2}\s*:?\s*/i);
          if (
            (clone.textContent || '').trim() ||
            (clone instanceof Element && !!clone.querySelector('img, br'))
          ) {
            buckets[curKey].appendChild(clone);
          }
          return;
        }
        if (/^icd[\s-]*[o0]\b\s*:/i.test(text)) {
          // ICD-O ditangani section virtual (bare) dari pemrosesan items.
          curKey = 'icdo';
          return;
        }
        if (curKey !== 'icdo') buckets[curKey].appendChild(node.cloneNode(true));
      });

      const result: Record<string, string> = {};
      for (const [k, el] of Object.entries(buckets)) {
        result[k] = normalizeRichFragment(el.innerHTML);
      }
      return result;
    }

    function esc(s: unknown): string {
      return String(s ?? '').replace(
        /[&<>"']/g,
        (c) =>
          ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string,
      );
    }

    /** --- EKSTRAKSI --- */
    // Kop: logo + 3 baris nama instansi + baris alamat (setelah h1 terakhir).
    const logoSrc =
      document.querySelector('#logo img')?.getAttribute('src') ||
      '/assets/images/logo/Kota Jambi.png';
    const kopLines: string[] = Array.from(document.querySelectorAll('h1.kop-atas'))
      .map((h) => txt(h))
      .filter(Boolean);
    while (kopLines.length < 3) kopLines.push('');
    let addrLines: string[] = [];
    const headLogo = document.querySelector('#head-cetak-logo center, #head-cetak-logo');
    if (headLogo) {
      const tmp = document.createElement('div');
      tmp.innerHTML = headLogo.innerHTML;
      tmp.querySelectorAll('h1').forEach((h) => h.remove());
      addrLines = (tmp.innerHTML || '')
        .split(/<br\s*\/?>/gi)
        .map((l) => tmp.textContent && l.replace(/<[^>]+>/g, '').trim())
        .map((l) => String(l || '').trim())
        .filter(Boolean);
    }

    // Alamat → 2 baris format prototype:
    //   "Alamat: <jalan>, Telp: <t>, Fax: <f>"
    //   "Email: <e>, Website: <w>"
    const addrText = addrLines.join(' ');
    // Nilai telp/fax = karakter nomor saja (digit, spasi, kurung, titik,
    // plus, strip) — JANGAN [^,;]+ karena melahap "Website : https://…"
    // saat pemisahnya spasi (baris digabung), bikin Website dobel.
    const pickPhone = (label: string): string => {
      const m = addrText.match(new RegExp(label + '\\s*:([\\d\\s().+-]+)', 'i'));
      return m ? m[1].trim() : '';
    };
    const telp = pickPhone('telp');
    const fax = pickPhone('fax');
    const email = (addrText.match(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/) || [''])[0];
    const website = (addrText.match(/https?:\/\/[^\s;,]+/) || [''])[0];
    let street = addrText
      .replace(/telp\s*:[\d\s().+-]+/gi, '')
      .replace(/fax\s*:[\d\s().+-]+/gi, '')
      .replace(/website\s*:?/gi, '')
      .replace(/email\s*:?/gi, '');
    if (email) street = street.split(email).join('');
    if (website) street = street.split(website).join('');
    // Rapikan sisa separator TANPA membuang koma jalan ("A, B" tetap).
    street = street
      .split(/[;]+/)
      .map((s) => s.replace(/\s+/g, ' ').trim())
      .filter(Boolean)
      .join(', ')
      .replace(/,\s*,+/g, ',')
      .replace(/^[,;\s]+|[,;\s]+$/g, '');
    const addrLine1 = ['Alamat: ' + street, telp ? 'Telp: ' + telp : '', fax ? 'Fax: ' + fax : '']
      .filter(Boolean)
      .join(', ');
    const addrLine2 = [email ? 'Email: ' + email : '', website ? 'Website: ' + website : '']
      .filter(Boolean)
      .join(', ');
    addrLines = [addrLine1, addrLine2].filter(Boolean);

    // Judul laporan.
    const judul =
      txt(document.querySelector('.head-cetak-instansi')) || 'LAPORAN HASIL PEMERIKSAAN';

    // Info pasien: tiap <tr> = (label:val | label:val) → urutan prioritas.
    const infoItems: Array<[string, string]> = [];
    document.querySelectorAll('.table-outer tr').forEach((tr) => {
      const tds = tr.querySelectorAll('td');
      if (tds.length >= 6) {
        const l1 = txt(tds[0]);
        const v1 = txt(tds[2]);
        const l2 = txt(tds[3]);
        const v2 = txt(tds[5]);
        if (l1) infoItems.push([l1, v1]);
        if (l2) infoItems.push([l2, v2]);
      }
    });

    // Hasil: tiap <td> contentlab = 1 section. Ambil SELURUH isi <td>
    // (buang div section-title). Run 2+ break berurutan (<br>/<br>/newline,
    // mis. baris kosong antar "I. …" dan "II. …" di textarea) = PARAGRAF
    // baru (gap ekstra); break tunggal = pemisah item biasa.
    // Hanya ambil <p> pertama = ICD-O/SARAN hilang — jangan diulangi.
    //
    // Urutan cetak baku (id=154696 dst. punya field "Catatan" baru):
    //   Makroskopik → Mikroskopik → Kesimpulan → ICD-O → Catatan → Saran.
    // Judul dinormalisasi (lower + alnum saja, 0→O) agar "ICD-0"/"ICD-O"/
    // "ICD - O :" dianggap sama. Section tak dikenal tetap di akhir
    // dengan urutan relatif aslinya.
    const ORDER = ['makroskopik', 'mikroskopik', 'kesimpulan', 'icdo', 'catatan', 'saran'];
    const normTitle = (t: string): string =>
      t
        .toLowerCase()
        .replace(/0/g, 'o')
        .replace(/[^a-z]/g, '');
    const sections: Array<{
      title: string;
      items: string[];
      para: number[];
      bare?: boolean;
      rawHtml?: string;
      /** Bucket HTML rich per section (isi utama, catatan, saran, icdo). */
      _extraRich?: Record<string, string>;
    }> = [];
    document.querySelectorAll('.contentlab td').forEach((td) => {
      // Judul = .section-title bila ada. Server baru kadang merender
      // heading tanpa class itu (mis. <p><b>Catatan:</b></p>) — fallback:
      // cocokkan teks heading/baris pertama ke nama section yang dikenal.
      let title = '';
      let hasSt = false;
      const st = td.querySelector('.section-title');
      if (st) {
        title = txt(st);
        hasSt = true;
      } else {
        const head = (t: string): string => t.split(':')[0].trim();
        for (const el of Array.from(td.children).slice(0, 3)) {
          const t = txt(el);
          if (t && t.length <= 24 && ORDER.includes(normTitle(head(t)))) {
            title = head(t);
            break;
          }
        }
        if (!title) {
          const firstLine =
            (td.textContent || '')
              .split('\n')
              .map((l) => l.trim())
              .find(Boolean) || '';
          if (firstLine && ORDER.includes(normTitle(head(firstLine)))) title = head(firstLine);
        }
        if (!title) return;
      }
      const tmp = document.createElement('div');
      tmp.innerHTML = td.innerHTML;
      tmp.querySelector('.section-title')?.remove();
      const paras: string[][] = tmp.innerHTML
        .replace(/\r\n?/g, '\n')
        // Paragraf kosong rich editor -> pemisah paragraf (baris kosong).
        .replace(/<(?:p|div)[^>]*>\s*(?:<br\s*\/?>|&nbsp;|&#160;|\s)*<\/(?:p|div)>/gi, '\u2028')
        .replace(/<\/(?:p|div|li|h[1-6]|tr|blockquote)\s*>/gi, '\n')
        .replace(/<(?:p|div|li|h[1-6]|tr|blockquote)[^>]*>/gi, '')
        .replace(/<br\s*\/?>[ \t]*\n?/gi, '\n')
        .replace(/\n(?:[ \t]*\n)+/g, '\u2028')
        .split('\u2028')
        .map((block) => {
          const entries = block
            .split(/\n/)
            .map((l) => {
              const line = l
                .replace(/\t/g, '  ')
                .replace(/<(b|strong)\b[^>]*>/gi, '*')
                .replace(/<\/(b|strong)>/gi, '*')
                .replace(/<(i|em)\b[^>]*>/gi, '_')
                .replace(/<\/(i|em)>/gi, '_')
                .replace(/<u\b[^>]*>/gi, '__')
                .replace(/<\/u>/gi, '__')
                .replace(/&nbsp;/gi, ' ')
                .replace(/&#160;/gi, ' ')
                .replace(/<[^>]+>/g, ' ');
              const leading = line.match(/^( +)/)?.[1].length ?? 0;
              // Bersihkan sisa marker tidak berpasangan dari rich editor.
              let cleaned = cleanPhpNoise(line.trimStart());
              /* eslint-disable no-control-regex */
              cleaned = cleaned
                .replace(/\\\*/g, '\u0000X')
                .replace(/\\_/g, '\u0000Y')
                .replace(/\*\*(.+?)\*\*/g, '\u0000S$1\u0000S')
                .replace(/(?<!\*)\*(?!\s)([^*\n]+?)(?<!\s)\*(?!\*)/g, '\u0000B$1\u0000B')
                .replace(/\*/g, '')
                .replace(/\u0000B/g, '*')
                .replace(/\u0000S/g, '**')
                .replace(/__(.+?)__/g, '\u0000U$1\u0000U')
                .replace(/_([^_\n]+?)_/g, '\u0000I$1\u0000I')
                .replace(/_/g, '')
                .replace(/\u0000U/g, '__')
                .replace(/\u0000I/g, '_')
                .replace(/\u0000X/g, '\\*')
                .replace(/\u0000Y/g, '\\_');
              /* eslint-enable no-control-regex */
              if (!cleaned) return null;
              return { leading, cleaned };
            })
            .filter((entry): entry is { leading: number; cleaned: string } => entry !== null);
          return normalizeBlockIndent(entries);
        })
        .filter((b) => b.length);
      const items: string[] = [];
      const paraIdx: number[] = [];
      paras.forEach((block, bi) => {
        block.forEach((it, ii) => {
          if (bi > 0 && ii === 0 && items.length) paraIdx.push(items.length);
          items.push(it);
        });
      });
      // Tampilkan SEMUA baris apa adanya seperti halaman asli —
      // termasuk "Tidak ada" berulang (server render per-spesimen).
      const finalItems = items;
      // Judul dari fallback (tanpa .section-title) ikut terparse sebagai
      // item pertama — buang agar tidak dobel dengan judul section.
      if (!hasSt && finalItems.length && normTitle(finalItems[0]) === normTitle(title)) {
        finalItems.shift();
        for (let k = 0; k < paraIdx.length; k++) paraIdx[k] -= 1;
        while (paraIdx.length && paraIdx[0] <= 0) paraIdx.shift();
      }
      // Pulihkan "I." yang dihilangkan server pada item pertama section
      // multi-spesimen (input "I. … II. …" → cetak "… II. …"). Baris
      // pengantar yang berakhir ":" (mis. "Diterima 2 botol jaringan …
      // sebagai berikut:") hanya dilindungi bila item berikutnya sudah
      // diawali "I. " — kalau berikutnya "- …" (Mikroskopik), baris
      // pertama tetap dipulihkan (permintaan user).
      if (shouldRestoreInitialRomanMarker(finalItems)) {
        const firstTrim = finalItems[0].trimStart();
        // Jangan menempelkan "I." ke label Catatan/Saran/ICD-O atau baris
        // kutipan manual ">" — itu bukan item spesimen.
        if (
          !/^\*{0,2}\s*(?:catatan|saran|icd[\s-]*[o0])\b/i.test(firstTrim) &&
          !/^>/.test(firstTrim)
        ) {
          finalItems[0] = 'I. ' + finalItems[0];
        }
      }
      // Makroskopik/Mikroskopik/Kesimpulan: parser daftar terstruktur agar
      // hanging indent & penomoran seragam. Catatan/Saran tetap boleh rich HTML.
      const ntSec = normTitle(title);
      let rawHtml: string | undefined;
      const extraRich: Record<string, string> = {};
      if (RICH_SECTIONS.includes(ntSec)) {
        const splitMap = splitRichHtmlByMarkers(tmp.innerHTML, title);
        const candidate = splitMap[ntSec] ?? '';

        const hasRichFormatting = (html: string): boolean =>
          /<(?:b|strong|i|em|u|ol|ul|li|blockquote|h[1-6])\b/i.test(html) ||
          /\bstyle\s*=\s*["'][^"']*(?:font-weight|font-style|text-decoration|margin-left|padding-left)/i.test(
            html,
          );

        if (RAW_HTML_SECTIONS.includes(ntSec) && candidate && hasRichFormatting(candidate)) {
          let cleaned = candidate;
          if (!hasSt) {
            const w = document.createElement('div');
            w.innerHTML = cleaned;
            const firstEl = w.firstElementChild;
            if (firstEl && normTitle(firstEl.textContent || '') === ntSec) {
              firstEl.remove();
              cleaned = w.innerHTML.trim();
            }
          }
          rawHtml = cleaned;
        }

        for (const [k, v] of Object.entries(splitMap)) {
          if (k === ntSec) continue;
          if (v && hasRichFormatting(v)) extraRich[k] = v;
        }
      }
      if (title) {
        sections.push({
          title,
          items: finalItems,
          para: paraIdx,
          rawHtml,
          ...(Object.keys(extraRich).length > 0 ? { _extraRich: extraRich } : {}),
        });
      }
    });

    // Server merender "CATATAN:" dan "ICD-O" DI DALAM <td> section lain
    // (id=154696: keduanya di dalam KESIMPULAN) tanpa .section-title.
    // Pecah marker tersebut jadi section sendiri ("Catatan", "ICD-0")
    // agar urutan cetak baku di atas berlaku. Label "CATATAN:" yang
    // berdiri sendiri dibuang; sisanya ("- …", "ICD-O: …") jadi item baru.
    // "ICD-0" virtual tampil tanpa judul (bare) agar tidak dobel dengan
    // "ICD-O: …" — cukup baris "ICD-O : 8070/3" saja.
    const MARK_CATATAN = /^\*{0,2}\s*catatan\s*:?\s*\*{0,2}\s*:?/i;
    const MARK_SARAN = /^\*{0,2}\s*saran\s*:?\s*\*{0,2}\s*:?/i;
    // Label ICD-O bisa terbungkus bold rich editor ("*ICD-O*: …") dan
    // masih membawa spasi indentasi HTML — tetap dikenali.
    const MARK_ICDO = /^\*{0,2}\s*icd[\s-]*[o0]\b\s*\*{0,2}\s*:?/i;
    const splitSections: Array<{
      title: string;
      items: string[];
      para: number[];
      bare?: boolean;
      rawHtml?: string;
    }> = [];
    for (const s of sections) {
      const extraRich = s._extraRich || {};
      const richFor = (t: string): string | undefined => extraRich[normTitle(t)] || undefined;
      const parts: Array<{
        title: string;
        items: string[];
        para: number[];
        bare?: boolean;
        rawHtml?: string;
      }> = [
        {
          title: s.title,
          items: [],
          para: [],
          rawHtml: richFor(s.title) ?? s.rawHtml,
        },
      ];
      let cur = parts[0];
      let openedVirtual = false;
      const open = (t: string, bare?: boolean): void => {
        cur = { title: t, items: [], para: [], bare };
        const rich = richFor(t);
        if (rich) cur.rawHtml = rich;
        parts.push(cur);
        openedVirtual = true;
      };
      s.items.forEach((it, i) => {
        // Tag inline (<b>, <p>) menyisakan spasi di awal — abaikan saat
        // mengenali marker CATATAN/ICD-O (format rich editor).
        const itTrim = it.trimStart();
        const mCat = itTrim.match(MARK_CATATAN);
        const mSaran = mCat ? null : itTrim.match(MARK_SARAN);
        const mIc = mCat || mSaran ? null : itTrim.match(MARK_ICDO);
        if (mCat) {
          if (normTitle(cur.title) !== 'catatan') open('Catatan');
          const rest = itTrim.slice(mCat[0].length).trim();
          if (rest) {
            if (s.para.includes(i)) cur.para.push(cur.items.length);
            cur.items.push(rest);
          }
          return;
        }
        if (mSaran) {
          if (normTitle(cur.title) !== 'saran') open('Saran');
          const rest = itTrim.slice(mSaran[0].length).trim();
          if (rest) {
            if (s.para.includes(i)) cur.para.push(cur.items.length);
            cur.items.push(rest);
          }
          return;
        }
        if (mIc) {
          // Virtual ICD-O tampil tanpa judul (bare): judul "ICD-0" +
          // isi "ICD-O: …" dobel — cukup baris "ICD-O : …" saja.
          // Nilai diambil dari teks setelah label lalu ditempatkan pada
          // HTML inject sendiri (rata kiri, tanpa indentasi daftar).
          if (normTitle(cur.title) !== 'icdo') open('ICD-0', true);
          const rest = itTrim.slice(mIc[0].length).trim();
          if (s.para.includes(i)) cur.para.push(cur.items.length);
          cur.items.push(rest ? 'ICD-O : ' + rest : 'ICD-O');
          return;
        }
        if (s.para.includes(i)) cur.para.push(cur.items.length);
        cur.items.push(it);
      });
      if (openedVirtual) {
        for (const p of parts) if (p.items.length) splitSections.push(p);
      } else {
        splitSections.push(parts[0]);
      }
    }
    sections.length = 0;
    sections.push(...splitSections);

    // "I. - …" diikuti baris dash ("- …", "  -- …") → ratakan ke satu level
    // dash agar sejajar di bawah dash item Romawi (cetak & export Word).
    sections.forEach((s) => {
      if (s.rawHtml !== undefined) return;
      s.items = normalizeCombinedDashItems(
        s.items.map((it) => normalizeGluedListMarker(it)),
        s.para,
      );
    });

    sections.forEach((s, i) => ((s as { _i?: number })._i = i));
    sections.sort((a, b) => {
      const ai = (a as { _i?: number })._i ?? 0;
      const bi = (b as { _i?: number })._i ?? 0;
      const ao = ORDER.indexOf(normTitle(a.title));
      const bo = ORDER.indexOf(normTitle(b.title));
      const ra = ao === -1 ? ORDER.length : ao;
      const rb = bo === -1 ? ORDER.length : bo;
      return ra !== rb ? ra - rb : ai - bi;
    });

    // Override Dokter Pengirim (Luar) + RS + Keterangan Klinis dari
    // halaman input-hasil:
    //  - server meng-camel-case-kan teks bebas form saat render cetak
    //    ("dr. Suhair,Sp.OG(K)-Urogin" → "Dr. Suhair, Sp.og(k)-urogin"),
    //    sedangkan form input menyimpan ejaan asli → cocokkan berdasar
    //    token nama;
    //  - Keterangan Klinis di cetakan berasal dari Formulir Permintaan
    //    Labor, sedangkan user ingin dari Input/Edit Hasil → ambil
    //    langsung field #keterangan_klinis (exact, bukan fuzzy).
    // Fetch halaman input (id_lab = id cetak, sesi login sama).
    // Gagal/timeout/kosong → biarkan nilai server.
    function fieldText(el: Element): { val: string; ctx: string } {
      let val = '';
      if (el instanceof HTMLSelectElement) {
        const opt = el.selectedIndex >= 0 ? el.options[el.selectedIndex] : undefined;
        val = (opt?.textContent || el.value || '').trim();
      } else if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
        val = (el.value || '').trim();
      }
      const ids = (el.getAttribute('name') || '') + ' ' + (el.getAttribute('id') || '');
      const ph = el.getAttribute('placeholder') || '';
      const row = el.closest('tr, .form-group, .form-row, div')?.textContent || '';
      return { val, ctx: (ids + ' ' + ph + ' ' + row).slice(0, 300) };
    }

    function originalValue(doc2: Document, printVal: string, ctxRe: RegExp): string {
      const toks = printVal
        .toLowerCase()
        .split(/[^a-z0-9]+/)
        .filter(
          (t) =>
            t.length >= 4 &&
            !/^(dokter|pengirim|rumah|sakit|klinik|tanpa|kelas|rsud|rs|sp|dr|dalam|luar)$/.test(t),
        );
      if (!toks.length) return '';
      const anchor = toks.sort((a, b) => b.length - a.length)[0];
      let best = '';
      let bestScore = -1;
      doc2.querySelectorAll('input, textarea, select').forEach((el) => {
        const { val, ctx } = fieldText(el);
        if (!val || val === printVal) return;
        if (!val.toLowerCase().includes(anchor)) return;
        // Wajib konteks cocok (dokter/rs) agar tidak salah ambil field lain
        // yang kebetulan berbagi token (mis. nama pasien "ABDUL..." vs RS).
        if (!ctxRe.test(ctx)) return;
        const score = 2;
        if (score > bestScore) {
          bestScore = score;
          best = val;
        }
      });
      return best;
    }

    function inputFieldValue(doc2: Document, sel: string): string {
      const el = doc2.querySelector<HTMLInputElement | HTMLTextAreaElement>(sel);
      return (el?.value || '').trim();
    }

    function extractInputFirstLine(doc2: Document, sectionTitle: string): string {
      const key = normTitle(sectionTitle);
      const fieldRe =
        key === 'makroskopik'
          ? /makroskopi[ks]/i
          : key === 'mikroskopik'
            ? /mikroskopi[ks]/i
            : key === 'kesimpulan'
              ? /kesimpulan/i
              : null;
      if (!fieldRe) return '';

      let target: Element | null =
        Array.from(doc2.querySelectorAll('textarea, [contenteditable="true"]')).find((el) =>
          fieldRe.test((el.getAttribute('name') || '') + ' ' + (el.getAttribute('id') || '')),
        ) || null;

      if (!target) {
        for (const cell of Array.from(doc2.querySelectorAll('th, td'))) {
          const label = (cell.textContent || '').trim();
          if (label.length > 24 || !fieldRe.test(label)) continue;
          target =
            cell.querySelector('textarea, [contenteditable="true"]') ||
            cell.nextElementSibling?.querySelector('textarea, [contenteditable="true"]') ||
            null;
          if (target) break;
        }
      }

      if (!target) return '';
      const rawHtml = target instanceof HTMLTextAreaElement ? target.value : target.innerHTML || '';
      const plain = decodePaEntities(rawHtml)
        .replace(/<\/(?:p|div|li|h[1-6])\s*>/gi, '\n')
        .replace(/<br\s*\/?>/gi, '\n')
        .replace(/&nbsp;|&#160;/gi, ' ')
        .replace(/<[^>]+>/g, ' ');

      return (
        plain
          .split(/\r?\n/)
          .map((line) => cleanPhpNoise(line))
          .find(Boolean) || ''
      );
    }

    function extractInputRichHtml(doc2: Document, sectionTitle: string): string {
      const key = normTitle(sectionTitle);
      const fieldRe =
        key === 'makroskopik'
          ? /makroskopi[ks]/i
          : key === 'mikroskopik'
            ? /mikroskopi[ks]/i
            : key === 'kesimpulan'
              ? /kesimpulan/i
              : key === 'catatan'
                ? /catatan/i
                : key === 'saran'
                  ? /saran/i
                  : null;
      if (!fieldRe) return '';

      let ta = Array.from(doc2.querySelectorAll('textarea')).find((el) =>
        fieldRe.test((el.getAttribute('name') || '') + ' ' + (el.getAttribute('id') || '')),
      );

      if (!ta) {
        for (const cell of Array.from(doc2.querySelectorAll('th, td'))) {
          const label = (cell.textContent || '').trim();
          if (label.length > 24 || !fieldRe.test(label)) continue;
          ta =
            cell.querySelector('textarea') ||
            cell.nextElementSibling?.querySelector('textarea') ||
            undefined;
          if (!ta && cell.parentElement) {
            const colIdx = Array.from(cell.parentElement.children).indexOf(cell);
            const nextRow = cell.parentElement.nextElementSibling;
            ta = nextRow?.children[colIdx]?.querySelector('textarea') || undefined;
          }
          if (ta) break;
        }
      }

      const raw = ta ? ta.value : '';
      if (!raw.trim()) return '';
      return raw;
    }

    async function overrideFromInput(
      info: Array<[string, string]>,
      secs: Array<{
        title: string;
        items: string[];
        para: number[];
        bare?: boolean;
        rawHtml?: string;
      }>,
    ): Promise<void> {
      const id = new URLSearchParams(window.location.search).get('id');
      if (!id) return;
      const isKlinis = (l: string): boolean => /ket\w*\s*klinis/i.test(l);
      const isDokRs = (l: string): boolean => /^dokter/i.test(l) || /^rs\b/i.test(l);
      const infoTargets = info
        .map(([l, v], i) => ({ label: l, value: v, idx: i }))
        // Dokter/RS butuh nilai cetak pembanding; Keterangan Klinis boleh
        // kosong di cetakan (diisi dari input bila ada).
        .filter((t) => (isDokRs(t.label) ? !!t.value : isKlinis(t.label)));
      const secTargets = secs.filter(
        (section) =>
          section.items.length > 0 &&
          ['makroskopik', 'mikroskopik', 'kesimpulan'].includes(normTitle(section.title)) &&
          !/^[IVXLC]+\.\s/.test(section.items[0].trimStart()),
      );
      const richTargets = secs.filter((s) => RICH_SECTIONS.includes(normTitle(s.title)));
      if (!infoTargets.length && !secTargets.length && !richTargets.length) return;
      const ctrl = new AbortController();
      const timer = window.setTimeout(() => ctrl.abort(), 6000);
      try {
        const url = new URL(
          '/laboratorium/input-hasil/input-hasil-pa?id_lab=' + encodeURIComponent(id),
          window.location.href,
        );
        const res = await fetch(url.toString(), {
          credentials: 'same-origin',
          signal: ctrl.signal,
        });
        if (!res.ok) {
          window.console.info('[paPrint] override: fetch input status ' + res.status);
          return;
        }
        const html = await res.text();
        const doc2 = new DOMParser().parseFromString(html, 'text/html');
        window.console.info(
          '[paPrint] override: input title="' +
            (doc2.title || '').slice(0, 60) +
            '" len=' +
            html.length +
            ' fields=' +
            doc2.querySelectorAll('input, textarea, select').length,
        );
        for (const section of richTargets) {
          const nt = normTitle(section.title);
          const inputHtml = extractInputRichHtml(doc2, section.title);
          if (!inputHtml.trim()) continue;
          const splitMap = splitRichHtmlByMarkers(inputHtml, section.title);
          const mainRaw = splitMap[nt] ?? inputHtml;
          if (RAW_HTML_SECTIONS.includes(nt)) {
            section.rawHtml = normalizeRichFragment(mainRaw);
          }
          for (const [k, v] of Object.entries(splitMap)) {
            if (k === nt || !v.trim()) continue;
            const target = secs.find((x) => normTitle(x.title) === k);
            if (target && RAW_HTML_SECTIONS.includes(k)) {
              target.rawHtml = normalizeRichFragment(v);
            }
          }
        }

        for (const section of secTargets) {
          const inputFirst = extractInputFirstLine(doc2, section.title);
          const match = inputFirst.match(/^([IVXLC]+\.)\s+(.+)$/i);
          if (!match) continue;

          const parsed = parseIndentedListLine(section.items[0]);
          const printBody = parsed.trimmed.trimStart();
          const normalizeComparable = (value: string): string =>
            value
              .replace(/\*\*|__|\*/g, '')
              .trim()
              .toLowerCase();
          const bodyPrefix = normalizeComparable(match[2]).slice(0, 24);
          if (bodyPrefix && normalizeComparable(printBody).startsWith(bodyPrefix)) {
            section.items[0] =
              '  '.repeat(parsed.indentLevel) + match[1].toUpperCase() + ' ' + printBody;
          }
        }

        for (const t of infoTargets) {
          // Keterangan Klinis: ambil langsung field input (exact),
          // bukan fuzzy — sumbernya beda form (Input Hasil vs Permintaan).
          if (isKlinis(t.label)) {
            const rawK = inputFieldValue(
              doc2,
              '#keterangan_klinis, textarea[name="keterangan_klinis"], input[name="keterangan_klinis"]',
            );
            const klinis = cleanPhpNoise(stripTags(rawK));
            window.console.info(
              '[paPrint] override: ' + t.label + ' cetak="' + t.value + '" input="' + klinis + '"',
            );
            if (klinis && klinis !== t.value) info[t.idx][1] = klinis;
            continue;
          }
          const ctxRe = /^dokter/i.test(t.label)
            ? /dokter|pengirim|luar|dalam|rujuk/i
            : /rs\b|rumah\s*sakit|faskes|asal/i;
          // Kandidat dari form input bisa berisi sampah notice PHP
          // (server merender notice ke dalam value, mis. nama_rs =
          // "<b>Notice</b>: Undefined index: ID_DETAIL_BILING ...").
          // Bersihkan dulu; bila habis dibersihkan kosong → tolak
          // (pertahankan nilai cetak server yang sudah benar).
          const raw = originalValue(doc2, t.value, ctxRe);
          const orig = cleanPhpNoise(stripTags(raw || ''));
          window.console.info(
            '[paPrint] override: ' + t.label + ' cetak="' + t.value + '" input="' + orig + '"',
          );
          if (orig && orig !== t.value) info[t.idx][1] = orig;
        }
      } catch {
        window.console.info('[paPrint] override: fetch gagal, pakai nilai server');
      } finally {
        window.clearTimeout(timer);
      }
    }

    await overrideFromInput(infoItems, sections).catch(() => {});

    // Bila items[0] sudah dipulihkan menjadi "I. …" (dari halaman input),
    // bawa penanda yang sama ke rawHtml — sumber HTML cetak bisa saja masih
    // menghilangkannya. Bila baris pertama sudah berupa item <li>, penanda
    // list bawaan tidak diganggu agar tidak dobel.
    const syncRawRomanMarker = (section: { items: string[]; rawHtml?: string }): void => {
      if (!section.rawHtml) return;
      const m = (section.items[0] || '').trimStart().match(/^([IVXLC]+\.)\s+(.+)$/i);
      if (!m) return;
      const wrap = document.createElement('div');
      wrap.innerHTML = sanitizeRichHtml(section.rawHtml);
      const walker = document.createTreeWalker(wrap, NodeFilter.SHOW_TEXT);
      let node = walker.nextNode() as Text | null;
      while (node) {
        const text = node.nodeValue || '';
        if (text.trim()) {
          // Item <li> sudah punya penanda list bawaan — jangan dobel.
          if (node.parentElement?.closest('li, ol, ul')) return;
          if (/^\s*[IVXLC]+\.\s+/.test(text)) return;
          const idx = text.search(/\S/);
          node.nodeValue = text.slice(0, idx) + m[1] + ' ' + text.slice(idx);
          section.rawHtml = wrap.innerHTML.trim();
          return;
        }
        node = walker.nextNode() as Text | null;
      }
    };
    for (const s of sections) syncRawRomanMarker(s);

    // Signature: "Terima kasih…", "Kota, tgl", QR img, nama dokter, NIP.
    const sigTds = Array.from(document.querySelectorAll('.contentlab ~ div table td'));
    const sigTexts = sigTds.map((td) => txt(td)).filter(Boolean);
    const thanks = sigTexts[0] || '';
    const dateLine = sigTexts[1] || '';
    const qrSrc = document.querySelector('.contentlab ~ div table img')?.getAttribute('src') || '';
    const docName = sigTexts.find((t) => /^\(.*\)$/.test(t)) || sigTexts[2] || '';
    const nip = sigTexts.find((t) => /^nip\.?/i.test(t)) || sigTexts[3] || '';

    // Aksi: href export word asli (fungsi cetak() tetap dari script asli).
    const exportHref =
      document.querySelector('a.tombol[href*="export"]')?.getAttribute('href') ||
      window.location.href + '&export=word';

    // Simpan <script> body asli (cetak() + telemetri) untuk di-re-append.
    const bodyScripts: HTMLScriptElement[] = Array.from(
      document.body.querySelectorAll('script'),
    ) as HTMLScriptElement[];

    // Ruangan: buang segmen pertama yang dobel:
    //   "POLI DALAM - KLINIK PENYAKIT DALAM - Tanpa Kelas" → "KLINIK … - …"
    //   "Laboratorium - LABORATORIUM - Tanpa Kelas" → "LABORATORIUM - …"
    //   "Rawat Gabung 3.5 - RAWAT INAP GABUNG - III" → "Rawat Inap Gabung - III"
    //   (buang segmen spesifik pertama, segmen umum di-title-case +
    //   segmen kelas terakhir dipertahankan).
    // Tanpa pola dobel (mis. "POLI DALAM - Tanpa Kelas") dibiarkan utuh.
    const titleCase = (s: string): string =>
      s
        .toLowerCase()
        .split(/\s+/)
        .map((w) => (w ? w.charAt(0).toUpperCase() + w.slice(1) : w))
        .join(' ');
    const infoClean: Array<[string, string]> = infoItems.map(([l, v]) => {
      // Koreksi label server "Cara Peroleh" → "Cara Perolehan"
      // (user 2026-11-08, tampil di cetak + Word).
      if (/^(cara|care)\s+peroleh(an)?$/i.test(l.trim())) return ['Cara Perolehan', v];
      if (!/^ruang/i.test(l)) return [l, v];
      const dedup = v.replace(/^poli\s+.+?-\s*(?=klinik)/i, '').trim() || v;
      const segDup = dedup.replace(/^(\S+)\s+-\s*(?=\1\b)/i, '').trim();
      const base = segDup || dedup;
      const segs = base.split(/\s+-\s*/);
      if (segs.length >= 3 && /rawat\s+inap/i.test(segs[1])) {
        const mid = titleCase(segs[1].trim());
        const rest = segs.slice(2).join(' - ').trim();
        const out = rest ? mid + ' - ' + rest : mid;
        if (out) return [l, out];
      }
      return [l, base];
    });

    /** --- REBUILD (struktur prioritas, data asli) --- */
    const infoHtml = infoClean
      .map(
        ([l, v]) =>
          '<div class="info-item">' +
          '<div class="info-label">' +
          esc(l) +
          '</div>' +
          '<div class="info-colon">:</div>' +
          '<div class="info-value">' +
          esc(v) +
          '</div>' +
          '</div>',
      )
      .join('');

    const fmtItem = (it: string): string =>
      // Baris ICD-O tampil bold seperti prototype (ICD-0: 8210/0 …).
      /^icd-?o\s*:/i.test(it)
        ? '<strong>' + applyInlineMarkdown(esc(it)) + '</strong>'
        : applyInlineMarkdown(esc(it));

    const isCatatan = (t: string): boolean => /^\*?catatan\b/i.test(t.trim());
    const isSaran = (t: string): boolean => /^saran/i.test(t.trim());

    // Catatan & Saran tampil side-by-side sama seperti Catatan
    // (label di kiri, isi di kanan) — permintaan user.
    const isSide = (t: string): boolean => isCatatan(t) || isSaran(t);
    const sideLabel = (t: string): string => (isSaran(t) ? 'Saran:' : 'Catatan:');

    const stripSideLabel = (it: string): string =>
      it
        .trimStart()
        .replace(/^(catatan|saran)\s*:?\s*/i, '')
        .trim();

    const parseSideItem = (it: string): { marker: string; text: string; indent: number } => {
      // Parse indentasi dari baris asli dulu (jangan trimStart sebelum
      // parseIndentedListLine), supaya sub-poin Catatan/Saran tidak hilang.
      const parsedLine = parseIndentedListLine(it);
      const cleanedRaw = stripSideLabel(parsedLine.trimmed);
      const cleaned = cleanedRaw;
      const mk = splitListMarker(cleaned);
      if (mk) {
        const level = mk[0] === '---' ? 2 : mk[0] === '--' ? 1 : parsedLine.indentLevel;
        return { marker: mk[0], text: mk[1], indent: level };
      }
      const mBullet = cleaned.match(/^([-•–—*]+)\s+(.+)$/);
      if (mBullet) {
        const level = mBullet[1] === '---' ? 2 : mBullet[1] === '--' ? 1 : parsedLine.indentLevel;
        return { marker: mBullet[1], text: mBullet[2].trim(), indent: level };
      }
      return { marker: '', text: cleaned.trim(), indent: parsedLine.indentLevel };
    };

    // Export Word (format BARU, client-side): susun dokumen Word-HTML
    // berbasis tabel dari data yang sama — Word tidak mendukung
    // flex/grid layout hasil rebuild. Tombol Export Word di-intercept
    // untuk mengunduh .doc ini; href server asli jadi fallback.
    const noPA =
      infoClean.find(([l]) => /^no\.?pa/i.test(l))?.[1].replace(/[^a-zA-Z0-9]+/g, '-') ||
      'tanpa-no';

    function dataUrl(src: string): Promise<string> {
      if (/^data:/i.test(src)) return Promise.resolve(src);
      const abs = new URL(src, window.location.href).href;
      // FIX: timeout 8s (fetch hang bikin tombol Export Word spin selamanya)
      // + credentials same-origin (halaman session-protected → tanpa ini 401).
      return fetch(abs, { signal: AbortSignal.timeout(8000), credentials: 'same-origin' })
        .then((res) => {
          if (!res.ok) throw new Error('img ' + res.status);
          return res.blob();
        })
        .then(
          (blob) =>
            new Promise<string>((resolve, reject) => {
              const fr = new FileReader();
              fr.onload = () => resolve(String(fr.result));
              fr.onerror = () => reject(fr.error);
              fr.readAsDataURL(blob);
            }),
        )
        .catch(() => abs);
    }

    async function exportWord(): Promise<void> {
      // Hormati pengaturan panel (resolve = delta kop + clamp).
      const r = resolveTypo(typo);
      const [logo, qr] = await Promise.all([
        dataUrl(logoSrc),
        qrSrc ? dataUrl(qrSrc) : Promise.resolve(''),
      ]);
      let infoTbl = '';
      for (let r = 0; r < infoClean.length; r += 2) {
        const a = infoClean[r];
        const b = infoClean[r + 1];
        infoTbl +=
          '<tr><td>' +
          esc(a[0]) +
          '</td><td>:</td><td>' +
          esc(a[1]) +
          '</td>' +
          (b
            ? '<td>' + esc(b[0]) + '</td><td>:</td><td>' + esc(b[1]) + '</td>'
            : '<td></td><td></td><td></td>') +
          '</tr>';
      }
      let hasilDoc = '';
      // Word menghapus <div> kosong meski diberi &nbsp; — ubah spacer baris
      // kosong menjadi paragraf dengan tinggi eksplisit agar tidak hilang.
      const toWordRichHtml = (html: string, fs: number, lh: number, boldAll: boolean): string => {
        const root = document.createElement('div');
        root.innerHTML = html.replace(
          /<(?:div|span)\b[^>]*class="[^"]*\brich-blank-line\b[^"]*"[^>]*>[\s\S]*?<\/(?:div|span)>/gi,
          '<br>&nbsp;<br>',
        );

        const cellStyle = `vertical-align:top;font-family:Arial,sans-serif;font-size:${fs}pt;line-height:${lh};${boldAll ? 'font-weight:bold;' : ''}`;

        const formatListMarker = (
          listEl: HTMLOListElement | HTMLUListElement,
          idx: number,
        ): string => {
          if (listEl.tagName === 'UL') {
            return listEl.getAttribute('data-bullet') === 'disc' ? '•' : '-';
          }
          const start = parseInt(listEl.getAttribute('start') || '1', 10) || 1;
          const n = start + idx;
          const t =
            listEl.getAttribute('type') || (listEl.classList.contains('rich-roman') ? 'I' : '1');
          const toRoman = (v: number): string => {
            const map: Array<[number, string]> = [
              [1000, 'M'],
              [900, 'CM'],
              [500, 'D'],
              [400, 'CD'],
              [100, 'C'],
              [90, 'XC'],
              [50, 'L'],
              [40, 'XL'],
              [10, 'X'],
              [9, 'IX'],
              [5, 'V'],
              [4, 'IV'],
              [1, 'I'],
            ];
            let out = '';
            let rem = v;
            for (const [num, sym] of map) {
              while (rem >= num) {
                out += sym;
                rem -= num;
              }
            }
            return out || 'I';
          };
          const toAlpha = (v: number): string => {
            let out = '';
            let rem = Math.max(1, v);
            while (rem > 0) {
              rem--;
              out = String.fromCharCode(65 + (rem % 26)) + out;
              rem = Math.floor(rem / 26);
            }
            return out;
          };
          if (t === 'I') return `${toRoman(n)}.`;
          if (t === 'i') return `${toRoman(n).toLowerCase()}.`;
          if (t === 'A') return `${toAlpha(n)}.`;
          if (t === 'a') return `${toAlpha(n).toLowerCase()}.`;
          return `${n}.`;
        };

        const convertList = (listEl: HTMLOListElement | HTMLUListElement): string => {
          let tbl =
            '<table border="0" width="100%" cellspacing="0" cellpadding="0" style="width:100%;border-collapse:collapse;table-layout:fixed;mso-table-lspace:0pt;mso-table-rspace:0pt;margin:2pt 0 4pt 0;">';
          const items = Array.from(listEl.children).filter((c) => c.tagName === 'LI');
          const colPt =
            listEl.tagName === 'UL'
              ? Math.round(fs * 1.15)
              : Math.max(Math.round(fs * 1.9), Math.round(fs * (items.length >= 3 ? 2.4 : 2.0)));

          items.forEach((li, idx) => {
            let tr = '<tr>';
            const markerHTML = `${boldAll ? '<b>' : ''}${formatListMarker(listEl, idx)}${boldAll ? '</b>' : ''}`;
            const tdMark = `<td style="width:${colPt}pt;padding:0 0 3pt 0;${cellStyle}">${markerHTML}</td>`;
            const tdBody = `<td style="padding:0 0 3pt 0;${cellStyle}text-align:justify;">`;

            let bodyHtml = '';
            Array.from(li.childNodes).forEach((child) => {
              if (child.tagName === 'OL' || child.tagName === 'UL') {
                bodyHtml += convertList(child);
              } else if (child.tagName === 'P') {
                const p = child.cloneNode(true) as HTMLElement;
                p.style.cssText = `margin:0 0 2pt 0;${boldAll ? 'font-weight:bold;' : ''}`;
                bodyHtml += '<p>' + p.innerHTML + '</p>';
              } else if (child.nodeType === 1) {
                bodyHtml += (child as Element).outerHTML;
              } else if (child.nodeType === 3) {
                bodyHtml += child.nodeValue || '';
              }
            });

            tr += tdMark;
            tr += `${tdBody}${bodyHtml}</td>`;
            tr += '</tr>';
            tbl += tr;
          });
          return tbl;
        };

        root.querySelectorAll(':scope > ol, :scope > ul').forEach((el) => {
          el.outerHTML = convertList(el as HTMLOListElement | HTMLUListElement);
        });
        return root.innerHTML;
      };
      for (const s of sections) {
        if (isSide(s.title)) {
          const rows = s.items.length ? s.items : ['Tidak ada'];
          const label = isSaran(s.title) ? 'SARAN' : 'CATATAN';
          const bodyHtml = rows
            .map((it) => {
              const parsed = parseSideItem(it);
              const text = parsed.text || 'Tidak ada';
              const marker = parsed.marker;
              const displayMarker = marker === '---' || marker === '--' ? '-' : marker;
              const prefix = marker ? displayMarker + ' ' : '';
              // Text setelah bullet dengan indent konsisten seperti Word (margin-left: 22pt).
              // Semua item mulai setelah '- ' dengan jarak 22pt dari kiri agar rata dengan Word.
              const indent = ' style="margin-left:22pt;"';
              return (
                '<div' +
                indent +
                '><b>' +
                esc(prefix) +
                applyInlineMarkdown(esc(text)) +
                '</b></div>'
              );
            })
            .join('');
          hasilDoc +=
            '<p style="margin:12pt 0 0 0;font-size:' +
            r.judul.fs +
            'pt;line-height:' +
            r.judul.lh +
            ';"><b><u>' +
            label +
            '</u></b></p>' +
            '<div style="margin:0 0 6pt 0;font-size:' +
            r.isi.fs +
            'pt;line-height:' +
            r.isi.lh +
            ';font-weight:bold;text-align:justify;">' +
            bodyHtml +
            '</div>';
          continue;
        }
        if (s.bare) {
          // ICD-O bare menyatu dengan Catatan/Saran → grup Isi (user 2026-11-06).
          s.items.forEach((it, i) => {
            hasilDoc +=
              '<p style="margin:' +
              (i === 0 ? '12pt' : '0') +
              ' 0 6pt 0;font-size:' +
              r.isi.fs +
              'pt;line-height:' +
              r.isi.lh +
              ';"><b>' +
              esc(it.toUpperCase()) +
              '</b></p>';
          });
          continue;
        }
        // Header section utama bergaris bawah dan sejajar kiri seperti judul lain.
        const uOn = ['makroskopik', 'mikroskopik', 'kesimpulan', 'icdo'].includes(
          normTitle(s.title),
        );
        hasilDoc +=
          '<p style="margin:12pt 0 0 0;font-size:' +
          r.judul.fs +
          'pt;line-height:' +
          r.judul.lh +
          ';"><b>' +
          (uOn ? '<u>' : '') +
          esc(s.title.toUpperCase()) +
          (uOn ? '</u>' : '') +
          '</b></p>';
        // Kesimpulan dan ICD-O dicetak tebal sesuai format baku PA.
        const isKesimpulan = normTitle(s.title) === 'kesimpulan';
        const isIcdo = normTitle(s.title) === 'icdo';
        const boldAll = isIcdo || isKesimpulan;
        const hasRomanSibling = s.items.some((sibling) => {
          const mk = splitListMarker(parseIndentedListLine(sibling).trimmed);
          return !!mk && /^\(?[IVXLC]+[.)]$/i.test(mk[0]);
        });
        // Kesimpulan ikut grup sendiri; ICD-O ikut Isi (menyatu).
        const fs = isKesimpulan ? r.kesimpulan.fs : r.isi.fs;
        const lh = isKesimpulan ? r.kesimpulan.lh : r.isi.lh;
        // Rich editor: render HTML mentah agar penomoran/list/format/baris
        // kosong dari editor tetap utuh di Word (font/spasi tetap ⚙️ Gaya).
        if (s.rawHtml !== undefined) {
          hasilDoc +=
            '<div style="margin:0 0 6pt 0;font-size:' +
            fs +
            'pt;line-height:' +
            lh +
            ';text-align:justify;' +
            (boldAll ? 'font-weight:bold;' : '') +
            '">' +
            toWordRichHtml(sanitizeRichHtml(s.rawHtml), fs, lh, boldAll) +
            '</div>';
          continue;
        }
        // Kolom teks item bermarker sebelumnya (baris lanjutan mengikutinya).
        let prevMarginPt: number | null = null;
        let inlineAlignPt = '';
        s.items.forEach((it, i) => {
          if (s.para.includes(i)) prevMarginPt = null;
          if (/^\s*>/.test(it)) prevMarginPt = null;
          const parsed = parseIndentedListLine(it);
          const itemText = parsed.trimmed;
          const mk = splitListMarker(itemText);
          // Sub-poin "-" di dalam section I./II. digeser sejajar awal teks
          // setelah Romawi (2.8ch), meski server tidak membawa spasi awal.
          const isTripleDash = mk?.[0] === '---';
          const isDoubleDash = mk?.[0] === '--';
          const isSingleDash = mk !== null && /^[-•–—*]$/.test(mk[0]);
          // Baris dash lanjutan setelah "Label: - …" disejajarkan ke dash itu.
          if (!isSingleDash) inlineAlignPt = '';
          else if (i > 0) {
            const pfx = inlineDashAlignPrefix(s.items[i - 1]);
            if (pfx) inlineAlignPt = pfx;
          }
          const isSubDash =
            hasRomanSibling &&
            isSingleDash &&
            !isDoubleDash &&
            !isTripleDash &&
            parsed.indentLevel <= 1;
          const effectiveIndent =
            s.bare || isIcdo
              ? 0
              : isTripleDash
                ? hasRomanSibling
                  ? 3
                  : 2
                : isDoubleDash
                  ? hasRomanSibling
                    ? 2
                    : 1
                  : isSubDash
                    ? 1
                    : parsed.indentLevel;
          // Section 1 baris ber-dash ("- …") → tampil polos tanpa "-"
          // (permintaan user 2026-11-06).
          const hasNumberedSibling = s.items.some((sibling) => {
            const siblingParsed = parseIndentedListLine(sibling);
            return /^[\dIVXLCa-z]+[.)]\s+/i.test(siblingParsed.trimmed);
          });
          const isPara = s.para.includes(i);
          // "1 baris tanpa dash" hanya untuk section yang isinya 1 baris
          // ber-dash. Multi-baris (mis. Mikroskopik 3 poin "- …") tetap
          // pakai marker + hanging indent agar baris lanjutan sejajar.
          const isNestedDash = mk?.[0] === '--' || mk?.[0] === '---';
          const dashOnly =
            s.items.length === 1 &&
            effectiveIndent === 0 &&
            mk !== null &&
            /^[-•–—*]$/.test(mk[0]) &&
            !hasNumberedSibling;
          const displayText = isNestedDash ? '- ' + (mk?.[1] ?? itemText) : itemText;
          const plain = dashOnly
            ? stripSideLabel(itemText)
                .replace(/^[-•–—*]+\s*/, '')
                .trim() || mk[1]
            : displayText;
          let body = boldAll ? '<b>' + applyInlineMarkdown(esc(plain)) + '</b>' : fmtItem(plain);
          if (inlineAlignPt && isSingleDash) {
            // Prefix tak terlihat (putih) selebar label baris sebelumnya agar
            // dash sejajar; teks tetap terlihat normal.
            const ghost = '<span style="color:#ffffff">' + esc(inlineAlignPt) + '</span>';
            body = boldAll
              ? '<b>' + ghost + applyInlineMarkdown(esc(plain)) + '</b>'
              : ghost + fmtItem(plain);
          }
          const isIntro =
            !mk &&
            ((/:\s*$/.test(itemText) &&
              i + 1 < s.items.length &&
              !!splitListMarker(parseIndentedListLine(s.items[i + 1]).trimmed) &&
              s.para.includes(i + 1)) ||
              (isPara && effectiveIndent === 0));
          // Lebar perkiraan penanda (em, Arial) untuk hang indent Word.
          const markerWidthEm = (marker: string): number => {
            const wr: Record<string, number> = {
              I: 0.278,
              V: 0.667,
              X: 0.667,
              L: 0.556,
              C: 0.722,
              D: 0.722,
              M: 0.833,
            };
            const roman = marker.match(/^\(?([IVXLCDM]+)[.)]$/i);
            if (roman) {
              const w = [...roman[1].toUpperCase()].reduce((a, c) => a + (wr[c] ?? 0.5), 0);
              return w + 0.278 + 0.278;
            }
            if (/^\d+[.)]$/.test(marker)) return marker.length * 0.556 + 0.278;
            if (/^[a-zA-Z][.)]$/.test(marker)) return 0.556 + 0.278;
            return 0.556 + 0.278;
          };
          // "I. - …": baris lanjutan sejajar huruf pertama setelah dash.
          const inlineDash = !!mk && !isSubDash && /^[-•–—*](?:\s|$)/.test(mk[1]);
          const inlineDashX = mk && inlineDash ? (markerWidthEm(mk[0]) + 0.611) * fs : 0;
          let hang: string;
          if (mk && !dashOnly) {
            if (isSubDash) {
              // Sejajar dengan baris "I. - …": dash di posisi dash-nya,
              // teks setelah "- " sejajar teks setelah dash Romawi.
              prevMarginPt = 1.445 * fs;
              hang = `margin-left:${prevMarginPt.toFixed(1)}pt;text-indent:-${(0.611 * fs).toFixed(1)}pt;`;
            } else if (inlineDash) {
              prevMarginPt = inlineDashX;
              hang = `margin-left:${inlineDashX.toFixed(1)}pt;text-indent:-${inlineDashX.toFixed(1)}pt;`;
            } else {
              prevMarginPt = 18 + effectiveIndent * 18;
              hang = `margin-left:${prevMarginPt}pt;text-indent:-18pt;`;
            }
          } else if (
            prevMarginPt !== null &&
            !isIntro &&
            parsed.indentLevel <= 1 &&
            !/^\s*>/.test(it)
          ) {
            hang = `margin-left:${prevMarginPt.toFixed(1)}pt;`;
          } else if (effectiveIndent > 0 && !isIntro) {
            hang = `margin-left:${effectiveIndent * 18}pt;`;
          } else {
            hang = '';
          }
          if (inlineAlignPt && isSingleDash) {
            prevMarginPt = null;
            hang = '';
          }
          hasilDoc +=
            '<p style="margin:' +
            (isPara ? '10pt' : '0') +
            ' 0 6pt 0;font-size:' +
            fs +
            'pt;line-height:' +
            lh +
            ';text-align:justify;' +
            hang +
            '">' +
            body +
            '</p>';
        });
      }
      const doc =
        '<html xmlns:o="urn:schemas-microsoft-com:office:office" ' +
        'xmlns:w="urn:schemas-microsoft-com:office:word" ' +
        'xmlns="http://www.w3.org/TR/REC-html40"><head><meta charset="utf-8">' +
        '<title>' +
        esc(judul) +
        '</title></head>' +
        '<body style="font-family:Arial,sans-serif;font-size:' +
        r.isi.fs +
        'pt;line-height:' +
        r.isi.lh +
        ';">' +
        '<table border="0" width="100%" cellspacing="0" cellpadding="4"><tr>' +
        '<td width="110" valign="middle"><img src="' +
        logo +
        '" width="90"></td><td align="center">' +
        kopLines
          .slice(0, 3)
          .map((l) => '<b style="font-size:' + r.kop.fs + 'pt;">' + esc(l) + '</b>')
          .join('<br>') +
        '<br><span style="font-size:' +
        r.alamatFs +
        'pt;">' +
        addrLines.map((l) => esc(l)).join('<br>') +
        '</span></td></tr></table><hr>' +
        '<p align="center" style="font-size:' +
        r.judulLapFs +
        'pt;"><b><u>' +
        esc(judul.toUpperCase()) +
        '</u></b></p>' +
        '<table border="0" cellspacing="0" cellpadding="2" style="font-size:' +
        r.pasien.fs +
        'pt;line-height:' +
        r.pasien.lh +
        ';">' +
        infoTbl +
        '</table>' +
        hasilDoc +
        '<table border="0" width="100%" cellspacing="0" cellpadding="0" style="font-size:' +
        r.ttd.fs +
        'pt;line-height:' +
        r.ttd.lh +
        ';"><tr>' +
        '<td width="60%"></td><td align="center">' +
        '<p style="margin:0 0 6pt 0;">' +
        esc(thanks) +
        '</p><p style="margin:0 0 6pt 0;">' +
        esc(dateLine) +
        '</p>' +
        (qr
          ? '<p style="margin:0 0 6pt 0;"><img src="' + qr + '" width="80" height="80"></p>'
          : '') +
        '<p style="margin:0 0 6pt 0;"><b>' +
        esc(docName) +
        '</b></p><p style="margin:0 0 6pt 0;">' +
        esc(nip) +
        '</p></td></tr></table></body></html>';
      const blob = new Blob(['﻿' + doc], { type: 'application/msword' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'Hasil-PA-' + noPA + '.doc';
      document.body.appendChild(a);
      a.click();
      window.setTimeout(() => {
        URL.revokeObjectURL(a.href);
        a.remove();
      }, 4000);
    }

    const hasilHtml = sections
      .map((s) => {
        // CATATAN & SARAN: label di kiri, isi di kanan (hanging list
        // via flex, bukan tab karena tab collapse di HTML).
        // Bullet dinormalisasi ke "- " HANYA bila >1 baris; value
        // 1 baris tampil polos tanpa "-" (permintaan user 2026-11-06).
        if (isSide(s.title)) {
          const label = sideLabel(s.title).replace(/:$/, '');
          const rows = s.items.length ? s.items : ['Tidak ada'];
          const sideBody = rows
            .map((it, i) => {
              const paraCls = s.para.includes(i) ? ' item-para' : '';
              const parsed = parseSideItem(it);
              const text = parsed.text || 'Tidak ada';
              const marker = parsed.marker;
              const level =
                marker === '---' || marker === '--' ? (marker === '---' ? 2 : 1) : parsed.indent;
              const displayMarker = marker === '---' || marker === '--' ? '-' : marker;
              const indentStyle = level > 0 ? ` style="margin-left:${level * 2.8}ch;"` : '';
              return (
                '<div class="catatan-item' +
                (marker ? ' has-marker' : '') +
                paraCls +
                '"' +
                indentStyle +
                '>' +
                (marker
                  ? '<span class="catatan-dash"><strong>' + esc(displayMarker) + '</strong></span>'
                  : '') +
                '<span><strong>' +
                applyInlineMarkdown(esc(text)) +
                '</strong></span>' +
                '</div>'
              );
            })
            .join('');
          return (
            '<div class="section-catatan">' +
            '<span class="catatan-label">' +
            esc(label.toUpperCase()) +
            ':</span>' +
            '<div class="catatan-list">' +
            sideBody +
            '</div>' +
            '</div>'
          );
        }
        // Section virtual ICD-O tampil tanpa judul (bare): cukup baris
        // "ICD-O : …" tanpa dobel judul "ICD-0" — tipografi bold kapital
        // lewat .section-isi-bare, memakai grup Isi (⚙️ Gaya → Isi),
        // sama dengan Catatan/Saran yang menyatu.
        // Kesimpulan, Catatan, Saran, dan ICD-O dicetak tebal sesuai format baku PA.
        // Makroskopik/Mikroskopik tetap mengikuti format editor.
        const isKesimpulan = normTitle(s.title) === 'kesimpulan';
        const isIcdo = normTitle(s.title) === 'icdo';
        const boldAll = isIcdo || isKesimpulan;
        const hasRomanSibling = s.items.some((sibling) => {
          const mk = splitListMarker(parseIndentedListLine(sibling).trimmed);
          return !!mk && /^\(?[IVXLC]+[.)]$/i.test(mk[0]);
        });

        // Makroskopik/Mikroskopik/Kesimpulan: render HTML rich editor apa
        // adanya (ol/ul/li/p/b/i/u + indentasi) — tanpa splitListMarker.
        // Font & spasi tetap dari panel ⚙️ Gaya lewat class section-isi.
        // Kolom teks item terakhir yang punya marker: baris lanjutan
        // (tanpa marker) mengikuti kolom ini agar tidak menjorok sendiri.
        let prevTextCol: { margin: number; padding: string } | null = null;
        let inlineAlign = '';
        let isi: string;
        if (s.rawHtml !== undefined && !s.bare) {
          isi =
            '<div class="section-isi rich-html' +
            (isKesimpulan ? ' section-kesimpulan' : '') +
            '">' +
            sanitizeRichHtml(s.rawHtml) +
            '</div>';
        } else {
          isi =
            '<div class="' +
            (s.bare ? 'section-isi section-isi-bare' : 'section-isi') +
            (isKesimpulan ? ' section-kesimpulan' : '') +
            (isIcdo && !s.bare ? ' section-icdo' : '') +
            '">' +
            s.items
              .map((it, i) => {
                if (s.para.includes(i)) prevTextCol = null;
                if (/^\s*>/.test(it)) prevTextCol = null;
                const paraCls = s.para.includes(i) ? ' item-para' : '';
                const parsed = parseIndentedListLine(it);
                const itemText = parsed.trimmed;
                const mk = splitListMarker(itemText);
                // Sub-poin "-" di dalam section I./II. digeser sejajar awal
                // teks setelah Romawi (2.8ch), meski server tidak membawa
                // spasi awal di baris "- …".
                const isTripleDash = mk?.[0] === '---';
                const isDoubleDash = mk?.[0] === '--';
                const isSingleDash = mk !== null && /^[-•–—*]$/.test(mk[0]);
                // Baris dash lanjutan setelah "Label: - …" disejajarkan ke dash itu.
                if (!isSingleDash) inlineAlign = '';
                else if (i > 0) {
                  const pfx = inlineDashAlignPrefix(s.items[i - 1]);
                  if (pfx) inlineAlign = pfx;
                }
                // "- " di bawah item Romawi: sejajarkan dengan posisi dash
                // pada baris "I. - ..." (1 level indent). Jangan menjorok
                // lebih dalam walau ada spasi ekstra.
                const isSubDash =
                  hasRomanSibling &&
                  isSingleDash &&
                  !isDoubleDash &&
                  !isTripleDash &&
                  parsed.indentLevel <= 1;
                const effectiveIndent =
                  s.bare || isIcdo
                    ? 0
                    : isTripleDash
                      ? hasRomanSibling
                        ? 3
                        : 2
                      : isDoubleDash
                        ? hasRomanSibling
                          ? 2
                          : 1
                        : isSubDash
                          ? 1
                          : parsed.indentLevel;
                const indentStyle =
                  effectiveIndent > 0 ? ` style="margin-left:${effectiveIndent * 2.8}ch;"` : '';
                // Baris pengantar yang dipisah baris kosong dari item
                // bernomor berikutnya → rata kiri (tidak ikut indent).
                // Bila tanpa baris kosong, tetap mengikuti indent item.
                // Indent manual (> / spasi) tetap dihormati.
                const isIntro =
                  !mk &&
                  ((/:\s*$/.test(itemText) &&
                    i + 1 < s.items.length &&
                    !!splitListMarker(parseIndentedListLine(s.items[i + 1]).trimmed) &&
                    s.para.includes(i + 1)) ||
                    (!!paraCls && effectiveIndent === 0));
                // Section 1 baris ber-dash → tampil polos tanpa "-"
                // (permintaan user 2026-11-06).
                const hasNumberedSibling = s.items.some((sibling) => {
                  const siblingParsed = parseIndentedListLine(sibling);
                  return /^[\dIVXLCa-z]+[.)]\s+/i.test(siblingParsed.trimmed);
                });
                // "1 baris tanpa dash" hanya untuk section 1 baris ber-dash;
                // multi-baris tetap tampil sebagai daftar ber-gutter.
                const hideSingleBullet =
                  s.items.length === 1 &&
                  effectiveIndent === 0 &&
                  /^[-•–—*]$/.test(mk?.[0] || '') &&
                  !hasNumberedSibling;
                if (inlineAlign && isSingleDash && mk && !s.bare) {
                  prevTextCol = null;
                  const inner =
                    '<span style="visibility:hidden">' +
                    esc(inlineAlign) +
                    '</span>' +
                    esc(mk[0]) +
                    ' ' +
                    (boldAll
                      ? '<strong>' + applyInlineMarkdown(esc(mk[1])) + '</strong>'
                      : fmtItem(mk[1]));
                  return (
                    '<div class="item-list item-inline-align' +
                    paraCls +
                    '">' +
                    (boldAll ? '<strong>' + inner + '</strong>' : inner) +
                    '</div>'
                  );
                }
                if (mk && !hideSingleBullet) {
                  const isNestedDash = mk[0] === '--' || mk[0] === '---';
                  const displayMarker = isNestedDash ? '-' : mk[0];
                  // "I. - …": baris lanjutan (wrap) sejajar huruf pertama
                  // setelah dash, bukan di bawah dash.
                  const inlineDash = /^[-•–—*](?:\s|$)/.test(mk[1]);
                  prevTextCol = {
                    margin: effectiveIndent * 2.8,
                    padding: isSubDash ? '0.61em' : inlineDash ? 'calc(2.8ch + 0.61em)' : '2.8ch',
                  };
                  const rest = boldAll
                    ? '<strong>' + applyInlineMarkdown(esc(mk[1])) + '</strong>'
                    : fmtItem(mk[1]);
                  return (
                    '<div class="item-list has-marker' +
                    (isSubDash ? ' sub-dash' : '') +
                    (inlineDash ? ' inline-dash' : '') +
                    paraCls +
                    '"' +
                    indentStyle +
                    '><span class="item-marker">' +
                    (boldAll ? '<strong>' + esc(displayMarker) + '</strong>' : esc(displayMarker)) +
                    '</span><span>' +
                    rest +
                    '</span></div>'
                  );
                }
                const plainIndentStyle =
                  prevTextCol && !isIntro && parsed.indentLevel <= 1 && !/^\s*>/.test(it)
                    ? ` style="margin-left:${prevTextCol.margin}ch;padding-left:${prevTextCol.padding};"`
                    : indentStyle;
                const plainText = hideSingleBullet ? mk[1] : itemText;
                return (
                  '<div class="item-list' +
                  paraCls +
                  (isIntro ? ' item-intro item-flush' : '') +
                  '"' +
                  plainIndentStyle +
                  '>' +
                  (boldAll
                    ? '<strong>' + applyInlineMarkdown(esc(plainText)) + '</strong>'
                    : fmtItem(plainText)) +
                  '</div>'
                );
              })
              .join('') +
            '</div>';
        }
        if (s.bare) return isi;
        // Header section utama bergaris bawah dan sejajar kiri seperti judul lain.
        const nt = normTitle(s.title);
        const u = ['makroskopik', 'mikroskopik', 'kesimpulan', 'icdo'].includes(nt) ? ' u' : '';
        const icls = nt === 'icdo' ? ' i' : '';
        return '<div class="section-judul' + u + icls + '">' + esc(s.title) + '</div>' + isi;
      })
      .join('');

    document.body.innerHTML =
      '<a href="' +
      esc(exportHref) +
      '" class="btn-back" id="btn-word">Export Word</a>' +
      '<span id="SCETAK"><button onclick="cetak()" class="btn-print">Cetak Dokumen</button></span>' +
      '<button type="button" class="no-print" id="btn-typo" title="Atur font & spasi cetakan">⚙️ Gaya</button>' +
      '<div class="t-typo no-print" id="ext-pa-typo" hidden></div>' +
      '<div class="page-a4">' +
      '<div class="head-cetak">' +
      '<div id="logo"><img src="' +
      esc(logoSrc) +
      '" alt="Logo"></div>' +
      '<div class="kop-text">' +
      kopLines
        .slice(0, 3)
        .map((l) => '<h1 class="kop-atas">' + esc(l) + '</h1>')
        .join('') +
      '<div class="kop-alamat">' +
      addrLines.map((l) => esc(l)).join('<br>') +
      '</div>' +
      '</div>' +
      '</div>' +
      '<hr class="kop-hr">' +
      '<div class="head-cetak-instansi">' +
      esc(judul) +
      '</div>' +
      '<div class="patient-info-container">' +
      infoHtml +
      '</div>' +
      '<div class="hasil-pa">' +
      hasilHtml +
      '</div>' +
      '<div class="ttd-container clearfix">' +
      '<div class="ttd-box">' +
      '<p>' +
      esc(thanks) +
      '</p>' +
      '<p>' +
      esc(dateLine) +
      '</p>' +
      (qrSrc ? '<img src="' + esc(qrSrc) + '" alt="QR Code TTD">' : '') +
      '<p style="font-weight: bold; margin-bottom: 0;">' +
      esc(docName) +
      '</p>' +
      '<p style="margin-top: 2px;">' +
      esc(nip) +
      '</p>' +
      '</div>' +
      '</div>' +
      '</div>';
    bodyScripts.forEach((s) => document.body.appendChild(s));

    // Tombol Export Word → unduh format BARU (client-side .doc);
    // fallback ke file server asli bila generate gagal.
    document.querySelector('#btn-word')?.addEventListener('click', (e) => {
      e.preventDefault();
      exportWord().catch(() => {
        window.location.href = exportHref;
      });
    });

    // Panel pengaturan tipografi (⚙️ Gaya): 5 grup × (font-size +
    // line-height), live via CSS variable, Simpan → localStorage,
    // Reset → default extension.
    const renderTypoPanel = (): void => {
      const panel = document.getElementById('ext-pa-typo');
      if (!panel) return;
      const row = (
        gkey: string,
        field: 'fs' | 'lh',
        label: string,
        min: number,
        max: number,
        step: number,
        val: number,
        unit: string,
      ): string =>
        '<label>' +
        esc(label) +
        '<input type="range" data-g="' +
        esc(gkey) +
        '" data-f="' +
        field +
        '" min="' +
        min +
        '" max="' +
        max +
        '" step="' +
        step +
        '" value="' +
        val +
        '">' +
        '<output data-o="' +
        esc(gkey + '-' + field) +
        '">' +
        esc(String(val) + unit) +
        '</output></label>';
      panel.innerHTML =
        '<h4>Gaya Cetakan PA</h4>' +
        TYPO_GROUPS.map(
          (g) =>
            '<div class="t-typo-group"><strong>' +
            esc(g.label) +
            '</strong><div class="t-typo-row">' +
            row(g.key, 'fs', 'Font (pt)', 4, 20, 0.5, typo[g.key].fs, 'pt') +
            row(g.key, 'lh', 'Spasi baris', 0.5, 2.5, 0.05, typo[g.key].lh, '') +
            '</div></div>',
        ).join('') +
        '<div class="t-typo-actions"><button type="button" data-act="save" class="primary">Simpan</button>' +
        '<button type="button" data-act="reset">Reset</button></div>' +
        '<div class="t-typo-note" data-note></div>';
      panel.querySelectorAll('input[type="range"]').forEach((el) => {
        const input = el as HTMLInputElement;
        input.addEventListener('input', () => {
          const gk = input.dataset.g as keyof PaTypo | undefined;
          const fd = input.dataset.f as 'fs' | 'lh' | undefined;
          if (!gk || !fd || !typo[gk]) return;
          typo[gk][fd] = Number(input.value);
          applyTypo();
          const out = panel.querySelector<HTMLElement>(`output[data-o="${gk}-${fd}"]`);
          if (out) out.textContent = input.value + (fd === 'fs' ? 'pt' : '');
        });
      });
      const note = panel.querySelector<HTMLElement>('[data-note]');
      panel.querySelector('[data-act="save"]')?.addEventListener('click', () => {
        const ok = saveTypo(typoStore(), typo);
        if (note) note.textContent = ok ? 'Tersimpan ✓' : 'Gagal menyimpan';
      });
      panel.querySelector('[data-act="reset"]')?.addEventListener('click', () => {
        resetTypo(typoStore());
        typo = loadTypo(typoStore());
        applyTypo();
        renderTypoPanel();
        if (note) {
          const n2 = panel.querySelector<HTMLElement>('[data-note]');
          if (n2) n2.textContent = 'Kembali ke default ✓';
        }
      });
    };
    document.querySelector('#btn-typo')?.addEventListener('click', () => {
      const panel = document.getElementById('ext-pa-typo');
      if (!panel) return;
      const willOpen = panel.hidden;
      if (willOpen) renderTypoPanel();
      panel.hidden = !willOpen;
    });

    // Buang <style>/<link> asli di-head agar tidak melawan CSS prioritas.
    // (JS/telemetri di-head dibiarkan; cetak() ikut di-re-append di body.)
    document.head.querySelectorAll('style, link[rel="stylesheet"]').forEach((el) => el.remove());

    /** --- CSS PRIORITAS (verbatim hasil_cetak_sama_v2) --- */
    const STYLE_ID = 'ext-pa-print-style';
    if (!document.getElementById(STYLE_ID)) {
      const s = document.createElement('style');
      s.id = STYLE_ID;
      s.textContent = `
        @import url('https://fonts.googleapis.com/css2?family=Roboto:ital,wght@0,100..900;1,100..900&display=swap');

        /* Pengaturan Font dan Kertas untuk Cetak */
        body {
            font-family: 'Roboto', sans-serif;
            font-size: 6pt;
            color: #000;
            line-height: 1.2;
            margin: 0;
            padding: 0;
            background-color: #f1f5f9;
        }

        .page-a4 {
            width: 210mm;
            min-height: 297mm;
            padding: 15mm 20mm;
            margin: 20px auto;
            background: white;
            box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.1);
            box-sizing: border-box;
            border-radius: 4px;
            overflow-wrap: anywhere;
            word-break: break-word;
        }

        /* User Header Styles */
        .head-cetak {
            display: flex;
            align-items: center;
            justify-content: center;
            gap: 30px;
            margin-bottom: 5px;
            width: 100%;
        }

        #logo img {
            height: 90px;
            width: auto;
        }

        .kop-text {
            text-align: center;
        }

        .kop-atas {
            font-size: var(--pa-kop-fs, 16pt);
            margin: 0;
            line-height: var(--pa-kop-lh, 1.2);
            font-weight: bold;
            color: #000;
        }

        .kop-alamat {
            font-size: var(--pa-alamat-fs, 7.5pt);
            margin-top: 5px;
            color: #334155;
            line-height: var(--pa-kop-lh, 1.3);
        }

        hr.kop-hr {
            border: none;
            border-top: 2px solid #000;
            margin: 10px 0;
            width: 100%;
        }

        .head-cetak-instansi {
            font-size: var(--pa-judul-lap-fs, 12pt);
            font-weight: bold;
            text-align: center;
            margin: 15px 0 20px 0;
            text-decoration: underline;
            text-transform: uppercase;
            line-height: var(--pa-kop-lh, 1.2);
        }

        /* Kontainer utama dengan 2 kolom */
        .patient-info-container {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 10px 40px;
            font-family: Arial, sans-serif;
            max-width: 900px;
        }

        /* Tata letak untuk setiap baris data (Label : Nilai) */
        .info-item {
            display: grid;
            grid-template-columns: 110px 15px 1fr;
            align-items: start;
        }

        .info-label {
            font-weight: 500;
        }

        .info-colon {
            text-align: center;
        }

        /* Responsif: Ubah jadi 1 kolom di layar HP (lebar maksimal 768px) */
        @media (max-width: 768px) {
            .patient-info-container {
                grid-template-columns: 1fr;
            }
        }

        /* Result Sections */
        .hasil-pa {
            margin-top: 20px;
        }

        .hasil-title {
            text-align: center;
            font-weight: bold;
            font-size: 8pt;
            margin-bottom: 20px;
            text-decoration: underline;
        }

        .section-judul {
            font-weight: bold;
            margin-top: 12px;
            font-size: 6pt;
            text-transform: uppercase;
        }

        /* Garis bawah hanya untuk header Makroskopik/Mikroskopik/Kesimpulan
           (permintaan user 2026-11-06). */
        .section-judul.u {
            text-decoration: underline;
        }

        .section-isi {
            margin-top: 8px;
            text-align: justify;
            line-height: 1.25;
        }

        .item-list {
            margin-bottom: 12px;
        }

        .group-title {
            margin-bottom: 6px;
            font-weight: 500;
        }

        .empty-field {
            color: #9ca3af;
            font-style: italic;
        }

        /* Signature Section */
        .ttd-container {
            margin-top: 15px;
        }

        .ttd-box {
            float: right;
            width: 300px;
            text-align: center;
            font-size: var(--pa-ttd-fs, 6pt);
            line-height: var(--pa-ttd-lh, 1.2);
        }

        .ttd-box p {
            margin: 5px 0;
        }

        .clearfix::after {
            content: "";
            clear: both;
            display: table;
        }

        @media print {
            body {
                background-color: transparent;
                padding: 0;
            }

            .page-a4 {
                margin: 0;
                box-shadow: none;
                width: 100%;
                padding: 10mm;
                overflow-wrap: anywhere;
                word-break: break-word;
            }

            .nav-container,
            .nav-button,
            .btn-print,
            .btn-back {
                display: none !important;
            }
        }

        /* Buttons */
        .nav-button {
            display: inline-block;
            padding: 10px 20px;
            background-color: #64748b;
            color: white;
            text-decoration: none;
            border-radius: 6px;
            font-weight: bold;
            margin: 20px;
            transition: background 0.2s;
        }

        .nav-button:hover {
            background-color: #475569;
        }

        .btn-print {
            position: fixed;
            top: 20px;
            right: 20px;
            background: #1e293b;
            color: white;
            border: none;
            padding: 10px 20px;
            border-radius: 6px;
            cursor: pointer;
            font-family: 'Roboto', sans-serif;
            font-weight: 500;
            transition: background 0.2s;
        }

        .btn-print:hover {
            background: #0f172a;
        }

        .btn-back {
            position: fixed;
            top: 20px;
            right: 170px;
            background: #64748b;
            color: white;
            border: none;
            padding: 10px 20px;
            border-radius: 6px;
            cursor: pointer;
            font-family: 'Roboto', sans-serif;
            font-weight: 500;
            transition: background 0.2s;
            text-decoration: none;
            display: inline-flex;
            align-items: center;
            gap: 6px;
        }

        .btn-back:hover {
            background: #475569;
        }

        /* === OVERRIDE: QR sedang + info rapat + print 2 kolom ===
           Layout tetap prioritas; hanya: QR 80px, jarak baris info
           rapat, info pasien tetap grid 2 kolom saat cetak. */
        .ttd-box img {
            width: 80px;
            height: 80px;
        }

        .patient-info-container {
            font-size: var(--pa-pasien-fs, 4pt);
            line-height: var(--pa-pasien-lh, 1);
            gap: 4px 40px;
            border: 1px solid #000;
            padding: 10px 12px;
        }

        @media print {
            .patient-info-container {
                grid-template-columns: 1fr 1fr !important;
            }

            .section-judul {
                break-after: avoid;
            }
        }

        .section-judul {
            font-size: var(--pa-judul-fs, 6pt);
            line-height: var(--pa-judul-lh, 1.2);
        }

        .section-isi {
            font-size: var(--pa-isi-fs, 5pt);
            line-height: var(--pa-isi-lh, 1.25);
        }

        /* Isi Kesimpulan: grup gaya sendiri, tebal sesuai format baku PA. */
        .section-kesimpulan {
            font-size: var(--pa-kesimpulan-fs, 5pt);
            line-height: var(--pa-kesimpulan-lh, 1.25);
            font-weight: bold;
        }

        /* Format penuh bawaan rich editor untuk Makroskopik, Mikroskopik,
           Kesimpulan, Catatan, dan Saran (ol/ul/li/p/blockquote + indentasi). */
        .rich-html p,
        .rich-html div {
            margin: 0 0 4px 0;
        }

        .rich-html ol,
        .rich-html ul {
            margin: 0 0 6px 0;
            padding-left: 22px;
        }

        .rich-html ol.rich-roman {
            list-style-type: upper-roman;
        }

        .rich-html ol ol,
        .rich-html ol ul,
        .rich-html ul ol,
        .rich-html ul ul {
            margin: 4px 0 4px 0;
            padding-left: 20px;
        }

        .rich-html li {
            margin-bottom: 4px;
        }

        .rich-html blockquote {
            margin: 0 0 6px 22px;
            padding: 0;
            border: none;
        }

        /* Baris kosong dari Enter / <p><br></p> / <p>&nbsp;</p> / <br><br>.
           display:block agar bekerja sebagai <div> (antar blok) maupun <span> (di dalam <p>/<li>). */
        .rich-html .rich-blank-line {
            display: block;
            height: 1em;
            min-height: 1em;
            line-height: inherit;
            margin: 0;
            padding: 0;
            user-select: none;
        }

        /* Kesimpulan, Catatan, Saran, ICD-O: tebal sesuai format baku PA. */
        .section-isi.rich-html.section-kesimpulan {
            font-weight: bold;
        }

        /* Samakan bobot bold antar section. <b>/<strong> di dalam section
           yang sudah bold memakai bolder bawaan browser sehingga naik ke
           900 (Saran/ICD-O), sedangkan Kesimpulan dari rich editor tetap
           700 — terlihat berbeda. Paksa semuanya 700 (format baku PA). */
        .section-kesimpulan :is(b, strong),
        .section-icdo :is(b, strong),
        .section-isi-bare :is(b, strong),
        .section-catatan :is(b, strong) {
            font-weight: bold;
        }

        /* Isi ICD-O yang dirender server DENGAN judul section sendiri:
           menyatu dengan Catatan/Saran → ikut grup Isi yang sama
           (user 2026-11-06), selalu bold.
           Varian tanpa judul memakai .section-isi-bare (grup Isi sama). */
        .section-icdo {
            font-size: var(--pa-isi-fs, 5pt);
            font-weight: bold;
            line-height: var(--pa-isi-lh, 1.25);
        }

        /* Header ICD-O sejajar dengan judul section lain. */
        .section-judul.i {
            font-size: var(--pa-judul-fs, 6pt);
            line-height: var(--pa-judul-lh, 1.2);
        }

        /* Hanging indent: baris bernomor/berpoin — penanda di kolom
           kiri tetap, teks lanjutan sejajar di bawah teks. */
        /* Hanging indent: penanda (I., II., VII., ...) di kolom kiri tetap
           (posisi absolut), teks paragraf mulai di indent tetap sehingga
           baris lanjutan & antar item sejajar meski lebar penanda beda. */
        .item-list.has-marker {
            position: relative;
            padding-left: 2.8ch;
        }

        /* Sub-poin "-" di dalam section Romawi: penanda ikut gutter 2.8ch,
           teks mulai tepat setelah "- " agar sejajar dengan teks pada baris
           "I. - …" (lebar "- " ≈ 0.61em di Arial). */
        .item-list.has-marker.sub-dash {
            padding-left: 0.61em;
        }

        /* "I. - …": baris lanjutan (wrap) sejajar huruf pertama setelah
           dash, bukan di bawah dash. */
        .item-list.has-marker.inline-dash {
            padding-left: calc(2.8ch + 0.61em);
            text-indent: -0.61em;
        }

        .item-marker {
            position: absolute;
            left: 0;
            top: 0;
            white-space: nowrap;
        }

        /* Baris tanpa penomoran tetap rata kiri (jangan auto-tab).
           Untuk geser kanan manual tanpa nomor/poin gunakan sintaks:
           "> teks" (level 1), ">> teks" (level 2), atau indent spasi. */
        .section-isi:not(.section-isi-bare):has(.item-list.has-marker) .item-list.item-intro,
        .section-isi:not(.section-isi-bare):has(.item-list.has-marker) .item-list.item-flush {
            padding-left: 0;
        }

        .item-list {
            margin-bottom: 6px;
        }

        /* Awal paragraf baru (baris kosong di input): jeda baris kosong. */
        .item-list.item-para {
            margin-top: 10px;
        }

        /* ICD-O tanpa judul (bare, id=154696): "ICD-O : …" saja tanpa
           dobel judul "ICD-0" — font, margin & padding sama persis
           seperti section-judul (minus garis bawah), dan memakai grup
           Isi yang sama dengan Catatan/Saran (user 2026-11-06). */
        .section-isi-bare {
            margin: 12px 0 0;
            padding: 0;
            font-size: var(--pa-isi-fs, 5pt);
            font-weight: bold;
            line-height: var(--pa-isi-lh, 1.25);
            text-transform: uppercase;
        }

        .section-isi-bare .item-list {
            margin: 0;
            padding: 0;
        }

        /* CATATAN & SARAN: label di kiri tetap bold, isi di kanan murni
           mengikuti rich editor. Fallback halaman lama tetap memakai list
           gantung (baris lanjutan rata di bawah dash pertama). */
        .section-catatan {
            display: flex !important;
            align-items: flex-start;
            gap: 8px;
            margin-top: 12px;
            font-size: var(--pa-isi-fs, 5pt);
            font-weight: bold;
            line-height: var(--pa-isi-lh, 1.25);
            text-align: justify;
        }

        .catatan-label {
            flex-shrink: 0;
            font-weight: bold;
            font-size: var(--pa-isi-fs, 5pt);
            line-height: var(--pa-isi-lh, 1.25);
            text-transform: uppercase;
        }

        .catatan-body {
            flex: 1;
            min-width: 0;
            font-weight: bold;
        }

        .catatan-list {
            display: flex;
            flex-direction: column;
            gap: 4px;
            flex: 1;
            min-width: 0;
            font-weight: normal;
        }

        .catatan-item {
            display: flex;
            gap: 6px;
        }

        .catatan-dash {
            flex-shrink: 0;
        }

        /* Panel pengaturan tipografi (tombol ⚙️ Gaya) — no-print. */
        #btn-typo {
            position: fixed;
            top: 70px;
            right: 20px;
            background: #1e293b;
            color: white;
            border: none;
            padding: 10px 20px;
            border-radius: 6px;
            cursor: pointer;
            font-family: 'Roboto', sans-serif;
            font-weight: 500;
            z-index: 9999;
        }
        #btn-typo:hover { background: #0f172a; }
        .t-typo {
            position: fixed;
            top: 120px;
            right: 20px;
            width: 280px;
            max-height: 70vh;
            overflow-y: auto;
            background: white;
            border: 1px solid #cbd5e1;
            border-radius: 8px;
            box-shadow: 0 10px 25px rgba(0, 0, 0, 0.18);
            padding: 12px 14px;
            z-index: 9999;
            font-family: 'Roboto', sans-serif;
        }
        .t-typo h4 { margin: 0 0 8px; font-size: 13px; }
        .t-typo-group { margin-bottom: 10px; border-top: 1px solid #e2e8f0; padding-top: 8px; }
        .t-typo-group > strong { display: block; font-size: 12px; margin-bottom: 4px; }
        .t-typo-row { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
        .t-typo-row label { display: flex; flex-direction: column; font-size: 11px; color: #475569; gap: 2px; }
        .t-typo-row input[type="range"] { width: 100%; }
        .t-typo-row output { font-size: 11px; color: #0f172a; font-weight: 600; }
        .t-typo-actions { display: flex; gap: 8px; margin-top: 4px; }
        .t-typo-actions button {
            flex: 1;
            border: 1px solid #cbd5e1;
            background: #f8fafc;
            border-radius: 6px;
            padding: 6px 0;
            font-size: 12px;
            cursor: pointer;
        }
        .t-typo-actions button.primary { background: #1e293b; color: white; border-color: #1e293b; }
        .t-typo-note { font-size: 11px; color: #15803d; min-height: 16px; margin-top: 6px; }
        @media print { .no-print { display: none !important; } }
      `;
      document.head.appendChild(s);
    }
  }

  // Jalankan segera jika tanda sudah ada; jika belum, polling sebentar.
  const t0 = Date.now();
  const iv = window.setInterval(() => {
    if (document.documentElement.getAttribute('data-ext-pa-print') === '1') {
      window.clearInterval(iv);
      apply().catch(() => {});
    } else if (Date.now() - t0 > 5000) {
      window.clearInterval(iv); // fitur tidak aktif -> biarkan halaman default
    }
  }, 200);
});
