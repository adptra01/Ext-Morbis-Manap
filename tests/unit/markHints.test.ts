import { describe, it, expect } from 'vitest';
import {
  isPulangSendiriSnap,
  isRawatInapJenis,
  latestResumeAfter,
  readmisiHintIds,
  type VisitHintInput,
} from '../../src/features/shared/markHints.js';

/* ── isPulangSendiriSnap ── */

describe('isPulangSendiriSnap', () => {
  it("kode '31' (keadaan_keluar) → true", () => {
    expect(isPulangSendiriSnap({ keadaan_keluar: '31' })).toBe(true);
    expect(isPulangSendiriSnap({ keadaan_keluar: ' 31 ' })).toBe(true);
  });

  it("kode cara_keluar '167' / '35' → true", () => {
    expect(isPulangSendiriSnap({ cara_keluar: '167' })).toBe(true);
    expect(isPulangSendiriSnap({ cara_keluar: '35' })).toBe(true);
  });

  it("nilai '31', '167', '35' (array string ['167'] dll.) → true", () => {
    expect(isPulangSendiriSnap({ keadaan_keluar: ['31'] })).toBe(true);
    expect(isPulangSendiriSnap({ cara_keluar: ['167'] })).toBe(true); // nilai array ['167']
    expect(isPulangSendiriSnap({ cara_keluar: ['35'] })).toBe(true);
  });

  it("kode lain '142' (persetujuan dokter), '51' (diizinkan pulang), '87' → false", () => {
    expect(isPulangSendiriSnap({ cara_keluar: '142' })).toBe(false);
    expect(isPulangSendiriSnap({ cara_keluar: '51' })).toBe(false);
    expect(isPulangSendiriSnap({ cara_keluar: '87' })).toBe(false);
    expect(isPulangSendiriSnap({ keadaan_keluar: '142', cara_keluar: '142' })).toBe(false);
    expect(isPulangSendiriSnap({ keadaan_keluar: '51', cara_keluar: '51' })).toBe(false);
    expect(isPulangSendiriSnap({ keadaan_keluar: '87', cara_keluar: '87' })).toBe(false);
  });

  it('negatif lintas-field: kode pada field lain tidak bocor', () => {
    expect(isPulangSendiriSnap({ keadaan_keluar: '167' })).toBe(false);
    expect(isPulangSendiriSnap({ cara_keluar: '31' })).toBe(false);
  });

  it("kode hampir-cocok '310', '1670', '350' pada field relevan → false", () => {
    expect(isPulangSendiriSnap({ keadaan_keluar: '310' })).toBe(false);
    expect(isPulangSendiriSnap({ cara_keluar: '1670' })).toBe(false);
    expect(isPulangSendiriSnap({ cara_keluar: '350' })).toBe(false);
  });

  it("kosong '', null, undefined, objek kosong → false", () => {
    expect(isPulangSendiriSnap({ keadaan_keluar: '', cara_keluar: '' })).toBe(false);
    expect(isPulangSendiriSnap({ keadaan_keluar: null, cara_keluar: null })).toBe(false);
    expect(isPulangSendiriSnap({})).toBe(false);
    expect(isPulangSendiriSnap({ cara_keluar: [] })).toBe(false);
    expect(isPulangSendiriSnap({ cara_keluar: '' })).toBe(false);
    expect(isPulangSendiriSnap(null)).toBe(false); // null
    expect(isPulangSendiriSnap(undefined)).toBe(false); // undefined
  });

  it("fallback teks 'Atas Permintaan Sendiri' → true (case-insensitive, salah satu field)", () => {
    expect(isPulangSendiriSnap({ cara_keluar: 'Atas Permintaan Sendiri' })).toBe(true);
    expect(isPulangSendiriSnap({ cara_keluar: 'atas permintaan sendiri' })).toBe(true);
    expect(isPulangSendiriSnap({ keadaan_keluar: 'Pulang Atas Permintaan Sendiri' })).toBe(true);
    expect(isPulangSendiriSnap({ cara_keluar: 'ATAS PERMINTAAN SENDIRI' })).toBe(true);
  });

  it("fallback teks 'APS/Paksa' (regex /\\baps\\b/) → true", () => {
    expect(isPulangSendiriSnap({ cara_keluar: 'APS/Paksa' })).toBe(true);
    expect(isPulangSendiriSnap({ cara_keluar: 'aps paksa' })).toBe(true);
    expect(isPulangSendiriSnap({ keadaan_keluar: 'APS' })).toBe(true);
    expect(isPulangSendiriSnap({ cara_keluar: ['APS/Paksa'] })).toBe(true);
    // 'aps' bagian kata lain tidak cocok
    expect(isPulangSendiriSnap({ cara_keluar: 'kaps' })).toBe(false);
    expect(isPulangSendiriSnap({ cara_keluar: 'apsa' })).toBe(false);
  });
});

/* ── latestResumeAfter ── */

describe('latestResumeAfter', () => {
  it('daftar kosong → null', () => {
    expect(latestResumeAfter([])).toBeNull();
  });

  it('memilih entri waktu terbaru yang punya after non-null', () => {
    const oldAfter = { a: 1 };
    const newAfter = { b: 2 };
    const midAfter = { c: 3 };
    const result = latestResumeAfter([
      { waktu: '2026-01-01T08:00:00', after: oldAfter },
      { waktu: '2026-01-03T08:00:00', after: newAfter }, // terbaru
      { waktu: '2026-01-02T08:00:00', after: midAfter },
    ]);
    expect(result).toBe(newAfter);
  });

  it('waktu identik → entri pertama menang (strict >); after dari entri pertama', () => {
    const firstAfter = { a: 1 };
    const secondAfter = { a: 2 };
    const result = latestResumeAfter([
      { waktu: '2026-01-01T08:00:00Z', after: firstAfter },
      { waktu: '2026-01-01T08:00:00Z', after: secondAfter },
    ]);
    expect(result).toBe(firstAfter);
  });

  it('entri waktu lebih baru dengan after null/undefined dilewati', () => {
    const after = { x: 1 };
    const result = latestResumeAfter([
      { waktu: '2026-01-01T08:00:00', after },
      { waktu: '2026-01-05T08:00:00', after: null },
      { waktu: '2026-01-05T09:00:00' }, // after undefined
      { waktu: '2026-01-05T10:00:00', after: null },
    ]);
    expect(result).toBe(after);
  });

  it('waktu kosong / invalid / null dilewati; tidak ada kandidat → null', () => {
    expect(latestResumeAfter([{ waktu: null, after: { a: 1 } }])).toBeNull();
    expect(latestResumeAfter([{ after: { a: 1 } }])).toBeNull();
    expect(latestResumeAfter([{ waktu: '', after: { a: 1 } }])).toBeNull();
    expect(latestResumeAfter([{ waktu: 'tidak-valid', after: { a: 1 } }])).toBeNull();
    expect(latestResumeAfter([{ waktu: '2026-01-01T08:00:00', after: null }])).toBeNull();
  });
});

/* ── readmisiHintIds ── */

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const T0 = Date.parse('2026-01-05T08:00:00Z');
const isoDays = (days: number): string => new Date(T0 + days * MS_PER_DAY).toISOString();

describe('readmisiHintIds', () => {
  it('kunjungan pertama tidak pernah masuk hasil; tidak ada kunjungan sebelumnya → []', () => {
    expect(readmisiHintIds([])).toEqual([]);
    expect(readmisiHintIds([{ idVisit: 'v1', norm: '12345', visitDatetime: isoDays(0) }])).toEqual(
      [],
    );
  });

  it('dua kunjungan norm sama selisih 10 hari → hanya yang kedua', () => {
    const out = readmisiHintIds([
      { idVisit: 'v1', norm: '12345', visitDatetime: isoDays(0) },
      { idVisit: 'v2', norm: '12345', visitDatetime: isoDays(10) },
    ]);
    expect(out).toEqual(['v2']);
  });

  it('format DD/MM/YYYY HH:mm ter-parse', () => {
    const out = readmisiHintIds([
      { idVisit: 'a', norm: '12345', visitDatetime: '05/01/2026 08:00' },
      { idVisit: 'b', norm: '12345', visitDatetime: '15/01/2026 08:00' }, // +10 hari
    ]);
    expect(out).toEqual(['b']);
  });

  it("format 'YYYY-MM-DD HH:mm:ss' ter-parse", () => {
    const out = readmisiHintIds([
      { idVisit: 'a', norm: '12345', visitDatetime: '2026-01-05 08:00:00' },
      { idVisit: 'b', norm: '12345', visitDatetime: '2026-01-15 08:00:00' }, // +10 hari
    ]);
    expect(out).toEqual(['b']);
  });

  it("format ISO 'YYYY-MM-DDT...' ter-parse", () => {
    const out = readmisiHintIds([
      { idVisit: 'a', norm: '12345', visitDatetime: '2026-01-05T08:00:00' },
      { idVisit: 'b', norm: '12345', visitDatetime: '2026-01-15T08:00:00' },
    ]);
    expect(out).toEqual(['b']);
  });

  it('selisih tepat windowDays (30 hari) termasuk readmisi; 31 hari tidak', () => {
    const within30 = readmisiHintIds([
      { idVisit: 'a', norm: '12345', visitDatetime: isoDays(0) },
      { idVisit: 'b', norm: '12345', visitDatetime: isoDays(30) }, // tepat 30 hari
    ]);
    expect(within30).toEqual(['b']);

    const over31 = readmisiHintIds([
      { idVisit: 'a', norm: '12345', visitDatetime: isoDays(0) },
      { idVisit: 'b', norm: '12345', visitDatetime: isoDays(31) }, // 31 hari
    ]);
    expect(over31).toEqual([]);
  });

  it('windowDays bisa diatur', () => {
    const visits: VisitHintInput[] = [
      { idVisit: 'a', norm: '12345', visitDatetime: isoDays(0) },
      { idVisit: 'b', norm: '12345', visitDatetime: isoDays(10) },
    ];
    expect(readmisiHintIds(visits, 10)).toEqual(['b']); // tepat 10 hari
    expect(readmisiHintIds(visits, 9)).toEqual([]); // 10 hari > 9
  });

  it('norm berbeda → false', () => {
    const out = readmisiHintIds([
      { idVisit: 'a', norm: '12345', visitDatetime: isoDays(0) },
      { idVisit: 'b', norm: '54321', visitDatetime: isoDays(10) }, // norm berbeda
    ]);
    expect(out).toEqual([]);
  });

  it('norm di-trim; norm kosong / null dilewati', () => {
    const out = readmisiHintIds([
      { idVisit: 'a', norm: ' 12345 ', visitDatetime: isoDays(0) },
      { idVisit: 'b', norm: '12345', visitDatetime: isoDays(10) },
    ]);
    expect(out).toEqual(['b']);

    const skipped = readmisiHintIds([
      { idVisit: 'a', norm: '', visitDatetime: isoDays(0) },
      { idVisit: 'b', norm: '   ', visitDatetime: isoDays(10) },
      { idVisit: 'c', norm: null, visitDatetime: isoDays(10) },
      { idVisit: 'd', visitDatetime: isoDays(10) }, // norm undefined
      { idVisit: 'e', norm: '12345', visitDatetime: isoDays(10) },
    ]);
    expect(skipped).toEqual([]); // hanya satu kunjungan valid pada norm
  });

  it('M1 regresi: kemunculan idVisit invalid/kosong dulu tidak membatalkan kemunculan valid', () => {
    const norm = '12345';
    const out = readmisiHintIds([
      { idVisit: 'v1', norm, visitDatetime: 'tanggal invalid' }, // v1 kemunculan pertama tapi tanggal invalid
      { idVisit: 'v1', norm, visitDatetime: '2026-01-05 08:00:00' }, // v1 valid
      { idVisit: 'v2', norm, visitDatetime: '2026-01-15 08:00:00' }, // v2 +10 hari dari v1 valid
    ]);
    expect(out).toEqual(['v2']);

    const outEmptyFirst = readmisiHintIds([
      { idVisit: 'v1', norm, visitDatetime: '' }, // kosong
      { idVisit: 'v1', norm, visitDatetime: '2026-01-05 08:00:00' },
      { idVisit: 'v2', norm, visitDatetime: '2026-01-15 08:00:00' },
    ]);
    expect(outEmptyFirst).toEqual(['v2']);
  });

  it('idVisit kosong / non-string → dilewati sebelum seenIds', () => {
    const out = readmisiHintIds([
      { idVisit: '', norm: '12345', visitDatetime: '2026-01-05 08:00:00' },
      { idVisit: null as unknown as string, norm: '12345', visitDatetime: '2026-01-05 08:00:00' },
      {
        idVisit: undefined as unknown as string,
        norm: '12345',
        visitDatetime: '2026-01-05 08:00:00',
      },
      { idVisit: 'a', norm: '12345', visitDatetime: '2026-01-05 08:00:00' },
      { idVisit: 'b', norm: '12345', visitDatetime: '2026-01-15 08:00:00' },
    ]);
    expect(out).toEqual(['b']); // id kosong dilewati; kunjungan valid 'a' + 'b' tetap dievaluasi
  });

  it('idVisit duplikat → tidak dobel; kemunculan valid pertama dipertahankan', () => {
    const out = readmisiHintIds([
      { idVisit: 'v1', norm: '12345', visitDatetime: isoDays(0) },
      { idVisit: 'v2', norm: '12345', visitDatetime: isoDays(10) },
      { idVisit: 'v2', norm: '12345', visitDatetime: isoDays(10) }, // duplikat
      { idVisit: 'v2', norm: '12345', visitDatetime: isoDays(12) }, // duplikat
    ]);
    expect(out).toEqual(['v2']);
    expect(out.filter((x) => x === 'v2')).toHaveLength(1);
  });

  it('tanggal invalid / kosong dilewati', () => {
    const invalidOnly = readmisiHintIds([
      { idVisit: 'x1', norm: '12345', visitDatetime: '' },
      { idVisit: 'x2', norm: '12345', visitDatetime: null },
      { idVisit: 'x3', norm: '12345' }, // undefined
      { idVisit: 'x4', norm: '12345', visitDatetime: '   ' },
      { idVisit: 'x5', norm: '12345', visitDatetime: 'bukan tanggal' },
      { idVisit: 'x6', norm: '12345', visitDatetime: '2026-13-01 08:00:00' }, // bulan invalid
      { idVisit: 'x7', norm: '12345', visitDatetime: '2026-02-30 08:00:00' }, // hari invalid
      { idVisit: 'x8', norm: '12345', visitDatetime: '32/01/2026 08:00' }, // DD invalid
      { idVisit: 'x9', norm: '12345', visitDatetime: '01/13/2026 08:00' }, // MM invalid
      { idVisit: 'x10', norm: '12345', visitDatetime: '2026-01-05T99:99:99' }, // waktu invalid
      { idVisit: 'x11', norm: '12345', visitDatetime: '2026-02-30T08:00:00' }, // hari invalid (ISO)
      { idVisit: 'x12', norm: '12345', visitDatetime: '2026-02-29T08:00:00' }, // 2026 bukan kabisat
      { idVisit: 'x13', norm: '12345', visitDatetime: '2026-01-05T08:00:00.000Z trailing' }, // sampah
    ]);
    expect(invalidOnly).toEqual([]);

    // Tanggal invalid tidak mengganggu kunjungan valid; kunjungan invalid tidak masuk hasil.
    const mixed = readmisiHintIds([
      { idVisit: 'bad', norm: '12345', visitDatetime: 'tidak valid' },
      { idVisit: 'a', norm: '12345', visitDatetime: isoDays(0) },
      { idVisit: 'b', norm: '12345', visitDatetime: isoDays(10) },
    ]);
    expect(mixed).toEqual(['b']);
  });

  it('urutkan per norm menaik berdasarkan waktu; input tidak perlu urut', () => {
    const out = readmisiHintIds([
      { idVisit: 'c', norm: '12345', visitDatetime: isoDays(20) },
      { idVisit: 'a', norm: '12345', visitDatetime: isoDays(0) },
      { idVisit: 'x', norm: '99999', visitDatetime: isoDays(5) }, // norm lain
      { idVisit: 'b', norm: '12345', visitDatetime: isoDays(10) },
    ]);
    // a(t0); b(t0+10 dalam 30 dari a); c(t0+20 dalam 30 dari a & b); x norm lain tak ikut
    expect([...out].sort()).toEqual(['b', 'c']);
    expect(out).toContain('b');
    expect(out).toContain('c');
    expect(out).not.toContain('a');
    expect(out).not.toContain('x');
  });
});

/* ── readmisiHintIds: syarat ketat server (jenis + masuk-setelah-pulang) ──
 * Regresi laporan user: chip READMISI? muncul padahal user hanya menandai
 * TELAAH. Penyebab: hint lama masuk-ke-masuk untuk SEMUA jenis kunjungan,
 * sehingga kontrol rawat jalan berulang pun terdeteksi readmisi. */

const ri = (idVisit: string, masukDay: number, keluarDay: number | null): VisitHintInput => ({
  idVisit,
  norm: '12345',
  visitDatetime: isoDays(masukDay),
  jenisKunjungan: 'Rawat Inap',
  dischargeDatetime: keluarDay === null ? null : isoDays(keluarDay),
});

describe('readmisiHintIds — definisi ketat (rawat inap, masuk setelah pulang)', () => {
  it('isRawatInapJenis hanya menerima teks inap', () => {
    expect(isRawatInapJenis('Rawat Inap')).toBe(true);
    expect(isRawatInapJenis('RAWAT INAP')).toBe(true);
    expect(isRawatInapJenis('Rawat Jalan')).toBe(false);
    expect(isRawatInapJenis('IGD')).toBe(false);
    expect(isRawatInapJenis('')).toBe(false);
    expect(isRawatInapJenis(null)).toBe(false);
    expect(isRawatInapJenis(undefined)).toBe(false);
  });

  it('kontrol rawat jalan berulang <=30 hari TIDAK jadi hint (kasus screenshot)', () => {
    const rj = (idVisit: string, masukDay: number): VisitHintInput => ({
      idVisit,
      norm: '12345',
      visitDatetime: isoDays(masukDay),
      jenisKunjungan: 'Rawat Jalan',
      dischargeDatetime: isoDays(masukDay),
    });
    expect(readmisiHintIds([rj('v1', 0), rj('v2', 7), rj('v3', 14)])).toEqual([]);
  });

  it('rawat inap masuk setelah pulang <=30 hari → hint pada kunjungan berikutnya', () => {
    // prev masuk h0 pulang h5; cur masuk h10 (5 hari setelah pulang).
    expect(readmisiHintIds([ri('v1', 0, 5), ri('v2', 10, 15)])).toEqual(['v2']);
    // Tepat 30 hari setelah pulang termasuk; 31 hari tidak (definisi server).
    expect(readmisiHintIds([ri('v1', 0, 0), ri('v2', 30, 32)])).toEqual(['v2']);
    expect(readmisiHintIds([ri('v1', 0, 0), ri('v2', 31, 33)])).toEqual([]);
  });

  it('masuk sebelum/saat pulang TIDAK jadi hint, walau masuk-ke-masuk <=30 hari', () => {
    // prev masuk h0 pulang h20; cur masuk h10 → tumpang tindih, bukan readmisi.
    expect(readmisiHintIds([ri('v1', 0, 20), ri('v2', 10, 25)])).toEqual([]);
    // Masuk tepat di waktu pulang bukan "setelah pulang".
    expect(readmisiHintIds([ri('v1', 0, 10), ri('v2', 10, 12)])).toEqual([]);
  });

  it('kunjungan pertama rawat jalan tidak bisa jadi pembanding readmisi rawat inap', () => {
    const prevRj: VisitHintInput = {
      idVisit: 'v1',
      norm: '12345',
      visitDatetime: isoDays(0),
      jenisKunjungan: 'Rawat Jalan',
      dischargeDatetime: isoDays(0),
    };
    expect(readmisiHintIds([prevRj, ri('v2', 5, 9)])).toEqual([]);
  });

  it('tanggal keluar diketahui kosong (null) → tidak ada hint dari pasangan itu', () => {
    // Kolom Tanggal Keluar ada tetapi kosong: tidak bisa dibuktikan
    // masuk-setelah-pulang, jadi jangan menebak dengan aturan lama.
    const prev: VisitHintInput = { ...ri('v1', 0, 3), dischargeDatetime: null };
    expect(readmisiHintIds([prev, ri('v2', 10, 12)])).toEqual([]);
  });

  it('format kolom M-KLAIM mentah DD-MM-YYYY ikut dievaluasi ketat', () => {
    const prev: VisitHintInput = {
      idVisit: 'v1',
      norm: '12345',
      visitDatetime: '01-01-2026 08:00',
      jenisKunjungan: 'Rawat Inap',
      dischargeDatetime: '10-01-2026 08:00',
    };
    const curBaru: VisitHintInput = {
      idVisit: 'v2',
      norm: '12345',
      visitDatetime: '15-01-2026 08:00',
      jenisKunjungan: 'Rawat Inap',
      dischargeDatetime: null,
    };
    const curOverlap: VisitHintInput = {
      ...curBaru,
      idVisit: 'v3',
      visitDatetime: '09-01-2026 08:00',
    };
    expect(readmisiHintIds([prev, curBaru])).toEqual(['v2']);
    expect(readmisiHintIds([prev, curOverlap])).toEqual([]);
  });
});
