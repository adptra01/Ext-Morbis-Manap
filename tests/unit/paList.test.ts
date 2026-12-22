import { describe, it, expect } from 'vitest';
import {
  normalizeBlockIndent,
  normalizeCombinedDashItems,
  normalizeGluedListMarker,
  inlineDashAlignPrefix,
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
    expect(splitListMarker('C. albicans ditemukan')).toBeNull();
    expect(splitListMarker('E. coli pada kultur')).toBeNull();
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

  it('baris ber-indent manual > tidak diubah', () => {
    expect(normalizeCombinedDashItems(['I. - Endometriosis', '>> - Salpingitis'])).toEqual([
      'I. - Endometriosis',
      '>> - Salpingitis',
    ]);
    expect(normalizeCombinedDashItems(['I. - A', '> -- B', '- C'])).toEqual([
      'I. - A',
      '> -- B',
      '- C',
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

describe('paList — normalizeBlockIndent', () => {
  it('mengabaikan indentasi template di baris pertama, termasuk ber-marker', () => {
    expect(normalizeBlockIndent([{ leading: 2, cleaned: 'Negatif keganasan' }])).toEqual([
      'Negatif keganasan',
    ]);
    expect(
      normalizeBlockIndent([
        { leading: 3, cleaned: '- Spesimen adekuat' },
        { leading: 0, cleaned: '- Atypical Squamous Cells' },
      ]),
    ).toEqual(['- Spesimen adekuat', '- Atypical Squamous Cells']);
    expect(
      normalizeBlockIndent([
        { leading: 2, cleaned: 'I. Spesimen pertama' },
        { leading: 0, cleaned: 'II. Spesimen kedua' },
      ]),
    ).toEqual(['I. Spesimen pertama', 'II. Spesimen kedua']);
    expect(
      normalizeBlockIndent([
        { leading: 2, cleaned: '1. Jaringan A' },
        { leading: 0, cleaned: '2. Jaringan B' },
      ]),
    ).toEqual(['1. Jaringan A', '2. Jaringan B']);
  });

  it('dedent seragam < 4 spasi (2/3 spasi template) juga rata', () => {
    expect(
      normalizeBlockIndent([
        { leading: 3, cleaned: 'I. Spesimen A' },
        { leading: 3, cleaned: 'II. Spesimen B' },
      ]),
    ).toEqual(['I. Spesimen A', 'II. Spesimen B']);
    expect(
      normalizeBlockIndent([
        { leading: 2, cleaned: '- A' },
        { leading: 2, cleaned: '- B' },
      ]),
    ).toEqual(['- A', '- B']);
    expect(
      normalizeBlockIndent([
        { leading: 3, cleaned: '> Kutipan manual' },
        { leading: 3, cleaned: 'lanjutan' },
      ]),
    ).toEqual(['> Kutipan manual', 'lanjutan']);
    expect(
      normalizeBlockIndent([
        { leading: 2, cleaned: 'I. Spesimen' },
        { leading: 4, cleaned: '- Sub' },
      ]),
    ).toEqual(['I. Spesimen', '  - Sub']);
  });

  it('dedent seragam >= 4 spasi tetap mempertahankan level relatif', () => {
    expect(
      normalizeBlockIndent([
        { leading: 16, cleaned: 'I. Bilasan bronkus' },
        { leading: 16, cleaned: '- Negative for malignancy' },
        { leading: 18, cleaned: '-- Sub' },
      ]),
    ).toEqual(['I. Bilasan bronkus', '- Negative for malignancy', '  -- Sub']);
  });

  it('indentasi manual > dan baris lanjutan dihormati', () => {
    expect(
      normalizeBlockIndent([
        { leading: 2, cleaned: '> Kutipan' },
        { leading: 0, cleaned: 'teks' },
      ]),
    ).toEqual(['  > Kutipan', 'teks']);
    expect(
      normalizeBlockIndent([
        { leading: 0, cleaned: '- utama' },
        { leading: 2, cleaned: '- nested' },
      ]),
    ).toEqual(['- utama', '  - nested']);
  });
});

describe('paList — inlineDashAlignPrefix', () => {
  it('mengembalikan prefix label sebelum dash inline', () => {
    expect(inlineDashAlignPrefix('DD: - Small cell carcinoma')).toBe('DD: ');
    expect(inlineDashAlignPrefix('DD:- Small cell carcinoma')).toBe('DD:');
    expect(inlineDashAlignPrefix('DD:  - Small cell carcinoma')).toBe('DD:  ');
    expect(inlineDashAlignPrefix('CATATAN: - Korelasi klinis')).toBe('CATATAN: ');
  });

  it('tidak cocok untuk penomoran/list biasa atau teks tanpa label', () => {
    expect(inlineDashAlignPrefix('I. - KGB colli dextra')).toBe('');
    expect(inlineDashAlignPrefix('- Poorly differentiated')).toBe('');
    expect(inlineDashAlignPrefix('Kesan: non-Hodgkin - limfoma')).toBe('');
    expect(inlineDashAlignPrefix('')).toBe('');
  });
});
