import type { Role, ExtensionConfig, CustomUrl } from './types';

export const MessageTypes = {
  GET_ALL: 'GET_ALL',
  GET_CONFIG: 'GET_CONFIG',
  GET_URLS: 'GET_URLS',
  SET_ROLE: 'SET_ROLE',
  TOGGLE_EXTENSION: 'TOGGLE_EXTENSION',
  TOGGLE_FEATURE: 'TOGGLE_FEATURE',
  CHANGE_FEATURE_MODE: 'CHANGE_FEATURE_MODE',
  RESET_CONFIG: 'RESET_CONFIG',
  ADD_URL: 'ADD_URL',
  DELETE_URL: 'DELETE_URL',
  TOGGLE_URL: 'TOGGLE_URL',
  OPEN_SIDE_PANEL: 'OPEN_SIDE_PANEL',
  // Content script → Background: buka halaman ekstensi (tab baru). window.open
  // dari halaman web ke chrome-extension:// diblokir Brave/Chrome.
  OPEN_PRINT_DOSSIER: 'OPEN_PRINT_DOSSIER',
  CONFIG_CHANGED: 'CONFIG_CHANGED',

  // --- Batch feature actions (content script ↔ side panel via background proxy) ---
  PAGE_CONTEXT: 'PAGE_CONTEXT',
  GET_PAGE_CONTEXT: 'GET_PAGE_CONTEXT',
  TAB_ACTION: 'TAB_ACTION',
  TAB_ACTION_RESULT: 'TAB_ACTION_RESULT',
  BATCH_UPLOAD_ACTION: 'BATCH_UPLOAD_ACTION',
  BATCH_DELETE_ACTION: 'BATCH_DELETE_ACTION',
  PROXY_FETCH: 'PROXY_FETCH',
  // Queue API via service worker (PNA-immune): content script → background →
  // server antrian. SW punya host_permissions http://*/* sehingga fetch ke server
  // lokal/privat (192.168.x) dari halaman HTTP publik TIDAK diblokir PNA.
  QUEUE_API: 'QUEUE_API',
  // TTS: content script → background service worker → local TTS service.
  // SW fetch bebas PNA/CORS halaman (host_permissions http://*/*) sehingga
  // halaman HTTP publik MORBIS bisa ambil MP3 dari 127.0.0.1:8765.
  TTS_LOCAL: 'TTS_LOCAL',
  // Antrean mark durable: konten meminta SW mengirim sekarang (bukan
  // menunggu alarm). SW menjawab {sent, failed, pending}.
  MARKS_FLUSH: 'MARKS_FLUSH',
} as const;

export type MessageType = (typeof MessageTypes)[keyof typeof MessageTypes];

type RequestMap = {
  GET_ALL: { type: 'GET_ALL' };
  GET_CONFIG: { type: 'GET_CONFIG' };
  GET_URLS: { type: 'GET_URLS' };
  SET_ROLE: { type: 'SET_ROLE'; role: Role };
  TOGGLE_EXTENSION: { type: 'TOGGLE_EXTENSION'; enabled: boolean };
  TOGGLE_FEATURE: { type: 'TOGGLE_FEATURE'; key: string; enabled: boolean };
  CHANGE_FEATURE_MODE: { type: 'CHANGE_FEATURE_MODE'; key: string; mode: string };
  RESET_CONFIG: { type: 'RESET_CONFIG' };
  ADD_URL: { type: 'ADD_URL'; url: string };
  DELETE_URL: { type: 'DELETE_URL'; id: string };
  TOGGLE_URL: { type: 'TOGGLE_URL'; id: string; enabled: boolean };
  OPEN_SIDE_PANEL: { type: 'OPEN_SIDE_PANEL' };
  OPEN_PRINT_DOSSIER: { type: 'OPEN_PRINT_DOSSIER'; html: string };
  CONFIG_CHANGED: { type: 'CONFIG_CHANGED' };

  // Content script → Background: notify page state
  PAGE_CONTEXT: { type: 'PAGE_CONTEXT'; feature: string; data: Record<string, unknown> };

  // Side panel → Background: get current tab context
  GET_PAGE_CONTEXT: { type: 'GET_PAGE_CONTEXT' };

  // Side panel → Background → Content script: execute action
  TAB_ACTION: { type: 'TAB_ACTION'; action: string; payload: unknown };

  // Content script → Background → Side panel: action result
  TAB_ACTION_RESULT: { type: 'TAB_ACTION_RESULT'; action: string; data: unknown };

  // Proxy fetch (side panel → background: fetch HTML from hospital server)
  PROXY_FETCH: { type: 'PROXY_FETCH'; url: string; method: string; data: Record<string, string> };

  // Queue API proxied through service worker (PNA-immune). body optional JSON.
  QUEUE_API: {
    type: 'QUEUE_API';
    url: string;
    method?: string;
    body?: unknown;
  };

  // TTS local: content script → background → 127.0.0.1:8765/tts → MP3 bytes
  TTS_LOCAL: { type: 'TTS_LOCAL'; text: string };

  // Kirim antrean mark sekarang (idempoten).
  MARKS_FLUSH: { type: 'MARKS_FLUSH'; mode?: 'farmasi' | 'non-farmasi'; limit?: number };

  // Batch actions
  BATCH_UPLOAD_ACTION: { type: 'BATCH_UPLOAD_ACTION'; payload: unknown };
  BATCH_DELETE_ACTION: { type: 'BATCH_DELETE_ACTION'; payload: unknown };
};

type ResponseMap = {
  GET_ALL: { config: ExtensionConfig; urls: CustomUrl[]; defaultConfig: ExtensionConfig };
  GET_CONFIG: { config: ExtensionConfig };
  GET_URLS: { urls: CustomUrl[] };
  SET_ROLE: { success: boolean };
  TOGGLE_EXTENSION: { success: boolean };
  TOGGLE_FEATURE: { success: boolean };
  CHANGE_FEATURE_MODE: { success: boolean };
  RESET_CONFIG: { success: boolean };
  ADD_URL: { success: boolean };
  DELETE_URL: { success: boolean };
  TOGGLE_URL: { success: boolean };
  OPEN_SIDE_PANEL: { success: boolean };
  OPEN_PRINT_DOSSIER: { success: boolean };
  CONFIG_CHANGED: { success: boolean };

  PAGE_CONTEXT: { success: boolean };
  GET_PAGE_CONTEXT: { context: { feature: string; data: Record<string, unknown> } | null };
  TAB_ACTION: { success: boolean };
  TAB_ACTION_RESULT: { success: boolean };
  BATCH_UPLOAD_ACTION: { success: boolean };
  BATCH_DELETE_ACTION: { success: boolean };
  PROXY_FETCH: { success: boolean; html?: string; error?: string };
  QUEUE_API: { ok: boolean; status?: number; contentType?: string; data?: unknown; error?: string };
  TTS_LOCAL: { ok: boolean; mime?: string; data?: string; reason?: string };
  MARKS_FLUSH: {
    ok: boolean;
    sent?: number;
    failed?: number;
    pending?: number;
    locked?: boolean;
    error?: string;
  };
};

export function sendMessage<T extends MessageType>(
  message: RequestMap[T],
): Promise<ResponseMap[T]> {
  return new Promise((resolve, reject) => {
    let settled = false;
    // Handler yang lupa sendResponse tidak boleh menggantung promise selamanya.
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        reject(new Error('Chrome message timeout'));
      }
    }, 15000);
    chrome.runtime.sendMessage(message, (response) => {
      // `lastError` WAJIB dibaca di awal callback — kalau timeout menang dulu
      // dan callback datang belakangan, Chrome tetap log "Unchecked
      // runtime.lastError" ke console ekstensi.
      const callbackError = chrome.runtime.lastError;
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (callbackError) {
        reject(callbackError);
        return;
      }
      const r = response as (ResponseMap[T] & { success?: boolean; error?: string }) | undefined;
      if (r?.success === false || r?.error) {
        reject(new Error(r.error || 'Permintaan ditolak background'));
        return;
      }
      resolve(r as ResponseMap[T]);
    });
  });
}

export type MessageHandler = (
  message: { type: string },
  sender: chrome.runtime.MessageSender,
  sendResponse: (response?: unknown) => void,
) => boolean | void;

export function isValidMessageType(type: string): type is MessageType {
  return Object.values(MessageTypes).includes(type as MessageType);
}
