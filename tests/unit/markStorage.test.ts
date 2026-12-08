import { describe, it, expect, beforeEach } from 'vitest';
import {
  loadMarkMap,
  saveMarkMap,
  setMark,
  removeMark,
  resolveMark,
  markUnmarked,
  clearUnmark,
  collectStaleMark,
  forgetMark,
  collectAbsentMarks,
  reconcileTombstones,
} from '../../src/features/shared/markStorage.js';

function mem(): { getItem(k: string): string | null; setItem(k: string, v: string): void } {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) };
}

describe('markStorage (generic: labor/radiologi/batal-berobat)', () => {
  beforeEach(() => void 0);

  it('isolasi antar mark + set/remove', () => {
    const s = mem();
    setMark('labor', '1', s, 1000);
    setMark('radiologi', '1', s, 1000);
    expect(Object.keys(loadMarkMap('labor', s, 1000))).toEqual(['1']);
    expect(Object.keys(loadMarkMap('radiologi', s, 1000))).toEqual(['1']);
    expect(Object.keys(loadMarkMap('batal-berobat', s, 1000))).toEqual([]);
    removeMark('labor', '1', s);
    expect(loadMarkMap('labor', s, 1000)).toEqual({});
    expect(loadMarkMap('radiologi', s, 1000)['1']).toBeDefined();
  });

  it('resolve: lokal > tombstone unmark > pusat', () => {
    expect(resolveMark('labor', '1', true, false)).toBe(true);
    markUnmarked('labor', '1');
    expect(resolveMark('labor', '1', false, true)).toBe(false);
    expect(resolveMark('labor', '2', false, true)).toBe(true);
    clearUnmark('labor', '1');
    expect(resolveMark('labor', '1', false, true)).toBe(true);
    expect(resolveMark('labor', '9', false, null)).toBe(false);
  });

  it('expired mark terpurge & stale fromCentral terkumpul', () => {
    const s = mem();
    saveMarkMap('labor', { '1': { idVisit: '1', markedAt: 1000, fromCentral: true } }, s);
    expect(loadMarkMap('labor', s, 1000)['1']).toBeDefined();
    expect(loadMarkMap('labor', s, 1000 + 31 * 86400000)).toEqual({});
    expect(
      collectStaleMark(
        { '1': { idVisit: '1', markedAt: 1000, fromCentral: true } },
        () => false,
        1000 + 120000,
      ),
    ).toEqual(['1']);
  });

  it('cerminan pusat tidak boleh menimpa mark milik user', () => {
    const s = mem();
    setMark('labor', '1', s, 1000, false);
    // fromCentral datang belakangan: entry user tidak berubah/turun jadi cermin.
    setMark('labor', '1', s, 2000, true);
    expect(loadMarkMap('labor', s, 2000)['1']).toMatchObject({
      fromCentral: false,
      markedAt: 1000,
    });
  });

  it('cerminan yang sudah ada tidak di-refresh umurnya', () => {
    const s = mem();
    setMark('labor', '1', s, 1000, true);
    setMark('labor', '1', s, 5000, true);
    expect(loadMarkMap('labor', s, 5000)['1']?.markedAt).toBe(1000);
  });

  it('forgetMark membuang tanpa tombstone; collectAbsentMarks aman untuk antrean', () => {
    const s = mem();
    const now = Date.now();
    setMark('labor', '1', s, now);
    setMark('labor', '2', s, now);
    setMark('labor', '3', s, now);
    expect(forgetMark('labor', '1', s)).toBe(true);
    expect(loadMarkMap('labor', s, now)['1']).toBeUndefined();
    const absent = collectAbsentMarks(
      loadMarkMap('labor', s, now),
      () => false,
      (id) => id === '2', // id 2 masih antre → jangan dibuang
      now + 120000,
      60000,
    );
    expect(absent).toEqual(['3']);
  });

  it('collectAbsentMarks menghormati tenggang mark baru', () => {
    const s = mem();
    const now = Date.now();
    setMark('labor', '1', s, now);
    expect(
      collectAbsentMarks(
        loadMarkMap('labor', s, now),
        () => false,
        () => false,
        now,
        60000,
      ),
    ).toEqual([]);
  });

  it('reconcileTombstones hanya membuang tombstone tanpa mark pusat & tanpa antrean', () => {
    markUnmarked('labor', '11');
    markUnmarked('labor', '12');
    markUnmarked('labor', '13');
    const removed = reconcileTombstones(
      'labor',
      (id) => id === '12', // masih ada di pusat
      (id) => id === '13', // masih antre kirim
    );
    expect(removed).toBe(1);
  });
});
