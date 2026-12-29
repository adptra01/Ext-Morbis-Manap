import { useState, useEffect, useCallback, useRef } from 'react';
import { useDarkMode } from '../../ui/hooks/useDarkMode';
import { sendMessage, MessageTypes } from '../../shared/messaging';
import { ErrorBoundary } from '../../ui/components/ErrorBoundary';
import { StatusCard } from './StatusCard';
import { FeaturesPanel } from './FeaturesPanel';
import { DomainPanel } from './DomainPanel';
import { BatchUploadPanel } from './BatchUploadPanel';
import { BatchDeletePanel } from './BatchDeletePanel';
import { ConsultationDetailPanel } from './ConsultationDetailPanel';
import { ConsultationInfoPanel } from './ConsultationInfoPanel';
import { Footer } from './Footer';
import { getVersionBadge } from '../../shared/version';
import { configToFeatureList, configToToggles } from './utils';
import type { FeatureConfig, Role, CustomUrl } from './types';

// Fallback feature list (for offline or when background unavailable)
const FALLBACK_FEATURES: FeatureConfig[] = [
  {
    key: 'openDetailInNewTab',
    name: 'Open Detail',
    desc: 'Buka detail di tab baru',
    roles: ['casemix', 'kasir', 'dokter', 'admin'],
  },
  {
    key: 'shortcutButtons',
    name: 'Shortcut Buttons',
    desc: 'Tombol akses cepat di tabel',
    roles: ['casemix', 'kasir', 'admin'],
  },
  {
    key: 'filterPersistence',
    name: 'Filter Persistence',
    desc: 'Simpan state filter',
    roles: ['casemix', 'kasir', 'apotek', 'dokter', 'admin'],
  },
  {
    key: 'scrollButtons',
    name: 'Scroll Buttons',
    desc: 'Tombol scroll cepat',
    roles: ['casemix', 'kasir', 'apotek', 'dokter', 'admin'],
  },
  {
    key: 'batchUpload',
    name: 'Batch Upload URL',
    desc: 'Upload URL berkas',
    roles: ['casemix', 'admin'],
  },
  {
    key: 'resumeValidator',
    name: 'Resume Validator',
    desc: 'Validasi resume rawat inap',
    roles: ['casemix', 'dokter'],
  },
  {
    key: 'resumeHistory',
    name: 'Riwayat Resume',
    desc: 'Log simpan + tombol Riwayat (tanpa validasi)',
    roles: ['casemix', 'dokter'],
  },
  {
    key: 'resumeModal',
    name: 'Resume Rajal',
    desc: 'Edit resume rawat jalan',
    roles: ['casemix', 'dokter'],
  },
  {
    key: 'resumeRanap',
    name: 'Resume Ranap',
    desc: 'Popup edit resume rawat inap',
    roles: ['casemix', 'dokter'],
  },
  {
    key: 'fetchWatchdog',
    name: 'Fetch Watchdog',
    desc: 'Batalkan request menggantung + tutup modal macet',
    roles: ['casemix', 'kasir', 'dokter', 'apotek', 'admin', 'labor', 'pendaftaran'],
  },
  {
    key: 'fontInterGlobal',
    name: 'Font Global Inter',
    desc: 'Font Inter global + klik logo ke / + label sub-menu bold',
    roles: ['casemix', 'kasir', 'dokter', 'apotek', 'admin', 'labor', 'pendaftaran'],
  },
  {
    key: 'laporanLinks',
    name: 'Tautan Laporan Klaim BPJS',
    desc: 'Tombol buka laporan gabungan Pre-op & Revisi di Reports dengan filter terbawa',
    roles: ['casemix', 'admin'],
  },
  {
    key: 'antrianTools',
    name: 'Antrian Tools',
    desc: 'Penomoran unik per loket (L1-001) + auto cetak',
    roles: ['admin', 'pendaftaran'],
  },
  {
    key: 'consultationEnhancer',
    name: 'Konsultasi',
    desc: 'Enhancer halaman konsultasi',
    roles: ['dokter'],
  },
  { key: 'batchDelete', name: 'Batch Delete', desc: 'Hapus file massal', roles: ['admin'] },
  {
    key: 'fixJasaPelayanan',
    name: 'Fix Jasa Pelayanan',
    desc: 'Perbaikan jasa pelayanan',
    roles: ['admin'],
  },
  {
    key: 'doctorFilterPersistence',
    name: 'Doctor Filter',
    desc: 'Simpan filter dokter',
    roles: ['dokter'],
  },
  {
    key: 'billingFilterPersistence',
    name: 'Billing Filter',
    desc: 'Simpan filter billing',
    roles: ['kasir'],
  },
  {
    key: 'resepTools',
    name: 'Penerimaan Resep',
    desc: 'Tools penerimaan resep',
    roles: ['admin'],
  },
  {
    key: 'antrianFarmasi',
    name: 'Antrian Farmasi Voice',
    desc: 'Display farmasi: fallback polling + TTS panggil pasien',
    roles: ['apotek'],
  },
  {
    key: 'antrianPoliklinikDisplay',
    name: 'Papan Antrian Poliklinik (per Poli)',
    desc: 'Display TV antrian per poli: kartu, tab filter, rotasi, nama disamarkan',
    roles: ['admin', 'pendaftaran'],
  },
  {
    key: 'ketersediaanBedDisplay',
    name: 'Papan Ketersediaan Bed',
    desc: 'Display publik ketersediaan tempat tidur: ringkasan, status, filter, update otomatis',
    roles: ['admin', 'pendaftaran'],
  },
  {
    key: 'antrolKirimOtomatis',
    name: 'Antrol Kirim Otomatis (MJKN)',
    desc: 'Kirim otomatis data MJKN (update_bulk) saat antrian farmasi selesai, di belakang layar',
    roles: ['apotek', 'admin'],
  },
  {
    key: 'penerimaanExport',
    name: 'Export Penerimaan + Waktu',
    desc: 'Export xls dgn Waktu Verif/Antrikan + Waktu Klik Selesai',
    roles: ['admin', 'apotek'],
  },
  {
    key: 'labHistory',
    name: 'Riwayat Permintaan Lab',
    desc: 'Tombol lihat riwayat permintaan lab',
    roles: ['labor'],
  },
  {
    key: 'cancelBatal',
    name: 'Tombol Batal (Lab & Radiologi)',
    desc: 'Tombol Batal pada tab Sudah Diinput Lab/Radiologi',
    roles: ['admin'],
  },
  {
    key: 'mKlaimMarks',
    name: 'Mark M-KLAIM (Pre-op, Telaah, Partial, Labor, Radiologi, Batal, Readmisi, Pulang Sendiri, Anamnesa, Billing)',
    desc: 'Mark M-KLAIM — tandai pasien Pre-op/Telaah/Partial/Labor/Radiologi/Batal/Readmisi/Pulang Sendiri/Anamnesa/Billing di list + footer klaim, sinkron lintas-PC',
    roles: ['casemix', 'admin'],
  },
  {
    key: 'mKlaimVerifLog',
    name: 'Verifikasi Klaim & Log Resume',
    desc: 'Simpan snapshot resume & catat ke riwayat log saat klik verif berkas',
    roles: ['casemix', 'admin'],
  },
  {
    key: 'mKlaimBulkVerif',
    name: 'Bulk Verif / Batal Verif',
    desc: 'Pilih banyak klaim lalu Verif atau Batal Verif sekaligus (halaman M-Klaim)',
    roles: ['casemix', 'admin'],
  },
  {
    key: 'mKlaimPrint',
    name: 'Cetak Rapi M-KLAIM',
    desc: 'Cetak section M-KLAIM detail ke format A4 profesional',
    roles: ['casemix', 'admin'],
  },
  {
    key: 'telaahResep',
    name: 'UI Telaah Resep (Cetak)',
    desc: 'Header global resep farmasi di halaman cetak telaah resep (body asli server)',
    roles: ['admin', 'apotek'],
  },
  {
    key: 'billingEditTools',
    name: 'Batal Verif & Edit Billing',
    desc: 'Batal verif, edit billing & verifikasi ulang di detail M-KLAIM / verifikasi billing',
    roles: ['casemix', 'kasir', 'admin'],
  },
  {
    key: 'randomKodeGenerator',
    name: 'Generate Kode Unik',
    desc: 'Kode acak unik di form tambah layanan & pemeriksaan lab',
    roles: ['admin', 'casemix'],
  },
  {
    key: 'paLabPrint',
    name: 'Cetak Hasil Lab PA (Redesign)',
    desc: 'Redesign format cetak Laporan Hasil PA agar rapi saat tampil & dicetak A4',
    roles: ['labor', 'admin'],
  },
  {
    key: 'resepAsli',
    name: 'Cetak Resep Asli (Rawat Inap)',
    desc: 'Format ulang cetak resep asli rawat inap — header 3 kolom, daftar obat rapi',
    roles: ['admin', 'apotek'],
  },
  {
    key: 'cpptReader',
    name: 'Baca CPPT (Resep)',
    desc: 'Baca CPPT + auto ceklist Obat Kronis BPJS & tombol Ceklist Semua',
    roles: ['admin', 'apotek'],
  },
  {
    key: 'farmasiMarks',
    name: 'Mark Farmasi (PRB/Iter/Umum/Pre-Op/Post Op/Test)',
    desc: 'Tandai resep PRB / Iter 1x / Iter 2x / Umum / Pre-Op / Post Op / TEST di detail/edit resep (badge merah + drop cetak)',
    roles: ['apotek', 'admin'],
  },
  {
    key: 'detailKunjungan',
    name: 'Detail Kunjungan (Resep)',
    desc: 'Tombol Detail Kunjungan di sebelah Baca CPPT di detail/edit resep',
    roles: ['admin', 'apotek'],
  },
  {
    key: 'ttsServer',
    name: 'Suara Server Cadangan',
    desc: 'Dipakai bila suara komputer gagal. Teks panggilan dikirim ke server RS.',
    roles: ['apotek', 'admin'],
  },
  {
    key: 'visiteKonsul',
    name: 'Visite & Konsul Dokter (IGD)',
    desc: 'Input manual visite & konsul dokter spesialis IGD di halaman utama pelayanan',
    roles: ['admin', 'igd'],
  },
  {
    key: 'pindahOperasi',
    name: 'Pindah Operasi',
    desc: 'Tombol pindah data operasi ke visit/kunjungan lain di halaman edit operasi',
    roles: ['admin'],
  },
];

const DEFAULT_URLS: CustomUrl[] = [
  { id: 'default-1', url: 'http://103.147.236.140', enabled: true, isDefault: true },
  { id: 'default-2', url: 'http://192.168.8.4', enabled: true, isDefault: true },
];

export function App() {
  const [enabled, setEnabled] = useState(true);
  const [role, setRole] = useState<Role>('admin');
  const [activeTab, setActiveTab] = useState<'features' | 'domain'>('features');
  const [toolsSubTab, setToolsSubTab] = useState<'upload' | 'delete'>('upload');
  const [globalSearch, setGlobalSearch] = useState('');
  const [pagePath, setPagePath] = useState<string | null>(null);
  const [features, setFeatures] = useState<Record<string, boolean>>({});
  const [featuresList, setFeaturesList] = useState<FeatureConfig[]>(FALLBACK_FEATURES);
  const [urls, setUrls] = useState<CustomUrl[]>(DEFAULT_URLS);
  const [toast, setToast] = useState<string | null>(null);
  const [tabId, setTabId] = useState<number | null>(null);
  const [pageContext, setPageContext] = useState<{
    feature: string;
    data: Record<string, unknown>;
  } | null>(null);
  const { theme, resolved, setTheme } = useDarkMode();

  // Tab yang dipantau — dipakai listener PAGE_CONTEXT untuk menolak siaran dari tab lain.
  const activeTabIdRef = useRef<number | null>(null);

  // Load active tab ID & context — di-refresh saat user pindah tab/reload halaman
  useEffect(() => {
    const refreshTab = () => {
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        const activeTabId = tabs[0]?.id;
        activeTabIdRef.current = activeTabId ?? null;
        if (!activeTabId) {
          setPagePath(null);
          setPageContext(null);
          return;
        }
        setTabId(activeTabId);
        try {
          const url = tabs[0]?.url ? new URL(tabs[0].url) : null;
          setPagePath(url && /^https?:$/.test(url.protocol) ? url.pathname : null);
        } catch {
          setPagePath(null);
        }
        sendMessage<'GET_PAGE_CONTEXT'>({ type: 'GET_PAGE_CONTEXT' as any })
          .then((res: any) => setPageContext(res?.context ?? null))
          .catch(() => setPageContext(null));
      });
    };
    const handleMessage = (message: any, sender: chrome.runtime.MessageSender) => {
      // Hanya terima konteks dari tab aktif yang sedang dipantau — tab lain
      // yang broadcast PAGE_CONTEXT bisa mengganti id_visit pasien salah.
      if (message.type === 'PAGE_CONTEXT' && sender?.tab?.id === activeTabIdRef.current) {
        setPageContext({ feature: message.feature, data: message.data });
      }
    };
    refreshTab();
    chrome.tabs.onActivated.addListener(refreshTab);
    chrome.tabs.onUpdated.addListener(refreshTab);
    chrome.runtime.onMessage.addListener(handleMessage);
    return () => {
      chrome.tabs.onActivated.removeListener(refreshTab);
      chrome.tabs.onUpdated.removeListener(refreshTab);
      chrome.runtime.onMessage.removeListener(handleMessage);
    };
  }, []);

  useEffect(() => {
    // Load config from background (unified source of truth)
    sendMessage<'GET_ALL'>({ type: MessageTypes.GET_ALL })
      .then((result) => {
        if (result?.config) {
          setEnabled(result.config.extensionEnabled);
          setRole(result.config.currentRole);
          setFeatures(configToToggles(result.config.features || {}));
          if (result.config.features) {
            setFeaturesList(configToFeatureList(result.config.features));
          }
        }
        if (result?.urls) {
          setUrls(result.urls);
        }
      })
      .catch(() => {
        // Fallback: config ada di storage.local (bukan sync).
        chrome.storage.local.get(['extensionConfig', 'extensionCustomUrls'], (fallback) => {
          if (fallback.extensionConfig) {
            setEnabled(fallback.extensionConfig.extensionEnabled);
            setRole(fallback.extensionConfig.currentRole);
            setFeatures(configToToggles(fallback.extensionConfig.features || {}));
            if (fallback.extensionConfig.features) {
              setFeaturesList(configToFeatureList(fallback.extensionConfig.features));
            }
          }
          if (fallback.extensionCustomUrls) {
            setUrls(fallback.extensionCustomUrls);
          }
        });
      });
  }, []);

  // Sinkron real-time: dengarkan perubahan config dari popup atau tempat lain.
  // Tanpa listener ini, sidepanel tidak tahu saat role berubah di popup.
  useEffect(() => {
    const handleStorageChange = (
      changes: { [key: string]: chrome.storage.StorageChange },
      areaName: string,
    ) => {
      if (areaName !== 'local') return; // config migrasi ke storage.local
      if (changes.extensionConfig) {
        const cfg = changes.extensionConfig.newValue;
        if (cfg) {
          setEnabled(cfg.extensionEnabled);
          setRole(cfg.currentRole);
          setFeatures(configToToggles(cfg.features || {}));
          if (cfg.features) {
            setFeaturesList(configToFeatureList(cfg.features));
          }
        }
      }
      if (changes.extensionCustomUrls) {
        setUrls(changes.extensionCustomUrls.newValue ?? []);
      }
    };
    chrome.storage.onChanged.addListener(handleStorageChange);
    return () => chrome.storage.onChanged.removeListener(handleStorageChange);
  }, []);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2500);
  }, []);

  const handleToggleExtension = useCallback(() => {
    const next = !enabled;
    setEnabled(next);
    sendMessage<'TOGGLE_EXTENSION'>({ type: MessageTypes.TOGGLE_EXTENSION, enabled: next }).catch(
      () => showToast('Gagal mengubah status extension'),
    );
    showToast(next ? 'Extension diaktifkan' : 'Extension dinonaktifkan');
  }, [enabled, showToast]);

  const handleRoleChange = useCallback(
    (newRole: Role) => {
      setRole(newRole);
      sendMessage<'SET_ROLE'>({ type: MessageTypes.SET_ROLE, role: newRole }).catch(() =>
        showToast('Gagal mengubah role'),
      );
    },
    [showToast],
  );

  const handleFeatureToggle = useCallback(
    (key: string, val: boolean) => {
      const next = { ...features, [key]: val };
      setFeatures(next);
      sendMessage<'TOGGLE_FEATURE'>({ type: MessageTypes.TOGGLE_FEATURE, key, enabled: val }).catch(
        () => {
          setFeatures((prev) => ({ ...prev, [key]: !val }));
          showToast('Gagal mengubah fitur — state dikembalikan');
        },
      );
      showToast(val ? `${key} diaktifkan` : `${key} dinonaktifkan`);
    },
    [features, showToast],
  );

  const handleAddUrl = useCallback(
    (url: string) => {
      const id = 'url-' + Date.now();
      const next = [...urls, { id, url, enabled: true, isDefault: false } as CustomUrl];
      setUrls(next);
      sendMessage<'ADD_URL'>({ type: MessageTypes.ADD_URL, url }).catch(() =>
        showToast('Gagal menambah domain'),
      );
      showToast('Domain ditambahkan');
    },
    [urls, showToast],
  );

  const handleRemoveUrl = useCallback(
    (id: string) => {
      const next = urls.filter((u) => u.id !== id);
      setUrls(next);
      sendMessage<'DELETE_URL'>({ type: MessageTypes.DELETE_URL, id }).catch(() =>
        showToast('Gagal menghapus domain'),
      );
      showToast('Domain dihapus');
    },
    [urls, showToast],
  );

  const handleToggleUrl = useCallback(
    (id: string, val: boolean) => {
      const next = urls.map((u) => (u.id === id ? { ...u, enabled: val } : u));
      setUrls(next);
      sendMessage<'TOGGLE_URL'>({ type: MessageTypes.TOGGLE_URL, id, enabled: val }).catch(() =>
        showToast('Gagal mengubah domain'),
      );
    },
    [urls, showToast],
  );

  const handleModeChange = useCallback(
    (key: string, mode: string) => {
      sendMessage<'CHANGE_FEATURE_MODE'>({
        type: MessageTypes.CHANGE_FEATURE_MODE,
        key,
        mode,
      }).catch(() => showToast('Gagal mengubah mode'));
      showToast('Mode berhasil diubah');
    },
    [showToast],
  );

  const handleReload = useCallback(() => {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs[0]?.id) chrome.tabs.reload(tabs[0].id);
    });
  }, []);

  const handleReset = useCallback(() => {
    if (!confirm('Apakah Anda yakin ingin mereset ke pengaturan default?')) return;
    sendMessage<'RESET_CONFIG'>({ type: MessageTypes.RESET_CONFIG })
      .then(() => {
        setFeatures({});
        setUrls(DEFAULT_URLS);
        setRole('admin');
        setEnabled(true);
        showToast('Reset ke default');
        handleReload();
      })
      .catch(() => {
        showToast('Gagal mereset konfigurasi');
      });
  }, [handleReload, showToast]);

  return (
    <ErrorBoundary>
      <div className="flex flex-col h-full bg-background">
        {/* Header */}
        <div className="shrink-0 px-4 py-2.5 border-b border-border bg-background space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-md bg-[#2469f0] flex items-center justify-center">
                <span className="text-white text-md-xs font-bold">M</span>
              </div>
              <span className="text-md-sm font-semibold text-foreground">MORBIS Ext</span>
              {getVersionBadge() && (
                <span className="text-[10px] font-semibold text-blue-700 bg-blue-50 dark:bg-blue-900/30 dark:text-blue-300 px-1.5 py-0.5 rounded-full">
                  {getVersionBadge()}
                </span>
              )}
            </div>
            <div className="flex items-center gap-1">
              <button
                onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
                className="p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-accent transition-colors duration-150 [touch-action:manipulation] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1"
                aria-label={resolved ? 'Gunakan tema terang' : 'Gunakan tema gelap'}
                title="Toggle dark mode"
              >
                {resolved ? (
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                  >
                    <circle cx="12" cy="12" r="5" />
                    <path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42" />
                  </svg>
                ) : (
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                  >
                    <path d="M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z" />
                  </svg>
                )}
              </button>
            </div>
          </div>

          <div className="relative">
            <svg
              className="absolute left-2.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none"
              aria-hidden="true"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              viewBox="0 0 24 24"
            >
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.35-4.35" />
            </svg>
            <input
              type="search"
              value={globalSearch}
              onChange={(e) => {
                const v = e.target.value;
                setGlobalSearch(v);
                const q = v.trim().toLowerCase();
                if (!q) return;
                if (
                  q.length >= 2 &&
                  ('domain & sistem'.includes(q) || 'pengaturan domain'.includes(q))
                ) {
                  setActiveTab('domain');
                } else {
                  setActiveTab('features');
                }
              }}
              placeholder="Cari menu / fitur..."
              aria-label="Cari menu atau fitur"
              className="w-full h-9 rounded-md border border-input bg-background pl-8 pr-3 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1"
            />
          </div>
        </div>

        {/* Status Card — tetap terlihat saat daftar fitur di-scroll */}
        <div className="shrink-0 px-4 py-3 bg-background">
          <StatusCard
            enabled={enabled}
            role={role}
            onToggle={handleToggleExtension}
            onRoleChange={handleRoleChange}
          />
        </div>

        {/* Tabs ringkas: Aksi Halaman tetap ada di dalam tab Fitur */}
        <div
          className="shrink-0 flex gap-0 px-4 border-b border-border bg-background"
          role="tablist"
          aria-label="Navigasi sidepanel"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'features'}
            aria-controls="sidepanel-content"
            onClick={() => setActiveTab('features')}
            className={`px-4 py-2 text-md-sm font-medium border-b-2 transition-colors duration-150 -mb-px [touch-action:manipulation] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 ${
              activeTab === 'features'
                ? 'text-[#2469f0] border-[#2469f0]'
                : 'text-muted-foreground border-transparent hover:text-foreground'
            }`}
          >
            Fitur
            {pageContext && (
              <>
                <span
                  aria-hidden="true"
                  className="size-1.5 ml-1.5 bg-primary rounded-full inline-block animate-pulse shrink-0"
                />
                <span className="sr-only"> — aksi halaman tersedia</span>
              </>
            )}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'domain'}
            aria-controls="sidepanel-content"
            onClick={() => setActiveTab('domain')}
            className={`px-4 py-2 text-md-sm font-medium border-b-2 transition-colors duration-150 -mb-px [touch-action:manipulation] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 ${
              activeTab === 'domain'
                ? 'text-[#2469f0] border-[#2469f0]'
                : 'text-muted-foreground border-transparent hover:text-foreground'
            }`}
          >
            Domain &amp; Sistem
          </button>
        </div>

        {/* Content */}
        <div
          id="sidepanel-content"
          role="tabpanel"
          className="flex-1 min-h-0 overflow-y-auto px-4 py-3"
        >
          {activeTab === 'features' && (
            <div className="space-y-4">
              <FeaturesPanel
                features={featuresList}
                enabledFeatures={features}
                role={role}
                disabled={!enabled}
                pathname={pagePath}
                search={globalSearch}
                onSearchChange={(v) => {
                  setGlobalSearch(v);
                  if (v.trim()) setActiveTab('features');
                }}
                onToggle={handleFeatureToggle}
                onModeChange={handleModeChange}
              />
              <section aria-label="Aksi Halaman" className="pt-3 border-t border-border">
                <h2 className="text-md-xs font-semibold uppercase tracking-wide text-muted-foreground mb-2">
                  Aksi Halaman
                </h2>
                <div className="space-y-4">
                  {pageContext?.feature === 'mKlaimDetail' &&
                    tabId &&
                    (features.batchUpload !== false || features.batchDelete !== false) && (
                      <div className="space-y-4">
                        <div
                          className="flex p-1 bg-muted rounded-lg"
                          role="group"
                          aria-label="Jenis aksi dokumen"
                        >
                          {features.batchUpload !== false && (
                            <button
                              type="button"
                              aria-pressed={toolsSubTab === 'upload'}
                              onClick={() => setToolsSubTab('upload')}
                              className={`flex-1 py-1 text-[11px] font-semibold rounded-md transition-colors duration-150 [touch-action:manipulation] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 ${
                                toolsSubTab === 'upload'
                                  ? 'bg-background text-foreground shadow-sm'
                                  : 'text-muted-foreground hover:text-foreground'
                              }`}
                            >
                              Upload Dokumen
                            </button>
                          )}
                          {features.batchDelete !== false && (
                            <button
                              type="button"
                              aria-pressed={toolsSubTab === 'delete'}
                              onClick={() => setToolsSubTab('delete')}
                              className={`flex-1 py-1 text-[11px] font-semibold rounded-md transition-colors duration-150 [touch-action:manipulation] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 ${
                                toolsSubTab === 'delete'
                                  ? 'bg-background text-foreground shadow-sm'
                                  : 'text-muted-foreground hover:text-foreground'
                              }`}
                            >
                              Hapus Dokumen
                            </button>
                          )}
                        </div>
                        {toolsSubTab === 'upload' && features.batchUpload !== false ? (
                          <BatchUploadPanel tabId={tabId} />
                        ) : features.batchDelete !== false ? (
                          <BatchDeletePanel tabId={tabId} />
                        ) : (
                          <BatchUploadPanel tabId={tabId} />
                        )}
                      </div>
                    )}
                  {pageContext?.feature === 'batchUpload' && tabId && (
                    <BatchUploadPanel tabId={tabId} />
                  )}
                  {pageContext?.feature === 'batchDelete' && tabId && (
                    <BatchDeletePanel tabId={tabId} />
                  )}
                  {pageContext?.feature === 'consultationDetail' && pageContext?.data && (
                    <ConsultationDetailPanel data={pageContext.data as Record<string, string>} />
                  )}
                  {pageContext?.feature === 'consultationInfo' && pageContext?.data && (
                    <ConsultationInfoPanel data={pageContext.data as Record<string, string>} />
                  )}
                  {(!pageContext || !tabId) && (
                    <div className="text-center py-12 px-4 space-y-2.5">
                      <div className="size-10 rounded-full bg-accent flex items-center justify-center mx-auto text-muted-foreground">
                        <svg
                          className="size-5"
                          aria-hidden="true"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2.5"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                          />
                        </svg>
                      </div>
                      <h3 className="text-md-sm font-semibold text-foreground">
                        Tidak Ada Aksi Halaman
                      </h3>
                      <p className="text-md-xs text-muted-foreground leading-relaxed">
                        Buka halaman detail rekam medis pasien di SIMRS Morbis untuk mengaktifkan
                        peralatan halaman (batch upload / batch delete).
                      </p>
                    </div>
                  )}
                </div>
              </section>
            </div>
          )}
          {activeTab === 'domain' && (
            <DomainPanel
              urls={urls}
              onAdd={handleAddUrl}
              onRemove={handleRemoveUrl}
              onToggle={handleToggleUrl}
            />
          )}
        </div>

        {/* Footer — tetap terlihat saat daftar fitur di-scroll */}
        <div className="shrink-0 bg-background">
          <Footer onReload={handleReload} onReset={handleReset} />
        </div>

        {/* Toast */}
        {toast && (
          <div
            className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 animate-slide-up"
            role="alert"
          >
            <div className="px-4 py-2 bg-foreground text-background text-md-sm rounded-lg shadow-lg">
              {toast}
            </div>
          </div>
        )}
      </div>
    </ErrorBoundary>
  );
}
