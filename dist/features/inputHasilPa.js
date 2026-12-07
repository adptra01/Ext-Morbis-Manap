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
  var tokensInjected = false;
  function injectGlobalTokens() {
    if (tokensInjected) return;
    tokensInjected = true;
    const style = document.createElement("style");
    style.id = "ext-token-css";
    style.textContent = TOKENS_CSS.replace(":host", ":root");
    document.head.appendChild(style);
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
    function ensurePaGuideStyle() {
      if (document.getElementById("ext-pa-input-guide-style")) return;
      injectGlobalTokens();
      const style = document.createElement("style");
      style.id = "ext-pa-input-guide-style";
      style.textContent = `
      #ext-pa-input-guide {
        --pa-guide-ink: var(--ext-text, #1c2530);
        --pa-guide-muted: var(--ext-text-muted, #667085);
        --pa-guide-line: var(--ext-border, #d0d5dd);
        --pa-guide-accent: var(--ext-primary, #00875a);
        --pa-guide-soft: var(--ext-primary-soft, #e6f4ef);
        --pa-guide-surface: var(--ext-surface, #ffffff);
        box-sizing: border-box;
        margin: 10px 0 14px;
        border: 1px solid var(--pa-guide-line);
        border-radius: var(--ext-radius-md, 10px);
        background: var(--pa-guide-surface);
        color: var(--pa-guide-ink);
        font-family: var(--ext-font-family, "Plus Jakarta Sans", -apple-system, "Segoe UI", Arial, sans-serif);
        font-size: 12px;
        line-height: 1.45;
        box-shadow: var(--ext-shadow-sm, 0 1px 2px rgba(16, 24, 40, 0.06));
        overflow: hidden;
      }
      #ext-pa-input-guide *,
      #ext-pa-input-guide *::before,
      #ext-pa-input-guide *::after { box-sizing: border-box; }
      #ext-pa-input-guide .pa-guide-head {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 12px;
        padding: 12px 14px;
        background: var(--ext-surface-2, #f8fafc);
        border-bottom: 1px solid var(--pa-guide-line);
      }
      #ext-pa-input-guide[data-collapsed="1"] .pa-guide-head { border-bottom: none; }
      #ext-pa-input-guide[data-collapsed="1"] .pa-guide-body { display: none; }
      #ext-pa-input-guide .pa-guide-eyebrow {
        margin: 0 0 2px;
        color: var(--pa-guide-accent);
        font-size: 10px;
        font-weight: 700;
        letter-spacing: 0.08em;
        text-transform: uppercase;
      }
      #ext-pa-input-guide .pa-guide-title {
        margin: 0 0 2px;
        color: var(--pa-guide-ink);
        font-size: 14px;
        font-weight: 700;
        line-height: 1.25;
      }
      #ext-pa-input-guide .pa-guide-sub {
        color: var(--pa-guide-muted);
        font-size: 11px;
      }
      #ext-pa-input-guide .pa-guide-toggle {
        flex: 0 0 auto;
        margin: 1px 0 0;
        padding: 5px 10px;
        border: 1px solid var(--pa-guide-line);
        border-radius: 999px;
        background: var(--pa-guide-surface);
        color: var(--pa-guide-accent);
        font: 600 11px/1.2 var(--ext-font-family, "Plus Jakarta Sans", -apple-system, "Segoe UI", Arial, sans-serif);
        cursor: pointer;
      }
      #ext-pa-input-guide .pa-guide-toggle:hover { background: var(--pa-guide-soft); }
      #ext-pa-input-guide .pa-guide-toggle:focus-visible {
        outline: none;
        box-shadow: var(--ext-ring, 0 0 0 3px rgba(0, 135, 90, 0.35));
      }
      #ext-pa-input-guide .pa-guide-body { padding: 12px 14px 14px; }
      #ext-pa-input-guide .pa-guide-cols {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 16px 22px;
      }
      #ext-pa-input-guide .pa-guide-group h4 {
        margin: 0 0 7px;
        color: var(--pa-guide-accent);
        font-size: 10px;
        font-weight: 700;
        letter-spacing: 0.07em;
        text-transform: uppercase;
      }
      #ext-pa-input-guide .pa-guide-list { display: grid; gap: 5px; }
      #ext-pa-input-guide .pa-guide-item {
        display: grid;
        grid-template-columns: minmax(70px, max-content) minmax(0, 1fr);
        gap: 8px;
        align-items: baseline;
      }
      #ext-pa-input-guide .pa-guide-item code {
        display: inline-block;
        width: max-content;
        max-width: 100%;
        padding: 1px 5px;
        border: 1px solid var(--pa-guide-line);
        border-radius: 4px;
        background: var(--ext-surface-2, #f8fafc);
        color: var(--pa-guide-accent);
        font-family: ui-monospace, Consolas, "Courier New", monospace;
        font-size: 11px;
        line-height: 1.4;
        white-space: nowrap;
      }
      #ext-pa-input-guide .pa-guide-ex {
        color: var(--pa-guide-muted);
        font-size: 11px;
      }
      #ext-pa-input-guide .pa-guide-notes {
        display: flex;
        flex-wrap: wrap;
        gap: 6px 14px;
        margin-top: 11px;
        padding-top: 9px;
        border-top: 1px dashed var(--pa-guide-line);
        color: var(--pa-guide-muted);
        font-size: 11px;
      }
      #ext-pa-input-guide .pa-guide-notes b { color: var(--pa-guide-ink); font-weight: 600; }
      #ext-pa-input-guide .pa-guide-foot {
        margin-top: 7px;
        color: var(--pa-guide-muted);
        font-size: 11px;
      }
      @media (max-width: 720px) {
        #ext-pa-input-guide .pa-guide-cols { grid-template-columns: 1fr; }
      }
      @media print {
        #ext-pa-input-guide { display: none !important; }
      }
    `;
      document.head.appendChild(style);
    }
    function addPaInputGuide() {
      if (document.getElementById("ext-pa-input-guide")) return;
      const makroTextarea = document.querySelector(
        '#tblDistribusi textarea[name$="[makroskopis]"], textarea[name*="makroskopis"]'
      );
      const host = document.querySelector("#tblDistribusi") || Array.from(document.querySelectorAll("table")).find(
        (t) => /makroskopis/i.test(t.textContent || "")
      ) || makroTextarea?.closest("table") || makroTextarea?.closest("fieldset");
      if (!host?.parentElement) return;
      ensurePaGuideStyle();
      const box = document.createElement("section");
      box.id = "ext-pa-input-guide";
      box.setAttribute("data-collapsed", "0");
      box.innerHTML = '<div class="pa-guide-head"><div><div class="pa-guide-eyebrow">Input hasil PA</div><div class="pa-guide-title">Panduan simbol input</div><div class="pa-guide-sub">Simbol di bawah otomatis diubah saat hasil dicetak.</div></div><button type="button" class="pa-guide-toggle" data-act="toggle" aria-expanded="true">Sembunyikan</button></div><div class="pa-guide-body"><div class="pa-guide-cols"><div class="pa-guide-group"><h4>Penomoran &amp; poin</h4><div class="pa-guide-list"><div class="pa-guide-item"><code>I. II. III.</code><span>Nomor utama <span class="pa-guide-ex">\xB7 I. Sediaan \u2026</span></span></div><div class="pa-guide-item"><code>1. 2. 3.</code><span>Nomor angka <span class="pa-guide-ex">\xB7 1. Deskripsi \u2026</span></span></div><div class="pa-guide-item"><code>a. b. c.</code><span>Sub-huruf <span class="pa-guide-ex">\xB7 a. Rincian \u2026</span></span></div><div class="pa-guide-item"><code>-</code><span>Poin <span class="pa-guide-ex">\xB7 - Negative for malignancy</span></span></div><div class="pa-guide-item"><code>--</code><span>Sub-poin <span class="pa-guide-ex">\xB7 -- Sub-detail \u2026</span></span></div><div class="pa-guide-item"><code>---</code><span>Sub-sub-poin <span class="pa-guide-ex">\xB7 --- Rincian \u2026</span></span></div><div class="pa-guide-item"><code>&gt;</code><span>Geser kanan tanpa nomor/poin <span class="pa-guide-ex">&rarr; &gt; Teks menjorok</span></span></div></div></div><div class="pa-guide-group"><h4>Gaya teks</h4><div class="pa-guide-list"><div class="pa-guide-item"><code>*teks*</code><span>Tebal <span class="pa-guide-ex">\xB7 <strong>teks</strong></span></span></div><div class="pa-guide-item"><code>_teks_</code><span>Miring <span class="pa-guide-ex">\xB7 <em>teks</em></span></span></div><div class="pa-guide-item"><code>__teks__</code><span>Garis bawah <span class="pa-guide-ex">\xB7 <u>teks</u></span></span></div><div class="pa-guide-item"><code>*_teks_*</code><span>Tebal + miring <span class="pa-guide-ex">\xB7 <strong><em>teks</em></strong></span></span></div></div></div></div><div class="pa-guide-notes"><span><b>1x Enter</b> baris baru</span><span><b>2x Enter</b> baris kosong / jeda paragraf</span><span><b>DD:</b> setelah baris kosong jadi rata kiri</span><span><b>ICD-O : 8070/3</b> otomatis rata kiri &amp; tebal</span></div><div class="pa-guide-foot">Kesimpulan, Catatan, Saran, dan ICD-O otomatis dicetak tebal. Tulis marker tanpa spasi di dalamnya.</div></div>';
      const toggle = box.querySelector('[data-act="toggle"]');
      toggle?.addEventListener("click", () => {
        const collapsed = box.getAttribute("data-collapsed") === "1";
        box.setAttribute("data-collapsed", collapsed ? "0" : "1");
        toggle.setAttribute("aria-expanded", collapsed ? "true" : "false");
        toggle.textContent = collapsed ? "Sembunyikan" : "Tampilkan";
      });
      host.parentElement.insertBefore(box, host);
    }
    function injectUi() {
      if (!document.documentElement.getAttribute("data-ext-lab-history")) return;
      startKeepCase();
      renameCaraPerolehanLabel();
      addInputHints();
      addPaInputGuide();
      if (!hintObserver && document.body) {
        hintObserver = new MutationObserver(() => {
          addInputHints();
          addPaInputGuide();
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
    window.addEventListener("pagehide", () => {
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
