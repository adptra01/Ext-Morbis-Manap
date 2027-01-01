"use strict";
var __morbis_feature = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key2 of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key2) && key2 !== except)
          __defProp(to, key2, { get: () => from[key2], enumerable: !(desc = __getOwnPropDesc(from, key2)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // src/features/farmasiMarks.ts
  var farmasiMarks_exports = {};
  __export(farmasiMarks_exports, {
    FARMASI_LABELS: () => FARMASI_LABELS,
    FARMASI_SLUGS: () => FARMASI_SLUGS,
    PASIEN_INFO_CACHE_TTL_MS: () => PASIEN_INFO_CACHE_TTL_MS,
    PASIEN_INFO_FETCH_TIMEOUT_MS: () => PASIEN_INFO_FETCH_TIMEOUT_MS,
    RESEP_ID_NOT_FOUND_MESSAGE: () => RESEP_ID_NOT_FOUND_MESSAGE,
    activeSlugFromPresence: () => activeSlugFromPresence,
    cachedPasienInfo: () => cachedPasienInfo,
    computePopoverPosition: () => computePopoverPosition,
    decideCentralAction: () => decideCentralAction,
    emptyFarmasiPresence: () => emptyFarmasiPresence,
    farmasiTriggerLabel: () => farmasiTriggerLabel,
    fetchPasienInfo: () => fetchPasienInfo,
    isCopyResepPrintPage: () => isCopyResepPrintPage,
    isFarmasiSlug: () => isFarmasiSlug,
    isSalinanResepPrintPage: () => isSalinanResepPrintPage,
    labelForSlug: () => labelForSlug,
    makePasienInfoCacheEntry: () => makePasienInfoCacheEntry,
    nextActiveSlug: () => nextActiveSlug,
    nextPopoverIndex: () => nextPopoverIndex,
    outboxStatusFromEntries: () => outboxStatusFromEntries,
    outboxStatusLabel: () => outboxStatusLabel,
    outboxStatusTitle: () => outboxStatusTitle,
    parseCopyResepId: () => parseCopyResepId,
    parseSalinanResepId: () => parseSalinanResepId,
    pickResepId: () => pickResepId,
    resolveDropdownDirection: () => resolveDropdownDirection,
    settledOutboxStatus: () => settledOutboxStatus,
    toggleExclusivePresence: () => toggleExclusivePresence
  });

  // src/features/shared/types.ts
  function getMorbisGlobals() {
    return window;
  }

  // src/features/shared/featureGate.ts
  var STORAGE_KEY = "extensionConfig";
  function decideFeatureGate(key2, config, role) {
    if (config?.extensionEnabled === false) return false;
    const entry = config?.features?.[key2];
    if (!entry) return true;
    if (entry.enabled === false) return false;
    const r = role ?? config?.currentRole ?? "admin";
    if (r === "admin") return true;
    const allowed = entry.allowedRoles;
    if (!Array.isArray(allowed) || allowed.length === 0) return true;
    return allowed.includes(r);
  }
  async function isFeatureEnabled(key2) {
    try {
      const resp = await chrome.runtime.sendMessage({ type: "GET_CONFIG" });
      if (resp?.config) return decideFeatureGate(key2, resp.config);
    } catch {
    }
    try {
      const store2 = await chrome.storage.local.get(STORAGE_KEY);
      const cfg = store2?.[STORAGE_KEY] ?? null;
      return decideFeatureGate(key2, cfg);
    } catch {
      return true;
    }
  }
  function whenFeatureEnabled(key2, fn) {
    isFeatureEnabled(key2).then((ok) => {
      if (!ok) return;
      try {
        fn();
      } catch (e) {
        console.error(`[featureGate:${key2}] gagal jalan:`, e);
      }
    }).catch((e) => console.error(`[featureGate:${key2}] gagal baca config:`, e));
  }

  // src/shared/ui/index.ts
  var injectedSheets = /* @__PURE__ */ new Set();
  function injectCSS(id, css) {
    if (injectedSheets.has(id)) {
      const existing = document.getElementById(id);
      if (existing) return existing;
    }
    const style = document.createElement("style");
    style.id = id;
    style.textContent = css;
    document.head.appendChild(style);
    injectedSheets.add(id);
    return style;
  }
  injectCSS(
    "ext-shared-animations",
    `
  @keyframes fadeSlideIn {
    from { opacity: 0; transform: translateY(8px); }
    to { opacity: 1; transform: translateY(0); }
  }
`
  );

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
  async function isCasemixBaseAlive(base, fetcher = fetch, timeoutMs = 8e3) {
    if (casemixTransportBlockReason(base)) return false;
    try {
      const ctrl = new AbortController();
      const t = globalThis.setTimeout(() => ctrl.abort(), timeoutMs);
      try {
        const res = await fetcher(base + "/api/casemix/pre-op/list?ids=", {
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

  // src/features/shared/resumeHistory.ts
  function readPetugas() {
    try {
      const panel = document.getElementById("userpanel");
      if (panel) {
        let username = "";
        let role = "";
        panel.querySelectorAll(".subgroup").forEach((sg) => {
          const title = (sg.querySelector(".subtitle")?.textContent || "").trim().toLowerCase();
          const content = (sg.querySelector(".subcontent")?.textContent || "").trim();
          if (title === "username" && content) username = content;
          if (title === "role" && content) role = content;
        });
        if (username) return `${username}${role ? ` (${role})` : ""}`;
        const a = panel.querySelector("a");
        const t2 = (a?.textContent || "").trim();
        if (t2 && t2 !== "Petugas Rumah Sakit") return t2;
      }
      const el2 = document.querySelector("#petugas, .petugas, .username, #username, .user-name");
      const t = (el2?.textContent || "").trim();
      if (t) return t.slice(0, 80);
      const dokter = document.querySelector('input[name="dokter"], #dokter, input[name="nama_dokter"]')?.value?.trim();
      if (dokter) return dokter.slice(0, 80);
      const idUser = document.querySelector('input[name="id_user"], #id_user')?.value?.trim();
      if (idUser) return `User #${idUser}`;
    } catch {
    }
    return "";
  }

  // src/features/shared/preOpStorage.ts
  var PRE_OP_TTL_MS = 30 * 24 * 60 * 60 * 1e3;

  // src/features/shared/markStorage.ts
  var TTL_MS = 30 * 24 * 60 * 60 * 1e3;
  var TOMBSTONE_MS = TTL_MS;
  var key = (mark) => "morbis_mark_" + mark + "_markers";
  function store() {
    try {
      return typeof window === "undefined" ? null : window.localStorage;
    } catch {
      return null;
    }
  }
  var UNMARK_KEY = (mark) => "morbis_mark_" + mark + "_unmarks";
  var memoryUnmarks = {};
  function unmarkStore() {
    try {
      return typeof window !== "undefined" ? window.localStorage : null;
    } catch {
      return null;
    }
  }
  function loadUnmarks(mark) {
    const ls = unmarkStore();
    let obj = {};
    if (ls) {
      try {
        const raw = ls.getItem(UNMARK_KEY(mark));
        if (raw) obj = JSON.parse(raw);
      } catch {
      }
    } else {
      obj = memoryUnmarks[mark] ?? {};
    }
    if (!obj || typeof obj !== "object" || Array.isArray(obj)) obj = {};
    const out = {};
    for (const [id, at] of Object.entries(obj)) {
      if (typeof at === "number" && Date.now() - at < TOMBSTONE_MS) out[id] = at;
    }
    return out;
  }
  function saveUnmarks(mark, all) {
    const ls = unmarkStore();
    if (ls) {
      try {
        ls.setItem(UNMARK_KEY(mark), JSON.stringify(all));
      } catch {
      }
    } else {
      memoryUnmarks[mark] = all;
    }
  }
  function markUnmarked(mark, idVisit) {
    const all = loadUnmarks(mark);
    all[idVisit] = Date.now();
    saveUnmarks(mark, all);
  }
  function clearUnmark(mark, idVisit) {
    const all = loadUnmarks(mark);
    delete all[idVisit];
    saveUnmarks(mark, all);
  }
  function readUnmarks(mark) {
    return loadUnmarks(mark);
  }
  function resolveMark(mark, idVisit, localHas, centralHas, now = Date.now(), unmarks) {
    if (localHas) return true;
    const at = (unmarks ?? readUnmarks(mark))[idVisit];
    if (at !== void 0 && now - at < TOMBSTONE_MS) return false;
    if (centralHas === null) return false;
    return centralHas;
  }
  function loadMarkMap(mark, s = store(), now = Date.now()) {
    try {
      const raw = s?.getItem(key(mark));
      if (!raw) return {};
      const obj = JSON.parse(raw);
      const out = {};
      for (const [id, v] of Object.entries(obj)) {
        if (v && typeof v.markedAt === "number" && now - v.markedAt < TTL_MS) {
          out[id] = { idVisit: id, markedAt: v.markedAt, fromCentral: !!v.fromCentral };
        }
      }
      return out;
    } catch {
      return {};
    }
  }
  function saveMarkMap(mark, map, s = store()) {
    try {
      const clean = {};
      for (const [id, v] of Object.entries(map)) {
        clean[id] = { idVisit: id, markedAt: v.markedAt, fromCentral: !!v.fromCentral };
      }
      s?.setItem(key(mark), JSON.stringify(clean));
    } catch {
    }
  }
  function setMark(mark, idVisit, s = store(), now = Date.now(), fromCentral = false) {
    const map = loadMarkMap(mark, s, now);
    const existing = map[idVisit];
    if (fromCentral && existing && !existing.fromCentral) return;
    if (fromCentral && existing) return;
    map[idVisit] = { idVisit, markedAt: now, fromCentral };
    saveMarkMap(mark, map, s);
  }
  function removeMark(mark, idVisit, s = store()) {
    const map = {};
    try {
      const raw = s?.getItem(key(mark));
      if (raw) {
        const obj = JSON.parse(raw);
        for (const [id, v] of Object.entries(obj)) {
          if (v && typeof v.markedAt === "number") {
            map[id] = { idVisit: id, markedAt: v.markedAt, fromCentral: !!v.fromCentral };
          }
        }
      }
    } catch {
    }
    if (idVisit in map) {
      delete map[idVisit];
      saveMarkMap(mark, map, s);
    }
    markUnmarked(mark, idVisit);
  }
  function forgetMarkCentral(mark, idVisit, s = store()) {
    const map = loadMarkMap(mark, s);
    if (!map[idVisit]?.fromCentral) return false;
    delete map[idVisit];
    saveMarkMap(mark, map, s);
    return true;
  }
  function forgetMark(mark, idVisit, s = store()) {
    const map = loadMarkMap(mark, s);
    if (!(idVisit in map)) return false;
    delete map[idVisit];
    saveMarkMap(mark, map, s);
    return true;
  }

  // src/features/shared/markOutbox.ts
  var OUTBOX_PREFIX = "morbis_outbox_";
  var MAX_BACKOFF_MS = 2 * 60 * 60 * 1e3;
  function outboxKey(mark, idVisit) {
    return OUTBOX_PREFIX + mark + "_" + idVisit;
  }
  function cleanInfo(info) {
    const out = {};
    for (const key2 of ["norm", "nama", "noReg", "user", "visitDatetime", "poli"]) {
      const v = info[key2];
      if (typeof v === "string" && v.trim() !== "") out[key2] = v.trim();
    }
    return out;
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
    const store2 = memoryStore;
    return {
      async get(keys) {
        const out = {};
        if (keys === null) {
          for (const [k, v] of store2) out[k] = v;
          return out;
        }
        for (const k of Array.isArray(keys) ? keys : [keys]) {
          if (store2.has(k)) out[k] = store2.get(k);
        }
        return out;
      },
      async set(items) {
        for (const [k, v] of Object.entries(items)) store2.set(k, v);
      },
      async remove(keys) {
        for (const k of Array.isArray(keys) ? keys : [keys]) store2.delete(k);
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
  function enqueue(mark, idVisit, marked, info = {}, area = defaultOutboxArea(), now = Date.now()) {
    return serialized(async () => {
      const key2 = outboxKey(mark, idVisit);
      const raw = await area.get(key2);
      const existing = parseOutboxEntry(raw[key2]);
      const entry = {
        mark,
        idVisit,
        marked,
        // Identitas lama dipertahankan bila klik berikutnya tidak membawa info
        // (mis. klik dari halaman lain yang kolomnya tak lengkap).
        info: { ...existing?.info ?? {}, ...cleanInfo(info) },
        at: now,
        // Intent baru = kesempatan baru: reset backoff agar langsung dicoba.
        tries: 0,
        nextAt: now,
        lastStatus: null,
        lastError: void 0,
        failed: false
      };
      await area.set({ [key2]: entry });
      invalidateListCache(area);
      return entry;
    });
  }
  function updateInfo(mark, idVisit, info = {}, area = defaultOutboxArea()) {
    return serialized(async () => {
      const key2 = outboxKey(mark, idVisit);
      const raw = await area.get(key2);
      const entry = parseOutboxEntry(raw[key2]);
      if (!entry) return false;
      const merged = {
        ...entry,
        info: { ...entry.info, ...cleanInfo(info) }
      };
      await area.set({ [key2]: merged });
      invalidateListCache(area);
      return true;
    });
  }
  async function readEntry(mark, idVisit, area = defaultOutboxArea()) {
    const key2 = outboxKey(mark, idVisit);
    const raw = await area.get(key2);
    return parseOutboxEntry(raw[key2]);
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
  var FAILED_ENTRY_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1e3;
  async function pendingIds(mark, area = defaultOutboxArea()) {
    const set = /* @__PURE__ */ new Set();
    for (const e of await listAll(area)) {
      if (e.mark === mark && !e.failed) set.add(e.idVisit);
    }
    return set;
  }
  function subscribeOutbox(cb) {
    try {
      const ev = globalThis.chrome?.storage?.onChanged;
      if (!ev) return () => void 0;
      const handler = (changes, areaName) => {
        if (areaName !== "local") return;
        if (Object.keys(changes).some((k) => k.startsWith(OUTBOX_PREFIX))) cb();
      };
      ev.addListener(handler);
      return () => ev.removeListener(handler);
    } catch {
      return () => void 0;
    }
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
  var FARMASI_MARK_LABELS = {
    "farmasi-prb": "PRB",
    "farmasi-iter1": "ITER 1X",
    "farmasi-iter2": "ITER 2X",
    "farmasi-umum": "UMUM",
    "farmasi-preop": "PRE-OP",
    "farmasi-postop": "POST OP",
    "farmasi-test": "TEST"
  };
  function farmasiMarkPath(slug, action) {
    return "/api/farmasi/mark/" + encodeURIComponent(slug) + "/" + action;
  }
  function farmasiMarkListPath(slug, resepId) {
    return farmasiMarkPath(slug, "list") + "?ids=" + encodeURIComponent(resepId);
  }
  function farmasiMarkListPathMany(slug, ids) {
    return farmasiMarkPath(slug, "list") + "?ids=" + encodeURIComponent(ids.join(","));
  }
  function hasFarmasiMark(res, resepId) {
    const id = String(resepId ?? "").trim();
    if (!id || !res || res.ok === false) return false;
    const marks = res.marks;
    if (!marks || typeof marks !== "object") return false;
    return Object.prototype.hasOwnProperty.call(marks, id);
  }
  async function fetchFarmasiMarkBatch(resepId) {
    const id = String(resepId ?? "").trim();
    if (!id) return null;
    const results = await Promise.all(
      FARMASI_MARK_SLUGS.map(async (slug) => {
        let res;
        try {
          res = await getJson(farmasiMarkListPath(slug, id));
        } catch {
          res = null;
        }
        const loaded = res !== null && res.ok !== false;
        return [slug, loaded, loaded && hasFarmasiMark(res, id)];
      })
    );
    if (results.some(([, loaded]) => !loaded)) return null;
    const out = {};
    for (const [slug, , marked] of results) if (marked) out[slug] = true;
    return out;
  }
  var FARMASI_MARK_LIST_MAX = 100;
  function parseCentralMarkedAt(value) {
    if (!value || typeof value !== "object" || Array.isArray(value)) return void 0;
    const raw = value.marked_at;
    if (typeof raw !== "string") return void 0;
    const text = raw.trim();
    if (!text) return void 0;
    const t = Date.parse(text.includes(" ") ? text.replace(" ", "T") : text);
    return Number.isFinite(t) ? t : void 0;
  }
  async function fetchFarmasiMarkMapForIds(ids, fetcher = fetch) {
    const list = [...new Set(ids.map((id) => String(id ?? "").trim()).filter(Boolean))];
    if (!list.length) return null;
    const chunks = [];
    for (let i = 0; i < list.length; i += FARMASI_MARK_LIST_MAX) {
      chunks.push(list.slice(i, i + FARMASI_MARK_LIST_MAX));
    }
    const results = await Promise.all(
      FARMASI_MARK_SLUGS.map(async (slug) => {
        const merged = {};
        let loadedAll = true;
        for (const chunk of chunks) {
          let res;
          try {
            res = await getJson(
              farmasiMarkListPathMany(slug, chunk),
              fetcher
            );
          } catch {
            res = null;
          }
          if (res === null || res.ok === false) {
            loadedAll = false;
            break;
          }
          if (res.marks && typeof res.marks === "object" && !Array.isArray(res.marks)) {
            Object.assign(merged, res.marks);
          }
        }
        return [
          slug,
          loadedAll,
          loadedAll ? { ok: true, marks: merged } : null
        ];
      })
    );
    if (results.some(([, loaded]) => !loaded)) return null;
    const out = {};
    for (const [slug, , res] of results) {
      const marks = res?.marks;
      if (!marks || typeof marks !== "object" || Array.isArray(marks)) continue;
      const byId = {};
      for (const [id, value] of Object.entries(marks)) {
        const markedAt = parseCentralMarkedAt(value);
        byId[id] = markedAt === void 0 ? {} : { markedAt };
      }
      out[slug] = byId;
    }
    return out;
  }

  // src/features/shared/farmasiPrintMark.ts
  var hitTime = (h) => typeof h.markedAt === "number" && Number.isFinite(h.markedAt) ? h.markedAt : -Infinity;
  function normalizePrintIds(ids) {
    const raw = typeof ids === "string" ? [ids] : ids;
    const out = [];
    const seen = /* @__PURE__ */ new Set();
    for (const value of raw) {
      const id = String(value ?? "").trim();
      if (!id || seen.has(id)) continue;
      seen.add(id);
      out.push(id);
    }
    return out;
  }
  function pickFarmasiMarkLabel(hits) {
    let best = null;
    for (const hit of hits) {
      if (!FARMASI_MARK_SLUGS.includes(hit.slug)) continue;
      if (!best) {
        best = hit;
        continue;
      }
      const t = hitTime(hit);
      const bt = hitTime(best);
      if (t > bt) {
        best = hit;
      } else if (t === bt && FARMASI_MARK_SLUGS.indexOf(hit.slug) < FARMASI_MARK_SLUGS.indexOf(best.slug)) {
        best = hit;
      }
    }
    return best ? FARMASI_MARK_LABELS[best.slug] : "";
  }
  function resolveFarmasiMarkLabelForIds(ids, s) {
    const list = normalizePrintIds(ids);
    if (!list.length) return "";
    const maps = {};
    for (const slug of FARMASI_MARK_SLUGS) {
      maps[slug] = loadMarkMap(slug, s);
    }
    const hits = [];
    for (const slug of FARMASI_MARK_SLUGS) {
      const map = maps[slug];
      if (!map) continue;
      for (const id of list) {
        const item = map[id];
        if (item) hits.push({ slug, markedAt: item.markedAt });
      }
    }
    return pickFarmasiMarkLabel(hits);
  }
  function withAbortSignal(fetcher, signal) {
    return async (input, init) => {
      const outer = init?.signal ?? null;
      if (typeof AbortSignal !== "undefined" && typeof AbortSignal.any === "function") {
        return fetcher(input, {
          ...init,
          signal: outer ? AbortSignal.any([signal, outer]) : signal
        });
      }
      const ctrl = new AbortController();
      const onAbort = () => ctrl.abort();
      const signals = outer ? [signal, outer] : [signal];
      for (const s of signals) {
        if (s.aborted) ctrl.abort();
        else s.addEventListener("abort", onAbort, { once: true });
      }
      try {
        return await fetcher(input, { ...init, signal: ctrl.signal });
      } finally {
        for (const s of signals) s.removeEventListener("abort", onAbort);
      }
    };
  }
  function mirrorCentralHit(slug, id, store2, now, markedAt) {
    if (store2 === null) return;
    const map = loadMarkMap(slug, store2, now);
    const existing = map[id];
    if (existing && !existing.fromCentral) return;
    map[id] = { idVisit: id, markedAt: markedAt ?? now, fromCentral: true };
    saveMarkMap(slug, map, store2);
  }
  function collectLocalPrintHits(list, store2, now) {
    const maps = {};
    const hits = [];
    for (const slug of FARMASI_MARK_SLUGS) {
      const map = loadMarkMap(slug, store2, now);
      maps[slug] = map;
      for (const id of list) {
        const item = map[id];
        if (!item) continue;
        hits.push({ slug, id, markedAt: item.markedAt, fromCentral: !!item.fromCentral });
      }
    }
    return { hits, maps };
  }
  async function resolveFarmasiMarkLabelForPrint(ids, opts = {}) {
    const list = normalizePrintIds(ids);
    if (!list.length) return "";
    const now = opts.now ?? Date.now();
    const { hits: localHits, maps: localMaps } = collectLocalPrintHits(list, opts.store, now);
    const localLabel = pickFarmasiMarkLabel(localHits);
    if (localLabel && localHits.some((h) => !h.fromCentral)) return localLabel;
    const timeoutMs = typeof opts.timeoutMs === "number" && Number.isFinite(opts.timeoutMs) ? Math.max(0, opts.timeoutMs) : 3e3;
    const ctrl = new AbortController();
    const fetcher = withAbortSignal(opts.fetcher ?? fetch, ctrl.signal);
    let timer;
    const timeout = new Promise((resolve) => {
      timer = globalThis.setTimeout(() => {
        ctrl.abort();
        resolve(null);
      }, timeoutMs);
    });
    const request = fetchFarmasiMarkMapForIds(list, fetcher).catch(() => null);
    const map = await Promise.race([request, timeout]);
    if (timer !== void 0) {
      globalThis.clearTimeout(timer);
    }
    if (!map) return localLabel;
    const unmarks = {};
    for (const slug of FARMASI_MARK_SLUGS) unmarks[slug] = readUnmarks(slug);
    const effective = {};
    const centralHits = [];
    for (const slug of FARMASI_MARK_SLUGS) {
      const byId = map[slug];
      if (!byId) continue;
      const kept = {};
      for (const id of list) {
        const hit = byId[id];
        if (!hit) continue;
        if (!resolveMark(slug, id, false, true, now, unmarks[slug])) continue;
        kept[id] = hit;
        centralHits.push({ slug, markedAt: hit.markedAt });
      }
      if (Object.keys(kept).length > 0) effective[slug] = kept;
    }
    for (const slug of FARMASI_MARK_SLUGS) {
      const byId = effective[slug];
      if (!byId) continue;
      for (const [id, hit] of Object.entries(byId)) {
        mirrorCentralHit(slug, id, opts.store, now, hit.markedAt);
      }
    }
    for (const slug of FARMASI_MARK_SLUGS) {
      const localMap = localMaps[slug];
      if (!localMap) continue;
      for (const id of list) {
        if (!localMap[id]?.fromCentral) continue;
        if (effective[slug]?.[id]) continue;
        forgetMarkCentral(slug, id, opts.store);
      }
    }
    return pickFarmasiMarkLabel(centralHits);
  }
  function farmasiMarkPrintHtml(label) {
    const text = label.trim();
    if (!text) return "";
    const safe = text.replace(
      /[&<>"']/g,
      (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]
    );
    return '<div class="ext-farmasi-mark" style="font-weight:800;color:#b91c1c;border:1.5px solid #b91c1c;background:#fff;text-align:center;font-size:15px!important;line-height:1.3;letter-spacing:.08em;padding:3px 8px;margin:0 0 6px;-webkit-print-color-adjust:exact;print-color-adjust:exact">' + safe + "</div>";
  }
  function installFarmasiMarkPrintBadge(host, label, before) {
    const text = label.trim();
    if (!text) return false;
    const html = farmasiMarkPrintHtml(text);
    const existing = host.querySelector(".ext-farmasi-mark");
    if (existing) {
      if ((existing.textContent || "").trim() !== text) existing.outerHTML = html;
      return true;
    }
    const wrap = document.createElement("div");
    wrap.className = "ext-farmasi-mark-wrap";
    wrap.innerHTML = html;
    let anchorEl = before && before.parentElement === host ? before : null;
    if (!anchorEl) {
      const head = host.querySelector(".t-head");
      anchorEl = head?.nextElementSibling && head.nextElementSibling.parentElement === host ? head.nextElementSibling : null;
    }
    if (anchorEl) host.insertBefore(wrap, anchorEl);
    else host.prepend(wrap);
    return true;
  }
  function removeFarmasiMarkPrintBadge(host) {
    const nodes = Array.from(host.querySelectorAll(".ext-farmasi-mark-wrap, .ext-farmasi-mark"));
    if (nodes.length === 0) return false;
    for (const node of nodes) node.remove();
    return true;
  }

  // src/features/shared/resepPrintFormat.ts
  function resepPrintTxt(el2) {
    return (el2?.textContent || "").replace(/\s+/g, " ").trim();
  }
  function resepFormatEsc(s) {
    return String(s ?? "").replace(
      /[&<>"']/g,
      (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]
    );
  }
  function formatResepAntrian(v) {
    return v ? resepFormatEsc(v.replace(/^(.*?)(\d+)$/, "$1\n$2")) : "-";
  }
  function buildResepPrintHeader(header) {
    return '<header class="t-head"><img class="t-logo" alt="Logo" src="' + resepFormatEsc(header.logoSrc) + '"/><div class="t-bhead"><h1 class="t-hname">' + resepFormatEsc(header.hospitalName) + "</h1>" + (header.subHtml ? '<div class="t-hsub">' + header.subHtml + "</div>" : "") + '</div><div class="t-antrian">' + formatResepAntrian("") + "</div></header>";
  }
  function attachResepQueueNumber(page, resepId) {
    if (!resepId) return;
    void (async () => {
      try {
        let base = "http://dev.rsudkotajambi.id/rs";
        try {
          const ov = localStorage.getItem("ext-farmasi-app-base");
          if (ov && /^https?:\/\//.test(ov)) base = ov.replace(/\/+$/, "");
        } catch {
        }
        const resp = await fetch(base + "/api/queue/lookup?resep_id=" + encodeURIComponent(resepId), {
          cache: "no-store",
          credentials: "omit",
          signal: AbortSignal.timeout(8e3)
        });
        if (!resp.ok) return;
        const j = await resp.json();
        if (j?.ok && j?.found && j?.queue?.queue_number) {
          const el2 = page.querySelector(".t-antrian");
          if (el2 && el2.isConnected) {
            el2.textContent = j.queue.queue_number.replace(/^(.*?)(\d+)$/, "$1\n$2");
          }
        }
      } catch {
      }
    })();
  }
  function buildResepMedListHtml(meds) {
    const esc = resepFormatEsc;
    return meds.map((m) => {
      if (m.subMeds && m.subMeds.length) {
        const lines = m.subMeds.map((s, i) => {
          const jml2 = s.jml ? '<span class="med-jml">Jml: ' + esc(s.jml) + "</span>" : "";
          return '<div class="med-line' + (i > 0 ? " indent" : "") + '">' + (i === 0 ? '<span class="med-no">' + esc(m.no) + "</span> " : "") + '<span class="med-name">' + esc(s.name) + "</span>" + jml2 + "</div>";
        }).join("");
        const jadi = m.jml ? '<div class="med-jadiracik">Jml ' + esc(m.jml) + "</div>" : "";
        const atr2 = m.aturan ? '<div class="med-aturan">' + esc(m.aturan) + "</div>" : "";
        return '<div class="med">' + lines + jadi + atr2 + "</div>";
      }
      const jml = m.jml ? '<span class="med-jml">Jml: ' + esc(m.jml) + "</span>" : "";
      const atr = m.aturan ? '<div class="med-aturan">' + esc(m.aturan) + "</div>" : "";
      const raw = m.raw ? ' style="font-family:monospace;font-size:10px;white-space:pre-wrap"' : "";
      return '<div class="med"><div class="med-line"' + raw + '><span class="med-no">' + esc(m.no) + '</span> <span class="med-name">' + esc(m.name) + "</span>" + jml + "</div>" + atr + "</div>";
    }).join("");
  }
  function normalizeResepPrintIds(ids) {
    return normalizePrintIds(ids);
  }
  function startResepPrintMarkLabel(markIds, timeoutMs = 3e3) {
    return resolveFarmasiMarkLabelForPrint(markIds, { timeoutMs });
  }
  function resepPrintMarkHtml(label) {
    return farmasiMarkPrintHtml(label);
  }
  function installResepPrintFormatStyle() {
    const SID = "ext-resep-print-format-style";
    const existing = document.getElementById(SID);
    if (existing) {
      document.head.appendChild(existing);
      return;
    }
    const base = (sel) => `.halaman ${sel},.page ${sel}`;
    document.head.appendChild(
      Object.assign(document.createElement("style"), {
        id: SID,
        textContent: [
          "/* Format resep farmasi global: header + daftar obat */",
          /* Header */
          base(".t-head") + "{display:flex;align-items:center;padding-bottom:6px;border-bottom:1.5px solid #000;margin-bottom:8px;gap:10px}",
          base(".t-logo") + "{width:50px;height:50px;object-fit:contain;object-position:left top;flex:none}",
          base(".t-bhead") + "{flex:1;font-size:11px;min-width:0}",
          base(".t-hname") + "{font-size:12px;font-weight:800;margin:0 0 2px;letter-spacing:-.01em}",
          base(".t-hsub") + "{line-height:1.2;font-size:10px}",
          base(".t-title") + "{text-align:center;font-weight:700;font-size:12px;letter-spacing:.3px;margin:2px 0 6px;text-transform:uppercase}",
          base(".t-antrian") + "{flex:none;text-align:right;font-size:36px!important;font-weight:800;color:#198754;letter-spacing:-.02em;font-variant-numeric:tabular-nums;line-height:1;white-space:pre-line;min-width:0;overflow-wrap:anywhere}",
          /* Daftar obat */
          base(".t-meds") + "{margin-bottom:8px;font-size:11px;min-width:0}",
          base(".med") + "{margin-bottom:6px}",
          base(".med-line") + "{font-size:11px;line-height:1.35;text-align:left}",
          base(".med-line.indent") + "{margin-left:0}",
          base(".med-no") + "{font-weight:400}",
          base(".med-name") + "{font-weight:600}",
          base(".med-jml") + "{white-space:nowrap;font-weight:600;color:#047857}",
          base(".med-aturan") + "{margin-left:0;font-size:10px;color:#374151;margin-top:1px}",
          base(".med-jadiracik") + "{margin-top:3px;padding-top:1px;font-size:11px;font-weight:700}",
          /* Density compact/ultra — header + daftar obat (specificity lebih
             tinggi dari base: .halaman.compact .t-antrian (0,3,0) > (0,2,0)) */
          ".halaman.compact .t-head{padding-bottom:4px;margin-bottom:6px;gap:8px}",
          ".halaman.compact .t-logo{width:45px;height:45px}",
          ".halaman.compact .t-hname{font-size:11px!important}",
          ".halaman.compact .t-antrian{font-size:30px!important}",
          ".halaman.compact .t-meds{margin-bottom:4px}",
          ".halaman.compact .med{margin-bottom:3px}",
          ".halaman.ultra .t-head{padding-bottom:3px;margin-bottom:4px;gap:6px}",
          ".halaman.ultra .t-logo{width:40px;height:40px}",
          ".halaman.ultra .t-hname{font-size:10px!important}",
          ".halaman.ultra .t-antrian{font-size:26px!important}",
          ".halaman.ultra .t-meds{margin-bottom:2px}",
          ".halaman.ultra .med{margin-bottom:2px}",
          ".halaman.ultra .med-line{font-size:10px!important}"
        ].join("\n")
      })
    );
  }
  var metaEsc = (s) => String(s ?? "").replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]
  );
  function resepPrintPasienRow(row) {
    const spans = row.querySelectorAll("span");
    const bText = resepPrintTxt(row.querySelector("b")).replace(/:$/, "").trim();
    const first = spans.length >= 2 ? resepPrintTxt(spans[0]).replace(/:$/, "").trim() : "";
    const label = first || bText;
    if (!label) return null;
    const value = spans.length ? resepPrintTxt(spans[spans.length - 1]) : "";
    return [label, value === ":" ? "" : value];
  }
  async function fetchTelaahBiodata(resepId) {
    if (!resepId) return null;
    try {
      const resp = await fetch(
        "/inventory/print/telaah-resep-manap-new?id_resep=" + encodeURIComponent(resepId),
        { credentials: "include", cache: "no-store", signal: AbortSignal.timeout(8e3) }
      );
      if (!resp.ok) return null;
      const doc = new DOMParser().parseFromString(await resp.text(), "text/html");
      const left = [];
      const right = [];
      const pushRow = (target, row) => {
        const parsed = resepPrintPasienRow(row);
        if (parsed) target.push([parsed[0], parsed[1], ""]);
      };
      doc.querySelectorAll(".pasien > div").forEach((col, idx) => {
        const target = idx === 0 ? left : right;
        col.querySelectorAll(".row").forEach((row) => pushRow(target, row));
      });
      if (!left.length && !right.length) {
        doc.querySelectorAll(".pasien .row").forEach((row) => pushRow(left, row));
      }
      if (!left.length && !right.length) return null;
      return { left, right };
    } catch {
      return null;
    }
  }
  function buildTelaahMetaGridHtml(left, right, fills = {}) {
    const fill = (re, label, value) => {
      if (!value || value === "-") return;
      for (const rows of [right, left]) {
        const row = rows.find(([l]) => re.test(l));
        if (row) {
          if (!row[1] || row[1] === "-") row[1] = value;
          return;
        }
      }
      right.push([label, value, ""]);
    };
    fill(/^diagnosa/i, "Diagnosa", fills.diagnosa);
    fill(/^sip/i, "SIP", fills.sip);
    const card = (rows, side) => '<section class="tm-card tm-card--' + side + '"><div class="tm-col">' + rows.map(
      ([label, value]) => '<div class="tm-row"><span class="tm-label">' + metaEsc(label) + ':</span><span class="tm-val">' + metaEsc(value) + "</span></div>"
    ).join("") + "</div></section>";
    return '<div class="tm-meta-grid">' + card(left, "left") + card(right, "right") + "</div>";
  }
  function scheduleTelaahBiodataSync(host, resepId, isAlive, fills = {}) {
    void fetchTelaahBiodata(resepId).then((rows) => {
      if (!rows || !isAlive()) return;
      const grid = host.querySelector(".tm-meta-grid");
      if (!grid || !grid.isConnected) return;
      grid.outerHTML = buildTelaahMetaGridHtml(rows.left, rows.right, fills);
    }).catch(() => void 0);
  }

  // src/features/farmasiMarks.ts
  var FARMASI_SLUGS = FARMASI_MARK_SLUGS;
  var FARMASI_LABELS = FARMASI_MARK_LABELS;
  function emptyFarmasiPresence() {
    const out = {};
    for (const slug of FARMASI_MARK_SLUGS) out[slug] = false;
    return out;
  }
  function isFarmasiSlug(v) {
    return FARMASI_SLUGS.includes(v);
  }
  function labelForSlug(slug) {
    return isFarmasiSlug(slug) ? FARMASI_LABELS[slug] : "";
  }
  function farmasiTriggerLabel(active) {
    return active ? FARMASI_LABELS[active] : "Tandai Farmasi";
  }
  function activeSlugFromPresence(presence) {
    for (const slug of FARMASI_SLUGS) {
      if (presence[slug]) return slug;
    }
    return null;
  }
  function nextActiveSlug(current, clicked) {
    return current === clicked ? null : clicked;
  }
  function toggleExclusivePresence(presence, clicked) {
    const next = nextActiveSlug(activeSlugFromPresence(presence), clicked);
    const out = emptyFarmasiPresence();
    if (next) out[next] = true;
    return out;
  }
  var RESEP_ID_NOT_FOUND_MESSAGE = "[MORBIS Ext] Penanda farmasi tidak bisa disimpan: ID resep tidak ditemukan di halaman ini. Buka dari halaman detail resep pasien.";
  function pickResepId(candidates) {
    for (const c of candidates) {
      const v = (c ?? "").trim();
      if (v) return v;
    }
    return "";
  }
  function resolveDropdownDirection(rect, viewportHeight, popoverHeight, margin = 10) {
    return viewportHeight - rect.bottom >= popoverHeight + margin ? "down" : "up";
  }
  function nextPopoverIndex(current, key2, count) {
    if (count <= 0) return null;
    const last = count - 1;
    switch (key2) {
      case "ArrowDown":
        return current < 0 ? 0 : (current + 1) % count;
      case "ArrowUp":
        return current <= 0 ? last : current - 1;
      case "Home":
        return 0;
      case "End":
        return last;
      default:
        return null;
    }
  }
  function computePopoverPosition(rect, viewport, popover) {
    const direction = resolveDropdownDirection(rect, viewport.height, popover.height);
    const maxLeft = Math.max(8, viewport.width - popover.width - 8);
    const left = Math.max(8, Math.min(rect.right - popover.width, maxLeft));
    const top = direction === "down" ? rect.bottom + 4 : Math.max(8, rect.top - popover.height - 4);
    return { left, top, direction };
  }
  function decideCentralAction(args) {
    if (args.centralHas) {
      return args.hasUnmark || args.localPresent || args.hasOtherUserMark ? "none" : "set-central";
    }
    return args.localPresent && args.localFromCentral && !args.hasPending ? "forget" : "none";
  }
  function settledOutboxStatus(results) {
    return results.some((r) => r.status === "rejected") ? "failed" : null;
  }
  function outboxStatusFromEntries(entries) {
    let pending = false;
    for (const entry of entries) {
      if (!entry) continue;
      if (entry.failed) return "failed";
      pending = true;
    }
    return pending ? "pending" : null;
  }
  var PASIEN_INFO_CACHE_TTL_MS = 5 * 60 * 1e3;
  function makePasienInfoCacheEntry(resepId, info, now = Date.now()) {
    return { resepId, norm: info.norm, nama: info.nama, at: now };
  }
  function cachedPasienInfo(entry, resepId, now = Date.now()) {
    if (!entry || entry.resepId !== resepId) return null;
    if (now - entry.at >= PASIEN_INFO_CACHE_TTL_MS) return null;
    return { norm: entry.norm, nama: entry.nama };
  }
  function outboxStatusTitle(status, marked = false) {
    if (status === "pending") {
      return marked ? "Belum disinkronkan ke server \u2014 akan dicoba otomatis (atau pakai Sinkron Penanda Farmasi)" : "Belum disinkronkan (pembatalan penanda) \u2014 akan dicoba otomatis (atau pakai Sinkron Penanda Farmasi)";
    }
    if (status === "failed")
      return "Gagal sinkron ke server \u2014 akan dicoba ulang otomatis (atau pakai Sinkron Penanda Farmasi)";
    if (marked) return "Sudah disinkronkan";
    return "";
  }
  function outboxStatusLabel(status) {
    if (status === "pending") return "Belum sinkron";
    if (status === "failed") return "Gagal sinkron";
    return "Sudah sinkron";
  }
  function isCopyResepPrintPage(pathname) {
    return pathname.includes("/all-cetak/resep/cetak-copy-resep");
  }
  function parseCopyResepId(search) {
    try {
      const params = new URLSearchParams(search);
      return (params.get("id") || params.get("id_resep") || params.get("penjualan") || "").trim();
    } catch {
      return "";
    }
  }
  function isSalinanResepPrintPage(pathname) {
    const p = pathname.replace(/\/+$/, "");
    return p === "/inventory/print/cetak-resep" || p.endsWith("/inventory/print/cetak-resep");
  }
  function parseSalinanResepId(search) {
    try {
      const params = new URLSearchParams(search);
      return (params.get("id_resep") || params.get("id") || params.get("penjualan") || "").trim();
    } catch {
      return "";
    }
  }
  var ROW_ID = "ext-farmasi-mark-row";
  var BTN_ID = "ext-farmasi-mark-btn";
  var SYNC_BTN_ID = "ext-farmasi-mark-sync-btn";
  var SYNC_STATUS_ID = "ext-farmasi-mark-sync-status";
  var POP_ID = "ext-farmasi-mark-popover";
  var BADGE_ID = "ext-farmasi-mark-badge";
  var LOCAL_BADGE_ID = "ext-farmasi-mark-local-badge";
  var OWN_FIELDSET_ID = "ext-farmasi-mark-fieldset";
  var CSS_ID = "ext-farmasi-mark-styles";
  var g = getMorbisGlobals();
  var started = false;
  var runGen = 0;
  var observer = null;
  var observerTimer;
  var observerEl = null;
  var centralCache = null;
  var centralFetchedFor = "";
  var centralInflightFor = "";
  var centralTriedFor = "";
  var centralTriedAt = 0;
  var CENTRAL_RETRY_MS = 15e3;
  var pasienCache = null;
  var outboxStatus = null;
  var outboxStatusResepId = null;
  var outboxFailedResepId = null;
  var outboxRefreshSeq = 0;
  var outboxUnsubscribe = null;
  var copyPrintBeforePrint = null;
  var OUTBOX_ATTR = "data-ext-farmasi-outbox";
  function el(tag, css, text) {
    const node = document.createElement(tag);
    if (css) node.style.cssText = css;
    if (text) node.textContent = text;
    return node;
  }
  function resolveResepId() {
    try {
      const val = (sel) => document.querySelector(sel)?.value?.trim() || "";
      const search = typeof location !== "undefined" ? location.search : "";
      const q = new URLSearchParams(search);
      return pickResepId([
        val("#id_resep"),
        val('input[name="nomor_resep"]'),
        val('input[name="id_resep"]'),
        q.get("id"),
        q.get("id_resep"),
        q.get("penjualan")
      ]);
    } catch {
      return "";
    }
  }
  function effectivePresence(resepId) {
    const out = emptyFarmasiPresence();
    const cacheForThis = centralCache && centralFetchedFor === resepId ? centralCache : null;
    for (const slug of FARMASI_SLUGS) {
      const localHas = resepId in loadMarkMap(slug);
      const centralHas = cacheForThis ? !!cacheForThis[slug] : null;
      out[slug] = resolveMark(slug, resepId, localHas, centralHas);
    }
    return out;
  }
  function currentActiveSlug(resepId) {
    return resepId ? activeSlugFromPresence(effectivePresence(resepId)) : null;
  }
  var cssInjected = false;
  function ensureCss() {
    if (cssInjected) return;
    injectCSS(
      CSS_ID,
      `
    #${BTN_ID} {
      display:inline-flex;align-items:center;gap:4px;margin:2px 6px 2px 0;
      padding:6px 12px;font-size:13px;font-weight:600;line-height:1.4;
      color:#1e293b;background:#f8fafc;border:1px solid #cbd5e1;border-radius:6px;
      cursor:pointer;user-select:none;
    }
    #${BTN_ID}:hover { background:#e2e8f0; }
    #${BTN_ID}.active {
      background:#dc2626 !important;border-color:#dc2626 !important;color:#fff !important;
      box-shadow:0 2px 6px rgba(220,38,38,.35);
    }
    #${SYNC_BTN_ID} {
      display:inline-flex;align-items:center;gap:4px;margin:2px 6px 2px 0;
      padding:6px 10px;font-size:12px;font-weight:600;line-height:1.4;
      color:#0f766e;background:#f0fdfa;border:1px solid #99f6e4;border-radius:6px;
      cursor:pointer;user-select:none;
    }
    #${SYNC_BTN_ID}:hover { background:#ccfbf1; }
    #${SYNC_BTN_ID}[disabled] { opacity:.7;cursor:wait; }
    #${SYNC_STATUS_ID} {
      font-size:12px;color:#475569;margin-left:2px;white-space:nowrap;
    }
    /* Status antrean kirim: putus-putus = belum masuk antrean, merah = gagal. */
    #${BTN_ID}[${OUTBOX_ATTR}="pending"] { border-style:dashed; }
    #${BTN_ID}[${OUTBOX_ATTR}="failed"] {
      border:2px dashed #7f1d1d !important;background:#fee2e2 !important;
      color:#b91c1c !important;
    }
    .ext-farmasi-badge[${OUTBOX_ATTR}="pending"] { border-style:dashed; opacity:.85; }
    .ext-farmasi-badge[${OUTBOX_ATTR}="failed"] {
      background:#7f1d1d;border-color:#450a0a;border-style:dashed;
    }
    /* Spinner status pending: masih menunggu SW meng-ACK (terkirim ke pusat). */
    @keyframes ext-farmasi-spin { to { transform:rotate(360deg); } }
    #${BTN_ID}[${OUTBOX_ATTR}="pending"]::after,
    .ext-farmasi-badge[${OUTBOX_ATTR}="pending"]::after {
      content:"";display:inline-block;width:9px;height:9px;margin-left:6px;
      vertical-align:middle;border:2px solid currentColor;border-right-color:transparent;
      border-radius:50%;animation:ext-farmasi-spin .8s linear infinite;
    }
    @media (prefers-reduced-motion: reduce) {
      #${BTN_ID}[${OUTBOX_ATTR}="pending"]::after,
      .ext-farmasi-badge[${OUTBOX_ATTR}="pending"]::after {
        animation:none; /* tetap ada cincin sebagai indikator, tanpa rotasi */
      }
    }
    .ext-farmasi-badge {
      display:inline-block;padding:2px 8px;margin-right:6px;vertical-align:middle;
      font-size:11px;font-weight:800;line-height:1.3;letter-spacing:.02em;
      color:#fff;background:#dc2626;border:1px solid #b91c1c;border-radius:4px;
      white-space:nowrap;
    }
    #${POP_ID} {
      position:fixed;z-index:2147483600;width:190px;background:#fff;
      border:1px solid #cbd5e1;border-radius:8px;box-shadow:0 10px 28px rgba(15,23,42,.22);
      padding:6px;display:none;font-family:system-ui,-apple-system,sans-serif;
    }
    .ext-farmasi-pop-item {
      display:flex;align-items:center;gap:8px;width:100%;box-sizing:border-box;
      padding:7px 9px;font-size:13px;font-weight:600;color:#1e293b;text-align:left;
      background:transparent;border:none;border-radius:5px;cursor:pointer;
    }
    .ext-farmasi-pop-item:hover { background:#f1f5f9; }
    .ext-farmasi-pop-item.active { background:#fee2e2;color:#b91c1c; }
    /* UI fitur tidak ikut tercetak; badge cetak (ext-farmasi-mark)
       disisipkan farmasiPrintMark ke root dokumen. */
    @media print {
      #${ROW_ID}, #${POP_ID}, .ext-farmasi-badge { display:none !important; }
    }`
    );
    cssInjected = true;
  }
  function paintBodyDataset(active) {
    try {
      if (!document.body?.dataset) return;
      if (active) {
        const label = FARMASI_LABELS[active];
        if (document.body.dataset.extFarmasiMark !== label)
          document.body.dataset.extFarmasiMark = label;
      } else if (document.body.dataset.extFarmasiMark !== void 0) {
        delete document.body.dataset.extFarmasiMark;
      }
    } catch {
    }
  }
  function syncOutboxAttr(elm) {
    if (!elm) return;
    if (outboxStatus) {
      if (elm.getAttribute(OUTBOX_ATTR) !== outboxStatus) elm.setAttribute(OUTBOX_ATTR, outboxStatus);
      if (outboxStatus === "pending") {
        if (elm.getAttribute("aria-busy") !== "true") elm.setAttribute("aria-busy", "true");
      } else if (elm.hasAttribute("aria-busy")) {
        elm.removeAttribute("aria-busy");
      }
    } else {
      if (elm.hasAttribute(OUTBOX_ATTR)) elm.removeAttribute(OUTBOX_ATTR);
      if (elm.hasAttribute("aria-busy")) elm.removeAttribute("aria-busy");
    }
  }
  function ensureBadgeEl(id) {
    let badge = document.getElementById(id);
    if (!badge) {
      badge = document.createElement("span");
      badge.id = id;
      badge.className = "ext-farmasi-badge";
    }
    return badge;
  }
  function paintBadges(active) {
    const label = active ? FARMASI_LABELS[active] : "";
    const bar = document.getElementById("ext-antrian-bar");
    let barBadge = document.getElementById(BADGE_ID);
    if (bar && active) {
      if (!barBadge || barBadge.parentElement !== bar) barBadge = ensureBadgeEl(BADGE_ID);
      if (barBadge.textContent !== label) barBadge.textContent = label;
      if (barBadge.getAttribute("data-ext-farmasi-slug") !== active)
        barBadge.setAttribute("data-ext-farmasi-slug", active);
      syncOutboxAttr(barBadge);
      if (bar.firstChild !== barBadge) bar.prepend?.(barBadge);
    } else if (barBadge) {
      barBadge.remove();
    }
    const localBadge = document.getElementById(LOCAL_BADGE_ID);
    if (localBadge) {
      const show = !!active && !bar;
      const wantDisplay = show ? "" : "none";
      if (localBadge.style.display !== wantDisplay) localBadge.style.display = wantDisplay;
      if (show && localBadge.textContent !== label) localBadge.textContent = label;
      if (show && active && localBadge.getAttribute("data-ext-farmasi-slug") !== active)
        localBadge.setAttribute("data-ext-farmasi-slug", active);
      syncOutboxAttr(localBadge);
    }
  }
  function paintButton(active) {
    const btn = document.getElementById(BTN_ID);
    if (!btn) return;
    const text = farmasiTriggerLabel(active) + " \u25BE";
    if (btn.textContent !== text) btn.textContent = text;
    const wantClass = "btn ext-farmasi-mark-btn" + (active ? " active" : "");
    if (btn.className !== wantClass) btn.className = wantClass;
    btn.setAttribute("aria-expanded", isPopoverOpen() ? "true" : "false");
    syncOutboxAttr(btn);
    const baseTitle = active ? `Ditandai ${FARMASI_LABELS[active]} \u2014 klik untuk mengganti/batalkan` : "Tandai farmasi: PRB / Iter 1x / Iter 2x / Umum / Pre-Op / Post Op / TEST";
    const extraTitle = outboxStatusTitle(outboxStatus, !!active);
    const title = extraTitle ? `${baseTitle} \u2014 ${extraTitle}` : baseTitle;
    if (btn.title !== title) btn.title = title;
  }
  function paintPopoverItems(active) {
    const pop = document.getElementById(POP_ID);
    if (!pop) return;
    (pop.querySelectorAll?.(".ext-farmasi-pop-item") ?? []).forEach((item) => {
      const slug = item.getAttribute("data-ext-farmasi-slug") ?? "";
      const isActive = slug !== "" && slug === active;
      const wantClass = "ext-farmasi-pop-item" + (isActive ? " active" : "");
      if (item.className !== wantClass) item.className = wantClass;
      item.setAttribute("aria-checked", isActive ? "true" : "false");
      const text = (isActive ? "\u2713 " : "") + labelForSlug(slug);
      if (item.textContent !== text) item.textContent = text;
    });
  }
  function paintAll() {
    const resepId = resolveResepId();
    const ownerResepId = resepId || null;
    if (ownerResepId !== outboxStatusResepId) {
      outboxStatusResepId = ownerResepId;
      outboxStatus = null;
      if (resepId) void refreshOutboxStatus(resepId);
    }
    const active = currentActiveSlug(resepId);
    paintButton(active);
    paintPopoverItems(active);
    paintBadges(active);
    paintBodyDataset(active);
    if (resepId) void refreshCentral(resepId);
  }
  async function refreshOutboxStatus(resepId) {
    if (!started || !resepId) return;
    const seq = ++outboxRefreshSeq;
    const entries = await Promise.all(
      FARMASI_SLUGS.map((slug) => readEntry(slug, resepId).catch(() => null))
    );
    if (!started) return;
    if (seq !== outboxRefreshSeq) return;
    const activeResepId = resolveResepId();
    if (activeResepId !== resepId) {
      if (activeResepId) void refreshOutboxStatus(activeResepId);
      return;
    }
    outboxStatusResepId = resepId;
    const next = outboxFailedResepId === resepId ? "failed" : outboxStatusFromEntries(entries);
    if (next === outboxStatus) return;
    outboxStatus = next;
    paintAll();
  }
  function isPopoverOpen() {
    const pop = document.getElementById(POP_ID);
    return !!pop && pop.style.display !== "none" && pop.style.display !== "";
  }
  function positionPopover() {
    const btn = document.getElementById(BTN_ID);
    const pop = document.getElementById(POP_ID);
    if (!btn || !pop) return;
    const rect = btn.getBoundingClientRect();
    const pos = computePopoverPosition(
      { top: rect.top, bottom: rect.bottom, left: rect.left, right: rect.right },
      { width: window.innerWidth, height: window.innerHeight },
      { width: pop.offsetWidth || 190, height: pop.offsetHeight || 150 }
    );
    pop.style.left = pos.left + "px";
    pop.style.top = pos.top + "px";
    pop.setAttribute("data-direction", pos.direction);
  }
  var scrollBound = false;
  function onWindowScroll() {
    if (isPopoverOpen()) positionPopover();
  }
  function attachScrollListener() {
    if (scrollBound) return;
    try {
      window.addEventListener("scroll", onWindowScroll, { passive: true });
      scrollBound = true;
    } catch {
    }
  }
  function detachScrollListener() {
    if (!scrollBound) return;
    try {
      window.removeEventListener("scroll", onWindowScroll);
    } catch {
    }
    scrollBound = false;
  }
  function popoverItems() {
    const pop = document.getElementById(POP_ID);
    if (!pop) return [];
    return Array.from(pop.querySelectorAll(".ext-farmasi-pop-item"));
  }
  function focusItem(elm) {
    if (!elm) return;
    try {
      elm.focus({ preventScroll: true });
    } catch {
      try {
        elm.focus();
      } catch {
      }
    }
  }
  function openPopover() {
    const pop = document.getElementById(POP_ID);
    if (!pop) return;
    const active = currentActiveSlug(resolveResepId());
    paintPopoverItems(active);
    pop.style.display = "block";
    positionPopover();
    attachScrollListener();
    paintButton(active);
    const items = popoverItems();
    focusItem(items.find((i) => i.getAttribute("data-ext-farmasi-slug") === active) ?? items[0]);
  }
  function closePopover() {
    detachScrollListener();
    const pop = document.getElementById(POP_ID);
    if (pop && pop.style.display !== "none") pop.style.display = "none";
    const btn = document.getElementById(BTN_ID);
    if (btn) btn.setAttribute("aria-expanded", "false");
    try {
      if (pop && btn && pop.contains(document.activeElement)) focusItem(btn);
    } catch {
    }
  }
  function onDocumentClick(e) {
    const target = e.target;
    if (!target) return;
    const pop = document.getElementById(POP_ID);
    const btn = document.getElementById(BTN_ID);
    if (pop && pop.contains(target) || btn && btn.contains(target)) return;
    closePopover();
  }
  function onDocumentKeydown(e) {
    if (e.key === "Escape") {
      closePopover();
      return;
    }
    if (!isPopoverOpen()) return;
    const key2 = e.key;
    if (key2 !== "ArrowDown" && key2 !== "ArrowUp" && key2 !== "Home" && key2 !== "End" && key2 !== "Enter" && key2 !== " ")
      return;
    const items = popoverItems();
    if (!items.length) return;
    const focusedIdx = items.indexOf(document.activeElement);
    if (key2 === "Enter" || key2 === " ") {
      if (focusedIdx >= 0) {
        e.preventDefault();
        items[focusedIdx].click();
      }
      return;
    }
    const next = nextPopoverIndex(focusedIdx, key2, items.length);
    if (next !== null) {
      e.preventDefault();
      focusItem(items[next]);
    }
  }
  function onWindowResize() {
    if (isPopoverOpen()) positionPopover();
  }
  function requestFarmasiFlush() {
    try {
      const rt = globalThis.chrome?.runtime;
      const r = rt?.sendMessage?.({ type: "MARKS_FLUSH", mode: "farmasi", limit: 20 });
      void r?.catch?.(() => {
      });
    } catch {
    }
  }
  async function runManualFarmasiSync() {
    const btn = document.getElementById(SYNC_BTN_ID);
    const status = document.getElementById(SYNC_STATUS_ID);
    if (!btn || btn.dataset.syncing === "1") return;
    btn.dataset.syncing = "1";
    btn.disabled = true;
    if (status) status.textContent = "Menyinkronkan...";
    try {
      const rt = globalThis.chrome?.runtime;
      const res = await rt?.sendMessage?.({
        type: "MARKS_FLUSH",
        mode: "farmasi",
        limit: 50
      });
      if (status) {
        if (res?.ok) {
          status.textContent = `Sinkron: terkirim ${res.sent ?? 0}, gagal ${res.failed ?? 0}, sisa ${res.pending ?? 0}`;
        } else {
          status.textContent = `Gagal sinkron: ${res?.error || "tidak ada respons"}`;
        }
      }
    } catch (e) {
      if (status) status.textContent = `Gagal sinkron: ${e instanceof Error ? e.message : "error"}`;
    } finally {
      btn.dataset.syncing = "";
      btn.disabled = false;
      const resepId = resolveResepId();
      if (resepId) void refreshOutboxStatus(resepId);
    }
  }
  function onWindowOnline() {
    const resepId = resolveResepId();
    if (resepId) void refreshOutboxStatus(resepId);
    requestFarmasiFlush();
  }
  function pickStr(env, ...keys) {
    for (const k of keys) {
      const v = env[k];
      if (v != null && String(v).trim() !== "") return String(v).trim();
    }
    return "";
  }
  function pasienFromDom() {
    const val = (sel) => document.querySelector(sel)?.value?.trim() || "";
    let normQ = "";
    let namaQ = "";
    try {
      const p = new URLSearchParams(typeof location !== "undefined" ? location.search : "");
      normQ = p.get("norm") ?? "";
      namaQ = p.get("nama") ?? "";
    } catch {
    }
    return {
      norm: pickResepId([val("#norm"), val("#no_rm"), normQ]),
      nama: pickResepId([val("#nama_pasien"), val("#nama"), namaQ])
    };
  }
  var PASIEN_INFO_FETCH_TIMEOUT_MS = 5e3;
  function safePasienFromDom() {
    try {
      return pasienFromDom();
    } catch {
      return { norm: "", nama: "" };
    }
  }
  async function fetchPasienInfo(resepId) {
    const hit = cachedPasienInfo(pasienCache, resepId);
    if (hit) return hit;
    const fromDom = safePasienFromDom();
    let norm = fromDom.norm;
    let nama = fromDom.nama;
    const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => {
      try {
        ctrl.abort();
      } catch {
      }
    }, PASIEN_INFO_FETCH_TIMEOUT_MS) : void 0;
    let envelopeAnswered = false;
    try {
      const resp = await fetch(
        "/inventory/resep/akses/penerimaan?type=ajax&opsi=data-resep-new&q=1&id=" + encodeURIComponent(resepId),
        {
          credentials: "include",
          cache: "no-store",
          ...ctrl ? { signal: ctrl.signal } : {}
        }
      );
      if (resp.ok) {
        const env = await resp.json();
        if (!norm) norm = pickStr(env, "NO_RM", "NORM", "no_rm", "norm");
        if (!nama) nama = pickStr(env, "NAMA_PAS", "NAMA_PASIEN", "nama_pasien", "NAMA");
        envelopeAnswered = true;
      }
    } catch {
    } finally {
      if (timer !== void 0) clearTimeout(timer);
    }
    if (envelopeAnswered) pasienCache = makePasienInfoCacheEntry(resepId, { norm, nama });
    return { norm, nama };
  }
  async function applyCentralForResep(resepId, central) {
    const userMarkSlugs = /* @__PURE__ */ new Set();
    for (const slug of FARMASI_SLUGS) {
      const existing = loadMarkMap(slug)[resepId];
      if (existing && !existing.fromCentral) userMarkSlugs.add(slug);
    }
    for (const slug of FARMASI_SLUGS) {
      const item = loadMarkMap(slug)[resepId];
      const action = decideCentralAction({
        centralHas: !!central[slug],
        localPresent: !!item,
        localFromCentral: !!item?.fromCentral,
        hasUnmark: readUnmarks(slug)[resepId] !== void 0,
        hasPending: (await pendingIds(slug).catch(() => /* @__PURE__ */ new Set())).has(resepId),
        hasOtherUserMark: [...userMarkSlugs].some((s) => s !== slug)
      });
      if (action === "set-central") {
        setMark(slug, resepId, void 0, Date.now(), true);
      } else if (action === "forget") {
        forgetMark(slug, resepId);
      }
    }
  }
  async function refreshCentral(resepId) {
    if (!resepId || centralFetchedFor === resepId || centralInflightFor === resepId) return;
    if (centralTriedFor === resepId && Date.now() - centralTriedAt < CENTRAL_RETRY_MS) return;
    if (centralFetchedFor !== resepId) centralCache = null;
    centralTriedFor = resepId;
    centralTriedAt = Date.now();
    centralInflightFor = resepId;
    try {
      const fetched = await fetchFarmasiMarkBatch(resepId);
      if (!started || centralInflightFor !== resepId) return;
      if (fetched === null) return;
      centralCache = fetched;
      centralFetchedFor = resepId;
      await applyCentralForResep(resepId, fetched);
      paintAll();
    } catch {
    } finally {
      if (centralInflightFor === resepId) centralInflightFor = "";
    }
  }
  function choose(clicked) {
    const resepId = resolveResepId();
    if (!resepId) {
      try {
        alert(RESEP_ID_NOT_FOUND_MESSAGE);
      } catch {
      }
      return;
    }
    const gen = runGen;
    const presenceBefore = effectivePresence(resepId);
    const after = toggleExclusivePresence(presenceBefore, clicked);
    const next = activeSlugFromPresence(after);
    for (const slug of FARMASI_SLUGS) {
      if (slug === next) {
        setMark(slug, resepId);
        clearUnmark(slug, resepId);
      } else if (presenceBefore[slug]) {
        removeMark(slug, resepId);
      }
    }
    outboxStatus = "pending";
    outboxStatusResepId = resepId;
    outboxRefreshSeq += 1;
    paintAll();
    closePopover();
    const domInfo = safePasienFromDom();
    const payload = {
      norm: domInfo.norm || void 0,
      nama: domInfo.nama || void 0,
      user: readPetugas()
    };
    void (async () => {
      let enqueueFailed;
      try {
        const jobs = [];
        for (const slug of FARMASI_SLUGS) {
          if (slug === next) jobs.push(enqueue(slug, resepId, true, payload));
          else if (presenceBefore[slug]) jobs.push(enqueue(slug, resepId, false, payload));
        }
        const results = await Promise.allSettled(jobs);
        if (!started || gen !== runGen) return;
        enqueueFailed = settledOutboxStatus(results) === "failed";
        if (enqueueFailed) {
          outboxFailedResepId = resepId;
          outboxStatusResepId = resepId;
          outboxStatus = "failed";
          paintAll();
        } else if (outboxFailedResepId === resepId) {
          outboxFailedResepId = null;
        }
      } catch {
        if (!started || gen !== runGen) return;
        enqueueFailed = true;
        outboxFailedResepId = resepId;
        outboxStatusResepId = resepId;
        outboxStatus = "failed";
        paintAll();
      }
      if (!started || gen !== runGen) return;
      if (!enqueueFailed) {
        requestFarmasiFlush();
        await refreshOutboxStatus(resepId);
      }
      if (!started || gen !== runGen) return;
      try {
        const info = await fetchPasienInfo(resepId);
        if (!started || gen !== runGen) return;
        if (info.norm || info.nama) {
          await Promise.allSettled(
            FARMASI_SLUGS.map(
              (slug) => updateInfo(slug, resepId, { norm: info.norm, nama: info.nama })
            )
          );
          if (!started || gen !== runGen) return;
          if (!enqueueFailed) await refreshOutboxStatus(resepId);
        }
      } catch {
      }
    })();
  }
  function ownHost() {
    try {
      if (!document.body) return null;
      const fieldset = document.createElement("fieldset");
      fieldset.id = OWN_FIELDSET_ID;
      fieldset.style.cssText = "margin-top:6px;";
      fieldset.innerHTML = "<legend>Penanda Farmasi</legend>";
      const td = Array.from(document.querySelectorAll('td[valign="top"]')).find(
        (c) => c.querySelector('fieldset#perhatian, fieldset[id="perhatian"]')
      );
      if (td) {
        td.appendChild(fieldset);
        return fieldset;
      }
      const form = document.querySelector("form");
      if (form) {
        form.prepend(fieldset);
        return fieldset;
      }
      const panel = document.querySelector(".card-body, .panel-body, .form-horizontal");
      if (panel) {
        panel.prepend(fieldset);
        return fieldset;
      }
      fieldset.style.cssText = "position:fixed;top:60px;right:12px;z-index:9999;background:#fff;border:1px solid #ccc;border-radius:8px;padding:8px;box-shadow:0 2px 8px rgba(0,0,0,.15);";
      document.body.appendChild(fieldset);
      return fieldset;
    } catch {
      return null;
    }
  }
  function buildPopover() {
    const pop = el("div");
    pop.id = POP_ID;
    pop.style.display = "none";
    pop.setAttribute("role", "menu");
    pop.setAttribute("aria-label", "Tandai Farmasi");
    for (const slug of FARMASI_SLUGS) {
      const item = document.createElement("button");
      item.type = "button";
      item.className = "ext-farmasi-pop-item";
      item.setAttribute("data-ext-farmasi-slug", slug);
      item.setAttribute("role", "menuitemradio");
      item.setAttribute("aria-checked", "false");
      item.textContent = FARMASI_LABELS[slug];
      item.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        choose(slug);
      });
      pop.appendChild(item);
    }
    return pop;
  }
  function mount(allowOwn) {
    if (document.getElementById(ROW_ID)) return true;
    let host = document.getElementById("ext-antrian-fieldset");
    if (!host) {
      if (!allowOwn) return false;
      host = ownHost();
    }
    if (!host) return false;
    const row = el("div", "display:flex;flex-wrap:wrap;align-items:center;margin-top:4px;");
    row.id = ROW_ID;
    const localBadge = document.createElement("span");
    localBadge.id = LOCAL_BADGE_ID;
    localBadge.className = "ext-farmasi-badge";
    localBadge.style.display = "none";
    row.appendChild(localBadge);
    const btn = document.createElement("button");
    btn.id = BTN_ID;
    btn.type = "button";
    btn.className = "btn ext-farmasi-mark-btn";
    btn.setAttribute("aria-haspopup", "menu");
    btn.setAttribute("aria-expanded", "false");
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (isPopoverOpen()) closePopover();
      else openPopover();
    });
    row.appendChild(btn);
    const syncBtn = document.createElement("button");
    syncBtn.id = SYNC_BTN_ID;
    syncBtn.type = "button";
    syncBtn.className = "btn ext-farmasi-mark-sync-btn";
    syncBtn.textContent = "\u21BB Sinkron Penanda";
    syncBtn.title = "Kirim antrean penanda farmasi ke server sekarang";
    syncBtn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      void runManualFarmasiSync();
    });
    row.appendChild(syncBtn);
    const syncStatus = document.createElement("span");
    syncStatus.id = SYNC_STATUS_ID;
    row.appendChild(syncStatus);
    host.appendChild(row);
    if (!document.getElementById(POP_ID)) {
      document.body?.appendChild(buildPopover());
    }
    paintAll();
    return true;
  }
  function scheduleObservePaint(gen) {
    if (observerTimer !== void 0) return;
    observerTimer = window.setTimeout(() => {
      observerTimer = void 0;
      if (!started || gen !== runGen) return;
      retargetObserver();
      if (!document.getElementById(ROW_ID)) mount(false);
      paintAll();
    }, 120);
  }
  function retargetObserver() {
    if (!observer) return;
    try {
      const fieldset = document.getElementById("ext-antrian-fieldset");
      const target = fieldset ?? document.body;
      if (!target || observerEl === target) return;
      observer.disconnect();
      observer.observe(target, { childList: true, subtree: true });
      observerEl = target;
    } catch {
    }
  }
  function copyEsc(s) {
    return String(s ?? "").replace(
      /[&<>"']/g,
      (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]
    );
  }
  var DEFAULT_PRINT_HEADER = {
    logoSrc: "/assets/images/logo/Kota Jambi.png",
    hospitalName: "RSUD H. ABDUL MANAP",
    subHtml: "Jl. Sk. Rd. Syahbudin, Mayang Mangurai, Alam Barajo, Kota Jambi<br/>Telp: (0741) 5910190"
  };
  function isPrintRoot(el2) {
    return el2.classList.contains("halaman") || el2.classList.contains("page");
  }
  function findPrintRoot() {
    try {
      const direct = document.querySelector(".halaman, .page");
      if (direct) return direct;
      const body = document.body;
      if (!body) return null;
      const blocks = Array.from(body.querySelectorAll("div, section, main, center"));
      const withTable = blocks.filter((el2) => el2.querySelector("table"));
      return withTable.find((el2) => !withTable.some((o) => o !== el2 && o.contains(el2))) ?? body;
    } catch {
      return null;
    }
  }
  function readNativePrintHeader(host) {
    const kop = host.querySelector(".kop") || host.querySelector("#head-cetak-logo");
    let { logoSrc, hospitalName, subHtml } = DEFAULT_PRINT_HEADER;
    if (!kop) return { logoSrc, hospitalName, subHtml };
    const img = kop.querySelector("img") || document.querySelector("#logo img");
    logoSrc = img?.getAttribute("src") || logoSrc;
    const namaEl = kop.querySelector(".nama") || kop.querySelector("b");
    hospitalName = (namaEl ? resepPrintTxt(namaEl) : "") || hospitalName;
    const alamatLines = Array.from(kop.querySelectorAll(".alamat")).map((el2) => resepPrintTxt(el2)).filter(Boolean);
    if (alamatLines.length) subHtml = alamatLines.map(copyEsc).join("<br/>");
    return { logoSrc, hospitalName, subHtml };
  }
  function copyBuildRows(metaMap, noSep, diagnosisUtama, diagnosisSekunder) {
    const getMeta = (label) => metaMap.get(label) ?? "";
    const look = (re) => {
      for (const k of metaMap.keys()) if (re.test(k)) return metaMap.get(k) || "";
      return "";
    };
    const jk = getMeta("Jenis Kelamin");
    const jkShort = /^perempuan$/i.test(jk) ? "P" : /^laki-laki$/i.test(jk) ? "L" : jk;
    const pasienJK = (getMeta("Nama Pasien") || "-") + (jk ? " (" + jkShort + ")" : "");
    const ruangVal = getMeta("Ruangan") || getMeta("Ruangan/Poli") || getMeta("Unit Asal") || "";
    const dokterRuang = (getMeta("Dokter Pengirim") || getMeta("Dokter") || getMeta("Nama Dokter") || "-") + (ruangVal ? " / " + ruangVal : "");
    const alergi = look(/alergi/i);
    const bb = look(/berat|\bbb\b/i);
    const bbTxt = bb ? /\bkg\b/i.test(bb) ? bb : bb + " kg" : "- kg";
    const alergiBB = (alergi ? alergi : "-") + " / " + (bb ? "BB " + bbTxt : bbTxt);
    const patientRows = [
      ["Pasien", pasienJK, ""],
      ["No. RM", getMeta("No. RM"), ""],
      ["No. SEP", noSep || getMeta("No. SEP") || getMeta("No SEP") || getMeta("No.SEP") || "-", ""],
      ["No. Kartu", getMeta("No. Kartu") || getMeta("No.Kartu") || "-", ""],
      [
        "Tgl. Lahir",
        getMeta("Tanggal Lahir") || getMeta("Tanggal lahir") || getMeta("Tgl. Lahir/Umur") || "-",
        ""
      ],
      ["Alergi & BB", alergiBB, ""],
      ["Alamat", getMeta("Alamat") || "-", "long"]
    ];
    const doctorRows = [
      ["Dokter", dokterRuang, ""],
      ["SIP", getMeta("SIP") || getMeta("SIP Dokter") || "-", ""],
      ["No Resep", getMeta("No. Resep") || getMeta("No Resep") || "-", ""],
      ["Ruangan", ruangVal || "-", ""],
      [
        "Tanggal",
        getMeta("Tanggal") || getMeta("Tanggal & Jam") || getMeta("Tanggal Resep") || "-",
        ""
      ],
      ["Penjamin", getMeta("Penjamin") || "-", ""]
    ];
    const diagValues = [
      ...diagnosisUtama.length ? [diagnosisUtama.join(", ")] : [],
      ...diagnosisSekunder.length ? [diagnosisSekunder.join(", ")] : []
    ];
    const diagMeta = look(/^diagnosa/i);
    const diagnosisText = diagValues.join(", ") || (diagMeta && diagMeta !== "-" ? diagMeta : "");
    return { patientRows, doctorRows, diagnosisText };
  }
  function copyAdminHeads(adminTable) {
    const heads = adminTable ? Array.from(adminTable.querySelectorAll("tr:first-child td")).map((td) => resepPrintTxt(td)).filter(Boolean) : ["Hitung", "Timbang", "Kemas"];
    if (!heads.some((h) => /paraf/i.test(h))) heads.push("Paraf");
    return heads;
  }
  var COPY_DEFAULT_TELAAH_RESEP = [
    ["1", "Kejelasan Tulisan"],
    ["2", "Benar nama pasien"],
    ["3", "Benar nama obat"],
    ["4", "Benar dosis"],
    ["5", "Benar waktu dan frekuensi pemberian"],
    ["6", "Benar aturan minum obat"],
    ["7", "Ada atau tidaknya interaksi obat"],
    ["8", "Ada atau tidaknya kontraindikasi"],
    ["9", "Ada atau tidaknya polifarmasi"],
    ["10", "Ada atau tidaknya duplikasi"]
  ];
  var COPY_DEFAULT_TELAAH_OBAT = [
    ["1", "Benar identitas pasien"],
    ["2", "Benar ketepatan obat"],
    ["3", "Benar dosis"],
    ["4", "Benar rute pemberian"],
    ["5", "Benar waktu pemberian"],
    ["6", "Kesesuaian obat dengan formularium"]
  ];
  function copyEnsureChecklistDefaults(telaahResep, telaahObat) {
    if (!telaahResep.length) telaahResep.push(...COPY_DEFAULT_TELAAH_RESEP.map((r) => [...r]));
    if (!telaahObat.length) telaahObat.push(...COPY_DEFAULT_TELAAH_OBAT.map((r) => [...r]));
  }
  function copyFooterText(page) {
    const footerEl = Array.from(page.querySelectorAll("center, strong")).find(
      (el2) => /Obat tidak boleh diganti/i.test(resepPrintTxt(el2))
    );
    return footerEl ? resepPrintTxt(footerEl) : "Obat tidak boleh diganti tanpa sepengetahuan Dokter";
  }
  function copySettleDensity(page) {
    const TARGET = 1120;
    const settle = () => {
      page.classList.remove("compact", "ultra");
      if (page.scrollHeight > TARGET) {
        page.classList.add("compact");
        void page.offsetHeight;
        if (page.scrollHeight > TARGET) {
          page.classList.remove("compact");
          page.classList.add("ultra");
        }
      }
    };
    settle();
    setTimeout(settle, 400);
    setTimeout(settle, 1500);
  }
  var COPY_META_CSS = [
    ".tm-card{background:#fff;padding:2px 0 4px;margin-bottom:4px;font-size:11px;border-bottom:0.5pt solid #333}",
    ".tm-card--small .tm-label{font-size:9px!important}",
    ".tm-card--small .tm-val{font-size:10px!important}",
    ".tm-col{display:flex;flex-direction:column;gap:3px}",
    ".tm-row{display:grid;grid-template-columns:35% 65%;column-gap:4px;align-items:start}",
    ".tm-card--left .tm-row{grid-template-columns:20% 65%}",
    ".tm-card--right .tm-row{grid-template-columns:30% 65%}",
    ".tm-label{color:#5b6470;font-size:10px;line-height:1.25;text-align:left}",
    ".tm-val{color:#000;line-height:1.25;word-wrap:break-word;overflow-wrap:anywhere}",
    ".tm-row.long{display:grid}",
    ".tm-row.long .tm-label{display:block}",
    ".tm-meta-grid{display:grid;grid-template-columns:minmax(0,1.5fr) minmax(0,1fr);gap:6px;align-items:start}"
  ];
  function scaleCopyPrintCss(css) {
    const pxToPt = { "11": "9", "10": "8.2", "9": "8", "8": "7.5" };
    return css.replace(/width:105mm!important/g, "width:210mm!important").replace(/max-height:241mm/g, "max-height:none").replace(/padding:0 3mm/g, "padding:0 8mm").replace(/@page\{size:105mm 241mm;margin:0\}/g, "@page{size:A4 portrait;margin:8mm}").replace(/font-family:Arial,Helvetica,sans-serif/g, 'font-family:"Times New Roman",Times,serif').replace(
      /font-size:(\d+(?:\.\d+)?)px/g,
      (m, n) => pxToPt[n] ? `font-size:${pxToPt[n]}pt` : m
    );
  }
  function installCopyBodyStyle(besar = false) {
    const SID = "ext-resep-print-body-style";
    if (document.getElementById(SID)) return;
    document.head.appendChild(
      Object.assign(document.createElement("style"), {
        id: SID,
        textContent: (besar ? scaleCopyPrintCss : (x) => x)(
          [
            "/* PRINT: 105x241mm */",
            "#telaah-resep{display:none!important}",
            "body{background:#e6e6e6}",
            ".halaman{box-sizing:border-box;width:105mm!important;max-width:220mm!important;height:auto!important;max-height:241mm;margin:0 auto!important;padding:8mm!important;background:#fff;box-shadow:0 1px 6px rgba(0,0,0,.25)}",
            "@page{size:105mm 241mm;margin:0}",
            ".halaman *{box-sizing:border-box;font-size:11px!important}",
            ".halaman{font-family:Arial,Helvetica,sans-serif;font-size:11px;line-height:1.25;color:#000;background:#fff;-webkit-print-color-adjust:exact;print-color-adjust:exact}",
            /* Metadata cards */
            ...COPY_META_CSS,
            /* Main 2-col */
            ".t-main{display:grid;grid-template-columns:62% 38%;gap:6px;align-items:start}",
            ".t-main.t-main-single{grid-template-columns:100%}",
            ".t-left,.t-right{display:flex;flex-direction:column;gap:5px;min-width:0}",
            ".t-right .t-check{margin-bottom:0}",
            /* Catatan */
            ".t-catatan{margin-bottom:8px;border:1px solid #f87171;border-radius:4px;padding:4px 6px;background:#fef2f2}",
            ".t-catatan-title{font-weight:700;font-size:10px;color:#b91c1c;margin-bottom:2px}",
            ".t-catatan-body{font-size:11px;color:#7f1d1d;line-height:1.35;white-space:normal}",
            /* Baris obat gaya telaah: putus-putus + Jml pojok kanan. Prefix
               .halaman .t-meds (0,3,0) agar menang dari CSS global
               .halaman .med-jml hijau dsb. (0,2,0) yang dipasang sesudahnya. */
            ".halaman .t-meds .med{display:flex;flex-wrap:wrap;align-items:baseline;gap:0 2mm;padding:1.6mm 0;border-bottom:.5px dotted #999;margin-bottom:0}",
            ".halaman .t-meds .med-line{display:flex;flex:1 1 100%;align-items:baseline;gap:0 1.5mm;min-width:0;text-align:left}",
            ".halaman .t-meds .med-no{width:9mm;flex:none;font-weight:700}",
            ".halaman .t-meds .med-name{flex:1;min-width:0;font-weight:400}",
            ".halaman .t-meds .med-jml{flex:none;white-space:nowrap;margin-left:auto;font-weight:400;color:#000}",
            ".halaman .t-meds .med-aturan{flex-basis:100%;margin:0 0 0 11mm;font-size:8.5pt;color:#000}",
            ".halaman .t-meds .med-jadiracik{margin-left:11mm;font-size:8.5pt;font-weight:400}",
            /* Tables */
            "table{width:100%;border-collapse:collapse;font-size:10px}",
            ".halaman th,.halaman td{border:0.5pt solid #333;padding:1px 3px;font-weight:400;font-size:10px!important;line-height:1.2}",
            "thead th{font-weight:400}",
            ".yt{width:32px;text-align:center}",
            ".num{width:16px;text-align:center}",
            ".l{text-align:left}",
            ".c{text-align:center}",
            ".half{width:50%}",
            ".third{width:33.333%}",
            ".twothird{width:66.667%}",
            ".blk{height:40px;padding:.5pt 3px}",
            ".blk2{min-height:10px}",
            ".blk3{min-height:35px}",
            ".blk4{height:40px;padding:.5pt 3px}",
            ".t-lampiran{margin-top:0}",
            ".t-sub{text-align:center;font-size:10px!important;margin:3px 0}",
            /* Footer */
            ".t-footer{margin-top:10px;text-align:center;font-weight:700;font-style:italic;font-size:11px}",
            ".t-print{margin-top:24px;display:flex;gap:8px}",
            ".t-btn{border:1px solid #d1d5db;background:#fff;border-radius:6px;padding:6px 14px;font-size:11px;cursor:pointer}",
            ".t-btn:hover{background:#f9fafb}",
            "@media print{body{background:#fff}.halaman{margin:0!important;padding:0!important;box-shadow:none!important;min-height:0!important}.no-print{display:none!important}}",
            /* ADAPTIVE DENSITY (body) */
            ".halaman.compact .tm-card{padding:1px 0 2px;margin-bottom:2px}",
            ".halaman.compact .tm-col{gap:2px}",
            ".halaman.compact .tm-label{font-size:9px!important}",
            ".halaman.compact .tm-val{font-size:10px!important}",
            ".halaman.compact .t-main{gap:4px}",
            ".halaman.compact .t-left,.halaman.compact .t-right{gap:3px}",
            ".halaman.compact .blk{height:30px}",
            ".halaman.compact .blk3{min-height:25px}",
            ".halaman.compact .blk4{height:30px}",
            ".halaman.compact .t-lampiran{margin-top:0}",
            ".halaman.compact .t-footer{margin-top:6px}",
            ".halaman.ultra .tm-card{padding:1px 0;margin-bottom:1px}",
            ".halaman.ultra .tm-col{gap:1px}",
            ".halaman.ultra .tm-label{font-size:8px!important}",
            ".halaman.ultra .tm-val{font-size:9px!important}",
            ".halaman.ultra .t-main{gap:3px}",
            ".halaman.ultra .t-left,.halaman.ultra .t-right{gap:2px}",
            ".halaman.ultra .blk{height:30px}",
            ".halaman.ultra .blk3{min-height:20px}",
            ".halaman.ultra .blk4{height:30px}",
            ".halaman.ultra .t-lampiran{margin-top:0}",
            ".halaman.ultra .t-footer{margin-top:4px;font-size:10px!important}"
          ].join("\n")
        )
      })
    );
  }
  function installResepPrintShellStyle() {
    const SID = "ext-resep-print-shell";
    if (document.getElementById(SID)) return;
    document.head.appendChild(
      Object.assign(document.createElement("style"), {
        id: SID,
        textContent: [
          "/* PRINT: shell A4 native (tanpa rebuild) */",
          "@page{size:A4 portrait;margin:8mm}",
          "body{background:#e6e6e6}",
          '.halaman,.page,.ext-print-root{box-sizing:border-box;width:100%!important;max-width:220mm!important;height:auto!important;max-height:none!important;margin:0 auto!important;padding:8mm!important;background:#fff;box-shadow:0 1px 6px rgba(0,0,0,.25);font-family:"Times New Roman",Times,serif;font-size:9pt;line-height:1.25;color:#000}',
          ".halaman *,.page *,.ext-print-root *{box-sizing:border-box}",
          ".halaman .t-hname,.page .t-hname,.ext-print-root .t-hname{font-size:14pt!important}",
          ".halaman .t-hsub,.page .t-hsub,.ext-print-root .t-hsub{font-size:8pt!important}",
          ".halaman .t-title,.page .t-title,.ext-print-root .t-title{font-size:11.5pt!important;text-decoration:underline;text-transform:uppercase}",
          "@media print{body{background:#fff}.halaman,.page,.ext-print-root{margin:0!important;padding:0!important;box-shadow:none!important;min-height:0!important;max-width:none!important;width:auto!important}}"
        ].join("\n")
      })
    );
  }
  function installSalinanTypoStyle() {
    if (document.getElementById("ext-resep-salinan-typo")) return;
    document.head.appendChild(
      Object.assign(document.createElement("style"), {
        id: "ext-resep-salinan-typo",
        textContent: [
          ".halaman .t-hname,.page .t-hname{font-size:14pt!important}",
          ".halaman .t-hsub,.page .t-hsub{font-size:8pt!important}",
          ".halaman .t-title,.page .t-title{font-size:11.5pt!important;text-decoration:underline}"
        ].join("\n")
      })
    );
  }
  function installSalinanTelaahStyle() {
    const SID = "ext-resep-salinan-telaah";
    if (document.getElementById(SID)) return;
    document.head.appendChild(
      Object.assign(document.createElement("style"), {
        id: SID,
        textContent: [
          "/* PRINT: salinan resep \u2014 kerangka A4 telaah */",
          "@page{size:A4 portrait;margin:8mm}",
          "body{background:#e6e6e6}",
          '.halaman,.page{box-sizing:border-box;width:100%;max-width:210mm;min-height:297mm;margin:12px auto!important;padding:8mm!important;background:#fff;box-shadow:0 1px 6px rgba(0,0,0,.25);font-family:"Times New Roman",Times,serif;font-size:9pt;line-height:1.25;color:#000}',
          ".halaman *,.page *{box-sizing:border-box}",
          ".halaman [hidden],.page [hidden]{display:none!important}",
          ".halaman .judul,.page .judul{text-align:center;font-weight:bold;font-size:11.5pt;margin:2.5mm 0 2mm;text-decoration:underline;text-transform:uppercase}",
          /* Biodata pasien|dokter: pola kartu copy resep, ukuran native. */
          ".halaman .tm-meta-grid,.page .tm-meta-grid{display:grid;grid-template-columns:minmax(0,1.5fr) minmax(0,1fr);gap:6mm;align-items:start}",
          ".halaman .tm-card,.page .tm-card{background:#fff;padding:.5mm 0 1mm;margin-bottom:1mm;font-size:9pt}",
          ".halaman .tm-col,.page .tm-col{display:flex;flex-direction:column;gap:.6mm}",
          ".halaman .tm-row,.page .tm-row{display:grid;grid-template-columns:35% 65%;column-gap:1mm;align-items:start}",
          ".halaman .tm-card--left .tm-row,.page .tm-card--left .tm-row{grid-template-columns:20% 65%}",
          ".halaman .tm-card--right .tm-row,.page .tm-card--right .tm-row{grid-template-columns:30% 65%}",
          ".halaman .tm-label,.page .tm-label{color:#000;font-size:9pt!important;line-height:1.25;text-align:left}",
          ".halaman .tm-val,.page .tm-val{color:#000;font-size:9pt!important;line-height:1.25;word-wrap:break-word;overflow-wrap:anywhere}",
          ".halaman .tm-row.long,.page .tm-row.long{display:grid}",
          ".halaman .tm-row.long .tm-label,.page .tm-row.long .tm-label{display:block}",
          ".halaman .main,.page .main{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,76mm);column-gap:4mm;align-items:start;width:100%}",
          ".halaman .main.main--single,.page .main.main--single{grid-template-columns:minmax(0,1fr)}",
          ".halaman .main>div,.page .main>div{min-width:0}",
          ".halaman .rx-judul,.page .rx-judul{font-weight:bold;border-bottom:1px solid #000;padding-bottom:1mm;margin-bottom:1.5mm}",
          ".halaman .rx,.page .rx{display:flex;gap:2mm;padding:1.6mm 0;border-bottom:.5px dotted #999}",
          ".halaman .rx .no,.page .rx .no{width:9mm;flex:none;font-weight:bold}",
          ".halaman .rx .isi,.page .rx .isi{flex:1;min-width:0;overflow-wrap:break-word}",
          ".halaman .rx .sig,.page .rx .sig{display:inline;font-size:8.5pt;margin-left:2mm}",
          ".halaman .rx .racik-meta,.page .rx .racik-meta{font-size:8pt;color:#222;margin-top:.4mm}",
          ".halaman .rx .racik-item,.page .rx .racik-item{display:flex;justify-content:space-between;gap:2mm}",
          ".halaman .rx .jml,.page .rx .jml{flex:none;white-space:nowrap}",
          ".halaman .rx-catatan,.page .rx-catatan{margin-top:2mm;font-size:8.5pt;font-style:italic}",
          ".halaman table.kotak,.page table.kotak{width:100%;max-width:100%;border-collapse:collapse;font-size:8.2pt;margin-bottom:2.2mm}",
          ".halaman table.kotak.fixed,.page table.kotak.fixed{table-layout:fixed}",
          ".halaman table.kotak th,.halaman table.kotak td,.page table.kotak th,.page table.kotak td{border:1px solid #000;padding:.4mm 1.2mm;vertical-align:middle;overflow-wrap:break-word;word-break:normal;font-weight:400}",
          ".halaman table.kotak thead th,.page table.kotak thead th{font-weight:bold;text-align:left}",
          ".halaman table.kotak .judul-kotak,.page table.kotak .judul-kotak{text-align:center!important;font-weight:bold}",
          ".halaman table.kotak .wrap-any,.page table.kotak .wrap-any{overflow-wrap:anywhere}",
          ".halaman table.kotak .ruang td,.page table.kotak .ruang td{height:6mm;text-align:center}",
          ".halaman .bawah-kiri,.page .bawah-kiri{margin-top:3mm;width:100%}",
          ".halaman .hts,.page .hts{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));border:1px solid #000;width:100%}",
          ".halaman .hts .nk,.page .hts .nk{min-width:0;min-height:19mm;padding:.8mm 1.2mm;font-size:8.5pt}",
          ".halaman .hts .nk+.nk,.page .hts .nk+.nk{border-left:1px solid #000}",
          ".halaman .pr,.page .pr{display:block;margin-bottom:.8mm}",
          ".halaman .who,.page .who{display:flex;align-items:center;gap:1.4mm;min-width:0}",
          ".halaman .qr,.page .qr{display:block;flex:none;width:10mm;height:10mm;background:#f2f2f2}",
          ".halaman .nm2,.page .nm2{font-size:7pt;line-height:1.15;word-break:break-word;overflow-wrap:anywhere;min-width:0;text-align:left}",
          ".halaman .dokter,.page .dokter{display:flex;align-items:center;gap:3mm;margin-top:3mm;padding-top:2mm;border-top:1px solid #000}",
          ".halaman .dokter .nm,.page .dokter .nm{font-size:9pt;line-height:1.25;min-width:0}",
          ".halaman .ttd-space,.page .ttd-space{height:16mm}",
          ".halaman .dokter-nama,.page .dokter-nama{font-weight:bold;text-decoration:underline}",
          ".halaman .dokter-sip,.page .dokter-sip{font-size:7.5pt;font-style:italic}",
          ".halaman .paraf,.page .paraf{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);border:1px solid #000;margin-top:3mm;width:100%}",
          ".halaman .paraf .k,.page .paraf .k{min-width:0;min-height:18mm;padding:.8mm 1.2mm;font-size:8pt;text-align:center}",
          ".halaman .paraf .k+.k,.page .paraf .k+.k{border-left:1px solid #000}",
          ".halaman .paraf-space,.page .paraf-space{height:10mm}",
          ".halaman .t-footer,.page .t-footer{margin-top:3mm;text-align:center;font-weight:700;font-style:italic;font-size:9pt}",
          ".halaman .toolbar,.page .toolbar{width:100%;max-width:210mm;margin:12px auto 0;padding:0 4px;text-align:right}",
          ".halaman .toolbar button,.page .toolbar button{font:13px Arial,sans-serif;padding:7px 16px;cursor:pointer;border:1px solid #555;background:#fff;border-radius:4px}",
          ".halaman .toolbar button:hover,.page .toolbar button:hover{background:#f3f3f3}",
          "@media print{body{background:#fff}.halaman,.page{margin:0!important;padding:0!important;box-shadow:none!important;max-width:none!important;min-height:0!important;width:auto!important}.toolbar{display:none!important}.rx,.bawah-kiri,.dokter,.paraf{page-break-inside:avoid}}"
        ].join("\n")
      })
    );
  }
  var copyMetaLine = (label, value, vClass = "", rowClass = "") => '<div class="tm-row' + (rowClass ? " " + rowClass : "") + '"><span class="tm-label">' + copyEsc(label) + ':</span><span class="tm-val' + (vClass ? " " + vClass : "") + '">' + (value && value.trim() ? copyEsc(value) : "-") + "</span></div>";
  function buildCopyPatientCard(rows, diagnosisText) {
    return '<section class="tm-card tm-card--small tm-card--left"><div class="tm-col">' + rows.map(([l, v, rc]) => copyMetaLine(l, v, "", rc)).join("") + '<div class="tm-row long"><span class="tm-label">Diagnosa:</span><span class="tm-val long-val">' + (diagnosisText ? copyEsc(diagnosisText) : "-") + "</span></div></div></section>";
  }
  function buildCopyDoctorCard(rows) {
    return '<section class="tm-card tm-card--right"><div class="tm-col">' + rows.map(([l, v]) => copyMetaLine(l, v)).join("") + "</div></section>";
  }
  function buildCopyMetaGridHtml(patientRows, doctorRows, diagnosisText) {
    return '<div class="tm-meta-grid">' + buildCopyPatientCard(patientRows, diagnosisText) + buildCopyDoctorCard(doctorRows) + "</div>";
  }
  var copyCheckTable = (title, rows) => '<table class="t-check"><thead><tr><th class="l" colspan="2">' + copyEsc(title) + '</th><th class="yt">Y/T</th></tr></thead><tbody>' + rows.map(
    ([num, item]) => '<tr><td class="num">' + copyEsc(num) + "</td><td>" + copyEsc(item) + '</td><td class="yt"></td></tr>'
  ).join("") + "</tbody></table>";
  function buildSalinanTelaahHtml(data) {
    const rxHtml = data.meds.map((m) => {
      const no = '<span class="no">' + copyEsc(m.no) + "</span>";
      const name = m.raw ? '<span style="font-family:monospace;white-space:pre-wrap">' + copyEsc(m.name) + "</span>" : copyEsc(m.name);
      const sig = m.aturan ? '<div class="sig">' + copyEsc(m.aturan) + "</div>" : "";
      const jml = m.jml ? '<span class="jml">Jml: ' + copyEsc(m.jml) + "</span>" : "";
      if (m.subMeds && m.subMeds.length) {
        const items = m.subMeds.map(
          (sm) => '<div class="racik-item"><span>' + copyEsc(sm.name) + "</span>" + (sm.jml ? '<span class="jml">Jml: ' + copyEsc(sm.jml) + "</span>" : "") + "</div>"
        ).join("");
        return '<div class="rx">' + no + '<div class="isi"><div class="racik-meta">' + items + "</div>" + sig + "</div>" + jml + "</div>";
      }
      return '<div class="rx">' + no + '<div class="isi">' + name + sig + "</div>" + jml + "</div>";
    }).join("");
    const catatan = data.catatan.trim() ? '<div class="rx-catatan">Catatan: ' + copyEsc(data.catatan).split("\n").map((l) => l.trim()).filter(Boolean).join("<br/>") + "</div>" : "";
    return buildResepPrintHeader(data.header) + data.farmasiMarkHtml + '<div class="judul">' + copyEsc(data.title) + "</div>" + buildCopyMetaGridHtml(data.patientRows, data.doctorRows, data.diagnosisText) + '<div class="main main--single"><div><div class="rx-judul">Daftar Resep</div>' + rxHtml + catatan + "</div></div>" + (data.footerText.trim() ? '<div class="t-footer">' + copyEsc(data.footerText) + "</div>" : "") + '<div class="toolbar no-print"><button type="button" class="t-print-btn">Cetak</button></div>';
  }
  function buildCopyPrintHtml(data) {
    if (data.minimal === true) return buildSalinanTelaahHtml(data);
    const patientMetaHtml = buildCopyPatientCard(data.patientRows, data.diagnosisText);
    const doctorMetaHtml = buildCopyDoctorCard(data.doctorRows);
    const adminHtml = '<table class="t-admin"><thead><tr>' + data.adminHeads.map((h) => '<th class="c">' + copyEsc(h) + "</th>").join("") + "</tr></thead><tbody><tr>" + Array.from({ length: data.adminHeads.length }).map(() => '<td class="blk"></td>').join("") + "</tr></tbody></table>";
    const lampiranHtml = '<table class="t-admin t-lampiran"><thead><tr><th class="c third">Srt. Rujuk Balik</th><th class="c third">Surat Iter</th><th class="c third">Hasil Lab</th></tr></thead><tbody><tr><td class="blk"></td><td class="blk"></td><td class="blk"></td></tr></tbody></table>';
    const bawahHtml = '<table class="t-check"><thead><tr><th class="c" colspan="2">Perubahan resep</th></tr><tr><th class="c half">Tertulis</th><th class="c half">Menjadi</th></tr></thead><tbody><tr><td class="blk4"></td><td class="blk4"></td></tr><tr><td class="c">Apoteker</td><td class="c">Disetujui Dokter</td></tr><tr><td class="blk4"></td><td class="blk4"></td></tr><tr><td class="c" colspan="2">Waktu Tunggu</td></tr><tr><td class="third">Masuk</td><td></td></tr><tr><td>Diserahkan</td><td></td></tr><tr><td class="twothird">Paraf Pasien/Keluarga</td><td class="blk3"></td></tr></tbody></table>';
    const rightHtml = (data.telaahResep.length ? copyCheckTable("Telaah Resep", data.telaahResep) : "") + (data.telaahObat.length ? copyCheckTable("Telaah Obat", data.telaahObat) : "") + bawahHtml;
    return buildResepPrintHeader(data.header) + data.farmasiMarkHtml + '<div class="t-title">' + copyEsc(data.title) + '</div><div class="tm-meta-grid">' + patientMetaHtml + doctorMetaHtml + '</div><main class="t-main"><section class="t-left"><div class="t-meds">' + buildResepMedListHtml(data.meds) + "</div>" + (data.catatan.trim() !== "" ? '<div class="t-catatan"><div class="t-catatan-title">Catatan</div><div class="t-catatan-body">' + copyEsc(data.catatan).split("\n").map((l) => l.trim()).filter(Boolean).join("<br/>") + "</div></div>" : "") + adminHtml + lampiranHtml + '</section><section class="t-right">' + rightHtml + '</section></main><footer class="t-footer">' + copyEsc(data.footerText) + '</footer><div class="t-print no-print"><button type="button" class="t-btn">Cetak</button></div>';
  }
  function parseCopyPage(host, dedupe = true) {
    const metaMap = /* @__PURE__ */ new Map();
    host.querySelectorAll(".pasien .row").forEach((row) => {
      const parsed = resepPrintPasienRow(row);
      if (parsed && !metaMap.has(parsed[0])) metaMap.set(parsed[0], parsed[1]);
    });
    host.querySelectorAll("table").forEach((t) => {
      t.querySelectorAll("tr").forEach((tr) => {
        const tds = tr.querySelectorAll("td");
        if (tds.length < 2) return;
        const label = resepPrintTxt(tds[0]);
        const value = resepPrintTxt(tds[1]).replace(/^:\s*/, "");
        if (label && !metaMap.has(label)) metaMap.set(label, value);
      });
    });
    const meds = [];
    let pending = null;
    const flush = () => {
      if (pending && pending.name) meds.push({ ...pending });
      pending = null;
    };
    host.querySelectorAll("table tr").forEach((tr) => {
      const cells = Array.from(tr.querySelectorAll("td, th")).map((c) => resepPrintTxt(c));
      const c0 = cells[0] ?? "";
      const c1 = cells[1] ?? "";
      if (/^R\/\d+$/i.test(c0)) {
        flush();
        pending = { no: c0, name: "", jml: "", aturan: "" };
        const mjSame = c1.match(/^(.*?)\s*Jml\.?\s*:?\s*(.+)$/i);
        if (mjSame) {
          const sameName = mjSame[1].trim();
          if (sameName) pending.name = sameName;
          pending.jml = mjSame[2].trim();
        } else if (c1) {
          pending.name = c1;
        }
        if (!pending.jml && cells.length > 2 && cells[2] && /^[\d.,/]+\s*[a-zA-Z]{0,10}$/.test(cells[2])) {
          pending.jml = cells[2];
        }
        if (!pending.aturan && cells.length > 3 && cells[3]) {
          pending.aturan = cells[3].replace(/^(?:-\s*)+/, "").trim();
        }
        return;
      }
      if (!pending || !c1) return;
      const mj = c1.match(/^(.*?)\s*Jml\.?\s*:?\s*(.+)$/i);
      if (mj && !pending.jml && !pending.aturan) {
        const name = mj[1].trim();
        if (name) pending.name = name;
        pending.jml = mj[2].trim();
      } else if (!pending.name) {
        pending.name = c1;
      } else if (!pending.aturan) {
        pending.aturan = c1.replace(/^(?:-\s*)+/, "").trim();
      }
    });
    flush();
    if (!meds.length) {
      const stripJmlPrefix = (v) => v.replace(/^Jml\.?\s*:?\s*/i, "").trim();
      host.querySelectorAll(".rx").forEach((rx) => {
        const no = resepPrintTxt(rx.querySelector(".no"));
        const isi = rx.querySelector(".isi");
        if (!no || !isi) return;
        const aturan = resepPrintTxt(isi.querySelector(".sig"));
        const directJmlEl = Array.from(rx.children).find((el2) => el2.classList.contains("jml"));
        const totalJml = directJmlEl ? stripJmlPrefix(resepPrintTxt(directJmlEl)) : "";
        const racikItems = Array.from(isi.querySelectorAll(".racik-item"));
        if (racikItems.length) {
          const subMeds = racikItems.map((item) => {
            const clone = item.cloneNode(true);
            clone.querySelectorAll(".jml").forEach((el2) => el2.remove());
            return {
              name: resepPrintTxt(clone),
              jml: stripJmlPrefix(resepPrintTxt(item.querySelector(".jml")))
            };
          }).filter((s) => s.name || s.jml);
          if (subMeds.length) meds.push({ no, name: "", jml: totalJml, aturan, subMeds });
          return;
        }
        const isiClone = isi.cloneNode(true);
        isiClone.querySelectorAll(".sig").forEach((el2) => el2.remove());
        const innerJml = stripJmlPrefix(resepPrintTxt(isiClone.querySelector(".jml")));
        isiClone.querySelectorAll(".jml").forEach((el2) => el2.remove());
        const name = resepPrintTxt(isiClone);
        if (name) meds.push({ no, name, jml: totalJml || innerJml, aturan });
      });
    }
    if (!dedupe) return { metaMap, meds };
    const seen = /* @__PURE__ */ new Set();
    const deduped = meds.filter((m) => {
      const key2 = JSON.stringify([m.no, m.name, m.jml, m.aturan]);
      if (seen.has(key2)) return false;
      seen.add(key2);
      return true;
    });
    return { metaMap, meds: deduped };
  }
  async function fetchCopyDetailData(resepId) {
    const out = { noSep: "", catatan: "", diagnosisUtama: [], diagnosisSekunder: [] };
    try {
      const resp = await fetch(
        "/inventory/resep/penerimaan/detail?id=" + encodeURIComponent(resepId),
        {
          credentials: "include",
          // Tanpa batas waktu, rebuild halaman cetak menggantung selama server
          // detail tidak menjawab dan pengguna tidak bisa mencetak hasil rebuild.
          signal: AbortSignal.timeout(8e3)
        }
      );
      if (resp.ok) {
        const html = await resp.text();
        const doc = new DOMParser().parseFromString(html, "text/html");
        const inVal = (name) => {
          const el2 = doc.querySelector("#" + name) || doc.querySelector('input[name="' + name + '"]') || doc.querySelector('input[id*="' + name + '"]') || doc.querySelector("textarea#" + name) || doc.querySelector('textarea[name="' + name + '"]');
          return el2?.value?.trim() || "";
        };
        out.noSep = inVal("no_sep") || out.noSep;
        out.catatan = inVal("catatan") || out.catatan;
        const fieldsets = Array.from(doc.querySelectorAll("fieldset#perhatian"));
        const fs = fieldsets.find((f) => {
          const leg = f.querySelector("legend");
          return leg && /riwayat\s*diagnosa\s*pasien/i.test(resepPrintTxt(leg));
        });
        if (fs) {
          const allLis = Array.from(fs.querySelectorAll("li")).map((li) => resepPrintTxt(li)).filter(Boolean);
          let sekunderStartIdx = -1;
          const strongs = Array.from(fs.querySelectorAll("strong, b"));
          for (const s of strongs) {
            if (/diagnosa\s*sekunder/i.test(resepPrintTxt(s))) {
              const parentLi = s.closest("li");
              if (parentLi) {
                const idx = Array.from(fs.querySelectorAll("li")).indexOf(parentLi);
                if (idx >= 0) sekunderStartIdx = idx;
              }
              break;
            }
          }
          if (sekunderStartIdx >= 0 && sekunderStartIdx < allLis.length) {
            out.diagnosisUtama = allLis.slice(0, sekunderStartIdx);
            out.diagnosisSekunder = allLis.slice(sekunderStartIdx).filter((v) => v && !/tidak ada/i.test(v));
          } else if (allLis.length) {
            out.diagnosisUtama = allLis;
          }
        }
      }
    } catch {
    }
    if (!out.catatan) {
      try {
        const envResp = await fetch(
          "/inventory/resep/akses/penerimaan?type=ajax&opsi=data-resep-new&q=1&id=" + encodeURIComponent(resepId),
          { credentials: "include", cache: "no-store", signal: AbortSignal.timeout(8e3) }
        );
        if (envResp.ok) {
          const env = await envResp.json();
          const c = String(env?.CATATAN ?? "").trim();
          if (c) out.catatan = c;
        }
      } catch {
      }
    }
    return out;
  }
  async function runCopyPrintRebuild(parsed, resepId, gen) {
    const hostNow = () => {
      try {
        return document.querySelector(".halaman") || document.querySelector(".page") || document.body || null;
      } catch {
        return null;
      }
    };
    const initialHost = hostNow();
    if (!initialHost || !isPrintRoot(initialHost)) return false;
    const idResepInput = hostNow()?.querySelector(
      '#id_resep, input[name="id_resep"]'
    );
    const markIds = normalizeResepPrintIds([resepId, idResepInput?.value?.trim() ?? ""]);
    const markLabelPromise = startResepPrintMarkLabel(markIds);
    const detail = await fetchCopyDetailData(resepId);
    if (!started || gen !== runGen) return false;
    const host = hostNow();
    if (!host || host !== initialHost || !isPrintRoot(host)) return false;
    let { diagnosisUtama } = detail;
    const { diagnosisSekunder } = detail;
    if (!diagnosisUtama.length) {
      const d = parsed.metaMap.get("Diagnosa") ?? "";
      if (d)
        diagnosisUtama = d.split(",").map((s) => s.trim()).filter(Boolean);
    }
    const { patientRows, doctorRows, diagnosisText } = copyBuildRows(
      parsed.metaMap,
      detail.noSep,
      diagnosisUtama,
      diagnosisSekunder
    );
    const chkForm = host.querySelector("#form_checklist_telaah_resep");
    const readCheck = (title) => {
      const rows = [];
      if (!chkForm) return rows;
      const tbl = Array.from(chkForm.querySelectorAll("table")).find((t) => {
        const th = resepPrintTxt(t.querySelector("tr td"));
        return th === title;
      });
      if (!tbl) return rows;
      tbl.querySelectorAll("tr").forEach((tr, i) => {
        if (i === 0) return;
        const tds = tr.querySelectorAll("td");
        if (tds.length < 2) return;
        const num = resepPrintTxt(tds[0]);
        const item = resepPrintTxt(tds[1]);
        if (num && item && item !== title) rows.push([num, item]);
      });
      return rows;
    };
    const telaahResep = readCheck("Telaah Resep");
    const telaahObat = readCheck("Telaah Obat");
    copyEnsureChecklistDefaults(telaahResep, telaahObat);
    const footerText = copyFooterText(host);
    const farmasiMarkHtml = resepPrintMarkHtml(await markLabelPromise);
    if (!started || gen !== runGen) return false;
    const host2 = hostNow();
    if (!host2 || host2 !== host) return false;
    const adminTable = Array.from(host.querySelectorAll("table.resep-item"))[1] ?? null;
    const salinan = isSalinanResepPrintPage(window.location.pathname);
    host.innerHTML = buildCopyPrintHtml({
      header: readNativePrintHeader(host),
      title: salinan ? "Salinan Resep" : "Copy Resep",
      minimal: salinan,
      patientRows,
      doctorRows,
      diagnosisText,
      meds: parsed.meds,
      catatan: detail.catatan,
      adminHeads: copyAdminHeads(adminTable),
      telaahResep,
      telaahObat,
      footerText,
      farmasiMarkHtml,
      metaMap: parsed.metaMap
    });
    host.querySelectorAll(".t-btn, .t-print-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        try {
          window.print();
        } catch {
        }
      });
    });
    attachResepQueueNumber(host, resepId);
    scheduleTelaahBiodataSync(host, resepId, () => started && gen === runGen, {
      diagnosa: diagnosisText,
      sip: [...doctorRows, ...patientRows].find(([l]) => /^sip/i.test(l))?.[1]
    });
    copySettleDensity(host);
    if (salinan) {
      installSalinanTelaahStyle();
      installResepPrintFormatStyle();
      installSalinanTypoStyle();
    } else {
      installCopyBodyStyle(true);
      installResepPrintFormatStyle();
      installSalinanTypoStyle();
    }
    const onBeforePrint = () => {
      if (!started || gen !== runGen) return;
      try {
        const label = resolveFarmasiMarkLabelForIds([resepId]);
        const h = hostNow();
        if (!h) return;
        if (label) installFarmasiMarkPrintBadge(h, label, h.querySelector(".t-main"));
        else removeFarmasiMarkPrintBadge(h);
      } catch {
      }
    };
    try {
      window.addEventListener("beforeprint", onBeforePrint);
      copyPrintBeforePrint = onBeforePrint;
    } catch {
    }
    void startResepPrintMarkLabel(markIds, 8e3).then((label) => {
      if (!started || gen !== runGen) return;
      const h = hostNow();
      if (!h) return;
      if (label) installFarmasiMarkPrintBadge(h, label, h.querySelector(".t-main"));
      else removeFarmasiMarkPrintBadge(h);
    }).catch(() => void 0);
    return true;
  }
  function runSalinanPrint() {
    const gen = runGen;
    let resepId = "";
    try {
      resepId = parseSalinanResepId(typeof location !== "undefined" ? location.search : "");
    } catch {
    }
    if (!resepId) return;
    let host = null;
    try {
      host = document.querySelector(".halaman") || document.querySelector(".page") || document.body || null;
    } catch {
    }
    const hostEl = host;
    if (!hostEl || hostEl.getAttribute("ext-salinan-proc")) return;
    const isPrintRootHost = hostEl.classList.contains("halaman") || hostEl.classList.contains("page");
    if (!isPrintRootHost) {
      hostEl.setAttribute("ext-salinan-proc", "1");
      runCopyPrintBadgeOnly();
      return;
    }
    hostEl.setAttribute("ext-salinan-proc", "1");
    let parsed;
    try {
      parsed = parseCopyPage(hostEl, false);
    } catch {
      parsed = null;
    }
    if (parsed && parsed.meds.length) {
      void runCopyPrintRebuild(parsed, resepId, gen).then((ok) => {
        if (!ok && started && gen === runGen) runSalinanHeaderOnly(resepId, gen);
      }).catch(() => {
        if (started && gen === runGen) runSalinanHeaderOnly(resepId, gen);
      });
      return;
    }
    runSalinanHeaderOnly(resepId, gen);
  }
  function runSalinanHeaderOnly(resepId, gen) {
    if (!started || gen !== runGen) return;
    const hostNow = () => {
      try {
        return document.querySelector(".halaman") || document.querySelector(".page") || document.body || null;
      } catch {
        return null;
      }
    };
    const host = hostNow();
    if (!host || !host.classList.contains("halaman") && !host.classList.contains("page")) return;
    const idResepInput = host.querySelector('#id_resep, input[name="id_resep"]');
    const markIds = normalizeResepPrintIds([resepId, idResepInput?.value?.trim() ?? ""]);
    const markLabelPromise = startResepPrintMarkLabel(markIds);
    const kop = host.querySelector(".kop") || host.querySelector("#head-cetak-logo");
    const header = readNativePrintHeader(host);
    const tmp = document.createElement("div");
    tmp.innerHTML = buildResepPrintHeader(header);
    const headerEl = tmp.firstElementChild;
    if (!headerEl) return;
    if (kop) kop.replaceWith(headerEl);
    else host.prepend(headerEl);
    const titleEl = document.createElement("div");
    titleEl.className = "t-title";
    titleEl.textContent = "Salinan Resep";
    headerEl.after(titleEl);
    installSalinanTelaahStyle();
    try {
      const parsed = parseCopyPage(host, false);
      const { patientRows, doctorRows, diagnosisText } = copyBuildRows(parsed.metaMap, "", [], []);
      const metaHost = document.createElement("div");
      metaHost.innerHTML = buildCopyMetaGridHtml(patientRows, doctorRows, diagnosisText);
      const metaBlock = Array.from(host.querySelectorAll(".head-nota")).find(
        (el2) => !/\bR\/\d/.test(el2.textContent || "")
      ) || host.querySelector(".pasien");
      if (metaBlock && metaHost.children.length) {
        metaBlock.replaceWith(...Array.from(metaHost.children));
        scheduleTelaahBiodataSync(host, resepId, () => started && gen === runGen, {
          diagnosa: diagnosisText,
          sip: [...doctorRows, ...patientRows].find(([l]) => /^sip/i.test(l))?.[1]
        });
      }
    } catch {
    }
    Array.from(host.querySelectorAll("center, h1, h2")).forEach((el2) => {
      if (/salinan\s+resep/i.test((el2.textContent || "").trim())) el2.remove();
    });
    installResepPrintFormatStyle();
    installSalinanTypoStyle();
    attachResepQueueNumber(host, resepId);
    const anchor = headerEl.nextElementSibling;
    const installBadge = (label) => {
      if (!started || gen !== runGen) return;
      try {
        if (label) installFarmasiMarkPrintBadge(host, label, anchor);
        else removeFarmasiMarkPrintBadge(host);
      } catch {
      }
    };
    void markLabelPromise.then(installBadge).catch(() => void 0);
    void startResepPrintMarkLabel(markIds, 8e3).then(installBadge).catch(() => void 0);
    const onBeforePrint = () => {
      if (!started || gen !== runGen) return;
      try {
        installBadge(resolveFarmasiMarkLabelForIds(markIds));
      } catch {
      }
    };
    try {
      window.addEventListener("beforeprint", onBeforePrint);
      copyPrintBeforePrint = onBeforePrint;
    } catch {
    }
  }
  function runCopyPrint() {
    const gen = runGen;
    let resepId = "";
    try {
      resepId = parseCopyResepId(typeof location !== "undefined" ? location.search : "");
    } catch {
    }
    if (!resepId) return;
    let host = null;
    try {
      host = document.querySelector(".halaman");
    } catch {
    }
    if (host?.getAttribute("ext-copy-proc")) return;
    host?.setAttribute("ext-copy-proc", "1");
    let parsed = null;
    try {
      if (host) parsed = parseCopyPage(host);
    } catch {
      parsed = null;
    }
    if (parsed && parsed.meds.length) {
      void runCopyPrintRebuild(parsed, resepId, gen).then((ok) => {
        if (!ok && started && gen === runGen) runCopyPrintBadgeOnly();
      }).catch(() => {
        if (started && gen === runGen) runCopyPrintBadgeOnly();
      });
      return;
    }
    runCopyPrintBadgeOnly();
  }
  function runCopyPrintBadgeOnly() {
    const gen = runGen;
    let resepId;
    try {
      resepId = parseCopyResepId(typeof location !== "undefined" ? location.search : "");
    } catch {
      resepId = "";
    }
    if (!resepId) return;
    installResepPrintShellStyle();
    try {
      const root = findPrintRoot();
      root?.classList.add("ext-print-root");
      root?.classList.remove("compact", "ultra");
    } catch {
    }
    const hostNow = () => {
      try {
        return findPrintRoot() || document.body || null;
      } catch {
        return null;
      }
    };
    const idResepInput = document.querySelector(
      '#id_resep, input[name="id_resep"]'
    );
    const markIds = normalizeResepPrintIds([resepId, idResepInput?.value?.trim() ?? ""]);
    const installLocal = () => {
      if (!started || gen !== runGen) return;
      try {
        const label = resolveFarmasiMarkLabelForIds(markIds);
        if (!label) return;
        const host = hostNow();
        if (host) installFarmasiMarkPrintBadge(host, label);
      } catch {
      }
    };
    try {
      if (document.body) installLocal();
      else document.addEventListener("DOMContentLoaded", installLocal, { once: true });
    } catch {
      installLocal();
    }
    void resolveFarmasiMarkLabelForPrint(markIds, { timeoutMs: 3e3 }).then((label) => {
      if (!started || gen !== runGen) return;
      const host = hostNow();
      if (!host) return;
      if (label) installFarmasiMarkPrintBadge(host, label);
      else removeFarmasiMarkPrintBadge(host);
    }).catch(() => void 0);
    const onBeforePrint = () => {
      if (!started || gen !== runGen) return;
      try {
        const label = resolveFarmasiMarkLabelForIds(markIds);
        const host = hostNow();
        if (!host) return;
        if (label) installFarmasiMarkPrintBadge(host, label);
        else removeFarmasiMarkPrintBadge(host);
      } catch {
      }
    };
    try {
      window.addEventListener("beforeprint", onBeforePrint);
      copyPrintBeforePrint = onBeforePrint;
    } catch {
    }
  }
  function start() {
    if (started) return;
    started = true;
    const gen = ++runGen;
    try {
      const pathname = typeof location !== "undefined" ? location.pathname : "";
      if (isSalinanResepPrintPage(pathname)) {
        runSalinanPrint();
        return;
      }
      if (isCopyResepPrintPage(pathname)) {
        runCopyPrint();
        return;
      }
    } catch {
    }
    try {
      ensureCss();
    } catch {
    }
    try {
      document.addEventListener("click", onDocumentClick);
      document.addEventListener("keydown", onDocumentKeydown);
      window.addEventListener("resize", onWindowResize);
      window.addEventListener("online", onWindowOnline);
    } catch {
    }
    if (!outboxUnsubscribe) {
      outboxUnsubscribe = subscribeOutbox(() => {
        const resepId = resolveResepId();
        if (resepId) void refreshOutboxStatus(resepId);
      });
    }
    requestFarmasiFlush();
    try {
      if (typeof MutationObserver !== "undefined" && document.body) {
        observer = new MutationObserver(() => scheduleObservePaint(gen));
        observerEl = null;
        retargetObserver();
      }
    } catch {
      observer = null;
      observerEl = null;
    }
    let attempts = 0;
    const tick = () => {
      if (!started || gen !== runGen) return;
      attempts += 1;
      let ok;
      try {
        ok = mount(attempts > 6);
      } catch {
        ok = false;
      }
      retargetObserver();
      if (ok || attempts >= 20) return;
      window.setTimeout(tick, 500);
    };
    try {
      if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", tick, { once: true });
      } else {
        tick();
      }
    } catch {
      tick();
    }
  }
  function stop() {
    started = false;
    runGen += 1;
    if (observerTimer !== void 0) {
      try {
        window.clearTimeout(observerTimer);
      } catch {
      }
      observerTimer = void 0;
    }
    observer?.disconnect();
    observer = null;
    observerEl = null;
    centralCache = null;
    centralFetchedFor = "";
    centralInflightFor = "";
    centralTriedFor = "";
    centralTriedAt = 0;
    pasienCache = null;
    outboxStatus = null;
    outboxStatusResepId = null;
    outboxFailedResepId = null;
    outboxRefreshSeq += 1;
    outboxUnsubscribe?.();
    outboxUnsubscribe = null;
    detachScrollListener();
    try {
      document.removeEventListener("click", onDocumentClick);
      document.removeEventListener("keydown", onDocumentKeydown);
      window.removeEventListener("resize", onWindowResize);
      window.removeEventListener("online", onWindowOnline);
      if (copyPrintBeforePrint) {
        window.removeEventListener("beforeprint", copyPrintBeforePrint);
        copyPrintBeforePrint = null;
      }
    } catch {
    }
    document.getElementById(ROW_ID)?.remove();
    document.getElementById(OWN_FIELDSET_ID)?.remove();
    document.getElementById(POP_ID)?.remove();
    document.getElementById(BADGE_ID)?.remove();
    document.getElementById(LOCAL_BADGE_ID)?.remove();
    document.querySelector(".ext-farmasi-mark-wrap")?.remove();
    paintBodyDataset(null);
  }
  if (typeof g.featureModules !== "undefined") {
    g.featureModules["farmasiMarks"] = {
      id: "farmasiMarks",
      name: "Penanda Farmasi (PRB/Iter/Umum/Pre-Op/Post Op/Test)",
      description: "Tandai resep PRB / Iter 1x / Iter 2x / Umum / Pre-Op / Post Op / TEST di detail/edit resep (badge merah + drop cetak), sinkron lintas-PC",
      match: {
        oneOf: [
          { pathname: "/inventory/resep/penerimaan/detail" },
          { prefix: "/inventory/resep/penerimaan/detail" },
          { pathname: "/inventory/penjualan-resep-edit/detail" },
          { prefix: "/inventory/penjualan-resep-edit/detail" },
          { pathname: "/all-cetak/resep/cetak-copy-resep" },
          { prefix: "/all-cetak/resep/cetak-copy-resep" },
          { pathname: "/inventory/print/cetak-resep" }
        ]
      },
      run: () => start()
    };
  }
  whenFeatureEnabled("farmasiMarks", start);
  try {
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== "local" || !changes["extensionConfig"]) return;
      const cfg = changes["extensionConfig"].newValue;
      if (decideFeatureGate("farmasiMarks", cfg)) start();
      else stop();
    });
  } catch {
  }
  return __toCommonJS(farmasiMarks_exports);
})();
