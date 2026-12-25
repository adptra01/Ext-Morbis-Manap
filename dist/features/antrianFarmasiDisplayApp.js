"use strict";
var __morbis_feature = (() => {
  // src/shared/messaging.ts
  function sendMessage(message) {
    return new Promise((resolve, reject) => {
      let settled = false;
      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          reject(new Error("Chrome message timeout"));
        }
      }, 15e3);
      chrome.runtime.sendMessage(message, (response) => {
        const callbackError = chrome.runtime.lastError;
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        if (callbackError) {
          reject(callbackError);
          return;
        }
        const r = response;
        if (r?.success === false || r?.error) {
          reject(new Error(r.error || "Permintaan ditolak background"));
          return;
        }
        resolve(r);
      });
    });
  }

  // src/features/shared/farmasiBase.ts
  var FARMASI_APP_BASE = "http://dev.rsudkotajambi.id/rs";
  var FARMASI_ALLOWED_HOSTS = [
    "dev.rsudkotajambi.id",
    "103.147.236.138",
    "192.168.8.4",
    "localhost",
    "127.0.0.1"
  ];
  var FARMASI_ALLOWED_SUFFIXES = [".rsudkotajambi.id", ".ddev.site"];
  function isAllowedFarmasiBase(url) {
    try {
      const u = new URL(url);
      if (u.protocol !== "http:" && u.protocol !== "https:") return false;
      const h = u.hostname.toLowerCase();
      if (FARMASI_ALLOWED_HOSTS.includes(h)) return true;
      return FARMASI_ALLOWED_SUFFIXES.some((s) => h.endsWith(s));
    } catch {
      return false;
    }
  }

  // src/features/shared/farmasiQueueSync.ts
  var cachedBase = null;
  var basePromise = null;
  async function storedBaseCandidates() {
    try {
      const result = await chrome.storage.local.get("extensionCustomUrls");
      const urls = (result.extensionCustomUrls ?? []).filter((u) => u.url && u.enabled !== false);
      return urls.map((u) => u.url.replace(/\/+$/, "") + "/rs");
    } catch {
      return [];
    }
  }
  var FALLBACK_CANDIDATES = ["http://dev.rsudkotajambi.id/rs", "http://103.147.236.138/rs"];
  async function queueApiFetch(url, method, body) {
    return sendMessage({ type: "QUEUE_API", url, method, body });
  }
  function withTimeout(p, ms) {
    return new Promise((resolve, reject) => {
      const tid = setTimeout(() => reject(new Error("timeout")), ms);
      p.then((v) => {
        clearTimeout(tid);
        resolve(v);
      }).catch((e) => {
        clearTimeout(tid);
        reject(e);
      });
    });
  }
  function farmasiAppBase() {
    try {
      const ov = localStorage.getItem("ext-farmasi-app-base");
      if (ov && isAllowedFarmasiBase(ov)) {
        const b = ov.replace(/\/+$/, "");
        if (cachedBase !== b) {
          cachedBase = b;
          basePromise = null;
        }
        return b;
      }
    } catch {
    }
    if (cachedBase) return cachedBase;
    return FARMASI_APP_BASE;
  }
  function probeFarmasiAppBase() {
    if (basePromise) return basePromise;
    basePromise = (async () => {
      try {
        const ov = localStorage.getItem("ext-farmasi-app-base");
        if (ov && isAllowedFarmasiBase(ov)) return ov.replace(/\/+$/, "");
      } catch {
      }
      const stored = await storedBaseCandidates();
      const candidates = [.../* @__PURE__ */ new Set([...stored, ...FALLBACK_CANDIDATES])];
      for (const base of candidates) {
        try {
          const r = await withTimeout(
            queueApiFetch(base + "/api/queue/lookup?resep_id=probe", "GET"),
            2500
          );
          const ct = r.contentType || "";
          if ((r.status === 200 || r.status === 422) && ct.includes("application/json")) {
            cachedBase = base;
            return base;
          }
        } catch {
        }
      }
      return FARMASI_APP_BASE;
    })();
    return basePromise;
  }
  var RETRY_KEY = "ext-queue-retry-queue";
  async function getRetryQueue() {
    try {
      return (await chrome.storage.local.get(RETRY_KEY))[RETRY_KEY] ?? [];
    } catch {
      return [];
    }
  }
  async function removeFromRetryQueue(eventId) {
    try {
      const existing = (await chrome.storage.local.get(RETRY_KEY))[RETRY_KEY] ?? [];
      const filtered = existing.filter((item) => item.event_id !== eventId);
      await chrome.storage.local.set({ [RETRY_KEY]: filtered });
    } catch {
    }
  }
  async function flushRetryQueue() {
    const pending = await getRetryQueue();
    if (!pending.length) return;
    for (const item of [...pending]) {
      try {
        const result = await pushQueueEventDirect(item);
        if (result.ok) {
          await removeFromRetryQueue(item.event_id);
          console.log("[MORBIS Ext] retry queue sukses:", item.event, item.queue_number ?? "");
        }
      } catch (e) {
        const msg = e.message ?? "";
        if (msg.includes("HTTP 404") || msg.includes("HTTP 422")) {
          await removeFromRetryQueue(item.event_id);
          console.log(
            "[MORBIS Ext] retry queue buang (stale):",
            item.event,
            item.queue_number ?? "",
            msg
          );
        }
      }
    }
  }
  async function pushQueueEventDirect(p) {
    const body = { ...p };
    if (p.event === "ENQUEUE") delete body.queue_number;
    const base = await probeFarmasiAppBase();
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 8e3);
    const res = await fetch(base + "/api/queue/events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
      credentials: "omit",
      signal: ctrl.signal
    });
    clearTimeout(t);
    if (!res.ok) throw new Error("HTTP " + res.status);
    const j = await res.json();
    return { ok: !!j.ok, queue_number: j.queue?.queue_number };
  }
  setInterval(() => void flushRetryQueue(), 1e4);
  function whenAntrianFarmasiActive(cb, timeoutMs = 5e3) {
    const el = document.documentElement;
    const t0 = Date.now();
    const iv = window.setInterval(() => {
      const state = el.getAttribute("data-ext-antrian-farmasi");
      if (state === "1") {
        window.clearInterval(iv);
        cb();
      } else if (state === "0") {
        window.clearInterval(iv);
      } else if (Date.now() - t0 > timeoutMs) {
        window.clearInterval(iv);
        showFeatureGateNotif();
      }
    }, 200);
  }
  function showFeatureGateNotif() {
    if (!document.body) return;
    if (document.getElementById("ext-feature-gate-notif")) return;
    const banner = document.createElement("div");
    banner.id = "ext-feature-gate-notif";
    banner.textContent = "\u26A0\uFE0F Fitur antrian tidak aktif \u2014 muat ulang halaman (F5)";
    banner.style.cssText = "position:fixed;top:8px;right:8px;z-index:999999;background:#dc3545;color:#fff;padding:8px 16px;border-radius:6px;font:13px system-ui,sans-serif;box-shadow:0 2px 8px rgba(0,0,0,.2);";
    document.body.appendChild(banner);
    setTimeout(() => banner.remove(), 1e4);
  }

  // src/features/shared/featureGate.ts
  var STORAGE_KEY = "extensionConfig";
  function decideFeatureGate(key, config, role) {
    if (config?.extensionEnabled === false) return false;
    const entry = config?.features?.[key];
    if (!entry) return true;
    if (entry.enabled === false) return false;
    const r = role ?? config?.currentRole ?? "admin";
    if (r === "admin") return true;
    const allowed = entry.allowedRoles;
    if (!Array.isArray(allowed) || allowed.length === 0) return true;
    return allowed.includes(r);
  }
  async function isFeatureEnabled(key) {
    try {
      const resp = await chrome.runtime.sendMessage({ type: "GET_CONFIG" });
      if (resp?.config) return decideFeatureGate(key, resp.config);
    } catch {
    }
    try {
      const store = await chrome.storage.local.get(STORAGE_KEY);
      const cfg = store?.[STORAGE_KEY] ?? null;
      return decideFeatureGate(key, cfg);
    } catch {
      return true;
    }
  }
  function whenFeatureEnabled(key, fn) {
    isFeatureEnabled(key).then((ok) => {
      if (!ok) return;
      try {
        fn();
      } catch (e) {
        console.error(`[featureGate:${key}] gagal jalan:`, e);
      }
    }).catch((e) => console.error(`[featureGate:${key}] gagal baca config:`, e));
  }

  // src/features/antrianFarmasiDisplayApp.ts
  var TARGETS = {
    calls: { url: farmasiAppBase() + "/antrian-farmasi", label: "panggilan aktif" },
    waiting: { url: farmasiAppBase() + "/antrian-farmasi-menunggu", label: "antrian menunggu" }
  };
  whenFeatureEnabled("antrianFarmasi", function() {
    let currentMode = "calls";
    let iframe = null;
    let corner = null;
    function blockNativeAudio() {
      try {
        const origPlay = HTMLMediaElement.prototype.play;
        HTMLMediaElement.prototype.play = function() {
          return Promise.resolve();
        };
        const muteAll = () => {
          document.querySelectorAll("audio, video").forEach((el) => {
            const m = el;
            m.muted = true;
            m.pause();
            void origPlay;
          });
        };
        muteAll();
        new MutationObserver(muteAll).observe(document.documentElement, {
          childList: true,
          subtree: true
        });
      } catch {
      }
    }
    function setMode(mode) {
      if (!mode || !TARGETS[mode]) return;
      if (mode === currentMode) return;
      currentMode = mode;
      const t = TARGETS[mode];
      if (iframe) iframe.src = t.url;
      if (corner) corner.textContent = "display: " + t.label + " (" + t.url + ")";
    }
    function takeOver() {
      if (document.getElementById("ext-farmasi-display-app")) return;
      const t = TARGETS[currentMode];
      const app = document.createElement("div");
      app.id = "ext-farmasi-display-app";
      app.style.cssText = "position:fixed;inset:0;z-index:2147483647;background:#fff;";
      iframe = document.createElement("iframe");
      iframe.src = t.url;
      iframe.style.cssText = "width:100%;height:100%;border:0;";
      iframe.title = "Display Antrian Farmasi";
      iframe.setAttribute("allow", "autoplay");
      iframe.setAttribute("allowfullscreen", "");
      app.appendChild(iframe);
      corner = document.createElement("div");
      corner.style.cssText = "position:fixed;bottom:8px;right:12px;font:11px/1.4 system-ui,sans-serif;color:#adb5cd;z-index:1;background:rgba(255,255,255,.7);padding:2px 8px;border-radius:6px;";
      corner.textContent = "display: " + t.label + " (" + t.url + ")";
      app.appendChild(corner);
      (document.body || document.documentElement).appendChild(app);
      document.body.style.overflow = "hidden";
      try {
        const ch = new BroadcastChannel("morbis-antrian-display");
        ch.onmessage = (ev) => {
          if (ev.data?.type === "setDisplay") setMode(ev.data.mode);
        };
      } catch {
      }
    }
    blockNativeAudio();
    const start = () => {
      if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", takeOver, { once: true });
      } else {
        takeOver();
      }
    };
    whenAntrianFarmasiActive(start);
  });
})();
