// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import {
  detectLineKind,
  getNextMarkerForLevel,
  initPaRichEditors,
  parseTextToEditorHtml,
  replaceLineMarker,
  serializeEditorToText,
} from '../../src/features/shared/paRichEditor.js';

describe('paRichEditor', () => {
  it('mengubah Markdown menjadi HTML visual dan indentasi', () => {
    const html = parseTextToEditorHtml('  **I.** *Hasil* __morfologi__');
    const editor = document.createElement('div');
    editor.innerHTML = html;

    expect(editor.firstElementChild?.getAttribute('data-indent')).toBe('1');
    expect(editor.innerHTML).toContain('<b>I.</b>');
    expect(editor.innerHTML).toContain('<i>Hasil</i>');
    expect(editor.innerHTML).toContain('<u>morfologi</u>');
  });

  it('menyimpan format visual kembali sebagai teks Markdown', () => {
    const editor = document.createElement('div');
    editor.innerHTML = '<div data-indent="1"><b>Tebal</b> <i>Miring</i> <u>Garis</u></div>';

    expect(serializeEditorToText(editor)).toBe('  **Tebal** *Miring* __Garis__');
  });

  it('menerjemahkan data lama tanpa format tanpa berubah', () => {
    const editor = document.createElement('div');
    editor.innerHTML = '<div data-indent="0">Adenokarsinoma</div>';

    expect(serializeEditorToText(editor)).toBe('Adenokarsinoma');
  });

  it('melanjutkan nomor setelah sub-bullet pada level yang sama', () => {
    const editor = document.createElement('div');
    editor.innerHTML =
      '<div data-indent="0">I. Mammae dextra</div>' +
      '<div data-indent="1">- Papilla mamma</div>' +
      '<div data-indent="0"><br></div>';
    const current = editor.lastElementChild as HTMLElement;

    expect(getNextMarkerForLevel(current, 0, 'roman')).toBe('II. ');
  });

  it('mengganti marker tanpa menghapus format dalam TextNode', () => {
    const line = document.createElement('div');
    line.innerHTML = '- <b>Massa</b> <i>kenyal</i>';

    replaceLineMarker(line, 'I. ');

    expect(line.textContent).toBe('I. Massa kenyal');
    expect(line.querySelector('b')?.textContent).toBe('Massa');
    expect(line.querySelector('i')?.textContent).toBe('kenyal');
  });

  it('mendeteksi semua jenis marker campuran', () => {
    expect(detectLineKind('II. Hasil')).toEqual({ kind: 'roman', value: 'II' });
    expect(detectLineKind('2. Hasil')).toEqual({ kind: 'number', value: '2' });
    expect(detectLineKind('b. Hasil')).toEqual({ kind: 'alpha', value: 'b' });
    expect(detectLineKind('- Hasil')).toEqual({ kind: 'dash', value: '-' });
    expect(detectLineKind('• Hasil')).toEqual({ kind: 'dot', value: '•' });
  });

  it('meningkatkan textarea hasil PA yang didukung, termasuk saran dan catatan', () => {
    document.body.innerHTML = `
      <table id="tblDistribusi">
        <tr><td><textarea name="hasil[1][makroskopis]"></textarea></td></tr>
        <tr><td><textarea name="hasil[2][mikroskopis]"></textarea></td></tr>
        <tr><td><textarea name="hasil[1][kesimpulan]"></textarea></td></tr>
        <tr><td><textarea name="hasil[1][saran]"></textarea></td></tr>
        <tr><td><textarea name="hasil[1][catatan]"></textarea></td></tr>
      </table>
      <textarea name="keterangan_klinis"></textarea>`;

    initPaRichEditors();

    const textareas = Array.from(document.querySelectorAll('textarea'));
    expect(textareas.slice(0, 5).every((textarea) => textarea.style.display === 'none')).toBe(true);
    expect(textareas[5].style.display).not.toBe('none');
    expect(document.querySelectorAll('#tblDistribusi [contenteditable="true"]')).toHaveLength(5);
  });

  it('meningkatkan textarea Saran dan Catatan form atas di luar tblDistribusi', () => {
    document.body.innerHTML = `
      <table class="form-atas">
        <tr><td>Saran</td><td><textarea name="saran"></textarea></td></tr>
        <tr><td>Catatan</td><td><textarea id="catatan" name="catatan"></textarea></td></tr>
        <tr><td>Keterangan Klinis</td><td><textarea name="keterangan_klinis"></textarea></td></tr>
      </table>`;

    initPaRichEditors();

    const [saran, catatan, klinis] = Array.from(document.querySelectorAll('textarea'));
    expect(saran.style.display).toBe('none');
    expect(catatan.style.display).toBe('none');
    expect(klinis.style.display).not.toBe('none');
    expect(document.querySelectorAll('[contenteditable="true"]')).toHaveLength(2);
  });

  it('mereset style bawaan dan mengikuti status/value yang diubah Morbis', async () => {
    document.body.innerHTML = `
      <table id="tblDistribusi">
        <tr class="bold text-center"><td>
          <div class="flex"><textarea name="hasil[1][makroskopis]">Awal</textarea></div>
          <select class="onChangesIntegrasiData"></select>
        </td></tr>
      </table>`;
    const textarea = document.querySelector('textarea') as HTMLTextAreaElement;
    const parent = textarea.parentElement as HTMLElement;

    initPaRichEditors();

    const wrapper = parent.querySelector('div') as HTMLDivElement;
    const editor = wrapper.querySelector('[contenteditable]') as HTMLDivElement;
    expect(parent.style.display).toBe('block');
    expect(wrapper.style.fontWeight).toBe('normal');
    expect(wrapper.style.textAlign).toBe('left');

    textarea.value = '**Diperbarui**';
    document.querySelector('select')?.dispatchEvent(new Event('change', { bubbles: true }));
    await new Promise((resolve) => window.setTimeout(resolve, 0));
    expect(editor.innerHTML).toContain('<b>Diperbarui</b>');

    textarea.disabled = true;
    await new Promise((resolve) => window.setTimeout(resolve, 0));
    expect(editor.contentEditable).toBe('false');
    expect(editor.style.backgroundColor).toBe('#f1f5f9');
  });
});
