import { describe, it, expect } from 'vitest';
import {
  normalizeCombinedDashItems,
  normalizeGluedListMarker,
  parseIndentedListLine,
  shouldRestoreInitialRomanMarker,
  splitListMarker,
} from '../../src/features/shared/paList.js';

describe('paList — splitListMarker', () => {
  it('mengenali penomoran angka', () => {
    expect(splitListMarker('1. Jaringan ikat')).toEqual(['1.', 'Jaringan ikat']);
    expect(splitListMarker('12) Hasil baik')).toEqual(['12)', 'Hasil baik']);
  });

  it('mengenali penomoran romawi', () => {
    expect(splitListMarker('I. Spesimen pertama')).toEqual(['I.', 'Spesimen pertama']);
    expect(splitListMarker('II. Spesimen kedua')).toEqual(['II.', 'Spesimen kedua']);
    expect(splitListMarker('(IV) Kesimpulan akhir')).toEqual(['(IV)', 'Kesimpulan akhir']);
  });

  it('mengenali poin dash/bullet', () => {
    expect(splitListMarker('- Tidak ada keganasan')).toEqual(['-', 'Tidak ada keganasan']);
    expect(splitListMarker('• Catatan dokter')).toEqual(['•', 'Catatan dokter']);
  });

  it('mengenali alfabet dan indentasi spasi', () => {
    expect(splitListMarker('a. Poin alfabet')).toEqual(['a.', 'Poin alfabet']);
    expect(splitListMarker('• Bullet dot')).toEqual(['•', 'Bullet dot']);
    expect(parseIndentedListLine('    1. Sub item')).toEqual({
      indentLevel: 2,
      trimmed: '1. Sub item',
    });
  });

  it('memulihkan marker awal kecuali baris pengantar diikuti I.', () => {
    expect(
      shouldRestoreInitialRomanMarker([
        'Diterima dua buah jaringan sebagai berikut:',
        'I. Mammae dextra',
        'II. KGB axilla',
      ]),
    ).toBe(false);
    expect(
      shouldRestoreInitialRomanMarker([
        'Sediaan berasal dari mastektomi, masing-masing dievaluasi sebagai berikut:',
        '- Papilla mamma',
        'II. KGB axilla',
      ]),
    ).toBe(true);
    expect(shouldRestoreInitialRomanMarker(['Sediaan pertama', 'II. Sediaan kedua'])).toBe(true);
  });

  it('bukan penanda → null (teks polos utuh)', () => {
    expect(splitListMarker('Jaringan ikat tanpa keganasan')).toBeNull();
    expect(splitListMarker('ICD-O : 8070/3')).toBeNull();
    expect(splitListMarker('Dr. Suhair, Sp.OG')).toBeNull();
    expect(splitListMarker('In situ carcinoma')).toBeNull();
    expect(splitListMarker('No. RM 000123')).toBeNull();
    expect(splitListMarker('')).toBeNull();
    expect(splitListMarker('1.')).toBeNull();
    expect(splitListMarker('-')).toBeNull();
  });

  it('> / >> jadi indent manual tanpa marker', () => {
    expect(parseIndentedListLine('> abc')).toEqual({ indentLevel: 1, trimmed: 'abc' });
    expect(parseIndentedListLine('>> abc')).toEqual({ indentLevel: 2, trimmed: 'abc' });
    expect(parseIndentedListLine('  > abc')).toEqual({ indentLevel: 2, trimmed: 'abc' });
    expect(splitListMarker('> abc')).toBeNull();
  });

  it('tab dan spasi ganjil dinormalkan agar marker dikenali', () => {
    expect(parseIndentedListLine('\t- Tuba falopii')).toEqual({
      indentLevel: 1,
      trimmed: '- Tuba falopii',
    });
    expect(parseIndentedListLine(' - Tuba falopii')).toEqual({
      indentLevel: 0,
      trimmed: '- Tuba falopii',
    });
    expect(parseIndentedListLine('   II. Ovarium')).toEqual({
      indentLevel: 1,
      trimmed: 'II. Ovarium',
    });
    expect(parseIndentedListLine('\t\t> teks')).toEqual({
      indentLevel: 3,
      trimmed: 'teks',
    });
  });
});

describe('paList — normalizeCombinedDashItems', () => {
  it('dash setelah "I. - …" diratakan sejajar', () => {
    expect(
      normalizeCombinedDashItems([
        'I. - Endometriosis ovarium kanan',
        '- Salpingitis kronik non spesifik',
      ]),
    ).toEqual(['I. - Endometriosis ovarium kanan', '- Salpingitis kronik non spesifik']);
    expect(
      normalizeCombinedDashItems([
        'I. - Endometriosis ovarium kanan',
        '  -- Salpingitis kronik non spesifik',
      ]),
    ).toEqual(['I. - Endometriosis ovarium kanan', '- Salpingitis kronik non spesifik']);
    expect(
      normalizeCombinedDashItems([
        'I. - Endometriosis ovarium kanan',
        '   -    Salpingitis kronik non spesifik',
      ]),
    ).toEqual(['I. - Endometriosis ovarium kanan', '- Salpingitis kronik non spesifik']);
    expect(
      normalizeCombinedDashItems([
        'I. - Endometriosis ovarium kanan',
        '- Salpingitis kronik non spesifik',
        'I. - Kista endometriosis ovarium kiri',
        '  -- Salpingitis kronik non spesifik disertai kista paratuba',
      ]),
    ).toEqual([
      'I. - Endometriosis ovarium kanan',
      '- Salpingitis kronik non spesifik',
      'I. - Kista endometriosis ovarium kiri',
      '- Salpingitis kronik non spesifik disertai kista paratuba',
    ]);
  });

  it('tanpa dash di item Romawi, nested dash tidak diubah', () => {
    const items = ['I. Spesimen satu', '- Papilla mamma', '-- Sub-poin'];
    expect(normalizeCombinedDashItems(items)).toEqual(items);
  });

  it('paragraf baru atau item non-dash mengakhiri konteks', () => {
    expect(normalizeCombinedDashItems(['I. - A', '- B', 'Teks bebas', '-- C'], [0, 2])).toEqual([
      'I. - A',
      '- B',
      'Teks bebas',
      '-- C',
    ]);
  });
});

describe('paList — normalizeGluedListMarker', () => {
  it('menyisipkan spasi antara penanda dan dash', () => {
    expect(normalizeGluedListMarker('II.- Ovarium kiri')).toBe('II. - Ovarium kiri');
    expect(normalizeGluedListMarker('1.- Satu')).toBe('1. - Satu');
    expect(normalizeGluedListMarker('a.- Huruf')).toBe('a. - Huruf');
    expect(normalizeGluedListMarker('  (IV)- Empat')).toBe('  (IV) - Empat');
  });

  it('tidak mengubah teks biasa', () => {
    expect(normalizeGluedListMarker('I. Sudah ada spasi')).toBe('I. Sudah ada spasi');
    expect(normalizeGluedListMarker('1.-3 rentang tanpa spasi')).toBe('1.-3 rentang tanpa spasi');
    expect(normalizeGluedListMarker('No. RM 123')).toBe('No. RM 123');
  });
});
