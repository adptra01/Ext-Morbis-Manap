import { describe, it, expect } from 'vitest';
import {
  compareVersions,
  isDailyRunDue,
  isNewerVersion,
  nextNineAm,
  nineAmOfDay,
  parseUpdateXml,
  updateBadgeText,
  currentVersion,
} from '../../src/features/shared/updateCheck.js';

const XML = `<?xml version='1.0' encoding='UTF-8'?>
<updatecheck xmlns='http://www.google.com/update2/response' version='1.5.400'>
  <app appid='beljnjfifmncnfnhdkcmjpeonoigdnbl'>
    <updatecheck status='ok' codebase='https://example.test/morbis-1.5.400.crx' version='1.5.400'/>
  </app>
</updatecheck>`;

describe('updateCheck — versi & jadwal 09:00', () => {
  it('membaca versi + codebase dari update.xml', () => {
    const info = parseUpdateXml(XML);
    expect(info?.version).toBe('1.5.400');
    expect(info?.codebase).toBe('https://example.test/morbis-1.5.400.crx');
    expect(parseUpdateXml('<html>bukan xml</html>')).toBeNull();
    expect(parseUpdateXml('')).toBeNull();
  });

  it('perbandingan versi per segmen', () => {
    expect(compareVersions('1.5.400', '1.5.357')).toBe(1);
    expect(compareVersions('1.5.357', '1.5.400')).toBe(-1);
    expect(compareVersions('1.5', '1.5.0')).toBe(0);
    expect(isNewerVersion('1.5.400', '1.5.357')).toBe(true);
    expect(isNewerVersion('1.5.209', '1.5.357')).toBe(false);
  });

  it('jadwal harian 09:00 lokal, hari ini atau besok', () => {
    const at = new Date(2026, 11, 8, 8, 0, 0).getTime();
    expect(new Date(nextNineAm(at)).getHours()).toBe(9);
    expect(new Date(nextNineAm(at)).getDate()).toBe(8);
    const after = new Date(2026, 11, 8, 10, 0, 0).getTime();
    expect(new Date(nextNineAm(after)).getDate()).toBe(9);
    expect(nineAmOfDay(after)).toBe(new Date(2026, 11, 8, 9, 0, 0).getTime());
  });

  it('catch-up hanya sekali per hari dan setelah 09:00', () => {
    const nine = new Date(2026, 11, 8, 9, 0, 0).getTime();
    const before = nine - 60_000;
    const after = nine + 60_000;
    expect(isDailyRunDue(null, before)).toBe(false); // sebelum 09:00
    expect(isDailyRunDue(null, after)).toBe(true); // belum pernah jalan
    expect(isDailyRunDue(nine + 1000, after)).toBe(false); // sudah jalan hari ini
    expect(isDailyRunDue(nine - 86_400_000, after)).toBe(true); // kemarin
  });

  it('badge hanya saat ada versi lebih baru', () => {
    expect(updateBadgeText('1.5.357', '1.5.400')).toBe('⬆');
    expect(updateBadgeText('1.5.400', '1.5.400')).toBe('');
    expect(updateBadgeText('1.5.400', null)).toBe('');
  });

  it('fetchLatestVersion: null saat gagal, patuh timeout (tidak menggantung)', async () => {
    const { fetchLatestVersion } = await import('../../src/features/shared/updateCheck.js');
    const ok = await fetchLatestVersion('production', (async () => ({
      ok: true,
      text: async () => XML,
    })) as unknown as typeof fetch);
    expect(ok?.version).toBe('1.5.400');
    const bad = await fetchLatestVersion('production', (async () => ({
      ok: false,
      text: async () => '',
    })) as unknown as typeof fetch);
    expect(bad).toBeNull();
    // Fetcher yang menggantung → abort oleh timeout, bukan promise abadi.
    const hung = await fetchLatestVersion(
      'production',
      ((_url: string, init?: RequestInit) =>
        new Promise((_res, rej) => {
          init?.signal?.addEventListener('abort', () => rej(new Error('aborted')));
        })) as unknown as typeof fetch,
      20,
    );
    expect(hung).toBeNull();
  });

  it('versi terpasang dibaca dari manifest', () => {
    expect(currentVersion()).toMatch(/^\d+\.\d+\.\d+/);
  });
});
