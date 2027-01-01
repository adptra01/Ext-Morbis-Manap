import { MessageTypes } from './shared/messaging';
import type { ExtensionConfig, CustomUrl } from './shared/types';
import type { MessagePayload } from './types.js';
import { createLogger } from './shared/logger';
import { buildTtsUrl, sanitizeTtsText } from './features/shared/casemixApi.js';
import { saveDossier } from './features/shared/printDossier.js';
import { flushMarkOutbox } from './features/shared/markOutboxFlush.js';
import { runDailyJob, DAILY_LAST_KEY } from './features/shared/dailyJob.js';
import { nextNineAm, isDailyRunDue } from './features/shared/updateCheck.js';

const log = createLogger('Background');

// --- TTS cache (per-teks, TTL 12 jam, auto-hapus). Tujuan: panggilan ulang
// (recall / "Selanjutnya" untuk nomor yang sama) tidak perlu fetch ulang ke
// local service / server RS — balas langsung dari cache → latensi klik→suara
// turun drastis. Entri expired dihapus saat get (auto-hapus) + sweep berkala
// di alarm state-sync. MV3 SW bisa mati kapan saja → persist di storage.local.
const TTS_CACHE_TTL_MS = 12 * 60 * 60 * 1000; // 12 jam
const TTS_CACHE_PREFIX = 'ttsCache:';
const TTS_CACHE_MAX_ENTRIES = 60; // ~25KB/audio → ~1.5MB, jauh di bawah quota 10MB

interface TtsCacheEntry {
  mime: string;
  data: number[];
  ts: number;
}

function ttsCacheKey(text: string): string {
  return TTS_CACHE_PREFIX + text;
}

async function ttsCacheGet(text: string): Promise<TtsCacheEntry | null> {
  try {
    const key = ttsCacheKey(text);
    const raw = await chrome.storage.local.get(key);
    const entry = raw[key] as TtsCacheEntry | undefined;
    if (!entry) return null;
    if (Date.now() - entry.ts > TTS_CACHE_TTL_MS) {
      await chrome.storage.local.remove(key); // expired → auto-hapus
      return null;
    }
    return entry;
  } catch {
    return null; // cache best-effort; gagal baca = miss
  }
}

async function ttsCacheSet(text: string, mime: string, data: number[]): Promise<void> {
  try {
    const entry: TtsCacheEntry = { mime, data, ts: Date.now() };
    await chrome.storage.local.set({ [ttsCacheKey(text)]: entry });
    // Batas jumlah entri: hapus yang paling tua bila melebihi quota.
    const all = await chrome.storage.local.get(null);
    const keys = Object.keys(all).filter((k) => k.startsWith(TTS_CACHE_PREFIX));
    if (keys.length > TTS_CACHE_MAX_ENTRIES) {
      const oldest = keys
        .map((k) => ({ k, ts: (all[k] as TtsCacheEntry).ts }))
        .sort((a, b) => a.ts - b.ts)
        .slice(0, keys.length - TTS_CACHE_MAX_ENTRIES);
      await chrome.storage.local.remove(oldest.map((o) => o.k));
    }
  } catch {
    /* best-effort */
  }
}

/** Hapus semua entri cache yang sudah lewat TTL (dipanggil tiap alarm). */
async function ttsCacheSweep(): Promise<void> {
  try {
    const all = await chrome.storage.local.get(null);
    const now = Date.now();
    const expired = Object.entries(all)
      .filter(
        ([k, v]) =>
          k.startsWith(TTS_CACHE_PREFIX) && now - (v as TtsCacheEntry).ts > TTS_CACHE_TTL_MS,
      )
      .map(([k]) => k);
    if (expired.length > 0) await chrome.storage.local.remove(expired);
  } catch {
    /* best-effort */
  }
}

/** Tracks the most recent page context reported by content scripts, keyed by tabId */
const tabContexts = new Map<number, { feature: string; data: Record<string, unknown> }>();

const STORAGE_KEY = 'extensionConfig';
const URLS_STORAGE_KEY = 'extensionCustomUrls';

const ROLES = {
  CASEMIX: 'casemix',
  KASIR: 'kasir',
  DOKTER: 'dokter',
  APOTEK: 'apotek',
  ADMIN: 'admin',
  LABOR: 'labor',
  PENDAFTARAN: 'pendaftaran',
  IGD: 'igd',
} as const;

const DEFAULT_CUSTOM_URLS: CustomUrl[] = [
  { id: 'default-1', url: 'http://192.168.8.4', enabled: true, isDefault: true },
  { id: 'default-2', url: 'http://103.147.236.140', enabled: true, isDefault: true },
];

// --- Allowlist host untuk PROXY_FETCH / QUEUE_API (guard SSRF) ---
// Service worker mem-fetch URL atas nama halaman/side panel; hanya host
// milik RS yang boleh: server Reports (suffix .rsudkotajambi.id +
// 103.147.236.138 — set sama dengan CASEMIX/FARMASI allowlist), host MORBIS
// asli (192.168.8.4, 103.147.236.140 — lihat DEFAULT_CUSTOM_URLS) dan
// localhost untuk dev. Di luar daftar → ditolak, tanpa fetch.
const PROXY_ALLOWED_HOSTS = [
  '192.168.8.4',
  '103.147.236.140',
  '103.147.236.138',
  'localhost',
  '127.0.0.1',
];
const PROXY_ALLOWED_SUFFIX = '.rsudkotajambi.id';

function isAllowedProxyUrl(raw: string): boolean {
  try {
    const u = new URL(raw);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return false;
    const h = u.hostname.toLowerCase();
    if (PROXY_ALLOWED_HOSTS.includes(h)) return true;
    return h.endsWith(PROXY_ALLOWED_SUFFIX);
  } catch {
    return false;
  }
}

const DEFAULT_CONFIG: ExtensionConfig = {
  extensionEnabled: true,
  currentRole: 'admin',
  features: {
    openDetailInNewTab: {
      enabled: true,
      name: 'Open Detail Mode',
      description: 'Pilih mode buka detail: tab baru / tab sama',
      allowedRoles: ['casemix'],
      mode: 'same-tab',
      modes: {
        'same-tab': 'Buka di Tab Sama (Default)',
        'new-tab': 'Buka di Tab Baru',
      },
    },
    shortcutButtons: {
      enabled: true,
      allowedRoles: ['casemix'],
      name: 'Shortcut Buttons',
      description: 'Tampilkan tombol shortcut ke pelaksanaan Rajal/Ranap',
    },
    filterPersistence: {
      enabled: true,
      allowedRoles: ['casemix', 'kasir', 'dokter', 'apotek'],
      name: 'Filter Persistence State',
      description: 'Simpan otomatis kolom pencarian agar tidak perlu diketik ulang',
    },
    scrollButtons: {
      enabled: true,
      allowedRoles: ['casemix'],
      name: 'Scroll Buttons (Top/Bottom)',
      description: 'Tombol scroll otomatis ke atas dan bawah halaman detail',
    },
    batchUpload: {
      enabled: false,
      allowedRoles: ['casemix'],
      name: 'Upload Dokumen Ulang',
      description: 'Upload batch dokumen via paste URL dengan metadata extraction otomatis',
    },
    batchDelete: {
      enabled: false,
      allowedRoles: ['casemix'],
      name: 'Batch Delete Dokumen',
      description: 'Hapus dokumen yang sudah diupload (safety measures)',
    },
    mKlaimBulkVerif: {
      enabled: true,
      allowedRoles: ['casemix', 'admin'],
      name: 'Bulk Verif / Batal Verif',
      description: 'Pilih banyak klaim lalu Verif atau Batal Verif sekaligus (halaman M-Klaim)',
    },
    mKlaimPrint: {
      enabled: true,
      allowedRoles: ['casemix', 'admin'],
      name: 'Cetak Rapi M-KLAIM',
      description:
        'Modul cetak terpisah untuk merapikan dan mencetak section M-KLAIM detail ke format A4 profesional',
    },
    fetchWatchdog: {
      enabled: true,
      allowedRoles: ['casemix', 'kasir', 'dokter', 'apotek', 'admin', 'labor', 'pendaftaran'],
      name: 'Fetch Watchdog (anti-hang)',
      description:
        'Batalkan request menggantung + tutup modal loading macet (infrastruktur, aman dimatikan)',
    },
    fontInterGlobal: {
      enabled: true,
      allowedRoles: ['casemix', 'kasir', 'dokter', 'apotek', 'admin', 'labor', 'pendaftaran'],
      name: 'Font Global Inter',
      description:
        'Font Inter global + klik logo ke / + label sub-menu navigasi dibuat bold agar jelas',
    },
    laporanLinks: {
      enabled: true,
      allowedRoles: ['casemix', 'admin'],
      name: 'Tautan Laporan Klaim BPJS (M-KLAIM)',
      description:
        'Tombol buka laporan gabungan Pre-op & Revisi BPJS di Reports dengan filter form terbawa',
    },
    billingFilterPersistence: {
      enabled: true,
      allowedRoles: ['kasir', 'casemix'],
      name: 'Billing Filter Persistence',
      description: 'Simpan otomatis filter verifikasi billing agar tidak perlu diketik ulang',
    },
    doctorFilterPersistence: {
      enabled: true,
      allowedRoles: ['casemix', 'kasir', 'dokter', 'apotek'],
      name: 'Doctor Filter Persistence',
      description: 'Simpan otomatis filter pelaksanaan dokter agar tidak perlu diketik ulang',
    },
    resepTools: {
      enabled: true,
      allowedRoles: ['apotek'],
      name: 'Resep Tools',
      description: 'Validasi aturan pakai, UI dosis kondisional, print safety lock',
    },
    fixJasaPelayanan: {
      enabled: true,
      allowedRoles: ['apotek'],
      name: 'Fix Jasa Pelayanan Reset',
      description: 'Cegah reset otomatis kolom Jasa Pelayanan ke 0 pada penjualan bebas',
    },
    consultationEnhancer: {
      enabled: true,
      allowedRoles: ['casemix'],
      name: 'Konsultasi Enhancer',
      description: 'Tampilkan tabel konsultasi dengan DataTables, modal detail, dan info pasien',
    },
    resumeValidator: {
      enabled: true,
      allowedRoles: ['casemix', 'dokter'],
      name: 'Resume Validator',
      description:
        'Validasi ketat form resume rawat inap & rawat jalan + riwayat simpan (petugas, before/after)',
    },
    resumeHistory: {
      enabled: true,
      allowedRoles: ['casemix', 'dokter'],
      name: 'Riwayat Resume',
      description:
        'Catat riwayat tiap simpan resume + tombol Riwayat/Salin-ke-Form — tanpa validasi (jalan walau Validator mati)',
    },
    antrianTools: {
      enabled: true,
      allowedRoles: ['admin', 'pendaftaran'],
      name: 'Antrian Tools',
      description:
        'Penomoran unik per loket (L1-001), polling layar antrian, auto cetak, fullscreen',
    },
    antrianFarmasi: {
      enabled: true,
      allowedRoles: ['apotek'],
      name: 'Antrian Farmasi Voice',
      description:
        'Display farmasi: fallback polling saat WS mati + TTS panggil pasien (nomor + nama + depo, 2×)',
    },
    antrianPoliklinikDisplay: {
      enabled: true,
      allowedRoles: [
        'admin',
        'pendaftaran',
        'casemix',
        'kasir',
        'dokter',
        'apotek',
        'labor',
        'igd',
      ],
      name: 'Papan Antrian Poliklinik (per Poli)',
      description:
        'Ubah display antrian poliklinik jadi kartu per poli: nomor panggilan dominan, tab/filter, sisa antrian, rotasi TV opsional, nama pasien disamarkan',
    },
    ketersediaanBedDisplay: {
      enabled: true,
      allowedRoles: [
        'admin',
        'pendaftaran',
        'casemix',
        'kasir',
        'dokter',
        'apotek',
        'labor',
        'igd',
      ],
      name: 'Papan Ketersediaan Bed',
      description:
        'Tampilan publik ketersediaan tempat tidur: ringkasan kapasitas, status tersedia/terbatas/penuh, filter, dan pembaruan otomatis',
    },
    panggilanAntrianDisplay: {
      enabled: true,
      allowedRoles: [
        'admin',
        'pendaftaran',
        'casemix',
        'kasir',
        'dokter',
        'apotek',
        'labor',
        'igd',
      ],
      name: 'Display Panggilan Antrian Poliklinik',
      description:
        'Redesign UI layar panggilan antrian poliklinik (/public/panggilan-antrian): layout TV modern, nomor panggilan dominan, kartu antrian per poli lebih rapi (tanpa mengubah logika suara/data)',
    },
    jadwalDisplay: {
      enabled: true,
      allowedRoles: [
        'admin',
        'pendaftaran',
        'casemix',
        'kasir',
        'dokter',
        'apotek',
        'labor',
        'igd',
      ],
      name: 'Display Jadwal Dokter',
      description:
        'Redesign UI halaman jadwal dokter (/public/jadwal): tampilan lebih bersih/modern, tabel jadwal lebih mudah dibaca untuk layar TV',
    },
    jadwalOperasiDisplay: {
      enabled: true,
      allowedRoles: [
        'admin',
        'pendaftaran',
        'casemix',
        'kasir',
        'dokter',
        'apotek',
        'labor',
        'igd',
      ],
      name: 'Display Jadwal Operasi',
      description:
        'Redesign UI halaman jadwal operasi (/public/jadwal-operasi): header dengan logo+RSUD, tabel floating rows, mini stat chips, empty state elegan',
    },
    antrolKirimOtomatis: {
      enabled: true,
      allowedRoles: ['apotek', 'admin'],
      name: 'Antrol Kirim Otomatis (MJKN)',
      description:
        'Kirim otomatis data MJKN/SatuSehat (update_bulk) saat status antrian farmasi selesai — berjalan di belakang layar selama kamu membuka sistem asli, tanpa tombol manual',
    },
    ttsServer: {
      enabled: true,
      allowedRoles: ['apotek', 'admin'],
      name: 'Suara Server Cadangan',
      description: 'Dipakai bila suara komputer gagal. Teks panggilan dikirim ke server RS.',
    },
    penerimaanExport: {
      enabled: true,
      allowedRoles: ['admin', 'apotek'],
      name: 'Rekap Penerimaan Resep (Reports SIMRS)',
      description:
        'Tombol export penerimaan membuka halaman Rekap Penerimaan Resep + Waktu Antrian di Reports SIMRS (filter ter-prefill, export XLSX/CSV di sana)',
    },
    resumeModal: {
      enabled: true,
      allowedRoles: ['casemix'],
      name: 'Resume Rajal Tab',
      description: 'Tab resume rawat jalan di halaman detail M-KLAIM',
    },
    resumeRanap: {
      enabled: true,
      allowedRoles: ['casemix', 'dokter'],
      name: 'Resume Ranap Tab',
      description: 'Popup edit resume rawat inap di halaman detail M-KLAIM',
    },
    labHistory: {
      enabled: true,
      allowedRoles: ['labor'],
      name: 'Riwayat Permintaan Lab',
      description: 'Tombol lihat riwayat permintaan lab di halaman input hasil',
    },
    cancelBatal: {
      enabled: false,
      allowedRoles: ['admin'],
      name: 'Tombol Batal (Lab & Radiologi)',
      description: 'Tambahkan tombol Batal pada tab Sudah Diinput di Lab dan Radiologi',
    },
    telaahResep: {
      enabled: true,
      allowedRoles: ['admin', 'apotek'],
      name: 'UI Telaah Resep (Cetak)',
      description:
        'Header global resep farmasi di halaman cetak telaah resep (body mengikuti format asli server)',
    },
    billingEditTools: {
      enabled: true,
      allowedRoles: ['casemix', 'kasir', 'admin'],
      name: 'Batal Verif & Edit Billing',
      description:
        'Di detail M-KLAIM & verifikasi billing: batal verifikasi billing, edit billing, dan verifikasi ulang tanpa cari pasien manual',
    },
    mKlaimMarks: {
      enabled: true,
      allowedRoles: ['casemix', 'admin'],
      name: 'Mark M-KLAIM',
      description:
        'Tandai pasien (Pre-op, Telaah, Partial, Labor, Radiologi, Batal, Readmisi, Pulang Sendiri, Anamnesa, Billing) di list + footer klaim, sinkron lintas-PC',
    },
    mKlaimVerifLog: {
      enabled: true,
      allowedRoles: ['casemix', 'admin'],
      name: 'Verifikasi Klaim & Log Resume',
      description:
        'Simpan snapshot resume & catat ke riwayat log / Reports SIMRS saat klik verif berkas',
    },
    satusehatKlaimMonitor: {
      enabled: false,
      allowedRoles: ['admin', 'casemix'],
      name: 'Monitoring Keselarasan RME–SATUSEHAT–E-Klaim',
      description:
        'Bandingkan RME terbaru, data SATUSEHAT diterima, dan E-Klaim setelah revisi sebelum klaim dilanjutkan',
    },
    randomKodeGenerator: {
      enabled: true,
      allowedRoles: ['admin', 'casemix'],
      name: 'Generate Kode Unik',
      description: 'Tombol kode acak unik di form tambah data layanan & pemeriksaan lab',
    },
    paLabPrint: {
      enabled: true,
      allowedRoles: ['labor', 'admin'],
      name: 'Cetak Hasil Lab PA (Redesign)',
      description:
        'Redesign format cetak Laporan Hasil Pemeriksaan PA (kop instansi, info pasien, hasil) agar rapi saat tampil & dicetak A4',
    },
    resepAsli: {
      enabled: true,
      allowedRoles: ['admin', 'apotek'],
      name: 'Cetak Resep Asli (Rawat Inap)',
      description:
        'Format ulang halaman cetak resep asli rawat inap - header 3 kolom, metadata pasien+dokter, daftar obat rapi, checklist telaah, adaptive density',
    },
    cpptReader: {
      enabled: true,
      allowedRoles: ['admin', 'apotek'],
      name: 'Baca CPPT (Resep)',
      description:
        'Baca CPPT + auto ceklist Obat Kronis BPJS & tombol Ceklist Semua di detail/edit resep',
    },
    farmasiMarks: {
      enabled: true,
      allowedRoles: ['apotek', 'admin'],
      name: 'Mark Farmasi (PRB/Iter/Umum/Pre-Op/Post Op/Test)',
      description:
        'Tandai resep PRB / Iter 1x / Iter 2x / Umum / Pre-Op / Post Op / TEST di detail/edit resep: badge merah di nomor antrian + label merah di cetakan, sinkron lintas-PC',
    },
    detailKunjungan: {
      enabled: true,
      allowedRoles: ['admin', 'apotek'],
      name: 'Detail Kunjungan (Resep)',
      description: 'Tombol Detail Kunjungan di sebelah Baca CPPT di halaman detail/edit resep',
    },
    pindahOperasi: {
      enabled: true,
      allowedRoles: ['admin'],
      name: 'Pindah Operasi',
      description: 'Tombol pindah data operasi ke visit/kunjungan lain di halaman edit operasi',
    },
    visiteKonsul: {
      enabled: true,
      allowedRoles: ['admin', 'igd'],
      name: 'Visite & Konsul Dokter (IGD)',
      description:
        'Input manual visite & konsul dokter spesialis IGD di halaman utama pelayanan (data di Reports SIMRS)',
    },
  },
};

function migrateConfig(config: ExtensionConfig | null): ExtensionConfig {
  if (!config || !config.features) return structuredClone(DEFAULT_CONFIG);

  const validFeatures = Object.keys(DEFAULT_CONFIG.features);
  const newFeatures: Record<string, unknown> = {};

  for (const key of validFeatures) {
    if (config.features[key]) {
      newFeatures[key] = structuredClone(config.features[key]);
    } else {
      newFeatures[key] = structuredClone(DEFAULT_CONFIG.features[key]);
    }
  }

  // Konsolidasi 6 mark key → mKlaimMarks: lipat state lama ke key baru
  // supaya user yang mematikan satu mark tidak mendadak menyala lagi.
  const LEGACY_MARK_KEYS = [
    'preOpMarker',
    'telaahBerkas',
    'partialBerkas',
    'laborMarker',
    'radiologiMarker',
    'batalBerobatMarker',
  ] as const;
  const legacyMarks = LEGACY_MARK_KEYS.map((k) => config.features?.[k]).filter(
    (f): f is NonNullable<typeof f> => !!f,
  );
  if (legacyMarks.length > 0) {
    const base = newFeatures['mKlaimMarks'] as
      { enabled?: boolean; allowedRoles?: string[] } | undefined;
    if (base) {
      if (legacyMarks.some((f) => f.enabled === false)) base.enabled = false;
      const roles = Array.from(new Set(legacyMarks.flatMap((f) => f.allowedRoles ?? [])));
      if (roles.length > 0) base.allowedRoles = roles;
    }
  }

  const ALL_KNOWN_ROLES = Object.values(ROLES);
  for (const key of validFeatures) {
    const defaultRoles = DEFAULT_CONFIG.features[key].allowedRoles;
    const currentRoles = (newFeatures[key] as { allowedRoles?: string[] }).allowedRoles;
    if (!Array.isArray(currentRoles) || currentRoles.length === 0) {
      (newFeatures[key] as { allowedRoles: string[] }).allowedRoles = [...defaultRoles];
    } else {
      const unknown = currentRoles.filter(
        (r) => !ALL_KNOWN_ROLES.includes(r as (typeof ALL_KNOWN_ROLES)[number]),
      );
      if (unknown.length > 0) {
        const bersih = currentRoles.filter((r) =>
          ALL_KNOWN_ROLES.includes(r as (typeof ALL_KNOWN_ROLES)[number]),
        );
        (newFeatures[key] as { allowedRoles: string[] }).allowedRoles =
          bersih.length > 0 ? bersih : [...defaultRoles];
      }
    }
  }

  for (const key of ['filterPersistence', 'doctorFilterPersistence']) {
    if (newFeatures[key]) {
      (newFeatures[key] as { allowedRoles: string[] }).allowedRoles = [...Object.values(ROLES)];
    }
  }

  // Role igd (baru 2026-11-06): ikut semua fitur yang mengizinkan dokter.
  // Tanpa backfill ini user ber-role igd cuma melihat visiteKonsul karena
  // allowedRoles tersimpan (config lama) belum memuat 'igd'.
  for (const key of validFeatures) {
    const ar = (newFeatures[key] as { allowedRoles: string[] }).allowedRoles;
    if (Array.isArray(ar) && ar.includes('dokter') && !ar.includes('igd')) ar.push('igd');
  }

  // Antrian Tools: pastikan role admin & pendaftaran selalu diizinkan (config lama yang
  // tersimpan hanya punya ['admin'] harus otomatis dapat role pendaftaran juga)
  if (newFeatures['antrianTools']) {
    const at = newFeatures['antrianTools'] as { allowedRoles: string[] };
    for (const r of ['admin', 'pendaftaran'] as const) {
      if (!at.allowedRoles.includes(r)) at.allowedRoles.push(r);
    }
  }

  if (!config.currentRole) {
    config.currentRole = 'admin';
  }

  // Sanitasi: role tersimpan yang tidak dikenal (config lama / korup) bisa
  // membuat dropdown role di popup macet (Radix Select tidak menemukan item
  // untuk value tersebut) → paksa ke admin (role paling luas).
  if (!ALL_KNOWN_ROLES.includes(config.currentRole as (typeof ALL_KNOWN_ROLES)[number])) {
    config.currentRole = 'admin';
  }

  config.features = newFeatures as ExtensionConfig['features'];
  return config;
}

async function loadConfig(): Promise<ExtensionConfig> {
  try {
    const result = (await chrome.storage.local.get(STORAGE_KEY)) as Record<
      string,
      ExtensionConfig | undefined
    >;
    if (!result[STORAGE_KEY]) {
      // Migrasi sekali dari storage.sync (lama) ke local. Config sekarang
      // ~8 KB — melebihi batas PER-ITEM storage.sync (8.192 byte).
      let config = structuredClone(DEFAULT_CONFIG) as ExtensionConfig;
      try {
        const old = (await chrome.storage.sync.get(STORAGE_KEY)) as Record<
          string,
          ExtensionConfig | undefined
        >;
        if (old[STORAGE_KEY]) config = migrateConfig(structuredClone(old[STORAGE_KEY]));
      } catch {
        /* abaikan — pakai default */
      }
      await chrome.storage.local.set({ [STORAGE_KEY]: config });
      return config;
    }
    const config = migrateConfig(structuredClone(result[STORAGE_KEY]));
    // Tulis HANYA bila migrasi benar-benar mengubah sesuatu. Tanpa guard ini
    // setiap GET_CONFIG (setiap page load) menulis ke storage.sync → content
    // script melihat storage.onChanged → reload → GET_CONFIG lagi → loop.
    if (JSON.stringify(config) !== JSON.stringify(result[STORAGE_KEY])) {
      await chrome.storage.local.set({ [STORAGE_KEY]: config });
    }
    return config;
  } catch (e) {
    log.error('Error loading config:', e);
    return structuredClone(DEFAULT_CONFIG);
  }
}

async function loadUrls(): Promise<CustomUrl[]> {
  try {
    const result = (await chrome.storage.local.get(URLS_STORAGE_KEY)) as Record<
      string,
      CustomUrl[] | undefined
    >;
    if (!result[URLS_STORAGE_KEY]) {
      let urls = structuredClone(DEFAULT_CUSTOM_URLS) as CustomUrl[];
      try {
        const old = (await chrome.storage.sync.get(URLS_STORAGE_KEY)) as Record<
          string,
          CustomUrl[] | undefined
        >;
        if (old[URLS_STORAGE_KEY]) urls = old[URLS_STORAGE_KEY];
      } catch {
        /* abaikan */
      }
      await chrome.storage.local.set({ [URLS_STORAGE_KEY]: urls });
      return urls;
    }
    const saved = result[URLS_STORAGE_KEY];
    const merged = structuredClone(DEFAULT_CUSTOM_URLS) as CustomUrl[];
    saved.forEach((u) => {
      if (!u.isDefault) merged.push(u);
    });
    merged.forEach((u) => {
      const m = saved.find((s) => s.id === u.id);
      if (m && u.isDefault) u.enabled = m.enabled;
    });
    return merged;
  } catch (e) {
    log.error('Error loading URLs:', e);
    return structuredClone(DEFAULT_CUSTOM_URLS);
  }
}

async function broadcastConfigChange(): Promise<void> {
  const [tabs, urls] = await Promise.all([chrome.tabs.query({}), loadUrls()]);
  const enabledBases = urls.filter((u) => u.enabled).map((u) => u.url);
  if (enabledBases.length === 0) return;
  for (const tab of tabs) {
    if (tab.id && tab.url && enabledBases.some((base) => tab.url!.startsWith(base))) {
      chrome.tabs.sendMessage(tab.id, { type: 'CONFIG_CHANGED' }).catch(() => {});
    }
  }
}

chrome.runtime.onMessage.addListener(
  (
    message: MessagePayload,
    _sender: chrome.runtime.MessageSender,
    sendResponse: (response?: unknown) => void,
  ) => {
    const validated = validateMessage(message);
    if (!validated) {
      sendResponse({ error: 'Invalid message' });
      return false;
    }
    persistOnChange(validated.type);
    switch (validated.type) {
      case 'GET_ALL': {
        (async () => {
          const [config, urls] = await Promise.all([loadConfig(), loadUrls()]);
          sendResponse({ config, urls, defaultConfig: DEFAULT_CONFIG });
        })();
        return true;
      }

      case 'GET_CONFIG': {
        loadConfig().then((c) => sendResponse({ config: c }));
        return true;
      }

      case 'GET_URLS': {
        loadUrls().then((u) => sendResponse({ urls: u }));
        return true;
      }

      case 'SET_ROLE': {
        (async () => {
          const config = await loadConfig();
          config.currentRole = validated.role as ExtensionConfig['currentRole'];
          await chrome.storage.local.set({ [STORAGE_KEY]: config });
          broadcastConfigChange();
          sendResponse({ success: true });
        })();
        return true;
      }

      case 'TOGGLE_EXTENSION': {
        (async () => {
          const config = await loadConfig();
          config.extensionEnabled = validated.enabled as boolean;
          await chrome.storage.local.set({ [STORAGE_KEY]: config });
          broadcastConfigChange();
          sendResponse({ success: true });
        })();
        return true;
      }

      case 'TOGGLE_FEATURE': {
        (async () => {
          const config = await loadConfig();
          const MARK_KEYS = new Set([
            'preOpMarker',
            'telaahBerkas',
            'partialBerkas',
            'laborMarker',
            'radiologiMarker',
            'batalBerobatMarker',
            'readmisiMarker',
            'pulangSendiriMarker',
            'anamnesaMarker',
            'billingMarker',
          ]);
          const raw = validated.key as string;
          const key = MARK_KEYS.has(raw) ? 'mKlaimMarks' : raw;
          const entry = config.features[key as keyof typeof config.features];
          if (!entry) {
            sendResponse({ success: false, message: 'Fitur tidak dikenal' });
            return;
          }
          entry.enabled = validated.enabled as boolean;
          await chrome.storage.local.set({ [STORAGE_KEY]: config });
          broadcastConfigChange();
          sendResponse({ success: true });
        })();
        return true;
      }

      case 'CHANGE_FEATURE_MODE': {
        (async () => {
          const config = await loadConfig();
          if (config.features[validated.key as string]) {
            config.features[validated.key as string].mode = validated.mode;
            await chrome.storage.local.set({ [STORAGE_KEY]: config });
            broadcastConfigChange();
          }
          sendResponse({ success: true });
        })();
        return true;
      }

      case 'RESET_CONFIG': {
        (async () => {
          await chrome.storage.local.set({
            [STORAGE_KEY]: structuredClone(DEFAULT_CONFIG),
          });
          broadcastConfigChange();
          sendResponse({ success: true });
        })();
        return true;
      }

      case 'ADD_URL': {
        (async () => {
          const urls = await loadUrls();
          urls.push({
            id: 'url-' + Date.now() + '-' + Math.random().toString(36).substr(2, 9),
            url: validated.url as string,
            enabled: true,
            isDefault: false,
          });
          await chrome.storage.local.set({ [URLS_STORAGE_KEY]: urls });
          broadcastConfigChange();
          sendResponse({ success: true });
        })();
        return true;
      }

      case 'DELETE_URL': {
        (async () => {
          let urls = await loadUrls();
          urls = urls.filter((u) => u.id !== validated.id || u.isDefault);
          await chrome.storage.local.set({ [URLS_STORAGE_KEY]: urls });
          broadcastConfigChange();
          sendResponse({ success: true });
        })();
        return true;
      }

      case 'TOGGLE_URL': {
        (async () => {
          const urls = await loadUrls();
          for (const u of urls) {
            if (u.id === validated.id) u.enabled = validated.enabled as boolean;
          }
          await chrome.storage.local.set({ [URLS_STORAGE_KEY]: urls });
          broadcastConfigChange();
          sendResponse({ success: true });
        })();
        return true;
      }

      case 'OPEN_SIDE_PANEL': {
        (async () => {
          const tab = _sender.tab;
          if (tab?.id) {
            await chrome.sidePanel.open({ tabId: tab.id });
          }
          sendResponse({ success: true });
        })();
        return true;
      }

      // --- Batch feature actions: proxy between content script & side panel ---

      case 'PAGE_CONTEXT': {
        const tabId = _sender.tab?.id;
        if (tabId && validated.feature) {
          const v = validated as unknown as Record<string, unknown>;
          tabContexts.set(tabId, {
            feature: validated.feature,
            data: v.data as Record<string, unknown>,
          });
          log.log('Page context stored for tab', tabId, ':', validated.feature);
        }
        sendResponse({ success: true });
        return true;
      }

      case 'GET_PAGE_CONTEXT': {
        (async () => {
          const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
          const tabId = tabs[0]?.id;
          if (!tabId) {
            sendResponse({ context: null });
            return;
          }
          // Tanyakan langung ke content script tab aktif — SW bisa restart
          // sehingga tabContexts kosong, atau konteks lama tersisa setelah
          // navigasi ke halaman tanpa content script.
          try {
            const res = await chrome.tabs.sendMessage(tabId, { type: 'PAGE_CONTEXT_REQUEST' });
            if (res?.feature) {
              const ctx = { feature: res.feature, data: res.data ?? {} };
              tabContexts.set(tabId, ctx);
              sendResponse({ context: ctx });
              return;
            }
          } catch {
            /* tab tidak punya content script — pakai cache bila masih relevan */
          }
          const cached = tabContexts.get(tabId);
          const url = tabs[0]?.url ?? '';
          // Cache hanya dipakai bila tab masih di halaman M-KLAIM detail.
          sendResponse({
            context: cached && /\/v2\/m-klaim\/detail/.test(url) ? cached : null,
          });
        })();
        return true;
      }

      case 'PROXY_FETCH': {
        (async () => {
          try {
            // SSRF guard: hanya pesan dari ekstensi sendiri + URL ber-allowlist.
            if (_sender?.id !== chrome.runtime.id) {
              sendResponse({ success: false, error: 'forbidden sender' });
              return;
            }
            const { url, method = 'GET', data } = validated as unknown as Record<string, unknown>;
            if (typeof url !== 'string' || !isAllowedProxyUrl(url)) {
              sendResponse({ success: false, error: 'URL di luar allowlist host RS' });
              return;
            }
            let fetchUrl = url;
            const opts: RequestInit = {
              method: method as string,
              credentials: 'include' as RequestCredentials,
            };
            if (data && typeof data === 'object') {
              const params = new URLSearchParams(data as Record<string, string>);
              if (method === 'POST') {
                opts.body = params;
                opts.headers = { 'Content-Type': 'application/x-www-form-urlencoded' };
              } else {
                fetchUrl += '?' + params.toString();
              }
            }
            const res = await fetch(fetchUrl, opts);
            const text = await res.text();
            sendResponse({ success: true, html: text });
          } catch (e) {
            sendResponse({ success: false, error: String(e) });
          }
        })();
        return true;
      }

      case 'QUEUE_API': {
        // Queue API diproxy lewat service worker: SW punya host_permissions
        // http://*/* (bukan konteks halaman publik) → fetch ke server antrian
        // lokal/privat (mis. 192.168.8.4) BEBAS dari blokir PNA/CORS halaman.
        // Balas status + content-type + data JSON supaya caller bisa tolak
        // host SPA (return 200 HTML, bukan JSON) sama seperti fetch langsung.
        (async () => {
          try {
            const {
              url,
              method = 'GET',
              body,
            } = validated as unknown as {
              url: string;
              method?: string;
              body?: unknown;
            };
            // SSRF guard: sama seperti PROXY_FETCH — hanya pesan ekstensi
            // sendiri + host allowlist RS.
            if (_sender?.id !== chrome.runtime.id) {
              sendResponse({ ok: false, error: 'forbidden sender' });
              return;
            }
            if (typeof url !== 'string' || !isAllowedProxyUrl(url)) {
              sendResponse({ ok: false, error: 'URL di luar allowlist host RS' });
              return;
            }
            const opts: RequestInit = { method: method as string, cache: 'no-store' };
            if (body !== undefined && body !== null) {
              opts.body = JSON.stringify(body);
              opts.headers = { 'Content-Type': 'application/json' };
            }
            const res = await fetch(url as string, opts);
            const contentType = res.headers.get('content-type') || '';
            // Baca body SEKALI lalu parse. res.json() mengonsumsi stream;
            // memanggil res.text() setelahnya melempar "body stream already
            // read" bila respons bukan JSON (halaman login/HTML/error) —
            // persis yang bikin poll antrolKirim gagal tiap 5 detik.
            const raw = await res.text();
            let data: unknown = null;
            try {
              data = JSON.parse(raw);
            } catch {
              data = raw;
            }
            sendResponse({
              ok: true,
              status: res.status,
              contentType,
              data,
            });
          } catch (e) {
            sendResponse({ ok: false, error: String(e) });
          }
        })();
        return true;
      }

      case 'TTS_LOCAL': {
        // Network fetch Layer-0 dipindah ke sini: service worker punya izin host
        // http://*/* sehingga fetch ke 127.0.0.1:8765 TIDAK kena PNA/CORS halaman
        // (halaman display http://103.x ke localhost diblokir Chrome PNA).
        // HANYA network fetch — audio.play() tetap di content script.
        // Fallback (tanpa Python di komputer farmasi): suara via server RS
        // sendiri (GET /api/tts) — first-party, tanpa pihak ketiga. Bisa
        // dimatikan user via popup "Suara Server Cadangan" (default nyala).
        (async () => {
          try {
            const { text } = validated as unknown as { text: string };
            // Cache hit → balas langsung tanpa fetch (recall/ulang cepat).
            const cached = await ttsCacheGet(text);
            if (cached) {
              sendResponse({ ok: true, mime: cached.mime, data: cached.data });
              return;
            }
            const fetchTts = async (
              url: string,
              timeoutMs = 5000,
            ): Promise<{ mime: string; data: Array<number> }> => {
              // ponytail: AbortSignal.timeout — koneksi ke 127.0.0.1 yang "hang"
              // (port kebuka tapi tak menjawab) bikin sendResponse tak pernah
              // dipanggil → display timeout 10s. Timeout 5s memastikan suara
              // server RS jalan. Tingkatkan hanya jika server perlu waktu lebih.
              const res = await fetch(url, {
                mode: 'cors',
                signal: AbortSignal.timeout(timeoutMs),
              });
              if (!res.ok) throw new Error('http ' + res.status);
              const buf = await res.arrayBuffer();
              if (!buf || buf.byteLength === 0) throw new Error('empty');
              return {
                mime: res.headers.get('content-type') || 'audio/mpeg',
                data: Array.from(new Uint8Array(buf)),
              };
            };
            let r: { mime: string; data: Array<number> };
            try {
              // Layer 0: service Python lokal (kalau ada).
              r = await fetchTts(
                'http://127.0.0.1:8765/tts?text=' + encodeURIComponent(text),
                3000,
              );
            } catch {
              // Layer 0b: suara via server RS — hanya bila user mengizinkan
              // (popup "Suara Server Cadangan", default nyala; first-party).
              const cfg = await loadConfig().catch(() => null);
              if (cfg && cfg.features?.ttsServer && cfg.features.ttsServer.enabled === false) {
                throw new Error('tts-server-off');
              }
              // PHI guard TTS: nama pasien tidak boleh masuk URL (GET /api/tts
              // tercatat di log server) → teks dibersihkan dulu.
              r = await fetchTts(buildTtsUrl(sanitizeTtsText(text)));
            }
            void ttsCacheSet(text, r.mime, r.data); // best-effort, jangan tunggu
            sendResponse({ ok: true, mime: r.mime, data: r.data });
          } catch (e) {
            sendResponse({ ok: false, reason: 'tts-fetch ' + String(e).slice(0, 60) });
          }
        })();
        return true;
      }

      case 'OPEN_PRINT_DOSSIER': {
        // Background yang simpan HTML & buka tab ekstensi. Content script
        // hanya mengirim HTML — menghindari "Extension context invalidated"
        // saat content script lama masih aktif setelah ekstensi di-reload.
        (async () => {
          const html = (validated as unknown as Record<string, unknown>).html;
          if (typeof html !== 'string' || !html.length) {
            sendResponse({ success: false });
            return;
          }
          try {
            const key = await saveDossier(html);
            const url = chrome.runtime.getURL(
              'print-berkas-klaim.html?id=' + encodeURIComponent(key),
            );
            await chrome.tabs.create({ url });
            sendResponse({ success: true });
          } catch (err) {
            log.log('OPEN_PRINT_DOSSIER failed:', err);
            sendResponse({ success: false });
          }
        })();
        return true;
      }

      case 'TAB_ACTION': {
        (async () => {
          const targetTabId = (validated as unknown as Record<string, unknown>).tabId as
            number | undefined;
          if (!targetTabId) {
            sendResponse({ success: false });
            return;
          }
          try {
            await chrome.tabs.sendMessage(targetTabId, validated);
            sendResponse({ success: true });
          } catch (err) {
            log.log('TAB_ACTION forward failed:', err);
            sendResponse({ success: false });
          }
        })();
        return true;
      }

      case 'TAB_ACTION_RESULT': {
        // Forward result to all extension pages (side panel listens for this)
        chrome.runtime.sendMessage(validated).catch(() => {});
        sendResponse({ success: true });
        return true;
      }

      case 'BATCH_UPLOAD_ACTION':
      case 'BATCH_DELETE_ACTION': {
        // Aksi batch dijalankan oleh content script (MAIN/ISOLATED world);
        // background hanya meneruskan ke tab aktif bila diminta.
        (async () => {
          try {
            const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
            if (tab?.id) await chrome.tabs.sendMessage(tab.id, validated);
            sendResponse({ success: true });
          } catch (e) {
            sendResponse({ success: false, error: e instanceof Error ? e.message : String(e) });
          }
        })();
        return true;
      }

      case 'MARKS_FLUSH': {
        // mode: 'farmasi' (manual sinkron farmasi), 'non-farmasi' (m-klaim/legacy non-farmasi), atau undefined (legacy=all).
        (async () => {
          try {
            const v = validated as unknown as { mode?: string; limit?: number };
            const mode = v.mode;
            const onlyFarmasi =
              mode === 'farmasi' ? true : mode === 'non-farmasi' ? false : undefined;
            const limit = typeof v.limit === 'number' ? v.limit : undefined;
            const result = await flushMarkOutbox(Date.now(), { onlyFarmasi, limit });
            sendResponse({ ok: true, ...result });
          } catch (e) {
            sendResponse({ ok: false, error: e instanceof Error ? e.message : String(e) });
          }
        })();
        return true;
      }

      default:
        return false;
    }
  },
);

// --- Persistence Engine (Protocol 2) ---
const HEARTBEAT_INTERVAL = 1; // minutes
const DAILY_ALARM = 'morbis-daily';
const DAILY_HOUR = 9;

/** Jadwalkan job harian berikutnya pada 09:00 lokal. */
function scheduleDailyAlarm(): void {
  try {
    chrome.alarms.create(DAILY_ALARM, { when: nextNineAm() });
    log.log('Daily alarm scheduled at', DAILY_HOUR + ':00');
  } catch (e) {
    log.error('scheduleDailyAlarm failed:', e);
  }
}

function createBaseAlarms(): void {
  chrome.alarms.create('morbis-heartbeat', { periodInMinutes: HEARTBEAT_INTERVAL });
  chrome.alarms.create('morbis-state-sync', { periodInMinutes: 5 });
}

async function lastDailyRun(): Promise<number | null> {
  try {
    const raw = (await chrome.storage.local.get(DAILY_LAST_KEY)) as Record<string, unknown>;
    const v = raw?.[DAILY_LAST_KEY];
    return typeof v === 'number' ? v : null;
  } catch {
    return null;
  }
}

/**
 * Catch-up: PC mati/Chrome tertutup saat 09:00 → jalankan begitu browser
 * hidup lagi (sekali per hari, tidak mengulang tiap SW bangun).
 */
async function maybeRunDailyCatchUp(): Promise<void> {
  try {
    if (!isDailyRunDue(await lastDailyRun())) return;
    log.log('Daily catch-up: job 09:00 terlewat, menjalankan sekarang');
    const r = await runDailyJob();
    log.log('Daily catch-up selesai:', JSON.stringify(r.flushed), 'prefetch:', r.prefetched);
  } catch (e) {
    log.error('Daily catch-up gagal:', e);
  }
}

/** Pastikan alarm inti ada walau SW restart / onInstalled tak jalan. */
async function ensureAlarms(): Promise<void> {
  try {
    const [heartbeat, daily] = await Promise.all([
      chrome.alarms.get('morbis-heartbeat'),
      chrome.alarms.get(DAILY_ALARM),
    ]);
    if (!heartbeat) createBaseAlarms();
    if (!daily) scheduleDailyAlarm();
  } catch (e) {
    log.error('ensureAlarms failed:', e);
  }
}

chrome.runtime.onInstalled.addListener(function () {
  createBaseAlarms();
  scheduleDailyAlarm();
  // Kirim antrean mark tersisa (non-farmasi + farmasi) setelah install/update.
  void flushMarkOutbox(Date.now()).catch(() => {});
  void maybeRunDailyCatchUp();
  log.log('Alarms registered (heartbeat, state-sync, daily 09:00)');
});

chrome.runtime.onStartup.addListener(function () {
  createBaseAlarms();
  scheduleDailyAlarm();
  // Kirim antrean mark tersisa (non-farmasi + farmasi) setelah browser start.
  void flushMarkOutbox(Date.now()).catch(() => {});
  void maybeRunDailyCatchUp();
});

chrome.alarms.onAlarm.addListener(function (alarm) {
  if (alarm.name === 'morbis-heartbeat') {
    log.log('Heartbeat: SW alive');
    // Non-farmasi tetap retry otomatis. Farmasi: batch kecil bertahap di latar.
    // Jalankan berurutan agar lock `flushing` tidak membuat batch farmasi kelaparan.
    void (async () => {
      await flushMarkOutbox(Date.now(), { onlyFarmasi: false }).catch(() => {});
      await flushMarkOutbox(Date.now(), { onlyFarmasi: true, limit: 10 }).catch(() => {});
    })();
  }
  if (alarm.name === 'morbis-state-sync') {
    syncStateToSession().catch(function () {});
    // TTS cache auto-hapus: entri >12 jam dibuang tiap 5 menit.
    ttsCacheSweep().catch(function () {});
  }
  if (alarm.name === DAILY_ALARM) {
    void runDailyJob()
      .catch((e) => log.error('Daily job gagal:', e))
      .finally(() => scheduleDailyAlarm());
  }
});

void ensureAlarms();

async function syncStateToSession(): Promise<void> {
  try {
    const config = await loadConfig();
    await chrome.storage.session.set({
      lastHeartbeat: Date.now(),
      lastSync: Date.now(),
      currentRole: config.currentRole,
      extensionEnabled: config.extensionEnabled,
    });
  } catch (e) {
    log.error('State sync failed:', e);
  }
}

// Persist to session storage on every config change
async function persistOnChange(type: string): Promise<void> {
  if (
    [
      'SET_ROLE',
      'TOGGLE_EXTENSION',
      'TOGGLE_FEATURE',
      'CHANGE_FEATURE_MODE',
      'RESET_CONFIG',
    ].includes(type)
  ) {
    await syncStateToSession();
  }
}

// --- Message Validation ---
const VALID_ACTIONS = Object.values(MessageTypes).filter((t) => t !== 'CONFIG_CHANGED');

function validateMessage(msg: unknown): MessagePayload | null {
  if (!msg || typeof msg !== 'object') return null;
  const m = msg as Record<string, unknown>;
  if (typeof m.type !== 'string' || !VALID_ACTIONS.includes(m.type as never)) return null;
  // Validasi bentuk payload minimal per-tipe (anti payload korup/asing).
  // Field URL diharuskan string (bentuk/shape saja; host di-allowlist di
  // handler PROXY_FETCH/QUEUE_API), field wajib lain dicek seperlunya.
  if (m.type === 'PROXY_FETCH' || m.type === 'QUEUE_API') {
    if (typeof m.url !== 'string') return null;
  }
  if (m.type === 'OPEN_PRINT_DOSSIER') {
    if (typeof m.html !== 'string') return null;
  }
  if (m.type === 'TTS_LOCAL') {
    if (typeof m.text !== 'string') return null;
  }
  return m as unknown as MessagePayload;
}

// --- Side Panel (Protocol 1.2) ---
chrome.action.onClicked.addListener(function (tab) {
  if (tab.id) {
    chrome.sidePanel.open({ tabId: tab.id }).catch(function () {});
  }
});

log.log('Service worker started');
