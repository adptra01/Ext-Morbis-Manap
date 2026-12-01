/**
 * Model murni untuk papan antrian poliklinik (UI-only).
 *
 * Dipakai oleh content script `antrianPoliklinikDisplay.ts` dan unit test.
 * TIDAK melakukan fetch / DOM / chrome API — hanya normalisasi data yang sudah
 * ada di endpoint `/public/display/antrian-poliklinik/data?opsi=get_data`.
 *
 * Keputusan UI (sesuai rancangan):
 * - satu kartu = satu poli; banyak dokter dalam poli = beberapa "lane" di kartu;
 * - nomor berikutnya DITURUNKAN dari nomor sedang berjalan (+1), bukan data baru;
 * - status "sedang dipanggil" hanya bila nomor cocok dengan `last` panggilan;
 * - nama pasien disamarkan, NORM tidak pernah dipakai di layar publik.
 */

export type PoliQueueStatus =
  | 'calling'
  | 'examining'
  | 'waiting'
  | 'not_called'
  | 'finished'
  | 'inactive';

export const STATUS_LABELS: Record<PoliQueueStatus, string> = {
  calling: 'SEDANG DIPANGGIL',
  examining: 'SEDANG DIPERIKSA',
  waiting: 'MENUNGGU PANGGILAN',
  not_called: 'BELUM DIPANGGIL',
  finished: 'ANTRIAN SELESAI',
  inactive: 'POLI TIDAK MELAYANI',
};

export interface QueuePatient {
  noAntrian: string | null;
  norm: string | null;
  nama: string | null;
}

export interface QueueLane {
  idDokter: string;
  idUnit: string;
  poli: string;
  dokter: string;
  pasien: QueuePatient | null;
  sisa: number | null;
  total: number | null;
}

export interface QueueLastCall {
  id: string | null;
  noAntrian: string | null;
  nama: string | null;
  dokter: string | null;
  poli: string | null;
}

export interface QueueSnapshot {
  lanes: QueueLane[];
  last: QueueLastCall | null;
}

export interface PoliGroup {
  name: string;
  lanes: QueueLane[];
  /** Akumulasi sisa/total lintas dokter dalam poli yang sama. */
  remaining: number;
  total: number;
}

type UnknownRecord = Record<string, unknown>;

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function text(value: unknown): string {
  if (typeof value === 'string') return value.trim();
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return '';
}

/** Angka dari API bisa berupa string ("34"), number, null, atau "-". */
export function toNumber(value: unknown): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const n = Number(trimmed);
  return Number.isFinite(n) ? n : null;
}

/**
 * "RAHMA DEWITA" → "Rahma D." — cukup untuk membedakan panggilan, tanpa
 * membuka identitas lengkap di ruang tunggu. NORM sengaja tidak dipakai.
 */
export function maskPatientName(value: unknown): string {
  const words = text(value).split(/\s+/).filter(Boolean);
  if (words.length === 0) return '';
  const capitalize = (word: string): string =>
    word.charAt(0).toLocaleUpperCase('id-ID') + word.slice(1).toLocaleLowerCase('id-ID');
  if (words.length === 1) return capitalize(words[0]);
  const initials = words
    .slice(1)
    .map((word) => word.charAt(0).toLocaleUpperCase('id-ID') + '.')
    .join(' ');
  return `${capitalize(words[0])} ${initials}`;
}

/** Nomor berikutnya diturunkan lokal; API tidak menyediakan field terpisah. */
export function nextQueueNumber(current: string | null): string | null {
  const n = toNumber(current);
  return n === null ? null : String(n + 1);
}

function normalizeName(value: string): string {
  return text(value)
    .toLocaleLowerCase('id-ID')
    .replace(/\s+/g, ' ')
    .replace(/\.+$/, '')
    .trim();
}

/** `last` dari API memakai nama dokter (bukan ID), jadi cocokkan nama + nomor. */
export function isLastCall(lane: QueueLane, last: QueueLastCall | null): boolean {
  if (!last || !lane.pasien) return false;
  if (text(last.noAntrian) !== text(lane.pasien.noAntrian)) return false;

  const laneDoctor = normalizeName(lane.dokter);
  const callDoctor = normalizeName(last.dokter ?? '');
  const doctorMatch =
    !!laneDoctor &&
    !!callDoctor &&
    (laneDoctor === callDoctor ||
      laneDoctor.startsWith(callDoctor.slice(0, 12)) ||
      callDoctor.startsWith(laneDoctor.slice(0, 12)));
  const patientMatch =
    !!lane.pasien.nama && normalizeName(last.nama ?? '') === normalizeName(lane.pasien.nama);

  return doctorMatch || patientMatch;
}

/** Cocokkan dokter (tanpa bergantung pada pasien) untuk lane yang belum ada pasien. */
function laneMatchesLast(lane: QueueLane, last: QueueLastCall | null): boolean {
  if (!last) return false;
  const laneDoctor = normalizeName(lane.dokter);
  const callDoctor = normalizeName(last.dokter ?? '');
  return (
    !!laneDoctor &&
    !!callDoctor &&
    (laneDoctor === callDoctor ||
      laneDoctor.startsWith(callDoctor.slice(0, 12)) ||
      callDoctor.startsWith(laneDoctor.slice(0, 12)))
  );
}

export function laneStatus(lane: QueueLane, last: QueueLastCall | null): PoliQueueStatus {
  if (!lane.pasien) {
    if (lane.total !== null && lane.total > 0 && (lane.sisa ?? 0) > 0) return 'waiting';
    if (lane.total !== null && lane.total > 0) {
      // API tidak punya flag "selesai". Anggap selesai bila panggilan terakhir
      // dokter ini sudah mencapai/melewati total antrian hari itu.
      const lastNumber = toNumber(last?.noAntrian ?? null);
      if (lastNumber !== null && laneMatchesLast(lane, last) && lastNumber >= lane.total) {
        return 'finished';
      }
      return 'not_called';
    }
    return 'inactive';
  }
  return isLastCall(lane, last) ? 'calling' : 'examining';
}

function parsePatient(value: unknown): QueuePatient | null {
  if (!isRecord(value)) return null;
  const noAntrian = text(value.NOANTRIAN);
  const norm = text(value.NORM);
  const nama = text(value.NAMAPASIEN);
  if (!noAntrian && !norm && !nama) return null;
  return {
    noAntrian: noAntrian || null,
    norm: norm || null,
    nama: nama || null,
  };
}

function parseLane(value: unknown): QueueLane | null {
  if (!isRecord(value)) return null;
  const poli = text(value.NAMA_POLI);
  const dokter = text(value.NAMA_DOKTER);
  if (!poli && !dokter) return null;
  return {
    idDokter: text(value.ID_DOKTER),
    idUnit: text(value.ID_UNIT),
    poli: poli || 'POLI LAIN',
    dokter: dokter || '-',
    pasien: parsePatient(value.PASIEN),
    sisa: toNumber(value.SISA),
    total: toNumber(value.TOTAL),
  };
}

function parseLast(value: unknown): QueueLastCall | null {
  if (!isRecord(value)) return null;
  return {
    id: text(value.ID) || null,
    noAntrian: text(value.NO_ANTRIAN) || null,
    nama: text(value.NAMA) || null,
    dokter: text(value.DOKTER) || null,
    poli: text(value.POLI) || null,
  };
}

/** Normalkan payload API yang bisa berubah-ubah (null / false / string). */
export function parseQueueSnapshot(input: unknown): QueueSnapshot {
  if (!isRecord(input) || !Array.isArray(input.list)) return { lanes: [], last: null };
  const lanes = input.list
    .map(parseLane)
    .filter((lane): lane is QueueLane => lane !== null);
  return { lanes, last: parseLast(input.last) };
}

/** Kelompokkan lane per poli, urutan mengikuti kemunculan pertama di API. */
export function groupByPoli(lanes: QueueLane[]): PoliGroup[] {
  const groups = new Map<string, PoliGroup>();
  for (const lane of lanes) {
    const key = lane.poli.toLocaleUpperCase('id-ID');
    let group = groups.get(key);
    if (!group) {
      group = { name: lane.poli, lanes: [], remaining: 0, total: 0 };
      groups.set(key, group);
    }
    group.lanes.push(lane);
    group.remaining += lane.sisa ?? 0;
    group.total += lane.total ?? 0;
  }
  return [...groups.values()];
}
