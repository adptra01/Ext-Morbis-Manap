export type ListKind = 'roman' | 'number' | 'alpha' | 'dash' | 'dot';

const ROMAN_NUMERALS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
const MARKER_REGEX = /^\s*(--|-|•|([IVXLC]+)\.|([0-9]+)\.|([a-z])\.)\s+/i;

export function detectLineKind(text: string): { kind: ListKind; value: string } | null {
  const match = text.match(MARKER_REGEX);
  if (!match) return null;
  if (match[1] === '--' || match[1] === '-') return { kind: 'dash', value: match[1] };
  if (match[1] === '•') return { kind: 'dot', value: '•' };
  if (match[2]) return { kind: 'roman', value: match[2].toUpperCase() };
  if (match[3]) return { kind: 'number', value: match[3] };
  if (match[4]) return { kind: 'alpha', value: match[4].toLowerCase() };
  return null;
}

function getLineStart(text: string, pos: number): number {
  const i = text.lastIndexOf('\n', Math.max(0, pos - 1));
  return i === -1 ? 0 : i + 1;
}

function getLineEnd(text: string, pos: number): number {
  const i = text.indexOf('\n', pos);
  return i === -1 ? text.length : i;
}

export function replaceLineMarker(line: string, newMarker: string): string {
  if (MARKER_REGEX.test(line)) return line.replace(MARKER_REGEX, newMarker);
  if (!newMarker) return line;
  return newMarker + line.replace(/^\s*/, '');
}

export function getNextMarkerForLevel(prevLines: string[], kind: ListKind): string {
  if (kind === 'dash') return '- ';
  if (kind === 'dot') return '• ';
  for (let i = prevLines.length - 1; i >= 0; i--) {
    const detected = detectLineKind(prevLines[i]);
    if (!detected || detected.kind !== kind) continue;
    if (kind === 'roman') {
      const idx = ROMAN_NUMERALS.indexOf(detected.value);
      return idx >= 0 && idx + 1 < ROMAN_NUMERALS.length ? `${ROMAN_NUMERALS[idx + 1]}. ` : 'I. ';
    }
    if (kind === 'number') return `${parseInt(detected.value, 10) + 1}. `;
    if (kind === 'alpha') {
      const code = detected.value.charCodeAt(0);
      return code >= 97 && code < 122 ? `${String.fromCharCode(code + 1)}. ` : 'a. ';
    }
  }
  if (kind === 'roman') return 'I. ';
  if (kind === 'number') return '1. ';
  return 'a. ';
}

export function toggleListKind(line: string, kind: ListKind, prevLines: string[] = []): string {
  const current = detectLineKind(line);
  if (current?.kind === kind && current.value !== '--') {
    return replaceLineMarker(line, '');
  }
  return replaceLineMarker(line, getNextMarkerForLevel(prevLines, kind));
}

export function serializeEditorToText(text: string): string {
  return text;
}

export function parseTextToEditorHtml(text: string): string {
  return text;
}

function setTextareaValue(
  textarea: HTMLTextAreaElement,
  value: string,
  start: number,
  end: number,
): void {
  textarea.value = value;
  textarea.focus();
  textarea.setSelectionRange(start, end);
  textarea.dispatchEvent(new Event('input', { bubbles: true }));
  textarea.dispatchEvent(new Event('change', { bubbles: true }));
}

function insertAtCursor(textarea: HTMLTextAreaElement, insert: string): void {
  const start = textarea.selectionStart ?? 0;
  const end = textarea.selectionEnd ?? 0;
  const next = textarea.value.slice(0, start) + insert + textarea.value.slice(end);
  const pos = start + insert.length;
  setTextareaValue(textarea, next, pos, pos);
}

function transformSelectedLines(
  textarea: HTMLTextAreaElement,
  fn: (line: string, prevLines: string[]) => string,
): void {
  const value = textarea.value;
  const start = textarea.selectionStart ?? 0;
  const end = textarea.selectionEnd ?? 0;
  const lineStart = getLineStart(value, start);
  const lineEnd = getLineEnd(value, end);
  const before = value.slice(0, lineStart);
  const selected = value.slice(lineStart, lineEnd);
  const after = value.slice(lineEnd);
  const prevLines = before.split('\n');
  const lines = selected.split('\n');
  const out = lines.map((line, i) => {
    const context = prevLines.concat(lines.slice(0, i));
    return fn(line, context);
  });
  const nextSelected = out.join('\n');
  const next = before + nextSelected + after;
  setTextareaValue(textarea, next, lineStart, lineStart + nextSelected.length);
}

function wrapSelection(textarea: HTMLTextAreaElement, marker: '*' | '_'): void {
  const value = textarea.value;
  let start = textarea.selectionStart ?? 0;
  const end = textarea.selectionEnd ?? 0;
  if (start === end) {
    const insert = marker + marker;
    const next = value.slice(0, start) + insert + value.slice(end);
    setTextareaValue(textarea, next, start + 1, start + 1);
    return;
  }
  const lineStart = getLineStart(value, start);
  const prefix = value.slice(lineStart, start);
  const m = prefix.match(MARKER_REGEX);
  if (m && start - lineStart < m[0].length) {
    start = lineStart + m[0].length;
  }
  if (start >= end) return;
  const selected = value.slice(start, end);
  const next = value.slice(0, start) + marker + selected + marker + value.slice(end);
  setTextareaValue(textarea, next, start + marker.length, end + marker.length);
}

function clearFormatting(textarea: HTMLTextAreaElement): void {
  transformSelectedLines(textarea, (line) => {
    let out = replaceLineMarker(line, '');
    out = out.replace(/^\s*--\s+/g, '');
    out = out.replace(/\*([^\n*]+)\*/g, '$1').replace(/_([^\n_]+)_/g, '$1');
    out = out.replace(/\*\*/g, '').replace(/__/g, '');
    return out;
  });
}

export function attachPaRichEditor(textarea: HTMLTextAreaElement): void {
  if (!textarea || textarea.dataset.paRichAttached === '1') return;
  textarea.dataset.paRichAttached = '1';

  const wrapper = document.createElement('div');
  wrapper.className = 'ext-pa-text-toolbar';
  wrapper.style.cssText =
    'display:flex !important;flex-wrap:wrap;gap:4px;padding:5px 6px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:6px 6px 0 0;box-sizing:border-box;position:static !important;float:none !important;';

  const buttons: Array<{ label: string; title: string; action: () => void }> = [
    {
      label: 'I. II.',
      title: 'Penomoran Romawi',
      action: () =>
        transformSelectedLines(textarea, (line, prev) =>
          toggleListKind(line, 'roman', prev.slice(0, -1)),
        ),
    },
    {
      label: '1. 2.',
      title: 'Penomoran angka',
      action: () =>
        transformSelectedLines(textarea, (line, prev) =>
          toggleListKind(line, 'number', prev.slice(0, -1)),
        ),
    },
    {
      label: '-',
      title: 'Poin dash',
      action: () =>
        transformSelectedLines(textarea, (line, prev) =>
          toggleListKind(line, 'dash', prev.slice(0, -1)),
        ),
    },
    {
      label: '→',
      title: 'Indent',
      action: () =>
        transformSelectedLines(textarea, (line) => {
          if (/^\s*-\s+/.test(line) && !/^\s*--\s+/.test(line))
            return line.replace(/^(\s*)-\s+/, '$1-- ');
          if (/^\s*[0-9]+\.\s+/.test(line)) return line.replace(/^(\s*)[0-9]+\.\s+/, '$1a. ');
          return line;
        }),
    },
    {
      label: '←',
      title: 'Outdent',
      action: () =>
        transformSelectedLines(textarea, (line) => {
          if (/^\s*--\s+/.test(line)) return line.replace(/^(\s*)--\s+/, '$1- ');
          if (/^\s*[a-z]\.\s+/i.test(line)) return line.replace(/^(\s*)[a-z]\.\s+/i, '$11. ');
          return replaceLineMarker(line, '');
        }),
    },
    { label: 'B', title: 'Bold (*teks*)', action: () => wrapSelection(textarea, '*') },
    { label: 'I', title: 'Italic (_teks_)', action: () => wrapSelection(textarea, '_') },
    { label: '±', title: 'Sisipkan ±', action: () => insertAtCursor(textarea, '±') },
    { label: '×', title: 'Hapus format/marker', action: () => clearFormatting(textarea) },
  ];

  for (const btn of buttons) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = btn.label;
    b.title = btn.title;
    b.style.cssText =
      'padding:2px 7px;font-size:12px;border:1px solid #cbd5e1;background:#fff;border-radius:4px;cursor:pointer;color:#1e293b;';
    b.addEventListener('mousedown', (e) => {
      e.preventDefault();
      btn.action();
    });
    wrapper.appendChild(b);
  }

  textarea.style.display = '';
  textarea.style.width = '100%';
  textarea.style.boxSizing = 'border-box';
  textarea.style.borderTopLeftRadius = '0';
  textarea.style.borderTopRightRadius = '0';
  textarea.insertAdjacentElement('beforebegin', wrapper);
}

export function initPaRichEditors(root: ParentNode = document): void {
  const selector = [
    '#tblDistribusi textarea[name$="[makroskopis]"]',
    '#tblDistribusi textarea[name$="[mikroskopis]"]',
    '#tblDistribusi textarea[name$="[kesimpulan]"]',
    '#tblDistribusi textarea[name$="[catatan]"]',
    '#tblDistribusi textarea[name$="[saran]"]',
    'textarea[name="catatan"]',
    'textarea[name="saran"]',
    'textarea#catatan',
    'textarea#saran',
  ].join(', ');
  root.querySelectorAll<HTMLTextAreaElement>(selector).forEach((textarea) => {
    if (!textarea.isConnected || textarea.style.display === 'none') return;
    if (textarea.dataset.paRichAttached === '1') return;
    attachPaRichEditor(textarea);
  });

  // Fallback label-based di form atas
  root.querySelectorAll<HTMLTextAreaElement>('textarea').forEach((textarea) => {
    if (textarea.dataset.paRichAttached === '1') return;
    if (textarea.closest('#tblDistribusi')) return;
    const idEsc = typeof CSS !== 'undefined' && CSS.escape ? CSS.escape(textarea.id) : textarea.id;
    const labelText = (
      textarea.id ? document.querySelector(`label[for="${idEsc}"]`)?.textContent || '' : ''
    )
      .trim()
      .toLowerCase();
    const cellLabel = (textarea.closest('tr')?.querySelector('td,th')?.textContent || '')
      .trim()
      .toLowerCase();
    if (/^(catatan|saran)\b/.test(labelText) || /^(catatan|saran)\b/.test(cellLabel)) {
      if (!textarea.isConnected || textarea.style.display === 'none') return;
      attachPaRichEditor(textarea);
    }
  });
}
