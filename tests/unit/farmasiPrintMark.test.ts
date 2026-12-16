// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import {
  farmasiMarkPrintHtml,
  installFarmasiMarkPrintBadge,
  normalizePrintIds,
  pickFarmasiMarkLabel,
  removeFarmasiMarkPrintBadge,
  resolveFarmasiMarkLabel,
  resolveFarmasiMarkLabelForIds,
  resolveFarmasiMarkLabelForPrint,
  resolveFarmasiMarkLabelFromCentral,
  resolveFarmasiMarkLabelFromMaps,
  FARMASI_MARK_LABELS as PRINT_LABELS,
  FARMASI_MARK_SLUGS as PRINT_SLUGS,
} from '../../src/features/shared/farmasiPrintMark.js';
import {
  FARMASI_MARK_LABELS as API_LABELS,
  FARMASI_MARK_SLUGS as API_SLUGS,
} from '../../src/features/shared/farmasiMarkApi.js';
import { loadMarkMap, removeMark, setMark } from '../../src/features/shared/markStorage.js';
import type { MarkMap } from '../../src/features/shared/markStorage.js';

beforeEach(() => {
  // Tombstone unmark disimpan di localStorage default (bukan Store injeksi);
  // bersihkan agar tidak bocor antar-test.
  window.localStorage.clear();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function mem(): { getItem(k: string): string | null; setItem(k: string, v: string): void } {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) };
}

/** Format waktu server "Y-m-d H:i:s" (detik, waktu lokal). */
function centralTime(ms: number): string {
  const d = new Date(ms);
  const p = (n: number): string => String(n).padStart(2, '0');
  return (
    `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ` +
    `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`
  );
}

const centralEpoch = (ms: number): number => {
  const text = centralTime(ms);
  return Date.parse(text.replace(' ', 'T'));
};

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

  it('slug PRE-OP / POST OP dipetakan & ikut prioritas tie-break', () => {
    expect(
      resolveFarmasiMarkLabelFromMaps('1', { 'farmasi-preop': { '1': item('1', 1000) } }),
    ).toBe('PRE-OP');
    expect(
      resolveFarmasiMarkLabelFromMaps('1', { 'farmasi-postop': { '1': item('1', 1000) } }),
    ).toBe('POST OP');
    expect(resolveFarmasiMarkLabelFromMaps('1', { 'farmasi-test': { '1': item('1', 1000) } })).toBe(
      'TEST',
    );
    expect(pickFarmasiMarkLabel([{ slug: 'farmasi-test' }, { slug: 'farmasi-postop' }])).toBe(
      'POST OP',
    );
    expect(pickFarmasiMarkLabel([{ slug: 'farmasi-postop' }, { slug: 'farmasi-preop' }])).toBe(
      'PRE-OP',
    );
    expect(pickFarmasiMarkLabel([{ slug: 'farmasi-preop' }, { slug: 'farmasi-umum' }])).toBe(
      'UMUM',
    );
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

describe('farmasiPrintMark — multi-id & beforeprint (lokal)', () => {
  it('normalizePrintIds: trim, buang kosong, unique, urutan tetap', () => {
    expect(normalizePrintIds([' 1 ', '', '1', ' 2 ', '   '])).toEqual(['1', '2']);
    expect(normalizePrintIds(' 7 ')).toEqual(['7']);
    expect(normalizePrintIds('')).toEqual([]);
    expect(normalizePrintIds(['', '  '])).toEqual([]);
  });

  it('resolveFarmasiMarkLabelForIds: id utama kosong, id kedua ada', () => {
    const s = mem();
    setMark('farmasi-iter1', 'R2', s, Date.now());
    expect(resolveFarmasiMarkLabelForIds(['', ' R2 '], s)).toBe('ITER 1X');
    expect(resolveFarmasiMarkLabelForIds(['', '  '], s)).toBe('');
  });

  it('resolveFarmasiMarkLabelForIds: semua kandidat dikumpulkan, terbaru menang', () => {
    const s = mem();
    const now = Date.now();
    setMark('farmasi-iter1', 'R1', s, now);
    setMark('farmasi-iter2', 'R2', s, now + 5000);
    expect(resolveFarmasiMarkLabelForIds(['R1', 'R2'], s)).toBe('ITER 2X');
    setMark('farmasi-prb', 'R2', s, now + 9000);
    expect(resolveFarmasiMarkLabelForIds(['R1', 'R2'], s)).toBe('PRB');
  });

  it('resolveFarmasiMarkLabel lama tetap membaca storage yang sama', () => {
    const s = mem();
    setMark('farmasi-iter2', '99', s, Date.now());
    expect(resolveFarmasiMarkLabel('99', s)).toBe('ITER 2X');
  });
});

describe('farmasiPrintMark — label dari pusat', () => {
  it('resolveFarmasiMarkLabelFromCentral: terbaru menang, tie-break slug, map kosong', () => {
    expect(
      resolveFarmasiMarkLabelFromCentral('R1', {
        'farmasi-prb': { R1: { markedAt: 1000 } },
        'farmasi-iter1': { R1: { markedAt: 3000 } },
      }),
    ).toBe('ITER 1X');
    expect(
      resolveFarmasiMarkLabelFromCentral('R1', {
        'farmasi-prb': { R1: { markedAt: 1000 } },
        'farmasi-iter2': { R1: { markedAt: 1000 } },
      }),
    ).toBe('PRB');
    expect(resolveFarmasiMarkLabelFromCentral('R1', null)).toBe('');
    expect(resolveFarmasiMarkLabelFromCentral('', { 'farmasi-prb': { R1: {} } })).toBe('');
  });

  it('lokal ada => langsung label, fetch tidak dipanggil', async () => {
    const s = mem();
    setMark('farmasi-prb', 'R1', s, Date.now());
    const fetcher = vi.fn();
    await expect(
      resolveFarmasiMarkLabelForPrint(['R1', 'R2'], {
        store: s,
        fetcher: fetcher as unknown as typeof fetch,
      }),
    ).resolves.toBe('PRB');
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('pusat ada => label + cermin memakai marked_at server', async () => {
    const s = mem();
    const now = Date.now();
    const serverAt = Math.floor(now / 1000) * 1000 - 60_000;
    const expected = centralEpoch(serverAt);
    const fetcher = (async (url: string) => {
      const marks = String(url).includes('farmasi-iter2')
        ? { R2: { marked_at: centralTime(serverAt) } }
        : {};
      return { ok: true, status: 200, json: async () => ({ ok: true, marks }) };
    }) as unknown as typeof fetch;

    await expect(
      resolveFarmasiMarkLabelForPrint(['R1', 'R2'], { store: s, fetcher, now }),
    ).resolves.toBe('ITER 2X');

    const mirror = loadMarkMap('farmasi-iter2', s, now);
    expect(mirror['R2']).toEqual({
      idVisit: 'R2',
      markedAt: expected,
      fromCentral: true,
    });
    expect(mirror['R1']).toBeUndefined();
    expect(loadMarkMap('farmasi-iter1', s, now)).toEqual({});
  });

  it('dua slug pusat: marked_at terbaru menang & tetap menang saat lokal', async () => {
    const s = mem();
    const base = Math.floor(Date.now() / 1000) * 1000;
    const prbAt = base - 120_000;
    const iter2At = base - 60_000;
    const fetcher = (async (url: string) => {
      const u = String(url);
      const marks = u.includes('farmasi-prb')
        ? { R1: { marked_at: centralTime(prbAt) } }
        : u.includes('farmasi-iter2')
          ? { R1: { marked_at: centralTime(iter2At) } }
          : {};
      return { ok: true, status: 200, json: async () => ({ ok: true, marks }) };
    }) as unknown as typeof fetch;

    await expect(resolveFarmasiMarkLabelForPrint(['R1'], { store: s, fetcher })).resolves.toBe(
      'ITER 2X',
    );
    expect(loadMarkMap('farmasi-prb', s)['R1']?.markedAt).toBe(centralEpoch(prbAt));
    expect(loadMarkMap('farmasi-iter2', s)['R1']?.markedAt).toBe(centralEpoch(iter2At));
    // Baca lokal murni (tanpa jaringan) memakai markedAt server yang sama.
    expect(resolveFarmasiMarkLabelForIds(['R1'], s)).toBe('ITER 2X');

    // Resolve berikutnya hanya dari cermin lokal (pusat tak terjangkau):
    // tie-break memakai marked_at server, bukan waktu fetch — tetap ITER 2X.
    const offline = (async () => {
      throw new Error('offline');
    }) as unknown as typeof fetch;
    await expect(
      resolveFarmasiMarkLabelForPrint(['R1'], { store: s, fetcher: offline }),
    ).resolves.toBe('ITER 2X');
  });

  it('tombstone unmark aktif => pusat diabaikan & cermin tidak ditulis', async () => {
    const s = mem();
    const now = Date.now();
    setMark('farmasi-prb', 'R1', s, now);
    removeMark('farmasi-prb', 'R1', s); // tulis tombstone unmark
    const fetcher = (async (url: string) => ({
      ok: true,
      status: 200,
      json: async () => ({
        ok: true,
        marks: String(url).includes('farmasi-prb') ? { R1: { marked_at: centralTime(now) } } : {},
      }),
    })) as unknown as typeof fetch;

    await expect(resolveFarmasiMarkLabelForPrint(['R1'], { store: s, fetcher })).resolves.toBe('');
    expect(loadMarkMap('farmasi-prb', s)['R1']).toBeUndefined();
    expect(loadMarkMap('farmasi-iter1', s)['R1']).toBeUndefined();
    expect(loadMarkMap('farmasi-iter2', s)['R1']).toBeUndefined();
  });

  it('cermin lokal ada + pusat kosong => "" dan cermin di-forget', async () => {
    const s = mem();
    setMark('farmasi-prb', 'R1', s, Date.now(), true);
    const fetcher = (async () => ({
      ok: true,
      status: 200,
      json: async () => ({ ok: true, marks: {} }),
    })) as unknown as typeof fetch;

    await expect(resolveFarmasiMarkLabelForPrint(['R1'], { store: s, fetcher })).resolves.toBe('');
    expect(loadMarkMap('farmasi-prb', s)['R1']).toBeUndefined();
  });

  it('cermin lokal ada + pusat masih ada => label tetap, markedAt = marked_at server', async () => {
    const s = mem();
    const base = Math.floor(Date.now() / 1000) * 1000;
    const localAt = base - 10 * 60_000;
    const serverAt = base - 60_000;
    setMark('farmasi-prb', 'R1', s, localAt, true);
    const fetcher = (async () => ({
      ok: true,
      status: 200,
      json: async () => ({ ok: true, marks: { R1: { marked_at: centralTime(serverAt) } } }),
    })) as unknown as typeof fetch;

    await expect(resolveFarmasiMarkLabelForPrint(['R1'], { store: s, fetcher })).resolves.toBe(
      'PRB',
    );
    const mirror = loadMarkMap('farmasi-prb', s)['R1'];
    expect(mirror?.markedAt).toBe(centralEpoch(serverAt));
    expect(mirror?.fromCentral).toBe(true);
  });

  it('id utama kosong, id kedua ada di pusat => label + ids hanya R2', async () => {
    const s = mem();
    const urls: string[] = [];
    const fetcher = (async (url: string) => {
      urls.push(String(url));
      return {
        ok: true,
        status: 200,
        json: async () => ({ ok: true, marks: { R2: { marked_at: '2026-03-01 01:02:03' } } }),
      };
    }) as unknown as typeof fetch;

    await expect(
      resolveFarmasiMarkLabelForPrint(['', ' R2 '], { store: s, fetcher }),
    ).resolves.toBe('PRB');
    expect(urls).toHaveLength(7);
    for (const u of urls) {
      expect(new URL(u).searchParams.get('ids')).toBe('R2');
    }
  });

  it('fake timers: sukses cepat membersihkan semua timer', async () => {
    vi.useFakeTimers();
    const s = mem();
    const fetcher = (async () => ({
      ok: true,
      status: 200,
      json: async () => ({ ok: true, marks: {} }),
    })) as unknown as typeof fetch;

    await expect(
      resolveFarmasiMarkLabelForPrint(['R1'], { store: s, fetcher, timeoutMs: 3000 }),
    ).resolves.toBe('');
    expect(vi.getTimerCount()).toBe(0);
  });

  it('fake timers: timeout meng-abort signal & hasil telat tidak menulis cermin', async () => {
    vi.useFakeTimers();
    const s = mem();
    let resolveFetch: ((res: Response) => void) | undefined;
    let seenSignal: AbortSignal | undefined;
    const late = new Promise<Response>((resolve) => {
      resolveFetch = resolve;
    });
    const fetcher = ((_url: string, init?: RequestInit) => {
      seenSignal = init?.signal ?? undefined;
      return late;
    }) as typeof fetch;

    const pending = resolveFarmasiMarkLabelForPrint(['R1'], {
      store: s,
      fetcher,
      timeoutMs: 1000,
    });
    await vi.advanceTimersByTimeAsync(1000);
    await expect(pending).resolves.toBe('');
    expect(seenSignal?.aborted).toBe(true);

    // Respons telat tetap datang setelah abort: tidak boleh menulis cermin.
    resolveFetch?.({
      ok: true,
      status: 200,
      json: async () => ({
        ok: true,
        marks: { R1: { marked_at: centralTime(Date.now()) } },
      }),
    } as Response);
    await vi.runAllTimersAsync();
    expect(loadMarkMap('farmasi-prb', s)['R1']).toBeUndefined();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('pusat gagal total => "" tanpa throw', async () => {
    const s = mem();
    const failing = (async () => {
      throw new Error('offline');
    }) as unknown as typeof fetch;
    await expect(
      resolveFarmasiMarkLabelForPrint(['R1'], { store: s, fetcher: failing }),
    ).resolves.toBe('');
  });

  it('ids kosong => "" tanpa menyentuh jaringan', async () => {
    const fetcher = vi.fn();
    await expect(
      resolveFarmasiMarkLabelForPrint(['', '  '], {
        store: mem(),
        fetcher: fetcher as unknown as typeof fetch,
      }),
    ).resolves.toBe('');
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('store null eksplisit => label pusat dipakai tanpa menulis mirror', async () => {
    const fetcher = (async () => ({
      ok: true,
      status: 200,
      json: async () => ({ ok: true, marks: { R1: { marked_at: '2026-04-01 00:00:00' } } }),
    })) as unknown as typeof fetch;
    await expect(resolveFarmasiMarkLabelForPrint(['R1'], { store: null, fetcher })).resolves.toBe(
      'PRB',
    );
    expect(window.localStorage.getItem('morbis_mark_farmasi-prb_markers')).toBeNull();
  });
});

describe('farmasiPrintMark — install badge idempoten', () => {
  it('label kosong => false & DOM tidak berubah', () => {
    const host = document.createElement('div');
    host.innerHTML = '<main class="t-main"></main>';
    expect(installFarmasiMarkPrintBadge(host, '   ')).toBe(false);
    expect(host.querySelector('.ext-farmasi-mark')).toBeNull();
  });

  it('pasang sebelum .t-main, idempoten, update teks, dan tetap ter-escape', () => {
    const host = document.createElement('div');
    host.innerHTML = '<header>H</header><main class="t-main">M</main>';
    const before = host.querySelector('.t-main');

    expect(installFarmasiMarkPrintBadge(host, 'PRB', before)).toBe(true);
    const wrap = host.querySelector('.ext-farmasi-mark-wrap');
    expect(wrap).toBeTruthy();
    expect(wrap?.nextElementSibling).toBe(before);
    expect(wrap?.textContent).toBe('PRB');
    expect(host.querySelectorAll('.ext-farmasi-mark')).toHaveLength(1);

    // idempoten: panggilan ulang label sama tidak menambah elemen
    expect(installFarmasiMarkPrintBadge(host, 'PRB', before)).toBe(true);
    expect(host.querySelectorAll('.ext-farmasi-mark-wrap')).toHaveLength(1);
    expect(host.querySelectorAll('.ext-farmasi-mark')).toHaveLength(1);

    // label berubah (mis. jawaban pusat terlambat) → teks diganti
    expect(installFarmasiMarkPrintBadge(host, 'ITER 2X')).toBe(true);
    expect(host.querySelectorAll('.ext-farmasi-mark-wrap')).toHaveLength(1);
    expect(host.querySelector('.ext-farmasi-mark')?.textContent).toBe('ITER 2X');

    // label berbahaya tidak menjadi markup
    expect(installFarmasiMarkPrintBadge(host, '<b>PRB</b>')).toBe(true);
    const mark = host.querySelector('.ext-farmasi-mark');
    expect(mark?.innerHTML).toContain('&lt;b&gt;PRB&lt;/b&gt;');
    expect(mark?.querySelector('b')).toBeNull();
  });

  it('before bukan anak host / null => badge di awal host', () => {
    const host = document.createElement('div');
    host.innerHTML = '<header>H</header>';
    const outside = document.createElement('main');
    expect(installFarmasiMarkPrintBadge(host, 'PRB', outside)).toBe(true);
    expect(host.firstElementChild?.classList.contains('ext-farmasi-mark-wrap')).toBe(true);
  });

  it('remove: hapus wrapper/badge, idempoten, elemen lain aman', () => {
    const host = document.createElement('div');
    host.innerHTML = '<header>H</header><main class="t-main">M</main>';
    expect(removeFarmasiMarkPrintBadge(host)).toBe(false);

    installFarmasiMarkPrintBadge(host, 'PRB', host.querySelector('.t-main'));
    // Badge lepas (mis. markup lama tanpa wrapper) juga harus terhapus.
    const stray = document.createElement('div');
    stray.className = 'ext-farmasi-mark';
    stray.textContent = 'PRB';
    host.appendChild(stray);

    expect(removeFarmasiMarkPrintBadge(host)).toBe(true);
    expect(host.querySelector('.ext-farmasi-mark-wrap')).toBeNull();
    expect(host.querySelector('.ext-farmasi-mark')).toBeNull();
    expect(host.querySelector('header')?.textContent).toBe('H');
    expect(host.querySelector('.t-main')?.textContent).toBe('M');
    expect(removeFarmasiMarkPrintBadge(host)).toBe(false);
  });
});
