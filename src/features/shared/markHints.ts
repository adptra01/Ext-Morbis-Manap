/**
 * markHints — helper MURNI untuk hint mark mKlaimMarks baru
 * ('readmisi', 'pulang-sendiri').
 *
 * Tanpa DOM / localStorage / fetch — bisa di-unit-test.
 */

/* ── Pulang sendiri (APS) ── */

const APS_REGEX = /\baps\b/;
const PULANG_SENDIRI_PHRASE = 'atas permintaan sendiri';

/**
 * True bila snapshot "after" resume menunjukkan pulang atas permintaan sendiri / APS.
 *
 * Kode:
 * - keadaan_keluar === '31'
 * - cara_keluar   === '167'
 * - cara_keluar   === '35'
 *
 * Fallback teks (lowercase): salah satu field mengandung
 * 'atas permintaan sendiri' atau cocok regex /\baps\b/.
 */
export function isPulangSendiriSnap(after: Record<string, unknown> | null | undefined): boolean {
  if (after === null || after === undefined) return false;
  if (typeof after !== 'object') return false;

  const keadaanKeluar = firstString(after['keadaan_keluar']);
  const caraKeluar = firstString(after['cara_keluar']);

  if (keadaanKeluar === '31') return true;
  if (caraKeluar === '167') return true;
  if (caraKeluar === '35') return true;

  return hasPulangSendiriText(keadaanKeluar) || hasPulangSendiriText(caraKeluar);
}

function hasPulangSendiriText(value: string): boolean {
  const lower = value.toLowerCase();
  return lower.includes(PULANG_SENDIRI_PHRASE) || APS_REGEX.test(lower);
}

/** Nilai field bisa string, array string, atau kosong; ambil string pertama, trim. */
function firstString(value: unknown): string {
  if (typeof value === 'string') return value.trim();
  if (Array.isArray(value)) {
    for (const item of value) {
      if (typeof item === 'string') return item.trim();
    }
  }
  return '';
}

/* ── Snapshot resume terbaru ── */

/**
 * Pilih entri dengan waktu (Date.parse) terbaru yang punya after non-null;
 * kembalikan `after`-nya. Null bila tidak ada.
 * Waktu identik → entri pertama yang menang (pembandingan strict `>`).
 */
export function latestResumeAfter(
  entries: Array<{ after?: Record<string, unknown> | null; waktu?: string | null }>,
): Record<string, unknown> | null {
  if (!Array.isArray(entries)) return null;

  let bestAfter: Record<string, unknown> | null = null;
  let bestTime = 0;
  let found = false;

  for (const entry of entries) {
    if (entry === null || entry === undefined) continue;

    const after = entry.after;
    if (after === null || after === undefined) continue;

    const waktu = entry.waktu;
    if (typeof waktu !== 'string') continue;
    const time = Date.parse(waktu);
    if (Number.isNaN(time)) continue;

    if (!found || time > bestTime) {
      found = true;
      bestTime = time;
      bestAfter = after;
    }
  }

  return bestAfter;
}

/* ── Readmisi (kunjungan berulang dalam windowDays hari) ── */

export interface VisitHintInput {
  idVisit: string;
  norm?: string | null;
  visitDatetime?: string | null;
  /**
   * Kolom "Jenis Kunjungan" baris ("Rawat Inap" / "Rawat Jalan"). Bila terisi,
   * hanya rawat inap yang dihitung — sama dengan definisi server (kunjungan
   * ber-RESUME_INAP). null/undefined = jenis tak diketahui → perilaku lama.
   */
  jenisKunjungan?: string | null;
  /**
   * Waktu PULANG kunjungan ini (kolom "Tanggal Keluar"). Bila field ini ada
   * (termasuk null = diketahui kosong), syarat KETAT berlaku untuk kunjungan
   * berikutnya: masuk SETELAH pulang ini dan jeda <= windowDays — persis
   * definisi server. Bila undefined (tak diketahui), fallback lama
   * masuk-ke-masuk dipakai agar pemanggil lama tidak berubah perilaku.
   */
  dischargeDatetime?: string | null;
}

/** True bila teks jenis kunjungan menunjukkan rawat inap ("Rawat Inap", "INAP"). */
export function isRawatInapJenis(jenis: string | null | undefined): boolean {
  if (typeof jenis !== 'string' || !jenis.trim()) return false;
  return /inap/i.test(jenis) && !/jalan/i.test(jenis);
}

const MS_PER_DAY = 24 * 60 * 60 * 1000;

interface StagedVisit {
  idVisit: string;
  norm: string;
  time: number;
  order: number;
  /** Waktu pulang ter-parse; null bila kosong/tidak ter-parse/tidak diketahui. */
  keluar: number | null;
  /** true bila pemanggil memberi dischargeDatetime (null sekalipun = diketahui
   *  kosong) → syarat ketat masuk-setelah-pulang wajib, fallback lama mati. */
  keluarKnown: boolean;
}

/**
 * Kembalikan idVisit unik untuk kunjungan yang merupakan READMISI dari
 * kunjungan BERBEDA (idVisit lain) pada norm yang sama:
 *
 * - Bila data baris lengkap (jenis + tanggal keluar diketahui — jalur list
 *   M-KLAIM): HANYA rawat inap yang dihitung, dan syaratnya persis server —
 *   masuk SETELAH pulang kunjungan sebelumnya, jeda <= windowDays. Kunjungan
 *   rawat jalan (kontrol berulang) dan kunjungan yang masuk sebelum/saat
 *   kunjungan sebelumnya pulang TIDAK pernah jadi hint. Inilah perbaikan bug
 *   "READMISI? muncul padahal user hanya menandai TELAAH": dulu hint
 *   masuk-ke-masuk untuk semua jenis sehingga kontrol RJ seminggu sekali pun
 *   terdeteksi readmisi.
 * - Bila jenis/waktu pulang tidak diketahui (pemanggil lama): fallback
 *   masuk-ke-masuk <= windowDays seperti sebelumnya.
 *
 * Kunjungan pertama per norm tidak pernah masuk hasil.
 * - Grup per norm (trim; lewati yang kosong).
 * - Dedupe per idVisit, pertahankan kemunculan valid pertama.
 * - Tanggal: ISO ('2026-01-05T...'), 'YYYY-MM-DD HH:mm:ss', 'DD/MM/YYYY HH:mm';
 *   bila tidak ter-parse, kunjungan dilewati.
 * - Urutkan per norm menaik berdasarkan waktu masuk.
 */
export function readmisiHintIds(visits: VisitHintInput[], windowDays = 30): string[] {
  if (!Array.isArray(visits)) return [];

  const seenIds = new Set<string>();
  const staged: StagedVisit[] = [];

  for (let order = 0; order < visits.length; order++) {
    const visit = visits[order];
    if (visit === null || visit === undefined) continue;

    const normRaw = visit.norm;
    const norm = typeof normRaw === 'string' ? normRaw.trim() : '';
    if (!norm) continue;

    const time = parseVisitDatetime(visit.visitDatetime);
    if (time === null) continue;

    // Jenis diketahui & bukan rawat inap → kunjungan ini tidak bisa jadi
    // readmisi maupun pembandingnya (RJ kontrol berulang bukan readmisi).
    const jenis = typeof visit.jenisKunjungan === 'string' ? visit.jenisKunjungan.trim() : '';
    if (jenis && !isRawatInapJenis(jenis)) continue;

    const idVisit = typeof visit.idVisit === 'string' ? visit.idVisit : '';
    if (!idVisit) continue;
    if (seenIds.has(idVisit)) continue;
    seenIds.add(idVisit);

    const keluarKnown = visit.dischargeDatetime !== undefined;
    staged.push({
      idVisit,
      norm,
      time,
      order,
      keluar: keluarKnown ? parseVisitDatetime(visit.dischargeDatetime ?? null) : null,
      keluarKnown,
    });
  }

  const windowMs = windowDays * MS_PER_DAY;
  const byNorm = new Map<string, StagedVisit[]>();
  for (const s of staged) {
    const list = byNorm.get(s.norm);
    if (list) list.push(s);
    else byNorm.set(s.norm, [s]);
  }

  const included = new Set<string>();

  for (const list of byNorm.values()) {
    list.sort((a, b) => a.time - b.time || a.order - b.order);
    for (let j = 0; j < list.length; j++) {
      const cur = list[j];
      if (!cur) continue;
      for (let k = 0; k < j; k++) {
        const prev = list[k];
        if (!prev) continue;
        if (prev.idVisit === cur.idVisit) continue; // kunjungan BERBEDA
        if (prev.keluarKnown) {
          // Syarat ketat (server): masuk SETELAH pulang sebelumnya, jeda
          // <= windowDays. Keluar diketahui kosong → pasangan ini tidak valid.
          if (
            prev.keluar !== null &&
            cur.time > prev.keluar &&
            cur.time - prev.keluar <= windowMs
          ) {
            included.add(cur.idVisit);
            break;
          }
        } else if (cur.time - prev.time <= windowMs) {
          // Fallback lama (waktu pulang tak diketahui): masuk-ke-masuk.
          included.add(cur.idVisit);
          break;
        }
      }
    }
  }

  return staged.filter((s) => included.has(s.idVisit)).map((s) => s.idVisit);
}

/* ── Parsing tanggal kunjungan ── */

/**
 * Parse visitDatetime:
 * - ISO ('2026-01-05T...'), termasuk suffix zona waktu / ms
 * - 'YYYY-MM-DD HH:mm[:ss]'
 * - 'DD/MM/YYYY HH:mm'
 * - 'DD-MM-YYYY [HH:mm[:ss]]' (kolom tanggal M-KLAIM mentah)
 * Kembalikan epoch ms atau null bila tidak ter-parse / tanggal invalid.
 */
function parseVisitDatetime(value: string | null | undefined): number | null {
  if (typeof value !== 'string') return null;
  const s = value.trim();
  if (!s) return null;

  /* DD/MM/YYYY HH:mm */
  let match = /^(\d{2})\/(\d{2})\/(\d{4}) (\d{2}):(\d{2})$/.exec(s);
  if (match) {
    const day = Number(match[1]);
    const month = Number(match[2]);
    const year = Number(match[3]);
    const hour = Number(match[4]);
    const minute = Number(match[5]);
    return buildLocalTimestamp(year, month, day, hour, minute, 0);
  }

  /* DD-MM-YYYY [HH:mm[:ss]] — format kolom Tanggal Kunjungan/Keluar M-KLAIM
   * mentah (sebelum normalizeVisitDatetime bila pemanggil memberi nilai kolom
   * apa adanya). */
  match = /^(\d{2})-(\d{2})-(\d{4})(?: (\d{2}):(\d{2})(?::(\d{2}))?)?$/.exec(s);
  if (match) {
    const day = Number(match[1]);
    const month = Number(match[2]);
    const year = Number(match[3]);
    const hour = match[4] !== undefined ? Number(match[4]) : 0;
    const minute = match[5] !== undefined ? Number(match[5]) : 0;
    const second = match[6] !== undefined ? Number(match[6]) : 0;
    return buildLocalTimestamp(year, month, day, hour, minute, second);
  }

  /* YYYY-MM-DD HH:mm[:ss] */
  match = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})(?::(\d{2}))?$/.exec(s);
  if (match) {
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const hour = Number(match[4]);
    const minute = Number(match[5]);
    const second = match[6] !== undefined ? Number(match[6]) : 0;
    return buildLocalTimestamp(year, month, day, hour, minute, second);
  }

  /* ISO (Date.parse); verifikasi kalender agar tanggal invalid ditolak. */
  const isoDate = /^(\d{4})-(\d{2})-(\d{2})T/.exec(s);
  if (isoDate) {
    const year = Number(isoDate[1]);
    const month = Number(isoDate[2]);
    const day = Number(isoDate[3]);
    if (!isValidCalendarDate(year, month, day)) return null;
    const t = Date.parse(s);
    return Number.isNaN(t) ? null : t;
  }

  return null;
}

/** Bangun timestamp lokal; verifikasi komponen agar tanggal invalid ditolak. */
function buildLocalTimestamp(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  second: number,
): number | null {
  if (!isValidCalendarDate(year, month, day)) return null;
  if (!isValidTimeOfDay(hour, minute, second)) return null;

  const d = new Date(2000, 0, 1, 12, 0, 0, 0);
  d.setFullYear(year, month - 1, day);
  d.setHours(hour, minute, second, 0);
  return d.getTime();
}

function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return false;
  if (month < 1 || month > 12 || day < 1) return false;
  return day <= daysInMonth(year, month);
}

function isValidTimeOfDay(hour: number, minute: number, second: number): boolean {
  return (
    Number.isInteger(hour) &&
    Number.isInteger(minute) &&
    Number.isInteger(second) &&
    hour >= 0 &&
    hour < 24 &&
    minute >= 0 &&
    minute < 60 &&
    second >= 0 &&
    second < 60
  );
}

function daysInMonth(year: number, month: number): number {
  if (month === 2 && isLeapYear(year)) return 29;
  const days = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  const base = days[month - 1];
  return base === undefined ? 0 : base;
}

function isLeapYear(year: number): boolean {
  return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
}
