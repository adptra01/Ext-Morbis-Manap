import { describe, it, expect, vi, afterEach } from 'vitest';

// Modul pusat dibuat Unit U2 — mock factory di sini membuat import
// farmasiMarks.ts bisa diuji tanpa jaringan. Tipe mock disamakan dengan
// kontrak baru (Temuan 1): null = offline/gagal muat, BUKAN "kosong" —
// test murni di file ini tidak menjalankan refreshCentral, jadi mock
// selalu-offline ini cukup dan akurat.
vi.mock('../../src/features/shared/farmasiMarkApi.js', () => ({
  // Konstanta bersama harus ada di mock karena farmasiMarks/farmasiPrintMark
  // mengimpornya (rumah tunggal: farmasiMarkApi — RC#6).
  FARMASI_MARK_SLUGS: [
    'farmasi-prb',
    'farmasi-iter1',
    'farmasi-iter2',
    'farmasi-umum',
    'farmasi-preop',
    'farmasi-postop',
    'farmasi-test',
  ],
  FARMASI_MARK_LABELS: {
    'farmasi-prb': 'PRB',
    'farmasi-iter1': 'ITER 1X',
    'farmasi-iter2': 'ITER 2X',
    'farmasi-umum': 'UMUM',
    'farmasi-preop': 'PRE-OP',
    'farmasi-postop': 'POST OP',
    'farmasi-test': 'TEST',
  },
  fetchFarmasiMarkBatch: async (_resepId: string): Promise<Record<string, boolean> | null> => null,
}));

import {
  FARMASI_LABELS,
  FARMASI_SLUGS,
  activeSlugFromPresence,
  computePopoverPosition,
  decideCentralAction,
  farmasiTriggerLabel,
  labelForSlug,
  isCopyResepPrintPage,
  isSalinanResepPrintPage,
  nextActiveSlug,
  outboxStatusFromEntries,
  outboxStatusTitle,
  parseCopyResepId,
  parseSalinanResepId,
  pickResepId,
  resolveDropdownDirection,
  settledOutboxStatus,
  toggleExclusivePresence,
  cachedPasienInfo,
  fetchPasienInfo,
  emptyFarmasiPresence,
  makePasienInfoCacheEntry,
  nextPopoverIndex,
  PASIEN_INFO_CACHE_TTL_MS,
  RESEP_ID_NOT_FOUND_MESSAGE,
  type FarmasiSlug,
} from '../../src/features/farmasiMarks.js';
import type { MarkOutboxEntry } from '../../src/features/shared/markOutbox.js';

const outboxEntry = (over: Partial<MarkOutboxEntry> = {}): MarkOutboxEntry => ({
  mark: 'farmasi-prb',
  idVisit: 'R1',
  marked: true,
  info: {},
  at: 0,
  tries: 0,
  nextAt: 0,
  lastStatus: null,
  failed: false,
  ...over,
});

const hanyaAktif = (p: Record<FarmasiSlug, boolean>, slug: FarmasiSlug): void => {
  for (const s of FARMASI_SLUGS) expect(p[s]).toBe(s === slug);
};

describe('farmasiMarks — konstanta bersama & cache helper', () => {
  it('emptyFarmasiPresence diturunkan dari konstanta bersama (semua false)', () => {
    const empty = emptyFarmasiPresence();
    expect(Object.keys(empty).sort()).toEqual([...FARMASI_SLUGS].sort());
    expect(Object.values(empty).every((v) => v === false)).toBe(true);
  });

  it('cache pasien: hit segar, miss bila resep berganti / TTL lewat', () => {
    const entry = makePasienInfoCacheEntry('R1', { norm: '0001', nama: 'X' }, 1000);
    expect(cachedPasienInfo(entry, 'R1', 1000)).toEqual({ norm: '0001', nama: 'X' });
    expect(cachedPasienInfo(entry, 'R1', 1000 + PASIEN_INFO_CACHE_TTL_MS - 1)).not.toBeNull();
    expect(cachedPasienInfo(entry, 'R1', 1000 + PASIEN_INFO_CACHE_TTL_MS)).toBeNull();
    expect(cachedPasienInfo(entry, 'R2', 1000)).toBeNull();
    expect(cachedPasienInfo(null, 'R1', 1000)).toBeNull();
  });

  it('pesan ID resep tak ditemukan jelas (tidak diam)', () => {
    expect(RESEP_ID_NOT_FOUND_MESSAGE).toContain('tidak bisa disimpan');
    expect(RESEP_ID_NOT_FOUND_MESSAGE).toContain('ID resep tidak ditemukan di halaman ini');
  });
});

describe('farmasiMarks — navigasi keyboard popover', () => {
  it('ArrowDown/ArrowUp bergerak dan membungkus di ujung', () => {
    expect(nextPopoverIndex(0, 'ArrowDown', 3)).toBe(1);
    expect(nextPopoverIndex(2, 'ArrowDown', 3)).toBe(0);
    expect(nextPopoverIndex(2, 'ArrowUp', 3)).toBe(1);
    expect(nextPopoverIndex(0, 'ArrowUp', 3)).toBe(2);
  });

  it('tanpa fokus (current=-1): Down ke pertama, Up ke terakhir', () => {
    expect(nextPopoverIndex(-1, 'ArrowDown', 3)).toBe(0);
    expect(nextPopoverIndex(-1, 'ArrowUp', 3)).toBe(2);
  });

  it('Home/End ke ujung; tombol lain / count 0 → null', () => {
    expect(nextPopoverIndex(2, 'Home', 3)).toBe(0);
    expect(nextPopoverIndex(0, 'End', 3)).toBe(2);
    expect(nextPopoverIndex(1, 'Enter', 3)).toBeNull();
    expect(nextPopoverIndex(1, 'a', 3)).toBeNull();
    expect(nextPopoverIndex(0, 'ArrowDown', 0)).toBeNull();
  });
});

describe('farmasiMarks — label mapping', () => {
  it('semua slug dipetakan ke label tampilnya', () => {
    expect(FARMASI_LABELS).toEqual({
      'farmasi-prb': 'PRB',
      'farmasi-iter1': 'ITER 1X',
      'farmasi-iter2': 'ITER 2X',
      'farmasi-umum': 'UMUM',
      'farmasi-preop': 'PRE-OP',
      'farmasi-postop': 'POST OP',
      'farmasi-test': 'TEST',
    });
    expect(labelForSlug('farmasi-prb')).toBe('PRB');
    expect(labelForSlug('farmasi-iter1')).toBe('ITER 1X');
    expect(labelForSlug('farmasi-iter2')).toBe('ITER 2X');
    expect(labelForSlug('farmasi-preop')).toBe('PRE-OP');
    expect(labelForSlug('farmasi-postop')).toBe('POST OP');
    expect(labelForSlug('farmasi-test')).toBe('TEST');
    expect(labelForSlug('slug-asing')).toBe('');
  });

  it('label tombol pemicu dinamis mengikuti mark aktif', () => {
    expect(farmasiTriggerLabel(null)).toBe('Tandai Farmasi');
    expect(farmasiTriggerLabel('farmasi-prb')).toBe('PRB');
    expect(farmasiTriggerLabel('farmasi-iter1')).toBe('ITER 1X');
    expect(farmasiTriggerLabel('farmasi-iter2')).toBe('ITER 2X');
    expect(farmasiTriggerLabel('farmasi-preop')).toBe('PRE-OP');
    expect(farmasiTriggerLabel('farmasi-postop')).toBe('POST OP');
    expect(farmasiTriggerLabel('farmasi-test')).toBe('TEST');
  });
});

describe('farmasiMarks — eksklusivitas satu tandai', () => {
  it('pilih satu → hanya satu aktif di map', () => {
    const kosong: Partial<Record<string, boolean>> = {};
    const prb = toggleExclusivePresence(kosong, 'farmasi-prb');
    hanyaAktif(prb, 'farmasi-prb');

    const iter2 = toggleExclusivePresence(prb, 'farmasi-iter2');
    hanyaAktif(iter2, 'farmasi-iter2');

    const iter1 = toggleExclusivePresence(iter2, 'farmasi-iter1');
    hanyaAktif(iter1, 'farmasi-iter1');
  });

  it('klik opsi yang sedang aktif = batal tandai (toggle off)', () => {
    expect(nextActiveSlug('farmasi-prb', 'farmasi-prb')).toBeNull();
    expect(nextActiveSlug(null, 'farmasi-iter1')).toBe('farmasi-iter1');
    expect(nextActiveSlug('farmasi-prb', 'farmasi-iter2')).toBe('farmasi-iter2');

    const aktif = toggleExclusivePresence({}, 'farmasi-iter1');
    const batal = toggleExclusivePresence(aktif, 'farmasi-iter1');
    expect(batal).toEqual({
      'farmasi-prb': false,
      'farmasi-iter1': false,
      'farmasi-iter2': false,
      'farmasi-umum': false,
      'farmasi-preop': false,
      'farmasi-postop': false,
      'farmasi-test': false,
    });
    expect(activeSlugFromPresence(batal)).toBeNull();
  });

  it('presence basi multi-slug tetap deterministik (prioritas urutan slug)', () => {
    expect(activeSlugFromPresence({ 'farmasi-iter2': true, 'farmasi-prb': true })).toBe(
      'farmasi-prb',
    );
    expect(activeSlugFromPresence({ 'farmasi-postop': true, 'farmasi-preop': true })).toBe(
      'farmasi-preop',
    );
    expect(activeSlugFromPresence({ 'farmasi-test': true, 'farmasi-postop': true })).toBe(
      'farmasi-postop',
    );
    expect(activeSlugFromPresence({ 'farmasi-preop': true, 'farmasi-umum': true })).toBe(
      'farmasi-umum',
    );
    expect(activeSlugFromPresence({ 'farmasi-iter2': true })).toBe('farmasi-iter2');
    expect(activeSlugFromPresence({})).toBeNull();
  });
});

describe('farmasiMarks — arah dropdown responsif', () => {
  const viewport = { width: 1024, height: 800 };

  it('ruang bawah cukup → down', () => {
    const rect = { top: 80, bottom: 110, left: 100, right: 260 };
    expect(resolveDropdownDirection(rect, viewport.height, 150)).toBe('down');
    const pos = computePopoverPosition(rect, viewport, { width: 190, height: 150 });
    expect(pos.direction).toBe('down');
    expect(pos.top).toBe(114); // rect.bottom + 4
  });

  it('ruang bawah tidak cukup → up', () => {
    const rect = { top: 690, bottom: 720, left: 100, right: 260 };
    expect(resolveDropdownDirection(rect, viewport.height, 150)).toBe('up');
    const pos = computePopoverPosition(rect, viewport, { width: 190, height: 150 });
    expect(pos.direction).toBe('up');
    expect(pos.top).toBe(536); // rect.top - height - 4
  });

  it('posisi horizontal rata-kanan tombol dan diclam ke viewport', () => {
    const rect = { top: 80, bottom: 110, left: 900, right: 1030 };
    const pos = computePopoverPosition(rect, viewport, { width: 190, height: 150 });
    expect(pos.left).toBe(1024 - 190 - 8); // rect.right - width melebihi batas kanan
  });
});

describe('farmasiMarks — gabung pusat (versi tunggal resep)', () => {
  const dasar = {
    localPresent: false,
    localFromCentral: false,
    hasUnmark: false,
    hasPending: false,
  };

  it('pusat true & belum unmark → set-central', () => {
    expect(decideCentralAction({ ...dasar, centralHas: true })).toBe('set-central');
  });

  it('pusat true tapi sudah unmark lokal → jangan hidupkan lagi', () => {
    expect(decideCentralAction({ ...dasar, centralHas: true, hasUnmark: true })).toBe('none');
  });

  it('pusat true di samping mark klik user slug lain → jangan cerminkan (none)', () => {
    expect(decideCentralAction({ ...dasar, centralHas: true, hasOtherUserMark: true })).toBe(
      'none',
    );
    // Tanpa mark user lain, perilaku lama tetap: set-central.
    expect(decideCentralAction({ ...dasar, centralHas: true, hasOtherUserMark: false })).toBe(
      'set-central',
    );
  });

  it('pusat tidak ada & mark lokal fromCentral & tidak pending → forget', () => {
    expect(
      decideCentralAction({
        ...dasar,
        centralHas: false,
        localPresent: true,
        localFromCentral: true,
      }),
    ).toBe('forget');
  });

  it('mark klik user / masih pending tidak dibuang oleh pusat kosong', () => {
    expect(
      decideCentralAction({
        ...dasar,
        centralHas: false,
        localPresent: true,
        localFromCentral: false,
      }),
    ).toBe('none');
    expect(
      decideCentralAction({
        ...dasar,
        centralHas: false,
        localPresent: true,
        localFromCentral: true,
        hasPending: true,
      }),
    ).toBe('none');
  });
});

describe('farmasiMarks — status antrean kirim (enqueue)', () => {
  const fulfilled = { status: 'fulfilled', value: undefined } as PromiseFulfilledResult<unknown>;
  const rejected = {
    status: 'rejected',
    reason: new Error('storage penuh'),
  } as PromiseRejectedResult;

  it('semua berhasil / tidak ada job → null (atribut status dihapus)', () => {
    expect(settledOutboxStatus([fulfilled, fulfilled])).toBeNull();
    expect(settledOutboxStatus([])).toBeNull();
  });

  it('ada satu saja rejected → failed (tidak ditelan diam-diam)', () => {
    expect(settledOutboxStatus([fulfilled, rejected])).toBe('failed');
    expect(settledOutboxStatus([rejected])).toBe('failed');
  });

  it('title status: pending/failed berisi pesan, null kosong', () => {
    expect(outboxStatusTitle('pending')).toContain('Belum disinkronkan');
    expect(outboxStatusTitle('failed')).toContain('Gagal');
    expect(outboxStatusTitle('failed')).toContain('Sinkron');
    expect(outboxStatusTitle(null)).toBe('');
    expect(outboxStatusTitle(null, true)).toContain('Sudah disinkronkan');
  });
});

describe('farmasiMarks — status antrean dari ISI outbox', () => {
  it('tidak ada entry / semua null → null (antrean kosong, sudah ter-ACK)', () => {
    expect(outboxStatusFromEntries([])).toBeNull();
    expect(outboxStatusFromEntries([null, null, null])).toBeNull();
  });

  it('salah satu entry masih ada → pending', () => {
    expect(outboxStatusFromEntries([outboxEntry()])).toBe('pending');
    expect(outboxStatusFromEntries([null, outboxEntry({ mark: 'farmasi-iter1' }), null])).toBe(
      'pending',
    );
  });

  it('failed menang meski ada entry pending lain', () => {
    expect(
      outboxStatusFromEntries([
        outboxEntry(),
        outboxEntry({ mark: 'farmasi-iter2', failed: true }),
      ]),
    ).toBe('failed');
    expect(outboxStatusFromEntries([outboxEntry({ failed: true })])).toBe('failed');
  });
});

describe('farmasiMarks — halaman cetak copy resep', () => {
  it('pathname copy resep dikenali, halaman detail bukan', () => {
    expect(isCopyResepPrintPage('/all-cetak/resep/cetak-copy-resep')).toBe(true);
    expect(isCopyResepPrintPage('/v2/all-cetak/resep/cetak-copy-resep')).toBe(true);
    expect(isCopyResepPrintPage('/inventory/resep/penerimaan/detail')).toBe(false);
    expect(isCopyResepPrintPage('/inventory/penjualan-resep-edit/detail')).toBe(false);
    expect(isCopyResepPrintPage('')).toBe(false);
  });

  it('ID_RESEP diambil dari ?id= (trim), selain itu kosong', () => {
    expect(parseCopyResepId('?id=242941')).toBe('242941');
    expect(parseCopyResepId('id=242941')).toBe('242941');
    expect(parseCopyResepId('?x=1&id=%20987%20')).toBe('987');
    expect(parseCopyResepId('?id=')).toBe('');
    expect(parseCopyResepId('')).toBe('');
    expect(parseCopyResepId('?visit=123')).toBe('');
  });

  it('ID_RESEP copy resep fallback ke id_resep/penjualan bila id kosong', () => {
    expect(parseCopyResepId('?id_resep=555')).toBe('555');
    expect(parseCopyResepId('?penjualan=777')).toBe('777');
    expect(parseCopyResepId('?id=1&id_resep=2')).toBe('1');
  });

  it('pathname salinan resep dikenali persis, cetak-resep-asli bukan', () => {
    expect(isSalinanResepPrintPage('/inventory/print/cetak-resep')).toBe(true);
    expect(isSalinanResepPrintPage('/inventory/print/cetak-resep/')).toBe(true);
    expect(isSalinanResepPrintPage('/v2/inventory/print/cetak-resep')).toBe(true);
    expect(isSalinanResepPrintPage('/inventory/print/cetak-resep-asli')).toBe(false);
    expect(isSalinanResepPrintPage('/all-cetak/resep/cetak-copy-resep')).toBe(false);
    expect(isSalinanResepPrintPage('')).toBe(false);
  });

  it('ID_RESEP salinan diambil dari ?id_resep= (fallback ?id=)', () => {
    expect(parseSalinanResepId('?id_resep=244889')).toBe('244889');
    expect(parseSalinanResepId('?id=123')).toBe('123');
    expect(parseSalinanResepId('?id_resep=%20244%20')).toBe('244');
    expect(parseSalinanResepId('')).toBe('');
  });
});

describe('farmasiMarks — fetchPasienInfo: cache hanya dari envelope yang dijawab server', () => {
  afterEach(() => vi.unstubAllGlobals());

  const okEnv = (env: Record<string, unknown>): Response =>
    ({ ok: true, json: async () => env }) as Response;
  const notOkResp = { ok: false, json: async () => ({}) } as unknown as Response;
  const badJsonResp = {
    ok: true,
    json: async (): Promise<never> => {
      throw new Error('bukan json');
    },
  } as unknown as Response;

  it('fetch gagal (reject) → tidak di-cache; panggilan berikutnya fetch lagi', async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new Error('jaringan putus'))
      .mockResolvedValueOnce(okEnv({ NO_RM: '00123', NAMA_PAS: 'SITI' }));
    vi.stubGlobal('fetch', fetchMock);
    await expect(fetchPasienInfo('RFAIL1')).resolves.toEqual({ norm: '', nama: '' });
    await expect(fetchPasienInfo('RFAIL1')).resolves.toEqual({ norm: '00123', nama: 'SITI' });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('resp tidak ok → tidak di-cache; panggilan berikutnya fetch lagi', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(notOkResp)
      .mockResolvedValueOnce(okEnv({ NO_RM: '00456', NAMA_PAS: 'BUDI' }));
    vi.stubGlobal('fetch', fetchMock);
    await expect(fetchPasienInfo('RNOTOK1')).resolves.toEqual({ norm: '', nama: '' });
    await expect(fetchPasienInfo('RNOTOK1')).resolves.toEqual({ norm: '00456', nama: 'BUDI' });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('json rusak → tidak di-cache; panggilan berikutnya fetch lagi', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(badJsonResp)
      .mockResolvedValueOnce(okEnv({ NO_RM: '00099', NAMA_PAS: 'RINA' }));
    vi.stubGlobal('fetch', fetchMock);
    await expect(fetchPasienInfo('RBADJSON1')).resolves.toEqual({ norm: '', nama: '' });
    await expect(fetchPasienInfo('RBADJSON1')).resolves.toEqual({ norm: '00099', nama: 'RINA' });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('envelope valid tapi kosong BOLEH di-cache (fetch tidak diulang)', async () => {
    const fetchMock = vi.fn().mockResolvedValue(okEnv({}));
    vi.stubGlobal('fetch', fetchMock);
    await expect(fetchPasienInfo('REMPTY1')).resolves.toEqual({ norm: '', nama: '' });
    await expect(fetchPasienInfo('REMPTY1')).resolves.toEqual({ norm: '', nama: '' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('envelope valid berisi data → di-cache (fetch tidak diulang)', async () => {
    const fetchMock = vi.fn().mockResolvedValue(okEnv({ NO_RM: '00789', NAMA_PAS: 'ANI' }));
    vi.stubGlobal('fetch', fetchMock);
    await expect(fetchPasienInfo('ROK1')).resolves.toEqual({ norm: '00789', nama: 'ANI' });
    await expect(fetchPasienInfo('ROK1')).resolves.toEqual({ norm: '00789', nama: 'ANI' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe('farmasiMarks — resolve ID_RESEP', () => {
  it('kandidat pertama yang terisi menang (setelah trim)', () => {
    expect(pickResepId([' 123 ', '456'])).toBe('123');
    expect(pickResepId(['', null, undefined, ' 789 '])).toBe('789');
    expect(pickResepId(['', null])).toBe('');
  });
});
