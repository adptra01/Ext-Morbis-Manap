"use strict";var __morbis_feature=(()=>{var ee='"Plus Jakarta Sans", -apple-system, "Segoe UI", Roboto, Arial, sans-serif',te=`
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
    --ext-font-family: ${ee};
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
`,D=null;function ae(){return D||(D=new CSSStyleSheet,D.replaceSync(te)),D}var F=!1;function ne(){if(F||document.getElementById("ext-pjs-font"))return;F=!0;let e=document.createElement("link");e.id="ext-pjs-font",e.rel="stylesheet",e.href="http://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap",document.head.appendChild(e)}function $(e,t="open"){let r=e.attachShadow({mode:t});return r.adoptedStyleSheets=[ae()],ne(),r}var re=`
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
`,j=class extends HTMLElement{constructor(){super();let t=$(this);t.innerHTML=`
      <style>${re}</style>
      <button type="button">
        <span class="spinner" aria-hidden="true"></span>
        <span class="label"><slot></slot></span>
      </button>
    `,this.btn=t.querySelector("button")}connectedCallback(){this.btn.disabled=this.hasAttribute("disabled")||this.hasAttribute("loading"),this.btn.setAttribute("aria-busy",this.hasAttribute("loading")?"true":"false"),this.btn.addEventListener("click",t=>{if(this.hasAttribute("loading")||this.hasAttribute("disabled")){t.stopPropagation(),t.preventDefault();return}})}static get observedAttributes(){return["disabled","loading"]}attributeChangedCallback(t){(t==="disabled"||t==="loading")&&(this.btn.disabled=this.hasAttribute("disabled")||this.hasAttribute("loading"),this.btn.setAttribute("aria-busy",this.hasAttribute("loading")?"true":"false"))}},R=typeof window<"u"?window.customElements:null;if(R)try{R.get("ext-btn")||R.define("ext-btn",j)}catch(e){console.warn("[MORBIS Ext] gagal registrasi ext-btn:",e)}var q="extensionConfig";function N(e,t,r){if(t?.extensionEnabled===!1)return!1;let o=t?.features?.[e];if(!o)return!0;if(o.enabled===!1)return!1;let u=r??t?.currentRole??"admin";if(u==="admin")return!0;let d=o.allowedRoles;return!Array.isArray(d)||d.length===0?!0:d.includes(u)}async function ie(e){try{let t=await chrome.runtime.sendMessage({type:"GET_CONFIG"});if(t?.config)return N(e,t.config)}catch{}try{let r=(await chrome.storage.local.get(q))?.[q]??null;return N(e,r)}catch{return!0}}function K(e,t){ie(e).then(r=>{if(r)try{t()}catch(o){console.error(`[featureGate:${e}] gagal jalan:`,o)}}).catch(r=>console.error(`[featureGate:${e}] gagal baca config:`,r))}var G="ext-pa-input-redesign-style",O="data-pa-redesign";function b(e,t){let r=document.createElement(e);return t&&(r.className=t),r}function oe(e){return(e||"").replace(/\*/g,"").replace(/\s+/g," ").trim().replace(/:$/,"").trim().toLowerCase()}function se(e){if(e.nodeType!==Node.ELEMENT_NODE)return!1;let t=e;if(t.tagName==="INPUT"&&t.type==="hidden"||t.hasAttribute("hidden")||t.tagName==="SCRIPT"||t.tagName==="STYLE")return!0;let r=t.getAttribute("style")||"";return/display\s*:\s*none/i.test(r)}function de(){if(document.getElementById(G))return;let e=document.createElement("style");e.id=G,e.textContent=`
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
  `,document.head.appendChild(e)}var B=[{id:"keluarga",title:"Data Keluarga",match:/^(nama|alamat) keluarga\b|^nama istri\b/},{id:"rujukan",title:"Asal Rujukan & Nomor PA",match:/^(nama rs|dokter pengirim luar rs|no pa|diterima tanggal|tanggal hasil)\b/},{id:"klinis",title:"Info Klinis Spesimen",match:/^(lokasi|cara peroleh(an)?|keterangan klinis)\b/}],le=/^(tanggal|no\.? lab|no\.? rm|nama pasien)$/,pe=/^(saran|icd-?o|catatan)\b/;function ce(e,t,r){let o=b("div","pa-ext-card-head"),u=b("div","pa-ext-card-title"),d=b("span","pa-ext-card-num");d.textContent=e;let i=b("span");if(i.textContent=t,u.append(d,i),o.appendChild(u),r){let s=b("span","pa-ext-card-sub");s.textContent=r,o.appendChild(s)}return o}function me(e){let t=b("div","pa-ext-stash"),r=[],o=null,u=Array.from(e.childNodes),d=()=>{let i=b("div","pa-ext-field");return i.dataset.label="",r.push({node:i,label:""}),i};for(let i of u){if(i.nodeType===Node.ELEMENT_NODE&&i.tagName==="LEGEND")continue;if(i.nodeType===Node.TEXT_NODE){(i.textContent||"").trim()?((o??d()).appendChild(i),o||(o=r[r.length-1].node)):t.appendChild(i);continue}let s=i.nodeType===Node.ELEMENT_NODE?i:null;if(s&&s.tagName==="LABEL"){let x=oe(s.textContent||"");if(/^data keluarga$/.test(x)){t.appendChild(i),o=null;continue}o=b("div","pa-ext-field"),o.dataset.label=x,o.appendChild(i),r.push({node:o,label:x});continue}let f=s instanceof HTMLTextAreaElement&&s.dataset.extRteMounted==="1";if(!s||s.tagName==="BR"||!f&&se(s)){t.appendChild(i);continue}o?o.appendChild(i):d().appendChild(i)}return e.appendChild(t),{groups:r,stash:t}}function ue(e,t){e.classList.add("pa-ext-card","pa-ext-card-pasien");let r=b("div","pa-ext-summary"),o=b("div","pa-ext-grid"),u=new Map;for(let d of B){let i=b("div","pa-ext-col"),s=b("h3","pa-ext-col-title");s.textContent=d.title,i.appendChild(s),o.appendChild(i),u.set(d.id,i)}for(let d of t){if(le.test(d.label)){r.appendChild(d.node);continue}let i=B.find(s=>s.match.test(d.label));u.get(i?i.id:"klinis").appendChild(d.node)}e.insertBefore(r,e.querySelector(".pa-ext-stash")),e.insertBefore(o,e.querySelector(".pa-ext-stash"))}function be(e,t){if(document.getElementById("pa-ext-section-tambahan"))return;let r=t.filter(x=>pe.test(x.label));if(!r.length)return;let o=b("section","pa-ext-card pa-ext-card-tambahan");o.id="pa-ext-section-tambahan",o.appendChild(ce("3","ICD-O, Saran & Catatan"));let u=b("div","pa-ext-grid"),d=b("div");d.style.gridColumn="1 / -1";let i=b("div");i.style.display="grid",i.style.gridTemplateColumns="repeat(2, minmax(0, 1fr))",i.style.gap="16px",i.style.gridColumn="1 / -1";for(let x of r)/^icd-?o$/.test(x.label)?d.appendChild(x.node):i.appendChild(x.node);u.append(d,i),o.appendChild(u);let s=e.querySelector("#tblDistribusi")?.closest(".data-list")||e.querySelector(".data-list"),f=s&&e.contains(s)?s:null;f?.parentElement?f.parentElement.insertBefore(o,f.nextSibling):e.appendChild(o)}function fe(e){let t=e.querySelector("#tblDistribusi");if(!t)return[];let r=Array.from(t.querySelectorAll(":scope > tbody > tr"));r.forEach(w=>w.classList.remove("pa-ext-exam-main","pa-ext-exam-sub","pa-ext-exam-sub-last","pa-ext-exam-standalone"));let o=Array.from(t.querySelectorAll(":scope > thead th")).map(w=>(w.textContent||"").trim()),u=["No","Nama Pemeriksaan","Samakan Dengan","Dokter Tujuan","Dokter Konsul","Lokasi Jaringan","Makroskopis"],d=o.length?o:u,i=[],s=null,f=[],x=()=>{s&&(f.length?f[f.length-1].classList.add("pa-ext-exam-sub-last"):s.classList.add("pa-ext-exam-standalone"),s=null)};for(let w of r){let S=w.querySelector(":scope > td[colspan]");w.children.length===1&&!!S&&(parseInt(S.getAttribute("colspan")||"1",10)||1)>1?(w.classList.add("pa-ext-exam-sub"),s&&f.push(w)):(x(),s=w,f=[],w.classList.add("pa-ext-exam-main"),Array.from(w.children).forEach((H,P)=>{let L=d[P];L&&H.querySelectorAll("input, select, textarea").forEach(A=>{A.getAttribute("aria-label")||A.setAttribute("aria-label",L)})}),i.push(w))}return x(),i}function xe(e,t){let r=e.querySelector("#tblDistribusi");if(!r)return;let o=b("div","pa-ext-section-head"),u=b("div","pa-ext-card-title"),d=b("span","pa-ext-card-num");d.textContent="2";let i=b("span");i.textContent="Hasil Pemeriksaan Patologi Anatomi",u.append(d,i);let s=b("span","pa-ext-count");s.textContent=`${t.length} Pemeriksaan`,o.append(u,s);let f=r.closest('div[style*="overflow"]');f&&e.contains(f)&&(f.style.overflow="visible");let x=r.closest(".data-list")||r;e.contains(x)&&x.parentElement?x.before(o):r.before(o)}function ge(e){let t=fe(e),r=e.querySelector(".pa-ext-section-head");if(r){let o=r.querySelector(".pa-ext-count");o&&(o.textContent=`${t.length} Pemeriksaan`);return}xe(e,t)}function U(){if(!document.documentElement.getAttribute("data-ext-lab-history"))return;let e=document.querySelector("#form_pemeriksaan");if(e){if(de(),e.getAttribute(O)!=="1")try{let t=Array.from(e.querySelectorAll("fieldset")),r=t.filter(d=>/Data Pasien/i.test(d.querySelector(":scope > legend")?.textContent||"")),u=(r.length?r:t.filter(d=>/Data Pasien/i.test(d.textContent||""))).pop();if(u&&!u.querySelector(".pa-ext-summary")){let{groups:d}=me(u);ue(u,d),be(e,d)}e.setAttribute(O,"1"),e.classList.add("pa-redesign")}catch(t){window.console.warn("[paInputRedesign] gagal menerapkan redesign",t);return}ge(e)}}K("labHistory",function(){let e=n=>document.querySelector(n),t=n=>e(n)?.value?.trim()||"",r=null;function o(){return{idLab:new URLSearchParams(window.location.search).get("id_lab")||t('input[name="id_lab"]'),idVisit:t('input[name="id_visit"]'),idHasilLab:t('input[name="hasil[1][id]"]')}}async function u(n,a){try{let m=((await(await fetch(`/admisi/pelaksanaan_pelayanan/laboratorium-data?id_visit=${a}`,{credentials:"same-origin"})).text()).match(/<tr[^>]*>[\s\S]*?<\/tr>/gi)||[]).find(k=>new RegExp(`nolab\\s*=\\s*['"]?${n}['"]?`,"i").test(k));if(!m)return null;let y=m.match(/cetakFormPermintaanLab\(\s*(\d+)/)?.[1]||null,h=m.match(/edit_tanggal\(\s*\d+\s*,\s*\d+\s*,\s*"([^"]+)"/)?.[1]||null;return y?{id:y,tgl:h}:null}catch{return null}}function d(n){window.open(n,"_blank")}let i=["dok_luar","nama_rs"],s={},f=null;function x(n){return n.toLowerCase().split(" ").map(a=>a&&a.charAt(0).toUpperCase()+a.slice(1)).join(" ")}function w(n){return document.querySelector(`[name="${n}"]`)}function S(n,a){let l=s[n];return l===void 0?(a&&(s[n]=a),!1):a===l?!1:a.toLowerCase()!==l.toLowerCase()?(s[n]=a,!1):a===x(l)?!0:(s[n]=a,!1)}function T(){try{for(let n of i){let a=w(n);a&&S(n,(a.value??"").trim())}}catch{}}function H(){try{for(let n of i){let a=w(n);a&&S(n,(a.value??"").trim())&&(a.value=s[n],window.console.info("[paKeepCase] "+n+" dikembalikan ke ejaan asli"))}}catch{}}function P(){let n=window.XMLHttpRequest.prototype;if(n.__extKeepPatched)return;n.__extKeepPatched=!0;let a=n.open,l=n.send;n.open=function(...c){try{let g=c[1];this.__extUrl=typeof g=="string"?g:String(g)}catch{}return a.apply(this,c)},n.send=function(...c){try{let g=this,m=c[0],y=g.__extUrl;if(Object.keys(s).length&&typeof y=="string"&&y.includes("pemeriksaan-pa")&&typeof m=="string"&&m.includes("dok_luar=")){let h=new URLSearchParams(m),k=!1;for(let p of i){let v=s[p],E=h.get(p);v&&E!==null&&E!==v&&E===x(v)&&(h.set(p,v),k=!0)}if(k)return window.console.info("[paKeepCase] payload dok_luar/nama_rs dikembalikan ke ejaan asli"),l.call(this,h.toString())}else if(Object.keys(s).length&&typeof y=="string"&&y.includes("pemeriksaan-pa")&&typeof FormData<"u"&&m instanceof FormData&&(m.has("dok_luar")||m.has("nama_rs")))for(let h of i){let k=s[h],p=m.get(h);k&&typeof p=="string"&&p!==k&&p===x(k)&&(window.console.info("[paKeepCase] payload FormData "+h+" dikembalikan"),m.set(h,k))}}catch{}return l.apply(this,c)}}function L(){let n=window;n.__paKeepCase||(n.__paKeepCase=!0,T(),document.addEventListener("input",a=>{let l=a.target;l&&typeof l.matches=="function"&&l.matches("input, textarea, select")&&T()},!0),document.addEventListener("focusout",()=>T(),!0),document.addEventListener("submit",()=>T(),!0),P(),f=window.setInterval(H,300),window.console.info("[paKeepCase] aktif di input-hasil-pa"))}function A(n,a){let l=document.createElement("div");l.style.cssText="position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:999999;display:flex;align-items:center;justify-content:center;";let c=document.createElement("div");c.style.cssText="background:#fff;border-radius:8px;padding:16px 18px;min-width:340px;box-shadow:0 8px 30px rgba(0,0,0,.25);font-family:Arial,sans-serif;";let g=document.createElement("div");g.textContent="Edit Tanggal Pengajuan",g.style.cssText="font-weight:700;font-size:14px;margin-bottom:10px;color:#1e293b;";let m=document.createElement("input");m.type="date",m.style.cssText="width:100%;box-sizing:border-box;border:1px solid #cbd5e1;border-radius:6px;font-size:13px;padding:10px;";let y=r?.match(/^(\d{2})\/(\d{2})\/(\d{4})/);y&&(m.value=`${y[3]}-${y[2]}-${y[1]}`);let h=document.createElement("div");h.textContent="Server menerima dd/mm/yyyy hh:mm:ss \u2014 waktu diset otomatis ke 00:00:00.",h.style.cssText="font-size:11px;color:#64748b;margin:4px 0 12px;";let k=document.createElement("div");k.style.cssText="display:flex;justify-content:flex-end;";let p=document.createElement("button");p.type="button",p.textContent="Edit Tanggal",p.style.cssText="margin:18px;padding:15px;border:none;border-radius:6px;font-size:12px;font-weight:600;color:#fff;background:#2563eb;cursor:pointer;";let v=document.createElement("button");v.type="button",v.textContent="Batal",v.style.cssText="margin:18px;padding:15px;border:none;border-radius:6px;font-size:12px;font-weight:600;color:#fff;background:#dc2626;cursor:pointer;",p.addEventListener("click",async()=>{let E=m.value.trim();if(!E){alert("Isi tanggal pengajuan baru dulu.");return}let[_,W,Q]=E.split("-"),Z=`${Q}/${W}/${_} 00:00:00`;p.disabled=!0,p.textContent="Menyimpan\u2026";let M;try{M=(await(await fetch("/laboratorium/control/edit_tanggal",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/x-www-form-urlencoded; charset=UTF-8","X-Requested-With":"XMLHttpRequest"},body:new URLSearchParams({lab:n,id_visit:a,date:Z,action:"edit"}).toString()})).json()).status==1}catch{M=!1}l.remove(),alert(M?"Edit Tanggal Pengajuan berhasil diubah.":"Gagal menyimpan tanggal baru."),M&&window.location.reload()}),v.addEventListener("click",()=>l.remove()),l.addEventListener("click",E=>{E.target===l&&l.remove()}),k.append(p,v),c.append(g,m,h,k),l.appendChild(c),document.body.appendChild(l),m.focus()}function Y(){let n=Array.from(document.querySelectorAll("fieldset")).find(p=>p.textContent?.includes("Data Pasien"));if(!n)return;let a=document.querySelector("[data-ext-lab-actions]");a&&a.remove();let{idLab:l,idVisit:c,idHasilLab:g}=o();if(!l||!c||!g){console.warn("[inputHasilPa] Missing ids",{idLab:l,idVisit:c,idHasilLab:g});return}let m=document.createElement("div");m.setAttribute("data-ext-lab-actions","true"),m.style.cssText="display:flex;flex-wrap:wrap;gap:8px;margin:10px 0;";let y=(p,v,E)=>{let _=document.createElement("ext-btn");return _.setAttribute("variant",v),_.setAttribute("size","sm"),_.textContent=p,_.addEventListener("click",E),_},h=g;u(l,c).then(p=>{p?(h=p.id,r=p.tgl,console.log("[inputHasilPa] permintaan data",{idLab:l,idVisit:c,id:p.id,tgl:p.tgl})):console.info(`[inputHasilPa] Baris lab ${l} tidak ada di daftar; pakai id hasil[1][id]=${h}.`)}),m.append(y("Edit Tanggal Pengajuan","primary",()=>A(l,c)),y("Cetak","info",()=>d(`/laboratorium/print/hasil-lab?id=${l}&nolab=${l}`)),y("Cetak Form Permintaan Lab","secondary",()=>d(`/admisi/formulir-permintaan-labor/cetak?id=${h}&id_visit=${c}&jenis=cetak`)),y("Edit Form Permintaan Lab","secondary",()=>d(`/admisi/formulir-permintaan-labor/form?id=${h}&id_visit=undefined&jenis=edit`)),y("Halaman Asli Pengajuan Lab","ghost",()=>d(`/admisi/pelaksanaan_pelayanan/laboratorium-data?id_visit=${c}`)));let k=Array.from(document.querySelectorAll("fieldset")).find(p=>p.textContent?.includes("Tanggal Hasil"));if(k)k.after(m);else{let p=document.querySelector("form");p?p.appendChild(m):n.after(m)}}function X(){try{let n=Array.from(document.querySelectorAll("label"));for(let a of n){let l=(a.textContent||"").trim();/^(cara|care)\s+peroleh(an)?$/i.test(l)&&(a.textContent="Cara Perolehan")}if(!n.some(a=>(a.textContent||"").trim()==="Cara Perolehan")){let a=document.querySelector('#cara_peroleh, textarea[name="cara_peroleh"]');if(a){let c=a.parentElement?.querySelectorAll("span, div");if(c){for(let g of Array.from(c))if(/^(cara|care)\s+peroleh(an)?$/i.test((g.textContent||"").trim())){g.textContent="Cara Perolehan";break}}}}}catch{}}function I(){let n=[['#tblDistribusi textarea[name$="[makroskopis]"], textarea[name*="makroskopis"], textarea#makroskopis',`Contoh:
Diterima ...
I. ...
- ...

2x Enter = baris kosong`],['#tblDistribusi textarea[name$="[mikroskopis]"], textarea[name*="mikroskopis"], textarea#mikroskopis',`Contoh:
I. Sediaan berasal dari ...
- *Papilla mamma:* ...
-- Sub-poin ...

II. ...`],['#tblDistribusi textarea[name$="[kesimpulan]"], textarea[name*="kesimpulan"], textarea#kesimpulan',`Contoh:
I. ...
II. ...

Gunakan *teks* untuk tebal, _teks_ untuk miring`],['#tblDistribusi textarea[name$="[catatan]"], textarea[name="catatan"], textarea#catatan',`Contoh:
- Catatan penting...
- ...`],['#tblDistribusi textarea[name$="[saran]"], textarea[name="saran"], textarea#saran',`Contoh:
- Saran pemeriksaan lanjutan...
- ...`]];for(let[a,l]of n)document.querySelectorAll(a).forEach(c=>{c.dataset.extPaHint!=="1"&&(c.placeholder?.trim()||(c.placeholder=l),c.dataset.extPaHint="1")});document.querySelectorAll("textarea").forEach(a=>{if(a.dataset.extPaHint==="1"||a.closest("#tblDistribusi"))return;let l=typeof CSS<"u"&&CSS.escape?CSS.escape(a.id):a.id,c=(a.id&&document.querySelector(`label[for="${l}"]`)?.textContent||"").trim().toLowerCase(),g=(a.closest("tr")?.querySelector("td,th")?.textContent||"").trim().toLowerCase();/^catatan\b/.test(c)||/^catatan\b/.test(g)?(a.placeholder?.trim()||(a.placeholder=`Contoh:
- Catatan penting...
- ...`),a.dataset.extPaHint="1"):(/^saran\b/.test(c)||/^saran\b/.test(g))&&(a.placeholder?.trim()||(a.placeholder=`Contoh:
- Saran pemeriksaan lanjutan...
- ...`),a.dataset.extPaHint="1")})}let C=null;function z(){document.documentElement.getAttribute("data-ext-lab-history")&&(L(),X(),U(),I(),!C&&document.body&&(C=new MutationObserver(()=>{I()}),C.observe(document.body,{childList:!0,subtree:!0})),Y())}let J=performance.now();(function n(){document.documentElement.getAttribute("data-ext-lab-history")?z():performance.now()-J<5e3&&setTimeout(n,200)})();let V=history.pushState;history.pushState=function(...n){V.apply(this,n),setTimeout(z,100)},window.addEventListener("popstate",()=>setTimeout(z,100)),window.addEventListener("pagehide",n=>{n.persisted||(f!==null&&(clearInterval(f),f=null),C&&(C.disconnect(),C=null))})});})();
