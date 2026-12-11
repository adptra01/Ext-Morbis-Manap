/**
 * markOutboxFlush — pengirim antrean mark yang dijalankan service worker.
 *
 * Dipisah dari markOutbox (murni storage) supaya alur jaringan bisa
 * diuji/di-instrument tanpa chrome.*. Aturan keras:
 * - 2xx → ACK, entry dibuang.
 * - 400/422 → permanen (`failed`), berhenti otomatis sampai user retry.
 * - Selain itu (offline, timeout, 5xx, 408, 429) → backpack, TIDAK dibuang.
 */
import {
  ackIfUnchanged,
  fail,
  listDue,
  countPending,
  defaultOutboxArea,
  type OutboxArea,
} from './markOutbox.js';
import { markToggleRequest } from './markApi.js';
import { farmasiMarkToggleRequest, isFarmasiMarkSlug } from './farmasiMarkApi.js';
import { postCentralStatus } from './casemixApi.js';

export interface FlushResult {
  sent: number;
  failed: number;
  pending: number;
}

export interface FlushDeps {
  area?: OutboxArea;
  post?: (path: string, body: Record<string, unknown>) => Promise<number | null>;
}

let flushing = false;

export async function flushMarkOutbox(
  now = Date.now(),
  deps: FlushDeps = {},
): Promise<FlushResult> {
  const area = deps.area ?? defaultOutboxArea();
  const post = deps.post ?? postCentralStatus;
  const out: FlushResult = { sent: 0, failed: 0, pending: 0 };
  // Pengaman: dua pemicu bersamaan (alarm + pesan tab) tidak menggandakan POST.
  if (flushing) {
    out.pending = await countPending(area).catch(() => 0);
    return out;
  }
  flushing = true;
  try {
    const due = await listDue(now, area);
    for (const entry of due) {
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
      const status = await post(path, body);
      if (status !== null && status >= 200 && status < 300) {
        // ACK kondisional: klik baru saat POST berjalan tidak boleh hilang.
        await ackIfUnchanged(entry, area);
        out.sent++;
      } else {
        await fail(entry.mark, entry.idVisit, status, undefined, area);
        out.failed++;
      }
    }
    out.pending = await countPending(area);
  } catch {
    /* storage/jaringan error — entry tetap tersimpan, dicoba lagi nanti */
  } finally {
    flushing = false;
  }
  return out;
}
