"use strict";
var __morbis_feature = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __esm = (fn, res, err) => function __init() {
    if (err) throw err[0];
    try {
      return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
    } catch (e) {
      throw err = [e], e;
    }
  };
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

  // src/features/shared/casemixApi.ts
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
  function normalizeIds(ids) {
    return [...new Set(ids.map((s) => String(s).trim()).filter(Boolean))].slice(0, BATCH_MAX);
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
  function postFireForget(path, payload, fetcher = fetch) {
    const ctrl = new AbortController();
    const t = globalThis.setTimeout(() => ctrl.abort(), CENTRAL_TIMEOUT_MS);
    return requestCentral(
      path,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(payload),
        keepalive: true,
        credentials: "omit",
        signal: ctrl.signal
      },
      fetcher
    ).then(() => {
    }).catch(() => {
    }).finally(() => globalThis.clearTimeout(t));
  }
  function togglePreOpCentral(idVisit, marked, info = {}, fetcher = fetch) {
    if (!idVisit) return Promise.resolve();
    return postFireForget(
      "/api/casemix/pre-op/toggle",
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
        poli: info.poli ?? null
      },
      fetcher
    );
  }
  async function fetchPreOpBatch(ids, fetcher = fetch) {
    const list = normalizeIds(ids);
    if (!list.length) return {};
    const j = await getJson(
      "/api/casemix/pre-op/list?ids=" + encodeURIComponent(list.join(",")),
      fetcher
    );
    if (j === null) return null;
    if (!j.ok || !j.marks) return {};
    return j.marks;
  }
  async function fetchPreOpRecent(daysBack = 30, fetcher = fetch) {
    const end = /* @__PURE__ */ new Date();
    const start2 = new Date(end.getTime() - Math.max(1, daysBack) * 24 * 60 * 60 * 1e3);
    const fmt = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    const j = await getJson(
      "/api/casemix/pre-op/export?tanggalAwal=" + encodeURIComponent(fmt(start2)) + "&tanggalAkhir=" + encodeURIComponent(fmt(end)),
      fetcher
    );
    if (j === null) return null;
    if (!j.ok || !Array.isArray(j.data)) return {};
    const out = {};
    for (const r of j.data) {
      const id = String(r?.id_visit ?? "").trim();
      if (id) out[id] = r;
    }
    return out;
  }
  async function fetchResumeCentral(idVisit, tipe, fetcher = fetch) {
    if (!idVisit) return [];
    const q = "/api/reports/resume-history?id_visit=" + encodeURIComponent(idVisit) + (tipe ? "&tipe=" + tipe : "");
    const j = await getJson(q, fetcher);
    if (!j?.ok || !Array.isArray(j.data)) return [];
    return j.data;
  }
  var CASEMIX_BASE_FALLBACK, BASE_OVERRIDE_KEY, BATCH_MAX, CENTRAL_TIMEOUT_MS, CASEMIX_ALLOWED_HOSTS, CASEMIX_ALLOWED_SUFFIX, CASEMIX_HTTPS_REQUIRED, CASEMIX_HTTP_ALLOWED_HOSTS, CASEMIX_HTTPS_LOCK_REASON, pinnedFallbackBase;
  var init_casemixApi = __esm({
    "src/features/shared/casemixApi.ts"() {
      "use strict";
      CASEMIX_BASE_FALLBACK = "http://dev.rsudkotajambi.id/rs";
      BASE_OVERRIDE_KEY = "ext-farmasi-app-base";
      BATCH_MAX = 500;
      CENTRAL_TIMEOUT_MS = 25e3;
      CASEMIX_ALLOWED_HOSTS = [
        "dev.rsudkotajambi.id",
        ".ddev.site",
        "103.147.236.138",
        "192.168.8.4",
        "localhost",
        "127.0.0.1"
      ];
      CASEMIX_ALLOWED_SUFFIX = ".rsudkotajambi.id";
      CASEMIX_HTTPS_REQUIRED = true;
      CASEMIX_HTTP_ALLOWED_HOSTS = [
        "dev.rsudkotajambi.id",
        "103.147.236.138",
        "192.168.8.4",
        "localhost",
        "127.0.0.1"
      ];
      CASEMIX_HTTPS_LOCK_REASON = "Fitur nonaktif: server Reports menggunakan HTTP (belum mendukung HTTPS)";
      pinnedFallbackBase = false;
    }
  });

  // src/features/shared/telaahApi.ts
  var telaahApi_exports = {};
  __export(telaahApi_exports, {
    fetchTelaahBatch: () => fetchTelaahBatch,
    fetchTelaahRecent: () => fetchTelaahRecent,
    telaahInfoFromRow: () => telaahInfoFromRow,
    toggleTelaahCentral: () => toggleTelaahCentral
  });
  function toggleTelaahCentral(idVisit, marked, info = {}, fetcher = fetch) {
    if (!idVisit) return Promise.resolve();
    return postFireForget(
      "/api/casemix/telaah-berkas/toggle",
      {
        id_visit: idVisit,
        marked,
        // Field SELALU dikirim bila diketahui; server hanya menimpa yang
        // non-null — kiriman sebagian/gagal TIDAK menghapus data baik.
        norm: info.norm ?? null,
        nama: info.nama ?? null,
        no_reg: info.noReg ?? null,
        user: info.user ?? null,
        visit_datetime: info.visitDatetime ?? null,
        poli: info.poli ?? null
      },
      fetcher
    );
  }
  function telaahInfoFromRow(info) {
    return {
      norm: info?.norm,
      nama: info?.nama,
      noReg: info?.noReg,
      user: info?.user,
      visitDatetime: info?.visitDatetime,
      poli: info?.poli
    };
  }
  async function getJsonTelaah(path, fetcher) {
    return getJson(path, fetcher);
  }
  async function fetchTelaahBatch(ids, fetcher = fetch) {
    const list = normalizeIds(ids);
    if (!list.length) return {};
    const j = await getJsonTelaah(
      "/api/casemix/telaah-berkas/list?ids=" + encodeURIComponent(list.join(",")),
      fetcher
    );
    if (j === null) return null;
    if (!j.ok || !j.marks) return {};
    return j.marks;
  }
  async function fetchTelaahRecent(daysBack = 30, fetcher = fetch) {
    const end = /* @__PURE__ */ new Date();
    const start2 = new Date(end.getTime() - Math.max(1, daysBack) * 24 * 60 * 60 * 1e3);
    const fmt = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    const j = await getJsonTelaah(
      "/api/casemix/telaah-berkas/export?tanggalAwal=" + encodeURIComponent(fmt(start2)) + "&tanggalAkhir=" + encodeURIComponent(fmt(end)),
      fetcher
    );
    if (j === null) return null;
    if (!j.ok || !Array.isArray(j.data)) return {};
    const out = {};
    for (const r of j.data) {
      const id = String(r?.id_visit ?? "").trim();
      if (id) out[id] = r;
    }
    return out;
  }
  var init_telaahApi = __esm({
    "src/features/shared/telaahApi.ts"() {
      "use strict";
      init_casemixApi();
    }
  });

  // src/features/mKlaimMarks.ts
  var mKlaimMarks_exports = {};
  __export(mKlaimMarks_exports, {
    extractId: () => extractId,
    extractIdFromAttributeValues: () => extractIdFromAttributeValues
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

  // src/features/shared/preOpStorage.ts
  var PRE_OP_STORAGE_KEY = "morbis_preop_markers";
  var PRE_OP_UNMARK_QUEUE_KEY = "ext_preop_unmark_queue";
  var PRE_OP_TTL_MS = 30 * 24 * 60 * 60 * 1e3;
  var PRE_OP_UNMARK_TOMBSTONE_MS = 3e4;
  function resolvePreOpMarked(localHas, centralHas, unmarkedAt, now = Date.now(), tombstoneMs = PRE_OP_UNMARK_TOMBSTONE_MS) {
    if (localHas) return true;
    if (unmarkedAt !== void 0 && now - unmarkedAt < tombstoneMs) return false;
    if (centralHas === null) return false;
    return centralHas;
  }
  function defaultStore() {
    try {
      if (typeof window !== "undefined" && window.localStorage) return window.localStorage;
    } catch {
    }
    return null;
  }
  function purgeExpiredPreOp(map, now = Date.now()) {
    const result = {};
    let count = 0;
    for (const [id, item] of Object.entries(map)) {
      if (item && item.markedAt && now - item.markedAt <= PRE_OP_TTL_MS) {
        result[id] = item;
      } else {
        count++;
      }
    }
    return { purged: result, count };
  }
  function loadPreOpMap(store2 = defaultStore(), now = Date.now()) {
    if (!store2) return {};
    try {
      const raw = store2.getItem(PRE_OP_STORAGE_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      if (typeof parsed !== "object" || parsed === null) return {};
      const { purged, count } = purgeExpiredPreOp(parsed, now);
      if (count > 0) {
        savePreOpMap(purged, store2);
      }
      return purged;
    } catch {
      return {};
    }
  }
  function minimalPreOpItem(raw) {
    if (!raw || typeof raw !== "object") return { idVisit: "", markedAt: 0 };
    const out = { idVisit: raw.idVisit, markedAt: raw.markedAt };
    if (raw.fromCentral === true) out.fromCentral = true;
    return out;
  }
  function savePreOpMap(map, store2 = defaultStore()) {
    if (!store2) return;
    try {
      const clean = {};
      for (const [id, item] of Object.entries(map)) {
        if (!item || typeof item !== "object" || !item.idVisit) continue;
        clean[id] = minimalPreOpItem(item);
      }
      store2.setItem(PRE_OP_STORAGE_KEY, JSON.stringify(clean));
    } catch {
    }
  }
  function setPreOp(idVisit, _info = {}, store2 = defaultStore(), now = Date.now(), fromCentral = false) {
    if (!idVisit) return;
    const map = loadPreOpMap(store2, now);
    map[idVisit] = fromCentral ? { idVisit, markedAt: now, fromCentral: true } : { idVisit, markedAt: now };
    savePreOpMap(map, store2);
  }
  function loadUnmarkQueue(store2 = defaultStore()) {
    if (!store2) return [];
    try {
      const raw = store2.getItem(PRE_OP_UNMARK_QUEUE_KEY);
      if (!raw) return [];
      const arr = JSON.parse(raw);
      return Array.isArray(arr) ? arr.filter((x) => typeof x === "string") : [];
    } catch {
      return [];
    }
  }
  function saveUnmarkQueue(ids, store2 = defaultStore()) {
    if (!store2) return;
    try {
      store2.setItem(PRE_OP_UNMARK_QUEUE_KEY, JSON.stringify([...new Set(ids)]));
    } catch {
    }
  }
  function removePreOp(idVisit, store2 = defaultStore()) {
    if (!idVisit) return;
    const map = loadPreOpMap(store2);
    if (map[idVisit]) {
      delete map[idVisit];
      savePreOpMap(map, store2);
    }
    const q = loadUnmarkQueue(store2);
    if (!q.includes(idVisit)) saveUnmarkQueue([...q, idVisit], store2);
  }
  var RECONCILE_GRACE_MS = 6e4;
  function collectStaleCentralMarks(map, centralHas, now = Date.now(), graceMs = RECONCILE_GRACE_MS) {
    const out = [];
    for (const [id, item] of Object.entries(map)) {
      if (!item || item.fromCentral !== true) continue;
      if (centralHas(id)) continue;
      if (now - item.markedAt < graceMs) continue;
      out.push(id);
    }
    return out;
  }
  function forgetCentralMark(idVisit, store2 = defaultStore()) {
    if (!idVisit || !store2) return false;
    try {
      const map = loadPreOpMap(store2);
      const item = map[idVisit];
      if (!item || item.fromCentral !== true) return false;
      delete map[idVisit];
      savePreOpMap(map, store2);
      return true;
    } catch {
      return false;
    }
  }

  // src/features/shared/resumeHistory.ts
  init_casemixApi();
  function defaultStore2() {
    try {
      if (typeof window !== "undefined" && window.localStorage) return window.localStorage;
    } catch {
    }
    return null;
  }
  var HIST_PREFIX = "ext_rv_history_";
  var LEGACY_HIST_PREFIX = HIST_PREFIX;
  var RV_MIGRATED_PREFIX = "ext_migrated_rv_";
  var MAX_ENTRIES = 50;
  function getHistoryKey(idVisit, tipe) {
    return `${HIST_PREFIX}${tipe === "ranap" ? "ri" : "rj"}_${idVisit || "unknown"}`;
  }
  function readJson(store2, key2) {
    if (!store2) return null;
    try {
      const raw = store2.getItem(key2);
      if (!raw) return null;
      return JSON.parse(raw);
    } catch {
      return null;
    }
  }
  function writeJson(store2, key2, value) {
    if (!store2) return;
    try {
      store2.setItem(key2, JSON.stringify(value));
    } catch {
    }
  }
  function loadHistory(idVisit, tipe, store2 = defaultStore2()) {
    const arr = readJson(store2, getHistoryKey(idVisit, tipe));
    const list = Array.isArray(arr) ? arr : [];
    if (tipe === "ranap") {
      const legacy = readJson(store2, LEGACY_HIST_PREFIX + idVisit);
      if (Array.isArray(legacy) && legacy.length > 0 && list.length === 0) {
        const migrated = legacy.map((e) => ({ ...e, tipe: "ranap" }));
        saveHistory(migrated, idVisit, "ranap", store2);
        return migrated;
      }
    }
    return list;
  }
  function saveHistory(list, idVisit, tipe, store2 = defaultStore2()) {
    writeJson(store2, getHistoryKey(idVisit, tipe), list.slice(-MAX_ENTRIES));
  }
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
      const el = document.querySelector("#petugas, .petugas, .username, #username, .user-name");
      const t = (el?.textContent || "").trim();
      if (t) return t.slice(0, 80);
      const dokter = document.querySelector('input[name="dokter"], #dokter, input[name="nama_dokter"]')?.value?.trim();
      if (dokter) return dokter.slice(0, 80);
      const idUser = document.querySelector('input[name="id_user"], #id_user')?.value?.trim();
      if (idUser) return `User #${idUser}`;
    } catch {
    }
    return "";
  }

  // src/features/mKlaimPreOp.ts
  init_casemixApi();

  // src/features/shared/casemixBackfill.ts
  init_casemixApi();
  var MIGRATED_PREOP_KEY = "ext_migrated_preop_ids";
  var MIGRATED_RV_PREFIX = RV_MIGRATED_PREFIX;
  var BACKFILL_BATCH = 20;
  function readJson2(store2, key2) {
    if (!store2) return null;
    try {
      const raw = store2.getItem(key2);
      if (!raw) return null;
      return JSON.parse(raw);
    } catch {
      return null;
    }
  }
  function writeJson2(store2, key2, value) {
    if (!store2) return;
    try {
      store2.setItem(key2, JSON.stringify(value));
    } catch {
    }
  }
  function defaultStore3() {
    try {
      if (typeof window !== "undefined" && window.localStorage) return window.localStorage;
    } catch {
    }
    return null;
  }
  async function postCentral(path, payload, fetcher = fetch) {
    try {
      const res = await requestCentral(
        path,
        {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify(payload),
          credentials: "omit"
        },
        fetcher
      );
      return !!res && res.ok;
    } catch {
      return false;
    }
  }
  function collectPreOpPending(map, migratedIds) {
    const done = new Set(migratedIds);
    return Object.keys(map).filter((id) => !done.has(id) && map[id] && map[id].fromCentral !== true).slice(0, BACKFILL_BATCH);
  }
  function countPreOpPending(map, migratedIds) {
    const done = new Set(migratedIds);
    let n = 0;
    for (const id of Object.keys(map)) {
      if (!done.has(id) && map[id] && map[id].fromCentral !== true) n++;
    }
    return n;
  }
  function loadMigratedIds(store2 = defaultStore3()) {
    const raw = readJson2(store2, MIGRATED_PREOP_KEY);
    return Array.isArray(raw) ? raw.filter((s) => typeof s === "string") : [];
  }
  function saveMigratedIds(store2 = defaultStore3(), ids) {
    writeJson2(store2, MIGRATED_PREOP_KEY, [...new Set(ids)]);
  }
  function collectResumePending(list, sinceAt) {
    return list.filter((e) => e.at > sinceAt).slice(0, BACKFILL_BATCH);
  }
  function discoverResumeKeys(store2) {
    const out = [];
    if (!store2) return out;
    try {
      const keys = [];
      const ls = store2;
      if (typeof ls.length === "number" && ls.key) {
        for (let i = 0; i < ls.length; i++) {
          const k = ls.key(i);
          if (k) keys.push(k);
        }
      }
      for (const k of keys) {
        let m = k.match(/^ext_rv_history_(ri|rj)_(.+)$/);
        if (m) {
          out.push({ key: k, idVisit: m[2], tipe: m[1] === "ri" ? "ranap" : "rajal" });
          continue;
        }
        m = k.match(/^ext_rv_history_(.+)$/);
        if (m && !m[1].startsWith("ri_") && !m[1].startsWith("rj_")) {
          out.push({ key: k, idVisit: m[1], tipe: "ranap" });
        }
      }
    } catch {
    }
    return out;
  }
  async function runCasemixBackfill(store2 = defaultStore3(), fetcher = fetch, resolveIdentity) {
    const res = { preopUploaded: 0, resumeUploaded: 0, offline: false };
    if (!store2) return res;
    try {
      const map = loadPreOpMap(store2);
      const migrated = loadMigratedIds(store2);
      const pending = collectPreOpPending(map, migrated);
      let ident = /* @__PURE__ */ new Map();
      if (pending.length > 0 && resolveIdentity) {
        try {
          const rows = await resolveIdentity(pending) ?? [];
          ident = new Map(rows.filter((r) => r?.idVisit).map((r) => [r.idVisit, r.info ?? {}]));
        } catch {
        }
      }
      for (const id of pending) {
        const item = map[id];
        if (!item) continue;
        const info = ident.get(id);
        const ok = await postCentral(
          "/api/casemix/pre-op/toggle",
          {
            id_visit: id,
            marked: true,
            norm: info?.norm ?? null,
            nama: info?.nama ?? null,
            no_reg: info?.noReg ?? null,
            visit_datetime: info?.visitDatetime ?? null,
            poli: info?.poli ?? null,
            user: info?.user ?? null
          },
          fetcher
        );
        if (!ok) {
          res.offline = true;
          break;
        }
        migrated.push(id);
        res.preopUploaded++;
      }
      try {
        const alive = new Set(Object.keys(map));
        const queue = loadUnmarkQueue(store2);
        const stillQueued = [];
        const sent = /* @__PURE__ */ new Set();
        for (const id of queue) {
          if (alive.has(id)) continue;
          if (res.offline) {
            stillQueued.push(id);
            continue;
          }
          const ok = await postCentral(
            "/api/casemix/pre-op/toggle",
            { id_visit: id, marked: false },
            fetcher
          );
          if (!ok) {
            res.offline = true;
            stillQueued.push(id);
          } else {
            sent.add(id);
            res.preopUploaded++;
          }
        }
        if (queue.length > 0) saveUnmarkQueue(stillQueued, store2);
        const keep = new Set(stillQueued);
        const kept = migrated.filter((id) => alive.has(id) || keep.has(id));
        if (kept.length !== migrated.length || res.preopUploaded > 0 || sent.size > 0) {
          saveMigratedIds(store2, kept);
        }
      } catch {
      }
    } catch {
      res.offline = true;
    }
    try {
      for (const { key: key2, idVisit, tipe } of discoverResumeKeys(store2)) {
        if (!idVisit || idVisit === "unknown") continue;
        if (res.resumeUploaded >= BACKFILL_BATCH) break;
        const sinceAt = readJson2(store2, MIGRATED_RV_PREFIX + key2) ?? 0;
        const list = loadHistory(idVisit, tipe, store2);
        const pending = collectResumePending(list, sinceAt);
        let maxAt = sinceAt;
        for (const e of pending) {
          const ok = await postCentral(
            "/api/reports/resume-history",
            {
              client_id: e.client_id ?? null,
              id_visit: idVisit,
              id_resume: e.id_resume,
              aksi: e.aksi,
              tipe: e.tipe ?? tipe,
              waktu: new Date(e.at).toISOString(),
              user: e.user,
              before: e.before,
              after: e.after,
              changed: e.changed
            },
            fetcher
          );
          if (!ok) {
            res.offline = true;
            break;
          }
          maxAt = Math.max(maxAt, e.at);
          res.resumeUploaded++;
        }
        if (maxAt > sinceAt) writeJson2(store2, MIGRATED_RV_PREFIX + key2, maxAt);
        if (res.offline) break;
      }
    } catch {
      res.offline = true;
    }
    try {
      if (res.preopUploaded || res.resumeUploaded) {
        window.console.debug(
          `[casemixBackfill] diunggah: ${res.preopUploaded} pre-op, ${res.resumeUploaded} resume`
        );
      }
    } catch {
    }
    return res;
  }
  var _backfillTimer = null;
  var _backfillResolver;
  function initCasemixBackfill(resolver) {
    if (resolver) _backfillResolver = resolver;
    if (_backfillTimer !== null) return;
    const tick = () => {
      try {
        if (document.hidden) return;
      } catch {
      }
      void runCasemixBackfill(void 0, void 0, _backfillResolver).catch(() => {
      });
    };
    window.setTimeout(tick, 5e3);
    _backfillTimer = window.setInterval(tick, 3e4);
  }

  // src/features/shared/casemixSync.ts
  function infoPresent(info) {
    return !!info && (info.norm !== void 0 || info.nama !== void 0 || info.noReg !== void 0);
  }
  function repairLegacyInfo(stored) {
    if (!stored) return void 0;
    const clean = (v) => {
      const t = String(v ?? "").trim();
      return t === "" ? void 0 : t;
    };
    let norm = clean(stored.norm);
    const nama = clean(stored.nama);
    let noReg = clean(stored.noReg);
    if (norm === void 0 && noReg !== void 0 && /^\d{6,10}$/.test(noReg)) {
      norm = noReg;
      noReg = void 0;
    }
    if (norm === void 0 && nama === void 0 && noReg === void 0) return void 0;
    return { norm, nama, noReg };
  }
  function mergePushInfo(visibleInfo, storedItem) {
    const legacy = repairLegacyInfo(storedItem);
    const merged = {
      norm: visibleInfo?.norm ?? legacy?.norm,
      nama: visibleInfo?.nama ?? legacy?.nama,
      noReg: visibleInfo?.noReg ?? legacy?.noReg,
      visitDatetime: visibleInfo?.visitDatetime,
      poli: visibleInfo?.poli
    };
    return infoPresent(merged) ? merged : void 0;
  }
  async function syncCasemixNow(rows, deps) {
    const now = deps.now ?? Date.now();
    const visible = /* @__PURE__ */ new Map();
    for (const r of rows) {
      if (r.idVisit && !visible.has(r.idVisit)) visible.set(r.idVisit, r.info ?? {});
    }
    const local = deps.loadLocal();
    const unmarks = deps.readUnmarks();
    let pushed = 0;
    let enriched = 0;
    let pulled = 0;
    let offline = false;
    let pending = 0;
    try {
      const done = new Set(deps.readMigrated?.() ?? []);
      for (const id of Object.keys(local)) {
        if (!done.has(id)) pending++;
      }
    } catch {
      pending = Object.keys(local).length;
    }
    let central = {};
    const ids = [.../* @__PURE__ */ new Set([...Object.keys(local), ...visible.keys()])];
    if (ids.length > 0) {
      try {
        const res = await deps.fetchMarks(ids);
        if (res.ok) {
          central = res.marks ?? {};
        } else {
          offline = true;
        }
      } catch {
        offline = true;
      }
    }
    try {
      const recent = await deps.fetchRecent();
      if (recent.ok) {
        central = { ...recent.marks ?? {}, ...central };
      } else {
        offline = true;
      }
    } catch {
      offline = true;
    }
    const centralHas = (id) => offline && !(id in central) ? null : id in central;
    const isMarked = (id) => resolvePreOpMarked(id in local, centralHas(id), unmarks[id], now);
    if (deps.resolveIdentity) {
      const need = /* @__PURE__ */ new Set();
      const centralComplete = (id) => {
        const m = central[id];
        return !!(m && m.norm && m.nama && m.no_reg && m.visit_datetime && m.poli);
      };
      for (const id of /* @__PURE__ */ new Set([...Object.keys(local), ...Object.keys(central)])) {
        if (infoPresent(visible.get(id))) continue;
        if (centralComplete(id)) continue;
        if (!isMarked(id)) continue;
        need.add(id);
      }
      if (need.size > 0) {
        try {
          const extra = await deps.resolveIdentity([...need].slice(0, 500));
          for (const r of extra ?? []) {
            if (r?.idVisit && infoPresent(r.info) && !infoPresent(visible.get(r.idVisit))) {
              visible.set(r.idVisit, r.info);
            }
          }
        } catch {
        }
      }
    }
    const pushOk = [];
    for (const id of Object.keys(local)) {
      if (local[id]?.fromCentral === true) continue;
      try {
        if (await deps.postToggle(id, true, mergePushInfo(visible.get(id), local[id]))) {
          pushed++;
          pushOk.push(id);
        } else {
          offline = true;
        }
      } catch {
        offline = true;
      }
    }
    if (pushOk.length > 0) {
      try {
        deps.markMigrated?.(pushOk);
      } catch {
      }
    }
    for (const [id, info] of visible) {
      const owned = id in local && local[id]?.fromCentral !== true;
      if (owned && infoPresent(info)) continue;
      if (!isMarked(id)) continue;
      if (!infoPresent(info)) continue;
      try {
        if (await deps.postToggle(id, true, info)) {
          enriched++;
        } else {
          offline = true;
        }
      } catch {
        offline = true;
      }
    }
    for (const id of Object.keys(central)) {
      if (id in local) continue;
      if (!resolvePreOpMarked(false, true, unmarks[id], now)) continue;
      try {
        deps.saveMark(id);
        pulled++;
      } catch {
      }
    }
    if (!offline && ids.length <= 400 && deps.forgetMark) {
      for (const [id, item] of Object.entries(local)) {
        if (!item || item.fromCentral !== true) continue;
        if (ids.includes(id) && central[id]) continue;
        if (!ids.includes(id)) continue;
        if (now - item.markedAt < RECONCILE_GRACE_MS) continue;
        try {
          deps.forgetMark(id);
        } catch {
        }
      }
    }
    return { pushed, enriched, pulled, pending, offline };
  }

  // src/features/shared/telaahStorage.ts
  var TELAAH_STORAGE_KEY = "morbis_telaah_markers";
  var TELAAH_UNMARK_QUEUE_KEY = "ext_telaah_unmark_queue";
  var TELAAH_MIGRATED_KEY = "ext_migrated_telaah_ids";
  var TELAAH_TTL_MS = 30 * 24 * 60 * 60 * 1e3;
  var _telaahUnmarkAt = {};
  function markTelaahUnmarked(idVisit) {
    if (idVisit) _telaahUnmarkAt[idVisit] = Date.now();
  }
  function clearTelaahUnmark(idVisit) {
    if (idVisit) delete _telaahUnmarkAt[idVisit];
  }
  function readTelaahUnmarks() {
    return { ..._telaahUnmarkAt };
  }
  function pruneTelaahUnmarks(now = Date.now()) {
    for (const k of Object.keys(_telaahUnmarkAt)) {
      if (now - _telaahUnmarkAt[k] >= 6e4) delete _telaahUnmarkAt[k];
    }
  }
  function defaultStore4() {
    try {
      if (typeof window !== "undefined" && window.localStorage) return window.localStorage;
    } catch {
    }
    return null;
  }
  function readJson3(store2, key2) {
    if (!store2) return null;
    try {
      const raw = store2.getItem(key2);
      if (!raw) return null;
      return JSON.parse(raw);
    } catch {
      return null;
    }
  }
  function writeJson3(store2, key2, value) {
    if (!store2) return;
    try {
      store2.setItem(key2, JSON.stringify(value));
    } catch {
    }
  }
  function purgeExpiredTelaah(map, now = Date.now()) {
    const result = {};
    let count = 0;
    for (const [id, item] of Object.entries(map)) {
      if (item && item.markedAt && now - item.markedAt <= TELAAH_TTL_MS) {
        result[id] = item;
      } else {
        count++;
      }
    }
    return { purged: result, count };
  }
  function loadTelaahMap(store2 = defaultStore4(), now = Date.now()) {
    if (!store2) return {};
    try {
      const parsed = readJson3(store2, TELAAH_STORAGE_KEY);
      if (typeof parsed !== "object" || parsed === null) return {};
      const { purged, count } = purgeExpiredTelaah(parsed, now);
      if (count > 0) saveTelaahMap(purged, store2);
      return purged;
    } catch {
      return {};
    }
  }
  function minimalTelaahItem(raw) {
    if (!raw || typeof raw !== "object") return { idVisit: "", markedAt: 0 };
    const out = { idVisit: raw.idVisit, markedAt: raw.markedAt };
    if (raw.fromCentral === true) out.fromCentral = true;
    return out;
  }
  function saveTelaahMap(map, store2 = defaultStore4()) {
    if (!store2) return;
    try {
      const clean = {};
      for (const [id, item] of Object.entries(map)) {
        if (!item || typeof item !== "object" || !item.idVisit) continue;
        clean[id] = minimalTelaahItem(item);
      }
      store2.setItem(TELAAH_STORAGE_KEY, JSON.stringify(clean));
    } catch {
    }
  }
  function setTelaah(idVisit, store2 = defaultStore4(), now = Date.now(), fromCentral = false) {
    if (!idVisit) return;
    const map = loadTelaahMap(store2, now);
    map[idVisit] = fromCentral ? { idVisit, markedAt: now, fromCentral: true } : { idVisit, markedAt: now };
    saveTelaahMap(map, store2);
  }
  function loadTelaahUnmarkQueue(store2 = defaultStore4()) {
    if (!store2) return [];
    try {
      const arr = readJson3(store2, TELAAH_UNMARK_QUEUE_KEY);
      return Array.isArray(arr) ? arr.filter((x) => typeof x === "string") : [];
    } catch {
      return [];
    }
  }
  function saveTelaahUnmarkQueue(ids, store2 = defaultStore4()) {
    if (!store2) return;
    writeJson3(store2, TELAAH_UNMARK_QUEUE_KEY, [...new Set(ids)]);
  }
  function removeTelaah(idVisit, store2 = defaultStore4()) {
    if (!idVisit) return;
    const map = loadTelaahMap(store2);
    if (map[idVisit]) {
      delete map[idVisit];
      saveTelaahMap(map, store2);
    }
    const q = loadTelaahUnmarkQueue(store2);
    if (!q.includes(idVisit)) saveTelaahUnmarkQueue([...q, idVisit], store2);
  }
  function countTelaahPending(map, migratedIds) {
    const done = new Set(migratedIds);
    let n = 0;
    for (const id of Object.keys(map)) {
      if (!done.has(id) && map[id] && map[id].fromCentral !== true) n++;
    }
    return n;
  }
  function loadTelaahMigratedIds(store2 = defaultStore4()) {
    const raw = readJson3(store2, TELAAH_MIGRATED_KEY);
    return Array.isArray(raw) ? raw.filter((s) => typeof s === "string") : [];
  }
  function saveTelaahMigratedIds(store2 = defaultStore4(), ids) {
    writeJson3(store2, TELAAH_MIGRATED_KEY, [...new Set(ids)]);
  }
  function collectStaleTelaah(map, centralHas, now = Date.now(), graceMs = RECONCILE_GRACE_MS) {
    const out = [];
    for (const [id, item] of Object.entries(map)) {
      if (!item || item.fromCentral !== true) continue;
      if (centralHas(id)) continue;
      if (now - item.markedAt < graceMs) continue;
      out.push(id);
    }
    return out;
  }
  function forgetTelaahCentral(idVisit, store2 = defaultStore4()) {
    if (!idVisit || !store2) return false;
    try {
      const map = loadTelaahMap(store2);
      const item = map[idVisit];
      if (!item || item.fromCentral !== true) return false;
      delete map[idVisit];
      saveTelaahMap(map, store2);
      return true;
    } catch {
      return false;
    }
  }

  // src/features/shared/telaahSyncDeps.ts
  init_telaahApi();
  init_casemixApi();
  function defaultStore5() {
    try {
      if (typeof window !== "undefined" && window.localStorage)
        return window.localStorage;
    } catch {
    }
    return null;
  }
  async function runTelaahSync(input) {
    const store2 = input.store ?? defaultStore5();
    const fetcher = input.fetcher ?? fetch;
    const user = (() => {
      try {
        return input.getUser();
      } catch {
        return void 0;
      }
    })();
    return syncCasemixNow(input.rows, {
      loadLocal: () => loadTelaahMap(store2, input.now),
      readUnmarks: input.readUnmarks,
      readMigrated: () => {
        try {
          return loadTelaahMigratedIds(store2);
        } catch {
          return [];
        }
      },
      markMigrated: (ids) => {
        try {
          saveTelaahMigratedIds(store2, [...loadTelaahMigratedIds(store2), ...ids]);
        } catch {
        }
      },
      postToggle: async (id, marked, info) => {
        try {
          const full = { ...telaahInfoFromRow(info), user: user ?? info?.user };
          const res = await requestCentral(
            "/api/casemix/telaah-berkas/toggle",
            {
              method: "POST",
              headers: { "Content-Type": "application/json", Accept: "application/json" },
              body: JSON.stringify({
                id_visit: id,
                marked,
                norm: full.norm ?? null,
                nama: full.nama ?? null,
                no_reg: full.noReg ?? null,
                visit_datetime: full.visitDatetime ?? null,
                poli: full.poli ?? null,
                user: full.user ?? null
              }),
              credentials: "omit"
            },
            fetcher
          );
          return !!res && res.ok;
        } catch {
          return false;
        }
      },
      fetchMarks: async (ids) => {
        const marks = await fetchTelaahBatch(ids, fetcher);
        return marks === null ? { ok: false, marks: {} } : { ok: true, marks };
      },
      fetchRecent: async () => {
        const marks = await fetchTelaahRecent(30, fetcher);
        return marks === null ? { ok: false, marks: {} } : { ok: true, marks };
      },
      saveMark: (id) => {
        try {
          setTelaah(id, store2, input.now ?? Date.now(), true);
        } catch {
        }
      },
      forgetMark: (id) => {
        try {
          forgetTelaahCentral(id, store2);
        } catch {
        }
      },
      resolveIdentity: input.resolveIdentity,
      now: input.now
    });
  }

  // src/features/shared/klaimIdentity.ts
  var KLAIM_DATA_PATH = "/v2/m-klaim/data-tabel/data";
  var KLAIM_LIST_HEADERS = [
    "No",
    "No Registrasi",
    "No RM",
    "Nama Pasien",
    "Penjamin",
    "Jenis Kunjungan",
    "Unit",
    "Tanggal Kunjungan",
    "Tanggal Keluar",
    "Total",
    "Status Bayar",
    "Status Revisi",
    "Status BPJS",
    "User Verif",
    "User Upload",
    "Aksi"
  ];
  var DAY_MS = 24 * 60 * 60 * 1e3;
  function formatDmy(d) {
    const dd = String(d.getDate()).padStart(2, "0");
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    return `${dd}-${mm}-${d.getFullYear()}`;
  }
  function buildKlaimDataQuery(start2, end, jenis, filterTanggal = "kunjungan") {
    return new URLSearchParams({
      tanggalAwal: formatDmy(start2),
      tanggalAkhir: formatDmy(end),
      filter_tanggal: filterTanggal,
      norm: "",
      nama: "",
      reg: "",
      billing: "all",
      status: "all",
      id_poli_cari: "",
      jenis_pasien: "all",
      jenis
    });
  }
  function normalizeVisitDatetime(v) {
    if (!v || v === "" || v === "-") return void 0;
    let m = /^(\d{2})[-/](\d{2})[-/](\d{4})(?:\s+(\d{2}):(\d{2}):(\d{2}))?$/.exec(v);
    if (m) {
      const iso = `${m[3]}-${m[2]}-${m[1]}`;
      return m[4] ? `${iso} ${m[4]}:${m[5]}:${m[6]}` : `${iso} 00:00:00`;
    }
    m = /^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}:\d{2}$/.exec(v);
    if (m) return v.replace("T", " ");
    return v;
  }
  function stripHtml(s) {
    return String(s ?? "").replace(/<[^>]*>/g, " ").replace(/&nbsp;/gi, " ").replace(/&/gi, "&").replace(/</gi, "<").replace(/>/gi, ">").replace(/"/gi, '"').replace(/&#0?39;/g, "'").replace(/\s+/g, " ").trim();
  }
  function extractIdVisitFromCells(cellsRaw) {
    for (let i = cellsRaw.length - 1; i >= 0; i--) {
      const c = cellsRaw[i] ?? "";
      const m = c.match(/detail\(\s*['"]?(\d+)/) || c.match(/id_visit=(\d+)/);
      if (m) return m[1];
    }
    return null;
  }
  function infoPresent2(i) {
    return !!i && (i.norm !== void 0 || i.nama !== void 0 || i.noReg !== void 0 || i.visitDatetime !== void 0 || i.poli !== void 0);
  }
  function pickFromObject(o) {
    const get = (...keys) => {
      for (const k of Object.keys(o)) {
        if (keys.includes(k.toLowerCase())) {
          const t = stripHtml(o[k]);
          if (t !== "" && t !== "-") return t;
        }
      }
      return void 0;
    };
    const id = get("id_visit", "idvisit");
    return {
      id: id ?? null,
      info: {
        norm: get("norm", "no_rm", "norm_pasien", "id_pasien"),
        nama: get("nama", "nama_pasien", "pasien"),
        noReg: get("no_reg", "noreg", "no_registrasi", "reg", "registrasi"),
        visitDatetime: normalizeVisitDatetime(
          get("tanggal_kunjungan", "tgl_kunjungan", "visit_datetime", "visit_date")
        ),
        poli: get("poli", "unit", "unit_kerja", "ruangan", "ruang", "bangsal")
      }
    };
  }
  function parseKlaimRows(json, headers, pick) {
    const rows = Array.isArray(json) ? json : Array.isArray(json?.data) ? json.data : Array.isArray(json?.aaData) ? json.aaData : [];
    const out = [];
    for (const r of rows) {
      if (Array.isArray(r)) {
        const raw = r.map((c) => String(c ?? ""));
        const id = extractIdVisitFromCells(raw);
        if (!id) continue;
        const picked = pick(headers, raw.map(stripHtml));
        const info = {
          norm: picked.norm,
          nama: picked.nama,
          noReg: picked.noReg,
          user: picked.user,
          visitDatetime: picked.visitDatetime,
          poli: picked.poli
        };
        if (infoPresent2(info)) out.push({ idVisit: id, info });
      } else if (r && typeof r === "object") {
        const { id, info } = pickFromObject(r);
        if (id && infoPresent2(info)) out.push({ idVisit: id, info });
      }
    }
    return out;
  }
  async function fetchKlaimIdentity(needIds, deps) {
    const need = new Set(needIds.map((s) => String(s).trim()).filter(Boolean));
    const found = /* @__PURE__ */ new Map();
    if (need.size === 0) return [];
    const fetcher = deps.fetcher ?? fetch;
    const today = deps.now ?? /* @__PURE__ */ new Date();
    const windowDays = Math.max(1, deps.windowDays ?? 31);
    const maxWindows = Math.max(1, deps.maxWindows ?? 9);
    const delayMs = deps.delayMs ?? 300;
    const sleep = deps.sleep ?? ((ms) => new Promise((r) => setTimeout(r, ms)));
    const total = maxWindows * 2;
    let request = 0;
    let failStreak = 0;
    outer: for (let w = 0; w < maxWindows; w++) {
      const end = new Date(today.getTime() - w * windowDays * DAY_MS);
      const start2 = new Date(end.getTime() - (windowDays - 1) * DAY_MS);
      for (const jenis of ["n", "y"]) {
        if (found.size >= need.size) break outer;
        request++;
        try {
          const qs = buildKlaimDataQuery(start2, end, jenis).toString();
          const res = await fetcher(`${KLAIM_DATA_PATH}?${qs}`, {
            method: "GET",
            cache: "no-store",
            credentials: "same-origin",
            headers: { Accept: "application/json", "X-Requested-With": "XMLHttpRequest" }
          });
          if (!res || !res.ok) throw new Error("HTTP " + (res?.status ?? "?"));
          const json = await res.json();
          for (const row of parseKlaimRows(json, deps.headers, deps.pick)) {
            if (need.has(row.idVisit) && !found.has(row.idVisit)) found.set(row.idVisit, row);
          }
          failStreak = 0;
        } catch {
          failStreak++;
          if (failStreak >= 3) break outer;
        }
        deps.onProgress?.({ request, total, found: found.size, need: need.size });
        if (found.size < need.size) await sleep(delayMs);
      }
    }
    return [...found.values()];
  }

  // src/features/shared/whenIdle.ts
  function runWhenIdle(cb, timeoutMs = 8e3) {
    try {
      const ric = window.requestIdleCallback;
      if (typeof ric === "function") {
        ric.call(window, cb, { timeout: timeoutMs });
        return;
      }
    } catch {
    }
    window.setTimeout(cb, Math.min(timeoutMs, 1500));
  }

  // src/features/shared/usageLog.ts
  var KEY = "extUsageLog";
  var MAX_AGE_MS = 7 * 24 * 60 * 60 * 1e3;
  var MAX_ENTRIES2 = 2e3;
  async function logUsage(feature, event, ok, detail) {
    try {
      const { [KEY]: existing } = await chrome.storage.local.get(KEY);
      const now = Date.now();
      const entry = {
        ts: now,
        feature,
        event,
        ok,
        detail: detail instanceof Error ? `${detail.name}: ${detail.message}` : detail !== void 0 ? String(detail) : void 0,
        url: typeof location !== "undefined" ? location.href : void 0
      };
      const kept = (existing ?? []).filter((e) => now - e.ts < MAX_AGE_MS).concat(entry);
      const trimmed = kept.slice(-MAX_ENTRIES2);
      await chrome.storage.local.set({ [KEY]: trimmed });
    } catch {
    }
  }

  // src/features/mKlaimPreOp.ts
  var g = getMorbisGlobals();
  injectCSS(
    "ext-preop-styles",
    `@media print { .ext-preop-btn, .ext-preop-badge { display: none !important; } }
  .ext-preop-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    padding: 3px 8px;
    font-size: 11px;
    font-weight: 600;
    line-height: 1.4;
    border-radius: 6px;
    border: 1px solid #cbd5e1;
    background: #f8fafc;
    color: #475569;
    cursor: pointer;
    transition: all 0.15s ease;
    margin-left: 4px;
    vertical-align: middle;
    user-select: none;
    text-decoration: none !important;
  }
  .ext-preop-btn:hover {
    background: #f1f5f9;
    border-color: #94a3b8;
    color: #1e293b;
    transform: translateY(-1px);
  }
  .ext-preop-btn.active {
    background: #7c3aed !important;
    border-color: #6d28d9 !important;
    color: #ffffff !important;
    font-weight: 700;
    box-shadow: 0 2px 6px rgba(124, 58, 237, 0.35);
  }
  .ext-preop-btn.active:hover {
    background: #6d28d9 !important;
    border-color: #5b21b6 !important;
  }
  .ext-preop-btn:disabled {
    opacity: 0.65;
    cursor: wait;
    transform: none;
  }
  .ext-preop-btn.pending {
    border-style: dashed;
    animation: ext-preop-pulse 1s ease-in-out infinite;
  }
  @keyframes ext-preop-pulse {
    0%, 100% { opacity: 1; }
    50% { opacity: 0.55; }
  }
  .ext-preop-badge {
    display: inline-block;
    padding: 2px 6px;
    font-size: 10px;
    font-weight: 700;
    line-height: 1.2;
    border-radius: 4px;
    background: #ede9fe;
    color: #6b21a8;
    border: 1px solid #c4b5fd;
    margin-left: 6px;
    vertical-align: middle;
  }
`
  );
  var _observer = null;
  var _scanIntervalId = null;
  var _debounceTimer = null;
  var _centralMap = null;
  var _centralAt = 0;
  var CENTRAL_TTL_MS = 15e3;
  var _pendingToggle = /* @__PURE__ */ new Set();
  var _localUnmarkAt = {};
  var PENDING_FALLBACK_MS = 1e4;
  function effectiveMarked(idVisit, localMap, now = Date.now()) {
    const centralHas = _centralMap ? !!_centralMap[idVisit] : null;
    return resolvePreOpMarked(idVisit in localMap, centralHas, _localUnmarkAt[idVisit], now);
  }
  function paintPending(btn) {
    btn.disabled = true;
    if (!btn.classList.contains("pending")) btn.classList.add("pending");
    if (btn.textContent !== "\u23F3 Menyimpan\u2026") btn.textContent = "\u23F3 Menyimpan\u2026";
    const t = "Menyimpan ke server pusat\u2026";
    if (btn.title !== t) btn.title = t;
  }
  function collectVisibleIds() {
    const ids = [];
    for (const table of document.querySelectorAll("table")) {
      for (const row of table.querySelectorAll("tbody tr")) {
        if (row.classList.contains("dataTables_empty")) continue;
        const id = extractIdVisitFromRow(row);
        if (id) ids.push(id);
      }
    }
    return ids;
  }
  function refreshCentral() {
    const now = Date.now();
    if (now - _centralAt < CENTRAL_TTL_MS) return;
    _centralAt = now;
    try {
      if (document.hidden) return;
    } catch {
    }
    const ids = collectVisibleIds();
    if (!ids.length) return;
    void fetchPreOpBatch(ids).then((marks) => {
      if (marks === null) return;
      _centralMap = marks;
      try {
        const now22 = Date.now();
        for (const k of Object.keys(_localUnmarkAt)) {
          if (now22 - _localUnmarkAt[k] >= 6e4) delete _localUnmarkAt[k];
        }
      } catch {
      }
      const localMap = loadPreOpMap();
      const now2 = Date.now();
      const hasCentral = (id) => !!marks[id];
      for (const id of collectStaleCentralMarks(localMap, hasCentral, now2)) {
        if (_pendingToggle.has(id)) continue;
        if (forgetCentralMark(id)) delete localMap[id];
      }
      for (const table of document.querySelectorAll("table")) {
        for (const row of table.querySelectorAll("tbody tr")) {
          const id = extractIdVisitFromRow(row);
          if (!id || _pendingToggle.has(id)) continue;
          const marked = effectiveMarked(id, localMap, now2);
          if (row.getAttribute("data-ext-preop-marked") !== String(marked)) {
            if (marked && !localMap[id]) {
              setPreOp(id, extractPatientInfo(row), void 0, Date.now(), true);
            }
            updateRowVisual(row, id, marked, resolveBadgeCell(row, table));
          }
        }
      }
    });
  }
  function extractIdVisitFromRow(row) {
    const buttons = row.querySelectorAll(
      "button, a, [onclick], [data-id-visit], [data-id]"
    );
    for (const el of buttons) {
      const idAttr = el.dataset.idVisit || el.dataset.idvisit || el.dataset.id;
      if (idAttr && /^\d+$/.test(idAttr)) return idAttr;
      const oc = el.getAttribute("onclick") || "";
      const m = oc.match(/detail\(['"]?(\d+)['"]?\)/) || oc.match(/id_visit=(\d+)/);
      if (m) return m[1];
      const href = el.getAttribute("href") || "";
      const mHref = href.match(/id_visit=(\d+)/) || href.match(/detail\(['"]?(\d+)['"]?\)/);
      if (mHref) return mHref[1];
    }
    const anyLink = row.querySelector('a[href*="id_visit="]');
    if (anyLink) {
      const m = anyLink.href.match(/id_visit=(\d+)/);
      if (m) return m[1];
    }
    const idx = patientFieldIndexFromHeaders(headersOfRow(row));
    if (idx.idVisit !== void 0 && idx.idVisit < row.cells.length) {
      const t = row.cells[idx.idVisit].textContent?.trim() || "";
      const m = t.match(/(\d{4,})/);
      if (m) return m[1];
    }
    return null;
  }
  var HEADER_FIELD_PATTERNS = [
    { field: "idVisit", re: /id[_ ]?visit|no\.?\s*kunjungan/i },
    {
      field: "noReg",
      re: /(?:no\.?\s*)?registrasi\b|no\.?\s*reg\b|no\.?\s*daftar|no\.?\s*transaksi/i
    },
    { field: "norm", re: /no\.?\s*rm\b|\bnorm\b|no\.?\s*rekam\s*medis|\bmedrec\b|\bmr\b/i },
    { field: "nama", re: /nama(\s*pasien)?/i },
    { field: "visitDatetime", re: /tanggal\s*kunjungan|waktu\s*kunjungan/i },
    { field: "tanggalKeluar", re: /tanggal\s*keluar|waktu\s*keluar/i },
    { field: "jenisKunjungan", re: /jenis\s*kunjungan/i },
    { field: "poli", re: /\bunit\b|\bpoli\b/i }
  ];
  function patientFieldIndexFromHeaders(headers) {
    const out = {};
    const used = /* @__PURE__ */ new Set();
    for (const { field, re } of HEADER_FIELD_PATTERNS) {
      for (let i = 0; i < headers.length; i++) {
        if (!used.has(i) && re.test((headers[i] || "").trim())) {
          out[field] = i;
          used.add(i);
          break;
        }
      }
    }
    return out;
  }
  function headersOfRow(row) {
    const table = row.closest("table");
    if (!table) return [];
    return Array.from(table.querySelectorAll("thead th")).map(
      (th) => th.textContent?.trim() ?? ""
    );
  }
  function cellTextEmpty(t) {
    return t === "" || t === "-" || t === "\u2014";
  }
  function pickPatientInfo(headers, cells) {
    const idx = patientFieldIndexFromHeaders(headers);
    const pick = (i) => {
      if (i === void 0 || i < 0 || i >= cells.length) return void 0;
      const t = (cells[i] ?? "").trim();
      return cellTextEmpty(t) ? void 0 : t;
    };
    const rawVisit = pick(idx.visitDatetime);
    const rawKeluar = pick(idx.tanggalKeluar);
    return {
      norm: pick(idx.norm),
      nama: pick(idx.nama),
      noReg: pick(idx.noReg),
      visitDatetime: rawVisit ? normalizeVisitDatetime(rawVisit) : void 0,
      poli: pick(idx.poli),
      jenisKunjungan: pick(idx.jenisKunjungan),
      tanggalKeluar: rawKeluar ? normalizeVisitDatetime(rawKeluar) : void 0
    };
  }
  function guessPatientInfo(cells) {
    let norm;
    let nama;
    let noReg;
    cells.forEach((raw) => {
      const t = (raw ?? "").trim();
      if (!norm && /^\d{6,10}$/.test(t)) {
        norm = t;
      }
      if (!noReg && /^(REG|RJ|RI|IGD)/i.test(t)) {
        noReg = t;
      }
      if (!nama && /^[A-Z\s.,']{3,}$/i.test(t) && !/^(RAWAT|JALAN|INAP|BPJS|UMUM|SELESAI|BELUM|VERIF)/i.test(t)) {
        nama = t;
      }
    });
    return { norm, nama, noReg };
  }
  function extractPatientInfo(row) {
    const cells = Array.from(row.querySelectorAll("td")).map((td) => td.textContent?.trim() ?? "");
    const byHeader = pickPatientInfo(headersOfRow(row), cells);
    if (byHeader.norm !== void 0 || byHeader.nama !== void 0 || byHeader.noReg !== void 0 || byHeader.visitDatetime !== void 0 || byHeader.poli !== void 0 || byHeader.jenisKunjungan !== void 0 || byHeader.tanggalKeluar !== void 0) {
      return byHeader;
    }
    return guessPatientInfo(cells);
  }
  function statusRevisiIndexFromHeaders(headers) {
    for (let i = 0; i < headers.length; i++) {
      if (/status\s*revisi/i.test((headers[i] || "").trim())) return i;
    }
    return -1;
  }
  function resolveBadgeCell(row, table) {
    const headers = Array.from(table.querySelectorAll("thead th")).map(
      (th) => th.textContent?.trim() ?? ""
    );
    const idx = statusRevisiIndexFromHeaders(headers);
    if (idx >= 0 && idx < row.cells.length) return row.cells[idx];
    for (const td of Array.from(row.cells)) {
      if (/revisi/i.test(td.textContent || "")) return td;
    }
    return null;
  }
  function badgeCellFor(row) {
    const table = row.closest("table");
    return table ? resolveBadgeCell(row, table) : null;
  }
  function updateRowVisual(row, idVisit, marked, badgeCell) {
    row.setAttribute("data-ext-preop-marked", marked ? "true" : "false");
    const btn = row.querySelector(`button[data-ext-preop-btn="${idVisit}"]`);
    if (btn) {
      btn.disabled = false;
      btn.classList.remove("pending");
      if (marked) {
        if (!btn.classList.contains("active")) btn.classList.add("active");
        if (btn.textContent !== "\u2713 Pre-op") btn.textContent = "\u2713 Pre-op";
        const t = "Ditandai sebagai Pre-op (klik untuk batalkan)";
        if (btn.title !== t) btn.title = t;
      } else {
        if (btn.classList.contains("active")) btn.classList.remove("active");
        if (btn.textContent !== "Pre-op") btn.textContent = "Pre-op";
        const t = "Tandai pasien sebagai Pre-op (tersimpan 1 bulan)";
        if (btn.title !== t) btn.title = t;
      }
    }
    let badge = row.querySelector(".ext-preop-badge");
    if (marked && badgeCell) {
      if (!badge) {
        badge = document.createElement("span");
        badge.className = "ext-preop-badge";
        badge.textContent = "PRE-OP";
      }
      if (badge.parentElement !== badgeCell) badgeCell.appendChild(badge);
    } else if (badge) {
      badge.remove();
    }
  }
  var _scanning = false;
  var _booted = false;
  function scanAndInjectPreOpButtons() {
    try {
      if (document.hidden || _scanning) return;
    } catch {
    }
    _scanning = true;
    try {
      scanInner();
    } finally {
      _scanning = false;
    }
  }
  function scanInner() {
    const tables = document.querySelectorAll("table");
    if (tables.length === 0) return;
    const preOpMap = loadPreOpMap();
    const now = Date.now();
    tables.forEach((table) => {
      const rows = table.querySelectorAll("tbody tr");
      rows.forEach((row) => {
        if (row.classList.contains("dataTables_empty")) return;
        const idVisit = extractIdVisitFromRow(row);
        if (!idVisit) return;
        const btn = ensurePreOpButton(row, idVisit);
        if (!btn) return;
        if (_pendingToggle.has(idVisit)) {
          paintPending(btn);
          return;
        }
        const isMarked = effectiveMarked(idVisit, preOpMap, now);
        const done = row.getAttribute("data-ext-preop-marked") === String(isMarked);
        if (done) return;
        updateRowVisual(row, idVisit, isMarked, resolveBadgeCell(row, table));
      });
    });
  }
  function ensurePreOpButton(row, idVisit) {
    let actionCell = Array.from(row.querySelectorAll("td")).find((td) => {
      return td.querySelector('button, a, [onclick*="detail"]') !== null;
    });
    if (!actionCell) {
      actionCell = row.cells[row.cells.length - 1];
    }
    if (!actionCell) return null;
    let btn = row.querySelector("button.ext-preop-btn");
    if (btn) {
      if (btn.getAttribute("data-ext-preop-btn") !== idVisit)
        btn.setAttribute("data-ext-preop-btn", idVisit);
      return btn;
    }
    btn = document.createElement("button");
    btn.type = "button";
    btn.className = "ext-preop-btn";
    btn.setAttribute("data-ext-preop-btn", idVisit);
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      const liveId = btn.getAttribute("data-ext-preop-btn") || "";
      if (!liveId) return;
      if (_pendingToggle.has(liveId) || btn.disabled) return;
      const liveRow = btn.closest("tr") ?? row;
      const info = extractPatientInfo(liveRow);
      const nextState = !effectiveMarked(liveId, loadPreOpMap());
      if (nextState) setPreOp(liveId, info);
      else removePreOp(liveId);
      if (nextState) delete _localUnmarkAt[liveId];
      else _localUnmarkAt[liveId] = Date.now();
      updateRowVisual(liveRow, liveId, nextState, badgeCellFor(liveRow));
      _pendingToggle.add(liveId);
      paintPending(btn);
      const settle = () => {
        _pendingToggle.delete(liveId);
        try {
          updateRowVisual(
            liveRow,
            liveId,
            effectiveMarked(liveId, loadPreOpMap()),
            badgeCellFor(liveRow)
          );
        } catch {
        }
      };
      try {
        void Promise.resolve(
          togglePreOpCentral(liveId, nextState, {
            norm: info.norm,
            nama: info.nama,
            noReg: info.noReg,
            user: readPetugas(),
            visitDatetime: info.visitDatetime,
            poli: info.poli
          })
        ).then(settle, settle);
      } catch {
        settle();
      }
      window.setTimeout(() => {
        if (_pendingToggle.has(liveId)) settle();
      }, PENDING_FALLBACK_MS);
      void logUsage("mKlaimPreOp", nextState ? "mark_preop" : "unmark_preop", true, {
        idVisit: liveId,
        norm: info.norm,
        nama: info.nama
      });
    });
    actionCell.appendChild(btn);
    return btn;
  }
  function debouncedScan() {
    if (_debounceTimer !== null) clearTimeout(_debounceTimer);
    _debounceTimer = window.setTimeout(() => {
      if (!_booted) return;
      scanAndInjectPreOpButtons();
    }, 100);
  }
  function showSyncToast(msg, ms = 5e3) {
    try {
      let t = document.getElementById("ext-preop-sync-toast");
      if (!t) {
        t = document.createElement("div");
        t.id = "ext-preop-sync-toast";
        t.style.cssText = "position:fixed;top:20px;right:20px;z-index:2147483647;padding:14px 18px;border-radius:8px;background:#e8f0fd;color:#175cd3;border-left:5px solid #175cd3;font-weight:600;font-size:15px;line-height:1.5;box-shadow:0 4px 16px rgba(0,0,0,.15);font-family:'Roboto','Segoe UI',system-ui,sans-serif;max-width:420px;";
        document.body.appendChild(t);
      }
      t.textContent = msg;
      window.clearTimeout(t._t);
      t._t = window.setTimeout(() => t?.remove(), ms);
    } catch {
    }
  }
  function gatherVisibleSyncRows() {
    const out = [];
    const seen = /* @__PURE__ */ new Set();
    for (const table of document.querySelectorAll("table")) {
      for (const row of table.querySelectorAll("tbody tr")) {
        if (row.classList.contains("dataTables_empty")) continue;
        const id = extractIdVisitFromRow(row);
        if (!id || seen.has(id) || _pendingToggle.has(id)) continue;
        seen.add(id);
        out.push({ idVisit: id, info: extractPatientInfo(row) });
      }
    }
    return out;
  }
  var _syncRunning = false;
  function localBackfillStore() {
    try {
      if (typeof window !== "undefined" && window.localStorage) return window.localStorage;
    } catch {
    }
    return null;
  }
  function readMigratedIds() {
    try {
      return loadMigratedIds(localBackfillStore());
    } catch {
      return [];
    }
  }
  function writeMigratedIds(ids) {
    try {
      const store2 = localBackfillStore();
      saveMigratedIds(store2, [...loadMigratedIds(store2), ...ids]);
    } catch {
    }
  }
  function pendingSyncCount() {
    try {
      const pre = countPreOpPending(loadPreOpMap(), readMigratedIds());
      let tel = 0;
      try {
        tel = countTelaahPending(loadTelaahMap(), loadTelaahMigratedIds());
      } catch {
      }
      return pre + tel;
    } catch {
      return 0;
    }
  }
  function updateSyncBadge() {
    try {
      const btn = document.getElementById("ext-preop-sync-btn");
      const label = btn?.querySelector("[data-sync-label]");
      if (!btn || !label) return;
      const n = pendingSyncCount();
      const text = n > 0 ? `Sinkron (${n})` : "Sinkron";
      if (label.textContent !== text) label.textContent = text;
      btn.title = n > 0 ? `Sinkron Casemix sekarang: ${n} tanda belum terkirim ke pusat (+ ambil tanda PC lain)` : "Sinkron Casemix sekarang: kirim tanda PC ini ke pusat + ambil tanda PC lain";
    } catch {
    }
  }
  async function resolveKlaimIdentities(ids, silent = false) {
    if (!silent) showSyncToast(`Mencari identitas ${ids.length} pasien dari data M-KLAIM\u2026`, 12e4);
    const headers = Array.from(document.querySelectorAll("#data-table thead th")).filter((th) => th.getAttribute("data-ext-bv-header") !== "1").map((th) => th.textContent?.trim() ?? "");
    const rows = await fetchKlaimIdentity(ids, {
      headers,
      pick: pickPatientInfo,
      onProgress: silent ? void 0 : (p) => showSyncToast(
        `Mencari identitas pasien\u2026 ${p.found}/${p.need} ditemukan (permintaan ${p.request}/${p.total})`,
        12e4
      )
    });
    let user;
    try {
      user = readPetugas();
    } catch {
    }
    if (!user) return rows;
    return rows.map((r) => ({ ...r, info: { ...r.info, user } }));
  }
  async function syncPreOpNow() {
    if (_syncRunning) return;
    _syncRunning = true;
    const awaiting = pendingSyncCount();
    showSyncToast(
      awaiting > 0 ? `Menyinkronkan Casemix dengan pusat\u2026 (${awaiting} menunggu kirim)` : "Menyinkronkan Casemix dengan pusat\u2026"
    );
    try {
      const user = (() => {
        try {
          return readPetugas();
        } catch {
          return void 0;
        }
      })();
      const counts = await syncCasemixNow(gatherVisibleSyncRows(), {
        loadLocal: () => loadPreOpMap(),
        readUnmarks: () => ({ ..._localUnmarkAt }),
        readMigrated: readMigratedIds,
        markMigrated: writeMigratedIds,
        postToggle: async (id, marked, info) => {
          try {
            const res = await requestCentral("/api/casemix/pre-op/toggle", {
              method: "POST",
              headers: { "Content-Type": "application/json", Accept: "application/json" },
              body: JSON.stringify({
                id_visit: id,
                marked,
                norm: info?.norm ?? null,
                nama: info?.nama ?? null,
                no_reg: info?.noReg ?? null,
                visit_datetime: info?.visitDatetime ?? null,
                poli: info?.poli ?? null,
                user: user ?? null
              }),
              credentials: "omit"
            });
            return !!res && res.ok;
          } catch {
            return false;
          }
        },
        fetchMarks: async (ids) => {
          const marks = await fetchPreOpBatch(ids);
          return marks === null ? { ok: false, marks: {} } : { ok: true, marks };
        },
        fetchRecent: async () => {
          const marks = await fetchPreOpRecent(30);
          return marks === null ? { ok: false, marks: {} } : { ok: true, marks };
        },
        saveMark: (id) => {
          try {
            setPreOp(id, {}, void 0, Date.now(), true);
          } catch {
          }
        },
        // Rekonsiliasi unmark lintas-PC (langkah 4 sinkron): lupakan entry
        // fromCentral yang sudah tak ada di pusat — tanpa antre unmark.
        forgetMark: (id) => {
          try {
            forgetCentralMark(id);
          } catch {
          }
        },
        // Tabel hanya merender halaman aktif (DataTables, 10 baris/halaman) →
        // identitas id lain diambil dari endpoint data M-KLAIM yang sama.
        resolveIdentity: async (ids) => resolveKlaimIdentities(ids)
      });
      try {
        scanAndInjectPreOpButtons();
      } catch {
      }
      let telaahSummary = "";
      try {
        const t = await runTelaahSync({
          rows: gatherVisibleSyncRows(),
          resolveIdentity: (ids) => resolveKlaimIdentities(ids),
          readUnmarks: readTelaahUnmarks,
          getUser: () => {
            try {
              return readPetugas();
            } catch {
              return void 0;
            }
          }
        });
        counts.offline = counts.offline || t.offline;
        const tp = [];
        if (t.pushed > 0) tp.push(`${t.pushed} terkirim`);
        if (t.enriched > 0) tp.push(`${t.enriched} dilengkapi`);
        if (t.pulled > 0) tp.push(`${t.pulled} baru dari pusat`);
        if (tp.length > 0) telaahSummary = ` Telaah: ${tp.join(", ")}.`;
        try {
          document.dispatchEvent(new CustomEvent("ext:telaah-synced"));
        } catch {
        }
      } catch {
      }
      const parts = [];
      if (counts.pushed > 0) parts.push(`${counts.pushed} terkirim`);
      if (counts.enriched > 0) parts.push(`${counts.enriched} dilengkapi`);
      if (counts.pulled > 0) parts.push(`${counts.pulled} baru dari pusat`);
      const rest = pendingSyncCount();
      let msg = parts.length > 0 ? `Sinkron selesai: ${parts.join(", ")}.${telaahSummary}` : `Sinkron selesai: tidak ada perubahan.${telaahSummary}`;
      if (counts.offline && rest > 0) {
        msg += ` (${rest} masih menunggu \u2014 server tak terjangkau, coba lagi nanti)`;
      } else if (counts.offline) {
        msg += " (sebagian gagal \u2014 server tak terjangkau, coba lagi nanti)";
      }
      showSyncToast(msg, 7e3);
      updateSyncBadge();
      void logUsage("mKlaimPreOp", "sync_manual", !counts.offline, { ...counts });
    } finally {
      _syncRunning = false;
    }
  }
  function injectSyncButton() {
    if (document.getElementById("ext-preop-sync-btn")) return;
    const anchor = document.getElementById("ext-laporan-klaim-btn") ?? Array.from(
      document.querySelectorAll('button, input[type="button"], input[type="submit"]')
    ).find((b) => {
      const t = (b.value || b.textContent || "").trim().toLowerCase();
      return /^(cari|tampil|tampilkan|filter)$/.test(t);
    });
    const refBtn = anchor ?? document.querySelector('button[onclick*="loadTableExcel"]');
    const btn = document.createElement("button");
    btn.id = "ext-preop-sync-btn";
    btn.type = "button";
    btn.className = refBtn?.className || "btn btn-info";
    const refStyle = refBtn?.getAttribute("style");
    if (refStyle) btn.setAttribute("style", refStyle);
    btn.style.display = "inline-block";
    btn.style.marginLeft = "8px";
    const icon = refBtn?.querySelector("i");
    if (icon) {
      btn.appendChild(icon.cloneNode(true));
      btn.appendChild(document.createTextNode(" "));
    }
    const labelSpan = document.createElement("span");
    labelSpan.setAttribute("data-sync-label", "1");
    labelSpan.textContent = "Sinkron";
    btn.appendChild(labelSpan);
    btn.title = "Sinkron Casemix sekarang: kirim tanda PC ini ke pusat + ambil tanda PC lain";
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      void syncPreOpNow().catch((err) => {
        window.console.warn("[mKlaimPreOp] sinkron manual gagal:", err);
      });
    });
    if (anchor?.parentNode) {
      anchor.parentNode.insertBefore(btn, anchor.nextSibling);
    } else {
      const table = document.querySelector("table");
      table?.parentNode?.insertBefore(btn, table);
    }
    updateSyncBadge();
  }
  function initPreOpMarker() {
    if (window.location.pathname.includes("/detail")) return;
    if (_observer) _observer.disconnect();
    _observer = new MutationObserver(() => {
      debouncedScan();
    });
    _observer.observe(document.body, { childList: true, subtree: true });
    runWhenIdle(() => {
      _booted = true;
      scanAndInjectPreOpButtons();
      refreshCentral();
      initCasemixBackfill((ids) => resolveKlaimIdentities(ids, true));
      injectSyncButton();
      if (_scanIntervalId !== null) clearInterval(_scanIntervalId);
      _scanIntervalId = window.setInterval(() => {
        if (document.hidden) return;
        scanAndInjectPreOpButtons();
        refreshCentral();
        injectSyncButton();
        updateSyncBadge();
      }, 3e3);
    });
    window.addEventListener("pagehide", (event) => {
      if (event.persisted) return;
      try {
        _observer?.disconnect();
        if (_scanIntervalId !== null) {
          window.clearInterval(_scanIntervalId);
          _scanIntervalId = null;
        }
      } catch {
      }
    });
  }
  if (typeof g.featureModules !== "undefined") {
    g.featureModules.preOpMarker = {
      id: "preOpMarker",
      name: "Pre-op Marker (M-KLAIM)",
      description: "Tandai pasien Pre-op pada kolom aksi tabel M-KLAIM (tersimpan 1 bulan)",
      match: {
        oneOf: [
          { pathname: "/v2/m-klaim" },
          { pathname: "/v2/m-klaim/" },
          { pathname: "/v2/m-klaim/index" }
        ],
        exclude: [{ prefix: "/v2/m-klaim/detail" }]
      },
      run: initPreOpMarker
    };
  }
  whenFeatureEnabled("mKlaimMarks", () => {
    if ((window.location?.pathname ?? "").startsWith("/v2/m-klaim") && !(window.location?.pathname ?? "").includes("/detail")) {
      const w = window;
      if (w.__extMkPreOpStarted) return;
      w.__extMkPreOpStarted = true;
      if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", initPreOpMarker);
      } else {
        initPreOpMarker();
      }
    }
  });

  // src/features/shared/mKlaimMarkBar.ts
  var MARK_DEFS = [
    {
      key: "labor",
      label: "Labor",
      badge: "LABOR",
      button: 'button.ext-mk-btn[data-ext-mk="labor"]',
      stateAttr: "data-ext-mk-marked",
      configKey: "mKlaimMarks"
    },
    {
      key: "radiologi",
      label: "Radiologi",
      badge: "RADIOLOGI",
      button: 'button.ext-mk-btn[data-ext-mk="radiologi"]',
      stateAttr: "data-ext-mk-marked",
      configKey: "mKlaimMarks"
    },
    {
      key: "batal-berobat",
      label: "Batal Berobat",
      badge: "BATAL BEROBAT",
      button: 'button.ext-mk-btn[data-ext-mk="batal-berobat"]',
      stateAttr: "data-ext-mk-marked",
      configKey: "mKlaimMarks"
    },
    {
      key: "readmisi",
      label: "Readmisi",
      badge: "READMISI",
      button: 'button.ext-mk-btn[data-ext-mk="readmisi"]',
      stateAttr: "data-ext-mk-marked",
      configKey: "mKlaimMarks"
    },
    {
      key: "pulang-sendiri",
      label: "Pulang Sendiri",
      badge: "PULANG SENDIRI",
      button: 'button.ext-mk-btn[data-ext-mk="pulang-sendiri"]',
      stateAttr: "data-ext-mk-marked",
      configKey: "mKlaimMarks"
    },
    {
      key: "anamnesa",
      label: "Anamnesa",
      badge: "ANAMNESA",
      button: 'button.ext-mk-btn[data-ext-mk="anamnesa"]',
      stateAttr: "data-ext-mk-marked",
      configKey: "mKlaimMarks"
    },
    {
      key: "billing",
      label: "Billing",
      badge: "BILLING",
      button: 'button.ext-mk-btn[data-ext-mk="billing"]',
      stateAttr: "data-ext-mk-marked",
      configKey: "mKlaimMarks"
    },
    {
      key: "pre-op",
      label: "Pre-op",
      badge: "PRE-OP",
      button: "button.ext-preop-btn",
      stateAttr: "data-ext-preop-marked",
      configKey: "mKlaimMarks"
    },
    {
      key: "telaah",
      label: "Telaah",
      badge: "TELAAH",
      button: "button.ext-telaah-btn",
      stateAttr: "data-ext-telaah-marked",
      configKey: "mKlaimMarks"
    },
    {
      key: "partial",
      label: "Partial",
      badge: "PARTIAL",
      button: "button.ext-partial-btn",
      stateAttr: "data-ext-partial-marked",
      configKey: "mKlaimMarks"
    }
  ];
  function activeMarkDefs(enabledKeys) {
    return MARK_DEFS.filter((d) => enabledKeys.has(d.configKey));
  }
  var CSS = `
@media print { .ext-mark-trigger, .ext-chips-wrap, #ext-shared-popover { display:none !important; } }
/* Tombol & badge lama disembunyikan di list \u2014 logikanya tetap jalan. */
table tbody tr .ext-mk-btn:not(.ext-mk-large),
table tbody tr .ext-preop-btn:not(.ext-preop-large),
table tbody tr .ext-telaah-btn:not(.ext-telaah-large),
table tbody tr .ext-partial-btn:not(.ext-partial-large),
.ext-mk-badge, .ext-preop-badge, .ext-telaah-badge, .ext-partial-badge {
  display:none !important;
}
.ext-mark-trigger {
  display:inline-flex;align-items:center;justify-content:center;gap:4px;
  height:26px;margin-left:4px;padding:0 8px;
  font-size:11px;font-weight:600;color:#334155;background:#f8fafc;
  border:1px solid #cbd5e1;border-radius:4px;cursor:pointer;vertical-align:middle;
  white-space:nowrap;
}
.ext-mark-trigger:hover { background:#e2e8f0; }
.ext-mark-trigger.has-count { background:#eff6ff;color:#1d4ed8;border-color:#93c5fd; }
.ext-mark-trigger.has-count:hover { background:#dbeafe; }
.ext-chips-wrap {
  display:flex;flex-wrap:wrap;gap:3px;margin-top:4px;max-width:125px;
  contain:layout style;
}
.ext-chip {
  font-size:9px;font-weight:700;padding:1px 4px;border-radius:3px;
  letter-spacing:.1px;line-height:1.25;white-space:nowrap;
}
.ext-chip[data-type="labor"]         { background:#e0f2fe;color:#0369a1;border:1px solid #bae6fd; }
.ext-chip[data-type="radiologi"]     { background:#fef3c7;color:#b45309;border:1px solid #fde68a; }
.ext-chip[data-type="batal-berobat"] { background:#fee2e2;color:#b91c1c;border:1px solid #fecaca; }
.ext-chip[data-type="readmisi"]       { background:#ffedd5;color:#c2410c;border:1px solid #fed7aa; }
.ext-chip[data-type="pulang-sendiri"] { background:#ccfbf1;color:#0f766e;border:1px solid #99f6e4; }
.ext-chip[data-type="anamnesa"]       { background:#e0e7ff;color:#4338ca;border:1px solid #c7d2fe; }
.ext-chip[data-type="billing"]        { background:#fce7f3;color:#be185d;border:1px solid #fbcfe8; }
.ext-chip.hint { border-style:dashed !important; opacity:.8; }
/* Status antrean kirim: belum terkirim = putus-putus, ditolak = merah. */
.ext-chip[data-outbox="pending"] { border-style:dashed; opacity:.9; }
.ext-chip[data-outbox="failed"] { background:#fee2e2 !important;color:#b91c1c !important;border-color:#dc2626 !important;cursor:pointer; }
.ext-pop-hint { margin-left:auto; font-size:10px; font-style:italic; color:#94a3b8; }
.ext-chip[data-type="pre-op"]        { background:#f3e8ff;color:#7e22ce;border:1px solid #e9d5ff; }
.ext-chip[data-type="telaah"]        { background:#dcfce7;color:#15803d;border:1px solid #bbf7d0; }
.ext-chip[data-type="partial"]       { background:#f1f5f9;color:#334155;border:1px solid #cbd5e1; }
tr.ext-has-marks > td:first-child { box-shadow:inset 3px 0 0 #64748b; }
#ext-shared-popover {
  position:fixed;z-index:99999;width:175px;background:#fff;
  border:1px solid #cbd5e1;border-radius:6px;box-shadow:0 8px 20px rgba(15,23,42,.15);
  padding:6px;display:none;font-family:system-ui,-apple-system,sans-serif;
}
#ext-shared-popover.open { display:block; }
.ext-pop-item {
  display:flex;align-items:center;gap:8px;padding:5px 7px;font-size:12px;
  color:#1e293b;border-radius:4px;cursor:pointer;user-select:none;
}
.ext-pop-item:hover { background:#f1f5f9; }
.ext-pop-dot { width:8px;height:8px;border-radius:50%;flex-shrink:0; }
.ext-pop-dot[data-type="labor"]         { background:#0284c7; }
.ext-pop-dot[data-type="radiologi"]     { background:#d97706; }
.ext-pop-dot[data-type="batal-berobat"] { background:#dc2626; }
.ext-pop-dot[data-type="readmisi"]       { background:#ea580c; }
.ext-pop-dot[data-type="pulang-sendiri"] { background:#0d9488; }
.ext-pop-dot[data-type="anamnesa"]       { background:#4f46e5; }
.ext-pop-dot[data-type="billing"]        { background:#db2777; }
.ext-pop-dot[data-type="pre-op"]        { background:#7c3aed; }
.ext-pop-dot[data-type="telaah"]        { background:#16a34a; }
.ext-pop-dot[data-type="partial"]       { background:#64748b; }
`;
  function hasLegacyMarkButton(row, defs = MARK_DEFS) {
    return !!row.querySelector(defs.map((d) => d.button).join(","));
  }
  function triggerLabel(count) {
    return count > 0 ? `Mark (${count})` : "+ Mark";
  }
  function marksSignature(marks) {
    return marks.slice().sort().join("|");
  }
  function readRowMarks(row, defs = MARK_DEFS) {
    const out = [];
    for (const def of defs) {
      const btn = row.querySelector(def.button);
      if (!btn) continue;
      const attr = btn.getAttribute(def.stateAttr);
      if (attr === "true" || btn.classList.contains("active")) out.push(def.key);
    }
    return out;
  }
  function readRowOutbox(row, defs = MARK_DEFS) {
    const out = {};
    for (const def of defs) {
      const btn = row.querySelector(def.button);
      const state = btn?.getAttribute("data-ext-outbox");
      if (state) out[def.key] = state;
    }
    return out;
  }
  function readRowHints(row, defs = MARK_DEFS) {
    const out = [];
    for (const def of defs) {
      const btn = row.querySelector(def.button);
      if (btn && btn.getAttribute("data-ext-mk-hint") === "true") out.push(def.key);
    }
    return out;
  }
  function syncPopoverHintTags(popover, hintKeys, checkedKeys) {
    popover.querySelectorAll("[data-ext-pop]").forEach((label) => {
      const key2 = label.getAttribute("data-ext-pop") ?? "";
      let tag = label.querySelector(".ext-pop-hint");
      if (hintKeys.has(key2) && !checkedKeys.has(key2)) {
        if (!tag) {
          tag = document.createElement("span");
          tag.className = "ext-pop-hint";
          tag.textContent = "terdeteksi";
          label.appendChild(tag);
        }
      } else {
        tag?.remove();
      }
    });
  }
  function detailTriggerLabel(count) {
    return count > 0 ? `TANDAI (${count})` : "TANDAI";
  }
  var started = false;
  function startMarkBar(enabledKeys) {
    if (started) return;
    const defs = activeMarkDefs(enabledKeys);
    if (!defs.length) return;
    started = true;
    injectCSS("ext-mark-bar-styles", CSS);
    try {
      chrome.storage.onChanged.addListener((changes, area) => {
        if (area === "local" && changes.extensionConfig) {
          window.setTimeout(() => window.location.reload(), 300);
        }
      });
    } catch {
    }
    const popover = document.createElement("div");
    popover.id = "ext-shared-popover";
    popover.innerHTML = defs.map(
      (d) => `<label class="ext-pop-item" data-ext-pop="${d.key}"><input type="checkbox" value="${d.key}"><span class="ext-pop-dot" data-type="${d.key}"></span><span>${d.label}</span></label>`
    ).join("");
    document.body.appendChild(popover);
    const cache = /* @__PURE__ */ new WeakMap();
    let activeRow = null;
    let frame = 0;
    function rowId(row) {
      const btn = row.querySelector(defs.map((d) => d.button).join(","));
      if (!btn) {
        row.removeAttribute("data-ext-mark-row-id");
        return "";
      }
      const attrs = [
        btn.getAttribute("data-ext-mk-id"),
        btn.getAttribute("data-ext-preop-btn"),
        btn.getAttribute("data-ext-telaah-btn"),
        btn.getAttribute("data-ext-partial-btn")
      ];
      const id = attrs.find((x) => !!x) || "";
      if (id && row.getAttribute("data-ext-mark-row-id") !== id)
        row.setAttribute("data-ext-mark-row-id", id);
      else if (!id) row.removeAttribute("data-ext-mark-row-id");
      return id;
    }
    function updateTriggerBadge(row, count) {
      const btn = row.querySelector(".ext-mark-trigger");
      if (!btn) return;
      const text = triggerLabel(count);
      if (btn.textContent !== text) btn.textContent = text;
      btn.classList.toggle("has-count", count > 0);
    }
    function paint(row, marks, outbox = {}) {
      updateTriggerBadge(row, marks.length);
      const cell = badgeCellFor(row);
      if (!cell) return;
      let wrap = row.querySelector(".ext-chips-wrap");
      if (!wrap) {
        wrap = document.createElement("div");
        wrap.className = "ext-chips-wrap";
        cell.appendChild(wrap);
      }
      const hints = readRowHints(row, defs).filter((key2) => !marks.includes(key2));
      const chip = (key2, hint) => {
        const def = defs.find((d) => d.key === key2);
        if (!def) return "";
        const state = outbox[key2];
        const attrs = `data-type="${def.key}"` + (state ? ` data-outbox="${state}"` : "");
        if (hint) {
          return `<span class="ext-chip hint" ${attrs} title="Terdeteksi otomatis \u2014 buka + Mark untuk menandai">${def.badge}?</span>`;
        }
        const title = state === "failed" ? "Gagal terkirim ke pusat \u2014 klik untuk coba ulang" : state === "pending" ? "Menunggu terkirim ke pusat (otomatis, tahan offline)" : "";
        const titleAttr = title ? ` title="${title}"` : "";
        return `<span class="ext-chip" ${attrs}${titleAttr}>${def.badge}</span>`;
      };
      const html = marks.map((key2) => chip(key2, false)).join("") + hints.map((key2) => chip(key2, true)).join("");
      if (wrap.innerHTML !== html) wrap.innerHTML = html;
      row.classList.toggle("ext-has-marks", marks.length > 0);
    }
    function needsRepaint(row, marks) {
      const trigger = row.querySelector(".ext-mark-trigger");
      if (!trigger) return true;
      if (trigger.textContent !== triggerLabel(marks.length)) return true;
      if (marks.length > 0 && !row.querySelector(".ext-chips-wrap")) return true;
      return false;
    }
    function scan() {
      if (document.hidden) return;
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        for (const row of document.querySelectorAll("table tbody tr")) {
          if (row.classList.contains("dataTables_empty")) continue;
          if (!hasLegacyMarkButton(row, defs)) continue;
          const id = rowId(row);
          if (!id) continue;
          const marks = readRowMarks(row, defs);
          const outbox = readRowOutbox(row, defs);
          const created = ensureTrigger(row, id);
          const sig = id + "|" + marksSignature(marks) + ";h:" + marksSignature(readRowHints(row, defs)) + ";o:" + Object.keys(outbox).sort().map((k) => k + "=" + outbox[k]).join(",");
          if (!created && !needsRepaint(row, marks) && cache.get(row) === sig) continue;
          cache.set(row, sig);
          paint(row, marks, outbox);
        }
      });
    }
    function ensureTrigger(row, id) {
      const cell = row.cells[row.cells.length - 1];
      if (!cell) return false;
      const existing = cell.querySelector(".ext-mark-trigger");
      if (existing) {
        if (existing.getAttribute("data-ext-mark-trigger") !== id)
          existing.setAttribute("data-ext-mark-trigger", id);
        return false;
      }
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "ext-mark-trigger";
      btn.textContent = "+ Mark";
      btn.setAttribute("data-ext-mark-trigger", id);
      cell.appendChild(btn);
      return true;
    }
    function openPopover(row, trigger) {
      activeRow = row;
      const marks = readRowMarks(row, defs);
      popover.querySelectorAll('input[type="checkbox"]').forEach((cb) => {
        cb.checked = marks.includes(cb.value);
      });
      syncPopoverHintTags(popover, new Set(readRowHints(row, defs)), new Set(marks));
      popover.classList.add("open");
      const rect = trigger.getBoundingClientRect();
      const width = popover.offsetWidth;
      const height = popover.offsetHeight;
      const left = Math.max(8, Math.min(rect.right - width, window.innerWidth - width - 8));
      const top = window.innerHeight - rect.bottom < height + 10 ? Math.max(8, rect.top - height - 4) : rect.bottom + 4;
      popover.style.left = `${left}px`;
      popover.style.top = `${top}px`;
    }
    popover.addEventListener("change", (e) => {
      const cb = e.target;
      if (!cb.matches('input[type="checkbox"]') || !activeRow) return;
      const def = defs.find((d) => d.key === cb.value);
      if (!def) return;
      const legacy = activeRow.querySelector(def.button);
      const marks = readRowMarks(activeRow, defs).filter((x) => x !== def.key);
      if (cb.checked) marks.push(def.key);
      if (legacy && !("disabled" in legacy && legacy.disabled)) {
        legacy.click();
      }
      const liveMarks = legacy ? readRowMarks(activeRow, defs) : marks;
      cache.delete(activeRow);
      paint(activeRow, liveMarks, readRowOutbox(activeRow, defs));
      activeRow.querySelector(".ext-mark-trigger")?.focus();
    });
    document.addEventListener("click", (e) => {
      const target = e.target;
      const failedChip = target.closest('.ext-chip[data-outbox="failed"]');
      if (failedChip) {
        e.preventDefault();
        e.stopPropagation();
        const row = failedChip.closest("tr");
        const def = defs.find((d) => d.key === failedChip.getAttribute("data-type"));
        const idVisit = row ? rowId(row) : "";
        const detail = def && def.button.startsWith("button.ext-mk-btn") && idVisit ? { mark: def.key, idVisit } : void 0;
        document.dispatchEvent(
          new CustomEvent("ext:marks-outbox-retry", detail ? { detail } : void 0)
        );
        if (row) {
          cache.delete(row);
          scan();
        }
        return;
      }
      const trigger = target.closest(".ext-mark-trigger");
      if (trigger) {
        e.preventDefault();
        e.stopPropagation();
        const row = trigger.closest("tr");
        if (row) openPopover(row, trigger);
        return;
      }
      if (!popover.contains(target)) {
        popover.classList.remove("open");
        activeRow = null;
      }
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        popover.classList.remove("open");
        activeRow = null;
      }
    });
    scan();
    new MutationObserver(() => scan()).observe(document.body, { childList: true, subtree: true });
    window.setInterval(scan, 1e3);
  }
  var DETAIL_CSS = `
body.ext-detail-marks button.ext-mk-btn.ext-mk-large,
body.ext-detail-marks button.ext-telaah-btn.ext-telaah-large,
body.ext-detail-marks button.ext-partial-btn.ext-partial-large,
body.ext-detail-marks button.ext-preop-btn.ext-preop-large { display:none !important; }
#ext-detail-mark-trigger {
  display:inline-flex;align-items:center;gap:5px;margin-left:8px;
  padding:6px 12px;font-size:14px;line-height:1.42857143;font-weight:600;
  color:#fff;background:#2193cf;border:1px solid #2193cf;border-radius:4px;
  cursor:pointer;vertical-align:middle;
}
#ext-detail-mark-trigger:hover { background:#1b7fb5;border-color:#1b7fb5; }
#ext-detail-popover {
  position:fixed;z-index:100000;width:190px;background:#fff;
  border:1px solid #cbd5e1;border-radius:6px;box-shadow:0 8px 20px rgba(15,23,42,.18);
  padding:6px;display:none;font-family:system-ui,-apple-system,sans-serif;
}
#ext-detail-popover.open { display:block; }
.ext-detail-pop-item {
  display:flex;align-items:center;gap:8px;padding:6px 7px;font-size:13px;
  color:#1e293b;border-radius:4px;cursor:pointer;user-select:none;
}
.ext-detail-pop-item:hover { background:#f1f5f9; }
`;
  var detailStarted = false;
  function readDetailMarks(defs) {
    const out = [];
    for (const def of defs) {
      const btn = document.querySelector(def.button);
      if (!btn) continue;
      if (btn.getAttribute(def.stateAttr) === "true" || btn.classList.contains("active"))
        out.push(def.key);
    }
    return out;
  }
  function startDetailMarkBar(enabledKeys) {
    if (detailStarted) return;
    const defs = activeMarkDefs(enabledKeys);
    if (!defs.length) return;
    detailStarted = true;
    document.body.classList.add("ext-detail-marks");
    injectCSS("ext-detail-mark-styles", DETAIL_CSS);
    const popover = document.createElement("div");
    popover.id = "ext-detail-popover";
    popover.innerHTML = defs.map(
      (d) => `<label class="ext-detail-pop-item" data-ext-pop="${d.key}"><input type="checkbox" value="${d.key}"><span class="ext-pop-dot" data-type="${d.key}"></span><span>${d.label}</span></label>`
    ).join("");
    document.body.appendChild(popover);
    const trigger = document.createElement("button");
    trigger.type = "button";
    trigger.id = "ext-detail-mark-trigger";
    trigger.textContent = detailTriggerLabel(0);
    const mountTrigger = () => {
      if (trigger.isConnected) return;
      const legacy = document.querySelector(
        "button.ext-mk-btn.ext-mk-large, button.ext-telaah-btn.ext-telaah-large, button.ext-partial-btn.ext-partial-large, button.ext-preop-btn.ext-preop-large"
      );
      const host = legacy?.parentElement;
      if (host) host.appendChild(trigger);
    };
    mountTrigger();
    function paint() {
      if (document.hidden) return;
      const marks = readDetailMarks(defs);
      const text = detailTriggerLabel(marks.length);
      if (trigger.textContent !== text) trigger.textContent = text;
    }
    function open() {
      const marks = readDetailMarks(defs);
      popover.querySelectorAll('input[type="checkbox"]').forEach((cb) => {
        cb.checked = marks.includes(cb.value);
      });
      const hintKeys = new Set(
        defs.filter(
          (d) => document.querySelector(d.button)?.getAttribute("data-ext-mk-hint") === "true"
        ).map((d) => d.key)
      );
      syncPopoverHintTags(popover, hintKeys, new Set(marks));
      popover.classList.add("open");
      const rect = trigger.getBoundingClientRect();
      const w = popover.offsetWidth;
      const h = popover.offsetHeight;
      popover.style.left = Math.max(8, Math.min(rect.right - w, window.innerWidth - w - 8)) + "px";
      popover.style.top = Math.max(8, rect.top - h - 6) + "px";
    }
    popover.addEventListener("change", (e) => {
      const cb = e.target;
      if (!cb.matches('input[type="checkbox"]')) return;
      const def = defs.find((d) => d.key === cb.value);
      if (!def) return;
      const legacy = document.querySelector(def.button);
      if (legacy && !(legacy instanceof HTMLButtonElement && legacy.disabled)) {
        legacy.click();
      }
      window.setTimeout(() => {
        const live = new Set(readDetailMarks(defs));
        popover.querySelectorAll('input[type="checkbox"]').forEach((cb2) => {
          cb2.checked = live.has(cb2.value);
        });
        paint();
      }, 50);
    });
    trigger.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (popover.classList.contains("open")) popover.classList.remove("open");
      else open();
    });
    document.addEventListener("click", (e) => {
      if (!popover.contains(e.target) && e.target !== trigger)
        popover.classList.remove("open");
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") popover.classList.remove("open");
    });
    paint();
    const observer = new MutationObserver(() => {
      mountTrigger();
      paint();
    });
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: [
        "data-ext-mk-marked",
        "data-ext-mk-hint",
        "data-ext-preop-marked",
        "data-ext-telaah-marked",
        "data-ext-partial-marked",
        "class"
      ]
    });
    const timer = window.setInterval(paint, 1e3);
    window.addEventListener("pagehide", () => {
      observer.disconnect();
      window.clearInterval(timer);
    });
  }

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
  function setMarks(mark, ids, opts = {}) {
    const s = opts.store !== void 0 ? opts.store : store();
    if (!s) return 0;
    const now = opts.now ?? Date.now();
    const fromCentral = opts.fromCentral ?? false;
    const map = loadMarkMap(mark, s, now);
    let changed = 0;
    for (const idVisit of ids) {
      if (typeof idVisit !== "string" || !idVisit) continue;
      const existing = map[idVisit];
      if (fromCentral && existing) continue;
      map[idVisit] = { idVisit, markedAt: now, fromCentral };
      changed++;
    }
    if (changed > 0) saveMarkMap(mark, map, s);
    return changed;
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
  function forgetMarks(mark, ids, s = store()) {
    const map = loadMarkMap(mark, s);
    let removed = 0;
    for (const idVisit of ids) {
      if (typeof idVisit !== "string" || !idVisit) continue;
      if (!(idVisit in map)) continue;
      delete map[idVisit];
      removed++;
    }
    if (removed > 0) saveMarkMap(mark, map, s);
    return removed;
  }
  function collectAbsentMarks(map, centralHas, hasPending, now = Date.now(), graceMs = RECONCILE_GRACE_MS) {
    const out = [];
    for (const [id, item] of Object.entries(map)) {
      if (!item) continue;
      if (centralHas(id)) continue;
      if (hasPending(id)) continue;
      if (now - item.markedAt < graceMs) continue;
      out.push(id);
    }
    return out;
  }
  function reconcileTombstones(mark, centralHas, hasPending) {
    const unmarks = loadUnmarks(mark);
    let removed = 0;
    for (const id of Object.keys(unmarks)) {
      if (centralHas(id) || hasPending(id)) continue;
      delete unmarks[id];
      removed++;
    }
    if (removed > 0) saveUnmarks(mark, unmarks);
    return removed;
  }

  // src/features/shared/markApi.ts
  init_casemixApi();
  var base = (mark) => "/api/casemix/mark/" + encodeURIComponent(mark);
  async function fetchMarkBatch(mark, ids) {
    const q = normalizeIds(ids).join(",");
    if (!q) return {};
    const res = await getJson(
      base(mark) + "/list?ids=" + encodeURIComponent(q)
    );
    if (res === null) return null;
    if (res.ok === false) return null;
    return res.marks ?? {};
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
  function discardIfFailed(mark, idVisit, area = defaultOutboxArea()) {
    return serialized(async () => {
      const key2 = outboxKey(mark, idVisit);
      const raw = await area.get(key2);
      const e = parseOutboxEntry(raw[key2]);
      if (!e?.failed) return false;
      await area.remove(key2);
      invalidateListCache(area);
      return true;
    });
  }
  var FAILED_ENTRY_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1e3;
  function resetForRetry(e, now) {
    return {
      ...e,
      tries: 0,
      failed: false,
      failedAt: void 0,
      lastStatus: null,
      lastError: void 0,
      nextAt: now
    };
  }
  function retryAll(mark, area = defaultOutboxArea(), now = Date.now()) {
    return serialized(async () => {
      const entries = (await listAll(area)).filter((e) => !mark || e.mark === mark);
      let n = 0;
      for (const e of entries) {
        if (!e.failed && e.nextAt <= now) continue;
        await area.set({ [outboxKey(e.mark, e.idVisit)]: resetForRetry(e, now) });
        n++;
      }
      if (n > 0) invalidateListCache(area);
      return n;
    });
  }
  function retryOne(mark, idVisit, area = defaultOutboxArea(), now = Date.now()) {
    return serialized(async () => {
      const key2 = outboxKey(mark, idVisit);
      const raw = await area.get(key2);
      const e = parseOutboxEntry(raw[key2]);
      if (!e) return false;
      await area.set({ [key2]: resetForRetry(e, now) });
      invalidateListCache(area);
      return true;
    });
  }
  async function statesByMark(mark, area = defaultOutboxArea()) {
    const out = {};
    for (const e of await listAll(area)) {
      if (e.mark !== mark) continue;
      out[e.idVisit] = e.failed ? "failed" : "pending";
    }
    return out;
  }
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

  // src/features/mKlaimMarks.ts
  init_casemixApi();

  // src/features/shared/markHints.ts
  var APS_REGEX = /\baps\b/;
  var PULANG_SENDIRI_PHRASE = "atas permintaan sendiri";
  function isPulangSendiriSnap(after) {
    if (after === null || after === void 0) return false;
    if (typeof after !== "object") return false;
    const keadaanKeluar = firstString(after["keadaan_keluar"]);
    const caraKeluar = firstString(after["cara_keluar"]);
    if (keadaanKeluar === "31") return true;
    if (caraKeluar === "167") return true;
    if (caraKeluar === "35") return true;
    return hasPulangSendiriText(keadaanKeluar) || hasPulangSendiriText(caraKeluar);
  }
  function hasPulangSendiriText(value) {
    const lower = value.toLowerCase();
    return lower.includes(PULANG_SENDIRI_PHRASE) || APS_REGEX.test(lower);
  }
  function firstString(value) {
    if (typeof value === "string") return value.trim();
    if (Array.isArray(value)) {
      for (const item of value) {
        if (typeof item === "string") return item.trim();
      }
    }
    return "";
  }
  function latestResumeAfter(entries) {
    if (!Array.isArray(entries)) return null;
    let bestAfter = null;
    let bestTime = 0;
    let found = false;
    for (const entry of entries) {
      if (entry === null || entry === void 0) continue;
      const after = entry.after;
      if (after === null || after === void 0) continue;
      const waktu = entry.waktu;
      if (typeof waktu !== "string") continue;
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
  function isRawatInapJenis(jenis) {
    if (typeof jenis !== "string" || !jenis.trim()) return false;
    return /inap/i.test(jenis) && !/jalan/i.test(jenis);
  }
  var MS_PER_DAY = 24 * 60 * 60 * 1e3;
  function readmisiHintIds(visits, windowDays = 30) {
    if (!Array.isArray(visits)) return [];
    const seenIds = /* @__PURE__ */ new Set();
    const staged = [];
    for (let order = 0; order < visits.length; order++) {
      const visit = visits[order];
      if (visit === null || visit === void 0) continue;
      const normRaw = visit.norm;
      const norm = typeof normRaw === "string" ? normRaw.trim() : "";
      if (!norm) continue;
      const time = parseVisitDatetime(visit.visitDatetime);
      if (time === null) continue;
      const jenis = typeof visit.jenisKunjungan === "string" ? visit.jenisKunjungan.trim() : "";
      if (jenis && !isRawatInapJenis(jenis)) continue;
      const idVisit = typeof visit.idVisit === "string" ? visit.idVisit : "";
      if (!idVisit) continue;
      if (seenIds.has(idVisit)) continue;
      seenIds.add(idVisit);
      const keluarKnown = visit.dischargeDatetime !== void 0;
      staged.push({
        idVisit,
        norm,
        time,
        order,
        keluar: keluarKnown ? parseVisitDatetime(visit.dischargeDatetime ?? null) : null,
        keluarKnown
      });
    }
    const windowMs = windowDays * MS_PER_DAY;
    const byNorm = /* @__PURE__ */ new Map();
    for (const s of staged) {
      const list = byNorm.get(s.norm);
      if (list) list.push(s);
      else byNorm.set(s.norm, [s]);
    }
    const included = /* @__PURE__ */ new Set();
    for (const list of byNorm.values()) {
      list.sort((a, b) => a.time - b.time || a.order - b.order);
      for (let j = 0; j < list.length; j++) {
        const cur = list[j];
        if (!cur) continue;
        for (let k = 0; k < j; k++) {
          const prev = list[k];
          if (!prev) continue;
          if (prev.idVisit === cur.idVisit) continue;
          if (prev.keluarKnown) {
            if (prev.keluar !== null && cur.time > prev.keluar && cur.time - prev.keluar <= windowMs) {
              included.add(cur.idVisit);
              break;
            }
          } else if (cur.time - prev.time <= windowMs) {
            included.add(cur.idVisit);
            break;
          }
        }
      }
    }
    return staged.filter((s) => included.has(s.idVisit)).map((s) => s.idVisit);
  }
  function parseVisitDatetime(value) {
    if (typeof value !== "string") return null;
    const s = value.trim();
    if (!s) return null;
    let match = /^(\d{2})\/(\d{2})\/(\d{4}) (\d{2}):(\d{2})$/.exec(s);
    if (match) {
      const day = Number(match[1]);
      const month = Number(match[2]);
      const year = Number(match[3]);
      const hour = Number(match[4]);
      const minute = Number(match[5]);
      return buildLocalTimestamp(year, month, day, hour, minute, 0);
    }
    match = /^(\d{2})-(\d{2})-(\d{4})(?: (\d{2}):(\d{2})(?::(\d{2}))?)?$/.exec(s);
    if (match) {
      const day = Number(match[1]);
      const month = Number(match[2]);
      const year = Number(match[3]);
      const hour = match[4] !== void 0 ? Number(match[4]) : 0;
      const minute = match[5] !== void 0 ? Number(match[5]) : 0;
      const second = match[6] !== void 0 ? Number(match[6]) : 0;
      return buildLocalTimestamp(year, month, day, hour, minute, second);
    }
    match = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})(?::(\d{2}))?$/.exec(s);
    if (match) {
      const year = Number(match[1]);
      const month = Number(match[2]);
      const day = Number(match[3]);
      const hour = Number(match[4]);
      const minute = Number(match[5]);
      const second = match[6] !== void 0 ? Number(match[6]) : 0;
      return buildLocalTimestamp(year, month, day, hour, minute, second);
    }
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
  function buildLocalTimestamp(year, month, day, hour, minute, second) {
    if (!isValidCalendarDate(year, month, day)) return null;
    if (!isValidTimeOfDay(hour, minute, second)) return null;
    const d = new Date(2e3, 0, 1, 12, 0, 0, 0);
    d.setFullYear(year, month - 1, day);
    d.setHours(hour, minute, second, 0);
    return d.getTime();
  }
  function isValidCalendarDate(year, month, day) {
    if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return false;
    if (month < 1 || month > 12 || day < 1) return false;
    return day <= daysInMonth(year, month);
  }
  function isValidTimeOfDay(hour, minute, second) {
    return Number.isInteger(hour) && Number.isInteger(minute) && Number.isInteger(second) && hour >= 0 && hour < 24 && minute >= 0 && minute < 60 && second >= 0 && second < 60;
  }
  function daysInMonth(year, month) {
    if (month === 2 && isLeapYear(year)) return 29;
    const days = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    const base2 = days[month - 1];
    return base2 === void 0 ? 0 : base2;
  }
  function isLeapYear(year) {
    return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  }

  // src/features/shared/farmasiMarkApi.ts
  init_casemixApi();

  // src/features/shared/markOutboxFlush.ts
  init_casemixApi();

  // src/features/shared/dailyJob.ts
  var MARK_CACHE_PREFIX = "morbis_mark_cache_";

  // src/features/mKlaimTelaah.ts
  init_telaahApi();

  // src/features/shared/telaahBackfill.ts
  init_casemixApi();
  function defaultStore6() {
    try {
      if (typeof window !== "undefined" && window.localStorage)
        return window.localStorage;
    } catch {
    }
    return null;
  }
  async function postCentral2(path, payload, fetcher = fetch) {
    try {
      const res = await requestCentral(
        path,
        {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify(payload),
          credentials: "omit"
        },
        fetcher
      );
      return !!res && res.ok;
    } catch {
      return false;
    }
  }
  async function runTelaahBackfill(store2 = defaultStore6(), fetcher = fetch, resolveIdentity) {
    const res = { uploaded: 0, offline: false };
    if (!store2) return res;
    try {
      const map = loadTelaahMap(store2);
      const migrated = loadTelaahMigratedIds(store2);
      const done = new Set(migrated);
      const pending = Object.keys(map).filter((id) => !done.has(id) && map[id] && map[id].fromCentral !== true).slice(0, 20);
      let ident = /* @__PURE__ */ new Map();
      if (pending.length > 0 && resolveIdentity) {
        try {
          const rows = await resolveIdentity(pending) ?? [];
          ident = new Map(rows.filter((r) => r?.idVisit).map((r) => [r.idVisit, r.info ?? {}]));
        } catch {
        }
      }
      for (const id of pending) {
        if (!map[id]) continue;
        const info = ident.get(id);
        const ok = await postCentral2(
          "/api/casemix/telaah-berkas/toggle",
          {
            id_visit: id,
            marked: true,
            norm: info?.norm ?? null,
            nama: info?.nama ?? null,
            no_reg: info?.noReg ?? null,
            visit_datetime: info?.visitDatetime ?? null,
            poli: info?.poli ?? null,
            user: info?.user ?? null
          },
          fetcher
        );
        if (!ok) {
          res.offline = true;
          break;
        }
        migrated.push(id);
        res.uploaded++;
      }
      if (res.uploaded > 0) saveTelaahMigratedIds(store2, migrated);
      try {
        const alive = new Set(Object.keys(map));
        const queue = loadTelaahUnmarkQueue(store2);
        const stillQueued = [];
        for (const id of queue) {
          if (alive.has(id)) continue;
          if (res.offline) {
            stillQueued.push(id);
            continue;
          }
          const ok = await postCentral2(
            "/api/casemix/telaah-berkas/toggle",
            { id_visit: id, marked: false },
            fetcher
          );
          if (!ok) {
            res.offline = true;
            stillQueued.push(id);
          } else {
            res.uploaded++;
          }
        }
        if (queue.length > 0) saveTelaahUnmarkQueue(stillQueued, store2);
        const keep = new Set(stillQueued);
        const kept = migrated.filter((id) => alive.has(id) || keep.has(id));
        if (kept.length !== migrated.length) saveTelaahMigratedIds(store2, kept);
      } catch {
      }
    } catch {
      res.offline = true;
    }
    return res;
  }
  var _telaahTimer = null;
  var _telaahResolver;
  function initTelaahBackfill(resolver) {
    if (resolver) _telaahResolver = resolver;
    if (_telaahTimer !== null) return;
    const tick = () => {
      try {
        if (document.hidden) return;
      } catch {
      }
      void runTelaahBackfill(void 0, void 0, _telaahResolver).catch(() => {
      });
    };
    window.setTimeout(tick, 7e3);
    _telaahTimer = window.setInterval(tick, 3e4);
  }

  // src/features/mKlaimTelaah.ts
  var g2 = getMorbisGlobals();
  injectCSS(
    "ext-telaah-styles",
    `@media print { .ext-telaah-btn { display: none !important; } }
  /* Tombol kecil (list): gaya custom mungil agar muat di sel tabel. */
  .ext-telaah-btn:not(.ext-telaah-large) {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    padding: 3px 8px;
    font-size: 11px;
    font-weight: 600;
    line-height: 1.4;
    border-radius: 6px;
    border: 1px solid #cbd5e1;
    background: #f8fafc;
    color: #475569;
    cursor: pointer;
    transition: all 0.15s ease;
    margin-left: 4px;
    vertical-align: middle;
    user-select: none;
    text-decoration: none !important;
  }
  .ext-telaah-btn:not(.ext-telaah-large):hover {
    background: #f1f5f9;
    border-color: #94a3b8;
    color: #1e293b;
    transform: translateY(-1px);
  }
  .ext-telaah-btn:not(.ext-telaah-large).active {
    background: #0d9488 !important;
    border-color: #0f766e !important;
    color: #ffffff !important;
    font-weight: 700;
    box-shadow: 0 2px 6px rgba(13, 148, 136, 0.35);
  }
  .ext-telaah-btn:not(.ext-telaah-large).active:hover {
    background: #0f766e !important;
  }
  /* Varian footer detail: andalkan btn/btn-primary Bootstrap (ukuran +
   * biru samakan tombol MORBIS) \u2014 hanya margin + active gelap. */
  .ext-telaah-btn.ext-telaah-large {
    margin-left: 8px;
  }
  .ext-telaah-btn.ext-telaah-large.active {
    background: #286090 !important;
    border-color: #204d74 !important;
    box-shadow: 0 2px 6px rgba(40, 96, 144, 0.35);
  }
  .ext-telaah-btn.ext-telaah-large.active:hover {
    background: #204d74 !important;
  }
  .ext-telaah-btn:disabled { opacity: 0.6; cursor: wait; }
  /* Badge di kolom "Status Revisi" \u2014 sama seperti badge PRE-OP, warna teal. */
  .ext-telaah-badge {
    display: inline-block;
    padding: 2px 6px;
    font-size: 10px;
    font-weight: 700;
    line-height: 1.2;
    border-radius: 4px;
    background: #ccfbf1;
    color: #0f766e;
    border: 1px solid #99f6e4;
    margin-left: 6px;
    vertical-align: middle;
  }`
  );
  function detailIdVisit(search) {
    try {
      const v = new URLSearchParams(search).get("id_visit");
      const t = (v ?? "").trim();
      return /^\d{1,20}$/.test(t) ? t : null;
    } catch {
      return null;
    }
  }
  var DETAIL_LABEL_FIELDS = {
    norm: "norm",
    nrm: "norm",
    norekammedis: "norm",
    no_rm: "norm",
    noregistrasi: "noReg",
    noreg: "noReg",
    nodaftar: "noReg",
    nama: "nama",
    namapasien: "nama",
    tglmasukrs: "visitDatetime",
    tanggalkunjungan: "visitDatetime",
    tanggalmasuk: "visitDatetime",
    waktukunjungan: "visitDatetime",
    unit: "poli",
    unitinstalasi: "poli",
    poli: "poli",
    ruangan: "poli",
    ruanganpoli: "poli"
  };
  function detailFieldOf(label) {
    return DETAIL_LABEL_FIELDS[(label ?? "").toLowerCase().replace(/[^a-z0-9]/g, "")];
  }
  function cleanDetailValue(s) {
    const t = (s ?? "").replace(/^[\s:—–-]+/, "").replace(/[\s:—–-]+$/, "").replace(/\s+/g, " ").trim();
    if (t === "" || /^[\s:—–-]+$/.test(t)) return "";
    return t;
  }
  function parseDetailPairs(pairs) {
    const out = {};
    for (const [rawLabel, rawValue] of pairs) {
      let label = (rawLabel ?? "").trim();
      let value = (rawValue ?? "").trim();
      if (label.includes(":")) {
        const i = label.indexOf(":");
        const after = label.slice(i + 1);
        label = label.slice(0, i);
        if (cleanDetailValue(value) === "") value = after;
      }
      const field = detailFieldOf(label);
      if (!field) continue;
      const v = cleanDetailValue(value);
      if (v === "") continue;
      if (field === "visitDatetime") {
        const t = normalizeVisitDatetime(v);
        if (t !== void 0 && out.visitDatetime === void 0) out.visitDatetime = t;
      } else if (out[field] === void 0) {
        out[field] = v;
      }
    }
    return out;
  }
  function collectDetailPairs(root) {
    const out = [];
    let cells;
    try {
      cells = root.querySelectorAll("td, th");
    } catch {
      return out;
    }
    const arr = Array.from(cells);
    for (let i = 0; i < arr.length; i++) {
      const label = (arr[i].textContent ?? "").trim();
      if (label === "" || !detailFieldOf(label)) continue;
      let value = "";
      for (let j = i + 1; j < Math.min(i + 3, arr.length); j++) {
        const t = (arr[j].textContent ?? "").trim();
        if (t !== "" && t !== ":" && t !== "-" && t !== "\u2014") {
          if (detailFieldOf(t)) break;
          value = t;
          break;
        }
      }
      out.push([label, value]);
    }
    return out;
  }
  var DETAIL_FOOTER_BUTTON_RE = /^(print|cetak|kembali|verif\w*|batal verif|revisi.*)$/i;
  function findDetailFooter(doc) {
    let cands;
    try {
      cands = Array.from(doc.querySelectorAll("div.form-gorup, div.form-group"));
    } catch {
      return null;
    }
    const hits = cands.filter((d) => {
      try {
        const btns = Array.from(
          d.querySelectorAll('button, a.btn, input[type="button"], input[type="submit"]')
        );
        return btns.some(
          (b) => DETAIL_FOOTER_BUTTON_RE.test(
            (b.textContent || b.value || "").trim()
          )
        );
      } catch {
        return false;
      }
    });
    return hits[hits.length - 1] ?? null;
  }
  var _telaahCentralMap = null;
  var _telaahCentralAt = 0;
  var TELAAH_CENTRAL_TTL_MS = 15e3;
  var _pendingTelaah = /* @__PURE__ */ new Set();
  function telaahEffectiveMarked(idVisit, localMap) {
    const centralHas = _telaahCentralMap ? !!_telaahCentralMap[idVisit] : null;
    return resolvePreOpMarked(idVisit in localMap, centralHas, readTelaahUnmarks()[idVisit]);
  }
  function userNow() {
    try {
      const u = readPetugas();
      return u && u.trim() !== "" ? u : void 0;
    } catch {
      return void 0;
    }
  }
  function paintTelaah(btn, marked) {
    if (btn.classList.contains("active") !== marked) btn.classList.toggle("active", marked);
    const wantMarked = marked ? "true" : "false";
    if (btn.getAttribute("data-ext-telaah-marked") !== wantMarked)
      btn.setAttribute("data-ext-telaah-marked", wantMarked);
    if (!btn.classList.contains("ext-telaah-large")) {
      const wantText = marked ? "\u2713 Telaah" : "Telaah";
      if (btn.textContent !== wantText) btn.textContent = wantText;
    } else {
      const wantText = marked ? "Batal Telaah" : "Telaah";
      if (btn.textContent !== wantText) btn.textContent = wantText;
    }
    const wantTitle = marked ? "Telaah Berkas: SUDAH ditandai (klik untuk batal)" : "Tandai Telaah Berkas";
    if (btn.title !== wantTitle) btn.title = wantTitle;
  }
  function updateTelaahBadge(row, marked) {
    let badgeCell = null;
    try {
      badgeCell = badgeCellFor(row);
    } catch {
    }
    let badge = null;
    try {
      badge = row.querySelector(".ext-telaah-badge");
    } catch {
    }
    if (marked && badgeCell) {
      try {
        if (!badge) {
          badge = document.createElement("span");
          badge.className = "ext-telaah-badge";
          badge.textContent = "TELAAH";
        }
        if (badge.parentElement !== badgeCell) badgeCell.appendChild(badge);
      } catch {
      }
    } else if (badge) {
      try {
        badge.remove();
      } catch {
      }
    }
  }
  function makeTelaahButton(idVisit, marked, large = false) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = large ? "btn btn-primary ext-telaah-btn ext-telaah-large" : "ext-telaah-btn";
    btn.setAttribute("data-ext-telaah-btn", idVisit);
    btn.textContent = "Telaah";
    paintTelaah(btn, marked);
    return btn;
  }
  async function toggleTelaah(idVisit, btn, info) {
    if (!idVisit || _pendingTelaah.has(idVisit) || btn.disabled) return;
    const nextState = !telaahEffectiveMarked(idVisit, loadTelaahMap());
    if (nextState) setTelaah(idVisit);
    else removeTelaah(idVisit);
    if (nextState) clearTelaahUnmark(idVisit);
    else markTelaahUnmarked(idVisit);
    paintTelaah(btn, nextState);
    _pendingTelaah.add(idVisit);
    btn.disabled = true;
    const settle = () => {
      _pendingTelaah.delete(idVisit);
      btn.disabled = false;
      try {
        const marked = telaahEffectiveMarked(idVisit, loadTelaahMap());
        paintTelaah(btn, marked);
        const row = btn.closest("tr");
        if (row) updateTelaahBadge(row, marked);
      } catch {
      }
    };
    try {
      await toggleTelaahCentral(idVisit, nextState, {
        norm: info?.norm,
        nama: info?.nama,
        noReg: info?.noReg,
        visitDatetime: info?.visitDatetime,
        poli: info?.poli,
        user: userNow()
      });
    } catch {
    } finally {
      settle();
    }
    window.setTimeout(() => {
      if (_pendingTelaah.has(idVisit)) settle();
    }, 1e4);
    void logUsage("mKlaimTelaah", nextState ? "mark_telaah" : "unmark_telaah", true, { idVisit });
  }
  async function resolveDetailIdentity(idVisit, info) {
    const base2 = { ...info ?? {} };
    const needMore = base2.norm === void 0 || base2.nama === void 0 || base2.visitDatetime === void 0;
    if (needMore) {
      try {
        const rows = await fetchKlaimIdentity([idVisit], {
          headers: KLAIM_LIST_HEADERS,
          pick: (h, c) => {
            void h;
            void c;
            return {};
          }
        });
        const found = rows[0]?.info;
        if (found) {
          return {
            norm: base2.norm ?? found.norm,
            nama: base2.nama ?? found.nama,
            noReg: base2.noReg ?? found.noReg,
            visitDatetime: base2.visitDatetime ?? found.visitDatetime,
            poli: base2.poli ?? found.poli
          };
        }
      } catch {
      }
    }
    return base2;
  }
  function extractIdVisitFromRow2(row) {
    const html = row.innerHTML;
    const m = html.match(/detail[^(]*\(\s*['"]?(\d+)/i) || html.match(/id_visit=(\d+)/) || row.getAttribute("data-id-visit")?.match(/(\d+)/);
    return m ? m[1] : null;
  }
  function scanListRows() {
    let localMap;
    try {
      localMap = loadTelaahMap();
    } catch {
      return;
    }
    for (const table of document.querySelectorAll("table")) {
      for (const row of table.querySelectorAll("tbody tr")) {
        if (row.classList.contains("dataTables_empty")) continue;
        const id = extractIdVisitFromRow2(row);
        if (!id) continue;
        let btn = row.querySelector("[data-ext-telaah-btn]");
        if (!btn) {
          const anchor = row.querySelector("[data-ext-preop-btn]");
          btn = makeTelaahButton(id, false);
          if (anchor?.parentNode) anchor.parentNode.insertBefore(btn, anchor.nextSibling);
          else row.querySelector("td:last-child")?.appendChild(btn);
          const b = btn;
          b.addEventListener("click", (e) => {
            e.preventDefault();
            e.stopPropagation();
            const liveId = b.getAttribute("data-ext-telaah-btn") || "";
            if (!liveId) return;
            const liveRow = b.closest("tr") ?? row;
            try {
              void toggleTelaah(liveId, b, extractPatientInfo(liveRow));
            } catch {
              void toggleTelaah(liveId, b);
            }
          });
        }
        if (btn.getAttribute("data-ext-telaah-btn") !== id)
          btn.setAttribute("data-ext-telaah-btn", id);
        const want = String(telaahEffectiveMarked(id, localMap));
        if (!_pendingTelaah.has(id) && (btn.getAttribute("data-ext-telaah-marked") !== want || btn.classList.contains("active") !== (want === "true"))) {
          const marked = want === "true";
          paintTelaah(btn, marked);
          updateTelaahBadge(row, marked);
        }
      }
    }
  }
  function scanDetailFooter() {
    const id = detailIdVisit(window.location.search);
    if (!id || document.getElementById("ext-telaah-detail-btn")) return;
    const footer = findDetailFooter(document);
    if (!footer) return;
    const btn = makeTelaahButton(id, false, true);
    btn.id = "ext-telaah-detail-btn";
    const actions = Array.from(
      footer.querySelectorAll('button, a.btn, input[type="button"], input[type="submit"]')
    );
    const last = actions[actions.length - 1];
    if (last?.parentNode === footer) footer.insertBefore(btn, last.nextSibling);
    else footer.appendChild(btn);
    try {
      paintTelaah(btn, telaahEffectiveMarked(id, loadTelaahMap()));
    } catch {
    }
    void (async () => {
      try {
        const { fetchTelaahBatch: fetchTelaahBatch2 } = await Promise.resolve().then(() => (init_telaahApi(), telaahApi_exports));
        const marks = await fetchTelaahBatch2([id]);
        if (marks === null) return;
        _telaahCentralMap = marks;
        _telaahCentralAt = Date.now();
        if (!_pendingTelaah.has(id)) paintTelaah(btn, telaahEffectiveMarked(id, loadTelaahMap()));
        if (marks[id] && !loadTelaahMap()[id]) setTelaah(id, void 0, Date.now(), true);
      } catch {
      }
    })();
    btn.addEventListener("click", () => {
      void (async () => {
        const dom = parseDetailPairs(collectDetailPairs(document));
        const info = await resolveDetailIdentity(id, dom);
        let marked = false;
        try {
          marked = telaahEffectiveMarked(id, loadTelaahMap());
        } catch {
        }
        let ok = false;
        try {
          if (window.confirm(detailConfirmMessage(info.nama, id, marked))) ok = true;
        } catch {
        }
        if (!ok) return;
        await toggleTelaah(id, btn, info);
      })();
    });
  }
  function detailConfirmMessage(nama, idVisit, marked) {
    const siapa = nama && nama.trim() !== "" ? nama : `kunjungan ID ${idVisit}`;
    return marked ? `Batalkan tanda Telaah Berkas untuk ${siapa}?` : `Tandai Telaah Berkas untuk ${siapa}?`;
  }
  function refreshTelaahCentral() {
    const now = Date.now();
    if (now - _telaahCentralAt < TELAAH_CENTRAL_TTL_MS) return;
    _telaahCentralAt = now;
    try {
      if (document.hidden) return;
    } catch {
    }
    if (window.location.pathname.includes("/detail")) {
      const id = detailIdVisit(window.location.search);
      if (!id) return;
      void fetchTelaahBatch([id]).then((marks) => {
        if (marks === null) return;
        _telaahCentralMap = marks;
        pruneTelaahUnmarks();
        const localMap = loadTelaahMap();
        for (const sid of collectStaleTelaah(localMap, (x) => !!marks[x])) {
          if (forgetTelaahCentral(sid)) delete localMap[sid];
        }
        const btn = document.getElementById("ext-telaah-detail-btn");
        if (btn && !_pendingTelaah.has(id)) paintTelaah(btn, telaahEffectiveMarked(id, localMap));
      });
      return;
    }
    const ids = [];
    for (const table of document.querySelectorAll("table")) {
      for (const row of table.querySelectorAll("tbody tr")) {
        if (row.classList.contains("dataTables_empty")) continue;
        const id = extractIdVisitFromRow2(row);
        if (id) ids.push(id);
      }
    }
    if (!ids.length) return;
    void fetchTelaahBatch(ids).then((marks) => {
      if (marks === null) return;
      _telaahCentralMap = marks;
      pruneTelaahUnmarks();
      const localMap = loadTelaahMap();
      for (const sid of collectStaleTelaah(localMap, (x) => !!marks[x])) {
        if (_pendingTelaah.has(sid)) continue;
        if (forgetTelaahCentral(sid)) delete localMap[sid];
      }
      for (const table of document.querySelectorAll("table")) {
        for (const row of table.querySelectorAll("tbody tr")) {
          const id = extractIdVisitFromRow2(row);
          if (!id || _pendingTelaah.has(id)) continue;
          const marked = telaahEffectiveMarked(id, localMap);
          const btn = row.querySelector("[data-ext-telaah-btn]");
          if (!btn) continue;
          if (btn.getAttribute("data-ext-telaah-marked") !== String(marked)) {
            if (marked && !localMap[id]) {
              try {
                setTelaah(id, void 0, Date.now(), true);
              } catch {
              }
            }
            paintTelaah(btn, marked);
          }
          updateTelaahBadge(row, marked);
        }
      }
    });
  }
  function isDetailPage() {
    try {
      return window.location.pathname.includes("/detail");
    } catch {
      return false;
    }
  }
  function scanOnce() {
    try {
      if (isDetailPage()) scanDetailFooter();
      else scanListRows();
    } catch {
    }
  }
  var _scanIntervalId2 = null;
  async function resolveTelaahSilent(ids) {
    let headers = KLAIM_LIST_HEADERS;
    try {
      if (!isDetailPage()) {
        const found = Array.from(document.querySelectorAll("#data-table thead th")).filter((th) => th.getAttribute("data-ext-bv-header") !== "1").map((th) => th.textContent?.trim() ?? "");
        if (found.length > 0) headers = found;
      }
    } catch {
    }
    const rows = await fetchKlaimIdentity(ids, { headers, pick: pickPatientInfo });
    let user;
    try {
      const u = readPetugas();
      if (u && u.trim() !== "") user = u;
    } catch {
    }
    if (!user) return rows;
    return rows.map((r) => ({ ...r, info: { ...r.info, user } }));
  }
  function initTelaah() {
    runWhenIdle(scanOnce);
    try {
      initTelaahBackfill((ids) => resolveTelaahSilent(ids));
    } catch {
    }
    if (_scanIntervalId2 !== null) return;
    _scanIntervalId2 = window.setInterval(() => {
      try {
        if (document.hidden) return;
      } catch {
      }
      scanOnce();
      refreshTelaahCentral();
      try {
        document.dispatchEvent(new CustomEvent("ext:telaah-tick"));
      } catch {
      }
    }, 3e3);
    window.addEventListener("pagehide", (event) => {
      if (event.persisted) return;
      try {
        if (_scanIntervalId2 !== null) {
          window.clearInterval(_scanIntervalId2);
          _scanIntervalId2 = null;
        }
      } catch {
      }
    });
  }
  if (typeof g2.featureModules !== "undefined") {
    g2.featureModules.telaahBerkas = {
      id: "telaahBerkas",
      name: "Telaah Berkas (M-KLAIM)",
      description: "Tandai Telaah Berkas di list + footer detail klaim, sinkron lintas-PC",
      match: {
        oneOf: [
          { pathname: "/v2/m-klaim" },
          { pathname: "/v2/m-klaim/" },
          { pathname: "/v2/m-klaim/index" },
          // Halaman detail klaim (prefix) — footer Print/Kembali/Verif/Revisi.
          { prefix: "/v2/m-klaim/detail" }
        ]
      },
      run: initTelaah
    };
  }
  whenFeatureEnabled("mKlaimMarks", () => {
    const p = window.location?.pathname ?? "";
    if (p.startsWith("/v2/m-klaim")) {
      const w = window;
      if (w.__extMkTelaahStarted) return;
      w.__extMkTelaahStarted = true;
      if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", initTelaah);
      } else {
        initTelaah();
      }
    }
  });

  // src/features/mKlaimMarks.ts
  var g3 = getMorbisGlobals();
  var CONFIGS = [
    {
      key: "laborMarker",
      mark: "labor",
      label: "Labor",
      badge: "LABOR",
      color: "#15803d",
      border: "#86efac",
      bg: "#dcfce7"
    },
    {
      key: "radiologiMarker",
      mark: "radiologi",
      label: "Radiologi",
      badge: "RADIOLOGI",
      color: "#0f766e",
      border: "#5eead4",
      bg: "#ccfbf1"
    },
    {
      key: "batalBerobatMarker",
      mark: "batal-berobat",
      label: "Batal Berobat",
      badge: "BATAL BEROBAT",
      color: "#b91c1c",
      border: "#fca5a5",
      bg: "#fee2e2"
    },
    {
      key: "readmisiMarker",
      mark: "readmisi",
      label: "Readmisi",
      badge: "READMISI",
      color: "#ea580c",
      border: "#fed7aa",
      bg: "#ffedd5"
    },
    {
      key: "pulangSendiriMarker",
      mark: "pulang-sendiri",
      label: "Pulang Sendiri",
      badge: "PULANG SENDIRI",
      color: "#0d9488",
      border: "#99f6e4",
      bg: "#ccfbf1"
    },
    {
      key: "anamnesaMarker",
      mark: "anamnesa",
      label: "Anamnesa",
      badge: "ANAMNESA",
      color: "#4338ca",
      border: "#c7d2fe",
      bg: "#e0e7ff"
    },
    {
      key: "billingMarker",
      mark: "billing",
      label: "Billing",
      badge: "BILLING",
      color: "#be185d",
      border: "#fbcfe8",
      bg: "#fce7f3"
    }
  ];
  var cssInjected = false;
  function ensureCss() {
    if (cssInjected) return;
    cssInjected = true;
    const rgba = (hex, a) => `rgba(${parseInt(hex.slice(1, 3), 16)}, ${parseInt(hex.slice(3, 5), 16)}, ${parseInt(hex.slice(5, 7), 16)}, ${a})`;
    const rules = CONFIGS.map(
      (c) => `
    .ext-mk-btn[data-ext-mk="${c.mark}"].active {
      background:${c.color} !important;border-color:${c.color} !important;color:#ffffff !important;
      font-weight:700;box-shadow:0 2px 6px ${rgba(c.color, 0.35)};
    }
    .ext-mk-btn[data-ext-mk="${c.mark}"].active:hover {
      background:${c.color} !important;border-color:${c.color} !important;
    }
    /* Footer detail: ukuran Bootstrap seperti Telaah/Partial, warna khas mark. */
    .ext-mk-btn.ext-mk-large[data-ext-mk="${c.mark}"] {
      display:inline-block;margin-left:8px;padding:6px 12px;
      font-size:14px;line-height:1.42857143;border-radius:4px;font-weight:600;
      background:${c.color} !important;border-color:${c.color} !important;color:#ffffff !important;
    }
    .ext-mk-btn.ext-mk-large[data-ext-mk="${c.mark}"]:hover {
      background:${c.color} !important;border-color:${c.color} !important;opacity:.9;
      transform:none;
    }
    .ext-mk-btn.ext-mk-large[data-ext-mk="${c.mark}"].active {
      box-shadow:0 2px 6px ${rgba(c.color, 0.45)};font-weight:700;
    }
    .ext-mk-badge[data-ext-mk="${c.mark}"] { background:${c.bg}; color:${c.color}; border-color:${c.border}; }
  `
    ).join("");
    injectCSS(
      "ext-marks-styles",
      `@media print { .ext-mk-btn, .ext-mk-badge { display:none !important; } }
    /* Sama persis dengan tombol kecil Pre-op / Verif / Telaah / Detail. */
    .ext-mk-btn {
      display:inline-flex;align-items:center;justify-content:center;padding:3px 8px;
      font-size:11px;font-weight:600;line-height:1.4;border-radius:6px;border:1px solid #cbd5e1;
      background:#f8fafc;color:#475569;cursor:pointer;transition:all .15s ease;
      margin-left:4px;vertical-align:middle;user-select:none;text-decoration:none !important;
    }
    .ext-mk-btn:hover { background:#f1f5f9;border-color:#94a3b8;color:#1e293b;transform:translateY(-1px); }
    .ext-mk-btn:disabled { opacity:.65;cursor:wait;transform:none; }
    /* Status antrean: garis putus-putus = belum terkirim, merah = ditolak. */
    .ext-mk-btn[data-ext-outbox="pending"] { border-style:dashed; }
    .ext-mk-btn[data-ext-outbox="failed"] { border-color:#dc2626 !important; color:#b91c1c !important; }
    @keyframes ext-mk-pulse { 0%,100%{opacity:1} 50%{opacity:.55} }
    .ext-mk-badge {
      display:inline-block;padding:2px 6px;font-size:10px;font-weight:700;line-height:1.2;
      border-radius:4px;border:1px solid #cbd5e1;margin-left:6px;vertical-align:middle;
    }
    ${rules}`
    );
  }
  var runtimes = {};
  var CENTRAL_TTL_MS2 = 15e3;
  var CENTRAL_CACHE_TTL_MS = 48 * 60 * 60 * 1e3;
  function effective(rt, id, local, unmarks) {
    const centralHas = rt.central ? !!rt.central[id] : null;
    return resolveMark(rt.cfg.mark, id, id in local, centralHas, Date.now(), unmarks);
  }
  function extractIdFromAttributeValues(values) {
    const list = [];
    for (const v of values) {
      if (typeof v === "string" && v) list.push(v);
    }
    for (const v of list) {
      const m = v.match(/detail[^(]*\(\s*['"]?(\d+)/i);
      if (m) return m[1];
    }
    for (const v of list) {
      const m = v.match(/id_visit=(\d+)/);
      if (m) return m[1];
    }
    return null;
  }
  function extractId(row) {
    const values = [];
    try {
      for (const el of row.querySelectorAll("a[href], [onclick]")) {
        values.push(el.getAttribute("onclick"), el.getAttribute("href"));
      }
    } catch {
    }
    const cheap = extractIdFromAttributeValues(values);
    if (cheap) return cheap;
    const html = row.innerHTML ?? "";
    const detailM = html.match(/detail[^(]*\(\s*['"]?(\d+)/i);
    if (detailM) return detailM[1];
    const idVisitM = html.match(/id_visit=(\d+)/);
    if (idVisitM) return idVisitM[1];
    const dataValues = [];
    try {
      for (const el of row.querySelectorAll("[data-id-visit]")) {
        const d = el.getAttribute("data-id-visit");
        if (d) dataValues.push(d);
      }
    } catch {
    }
    const rowData = row.getAttribute?.("data-id-visit");
    if (rowData) dataValues.push(rowData);
    for (const d of dataValues) {
      const m = d?.match(/(\d+)/);
      if (m) return m[1];
    }
    return null;
  }
  function outboxTitle(state) {
    if (state === "pending") return "Menunggu terkirim ke pusat (otomatis, tahan offline)";
    if (state === "failed") return "Gagal terkirim \u2014 server menolak. Klik lagi untuk coba ulang";
    return "";
  }
  function paintButton(rt, btn, marked, state) {
    const { cfg } = rt;
    btn.disabled = false;
    btn.classList.remove("pending");
    const text = marked ? "\u2713 " + cfg.label : cfg.label;
    if (btn.textContent !== text) btn.textContent = text;
    const base2 = marked ? `Ditandai sebagai ${cfg.label} (klik untuk batalkan)` : `Tandai pasien sebagai ${cfg.label}`;
    const extra = outboxTitle(state);
    const title = extra ? `${base2} \u2014 ${extra}` : base2;
    if (btn.title !== title) btn.title = title;
    const want = String(marked);
    if (btn.getAttribute("data-ext-mk-marked") !== want) btn.setAttribute("data-ext-mk-marked", want);
    if (state) {
      if (btn.getAttribute("data-ext-outbox") !== state) btn.setAttribute("data-ext-outbox", state);
    } else if (btn.hasAttribute("data-ext-outbox")) {
      btn.removeAttribute("data-ext-outbox");
    }
    btn.classList.toggle("active", marked);
  }
  function paintBadge(rt, row, marked) {
    const { cfg } = rt;
    row.setAttribute("data-ext-mk-marked", cfg.mark + "=" + String(marked));
    let badge = row.querySelector(`.ext-mk-badge[data-ext-mk="${cfg.mark}"]`);
    if (marked) {
      const cell = badgeCellFor(row);
      if (!cell) return;
      if (!badge) {
        badge = document.createElement("span");
        badge.className = "ext-mk-badge";
        badge.setAttribute("data-ext-mk", cfg.mark);
        badge.textContent = cfg.badge;
      }
      if (badge.parentElement !== cell) cell.appendChild(badge);
    } else {
      badge?.remove();
    }
  }
  function ensureButton(rt, row, id) {
    let btn = row.querySelector(`button.ext-mk-btn[data-ext-mk="${rt.cfg.mark}"]`);
    if (btn) return btn;
    btn = document.createElement("button");
    btn.type = "button";
    btn.className = "ext-mk-btn";
    btn.setAttribute("data-ext-mk", rt.cfg.mark);
    btn.setAttribute("data-ext-mk-id", id);
    const anchor = row.querySelector("[data-ext-partial-btn]") ?? row.querySelector("[data-ext-telaah-btn]") ?? row.querySelector("[data-ext-preop-btn]");
    if (anchor?.parentNode) anchor.parentNode.insertBefore(btn, anchor.nextSibling);
    else row.querySelector("td:last-child")?.appendChild(btn);
    return btn;
  }
  var flushRequestedAt = 0;
  function requestFlush() {
    const now = Date.now();
    if (now - flushRequestedAt < 3e3) return;
    flushRequestedAt = now;
    try {
      const p = chrome.runtime.sendMessage({ type: "MARKS_FLUSH", mode: "non-farmasi" });
      if (p && typeof p.catch === "function") {
        p.catch(() => {
        });
      }
    } catch {
    }
  }
  var retryBound = false;
  function bindRetryEvent() {
    if (retryBound) return;
    retryBound = true;
    document.addEventListener("ext:marks-outbox-retry", (e) => {
      const detail = e.detail;
      const retry = detail && typeof detail.mark === "string" && detail.mark && typeof detail.idVisit === "string" && detail.idVisit ? retryOne(detail.mark, detail.idVisit).then(() => 1) : retryAll();
      void retry.then(() => requestFlush()).catch(() => {
      });
    });
  }
  function toggle(rt, id, btn, info) {
    if (!id) return;
    const local = loadMarkMap(rt.cfg.mark);
    const unmarks = readUnmarks(rt.cfg.mark);
    const next = !effective(rt, id, local, unmarks);
    if (next) {
      setMark(rt.cfg.mark, id);
      clearUnmark(rt.cfg.mark, id);
    } else {
      removeMark(rt.cfg.mark, id);
    }
    const row = btn.closest("tr");
    rt.outbox = { ...rt.outbox, [id]: "pending" };
    paintButton(rt, btn, next, "pending");
    if (row) paintBadge(rt, row, next);
    const payload = {
      norm: info?.norm,
      nama: info?.nama,
      noReg: info?.noReg,
      visitDatetime: info?.visitDatetime,
      poli: info?.poli,
      user: readPetugas()
    };
    void enqueue(rt.cfg.mark, id, next, payload).then(() => {
      requestFlush();
    }).catch(() => {
      rt.outbox = { ...rt.outbox, [id]: "failed" };
      try {
        paintButton(rt, btn, effective(rt, id, loadMarkMap(rt.cfg.mark)), "failed");
      } catch {
      }
    });
    void logUsage(rt.cfg.key, next ? "mark" : "unmark", true, { idVisit: id });
  }
  var pulangHintCache = /* @__PURE__ */ new Map();
  var pulangHintChecked = /* @__PURE__ */ new Set();
  var pulangHintQueue = [];
  var pulangHintQueued = /* @__PURE__ */ new Set();
  var pulangHintFailedAt = /* @__PURE__ */ new Map();
  var PULANG_HINT_RETRY_MS = 6e4;
  var pulangHintActive = 0;
  function pumpPulangHints() {
    while (pulangHintActive < 3 && pulangHintQueue.length) {
      const id = pulangHintQueue.shift();
      if (!id) break;
      pulangHintQueued.delete(id);
      pulangHintActive++;
      void fetchResumeCentral(id, "ranap").then((entries) => {
        pulangHintCache.set(id, isPulangSendiriSnap(latestResumeAfter(entries)));
        pulangHintFailedAt.delete(id);
        pulangHintChecked.add(id);
      }).catch(() => {
        pulangHintFailedAt.set(id, Date.now());
      }).finally(() => {
        pulangHintActive--;
        const hint = pulangHintCache.get(id) === true;
        const detailBtn = document.getElementById("ext-mk-detail-pulang-sendiri");
        if (detailBtn) syncHintAttr(detailBtn, hint);
        try {
          document.querySelectorAll(
            `button[data-ext-mk-id="${id}"][data-ext-mk="pulang-sendiri"]`
          ).forEach((b) => syncHintAttr(b, hint));
        } catch {
        }
        pumpPulangHints();
      });
    }
  }
  function ensurePulangHints(ids) {
    const now = Date.now();
    for (const id of ids) {
      if (!id || pulangHintChecked.has(id) || pulangHintCache.has(id)) continue;
      if (pulangHintQueued.has(id)) continue;
      const failedAt = pulangHintFailedAt.get(id);
      if (failedAt !== void 0 && now - failedAt < PULANG_HINT_RETRY_MS) continue;
      pulangHintQueued.add(id);
      pulangHintQueue.push(id);
    }
    pumpPulangHints();
  }
  function syncHintAttr(btn, hint) {
    if (hint) btn.setAttribute("data-ext-mk-hint", "true");
    else btn.removeAttribute("data-ext-mk-hint");
  }
  function scanList(rt) {
    if (rt.scanning) return;
    try {
      if (document.hidden) return;
    } catch {
    }
    rt.scanning = true;
    try {
      const local = loadMarkMap(rt.cfg.mark);
      const unmarks = readUnmarks(rt.cfg.mark);
      const isReadmisi = rt.cfg.mark === "readmisi";
      const isPulang = rt.cfg.mark === "pulang-sendiri";
      const seenBtns = [];
      const visits = [];
      const scannedIds = [];
      for (const table of document.querySelectorAll("table")) {
        const hasKeluarColumn = isReadmisi && Array.from(table.querySelectorAll("thead th")).some(
          (th) => /tanggal\s*keluar|waktu\s*keluar/i.test(th.textContent ?? "")
        );
        for (const row of table.querySelectorAll("tbody tr")) {
          if (row.classList.contains("dataTables_empty")) continue;
          const id = extractId(row);
          if (!id) continue;
          scannedIds.push(id);
          const btn = ensureButton(rt, row, id);
          if (!btn) continue;
          if (btn.getAttribute("data-ext-mk-id") !== id) btn.setAttribute("data-ext-mk-id", id);
          if (!btn.dataset.bound) {
            btn.dataset.bound = "1";
            btn.addEventListener("click", (e) => {
              e.preventDefault();
              e.stopPropagation();
              const liveId = btn.getAttribute("data-ext-mk-id") || "";
              if (!liveId) return;
              const liveRow = btn.closest("tr");
              let info;
              try {
                info = liveRow ? extractPatientInfo(liveRow) : void 0;
              } catch {
                info = void 0;
              }
              toggle(rt, liveId, btn, info);
            });
          }
          const marked = effective(rt, id, local, unmarks);
          const state = rt.outbox[id];
          if (btn.getAttribute("data-ext-mk-marked") !== String(marked) || (btn.getAttribute("data-ext-outbox") ?? void 0) !== state) {
            paintButton(rt, btn, marked, state);
            paintBadge(rt, row, marked);
          } else if (marked && !row.querySelector(`.ext-mk-badge[data-ext-mk="${rt.cfg.mark}"]`)) {
            paintBadge(rt, row, marked);
          }
          if (isReadmisi || isPulang) seenBtns.push({ btn, id });
          if (isReadmisi) {
            try {
              const info = extractPatientInfo(row);
              visits.push({
                idVisit: id,
                norm: info?.norm ?? null,
                visitDatetime: info?.visitDatetime ?? null,
                // Syarat ketat server: hanya rawat inap, masuk setelah pulang.
                // Tanpa dua field ini hint lama memicu READMISI? pada kontrol RJ.
                jenisKunjungan: info?.jenisKunjungan ?? null,
                // Kolom Tanggal Keluar TIDAK ada di header → undefined
                // (fallback masuk-ke-masuk di markHints tetap bisa); null
                // hanya bila kolom ada tetapi selnya kosong.
                dischargeDatetime: hasKeluarColumn ? info?.tanggalKeluar ?? null : void 0
              });
            } catch {
              visits.push({ idVisit: id });
            }
          }
        }
      }
      if (isReadmisi) {
        const hints = new Set(readmisiHintIds(visits));
        for (const { btn, id } of seenBtns) syncHintAttr(btn, hints.has(id));
      } else if (isPulang) {
        ensurePulangHints(seenBtns.map((x) => x.id));
        for (const { btn, id } of seenBtns) syncHintAttr(btn, pulangHintCache.get(id) === true);
      }
      rt.lastIds = [...new Set(scannedIds)];
      rt.lastScanAt = Date.now();
    } finally {
      rt.scanning = false;
    }
  }
  function collectListIds() {
    const ids = [];
    for (const row of document.querySelectorAll("table tbody tr")) {
      if (row.classList.contains("dataTables_empty")) continue;
      const id = extractId(row);
      if (id) ids.push(id);
    }
    return [...new Set(ids)];
  }
  function mergeCentral(prev, marks, ids) {
    const next = { ...prev ?? {} };
    for (const id of ids) {
      if (marks[id]) next[id] = marks[id];
      else delete next[id];
    }
    return next;
  }
  async function applyCentral(rt, marks, ids, complete, seq) {
    const slug = rt.cfg.mark;
    const local = loadMarkMap(slug);
    const pending = await pendingIds(slug);
    if (seq !== rt.centralSeq) return;
    const now = Date.now();
    const unmarks = readUnmarks(slug);
    const freshIds = [];
    for (const id of Object.keys(marks)) {
      if (id in local) continue;
      if (unmarks[id] !== void 0) continue;
      freshIds.push(id);
    }
    setMarks(slug, freshIds, { now, fromCentral: true });
    if (complete) {
      const map = loadMarkMap(slug);
      const checked = {};
      for (const id of ids) if (map[id]) checked[id] = map[id];
      const absentIds = collectAbsentMarks(
        checked,
        (x) => !!marks[x],
        (x) => pending.has(x),
        now
      );
      forgetMarks(slug, absentIds);
      for (const id of absentIds) {
        await discardIfFailed(slug, id).catch(() => false);
      }
      reconcileTombstones(
        slug,
        (x) => !!marks[x],
        (x) => pending.has(x)
      );
    }
    rt.outbox = await statesByMark(slug);
    if (seq !== rt.centralSeq) return;
  }
  function refreshCentral2(rt, force = false) {
    try {
      if (document.hidden) return;
    } catch {
    }
    const now = Date.now();
    let ids;
    if (!force && now - rt.lastScanAt < 5e3 && rt.lastIds.length) {
      ids = rt.lastIds;
    } else {
      ids = collectListIds();
      rt.lastIds = ids;
      rt.lastScanAt = now;
    }
    if (!ids.length) return;
    const complete = ids.length <= 400;
    const batch = ids.slice(0, 500);
    const sig = [...batch].sort().join(",");
    const sigChanged = sig !== rt.centralSig;
    if (!force && !sigChanged && now - rt.centralTriedAt < CENTRAL_TTL_MS2) return;
    rt.centralSig = sig;
    rt.centralTriedAt = now;
    const seq = ++rt.centralSeq;
    void fetchMarkBatch(rt.cfg.mark, batch).then(async (marks) => {
      if (seq !== rt.centralSeq) return;
      if (marks === null) return;
      rt.centralAt = Date.now();
      rt.central = mergeCentral(rt.central, marks, batch);
      await applyCentral(rt, marks, batch, complete, seq);
      runScan(rt, false);
    }).catch(() => {
    });
  }
  function setCentralFromBatch(rt, marks, ids) {
    rt.central = mergeCentral(rt.central, marks, ids);
  }
  function scanDetail(rt) {
    const id = detailIdVisit(window.location.search);
    if (!id) return;
    const unmarks = readUnmarks(rt.cfg.mark);
    const domId = "ext-mk-detail-" + rt.cfg.mark;
    let btn = document.getElementById(domId);
    if (btn) {
      if (btn.getAttribute("data-ext-mk-id") !== id) btn.setAttribute("data-ext-mk-id", id);
      paintButton(rt, btn, effective(rt, id, loadMarkMap(rt.cfg.mark), unmarks), rt.outbox[id]);
      if (rt.cfg.mark === "pulang-sendiri") syncHintAttr(btn, pulangHintCache.get(id) === true);
      return;
    }
    const footer = findDetailFooter(document);
    if (!footer) return;
    btn = document.createElement("button");
    btn.type = "button";
    btn.className = "btn btn-primary ext-mk-btn ext-mk-large";
    btn.id = domId;
    btn.setAttribute("data-ext-mk", rt.cfg.mark);
    btn.setAttribute("data-ext-mk-id", id);
    const last = Array.from(
      footer.querySelectorAll(
        'button, a.btn, input[type="button"], input[type="submit"]'
      )
    ).pop();
    if (last?.parentNode === footer) footer.insertBefore(btn, last.nextSibling);
    else footer.appendChild(btn);
    paintButton(rt, btn, effective(rt, id, loadMarkMap(rt.cfg.mark), unmarks), rt.outbox[id]);
    if (rt.cfg.mark === "pulang-sendiri") {
      ensurePulangHints([id]);
      syncHintAttr(btn, pulangHintCache.get(id) === true);
    }
    void fetchMarkBatch(rt.cfg.mark, [id]).then(async (marks) => {
      if (marks === null) return;
      setCentralFromBatch(rt, marks, [id]);
      const seq = rt.centralSeq;
      await applyCentral(rt, marks, [id], true, seq);
      const live = document.getElementById(domId);
      if (!live) return;
      const liveId = live.getAttribute("data-ext-mk-id") || id;
      paintButton(rt, live, effective(rt, liveId, loadMarkMap(rt.cfg.mark)), rt.outbox[liveId]);
    });
    btn.addEventListener("click", () => {
      const liveId = btn?.getAttribute("data-ext-mk-id") || "";
      if (!liveId) return;
      const info = parseDetailPairs(collectDetailPairs(document));
      const marked = effective(rt, liveId, loadMarkMap(rt.cfg.mark));
      const who = info.nama?.trim() || `kunjungan ID ${liveId}`;
      const ok = window.confirm(
        marked ? `Batalkan tanda ${rt.cfg.label} untuk ${who}?` : `Tandai ${rt.cfg.label} untuk ${who}?`
      );
      if (ok) toggle(rt, liveId, btn, info);
    });
  }
  async function seedFromCache(rt) {
    try {
      const key2 = MARK_CACHE_PREFIX + rt.cfg.mark;
      const raw = await chrome.storage.local.get(key2);
      const cache = raw[key2];
      if (!cache || typeof cache.at !== "number" || !Array.isArray(cache.ids)) return;
      if (Date.now() - cache.at > CENTRAL_CACHE_TTL_MS) return;
      const local = loadMarkMap(rt.cfg.mark);
      const unmarks = readUnmarks(rt.cfg.mark);
      const now = Date.now();
      const freshIds = [];
      for (const id of cache.ids) {
        if (typeof id !== "string" || !id) continue;
        if (id in local || unmarks[id] !== void 0) continue;
        freshIds.push(id);
      }
      setMarks(rt.cfg.mark, freshIds, { now, fromCentral: true });
    } catch {
    }
  }
  function runScan(rt, detail) {
    rt.observer?.disconnect();
    try {
      if (detail) scanDetail(rt);
      else scanList(rt);
    } finally {
      if (!rt.stopped) {
        rt.observer?.observe(document.body, { childList: true, subtree: true });
      }
    }
  }
  function start(rt) {
    if (rt.observer) return;
    const startedKey = `__extMkMarksStarted_${rt.cfg.mark}`;
    const startedW = window;
    if (startedW[startedKey]) return;
    startedW[startedKey] = true;
    ensureCss();
    bindRetryEvent();
    const detail = (window.location.pathname || "").includes("/detail");
    rt.observer = new MutationObserver(() => {
      if (rt.scanTimer !== null) return;
      rt.scanTimer = window.setTimeout(() => {
        rt.scanTimer = null;
        runScan(rt, detail);
      }, 100);
    });
    rt.observer.observe(document.body, { childList: true, subtree: true });
    const unsubscribeOutbox = subscribeOutbox(() => {
      void statesByMark(rt.cfg.mark).then((states) => {
        rt.outbox = states;
        runScan(rt, detail);
      });
    });
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden && !detail) refreshCentral2(rt, true);
    });
    runWhenIdle(() => {
      rt.booted = true;
      if (detail) {
        void statesByMark(rt.cfg.mark).then((states) => {
          rt.outbox = states;
          runScan(rt, true);
        });
      } else {
        void seedFromCache(rt).then(() => statesByMark(rt.cfg.mark)).then((states) => {
          rt.outbox = states;
          runScan(rt, false);
          refreshCentral2(rt, true);
        }).catch(() => {
          runScan(rt, false);
          refreshCentral2(rt, true);
        });
      }
      rt.interval = window.setInterval(() => {
        runScan(rt, detail);
        if (!detail) refreshCentral2(rt);
      }, 3e3);
    });
    window.addEventListener("pagehide", (event) => {
      if (event.persisted) return;
      unsubscribeOutbox();
      rt.stopped = true;
      rt.observer?.disconnect();
      if (rt.scanTimer !== null) window.clearTimeout(rt.scanTimer);
      rt.scanTimer = null;
      if (rt.interval !== null) window.clearInterval(rt.interval);
      rt.interval = null;
    });
  }
  for (const cfg of CONFIGS) {
    runtimes[cfg.key] = {
      cfg,
      central: null,
      centralAt: 0,
      centralTriedAt: 0,
      centralSig: "",
      centralSeq: 0,
      outbox: {},
      observer: null,
      scanTimer: null,
      stopped: false,
      interval: null,
      booted: false,
      scanning: false,
      lastIds: [],
      lastScanAt: 0
    };
    if (typeof g3.featureModules !== "undefined") {
      g3.featureModules[cfg.key] = {
        id: cfg.key,
        name: cfg.label + " Marker (M-KLAIM)",
        description: `Tandai pasien ${cfg.label} di list + footer detail klaim, sinkron lintas-PC`,
        match: {
          oneOf: [
            { pathname: "/v2/m-klaim" },
            { pathname: "/v2/m-klaim/" },
            { pathname: "/v2/m-klaim/index" },
            { prefix: "/v2/m-klaim/detail" }
          ]
        },
        run: () => start(runtimes[cfg.key])
      };
    }
    whenFeatureEnabled("mKlaimMarks", () => {
      if (!(window.location?.pathname ?? "").startsWith("/v2/m-klaim")) return;
      if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", () => start(runtimes[cfg.key]));
      } else {
        start(runtimes[cfg.key]);
      }
    });
  }
  void isFeatureEnabled("mKlaimMarks").then((enabled) => {
    const path = window.location?.pathname ?? "";
    if (!enabled || !path.startsWith("/v2/m-klaim")) return;
    const keys = new Set(MARK_DEFS.map((d) => d.configKey));
    if (path.includes("/detail")) startDetailMarkBar(keys);
    else startMarkBar(keys);
  }).catch((e) => console.error("[mKlaimMarks] gate gagal:", e));
  return __toCommonJS(mKlaimMarks_exports);
})();
