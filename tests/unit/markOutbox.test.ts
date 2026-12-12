import { describe, it, expect, beforeEach } from 'vitest';
import {
  ack,
  ackIfUnchanged,
  backoffMs,
  countPending,
  discard,
  discardIfFailed,
  enqueue,
  fail,
  failIfUnchanged,
  isDue,
  isPermanentStatus,
  listAll,
  listDue,
  memoryOutboxArea,
  outboxKey,
  pendingIds,
  parseOutboxEntry,
  pruneExpiredFailed,
  readEntry,
  resetMemoryOutbox,
  retryAll,
  retryOne,
  statesByMark,
  updateInfo,
  OUTBOX_BACKOFF_MS,
  type OutboxArea,
} from '../../src/features/shared/markOutbox.js';

describe('markOutbox — antrean durable mark M-KLAIM', () => {
  beforeEach(() => resetMemoryOutbox());

  it('intent terbaru menang: mark lalu unmark hanya menyisakan satu entri', async () => {
    const area = memoryOutboxArea();
    await enqueue('labor', '1', true, { norm: 'A' }, area, 1000);
    await enqueue('labor', '1', false, {}, area, 2000);
    const all = await listAll(area);
    expect(all).toHaveLength(1);
    expect(all[0].marked).toBe(false);
    expect(all[0].at).toBe(2000);
    // Identitas lama dipertahankan saat klik berikutnya tanpa info.
    expect(all[0].info.norm).toBe('A');
  });

  it('klik baru mereset backoff supaya langsung dicoba', async () => {
    const area = memoryOutboxArea();
    await enqueue('readmisi', '9', true, {}, area, 1000);
    await fail('readmisi', '9', 500, 'server error', area, 1000);
    expect(isDue((await readEntry('readmisi', '9', area))!, 2000)).toBe(false);
    await enqueue('readmisi', '9', true, {}, area, 3000);
    const e = await readEntry('readmisi', '9', area);
    expect(e?.tries).toBe(0);
    expect(isDue(e!, 3000)).toBe(true);
  });

  it('gagal jaringan tidak pernah membuang entri — hanya backoff', async () => {
    const area = memoryOutboxArea();
    await enqueue('radiologi', '5', true, {}, area, 0);
    const e = await fail('radiologi', '5', null, 'offline', area, 0);
    expect(e?.failed).toBe(false);
    expect(e?.tries).toBe(1);
    expect(e?.nextAt).toBe(backoffMs(1));
    expect((await listAll(area)).length).toBe(1);
  });

  it('400/422 = permanen → failed, berhenti sampai retry manual', async () => {
    const area = memoryOutboxArea();
    await enqueue('labor', '7', true, {}, area, 0);
    const e = await fail('labor', '7', 422, 'invalid', area, 0);
    expect(e?.failed).toBe(true);
    expect(e?.nextAt).toBe(Number.MAX_SAFE_INTEGER);
    expect(isPermanentStatus(400)).toBe(true);
    expect(isPermanentStatus(422)).toBe(true);
    expect(isPermanentStatus(500)).toBe(false);
    expect(await listDue(0, area)).toHaveLength(0);
    // Tetap tersimpan, bisa dikirim ulang setelah user menekan coba lagi.
    expect((await listAll(area)).length).toBe(1);
    const n = await retryAll(undefined, area, 100);
    expect(n).toBe(1);
    expect((await listDue(100, area)).length).toBe(1);
  });

  it('ack menghapus entri; discard = ack manual', async () => {
    const area = memoryOutboxArea();
    await enqueue('labor', '1', true, {}, area, 0);
    await enqueue('labor', '2', true, {}, area, 0);
    await ack('labor', '1', area);
    expect(await readEntry('labor', '1', area)).toBeNull();
    await discard('labor', '2', area);
    expect(await listAll(area)).toHaveLength(0);
  });

  it('updateInfo menggabungkan info tanpa mengubah intent/backoff (ACK berjalan tetap sah)', async () => {
    const area = memoryOutboxArea();
    const sent = await enqueue('farmasi-prb', 'R1', true, { norm: 'A', user: 'U' }, area, 1000);
    await fail('farmasi-prb', 'R1', 500, 'server error', area, 2000);
    const before = (await readEntry('farmasi-prb', 'R1', area))!;
    expect(await updateInfo('farmasi-prb', 'R1', { nama: 'B', poli: 'RAWAT JALAN' }, area)).toBe(
      true,
    );
    const after = (await readEntry('farmasi-prb', 'R1', area))!;
    // Field baru masuk, field lama dipertahankan.
    expect(after.info).toEqual({ norm: 'A', user: 'U', nama: 'B', poli: 'RAWAT JALAN' });
    // Semua field intent/backoff TIDAK berubah → ackIfUnchanged tetap menerima.
    expect(after.at).toBe(before.at);
    expect(after.marked).toBe(before.marked);
    expect(after.tries).toBe(before.tries);
    expect(after.nextAt).toBe(before.nextAt);
    expect(after.failed).toBe(before.failed);
    expect(after.failedAt).toBe(before.failedAt);
    expect(after.lastStatus).toBe(before.lastStatus);
    expect(await ackIfUnchanged(sent, area)).toBe(true);
  });

  it('updateInfo setelah entry di-ACK/dibuang → false, tidak membuat entry baru', async () => {
    const area = memoryOutboxArea();
    await enqueue('farmasi-prb', 'R2', true, {}, area, 0);
    await ack('farmasi-prb', 'R2', area);
    expect(await updateInfo('farmasi-prb', 'R2', { norm: 'X' }, area)).toBe(false);
    expect(await readEntry('farmasi-prb', 'R2', area)).toBeNull();

    await enqueue('farmasi-prb', 'R3', true, {}, area, 0);
    await discard('farmasi-prb', 'R3', area);
    expect(await updateInfo('farmasi-prb', 'R3', { nama: 'Y' }, area)).toBe(false);
    expect(await readEntry('farmasi-prb', 'R3', area)).toBeNull();
    expect(await listAll(area)).toHaveLength(0);
  });

  it('updateInfo dengan info kosong/spasi tidak menghapus field lama', async () => {
    const area = memoryOutboxArea();
    await enqueue('farmasi-prb', 'R4', true, { norm: '001', nama: 'SITI' }, area, 0);
    expect(await updateInfo('farmasi-prb', 'R4', { norm: '   ', nama: '', poli: '  ' }, area)).toBe(
      true,
    );
    expect((await readEntry('farmasi-prb', 'R4', area))?.info).toEqual({
      norm: '001',
      nama: 'SITI',
    });
  });

  it('ACK dari respons lama tidak menghapus klik yang lebih baru', async () => {
    const area = memoryOutboxArea();
    const sent = await enqueue('labor', '1', true, {}, area, 1000);
    // User membatalkan saat POST mark masih berjalan.
    await enqueue('labor', '1', false, {}, area, 2000);
    expect(await ackIfUnchanged(sent, area)).toBe(false);
    const fresh = await readEntry('labor', '1', area);
    expect(fresh?.marked).toBe(false);
    expect(await ackIfUnchanged(fresh!, area)).toBe(true);
    expect(await readEntry('labor', '1', area)).toBeNull();
  });

  it('failIfUnchanged: kegagalan respons lama TIDAK menandai intent baru', async () => {
    const area = memoryOutboxArea();
    const sent = await enqueue('labor', '1', true, {}, area, 1000);
    // User membatalkan saat POST mark masih berjalan.
    await enqueue('labor', '1', false, {}, area, 2000);
    expect(await failIfUnchanged(sent, 422, 'invalid', area, 3000)).toBeNull();
    const fresh = await readEntry('labor', '1', area);
    expect(fresh?.marked).toBe(false);
    expect(fresh?.failed).toBe(false);
    expect(fresh?.tries).toBe(0);
    expect(isDue(fresh!, 3000)).toBe(true); // intent baru tetap terjadwal
    // Kegagalan untuk intent yang masih sama tetap diterapkan.
    const applied = await failIfUnchanged(fresh!, 422, 'invalid', area, 4000);
    expect(applied?.failed).toBe(true);
    expect(applied?.tries).toBe(1);
    expect((await readEntry('labor', '1', area))?.failed).toBe(true);
  });

  it('retryOne hanya me-reset entry yang diminta, retryAll tetap utuh', async () => {
    const area = memoryOutboxArea();
    await enqueue('labor', '1', true, {}, area, 0);
    await enqueue('labor', '2', true, {}, area, 0);
    await fail('labor', '1', 422, 'bad', area, 0);
    await fail('labor', '2', 422, 'bad', area, 0);
    expect(await retryOne('labor', '1', area, 100)).toBe(true);
    expect((await readEntry('labor', '1', area))?.failed).toBe(false);
    expect(isDue((await readEntry('labor', '1', area))!, 100)).toBe(true);
    expect((await readEntry('labor', '2', area))?.failed).toBe(true);
    expect(await retryOne('labor', 'tidak-ada', area, 100)).toBe(false);
  });

  it('pruneExpiredFailed hanya membuang failed tua; pending & failed segar aman', async () => {
    const area = memoryOutboxArea();
    const DAY = 24 * 60 * 60 * 1000;
    await enqueue('labor', 'tua-failed', true, {}, area, 0);
    await fail('labor', 'tua-failed', 422, 'bad', area, 0);
    await enqueue('labor', 'tua-pending', true, {}, area, 0);
    await enqueue('labor', 'segar-failed', true, {}, area, 8 * DAY - 1000);
    await fail('labor', 'segar-failed', 422, 'bad', area, 8 * DAY - 1000);
    expect(await pruneExpiredFailed(8 * DAY, area)).toBe(1);
    expect(await readEntry('labor', 'tua-failed', area)).toBeNull();
    expect(await readEntry('labor', 'tua-pending', area)).not.toBeNull();
    expect((await readEntry('labor', 'segar-failed', area))?.failed).toBe(true);
  });

  it('pruneExpiredFailed memakai failedAt: at tua + failedAt baru aman, failedAt tua terbuang', async () => {
    const area = memoryOutboxArea();
    const DAY = 24 * 60 * 60 * 1000;
    // Intent dibuat di hari 0, baru gagal permanen di hari ke-8 (mis. retry
    // user): umur intent >7 hari, tetapi failedAt masih segar → jangan prune.
    await enqueue('labor', 'lama-tapi-baru-gagal', true, {}, area, 0);
    await fail('labor', 'lama-tapi-baru-gagal', 422, 'bad', area, 8 * DAY - 1000);
    const baru = await readEntry('labor', 'lama-tapi-baru-gagal', area);
    expect(baru?.at).toBe(0);
    expect(baru?.failedAt).toBe(8 * DAY - 1000);
    // failedAt benar-benar tua → terbuang meski intent sama tuanya.
    await enqueue('labor', 'gagal-lama', true, {}, area, 0);
    await fail('labor', 'gagal-lama', 422, 'bad', area, 0);
    expect(await pruneExpiredFailed(8 * DAY, area)).toBe(1);
    expect((await readEntry('labor', 'lama-tapi-baru-gagal', area))?.failed).toBe(true);
    expect(await readEntry('labor', 'gagal-lama', area)).toBeNull();
    // retryOne menghapus failedAt (resetForRetry).
    expect(await retryOne('labor', 'lama-tapi-baru-gagal', area, 8 * DAY)).toBe(true);
    expect((await readEntry('labor', 'lama-tapi-baru-gagal', area))?.failedAt).toBeUndefined();
  });

  it('discardIfFailed hanya membuang entry failed', async () => {
    const area = memoryOutboxArea();
    await enqueue('labor', '1', true, {}, area, 0);
    await enqueue('labor', '2', true, {}, area, 0);
    await fail('labor', '2', 400, 'bad', area, 0);
    expect(await discardIfFailed('labor', '1', area)).toBe(false);
    expect(await discardIfFailed('labor', '2', area)).toBe(true);
    expect((await listAll(area)).map((e) => e.idVisit)).toEqual(['1']);
  });

  it('cache listAll: statesByMark/pendingIds/countPending beruntun membaca storage sekali', async () => {
    const base = memoryOutboxArea();
    let getNullCalls = 0;
    const counting: OutboxArea = {
      get: (keys) => {
        if (keys === null) getNullCalls++;
        return base.get(keys);
      },
      set: (items) => base.set(items),
      remove: (keys) => base.remove(keys),
    };
    await enqueue('labor', '1', true, {}, counting, 0);
    getNullCalls = 0;
    expect(await statesByMark('labor', counting)).toEqual({ '1': 'pending' });
    expect([...(await pendingIds('labor', counting))]).toEqual(['1']);
    expect(await countPending(counting)).toBe(1);
    expect(getNullCalls).toBe(1);
    // Mutasi lewat modul menginvalidasi cache.
    await fail('labor', '1', 422, 'bad', counting, 0);
    expect(await statesByMark('labor', counting)).toEqual({ '1': 'failed' });
    expect(getNullCalls).toBe(2);
  });

  it('status per mark: pending vs failed; pendingIds hanya yang aktif', async () => {
    const area = memoryOutboxArea();
    await enqueue('labor', '1', true, {}, area, 0);
    await enqueue('labor', '2', true, {}, area, 0);
    await fail('labor', '2', 400, 'bad', area, 0);
    expect(await statesByMark('labor', area)).toEqual({ '1': 'pending', '2': 'failed' });
    expect([...(await pendingIds('labor', area))]).toEqual(['1']);
    expect(await countPending(area)).toBe(1);
  });

  it('entri korup diabaikan, key per mark+id stabil', async () => {
    expect(parseOutboxEntry(null)).toBeNull();
    expect(parseOutboxEntry({ mark: 'labor' })).toBeNull();
    expect(outboxKey('pulang-sendiri', '12')).toBe('morbis_outbox_pulang-sendiri_12');
  });

  it('backoff naik lalu mentok di batas maksimum', () => {
    expect(backoffMs(1)).toBe(OUTBOX_BACKOFF_MS[0]);
    expect(backoffMs(2)).toBe(OUTBOX_BACKOFF_MS[1]);
    expect(backoffMs(99)).toBeGreaterThanOrEqual(backoffMs(7));
  });
});

describe('markOutboxFlush — klasifikasi hasil kirim', () => {
  beforeEach(() => resetMemoryOutbox());

  it('2xx = ACK (entry hilang), 5xx = tetap antre, 422 = failed permanen', async () => {
    const { flushMarkOutbox } = await import('../../src/features/shared/markOutboxFlush.js');
    const area = memoryOutboxArea();
    await enqueue('labor', '1', true, {}, area, 0);
    await enqueue('labor', '2', true, {}, area, 0);
    await enqueue('labor', '3', true, {}, area, 0);
    const statuses: Record<string, number | null> = { '1': 201, '2': 500, '3': 422 };
    const res = await flushMarkOutbox(1000, {
      area,
      post: async (_path, body) => statuses[String(body.id_visit)] ?? null,
    });
    expect(res.sent).toBe(1);
    expect(res.failed).toBe(2);
    expect(res.pending).toBe(1); // id 2 masih menunggu (5xx)
    expect(await readEntry('labor', '1', area)).toBeNull();
    expect((await readEntry('labor', '2', area))?.failed).toBe(false);
    expect((await readEntry('labor', '3', area))?.failed).toBe(true);
  });

  it('jaringan putus (null) tidak membuang apa pun', async () => {
    const { flushMarkOutbox } = await import('../../src/features/shared/markOutboxFlush.js');
    const area = memoryOutboxArea();
    await enqueue('readmisi', '4', true, {}, area, 0);
    const res = await flushMarkOutbox(1000, { area, post: async () => null });
    expect(res.sent).toBe(0);
    expect(res.failed).toBe(1);
    expect(res.pending).toBe(1);
    expect((await listAll(area)).length).toBe(1);
  });

  it('slug farmasi memakai /api/farmasi/mark/, slug casemix tetap /api/casemix/mark/', async () => {
    const { flushMarkOutbox } = await import('../../src/features/shared/markOutboxFlush.js');
    const area = memoryOutboxArea();
    await enqueue('farmasi-prb', 'R1', true, { norm: 'A', nama: 'B', user: 'U' }, area, 0);
    await enqueue('labor', 'V1', true, {}, area, 0);
    const calls: Array<{ path: string; body: Record<string, unknown> }> = [];
    const res = await flushMarkOutbox(1000, {
      area,
      post: async (path, body) => {
        calls.push({ path, body });
        return 200;
      },
    });
    expect(res.sent).toBe(2);
    const farmasi = calls.find((c) => c.path.includes('/farmasi/'));
    expect(farmasi?.path).toBe('/api/farmasi/mark/farmasi-prb/toggle');
    expect(farmasi?.body).toMatchObject({
      resep_id: 'R1',
      marked: true,
      norm: 'A',
      nama: 'B',
      user: 'U',
    });
    const casemix = calls.find((c) => c.path.includes('/casemix/'));
    expect(casemix?.path).toBe('/api/casemix/mark/labor/toggle');
    expect(casemix?.body.id_visit).toBe('V1');
  });

  it('konkurensi terbatas 3 & kegagalan jaringan TIDAK menghentikan entry lain', async () => {
    const { flushMarkOutbox } = await import('../../src/features/shared/markOutboxFlush.js');
    const area = memoryOutboxArea();
    for (const id of ['1', '2', '3', '4', '5']) await enqueue('labor', id, true, {}, area, 0);
    let calls = 0;
    let active = 0;
    let maxActive = 0;
    const res = await flushMarkOutbox(1000, {
      area,
      post: async () => {
        calls++;
        active++;
        maxActive = Math.max(maxActive, active);
        await new Promise((r) => setTimeout(r, 2));
        active--;
        return null; // jaringan putus untuk semua entry
      },
    });
    // Perilaku lama (stop-on-null) hanya mencoba ≤3 entry pertama lalu
    // berhenti — itu mem-starve sisanya. Kini SEMUA entry due dicoba,
    // konkurensi tidak pernah melebihi pool (3).
    expect(calls).toBe(5);
    expect(maxActive).toBeLessThanOrEqual(3);
    expect(res.sent).toBe(0);
    expect(res.failed).toBe(5);
    expect(res.pending).toBe(5);
    // Setiap entry yang gagal mendapat backoff-nya sendiri (tries naik,
    // nextAt terjadwal ulang) — bukan gagal permanen, bukan hilang.
    for (const id of ['1', '2', '3', '4', '5']) {
      const e = await readEntry('labor', id, area);
      expect(e?.failed).toBe(false);
      expect(e?.tries).toBe(1);
      expect(e!.nextAt).toBeGreaterThan(Date.now());
    }
  });

  it('anti-starvation: 3 entry casemix lama selalu null di depan tidak menghalangi entry farmasi di belakang', async () => {
    const { flushMarkOutbox } = await import('../../src/features/shared/markOutboxFlush.js');
    const area = memoryOutboxArea();
    // Tiga entry casemix tertua di depan antrean, selalu gagal jaringan.
    await enqueue('labor', 'C1', true, {}, area, 0);
    await enqueue('radiologi', 'C2', true, {}, area, 1);
    await enqueue('billing', 'C3', true, {}, area, 2);
    // Entry farmasi di posisi ke-4 — dulu tak pernah dicoba karena
    // putaran berhenti pada null pertama.
    await enqueue('farmasi-prb', 'R1', true, { norm: 'A', nama: 'B', user: 'U' }, area, 3);
    const calls: Array<{ path: string; body: Record<string, unknown> }> = [];
    const res = await flushMarkOutbox(10000, {
      area,
      post: async (path, body) => {
        calls.push({ path, body });
        return path.includes('/farmasi/') ? 200 : null;
      },
    });
    expect(calls).toHaveLength(4);
    const farmasiCall = calls.find((c) => c.path.includes('/farmasi/'));
    expect(farmasiCall).toBeDefined();
    expect(farmasiCall?.path).toBe('/api/farmasi/mark/farmasi-prb/toggle');
    expect(farmasiCall?.body.resep_id).toBe('R1');
    expect(res.sent).toBe(1); // farmasi ter-ACK
    expect(res.failed).toBe(3); // tiga casemix gagal jaringan (backoff, bukan failed)
    expect(res.pending).toBe(3);
    expect(await readEntry('farmasi-prb', 'R1', area)).toBeNull();
    for (const [slug, id] of [
      ['labor', 'C1'],
      ['radiologi', 'C2'],
      ['billing', 'C3'],
    ] as const) {
      const e = await readEntry(slug, id, area);
      expect(e?.failed).toBe(false);
      expect(e?.tries).toBe(1);
    }
  });

  it('POST lama gagal setelah intent berubah: entry baru tidak failed', async () => {
    const { flushMarkOutbox } = await import('../../src/features/shared/markOutboxFlush.js');
    const area = memoryOutboxArea();
    await enqueue('labor', '1', true, {}, area, 1000);
    const res = await flushMarkOutbox(1500, {
      area,
      post: async () => {
        // Klik user saat POST berjalan: intent berubah jadi unmark.
        await enqueue('labor', '1', false, {}, area, 2000);
        return 422;
      },
    });
    expect(res.sent).toBe(0);
    expect(res.failed).toBe(0); // kegagalan lama tidak diterapkan ke intent baru
    const fresh = await readEntry('labor', '1', area);
    expect(fresh?.marked).toBe(false);
    expect(fresh?.failed).toBe(false);
    expect(fresh?.tries).toBe(0);
  });

  it('ACK lama setelah intent berubah tidak menaikkan sent', async () => {
    const { flushMarkOutbox } = await import('../../src/features/shared/markOutboxFlush.js');
    const area = memoryOutboxArea();
    await enqueue('labor', '1', true, {}, area, 1000);
    const res = await flushMarkOutbox(1500, {
      area,
      post: async () => {
        await enqueue('labor', '1', false, {}, area, 2000);
        return 200;
      },
    });
    expect(res.sent).toBe(0); // ackIfUnchanged menolak → tidak dihitung terkirim
    expect((await readEntry('labor', '1', area))?.marked).toBe(false);
  });

  it('backoff kegagalan dihitung dari waktu gagal diterapkan, bukan awal flush', async () => {
    const { flushMarkOutbox } = await import('../../src/features/shared/markOutboxFlush.js');
    const area = memoryOutboxArea();
    await enqueue('labor', '1', true, {}, area, 0);
    const before = Date.now();
    await flushMarkOutbox(1000, { area, post: async () => 500 });
    const e = await readEntry('labor', '1', area);
    expect(e?.tries).toBe(1);
    expect(e?.failed).toBe(false);
    // nextAt harus jauh setelah waktu flush logis (1000), yaitu sesudah
    // kegagalan diterapkan: now + backoffMs(1).
    expect(e!.nextAt).toBeGreaterThan(before);
    expect(e!.nextAt).toBeGreaterThanOrEqual(before + backoffMs(1));
    expect(e?.failedAt).toBeGreaterThanOrEqual(before);
  });
});
