// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from 'vitest';
import {
  htmlToMarkers,
  markersToHtml,
  mountPaRichEditors,
} from '../../src/features/shared/paRichEditor.js';

/** Round-trip marker → HTML Tiptap → marker. */
function roundTrip(markers: string): string {
  return htmlToMarkers(markersToHtml(markers));
}

describe('paRichEditor marker round-trip', () => {
  it('mempertahankan romawi, sub-dash, dan baris kosong multi-spesimen', () => {
    const input = 'I. Sediaan berasal\n- *Papilla mamma:* ada\n-- Sub-poin\n\nII. Lanjut';
    const html = markersToHtml(input);
    expect(html).toContain('type="I"');
    expect(html).toContain('rich-roman');
    expect(html).toContain('<strong>Papilla mamma:</strong> ada');
    expect(html).toContain('<ul');
    expect(html).toContain('class="pa-dash-list"');
    expect(html).toContain('<p></p>');
    expect(roundTrip(input)).toBe(input);
  });

  it('nested dash di bawah item Romawi mempertahankan level', () => {
    expect(roundTrip('I. A\n-- sub')).toBe('I. A\n-- sub');
    // Spasi indent dinormalkan ke marker dash bertingkat, level tetap.
    expect(roundTrip('I. A\n  - B')).toBe('I. A\n-- B');
  });

  it('penomoran angka dan huruf', () => {
    expect(roundTrip('1. Satu\n2. Dua')).toBe('1. Satu\n2. Dua');
    expect(roundTrip('a. Satu\nb. Dua')).toBe('a. Satu\nb. Dua');
    expect(markersToHtml('1. Satu\n2. Dua')).toContain('type="1"');
    expect(markersToHtml('a. Satu\nb. Dua')).toContain('type="a"');
  });

  it('inline tebal, miring, garis bawah, dan kombinasi', () => {
    const input = '*tebal* _miring_ __garis__ *_gabung_*';
    const html = markersToHtml(input);
    expect(html).toContain('<strong>tebal</strong>');
    expect(html).toContain('<em>miring</em>');
    expect(html).toContain('<u>garis</u>');
    expect(html).toContain('<strong><em>gabung</em></strong>');
    expect(roundTrip(input)).toBe(input);
  });

  it('baris baru dalam satu paragraf jadi <br> lalu kembali ke newline', () => {
    const input = 'Baris satu\nBaris dua';
    const html = markersToHtml(input);
    expect(html).toBe('<p>Baris satu<br>Baris dua</p>');
    expect(roundTrip(input)).toBe(input);
  });

  it('dash, titik, dan indent manual', () => {
    expect(roundTrip('- Poin\n- Poin dua')).toBe('- Poin\n- Poin dua');
    expect(roundTrip('• Titik\n• Titik dua')).toBe('• Titik\n• Titik dua');
    expect(markersToHtml('• Titik')).toContain('data-bullet="disc"');
    expect(roundTrip('> Indent')).toBe('> Indent');
  });

  it('data HTML lama diteruskan ke Tiptap lalu diserialisasi ke marker', () => {
    const legacy =
      '<p><strong>Tebal</strong> dan <em>miring</em></p><ol class="rich-roman"><li>Satu</li><li>Dua</li></ol>';
    expect(markersToHtml(legacy)).toBe(legacy);
    expect(htmlToMarkers(legacy)).toBe('*Tebal* dan _miring_\nI. Satu\nII. Dua');
  });

  it('input kosong tetap kosong', () => {
    expect(markersToHtml('')).toBe('');
    expect(markersToHtml('   \n  ')).toBe('');
    expect(htmlToMarkers('')).toBe('');
  });

  it('kombinasi romawi + dash di satu baris tersimpan ulang sama', () => {
    expect(roundTrip('I. - Satu')).toBe('I. - Satu');
    expect(roundTrip('1. • Satu')).toBe('1. • Satu');
  });

  it('paragraf dua baris dengan dash di setiap baris tersimpan utuh', () => {
    expect(roundTrip('I. - A\n- B')).toBe('I. - A\n- B');
  });

  it('penanda menempel dash ("II.- teks") tetap dikenali sebagai list', () => {
    const html = markersToHtml('II.- Ovarium kiri : ada kista');
    expect(html).toContain('<ol');
    expect(html).toContain('type="I"');
    expect(html).toContain('start="2"');
    expect(html).toContain('- Ovarium kiri : ada kista');
    expect(roundTrip('II.- Ovarium kiri : ada kista')).toBe('II. - Ovarium kiri : ada kista');
  });

  it('paragraf dua baris dengan dash di setiap baris dirender sebagai list terpisah', () => {
    const html = markersToHtml('I. - A\n- B');
    expect(html).toContain('<ol type="I" class="rich-roman"><li>- A</li></ol>');
    expect(html).toContain('<ul data-bullet="dash" class="pa-dash-list"><li>B</li></ul>');
  });
});

describe('mountPaRichEditors banyak textarea', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
    document.head.innerHTML = '';
  });

  it('memasang editor di semua textarea makro/mikro/kesimpulan/catatan/saran', () => {
    document.body.innerHTML = `
      <table id="tblDistribusi">
        <tr><td>Makroskopis</td><td><textarea name="hasil[1][makroskopis]">I. Jaringan satu</textarea></td></tr>
        <tr><td>Makroskopis</td><td><textarea name="hasil[2][makroskopis]">I. Jaringan dua</textarea></td></tr>
        <tr><td>Mikroskopis</td><td><textarea name="hasil[1][mikroskopis]">I. Sel satu</textarea></td></tr>
        <tr><td>Kesimpulan</td><td><textarea name="hasil[1][kesimpulan]">1. Sehat</textarea></td></tr>
      </table>
      <textarea name="catatan">- Catatan penting</textarea>
      <textarea name="saran">- Saran lanjut</textarea>
      <textarea name="nama_pasien">Bukan field PA</textarea>
    `;
    mountPaRichEditors();
    const areas = Array.from(document.querySelectorAll('textarea'));
    expect(document.querySelectorAll('.pa-rte-wrap').length).toBe(6);
    expect(document.querySelectorAll('.pa-rte-btn').length).toBeGreaterThan(0);
    expect(document.querySelectorAll('.ProseMirror').length).toBe(6);
    for (const ta of areas) {
      if (ta.name === 'nama_pasien') {
        expect(ta.dataset.extRteMounted).toBeUndefined();
        expect(ta.style.display).not.toBe('none');
      } else {
        expect(ta.dataset.extRteMounted).toBe('1');
        expect(ta.style.display).toBe('none');
      }
    }
    // Mount ulang tidak menggandakan editor.
    mountPaRichEditors();
    expect(document.querySelectorAll('.pa-rte-wrap').length).toBe(6);
  });

  it('tombol Romawi lalu Dash mengkombinasikan marker di satu baris (I. - teks)', () => {
    document.body.innerHTML = `
      <textarea name="hasil[1][makroskopis]">Salpingitis kronik non spesifik</textarea>
    `;
    const ta = document.querySelector<HTMLTextAreaElement>('textarea')!;
    mountPaRichEditors();
    const pm = document.querySelector<HTMLElement>('.ProseMirror')!;
    type EditorLike = {
      commands: {
        focus: (pos?: string) => boolean;
        insertContent: (v: string) => boolean;
        setTextSelection: (pos: number) => boolean;
      };
      state: {
        doc: {
          descendants: (fn: (n: { isText: boolean; text?: string }, pos: number) => void) => void;
        };
      };
    };
    const editor = (pm as unknown as { editor: EditorLike }).editor;
    const button = (label: string): HTMLButtonElement => {
      const btn = Array.from(document.querySelectorAll<HTMLButtonElement>('.pa-rte-btn')).find(
        (b) => b.textContent === label,
      );
      expect(btn).toBeDefined();
      return btn!;
    };
    const click = (label: string): void => button(label).click();

    editor.commands.focus('end');
    click('I. Romawi');
    expect(pm.innerHTML).toContain('class="rich-roman"');
    expect(ta.value).toBe('I. Salpingitis kronik non spesifik');

    click('- Dash');
    expect(pm.innerHTML).toContain('class="rich-roman"');
    expect(pm.innerHTML).not.toContain('pa-dash-list');
    expect(ta.value).toBe('I. - Salpingitis kronik non spesifik');
    expect(button('I. Romawi').classList.contains('is-active')).toBe(true);
    expect(button('- Dash').classList.contains('is-active')).toBe(true);

    // Klik Dash lagi menghapus prefix dash; klik Titik mengganti prefix bullet.
    click('- Dash');
    expect(ta.value).toBe('I. Salpingitis kronik non spesifik');
    click('• Titik');
    expect(ta.value).toBe('I. • Salpingitis kronik non spesifik');
    click('- Dash');
    expect(ta.value).toBe('I. - Salpingitis kronik non spesifik');

    // Item Romawi kedua: dash menempel di baris itu, nomor item lain utuh.
    document.body.innerHTML = `
      <textarea name="hasil[1][makroskopis]">I. Satu
II. Dua
III. Tiga</textarea>
    `;
    document.head.innerHTML = '';
    mountPaRichEditors();
    const pm2 = document.querySelector<HTMLElement>('.ProseMirror')!;
    const editor2 = (pm2 as unknown as { editor: EditorLike }).editor;
    let posDua = -1;
    editor2.state.doc.descendants((node, pos) => {
      if (node.isText && node.text === 'Dua') posDua = pos;
    });
    editor2.commands.setTextSelection(posDua);
    Array.from(document.querySelectorAll<HTMLButtonElement>('.pa-rte-btn'))
      .find((b) => b.textContent === '- Dash')!
      .click();
    const ta2 = document.querySelector<HTMLTextAreaElement>('textarea')!;
    expect(ta2.value).toBe('I. Satu\nII. - Dua\nIII. Tiga');
    expect(pm2.innerHTML).toContain('<p>- Dua</p>');
    expect(pm2.innerHTML).not.toContain('pa-dash-list');
  });

  it('tombol Romawi di baris dash melanjutkan penomoran setelah dash', () => {
    document.body.innerHTML = `
      <textarea name="hasil[1][makroskopis]">I. - A
- B</textarea>
    `;
    mountPaRichEditors();
    const pm = document.querySelector<HTMLElement>('.ProseMirror')!;
    const ta = document.querySelector<HTMLTextAreaElement>('textarea')!;
    type EditorLike = {
      commands: {
        insertContent: (v: string) => boolean;
        setTextSelection: (pos: number) => boolean;
      };
      state: {
        doc: {
          descendants: (fn: (n: { isText: boolean; text?: string }, pos: number) => void) => void;
        };
      };
    };
    const editor = (pm as unknown as { editor: EditorLike }).editor;
    let posB = -1;
    editor.state.doc.descendants((node, pos) => {
      if (node.isText && node.text === 'B') posB = pos + 1;
    });
    editor.commands.setTextSelection(posB);
    const roman = Array.from(document.querySelectorAll<HTMLButtonElement>('.pa-rte-btn')).find(
      (b) => b.textContent === 'I. Romawi',
    )!;
    roman.click();
    // Item Romawi baru (II) setelah list dash, bukan sub-list di dalam dash.
    expect(pm.innerHTML).toMatch(/<\/ul><ol[^>]*start="2"[^>]*type="I"/);
    expect(pm.innerHTML).not.toMatch(/<ul[\s\S]*<ol[\s\S]*<\/li><\/ul>/);
    expect(ta.value).toBe('I. - A\n- B\nII.');
    editor.commands.insertContent('C');
    expect(ta.value).toBe('I. - A\n- B\nII. C');
  });

  it('item dash kosong diubah jadi item Romawi lanjutan', () => {
    document.body.innerHTML = `
      <textarea name="hasil[1][makroskopis]">I. - A
- </textarea>
    `;
    mountPaRichEditors();
    const pm = document.querySelector<HTMLElement>('.ProseMirror')!;
    const ta = document.querySelector<HTMLTextAreaElement>('textarea')!;
    type EditorLike = {
      commands: { setTextSelection: (pos: number) => boolean };
      state: {
        doc: {
          descendants: (fn: (n: { isText: boolean; text?: string }, pos: number) => void) => void;
        };
      };
    };
    const editor = (pm as unknown as { editor: EditorLike }).editor;
    let dashPos = -1;
    editor.state.doc.descendants((node, pos) => {
      if (node.type?.name === 'bulletList') dashPos = pos;
    });
    editor.commands.setTextSelection(dashPos + 3);
    Array.from(document.querySelectorAll<HTMLButtonElement>('.pa-rte-btn'))
      .find((b) => b.textContent === 'I. Romawi')!
      .click();
    expect(pm.innerHTML).not.toContain('pa-dash-list');
    expect(ta.value).toBe('I. - A\nII.');
  });
  it('submit tanpa edit tidak menimpa nilai textarea', () => {
    document.body.innerHTML = `
      <form id="form-pa">
        <textarea name="hasil[1][makroskopis]">A


B</textarea>
      </form>
    `;
    const ta = document.querySelector<HTMLTextAreaElement>('textarea')!;
    const original = ta.value;
    mountPaRichEditors();
    document.getElementById('form-pa')!.dispatchEvent(new Event('submit'));
    expect(ta.value).toBe(original);
  });

  it('submit setelah edit menyinkronkan marker', () => {
    document.body.innerHTML = `
      <form id="form-pa">
        <textarea name="hasil[1][makroskopis]">A</textarea>
      </form>
    `;
    const ta = document.querySelector<HTMLTextAreaElement>('textarea')!;
    mountPaRichEditors();
    const pm = document.querySelector<HTMLElement>('.ProseMirror')!;
    type EditorLike = {
      commands: { focus: (pos?: string) => boolean; insertContent: (v: string) => boolean };
    };
    const editor = (pm as unknown as { editor: EditorLike }).editor;
    editor.commands.focus('end');
    editor.commands.insertContent('X');
    document.getElementById('form-pa')!.dispatchEvent(new Event('submit'));
    expect(ta.value).toBe('AX');
  });

  it('event change hanya dipicu saat blur, bukan tiap ketukan', () => {
    document.body.innerHTML = `<form id="form-pa"><textarea name="hasil[1][makroskopis]">A</textarea></form>`;
    const ta = document.querySelector<HTMLTextAreaElement>('textarea')!;
    mountPaRichEditors();
    let changes = 0;
    let inputs = 0;
    ta.addEventListener('change', () => changes++);
    ta.addEventListener('input', () => inputs++);
    const pm = document.querySelector<HTMLElement>('.ProseMirror')!;
    type EditorLike = {
      commands: { focus: (pos?: string) => boolean; insertContent: (v: string) => boolean };
      emit: (event: string) => void;
    };
    const editor = (pm as unknown as { editor: EditorLike }).editor;
    editor.commands.focus('end');
    editor.commands.insertContent('B');
    expect(inputs).toBeGreaterThan(0);
    expect(changes).toBe(0);
    // Event blur editor (dipicu DOM saat fokus keluar) → change sekali.
    editor.emit('blur');
    expect(changes).toBe(1);
    // Submit setelah blur tidak mengirim change dua kali.
    document.getElementById('form-pa')!.dispatchEvent(new Event('submit'));
    expect(changes).toBe(1);
  });

  it('extension yang tidak terserialisasi dimatikan', () => {
    document.body.innerHTML = `<textarea name="hasil[1][makroskopis]">A</textarea>`;
    mountPaRichEditors();
    const pm = document.querySelector<HTMLElement>('.ProseMirror')!;
    type EditorLike = {
      schema: { nodes: Record<string, unknown>; marks: Record<string, unknown> };
    };
    const schema = (pm as unknown as { editor: EditorLike }).editor.schema;
    expect(schema.nodes.heading).toBeUndefined();
    expect(schema.nodes.codeBlock).toBeUndefined();
    expect(schema.nodes.horizontalRule).toBeUndefined();
    expect(schema.marks.strike).toBeUndefined();
    expect(schema.marks.link).toBeUndefined();
  });

  it('marker literal di-escape dan kembali utuh', () => {
    expect(roundTrip('2\\*3 dan p\\_value')).toBe('2\\*3 dan p\\_value');
    expect(roundTrip('*tebal 2\\*3*')).toBe('*tebal 2\\*3*');
    const html = markersToHtml('2\\*3');
    expect(html).toContain('2*3');
    expect(html).not.toContain('<strong>');
  });

  it('HTML lama disanitasi sebelum masuk editor', () => {
    const html = markersToHtml('<p>Ok</p><script>alert(1)</script><p><img alt="foto">teks</p>');
    expect(html).not.toContain('<script');
    expect(html).not.toContain('alert');
    expect(html).toContain('[foto]');
    expect(html).toContain('Ok');
  });

  it('sanitasi menembus wrapper tak dikenal', () => {
    const html = markersToHtml('<p><span onclick="x"><script>bad()</script>ok</span></p>');
    expect(html).not.toContain('<script');
    expect(html).not.toContain('onclick');
    expect(html).toContain('ok');
    const html2 = markersToHtml('<p><font><img src="x" onerror="alert(1)"></font></p>');
    expect(html2).not.toContain('<img');
    expect(html2).not.toContain('onerror');
  });

  it('baris kosong ganda tidak diciutkan', () => {
    expect(roundTrip('A\n\n\nB')).toBe('A\n\n\nB');
  });

  it('paragraf kedua item list jadi baris lanjutan, bukan blockquote', () => {
    const out = htmlToMarkers('<ul><li><p>A</p><p>B</p></li></ul>');
    expect(out).toBe('- A\nB');
    expect(markersToHtml(out)).not.toContain('<blockquote');
  });

  it('kutipan bertingkat disimpan sebagai >>', () => {
    expect(htmlToMarkers('<blockquote><blockquote><p>X</p></blockquote></blockquote>')).toBe(
      '>> X',
    );
  });

  it('editor dilepas dan bisa dipasang ulang saat wrapper hilang', () => {
    document.body.innerHTML = `<textarea name="hasil[1][makroskopis]">A</textarea>`;
    mountPaRichEditors();
    const ta = document.querySelector<HTMLTextAreaElement>('textarea')!;
    expect(document.querySelectorAll('.pa-rte-wrap').length).toBe(1);
    document.querySelector('.pa-rte-wrap')!.remove();
    mountPaRichEditors();
    expect(document.querySelectorAll('.pa-rte-wrap').length).toBe(1);
    expect(ta.dataset.extRteMounted).toBe('1');
  });

  it('dash mengganti prefix bullet varian lain', () => {
    document.body.innerHTML = `<textarea name="hasil[1][makroskopis]">I. – Endometriosis</textarea>`;
    mountPaRichEditors();
    const ta = document.querySelector<HTMLTextAreaElement>('textarea')!;
    Array.from(document.querySelectorAll<HTMLButtonElement>('.pa-rte-btn'))
      .find((b) => b.textContent === '- Dash')!
      .click();
    expect(ta.value).toBe('I. - Endometriosis');
  });

  it('required: aria-required terpasang dan invalid dicegah', () => {
    document.body.innerHTML = `<form><textarea name="hasil[1][makroskopis]" required>A</textarea></form>`;
    mountPaRichEditors();
    const pm = document.querySelector<HTMLElement>('.ProseMirror')!;
    const ta = document.querySelector<HTMLTextAreaElement>('textarea')!;
    expect(pm.getAttribute('aria-required')).toBe('true');
    // happy-dom tidak menjalankan constraint validation bawaan; event
    // invalid dikirim manual seperti yang dilakukan browser.
    const ev = new Event('invalid', { cancelable: true });
    ta.dispatchEvent(ev);
    expect(ev.defaultPrevented).toBe(true);
  });
});
