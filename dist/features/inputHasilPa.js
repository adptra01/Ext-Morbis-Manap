"use strict";
var __morbis_feature = (() => {
  // src/ui/web/tokens.ts
  var FONT_STACK = '"Plus Jakarta Sans", -apple-system, "Segoe UI", Roboto, Arial, sans-serif';
  var TOKENS_CSS = `
  :host {
    /* Brand */
    --ext-primary: #00875a;
    --ext-primary-hover: #007049;
    --ext-primary-soft: #e6f4ef;

    /* Semantic */
    --ext-success: #027a48;
    --ext-success-soft: #e8f6ef;
    --ext-warning: #b54708;
    --ext-warning-soft: #fdf1e3;
    --ext-danger: #d92d20;
    --ext-danger-hover: #b42318;
    --ext-danger-soft: #fdeceb;
    --ext-info: #175cd3;
    --ext-info-soft: #e8f0fd;

    /* Surface */
    --ext-bg: #f4f6f8;
    --ext-surface: #ffffff;
    --ext-surface-2: #f8fafc;
    --ext-border: #d0d5dd;

    /* Text \u2014 kontras tinggi untuk keterbacaan usia 30-40 */
    --ext-text: #1c2530;
    --ext-text-secondary: #475467;
    --ext-text-muted: #667085;
    --ext-text-on-primary: #ffffff;

    /* Typography \u2014 lebih besar dari default, untuk mudah dibaca */
    --ext-font-family: ${FONT_STACK};
    --ext-font-size-xs: 12px;
    --ext-font-size-sm: 13px;
    --ext-font-size-md: 15px;
    --ext-font-size-lg: 17px;
    --ext-font-size-xl: 20px;
    --ext-line-height: 1.5;

    /* Radius */
    --ext-radius-sm: 6px;
    --ext-radius-md: 10px;
    --ext-radius-lg: 14px;

    /* Spacing */
    --ext-space-1: 4px;
    --ext-space-2: 8px;
    --ext-space-3: 12px;
    --ext-space-4: 16px;
    --ext-space-5: 20px;
    --ext-space-6: 24px;
    --ext-space-8: 32px;

    /* Shadow */
    --ext-shadow-sm: 0 1px 2px rgba(16, 24, 40, 0.06);
    --ext-shadow-md: 0 6px 20px rgba(16, 24, 40, 0.1);
    --ext-shadow-lg: 0 20px 50px rgba(16, 24, 40, 0.18);

    /* Focus ring \u2014 terlihat jelas, penting utk usability */
    --ext-ring: 0 0 0 3px rgba(0, 135, 90, 0.35);

    /* Motion */
    --ext-ease: cubic-bezier(0.22, 1, 0.36, 1);
    --ext-duration-fast: 140ms;
    --ext-duration-normal: 220ms;
  }
`;
  var sharedSheet = null;
  function getTokenSheet() {
    if (!sharedSheet) {
      sharedSheet = new CSSStyleSheet();
      sharedSheet.replaceSync(TOKENS_CSS);
    }
    return sharedSheet;
  }
  var fontInjected = false;
  function ensureFont() {
    if (fontInjected || document.getElementById("ext-pjs-font")) return;
    fontInjected = true;
    const link = document.createElement("link");
    link.id = "ext-pjs-font";
    link.rel = "stylesheet";
    link.href = "http://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap";
    document.head.appendChild(link);
  }
  function attachShadowWithTokens(el2, mode = "open") {
    const root = el2.attachShadow({ mode });
    root.adoptedStyleSheets = [getTokenSheet()];
    ensureFont();
    return root;
  }

  // src/ui/web/ext-btn.ts
  var STYLE = `
  :host { display: inline-block; }
  button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: var(--ext-space-2);
    font-family: var(--ext-font-family);
    font-size: var(--ext-font-size-md);
    font-weight: 600;
    line-height: 1.2;
    border: 1px solid transparent;
    border-radius: var(--ext-radius-md);
    padding: 10px 18px;
    cursor: pointer;
    transition: background-color var(--ext-duration-fast) var(--ext-ease),
      border-color var(--ext-duration-fast) var(--ext-ease),
      transform var(--ext-duration-fast) var(--ext-ease),
      box-shadow var(--ext-duration-fast) var(--ext-ease);
    min-height: 42px;
    white-space: nowrap;
  }
  button:hover:not(:disabled) { transform: translateY(-1px); }
  button:active:not(:disabled) { transform: translateY(0); }
  button:focus-visible { outline: none; box-shadow: var(--ext-ring); }
  button:disabled { opacity: 0.55; cursor: not-allowed; }

  /* sizes */
  :host([size='sm']) button { font-size: var(--ext-font-size-sm); padding: 6px 12px; min-height: 32px; border-radius: var(--ext-radius-sm); }
  :host([size='lg']) button { font-size: var(--ext-font-size-lg); padding: 13px 24px; min-height: 50px; }

  /* variants */
  :host([variant='primary']) button { background: var(--ext-primary); color: var(--ext-text-on-primary); }
  :host([variant='primary']) button:hover:not(:disabled) { background: var(--ext-primary-hover); }
  :host([variant='danger']) button { background: var(--ext-danger); color: var(--ext-text-on-primary); }
  :host([variant='danger']) button:hover:not(:disabled) { background: var(--ext-danger-hover); }
  :host([variant='success']) button { background: var(--ext-success); color: var(--ext-text-on-primary); }
  :host([variant='secondary']) button { background: var(--ext-surface); color: var(--ext-text); border-color: var(--ext-border); }
  :host([variant='secondary']) button:hover:not(:disabled) { background: var(--ext-surface-2); }
  :host([variant='ghost']) button { background: transparent; color: var(--ext-primary); }
  :host([variant='ghost']) button:hover:not(:disabled) { background: var(--ext-primary-soft); }
  :host([variant='ghost-danger']) button { background: transparent; color: var(--ext-danger); }
  :host([variant='ghost-danger']) button:hover:not(:disabled) { background: var(--ext-danger-soft); }

  /* loading spinner */
  .spinner {
    width: 16px; height: 16px;
    border: 2px solid currentColor;
    border-top-color: transparent;
    border-radius: 50%;
    animation: ext-spin 0.7s linear infinite;
    display: none;
  }
  :host([loading]) .spinner { display: inline-block; }
  :host([loading]) button { pointer-events: none; opacity: 0.8; }
  @keyframes ext-spin { to { transform: rotate(360deg); } }
`;
  var ExtBtn = class extends HTMLElement {
    constructor() {
      super();
      const root = attachShadowWithTokens(this);
      root.innerHTML = `
      <style>${STYLE}</style>
      <button type="button">
        <span class="spinner" aria-hidden="true"></span>
        <span class="label"><slot></slot></span>
      </button>
    `;
      this.btn = root.querySelector("button");
    }
    connectedCallback() {
      this.btn.disabled = this.hasAttribute("disabled") || this.hasAttribute("loading");
      this.btn.setAttribute("aria-busy", this.hasAttribute("loading") ? "true" : "false");
      this.btn.addEventListener("click", (e) => {
        if (this.hasAttribute("loading") || this.hasAttribute("disabled")) {
          e.stopPropagation();
          e.preventDefault();
          return;
        }
      });
    }
    static get observedAttributes() {
      return ["disabled", "loading"];
    }
    attributeChangedCallback(name) {
      if (name === "disabled" || name === "loading") {
        this.btn.disabled = this.hasAttribute("disabled") || this.hasAttribute("loading");
        this.btn.setAttribute("aria-busy", this.hasAttribute("loading") ? "true" : "false");
      }
    }
  };
  var ce = typeof window !== "undefined" ? window.customElements : null;
  if (ce) {
    try {
      if (!ce.get("ext-btn")) ce.define("ext-btn", ExtBtn);
    } catch (e) {
      console.warn("[MORBIS Ext] gagal registrasi ext-btn:", e);
    }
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

  // src/features/shared/paInputRedesign.ts
  var STYLE_ID = "ext-pa-input-redesign-style";
  var MARK_ATTR = "data-pa-redesign";
  function el(tag, className) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    return node;
  }
  function normLabel(text) {
    return (text || "").replace(/\*/g, "").replace(/\s+/g, " ").trim().replace(/:$/, "").trim().toLowerCase();
  }
  function isHiddenNode(node) {
    if (node.nodeType !== Node.ELEMENT_NODE) return false;
    const elem = node;
    if (elem.tagName === "INPUT" && elem.type === "hidden") return true;
    if (elem.hasAttribute("hidden")) return true;
    if (elem.tagName === "SCRIPT" || elem.tagName === "STYLE") return true;
    const style = elem.getAttribute("style") || "";
    return /display\s*:\s*none/i.test(style);
  }
  function ensureStyle() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = `
    /* ===== Morbis PA input redesign (body form saja) ===== */
    #form_pemeriksaan.pa-redesign { margin: 0; }
    #form_pemeriksaan.pa-redesign .data-input { width: 100% !important; }

    /* --- Kartu dasar --- */
    #form_pemeriksaan.pa-redesign .pa-ext-card {
      background: #fff;
      border: 1px solid #cbd5e1;
      border-radius: 10px;
      box-shadow: 0 1px 2px rgba(15, 23, 42, .05);
      margin: 0 0 16px;
      overflow: hidden;
    }
    #form_pemeriksaan.pa-redesign .pa-ext-card-head {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 10px 14px;
      background: #f8fafc;
      border-bottom: 1px solid #e2e8f0;
    }
    #form_pemeriksaan.pa-redesign .pa-ext-card-title {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 12px;
      font-weight: 700;
      letter-spacing: .02em;
      text-transform: uppercase;
      color: #1e293b;
    }
    #form_pemeriksaan.pa-redesign .pa-ext-card-num {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 20px;
      height: 20px;
      border-radius: 4px;
      background: #1e293b;
      color: #fff;
      font-size: 11px;
      font-weight: 700;
    }
    #form_pemeriksaan.pa-redesign .pa-ext-card-sub {
      font-size: 11px;
      color: #64748b;
    }

    /* --- Fieldset Data Pasien jadi kartu --- */
    #form_pemeriksaan.pa-redesign fieldset.pa-ext-card {
      padding: 0;
    }
    #form_pemeriksaan.pa-redesign fieldset.pa-ext-card > legend {
      display: block;
      width: 100%;
      box-sizing: border-box;
      padding: 10px 14px;
      background: #f8fafc;
      border-bottom: 1px solid #e2e8f0;
      font-size: 12px;
      font-weight: 700;
      letter-spacing: .02em;
      text-transform: uppercase;
      color: #1e293b;
    }

    /* Strip ringkasan pasien */
    #form_pemeriksaan.pa-redesign .pa-ext-summary {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 12px;
      padding: 10px 14px;
      background: #f8fafc;
      border-bottom: 1px solid #e2e8f0;
    }
    @media (max-width: 900px) {
      #form_pemeriksaan.pa-redesign .pa-ext-summary { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    }
    #form_pemeriksaan.pa-redesign .pa-ext-summary .pa-ext-field label {
      display: block;
      font-size: 11px;
      font-weight: 500;
      color: #64748b;
      margin: 0 0 2px;
    }
    #form_pemeriksaan.pa-redesign .pa-ext-summary .pa-ext-field span {
      display: block;
      font-size: 12px;
      font-weight: 600;
      color: #0f172a;
      padding: 0 !important;
    }

    /* Grid 3 kolom */
    #form_pemeriksaan.pa-redesign .pa-ext-grid {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 20px;
      padding: 14px;
    }
    @media (max-width: 1100px) {
      #form_pemeriksaan.pa-redesign .pa-ext-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    }
    @media (max-width: 760px) {
      #form_pemeriksaan.pa-redesign .pa-ext-grid { grid-template-columns: minmax(0, 1fr); }
    }
    #form_pemeriksaan.pa-redesign .pa-ext-col-title {
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: .04em;
      color: #64748b;
      border-bottom: 1px solid #e2e8f0;
      padding-bottom: 4px;
      margin: 0 0 10px;
    }
    #form_pemeriksaan.pa-redesign .pa-ext-col > .pa-ext-field + .pa-ext-field {
      margin-top: 10px;
    }

    /* Field group */
    #form_pemeriksaan.pa-redesign .pa-ext-field > label {
      display: block;
      font-size: 11px;
      font-weight: 600;
      color: #334155;
      margin: 0 0 4px;
      width: auto !important;
      float: none !important;
    }
    #form_pemeriksaan.pa-redesign .pa-ext-field :is(input:not([type="checkbox"]):not([type="radio"]):not([type="hidden"]):not([type="button"]):not([type="submit"]):not([type="reset"]):not([type="file"]), textarea, select) {
      display: block;
      width: 100% !important;
      max-width: 100%;
      min-width: 0 !important;
      box-sizing: border-box;
      padding: 6px 10px;
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      background: #fff;
      color: #0f172a;
      font-size: 12px;
      line-height: 1.4;
      height: auto;
    }
    #form_pemeriksaan.pa-redesign .pa-ext-field :is(input:not([type="checkbox"]):not([type="radio"]):not([type="hidden"]):not([type="button"]):not([type="submit"]):not([type="reset"]):not([type="file"]), textarea, select):focus {
      outline: none;
      border-color: #059669;
      box-shadow: 0 0 0 3px rgba(5, 150, 105, .15);
    }
    #form_pemeriksaan.pa-redesign .pa-ext-field textarea { resize: vertical; min-height: 56px; }
    #form_pemeriksaan.pa-redesign .pa-ext-field .pa-rte-wrap { margin-top: 2px; }

    /* Sisa node tersembunyi (hidden input, div display:none) tetap di form */
    #form_pemeriksaan.pa-redesign .pa-ext-stash { display: none !important; }

    /* --- Aksi tambahan (Edit Tanggal Pengajuan dll) --- */
    #form_pemeriksaan.pa-redesign fieldset.pa-ext-card:has(+ [data-ext-lab-actions]) {
      margin-bottom: 0;
      border-bottom-left-radius: 0;
      border-bottom-right-radius: 0;
    }
    #form_pemeriksaan.pa-redesign ~ [data-ext-lab-actions],
    #form_pemeriksaan.pa-redesign [data-ext-lab-actions] {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      padding: 10px 14px;
      margin: 0 0 16px !important;
      background: #f8fafc;
      border: 1px solid #cbd5e1;
      border-top: 0;
      border-radius: 0 0 10px 10px;
    }

    /* --- Header section hasil + tabel jadi kartu --- */
    #form_pemeriksaan.pa-redesign .pa-ext-section-head {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      margin: 0 0 10px;
    }
    #form_pemeriksaan.pa-redesign .pa-ext-section-head .pa-ext-card-title { font-size: 13px; }
    #form_pemeriksaan.pa-redesign .pa-ext-count {
      padding: 2px 8px;
      border-radius: 999px;
      background: #f1f5f9;
      border: 1px solid #cbd5e1;
      color: #334155;
      font-size: 11px;
      font-weight: 600;
    }

    #form_pemeriksaan.pa-redesign #tblDistribusi {
      display: block;
      width: 100% !important;
      border-collapse: separate;
      border-spacing: 0;
      background: transparent;
    }
    #form_pemeriksaan.pa-redesign #tblDistribusi > thead { display: none; }
    #form_pemeriksaan.pa-redesign #tblDistribusi > tbody { display: block; }
    #form_pemeriksaan.pa-redesign #tblDistribusi > tbody > tr { display: block; }
    #form_pemeriksaan.pa-redesign #tblDistribusi > tbody > tr > td {
      border: 0 !important;
      background: transparent !important;
      padding: 0 !important;
    }

    /* Baris utama pemeriksaan = kepala kartu */
    #form_pemeriksaan.pa-redesign #tblDistribusi > tbody > tr.pa-ext-exam-main {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 10px 14px;
      align-items: start;
      background: #fff;
      border: 1px solid #cbd5e1;
      border-bottom: 0;
      border-radius: 10px 10px 0 0;
      margin: 0;
      padding: 12px 14px;
      text-align: left;
      box-shadow: 0 1px 2px rgba(15, 23, 42, .05);
    }
    #form_pemeriksaan.pa-redesign #tblDistribusi > tbody > tr.pa-ext-exam-main.pa-ext-exam-standalone {
      border-bottom: 1px solid #cbd5e1;
      border-radius: 10px;
      margin-bottom: 12px;
    }
    #form_pemeriksaan.pa-redesign #tblDistribusi > tbody > tr.pa-ext-exam-main > td {
      min-width: 0;
      font-weight: 400;
    }
    /* No + nama pemeriksaan rapat di kiri: nomor menempati gutter sempit,
       nama mulai tepat setelahnya (bukan di kolom 1fr berikutnya). */
    #form_pemeriksaan.pa-redesign #tblDistribusi > tbody > tr.pa-ext-exam-main > td:nth-child(1) {
      grid-area: 1 / 1 / 2 / 2;
      width: 2.4em;
      align-self: center;
      font-weight: 700;
      color: #1e293b;
      z-index: 1;
    }
    #form_pemeriksaan.pa-redesign #tblDistribusi > tbody > tr.pa-ext-exam-main > td:nth-child(2) {
      grid-area: 1 / 1 / 2 / 5;
      padding-left: 2.6em !important;
      font-weight: 700;
      color: #0f172a;
    }
    #form_pemeriksaan.pa-redesign #tblDistribusi > tbody > tr.pa-ext-exam-main::before {
      content: '';
      grid-area: 1 / 1 / 2 / 5;
      align-self: end;
      height: 0;
      margin-bottom: -6px;
      border-bottom: 1px solid #e2e8f0;
      pointer-events: none;
    }
    #form_pemeriksaan.pa-redesign #tblDistribusi > tbody > tr.pa-ext-exam-main > td:nth-child(1),
    #form_pemeriksaan.pa-redesign #tblDistribusi > tbody > tr.pa-ext-exam-main > td:nth-child(2) {
      padding-bottom: 8px !important;
    }
    #form_pemeriksaan.pa-redesign #tblDistribusi > tbody > tr.pa-ext-exam-main > td:nth-child(2) p {
      margin: 0;
      font-size: 12.5px;
      line-height: 1.35;
    }
    #form_pemeriksaan.pa-redesign #tblDistribusi > tbody > tr.pa-ext-exam-main > td:nth-child(3) { grid-area: 2 / 1 / 3 / 2; }
    #form_pemeriksaan.pa-redesign #tblDistribusi > tbody > tr.pa-ext-exam-main > td:nth-child(4) { grid-area: 2 / 2 / 3 / 3; }
    #form_pemeriksaan.pa-redesign #tblDistribusi > tbody > tr.pa-ext-exam-main > td:nth-child(5) { grid-area: 2 / 3 / 3 / 4; }
    #form_pemeriksaan.pa-redesign #tblDistribusi > tbody > tr.pa-ext-exam-main > td:nth-child(6) { grid-area: 2 / 4 / 3 / 5; }
    #form_pemeriksaan.pa-redesign #tblDistribusi > tbody > tr.pa-ext-exam-main > td:nth-child(7) {
      grid-area: 3 / 1 / 4 / 5;
      margin-top: 2px;
    }
    #form_pemeriksaan.pa-redesign #tblDistribusi > tbody > tr.pa-ext-exam-main > td:nth-child(n + 3):nth-child(-n + 7)::before {
      display: block;
      font-size: 10px;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: .04em;
      color: #64748b;
      margin-bottom: 3px;
    }
    #form_pemeriksaan.pa-redesign #tblDistribusi > tbody > tr.pa-ext-exam-main > td:nth-child(3)::before { content: 'Samakan Dengan'; }
    #form_pemeriksaan.pa-redesign #tblDistribusi > tbody > tr.pa-ext-exam-main > td:nth-child(4)::before { content: 'Dokter Tujuan'; }
    #form_pemeriksaan.pa-redesign #tblDistribusi > tbody > tr.pa-ext-exam-main > td:nth-child(5)::before { content: 'Dokter Konsul'; }
    #form_pemeriksaan.pa-redesign #tblDistribusi > tbody > tr.pa-ext-exam-main > td:nth-child(6)::before { content: 'Lokasi Jaringan'; }
    #form_pemeriksaan.pa-redesign #tblDistribusi > tbody > tr.pa-ext-exam-main > td:nth-child(7)::before { content: 'Makroskopis'; }
    #form_pemeriksaan.pa-redesign #tblDistribusi > tbody > tr.pa-ext-exam-main > td :is(input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]), select) {
      display: block;
      width: 100%;
      box-sizing: border-box;
      min-width: 0 !important;
      padding: 5px 8px;
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      font-size: 12px;
      height: auto;
    }
    #form_pemeriksaan.pa-redesign #tblDistribusi > tbody > tr.pa-ext-exam-main > td .flex {
      display: block;
    }

    /* Baris lanjutan Mikroskopik / Kesimpulan menyatu di bawah kartu */
    #form_pemeriksaan.pa-redesign #tblDistribusi > tbody > tr.pa-ext-exam-sub {
      background: #fff;
      border: 1px solid #cbd5e1;
      border-top: 0;
      border-radius: 0;
      margin: 0;
      padding: 8px 14px 4px;
      box-shadow: 0 1px 2px rgba(15, 23, 42, .05);
    }
    #form_pemeriksaan.pa-redesign #tblDistribusi > tbody > tr.pa-ext-exam-sub.pa-ext-exam-sub-last {
      border-radius: 0 0 10px 10px;
      margin-bottom: 12px;
      padding-bottom: 12px;
    }
    /* Sel pembungkus Mikroskopik/Kesimpulan: wajib block 100%, kalau tetap
       table-cell browser membuat anonymous table yang menyusut (~685px). */
    #form_pemeriksaan.pa-redesign #tblDistribusi > tbody > tr.pa-ext-exam-sub > td {
      display: block !important;
      width: 100% !important;
      max-width: none !important;
    }
    #form_pemeriksaan.pa-redesign #tblDistribusi > tbody > tr.pa-ext-exam-sub table.table-no-colour,
    #form_pemeriksaan.pa-redesign #tblDistribusi > tbody > tr.pa-ext-exam-sub table.table-no-colour > tbody {
      display: block;
      width: 100%;
    }
    #form_pemeriksaan.pa-redesign #tblDistribusi > tbody > tr.pa-ext-exam-sub table.table-no-colour > tbody > tr {
      display: block;
      border: 0 !important;
      background: transparent !important;
      margin: 0 !important;
      padding: 0 !important;
      box-shadow: none;
      border-radius: 0;
    }
    #form_pemeriksaan.pa-redesign #tblDistribusi > tbody > tr.pa-ext-exam-sub table.table-no-colour > tbody > tr > td {
      display: block;
      border: 0 !important;
      padding: 0 !important;
      width: auto !important;
      max-width: none !important;
      background: transparent !important;
    }
    #form_pemeriksaan.pa-redesign #tblDistribusi > tbody > tr.pa-ext-exam-sub table.table-no-colour > tbody > tr > td:last-child {
      width: 100% !important;
    }
    #form_pemeriksaan.pa-redesign #tblDistribusi > tbody > tr.pa-ext-exam-sub .pa-rte-wrap {
      width: 100%;
      max-width: none;
    }
    #form_pemeriksaan.pa-redesign #tblDistribusi > tbody > tr.pa-ext-exam-sub table.table-no-colour > tbody > tr > td:first-child {
      padding-top: 8px !important;
      margin-bottom: 4px;
      font-weight: 700;
      font-size: 11px;
      letter-spacing: .03em;
      text-transform: uppercase;
      color: #475569;
    }

    /* ProseMirror editor di dalam form input */
    #form_pemeriksaan.pa-redesign .pa-rte-wrap,
    #form_pemeriksaan.pa-redesign .pa-rte-content {
      width: 100% !important;
      max-width: 100% !important;
      min-width: 0 !important;
      box-sizing: border-box;
      flex: 1 1 auto;
    }
    #form_pemeriksaan.pa-redesign .pa-rte-content .ProseMirror {
      width: 100% !important;
      box-sizing: border-box;
      min-height: 90px;
    }

    /* --- Sticky action bar bawah --- */
    #form_pemeriksaan.pa-redesign + .field-group {
      position: sticky;
      bottom: 0;
      z-index: 40;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 10px;
      padding: 10px 14px;
      margin-top: 16px;
      background: rgba(255, 255, 255, .96);
      border-top: 1px solid #cbd5e1;
      box-shadow: 0 -4px 14px rgba(15, 23, 42, .08);
      backdrop-filter: blur(4px);
    }
    #form_pemeriksaan.pa-redesign + .field-group input.tombol {
      padding: 7px 16px;
      border-radius: 6px;
      border: 1px solid #cbd5e1;
      background: #fff;
      color: #334155;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      height: auto;
    }
    #form_pemeriksaan.pa-redesign + .field-group input.tombol:hover { background: #f1f5f9; }
    #form_pemeriksaan.pa-redesign + .field-group input#simpan {
      background: #059669;
      border-color: #047857;
      color: #fff;
    }
    #form_pemeriksaan.pa-redesign + .field-group input#simpan:hover { background: #047857; }
    #form_pemeriksaan.pa-redesign + .field-group input#cetak {
      background: #1e293b;
      border-color: #0f172a;
      color: #fff;
    }
    #form_pemeriksaan.pa-redesign + .field-group input#cetak:hover { background: #0f172a; }
  `;
    document.head.appendChild(style);
  }
  var COLUMNS = [
    { id: "keluarga", title: "Data Keluarga", match: /^(nama|alamat) keluarga\b|^nama istri\b/ },
    {
      id: "rujukan",
      title: "Asal Rujukan & Nomor PA",
      match: /^(nama rs|dokter pengirim luar rs|no pa|diterima tanggal|tanggal hasil)\b/
    },
    {
      id: "klinis",
      title: "Info Klinis Spesimen",
      match: /^(lokasi|cara peroleh(an)?|keterangan klinis)\b/
    }
  ];
  var SUMMARY_MATCH = /^(tanggal|no\.? lab|no\.? rm|nama pasien)$/;
  var EXTRA_MATCH = /^(saran|icd-?o|catatan)\b/;
  function makeCardHead(num, title, sub) {
    const head = el("div", "pa-ext-card-head");
    const titleBox = el("div", "pa-ext-card-title");
    const badge = el("span", "pa-ext-card-num");
    badge.textContent = num;
    const text = el("span");
    text.textContent = title;
    titleBox.append(badge, text);
    head.appendChild(titleBox);
    if (sub) {
      const subEl = el("span", "pa-ext-card-sub");
      subEl.textContent = sub;
      head.appendChild(subEl);
    }
    return head;
  }
  function groupFieldsetChildren(fieldset) {
    const stash = el("div", "pa-ext-stash");
    const groups = [];
    let current = null;
    const nodes = Array.from(fieldset.childNodes);
    const startGroup = () => {
      const g = el("div", "pa-ext-field");
      g.dataset.label = "";
      groups.push({ node: g, label: "" });
      return g;
    };
    for (const node of nodes) {
      if (node.nodeType === Node.ELEMENT_NODE && node.tagName === "LEGEND") continue;
      if (node.nodeType === Node.TEXT_NODE) {
        if (!(node.textContent || "").trim()) {
          stash.appendChild(node);
        } else {
          (current ?? startGroup()).appendChild(node);
          if (!current) current = groups[groups.length - 1].node;
        }
        continue;
      }
      const elem = node.nodeType === Node.ELEMENT_NODE ? node : null;
      if (elem && elem.tagName === "LABEL") {
        const label = normLabel(elem.textContent || "");
        if (/^data keluarga$/.test(label)) {
          stash.appendChild(node);
          current = null;
          continue;
        }
        current = el("div", "pa-ext-field");
        current.dataset.label = label;
        current.appendChild(node);
        groups.push({ node: current, label });
        continue;
      }
      const mountedRte = elem instanceof HTMLTextAreaElement && elem.dataset.extRteMounted === "1";
      if (!elem || elem.tagName === "BR" || !mountedRte && isHiddenNode(elem)) {
        stash.appendChild(node);
        continue;
      }
      if (current) current.appendChild(node);
      else {
        startGroup().appendChild(node);
      }
    }
    fieldset.appendChild(stash);
    return { groups, stash };
  }
  function buildPatientCard(fieldset, groups) {
    fieldset.classList.add("pa-ext-card", "pa-ext-card-pasien");
    const summary = el("div", "pa-ext-summary");
    const grid = el("div", "pa-ext-grid");
    const cols = /* @__PURE__ */ new Map();
    for (const col of COLUMNS) {
      const box = el("div", "pa-ext-col");
      const title = el("h3", "pa-ext-col-title");
      title.textContent = col.title;
      box.appendChild(title);
      grid.appendChild(box);
      cols.set(col.id, box);
    }
    for (const g of groups) {
      if (SUMMARY_MATCH.test(g.label)) {
        summary.appendChild(g.node);
        continue;
      }
      const col = COLUMNS.find((c) => c.match.test(g.label));
      cols.get(col ? col.id : "klinis").appendChild(g.node);
    }
    fieldset.insertBefore(summary, fieldset.querySelector(".pa-ext-stash"));
    fieldset.insertBefore(grid, fieldset.querySelector(".pa-ext-stash"));
  }
  function buildExtraCard(form, groups) {
    if (document.getElementById("pa-ext-section-tambahan")) return;
    const extras = groups.filter((g) => EXTRA_MATCH.test(g.label));
    if (!extras.length) return;
    const card = el("section", "pa-ext-card pa-ext-card-tambahan");
    card.id = "pa-ext-section-tambahan";
    card.appendChild(makeCardHead("3", "ICD-O, Saran & Catatan"));
    const body = el("div", "pa-ext-grid");
    const icd = el("div");
    icd.style.gridColumn = "1 / -1";
    const twoCol = el("div");
    twoCol.style.display = "grid";
    twoCol.style.gridTemplateColumns = "repeat(2, minmax(0, 1fr))";
    twoCol.style.gap = "16px";
    twoCol.style.gridColumn = "1 / -1";
    for (const g of extras) {
      if (/^icd-?o$/.test(g.label)) icd.appendChild(g.node);
      else twoCol.appendChild(g.node);
    }
    body.append(icd, twoCol);
    card.appendChild(body);
    const dataList = form.querySelector("#tblDistribusi")?.closest(".data-list") || form.querySelector(".data-list");
    const host = dataList && form.contains(dataList) ? dataList : null;
    if (host?.parentElement) host.parentElement.insertBefore(card, host.nextSibling);
    else form.appendChild(card);
  }
  function tagResultRows(form) {
    const table = form.querySelector("#tblDistribusi");
    if (!table) return [];
    const rows = Array.from(table.querySelectorAll(":scope > tbody > tr"));
    rows.forEach(
      (tr) => tr.classList.remove(
        "pa-ext-exam-main",
        "pa-ext-exam-sub",
        "pa-ext-exam-sub-last",
        "pa-ext-exam-standalone"
      )
    );
    const headerLabels = Array.from(table.querySelectorAll(":scope > thead th")).map(
      (th) => (th.textContent || "").trim()
    );
    const fallbackLabels = [
      "No",
      "Nama Pemeriksaan",
      "Samakan Dengan",
      "Dokter Tujuan",
      "Dokter Konsul",
      "Lokasi Jaringan",
      "Makroskopis"
    ];
    const cellLabels = headerLabels.length ? headerLabels : fallbackLabels;
    const mains = [];
    let main = null;
    let subs = [];
    const closeGroup = () => {
      if (!main) return;
      if (subs.length) subs[subs.length - 1].classList.add("pa-ext-exam-sub-last");
      else main.classList.add("pa-ext-exam-standalone");
      main = null;
    };
    for (const tr of rows) {
      const spanTd = tr.querySelector(":scope > td[colspan]");
      const isSub = tr.children.length === 1 && !!spanTd && (parseInt(spanTd.getAttribute("colspan") || "1", 10) || 1) > 1;
      if (isSub) {
        tr.classList.add("pa-ext-exam-sub");
        if (main) subs.push(tr);
      } else {
        closeGroup();
        main = tr;
        subs = [];
        tr.classList.add("pa-ext-exam-main");
        Array.from(tr.children).forEach((cell, ci) => {
          const label = cellLabels[ci];
          if (!label) return;
          cell.querySelectorAll("input, select, textarea").forEach((ctrl) => {
            if (!ctrl.getAttribute("aria-label")) ctrl.setAttribute("aria-label", label);
          });
        });
        mains.push(tr);
      }
    }
    closeGroup();
    return mains;
  }
  function buildResultsHead(form, mains) {
    const table = form.querySelector("#tblDistribusi");
    if (!table) return;
    const head = el("div", "pa-ext-section-head");
    const title = el("div", "pa-ext-card-title");
    const badge = el("span", "pa-ext-card-num");
    badge.textContent = "2";
    const text = el("span");
    text.textContent = "Hasil Pemeriksaan Patologi Anatomi";
    title.append(badge, text);
    const count = el("span", "pa-ext-count");
    count.textContent = `${mains.length} Pemeriksaan`;
    head.append(title, count);
    const scroller = table.closest('div[style*="overflow"]');
    if (scroller && form.contains(scroller)) scroller.style.overflow = "visible";
    const host = table.closest(".data-list") || table;
    if (form.contains(host) && host.parentElement) host.before(head);
    else table.before(head);
  }
  function refreshResultsSection(form) {
    const mains = tagResultRows(form);
    const existing = form.querySelector(".pa-ext-section-head");
    if (existing) {
      const count = existing.querySelector(".pa-ext-count");
      if (count) count.textContent = `${mains.length} Pemeriksaan`;
      return;
    }
    buildResultsHead(form, mains);
  }
  function applyPaInputRedesign() {
    if (!document.documentElement.getAttribute("data-ext-lab-history")) return;
    const form = document.querySelector("#form_pemeriksaan");
    if (!form) return;
    ensureStyle();
    if (form.getAttribute(MARK_ATTR) !== "1") {
      try {
        const fieldsets = Array.from(form.querySelectorAll("fieldset"));
        const byLegend = fieldsets.filter(
          (fs) => /Data Pasien/i.test(fs.querySelector(":scope > legend")?.textContent || "")
        );
        const candidates = byLegend.length ? byLegend : fieldsets.filter((fs) => /Data Pasien/i.test(fs.textContent || ""));
        const fieldset = candidates.pop();
        if (fieldset && !fieldset.querySelector(".pa-ext-summary")) {
          const { groups } = groupFieldsetChildren(fieldset);
          buildPatientCard(fieldset, groups);
          buildExtraCard(form, groups);
        }
        form.setAttribute(MARK_ATTR, "1");
        form.classList.add("pa-redesign");
      } catch (err) {
        window.console.warn("[paInputRedesign] gagal menerapkan redesign", err);
        return;
      }
    }
    refreshResultsSection(form);
  }

  // src/features/inputHasilPa.ts
  whenFeatureEnabled("labHistory", function() {
    const $ = (sel) => document.querySelector(sel);
    const val = (sel) => $(sel)?.value?.trim() || "";
    let tanggalPengajuan = null;
    function readIds() {
      return {
        idLab: new URLSearchParams(window.location.search).get("id_lab") || val('input[name="id_lab"]'),
        idVisit: val('input[name="id_visit"]'),
        idHasilLab: val('input[name="hasil[1][id]"]')
      };
    }
    async function fetchPermintaanData(idLab, idVisit) {
      try {
        const res = await fetch(
          `/admisi/pelaksanaan_pelayanan/laboratorium-data?id_visit=${idVisit}`,
          {
            credentials: "same-origin"
          }
        );
        const html = await res.text();
        const rows = html.match(/<tr[^>]*>[\s\S]*?<\/tr>/gi) || [];
        const row = rows.find((r) => new RegExp(`nolab\\s*=\\s*['"]?${idLab}['"]?`, "i").test(r));
        if (!row) return null;
        const id = row.match(/cetakFormPermintaanLab\(\s*(\d+)/)?.[1] || null;
        const tgl = row.match(/edit_tanggal\(\s*\d+\s*,\s*\d+\s*,\s*"([^"]+)"/)?.[1] || null;
        return id ? { id, tgl } : null;
      } catch {
        return null;
      }
    }
    function openUrl(path) {
      window.open(path, "_blank");
    }
    const KEEP_FIELDS = ["dok_luar", "nama_rs"];
    const keepBest = {};
    let _keepCaseIntervalId = null;
    function camelWords(s) {
      return s.toLowerCase().split(" ").map((w) => w ? w.charAt(0).toUpperCase() + w.slice(1) : w).join(" ");
    }
    function readKeepField(name) {
      return document.querySelector(`[name="${name}"]`);
    }
    function noteValue(name, v) {
      const cur = keepBest[name];
      if (cur === void 0) {
        if (v) keepBest[name] = v;
        return false;
      }
      if (v === cur) return false;
      if (v.toLowerCase() !== cur.toLowerCase()) {
        keepBest[name] = v;
        return false;
      }
      if (v === camelWords(cur)) return true;
      keepBest[name] = v;
      return false;
    }
    function snapEvent() {
      try {
        for (const name of KEEP_FIELDS) {
          const el2 = readKeepField(name);
          if (el2) noteValue(name, (el2.value ?? "").trim());
        }
      } catch {
      }
    }
    function pollKeep() {
      try {
        for (const name of KEEP_FIELDS) {
          const el2 = readKeepField(name);
          if (!el2) continue;
          if (noteValue(name, (el2.value ?? "").trim())) {
            el2.value = keepBest[name];
            window.console.info("[paKeepCase] " + name + " dikembalikan ke ejaan asli");
          }
        }
      } catch {
      }
    }
    function patchXhrKeepCase() {
      const proto = window.XMLHttpRequest.prototype;
      if (proto.__extKeepPatched) return;
      proto.__extKeepPatched = true;
      const origOpen = proto.open;
      const origSend = proto.send;
      proto.open = function(...args) {
        try {
          const u = args[1];
          this.__extUrl = typeof u === "string" ? u : String(u);
        } catch {
        }
        return origOpen.apply(this, args);
      };
      proto.send = function(...args) {
        try {
          const self = this;
          const body = args[0];
          const url = self.__extUrl;
          if (Object.keys(keepBest).length && typeof url === "string" && url.includes("pemeriksaan-pa") && typeof body === "string" && body.includes("dok_luar=")) {
            const params = new URLSearchParams(body);
            let changed = false;
            for (const name of KEEP_FIELDS) {
              const base = keepBest[name];
              const curP = params.get(name);
              if (base && curP !== null && curP !== base && curP === camelWords(base)) {
                params.set(name, base);
                changed = true;
              }
            }
            if (changed) {
              window.console.info("[paKeepCase] payload dok_luar/nama_rs dikembalikan ke ejaan asli");
              return origSend.call(this, params.toString());
            }
          } else if (Object.keys(keepBest).length && typeof url === "string" && url.includes("pemeriksaan-pa") && typeof FormData !== "undefined" && body instanceof FormData && (body.has("dok_luar") || body.has("nama_rs"))) {
            for (const name of KEEP_FIELDS) {
              const base = keepBest[name];
              const cur = body.get(name);
              if (base && typeof cur === "string" && cur !== base && cur === camelWords(base)) {
                window.console.info("[paKeepCase] payload FormData " + name + " dikembalikan");
                body.set(name, base);
              }
            }
          }
        } catch {
        }
        return origSend.apply(this, args);
      };
    }
    function startKeepCase() {
      const w = window;
      if (w.__paKeepCase) return;
      w.__paKeepCase = true;
      snapEvent();
      document.addEventListener(
        "input",
        (e) => {
          const t = e.target;
          if (t && typeof t.matches === "function" && t.matches("input, textarea, select")) {
            snapEvent();
          }
        },
        true
      );
      document.addEventListener("focusout", () => snapEvent(), true);
      document.addEventListener("submit", () => snapEvent(), true);
      patchXhrKeepCase();
      _keepCaseIntervalId = window.setInterval(pollKeep, 300);
      window.console.info("[paKeepCase] aktif di input-hasil-pa");
    }
    function showEditTanggalModal(idLab, idVisit) {
      const overlay = document.createElement("div");
      overlay.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:999999;display:flex;align-items:center;justify-content:center;";
      const box = document.createElement("div");
      box.style.cssText = "background:#fff;border-radius:8px;padding:16px 18px;min-width:340px;box-shadow:0 8px 30px rgba(0,0,0,.25);font-family:Arial,sans-serif;";
      const title = document.createElement("div");
      title.textContent = "Edit Tanggal Pengajuan";
      title.style.cssText = "font-weight:700;font-size:14px;margin-bottom:10px;color:#1e293b;";
      const dateInput = document.createElement("input");
      dateInput.type = "date";
      dateInput.style.cssText = "width:100%;box-sizing:border-box;border:1px solid #cbd5e1;border-radius:6px;font-size:13px;padding:10px;";
      const m = tanggalPengajuan?.match(/^(\d{2})\/(\d{2})\/(\d{4})/);
      if (m) dateInput.value = `${m[3]}-${m[2]}-${m[1]}`;
      const hint = document.createElement("div");
      hint.textContent = "Server menerima dd/mm/yyyy hh:mm:ss \u2014 waktu diset otomatis ke 00:00:00.";
      hint.style.cssText = "font-size:11px;color:#64748b;margin:4px 0 12px;";
      const btnRow = document.createElement("div");
      btnRow.style.cssText = "display:flex;justify-content:flex-end;";
      const save = document.createElement("button");
      save.type = "button";
      save.textContent = "Edit Tanggal";
      save.style.cssText = "margin:18px;padding:15px;border:none;border-radius:6px;font-size:12px;font-weight:600;color:#fff;background:#2563eb;cursor:pointer;";
      const cancel = document.createElement("button");
      cancel.type = "button";
      cancel.textContent = "Batal";
      cancel.style.cssText = "margin:18px;padding:15px;border:none;border-radius:6px;font-size:12px;font-weight:600;color:#fff;background:#dc2626;cursor:pointer;";
      save.addEventListener("click", async () => {
        const raw = dateInput.value.trim();
        if (!raw) {
          alert("Isi tanggal pengajuan baru dulu.");
          return;
        }
        const [y, mo, da] = raw.split("-");
        const date = `${da}/${mo}/${y} 00:00:00`;
        save.disabled = true;
        save.textContent = "Menyimpan\u2026";
        let ok;
        try {
          const res = await fetch("/laboratorium/control/edit_tanggal", {
            method: "POST",
            credentials: "same-origin",
            headers: {
              "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
              "X-Requested-With": "XMLHttpRequest"
            },
            body: new URLSearchParams({
              lab: idLab,
              id_visit: idVisit,
              date,
              action: "edit"
            }).toString()
          });
          ok = (await res.json()).status == 1;
        } catch {
          ok = false;
        }
        overlay.remove();
        alert(ok ? "Edit Tanggal Pengajuan berhasil diubah." : "Gagal menyimpan tanggal baru.");
        if (ok) window.location.reload();
      });
      cancel.addEventListener("click", () => overlay.remove());
      overlay.addEventListener("click", (e) => {
        if (e.target === overlay) overlay.remove();
      });
      btnRow.append(save, cancel);
      box.append(title, dateInput, hint, btnRow);
      overlay.appendChild(box);
      document.body.appendChild(overlay);
      dateInput.focus();
    }
    function renderActions() {
      const fieldset = Array.from(document.querySelectorAll("fieldset")).find(
        (fs) => fs.textContent?.includes("Data Pasien")
      );
      if (!fieldset) return;
      const old = document.querySelector("[data-ext-lab-actions]");
      if (old) old.remove();
      const { idLab, idVisit, idHasilLab } = readIds();
      if (!idLab || !idVisit || !idHasilLab) {
        console.warn("[inputHasilPa] Missing ids", { idLab, idVisit, idHasilLab });
        return;
      }
      const container = document.createElement("div");
      container.setAttribute("data-ext-lab-actions", "true");
      container.style.cssText = "display:flex;flex-wrap:wrap;gap:8px;margin:10px 0;";
      const mk = (label, variant, onClick) => {
        const b = document.createElement("ext-btn");
        b.setAttribute("variant", variant);
        b.setAttribute("size", "sm");
        b.textContent = label;
        b.addEventListener("click", onClick);
        return b;
      };
      let permintaanId = idHasilLab;
      fetchPermintaanData(idLab, idVisit).then((got) => {
        if (got) {
          permintaanId = got.id;
          tanggalPengajuan = got.tgl;
          console.log("[inputHasilPa] permintaan data", { idLab, idVisit, id: got.id, tgl: got.tgl });
        } else {
          console.info(
            `[inputHasilPa] Baris lab ${idLab} tidak ada di daftar; pakai id hasil[1][id]=${permintaanId}.`
          );
        }
      });
      container.append(
        mk("Edit Tanggal Pengajuan", "primary", () => showEditTanggalModal(idLab, idVisit)),
        mk(
          "Cetak",
          "info",
          () => openUrl(`/laboratorium/print/hasil-lab?id=${idLab}&nolab=${idLab}`)
        ),
        mk(
          "Cetak Form Permintaan Lab",
          "secondary",
          () => openUrl(
            `/admisi/formulir-permintaan-labor/cetak?id=${permintaanId}&id_visit=${idVisit}&jenis=cetak`
          )
        ),
        // tombol asli panggil editFormPermintaanLab(idHasilLab) — 1 arg → id_visit=undefined
        mk(
          "Edit Form Permintaan Lab",
          "secondary",
          () => openUrl(
            `/admisi/formulir-permintaan-labor/form?id=${permintaanId}&id_visit=undefined&jenis=edit`
          )
        ),
        mk(
          "Halaman Asli Pengajuan Lab",
          "ghost",
          () => openUrl(`/admisi/pelaksanaan_pelayanan/laboratorium-data?id_visit=${idVisit}`)
        )
      );
      const target = Array.from(document.querySelectorAll("fieldset")).find(
        (fs) => fs.textContent?.includes("Tanggal Hasil")
      );
      if (target) {
        target.after(container);
      } else {
        const form = document.querySelector("form");
        if (form) form.appendChild(container);
        else fieldset.after(container);
      }
    }
    function renameCaraPerolehanLabel() {
      try {
        const labels = Array.from(document.querySelectorAll("label"));
        for (const l of labels) {
          const t = (l.textContent || "").trim();
          if (/^(cara|care)\s+peroleh(an)?$/i.test(t)) l.textContent = "Cara Perolehan";
        }
        if (!labels.some((l) => (l.textContent || "").trim() === "Cara Perolehan")) {
          const ta = document.querySelector(
            '#cara_peroleh, textarea[name="cara_peroleh"]'
          );
          if (ta) {
            const parent = ta.parentElement;
            const cand = parent?.querySelectorAll("span, div");
            if (cand) {
              for (const el2 of Array.from(cand)) {
                if (/^(cara|care)\s+peroleh(an)?$/i.test((el2.textContent || "").trim())) {
                  el2.textContent = "Cara Perolehan";
                  break;
                }
              }
            }
          }
        }
      } catch {
      }
    }
    function addInputHints() {
      const hints = [
        [
          '#tblDistribusi textarea[name$="[makroskopis]"], textarea[name*="makroskopis"], textarea#makroskopis',
          "Contoh:\nDiterima ...\nI. ...\n- ...\n\n2x Enter = baris kosong"
        ],
        [
          '#tblDistribusi textarea[name$="[mikroskopis]"], textarea[name*="mikroskopis"], textarea#mikroskopis',
          "Contoh:\nI. Sediaan berasal dari ...\n- *Papilla mamma:* ...\n-- Sub-poin ...\n\nII. ..."
        ],
        [
          '#tblDistribusi textarea[name$="[kesimpulan]"], textarea[name*="kesimpulan"], textarea#kesimpulan',
          "Contoh:\nI. ...\nII. ...\n\nGunakan *teks* untuk tebal, _teks_ untuk miring"
        ],
        [
          '#tblDistribusi textarea[name$="[catatan]"], textarea[name="catatan"], textarea#catatan',
          "Contoh:\n- Catatan penting...\n- ..."
        ],
        [
          '#tblDistribusi textarea[name$="[saran]"], textarea[name="saran"], textarea#saran',
          "Contoh:\n- Saran pemeriksaan lanjutan...\n- ..."
        ]
      ];
      for (const [selector, hint] of hints) {
        document.querySelectorAll(selector).forEach((ta) => {
          if (ta.dataset.extPaHint === "1") return;
          if (!ta.placeholder?.trim()) ta.placeholder = hint;
          ta.dataset.extPaHint = "1";
        });
      }
      document.querySelectorAll("textarea").forEach((ta) => {
        if (ta.dataset.extPaHint === "1" || ta.closest("#tblDistribusi")) return;
        const idEsc = typeof CSS !== "undefined" && CSS.escape ? CSS.escape(ta.id) : ta.id;
        const labelText = (ta.id ? document.querySelector(`label[for="${idEsc}"]`)?.textContent || "" : "").trim().toLowerCase();
        const cellLabel = (ta.closest("tr")?.querySelector("td,th")?.textContent || "").trim().toLowerCase();
        if (/^catatan\b/.test(labelText) || /^catatan\b/.test(cellLabel)) {
          if (!ta.placeholder?.trim()) ta.placeholder = "Contoh:\n- Catatan penting...\n- ...";
          ta.dataset.extPaHint = "1";
        } else if (/^saran\b/.test(labelText) || /^saran\b/.test(cellLabel)) {
          if (!ta.placeholder?.trim())
            ta.placeholder = "Contoh:\n- Saran pemeriksaan lanjutan...\n- ...";
          ta.dataset.extPaHint = "1";
        }
      });
    }
    let hintObserver = null;
    function injectUi() {
      if (!document.documentElement.getAttribute("data-ext-lab-history")) return;
      startKeepCase();
      renameCaraPerolehanLabel();
      applyPaInputRedesign();
      addInputHints();
      if (!hintObserver && document.body) {
        hintObserver = new MutationObserver(() => {
          addInputHints();
        });
        hintObserver.observe(document.body, { childList: true, subtree: true });
      }
      renderActions();
    }
    const start = performance.now();
    (function poll() {
      if (document.documentElement.getAttribute("data-ext-lab-history")) {
        injectUi();
      } else if (performance.now() - start < 5e3) {
        setTimeout(poll, 200);
      }
    })();
    const origPushState = history.pushState;
    history.pushState = function(...args) {
      origPushState.apply(this, args);
      setTimeout(injectUi, 100);
    };
    window.addEventListener("popstate", () => setTimeout(injectUi, 100));
    window.addEventListener("pagehide", (event) => {
      if (event.persisted) return;
      if (_keepCaseIntervalId !== null) {
        clearInterval(_keepCaseIntervalId);
        _keepCaseIntervalId = null;
      }
      if (hintObserver) {
        hintObserver.disconnect();
        hintObserver = null;
      }
    });
  });
})();
