/**
 * casemixApi — klien HTTP terpusat extension → DB pusat Reports SIMRS.
 *
 * Melayani 3 fitur casemix M-KLAIM: penanda Pre-op, revisi klaim BPJS,
 * dan read-back log resume ranap/rajal. Tanpa auth (mengikuti pola
 * /api/queue/*): GET publik dibatasi batch / per-kunjungan.
 *
 * Catatan arsitektur:
 * - localStorage tetap ditulis dulu (UI responsif + offline buffer),
 *   lalu POST fire-and-forget ke pusat; baca memakai read-through
 *   (pusat menang). Gagal jaringan = diam, fallback lokal.
 * - Semua fungsi jaringan menerima `fetcher` agar bisa di-unit-test.
 */

// Sengaja HTTP (keputusan tim): server Reports pusat belum melayani
// HTTPS — migrasi ke https:// saat server sudah siap (belum terjadwal).
// Asumsi sementara: trafik berjalan di jaringan RS / ke host dev yang sama.
export const CASEMIX_BASE_FALLBACK = 'http://dev.rsudkotajambi.id/rs';
const BASE_OVERRIDE_KEY = 'ext-farmasi-app-base';
const BATCH_MAX = 500;
/** Batas tiap request pusat — sinyal lambat tak menggantung UI selamanya. */
export const CENTRAL_TIMEOUT_MS = 25000;

/** Host yang diizinkan sebagai DB pusat Reports (allowlist anti
 *  pembelokan trafik via localStorage oleh skrip asing di origin
 *  halaman — key override bisa ditulis JS apapun di origin itu).
 *  Nilai di luar daftar → diabaikan, pakai fallback. Cakupan allowlist
 *  ini HANYA jalur casemix/resume (resolveCasemixBase); pembaca
 *  farmasi (farmasiQueueSync, resepAsliPrint) TIDAK diubah agar alur
 *  farmasi yang sudah berjalan + tes lintas env tidak terganggu. */
// 192.168.8.4 = host MORBIS LAN RS (sudah dipercaya di PROXY_ALLOWED_HOSTS &
// manifest host_permissions) agar override base ke server internal tidak
// diabaikan saat PC RS memakainya.
const CASEMIX_ALLOWED_HOSTS = [
  'dev.rsudkotajambi.id',
  '.ddev.site',
  '103.147.236.138',
  '192.168.8.4',
  'localhost',
  '127.0.0.1',
];
const CASEMIX_ALLOWED_SUFFIX = '.rsudkotajambi.id';

/* ── Kill switch PHI (keamanan client-side) ──
 *
 * SEMUA endpoint yang membawa data kesehatan pasien (pre-op, revisi BPJS,
 * resume-history) HANYA boleh berjalan lewat https:.
 * ECET: host terdaftar di CASEMIX_ALLOWED_HOSTS (dev/localhost) BISA pakai HTTP.
 * Hal ini memungkinkan pengembangan & testing tanpa HTTPS sementara.
 * Atur false HANYA bila tim menerima risiko plaintext (tidak disarankan). */
export const CASEMIX_HTTPS_REQUIRED = true;

/** Host yang BISA pakai HTTP (dev/localhost) — aman di jaringan RS. */
export const CASEMIX_HTTP_ALLOWED_HOSTS = [
  'dev.rsudkotajambi.id',
  '103.147.236.138',
  '192.168.8.4',
  'localhost',
  '127.0.0.1',
];

/** Pesan ramah yang dipakai saat transport non-HTTPS memblokir panggilan PHI. */
export const CASEMIX_HTTPS_LOCK_REASON =
  'Fitur nonaktif: server Reports menggunakan HTTP (belum mendukung HTTPS)';

/**
 * Gerbang tunggal kill-switch: kembalikan alasan blokir bila base efektif
 * masih http: DAN host BUKAN di daftar HTTP-allowed.
 * null = aman (https: ATAU http: ke host dev/localhost).
 * Satu-satunya jalur keluar-masuk endpoint PHI di modul ini adalah
 * getJson/postFireForget — keduanya memanggil gerbang ini sebelum fetch —
 * plus pemanggil eksternal (resumeHistory.postToReports) yang ikut pakai.
 * Allowlist host tidak diubah: tetap dipakai resolution (resolveCasemixBase),
 * di sini kita hanya menegakkan protokol transport.
 */
export function casemixTransportBlockReason(baseUrl?: string): string | null {
  if (!CASEMIX_HTTPS_REQUIRED) return null;
  try {
    const u = new URL(baseUrl ?? resolveCasemixBase());
    if (u.protocol === 'https:') return null;
    // HTTP diizinkan untuk host dev/localhost (jaringan RS internal)
    const h = u.hostname.toLowerCase();
    if (CASEMIX_HTTP_ALLOWED_HOSTS.includes(h)) return null;
    return CASEMIX_HTTPS_LOCK_REASON;
  } catch {
    return CASEMIX_HTTPS_LOCK_REASON;
  }
}

export function isAllowedCasemixBase(url: string): boolean {
  try {
    const u = new URL(url);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return false;
    const h = u.hostname.toLowerCase();
    if (CASEMIX_ALLOWED_HOSTS.includes(h)) return true;
    // Subdomain milik RS sendiri aman (butuh kontrol DNS): prod/dev baru
    // di bawah rsudkotajambi.id otomatis lolos tanpa ubah kode.
    return h.endsWith(CASEMIX_ALLOWED_SUFFIX);
  } catch {
    return false;
  }
}

export function resolveCasemixBase(): string {
  try {
    const ov = localStorage.getItem(BASE_OVERRIDE_KEY);
    if (ov && isAllowedCasemixBase(ov)) {
      const clean = ov.replace(/\/+$/, '');
      mirrorBaseOverride(clean);
      return clean;
    }
  } catch {
    /* ignore */
  }
  return CASEMIX_BASE_FALLBACK;
}

/**
 * Cermin override base ke chrome.storage.local. Service worker TIDAK punya
 * localStorage halaman, jadi tanpa cermin ini antrean mark bisa terkirim ke
 * server fallback yang salah saat PC memakai base override.
 */
function mirrorBaseOverride(value: string): void {
  try {
    const local = globalThis.chrome?.storage?.local;
    if (local) void local.set({ [BASE_OVERRIDE_KEY]: value });
  } catch {
    /* bukan konteks extension — abaikan */
  }
}

/**
 * Base efektif untuk service worker (tanpa localStorage). Prioritas: cermin
 * override di chrome.storage.local (bila masih di allowlist) → fallback.
 */
export async function resolveCasemixBaseForBackground(): Promise<string> {
  try {
    const local = globalThis.chrome?.storage?.local;
    if (local) {
      const raw = (await local.get(BASE_OVERRIDE_KEY)) as Record<string, unknown>;
      const ov = raw?.[BASE_OVERRIDE_KEY];
      if (typeof ov === 'string' && isAllowedCasemixBase(ov)) return ov.replace(/\/+$/, '');
    }
  } catch {
    /* abaikan — pakai fallback */
  }
  return CASEMIX_BASE_FALLBACK;
}

/* ── Base override yang mati (split-brain antar-PC) ──
 *
 * Key override dipakai lintas env/tes dan ditulis per-PC. Bila isinya
 * menunjuk base yang tak lagi melayani API (salah path tanpa /rs, host
 * pindah, dsb), PC itu putus DUA arah secara diam-diam: tandanya tak
 * pernah sampai ke pusat DAN tanda PC lain tak pernah terbaca — persis
 * laporan "tandai di PC A, tidak ada di PC B".
 *
 * Strateginya: jalur cepat tetap sinkron (tanpa request tambahan bila
 * sehat); hanya saat request GAGAL total (jaringan/timeout) atau 404
 * (ciri base salah path) dan override terpasang, fallback di-health-check
 * sekali — hidup → di-pin untuk sesi ini + coba ulang sekali. Server yang
 * menjawab jujur (mis. 500) TIDAK memicu fallback: itu bukan base rusak.
 */

/** Override yang dinormalisasi, atau null bila tak ada / sama dengan fallback. */
function readOverrideBase(): string | null {
  try {
    const ov = localStorage.getItem(BASE_OVERRIDE_KEY);
    if (ov && isAllowedCasemixBase(ov)) {
      const b = ov.replace(/\/+$/, '');
      return b === CASEMIX_BASE_FALLBACK ? null : b;
    }
  } catch {
    /* ignore */
  }
  return null;
}

/** Base efektif sesi ini (pin fallback bila override terbukti mati). */
export function effectiveCasemixBase(): string {
  if (pinnedFallbackBase) return CASEMIX_BASE_FALLBACK;
  return resolveCasemixBase();
}

let pinnedFallbackBase = false;

/** Reset pin sesi (dipakai unit test; production tidak perlu memanggil). */
export function resetCasemixBasePin(): void {
  pinnedFallbackBase = false;
}

/** Health-check murah: endpoint list tanpa id → `{ok:true}` bila base hidup. */
export async function isCasemixBaseAlive(
  base: string,
  fetcher: typeof fetch = fetch,
  timeoutMs = 8000,
): Promise<boolean> {
  if (casemixTransportBlockReason(base)) return false;
  try {
    const ctrl = new AbortController();
    const t = globalThis.setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await fetcher(base + '/api/casemix/pre-op/list?ids=', {
        cache: 'no-store',
        credentials: 'omit',
        headers: { Accept: 'application/json' },
        signal: ctrl.signal,
      });
      if (!res.ok) return false;
      const j = (await res.json()) as { ok?: boolean };
      return j?.ok === true;
    } finally {
      globalThis.clearTimeout(t);
    }
  } catch {
    return false;
  }
}

/**
 * Pastikan base bisa dipakai sebelum membuka tab laporan: tanpa override
 * → fallback langsung TANPA request (jalur cepat, tab terbuka seketika);
 * override terpasang → health-check dulu, mati → pin + pakai fallback.
 */
export async function ensureCasemixBase(fetcher: typeof fetch = fetch): Promise<string> {
  if (pinnedFallbackBase) return CASEMIX_BASE_FALLBACK;
  const ov = readOverrideBase();
  if (!ov) return CASEMIX_BASE_FALLBACK;
  if (await isCasemixBaseAlive(ov, fetcher)) return ov;
  if (await isCasemixBaseAlive(CASEMIX_BASE_FALLBACK, fetcher)) {
    pinnedFallbackBase = true;
    console.warn('[casemixApi] base override tak terjangkau, pakai fallback sesi ini:', ov);
    return CASEMIX_BASE_FALLBACK;
  }
  return ov; // semua mati — perilaku lama (coba + gagal diam)
}

/**
 * Satu request ke pusat dengan fallback-otomatis: coba base efektif;
 * hanya bila GAGAL TOTAL (jaringan/timeout) atau 404 (ciri base salah
 * path) dan override terpasang, health-check fallback sekali — hidup →
 * pin sesi ini + coba ulang sekali. Mengembalikan null bila tak ada
 * respons yang bisa dipakai (pemanggil memperlakukannya seperti dulu).
 */
export async function requestCentral(
  path: string,
  init: RequestInit,
  fetcher: typeof fetch = fetch,
): Promise<Response | null> {
  // Service worker TIDAK punya localStorage halaman: override base per-PC
  // dibaca dari cermin chrome.storage.local (resolveCasemixBaseForBackground).
  // Sebelumnya fungsi itu tidak pernah dipanggil, sehingga antrean mark dari
  // SW selalu memakai base fallback dan mark PC ber-override tidak pernah
  // sampai ke server yang benar (hanya lokal yang terlihat).
  const hasPageStorage = ((): boolean => {
    try {
      return typeof localStorage !== 'undefined';
    } catch {
      return false;
    }
  })();
  const first = hasPageStorage
    ? effectiveCasemixBase()
    : pinnedFallbackBase
      ? CASEMIX_BASE_FALLBACK
      : await resolveCasemixBaseForBackground();
  const locked = casemixTransportBlockReason(first);
  if (locked) {
    console.warn('[casemixApi]', locked, '— request dilewati:', path);
    return null;
  }
  let res: Response;
  try {
    res = await fetchTimeout(first + path, init, fetcher);
  } catch {
    res = null as unknown as Response;
  }
  if (res && res.ok) return res;
  const looksBroken = !res || res.status === 404;
  if (!looksBroken) return res; // server menjawab jujur (500/dll) — jangan tutupi
  const ov = readOverrideBase();
  // Tanpa override eksplisit: coba kandidat fallback RS lain yang dikenal
  // (sinkron dengan fallback farmasiQueueSync) sebelum menyerah.
  if (!ov && !pinnedFallbackBase) {
    for (const alt of ['http://103.147.236.138/rs', CASEMIX_BASE_FALLBACK]) {
      if (alt === first) continue;
      if (casemixTransportBlockReason(alt)) continue;
      if (!(await isCasemixBaseAlive(alt, fetcher))) continue;
      try {
        const { signal: _droppedAlt, ...retryInitAlt } = init;
        void _droppedAlt;
        return await fetchTimeout(alt + path, retryInitAlt, fetcher);
      } catch {
        /* coba kandidat berikutnya */
      }
    }
    return res ?? null;
  }
  if (!ov || pinnedFallbackBase) return res ?? null;
  if (casemixTransportBlockReason(CASEMIX_BASE_FALLBACK)) return res ?? null;
  if (!(await isCasemixBaseAlive(CASEMIX_BASE_FALLBACK, fetcher))) return res ?? null;
  pinnedFallbackBase = true;
  console.warn('[casemixApi] base override tak terjangkau, pakai fallback sesi ini:', ov);
  try {
    // Signal percobaan pertama bisa sudah diaborsi (timeout) — jangan
    // bawa ke percobaan ulang; fetchTimeout memasang timeout sendiri.
    const { signal: _dropped, ...retryInit } = init;
    void _dropped;
    return await fetchTimeout(CASEMIX_BASE_FALLBACK + path, retryInit, fetcher);
  } catch {
    return null;
  }
}

/** URL sintesis suara server RS (GET /api/tts) — pengganti Cloudflare
 *  Worker/Google langsung: extension hanya menghubungi server RS sendiri
 *  (first-party, ikut allowlist + fallback yang sama). */
export function buildTtsUrl(text: string, lang: string = 'id'): string {
  return (
    resolveCasemixBase() +
    '/api/tts?text=' +
    encodeURIComponent(text) +
    '&lang=' +
    encodeURIComponent(lang)
  );
}

/** Buang nama pasien dari teks TTS sebelum dikirim ke server — teks TTS
 *  dikirim sebagai query-string URL (GET /api/tts) yang tercatat di log
 *  server; nama pasien (PHI) tidak boleh lewat. Teks produksi display
 *  farmasi: "Antrian resep obat, atas nama <NAMA>. Silakan ke loket
 *  farmasi." → disederhanakan ke sapaan generik. Dipakai background
 *  (TTS_LOCAL) dan farmasiBridge (forward ke SW). */
export function sanitizeTtsText(text: string): string {
  const t = String(text ?? '').trim();
  if (!t) return t;
  // Template display farmasi (antrianFarmasiDisplay.announce): klausul nama
  // satu-satunya sumber PHI → sapaan generik (producer memang tidak menyebut
  // nomor antrian di teks, lihat komentar announce()).
  if (/^antrian\s+resep\s+obat/i.test(t) && /atas\s+nama/i.test(t)) {
    return 'Antrian resep obat. Silakan ke loket farmasi.';
  }
  // Fallback umum: buang klausul "atas nama <...>" sampai akhir kalimat
  // (mis. "Nomor antrian A-001, ke loket ..., atas nama <nama>.").
  return t
    .replace(/[,;]?\s*atas\s+nama\s+[^.!?]*[.!?]?\s*/gi, '')
    .replace(/,\s*,/g, ',')
    .replace(/\s{2,}/g, ' ')
    .replace(/[,\s]+([.!?])/g, '$1')
    .trim();
}

/** Potong daftar id menjadi unik, bersih, maks 500 (batas API). */
export function normalizeIds(ids: Array<string | number>): string[] {
  return [...new Set(ids.map((s) => String(s).trim()).filter(Boolean))].slice(0, BATCH_MAX);
}

async function fetchTimeout(
  url: string,
  init: RequestInit,
  fetcher: typeof fetch = fetch,
): Promise<Response> {
  const ctrl = new AbortController();
  const t = globalThis.setTimeout(() => ctrl.abort(), CENTRAL_TIMEOUT_MS);
  try {
    return await fetcher(url, { ...init, signal: ctrl.signal });
  } finally {
    globalThis.clearTimeout(t);
  }
}

export async function getJson<T>(path: string, fetcher: typeof fetch = fetch): Promise<T | null> {
  try {
    const res = await requestCentral(
      path,
      { cache: 'no-store', credentials: 'omit', headers: { Accept: 'application/json' } },
      fetcher,
    );
    if (!res || !res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null; // offline / timeout / abort — pemanggil fallback ke lokal
  }
}

export function postFireForget(
  path: string,
  payload: Record<string, unknown>,
  fetcher: typeof fetch = fetch,
): Promise<void> {
  const ctrl = new AbortController();
  const t = globalThis.setTimeout(() => ctrl.abort(), CENTRAL_TIMEOUT_MS);
  return requestCentral(
    path,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(payload),
      keepalive: true,
      credentials: 'omit',
      signal: ctrl.signal,
    },
    fetcher,
  )
    .then(() => {
      /* terkirim (atau gagal diam — data lokal tetap aman, backfill mencoba lagi) */
    })
    .catch(() => {
      /* pusat tak terjangkau — data lokal tetap aman, antrean migrasi mengunggah nanti */
    })
    .finally(() => globalThis.clearTimeout(t));
}

/**
 * POST yang mengembalikan status HTTP (bukan fire-and-forget). Dipakai
 * antrean mark durable: 2xx = ACK, 400/422 = ditolak permanen, null/
 * lainnya = coba lagi nanti. Tidak pernah "menelan" kegagalan.
 */
export async function postCentralStatus(
  path: string,
  payload: Record<string, unknown>,
  fetcher: typeof fetch = fetch,
): Promise<number | null> {
  if (casemixTransportBlockReason()) return null;
  try {
    const res = await requestCentral(
      path,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(payload),
        keepalive: true,
        credentials: 'omit',
      },
      fetcher,
    );
    return res ? res.status : null;
  } catch {
    return null; // offline/timeout — antrean mencoba lagi
  }
}

/* ── Pre-op ── */

export interface CentralPreOpMark {
  norm?: string | null;
  nama?: string | null;
  no_reg?: string | null;
  user?: string | null;
  marked_at?: string | null;
  /** Waktu kunjungan asli (server W-7.22+; undefined di server lama). */
  visit_datetime?: string | null;
  /** Unit/poli (server W-7.23+; undefined di server lama). */
  poli?: string | null;
}

export function togglePreOpCentral(
  idVisit: string,
  marked: boolean,
  info: {
    norm?: string;
    nama?: string;
    noReg?: string;
    user?: string;
    visitDatetime?: string;
    poli?: string;
  } = {},
  fetcher: typeof fetch = fetch,
): Promise<void> {
  if (!idVisit) return Promise.resolve();
  return postFireForget(
    '/api/casemix/pre-op/toggle',
    {
      id_visit: idVisit,
      marked,
      // Identitas pasien SELALU dikirim bila diketahui (norm/nama/no_reg/
      // visit_datetime/poli): halaman laporan Reports menampilkannya
      // sebagai kolom, dan server hanya menimpa field yang non-null —
      // kiriman sebagian/gagal TIDAK menghapus data baik yang sudah ada.
      norm: info.norm ?? null,
      nama: info.nama ?? null,
      no_reg: info.noReg ?? null,
      user: info.user ?? null,
      visit_datetime: info.visitDatetime ?? null,
      poli: info.poli ?? null,
    },
    fetcher,
  );
}

export async function fetchPreOpBatch(
  ids: Array<string | number>,
  fetcher: typeof fetch = fetch,
): Promise<Record<string, CentralPreOpMark> | null> {
  const list = normalizeIds(ids);
  if (!list.length) return {};
  const j = await getJson<{ ok?: boolean; marks?: Record<string, CentralPreOpMark> }>(
    '/api/casemix/pre-op/list?ids=' + encodeURIComponent(list.join(',')),
    fetcher,
  );
  if (j === null) return null; // jaringan gagal — bedakan dari "konfirmasi kosong"
  if (!j.ok || !j.marks) return {};
  return j.marks;
}

/**
 * Semua tanda Pre-op rentang N hari terakhir (discovery untuk pull:
 * menemukan tanda PC lain TANPA harus tahu id-nya dulu). Peta
 * id_visit → mark, bentuk sama dengan fetchPreOpBatch.
 */
export async function fetchPreOpRecent(
  daysBack = 30,
  fetcher: typeof fetch = fetch,
): Promise<Record<string, CentralPreOpMark> | null> {
  const end = new Date();
  const start = new Date(end.getTime() - Math.max(1, daysBack) * 24 * 60 * 60 * 1000);
  const fmt = (d: Date): string =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const j = await getJson<{
    ok?: boolean;
    data?: Array<CentralPreOpMark & { id_visit?: string }>;
  }>(
    '/api/casemix/pre-op/export?tanggalAwal=' +
      encodeURIComponent(fmt(start)) +
      '&tanggalAkhir=' +
      encodeURIComponent(fmt(end)),
    fetcher,
  );
  if (j === null) return null;
  if (!j.ok || !Array.isArray(j.data)) return {};
  const out: Record<string, CentralPreOpMark> = {};
  for (const r of j.data) {
    const id = String(r?.id_visit ?? '').trim();
    if (id) out[id] = r;
  }
  return out;
}

/* ── Revisi BPJS ── */

export interface CentralRevision {
  id?: number;
  poli?: string | null;
  id_poli?: string | null;
  keterangan?: string | null;
  status?: string | null;
  user?: string | null;
  submitted_at?: string | null;
}

export function postRevisionCentral(
  rev: {
    idVisit: string;
    poli?: string;
    idPoli?: string;
    keterangan: string;
    status?: string;
    user?: string;
    submittedAt?: number;
  },
  fetcher: typeof fetch = fetch,
): Promise<void> {
  if (!rev.idVisit || !rev.keterangan) return Promise.resolve();
  return postFireForget(
    '/api/casemix/revisions',
    {
      id_visit: rev.idVisit,
      poli: rev.poli ?? null,
      id_poli: rev.idPoli ?? null,
      keterangan: rev.keterangan,
      status: rev.status ?? 'saved',
      user: rev.user ?? null,
      submitted_at: rev.submittedAt
        ? new Date(rev.submittedAt).toISOString()
        : new Date().toISOString(),
    },
    fetcher,
  );
}

export async function fetchRevisionsBatch(
  ids: Array<string | number>,
  fetcher: typeof fetch = fetch,
): Promise<Record<string, CentralRevision[]> | null> {
  const list = normalizeIds(ids);
  if (!list.length) return {};
  const j = await getJson<{ ok?: boolean; revisions?: Record<string, CentralRevision[]> }>(
    '/api/casemix/revisions/list?ids=' + encodeURIComponent(list.join(',')),
    fetcher,
  );
  if (j === null) return null; // jaringan gagal — bedakan dari "konfirmasi kosong"
  if (!j.ok || !j.revisions) return {};
  return j.revisions;
}

/* ── Resume history (read-back per kunjungan; tulis tetap di resumeHistory.ts) ── */

export interface CentralResumeEntry {
  id?: number;
  client_id?: string | null;
  id_visit?: string;
  id_resume?: string;
  aksi?: string;
  tipe?: string;
  user?: string;
  waktu?: string;
  before?: Record<string, unknown>;
  after?: Record<string, unknown>;
  changed?: string[];
  n_changed?: number;
}

export async function fetchResumeCentral(
  idVisit: string,
  tipe?: 'ranap' | 'rajal',
  fetcher: typeof fetch = fetch,
): Promise<CentralResumeEntry[]> {
  if (!idVisit) return [];
  const q =
    '/api/reports/resume-history?id_visit=' +
    encodeURIComponent(idVisit) +
    (tipe ? '&tipe=' + tipe : '');
  const j = await getJson<{ ok?: boolean; data?: CentralResumeEntry[] }>(q, fetcher);
  if (!j?.ok || !Array.isArray(j.data)) return [];
  return j.data;
}

/* ── Monitoring keselarasan RME – SATUSEHAT – E-Klaim ── */

export interface SatusehatMonitorComponent {
  name: string;
  subtitle?: string;
  status: 'sesuai' | 'tidak_sesuai' | 'belum_tersedia';
  rme?: { value?: string; detail?: string };
  satusehat?: { value?: string; detail?: string; updated_at?: string | null };
  eklaim?: { value?: string; detail?: string };
  note?: string;
}

export interface SatusehatMonitorPayload {
  ok: boolean;
  id_visit: string;
  sep?: string | null;
  norm?: string | null;
  generated_at?: string;
  summary?: {
    overall: 'sesuai' | 'belum_sesuai' | 'belum_lengkap';
    matched: number;
    mismatch: number;
    unknown: number;
    total: number;
    ready_for_claim: boolean;
  };
  sources?: {
    rme?: {
      available?: boolean;
      label?: string;
      last_at?: string | null;
      note?: string;
      diagnosis_count?: number;
      resume_available?: boolean;
    };
    satusehat?: { available?: boolean; label?: string; last_at?: string | null };
    eklaim?: {
      available?: boolean;
      label?: string;
      last_at?: string | null;
      keterangan?: string;
      user?: string;
    };
  };
  components?: SatusehatMonitorComponent[];
  logs?: Array<{ at?: string | null; title?: string; detail?: string; status?: string }>;
}

export async function fetchSatusehatMonitoring(
  args: { id_visit: string; sep?: string; norm?: string },
  fetcher: typeof fetch = fetch,
): Promise<SatusehatMonitorPayload | null> {
  const id = String(args.id_visit || '').trim();
  if (!id) return null;
  const params = new URLSearchParams({ id_visit: id });
  if (args.sep) params.set('sep', String(args.sep).trim());
  if (args.norm) params.set('norm', String(args.norm).trim());
  return getJson<SatusehatMonitorPayload>(
    '/api/casemix/satusehat-monitoring?' + params.toString(),
    fetcher,
  );
}

/* ── Klaim dossier (bridge Oracle -> JSON kanonik) ── */

export interface KlaimDossierSection {
  code: string;
  title: string;
  source_type: 'oracle' | 'file' | 'mixed' | 'unknown' | string;
  mapped: boolean;
  available: boolean;
  data: Record<string, unknown>;
}

export interface KlaimDossierPayload {
  ok: boolean;
  code?: string;
  message?: string;
  id_visit?: string;
  generated_at?: string;
  verification?: {
    eligible_for_snapshot?: boolean;
    flag_verif_casemix?: string | null;
    user_verif_casemix?: string | number | null;
    checked_at?: string;
  };
  meta?: Record<string, unknown>;
  sections?: KlaimDossierSection[];
}

export interface KlaimDossierSnapshotMeta {
  id: number;
  id_visit: string;
  version: number;
  request_id?: string | null;
  snapshot_hash?: string;
  verification_flag?: string | null;
  verification_user?: string | null;
  status?: string;
  created_by?: string | null;
  meta?: Record<string, unknown> | null;
  created_at?: string | null;
}

export interface KlaimDossierSnapshotResponse {
  ok: boolean;
  deduped?: boolean;
  code?: string;
  message?: string;
  snapshot?: KlaimDossierSnapshotMeta;
  verification?: Record<string, unknown>;
}

export async function postJsonCentral<T>(
  path: string,
  payload: Record<string, unknown>,
  fetcher: typeof fetch = fetch,
): Promise<{ status: number | null; json: T | null }> {
  if (casemixTransportBlockReason()) return { status: null, json: null };
  try {
    const res = await requestCentral(
      path,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(payload),
        keepalive: true,
        credentials: 'omit',
      },
      fetcher,
    );
    if (!res) return { status: null, json: null };
    const json = (await res.json().catch(() => null)) as T | null;
    return { status: res.status, json };
  } catch {
    return { status: null, json: null };
  }
}

export async function fetchKlaimDossier(
  idVisit: string,
  fetcher: typeof fetch = fetch,
): Promise<KlaimDossierPayload | null> {
  const id = String(idVisit || '').trim();
  if (!id) return null;
  return getJson<KlaimDossierPayload>(
    '/api/casemix/klaim-dossier?id_visit=' + encodeURIComponent(id),
    fetcher,
  );
}

export async function createKlaimDossierSnapshot(
  args: { id_visit: string; request_id?: string; created_by?: string },
  fetcher: typeof fetch = fetch,
): Promise<KlaimDossierSnapshotResponse | null> {
  const id = String(args.id_visit || '').trim();
  if (!id) return null;
  const { json } = await postJsonCentral<KlaimDossierSnapshotResponse>(
    '/api/casemix/klaim-dossier/snapshot',
    {
      id_visit: id,
      ...(args.request_id ? { request_id: args.request_id } : {}),
      ...(args.created_by ? { created_by: args.created_by } : {}),
    },
    fetcher,
  );
  return json;
}

export async function fetchKlaimDossierSnapshots(
  idVisit: string,
  fetcher: typeof fetch = fetch,
): Promise<{ ok: boolean; data?: KlaimDossierSnapshotMeta[] } | null> {
  const id = String(idVisit || '').trim();
  if (!id) return null;
  return getJson<{ ok: boolean; data?: KlaimDossierSnapshotMeta[] }>(
    '/api/casemix/klaim-dossier/snapshots?id_visit=' + encodeURIComponent(id),
    fetcher,
  );
}
