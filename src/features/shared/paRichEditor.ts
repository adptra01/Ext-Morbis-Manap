import { Editor } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import { BulletList, OrderedList } from '@tiptap/extension-list';
import { decodePaEntities } from './paEntities.js';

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

function toInitialHtml(raw: string): string {
  const decoded = decodePaEntities(decodePaEntities(raw)).replace(/\r\n?/g, '\n');
  if (!decoded.trim()) return '';
  if (/<(?:p|div|ol|ul|li|b|strong|i|em|u|br|blockquote)\b/i.test(decoded)) {
    return decoded;
  }
  return decoded
    .split(/\n{2,}/)
    .map((para) => `<p>${escapeHtml(para).replace(/\n/g, '<br>')}</p>`)
    .join('');
}

export const PA_RICH_EDITOR_CSS = `
  .pa-rte-wrap {
    border: 1px solid #cbd5e1;
    border-radius: 6px;
    background: #fff;
    overflow: hidden;
    font-family: Arial, sans-serif;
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

export function mountPaRichEditors(): void {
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
    ta.dataset.extRteMounted = '1';

    const wrap = document.createElement('div');
    wrap.className = 'pa-rte-wrap';
    const toolbar = document.createElement('div');
    toolbar.className = 'pa-rte-toolbar';
    const contentEl = document.createElement('div');
    contentEl.className = 'pa-rte-content';
    wrap.append(toolbar, contentEl);

    ta.style.display = 'none';
    ta.before(wrap);

    const editor = new Editor({
      element: contentEl,
      extensions: [
        StarterKit.configure({
          orderedList: false,
          bulletList: false,
        }),
        PaOrderedList,
        PaBulletList,
      ],
      content: toInitialHtml(ta.value),
    });

    const sync = (): void => {
      const html = editor.isEmpty ? '' : editor.getHTML();
      if (ta.value !== html) {
        ta.value = html;
        ta.dispatchEvent(new Event('input', { bubbles: true }));
        ta.dispatchEvent(new Event('change', { bubbles: true }));
      }
    };
    editor.on('update', sync);
    ta.form?.addEventListener('submit', sync);

    const setOrderedType = (type: 'I' | '1' | 'a'): void => {
      const chain = editor.chain().focus();
      if (!editor.isActive('orderedList')) {
        chain.toggleOrderedList().updateAttributes('orderedList', { type }).run();
      } else if (editor.getAttributes('orderedList').type !== type) {
        chain.updateAttributes('orderedList', { type }).run();
      } else {
        chain.toggleOrderedList().run();
      }
    };

    const setBulletStyle = (bulletStyle: 'dash' | 'disc'): void => {
      const chain = editor.chain().focus();
      if (!editor.isActive('bulletList')) {
        chain.toggleBulletList().updateAttributes('bulletList', { bulletStyle }).run();
      } else if (editor.getAttributes('bulletList').bulletStyle !== bulletStyle) {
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
          editor.isActive('bulletList') &&
          (editor.getAttributes('bulletList').bulletStyle || 'dash') === 'dash',
      },
      {
        label: '• Titik',
        title: 'Bullet titik (•)',
        onClick: () => setBulletStyle('disc'),
        isActive: () =>
          editor.isActive('bulletList') &&
          editor.getAttributes('bulletList').bulletStyle === 'disc',
        sepAfter: true,
      },
      {
        label: '↳ Masuk',
        title: 'Jorokkan sub-poin (Tab)',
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
        btn.classList.toggle('is-active', !!spec.isActive?.());
        if (spec.canRun) btn.disabled = !spec.canRun();
      }
    };
    editor.on('selectionUpdate', updateToolbar);
    editor.on('transaction', updateToolbar);
    updateToolbar();
  });
}
