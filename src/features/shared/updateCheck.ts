/**
 * updateCheck — util murni untuk cek versi ekstensi dari update.xml CI
 * (GitHub Pages) + penjadwalan job harian 09:00.
 *
 * Ekstensi TIDAK bisa memasang dirinya sendiri: Chrome/Edge yang menarik
 * CRX dari update_url. Modul ini hanya memberi tahu "ada versi lebih baru"
 * (badge/banner) dan menyediakan jadwal harian untuk memeriksanya.
 */

export const UPDATE_URL_PRODUCTION = 'https://adptra01.github.io/Ext-Morbis-Manap/update.xml';
export const UPDATE_URL_STAGING =
  'https://adptra01.github.io/Ext-Morbis-Manap/channels/staging/update.xml';

export type UpdateChannel = 'production' | 'staging';

export const UPDATE_INFO_KEY = 'morbis_update_info';

export interface UpdateState {
  at: number;
  current: string;
  latest: string | null;
  newer: boolean;
  codebase?: string;
}

export interface UpdateInfo {
  version: string;
  codebase: string;
}

/** Versi ekstensi yang sedang terpasang. */
export function currentVersion(): string {
  try {
    return globalThis.chrome?.runtime?.getManifest?.().version ?? '0.0.0';
  } catch {
    return '0.0.0';
  }
}

export function parseUpdateXml(xml: string): UpdateInfo | null {
  if (typeof xml !== 'string' || !xml) return null;
  const m =
    xml.match(/<updatecheck\b[^>]*\bversion\s*=\s*['"]([^'"]+)['"][^>]*>/i) ??
    xml.match(/<updatecheck\b[^>]*>/i);
  if (!m) return null;
  const version = (m[1] ?? '').trim();
  if (!/^\d+(\.\d+){0,3}$/.test(version)) return null;
  // codebase biasanya di elemen <updatecheck> dalam <app>, bukan elemen akar
  // (akar juga bernama updatecheck dan hanya punya version) → cari global.
  const codebaseMatch = xml.match(/\bcodebase\s*=\s*['"]([^'"]+)['"]/i);
  return { version, codebase: codebaseMatch?.[1] ?? '' };
}

/** -1 / 0 / 1, angka per segmen; segmen hilang dianggap 0. */
export function compareVersions(a: string, b: string): number {
  const pa = a.split('.').map((x) => parseInt(x, 10) || 0);
  const pb = b.split('.').map((x) => parseInt(x, 10) || 0);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i++) {
    const x = pa[i] ?? 0;
    const y = pb[i] ?? 0;
    if (x > y) return 1;
    if (x < y) return -1;
  }
  return 0;
}

export function isNewerVersion(latest: string, current: string): boolean {
  return compareVersions(latest, current) > 0;
}

/** Pukul 09:00 lokal berikutnya (hari ini bila belum lewat, besok bila sudah). */
export function nextNineAm(now: number = Date.now()): number {
  const d = new Date(now);
  const target = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 9, 0, 0, 0);
  if (target.getTime() <= now) target.setDate(target.getDate() + 1);
  return target.getTime();
}

/** Awal 09:00 lokal untuk hari `now` (dipakai cek catch-up). */
export function nineAmOfDay(now: number = Date.now()): number {
  const d = new Date(now);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 9, 0, 0, 0).getTime();
}

/**
 * Job harian harus jalan bila sekarang sudah lewat 09:00 dan run terakhir
 * terjadi sebelum 09:00 hari ini (PC mati/Chrome tertutup saat jadwal).
 */
export function isDailyRunDue(
  lastRunAt: number | null | undefined,
  now: number = Date.now(),
): boolean {
  const cutoff = nineAmOfDay(now);
  if (now < cutoff) return false;
  return !lastRunAt || lastRunAt < cutoff;
}

export function updateChannelUrl(channel: UpdateChannel): string {
  return channel === 'staging' ? UPDATE_URL_STAGING : UPDATE_URL_PRODUCTION;
}

/** Baca update.xml kanal tertentu. null = jaringan gagal / XML tak valid. */
export async function fetchLatestVersion(
  channel: UpdateChannel = 'production',
  fetcher: typeof fetch = fetch,
  timeoutMs = 10000,
): Promise<UpdateInfo | null> {
  // Job harian tidak boleh menggantung karena GitHub Pages lambat: tanpa
  // timeout, langkah sesudahnya (catat lastDailyRun) ikut tertunda.
  let ctrl: AbortController | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  try {
    ctrl = new AbortController();
    timer = globalThis.setTimeout(() => ctrl?.abort(), timeoutMs);
    const res = await fetcher(updateChannelUrl(channel), {
      cache: 'no-store',
      credentials: 'omit',
      headers: { Accept: 'application/xml,text/xml,*/*' },
      signal: ctrl.signal,
    });
    if (!res?.ok) return null;
    return parseUpdateXml(await res.text());
  } catch {
    return null;
  } finally {
    if (timer !== null) globalThis.clearTimeout(timer);
  }
}

export function updateBadgeText(current: string, latest: string | null): string {
  return latest && isNewerVersion(latest, current) ? '⬆' : '';
}
