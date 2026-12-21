import { Editor } from '@tiptap/core';
import { Fragment } from '@tiptap/pm/model';
import { TextSelection } from '@tiptap/pm/state';
import StarterKit from '@tiptap/starter-kit';
import { BulletList, OrderedList } from '@tiptap/extension-list';
import { decodePaEntities } from './paEntities.js';
import { normalizeGluedListMarker } from './paList.js';

const OL_STYLE_MAP: Record<string, string> = {
  '1': 'decimal',
  I: 'upper-roman',
  i: 'lower-roman',
  A: 'upper-alpha',
  a: 'lower-alpha',
};

const CSS_TO_OL_TYPE: Record<string, string> = {
  decimal: '1',
  'upper-roman': 'I',
  'lower-roman': 'i',
  'upper-alpha': 'A',
  'lower-alpha': 'a',
};

const PaOrderedList = OrderedList.extend({
  addAttributes() {
    return {
      start: {
        default: 1,
        parseHTML: (el) => {
          const val = el.getAttribute('start');
          return val ? parseInt(val, 10) || 1 : 1;
        },
        renderHTML: (attrs) => (attrs.start && attrs.start !== 1 ? { start: attrs.start } : {}),
      },
      type: {
        default: '1',
        parseHTML: (el) => {
          const t = el.getAttribute('type');
          if (t && OL_STYLE_MAP[t]) return t;
          const cssType = (el as HTMLElement).style?.listStyleType;
          if (cssType && CSS_TO_OL_TYPE[cssType]) return CSS_TO_OL_TYPE[cssType];
          if (el.classList.contains('rich-roman')) return 'I';
          return '1';
        },
        renderHTML: (attrs) => {
          const t = OL_STYLE_MAP[attrs.type] ? attrs.type : '1';
          const out: Record<string, string> = {
            type: t,
            style: `list-style-type:${OL_STYLE_MAP[t]};`,
          };
          if (t === 'I') out.class = 'rich-roman';
          return out;
        },
      },
    };
  },
});

const PaBulletList = BulletList.extend({
  addAttributes() {
    return {
      bulletStyle: {
        default: 'dash',
        parseHTML: (el) => (el.getAttribute('data-bullet') === 'disc' ? 'disc' : 'dash'),
        renderHTML: (attrs) =>
          attrs.bulletStyle === 'disc'
            ? { 'data-bullet': 'disc' }
            : { 'data-bullet': 'dash', class: 'pa-dash-list' },
      },
    };
  },
});

function escapeHtml(s: string): string {
  return s.replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string,
  );
}

function toRoman(n: number): string {
  const table: Array<[number, string]> = [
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
  let v = Math.max(1, Math.floor(n));
  let out = '';
  for (const [num, sym] of table) {
    while (v >= num) {
      out += sym;
      v -= num;
    }
  }
  return out;
}

/** Ubah marker inline gaya PA (*tebal*, _miring_, __garis bawah__) jadi tag. */
function inlineMarkersToHtml(text: string): string {
  return (
    escapeHtml(text)
      // \* dan \_ adalah teks literal, bukan marker format.
      .replace(/[\uE000\uE001]/g, '')
      .replace(/\\\*/g, '\uE000')
      .replace(/\\_/g, '\uE001')
      .replace(/\*\*\*(.+?)\*\*\*/g, '<strong><em>$1</em></strong>')
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/(?<!\*)\*(?!\s)([^*\n]+?)(?<!\s)\*(?!\*)/g, '<strong>$1</strong>')
      .replace(/__(.+?)__/g, '<u>$1</u>')
      .replace(/(?<!_)_(?!\s)([^_\n]+?)(?<!\s)_(?!_)/g, '<em>$1</em>')
      .replace(/\uE000/g, '*')
      .replace(/\uE001/g, '_')
  );
}

function romanToNumber(s: string): number {
  const vals: Record<string, number> = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 };
  let total = 0;
  const up = s.toUpperCase();
  for (let i = 0; i < up.length; i++) {
    const cur = vals[up[i]] ?? 0;
    const next = vals[up[i + 1]] ?? 0;
    total += cur < next ? -cur : cur;
  }
  return total || 1;
}

function markerToNumber(mk: string, type: string): number {
  if (type === 'I' || type === 'i') return romanToNumber(mk);
  if (type === 'A') return mk.toUpperCase().charCodeAt(0) - 64;
  if (type === 'a') return mk.toLowerCase().charCodeAt(0) - 96;
  return parseInt(mk, 10) || 1;
}

type ListKind = 'ol' | 'ul';

interface ListFrame {
  el: HTMLElement;
  kind: ListKind;
  type: string;
  level: number;
  lastLi: HTMLElement | null;
  start: number;
  count: number;
}

const LEGACY_HTML_RE = /<(?:p|div|ol|ul|li|h[1-6]|blockquote)\b/i;
const ALLOWED_LEGACY_TAGS = new Set([
  'P',
  'DIV',
  'BR',
  'B',
  'STRONG',
  'I',
  'EM',
  'U',
  'OL',
  'UL',
  'LI',
  'BLOCKQUOTE',
]);
const ALLOWED_LEGACY_ATTRS: Record<string, Set<string>> = {
  OL: new Set(['type', 'start', 'class']),
  UL: new Set(['data-bullet', 'class']),
};

/**
 * Sanitasi HTML lama dari versi editor sebelumnya: hanya tag/atribut yang
 * dikenal schema editor yang dipertahankan. Tag tak dikenal di-unwrap
 * (isinya tetap), gambar jadi teks alt, <hr> jadi baris baru.
 */
export function sanitizeLegacyHtml(html: string): string {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const walk = (parent: Element): void => {
    for (const child of Array.from(parent.children)) {
      const tag = child.tagName;
      if (!ALLOWED_LEGACY_TAGS.has(tag)) {
        if (tag === 'IMG') {
          const alt = child.getAttribute('alt') || '';
          child.replaceWith(doc.createTextNode(alt ? `[${alt}]` : ''));
        } else if (tag === 'HR') {
          child.replaceWith(doc.createElement('br'));
        } else if (
          [
            'SCRIPT',
            'STYLE',
            'IFRAME',
            'OBJECT',
            'EMBED',
            'LINK',
            'META',
            'NOSCRIPT',
            'TEMPLATE',
          ].includes(tag)
        ) {
          child.remove();
        } else {
          // Sanitasi isi dulu sebelum unwrap: node hasil pindahan tidak
          // akan dikunjungi lagi oleh iterasi snapshot di atas.
          walk(child);
          const frag = doc.createDocumentFragment();
          while (child.firstChild) frag.appendChild(child.firstChild);
          child.replaceWith(frag);
        }
        continue;
      }
      for (const attr of Array.from(child.attributes)) {
        const allowed = ALLOWED_LEGACY_ATTRS[tag];
        if (!allowed || !allowed.has(attr.name.toLowerCase())) child.removeAttribute(attr.name);
      }
      walk(child);
    }
  };
  walk(doc.body);
  return doc.body.innerHTML;
}

/**
 * Marker teks PA → HTML Tiptap (untuk tampilan WYSIWYG).
 * Mendukung: I./II. (romawi), 1. (angka), a. (huruf), - / -- / --- (dash),
 * • (titik), > (indent manual), marker inline, dan baris kosong.
 * Data HTML lama dari versi sebelumnya disanitasi dulu.
 */
export function markersToHtml(raw: string): string {
  const rawText = (raw || '').replace(/\r\n?/g, '\n');
  if (!rawText.trim()) return '';
  // Deteksi HTML lama pada nilai MENTAH (bukan hasil decode) agar teks
  // literal seperti "&lt;p&gt;" tidak berubah jadi markup.
  if (LEGACY_HTML_RE.test(rawText)) {
    return sanitizeLegacyHtml(decodePaEntities(rawText));
  }
  const decoded = decodePaEntities(rawText);

  const root = document.createElement('div');
  const listStack: ListFrame[] = [];
  let paraLines: string[] = [];

  const flushPara = (): void => {
    if (!paraLines.length) return;
    const p = document.createElement('p');
    p.innerHTML = paraLines.join('<br>');
    root.appendChild(p);
    paraLines = [];
  };

  const closeLists = (): void => {
    listStack.length = 0;
  };

  const attachList = (kind: ListKind, type: string, level: number, ordinal: number): ListFrame => {
    const matches = (top: ListFrame): boolean =>
      top.level === level &&
      top.kind === kind &&
      top.type === type &&
      (kind !== 'ol' || top.start + top.count === ordinal);
    while (listStack.length) {
      const top = listStack[listStack.length - 1];
      if (top.level < level) break;
      if (matches(top)) return top;
      listStack.pop();
    }
    const top = listStack[listStack.length - 1];
    if (top && matches(top)) return top;

    const el = document.createElement(kind);
    if (kind === 'ol') {
      el.setAttribute('type', type);
      if (type === 'I') el.className = 'rich-roman';
      if (ordinal > 1) el.setAttribute('start', String(ordinal));
    } else if (type === 'disc') {
      el.setAttribute('data-bullet', 'disc');
    } else {
      el.setAttribute('data-bullet', 'dash');
      el.className = 'pa-dash-list';
    }
    if (top && top.lastLi) top.lastLi.appendChild(el);
    else root.appendChild(el);
    const frame: ListFrame = {
      el,
      kind,
      type,
      level,
      lastLi: null,
      start: kind === 'ol' ? ordinal : 1,
      count: 0,
    };
    listStack.push(frame);
    return frame;
  };

  const addListItem = (
    kind: ListKind,
    type: string,
    level: number,
    html: string,
    ordinal = 1,
  ): void => {
    const frame = attachList(kind, type, level, ordinal);
    const li = document.createElement('li');
    li.innerHTML = html;
    frame.el.appendChild(li);
    frame.lastLi = li;
    frame.count++;
  };

  const makeQuote = (depth: number, html: string): void => {
    let parent: HTMLElement = root;
    for (let d = 0; d < depth; d++) {
      const bq = document.createElement('blockquote');
      parent.appendChild(bq);
      parent = bq;
    }
    const p = document.createElement('p');
    p.innerHTML = html;
    parent.appendChild(p);
  };

  for (const rawLine of decoded.split('\n')) {
    const line = rawLine.replace(/\t/g, '  ');
    const startTrimmed = line.trimStart();
    const leading = line.length - startTrimmed.length;
    const trimmed = normalizeGluedListMarker(startTrimmed);
    const indentLevel = Math.floor(leading / 2);

    if (!trimmed.trim()) {
      flushPara();
      closeLists();
      root.appendChild(document.createElement('p'));
      continue;
    }

    const quoteMatch = trimmed.match(/^(>{1,3})\s+(.*)$/);
    if (quoteMatch) {
      flushPara();
      closeLists();
      makeQuote(indentLevel + quoteMatch[1].length, inlineMarkersToHtml(quoteMatch[2]));
      continue;
    }

    const dashMatch = trimmed.match(/^(-{1,3})(?:\s+(.*)|\s*)$/);
    if (dashMatch) {
      flushPara();
      const level = indentLevel + dashMatch[1].length - 1;
      addListItem('ul', 'dash', level, inlineMarkersToHtml(dashMatch[2] ?? ''));
      continue;
    }

    const discMatch = trimmed.match(/^([•–—*])(?:\s+(.*)|\s*)$/);
    if (discMatch) {
      flushPara();
      const type = discMatch[1] === '•' ? 'disc' : 'dash';
      addListItem('ul', type, indentLevel, inlineMarkersToHtml(discMatch[2] ?? ''));
      continue;
    }

    const ordMatch = trimmed.match(/^([IVXLC]+|\d+|[a-zA-Z])[.)](?:\s+(.*)|\s*)$/);
    if (ordMatch) {
      flushPara();
      const mk = ordMatch[1];
      let type = '1';
      if (/^[IVXLC]+$/.test(mk)) type = 'I';
      else if (/^\d+$/.test(mk)) type = '1';
      else if (/^[a-z]$/.test(mk)) type = 'a';
      else if (/^[A-Z]$/.test(mk)) type = 'A';
      addListItem(
        'ol',
        type,
        indentLevel,
        inlineMarkersToHtml(ordMatch[2] ?? ''),
        markerToNumber(mk, type),
      );
      continue;
    }

    closeLists();
    if (indentLevel > 0) {
      flushPara();
      makeQuote(indentLevel, inlineMarkersToHtml(trimmed));
    } else {
      paraLines.push(inlineMarkersToHtml(trimmed));
    }
  }

  flushPara();
  return root.innerHTML;
}

function wrapInline(inner: string, open: string, close: string): string {
  if (!inner.trim()) return inner;
  const m = inner.match(/^(\s*)([\s\S]*?)(\s*)$/);
  const lead = m ? m[1] : '';
  const core = m ? m[2] : inner;
  const trail = m ? m[3] : '';
  if (!core) return inner;
  return lead + open + core + close + trail;
}

function inlineHtmlToMarkers(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) {
    // Escape marker literal agar tidak berubah makna saat dibaca ulang.
    return (node.nodeValue || '').replace(/\u00a0/g, ' ').replace(/([*_])/g, '\\$1');
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return '';
  const el = node as HTMLElement;
  const tag = el.tagName;
  if (tag === 'BR') return '\n';
  const inner = Array.from(el.childNodes).map(inlineHtmlToMarkers).join('');
  switch (tag) {
    case 'STRONG':
    case 'B':
      return inner
        .split('\n')
        .map((seg) => wrapInline(seg, '*', '*'))
        .join('\n');
    case 'EM':
    case 'I':
      return inner
        .split('\n')
        .map((seg) => wrapInline(seg, '_', '_'))
        .join('\n');
    case 'U':
      return inner
        .split('\n')
        .map((seg) => wrapInline(seg, '__', '__'))
        .join('\n');
    default:
      return inner;
  }
}

/**
 * HTML Tiptap → marker teks PA (format yang sudah dicerna pipeline cetak &
 * export Word, jadi output tetap rapi seperti Word tanpa ubah pipeline).
 */
export function htmlToMarkers(html: string): string {
  // DOMParser = dokumen inert: tidak ada eksekusi script/img saat parsing.
  const wrap = new DOMParser().parseFromString(html || '', 'text/html').body;
  const lines: string[] = [];

  const serializeList = (listEl: HTMLElement, depth: number, ulDepth: number): void => {
    const kind: ListKind = listEl.tagName === 'OL' ? 'ol' : 'ul';
    let type = '1';
    if (kind === 'ol') {
      const attr = (listEl.getAttribute('type') || '').trim();
      const styleType = (listEl.style?.listStyleType || '').toLowerCase();
      if (attr && /^[IiAa1]$/.test(attr)) type = attr;
      else if (listEl.classList.contains('rich-roman') || styleType.includes('roman')) type = 'I';
      else if (styleType.includes('alpha')) type = 'a';
    } else {
      type = listEl.getAttribute('data-bullet') === 'disc' ? 'disc' : 'dash';
    }
    const items = Array.from(listEl.children).filter((c) => c.tagName === 'LI') as HTMLElement[];
    items.forEach((li, idx) => {
      let inlineBuf = '';
      const nestedLists: HTMLElement[] = [];
      Array.from(li.childNodes).forEach((child) => {
        if (child.nodeType === Node.ELEMENT_NODE) {
          const ce = child as HTMLElement;
          if (ce.tagName === 'OL' || ce.tagName === 'UL') {
            nestedLists.push(ce);
            return;
          }
          if (ce.tagName === 'P') {
            const pText = Array.from(ce.childNodes).map(inlineHtmlToMarkers).join('');
            inlineBuf += (inlineBuf ? '\n' : '') + pText;
            return;
          }
        }
        inlineBuf += inlineHtmlToMarkers(child);
      });
      const content = inlineBuf.replace(/^\n+|\n+$/g, '');
      let marker: string;
      if (kind === 'ul') {
        if (type === 'disc') marker = (ulDepth > 0 ? '  '.repeat(ulDepth) : '') + '•';
        // depth (bukan ulDepth) agar ul di bawah item Romawi tetap bertingkat.
        else marker = '-'.repeat(Math.min(depth + 1, 3));
      } else {
        const start = parseInt(listEl.getAttribute('start') || '1', 10) || 1;
        const n = start + idx;
        let mk: string;
        if (type === 'I') mk = toRoman(n);
        else if (type === 'i') mk = toRoman(n).toLowerCase();
        else if (type === 'A') mk = String.fromCharCode(65 + ((n - 1) % 26));
        else if (type === 'a') mk = String.fromCharCode(97 + ((n - 1) % 26));
        else mk = String(n);
        marker = (depth > 0 ? '  '.repeat(depth) : '') + mk + '.';
      }
      content.split('\n').forEach((cl, ci) => {
        if (ci === 0) lines.push(`${marker} ${cl}`.replace(/\s+$/, ''));
        // Baris lanjutan tanpa indent agar tidak dibaca sebagai blockquote
        // saat dibuka ulang; teks tetap utuh sebagai paragraf lanjutan.
        else lines.push(cl.replace(/\s+$/, ''));
      });
      const childUlDepth = kind === 'ul' ? ulDepth + 1 : ulDepth;
      nestedLists.forEach((nl) => serializeList(nl, depth + 1, childUlDepth));
    });
  };

  const walk = (container: HTMLElement, quoteDepth = 0): void => {
    const emit = (line: string): void => {
      lines.push(quoteDepth > 0 ? '>'.repeat(quoteDepth) + ' ' + line : line);
    };
    Array.from(container.childNodes).forEach((node) => {
      if (node.nodeType === Node.TEXT_NODE) {
        const t = (node.nodeValue || '').trim();
        if (t) emit(t);
        return;
      }
      if (node.nodeType !== Node.ELEMENT_NODE) return;
      const el = node as HTMLElement;
      const tag = el.tagName;
      if (tag === 'OL' || tag === 'UL') {
        const start = lines.length;
        serializeList(el, 0, 0);
        if (quoteDepth > 0) {
          for (let i = start; i < lines.length; i++) {
            lines[i] = '>'.repeat(quoteDepth) + ' ' + lines[i];
          }
        }
        return;
      }
      if (tag === 'BLOCKQUOTE') {
        walk(el, quoteDepth + 1);
        return;
      }
      if (tag === 'P' || tag === 'DIV' || /^H[1-6]$/.test(tag)) {
        const text = Array.from(el.childNodes).map(inlineHtmlToMarkers).join('');
        if (!text.replace(/\n/g, '').trim()) {
          emit('');
          return;
        }
        text
          .replace(/\n+$/g, '')
          .split('\n')
          .forEach((l) => emit(l.replace(/\s+$/, '')));
        return;
      }
      const text = inlineHtmlToMarkers(el);
      if (text.trim()) emit(text.replace(/\s+$/, ''));
    });
  };
  walk(wrap);

  const out = lines
    .join('\n')
    .replace(/[ \t]+$/gm, '')
    .replace(/^\n+|\n+$/g, '');
  return out;
}

export const PA_RICH_EDITOR_CSS = `
  .pa-rte-wrap {
    border: 1px solid #cbd5e1;
    border-radius: 6px;
    background: #fff;
    overflow: hidden;
    font-family: Arial, sans-serif;
    width: 100%;
    max-width: 100%;
    box-sizing: border-box;
  }
  .pa-rte-toolbar {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
    padding: 6px 8px;
    background: #f8fafc;
    border-bottom: 1px solid #cbd5e1;
    align-items: center;
  }
  .pa-rte-btn {
    border: 1px solid #cbd5e1;
    background: #fff;
    color: #0f172a;
    border-radius: 4px;
    padding: 3px 8px;
    font-size: 12px;
    line-height: 1.4;
    cursor: pointer;
    font-weight: 500;
  }
  .pa-rte-btn:hover { background: #e2e8f0; }
  .pa-rte-btn.is-active {
    background: #1e293b;
    color: #fff;
    border-color: #1e293b;
  }
  .pa-rte-btn:disabled { opacity: 0.45; cursor: not-allowed; }
  .pa-rte-sep {
    width: 1px;
    height: 18px;
    background: #cbd5e1;
    margin: 0 2px;
  }
  .pa-rte-content .ProseMirror {
    min-height: 110px;
    padding: 10px 12px;
    outline: none;
    font-size: 13px;
    line-height: 1.45;
    color: #0f172a;
    text-align: justify;
    text-transform: none !important;
  }
  .pa-rte-content .ProseMirror p { margin: 0 0 4px 0; }
  .pa-rte-content .ProseMirror li > p { margin: 0; }
  .pa-rte-content .ProseMirror ol,
  .pa-rte-content .ProseMirror ul {
    margin: 0 0 4px 0;
    padding-left: 1.8em;
  }
  .pa-rte-content .ProseMirror ol.rich-roman { list-style-type: upper-roman; }
  .pa-rte-content .ProseMirror ul.pa-dash-list {
    list-style-type: none;
    padding-left: 1.4em;
  }
  .pa-rte-content .ProseMirror ul.pa-dash-list > li { position: relative; }
  .pa-rte-content .ProseMirror ul.pa-dash-list > li::before {
    content: '-';
    position: absolute;
    left: -1.1em;
    top: 0;
  }
`;

interface MountedEditor {
  ta: HTMLTextAreaElement;
  editor: Editor;
  wrap: HTMLElement;
  invalidHandler?: (event: Event) => void;
  submitHandler?: () => void;
}

const mountedEditors: MountedEditor[] = [];

/** Buang editor yang wrapper-nya sudah lepas dari DOM (re-render/PJAX). */
function pruneMountedEditors(): void {
  for (let i = mountedEditors.length - 1; i >= 0; i--) {
    const m = mountedEditors[i];
    if (m.wrap.isConnected) continue;
    if (m.invalidHandler) m.ta.removeEventListener('invalid', m.invalidHandler);
    if (m.submitHandler && m.ta.form) m.ta.form.removeEventListener('submit', m.submitHandler);
    m.editor.destroy();
    if (m.ta.dataset.extRteMounted === '1') delete m.ta.dataset.extRteMounted;
    mountedEditors.splice(i, 1);
  }
}

window.addEventListener('pagehide', (event) => {
  // Saat masuk bfcache halaman bisa dipulihkan; jangan matikan editor.
  if (event.persisted) return;
  for (const m of mountedEditors) {
    if (m.invalidHandler) m.ta.removeEventListener('invalid', m.invalidHandler);
    if (m.submitHandler && m.ta.form) m.ta.form.removeEventListener('submit', m.submitHandler);
    m.editor.destroy();
  }
  mountedEditors.length = 0;
});

export function mountPaRichEditors(): void {
  pruneMountedEditors();
  if (!document.getElementById('ext-pa-rte-style')) {
    const style = document.createElement('style');
    style.id = 'ext-pa-rte-style';
    style.textContent = PA_RICH_EDITOR_CSS;
    document.head.appendChild(style);
  }

  const fieldRe = /(makroskopi[ks]|mikroskopi[ks]|kesimpulan|catatan|saran)/i;
  const targets = new Set<HTMLTextAreaElement>();

  document.querySelectorAll<HTMLTextAreaElement>('textarea').forEach((ta) => {
    const key = `${ta.name || ''} ${ta.id || ''}`;
    if (fieldRe.test(key)) targets.add(ta);
  });

  document.querySelectorAll('th, td').forEach((cell) => {
    const label = (cell.textContent || '').trim();
    if (!label || label.length > 24 || !fieldRe.test(label)) return;
    const ta =
      cell.querySelector('textarea') ||
      cell.nextElementSibling?.querySelector('textarea') ||
      (cell.parentElement
        ? cell.parentElement.nextElementSibling?.children[
            Array.from(cell.parentElement.children).indexOf(cell)
          ]?.querySelector('textarea')
        : null);
    if (ta instanceof HTMLTextAreaElement) targets.add(ta);
  });

  targets.forEach((ta) => {
    if (ta.dataset.extRteMounted === '1') return;

    const wrap = document.createElement('div');
    wrap.className = 'pa-rte-wrap';
    const toolbar = document.createElement('div');
    toolbar.className = 'pa-rte-toolbar';
    toolbar.setAttribute('role', 'toolbar');
    toolbar.setAttribute('aria-label', 'Format teks hasil');
    const contentEl = document.createElement('div');
    contentEl.className = 'pa-rte-content';
    wrap.append(toolbar, contentEl);

    ta.before(wrap);

    let editor: Editor;
    try {
      editor = new Editor({
        element: contentEl,
        extensions: [
          StarterKit.configure({
            orderedList: false,
            bulletList: false,
            // Node/mark yang tidak diserialisasi htmlToMarkers → dimatikan
            // agar tidak ada konten yang hilang saat disimpan.
            heading: false,
            code: false,
            codeBlock: false,
            horizontalRule: false,
            strike: false,
            link: false,
          }),
          PaOrderedList,
          PaBulletList,
        ],
        content: markersToHtml(ta.value),
      });
    } catch (err) {
      wrap.remove();
      window.console.warn('[paRichEditor] gagal memasang editor', err);
      return;
    }

    ta.style.display = 'none';
    ta.dataset.extRteMounted = '1';

    // Aksesibilitas: editor menggantikan textarea, jadi bawa labelnya.
    const idEsc = ta.id && typeof CSS !== 'undefined' && CSS.escape ? CSS.escape(ta.id) : ta.id;
    const labelText =
      (idEsc ? document.querySelector(`label[for="${idEsc}"]`)?.textContent : '') ||
      ta.name ||
      'Hasil pemeriksaan';
    editor.view.dom.setAttribute('aria-label', labelText.trim());
    editor.view.dom.setAttribute('aria-multiline', 'true');
    let invalidHandler: ((event: Event) => void) | undefined;
    if (ta.required) {
      editor.view.dom.setAttribute('aria-required', 'true');
      // Textarea asli tersembunyi sehingga browser tidak bisa fokus ke sana
      // saat validasi gagal; arahkan fokus ke editor.
      invalidHandler = (event: Event): void => {
        event.preventDefault();
        editor.commands.focus();
      };
      ta.addEventListener('invalid', invalidHandler);
    }
    const mounted: MountedEditor = { ta, editor, wrap, invalidHandler };
    mountedEditors.push(mounted);

    // Serialisasi marker tidak lossless (baris kosong ganda, gambar/tabel HTML
    // lama, heading, dll). Karena itu textarea hanya ditulis ulang bila user
    // benar-benar mengedit; membuka record lalu Simpan tidak mengubah isi.
    let dirty = false;
    const sync = (): void => {
      const html = editor.isEmpty ? '' : htmlToMarkers(editor.getHTML());
      if (ta.value !== html) {
        ta.value = html;
        ta.dispatchEvent(new Event('input', { bubbles: true }));
      }
    };
    editor.on('update', () => {
      dirty = true;
      sync();
    });
    editor.on('blur', () => {
      if (!dirty) return;
      dirty = false;
      ta.dispatchEvent(new Event('change', { bubbles: true }));
    });
    const submitHandler = (): void => {
      if (!dirty) return;
      sync();
      dirty = false;
      ta.dispatchEvent(new Event('change', { bubbles: true }));
    };
    mounted.submitHandler = submitHandler;
    ta.form?.addEventListener('submit', submitHandler);

    const getListContext = (): {
      itemNode: typeof editor.state.doc;
      itemPos: number;
      listNode: typeof editor.state.doc;
      listPos: number;
      itemIndex: number;
      listDepth: number;
      listType: 'orderedList' | 'bulletList';
    } | null => {
      const { state } = editor;
      const { $from } = state.selection;
      let itemDepth = -1;
      for (let d = $from.depth; d >= 1; d--) {
        if ($from.node(d).type.name === 'listItem') {
          itemDepth = d;
          break;
        }
      }
      if (itemDepth < 1) return null;
      const listDepth = itemDepth - 1;
      const listNode = $from.node(listDepth);
      const listName = listNode.type.name;
      if (listName !== 'orderedList' && listName !== 'bulletList') return null;
      return {
        itemNode: $from.node(itemDepth) as unknown as typeof editor.state.doc,
        itemPos: $from.before(itemDepth),
        listNode: listNode as unknown as typeof editor.state.doc,
        listPos: $from.before(listDepth),
        itemIndex: $from.index(listDepth),
        listDepth,
        listType: listName as 'orderedList' | 'bulletList',
      };
    };

    /**
     * Buat list jenis lain sebagai sub-list (rasio Romawi + dash). Bila
     * kursor di item ke-2 dst, item itu dipindahkan jadi sub-list di bawah
     * item sebelumnya; item setelahnya tetap meneruskan nomor list induk.
     */
    const insertNestedList = (
      kind: 'orderedList' | 'bulletList',
      attrs: Record<string, unknown>,
    ): boolean => {
      const ctx = getListContext();
      if (!ctx) return false;
      const { state, schema } = editor;
      const { itemNode, itemPos, listNode, listPos, itemIndex } = ctx;
      const listType = schema.nodes[kind];
      if (!listType) return false;
      const emptyItem = schema.nodes.listItem.create(null, schema.nodes.paragraph.create());
      const listAttrs = attrs as Parameters<typeof listType.create>[0];
      const tr = state.tr;
      const listChildren: Array<typeof listNode> = [];
      for (let i = 0; i < listNode.childCount; i++) listChildren.push(listNode.child(i));
      const itemChildren: Array<typeof itemNode> = [];
      for (let i = 0; i < itemNode.childCount; i++) itemChildren.push(itemNode.child(i));

      if (itemIndex === 0) {
        const nestedList = listType.create(listAttrs, [emptyItem]);
        const newItem = itemNode.copy(Fragment.fromArray([...itemChildren, nestedList]));
        tr.replaceWith(itemPos, itemPos + itemNode.nodeSize, newItem);
        const nestedPos = itemPos + 1 + itemNode.content.size;
        const cursorPos = Math.min(nestedPos + 3, tr.doc.content.size);
        tr.setSelection(TextSelection.create(tr.doc, cursorPos));
        editor.view.dispatch(tr);
        return true;
      }

      const nestedList = listType.create(listAttrs, [
        itemNode.type.create(itemNode.attrs, itemNode.content),
      ]);
      const prevItem = listNode.child(itemIndex - 1);
      const prevChildren: Array<typeof prevItem> = [];
      for (let i = 0; i < prevItem.childCount; i++) prevChildren.push(prevItem.child(i));
      const newPrevItem = prevItem.copy(Fragment.fromArray([...prevChildren, nestedList]));

      const items: Array<typeof listNode> = [];
      let sumBeforePrev = 0;
      for (let i = 0; i < itemIndex - 1; i++) {
        const child = listNode.child(i);
        items.push(child);
        sumBeforePrev += child.nodeSize;
      }
      items.push(newPrevItem);

      const prevItemPos = listPos + 1 + sumBeforePrev;
      const nestedPos = prevItemPos + 1 + prevItem.content.size;
      const newItemPos = nestedPos + 1;
      const oldItemContentStart = itemPos + 1;
      const relFrom = state.selection.from - oldItemContentStart;
      const relTo = state.selection.to - oldItemContentStart;
      const newFrom = Math.max(0, Math.min(newItemPos + 1 + relFrom, tr.doc.content.size));
      const newTo = Math.max(0, Math.min(newItemPos + 1 + relTo, tr.doc.content.size));

      const beforeList = listNode.type.create(listNode.attrs, items);
      const replacement: Array<typeof listNode> = [beforeList];
      const afterItems = listChildren.slice(itemIndex + 1);
      if (afterItems.length) {
        const afterAttrs = { ...listNode.attrs };
        if (listNode.type.name === 'orderedList') {
          const origStart = Number(listNode.attrs.start) || 1;
          afterAttrs.start = origStart + itemIndex + 1;
        }
        replacement.push(listNode.type.create(afterAttrs, afterItems));
      }
      tr.replaceWith(listPos, listPos + listNode.nodeSize, replacement);
      const safeFrom = Math.max(0, Math.min(newFrom, tr.doc.content.size));
      const safeTo = Math.max(safeFrom, Math.min(newTo, tr.doc.content.size));
      tr.setSelection(TextSelection.create(tr.doc, safeFrom, safeTo));
      editor.view.dispatch(tr);
      return true;
    };

    /**
     * Kursor di list dash: tombol Romawi memulai item bernomor BARU setelah
     * list dash (melanjutkan nomor list Romawi sebelumnya) alih-alih
     * membuat sub-list di dalam dash. Item dash kosong di kursor dihapus.
     */
    const continueOrderedAfterBullet = (type: 'I' | '1' | 'a'): boolean => {
      const ctx = getListContext();
      if (!ctx || ctx.listType !== 'bulletList') return false;
      const { state, schema } = editor;
      const $pos = state.doc.resolve(ctx.listPos);
      // Hanya untuk list dash level teratas (bukan sub-list di dalam item).
      if ($pos.parent !== state.doc) return false;
      const olType = schema.nodes.orderedList;
      const liType = schema.nodes.listItem;
      const pType = schema.nodes.paragraph;
      if (!olType || !liType || !pType) return false;
      const ulNode = ctx.listNode;
      const itemNode = ctx.itemNode;
      const idx = $pos.index(0);
      const prev = idx > 0 ? $pos.parent.child(idx - 1) : null;
      const start =
        prev && prev.type.name === 'orderedList'
          ? (Number(prev.attrs.start) || 1) + prev.childCount
          : 1;
      const olNode = olType.create({ start, type }, [liType.create(null, pType.create())]);
      const emptyItem = !itemNode.textContent.trim();

      if (emptyItem && ulNode.childCount === 1) {
        const tr = state.tr;
        tr.replaceWith(ctx.listPos, ctx.listPos + ulNode.nodeSize, olNode);
        tr.setSelection(TextSelection.near(tr.doc.resolve(ctx.listPos + 3)));
        editor.view.dispatch(tr);
        return true;
      }

      const tr = state.tr;
      let insertPos = ctx.listPos + ulNode.nodeSize;
      if (emptyItem) {
        tr.delete(ctx.itemPos, ctx.itemPos + itemNode.nodeSize);
        insertPos -= itemNode.nodeSize;
      }
      tr.insert(insertPos, olNode);
      tr.setSelection(TextSelection.near(tr.doc.resolve(insertPos + 3)));
      editor.view.dispatch(tr);
      return true;
    };

    const getTextblock = (): { text: string; pos: number } | null => {
      const { $from } = editor.state.selection;
      let depth = $from.depth;
      while (depth > 0 && !$from.node(depth).isTextblock) depth--;
      if (depth < 1) return null;
      return {
        text: $from.node(depth).textContent,
        pos: $from.before(depth),
      };
    };

    /** Prefix bullet di dalam baris ber-nomor: "I. - teks" / "I. • teks". */
    const applyInlineBulletPrefix = (bulletStyle: 'dash' | 'disc'): boolean => {
      const info = getTextblock();
      if (!info) return false;
      const prefix = bulletStyle === 'disc' ? '• ' : '- ';
      const currentPrefix = info.text.match(/^[-•*–—]\s/)?.[0] ?? '';
      const start = info.pos + 1;
      const tr = editor.state.tr;
      if (!currentPrefix) {
        tr.insertText(prefix, start);
      } else if (currentPrefix === prefix) {
        tr.delete(start, start + currentPrefix.length);
      } else {
        tr.insertText(prefix, start, start + currentPrefix.length);
      }
      editor.view.dispatch(tr);
      return true;
    };

    const inlineBulletActive = (bulletStyle: 'dash' | 'disc'): boolean => {
      const ctx = getListContext();
      if (!ctx || ctx.listType !== 'orderedList') return false;
      const info = getTextblock();
      const prefix = bulletStyle === 'disc' ? '• ' : '- ';
      return !!info && info.text.startsWith(prefix);
    };

    const setOrderedType = (type: 'I' | '1' | 'a'): void => {
      const ctx = getListContext();
      if (!ctx) {
        editor.chain().focus().toggleOrderedList().updateAttributes('orderedList', { type }).run();
        return;
      }
      if (ctx.listType === 'bulletList') {
        if (!continueOrderedAfterBullet(type)) {
          insertNestedList('orderedList', { start: 1, type });
        }
        return;
      }
      const currentType = ctx.listNode.attrs.type || '1';
      const chain = editor.chain().focus();
      if (currentType !== type) {
        chain.updateAttributes('orderedList', { type }).run();
      } else {
        chain.toggleOrderedList().run();
      }
    };

    const setBulletStyle = (bulletStyle: 'dash' | 'disc'): void => {
      const ctx = getListContext();
      if (!ctx) {
        editor
          .chain()
          .focus()
          .toggleBulletList()
          .updateAttributes('bulletList', { bulletStyle })
          .run();
        return;
      }
      if (ctx.listType === 'orderedList') {
        applyInlineBulletPrefix(bulletStyle);
        return;
      }
      const currentStyle = ctx.listNode.attrs.bulletStyle || 'dash';
      const chain = editor.chain().focus();
      if (currentStyle !== bulletStyle) {
        chain.updateAttributes('bulletList', { bulletStyle }).run();
      } else {
        chain.toggleBulletList().run();
      }
    };

    const buttons: Array<{
      label: string;
      title: string;
      onClick: () => void;
      isActive?: () => boolean;
      canRun?: () => boolean;
      sepAfter?: boolean;
    }> = [
      {
        label: 'B',
        title: 'Tebal (Ctrl+B)',
        onClick: () => editor.chain().focus().toggleBold().run(),
        isActive: () => editor.isActive('bold'),
      },
      {
        label: 'I',
        title: 'Miring (Ctrl+I)',
        onClick: () => editor.chain().focus().toggleItalic().run(),
        isActive: () => editor.isActive('italic'),
      },
      {
        label: 'U',
        title: 'Garis bawah (Ctrl+U)',
        onClick: () => editor.chain().focus().toggleUnderline().run(),
        isActive: () => editor.isActive('underline'),
        sepAfter: true,
      },
      {
        label: 'I. Romawi',
        title: 'Penomoran Romawi (I., II., III.)',
        onClick: () => setOrderedType('I'),
        isActive: () =>
          editor.isActive('orderedList') && editor.getAttributes('orderedList').type === 'I',
      },
      {
        label: '1. Angka',
        title: 'Penomoran angka (1., 2., 3.)',
        onClick: () => setOrderedType('1'),
        isActive: () =>
          editor.isActive('orderedList') &&
          (editor.getAttributes('orderedList').type || '1') === '1',
      },
      {
        label: 'a. Huruf',
        title: 'Penomoran huruf (a., b., c.)',
        onClick: () => setOrderedType('a'),
        isActive: () =>
          editor.isActive('orderedList') && editor.getAttributes('orderedList').type === 'a',
        sepAfter: true,
      },
      {
        label: '- Dash',
        title: 'Bullet strip (-)',
        onClick: () => setBulletStyle('dash'),
        isActive: () =>
          inlineBulletActive('dash') ||
          (editor.isActive('bulletList') &&
            (editor.getAttributes('bulletList').bulletStyle || 'dash') === 'dash'),
      },
      {
        label: '• Titik',
        title: 'Bullet titik (•)',
        onClick: () => setBulletStyle('disc'),
        isActive: () =>
          inlineBulletActive('disc') ||
          (editor.isActive('bulletList') &&
            editor.getAttributes('bulletList').bulletStyle === 'disc'),
        sepAfter: true,
      },
      {
        label: '↳ Masuk',
        title: 'Turunkan sub-poin (Tab)',
        onClick: () => editor.chain().focus().sinkListItem('listItem').run(),
        canRun: () => editor.can().sinkListItem('listItem'),
      },
      {
        label: '↲ Keluar',
        title: 'Naikkan level poin (Shift+Tab)',
        onClick: () => editor.chain().focus().liftListItem('listItem').run(),
        canRun: () => editor.can().liftListItem('listItem'),
        sepAfter: true,
      },
      {
        label: '↶',
        title: 'Undo (Ctrl+Z)',
        onClick: () => editor.chain().focus().undo().run(),
        canRun: () => editor.can().undo(),
      },
      {
        label: '↷',
        title: 'Redo (Ctrl+Y)',
        onClick: () => editor.chain().focus().redo().run(),
        canRun: () => editor.can().redo(),
      },
    ];

    const btnEls = buttons.map((b) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'pa-rte-btn';
      btn.textContent = b.label;
      btn.title = b.title;
      btn.addEventListener('mousedown', (e) => e.preventDefault());
      btn.addEventListener('click', () => {
        b.onClick();
        updateToolbar();
      });
      toolbar.appendChild(btn);
      if (b.sepAfter) {
        const sep = document.createElement('span');
        sep.className = 'pa-rte-sep';
        toolbar.appendChild(sep);
      }
      return { btn, spec: b };
    });

    const updateToolbar = (): void => {
      for (const { btn, spec } of btnEls) {
        const active = !!spec.isActive?.();
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-pressed', String(active));
        if (spec.canRun) btn.disabled = !spec.canRun();
      }
    };
    editor.on('selectionUpdate', updateToolbar);
    editor.on('transaction', updateToolbar);
    updateToolbar();
  });
}
