"use strict";
var __morbis_feature = (() => {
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
  function forgetMarkCentral(mark, idVisit, s = store()) {
    const map = loadMarkMap(mark, s);
    if (!map[idVisit]?.fromCentral) return false;
    delete map[idVisit];
    saveMarkMap(mark, map, s);
    return true;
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
  function farmasiMarkListPathMany(slug, ids) {
    return farmasiMarkPath(slug, "list") + "?ids=" + encodeURIComponent(ids.join(","));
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
  function resepPrintTxt(el) {
    return (el?.textContent || "").replace(/\s+/g, " ").trim();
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
          const el = page.querySelector(".t-antrian");
          if (el && el.isConnected) {
            el.textContent = j.queue.queue_number.replace(/^(.*?)(\d+)$/, "$1\n$2");
          }
        }
      } catch {
      }
    })();
  }
  function normalizeResepPrintIds(ids) {
    return normalizePrintIds(ids);
  }
  function startResepPrintMarkLabel(markIds, timeoutMs = 3e3) {
    return resolveFarmasiMarkLabelForPrint(markIds, { timeoutMs });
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

  // src/features/telaahResepPrint.ts
  whenFeatureEnabled("telaahResep", function() {
    "use strict";
    async function apply() {
      const PAGE_GUARD = "ext-telaah-proc";
      const root = document.querySelector(".page") || document.querySelector(".halaman");
      if (!root || root.getAttribute(PAGE_GUARD)) return;
      const page = root;
      const escHtml = (s) => String(s ?? "").replace(
        /[&<>"']/g,
        (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]
      );
      const params = new URLSearchParams(window.location.search);
      const idResepInput = page.querySelector('#id_resep, input[name="id_resep"]');
      const resepId = params.get("id_resep") || params.get("id") || params.get("penjualan") || idResepInput?.value?.trim() || "";
      const markIds = normalizeResepPrintIds([resepId, idResepInput?.value?.trim() ?? ""]);
      const kop = page.querySelector(".kop") || page.querySelector("#head-cetak-logo");
      page.setAttribute(PAGE_GUARD, "1");
      const markLabelPromise = startResepPrintMarkLabel(markIds);
      let headerEl = null;
      if (kop) {
        let logoSrc = "/assets/images/logo/Kota Jambi.png";
        let hospitalName = "RSUD H. ABDUL MANAP";
        let subHtml = "Jl. Sk. Rd. Syahbudin, Mayang Mangurai, Alam Barajo, Kota Jambi<br/>Telp: (0741) 5910190";
        const img = kop.querySelector("img") || document.querySelector("#logo img");
        logoSrc = img?.getAttribute("src") || logoSrc;
        const namaEl = kop.querySelector(".nama") || kop.querySelector("b");
        hospitalName = (namaEl ? resepPrintTxt(namaEl) : "") || hospitalName;
        const alamatLines = Array.from(kop.querySelectorAll(".alamat")).map((el) => resepPrintTxt(el)).filter(Boolean);
        if (alamatLines.length) {
          subHtml = alamatLines.map(escHtml).join("<br/>");
        } else {
          const tmp2 = document.createElement("div");
          tmp2.innerHTML = kop.innerHTML.replace(/<br\s*\/?>/gi, "\n");
          const lines = (tmp2.textContent || "").split("\n").map((l) => l.trim()).filter(Boolean).filter((l) => l !== hospitalName);
          if (lines.length) subHtml = lines.map(escHtml).join("<br/>");
        }
        const tmp = document.createElement("div");
        tmp.innerHTML = buildResepPrintHeader({ logoSrc, hospitalName, subHtml });
        headerEl = tmp.firstElementChild;
        if (headerEl) {
          kop.replaceWith(headerEl);
          installResepPrintFormatStyle();
        }
      }
      attachResepQueueNumber(page, resepId);
      let catatan = "";
      try {
        const detailUrl = "/inventory/resep/detail-v2-refaktor?id=" + encodeURIComponent(resepId);
        const resp = await fetch(detailUrl, {
          credentials: "include",
          signal: AbortSignal.timeout(8e3)
        });
        if (resp.ok) {
          const html = await resp.text();
          const doc = new DOMParser().parseFromString(html, "text/html");
          const inVal = (name) => {
            const el = doc.querySelector("#" + name) || doc.querySelector('input[name="' + name + '"]') || doc.querySelector('input[id*="' + name + '"]') || doc.querySelector("textarea#" + name) || doc.querySelector('textarea[name="' + name + '"]');
            return el?.value?.trim() || "";
          };
          catatan = inVal("catatan") || "";
          if (!catatan) {
            try {
              const envResp = await fetch(
                "/inventory/resep/akses/penerimaan?type=ajax&opsi=data-resep-new&q=1&id=" + encodeURIComponent(resepId),
                { credentials: "include", cache: "no-store", signal: AbortSignal.timeout(8e3) }
              );
              if (envResp.ok) {
                const env = await envResp.json();
                const c = String(env?.CATATAN ?? "").trim();
                if (c) catatan = c;
              }
            } catch {
            }
          }
        }
      } catch {
      }
      const anchor = headerEl?.nextElementSibling ?? page.firstElementChild;
      const installBadge = (label) => {
        try {
          if (label) installFarmasiMarkPrintBadge(page, label, anchor);
          else removeFarmasiMarkPrintBadge(page);
        } catch {
        }
      };
      void markLabelPromise.then(installBadge).catch(() => void 0);
      void startResepPrintMarkLabel(markIds, 8e3).then(installBadge).catch(() => void 0);
      window.addEventListener("beforeprint", () => {
        try {
          installBadge(resolveFarmasiMarkLabelForIds(markIds));
        } catch {
        }
      });
    }
    const run = apply;
    const t0 = Date.now();
    const iv = window.setInterval(() => {
      if (document.documentElement.getAttribute("data-ext-telaah") === "1") {
        window.clearInterval(iv);
        void run().catch(() => {
        });
      } else if (Date.now() - t0 > 5e3) {
        window.clearInterval(iv);
      }
    }, 200);
  });
})();
