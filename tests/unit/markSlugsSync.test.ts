/**
 * Sinkronisasi slug mark lintas file untuk engine mKlaimMarks.
 *
 * Sumber kebenaran slug = CONFIGS di src/features/mKlaimMarks.ts. Turunannya:
 * - MARK_SLUGS (dailyJob) dipakai prefetch cache 30 hari tiap 09:00.
 * - MARK_MODULES (core + init) + MARK_KEYS (background) memetakan key marker
 *   lama → fitur gabungan `mKlaimMarks` untuk gating role/toggle.
 *
 * Kalau mark baru ditambah ke CONFIGS tapi salah satu daftar turunan lupa
 * diperbarui, mark itu tidak pernah di-prefetch / toggle-nya tidak terpetakan.
 * Test ini memaku kesamaan tersebut secara persis (bukan subset): slug terpin
 * literal, ketiga Set harus sama persis dengan keys CONFIGS ditambah ekstra
 * lama, dan key CONFIGS harus berformat `<nama>Marker`. Bila mark sengaja
 * berubah, perbarui pin di file ini bersama daftar turunannya.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { MARK_SLUGS } from '../../src/features/shared/dailyJob.js';

const marksSrc = readFileSync('src/features/mKlaimMarks.ts', 'utf8');
const coreSrc = readFileSync('src/core.ts', 'utf8');
const initSrc = readFileSync('src/init.ts', 'utf8');
const backgroundSrc = readFileSync('src/background.ts', 'utf8');

/** Key lama yang bukan key CONFIGS, tapi tetap dialihkan ke `mKlaimMarks`. */
const EXTRA_MARK_KEYS = ['preOpMarker', 'telaahBerkas', 'partialBerkas'];

/** Pin terurut dari seluruh key yang terdaftar saat ini (10 key). */
const PINNED_MARK_KEYS_SORTED = [
  'anamnesaMarker',
  'batalBerobatMarker',
  'billingMarker',
  'laborMarker',
  'partialBerkas',
  'preOpMarker',
  'pulangSendiriMarker',
  'radiologiMarker',
  'readmisiMarker',
  'telaahBerkas',
];

const sorted = (values: Iterable<string>): string[] => [...values].sort();

/**
 * Ambil isi string literal dari blok `const <name> ... = new Set([ ... ])`.
 * Anotasi tipe opsional (mis. `: Set<string>`) dan generic pada `new Set`
 * diabaikan; entri boleh kutip tunggal atau ganda.
 */
function setEntries(src: string, name: string): string[] {
  const block = src.match(
    new RegExp(
      `\\bconst\\s+${name}\\b(?:\\s*:[^=\\n]+)?\\s*=\\s*new\\s+Set\\s*(?:<[^>\\n]+>)?\\s*\\(\\s*\\[([\\s\\S]*?)\\]\\s*\\)`,
    ),
  );
  return block ? [...block[1].matchAll(/'([^']+)'|"([^"]+)"/g)].map((m) => m[1] ?? m[2] ?? '') : [];
}

/**
 * Pasangan key/mark dari CONFIGS (urut sesuai daftar mark yang diminta).
 * Anotasi tipe pada deklarasi opsional; key/mark boleh kutip tunggal atau
 * ganda dan boleh sebaris (`key: '...', mark: '...'`).
 */
function configs(): Array<{ key: string; mark: string }> {
  const block = marksSrc.match(/\bconst\s+CONFIGS\b(?:\s*:[^=\n]+)?\s*=\s*\[([\s\S]*?)\]\s*;/);
  if (!block) return [];
  return [
    ...block[1].matchAll(/key:\s*(?:'([^']+)'|"([^"]+)")\s*,\s*mark:\s*(?:'([^']+)'|"([^"]+)")/g),
  ].map((m) => ({
    key: m[1] ?? m[2] ?? '',
    mark: m[3] ?? m[4] ?? '',
  }));
}

/** Keys CONFIGS ditambah ekstra lama, terurut — himpunan yang dipin ke Set. */
function expectedMarkKeysSorted(): string[] {
  return sorted(new Set([...configs().map((c) => c.key), ...EXTRA_MARK_KEYS]));
}

describe('markSlugsSync — slug mark konsisten lintas file', () => {
  it('MARK_SLUGS persis daftar slug terpin & sama dengan mark CONFIGS', () => {
    expect(MARK_SLUGS).toEqual([
      'labor',
      'radiologi',
      'batal-berobat',
      'readmisi',
      'pulang-sendiri',
      'anamnesa',
      'billing',
    ]);
    expect(
      configs().map((c) => c.mark),
      'mark CONFIGS di src/features/mKlaimMarks.ts harus persis MARK_SLUGS di src/features/shared/dailyJob.ts',
    ).toEqual([...MARK_SLUGS]);
  });

  it('setiap key CONFIGS berformat <nama>Marker', () => {
    const entries = configs();
    expect(
      entries.length,
      'CONFIGS di src/features/mKlaimMarks.ts tidak terbaca (parsing kosong)',
    ).toBeGreaterThan(0);
    for (const { key } of entries) {
      expect(
        /^[a-zA-Z]+Marker$/.test(key),
        `key CONFIGS "${key}" di src/features/mKlaimMarks.ts harus cocok /^[a-zA-Z]+Marker$/`,
      ).toBe(true);
    }
  });

  it('MARK_MODULES core.ts & init.ts persis keys CONFIGS + ekstra lama (10)', () => {
    expect(
      configs().length,
      'CONFIGS di src/features/mKlaimMarks.ts tidak terbaca (parsing kosong)',
    ).toBeGreaterThan(0);
    const expected = expectedMarkKeysSorted();
    expect(
      expected,
      'keys CONFIGS + ekstra lama harus persis 10 key terpin; perbarui pin bila mark sengaja berubah',
    ).toEqual(PINNED_MARK_KEYS_SORTED);
    expect(
      sorted(setEntries(coreSrc, 'MARK_MODULES')),
      'MARK_MODULES di src/core.ts harus persis keys CONFIGS + ekstra lama (tidak boleh kurang/lebih)',
    ).toEqual(expected);
    expect(
      sorted(setEntries(initSrc, 'MARK_MODULES')),
      'MARK_MODULES di src/init.ts harus persis keys CONFIGS + ekstra lama (tidak boleh kurang/lebih)',
    ).toEqual(expected);
  });

  it('MARK_KEYS background.ts persis keys CONFIGS + ekstra lama (10)', () => {
    expect(
      configs().length,
      'CONFIGS di src/features/mKlaimMarks.ts tidak terbaca (parsing kosong)',
    ).toBeGreaterThan(0);
    const expected = expectedMarkKeysSorted();
    expect(
      expected,
      'keys CONFIGS + ekstra lama harus persis 10 key terpin; perbarui pin bila mark sengaja berubah',
    ).toEqual(PINNED_MARK_KEYS_SORTED);
    expect(
      sorted(setEntries(backgroundSrc, 'MARK_KEYS')),
      'MARK_KEYS di src/background.ts harus persis keys CONFIGS + ekstra lama (tidak boleh kurang/lebih)',
    ).toEqual(expected);
  });
});
