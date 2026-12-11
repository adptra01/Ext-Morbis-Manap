import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  FARMASI_MARK_LABELS,
  FARMASI_MARK_SLUGS,
  farmasiMarkExportPath,
  farmasiMarkListPath,
  farmasiMarkPath,
  farmasiMarkToggleRequest,
  fetchFarmasiMarkBatch,
  hasFarmasiMark,
  isFarmasiMarkSlug,
} from '../../src/features/shared/farmasiMarkApi.js';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('farmasiMarkApi — routing slug/path', () => {
  it('hanya tiga slug farmasi yang dikenali', () => {
    expect(FARMASI_MARK_SLUGS).toEqual(['farmasi-prb', 'farmasi-iter1', 'farmasi-iter2']);
    for (const slug of FARMASI_MARK_SLUGS) expect(isFarmasiMarkSlug(slug)).toBe(true);
    expect(isFarmasiMarkSlug('labor')).toBe(false);
    expect(isFarmasiMarkSlug('farmasi-prb-x')).toBe(false);
    expect(isFarmasiMarkSlug('')).toBe(false);
  });

  it('pin sinkronisasi: kunci FARMASI_MARK_LABELS == set FARMASI_MARK_SLUGS (RC#6)', () => {
    expect(new Set(Object.keys(FARMASI_MARK_LABELS))).toEqual(new Set(FARMASI_MARK_SLUGS));
    expect(FARMASI_MARK_LABELS).toEqual({
      'farmasi-prb': 'PRB',
      'farmasi-iter1': 'ITER 1X',
      'farmasi-iter2': 'ITER 2X',
    });
  });

  it('path memakai namespace /api/farmasi/mark/ (bukan casemix)', () => {
    expect(farmasiMarkPath('farmasi-prb', 'toggle')).toBe('/api/farmasi/mark/farmasi-prb/toggle');
    expect(farmasiMarkPath('farmasi-iter1', 'list')).toBe('/api/farmasi/mark/farmasi-iter1/list');
    expect(farmasiMarkPath('farmasi-iter2', 'export')).toBe(
      '/api/farmasi/mark/farmasi-iter2/export',
    );
    expect(farmasiMarkPath('farmasi-prb', 'toggle')).not.toContain('/api/casemix/');
  });

  it('query list/export di-encode', () => {
    expect(farmasiMarkListPath('farmasi-prb', 'R 1/2')).toBe(
      '/api/farmasi/mark/farmasi-prb/list?ids=R%201%2F2',
    );
    expect(farmasiMarkExportPath('farmasi-iter2', '2026-01-01', '2026-01-31')).toBe(
      '/api/farmasi/mark/farmasi-iter2/export?tanggalAwal=2026-01-01&tanggalAkhir=2026-01-31',
    );
  });

  it('toggle: body resep_id/marked/identitas, default null', () => {
    expect(farmasiMarkToggleRequest('farmasi-prb', 'R1', true)).toEqual({
      path: '/api/farmasi/mark/farmasi-prb/toggle',
      body: { resep_id: 'R1', marked: true, norm: null, nama: null, user: null },
    });
    expect(
      farmasiMarkToggleRequest('farmasi-iter1', 'R2', false, {
        norm: 'A',
        nama: 'B',
        user: 'U',
      }),
    ).toEqual({
      path: '/api/farmasi/mark/farmasi-iter1/toggle',
      body: { resep_id: 'R2', marked: false, norm: 'A', nama: 'B', user: 'U' },
    });
  });
});

describe('farmasiMarkApi — parsing list', () => {
  it('resep dianggap bertanda hanya bila ada di marks dan respons sukses', () => {
    expect(hasFarmasiMark({ ok: true, marks: { R1: {} } }, 'R1')).toBe(true);
    expect(hasFarmasiMark({ ok: true, marks: { R1: {} } }, 'R2')).toBe(false);
    expect(hasFarmasiMark({ ok: false, marks: { R1: {} } }, 'R1')).toBe(false);
    expect(hasFarmasiMark({ ok: true }, 'R1')).toBe(false);
    expect(hasFarmasiMark({ ok: true, marks: null }, 'R1')).toBe(false);
    expect(hasFarmasiMark(null, 'R1')).toBe(false);
    expect(hasFarmasiMark({ ok: true, marks: { R1: {} } }, '  ')).toBe(false);
  });
});

describe('farmasiMarkApi — fetchFarmasiMarkBatch', () => {
  it('paralel ke tiga slug dan hanya mengembalikan yang bertanda', async () => {
    const urls: string[] = [];
    vi.stubGlobal('fetch', async (url: string) => {
      urls.push(String(url));
      const marked = String(url).includes('farmasi-prb') || String(url).includes('farmasi-iter2');
      return {
        ok: true,
        status: 200,
        json: async () => ({ ok: true, marks: marked ? { R1: { nama: 'X' } } : {} }),
      };
    });
    const res = await fetchFarmasiMarkBatch('R1');
    expect(res).toEqual({ 'farmasi-prb': true, 'farmasi-iter2': true });
    expect(urls).toHaveLength(3);
    for (const slug of FARMASI_MARK_SLUGS) {
      expect(urls.some((u) => u.endsWith(`/api/farmasi/mark/${slug}/list?ids=R1`))).toBe(true);
    }
  });

  it('offline/gagal = null tanpa throw (kontrak baru, bukan {})', async () => {
    vi.stubGlobal('fetch', async () => {
      throw new Error('offline');
    });
    await expect(fetchFarmasiMarkBatch('R1')).resolves.toBeNull();
  });

  it('satu slug gagal (throw) → null, bukan Record parsial', async () => {
    vi.stubGlobal('fetch', async (url: string) => {
      if (String(url).includes('farmasi-iter1')) throw new Error('offline');
      return {
        ok: true,
        status: 200,
        json: async () => ({ ok: true, marks: { R1: {} } }),
      };
    });
    await expect(fetchFarmasiMarkBatch('R1')).resolves.toBeNull();
  });

  it('satu slug balas ok:false → null', async () => {
    vi.stubGlobal('fetch', async (url: string) => {
      const bad = String(url).includes('farmasi-iter2');
      return {
        ok: true,
        status: 200,
        json: async () => (bad ? { ok: false } : { ok: true, marks: { R1: {} } }),
      };
    });
    await expect(fetchFarmasiMarkBatch('R1')).resolves.toBeNull();
  });

  it('ketiga slug berhasil tapi tidak ada yang bertanda = {} (sah, bukan null)', async () => {
    vi.stubGlobal('fetch', async () => ({
      ok: true,
      status: 200,
      json: async () => ({ ok: true, marks: {} }),
    }));
    await expect(fetchFarmasiMarkBatch('R1')).resolves.toEqual({});
  });

  it('resep kosong = null tanpa memanggil jaringan', async () => {
    const f = vi.fn();
    vi.stubGlobal('fetch', f);
    await expect(fetchFarmasiMarkBatch('  ')).resolves.toBeNull();
    expect(f).not.toHaveBeenCalled();
  });
});
