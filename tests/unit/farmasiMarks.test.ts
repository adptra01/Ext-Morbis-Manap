import { describe, it, expect, vi } from 'vitest';

// Modul pusat dibuat Unit U2 — mock factory di sini membuat import
// farmasiMarks.ts bisa diuji tanpa jaringan. Tipe mock disamakan dengan
// kontrak baru (Temuan 1): null = offline/gagal muat, BUKAN "kosong" —
// test murni di file ini tidak menjalankan refreshCentral, jadi mock
// selalu-offline ini cukup dan akurat.
vi.mock('../../src/features/shared/farmasiMarkApi.js', () => ({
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
  nextActiveSlug,
  outboxStatusTitle,
  parseCopyResepId,
  pickResepId,
  resolveDropdownDirection,
  settledOutboxStatus,
  toggleExclusivePresence,
  type FarmasiSlug,
} from '../../src/features/farmasiMarks.js';

const hanyaAktif = (p: Record<FarmasiSlug, boolean>, slug: FarmasiSlug): void => {
  for (const s of FARMASI_SLUGS) expect(p[s]).toBe(s === slug);
};

describe('farmasiMarks — label mapping', () => {
  it('ketiga slug dipetakan ke label tampilnya', () => {
    expect(FARMASI_LABELS).toEqual({
      'farmasi-prb': 'PRB',
      'farmasi-iter1': 'ITER 1X',
      'farmasi-iter2': 'ITER 2X',
    });
    expect(labelForSlug('farmasi-prb')).toBe('PRB');
    expect(labelForSlug('farmasi-iter1')).toBe('ITER 1X');
    expect(labelForSlug('farmasi-iter2')).toBe('ITER 2X');
    expect(labelForSlug('slug-asing')).toBe('');
  });

  it('label tombol pemicu dinamis mengikuti mark aktif', () => {
    expect(farmasiTriggerLabel(null)).toBe('Tandai Farmasi');
    expect(farmasiTriggerLabel('farmasi-prb')).toBe('PRB');
    expect(farmasiTriggerLabel('farmasi-iter1')).toBe('ITER 1X');
    expect(farmasiTriggerLabel('farmasi-iter2')).toBe('ITER 2X');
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
    });
    expect(activeSlugFromPresence(batal)).toBeNull();
  });

  it('presence basi multi-slug tetap deterministik (prioritas urutan slug)', () => {
    expect(activeSlugFromPresence({ 'farmasi-iter2': true, 'farmasi-prb': true })).toBe(
      'farmasi-prb',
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
    expect(outboxStatusTitle('pending')).toContain('Menunggu terkirim');
    expect(outboxStatusTitle('failed')).toContain('Gagal');
    expect(outboxStatusTitle('failed')).toContain('coba ulang');
    expect(outboxStatusTitle(null)).toBe('');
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
});

describe('farmasiMarks — resolve ID_RESEP', () => {
  it('kandidat pertama yang terisi menang (setelah trim)', () => {
    expect(pickResepId([' 123 ', '456'])).toBe('123');
    expect(pickResepId(['', null, undefined, ' 789 '])).toBe('789');
    expect(pickResepId(['', null])).toBe('');
  });
});
