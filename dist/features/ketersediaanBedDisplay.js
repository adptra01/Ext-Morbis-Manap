"use strict";
var __morbis_feature = (() => {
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

  // src/features/ketersediaanBedDisplay.ts
  var ROOT_ID = "ext-bed-board";
  var POLL_SISA_MS = 3e4;
  var POLL_TAMPUNG_MS = 36e5;
  var CLOCK_MS = 1e3;
  var STATUS_LABEL = {
    available: "Tersedia",
    limited: "Terbatas",
    full: "Penuh",
    inactive: "Tidak aktif"
  };
  function toInt(value) {
    if (typeof value === "number" && Number.isFinite(value)) return Math.trunc(value);
    if (typeof value !== "string") return null;
    const t = value.trim();
    if (!/^-?\d+$/.test(t)) return null;
    const n = Number(t);
    return Number.isFinite(n) ? Math.trunc(n) : null;
  }
  function text(value) {
    return typeof value === "string" ? value.trim() : "";
  }
  function statusOf(room) {
    if (room.tampung <= 0) return "inactive";
    if (room.sisa <= 0) return "full";
    const ratio = room.sisa / room.tampung;
    if (room.sisa <= 2 || ratio <= 0.2) return "limited";
    return "available";
  }
  function normalizeName(value) {
    return value.replace(/\s+/g, " ").trim();
  }
  function parseInitialRooms() {
    const nodes = Array.from(document.querySelectorAll('[id^="outer_"]'));
    const rooms = [];
    for (const node of nodes) {
      const m = /^outer_(\d+)_(\d+)$/.exec(node.id);
      if (!m) continue;
      const idUnit = m[1];
      const idKelas = m[2];
      const nameEl = node.querySelector("p");
      const rawName = (nameEl?.textContent || "").replace(/\s+/g, " ").trim();
      const br = nameEl?.querySelector("br");
      let room = "";
      let kelas = "";
      if (br && nameEl) {
        const parts = [];
        nameEl.childNodes.forEach((n) => {
          if (n.nodeName === "BR") parts.push("\n");
          else parts.push(n.textContent || "");
        });
        const [a, b] = parts.join("").split("\n").map((s) => normalizeName(s));
        room = a || rawName;
        kelas = b || "";
      } else {
        const km = rawName.match(/^(.*?)(Kelas\s+.+)$/i);
        room = normalizeName(km?.[1] || rawName || "Ruang");
        kelas = normalizeName(km?.[2] || "");
      }
      const sisa = toInt(node.querySelector(`#sisa_${idUnit}_${idKelas}`)?.textContent) ?? 0;
      const tampungRaw = node.querySelector(`#tampung_${idUnit}_${idKelas}`)?.textContent || "";
      const tampung = toInt(tampungRaw.replace(/[^\d-]/g, "")) ?? 0;
      rooms.push({
        key: `${idUnit}_${idKelas}`,
        idUnit,
        idKelas,
        room: room || "Ruang",
        kelas: kelas || "Kelas -",
        sisa,
        tampung
      });
    }
    return dedupeRooms(rooms);
  }
  function dedupeRooms(rooms) {
    const map = /* @__PURE__ */ new Map();
    for (const r of rooms) map.set(r.key, r);
    return [...map.values()];
  }
  function applySisa(rooms, payload) {
    if (!Array.isArray(payload)) return rooms;
    const byKey = new Map(rooms.map((r) => [r.key, { ...r }]));
    for (const item of payload) {
      if (!item || typeof item !== "object") continue;
      const rec = item;
      const idUnit = text(rec.ID_UNIT);
      const idKelas = text(rec.ID_KELAS);
      const sisa = toInt(rec.SISA);
      if (!idUnit || !idKelas || sisa === null) continue;
      const key = `${idUnit}_${idKelas}`;
      const existing = byKey.get(key);
      if (existing) existing.sisa = sisa;
      else
        byKey.set(key, {
          key,
          idUnit,
          idKelas,
          room: `Ruang ${idUnit}`,
          kelas: `Kelas ${idKelas}`,
          sisa,
          tampung: 0
        });
    }
    return [...byKey.values()];
  }
  function applyTampung(rooms, payload) {
    if (!Array.isArray(payload)) return rooms;
    const byKey = new Map(rooms.map((r) => [r.key, { ...r }]));
    for (const item of payload) {
      if (!item || typeof item !== "object") continue;
      const rec = item;
      const idUnit = text(rec.ID_UNIT);
      const idKelas = text(rec.ID_KELAS);
      const tampung = toInt(rec.TAMPUNG);
      if (!idUnit || !idKelas || tampung === null) continue;
      const key = `${idUnit}_${idKelas}`;
      const existing = byKey.get(key);
      if (existing) existing.tampung = tampung;
      else
        byKey.set(key, {
          key,
          idUnit,
          idKelas,
          room: `Ruang ${idUnit}`,
          kelas: `Kelas ${idKelas}`,
          sisa: 0,
          tampung
        });
    }
    return [...byKey.values()];
  }
  function visibleRooms(state) {
    const q = (state.query || "").toLocaleLowerCase("id-ID").trim();
    return state.rooms.filter((r) => {
      if (state.kelas !== "all" && r.kelas !== state.kelas) return false;
      const st = statusOf(r);
      if (state.status !== "all" && st !== state.status) return false;
      if (q) {
        const hay = `${r.room || ""} ${r.kelas || ""}`.toLocaleLowerCase("id-ID");
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }
  function summarize(rooms) {
    let tersedia = 0;
    let kapasitas = 0;
    let penuh = 0;
    let terbatas = 0;
    for (const r of rooms) {
      if (r.tampung <= 0) continue;
      tersedia += Math.max(0, r.sisa);
      kapasitas += Math.max(0, r.tampung);
      const st = statusOf(r);
      if (st === "full") penuh += 1;
      if (st === "limited") terbatas += 1;
    }
    return { tersedia, kapasitas, penuh, terbatas, unit: rooms.filter((r) => r.tampung > 0).length };
  }
  function fmtClock(d) {
    return d.toLocaleTimeString("id-ID", { hour12: false });
  }
  function fmtDate(d) {
    return d.toLocaleDateString("id-ID", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric"
    });
  }
  function el(tag, cls, textContent) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (textContent !== void 0) node.textContent = textContent;
    return node;
  }
  var fontRequested = false;
  function ensureFonts() {
    if (fontRequested || document.getElementById("pq-bed-fonts")) return;
    fontRequested = true;
    const head = document.head || document.documentElement;
    const pre1 = el("link");
    pre1.rel = "preconnect";
    pre1.href = "https://fonts.googleapis.com";
    const pre2 = el("link");
    pre2.rel = "preconnect";
    pre2.href = "https://fonts.gstatic.com";
    pre2.crossOrigin = "anonymous";
    const css = el("link");
    css.id = "pq-bed-fonts";
    css.rel = "stylesheet";
    css.href = "https://fonts.googleapis.com/css2?family=Rethink+Sans:wght@400..700&display=swap";
    head.append(pre1, pre2, css);
  }
  var CSS = `
html.pq-bed-active body > *:not(#${ROOT_ID}) { display:none !important; }
#${ROOT_ID}{
  --bg:#F3F1EC; --card:#FFFFFF; --surface:#E9E5DC;
  --ink:#1D2530; --muted:#5A6270;
  --line:rgba(29,37,48,.13); --line-strong:rgba(29,37,48,.24);
  --accent:#2C5877; --accent-ink:#FFFFFF;
  --ok:#2E6B4F; --ok-bg:#EDF5F0;
  --warn:#9A6A1F; --warn-bg:#F7F1E6;
  --bad:#A1493B; --bad-bg:#F8EEEC;
  --off:#7A8088; --off-bg:#EFEDEA;
  --r:20px; --rs:10px;
  position:fixed; inset:0; z-index:2147483000;
  display:grid; grid-template-rows:auto auto minmax(0,1fr) auto;
  background:var(--bg); color:var(--ink); overflow:hidden;
  font-family:"Rethink Sans","Segoe UI Variable Text","Segoe UI",system-ui,sans-serif;
  font-variant-numeric:tabular-nums; font-feature-settings:"tnum" 1;
  -webkit-font-smoothing:antialiased;
}
#${ROOT_ID} *, #${ROOT_ID} *::before, #${ROOT_ID} *::after { box-sizing:border-box; }
.bed-header{display:flex;align-items:center;justify-content:space-between;gap:20px;padding:18px 24px 16px;border-bottom:1px solid var(--line);height:auto;flex-wrap:wrap}
.bed-brand{display:flex;align-items:center;gap:14px;min-width:0;flex:0 1 auto}
.bed-logo{width:52px;height:52px;object-fit:contain;flex:none}
.bed-brand-text{min-width:0}
.bed-brand .eyebrow{display:block;margin-bottom:4px;font-size:13px;font-weight:500;color:var(--muted)}
.bed-brand h1{margin:0;padding-left:0;text-align:left;font-size:clamp(24px,1.4vw + 10px,36px);font-weight:500;line-height:1.04;letter-spacing:-.032em}
.bed-clock{text-align:right}
.bed-clock strong{display:block;font-size:clamp(30px,3.6vmin,48px);font-weight:600;line-height:1;letter-spacing:-.035em;color:var(--ink)}
.bed-clock span{display:block;margin-top:4px;font-size:12px;color:var(--muted)}
.bed-right{display:flex;align-items:center;gap:20px;flex-wrap:wrap}
.bed-clock{text-align:right}
.bed-actions{display:flex;gap:8px;padding-left:20px;border-left:1px solid var(--line)}
.bed-btn{height:40px;padding:0 14px;border:1px solid var(--line-strong);background:transparent;color:var(--ink);border-radius:10px;font:500 13px/1 inherit;cursor:pointer;transition:background .16s,border-color .16s,transform .16s}
.bed-btn:hover{background:var(--surface)}
.bed-btn:active{transform:scale(.98)}
.bed-btn:focus-visible,.bed-tab:focus-visible,.bed-search:focus-visible,.bed-select:focus-visible{outline:2px solid var(--accent);outline-offset:2px}

.bed-toolbar{display:flex;align-items:center;gap:12px;padding:12px 24px;border-bottom:1px solid var(--line);flex-wrap:wrap}
.bed-summary{display:flex;gap:8px;flex-wrap:wrap;margin-right:auto}
.bed-chip{display:inline-flex;align-items:center;gap:8px;padding:8px 12px;border:1px solid var(--line);border-radius:999px;background:var(--card);font-size:13px;color:var(--muted)}
.bed-chip strong{font-size:15px;font-weight:600;color:var(--ink);letter-spacing:-.01em}
.bed-chip.ok strong{color:var(--ok)} .bed-chip.warn strong{color:var(--warn)} .bed-chip.bad strong{color:var(--bad)}
.bed-filters{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.bed-search,.bed-select{height:38px;padding:0 12px;border:1px solid var(--line-strong);border-radius:10px;background:var(--card);color:var(--ink);font:500 13px/1 inherit}
.bed-search{width:min(280px,40vw)}
.bed-select{padding-right:30px}
.bed-search::placeholder{color:var(--muted)}
.bed-tabs{display:flex;gap:2px}
.bed-tab{height:38px;padding:0 12px;border:1px solid transparent;border-radius:10px;background:transparent;color:var(--muted);font:500 13px/1 inherit;cursor:pointer;transition:all .16s}
.bed-tab:hover{color:var(--ink);background:var(--surface)}
.bed-tab[aria-pressed="true"]{color:var(--ink);background:var(--card);border-color:var(--line-strong)}

.bed-main{min-height:0;overflow:auto;padding:16px 24px 10px}
.bed-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:14px;align-content:start}
.bed-card{display:flex;flex-direction:column;min-width:0;background:var(--card);border:1px solid var(--line);border-radius:var(--r);padding:16px 18px;transition:transform .18s,border-color .18s}
.bed-card:hover{transform:translateY(-2px);border-color:var(--line-strong)}
.bed-card-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;margin-bottom:14px}
.bed-room{margin:0;font-size:17px;font-weight:500;line-height:1.2;letter-spacing:-.02em;color:var(--ink)}
.bed-kelas{margin-top:4px;font-size:13px;color:var(--muted)}
.bed-badge{display:inline-flex;align-items:center;gap:6px;padding:5px 10px;border-radius:999px;font-size:12px;font-weight:500;white-space:nowrap;border:1px solid transparent}
.bed-badge::before{content:"";width:6px;height:6px;border-radius:50%;background:currentColor}
.bed-badge.available{color:var(--ok);background:var(--ok-bg);border-color:rgba(46,107,79,.12)}
.bed-badge.limited{color:var(--warn);background:var(--warn-bg);border-color:rgba(154,106,31,.12)}
.bed-badge.full{color:var(--bad);background:var(--bad-bg);border-color:rgba(161,73,59,.12)}
.bed-badge.inactive{color:var(--off);background:var(--off-bg);border-color:rgba(122,128,136,.12)}

.bed-numrow{display:flex;align-items:flex-end;justify-content:space-between;gap:16px;margin-bottom:10px}
.bed-num{font-size:clamp(40px,4.2vw,56px);font-weight:500;line-height:.95;letter-spacing:-.045em;color:var(--ink)}
.bed-card.full .bed-num{color:var(--bad)}
.bed-card.inactive .bed-num{color:var(--off)}
.bed-cap{text-align:right;font-size:13px;color:var(--muted);padding-bottom:4px}
.bed-cap strong{display:block;font-size:20px;font-weight:500;color:var(--ink);letter-spacing:-.02em}
.bed-bar{height:6px;background:#E7E2D9;border-radius:999px;overflow:hidden;margin-bottom:10px}
.bed-bar > span{display:block;height:100%;border-radius:999px;background:var(--accent);transition:width .4s ease}
.bed-card.available .bed-bar > span{background:var(--ok)}
.bed-card.limited .bed-bar > span{background:var(--warn)}
.bed-card.full .bed-bar > span{background:var(--bad)}
.bed-card.inactive .bed-bar > span{background:var(--off)}
.bed-meta{display:flex;justify-content:space-between;gap:10px;font-size:12px;color:var(--muted)}
.bed-meta strong{color:var(--ink);font-weight:500}

.bed-empty{padding:40px 24px;text-align:center;color:var(--muted);font-size:15px;border:1px dashed var(--line-strong);border-radius:var(--r);background:rgba(255,255,255,.35)}
.bed-footer{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:12px 24px;border-top:1px solid var(--line);font-size:13px;color:var(--muted)}
.bed-footer .sum{color:var(--ink)}

@media (max-width:1100px){
  .bed-header{padding:14px 16px;gap:16px}
  .bed-actions{padding-left:16px}
  .bed-toolbar,.bed-main,.bed-footer{padding-left:16px;padding-right:16px}
}
@media (max-width:760px){
  .bed-header{flex-wrap:wrap;padding:16px}
  .bed-clock{margin-left:0;text-align:left}
  .bed-actions{padding-left:0;border-left:0}
  .bed-search,.bed-select{width:100%}
  .bed-grid{grid-template-columns:1fr}
  .bed-logo{width:42px;height:42px}
  .bed-brand h1{font-size:22px}
}
@media (prefers-reduced-motion: reduce){
  .bed-card,.bed-btn,.bed-tab,.bed-bar > span{transition:none}
  .bed-card:hover{transform:none}
}
`;
  function mount() {
    if (document.getElementById(ROOT_ID)) return;
    ensureFonts();
    const state = {
      rooms: [],
      query: "",
      kelas: "all",
      status: "all",
      failed: false,
      lastSync: null
    };
    const root = el("div");
    root.id = ROOT_ID;
    root.setAttribute("role", "application");
    root.setAttribute("aria-label", "Papan ketersediaan tempat tidur");
    const style = el("style");
    style.textContent = CSS;
    root.appendChild(style);
    const header = el("header", "bed-header");
    const brand = el("div", "bed-brand");
    const logo = el("img", "bed-logo");
    logo.src = "/assets/images/logo/Kota%20Jambi.png";
    logo.alt = "Logo RSUD H. Abdul Manap";
    logo.loading = "eager";
    logo.decoding = "async";
    logo.addEventListener("error", () => {
      logo.style.display = "none";
    }, { once: true });
    const brandText = el("div", "bed-brand-text");
    brandText.append(el("span", "eyebrow", "RSUD H. Abdul Manap"), el("h1", void 0, "Ketersediaan tempat tidur"));
    brand.append(logo, brandText);
    const clock = el("div", "bed-clock");
    const clockTime = el("strong", void 0, "--:--:--");
    const clockDate = el("span", void 0, "-");
    clock.append(clockTime, clockDate);
    const actions = el("div", "bed-actions");
    const fullBtn = el("button", "bed-btn", "Layar penuh");
    fullBtn.type = "button";
    actions.append(fullBtn);
    const right = el("div", "bed-right");
    right.append(clock, actions);
    header.append(brand, right);
    const toolbar = el("div", "bed-toolbar");
    const summary = el("div", "bed-summary");
    const filters = el("div", "bed-filters");
    const search = el("input", "bed-search");
    search.type = "search";
    search.placeholder = "Cari ruang atau kelas...";
    search.setAttribute("aria-label", "Cari ruang atau kelas");
    const kelasSelect = el("select", "bed-select");
    kelasSelect.setAttribute("aria-label", "Filter kelas");
    const tabs = el("div", "bed-tabs");
    filters.append(search, kelasSelect, tabs);
    toolbar.append(summary, filters);
    const main = el("main", "bed-main");
    const grid = el("div", "bed-grid");
    main.appendChild(grid);
    const footer = el("footer", "bed-footer");
    const footSum = el("span", "sum", "Memuat data...");
    const footSync = el("span", void 0, "Pembaruan otomatis");
    footer.append(footSum, footSync);
    root.append(header, toolbar, main, footer);
    function updateClock() {
      const now = /* @__PURE__ */ new Date();
      clockTime.textContent = fmtClock(now);
      clockDate.textContent = fmtDate(now);
    }
    function setSync(ok) {
      state.failed = !ok;
      state.lastSync = /* @__PURE__ */ new Date();
      footSync.textContent = ok ? `Diperbarui ${fmtClock(state.lastSync)}` : "Koneksi data terganggu, mencoba lagi...";
    }
    function renderKelasOptions() {
      const kelasList = Array.from(new Set(state.rooms.map((r) => r.kelas).filter(Boolean))).sort(
        (a, b) => a.localeCompare(b, "id")
      );
      const current = state.kelas;
      kelasSelect.textContent = "";
      const allOpt = el("option", void 0, "Semua kelas");
      allOpt.value = "all";
      kelasSelect.appendChild(allOpt);
      for (const k of kelasList) {
        const o = el("option", void 0, k);
        o.value = k;
        kelasSelect.appendChild(o);
      }
      kelasSelect.value = current === "all" || kelasList.includes(current) ? current : "all";
      if (kelasSelect.value !== current) state.kelas = "all";
    }
    function renderSummary() {
      const s = summarize(state.rooms.filter((r) => r.tampung > 0));
      summary.textContent = "";
      const items = [
        [String(s.tersedia), `Tersedia dari ${s.kapasitas} bed`, "ok"],
        [String(s.unit), "Ruang aktif", ""],
        [String(s.terbatas), "Perlu perhatian", "warn"],
        [String(s.penuh), "Ruang penuh", "bad"]
      ];
      for (const [val, label, cls] of items) {
        const chip = el("span", `bed-chip ${cls}`.trim());
        chip.append(el("strong", void 0, val), document.createTextNode(" " + label));
        summary.appendChild(chip);
      }
    }
    function renderTabs() {
      tabs.textContent = "";
      const opts = [
        ["all", "Semua"],
        ["available", "Tersedia"],
        ["limited", "Terbatas"],
        ["full", "Penuh"]
      ];
      for (const [val, label] of opts) {
        const b = el("button", "bed-tab", label);
        b.type = "button";
        b.setAttribute("aria-pressed", String(state.status === val));
        b.addEventListener("click", () => {
          state.status = val;
          render();
        });
        tabs.appendChild(b);
      }
    }
    function renderGrid() {
      const rooms = visibleRooms(state).filter((r) => r.tampung > 0 || statusOf(r) !== "inactive").sort((a, b) => {
        const sa = statusOf(a);
        const sb = statusOf(b);
        const order = { available: 0, limited: 1, full: 2, inactive: 3 };
        if (order[sa] !== order[sb]) return order[sa] - order[sb];
        const rc = a.room.localeCompare(b.room, "id");
        if (rc !== 0) return rc;
        return a.kelas.localeCompare(b.kelas, "id");
      });
      grid.textContent = "";
      if (rooms.length === 0) {
        grid.appendChild(el("div", "bed-empty", "Tidak ada data yang cocok dengan filter."));
        return;
      }
      for (const r of rooms) {
        const st = statusOf(r);
        const card = el("article", `bed-card ${st}`);
        const head = el("div", "bed-card-head");
        const left = el("div");
        left.append(el("h2", "bed-room", r.room), el("div", "bed-kelas", r.kelas));
        head.append(left, el("span", `bed-badge ${st}`, STATUS_LABEL[st]));
        const numRow = el("div", "bed-numrow");
        numRow.appendChild(el("div", "bed-num", String(Math.max(0, r.sisa))));
        const cap = el("div", "bed-cap");
        cap.append(el("strong", String(Math.max(0, r.tampung))), document.createTextNode("kapasitas"));
        numRow.appendChild(cap);
        const bar = el("div", "bed-bar");
        const fill = el("span");
        const pct = r.tampung > 0 ? Math.max(0, Math.min(100, r.sisa / r.tampung * 100)) : 0;
        fill.style.width = `${pct}%`;
        bar.appendChild(fill);
        const meta = el("div", "bed-meta");
        const avail = el("span");
        avail.append(document.createTextNode("Tersedia "), el("strong", void 0, String(Math.max(0, r.sisa))));
        const total = el("span");
        total.append(document.createTextNode("dari "), el("strong", void 0, String(Math.max(0, r.tampung))), document.createTextNode(" bed"));
        meta.append(avail, total);
        card.append(head, numRow, bar, meta);
        grid.appendChild(card);
      }
    }
    function renderFooter() {
      const vis = visibleRooms(state).filter((r) => r.tampung > 0);
      const s = summarize(vis);
      footSum.textContent = `${vis.length} ruang ditampilkan \xB7 ${s.tersedia} bed tersedia dari ${s.kapasitas} kapasitas`;
    }
    function render() {
      renderKelasOptions();
      renderSummary();
      renderTabs();
      renderGrid();
      renderFooter();
    }
    async function fetchJson(url) {
      try {
        const res = await fetch(url, { credentials: "same-origin", cache: "no-store" });
        if (!res.ok) return null;
        return await res.json();
      } catch {
        return null;
      }
    }
    async function refreshSisa() {
      const data = await fetchJson("/public/ketersediaan-bed/ketersediaan?tipe=sisa");
      if (data === null) {
        setSync(false);
        renderFooter();
        return;
      }
      state.rooms = applySisa(state.rooms, data);
      setSync(true);
      render();
    }
    async function refreshTampung() {
      const data = await fetchJson("/public/ketersediaan-bed/ketersediaan?tipe=daya_tampung");
      if (data === null) return;
      state.rooms = applyTampung(state.rooms, data);
      render();
    }
    search.addEventListener("input", () => {
      state.query = search.value;
      renderGrid();
      renderFooter();
    });
    kelasSelect.addEventListener("change", () => {
      state.kelas = kelasSelect.value || "all";
      renderGrid();
      renderFooter();
    });
    fullBtn.addEventListener("click", () => {
      if (document.fullscreenElement) {
        void document.exitFullscreen().catch(() => {
        });
      } else {
        const target = root;
        const p = target.requestFullscreen ? target.requestFullscreen() : target.webkitRequestFullscreen?.();
        void Promise.resolve(p).catch(() => {
        });
      }
    });
    document.addEventListener("fullscreenchange", () => {
      fullBtn.textContent = document.fullscreenElement ? "Keluar layar penuh" : "Layar penuh";
    });
    const start = () => {
      state.rooms = parseInitialRooms();
      document.documentElement.classList.add("pq-bed-active");
      (document.body || document.documentElement).appendChild(root);
      updateClock();
      render();
      void refreshSisa();
      void refreshTampung();
      window.setInterval(updateClock, CLOCK_MS);
      window.setInterval(() => void refreshSisa(), POLL_SISA_MS);
      window.setInterval(() => void refreshTampung(), POLL_TAMPUNG_MS);
    };
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", start, { once: true });
    } else {
      start();
    }
  }
  whenFeatureEnabled("ketersediaanBedDisplay", mount);
})();
