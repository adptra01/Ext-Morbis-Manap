/**
 * markOutboxFlush — pengirim antrean mark yang dijalankan service worker.
 *
 * Dipisah dari markOutbox (murni storage) supaya alur jaringan bisa
 * diuji/di-instrument tanpa chrome.*. Aturan keras:
 * - 2xx → ACK, entry dibuang.
 * - 400/422 → permanen (`failed`), berhenti otomatis sampai user retry.
 * - Selain itu (offline, timeout, 5xx, 408, 429) → backpack, TIDAK dibuang.
 * - Konkurensi dibatasi worker pool (3), TETAPI kegagalan satu entry TIDAK
 *   pernah menghentikan pengambilan entry lain pada putaran yang sama:
 *   stop-on-null terbukti mem-starve entry di belakang antrean (entry lama
 *   yang selalu gagal null membuat entry lain tak pernah dicoba). Sebagai
 *   gantinya setiap entry yang gagal mendapat backoff per-entry sendiri
 *   (failIfUnchanged menaikkan nextAt-nya), jadi entry macet tidak
 *   mendominasi putaran-putaran berikut tanpa mengorbankan entry lain.
 */
import {
  ackIfUnchanged,
  failIfUnchanged,
  listDue,
  countPending,
  pruneExpiredFailed,
  defaultOutboxArea,
  type MarkOutboxEntry,
  type OutboxArea,
} from './markOutbox.js';
import { markToggleRequest } from './markApi.js';
import { farmasiMarkToggleRequest, isFarmasiMarkSlug } from './farmasiMarkApi.js';
import { postCentralStatus } from './casemixApi.js';

export interface FlushResult {
  sent: number;
  failed: number;
  pending: number;
  /** true bila dilewati karena flush lain sedang berjalan. */
  locked?: boolean;
}

export interface FlushDeps {
  area?: OutboxArea;
  post?: (path: string, body: Record<string, unknown>) => Promise<number | null>;
  /** true = hanya slug farmasi-*; false = kecuali farmasi-*; undefined = semua. */
  onlyFarmasi?: boolean;
  /** Batas entry per putaran (sinkron bertahap). */
  limit?: number;
}

let flushing = false;

/** Worker pool: maksimal POST bersamaan per putaran flush. */
const FLUSH_CONCURRENCY = 3;

export async function flushMarkOutbox(
  now = Date.now(),
  deps: FlushDeps = {},
): Promise<FlushResult> {
  const area = deps.area ?? defaultOutboxArea();
  const post = deps.post ?? postCentralStatus;
  const out: FlushResult = { sent: 0, failed: 0, pending: 0 };
  const matchesMode = (e: MarkOutboxEntry): boolean => {
    if (deps.onlyFarmasi === true) return isFarmasiMarkSlug(e.mark);
    if (deps.onlyFarmasi === false) return !isFarmasiMarkSlug(e.mark);
    return true;
  };
  // Pengaman: dua pemicu bersamaan (alarm + pesan tab) tidak menggandakan POST.
  if (flushing) {
    out.pending = await countPending(area, matchesMode).catch(() => 0);
    out.locked = true;
    return out;
  }
  flushing = true;
  try {
    // Housekeeping: entry failed yang sudah terlalu tua dibuang diam-diam
    // (pending tidak disentuh). Gagal di sini tidak boleh menggagalkan flush.
    await pruneExpiredFailed(now, area).catch(() => 0);
    let due = await listDue(now, area);
    if (deps.onlyFarmasi === true) due = due.filter((e) => isFarmasiMarkSlug(e.mark));
    else if (deps.onlyFarmasi === false) due = due.filter((e) => !isFarmasiMarkSlug(e.mark));
    if (typeof deps.limit === 'number' && deps.limit > 0) due = due.slice(0, deps.limit);
    let nextIndex = 0;
    // Anti-starvation: TIDAK ada penghentian putaran pada kegagalan apa pun
    // (termasuk jaringan/null) — semua entry due snapshot ini dicoba.
    // Entry yang gagal menaikkan nextAt sendiri lewat backoff per-entry,
    // sehingga pada putaran alarm berikut entry macet itu belum due lagi
    // sementara entry lain tetap mendapat giliran.

    const processOne = async (entry: MarkOutboxEntry): Promise<void> => {
      const info = {
        norm: entry.info.norm ?? undefined,
        nama: entry.info.nama ?? undefined,
        noReg: entry.info.noReg ?? undefined,
        user: entry.info.user ?? undefined,
        visitDatetime: entry.info.visitDatetime ?? undefined,
        poli: entry.info.poli ?? undefined,
      };
      // Hanya pemilihan endpoint yang bercabang: mark farmasi (resep) ke
      // /api/farmasi/mark/*, slug lain tetap casemix seperti sebelumnya.
      const { path, body } = isFarmasiMarkSlug(entry.mark)
        ? farmasiMarkToggleRequest(entry.mark, entry.idVisit, entry.marked, info)
        : markToggleRequest(entry.mark, entry.idVisit, entry.marked, info);
      let status: number | null;
      try {
        status = await post(path, body);
      } catch {
        status = null; // helper POST khusus melempar → perlakukan sbg jaringan
      }
      if (status !== null && status >= 200 && status < 300) {
        // ACK kondisional: klik baru saat POST berjalan tidak boleh hilang;
        // hitung sent hanya bila entry benar-benar ter-ACK.
        if (await ackIfUnchanged(entry, area)) out.sent++;
      } else {
        // Fail kondisional: kegagalan respons lama tidak menandai intent baru.
        // Tanpa argumen now: backoff dihitung dari waktu kegagalan diterapkan
        // (Date.now() di failIfUnchanged), bukan dari awal flush yang bisa
        // sudah lama terlewati pada flush panjang.
        const applied = await failIfUnchanged(entry, status, undefined, area);
        if (applied) out.failed++;
      }
    };

    const workers = Array.from(
      { length: Math.min(FLUSH_CONCURRENCY, due.length) },
      async (): Promise<void> => {
        while (true) {
          const i = nextIndex++;
          if (i >= due.length) return;
          await processOne(due[i]);
        }
      },
    );
    await Promise.all(workers);
    out.pending = await countPending(area, matchesMode);
  } catch {
    /* storage/jaringan error — entry tetap tersimpan, dicoba lagi nanti */
  } finally {
    flushing = false;
  }
  return out;
}
