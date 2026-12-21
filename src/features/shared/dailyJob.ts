/**
 * dailyJob — pekerjaan harian 09:00 (dengan catch-up bila PC/Chrome mati).
 *
 * Urutan: kirim antrean mark → segarkan cache mark pusat 30 hari → cek versi
 * ekstensi dari update.xml. Semua langkah tahan gagal sendiri-sendiri:
 * jaringan mati tidak menghalangi langkah lain, dan antrean tidak pernah
 * dibuang.
 *
 * Catatan: ekstensi TIDAK bisa memasang dirinya sendiri. Cek versi hanya
 * menyalakan badge + menyimpan info agar UI menampilkan tombol Update.
 */
import { fetchMarkRecentIds } from './markApi.js';
import { flushMarkOutbox, type FlushResult } from './markOutboxFlush.js';
import {
  fetchLatestVersion,
  isNewerVersion,
  currentVersion,
  UPDATE_INFO_KEY,
  type UpdateState,
} from './updateCheck.js';

/** Slug mark yang dipakai engine M-KLAIM (harus sama dengan CONFIGS). */
export const MARK_SLUGS = [
  'labor',
  'radiologi',
  'batal-berobat',
  'readmisi',
  'pulang-sendiri',
  'anamnesa',
  'billing',
] as const;

export const DAILY_LAST_KEY = 'morbis_daily_last';
export const MARK_CACHE_PREFIX = 'morbis_mark_cache_';

export type { UpdateState } from './updateCheck.js';

export interface DailyResult {
  flushed: FlushResult;
  prefetched: number;
  update: UpdateState | null;
}

function storageLocal(): chrome.storage.StorageArea | null {
  try {
    return globalThis.chrome?.storage?.local ?? null;
  } catch {
    return null;
  }
}

async function prefetchMarks(now: number): Promise<number> {
  const local = storageLocal();
  if (!local) return 0;
  let saved = 0;
  for (const slug of MARK_SLUGS) {
    const ids = await fetchMarkRecentIds(slug, 30).catch(() => null);
    if (!ids) continue; // jaringan gagal — cache lama tetap dipakai
    try {
      await local.set({ [MARK_CACHE_PREFIX + slug]: { at: now, ids } });
      saved++;
    } catch {
      /* kuota — lewati */
    }
  }
  return saved;
}

export async function checkVersion(now = Date.now()): Promise<UpdateState | null> {
  const current = currentVersion();
  const info = await fetchLatestVersion('production');
  const state: UpdateState = {
    at: now,
    current,
    latest: info?.version ?? null,
    newer: info ? isNewerVersion(info.version, current) : false,
    codebase: info?.codebase,
  };
  try {
    await storageLocal()?.set({ [UPDATE_INFO_KEY]: state });
  } catch {
    /* abaikan */
  }
  try {
    const action = globalThis.chrome?.action;
    if (action?.setBadgeText) {
      await action.setBadgeText({ text: state.newer ? '⬆' : '' });
      if (state.newer) await action.setBadgeBackgroundColor?.({ color: '#dc2626' });
    }
  } catch {
    /* badge opsional */
  }
  return state;
}

export async function runDailyJob(now = Date.now()): Promise<DailyResult> {
  // Non-farmasi otomatis. Farmasi disinkronkan manual/bertahap agar tetap lokal-saja.
  const flushed = await flushMarkOutbox(now, { onlyFarmasi: false });
  const prefetched = await prefetchMarks(now);
  const update = await checkVersion(now);
  try {
    await storageLocal()?.set({ [DAILY_LAST_KEY]: now });
  } catch {
    /* abaikan */
  }
  return { flushed, prefetched, update };
}
