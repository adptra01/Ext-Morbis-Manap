// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import {
  detectLineKind,
  getNextMarkerForLevel,
  initPaRichEditors,
  replaceLineMarker,
  toggleListKind,
} from '../../src/features/shared/paRichEditor.js';

describe('paRichEditor (textarea toolbar)', () => {
  it('mendeteksi marker daftar', () => {
    expect(detectLineKind('I. Sediaan')).toEqual({ kind: 'roman', value: 'I' });
    expect(detectLineKind('2. Jaringan')).toEqual({ kind: 'number', value: '2' });
    expect(detectLineKind('a. Batas')).toEqual({ kind: 'alpha', value: 'a' });
    expect(detectLineKind('- Poin')).toEqual({ kind: 'dash', value: '-' });
    expect(detectLineKind('-- Subpoin')).toEqual({ kind: 'dash', value: '--' });
  });

  it('mengganti marker baris', () => {
    expect(replaceLineMarker('I. Sediaan', 'II. ')).toBe('II. Sediaan');
    expect(replaceLineMarker('- Poin', '-- ')).toBe('-- Poin');
  });

  it('melanjutkan penomoran romawi/angka', () => {
    expect(getNextMarkerForLevel(['I. Satu'], 'roman')).toBe('II. ');
    expect(getNextMarkerForLevel(['1. Satu'], 'number')).toBe('2. ');
    expect(getNextMarkerForLevel(['a. Satu'], 'alpha')).toBe('b. ');
  });

  it('toggle marker pada baris', () => {
    expect(toggleListKind('Sediaan', 'roman', [])).toBe('I. Sediaan');
    expect(toggleListKind('I. Sediaan', 'roman', [])).toBe('Sediaan');
    expect(toggleListKind('- Poin', 'dash', [])).toBe('Poin');
  });

  it('memasang toolbar pada textarea PA yang didukung', () => {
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
    expect(textareas.slice(0, 5).every((textarea) => textarea.dataset.paRichAttached === '1')).toBe(
      true,
    );
    expect(textareas[5].dataset.paRichAttached).not.toBe('1');
    expect(document.querySelectorAll('.ext-pa-text-toolbar')).toHaveLength(5);
  });

  it('memasang toolbar pada Saran/Catatan form atas', () => {
    document.body.innerHTML = `
      <table>
        <tr><td>Saran</td><td><textarea name="saran"></textarea></td></tr>
        <tr><td>Catatan</td><td><textarea id="catatan" name="catatan"></textarea></td></tr>
        <tr><td>Keterangan Klinis</td><td><textarea name="keterangan_klinis"></textarea></td></tr>
      </table>`;
    initPaRichEditors();
    const [saran, catatan, klinis] = Array.from(document.querySelectorAll('textarea'));
    expect(saran.dataset.paRichAttached).toBe('1');
    expect(catatan.dataset.paRichAttached).toBe('1');
    expect(klinis.dataset.paRichAttached).not.toBe('1');
  });
});
