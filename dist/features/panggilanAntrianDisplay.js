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

  // src/features/panggilanAntrianDisplay.ts
  var STYLE_ID = "ext-panggilan-display-style";
  var ROOT_ID = "ext-own-root";
  function css() {
    return `
  body.ext-own-takeover > :not(#${ROOT_ID}){display:none!important}
  #${ROOT_ID}{
    position:fixed!important; inset:0!important; z-index:2147483647!important;
    background:var(--pd-bg)!important; color:var(--pd-text)!important;
    display:flex!important; flex-direction:column!important; overflow:hidden!important;
    font-family:"Rethink Sans","Plus Jakarta Sans","Inter",system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif!important;
  }
  #${ROOT_ID} *{box-sizing:border-box!important}
  .eo-header{
    flex:0 0 auto!important; display:flex!important; align-items:center!important; justify-content:space-between!important;
    gap:16px!important; padding:10px 28px!important; min-height:72px!important;
    background:var(--pd-card)!important; border-bottom:1px solid var(--pd-line)!important;
  }
  .eo-brand{display:flex!important; align-items:center!important; gap:12px!important; min-width:0!important}
  .eo-brand img{width:44px!important; height:auto!important}
  .eo-brand-name{font-size:19px!important; font-weight:800!important; color:var(--pd-navy)!important; white-space:nowrap!important}
  .eo-brand-sub{font-size:12px!important; color:var(--pd-muted)!important; white-space:nowrap!important}
  .eo-head-right{display:flex!important; align-items:center!important; gap:12px!important}
  .eo-speech-btn{
    display:inline-flex!important; align-items:center!important; gap:8px!important; cursor:pointer!important;
    min-height:48px!important; padding:10px 18px!important; border-radius:999px!important;
    background:#edf2ee!important; border:1px solid #b7cdbd!important; color:var(--pd-navy)!important;
    font-size:15px!important; font-weight:700!important; font-family:inherit!important;
    transition:background 200ms ease!important;
  }
  .eo-speech-btn:hover{background:#d9e4dc!important}
  .eo-speech-btn:focus-visible{outline:3px solid var(--pd-navy)!important; outline-offset:2px!important}
  .eo-speech-dot{width:10px!important; height:10px!important; border-radius:50%!important; background:#7a8088!important; flex:0 0 auto!important}
  .eo-speech-btn.is-on .eo-speech-dot{background:#2e6b4f!important}
  .eo-clock{
    font-variant-numeric:tabular-nums!important; font-size:17px!important; font-weight:700!important; color:var(--pd-muted)!important;
    white-space:nowrap!important;
  }

  .eo-main{flex:1 1 auto!important; min-height:0!important; display:grid!important; grid-template-columns:7fr 5fr!important; gap:16px!important; padding:16px 16px 0 16px!important}
  .eo-call{
    background:var(--pd-card)!important; border:1px solid var(--pd-line)!important; border-left:10px solid var(--pd-navy)!important;
    border-radius:20px!important; overflow:hidden!important; display:flex!important; flex-direction:column!important; min-width:0!important;
  }
  .eo-call-body{flex:1!important; display:flex!important; flex-direction:column!important; justify-content:center!important; padding:20px 36px!important; gap:8px!important; min-width:0!important}
  .eo-pill{
    display:inline-flex!important; align-items:center!important; gap:9px!important; align-self:flex-start!important;
    background:#edf5f0!important; border:1px solid #bfd9c9!important; color:#2e6b4f!important;
    font-size:14px!important; font-weight:800!important; letter-spacing:.06em!important;
    padding:7px 16px!important; border-radius:999px!important;
  }
  .eo-pill-dot{width:10px!important; height:10px!important; border-radius:50%!important; background:#2e6b4f!important; animation:eo-pulse 1.8s ease-in-out infinite!important}
  @keyframes eo-pulse{0%,100%{opacity:1}50%{opacity:.35}}
  .eo-number{
    color:var(--pd-navy)!important; font-weight:800!important; line-height:.95!important;
    font-variant-numeric:tabular-nums!important; font-size:clamp(96px, min(20vw, 32vh), 240px)!important;
    overflow:hidden!important; text-overflow:ellipsis!important; white-space:nowrap!important;
  }
  .eo-patient{font-size:clamp(22px,2.4vw,36px)!important; font-weight:700!important; color:var(--pd-text)!important; line-height:1.25!important}
  .eo-rm{
    display:inline-block!important; align-self:flex-start!important; background:#edf2ee!important; border:1px solid #d9e4dc!important;
    color:var(--pd-muted)!important; border-radius:999px!important; padding:5px 14px!important; font-size:16px!important;
    font-variant-numeric:tabular-nums!important;
  }
  .eo-call-foot{background:var(--pd-navy)!important; color:#fff!important; padding:20px 36px!important}
  .eo-foot-label{color:#b7cdbd!important; font-size:13px!important; font-weight:700!important; letter-spacing:.08em!important}
  .eo-foot-poli{color:#fff!important; font-size:clamp(28px,2.8vw,44px)!important; font-weight:800!important; line-height:1.15!important; margin-top:4px!important}
  .eo-foot-doc{color:#d9e4dc!important; font-size:20px!important; margin-top:4px!important}
  .eo-flash{animation:eo-flash 5s ease-out!important}
  @keyframes eo-flash{0%{box-shadow:0 0 0 0 rgba(46,107,79,0)}8%{box-shadow:0 0 0 5px rgba(46,107,79,.55)}100%{box-shadow:0 0 0 0 rgba(46,107,79,0)}}

  .eo-side{display:flex!important; flex-direction:column!important; gap:12px!important; min-width:0!important; min-height:0!important}
  .eo-video-box{
    flex:1!important; min-height:0!important; position:relative!important; overflow:hidden!important;
    background:#1D2530!important; border:1px solid var(--pd-line)!important; border-radius:20px!important;
  }
  .eo-video-box video{width:100%!important; height:100%!important; object-fit:cover!important; display:block!important}
  .eo-history{
    flex:0 0 auto!important; background:var(--pd-card)!important; border:1px solid var(--pd-line)!important;
    border-radius:14px!important; padding:12px 18px!important; display:flex!important; align-items:baseline!important; gap:12px!important;
  }
  .eo-history-label{font-size:13px!important; font-weight:800!important; color:var(--pd-muted)!important; text-transform:uppercase!important; letter-spacing:.05em!important; white-space:nowrap!important}
  .eo-history-nums{font-size:22px!important; font-weight:800!important; color:var(--pd-navy)!important; font-variant-numeric:tabular-nums!important; letter-spacing:.02em!important}

  .eo-tray{flex:0 0 auto!important; padding:14px 16px 16px 16px!important}
  .eo-tray-head{display:flex!important; align-items:baseline!important; gap:14px!important; padding:0 4px 8px 4px!important}
  .eo-tray-title{font-size:17px!important; font-weight:800!important; color:var(--pd-navy)!important}
  .eo-tray-count{font-size:14px!important; color:var(--pd-muted)!important; font-weight:600!important}
  .eo-tray-page{margin-left:auto!important; font-size:14px!important; font-weight:700!important; color:var(--pd-muted)!important; font-variant-numeric:tabular-nums!important; white-space:nowrap!important}
  .eo-progress{height:4px!important; background:#d9e4dc!important; border-radius:999px!important; overflow:hidden!important; margin:8px 4px 0 4px!important}
  .eo-progress > i{display:block!important; height:100%!important; background:#2e6b4f!important; width:0%!important}
  .eo-cards{display:grid!important; gap:12px!important; grid-template-columns:repeat(4,1fr)!important}
  .eo-card{
    background:var(--pd-card)!important; border:1px solid var(--pd-line)!important; border-radius:16px!important;
    overflow:hidden!important; display:flex!important; flex-direction:column!important; min-height:168px!important;
  }
  .eo-card-accent{height:6px!important; flex:0 0 auto!important}
  .eo-card-main{flex:1!important; padding:14px 18px 10px 18px!important; min-width:0!important}
  .eo-card-poli{font-size:17px!important; font-weight:800!important; line-height:1.3!important; color:var(--pd-navy)!important; white-space:nowrap!important; overflow:hidden!important; text-overflow:ellipsis!important}
  .eo-card-doc{font-size:13px!important; color:var(--pd-muted)!important; white-space:nowrap!important; overflow:hidden!important; text-overflow:ellipsis!important; margin-top:7px!important; line-height:1.35!important}
  .eo-card-num{font-size:42px!important; font-weight:800!important; color:var(--pd-navy)!important; line-height:1.05!important; margin-top:8px!important; font-variant-numeric:tabular-nums!important}
  .eo-card-patient{font-size:15px!important; font-weight:600!important; color:var(--pd-text)!important; white-space:nowrap!important; overflow:hidden!important; text-overflow:ellipsis!important; margin-top:2px!important}
  .eo-card-status{display:inline-block!important; margin-top:6px!important; font-size:12px!important; font-weight:800!important; padding:3px 10px!important; border-radius:999px!important}
  .eo-card-foot{background:#edf2ee!important; border-top:1px solid #d9e4dc!important; padding:10px 18px!important; display:flex!important; justify-content:space-between!important; align-items:baseline!important}
  .eo-card-foot .eo-wait-label{font-size:13px!important; color:var(--pd-muted)!important; font-weight:600!important}
  .eo-card-foot .eo-wait-num{font-size:20px!important; font-weight:800!important; color:var(--pd-navy)!important; font-variant-numeric:tabular-nums!important}
  .eo-is-empty{opacity:.62!important}

  @media (max-width: 1024px){
    .eo-main{grid-template-columns:1fr!important; grid-auto-rows:min-content!important; overflow-y:auto!important}
    .eo-video-box{height:220px!important; flex:none!important}
    .eo-cards{grid-template-columns:repeat(2,1fr)!important}
  }
  @media (max-width: 639px){
    .eo-cards{grid-template-columns:1fr!important}
    .eo-brand-sub{display:none!important}
    .eo-clock{display:none!important}
  }
  @media (prefers-reduced-motion: reduce){
    #${ROOT_ID} *{animation:none!important; transition:none!important}
  }
  `;
  }
  function refineName(raw) {
    const t = raw.replace(/\s+/g, " ").trim().replace(/,(\S)/g, ", $1");
    const letters = t.replace(/[^A-Za-z]/g, "");
    if (!letters) return t;
    const upper = (letters.match(/[A-Z]/g) || []).length;
    if (upper / letters.length < 0.6) return t;
    return t.replace(/[A-Za-z]+/g, (w, offset, full) => {
      if (w !== w.toUpperCase()) return w;
      if (w === "DR") return "dr";
      if (w.length <= 1) return w;
      if (w.length === 2) {
        if (offset > 0 && full[offset - 1] === ".") return w;
        return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
      }
      return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
    });
  }
  function el(tag, cls, txt) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (txt !== void 0) n.textContent = txt;
    return n;
  }
  function jakartaClock() {
    const now = /* @__PURE__ */ new Date();
    const days = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
    const months = [
      "Januari",
      "Februari",
      "Maret",
      "April",
      "Mei",
      "Juni",
      "Juli",
      "Agustus",
      "September",
      "Oktober",
      "November",
      "Desember"
    ];
    const fmt = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Jakarta",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false
    });
    const parts = fmt.formatToParts(now);
    const get = (t) => parts.find((p) => p.type === t)?.value || "";
    const dFmt = new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Jakarta",
      weekday: "short",
      day: "numeric",
      month: "numeric",
      year: "numeric"
    });
    const dParts = dFmt.formatToParts(now);
    const dGet = (t) => dParts.find((p) => p.type === t)?.value || "";
    const wd = dGet("weekday");
    const dayIdx = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(wd);
    const dayName = dayIdx >= 0 ? days[dayIdx] : "";
    const monthIdx = parseInt(dGet("month") || "1", 10) - 1;
    return `${dayName}, ${dGet("day")} ${months[monthIdx] || ""} ${dGet("year")}  ${get("hour")}:${get("minute")}:${get("second")} WIB`;
  }
  async function fetchJson(url) {
    const r = await fetch(url, { cache: "no-store" });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return await r.json();
  }
  var fmtName = (s) => refineName(s || "");
  function statusStyle(status) {
    const t = (status || "").trim();
    if (/sedang diperiksa/i.test(t)) return { bg: "#edf5f0", fg: "#2E6B4F", label: "Dipanggil" };
    if (/menunggu/i.test(t)) return { bg: "#f7f1e6", fg: "#9a6a1f", label: "Menunggu" };
    if (!t) return { bg: "#f3f1ec", fg: "#475569", label: "Kosong" };
    return { bg: "#edf2ee", fg: "#2C5877", label: t };
  }
  function mount() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = css();
    document.documentElement.appendChild(style);
    let root = null;
    let built = false;
    let retries = 0;
    let call = {};
    let queue = [];
    let trayPage = 0;
    const prevNums = [];
    let lastNum = "";
    const perPage = () => window.innerWidth < 640 ? 1 : window.innerWidth < 1024 ? 2 : 4;
    function render() {
      if (!root) return;
      const numEl = root.querySelector(".eo-number");
      const pillEl = root.querySelector(".eo-pill-label");
      const patEl = root.querySelector(".eo-patient");
      const rmEl = root.querySelector(".eo-rm");
      const poliEl = root.querySelector(".eo-foot-poli");
      const docEl = root.querySelector(".eo-foot-doc");
      const histEl = root.querySelector(".eo-history-nums");
      const num = (call.queueNumber || "").trim();
      if (numEl) numEl.textContent = num || "\u2014";
      if (pillEl) pillEl.textContent = num ? "SEDANG DIPANGGIL" : "MENUNGGU PANGGILAN";
      if (patEl) patEl.textContent = call.patientName ? `An. ${call.patientName}` : "";
      if (rmEl) rmEl.textContent = call.patientId ? `RM. ${call.patientId}` : "";
      if (poliEl) poliEl.textContent = call.poliName || "\u2014";
      if (docEl) docEl.textContent = fmtName(call.doctorName);
      if (histEl) histEl.textContent = prevNums.length ? prevNums.join("  \xB7  ") : "\u2014";
    }
    function renderTray() {
      if (!root) return;
      const tray = root.querySelector(".eo-cards");
      const countEl = root.querySelector(".eo-tray-count");
      const pageEl = root.querySelector(".eo-tray-page");
      const fillEl = root.querySelector(".eo-progress > i");
      if (!tray) return;
      const pp = perPage();
      const pages = Math.max(1, Math.ceil(queue.length / pp));
      if (trayPage > pages - 1) trayPage = pages - 1;
      if (trayPage < 0) trayPage = 0;
      const slice = queue.slice(trayPage * pp, trayPage * pp + pp);
      tray.innerHTML = "";
      for (const item of slice) {
        const poli = (item.poliName || "Poliklinik").trim();
        const nomor = (item.queueNumber || "--").toString().trim() || "--";
        const isEmpty = nomor === "--";
        const st = statusStyle(item.status || "");
        const accentColor = /^igd/i.test(poli) ? "#a1493b" : isEmpty ? "#c9c2b4" : "#2e6b4f";
        const card = el("div", `eo-card${isEmpty ? " eo-is-empty" : ""}`);
        const accent = el("div", "eo-card-accent");
        accent.style.background = accentColor;
        const main = el("div", "eo-card-main");
        main.append(
          el("div", "eo-card-poli", poli),
          el("div", "eo-card-doc", fmtName(item.doctorName || "")),
          el("div", "eo-card-num", nomor),
          el(
            "div",
            "eo-card-patient",
            item.patientName ? `${item.patientName}${item.patientId ? ` (${item.patientId})` : ""}` : "Pasien (--)"
          )
        );
        const pill = el("span", "eo-card-status", st.label);
        pill.style.background = st.bg;
        pill.style.color = st.fg;
        main.appendChild(pill);
        const foot = el("div", "eo-card-foot");
        foot.append(
          el("span", "eo-wait-label", "Menunggu"),
          el("span", "eo-wait-num", String(item.remainingQueue ?? 0))
        );
        card.append(accent, main, foot);
        tray.appendChild(card);
      }
      if (countEl) countEl.textContent = queue.length ? `\xB7 ${queue.length} poli / dokter` : "";
      if (pageEl) pageEl.textContent = pages > 1 ? `Hal. ${trayPage + 1} / ${pages}` : "";
      if (fillEl) fillEl.style.width = "0%";
    }
    function buildRoot() {
      if (built || !document.body) return;
      built = true;
      root = el("div", "");
      root.id = ROOT_ID;
      const header = el("div", "eo-header");
      const brand = el("div", "eo-brand");
      const logo = el("img", "");
      logo.src = "/assets/images/logo/Kota Jambi.png";
      logo.alt = "Logo RSUD H. Abdul Manap";
      const brandTexts = el("div", "");
      brandTexts.append(
        el("div", "eo-brand-name", "RSUD H. ABDUL MANAP KOTA JAMBI"),
        el("div", "eo-brand-sub", "Melayani Dengan Sepenuh Hati")
      );
      brand.append(logo, brandTexts);
      const headRight = el("div", "eo-head-right");
      const speechBtn = el("button", "eo-speech-btn");
      speechBtn.type = "button";
      speechBtn.title = "Aktifkan panggilan suara (meneruskan ke tombol asli)";
      const dot = el("span", "eo-speech-dot");
      const speechLabel = el("span", "", "Suara mati");
      speechBtn.append(dot, speechLabel);
      speechBtn.addEventListener("click", () => {
        document.getElementById("speech-btn")?.click();
      });
      const nativeStatus = document.getElementById("speech-status");
      const syncSpeech = () => {
        const on = !!nativeStatus && !nativeStatus.classList.contains("hidden");
        speechBtn.classList.toggle("is-on", on);
        speechLabel.textContent = on ? "Suara aktif" : "Suara mati";
      };
      syncSpeech();
      if (nativeStatus)
        new MutationObserver(syncSpeech).observe(nativeStatus, {
          attributes: true,
          attributeFilter: ["class"]
        });
      const clock = el("div", "eo-clock", jakartaClock());
      headRight.append(speechBtn, clock);
      header.append(brand, headRight);
      root.appendChild(header);
      window.setInterval(() => {
        clock.textContent = jakartaClock();
      }, 1e3);
      const main = el("div", "eo-main");
      const callCard = el("div", "eo-call");
      const callBody = el("div", "eo-call-body");
      const pill = el("div", "eo-pill");
      pill.append(el("span", "eo-pill-dot"), el("span", "eo-pill-label", "MENUNGGU PANGGILAN"));
      callBody.append(
        pill,
        el("div", "eo-number", "\u2014"),
        el("div", "eo-patient", ""),
        el("div", "eo-rm", "")
      );
      const foot = el("div", "eo-call-foot");
      foot.append(
        el("div", "eo-foot-label", "SILAKAN MENUJU RUANGAN"),
        el("div", "eo-foot-poli", "\u2014"),
        el("div", "eo-foot-doc", "")
      );
      callCard.append(callBody, foot);
      const side = el("div", "eo-side");
      const videoBox = el("div", "eo-video-box");
      const nativeVideo = document.getElementById("main-video");
      if (nativeVideo) {
        nativeVideo.muted = true;
        nativeVideo.playsInline = true;
        videoBox.appendChild(nativeVideo);
      } else {
        videoBox.textContent = "Video tidak tersedia";
        videoBox.style.color = "#fff";
        videoBox.style.display = "grid";
        videoBox.style.placeItems = "center";
      }
      const history = el("div", "eo-history");
      history.append(
        el("span", "eo-history-label", "Panggilan Sebelumnya"),
        el("span", "eo-history-nums", "\u2014")
      );
      side.append(videoBox, history);
      main.append(callCard, side);
      root.appendChild(main);
      const trayWrap = el("div", "eo-tray");
      const trayHead = el("div", "eo-tray-head");
      trayHead.append(
        el("span", "eo-tray-title", "Antrian per Poli / Dokter"),
        el("span", "eo-tray-count", ""),
        el("span", "eo-tray-page", "")
      );
      const prog = el("div", "eo-progress");
      prog.appendChild(el("i", ""));
      const cards = el("div", "eo-cards");
      trayWrap.append(trayHead, cards, prog);
      root.appendChild(trayWrap);
      document.body.appendChild(root);
      document.body.classList.add("ext-own-takeover");
      render();
      renderTray();
    }
    async function pollCall() {
      try {
        const data = await fetchJson("/public/panggilan-antrian/data?option=get_data_call");
        if (data && typeof data === "object" && Object.keys(data).length > 0) {
          const cur = (data.queueNumber || "").trim();
          if (cur && lastNum && cur !== lastNum) {
            prevNums.unshift(lastNum);
            prevNums.splice(3);
            const card = root?.querySelector(".eo-call");
            if (card) {
              card.classList.remove("eo-flash");
              void card.offsetWidth;
              card.classList.add("eo-flash");
              window.setTimeout(() => card.classList.remove("eo-flash"), 5100);
            }
          }
          if (cur) lastNum = cur;
          call = data;
          render();
          return true;
        }
      } catch {
      }
      return false;
    }
    async function pollQueue() {
      try {
        const data = await fetchJson("/public/panggilan-antrian/data?option=get_data");
        if (Array.isArray(data)) {
          queue = data;
          renderTray();
          return true;
        }
      } catch {
      }
      return false;
    }
    async function init() {
      const okCall = await pollCall().catch(() => false);
      const okQueue = await pollQueue().catch(() => false);
      if ((okCall || okQueue) && document.body) {
        buildRoot();
        window.setInterval(() => {
          void pollCall();
        }, 5e3);
        window.setInterval(() => {
          void pollQueue();
        }, 3e4);
        window.setInterval(() => {
          const pp = perPage();
          const pages = Math.max(1, Math.ceil(queue.length / pp));
          if (pages > 1) {
            trayPage = (trayPage + 1) % pages;
            renderTray();
            const fill = root?.querySelector(".eo-progress > i");
            if (fill) fill.style.width = `${(trayPage + 1) / pages * 100}%`;
          }
        }, 6e3);
      } else if (retries < 5) {
        retries++;
        window.setTimeout(() => {
          void init();
        }, 3e3);
      }
    }
    if (document.readyState === "loading") {
      document.addEventListener(
        "DOMContentLoaded",
        () => {
          void init();
        },
        { once: true }
      );
    } else {
      void init();
    }
  }
  whenFeatureEnabled("panggilanAntrianDisplay", () => {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", mount, { once: true });
    } else {
      mount();
    }
  });
})();
