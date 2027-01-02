"use strict";var __morbis_feature=(()=>{function C(){return window}var _="extensionConfig";function R(e,n,s){if(n?.extensionEnabled===!1)return!1;let r=n?.features?.[e];if(!r)return!0;if(r.enabled===!1)return!1;let o=s??n?.currentRole??"admin";if(o==="admin")return!0;let i=r.allowedRoles;return!Array.isArray(i)||i.length===0?!0:i.includes(o)}async function q(e){try{let n=await chrome.runtime.sendMessage({type:"GET_CONFIG"});if(n?.config)return R(e,n.config)}catch{}try{let s=(await chrome.storage.local.get(_))?.[_]??null;return R(e,s)}catch{return!0}}function A(e,n){q(e).then(s=>{if(s)try{n()}catch(r){console.error(`[featureGate:${e}] gagal jalan:`,r)}}).catch(s=>console.error(`[featureGate:${e}] gagal baca config:`,s))}var P=new Set;function $(e,n){if(P.has(e)){let r=document.getElementById(e);if(r)return r}let s=document.createElement("style");return s.id=e,s.textContent=n,document.head.appendChild(s),P.add(e),s}$("ext-shared-animations",`
  @keyframes fadeSlideIn {
    from { opacity: 0; transform: translateY(8px); }
    to { opacity: 1; transform: translateY(0); }
  }
`);var d="http://dev.rsudkotajambi.id/rs",x="ext-farmasi-app-base";var V=["dev.rsudkotajambi.id",".ddev.site","103.147.236.138","192.168.8.4","localhost","127.0.0.1"],X=".rsudkotajambi.id";var J=["dev.rsudkotajambi.id","103.147.236.138","192.168.8.4","localhost","127.0.0.1"],B="Fitur nonaktif: server Reports menggunakan HTTP (belum mendukung HTTPS)";function v(e){try{let n=new URL(e??k());if(n.protocol==="https:")return null;let s=n.hostname.toLowerCase();return J.includes(s)?null:B}catch{return B}}function S(e){try{let n=new URL(e);if(n.protocol!=="http:"&&n.protocol!=="https:")return!1;let s=n.hostname.toLowerCase();return V.includes(s)?!0:s.endsWith(X)}catch{return!1}}function k(){try{let e=localStorage.getItem(x);if(e&&S(e)){let n=e.replace(/\/+$/,"");return W(n),n}}catch{}return d}function W(e){try{let n=globalThis.chrome?.storage?.local;n&&n.set({[x]:e})}catch{}}async function Y(){try{let e=globalThis.chrome?.storage?.local;if(e){let s=(await e.get(x))?.[x];if(typeof s=="string"&&S(s))return s.replace(/\/+$/,"")}}catch{}return d}function L(){try{let e=localStorage.getItem(x);if(e&&S(e)){let n=e.replace(/\/+$/,"");return n===d?null:n}}catch{}return null}function Q(){return p?d:k()}var p=!1;async function y(e,n=fetch,s=8e3){if(v(e))return!1;try{let r=new AbortController,o=globalThis.setTimeout(()=>r.abort(),s);try{let i=await n(e+"/api/casemix/pre-op/list?ids=",{cache:"no-store",credentials:"omit",headers:{Accept:"application/json"},signal:r.signal});return i.ok?(await i.json())?.ok===!0:!1}finally{globalThis.clearTimeout(o)}}catch{return!1}}async function T(e=fetch){if(p)return d;let n=L();return n?await y(n,e)?n:await y(d,e)?(p=!0,console.warn("[casemixApi] base override tak terjangkau, pakai fallback sesi ini:",n),d):n:d}async function Z(e,n,s=fetch){let o=(()=>{try{return typeof localStorage<"u"}catch{return!1}})()?Q():p?d:await Y(),i=v(o);if(i)return console.warn("[casemixApi]",i,"\u2014 request dilewati:",e),null;let a;try{a=await w(o+e,n,s)}catch{a=null}if(a&&a.ok||!(!a||a.status===404))return a;let f=L();if(!f&&!p){for(let m of["http://103.147.236.138/rs",d])if(m!==o&&!v(m)&&await y(m,s))try{let{signal:b,...h}=n;return await w(m+e,h,s)}catch{}return a??null}if(!f||p||v(d)||!await y(d,s))return a??null;p=!0,console.warn("[casemixApi] base override tak terjangkau, pakai fallback sesi ini:",f);try{let{signal:m,...b}=n;return await w(d+e,b,s)}catch{return null}}async function w(e,n,s=fetch){let r=new AbortController,o=globalThis.setTimeout(()=>r.abort(),25e3);try{return await s(e,{...n,signal:r.signal})}finally{globalThis.clearTimeout(o)}}async function ee(e,n=fetch){try{let s=await Z(e,{cache:"no-store",credentials:"omit",headers:{Accept:"application/json"}},n);return!s||!s.ok?null:await s.json()}catch{return null}}async function j(e,n=fetch){let s=String(e.id_visit||"").trim();if(!s)return null;let r=new URLSearchParams({id_visit:s});return e.sep&&r.set("sep",String(e.sep).trim()),e.norm&&r.set("norm",String(e.norm).trim()),ee("/api/casemix/satusehat-monitoring?"+r.toString(),n)}var I=C(),t="ext-satusehat-monitor";function te(e,n=document){return n.querySelector(e)}function l(e){return String(e??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;")}function K(){try{return new URLSearchParams(location.search).get("id_visit")?.trim()||""}catch{return""}}function O(){return{idVisit:K()}}function g(e){return l(String(Math.trunc(Number(e)||0)))}function ne(e){switch(e){case"ok":return"Terkirim";case"error":return"Gagal";case"proses":return"Proses";case"skip":return"Dilewati";case"revisi":return"Revisi";default:return e||"-"}}function se(e){return e==="sesuai"?'<span class="ssm-pill ssm-pill-ok">Sesuai</span>':e==="tidak_sesuai"?'<span class="ssm-pill ssm-pill-bad">Tidak sesuai</span>':'<span class="ssm-pill ssm-pill-unk">Belum tersedia</span>'}function E(e){let n=l(e?.value||"-"),s=l(e?.detail||"");return`<strong>${n}</strong>${s?`<small>${s}</small>`:""}`}function re(e){return e==="sesuai"?{text:"Sesuai",cls:"ok"}:e==="belum_sesuai"?{text:"Belum Sesuai",cls:"bad"}:{text:"Belum Lengkap",cls:"warn"}}function M(e,n){let s=O(),r=e?.summary,o=re(r?.overall),i=e?.components||[],a=e?.logs||[],u=e?.sources,f=i.length?i.map(c=>`<tr${c.status==="tidak_sesuai"?' class="ssm-row-bad"':""}>
            <td><strong>${l(c.name)}</strong><small>${l(c.subtitle||"")}</small></td>
            <td>${E(c.rme)}</td>
            <td>${E(c.satusehat)}</td>
            <td>${E(c.eklaim)}</td>
            <td>${se(c.status)}</td>
          </tr>`).join(""):`<tr><td colspan="5" class="ssm-empty">${n?l(n):"Data monitoring belum tersedia."}</td></tr>`,m=a.length?a.slice(0,8).map(c=>`<li>
            <time translate="no">${l(c.at||"-")}</time>
            <div><strong>${l(c.title||"-")}</strong><small>${l(c.detail||"")}</small></div>
            <span class="ssm-pill ${c.status==="ok"?"ssm-pill-ok":c.status==="error"?"ssm-pill-bad":"ssm-pill-unk"}">${l(ne(c.status))}</span>
          </li>`).join(""):'<li class="ssm-log-empty">Belum ada log kirim/verifikasi untuk kunjungan ini.</li>',b=u?.rme?u.rme.available?u.rme.last_at||"Data tersedia":"Belum terhubung":"Belum diketahui",h=r?.ready_for_claim,N=e?h?"Semua komponen relevan sudah sesuai. Data siap dilanjutkan ke proses klaim (bukan jaminan klaim disetujui).":r?`Masih ada ${Number(r.mismatch)||0} komponen tidak sesuai dan ${Number(r.unknown)||0} komponen belum tersedia. Sinkronkan sebelum klaim dilanjutkan.`:"Ringkasan monitoring belum tersedia. Klik Bandingkan Ulang untuk memuat ulang.":"Tidak dapat memuat data monitoring. Periksa koneksi ke Reports API.",G=k().replace(/\/+$/,"")+"/admin/satusehat-readiness";return`
  <div class="ssm-wrap card" id="${t}" data-ext-ui="satusehat-monitor" data-id-visit="${l(s.idVisit)}">
    <div class="ssm-head">
      <div>
        <p class="ssm-eyebrow">MONITORING PER KUNJUNGAN</p>
        <h3 class="ssm-title">Monitoring Keselarasan RME \u2013 SATUSEHAT \u2013 E-Klaim</h3>
        <p class="ssm-sub">Bandingkan RME terbaru, data yang diterima SATUSEHAT, dan E-Klaim setelah revisi sebelum klaim dilanjutkan.</p>
      </div>
      <div class="ssm-head-actions">
        <button type="button" class="ssm-btn ssm-btn-light" id="ssm-refresh">Bandingkan Ulang</button>
        <a class="ssm-btn ssm-btn-light" id="ssm-open-reports" href="${l(G)}" target="_blank" rel="noopener">Buka Reports <span class="ssm-sr-only">(tab baru)</span></a>
      </div>
    </div>

    <div class="ssm-summary">
      <div class="ssm-overall">
        <div>
          <span class="ssm-label">Status keselarasan data</span>
          <div class="ssm-overall-title ${o.cls}">${o.text}</div>
          <div class="ssm-overall-meta"><strong>${g(r?.matched)}</strong> dari <strong>${g(r?.total)}</strong> komponen sesuai
            ${r?.mismatch?` \xB7 <strong class="ssm-red">${g(r.mismatch)}</strong> perlu sinkronisasi`:""}
            ${r?.unknown?` \xB7 <strong class="ssm-amber">${g(r.unknown)}</strong> belum tersedia`:""}
          </div>
        </div>
      </div>
      <div class="ssm-metrics">
        <div class="ssm-metric blue"><div><span>RME Terbaru</span><strong translate="no">${l(b)}</strong><small>${l(u?.rme?.label||"Sumber SIMRS/RME")}</small></div></div>
        <div class="ssm-metric green"><div><span>SATUSEHAT Diterima</span><strong translate="no">${l(u?.satusehat?.last_at||"Belum ada")}</strong><small>${l(u?.satusehat?.label||"Status kirim SATUSEHAT")}</small></div></div>
        <div class="ssm-metric purple"><div><span>E-Klaim Setelah Revisi</span><strong translate="no">${l(u?.eklaim?.last_at||"Belum ada")}</strong><small>${l(u?.eklaim?.label||"Revisi BPJS terakhir")}</small></div></div>
      </div>
    </div>

    <div class="ssm-table-wrap" tabindex="0" role="region" aria-label="Tabel perbandingan komponen">
      <table class="ssm-table">
        <caption class="ssm-sr-only">Perbandingan RME terbaru, SATUSEHAT diterima, dan E-Klaim setelah revisi per komponen.</caption>
        <thead><tr>
          <th scope="col">Komponen</th><th scope="col">RME Terbaru</th><th scope="col">SATUSEHAT Diterima</th><th scope="col">E-Klaim Setelah Revisi</th><th scope="col">Hasil</th>
        </tr></thead>
        <tbody>${f}</tbody>
      </table>
      <div class="ssm-note">Perbandingan memakai status/ketersediaan data yang tercatat. Status 100% hanya jika semua komponen relevan lolos pemeriksaan kesesuaian (bukan jaminan klaim disetujui BPJS).</div>
    </div>

    <div class="ssm-bottom">
      <div class="ssm-log card-like">
        <div class="ssm-card-head"><span>Log Pengiriman & Verifikasi</span><small>ID Visit: <span translate="no">${l(s.idVisit||"-")}</span></small></div>
        <ol class="ssm-log-list">${m}</ol>
      </div>
      <div class="ssm-ready card-like ${h?"is-ready":"not-ready"}">
        <div class="ssm-ready-title">Status sebelum klaim</div>
        <div class="ssm-ready-state">${h?"Siap dilanjutkan":"Belum siap dilanjutkan"}</div>
        <p class="ssm-ready-desc">${l(N)}</p>
        <div class="ssm-progress"><span style="width:${r&&Number(r.total)>0?Math.round((Number(r.matched)||0)/Number(r.total)*100):0}%"></span></div>
        <div class="ssm-progress-label"><span>Komponen sesuai</span><strong>${g(r?.matched)} / ${g(r?.total)}</strong></div>
      </div>
    </div>
  </div>`}function ie(){$("ext-satusehat-monitor-style",`
  #${t}{margin:14px 0;padding:16px 18px;border:1px solid #dce3ef;border-radius:10px;background:#fff;box-shadow:0 2px 6px rgba(19,37,80,.04);font-size:13px;color:#15213a}
  #${t} .ssm-head{display:flex;justify-content:space-between;gap:16px;align-items:flex-start;margin-bottom:14px;flex-wrap:wrap}
  #${t} .ssm-eyebrow{margin:0 0 4px;color:#2468d8;font-size:10px;font-weight:800;letter-spacing:1px}
  #${t} .ssm-title{margin:0;color:#10205d;font-size:20px;line-height:1.25;text-wrap:balance}
  #${t} .ssm-sub{margin:6px 0 0;color:#66738b;font-size:12px}
  #${t} .ssm-head-actions{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
  #${t} .ssm-btn{display:inline-flex;align-items:center;gap:6px;padding:8px 12px;border-radius:7px;border:1px solid #ccd6e5;background:#fff;color:#40506d;font-size:12px;font-weight:700;cursor:pointer;text-decoration:none}
  #${t} .ssm-btn:hover{filter:brightness(.97)}
  #${t} .ssm-summary{display:grid;grid-template-columns:minmax(240px,.9fr) minmax(0,2.1fr);gap:14px;padding:12px 0;border-top:1px solid #e7ebf2;border-bottom:1px solid #e7ebf2;margin-bottom:14px}
  #${t} .ssm-overall{padding-right:14px;border-right:1px solid #e7ebf2}
  #${t} .ssm-label{display:block;color:#66738b;font-size:11px;margin-bottom:4px}
  #${t} .ssm-overall-title{font-size:20px;font-weight:800;margin-bottom:4px}
  #${t} .ssm-overall-title.warn{color:#b45309}
  #${t} .ssm-overall-title.bad{color:#c22c2c}
  #${t} .ssm-overall-title.ok{color:#087846}
  #${t} .ssm-overall-meta{font-size:12px;color:#4a5870}
  #${t} .ssm-red{color:#d92d36} #${t} .ssm-amber{color:#c77b12}
  #${t} .ssm-metrics{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}
  #${t} .ssm-metric{display:flex;gap:10px;align-items:center;padding:10px 12px;border-radius:8px;border:1px solid #dce3ef;min-width:0}
  #${t} .ssm-metric.blue{background:#edf4ff;border-color:#cfe0ff}
  #${t} .ssm-metric.green{background:#e7f8ef;border-color:#c5eed8}
  #${t} .ssm-metric.purple{background:#f3efff;border-color:#ded2ff}
  #${t} .ssm-metric>div>span{display:block;font-size:11px;font-weight:700;color:#34415d;margin-bottom:4px}
  #${t} .ssm-metric strong{display:block;font-size:12px;color:#17264a}
  #${t} .ssm-metric small{display:block;font-size:10px;color:#55667f;margin-top:3px}
  #${t} .ssm-table-wrap{overflow-x:auto;border:1px solid #e7ebf2;border-radius:8px}
  #${t} .ssm-table-wrap:focus-visible{outline:2px solid #2468d8;outline-offset:2px}
  #${t} .ssm-table{width:100%;border-collapse:collapse;min-width:760px}
  #${t} .ssm-table th{background:#f0f3f9;color:#384762;font-size:11px;font-weight:800;padding:10px 12px;border-bottom:1px solid #dce3ef;text-align:left}
  #${t} .ssm-table td{padding:10px 12px;border-bottom:1px solid #e7ebf2;vertical-align:middle;font-size:12px}
  #${t} .ssm-table td strong{display:block;color:#25334f}
  #${t} .ssm-table td small{display:block;color:#5b6880;font-size:10px;margin-top:3px}
  #${t} .ssm-row-bad{background:#fff1f1}
  #${t} .ssm-row-bad td strong{color:#a61e27}
  #${t} .ssm-pill{display:inline-flex;align-items:center;gap:5px;padding:4px 9px;border-radius:20px;font-size:10px;font-weight:800;white-space:nowrap}
  #${t} .ssm-pill-ok{color:#087846;background:#def7e9}
  #${t} .ssm-pill-bad{color:#b4232b;background:#ffe1e2}
  #${t} .ssm-pill-unk{color:#52617a;background:#edf1f6}
  #${t} .ssm-note{padding:10px 12px;background:#fbfcfe;border-top:1px solid #e7ebf2;color:#66738b;font-size:10px;line-height:1.5}
  #${t} .ssm-bottom{display:grid;grid-template-columns:minmax(0,2fr) minmax(260px,.9fr);gap:14px;margin-top:14px}
  #${t} .card-like{border:1px solid #e7ebf2;border-radius:8px;background:#fff}
  #${t} .ssm-card-head{display:flex;justify-content:space-between;gap:10px;padding:10px 12px;border-bottom:1px solid #e7ebf2;font-weight:700;color:#18284c}
  #${t} .ssm-card-head small{color:#66738b;font-weight:500}
  #${t} .ssm-log-list{list-style:none;margin:0;padding:0}
  #${t} .ssm-log-list li{display:grid;grid-template-columns:150px minmax(0,1fr) auto;gap:10px;align-items:start;padding:10px 12px;border-bottom:1px solid #eef2f6;font-size:11px}
  #${t} .ssm-log-list li:last-child{border-bottom:0}
  #${t} .ssm-log-list time{color:#66738b;white-space:nowrap}
  #${t} .ssm-log-list strong{display:block;color:#25334f}
  #${t} .ssm-log-list small{display:block;color:#5b6880;margin-top:2px}
  #${t} .ssm-log-empty{padding:14px 12px;color:#66738b}
  #${t} .ssm-ready{padding:18px 16px;text-align:center}
  #${t} .ssm-ready-title{font-size:14px;font-weight:800;color:#18284c}
  #${t} .ssm-ready-state{font-size:18px;font-weight:800;margin:6px 0;color:#c22c2c}
  #${t} .ssm-ready.is-ready .ssm-ready-state{color:#087846}
  #${t} .ssm-ready-desc{font-size:11px;color:#66738b;line-height:1.5;margin:0 0 12px}
  #${t} .ssm-progress{height:8px;background:#edf1f6;border-radius:999px;overflow:hidden}
  #${t} .ssm-progress span{display:block;height:100%;background:linear-gradient(90deg,#2fbf7a,#079b5a)}
  #${t} .ssm-progress-label{display:flex;justify-content:space-between;margin-top:8px;font-size:11px;color:#52617a}
  #${t} .ssm-empty{padding:18px;text-align:center;color:#66738b}
  #${t} .ssm-sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;border:0}
  #${t} .ssm-btn{touch-action:manipulation;-webkit-tap-highlight-color:transparent}
  #${t} .ssm-btn:focus-visible{outline:2px solid #2468d8;outline-offset:2px}
  #${t} .ssm-metric>div{min-width:0}
  #${t} .ssm-table td small,#${t} .ssm-table td strong,#${t} .ssm-metric strong,#${t} .ssm-log-list small{overflow-wrap:anywhere}
  #${t} .ssm-overall-meta,#${t} .ssm-metric strong,#${t} .ssm-progress-label,#${t} .ssm-log-list time{font-variant-numeric:tabular-nums}
  @media (max-width: 1100px){#${t} .ssm-summary,#${t} .ssm-bottom{grid-template-columns:1fr}#${t} .ssm-overall{border-right:0;border-bottom:1px solid #e7ebf2;padding:0 0 12px}}
  @media (max-width: 800px){#${t} .ssm-metrics{grid-template-columns:1fr}#${t} .ssm-log-list li{grid-template-columns:1fr;gap:4px}#${t} .ssm-log-list time,#${t} .ssm-log-list li>div,#${t} .ssm-log-list .ssm-pill{grid-column:1}#${t} .ssm-log-list .ssm-pill{justify-self:start;margin-top:2px}}
  `)}function ae(e){let n=e.querySelector(".ssm-content");return n||(n=document.createElement("div"),n.className="ssm-content",e.appendChild(n)),n}async function z(e,n){let s=ae(e),r=i=>{let a=e.querySelector(`#${t}-live`);a&&(a.textContent=i)},o=O();if(!o.idVisit){let i="ID visit tidak ditemukan di halaman ini. Buka halaman ini dari daftar klaim M-KLAIM, lalu coba lagi.";s.innerHTML=M(null,i),r(i),F(s,e);return}e.setAttribute("aria-busy","true"),r("Memuat monitoring keselarasan data\u2026"),s.innerHTML='<div class="ssm-empty">Memuat monitoring keselarasan data\u2026</div>';try{await T();let i=await j({id_visit:o.idVisit}),a=i&&i.ok===!1?null:i;s.innerHTML=M(a,a?void 0:"API Reports tidak merespons / belum terhubung."),r(a?`Data monitoring dimuat. ${Number(a.summary?.matched)||0} dari ${Number(a.summary?.total)||0} komponen sesuai.`:"Data monitoring belum tersedia. Periksa koneksi ke Reports API.")}catch(i){s.innerHTML=M(null,i instanceof Error?i.message:"Gagal memuat data."),r("Gagal memuat data monitoring.")}finally{e.removeAttribute("aria-busy")}F(s,e),n?.restoreFocus&&s.querySelector("#ssm-refresh")?.focus()}function F(e,n){e.querySelector("#ssm-refresh")?.addEventListener("click",o=>{o.preventDefault(),z(n,{restoreFocus:!0})});let r=e.querySelector("#ssm-open-reports");r&&(r.target="_blank",r.rel="noopener",T().then(o=>{let i=o.replace(/\/+$/,"");r.href!==i+"/admin/satusehat-readiness"&&(r.href=i+"/admin/satusehat-readiness")}).catch(()=>{r.href.startsWith("#")&&(r.href="")}))}function oe(){let e=["#ext-resume-history-root","#ext-mklaim-verif-log",".card-body",".content-wrapper .content",".container-fluid","main"];for(let n of e){let s=te(n);if(s)return s}return document.body}var H=!1;function D(){if(H||(H=!0,document.getElementById(t+"-container"))||!K())return;ie();let n=oe();if(!n)return;let s=document.createElement("div");s.id=t+"-container",s.setAttribute("data-ext-ui","satusehat-monitor-root");let r=document.createElement("p");r.className="ssm-sr-only",r.id=t+"-live",r.setAttribute("role","status"),s.appendChild(r);let o=document.createElement("div");o.className="ssm-content",s.appendChild(o),n.id==="ext-resume-history-root"?n.parentElement?.insertBefore(s,n):(n.classList.contains("card-body")||n.classList.contains("content"),n.insertBefore(s,n.firstChild)),z(s)}function U(){document.readyState==="loading"?document.addEventListener("DOMContentLoaded",D,{once:!0}):D()}typeof I.featureModules<"u"&&(I.featureModules.satusehatKlaimMonitor={id:"satusehatKlaimMonitor",name:"Monitoring Keselarasan RME\u2013SATUSEHAT\u2013E-Klaim",description:"Bandingkan RME terbaru, data SATUSEHAT diterima, dan E-Klaim setelah revisi sebelum klaim dilanjutkan (admin/casemix).",match:{oneOf:[{pathname:"/v2/m-klaim/detail"},{prefix:"/v2/m-klaim/detail"}]},run:()=>U()});A("satusehatKlaimMonitor",U);})();
