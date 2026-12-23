import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  FARMASI_MARK_LABELS,
  FARMASI_MARK_SLUGS,
  farmasiMarkExportPath,
  farmasiMarkListPath,
  farmasiMarkListPathMany,
  farmasiMarkPath,
  farmasiMarkToggleRequest,
  fetchFarmasiMarkBatch,
  fetchFarmasiMarkMapForIds,
  hasFarmasiMark,
  isFarmasiMarkSlug,
} from '../../src/features/shared/farmasiMarkApi.js';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('farmasiMarkApi — routing slug/path', () => {
  it('hanya tujuh slug farmasi yang dikenali', () => {
    expect(FARMASI_MARK_SLUGS).toEqual([
      'farmasi-prb',
      'farmasi-iter1',
      'farmasi-iter2',
      'farmasi-umum',
      'farmasi-preop',
      'farmasi-postop',
      'farmasi-test',
    ]);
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
      'farmasi-umum': 'UMUM',
      'farmasi-preop': 'PRE-OP',
      'farmasi-postop': 'POST OP',
      'farmasi-test': 'TEST',
    });
  });

  it('path memakai namespace /api/farmasi/mark/ (bukan casemix)', () => {
    expect(farmasiMarkPath('farmasi-prb', 'toggle')).toBe('/api/farmasi/mark/farmasi-prb/toggle');
    expect(farmasiMarkPath('farmasi-iter1', 'list')).toBe('/api/farmasi/mark/farmasi-iter1/list');
    expect(farmasiMarkPath('farmasi-iter2', 'export')).toBe(
      '/api/farmasi/mark/farmasi-iter2/export',
    );
    expect(farmasiMarkPath('farmasi-preop', 'toggle')).toBe(
      '/api/farmasi/mark/farmasi-preop/toggle',
    );
    expect(farmasiMarkPath('farmasi-postop', 'list')).toBe('/api/farmasi/mark/farmasi-postop/list');
    expect(farmasiMarkPath('farmasi-test', 'toggle')).toBe('/api/farmasi/mark/farmasi-test/toggle');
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
  it('paralel ke tujuh slug dan hanya mengembalikan yang bertanda', async () => {
    const urls: string[] = [];
    vi.stubGlobal('fetch', async (url: string) => {
      urls.push(String(url));
      const marked =
        String(url).includes('farmasi-prb') ||
        String(url).includes('farmasi-iter2') ||
        String(url).includes('farmasi-postop') ||
        String(url).includes('farmasi-test');
      return {
        ok: true,
        status: 200,
        json: async () => ({ ok: true, marks: marked ? { R1: { nama: 'X' } } : {} }),
      };
    });
    const res = await fetchFarmasiMarkBatch('R1');
    expect(res).toEqual({
      'farmasi-prb': true,
      'farmasi-iter2': true,
      'farmasi-postop': true,
      'farmasi-test': true,
    });
    expect(urls).toHaveLength(7);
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

  it('semua slug berhasil tapi tidak ada yang bertanda = {} (sah, bukan null)', async () => {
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

describe('farmasiMarkApi — fetchFarmasiMarkMapForIds (batch cetak)', () => {
  it('path many memakai satu ids gabungan yang di-encode', () => {
    expect(farmasiMarkListPathMany('farmasi-prb', ['R 1/2', 'R2'])).toBe(
      '/api/farmasi/mark/farmasi-prb/list?ids=R%201%2F2%2CR2',
    );
  });

  it('tujuh slug sukses → map per slug, marked_at diparse ke epoch ms', async () => {
    const urls: string[] = [];
    vi.stubGlobal('fetch', async (url: string) => {
      urls.push(String(url));
      const u = String(url);
      const marks = u.includes('farmasi-prb')
        ? { R1: { marked_at: '2026-01-02 03:04:05' } }
        : u.includes('farmasi-iter2')
          ? { R2: { marked_at: '2026-01-03T04:05:06' } }
          : {};
      return { ok: true, status: 200, json: async () => ({ ok: true, marks }) };
    });
    const map = await fetchFarmasiMarkMapForIds(['R1', 'R2']);
    expect(map).toEqual({
      'farmasi-prb': { R1: { markedAt: Date.parse('2026-01-02T03:04:05') } },
      'farmasi-iter1': {},
      'farmasi-iter2': { R2: { markedAt: Date.parse('2026-01-03T04:05:06') } },
      'farmasi-umum': {},
      'farmasi-preop': {},
      'farmasi-postop': {},
      'farmasi-test': {},
    });
    expect(urls).toHaveLength(7);
    for (const slug of FARMASI_MARK_SLUGS) {
      expect(urls.some((u) => u.endsWith(`/api/farmasi/mark/${slug}/list?ids=R1%2CR2`))).toBe(true);
    }
  });

  it('satu slug gagal (throw) → null, bukan map parsial', async () => {
    vi.stubGlobal('fetch', async (url: string) => {
      if (String(url).includes('farmasi-iter1')) throw new Error('offline');
      return {
        ok: true,
        status: 200,
        json: async () => ({ ok: true, marks: { R1: {} } }),
      };
    });
    await expect(fetchFarmasiMarkMapForIds(['R1'])).resolves.toBeNull();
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
    await expect(fetchFarmasiMarkMapForIds(['R1'])).resolves.toBeNull();
  });

  it('ids kosong/blank = null tanpa memanggil jaringan', async () => {
    const f = vi.fn();
    vi.stubGlobal('fetch', f);
    await expect(fetchFarmasiMarkMapForIds(['  ', ''])).resolves.toBeNull();
    expect(f).not.toHaveBeenCalled();
  });

  it('ids di-trim & unique sebelum dikirim', async () => {
    const urls: string[] = [];
    vi.stubGlobal('fetch', async (url: string) => {
      urls.push(String(url));
      return { ok: true, status: 200, json: async () => ({ ok: true, marks: {} }) };
    });
    await fetchFarmasiMarkMapForIds([' R1 ', 'R1', '', 'R2']);
    expect(urls).toHaveLength(7);
    for (const u of urls) {
      expect(new URL(u, 'http://localhost').searchParams.get('ids')).toBe('R1,R2');
    }
  });

  it('maks 100 id; marked_at invalid / nilai non-object tetap hit {} tanpa markedAt', async () => {
    const urls: string[] = [];
    vi.stubGlobal('fetch', async (url: string) => {
      urls.push(String(url));
      return {
        ok: true,
        status: 200,
        json: async () => ({
          ok: true,
          marks: { R1: { marked_at: 'bukan tanggal' }, R2: null, R3: 'x' },
        }),
      };
    });
    const ids = Array.from({ length: 101 }, (_, i) => 'I' + i);
    const map = await fetchFarmasiMarkMapForIds(ids);
    expect(new URL(urls[0], 'http://localhost').searchParams.get('ids')?.split(',')).toHaveLength(
      100,
    );
    expect(map?.['farmasi-prb']).toEqual({ R1: {}, R2: {}, R3: {} });
    expect(map?.['farmasi-iter1']).toEqual({ R1: {}, R2: {}, R3: {} });
  });

  it('>100 id di-chunk, bukan dipotong: semua id terkirim & hit di chunk kedua terbaca', async () => {
    const urls: string[] = [];
    vi.stubGlobal('fetch', async (url: string) => {
      urls.push(String(url));
      const u = new URL(String(url), 'http://localhost');
      const ids = (u.searchParams.get('ids') ?? '').split(',');
      const marks: Record<string, unknown> = {};
      if (ids.includes('I100') && u.pathname.includes('farmasi-prb')) marks.I100 = {};
      return { ok: true, status: 200, json: async () => ({ ok: true, marks }) };
    });
    const ids = Array.from({ length: 101 }, (_, i) => 'I' + i);
    const map = await fetchFarmasiMarkMapForIds(ids);
    // 7 slug × 2 chunk
    expect(urls).toHaveLength(14);
    const prbIds = urls
      .filter((u) => u.includes('farmasi-prb'))
      .flatMap((u) => (new URL(u, 'http://localhost').searchParams.get('ids') ?? '').split(','));
    expect([...prbIds].sort()).toEqual([...ids].sort());
    expect(map?.['farmasi-prb']).toEqual({ I100: {} });
  });

  it('{ R1: null } → { R1: {} }, konsisten dengan batch yang menganggap R1 bertanda', async () => {
    vi.stubGlobal('fetch', async () => ({
      ok: true,
      status: 200,
      json: async () => ({ ok: true, marks: { R1: null } }),
    }));
    const map = await fetchFarmasiMarkMapForIds(['R1']);
    expect(map?.['farmasi-prb']).toEqual({ R1: {} });
    const batch = await fetchFarmasiMarkBatch('R1');
    expect(batch).toEqual(Object.fromEntries(FARMASI_MARK_SLUGS.map((slug) => [slug, true])));
  });
});
