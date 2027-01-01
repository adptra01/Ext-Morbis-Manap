// MORBIS Ext Unofficial - background.js (Built with esbuild)
"use strict";
var __morbis_bg = (() => {
  // src/shared/messaging.ts
  var MessageTypes = {
    GET_ALL: "GET_ALL",
    GET_CONFIG: "GET_CONFIG",
    GET_URLS: "GET_URLS",
    SET_ROLE: "SET_ROLE",
    TOGGLE_EXTENSION: "TOGGLE_EXTENSION",
    TOGGLE_FEATURE: "TOGGLE_FEATURE",
    CHANGE_FEATURE_MODE: "CHANGE_FEATURE_MODE",
    RESET_CONFIG: "RESET_CONFIG",
    ADD_URL: "ADD_URL",
    DELETE_URL: "DELETE_URL",
    TOGGLE_URL: "TOGGLE_URL",
    OPEN_SIDE_PANEL: "OPEN_SIDE_PANEL",
    // Content script → Background: buka halaman ekstensi (tab baru). window.open
    // dari halaman web ke chrome-extension:// diblokir Brave/Chrome.
    OPEN_PRINT_DOSSIER: "OPEN_PRINT_DOSSIER",
    CONFIG_CHANGED: "CONFIG_CHANGED",
    // --- Batch feature actions (content script ↔ side panel via background proxy) ---
    PAGE_CONTEXT: "PAGE_CONTEXT",
    GET_PAGE_CONTEXT: "GET_PAGE_CONTEXT",
    TAB_ACTION: "TAB_ACTION",
    TAB_ACTION_RESULT: "TAB_ACTION_RESULT",
    BATCH_UPLOAD_ACTION: "BATCH_UPLOAD_ACTION",
    BATCH_DELETE_ACTION: "BATCH_DELETE_ACTION",
    PROXY_FETCH: "PROXY_FETCH",
    // Queue API via service worker (PNA-immune): content script → background →
    // server antrian. SW punya host_permissions http://*/* sehingga fetch ke server
    // lokal/privat (192.168.x) dari halaman HTTP publik TIDAK diblokir PNA.
    QUEUE_API: "QUEUE_API",
    // TTS: content script → background service worker → local TTS service.
    // SW fetch bebas PNA/CORS halaman (host_permissions http://*/*) sehingga
    // halaman HTTP publik MORBIS bisa ambil MP3 dari 127.0.0.1:8765.
    TTS_LOCAL: "TTS_LOCAL",
    // Antrean mark durable: konten meminta SW mengirim sekarang (bukan
    // menunggu alarm). SW menjawab {sent, failed, pending}.
    MARKS_FLUSH: "MARKS_FLUSH"
  };

  // src/shared/logger.ts
  function createLogger(name) {
    const prefix = `[MORBIS Ext] [${name}]`;
    return {
      log: (...args) => console.log(prefix, ...args),
      warn: (...args) => console.warn(prefix, ...args),
      error: (...args) => console.error(prefix, ...args)
    };
  }

  // src/features/shared/casemixApi.ts
  var CASEMIX_BASE_FALLBACK = "http://dev.rsudkotajambi.id/rs";
  var BASE_OVERRIDE_KEY = "ext-farmasi-app-base";
  var CENTRAL_TIMEOUT_MS = 25e3;
  var CASEMIX_ALLOWED_HOSTS = [
    "dev.rsudkotajambi.id",
    ".ddev.site",
    "103.147.236.138",
    "192.168.8.4",
    "localhost",
    "127.0.0.1"
  ];
  var CASEMIX_ALLOWED_SUFFIX = ".rsudkotajambi.id";
  var CASEMIX_HTTPS_REQUIRED = true;
  var CASEMIX_HTTP_ALLOWED_HOSTS = [
    "dev.rsudkotajambi.id",
    "103.147.236.138",
    "192.168.8.4",
    "localhost",
    "127.0.0.1"
  ];
  var CASEMIX_HTTPS_LOCK_REASON = "Fitur nonaktif: server Reports menggunakan HTTP (belum mendukung HTTPS)";
  function casemixTransportBlockReason(baseUrl) {
    if (!CASEMIX_HTTPS_REQUIRED) return null;
    try {
      const u = new URL(baseUrl ?? resolveCasemixBase());
      if (u.protocol === "https:") return null;
      const h = u.hostname.toLowerCase();
      if (CASEMIX_HTTP_ALLOWED_HOSTS.includes(h)) return null;
      return CASEMIX_HTTPS_LOCK_REASON;
    } catch {
      return CASEMIX_HTTPS_LOCK_REASON;
    }
  }
  function isAllowedCasemixBase(url) {
    try {
      const u = new URL(url);
      if (u.protocol !== "http:" && u.protocol !== "https:") return false;
      const h = u.hostname.toLowerCase();
      if (CASEMIX_ALLOWED_HOSTS.includes(h)) return true;
      return h.endsWith(CASEMIX_ALLOWED_SUFFIX);
    } catch {
      return false;
    }
  }
  function resolveCasemixBase() {
    try {
      const ov = localStorage.getItem(BASE_OVERRIDE_KEY);
      if (ov && isAllowedCasemixBase(ov)) {
        const clean = ov.replace(/\/+$/, "");
        mirrorBaseOverride(clean);
        return clean;
      }
    } catch {
    }
    return CASEMIX_BASE_FALLBACK;
  }
  function mirrorBaseOverride(value) {
    try {
      const local = globalThis.chrome?.storage?.local;
      if (local) void local.set({ [BASE_OVERRIDE_KEY]: value });
    } catch {
    }
  }
  async function resolveCasemixBaseForBackground() {
    try {
      const local = globalThis.chrome?.storage?.local;
      if (local) {
        const raw = await local.get(BASE_OVERRIDE_KEY);
        const ov = raw?.[BASE_OVERRIDE_KEY];
        if (typeof ov === "string" && isAllowedCasemixBase(ov)) return ov.replace(/\/+$/, "");
      }
    } catch {
    }
    return CASEMIX_BASE_FALLBACK;
  }
  function readOverrideBase() {
    try {
      const ov = localStorage.getItem(BASE_OVERRIDE_KEY);
      if (ov && isAllowedCasemixBase(ov)) {
        const b = ov.replace(/\/+$/, "");
        return b === CASEMIX_BASE_FALLBACK ? null : b;
      }
    } catch {
    }
    return null;
  }
  function effectiveCasemixBase() {
    if (pinnedFallbackBase) return CASEMIX_BASE_FALLBACK;
    return resolveCasemixBase();
  }
  var pinnedFallbackBase = false;
  async function isCasemixBaseAlive(base2, fetcher = fetch, timeoutMs = 8e3) {
    if (casemixTransportBlockReason(base2)) return false;
    try {
      const ctrl = new AbortController();
      const t = globalThis.setTimeout(() => ctrl.abort(), timeoutMs);
      try {
        const res = await fetcher(base2 + "/api/casemix/pre-op/list?ids=", {
          cache: "no-store",
          credentials: "omit",
          headers: { Accept: "application/json" },
          signal: ctrl.signal
        });
        if (!res.ok) return false;
        const j = await res.json();
        return j?.ok === true;
      } finally {
        globalThis.clearTimeout(t);
      }
    } catch {
      return false;
    }
  }
  async function requestCentral(path, init, fetcher = fetch) {
    const hasPageStorage = (() => {
      try {
        return typeof localStorage !== "undefined";
      } catch {
        return false;
      }
    })();
    const first = hasPageStorage ? effectiveCasemixBase() : pinnedFallbackBase ? CASEMIX_BASE_FALLBACK : await resolveCasemixBaseForBackground();
    const locked = casemixTransportBlockReason(first);
    if (locked) {
      console.warn("[casemixApi]", locked, "\u2014 request dilewati:", path);
      return null;
    }
    let res;
    try {
      res = await fetchTimeout(first + path, init, fetcher);
    } catch {
      res = null;
    }
    if (res && res.ok) return res;
    const looksBroken = !res || res.status === 404;
    if (!looksBroken) return res;
    const ov = readOverrideBase();
    if (!ov && !pinnedFallbackBase) {
      for (const alt of ["http://103.147.236.138/rs", CASEMIX_BASE_FALLBACK]) {
        if (alt === first) continue;
        if (casemixTransportBlockReason(alt)) continue;
        if (!await isCasemixBaseAlive(alt, fetcher)) continue;
        try {
          const { signal: _droppedAlt, ...retryInitAlt } = init;
          void _droppedAlt;
          return await fetchTimeout(alt + path, retryInitAlt, fetcher);
        } catch {
        }
      }
      return res ?? null;
    }
    if (!ov || pinnedFallbackBase) return res ?? null;
    if (casemixTransportBlockReason(CASEMIX_BASE_FALLBACK)) return res ?? null;
    if (!await isCasemixBaseAlive(CASEMIX_BASE_FALLBACK, fetcher)) return res ?? null;
    pinnedFallbackBase = true;
    console.warn("[casemixApi] base override tak terjangkau, pakai fallback sesi ini:", ov);
    try {
      const { signal: _dropped, ...retryInit } = init;
      void _dropped;
      return await fetchTimeout(CASEMIX_BASE_FALLBACK + path, retryInit, fetcher);
    } catch {
      return null;
    }
  }
  function buildTtsUrl(text, lang = "id") {
    return resolveCasemixBase() + "/api/tts?text=" + encodeURIComponent(text) + "&lang=" + encodeURIComponent(lang);
  }
  function sanitizeTtsText(text) {
    const t = String(text ?? "").trim();
    if (!t) return t;
    if (/^antrian\s+resep\s+obat/i.test(t) && /atas\s+nama/i.test(t)) {
      return "Antrian resep obat. Silakan ke loket farmasi.";
    }
    return t.replace(/[,;]?\s*atas\s+nama\s+[^.!?]*[.!?]?\s*/gi, "").replace(/,\s*,/g, ",").replace(/\s{2,}/g, " ").replace(/[,\s]+([.!?])/g, "$1").trim();
  }
  async function fetchTimeout(url, init, fetcher = fetch) {
    const ctrl = new AbortController();
    const t = globalThis.setTimeout(() => ctrl.abort(), CENTRAL_TIMEOUT_MS);
    try {
      return await fetcher(url, { ...init, signal: ctrl.signal });
    } finally {
      globalThis.clearTimeout(t);
    }
  }
  async function getJson(path, fetcher = fetch) {
    try {
      const res = await requestCentral(
        path,
        { cache: "no-store", credentials: "omit", headers: { Accept: "application/json" } },
        fetcher
      );
      if (!res || !res.ok) return null;
      return await res.json();
    } catch {
      return null;
    }
  }
  async function postCentralStatus(path, payload, fetcher = fetch) {
    if (casemixTransportBlockReason()) return null;
    try {
      const res = await requestCentral(
        path,
        {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify(payload),
          keepalive: true,
          credentials: "omit"
        },
        fetcher
      );
      return res ? res.status : null;
    } catch {
      return null;
    }
  }

  // src/features/shared/printDossier.ts
  var PREFIX = "extDossier:";
  async function saveDossier(html) {
    const key = `${PREFIX}${Date.now()}-${Math.random().toString(36).slice(2)}`;
    try {
      await chrome.storage.session.set({ [key]: html });
    } catch {
      await chrome.storage.local.set({ [key]: html });
    }
    return key;
  }

  // src/features/shared/markOutbox.ts
  var OUTBOX_PREFIX = "morbis_outbox_";
  var MAX_BACKOFF_MS = 2 * 60 * 60 * 1e3;
  var OUTBOX_BACKOFF_MS = [
    5e3,
    15e3,
    6e4,
    3e5,
    9e5,
    18e5,
    36e5,
    MAX_BACKOFF_MS
  ];
  function outboxKey(mark, idVisit) {
    return OUTBOX_PREFIX + mark + "_" + idVisit;
  }
  function backoffMs(tries) {
    const i = Math.max(0, Math.min(Math.trunc(tries) - 1, OUTBOX_BACKOFF_MS.length - 1));
    return OUTBOX_BACKOFF_MS[i] ?? MAX_BACKOFF_MS;
  }
  function isPermanentStatus(status) {
    return status === 400 || status === 422;
  }
  function parseOutboxEntry(raw) {
    if (!raw || typeof raw !== "object") return null;
    const o = raw;
    if (typeof o.mark !== "string" || typeof o.idVisit !== "string" || !o.mark || !o.idVisit) {
      return null;
    }
    if (typeof o.marked !== "boolean") return null;
    return {
      mark: o.mark,
      idVisit: o.idVisit,
      marked: o.marked,
      info: o.info && typeof o.info === "object" ? o.info : {},
      at: typeof o.at === "number" ? o.at : 0,
      tries: typeof o.tries === "number" ? o.tries : 0,
      nextAt: typeof o.nextAt === "number" ? o.nextAt : 0,
      lastStatus: typeof o.lastStatus === "number" ? o.lastStatus : null,
      lastError: typeof o.lastError === "string" ? o.lastError : void 0,
      failed: o.failed === true,
      failedAt: typeof o.failedAt === "number" ? o.failedAt : void 0
    };
  }
  var memoryStore = null;
  function memoryOutboxArea() {
    if (!memoryStore) memoryStore = /* @__PURE__ */ new Map();
    const store = memoryStore;
    return {
      async get(keys) {
        const out = {};
        if (keys === null) {
          for (const [k, v] of store) out[k] = v;
          return out;
        }
        for (const k of Array.isArray(keys) ? keys : [keys]) {
          if (store.has(k)) out[k] = store.get(k);
        }
        return out;
      },
      async set(items) {
        for (const [k, v] of Object.entries(items)) store.set(k, v);
      },
      async remove(keys) {
        for (const k of Array.isArray(keys) ? keys : [keys]) store.delete(k);
      }
    };
  }
  function chromeArea() {
    try {
      const local = globalThis.chrome?.storage?.local;
      if (!local) return null;
      return {
        get: (keys) => local.get(keys),
        set: (items) => local.set(items),
        remove: (keys) => local.remove(keys)
      };
    } catch {
      return null;
    }
  }
  var cachedDefaultArea = null;
  function defaultOutboxArea() {
    if (!cachedDefaultArea) cachedDefaultArea = chromeArea() ?? memoryOutboxArea();
    return cachedDefaultArea;
  }
  var LIST_CACHE_TTL_MS = 1e3;
  var listCache = /* @__PURE__ */ new Map();
  function invalidateListCache(area) {
    if (area) listCache.delete(area);
    else listCache.clear();
  }
  var cacheInvalidatorBound = false;
  function bindCacheInvalidator() {
    if (cacheInvalidatorBound) return;
    cacheInvalidatorBound = true;
    try {
      const ev = globalThis.chrome?.storage?.onChanged;
      ev?.addListener((changes, areaName) => {
        if (areaName !== "local") return;
        if (Object.keys(changes).some((k) => k.startsWith(OUTBOX_PREFIX))) listCache.clear();
      });
    } catch {
    }
  }
  function cloneEntries(entries) {
    return entries.map((e) => ({ ...e, info: { ...e.info } }));
  }
  var opChain = Promise.resolve();
  function serialized(fn) {
    const next = opChain.then(fn, fn);
    opChain = next.catch(() => void 0);
    return next;
  }
  async function listAll(area = defaultOutboxArea()) {
    const hit = listCache.get(area);
    if (hit && Date.now() - hit.at < LIST_CACHE_TTL_MS) return cloneEntries(hit.entries);
    bindCacheInvalidator();
    const all = await area.get(null);
    const out = [];
    for (const [k, v] of Object.entries(all)) {
      if (!k.startsWith(OUTBOX_PREFIX)) continue;
      const e = parseOutboxEntry(v);
      if (e) out.push(e);
    }
    out.sort((a, b) => a.at - b.at);
    listCache.set(area, { at: Date.now(), entries: out });
    return cloneEntries(out);
  }
  function isDue(entry, now = Date.now()) {
    return !entry.failed && entry.nextAt <= now;
  }
  async function listDue(now = Date.now(), area = defaultOutboxArea()) {
    return (await listAll(area)).filter((e) => isDue(e, now));
  }
  function ackIfUnchanged(sent, area = defaultOutboxArea()) {
    return serialized(async () => {
      const key = outboxKey(sent.mark, sent.idVisit);
      const raw = await area.get(key);
      const current = parseOutboxEntry(raw[key]);
      if (!current) return false;
      if (current.at !== sent.at || current.marked !== sent.marked) return false;
      await area.remove(key);
      invalidateListCache(area);
      return true;
    });
  }
  function applyFail(e, status, error, now) {
    const tries = e.tries + 1;
    const permanent = status !== null && isPermanentStatus(status);
    return {
      ...e,
      tries,
      lastStatus: status,
      lastError: error,
      failed: permanent,
      failedAt: now,
      nextAt: permanent ? Number.MAX_SAFE_INTEGER : now + backoffMs(tries)
    };
  }
  function failIfUnchanged(sent, status, error, area = defaultOutboxArea(), now = Date.now()) {
    return serialized(async () => {
      const key = outboxKey(sent.mark, sent.idVisit);
      const raw = await area.get(key);
      const current = parseOutboxEntry(raw[key]);
      if (!current) return null;
      if (current.at !== sent.at || current.marked !== sent.marked) return null;
      const next = applyFail(current, status, error, now);
      await area.set({ [key]: next });
      invalidateListCache(area);
      return next;
    });
  }
  var FAILED_ENTRY_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1e3;
  function pruneExpiredFailed(now = Date.now(), area = defaultOutboxArea(), maxAgeMs = FAILED_ENTRY_MAX_AGE_MS) {
    return serialized(async () => {
      const entries = await listAll(area);
      let removed = 0;
      for (const e of entries) {
        const ageBase = typeof e.failedAt === "number" ? e.failedAt : e.at;
        if (!e.failed || now - ageBase <= maxAgeMs) continue;
        await area.remove(outboxKey(e.mark, e.idVisit));
        removed++;
      }
      if (removed > 0) invalidateListCache(area);
      return removed;
    });
  }
  async function countPending(area = defaultOutboxArea(), filter) {
    return (await listAll(area)).filter((e) => !e.failed && (!filter || filter(e))).length;
  }

  // src/features/shared/markApi.ts
  var base = (mark) => "/api/casemix/mark/" + encodeURIComponent(mark);
  function markToggleRequest(mark, idVisit, marked, info = {}) {
    return {
      path: base(mark) + "/toggle",
      body: {
        id_visit: idVisit,
        marked,
        norm: info.norm ?? null,
        nama: info.nama ?? null,
        no_reg: info.noReg ?? null,
        user: info.user ?? null,
        visit_datetime: info.visitDatetime ?? null,
        poli: info.poli ?? null
      }
    };
  }
  function markRecentPath(mark, daysBack = 30, now = /* @__PURE__ */ new Date()) {
    const start = new Date(now.getTime() - Math.max(1, daysBack) * 864e5);
    const fmt = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    return base(mark) + "/export?tanggalAwal=" + encodeURIComponent(fmt(start)) + "&tanggalAkhir=" + encodeURIComponent(fmt(now));
  }
  async function fetchMarkRecent(mark, daysBack = 30) {
    const res = await getJson(markRecentPath(mark, daysBack));
    if (res === null) return null;
    if (res.ok === false || !Array.isArray(res.data)) return {};
    const out = {};
    for (const row of res.data) {
      const id = String(row?.id_visit ?? "").trim();
      if (id) out[id] = row;
    }
    return out;
  }
  async function fetchMarkRecentIds(mark, daysBack = 30) {
    const marks = await fetchMarkRecent(mark, daysBack);
    return marks === null ? null : Object.keys(marks);
  }

  // src/features/shared/farmasiMarkApi.ts
  var FARMASI_MARK_SLUGS = [
    "farmasi-prb",
    "farmasi-iter1",
    "farmasi-iter2",
    "farmasi-umum",
    "farmasi-preop",
    "farmasi-postop",
    "farmasi-test"
  ];
  function isFarmasiMarkSlug(slug) {
    return FARMASI_MARK_SLUGS.includes(slug);
  }
  function farmasiMarkPath(slug, action) {
    return "/api/farmasi/mark/" + encodeURIComponent(slug) + "/" + action;
  }
  function farmasiMarkToggleRequest(slug, resepId, marked, info = {}) {
    return {
      path: farmasiMarkPath(slug, "toggle"),
      body: {
        resep_id: resepId,
        marked,
        norm: info.norm ?? null,
        nama: info.nama ?? null,
        user: info.user ?? null
      }
    };
  }

  // src/features/shared/markOutboxFlush.ts
  var flushing = false;
  var FLUSH_CONCURRENCY = 3;
  async function flushMarkOutbox(now = Date.now(), deps = {}) {
    const area = deps.area ?? defaultOutboxArea();
    const post = deps.post ?? postCentralStatus;
    const out = { sent: 0, failed: 0, pending: 0 };
    const matchesMode = (e) => {
      if (deps.onlyFarmasi === true) return isFarmasiMarkSlug(e.mark);
      if (deps.onlyFarmasi === false) return !isFarmasiMarkSlug(e.mark);
      return true;
    };
    if (flushing) {
      out.pending = await countPending(area, matchesMode).catch(() => 0);
      out.locked = true;
      return out;
    }
    flushing = true;
    try {
      await pruneExpiredFailed(now, area).catch(() => 0);
      let due = await listDue(now, area);
      if (deps.onlyFarmasi === true) due = due.filter((e) => isFarmasiMarkSlug(e.mark));
      else if (deps.onlyFarmasi === false) due = due.filter((e) => !isFarmasiMarkSlug(e.mark));
      if (typeof deps.limit === "number" && deps.limit > 0) due = due.slice(0, deps.limit);
      let nextIndex = 0;
      const processOne = async (entry) => {
        const info = {
          norm: entry.info.norm ?? void 0,
          nama: entry.info.nama ?? void 0,
          noReg: entry.info.noReg ?? void 0,
          user: entry.info.user ?? void 0,
          visitDatetime: entry.info.visitDatetime ?? void 0,
          poli: entry.info.poli ?? void 0
        };
        const { path, body } = isFarmasiMarkSlug(entry.mark) ? farmasiMarkToggleRequest(entry.mark, entry.idVisit, entry.marked, info) : markToggleRequest(entry.mark, entry.idVisit, entry.marked, info);
        let status;
        try {
          status = await post(path, body);
        } catch {
          status = null;
        }
        if (status !== null && status >= 200 && status < 300) {
          if (await ackIfUnchanged(entry, area)) out.sent++;
        } else {
          const applied = await failIfUnchanged(entry, status, void 0, area);
          if (applied) out.failed++;
        }
      };
      const workers = Array.from(
        { length: Math.min(FLUSH_CONCURRENCY, due.length) },
        async () => {
          while (true) {
            const i = nextIndex++;
            if (i >= due.length) return;
            await processOne(due[i]);
          }
        }
      );
      await Promise.all(workers);
      out.pending = await countPending(area, matchesMode);
    } catch {
    } finally {
      flushing = false;
    }
    return out;
  }

  // src/features/shared/updateCheck.ts
  var UPDATE_URL_PRODUCTION = "https://adptra01.github.io/Ext-Morbis-Manap/update.xml";
  var UPDATE_URL_STAGING = "https://adptra01.github.io/Ext-Morbis-Manap/channels/staging/update.xml";
  var UPDATE_INFO_KEY = "morbis_update_info";
  function currentVersion() {
    try {
      return globalThis.chrome?.runtime?.getManifest?.().version ?? "0.0.0";
    } catch {
      return "0.0.0";
    }
  }
  function parseUpdateXml(xml) {
    if (typeof xml !== "string" || !xml) return null;
    const m = xml.match(/<updatecheck\b[^>]*\bversion\s*=\s*['"]([^'"]+)['"][^>]*>/i) ?? xml.match(/<updatecheck\b[^>]*>/i);
    if (!m) return null;
    const version = (m[1] ?? "").trim();
    if (!/^\d+(\.\d+){0,3}$/.test(version)) return null;
    const codebaseMatch = xml.match(/\bcodebase\s*=\s*['"]([^'"]+)['"]/i);
    return { version, codebase: codebaseMatch?.[1] ?? "" };
  }
  function compareVersions(a, b) {
    const pa = a.split(".").map((x) => parseInt(x, 10) || 0);
    const pb = b.split(".").map((x) => parseInt(x, 10) || 0);
    const len = Math.max(pa.length, pb.length);
    for (let i = 0; i < len; i++) {
      const x = pa[i] ?? 0;
      const y = pb[i] ?? 0;
      if (x > y) return 1;
      if (x < y) return -1;
    }
    return 0;
  }
  function isNewerVersion(latest, current) {
    return compareVersions(latest, current) > 0;
  }
  function nextNineAm(now = Date.now()) {
    const d = new Date(now);
    const target = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 9, 0, 0, 0);
    if (target.getTime() <= now) target.setDate(target.getDate() + 1);
    return target.getTime();
  }
  function nineAmOfDay(now = Date.now()) {
    const d = new Date(now);
    return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 9, 0, 0, 0).getTime();
  }
  function isDailyRunDue(lastRunAt, now = Date.now()) {
    const cutoff = nineAmOfDay(now);
    if (now < cutoff) return false;
    return !lastRunAt || lastRunAt < cutoff;
  }
  function updateChannelUrl(channel) {
    return channel === "staging" ? UPDATE_URL_STAGING : UPDATE_URL_PRODUCTION;
  }
  async function fetchLatestVersion(channel = "production", fetcher = fetch, timeoutMs = 1e4) {
    let ctrl = null;
    let timer = null;
    try {
      ctrl = new AbortController();
      timer = globalThis.setTimeout(() => ctrl?.abort(), timeoutMs);
      const res = await fetcher(updateChannelUrl(channel), {
        cache: "no-store",
        credentials: "omit",
        headers: { Accept: "application/xml,text/xml,*/*" },
        signal: ctrl.signal
      });
      if (!res?.ok) return null;
      return parseUpdateXml(await res.text());
    } catch {
      return null;
    } finally {
      if (timer !== null) globalThis.clearTimeout(timer);
    }
  }

  // src/features/shared/dailyJob.ts
  var MARK_SLUGS = [
    "labor",
    "radiologi",
    "batal-berobat",
    "readmisi",
    "pulang-sendiri",
    "anamnesa",
    "billing"
  ];
  var DAILY_LAST_KEY = "morbis_daily_last";
  var MARK_CACHE_PREFIX = "morbis_mark_cache_";
  function storageLocal() {
    try {
      return globalThis.chrome?.storage?.local ?? null;
    } catch {
      return null;
    }
  }
  async function prefetchMarks(now) {
    const local = storageLocal();
    if (!local) return 0;
    let saved = 0;
    for (const slug of MARK_SLUGS) {
      const ids = await fetchMarkRecentIds(slug, 30).catch(() => null);
      if (!ids) continue;
      try {
        await local.set({ [MARK_CACHE_PREFIX + slug]: { at: now, ids } });
        saved++;
      } catch {
      }
    }
    return saved;
  }
  async function checkVersion(now = Date.now()) {
    const current = currentVersion();
    const info = await fetchLatestVersion("production");
    const state = {
      at: now,
      current,
      latest: info?.version ?? null,
      newer: info ? isNewerVersion(info.version, current) : false,
      codebase: info?.codebase
    };
    try {
      await storageLocal()?.set({ [UPDATE_INFO_KEY]: state });
    } catch {
    }
    try {
      const action = globalThis.chrome?.action;
      if (action?.setBadgeText) {
        await action.setBadgeText({ text: state.newer ? "\u2B06" : "" });
        if (state.newer) await action.setBadgeBackgroundColor?.({ color: "#dc2626" });
      }
    } catch {
    }
    return state;
  }
  async function runDailyJob(now = Date.now()) {
    const flushed = await flushMarkOutbox(now, { onlyFarmasi: false });
    const prefetched = await prefetchMarks(now);
    const update = await checkVersion(now);
    try {
      await storageLocal()?.set({ [DAILY_LAST_KEY]: now });
    } catch {
    }
    return { flushed, prefetched, update };
  }

  // src/background.ts
  var log = createLogger("Background");
  var TTS_CACHE_TTL_MS = 12 * 60 * 60 * 1e3;
  var TTS_CACHE_PREFIX = "ttsCache:";
  var TTS_CACHE_MAX_ENTRIES = 60;
  function ttsCacheKey(text) {
    return TTS_CACHE_PREFIX + text;
  }
  async function ttsCacheGet(text) {
    try {
      const key = ttsCacheKey(text);
      const raw = await chrome.storage.local.get(key);
      const entry = raw[key];
      if (!entry) return null;
      if (Date.now() - entry.ts > TTS_CACHE_TTL_MS) {
        await chrome.storage.local.remove(key);
        return null;
      }
      return entry;
    } catch {
      return null;
    }
  }
  async function ttsCacheSet(text, mime, data) {
    try {
      const entry = { mime, data, ts: Date.now() };
      await chrome.storage.local.set({ [ttsCacheKey(text)]: entry });
      const all = await chrome.storage.local.get(null);
      const keys = Object.keys(all).filter((k) => k.startsWith(TTS_CACHE_PREFIX));
      if (keys.length > TTS_CACHE_MAX_ENTRIES) {
        const oldest = keys.map((k) => ({ k, ts: all[k].ts })).sort((a, b) => a.ts - b.ts).slice(0, keys.length - TTS_CACHE_MAX_ENTRIES);
        await chrome.storage.local.remove(oldest.map((o) => o.k));
      }
    } catch {
    }
  }
  async function ttsCacheSweep() {
    try {
      const all = await chrome.storage.local.get(null);
      const now = Date.now();
      const expired = Object.entries(all).filter(
        ([k, v]) => k.startsWith(TTS_CACHE_PREFIX) && now - v.ts > TTS_CACHE_TTL_MS
      ).map(([k]) => k);
      if (expired.length > 0) await chrome.storage.local.remove(expired);
    } catch {
    }
  }
  var tabContexts = /* @__PURE__ */ new Map();
  var STORAGE_KEY = "extensionConfig";
  var URLS_STORAGE_KEY = "extensionCustomUrls";
  var ROLES = {
    CASEMIX: "casemix",
    KASIR: "kasir",
    DOKTER: "dokter",
    APOTEK: "apotek",
    ADMIN: "admin",
    LABOR: "labor",
    PENDAFTARAN: "pendaftaran",
    IGD: "igd"
  };
  var DEFAULT_CUSTOM_URLS = [
    { id: "default-1", url: "http://192.168.8.4", enabled: true, isDefault: true },
    { id: "default-2", url: "http://103.147.236.140", enabled: true, isDefault: true }
  ];
  var PROXY_ALLOWED_HOSTS = [
    "192.168.8.4",
    "103.147.236.140",
    "103.147.236.138",
    "localhost",
    "127.0.0.1"
  ];
  var PROXY_ALLOWED_SUFFIX = ".rsudkotajambi.id";
  function isAllowedProxyUrl(raw) {
    try {
      const u = new URL(raw);
      if (u.protocol !== "http:" && u.protocol !== "https:") return false;
      const h = u.hostname.toLowerCase();
      if (PROXY_ALLOWED_HOSTS.includes(h)) return true;
      return h.endsWith(PROXY_ALLOWED_SUFFIX);
    } catch {
      return false;
    }
  }
  var DEFAULT_CONFIG = {
    extensionEnabled: true,
    currentRole: "admin",
    features: {
      openDetailInNewTab: {
        enabled: true,
        name: "Open Detail Mode",
        description: "Pilih mode buka detail: tab baru / tab sama",
        allowedRoles: ["casemix"],
        mode: "same-tab",
        modes: {
          "same-tab": "Buka di Tab Sama (Default)",
          "new-tab": "Buka di Tab Baru"
        }
      },
      shortcutButtons: {
        enabled: true,
        allowedRoles: ["casemix"],
        name: "Shortcut Buttons",
        description: "Tampilkan tombol shortcut ke pelaksanaan Rajal/Ranap"
      },
      filterPersistence: {
        enabled: true,
        allowedRoles: ["casemix", "kasir", "dokter", "apotek"],
        name: "Filter Persistence State",
        description: "Simpan otomatis kolom pencarian agar tidak perlu diketik ulang"
      },
      scrollButtons: {
        enabled: true,
        allowedRoles: ["casemix"],
        name: "Scroll Buttons (Top/Bottom)",
        description: "Tombol scroll otomatis ke atas dan bawah halaman detail"
      },
      batchUpload: {
        enabled: false,
        allowedRoles: ["casemix"],
        name: "Upload Dokumen Ulang",
        description: "Upload batch dokumen via paste URL dengan metadata extraction otomatis"
      },
      batchDelete: {
        enabled: false,
        allowedRoles: ["casemix"],
        name: "Batch Delete Dokumen",
        description: "Hapus dokumen yang sudah diupload (safety measures)"
      },
      mKlaimBulkVerif: {
        enabled: true,
        allowedRoles: ["casemix", "admin"],
        name: "Bulk Verif / Batal Verif",
        description: "Pilih banyak klaim lalu Verif atau Batal Verif sekaligus (halaman M-Klaim)"
      },
      mKlaimPrint: {
        enabled: true,
        allowedRoles: ["casemix", "admin"],
        name: "Cetak Rapi M-KLAIM",
        description: "Modul cetak terpisah untuk merapikan dan mencetak section M-KLAIM detail ke format A4 profesional"
      },
      fetchWatchdog: {
        enabled: true,
        allowedRoles: ["casemix", "kasir", "dokter", "apotek", "admin", "labor", "pendaftaran"],
        name: "Fetch Watchdog (anti-hang)",
        description: "Batalkan request menggantung + tutup modal loading macet (infrastruktur, aman dimatikan)"
      },
      fontInterGlobal: {
        enabled: true,
        allowedRoles: ["casemix", "kasir", "dokter", "apotek", "admin", "labor", "pendaftaran"],
        name: "Font Global Inter",
        description: "Font Inter global + klik logo ke / + label sub-menu navigasi dibuat bold agar jelas"
      },
      laporanLinks: {
        enabled: true,
        allowedRoles: ["casemix", "admin"],
        name: "Tautan Laporan Klaim BPJS (M-KLAIM)",
        description: "Tombol buka laporan gabungan Pre-op & Revisi BPJS di Reports dengan filter form terbawa"
      },
      billingFilterPersistence: {
        enabled: true,
        allowedRoles: ["kasir", "casemix"],
        name: "Billing Filter Persistence",
        description: "Simpan otomatis filter verifikasi billing agar tidak perlu diketik ulang"
      },
      doctorFilterPersistence: {
        enabled: true,
        allowedRoles: ["casemix", "kasir", "dokter", "apotek"],
        name: "Doctor Filter Persistence",
        description: "Simpan otomatis filter pelaksanaan dokter agar tidak perlu diketik ulang"
      },
      resepTools: {
        enabled: true,
        allowedRoles: ["apotek"],
        name: "Resep Tools",
        description: "Validasi aturan pakai, UI dosis kondisional, print safety lock"
      },
      fixJasaPelayanan: {
        enabled: true,
        allowedRoles: ["apotek"],
        name: "Fix Jasa Pelayanan Reset",
        description: "Cegah reset otomatis kolom Jasa Pelayanan ke 0 pada penjualan bebas"
      },
      consultationEnhancer: {
        enabled: true,
        allowedRoles: ["casemix"],
        name: "Konsultasi Enhancer",
        description: "Tampilkan tabel konsultasi dengan DataTables, modal detail, dan info pasien"
      },
      resumeValidator: {
        enabled: true,
        allowedRoles: ["casemix", "dokter"],
        name: "Resume Validator",
        description: "Validasi ketat form resume rawat inap & rawat jalan + riwayat simpan (petugas, before/after)"
      },
      resumeHistory: {
        enabled: true,
        allowedRoles: ["casemix", "dokter"],
        name: "Riwayat Resume",
        description: "Catat riwayat tiap simpan resume + tombol Riwayat/Salin-ke-Form \u2014 tanpa validasi (jalan walau Validator mati)"
      },
      antrianTools: {
        enabled: true,
        allowedRoles: ["admin", "pendaftaran"],
        name: "Antrian Tools",
        description: "Penomoran unik per loket (L1-001), polling layar antrian, auto cetak, fullscreen"
      },
      antrianFarmasi: {
        enabled: true,
        allowedRoles: ["apotek"],
        name: "Antrian Farmasi Voice",
        description: "Display farmasi: fallback polling saat WS mati + TTS panggil pasien (nomor + nama + depo, 2\xD7)"
      },
      antrianPoliklinikDisplay: {
        enabled: true,
        allowedRoles: [
          "admin",
          "pendaftaran",
          "casemix",
          "kasir",
          "dokter",
          "apotek",
          "labor",
          "igd"
        ],
        name: "Papan Antrian Poliklinik (per Poli)",
        description: "Ubah display antrian poliklinik jadi kartu per poli: nomor panggilan dominan, tab/filter, sisa antrian, rotasi TV opsional, nama pasien disamarkan"
      },
      ketersediaanBedDisplay: {
        enabled: true,
        allowedRoles: [
          "admin",
          "pendaftaran",
          "casemix",
          "kasir",
          "dokter",
          "apotek",
          "labor",
          "igd"
        ],
        name: "Papan Ketersediaan Bed",
        description: "Tampilan publik ketersediaan tempat tidur: ringkasan kapasitas, status tersedia/terbatas/penuh, filter, dan pembaruan otomatis"
      },
      panggilanAntrianDisplay: {
        enabled: true,
        allowedRoles: [
          "admin",
          "pendaftaran",
          "casemix",
          "kasir",
          "dokter",
          "apotek",
          "labor",
          "igd"
        ],
        name: "Display Panggilan Antrian Poliklinik",
        description: "Redesign UI layar panggilan antrian poliklinik (/public/panggilan-antrian): layout TV modern, nomor panggilan dominan, kartu antrian per poli lebih rapi (tanpa mengubah logika suara/data)"
      },
      jadwalDisplay: {
        enabled: true,
        allowedRoles: [
          "admin",
          "pendaftaran",
          "casemix",
          "kasir",
          "dokter",
          "apotek",
          "labor",
          "igd"
        ],
        name: "Display Jadwal Dokter",
        description: "Redesign UI halaman jadwal dokter (/public/jadwal): tampilan lebih bersih/modern, tabel jadwal lebih mudah dibaca untuk layar TV"
      },
      jadwalOperasiDisplay: {
        enabled: true,
        allowedRoles: [
          "admin",
          "pendaftaran",
          "casemix",
          "kasir",
          "dokter",
          "apotek",
          "labor",
          "igd"
        ],
        name: "Display Jadwal Operasi",
        description: "Redesign UI halaman jadwal operasi (/public/jadwal-operasi): header dengan logo+RSUD, tabel floating rows, mini stat chips, empty state elegan"
      },
      antrolKirimOtomatis: {
        enabled: true,
        allowedRoles: ["apotek", "admin"],
        name: "Antrol Kirim Otomatis (MJKN)",
        description: "Kirim otomatis data MJKN/SatuSehat (update_bulk) saat status antrian farmasi selesai \u2014 berjalan di belakang layar selama kamu membuka sistem asli, tanpa tombol manual"
      },
      ttsServer: {
        enabled: true,
        allowedRoles: ["apotek", "admin"],
        name: "Suara Server Cadangan",
        description: "Dipakai bila suara komputer gagal. Teks panggilan dikirim ke server RS."
      },
      penerimaanExport: {
        enabled: true,
        allowedRoles: ["admin", "apotek"],
        name: "Rekap Penerimaan Resep (Reports SIMRS)",
        description: "Tombol export penerimaan membuka halaman Rekap Penerimaan Resep + Waktu Antrian di Reports SIMRS (filter ter-prefill, export XLSX/CSV di sana)"
      },
      resumeModal: {
        enabled: true,
        allowedRoles: ["casemix"],
        name: "Resume Rajal Tab",
        description: "Tab resume rawat jalan di halaman detail M-KLAIM"
      },
      resumeRanap: {
        enabled: true,
        allowedRoles: ["casemix", "dokter"],
        name: "Resume Ranap Tab",
        description: "Popup edit resume rawat inap di halaman detail M-KLAIM"
      },
      labHistory: {
        enabled: true,
        allowedRoles: ["labor"],
        name: "Riwayat Permintaan Lab",
        description: "Tombol lihat riwayat permintaan lab di halaman input hasil"
      },
      cancelBatal: {
        enabled: false,
        allowedRoles: ["admin"],
        name: "Tombol Batal (Lab & Radiologi)",
        description: "Tambahkan tombol Batal pada tab Sudah Diinput di Lab dan Radiologi"
      },
      telaahResep: {
        enabled: true,
        allowedRoles: ["admin", "apotek"],
        name: "UI Telaah Resep (Cetak)",
        description: "Header global resep farmasi di halaman cetak telaah resep (body mengikuti format asli server)"
      },
      billingEditTools: {
        enabled: true,
        allowedRoles: ["casemix", "kasir", "admin"],
        name: "Batal Verif & Edit Billing",
        description: "Di detail M-KLAIM & verifikasi billing: batal verifikasi billing, edit billing, dan verifikasi ulang tanpa cari pasien manual"
      },
      mKlaimMarks: {
        enabled: true,
        allowedRoles: ["casemix", "admin"],
        name: "Mark M-KLAIM",
        description: "Tandai pasien (Pre-op, Telaah, Partial, Labor, Radiologi, Batal, Readmisi, Pulang Sendiri, Anamnesa, Billing) di list + footer klaim, sinkron lintas-PC"
      },
      mKlaimVerifLog: {
        enabled: true,
        allowedRoles: ["casemix", "admin"],
        name: "Verifikasi Klaim & Log Resume",
        description: "Simpan snapshot resume & catat ke riwayat log / Reports SIMRS saat klik verif berkas"
      },
      satusehatKlaimMonitor: {
        enabled: false,
        allowedRoles: ["admin", "casemix"],
        name: "Monitoring Keselarasan RME\u2013SATUSEHAT\u2013E-Klaim",
        description: "Bandingkan RME terbaru, data SATUSEHAT diterima, dan E-Klaim setelah revisi sebelum klaim dilanjutkan"
      },
      randomKodeGenerator: {
        enabled: true,
        allowedRoles: ["admin", "casemix"],
        name: "Generate Kode Unik",
        description: "Tombol kode acak unik di form tambah data layanan & pemeriksaan lab"
      },
      paLabPrint: {
        enabled: true,
        allowedRoles: ["labor", "admin"],
        name: "Cetak Hasil Lab PA (Redesign)",
        description: "Redesign format cetak Laporan Hasil Pemeriksaan PA (kop instansi, info pasien, hasil) agar rapi saat tampil & dicetak A4"
      },
      resepAsli: {
        enabled: true,
        allowedRoles: ["admin", "apotek"],
        name: "Cetak Resep Asli (Rawat Inap)",
        description: "Format ulang halaman cetak resep asli rawat inap - header 3 kolom, metadata pasien+dokter, daftar obat rapi, checklist telaah, adaptive density"
      },
      cpptReader: {
        enabled: true,
        allowedRoles: ["admin", "apotek"],
        name: "Baca CPPT (Resep)",
        description: "Baca CPPT + auto ceklist Obat Kronis BPJS & tombol Ceklist Semua di detail/edit resep"
      },
      farmasiMarks: {
        enabled: true,
        allowedRoles: ["apotek", "admin"],
        name: "Mark Farmasi (PRB/Iter/Umum/Pre-Op/Post Op/Test)",
        description: "Tandai resep PRB / Iter 1x / Iter 2x / Umum / Pre-Op / Post Op / TEST di detail/edit resep: badge merah di nomor antrian + label merah di cetakan, sinkron lintas-PC"
      },
      detailKunjungan: {
        enabled: true,
        allowedRoles: ["admin", "apotek"],
        name: "Detail Kunjungan (Resep)",
        description: "Tombol Detail Kunjungan di sebelah Baca CPPT di halaman detail/edit resep"
      },
      pindahOperasi: {
        enabled: true,
        allowedRoles: ["admin"],
        name: "Pindah Operasi",
        description: "Tombol pindah data operasi ke visit/kunjungan lain di halaman edit operasi"
      },
      visiteKonsul: {
        enabled: true,
        allowedRoles: ["admin", "igd"],
        name: "Visite & Konsul Dokter (IGD)",
        description: "Input manual visite & konsul dokter spesialis IGD di halaman utama pelayanan (data di Reports SIMRS)"
      }
    }
  };
  function migrateConfig(config) {
    if (!config || !config.features) return structuredClone(DEFAULT_CONFIG);
    const validFeatures = Object.keys(DEFAULT_CONFIG.features);
    const newFeatures = {};
    for (const key of validFeatures) {
      if (config.features[key]) {
        newFeatures[key] = structuredClone(config.features[key]);
      } else {
        newFeatures[key] = structuredClone(DEFAULT_CONFIG.features[key]);
      }
    }
    const LEGACY_MARK_KEYS = [
      "preOpMarker",
      "telaahBerkas",
      "partialBerkas",
      "laborMarker",
      "radiologiMarker",
      "batalBerobatMarker"
    ];
    const legacyMarks = LEGACY_MARK_KEYS.map((k) => config.features?.[k]).filter(
      (f) => !!f
    );
    if (legacyMarks.length > 0) {
      const base2 = newFeatures["mKlaimMarks"];
      if (base2) {
        if (legacyMarks.some((f) => f.enabled === false)) base2.enabled = false;
        const roles = Array.from(new Set(legacyMarks.flatMap((f) => f.allowedRoles ?? [])));
        if (roles.length > 0) base2.allowedRoles = roles;
      }
    }
    const ALL_KNOWN_ROLES = Object.values(ROLES);
    for (const key of validFeatures) {
      const defaultRoles = DEFAULT_CONFIG.features[key].allowedRoles;
      const currentRoles = newFeatures[key].allowedRoles;
      if (!Array.isArray(currentRoles) || currentRoles.length === 0) {
        newFeatures[key].allowedRoles = [...defaultRoles];
      } else {
        const unknown = currentRoles.filter(
          (r) => !ALL_KNOWN_ROLES.includes(r)
        );
        if (unknown.length > 0) {
          const bersih = currentRoles.filter(
            (r) => ALL_KNOWN_ROLES.includes(r)
          );
          newFeatures[key].allowedRoles = bersih.length > 0 ? bersih : [...defaultRoles];
        }
      }
    }
    for (const key of ["filterPersistence", "doctorFilterPersistence"]) {
      if (newFeatures[key]) {
        newFeatures[key].allowedRoles = [...Object.values(ROLES)];
      }
    }
    for (const key of validFeatures) {
      const ar = newFeatures[key].allowedRoles;
      if (Array.isArray(ar) && ar.includes("dokter") && !ar.includes("igd")) ar.push("igd");
    }
    if (newFeatures["antrianTools"]) {
      const at = newFeatures["antrianTools"];
      for (const r of ["admin", "pendaftaran"]) {
        if (!at.allowedRoles.includes(r)) at.allowedRoles.push(r);
      }
    }
    if (!config.currentRole) {
      config.currentRole = "admin";
    }
    if (!ALL_KNOWN_ROLES.includes(config.currentRole)) {
      config.currentRole = "admin";
    }
    config.features = newFeatures;
    return config;
  }
  async function loadConfig() {
    try {
      const result = await chrome.storage.local.get(STORAGE_KEY);
      if (!result[STORAGE_KEY]) {
        let config2 = structuredClone(DEFAULT_CONFIG);
        try {
          const old = await chrome.storage.sync.get(STORAGE_KEY);
          if (old[STORAGE_KEY]) config2 = migrateConfig(structuredClone(old[STORAGE_KEY]));
        } catch {
        }
        await chrome.storage.local.set({ [STORAGE_KEY]: config2 });
        return config2;
      }
      const config = migrateConfig(structuredClone(result[STORAGE_KEY]));
      if (JSON.stringify(config) !== JSON.stringify(result[STORAGE_KEY])) {
        await chrome.storage.local.set({ [STORAGE_KEY]: config });
      }
      return config;
    } catch (e) {
      log.error("Error loading config:", e);
      return structuredClone(DEFAULT_CONFIG);
    }
  }
  async function loadUrls() {
    try {
      const result = await chrome.storage.local.get(URLS_STORAGE_KEY);
      if (!result[URLS_STORAGE_KEY]) {
        let urls = structuredClone(DEFAULT_CUSTOM_URLS);
        try {
          const old = await chrome.storage.sync.get(URLS_STORAGE_KEY);
          if (old[URLS_STORAGE_KEY]) urls = old[URLS_STORAGE_KEY];
        } catch {
        }
        await chrome.storage.local.set({ [URLS_STORAGE_KEY]: urls });
        return urls;
      }
      const saved = result[URLS_STORAGE_KEY];
      const merged = structuredClone(DEFAULT_CUSTOM_URLS);
      saved.forEach((u) => {
        if (!u.isDefault) merged.push(u);
      });
      merged.forEach((u) => {
        const m = saved.find((s) => s.id === u.id);
        if (m && u.isDefault) u.enabled = m.enabled;
      });
      return merged;
    } catch (e) {
      log.error("Error loading URLs:", e);
      return structuredClone(DEFAULT_CUSTOM_URLS);
    }
  }
  async function broadcastConfigChange() {
    const [tabs, urls] = await Promise.all([chrome.tabs.query({}), loadUrls()]);
    const enabledBases = urls.filter((u) => u.enabled).map((u) => u.url);
    if (enabledBases.length === 0) return;
    for (const tab of tabs) {
      if (tab.id && tab.url && enabledBases.some((base2) => tab.url.startsWith(base2))) {
        chrome.tabs.sendMessage(tab.id, { type: "CONFIG_CHANGED" }).catch(() => {
        });
      }
    }
  }
  chrome.runtime.onMessage.addListener(
    (message, _sender, sendResponse) => {
      const validated = validateMessage(message);
      if (!validated) {
        sendResponse({ error: "Invalid message" });
        return false;
      }
      persistOnChange(validated.type);
      switch (validated.type) {
        case "GET_ALL": {
          (async () => {
            const [config, urls] = await Promise.all([loadConfig(), loadUrls()]);
            sendResponse({ config, urls, defaultConfig: DEFAULT_CONFIG });
          })();
          return true;
        }
        case "GET_CONFIG": {
          loadConfig().then((c) => sendResponse({ config: c }));
          return true;
        }
        case "GET_URLS": {
          loadUrls().then((u) => sendResponse({ urls: u }));
          return true;
        }
        case "SET_ROLE": {
          (async () => {
            const config = await loadConfig();
            config.currentRole = validated.role;
            await chrome.storage.local.set({ [STORAGE_KEY]: config });
            broadcastConfigChange();
            sendResponse({ success: true });
          })();
          return true;
        }
        case "TOGGLE_EXTENSION": {
          (async () => {
            const config = await loadConfig();
            config.extensionEnabled = validated.enabled;
            await chrome.storage.local.set({ [STORAGE_KEY]: config });
            broadcastConfigChange();
            sendResponse({ success: true });
          })();
          return true;
        }
        case "TOGGLE_FEATURE": {
          (async () => {
            const config = await loadConfig();
            const MARK_KEYS = /* @__PURE__ */ new Set([
              "preOpMarker",
              "telaahBerkas",
              "partialBerkas",
              "laborMarker",
              "radiologiMarker",
              "batalBerobatMarker",
              "readmisiMarker",
              "pulangSendiriMarker",
              "anamnesaMarker",
              "billingMarker"
            ]);
            const raw = validated.key;
            const key = MARK_KEYS.has(raw) ? "mKlaimMarks" : raw;
            const entry = config.features[key];
            if (!entry) {
              sendResponse({ success: false, message: "Fitur tidak dikenal" });
              return;
            }
            entry.enabled = validated.enabled;
            await chrome.storage.local.set({ [STORAGE_KEY]: config });
            broadcastConfigChange();
            sendResponse({ success: true });
          })();
          return true;
        }
        case "CHANGE_FEATURE_MODE": {
          (async () => {
            const config = await loadConfig();
            if (config.features[validated.key]) {
              config.features[validated.key].mode = validated.mode;
              await chrome.storage.local.set({ [STORAGE_KEY]: config });
              broadcastConfigChange();
            }
            sendResponse({ success: true });
          })();
          return true;
        }
        case "RESET_CONFIG": {
          (async () => {
            await chrome.storage.local.set({
              [STORAGE_KEY]: structuredClone(DEFAULT_CONFIG)
            });
            broadcastConfigChange();
            sendResponse({ success: true });
          })();
          return true;
        }
        case "ADD_URL": {
          (async () => {
            const urls = await loadUrls();
            urls.push({
              id: "url-" + Date.now() + "-" + Math.random().toString(36).substr(2, 9),
              url: validated.url,
              enabled: true,
              isDefault: false
            });
            await chrome.storage.local.set({ [URLS_STORAGE_KEY]: urls });
            broadcastConfigChange();
            sendResponse({ success: true });
          })();
          return true;
        }
        case "DELETE_URL": {
          (async () => {
            let urls = await loadUrls();
            urls = urls.filter((u) => u.id !== validated.id || u.isDefault);
            await chrome.storage.local.set({ [URLS_STORAGE_KEY]: urls });
            broadcastConfigChange();
            sendResponse({ success: true });
          })();
          return true;
        }
        case "TOGGLE_URL": {
          (async () => {
            const urls = await loadUrls();
            for (const u of urls) {
              if (u.id === validated.id) u.enabled = validated.enabled;
            }
            await chrome.storage.local.set({ [URLS_STORAGE_KEY]: urls });
            broadcastConfigChange();
            sendResponse({ success: true });
          })();
          return true;
        }
        case "OPEN_SIDE_PANEL": {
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
        case "PAGE_CONTEXT": {
          const tabId = _sender.tab?.id;
          if (tabId && validated.feature) {
            const v = validated;
            tabContexts.set(tabId, {
              feature: validated.feature,
              data: v.data
            });
            log.log("Page context stored for tab", tabId, ":", validated.feature);
          }
          sendResponse({ success: true });
          return true;
        }
        case "GET_PAGE_CONTEXT": {
          (async () => {
            const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
            const tabId = tabs[0]?.id;
            if (!tabId) {
              sendResponse({ context: null });
              return;
            }
            try {
              const res = await chrome.tabs.sendMessage(tabId, { type: "PAGE_CONTEXT_REQUEST" });
              if (res?.feature) {
                const ctx = { feature: res.feature, data: res.data ?? {} };
                tabContexts.set(tabId, ctx);
                sendResponse({ context: ctx });
                return;
              }
            } catch {
            }
            const cached = tabContexts.get(tabId);
            const url = tabs[0]?.url ?? "";
            sendResponse({
              context: cached && /\/v2\/m-klaim\/detail/.test(url) ? cached : null
            });
          })();
          return true;
        }
        case "PROXY_FETCH": {
          (async () => {
            try {
              if (_sender?.id !== chrome.runtime.id) {
                sendResponse({ success: false, error: "forbidden sender" });
                return;
              }
              const { url, method = "GET", data } = validated;
              if (typeof url !== "string" || !isAllowedProxyUrl(url)) {
                sendResponse({ success: false, error: "URL di luar allowlist host RS" });
                return;
              }
              let fetchUrl = url;
              const opts = {
                method,
                credentials: "include"
              };
              if (data && typeof data === "object") {
                const params = new URLSearchParams(data);
                if (method === "POST") {
                  opts.body = params;
                  opts.headers = { "Content-Type": "application/x-www-form-urlencoded" };
                } else {
                  fetchUrl += "?" + params.toString();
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
        case "QUEUE_API": {
          (async () => {
            try {
              const {
                url,
                method = "GET",
                body
              } = validated;
              if (_sender?.id !== chrome.runtime.id) {
                sendResponse({ ok: false, error: "forbidden sender" });
                return;
              }
              if (typeof url !== "string" || !isAllowedProxyUrl(url)) {
                sendResponse({ ok: false, error: "URL di luar allowlist host RS" });
                return;
              }
              const opts = { method, cache: "no-store" };
              if (body !== void 0 && body !== null) {
                opts.body = JSON.stringify(body);
                opts.headers = { "Content-Type": "application/json" };
              }
              const res = await fetch(url, opts);
              const contentType = res.headers.get("content-type") || "";
              const raw = await res.text();
              let data = null;
              try {
                data = JSON.parse(raw);
              } catch {
                data = raw;
              }
              sendResponse({
                ok: true,
                status: res.status,
                contentType,
                data
              });
            } catch (e) {
              sendResponse({ ok: false, error: String(e) });
            }
          })();
          return true;
        }
        case "TTS_LOCAL": {
          (async () => {
            try {
              const { text } = validated;
              const cached = await ttsCacheGet(text);
              if (cached) {
                sendResponse({ ok: true, mime: cached.mime, data: cached.data });
                return;
              }
              const fetchTts = async (url, timeoutMs = 5e3) => {
                const res = await fetch(url, {
                  mode: "cors",
                  signal: AbortSignal.timeout(timeoutMs)
                });
                if (!res.ok) throw new Error("http " + res.status);
                const buf = await res.arrayBuffer();
                if (!buf || buf.byteLength === 0) throw new Error("empty");
                return {
                  mime: res.headers.get("content-type") || "audio/mpeg",
                  data: Array.from(new Uint8Array(buf))
                };
              };
              let r;
              try {
                r = await fetchTts(
                  "http://127.0.0.1:8765/tts?text=" + encodeURIComponent(text),
                  3e3
                );
              } catch {
                const cfg = await loadConfig().catch(() => null);
                if (cfg && cfg.features?.ttsServer && cfg.features.ttsServer.enabled === false) {
                  throw new Error("tts-server-off");
                }
                r = await fetchTts(buildTtsUrl(sanitizeTtsText(text)));
              }
              void ttsCacheSet(text, r.mime, r.data);
              sendResponse({ ok: true, mime: r.mime, data: r.data });
            } catch (e) {
              sendResponse({ ok: false, reason: "tts-fetch " + String(e).slice(0, 60) });
            }
          })();
          return true;
        }
        case "OPEN_PRINT_DOSSIER": {
          (async () => {
            const html = validated.html;
            if (typeof html !== "string" || !html.length) {
              sendResponse({ success: false });
              return;
            }
            try {
              const key = await saveDossier(html);
              const url = chrome.runtime.getURL(
                "print-berkas-klaim.html?id=" + encodeURIComponent(key)
              );
              await chrome.tabs.create({ url });
              sendResponse({ success: true });
            } catch (err) {
              log.log("OPEN_PRINT_DOSSIER failed:", err);
              sendResponse({ success: false });
            }
          })();
          return true;
        }
        case "TAB_ACTION": {
          (async () => {
            const targetTabId = validated.tabId;
            if (!targetTabId) {
              sendResponse({ success: false });
              return;
            }
            try {
              await chrome.tabs.sendMessage(targetTabId, validated);
              sendResponse({ success: true });
            } catch (err) {
              log.log("TAB_ACTION forward failed:", err);
              sendResponse({ success: false });
            }
          })();
          return true;
        }
        case "TAB_ACTION_RESULT": {
          chrome.runtime.sendMessage(validated).catch(() => {
          });
          sendResponse({ success: true });
          return true;
        }
        case "BATCH_UPLOAD_ACTION":
        case "BATCH_DELETE_ACTION": {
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
        case "MARKS_FLUSH": {
          (async () => {
            try {
              const v = validated;
              const mode = v.mode;
              const onlyFarmasi = mode === "farmasi" ? true : mode === "non-farmasi" ? false : void 0;
              const limit = typeof v.limit === "number" ? v.limit : void 0;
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
    }
  );
  var HEARTBEAT_INTERVAL = 1;
  var DAILY_ALARM = "morbis-daily";
  var DAILY_HOUR = 9;
  function scheduleDailyAlarm() {
    try {
      chrome.alarms.create(DAILY_ALARM, { when: nextNineAm() });
      log.log("Daily alarm scheduled at", DAILY_HOUR + ":00");
    } catch (e) {
      log.error("scheduleDailyAlarm failed:", e);
    }
  }
  function createBaseAlarms() {
    chrome.alarms.create("morbis-heartbeat", { periodInMinutes: HEARTBEAT_INTERVAL });
    chrome.alarms.create("morbis-state-sync", { periodInMinutes: 5 });
  }
  async function lastDailyRun() {
    try {
      const raw = await chrome.storage.local.get(DAILY_LAST_KEY);
      const v = raw?.[DAILY_LAST_KEY];
      return typeof v === "number" ? v : null;
    } catch {
      return null;
    }
  }
  async function maybeRunDailyCatchUp() {
    try {
      if (!isDailyRunDue(await lastDailyRun())) return;
      log.log("Daily catch-up: job 09:00 terlewat, menjalankan sekarang");
      const r = await runDailyJob();
      log.log("Daily catch-up selesai:", JSON.stringify(r.flushed), "prefetch:", r.prefetched);
    } catch (e) {
      log.error("Daily catch-up gagal:", e);
    }
  }
  async function ensureAlarms() {
    try {
      const [heartbeat, daily] = await Promise.all([
        chrome.alarms.get("morbis-heartbeat"),
        chrome.alarms.get(DAILY_ALARM)
      ]);
      if (!heartbeat) createBaseAlarms();
      if (!daily) scheduleDailyAlarm();
    } catch (e) {
      log.error("ensureAlarms failed:", e);
    }
  }
  chrome.runtime.onInstalled.addListener(function() {
    createBaseAlarms();
    scheduleDailyAlarm();
    void flushMarkOutbox(Date.now()).catch(() => {
    });
    void maybeRunDailyCatchUp();
    log.log("Alarms registered (heartbeat, state-sync, daily 09:00)");
  });
  chrome.runtime.onStartup.addListener(function() {
    createBaseAlarms();
    scheduleDailyAlarm();
    void flushMarkOutbox(Date.now()).catch(() => {
    });
    void maybeRunDailyCatchUp();
  });
  chrome.alarms.onAlarm.addListener(function(alarm) {
    if (alarm.name === "morbis-heartbeat") {
      log.log("Heartbeat: SW alive");
      void (async () => {
        await flushMarkOutbox(Date.now(), { onlyFarmasi: false }).catch(() => {
        });
        await flushMarkOutbox(Date.now(), { onlyFarmasi: true, limit: 10 }).catch(() => {
        });
      })();
    }
    if (alarm.name === "morbis-state-sync") {
      syncStateToSession().catch(function() {
      });
      ttsCacheSweep().catch(function() {
      });
    }
    if (alarm.name === DAILY_ALARM) {
      void runDailyJob().catch((e) => log.error("Daily job gagal:", e)).finally(() => scheduleDailyAlarm());
    }
  });
  void ensureAlarms();
  async function syncStateToSession() {
    try {
      const config = await loadConfig();
      await chrome.storage.session.set({
        lastHeartbeat: Date.now(),
        lastSync: Date.now(),
        currentRole: config.currentRole,
        extensionEnabled: config.extensionEnabled
      });
    } catch (e) {
      log.error("State sync failed:", e);
    }
  }
  async function persistOnChange(type) {
    if ([
      "SET_ROLE",
      "TOGGLE_EXTENSION",
      "TOGGLE_FEATURE",
      "CHANGE_FEATURE_MODE",
      "RESET_CONFIG"
    ].includes(type)) {
      await syncStateToSession();
    }
  }
  var VALID_ACTIONS = Object.values(MessageTypes).filter((t) => t !== "CONFIG_CHANGED");
  function validateMessage(msg) {
    if (!msg || typeof msg !== "object") return null;
    const m = msg;
    if (typeof m.type !== "string" || !VALID_ACTIONS.includes(m.type)) return null;
    if (m.type === "PROXY_FETCH" || m.type === "QUEUE_API") {
      if (typeof m.url !== "string") return null;
    }
    if (m.type === "OPEN_PRINT_DOSSIER") {
      if (typeof m.html !== "string") return null;
    }
    if (m.type === "TTS_LOCAL") {
      if (typeof m.text !== "string") return null;
    }
    return m;
  }
  chrome.action.onClicked.addListener(function(tab) {
    if (tab.id) {
      chrome.sidePanel.open({ tabId: tab.id }).catch(function() {
      });
    }
  });
  log.log("Service worker started");
})();
