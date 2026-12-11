import { describe, it, expect, beforeEach } from 'vitest';
import {
  ack,
  ackIfUnchanged,
  backoffMs,
  countPending,
  discard,
  enqueue,
  fail,
  isDue,
  isPermanentStatus,
  listAll,
  listDue,
  memoryOutboxArea,
  outboxKey,
  pendingIds,
  parseOutboxEntry,
  readEntry,
  resetMemoryOutbox,
  retryAll,
  statesByMark,
  OUTBOX_BACKOFF_MS,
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
});
