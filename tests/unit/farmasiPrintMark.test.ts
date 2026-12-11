import { describe, it, expect } from 'vitest';
import {
  farmasiMarkPrintHtml,
  pickFarmasiMarkLabel,
  resolveFarmasiMarkLabel,
  resolveFarmasiMarkLabelFromMaps,
  FARMASI_MARK_LABELS as PRINT_LABELS,
  FARMASI_MARK_SLUGS as PRINT_SLUGS,
} from '../../src/features/shared/farmasiPrintMark.js';
import {
  FARMASI_MARK_LABELS as API_LABELS,
  FARMASI_MARK_SLUGS as API_SLUGS,
} from '../../src/features/shared/farmasiMarkApi.js';
import { setMark } from '../../src/features/shared/markStorage.js';
import type { MarkMap } from '../../src/features/shared/markStorage.js';

function mem(): { getItem(k: string): string | null; setItem(k: string, v: string): void } {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) };
}

const item = (id: string, markedAt: number): MarkMap[string] => ({ idVisit: id, markedAt });

describe('farmasiPrintMark — konstanta bersama (RC#6)', () => {
  it('re-export dari farmasiPrintMark identik dengan farmasiMarkApi', () => {
    expect(PRINT_SLUGS).toBe(API_SLUGS);
    expect(PRINT_LABELS).toBe(API_LABELS);
    expect(new Set(Object.keys(PRINT_LABELS))).toEqual(new Set(PRINT_SLUGS));
  });
});

describe('farmasiPrintMark — label dari map (logika murni)', () => {
  it('tidak ada mark => label kosong', () => {
    expect(resolveFarmasiMarkLabelFromMaps('123', {})).toBe('');
    expect(resolveFarmasiMarkLabelFromMaps('123', { 'farmasi-prb': {} })).toBe('');
    expect(resolveFarmasiMarkLabelFromMaps('', { 'farmasi-prb': { '1': item('1', 1000) } })).toBe(
      '',
    );
  });

  it('satu slug aktif => label slug itu', () => {
    expect(resolveFarmasiMarkLabelFromMaps('1', { 'farmasi-prb': { '1': item('1', 1000) } })).toBe(
      'PRB',
    );
    expect(
      resolveFarmasiMarkLabelFromMaps('1', { 'farmasi-iter1': { '1': item('1', 1000) } }),
    ).toBe('ITER 1X');
    expect(
      resolveFarmasiMarkLabelFromMaps('1', { 'farmasi-iter2': { '1': item('1', 1000) } }),
    ).toBe('ITER 2X');
  });

  it('resep lain yang ter-mark tidak ikut terbawa', () => {
    expect(resolveFarmasiMarkLabelFromMaps('2', { 'farmasi-prb': { '1': item('1', 1000) } })).toBe(
      '',
    );
  });

  it('banyak slug aktif => markedAt terbaru menang', () => {
    const maps: Parameters<typeof resolveFarmasiMarkLabelFromMaps>[1] = {
      'farmasi-prb': { '1': item('1', 1000) },
      'farmasi-iter2': { '1': item('1', 2000) },
    };
    expect(resolveFarmasiMarkLabelFromMaps('1', maps)).toBe('ITER 2X');
    // Urutan kebalik: prb lebih baru → PRB menang walau iter2 ada.
    maps['farmasi-prb'] = { '1': item('1', 3000) };
    expect(resolveFarmasiMarkLabelFromMaps('1', maps)).toBe('PRB');
  });

  it('markedAt seri => prioritas prb > iter1 > iter2', () => {
    expect(
      resolveFarmasiMarkLabelFromMaps('1', {
        'farmasi-prb': { '1': item('1', 1000) },
        'farmasi-iter1': { '1': item('1', 1000) },
        'farmasi-iter2': { '1': item('1', 1000) },
      }),
    ).toBe('PRB');
    expect(
      resolveFarmasiMarkLabelFromMaps('1', {
        'farmasi-iter1': { '1': item('1', 1000) },
        'farmasi-iter2': { '1': item('1', 1000) },
      }),
    ).toBe('ITER 1X');
  });

  it('pick: waktu tak tersedia ikut tie-break prioritas', () => {
    expect(pickFarmasiMarkLabel([{ slug: 'farmasi-iter2' }, { slug: 'farmasi-prb' }])).toBe('PRB');
    expect(pickFarmasiMarkLabel([])).toBe('');
  });
});

describe('farmasiPrintMark — dari storage (loadMarkMap)', () => {
  it('tidak ada mark di storage => label kosong', () => {
    expect(resolveFarmasiMarkLabel('404', mem())).toBe('');
    expect(resolveFarmasiMarkLabel('', mem())).toBe('');
  });

  it('mark tersimpan di satu slug => labelnya', () => {
    const s = mem();
    const now = Date.now();
    setMark('farmasi-iter1', '77', s, now);
    expect(resolveFarmasiMarkLabel('77', s)).toBe('ITER 1X');
    expect(resolveFarmasiMarkLabel('78', s)).toBe('');
  });

  it('dua slug di storage => yang terbaru (markedAt) menang', () => {
    const s = mem();
    const now = Date.now();
    setMark('farmasi-prb', '88', s, now);
    setMark('farmasi-iter2', '88', s, now + 5000);
    expect(resolveFarmasiMarkLabel('88', s)).toBe('ITER 2X');
  });
});

describe('farmasiPrintMark — HTML cetak', () => {
  it('label kosong => html kosong (tanpa elemen)', () => {
    expect(farmasiMarkPrintHtml('')).toBe('');
    expect(farmasiMarkPrintHtml('   ')).toBe('');
  });

  it('label terisi => badge tebal merah berisi label', () => {
    const html = farmasiMarkPrintHtml('PRB');
    expect(html).toContain('ext-farmasi-mark');
    expect(html).toContain('PRB');
    expect(html).toContain('font-weight:800');
    expect(html).toContain('#b91c1c');
    expect(html).toContain('print-color-adjust:exact');
  });

  it('label di-escape sebelum masuk HTML', () => {
    const html = farmasiMarkPrintHtml('<b>PRB</b>');
    expect(html).not.toContain('<b>PRB</b>');
    expect(html).toContain('&lt;b&gt;PRB&lt;/b&gt;');
  });
});
