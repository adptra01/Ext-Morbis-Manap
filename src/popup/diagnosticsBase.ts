/** Base farmasi default (sama dengan CASEMIX_BASE_FALLBACK di shared/casemixApi). */
export const DEFAULT_FARMASI_BASE = 'http://dev.rsudkotajambi.id/rs';

/**
 * Normalisasi nilai cermin `ext-farmasi-app-base` (chrome.storage.local):
 * trim + buang trailing slash; kosong/ bukan string = base default.
 * Dipakai panel diagnostik popup agar menampilkan base yang SAMA dengan
 * yang dipakai service worker (bukan localStorage halaman).
 */
export function resolveMirrorBase(value: unknown): string {
  const raw = typeof value === 'string' ? value.trim() : '';
  if (!raw) return DEFAULT_FARMASI_BASE;
  return raw.replace(/\/+$/, '');
}
