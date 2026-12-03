const ROMAN_NUMERALS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
type ListKind = 'roman' | 'number' | 'alpha' | 'dash' | 'dot';

const MARKER_REGEX = /^\s*(?:([IVX]+)\.|([0-9]+)\.|([a-z])\.|(-)|(•))\s+/i;
const VALID_PA_EDITOR_SELECTOR = [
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

export function detectLineKind(text: string): { kind: ListKind; value: string } | null {
  const match = text.match(MARKER_REGEX);
  if (!match) return null;
  if (match[1]) return { kind: 'roman', value: match[1].toUpperCase() };
  if (match[2]) return { kind: 'number', value: match[2] };
  if (match[3]) return { kind: 'alpha', value: match[3].toLowerCase() };
  if (match[4]) return { kind: 'dash', value: '-' };
  if (match[5]) return { kind: 'dot', value: '•' };
  return null;
}

export function replaceLineMarker(div: HTMLElement, newMarker: string): void {
  const walker = document.createTreeWalker(div, NodeFilter.SHOW_TEXT);
  const firstText = walker.nextNode() as Text | null;
  if (firstText?.nodeValue) {
    firstText.nodeValue = firstText.nodeValue.replace(MARKER_REGEX, '');
  }
  if (newMarker) {
    div.insertBefore(document.createTextNode(newMarker), div.firstChild);
  }
}

export function getNextMarkerForLevel(
  currentDiv: HTMLElement,
  targetIndent: number,
  kind: ListKind,
): string {
  if (kind === 'dash') return '- ';
  if (kind === 'dot') return '• ';

  let previous = currentDiv.previousElementSibling as HTMLElement | null;
  while (previous) {
    const previousIndent = parseInt(previous.dataset.indent || '0', 10);
    if (previousIndent < targetIndent) break;

    if (previousIndent === targetIndent) {
      const detected = detectLineKind(previous.textContent ?? '');
      if (detected?.kind === kind) {
        if (kind === 'roman') {
          const index = ROMAN_NUMERALS.indexOf(detected.value);
          return index >= 0 && index + 1 < ROMAN_NUMERALS.length
            ? `${ROMAN_NUMERALS[index + 1]}. `
            : 'I. ';
        }
        if (kind === 'number') return `${parseInt(detected.value, 10) + 1}. `;
        if (kind === 'alpha') {
          const code = detected.value.charCodeAt(0);
          return code >= 97 && code < 122 ? `${String.fromCharCode(code + 1)}. ` : 'a. ';
        }
      }
    }
    previous = previous.previousElementSibling as HTMLElement | null;
  }

  if (kind === 'roman') return 'I. ';
  if (kind === 'number') return '1. ';
  return 'a. ';
}

export function serializeEditorToText(editorEl: HTMLElement): string {
  const lines: string[] = [];

  const walkInline = (node: Node): string => {
    if (node.nodeType === Node.TEXT_NODE) return (node.textContent ?? '').replace(/\u200B/g, '');
    if (node.nodeType !== Node.ELEMENT_NODE) return '';

    const el = node as HTMLElement;
    const tag = el.tagName.toLowerCase();
    if (tag === 'br') return '\n';

    let inner = '';
    el.childNodes.forEach((child) => {
      inner += walkInline(child);
    });
    if (!inner) return '';

    const style = el.style;
    const isBold =
      tag === 'b' ||
      tag === 'strong' ||
      style.fontWeight === 'bold' ||
      Number(style.fontWeight) >= 600;
    const isItalic = tag === 'i' || tag === 'em' || style.fontStyle === 'italic';
    const isUnderline =
      tag === 'u' || (style.textDecoration && style.textDecoration.includes('underline'));

    if (isBold && isItalic) inner = `***${inner}***`;
    else if (isBold) inner = `**${inner}**`;
    else if (isItalic) inner = `*${inner}*`;
    if (isUnderline) inner = `__${inner}__`;
    return inner;
  };

  editorEl.childNodes.forEach((block) => {
    if (block.nodeType === Node.TEXT_NODE) {
      if (block.textContent?.trim()) lines.push(block.textContent);
      return;
    }
    if (block.nodeType !== Node.ELEMENT_NODE) return;

    const div = block as HTMLElement;
    const indent = parseInt(div.dataset.indent || '0', 10);
    const pad = '  '.repeat(Math.max(0, indent));
    const text = walkInline(div).replace(/\n+$/, '');
    lines.push(pad + text.replace(/\n/g, '\n' + pad));
  });

  return lines.join('\n');
}

export function parseTextToEditorHtml(rawText: string): string {
  if (!rawText) return '<div data-indent="0"><br></div>';

  return rawText
    .split('\n')
    .map((line) => {
      const matchSpaces = line.match(/^( +)/);
      const indent = matchSpaces ? Math.floor(matchSpaces[1].length / 2) : 0;
      let content = line.slice(indent * 2);

      content = content.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

      content = content
        .replace(/\*\*\*(.+?)\*\*\*/g, '<b><i>$1</i></b>')
        .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
        .replace(/(?<!\*)\*(?!\s)([^*\n]+?)(?<!\s)\*(?!\*)/g, '<i>$1</i>')
        .replace(/__(.+?)__/g, '<u>$1</u>');

      return `<div data-indent="${indent}" style="padding-left:${indent * 20}px;">${content || '<br>'}</div>`;
    })
    .join('');
}

function getCurrentLineDiv(editorEl: HTMLElement): HTMLElement | null {
  const sel = window.getSelection();
  if (!sel || !sel.rangeCount) return null;
  let node: Node | null = sel.anchorNode;
  while (node && node !== editorEl) {
    if (node.nodeType === Node.ELEMENT_NODE && node.parentElement === editorEl) {
      return node as HTMLElement;
    }
    node = node.parentNode;
  }
  return null;
}

function setLineIndent(div: HTMLElement | null, delta: number): void {
  if (!div) return;
  const current = parseInt(div.dataset.indent || '0', 10);
  const next = Math.max(0, Math.min(5, current + delta));
  div.dataset.indent = String(next);
  div.style.paddingLeft = `${next * 20}px`;
}

export function toggleListKind(div: HTMLElement | null, kind: ListKind): void {
  if (!div) return;
  const indent = parseInt(div.dataset.indent || '0', 10);
  const current = detectLineKind(div.textContent ?? '');
  if (current?.kind === kind) {
    replaceLineMarker(div, '');
    return;
  }
  replaceLineMarker(div, getNextMarkerForLevel(div, indent, kind));
}

function insertLineBreak(editorEl: HTMLElement): void {
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0) return;

  const range = sel.getRangeAt(0);
  if (!editorEl.contains(range.commonAncestorContainer)) return;

  range.deleteContents();

  const br = document.createElement('br');
  range.insertNode(br);

  const next = br.nextSibling;
  const isAtBlockEnd =
    !next ||
    (next.nodeType === Node.TEXT_NODE &&
      !(next.nodeValue || '').replace(/\u200B/g, '').trim() &&
      !next.nextSibling);

  if (isAtBlockEnd) {
    const anchor = document.createTextNode('\u200B');
    br.after(anchor);
    const nextRange = document.createRange();
    nextRange.setStart(anchor, 1);
    nextRange.collapse(true);
    sel.removeAllRanges();
    sel.addRange(nextRange);
  } else {
    const nextRange = document.createRange();
    nextRange.setStartAfter(br);
    nextRange.collapse(true);
    sel.removeAllRanges();
    sel.addRange(nextRange);
  }
}

export function attachPaRichEditor(textarea: HTMLTextAreaElement): void {
  if (!textarea || textarea.dataset.paRichAttached === '1') return;
  textarea.dataset.paRichAttached = '1';

  const inDistribusi = !!textarea.closest('#tblDistribusi');

  const parentDiv = textarea.parentElement;
  if (inDistribusi && parentDiv?.classList.contains('flex')) {
    parentDiv.style.width = '100%';
    parentDiv.style.display = 'block';
  }

  const parentTd = textarea.closest('td');
  if (inDistribusi && parentTd) {
    parentTd.style.minWidth = '420px';
    parentTd.style.verticalAlign = 'top';
  }

  const wrapper = document.createElement('div');
  wrapper.className = 'ext-pa-rich-editor';
  wrapper.style.cssText =
    'display:block !important; width:100% !important; max-width:100% !important; box-sizing:border-box !important; border:1px solid #cbd5e1; border-radius:6px; background:#fff; margin:4px 0 0 0 !important; font-family:Arial,sans-serif; font-weight:normal; text-align:left; position:static !important; float:none !important; clear:both !important; top:auto !important; right:auto !important; bottom:auto !important; left:auto !important; inset:auto !important; transform:none !important; z-index:auto !important;';

  const toolbar = document.createElement('div');
  toolbar.className = 'ext-pa-rich-toolbar';
  toolbar.style.cssText =
    'display:flex !important; flex-wrap:wrap; gap:4px; padding:5px 6px; background:#f8fafc; border-bottom:1px solid #e2e8f0; border-radius:6px 6px 0 0; position:static !important; float:none !important; top:auto !important; right:auto !important; bottom:auto !important; left:auto !important; inset:auto !important; transform:none !important; width:auto !important; max-width:100% !important; box-sizing:border-box !important;';

  const editor = document.createElement('div');
  editor.className = 'ext-pa-rich-content';
  editor.contentEditable = 'true';
  editor.style.cssText =
    'display:block !important; position:static !important; float:none !important; top:auto !important; right:auto !important; bottom:auto !important; left:auto !important; inset:auto !important; transform:none !important; min-height:95px; max-height:360px; overflow-y:auto; padding:8px 10px; font-size:13px; line-height:1.5; color:#0f172a; outline:none; width:auto !important; max-width:100% !important; box-sizing:border-box !important;';
  editor.innerHTML = parseTextToEditorHtml(textarea.value);

  const syncToTextarea = (): void => {
    if (textarea.disabled) return;
    textarea.value = serializeEditorToText(editor);
    textarea.dispatchEvent(new Event('input', { bubbles: true }));
    textarea.dispatchEvent(new Event('change', { bubbles: true }));
    const jq = (
      window as unknown as {
        jQuery?: (el: HTMLElement) => { trigger: (event: string) => void };
      }
    ).jQuery;
    if (jq) jq(textarea).trigger('change');
  };

  const syncFromExternalTextarea = (): void => {
    const isDisabled = textarea.disabled;
    editor.contentEditable = isDisabled ? 'false' : 'true';
    editor.style.backgroundColor = isDisabled ? '#f1f5f9' : '#ffffff';
    editor.style.color = isDisabled ? '#64748b' : '#0f172a';
    toolbar.style.pointerEvents = isDisabled ? 'none' : 'auto';
    toolbar.style.opacity = isDisabled ? '0.55' : '1';

    if (textarea.value !== serializeEditorToText(editor)) {
      editor.innerHTML = parseTextToEditorHtml(textarea.value);
    }
  };

  const buttons: Array<{ label: string; title: string; action: () => void }> = [
    { label: '<b>B</b>', title: 'Bold (Ctrl+B)', action: () => document.execCommand('bold') },
    { label: '<i>I</i>', title: 'Italic (Ctrl+I)', action: () => document.execCommand('italic') },
    {
      label: '<u>U</u>',
      title: 'Underline (Ctrl+U)',
      action: () => document.execCommand('underline'),
    },
    {
      label: 'I. II.',
      title: 'Poin Romawi',
      action: () => toggleListKind(getCurrentLineDiv(editor), 'roman'),
    },
    {
      label: '1. 2.',
      title: 'Poin Angka',
      action: () => toggleListKind(getCurrentLineDiv(editor), 'number'),
    },
    {
      label: 'a. b.',
      title: 'Poin Alfabet',
      action: () => toggleListKind(getCurrentLineDiv(editor), 'alpha'),
    },
    {
      label: '-',
      title: 'Sub-poin (-)',
      action: () => toggleListKind(getCurrentLineDiv(editor), 'dash'),
    },
    {
      label: '•',
      title: 'Bullet (•)',
      action: () => toggleListKind(getCurrentLineDiv(editor), 'dot'),
    },
    {
      label: '→',
      title: 'Indent (Tab)',
      action: () => setLineIndent(getCurrentLineDiv(editor), 1),
    },
    {
      label: '←',
      title: 'Outdent (Shift+Tab)',
      action: () => setLineIndent(getCurrentLineDiv(editor), -1),
    },
    {
      label: '×',
      title: 'Sisipkan simbol kali (×)',
      action: () => document.execCommand('insertText', false, '×'),
    },
    {
      label: '±',
      title: 'Sisipkan simbol ±',
      action: () => document.execCommand('insertText', false, '±'),
    },
    {
      label: '↵',
      title: 'Baris baru (<br>) tanpa membuat poin baru (Shift+Enter)',
      action: () => insertLineBreak(editor),
    },
  ];

  buttons.forEach((btn) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.innerHTML = btn.label;
    button.title = btn.title;
    button.style.cssText =
      'padding:2px 7px; font-size:12px; border:1px solid #cbd5e1; background:#fff; border-radius:4px; cursor:pointer; color:#1e293b;';
    button.addEventListener('mousedown', (event) => {
      event.preventDefault();
      editor.focus();
      btn.action();
      syncToTextarea();
    });
    toolbar.appendChild(button);
  });

  editor.addEventListener('paste', (event) => {
    event.preventDefault();
    const plain = event.clipboardData?.getData('text/plain') ?? '';
    document.execCommand('insertText', false, plain);
  });

  editor.addEventListener('keydown', (event) => {
    const lineDiv = getCurrentLineDiv(editor);
    if (!lineDiv) return;

    const rawText = lineDiv.textContent ?? '';
    const indent = parseInt(lineDiv.dataset.indent || '0', 10);
    const detected = detectLineKind(rawText);
    const bodyOnly = rawText.replace(MARKER_REGEX, '').trim();

    if (event.key === 'Tab') {
      event.preventDefault();
      const nextIndent = Math.max(0, Math.min(5, indent + (event.shiftKey ? -1 : 1)));
      setLineIndent(lineDiv, event.shiftKey ? -1 : 1);

      if (!bodyOnly && detected) {
        if (!event.shiftKey && nextIndent > indent) {
          replaceLineMarker(lineDiv, '- ');
        } else if (event.shiftKey && nextIndent < indent) {
          const parentKind: ListKind = nextIndent === 0 ? 'roman' : 'number';
          replaceLineMarker(lineDiv, getNextMarkerForLevel(lineDiv, nextIndent, parentKind));
        }
      }
      syncToTextarea();
    } else if (event.key === 'Enter') {
      if (event.shiftKey) {
        event.preventDefault();
        insertLineBreak(editor);
        syncToTextarea();
        return;
      }
      if (detected && !bodyOnly) {
        event.preventDefault();
        if (indent > 0) {
          const parentIndent = indent - 1;
          lineDiv.dataset.indent = String(parentIndent);
          lineDiv.style.paddingLeft = `${parentIndent * 20}px`;
          const parentKind: ListKind = parentIndent === 0 ? 'roman' : 'number';
          replaceLineMarker(lineDiv, getNextMarkerForLevel(lineDiv, parentIndent, parentKind));
        } else {
          replaceLineMarker(lineDiv, '');
        }
        syncToTextarea();
        return;
      }

      if (detected) {
        event.preventDefault();
        const newDiv = document.createElement('div');
        newDiv.dataset.indent = String(indent);
        newDiv.style.paddingLeft = `${indent * 20}px`;
        newDiv.textContent =
          detected.kind === 'dash' ? '- ' : detected.kind === 'dot' ? '• ' : '1. ';
        lineDiv.after(newDiv);
        newDiv.textContent = getNextMarkerForLevel(newDiv, indent, detected.kind);

        const range = document.createRange();
        const sel = window.getSelection();
        range.selectNodeContents(newDiv);
        range.collapse(false);
        sel?.removeAllRanges();
        sel?.addRange(range);
        syncToTextarea();
      }
    }
  });

  editor.addEventListener('input', syncToTextarea);

  textarea.style.display = 'none';
  wrapper.appendChild(toolbar);
  wrapper.appendChild(editor);
  textarea.insertAdjacentElement('beforebegin', wrapper);

  const disabledObserver = new MutationObserver(syncFromExternalTextarea);
  disabledObserver.observe(textarea, {
    attributes: true,
    attributeFilter: ['disabled'],
  });

  const table = textarea.closest('#tblDistribusi');
  if (table) {
    const syncAfterMorbisUpdate = (): void => {
      window.setTimeout(syncFromExternalTextarea, 0);
    };
    table.addEventListener('input', syncAfterMorbisUpdate);
    table.addEventListener('change', syncAfterMorbisUpdate);
  }

  syncFromExternalTextarea();
}

function isFormAtasPaNoteTextarea(textarea: HTMLTextAreaElement): boolean {
  if (textarea.closest('#tblDistribusi')) return false;
  const name = (textarea.name || '').toLowerCase();
  const id = (textarea.id || '').toLowerCase();
  if (/(^|[_.[\]-])(catatan|saran)([_.[\]-]|$)/.test(name + ' ' + id)) return true;

  const idEsc = typeof CSS !== 'undefined' && CSS.escape ? CSS.escape(textarea.id) : textarea.id;
  const labelText = (
    (textarea.id ? document.querySelector(`label[for="${idEsc}"]`)?.textContent : '') || ''
  )
    .trim()
    .toLowerCase();
  if (/^(catatan|saran)\b/.test(labelText)) return true;

  const cellLabel = (textarea.closest('tr')?.querySelector('td,th')?.textContent || '')
    .trim()
    .toLowerCase();
  return /^(catatan|saran)\b/.test(cellLabel);
}

export function initPaRichEditors(root: ParentNode = document): void {
  const seen = new Set<HTMLTextAreaElement>();
  const consider = (textarea: HTMLTextAreaElement): void => {
    if (seen.has(textarea)) return;
    seen.add(textarea);
    if (!textarea.isConnected || textarea.style.display === 'none') return;
    if (textarea.dataset.paRichAttached === '1') return;
    attachPaRichEditor(textarea);
  };

  root.querySelectorAll<HTMLTextAreaElement>(VALID_PA_EDITOR_SELECTOR).forEach(consider);

  root.querySelectorAll<HTMLTextAreaElement>('textarea').forEach((textarea) => {
    if (isFormAtasPaNoteTextarea(textarea)) consider(textarea);
  });
}
