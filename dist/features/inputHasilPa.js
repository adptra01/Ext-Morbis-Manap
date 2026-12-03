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
  function attachShadowWithTokens(el, mode = "open") {
    const root = el.attachShadow({ mode });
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

  // src/features/shared/paRichEditor.ts
  var ROMAN_NUMERALS = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"];
  var MARKER_REGEX = /^\s*(--|-|•|([IVXLC]+)\.|([0-9]+)\.|([a-z])\.)\s+/i;
  function detectLineKind(text) {
    const match = text.match(MARKER_REGEX);
    if (!match) return null;
    if (match[1] === "--" || match[1] === "-") return { kind: "dash", value: match[1] };
    if (match[1] === "\u2022") return { kind: "dot", value: "\u2022" };
    if (match[2]) return { kind: "roman", value: match[2].toUpperCase() };
    if (match[3]) return { kind: "number", value: match[3] };
    if (match[4]) return { kind: "alpha", value: match[4].toLowerCase() };
    return null;
  }
  function getLineStart(text, pos) {
    const i = text.lastIndexOf("\n", Math.max(0, pos - 1));
    return i === -1 ? 0 : i + 1;
  }
  function getLineEnd(text, pos) {
    const i = text.indexOf("\n", pos);
    return i === -1 ? text.length : i;
  }
  function replaceLineMarker(line, newMarker) {
    if (MARKER_REGEX.test(line)) return line.replace(MARKER_REGEX, newMarker);
    if (!newMarker) return line;
    return newMarker + line.replace(/^\s*/, "");
  }
  function getNextMarkerForLevel(prevLines, kind) {
    if (kind === "dash") return "- ";
    if (kind === "dot") return "\u2022 ";
    for (let i = prevLines.length - 1; i >= 0; i--) {
      const detected = detectLineKind(prevLines[i]);
      if (!detected || detected.kind !== kind) continue;
      if (kind === "roman") {
        const idx = ROMAN_NUMERALS.indexOf(detected.value);
        return idx >= 0 && idx + 1 < ROMAN_NUMERALS.length ? `${ROMAN_NUMERALS[idx + 1]}. ` : "I. ";
      }
      if (kind === "number") return `${parseInt(detected.value, 10) + 1}. `;
      if (kind === "alpha") {
        const code = detected.value.charCodeAt(0);
        return code >= 97 && code < 122 ? `${String.fromCharCode(code + 1)}. ` : "a. ";
      }
    }
    if (kind === "roman") return "I. ";
    if (kind === "number") return "1. ";
    return "a. ";
  }
  function toggleListKind(line, kind, prevLines = []) {
    const current = detectLineKind(line);
    if (current?.kind === kind && current.value !== "--") {
      return replaceLineMarker(line, "");
    }
    return replaceLineMarker(line, getNextMarkerForLevel(prevLines, kind));
  }
  function setTextareaValue(textarea, value, start, end) {
    textarea.value = value;
    textarea.focus();
    textarea.setSelectionRange(start, end);
    textarea.dispatchEvent(new Event("input", { bubbles: true }));
    textarea.dispatchEvent(new Event("change", { bubbles: true }));
  }
  function insertAtCursor(textarea, insert) {
    const start = textarea.selectionStart ?? 0;
    const end = textarea.selectionEnd ?? 0;
    const next = textarea.value.slice(0, start) + insert + textarea.value.slice(end);
    const pos = start + insert.length;
    setTextareaValue(textarea, next, pos, pos);
  }
  function transformSelectedLines(textarea, fn) {
    const value = textarea.value;
    const start = textarea.selectionStart ?? 0;
    const end = textarea.selectionEnd ?? 0;
    const lineStart = getLineStart(value, start);
    const lineEnd = getLineEnd(value, end);
    const before = value.slice(0, lineStart);
    const selected = value.slice(lineStart, lineEnd);
    const after = value.slice(lineEnd);
    const prevLines = before.split("\n");
    const lines = selected.split("\n");
    const out = lines.map((line, i) => {
      const context = prevLines.concat(lines.slice(0, i));
      return fn(line, context);
    });
    const nextSelected = out.join("\n");
    const next = before + nextSelected + after;
    setTextareaValue(textarea, next, lineStart, lineStart + nextSelected.length);
  }
  function wrapSelection(textarea, marker) {
    const value = textarea.value;
    let start = textarea.selectionStart ?? 0;
    const end = textarea.selectionEnd ?? 0;
    if (start === end) {
      const insert = marker + marker;
      const next2 = value.slice(0, start) + insert + value.slice(end);
      setTextareaValue(textarea, next2, start + 1, start + 1);
      return;
    }
    const lineStart = getLineStart(value, start);
    const prefix = value.slice(lineStart, start);
    const m = prefix.match(MARKER_REGEX);
    if (m && start - lineStart < m[0].length) {
      start = lineStart + m[0].length;
    }
    if (start >= end) return;
    const selected = value.slice(start, end);
    const next = value.slice(0, start) + marker + selected + marker + value.slice(end);
    setTextareaValue(textarea, next, start + marker.length, end + marker.length);
  }
  function clearFormatting(textarea) {
    transformSelectedLines(textarea, (line) => {
      let out = replaceLineMarker(line, "");
      out = out.replace(/^\s*--\s+/g, "");
      out = out.replace(/\*([^\n*]+)\*/g, "$1").replace(/_([^\n_]+)_/g, "$1");
      out = out.replace(/\*\*/g, "").replace(/__/g, "");
      return out;
    });
  }
  function attachPaRichEditor(textarea) {
    if (!textarea || textarea.dataset.paRichAttached === "1") return;
    textarea.dataset.paRichAttached = "1";
    const wrapper = document.createElement("div");
    wrapper.className = "ext-pa-text-toolbar";
    wrapper.style.cssText = "display:flex !important;flex-wrap:wrap;gap:4px;padding:5px 6px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:6px 6px 0 0;box-sizing:border-box;position:static !important;float:none !important;";
    const buttons = [
      {
        label: "I. II.",
        title: "Penomoran Romawi",
        action: () => transformSelectedLines(
          textarea,
          (line, prev) => toggleListKind(line, "roman", prev.slice(0, -1))
        )
      },
      {
        label: "1. 2.",
        title: "Penomoran angka",
        action: () => transformSelectedLines(
          textarea,
          (line, prev) => toggleListKind(line, "number", prev.slice(0, -1))
        )
      },
      {
        label: "-",
        title: "Poin dash",
        action: () => transformSelectedLines(
          textarea,
          (line, prev) => toggleListKind(line, "dash", prev.slice(0, -1))
        )
      },
      {
        label: "\u2192",
        title: "Indent",
        action: () => transformSelectedLines(textarea, (line) => {
          if (/^\s*-\s+/.test(line) && !/^\s*--\s+/.test(line))
            return line.replace(/^(\s*)-\s+/, "$1-- ");
          if (/^\s*[0-9]+\.\s+/.test(line)) return line.replace(/^(\s*)[0-9]+\.\s+/, "$1a. ");
          return line;
        })
      },
      {
        label: "\u2190",
        title: "Outdent",
        action: () => transformSelectedLines(textarea, (line) => {
          if (/^\s*--\s+/.test(line)) return line.replace(/^(\s*)--\s+/, "$1- ");
          if (/^\s*[a-z]\.\s+/i.test(line)) return line.replace(/^(\s*)[a-z]\.\s+/i, "$11. ");
          return replaceLineMarker(line, "");
        })
      },
      { label: "B", title: "Bold (*teks*)", action: () => wrapSelection(textarea, "*") },
      { label: "I", title: "Italic (_teks_)", action: () => wrapSelection(textarea, "_") },
      { label: "\xB1", title: "Sisipkan \xB1", action: () => insertAtCursor(textarea, "\xB1") },
      { label: "\xD7", title: "Hapus format/marker", action: () => clearFormatting(textarea) }
    ];
    for (const btn of buttons) {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = btn.label;
      b.title = btn.title;
      b.style.cssText = "padding:2px 7px;font-size:12px;border:1px solid #cbd5e1;background:#fff;border-radius:4px;cursor:pointer;color:#1e293b;";
      b.addEventListener("mousedown", (e) => {
        e.preventDefault();
        btn.action();
      });
      wrapper.appendChild(b);
    }
    textarea.style.display = "";
    textarea.style.width = "100%";
    textarea.style.boxSizing = "border-box";
    textarea.style.borderTopLeftRadius = "0";
    textarea.style.borderTopRightRadius = "0";
    textarea.insertAdjacentElement("beforebegin", wrapper);
  }
  function initPaRichEditors(root = document) {
    const selector = [
      '#tblDistribusi textarea[name$="[makroskopis]"]',
      '#tblDistribusi textarea[name$="[mikroskopis]"]',
      '#tblDistribusi textarea[name$="[kesimpulan]"]',
      '#tblDistribusi textarea[name$="[catatan]"]',
      '#tblDistribusi textarea[name$="[saran]"]',
      'textarea[name="catatan"]',
      'textarea[name="saran"]',
      "textarea#catatan",
      "textarea#saran"
    ].join(", ");
    root.querySelectorAll(selector).forEach((textarea) => {
      if (!textarea.isConnected || textarea.style.display === "none") return;
      if (textarea.dataset.paRichAttached === "1") return;
      attachPaRichEditor(textarea);
    });
    root.querySelectorAll("textarea").forEach((textarea) => {
      if (textarea.dataset.paRichAttached === "1") return;
      if (textarea.closest("#tblDistribusi")) return;
      const idEsc = typeof CSS !== "undefined" && CSS.escape ? CSS.escape(textarea.id) : textarea.id;
      const labelText = (textarea.id ? document.querySelector(`label[for="${idEsc}"]`)?.textContent || "" : "").trim().toLowerCase();
      const cellLabel = (textarea.closest("tr")?.querySelector("td,th")?.textContent || "").trim().toLowerCase();
      if (/^(catatan|saran)\b/.test(labelText) || /^(catatan|saran)\b/.test(cellLabel)) {
        if (!textarea.isConnected || textarea.style.display === "none") return;
        attachPaRichEditor(textarea);
      }
    });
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
          const el = readKeepField(name);
          if (el) noteValue(name, (el.value ?? "").trim());
        }
      } catch {
      }
    }
    function pollKeep() {
      try {
        for (const name of KEEP_FIELDS) {
          const el = readKeepField(name);
          if (!el) continue;
          if (noteValue(name, (el.value ?? "").trim())) {
            el.value = keepBest[name];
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
              for (const el of Array.from(cand)) {
                if (/^(cara|care)\s+peroleh(an)?$/i.test((el.textContent || "").trim())) {
                  el.textContent = "Cara Perolehan";
                  break;
                }
              }
            }
          }
        }
      } catch {
      }
    }
    let paEditorObserver = null;
    function enhancePaTextareas() {
      initPaRichEditors();
      if (paEditorObserver || !document.body) return;
      paEditorObserver = new MutationObserver(() => initPaRichEditors());
      paEditorObserver.observe(document.body, { childList: true, subtree: true });
    }
    function injectUi() {
      if (!document.documentElement.getAttribute("data-ext-lab-history")) return;
      startKeepCase();
      renameCaraPerolehanLabel();
      enhancePaTextareas();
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
    window.addEventListener("pagehide", () => {
      if (_keepCaseIntervalId !== null) {
        clearInterval(_keepCaseIntervalId);
        _keepCaseIntervalId = null;
      }
    });
  });
})();
