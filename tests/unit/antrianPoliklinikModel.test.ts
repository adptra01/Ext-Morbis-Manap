import { describe, it, expect } from 'vitest';
import {
  STATUS_LABELS,
  groupByPoli,
  isLastCall,
  laneStatus,
  maskPatientName,
  nextQueueNumber,
  parseQueueSnapshot,
  toNumber,
  type QueueLane,
  type QueueLastCall,
} from '../../src/features/shared/antrianPoliklinikModel.js';

const lane = (overrides: Partial<QueueLane> = {}): QueueLane => ({
  idDokter: '1',
  idUnit: '10',
  poli: 'KLINIK MATA',
  dokter: 'dr. Gita Mayani, Sp.M',
  pasien: { noAntrian: '12', norm: '55513', nama: 'PIRNADI SETIAWAN' },
  sisa: 8,
  total: 20,
  ...overrides,
});

const call = (overrides: Partial<QueueLastCall> = {}): QueueLastCall => ({
  id: '99',
  noAntrian: '12',
  nama: 'PIRNADI SETIAWAN',
  dokter: 'dr. Gita Mayani, Sp.M',
  poli: 'KLINIK MATA',
  ...overrides,
});

describe('antrianPoliklinikModel - normalisasi data', () => {
  it('toNumber menerima angka string, menolak "-" dan null', () => {
    expect(toNumber('34')).toBe(34);
    expect(toNumber(0)).toBe(0);
    expect(toNumber('-')).toBeNull();
    expect(toNumber(null)).toBeNull();
  });

  it('maskPatientName menyamarkan nama lengkap', () => {
    expect(maskPatientName('RAHMA DEWITA')).toBe('Rahma D.');
    expect(maskPatientName('MUHAMMAD RINO DWI CAHYO')).toBe('Muhammad R. D. C.');
    expect(maskPatientName('PIRNADI')).toBe('Pirnadi');
    expect(maskPatientName('')).toBe('');
  });

  it('nextQueueNumber diturunkan dari nomor berjalan', () => {
    expect(nextQueueNumber('12')).toBe('13');
    expect(nextQueueNumber('0')).toBe('1');
    expect(nextQueueNumber(null)).toBeNull();
    expect(nextQueueNumber('A-12')).toBeNull();
  });

  it('parseQueueSnapshot tahan payload kosong/rusak', () => {
    expect(parseQueueSnapshot(null)).toEqual({ lanes: [], last: null });
    expect(parseQueueSnapshot({ list: 'bukan array' })).toEqual({ lanes: [], last: null });
    const parsed = parseQueueSnapshot({
      list: [null, { NAMA_POLI: 'KLINIK MATA', PASIEN: false, SISA: '3', TOTAL: '4' }],
      last: { NO_ANTRIAN: '3', NAMA: 'X' },
    });
    expect(parsed.lanes).toHaveLength(1);
    expect(parsed.lanes[0].pasien).toBeNull();
    expect(parsed.lanes[0].sisa).toBe(3);
    expect(parsed.last?.noAntrian).toBe('3');
  });
});

describe('antrianPoliklinikModel - status', () => {
  it('calling hanya bila nomor + dokter/pasien cocok dengan last', () => {
    const current = lane();
    expect(isLastCall(current, call())).toBe(true);
    expect(laneStatus(current, call())).toBe('calling');
    expect(isLastCall(current, call({ noAntrian: '13' }))).toBe(false);
    expect(isLastCall(current, call({ dokter: 'dr. Lain', nama: 'Orang Lain' }))).toBe(false);
  });

  it('pasien tanpa last = sedang diperiksa', () => {
    expect(laneStatus(lane(), null)).toBe('examining');
  });

  it('tanpa pasien: waiting / belum dipanggil / finished / inactive', () => {
    expect(laneStatus(lane({ pasien: null, sisa: 4, total: 10 }), null)).toBe('waiting');
    expect(laneStatus(lane({ pasien: null, sisa: 0, total: 10 }), null)).toBe('not_called');
    expect(
      laneStatus(
        lane({ pasien: null, sisa: 0, total: 10 }),
        call({ noAntrian: '10', dokter: 'dr. Gita Mayani, Sp.M', nama: 'X' }),
      ),
    ).toBe('finished');
    expect(laneStatus(lane({ pasien: null, sisa: null, total: null }), null)).toBe('inactive');
  });

  it('semua status punya label Indonesia', () => {
    expect(STATUS_LABELS.calling).toBe('SEDANG DIPANGGIL');
    expect(STATUS_LABELS.waiting).toBe('MENUNGGU PANGGILAN');
    expect(STATUS_LABELS.not_called).toBe('BELUM DIPANGGIL');
    expect(STATUS_LABELS.finished).toBe('ANTRIAN SELESAI');
  });
});

describe('antrianPoliklinikModel - pengelompokan poli', () => {
  it('menggabungkan dokter satu poli dan menjumlahkan sisa/total', () => {
    const groups = groupByPoli([
      lane({ idDokter: '1', sisa: 8, total: 20 }),
      lane({ idDokter: '2', dokter: 'dr. Vonna', sisa: 2, total: 4 }),
      lane({ idDokter: '3', poli: 'KLINIK PARU', sisa: 5, total: 5 }),
    ]);
    expect(groups).toHaveLength(2);
    expect(groups[0].name).toBe('KLINIK MATA');
    expect(groups[0].lanes).toHaveLength(2);
    expect(groups[0].remaining).toBe(10);
    expect(groups[0].total).toBe(24);
    expect(groups[1].name).toBe('KLINIK PARU');
  });
});
