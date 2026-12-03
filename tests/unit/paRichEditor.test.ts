// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import {
  detectLineKind,
  getNextMarkerForLevel,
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
});
