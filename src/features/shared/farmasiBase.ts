/**
 * Modul murni (tanpa chrome/storage/setInterval) untuk base URL Reports-app.
 * Dipakai oleh farmasiQueueSync (MAIN/ISOLATED) dan antrianTools (MAIN world).
 *
 * Override localStorage 'ext-farmasi-app-base' hanya diterima bila lolos allowlist
 * (anti pembelokan trafik oleh skrip asing di origin halaman).
 */
export const FARMASI_APP_BASE = 'http://dev.rsudkotajambi.id/rs';

// 192.168.8.4 = host MORBIS LAN RS (sama dengan CASEMIX/PROXY allowlist).
const FARMASI_ALLOWED_HOSTS = [
  'dev.rsudkotajambi.id',
  '103.147.236.138',
  '192.168.8.4',
  'localhost',
  '127.0.0.1',
];
const FARMASI_ALLOWED_SUFFIXES = ['.rsudkotajambi.id', '.ddev.site'];

export function isAllowedFarmasiBase(url: string): boolean {
  try {
    const u = new URL(url);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return false;
    const h = u.hostname.toLowerCase();
    if (FARMASI_ALLOWED_HOSTS.includes(h)) return true;
    return FARMASI_ALLOWED_SUFFIXES.some((s) => h.endsWith(s));
  } catch {
    return false;
  }
}

/** Baca base app (sinkron). Override localStorage tervalidasi; fallback konstanta PROD. */
export function farmasiAppBase(): string {
  try {
    const ov = localStorage.getItem('ext-farmasi-app-base');
    if (ov && isAllowedFarmasiBase(ov)) {
      const b = ov.replace(/\/+$/, '');
      return b;
    }
  } catch {
    /* abaikan */
  }
  return FARMASI_APP_BASE;
}
