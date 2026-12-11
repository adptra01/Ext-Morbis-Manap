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
    activeSlugFromPresence: () => activeSlugFromPresence,
    computePopoverPosition: () => computePopoverPosition,
    decideCentralAction: () => decideCentralAction,
    farmasiTriggerLabel: () => farmasiTriggerLabel,
    isCopyResepPrintPage: () => isCopyResepPrintPage,
    isFarmasiSlug: () => isFarmasiSlug,
    labelForSlug: () => labelForSlug,
    nextActiveSlug: () => nextActiveSlug,
    outboxStatusTitle: () => outboxStatusTitle,
    parseCopyResepId: () => parseCopyResepId,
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
  var CASEMIX_ALLOWED_HOSTS = ["dev.rsudkotajambi.id", "103.147.236.138", "localhost", "127.0.0.1"];
  var CASEMIX_ALLOWED_SUFFIX = ".rsudkotajambi.id";
  var CASEMIX_HTTPS_REQUIRED = true;
  var CASEMIX_HTTP_ALLOWED_HOSTS = [
    "dev.rsudkotajambi.id",
    "103.147.236.138",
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
    const first = effectiveCasemixBase();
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
    return "petugas";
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
  function resolveMark(mark, idVisit, localHas, centralHas, now = Date.now()) {
    if (localHas) return true;
    const at = readUnmarks(mark)[idVisit];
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
      failed: o.failed === true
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
  function defaultOutboxArea() {
    return chromeArea() ?? memoryOutboxArea();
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
      return entry;
    });
  }
  async function listAll(area = defaultOutboxArea()) {
    const all = await area.get(null);
    const out = [];
    for (const [k, v] of Object.entries(all)) {
      if (!k.startsWith(OUTBOX_PREFIX)) continue;
      const e = parseOutboxEntry(v);
      if (e) out.push(e);
    }
    return out.sort((a, b) => a.at - b.at);
  }
  async function pendingIds(mark, area = defaultOutboxArea()) {
    const set = /* @__PURE__ */ new Set();
    for (const e of await listAll(area)) {
      if (e.mark === mark && !e.failed) set.add(e.idVisit);
    }
    return set;
  }

  // src/features/shared/farmasiMarkApi.ts
  var FARMASI_MARK_SLUGS = ["farmasi-prb", "farmasi-iter1", "farmasi-iter2"];
  function farmasiMarkPath(slug, action) {
    return "/api/farmasi/mark/" + encodeURIComponent(slug) + "/" + action;
  }
  function farmasiMarkListPath(slug, resepId) {
    return farmasiMarkPath(slug, "list") + "?ids=" + encodeURIComponent(resepId);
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

  // src/features/shared/farmasiPrintMark.ts
  var FARMASI_MARK_SLUGS2 = ["farmasi-prb", "farmasi-iter1", "farmasi-iter2"];
  var FARMASI_MARK_LABELS = {
    "farmasi-prb": "PRB",
    "farmasi-iter1": "ITER 1X",
    "farmasi-iter2": "ITER 2X"
  };
  var hitTime = (h) => typeof h.markedAt === "number" && Number.isFinite(h.markedAt) ? h.markedAt : -Infinity;
  function pickFarmasiMarkLabel(hits) {
    let best = null;
    for (const hit of hits) {
      if (!FARMASI_MARK_SLUGS2.includes(hit.slug)) continue;
      if (!best) {
        best = hit;
        continue;
      }
      const t = hitTime(hit);
      const bt = hitTime(best);
      if (t > bt) {
        best = hit;
      } else if (t === bt && FARMASI_MARK_SLUGS2.indexOf(hit.slug) < FARMASI_MARK_SLUGS2.indexOf(best.slug)) {
        best = hit;
      }
    }
    return best ? FARMASI_MARK_LABELS[best.slug] : "";
  }
  function resolveFarmasiMarkLabelFromMaps(resepId, maps) {
    const id = resepId.trim();
    if (!id) return "";
    const hits = [];
    for (const slug of FARMASI_MARK_SLUGS2) {
      const item = maps[slug]?.[id];
      if (item) hits.push({ slug, markedAt: item.markedAt });
    }
    return pickFarmasiMarkLabel(hits);
  }
  function resolveFarmasiMarkLabel(resepId, s) {
    const id = resepId.trim();
    if (!id) return "";
    const maps = {};
    for (const slug of FARMASI_MARK_SLUGS2) {
      maps[slug] = loadMarkMap(slug, s);
    }
    return resolveFarmasiMarkLabelFromMaps(id, maps);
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

  // src/features/farmasiMarks.ts
  var FARMASI_SLUGS = [
    "farmasi-prb",
    "farmasi-iter1",
    "farmasi-iter2"
  ];
  var FARMASI_LABELS = {
    "farmasi-prb": "PRB",
    "farmasi-iter1": "ITER 1X",
    "farmasi-iter2": "ITER 2X"
  };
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
    const out = {
      "farmasi-prb": false,
      "farmasi-iter1": false,
      "farmasi-iter2": false
    };
    if (next) out[next] = true;
    return out;
  }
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
  function computePopoverPosition(rect, viewport, popover) {
    const direction = resolveDropdownDirection(rect, viewport.height, popover.height);
    const maxLeft = Math.max(8, viewport.width - popover.width - 8);
    const left = Math.max(8, Math.min(rect.right - popover.width, maxLeft));
    const top = direction === "down" ? rect.bottom + 4 : Math.max(8, rect.top - popover.height - 4);
    return { left, top, direction };
  }
  function decideCentralAction(args) {
    if (args.centralHas) {
      return args.hasUnmark || args.localPresent ? "none" : "set-central";
    }
    return args.localPresent && args.localFromCentral && !args.hasPending ? "forget" : "none";
  }
  function settledOutboxStatus(results) {
    return results.some((r) => r.status === "rejected") ? "failed" : null;
  }
  function outboxStatusTitle(status) {
    if (status === "pending") return "Menunggu terkirim ke pusat (otomatis, tahan offline)";
    if (status === "failed")
      return "Gagal menyimpan ke antrean kirim \u2014 klik pilihan lagi untuk coba ulang";
    return "";
  }
  function isCopyResepPrintPage(pathname) {
    return pathname.includes("/all-cetak/resep/cetak-copy-resep");
  }
  function parseCopyResepId(search) {
    try {
      return (new URLSearchParams(search).get("id") ?? "").trim();
    } catch {
      return "";
    }
  }
  var ROW_ID = "ext-farmasi-mark-row";
  var BTN_ID = "ext-farmasi-mark-btn";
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
  var centralCache = null;
  var centralFetchedFor = "";
  var centralInflightFor = "";
  var centralTriedFor = "";
  var centralTriedAt = 0;
  var CENTRAL_RETRY_MS = 15e3;
  var pasienCache = null;
  var flushRequestedAt = 0;
  var outboxStatus = null;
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
      return pickResepId([
        val("#id_resep"),
        val('input[name="nomor_resep"]'),
        val('input[name="id_resep"]'),
        new URLSearchParams(search).get("id")
      ]);
    } catch {
      return "";
    }
  }
  function effectivePresence(resepId) {
    const out = {
      "farmasi-prb": false,
      "farmasi-iter1": false,
      "farmasi-iter2": false
    };
    for (const slug of FARMASI_SLUGS) {
      const localHas = resepId in loadMarkMap(slug);
      const centralHas = centralCache ? !!centralCache[slug] : null;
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
    cssInjected = true;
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
    /* Drop cetak dokumen native (copy resep): label merah mencolok. */
    @media print {
      #${ROW_ID}, #${POP_ID}, .ext-farmasi-badge { display:none !important; }
      body[data-ext-farmasi-mark]::after {
        content:attr(data-ext-farmasi-mark);
        position:fixed;top:12px;right:12px;z-index:2147483600;
        padding:6px 14px;border:3px solid #dc2626;border-radius:6px;
        color:#dc2626;background:#fff;
        font:800 22px/1.2 system-ui,-apple-system,sans-serif;letter-spacing:.04em;
        -webkit-print-color-adjust:exact;print-color-adjust:exact;
      }
    }`
    );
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
    } else if (elm.hasAttribute(OUTBOX_ATTR)) {
      elm.removeAttribute(OUTBOX_ATTR);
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
    const baseTitle = active ? `Ditandai ${FARMASI_LABELS[active]} \u2014 klik untuk mengganti/batalkan` : "Tandai farmasi: PRB / Iter 1x / Iter 2x";
    const extraTitle = outboxStatusTitle(outboxStatus);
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
    const active = currentActiveSlug(resepId);
    paintButton(active);
    paintPopoverItems(active);
    paintBadges(active);
    paintBodyDataset(active);
    if (resepId) void refreshCentral(resepId);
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
  function openPopover() {
    const pop = document.getElementById(POP_ID);
    if (!pop) return;
    paintPopoverItems(currentActiveSlug(resolveResepId()));
    pop.style.display = "block";
    positionPopover();
    attachScrollListener();
    paintButton(currentActiveSlug(resolveResepId()));
  }
  function closePopover() {
    detachScrollListener();
    const pop = document.getElementById(POP_ID);
    if (pop && pop.style.display !== "none") pop.style.display = "none";
    const btn = document.getElementById(BTN_ID);
    if (btn) btn.setAttribute("aria-expanded", "false");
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
    if (e.key === "Escape") closePopover();
  }
  function onWindowResize() {
    if (isPopoverOpen()) positionPopover();
  }
  function requestFlush() {
    const now = Date.now();
    if (now - flushRequestedAt < 3e3) return;
    flushRequestedAt = now;
    try {
      const p = chrome.runtime.sendMessage({ type: "MARKS_FLUSH" });
      if (p && typeof p.catch === "function") {
        p.catch(() => void 0);
      }
    } catch {
    }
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
  async function fetchPasienInfo(resepId) {
    if (pasienCache && pasienCache.resepId === resepId && (pasienCache.norm || pasienCache.nama)) {
      return pasienCache;
    }
    const fromDom = pasienFromDom();
    let norm = fromDom.norm;
    let nama = fromDom.nama;
    try {
      const resp = await fetch(
        "/inventory/resep/akses/penerimaan?type=ajax&opsi=data-resep-new&q=1&id=" + encodeURIComponent(resepId),
        { credentials: "include", cache: "no-store" }
      );
      if (resp.ok) {
        const env = await resp.json();
        if (!norm) norm = pickStr(env, "NO_RM", "NORM", "no_rm", "norm");
        if (!nama) nama = pickStr(env, "NAMA_PAS", "NAMA_PASIEN", "nama_pasien", "NAMA");
      }
    } catch {
    }
    if (norm || nama) pasienCache = { resepId, norm, nama };
    return { norm, nama };
  }
  async function applyCentralForResep(resepId, central) {
    for (const slug of FARMASI_SLUGS) {
      const item = loadMarkMap(slug)[resepId];
      const action = decideCentralAction({
        centralHas: !!central[slug],
        localPresent: !!item,
        localFromCentral: !!item?.fromCentral,
        hasUnmark: readUnmarks(slug)[resepId] !== void 0,
        hasPending: (await pendingIds(slug).catch(() => /* @__PURE__ */ new Set())).has(resepId)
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
        alert("[MORBIS Ext] id_resep tidak ditemukan \u2014 buka lewat halaman detail resep pasien.");
      } catch {
      }
      return;
    }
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
    paintAll();
    closePopover();
    void (async () => {
      try {
        const info = await fetchPasienInfo(resepId).catch(() => ({ norm: "", nama: "" }));
        const payload = {
          norm: info.norm || void 0,
          nama: info.nama || void 0,
          user: readPetugas()
        };
        const jobs = [];
        for (const slug of FARMASI_SLUGS) {
          if (slug === next) jobs.push(enqueue(slug, resepId, true, payload));
          else if (presenceBefore[slug]) jobs.push(enqueue(slug, resepId, false, payload));
        }
        const results = await Promise.allSettled(jobs);
        outboxStatus = settledOutboxStatus(results);
        if (results.some((r) => r.status === "fulfilled")) requestFlush();
      } catch {
        outboxStatus = "failed";
      }
      paintAll();
    })();
  }
  function ownHost() {
    try {
      if (!document.body) return null;
      const fieldset = document.createElement("fieldset");
      fieldset.id = OWN_FIELDSET_ID;
      fieldset.style.cssText = "margin-top:6px;";
      fieldset.innerHTML = "<legend>Mark Farmasi</legend>";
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
      if (!document.getElementById(ROW_ID)) mount(false);
      paintAll();
    }, 50);
  }
  function runCopyPrint() {
    const insert = () => {
      try {
        const resepId = parseCopyResepId(typeof location !== "undefined" ? location.search : "");
        if (!resepId) return;
        const html = farmasiMarkPrintHtml(resolveFarmasiMarkLabel(resepId));
        if (!html) return;
        const host = document.querySelector(".halaman") || document.body;
        if (!host) return;
        if (host.querySelector(":scope > .ext-farmasi-mark-wrap")) return;
        const wrap = document.createElement("div");
        wrap.className = "ext-farmasi-mark-wrap";
        wrap.innerHTML = html;
        host.prepend(wrap);
      } catch {
      }
    };
    try {
      if (document.body) insert();
      else document.addEventListener("DOMContentLoaded", insert, { once: true });
    } catch {
      insert();
    }
  }
  function start() {
    if (started) return;
    started = true;
    const gen = ++runGen;
    try {
      const pathname = typeof location !== "undefined" ? location.pathname : "";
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
    } catch {
    }
    try {
      if (typeof MutationObserver !== "undefined" && document.body) {
        observer = new MutationObserver(() => scheduleObservePaint(gen));
        observer.observe(document.body, { childList: true, subtree: true });
      }
    } catch {
      observer = null;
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
    centralCache = null;
    centralFetchedFor = "";
    centralInflightFor = "";
    centralTriedFor = "";
    centralTriedAt = 0;
    pasienCache = null;
    outboxStatus = null;
    detachScrollListener();
    try {
      document.removeEventListener("click", onDocumentClick);
      document.removeEventListener("keydown", onDocumentKeydown);
      window.removeEventListener("resize", onWindowResize);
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
      name: "Mark Farmasi (PRB/Iter)",
      description: "Tandai resep PRB / Iter 1x / Iter 2x di detail/edit resep (badge merah + drop cetak), sinkron lintas-PC",
      match: {
        oneOf: [
          { pathname: "/inventory/resep/penerimaan/detail" },
          { prefix: "/inventory/resep/penerimaan/detail" },
          { pathname: "/inventory/penjualan-resep-edit/detail" },
          { prefix: "/inventory/penjualan-resep-edit/detail" },
          { pathname: "/all-cetak/resep/cetak-copy-resep" },
          { prefix: "/all-cetak/resep/cetak-copy-resep" }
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
