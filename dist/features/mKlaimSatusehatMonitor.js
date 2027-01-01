"use strict";
var __morbis_feature = (() => {
  // src/features/shared/types.ts
  function getMorbisGlobals() {
    return window;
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
  async function ensureCasemixBase(fetcher = fetch) {
    if (pinnedFallbackBase) return CASEMIX_BASE_FALLBACK;
    const ov = readOverrideBase();
    if (!ov) return CASEMIX_BASE_FALLBACK;
    if (await isCasemixBaseAlive(ov, fetcher)) return ov;
    if (await isCasemixBaseAlive(CASEMIX_BASE_FALLBACK, fetcher)) {
      pinnedFallbackBase = true;
      console.warn("[casemixApi] base override tak terjangkau, pakai fallback sesi ini:", ov);
      return CASEMIX_BASE_FALLBACK;
    }
    return ov;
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
  async function fetchSatusehatMonitoring(args, fetcher = fetch) {
    const id = String(args.id_visit || "").trim();
    if (!id) return null;
    const params = new URLSearchParams({ id_visit: id });
    if (args.sep) params.set("sep", String(args.sep).trim());
    if (args.norm) params.set("norm", String(args.norm).trim());
    return getJson(
      "/api/casemix/satusehat-monitoring?" + params.toString(),
      fetcher
    );
  }

  // src/features/mKlaimSatusehatMonitor.ts
  var g = getMorbisGlobals();
  var PANEL_ID = "ext-satusehat-monitor";
  function qs(sel, root = document) {
    return root.querySelector(sel);
  }
  function esc(s) {
    return String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  function getIdVisit() {
    try {
      return new URLSearchParams(location.search).get("id_visit")?.trim() || "";
    } catch {
      return "";
    }
  }
  function getPageContext() {
    return { idVisit: getIdVisit() };
  }
  function n0(v) {
    return esc(String(Math.trunc(Number(v) || 0)));
  }
  function logStatusLabel(status) {
    switch (status) {
      case "ok":
        return "Terkirim";
      case "error":
        return "Gagal";
      case "proses":
        return "Proses";
      case "skip":
        return "Dilewati";
      case "revisi":
        return "Revisi";
      default:
        return status || "-";
    }
  }
  function statusPill(status) {
    if (status === "sesuai")
      return '<span class="ssm-pill ssm-pill-ok"><b aria-hidden="true">\u2713</b> Sesuai</span>';
    if (status === "tidak_sesuai")
      return '<span class="ssm-pill ssm-pill-bad"><b aria-hidden="true">!</b> Tidak sesuai</span>';
    return '<span class="ssm-pill ssm-pill-unk"><b aria-hidden="true">\u2026</b> Belum tersedia</span>';
  }
  function fmtSourceCell(v) {
    const value = esc(v?.value || "-");
    const detail = esc(v?.detail || "");
    return `<strong>${value}</strong>${detail ? `<small>${detail}</small>` : ""}`;
  }
  function overallLabel(overall) {
    if (overall === "sesuai") return { text: "Sesuai", cls: "ok", icon: "\u2713" };
    if (overall === "belum_sesuai") return { text: "Belum Sesuai", cls: "bad", icon: "!" };
    return { text: "Belum Lengkap", cls: "warn", icon: "!" };
  }
  function renderPanel(payload, err) {
    const ctx = getPageContext();
    const summary = payload?.summary;
    const ov = overallLabel(summary?.overall);
    const components = payload?.components || [];
    const logs = payload?.logs || [];
    const sources = payload?.sources;
    const rows = components.length ? components.map((c) => {
      const rowCls = c.status === "tidak_sesuai" ? ' class="ssm-row-bad"' : "";
      return `<tr${rowCls}>
            <td><strong>${esc(c.name)}</strong><small>${esc(c.subtitle || "")}</small></td>
            <td>${fmtSourceCell(c.rme)}</td>
            <td>${fmtSourceCell(c.satusehat)}</td>
            <td>${fmtSourceCell(c.eklaim)}</td>
            <td>${statusPill(c.status)}</td>
          </tr>`;
    }).join("") : `<tr><td colspan="5" class="ssm-empty">${err ? esc(err) : "Data monitoring belum tersedia."}</td></tr>`;
    const logHtml = logs.length ? logs.slice(0, 8).map(
      (l) => `<li>
            <span class="ssm-log-dot ${esc(l.status || "neutral")}" aria-hidden="true"></span>
            <time translate="no">${esc(l.at || "-")}</time>
            <div><strong>${esc(l.title || "-")}</strong><small>${esc(l.detail || "")}</small></div>
            <span class="ssm-pill ${l.status === "ok" ? "ssm-pill-ok" : l.status === "error" ? "ssm-pill-bad" : "ssm-pill-unk"}">${esc(logStatusLabel(l.status))}</span>
          </li>`
    ).join("") : '<li class="ssm-log-empty">Belum ada log kirim/verifikasi untuk kunjungan ini.</li>';
    const rmeLabel = !sources?.rme ? "Belum diketahui" : sources.rme.available ? sources.rme.last_at || "Data tersedia" : "Belum terhubung";
    const ready = summary?.ready_for_claim;
    const actionNote = !payload ? "Tidak dapat memuat data monitoring. Periksa koneksi ke Reports API." : ready ? "Semua komponen relevan sudah sesuai. Data siap dilanjutkan ke proses klaim (bukan jaminan klaim disetujui)." : !summary ? "Ringkasan monitoring belum tersedia. Klik Bandingkan Ulang untuk memuat ulang." : `Masih ada ${Number(summary.mismatch) || 0} komponen tidak sesuai dan ${Number(summary.unknown) || 0} komponen belum tersedia. Sinkronkan sebelum klaim dilanjutkan.`;
    const reportsHref = resolveCasemixBase().replace(/\/+$/, "") + "/admin/satusehat-readiness";
    return `
  <div class="ssm-wrap card" id="${PANEL_ID}" data-ext-ui="satusehat-monitor" data-id-visit="${esc(ctx.idVisit)}">
    <div class="ssm-head">
      <div>
        <p class="ssm-eyebrow">MONITORING PER KUNJUNGAN</p>
        <h3 class="ssm-title">Monitoring Keselarasan RME \u2013 SATUSEHAT \u2013 E-Klaim</h3>
        <p class="ssm-sub">Bandingkan RME terbaru, data yang diterima SATUSEHAT, dan E-Klaim setelah revisi sebelum klaim dilanjutkan.</p>
      </div>
      <div class="ssm-head-actions">
        <button type="button" class="ssm-btn ssm-btn-light" id="ssm-refresh"><span aria-hidden="true">\u21BB</span> Bandingkan Ulang</button>
        <a class="ssm-btn ssm-btn-light" id="ssm-open-reports" href="${esc(reportsHref)}" target="_blank" rel="noopener">Buka Reports <span class="ssm-sr-only">(tab baru)</span></a>
      </div>
    </div>

    <div class="ssm-summary">
      <div class="ssm-overall">
        <div class="ssm-overall-icon ${ov.cls}" aria-hidden="true">${ov.icon}</div>
        <div>
          <span class="ssm-label">Status keselarasan data</span>
          <div class="ssm-overall-title ${ov.cls}">${ov.text}</div>
          <div class="ssm-overall-meta"><strong>${n0(summary?.matched)}</strong> dari <strong>${n0(summary?.total)}</strong> komponen sesuai
            ${summary?.mismatch ? ` \xB7 <strong class="ssm-red">${n0(summary.mismatch)}</strong> perlu sinkronisasi` : ""}
            ${summary?.unknown ? ` \xB7 <strong class="ssm-amber">${n0(summary.unknown)}</strong> belum tersedia` : ""}
          </div>
        </div>
      </div>
      <div class="ssm-metrics">
        <div class="ssm-metric blue"><span class="ssm-metric-icon" aria-hidden="true">\u25A3</span><div><span>RME Terbaru</span><strong translate="no">${esc(rmeLabel)}</strong><small>${esc(sources?.rme?.label || "Sumber SIMRS/RME")}</small></div></div>
        <div class="ssm-metric green"><span class="ssm-metric-icon" aria-hidden="true">\u2601</span><div><span>SATUSEHAT Diterima</span><strong translate="no">${esc(sources?.satusehat?.last_at || "Belum ada")}</strong><small>${esc(sources?.satusehat?.label || "Status kirim SATUSEHAT")}</small></div></div>
        <div class="ssm-metric purple"><span class="ssm-metric-icon" aria-hidden="true">\u2713</span><div><span>E-Klaim Setelah Revisi</span><strong translate="no">${esc(sources?.eklaim?.last_at || "Belum ada")}</strong><small>${esc(sources?.eklaim?.label || "Revisi BPJS terakhir")}</small></div></div>
      </div>
    </div>

    <div class="ssm-table-wrap" tabindex="0" role="region" aria-label="Tabel perbandingan komponen">
      <table class="ssm-table">
        <caption class="ssm-sr-only">Perbandingan RME terbaru, SATUSEHAT diterima, dan E-Klaim setelah revisi per komponen.</caption>
        <thead><tr>
          <th scope="col">Komponen</th><th scope="col">RME Terbaru</th><th scope="col">SATUSEHAT Diterima</th><th scope="col">E-Klaim Setelah Revisi</th><th scope="col">Hasil</th>
        </tr></thead>
        <tbody>${rows}</tbody>
      </table>
      <div class="ssm-note"><span class="ssm-info" aria-hidden="true">i</span> Perbandingan memakai status/ketersediaan data yang tercatat. Status 100% hanya jika semua komponen relevan lolos pemeriksaan kesesuaian (bukan jaminan klaim disetujui BPJS).</div>
    </div>

    <div class="ssm-bottom">
      <div class="ssm-log card-like">
        <div class="ssm-card-head"><span>Log Pengiriman & Verifikasi</span><small>ID Visit: <span translate="no">${esc(ctx.idVisit || "-")}</span></small></div>
        <ol class="ssm-log-list">${logHtml}</ol>
      </div>
      <div class="ssm-ready card-like ${ready ? "is-ready" : "not-ready"}">
        <div class="ssm-ready-icon" aria-hidden="true">${ready ? "\u2713" : "!"}</div>
        <div class="ssm-ready-title">Status sebelum klaim</div>
        <div class="ssm-ready-state">${ready ? "Siap dilanjutkan" : "Belum siap dilanjutkan"}</div>
        <p class="ssm-ready-desc">${esc(actionNote)}</p>
        <div class="ssm-progress"><span style="width:${summary && Number(summary.total) > 0 ? Math.round((Number(summary.matched) || 0) / Number(summary.total) * 100) : 0}%"></span></div>
        <div class="ssm-progress-label"><span>Komponen sesuai</span><strong>${n0(summary?.matched)} / ${n0(summary?.total)}</strong></div>
      </div>
    </div>
  </div>`;
  }
  function ensureStyles() {
    injectCSS(
      "ext-satusehat-monitor-style",
      `
  #${PANEL_ID}{margin:14px 0;padding:16px 18px;border:1px solid #dce3ef;border-radius:10px;background:#fff;box-shadow:0 2px 6px rgba(19,37,80,.04);font-size:13px;color:#15213a}
  #${PANEL_ID} .ssm-head{display:flex;justify-content:space-between;gap:16px;align-items:flex-start;margin-bottom:14px;flex-wrap:wrap}
  #${PANEL_ID} .ssm-eyebrow{margin:0 0 4px;color:#2468d8;font-size:10px;font-weight:800;letter-spacing:1px}
  #${PANEL_ID} .ssm-title{margin:0;color:#10205d;font-size:20px;line-height:1.25;text-wrap:balance}
  #${PANEL_ID} .ssm-sub{margin:6px 0 0;color:#66738b;font-size:12px}
  #${PANEL_ID} .ssm-head-actions{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
  #${PANEL_ID} .ssm-btn{display:inline-flex;align-items:center;gap:6px;padding:8px 12px;border-radius:7px;border:1px solid #ccd6e5;background:#fff;color:#40506d;font-size:12px;font-weight:700;cursor:pointer;text-decoration:none}
  #${PANEL_ID} .ssm-btn:hover{filter:brightness(.97)}
  #${PANEL_ID} .ssm-summary{display:grid;grid-template-columns:minmax(240px,.9fr) minmax(0,2.1fr);gap:14px;padding:12px 0;border-top:1px solid #e7ebf2;border-bottom:1px solid #e7ebf2;margin-bottom:14px}
  #${PANEL_ID} .ssm-overall{display:flex;gap:12px;align-items:center;padding-right:14px;border-right:1px solid #e7ebf2}
  #${PANEL_ID} .ssm-overall-icon{width:42px;height:42px;border-radius:50%;display:grid;place-items:center;color:#fff;font-size:22px;font-weight:800;flex:0 0 42px}
  #${PANEL_ID} .ssm-overall-icon.warn{background:#e99519;box-shadow:0 0 0 4px #fff4df}
  #${PANEL_ID} .ssm-overall-icon.bad{background:#d92d36;box-shadow:0 0 0 4px #ffe8e8}
  #${PANEL_ID} .ssm-overall-icon.ok{background:#079b5a;box-shadow:0 0 0 4px #e7f8ef}
  #${PANEL_ID} .ssm-label{display:block;color:#66738b;font-size:11px;margin-bottom:4px}
  #${PANEL_ID} .ssm-overall-title{font-size:20px;font-weight:800;margin-bottom:4px}
  #${PANEL_ID} .ssm-overall-title.warn{color:#b45309}
  #${PANEL_ID} .ssm-overall-title.bad{color:#c22c2c}
  #${PANEL_ID} .ssm-overall-title.ok{color:#087846}
  #${PANEL_ID} .ssm-overall-meta{font-size:12px;color:#4a5870}
  #${PANEL_ID} .ssm-red{color:#d92d36} #${PANEL_ID} .ssm-amber{color:#c77b12}
  #${PANEL_ID} .ssm-metrics{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}
  #${PANEL_ID} .ssm-metric{display:flex;gap:10px;align-items:center;padding:10px 12px;border-radius:8px;border:1px solid #dce3ef;min-width:0}
  #${PANEL_ID} .ssm-metric.blue{background:#edf4ff;border-color:#cfe0ff}
  #${PANEL_ID} .ssm-metric.green{background:#e7f8ef;border-color:#c5eed8}
  #${PANEL_ID} .ssm-metric.purple{background:#f3efff;border-color:#ded2ff}
  #${PANEL_ID} .ssm-metric-icon{font-size:20px;line-height:1}
  #${PANEL_ID} .ssm-metric>div>span{display:block;font-size:11px;font-weight:700;color:#34415d;margin-bottom:4px}
  #${PANEL_ID} .ssm-metric strong{display:block;font-size:12px;color:#17264a}
  #${PANEL_ID} .ssm-metric small{display:block;font-size:10px;color:#55667f;margin-top:3px}
  #${PANEL_ID} .ssm-table-wrap{overflow-x:auto;border:1px solid #e7ebf2;border-radius:8px}
  #${PANEL_ID} .ssm-table-wrap:focus-visible{outline:2px solid #2468d8;outline-offset:2px}
  #${PANEL_ID} .ssm-table{width:100%;border-collapse:collapse;min-width:760px}
  #${PANEL_ID} .ssm-table th{background:#f0f3f9;color:#384762;font-size:11px;font-weight:800;padding:10px 12px;border-bottom:1px solid #dce3ef;text-align:left}
  #${PANEL_ID} .ssm-table td{padding:10px 12px;border-bottom:1px solid #e7ebf2;vertical-align:middle;font-size:12px}
  #${PANEL_ID} .ssm-table td strong{display:block;color:#25334f}
  #${PANEL_ID} .ssm-table td small{display:block;color:#5b6880;font-size:10px;margin-top:3px}
  #${PANEL_ID} .ssm-row-bad{background:#fff1f1}
  #${PANEL_ID} .ssm-row-bad td strong{color:#a61e27}
  #${PANEL_ID} .ssm-pill{display:inline-flex;align-items:center;gap:5px;padding:4px 9px;border-radius:20px;font-size:10px;font-weight:800;white-space:nowrap}
  #${PANEL_ID} .ssm-pill-ok{color:#087846;background:#def7e9}
  #${PANEL_ID} .ssm-pill-bad{color:#b4232b;background:#ffe1e2}
  #${PANEL_ID} .ssm-pill-unk{color:#52617a;background:#edf1f6}
  #${PANEL_ID} .ssm-note{display:flex;gap:8px;align-items:center;padding:10px 12px;background:#fbfcfe;border-top:1px solid #e7ebf2;color:#66738b;font-size:10px}
  #${PANEL_ID} .ssm-info{width:16px;height:16px;border-radius:50%;background:#5483c9;color:#fff;display:grid;place-items:center;font-weight:800;font-size:10px;flex:0 0 16px}
  #${PANEL_ID} .ssm-bottom{display:grid;grid-template-columns:minmax(0,2fr) minmax(260px,.9fr);gap:14px;margin-top:14px}
  #${PANEL_ID} .card-like{border:1px solid #e7ebf2;border-radius:8px;background:#fff}
  #${PANEL_ID} .ssm-card-head{display:flex;justify-content:space-between;gap:10px;padding:10px 12px;border-bottom:1px solid #e7ebf2;font-weight:700;color:#18284c}
  #${PANEL_ID} .ssm-card-head small{color:#66738b;font-weight:500}
  #${PANEL_ID} .ssm-log-list{list-style:none;margin:0;padding:0}
  #${PANEL_ID} .ssm-log-list li{display:grid;grid-template-columns:14px 150px minmax(0,1fr) auto;gap:10px;align-items:start;padding:10px 12px;border-bottom:1px solid #eef2f6;font-size:11px}
  #${PANEL_ID} .ssm-log-list li:last-child{border-bottom:0}
  #${PANEL_ID} .ssm-log-dot{width:9px;height:9px;border-radius:50%;background:#94a3b8;margin-top:4px}
  #${PANEL_ID} .ssm-log-dot.ok{background:#079b5a} #${PANEL_ID} .ssm-log-dot.error{background:#d92d36} #${PANEL_ID} .ssm-log-dot.revisi{background:#2468d8}
  #${PANEL_ID} .ssm-log-list time{color:#66738b;white-space:nowrap}
  #${PANEL_ID} .ssm-log-list strong{display:block;color:#25334f}
  #${PANEL_ID} .ssm-log-list small{display:block;color:#5b6880;margin-top:2px}
  #${PANEL_ID} .ssm-log-empty{padding:14px 12px;color:#66738b}
  #${PANEL_ID} .ssm-ready{padding:18px 16px;text-align:center}
  #${PANEL_ID} .ssm-ready-icon{width:38px;height:38px;border-radius:50%;margin:0 auto 10px;display:grid;place-items:center;background:#e99519;color:#fff;font-size:20px;font-weight:800}
  #${PANEL_ID} .ssm-ready.is-ready .ssm-ready-icon{background:#079b5a}
  #${PANEL_ID} .ssm-ready-title{font-size:14px;font-weight:800;color:#18284c}
  #${PANEL_ID} .ssm-ready-state{font-size:18px;font-weight:800;margin:6px 0;color:#c22c2c}
  #${PANEL_ID} .ssm-ready.is-ready .ssm-ready-state{color:#087846}
  #${PANEL_ID} .ssm-ready-desc{font-size:11px;color:#66738b;line-height:1.5;margin:0 0 12px}
  #${PANEL_ID} .ssm-progress{height:8px;background:#edf1f6;border-radius:999px;overflow:hidden}
  #${PANEL_ID} .ssm-progress span{display:block;height:100%;background:linear-gradient(90deg,#2fbf7a,#079b5a)}
  #${PANEL_ID} .ssm-progress-label{display:flex;justify-content:space-between;margin-top:8px;font-size:11px;color:#52617a}
  #${PANEL_ID} .ssm-empty{padding:18px;text-align:center;color:#66738b}
  #${PANEL_ID} .ssm-sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;border:0}
  #${PANEL_ID} .ssm-btn{touch-action:manipulation;-webkit-tap-highlight-color:transparent}
  #${PANEL_ID} .ssm-btn:focus-visible{outline:2px solid #2468d8;outline-offset:2px}
  #${PANEL_ID} .ssm-metric>div{min-width:0}
  #${PANEL_ID} .ssm-table td small,#${PANEL_ID} .ssm-table td strong,#${PANEL_ID} .ssm-metric strong,#${PANEL_ID} .ssm-log-list small{overflow-wrap:anywhere}
  #${PANEL_ID} .ssm-overall-meta,#${PANEL_ID} .ssm-metric strong,#${PANEL_ID} .ssm-progress-label,#${PANEL_ID} .ssm-log-list time{font-variant-numeric:tabular-nums}
  @media (max-width: 1100px){#${PANEL_ID} .ssm-summary,#${PANEL_ID} .ssm-bottom{grid-template-columns:1fr}#${PANEL_ID} .ssm-overall{border-right:0;border-bottom:1px solid #e7ebf2;padding:0 0 12px}}
  @media (max-width: 800px){#${PANEL_ID} .ssm-metrics{grid-template-columns:1fr}#${PANEL_ID} .ssm-log-list li{grid-template-columns:14px 1fr;grid-auto-rows:auto}#${PANEL_ID} .ssm-log-list time{grid-column:2}#${PANEL_ID} .ssm-log-list li>div{grid-column:2}}
  `
    );
  }
  function contentTarget(container) {
    let el = container.querySelector(".ssm-content");
    if (!el) {
      el = document.createElement("div");
      el.className = "ssm-content";
      container.appendChild(el);
    }
    return el;
  }
  async function loadAndRender(container, opts) {
    const target = contentTarget(container);
    const setLive = (msg) => {
      const live = container.querySelector(`#${PANEL_ID}-live`);
      if (live) live.textContent = msg;
    };
    const ctx = getPageContext();
    if (!ctx.idVisit) {
      const msg = "ID visit tidak ditemukan di halaman ini. Buka halaman ini dari daftar klaim M-KLAIM, lalu coba lagi.";
      target.innerHTML = renderPanel(null, msg);
      setLive(msg);
      wireActions(target, container);
      return;
    }
    container.setAttribute("aria-busy", "true");
    setLive("Memuat monitoring keselarasan data\u2026");
    target.innerHTML = '<div class="ssm-empty">Memuat monitoring keselarasan data\u2026</div>';
    try {
      await ensureCasemixBase();
      const payload = await fetchSatusehatMonitoring({ id_visit: ctx.idVisit });
      const effective = payload && payload.ok === false ? null : payload;
      target.innerHTML = renderPanel(
        effective,
        effective ? void 0 : "API Reports tidak merespons / belum terhubung."
      );
      setLive(
        effective ? `Data monitoring dimuat. ${Number(effective.summary?.matched) || 0} dari ${Number(effective.summary?.total) || 0} komponen sesuai.` : "Data monitoring belum tersedia. Periksa koneksi ke Reports API."
      );
    } catch (e) {
      target.innerHTML = renderPanel(null, e instanceof Error ? e.message : "Gagal memuat data.");
      setLive("Gagal memuat data monitoring.");
    } finally {
      container.removeAttribute("aria-busy");
    }
    wireActions(target, container);
    if (opts?.restoreFocus) {
      target.querySelector("#ssm-refresh")?.focus();
    }
  }
  function wireActions(content, root) {
    const refresh = content.querySelector("#ssm-refresh");
    refresh?.addEventListener("click", (e) => {
      e.preventDefault();
      void loadAndRender(root, { restoreFocus: true });
    });
    const open = content.querySelector("#ssm-open-reports");
    if (open) {
      open.target = "_blank";
      open.rel = "noopener";
      void ensureCasemixBase().then((base) => {
        const b = base.replace(/\/+$/, "");
        if (open.href !== b + "/admin/satusehat-readiness") {
          open.href = b + "/admin/satusehat-readiness";
        }
      }).catch(() => {
        if (open.href.startsWith("#")) {
          open.href = "";
        }
      });
    }
  }
  function findAnchor() {
    const candidates = [
      "#ext-resume-history-root",
      "#ext-mklaim-verif-log",
      ".card-body",
      ".content-wrapper .content",
      ".container-fluid",
      "main"
    ];
    for (const sel of candidates) {
      const el = qs(sel);
      if (el) return el;
    }
    return document.body;
  }
  var mountStarted = false;
  function mount() {
    if (mountStarted) return;
    mountStarted = true;
    if (document.getElementById(PANEL_ID + "-container")) return;
    const idVisit = getIdVisit();
    if (!idVisit) return;
    ensureStyles();
    const anchor = findAnchor();
    if (!anchor) return;
    const container = document.createElement("div");
    container.id = PANEL_ID + "-container";
    container.setAttribute("data-ext-ui", "satusehat-monitor-root");
    const live = document.createElement("p");
    live.className = "ssm-sr-only";
    live.id = PANEL_ID + "-live";
    live.setAttribute("role", "status");
    container.appendChild(live);
    const content = document.createElement("div");
    content.className = "ssm-content";
    container.appendChild(content);
    if (anchor.id === "ext-resume-history-root") {
      anchor.parentElement?.insertBefore(container, anchor);
    } else if (anchor.classList.contains("card-body") || anchor.classList.contains("content")) {
      anchor.insertBefore(container, anchor.firstChild);
    } else {
      anchor.insertBefore(container, anchor.firstChild);
    }
    void loadAndRender(container);
  }
  function start() {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", mount, { once: true });
    } else {
      mount();
    }
  }
  if (typeof g.featureModules !== "undefined") {
    g.featureModules["satusehatKlaimMonitor"] = {
      id: "satusehatKlaimMonitor",
      name: "Monitoring Keselarasan RME\u2013SATUSEHAT\u2013E-Klaim",
      description: "Bandingkan RME terbaru, data SATUSEHAT diterima, dan E-Klaim setelah revisi sebelum klaim dilanjutkan (admin/casemix).",
      match: {
        oneOf: [{ pathname: "/v2/m-klaim/detail" }, { prefix: "/v2/m-klaim/detail" }]
      },
      run: () => start()
    };
  }
  whenFeatureEnabled("satusehatKlaimMonitor", start);
})();
