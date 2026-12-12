"use strict";var __morbis_feature=(()=>{var ee='"Plus Jakarta Sans", -apple-system, "Segoe UI", Roboto, Arial, sans-serif',M=`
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
`,E=null;function te(){return E||(E=new CSSStyleSheet,E.replaceSync(M)),E}var j=!1;function ae(){if(j||document.getElementById("ext-pjs-font"))return;j=!0;let s=document.createElement("link");s.id="ext-pjs-font",s.rel="stylesheet",s.href="http://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap",document.head.appendChild(s)}function R(s,d="open"){let c=s.attachShadow({mode:d});return c.adoptedStyleSheets=[te()],ae(),c}var $=!1;function F(){if($)return;$=!0;let s=document.createElement("style");s.id="ext-token-css",s.textContent=M.replace(":host",":root"),document.head.appendChild(s)}var ne=`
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
`,_=class extends HTMLElement{constructor(){super();let d=R(this);d.innerHTML=`
      <style>${ne}</style>
      <button type="button">
        <span class="spinner" aria-hidden="true"></span>
        <span class="label"><slot></slot></span>
      </button>
    `,this.btn=d.querySelector("button")}connectedCallback(){this.btn.disabled=this.hasAttribute("disabled")||this.hasAttribute("loading"),this.btn.setAttribute("aria-busy",this.hasAttribute("loading")?"true":"false"),this.btn.addEventListener("click",d=>{if(this.hasAttribute("loading")||this.hasAttribute("disabled")){d.stopPropagation(),d.preventDefault();return}})}static get observedAttributes(){return["disabled","loading"]}attributeChangedCallback(d){(d==="disabled"||d==="loading")&&(this.btn.disabled=this.hasAttribute("disabled")||this.hasAttribute("loading"),this.btn.setAttribute("aria-busy",this.hasAttribute("loading")?"true":"false"))}},A=typeof window<"u"?window.customElements:null;if(A)try{A.get("ext-btn")||A.define("ext-btn",_)}catch(s){console.warn("[MORBIS Ext] gagal registrasi ext-btn:",s)}var q="extensionConfig";function D(s,d,c){if(d?.extensionEnabled===!1)return!1;let b=d?.features?.[s];if(!b)return!0;if(b.enabled===!1)return!1;let y=c??d?.currentRole??"admin";if(y==="admin")return!0;let f=b.allowedRoles;return!Array.isArray(f)||f.length===0?!0:f.includes(y)}async function ie(s){try{let d=await chrome.runtime.sendMessage({type:"GET_CONFIG"});if(d?.config)return D(s,d.config)}catch{}try{let c=(await chrome.storage.local.get(q))?.[q]??null;return D(s,c)}catch{return!0}}function G(s,d){ie(s).then(c=>{if(c)try{d()}catch(b){console.error(`[featureGate:${s}] gagal jalan:`,b)}}).catch(c=>console.error(`[featureGate:${s}] gagal baca config:`,c))}G("labHistory",function(){let s=t=>document.querySelector(t),d=t=>s(t)?.value?.trim()||"",c=null;function b(){return{idLab:new URLSearchParams(window.location.search).get("id_lab")||d('input[name="id_lab"]'),idVisit:d('input[name="id_visit"]'),idHasilLab:d('input[name="hasil[1][id]"]')}}async function y(t,e){try{let o=((await(await fetch(`/admisi/pelaksanaan_pelayanan/laboratorium-data?id_visit=${e}`,{credentials:"same-origin"})).text()).match(/<tr[^>]*>[\s\S]*?<\/tr>/gi)||[]).find(p=>new RegExp(`nolab\\s*=\\s*['"]?${t}['"]?`,"i").test(p));if(!o)return null;let u=o.match(/cetakFormPermintaanLab\(\s*(\d+)/)?.[1]||null,l=o.match(/edit_tanggal\(\s*\d+\s*,\s*\d+\s*,\s*"([^"]+)"/)?.[1]||null;return u?{id:u,tgl:l}:null}catch{return null}}function f(t){window.open(t,"_blank")}let k=["dok_luar","nama_rs"],m={},w=null;function T(t){return t.toLowerCase().split(" ").map(e=>e&&e.charAt(0).toUpperCase()+e.slice(1)).join(" ")}function P(t){return document.querySelector(`[name="${t}"]`)}function I(t,e){let a=m[t];return a===void 0?(e&&(m[t]=e),!1):e===a?!1:e.toLowerCase()!==a.toLowerCase()?(m[t]=e,!1):e===T(a)?!0:(m[t]=e,!1)}function S(){try{for(let t of k){let e=P(t);e&&I(t,(e.value??"").trim())}}catch{}}function K(){try{for(let t of k){let e=P(t);e&&I(t,(e.value??"").trim())&&(e.value=m[t],window.console.info("[paKeepCase] "+t+" dikembalikan ke ejaan asli"))}}catch{}}function O(){let t=window.XMLHttpRequest.prototype;if(t.__extKeepPatched)return;t.__extKeepPatched=!0;let e=t.open,a=t.send;t.open=function(...n){try{let r=n[1];this.__extUrl=typeof r=="string"?r:String(r)}catch{}return e.apply(this,n)},t.send=function(...n){try{let r=this,o=n[0],u=r.__extUrl;if(Object.keys(m).length&&typeof u=="string"&&u.includes("pemeriksaan-pa")&&typeof o=="string"&&o.includes("dok_luar=")){let l=new URLSearchParams(o),p=!1;for(let i of k){let g=m[i],x=l.get(i);g&&x!==null&&x!==g&&x===T(g)&&(l.set(i,g),p=!0)}if(p)return window.console.info("[paKeepCase] payload dok_luar/nama_rs dikembalikan ke ejaan asli"),a.call(this,l.toString())}else if(Object.keys(m).length&&typeof u=="string"&&u.includes("pemeriksaan-pa")&&typeof FormData<"u"&&o instanceof FormData&&(o.has("dok_luar")||o.has("nama_rs")))for(let l of k){let p=m[l],i=o.get(l);p&&typeof i=="string"&&i!==p&&i===T(p)&&(window.console.info("[paKeepCase] payload FormData "+l+" dikembalikan"),o.set(l,p))}}catch{}return a.apply(this,n)}}function U(){let t=window;t.__paKeepCase||(t.__paKeepCase=!0,S(),document.addEventListener("input",e=>{let a=e.target;a&&typeof a.matches=="function"&&a.matches("input, textarea, select")&&S()},!0),document.addEventListener("focusout",()=>S(),!0),document.addEventListener("submit",()=>S(),!0),O(),w=window.setInterval(K,300),window.console.info("[paKeepCase] aktif di input-hasil-pa"))}function B(t,e){let a=document.createElement("div");a.style.cssText="position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:999999;display:flex;align-items:center;justify-content:center;";let n=document.createElement("div");n.style.cssText="background:#fff;border-radius:8px;padding:16px 18px;min-width:340px;box-shadow:0 8px 30px rgba(0,0,0,.25);font-family:Arial,sans-serif;";let r=document.createElement("div");r.textContent="Edit Tanggal Pengajuan",r.style.cssText="font-weight:700;font-size:14px;margin-bottom:10px;color:#1e293b;";let o=document.createElement("input");o.type="date",o.style.cssText="width:100%;box-sizing:border-box;border:1px solid #cbd5e1;border-radius:6px;font-size:13px;padding:10px;";let u=c?.match(/^(\d{2})\/(\d{2})\/(\d{4})/);u&&(o.value=`${u[3]}-${u[2]}-${u[1]}`);let l=document.createElement("div");l.textContent="Server menerima dd/mm/yyyy hh:mm:ss \u2014 waktu diset otomatis ke 00:00:00.",l.style.cssText="font-size:11px;color:#64748b;margin:4px 0 12px;";let p=document.createElement("div");p.style.cssText="display:flex;justify-content:flex-end;";let i=document.createElement("button");i.type="button",i.textContent="Edit Tanggal",i.style.cssText="margin:18px;padding:15px;border:none;border-radius:6px;font-size:12px;font-weight:600;color:#fff;background:#2563eb;cursor:pointer;";let g=document.createElement("button");g.type="button",g.textContent="Batal",g.style.cssText="margin:18px;padding:15px;border:none;border-radius:6px;font-size:12px;font-weight:600;color:#fff;background:#dc2626;cursor:pointer;",i.addEventListener("click",async()=>{let x=o.value.trim();if(!x){alert("Isi tanggal pengajuan baru dulu.");return}let[h,Y,Q]=x.split("-"),Z=`${Q}/${Y}/${h} 00:00:00`;i.disabled=!0,i.textContent="Menyimpan\u2026";let C;try{C=(await(await fetch("/laboratorium/control/edit_tanggal",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/x-www-form-urlencoded; charset=UTF-8","X-Requested-With":"XMLHttpRequest"},body:new URLSearchParams({lab:t,id_visit:e,date:Z,action:"edit"}).toString()})).json()).status==1}catch{C=!1}a.remove(),alert(C?"Edit Tanggal Pengajuan berhasil diubah.":"Gagal menyimpan tanggal baru."),C&&window.location.reload()}),g.addEventListener("click",()=>a.remove()),a.addEventListener("click",x=>{x.target===a&&a.remove()}),p.append(i,g),n.append(r,o,l,p),a.appendChild(n),document.body.appendChild(a),o.focus()}function N(){let t=Array.from(document.querySelectorAll("fieldset")).find(i=>i.textContent?.includes("Data Pasien"));if(!t)return;let e=document.querySelector("[data-ext-lab-actions]");e&&e.remove();let{idLab:a,idVisit:n,idHasilLab:r}=b();if(!a||!n||!r){console.warn("[inputHasilPa] Missing ids",{idLab:a,idVisit:n,idHasilLab:r});return}let o=document.createElement("div");o.setAttribute("data-ext-lab-actions","true"),o.style.cssText="display:flex;flex-wrap:wrap;gap:8px;margin:10px 0;";let u=(i,g,x)=>{let h=document.createElement("ext-btn");return h.setAttribute("variant",g),h.setAttribute("size","sm"),h.textContent=i,h.addEventListener("click",x),h},l=r;y(a,n).then(i=>{i?(l=i.id,c=i.tgl,console.log("[inputHasilPa] permintaan data",{idLab:a,idVisit:n,id:i.id,tgl:i.tgl})):console.info(`[inputHasilPa] Baris lab ${a} tidak ada di daftar; pakai id hasil[1][id]=${l}.`)}),o.append(u("Edit Tanggal Pengajuan","primary",()=>B(a,n)),u("Cetak","info",()=>f(`/laboratorium/print/hasil-lab?id=${a}&nolab=${a}`)),u("Cetak Form Permintaan Lab","secondary",()=>f(`/admisi/formulir-permintaan-labor/cetak?id=${l}&id_visit=${n}&jenis=cetak`)),u("Edit Form Permintaan Lab","secondary",()=>f(`/admisi/formulir-permintaan-labor/form?id=${l}&id_visit=undefined&jenis=edit`)),u("Halaman Asli Pengajuan Lab","ghost",()=>f(`/admisi/pelaksanaan_pelayanan/laboratorium-data?id_visit=${n}`)));let p=Array.from(document.querySelectorAll("fieldset")).find(i=>i.textContent?.includes("Tanggal Hasil"));if(p)p.after(o);else{let i=document.querySelector("form");i?i.appendChild(o):t.after(o)}}function J(){try{let t=Array.from(document.querySelectorAll("label"));for(let e of t){let a=(e.textContent||"").trim();/^(cara|care)\s+peroleh(an)?$/i.test(a)&&(e.textContent="Cara Perolehan")}if(!t.some(e=>(e.textContent||"").trim()==="Cara Perolehan")){let e=document.querySelector('#cara_peroleh, textarea[name="cara_peroleh"]');if(e){let n=e.parentElement?.querySelectorAll("span, div");if(n){for(let r of Array.from(n))if(/^(cara|care)\s+peroleh(an)?$/i.test((r.textContent||"").trim())){r.textContent="Cara Perolehan";break}}}}}catch{}}function H(){let t=[['#tblDistribusi textarea[name$="[makroskopis]"], textarea[name*="makroskopis"], textarea#makroskopis',`Contoh:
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
- ...`]];for(let[e,a]of t)document.querySelectorAll(e).forEach(n=>{n.dataset.extPaHint!=="1"&&(n.placeholder?.trim()||(n.placeholder=a),n.dataset.extPaHint="1")});document.querySelectorAll("textarea").forEach(e=>{if(e.dataset.extPaHint==="1"||e.closest("#tblDistribusi"))return;let a=typeof CSS<"u"&&CSS.escape?CSS.escape(e.id):e.id,n=(e.id&&document.querySelector(`label[for="${a}"]`)?.textContent||"").trim().toLowerCase(),r=(e.closest("tr")?.querySelector("td,th")?.textContent||"").trim().toLowerCase();/^catatan\b/.test(n)||/^catatan\b/.test(r)?(e.placeholder?.trim()||(e.placeholder=`Contoh:
- Catatan penting...
- ...`),e.dataset.extPaHint="1"):(/^saran\b/.test(n)||/^saran\b/.test(r))&&(e.placeholder?.trim()||(e.placeholder=`Contoh:
- Saran pemeriksaan lanjutan...
- ...`),e.dataset.extPaHint="1")})}let v=null;function V(){if(document.getElementById("ext-pa-input-guide-style"))return;F();let t=document.createElement("style");t.id="ext-pa-input-guide-style",t.textContent=`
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
    `,document.head.appendChild(t)}function z(){if(document.getElementById("ext-pa-input-guide"))return;let t=document.querySelector('#tblDistribusi textarea[name$="[makroskopis]"], textarea[name*="makroskopis"]'),e=document.querySelector("#tblDistribusi")||Array.from(document.querySelectorAll("table")).find(r=>/makroskopis/i.test(r.textContent||""))||t?.closest("table")||t?.closest("fieldset");if(!e?.parentElement)return;V();let a=document.createElement("section");a.id="ext-pa-input-guide",a.setAttribute("data-collapsed","0"),a.innerHTML='<div class="pa-guide-head"><div><div class="pa-guide-eyebrow">Input hasil PA</div><div class="pa-guide-title">Panduan simbol input</div><div class="pa-guide-sub">Simbol di bawah otomatis diubah saat hasil dicetak.</div></div><button type="button" class="pa-guide-toggle" data-act="toggle" aria-expanded="true">Sembunyikan</button></div><div class="pa-guide-body"><div class="pa-guide-cols"><div class="pa-guide-group"><h4>Penomoran &amp; poin</h4><div class="pa-guide-list"><div class="pa-guide-item"><code>I. II. III.</code><span>Nomor utama <span class="pa-guide-ex">\xB7 I. Sediaan \u2026</span></span></div><div class="pa-guide-item"><code>1. 2. 3.</code><span>Nomor angka <span class="pa-guide-ex">\xB7 1. Deskripsi \u2026</span></span></div><div class="pa-guide-item"><code>a. b. c.</code><span>Sub-huruf <span class="pa-guide-ex">\xB7 a. Rincian \u2026</span></span></div><div class="pa-guide-item"><code>-</code><span>Poin <span class="pa-guide-ex">\xB7 - Negative for malignancy</span></span></div><div class="pa-guide-item"><code>--</code><span>Sub-poin <span class="pa-guide-ex">\xB7 -- Sub-detail \u2026</span></span></div><div class="pa-guide-item"><code>---</code><span>Sub-sub-poin <span class="pa-guide-ex">\xB7 --- Rincian \u2026</span></span></div><div class="pa-guide-item"><code>&gt;</code><span>Geser kanan tanpa nomor/poin <span class="pa-guide-ex">&rarr; &gt; Teks menjorok</span></span></div></div></div><div class="pa-guide-group"><h4>Gaya teks</h4><div class="pa-guide-list"><div class="pa-guide-item"><code>*teks*</code><span>Tebal <span class="pa-guide-ex">\xB7 <strong>teks</strong></span></span></div><div class="pa-guide-item"><code>_teks_</code><span>Miring <span class="pa-guide-ex">\xB7 <em>teks</em></span></span></div><div class="pa-guide-item"><code>__teks__</code><span>Garis bawah <span class="pa-guide-ex">\xB7 <u>teks</u></span></span></div><div class="pa-guide-item"><code>*_teks_*</code><span>Tebal + miring <span class="pa-guide-ex">\xB7 <strong><em>teks</em></strong></span></span></div></div></div></div><div class="pa-guide-notes"><span><b>1x Enter</b> baris baru</span><span><b>2x Enter</b> baris kosong / jeda paragraf</span><span><b>DD:</b> setelah baris kosong jadi rata kiri</span><span><b>ICD-O : 8070/3</b> otomatis rata kiri &amp; tebal</span></div><div class="pa-guide-foot">Kesimpulan, Catatan, Saran, dan ICD-O otomatis dicetak tebal. Tulis marker tanpa spasi di dalamnya.</div></div>';let n=a.querySelector('[data-act="toggle"]');n?.addEventListener("click",()=>{let r=a.getAttribute("data-collapsed")==="1";a.setAttribute("data-collapsed",r?"0":"1"),n.setAttribute("aria-expanded",r?"true":"false"),n.textContent=r?"Sembunyikan":"Tampilkan"}),e.parentElement.insertBefore(a,e)}function L(){document.documentElement.getAttribute("data-ext-lab-history")&&(U(),J(),H(),z(),!v&&document.body&&(v=new MutationObserver(()=>{H(),z()}),v.observe(document.body,{childList:!0,subtree:!0})),N())}let W=performance.now();(function t(){document.documentElement.getAttribute("data-ext-lab-history")?L():performance.now()-W<5e3&&setTimeout(t,200)})();let X=history.pushState;history.pushState=function(...t){X.apply(this,t),setTimeout(L,100)},window.addEventListener("popstate",()=>setTimeout(L,100)),window.addEventListener("pagehide",()=>{w!==null&&(clearInterval(w),w=null),v&&(v.disconnect(),v=null)})});})();
