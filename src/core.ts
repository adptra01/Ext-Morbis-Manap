import type { Role, ExtensionConfig, CustomUrl, MessagePayload } from './types.js';

export const ROLES: Record<string, Role> = {
  CASEMIX: 'casemix',
  KASIR: 'kasir',
  DOKTER: 'dokter',
  APOTEK: 'apotek',
  ADMIN: 'admin',
  LABOR: 'labor',
  PENDAFTARAN: 'pendaftaran',
  IGD: 'igd',
};

declare global {
  interface Window {
    ExtensionCore: typeof ExtensionCore;
  }
}

let currentConfig: ExtensionConfig | null = null;
let isExtensionEnabled = true;

function log(...args: unknown[]): void {
  console.log('[MORBIS Ext]', ...args);
}

async function loadConfig(): Promise<ExtensionConfig> {
  // Minta ke background dulu: background.loadConfig() menjalankan
  // migrateConfig (backfill key fitur baru + roles), jadi content script tak
  // pernah melihat config basi yang membuat fitur baru selalu "skipped".
  try {
    const resp = await chrome.runtime.sendMessage({ type: 'GET_CONFIG' });
    if (resp?.config) {
      currentConfig = resp.config as ExtensionConfig;
      isExtensionEnabled = currentConfig.extensionEnabled;
      log('Config loaded (migrated), role:', currentConfig.currentRole);
      return currentConfig;
    }
  } catch {
    /* background tidur/unreachable → fallback baca langsung di bawah */
  }
  try {
    const result = (await chrome.storage.local.get('extensionConfig')) as {
      extensionConfig?: ExtensionConfig;
    };
    currentConfig = result.extensionConfig ?? null;
    if (!currentConfig) {
      currentConfig = { extensionEnabled: true, currentRole: 'admin', features: {} };
    }
    isExtensionEnabled = currentConfig.extensionEnabled;
    log('Config loaded, role:', currentConfig.currentRole);
    return currentConfig;
  } catch (error) {
    console.error('[MORBIS Ext] Error loading config:', error);
    currentConfig = { extensionEnabled: true, currentRole: 'admin', features: {} };
    isExtensionEnabled = true;
    return currentConfig;
  }
}

async function loadCustomUrls(): Promise<CustomUrl[]> {
  try {
    const result = (await chrome.storage.local.get('extensionCustomUrls')) as {
      extensionCustomUrls?: CustomUrl[];
    };
    const saved = result.extensionCustomUrls;
    const defaults: CustomUrl[] = [
      { id: 'default-1', url: 'http://192.168.8.4', enabled: true, isDefault: true },
      { id: 'default-2', url: 'http://103.147.236.140', enabled: true, isDefault: true },
    ];
    if (!saved) return defaults;
    const merged = structuredClone(defaults) as CustomUrl[];
    saved.forEach(function (u) {
      if (!u.isDefault) merged.push(u);
    });
    merged.forEach(function (u) {
      const m = saved.find(function (s) {
        return s.id === u.id;
      });
      if (m && u.isDefault) u.enabled = m.enabled;
    });
    return merged;
  } catch (error) {
    console.error('[MORBIS Ext] Error loading URLs:', error);
    return [];
  }
}

async function saveCustomUrls(_urls: CustomUrl[]): Promise<void> {
  log('Custom URLs saved via background');
}

async function saveConfig(config: ExtensionConfig): Promise<void> {
  currentConfig = config;
  log('Config saved via background');
}

function getCurrentRole(): Role {
  return currentConfig?.currentRole ?? 'admin';
}

async function setCurrentRole(role: Role): Promise<Role> {
  if (!currentConfig) await loadConfig();
  try {
    await chrome.runtime.sendMessage({ type: 'SET_ROLE', role: role } as MessagePayload);
  } catch {
    if (currentConfig) {
      await chrome.storage.local.set({ extensionConfig: { ...currentConfig, currentRole: role } });
    }
  }
  if (currentConfig) {
    currentConfig.currentRole = role;
  }
  log('Role changed to:', role);
  return role;
}

// Alias modul mark lama → fitur gabungan (config satu kunci: mKlaimMarks).
const MARK_MODULES = new Set([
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

function isFeatureAllowed(featureKey: string, role?: Role): boolean {
  const key = MARK_MODULES.has(featureKey) ? 'mKlaimMarks' : featureKey;
  if (!role) role = getCurrentRole();
  if (role === 'admin') return true;
  return currentConfig?.features?.[key]?.allowedRoles?.includes(role) ?? false;
}

export const ExtensionCore = {
  ROLES,
  getCurrentRole,
  setCurrentRole,
  isFeatureAllowed,
  getConfig: (): ExtensionConfig | null => currentConfig,
};

// Toggle fitur & role harus langsung berlaku — semua fitur membaca config
// sekali saat load (init.ts set atribut data-ext-* sekali, featureModules
// dijalankan sekali). Jadi satu-satunya cara konsisten: reload.
// Dua sumber, satu eksekusi (guard `reloading`):
//   1. chrome.storage.onChanged — jalan di SEMUA tab, termasuk saat toggle
//      dari sidepanel (background dulu hanya kirim ke tab ber-URL cocok).
//   2. pesan CONFIG_CHANGED dari background — fallback lama, dipertahankan.
let reloading = false;
function reloadForConfigChange(reason: string): void {
  if (reloading) return;
  reloading = true;
  log('Config changed (' + reason + '), reloading...');
  window.location.reload();
}

chrome.storage.onChanged.addListener(function (changes, area) {
  if (area === 'local' && changes['extensionConfig']) reloadForConfigChange('storage');
});

chrome.runtime.onMessage.addListener(function (message: MessagePayload) {
  if (message.type === 'CONFIG_CHANGED') reloadForConfigChange('message');
});

// Expose shared globals on window for feature modules & init (esbuild wraps in IIFE)
const _window = window as unknown as Record<string, unknown>;
_window.ExtensionCore = ExtensionCore;
// JANGAN reset featureModules begitu saja: bila content script ter-inject >1× di
// dokumen sama (overlap pattern manifest / SPA re-inject), core kedua yang reset
// akan MENELAN modul yang sudah didaftarkan fitur entry pertama — modul lenyap
// sebelum init sempat menjalankannya. Inisialisasi hanya bila belum ada; entry
// kedua jadi idempoten. (Setiap dokumen baru punya isolated-world segar → tidak
// ada staleness antar-halaman.)
if (typeof _window.featureModules === 'undefined') {
  _window.featureModules = {};
}

// Use getters so window values reflect live changes (not snapshots)
Object.defineProperty(_window, 'currentConfig', {
  get: () => currentConfig,
  configurable: true,
  enumerable: true,
});
Object.defineProperty(_window, 'isExtensionEnabled', {
  get: () => isExtensionEnabled,
  configurable: true,
  enumerable: true,
});

_window.loadConfig = loadConfig;
_window.loadCustomUrls = loadCustomUrls;
_window.saveConfig = saveConfig;
_window.saveCustomUrls = saveCustomUrls;
_window.log = log;
_window.ROLES = ROLES;

export {
  currentConfig,
  isExtensionEnabled,
  loadConfig,
  loadCustomUrls,
  saveConfig,
  saveCustomUrls,
  log,
};
