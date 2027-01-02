"use strict";var __morbis_feature=(()=>{var Y="extensionConfig";function V(e,n,o){if(n?.extensionEnabled===!1)return!1;let i=n?.features?.[e];if(!i)return!0;if(i.enabled===!1)return!1;let s=o??n?.currentRole??"admin";if(s==="admin")return!0;let u=i.allowedRoles;return!Array.isArray(u)||u.length===0?!0:u.includes(s)}async function re(e){try{let n=await chrome.runtime.sendMessage({type:"GET_CONFIG"});if(n?.config)return V(e,n.config)}catch{}try{let o=(await chrome.storage.local.get(Y))?.[Y]??null;return V(e,o)}catch{return!0}}function Q(e,n){re(e).then(o=>{if(o)try{n()}catch(i){console.error(`[featureGate:${e}] gagal jalan:`,i)}}).catch(o=>console.error(`[featureGate:${e}] gagal baca config:`,o))}var m="ext-own-root",ie=6e4,se=1e3;function f(e){return/selesai/i.test(e)?"selesai":/berlangsung|sedang|dikerjakan|di ruang operasi/i.test(e)?"berlangsung":"terjadwal"}function W(e){let n=e.trim().match(/(\d{1,2})[:.](\d{2})/);return n?parseInt(n[1],10)*60+parseInt(n[2],10):null}function le(){let e=new Intl.DateTimeFormat("en-GB",{timeZone:"Asia/Jakarta",hour:"2-digit",minute:"2-digit",hour12:!1}).formatToParts(new Date),n=parseInt(e.find(i=>i.type==="hour")?.value||"0",10)%24,o=parseInt(e.find(i=>i.type==="minute")?.value||"0",10);return n*60+o}function de(e){if(f(e.status)==="selesai")return 100;let n=W(e.mulai),o=W(e.selesai);if(n===null||o===null||o<=n)return 0;let i=le();return i<=n?0:i>=o?100:Math.round((i-n)/(o-n)*100)}function pe(e){let n=new DOMParser().parseFromString(e,"text/html"),o=Array.from(n.querySelectorAll("#table_scroll tbody tr"));o.length===0&&(o=Array.from(n.querySelectorAll("tbody tr")));let i=[];for(let s of o){let u=Array.from(s.querySelectorAll("td"));if(u.length<7)continue;let l=w=>(u[w]?.textContent||"").replace(/\s+/g," ").trim(),d={no:l(0),pasien:l(1),kode:l(2),tindakan:l(3),mulai:l(4),selesai:l(5),status:l(6)};!d.pasien&&!d.tindakan&&!d.kode||i.push(d)}return i}function X(e){return e.toLocaleTimeString("id-ID",{timeZone:"Asia/Jakarta",hour12:!1})}function ce(e){return e.toLocaleDateString("id-ID",{timeZone:"Asia/Jakarta",weekday:"long",day:"numeric",month:"long",year:"numeric"})}function t(e,n,o){let i=document.createElement(e);return n&&(i.className=n),o!==void 0&&(i.textContent=o),i}var ee=!1;function ue(){if(ee||document.getElementById("pq-op-fonts"))return;ee=!0;let e=document.head||document.documentElement,n=t("link");n.rel="preconnect",n.href="https://fonts.googleapis.com";let o=t("link");o.rel="preconnect",o.href="https://fonts.gstatic.com",o.crossOrigin="anonymous";let i=t("link");i.id="pq-op-fonts",i.rel="stylesheet",i.href="https://fonts.googleapis.com/css2?family=Rethink+Sans:wght@400..700&display=swap",e.append(n,o,i)}var ge=`
body.ext-own-takeover > *:not(#${m}) { display:none !important; }
#${m}{
  --bg:#F3F1EC; --card:#FFFFFF; --surface:#E9E5DC;
  --ink:#1D2530; --muted:#5A6270;
  --line:rgba(29,37,48,.13); --line-strong:rgba(29,37,48,.24);
  --accent:#2C5877; --accent-ink:#FFFFFF;
  --ok:#2E6B4F; --ok-bg:#EDF5F0;
  --warn:#9A6A1F; --warn-bg:#F7F1E6;
  --bad:#A1493B; --bad-bg:#F8EEEC;
  --off:#7A8088; --off-bg:#EFEDEA;
  --r:20px;
  position:fixed; inset:0; z-index:2147483000;
  display:grid; grid-template-rows:auto auto minmax(0,1fr) auto;
  background:var(--bg); color:var(--ink); overflow:hidden;
  font-family:"Rethink Sans","Segoe UI Variable Text","Segoe UI",system-ui,sans-serif;
  font-variant-numeric:tabular-nums; font-feature-settings:"tnum" 1;
  -webkit-font-smoothing:antialiased;
}
#${m} *, #${m} *::before, #${m} *::after { box-sizing:border-box; }
.op-tab:focus-visible,.op-search:focus-visible{outline:2px solid var(--accent);outline-offset:2px}

.op-toolbar{display:flex;align-items:center;gap:12px;padding:12px 24px;border-bottom:1px solid var(--line);flex-wrap:wrap}
.op-summary{display:flex;gap:8px;flex-wrap:wrap;margin-right:auto}
.op-chip{display:inline-flex;align-items:center;gap:8px;padding:8px 12px;border:1px solid var(--line);border-radius:999px;background:var(--card);font-size:13px;color:var(--muted)}
.op-chip strong{font-size:15px;font-weight:600;color:var(--ink);letter-spacing:-.01em}
.op-chip.ok strong{color:var(--ok)} .op-chip.warn strong{color:var(--warn)}
.op-filters{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.op-search{height:38px;padding:0 12px;border:1px solid var(--line-strong);border-radius:10px;background:var(--card);color:var(--ink);font:500 13px/1 inherit;width:min(300px,40vw)}
.op-search::placeholder{color:var(--muted)}
.op-tabs{display:flex;gap:2px}
.op-tab{height:38px;padding:0 12px;border:1px solid transparent;border-radius:10px;background:transparent;color:var(--muted);font:500 13px/1 inherit;cursor:pointer;transition:all .16s}
.op-tab:hover{color:var(--ink);background:var(--surface)}
.op-tab[aria-pressed="true"]{color:var(--ink);background:var(--card);border-color:var(--line-strong)}

.op-main{min-height:0;overflow:auto;padding:16px 24px 10px}
.op-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(320px,1fr));gap:14px;align-content:start}
.op-card{display:flex;flex-direction:column;min-width:0;background:var(--card);border:1px solid var(--line);border-radius:var(--r);padding:16px 18px;transition:transform .18s,border-color .18s}
.op-card:hover{transform:translateY(-2px);border-color:var(--line-strong)}
.op-card-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;margin-bottom:14px}
.op-name{margin:0;font-size:18px;font-weight:600;line-height:1.2;letter-spacing:-.02em;color:var(--ink)}
.op-action{margin-top:8px;font-size:14px;color:var(--muted);line-height:1.4}
.op-badge{display:inline-flex;align-items:center;gap:6px;padding:5px 10px;border-radius:999px;font-size:12px;font-weight:600;white-space:nowrap;border:1px solid transparent}
.op-badge::before{content:"";width:6px;height:6px;border-radius:50%;background:currentColor}
.op-badge.berlangsung{color:var(--warn);background:var(--warn-bg);border-color:rgba(154,106,31,.16)}
.op-badge.berlangsung::before{animation:op-pulse 1.8s ease-in-out infinite}
.op-badge.selesai{color:var(--ok);background:var(--ok-bg);border-color:rgba(46,107,79,.14)}
.op-badge.terjadwal{color:var(--accent);background:var(--surface);border-color:var(--line)}
@keyframes op-pulse{0%,100%{opacity:1}50%{opacity:.35}}
.op-jamrow{display:flex;align-items:flex-end;justify-content:space-between;gap:16px;margin-bottom:10px}
.op-jam{font-size:clamp(26px,2.6vw,36px);font-weight:600;line-height:1;letter-spacing:-.03em;color:var(--ink);white-space:nowrap;font-variant-numeric:tabular-nums}
.op-card.is-selesai .op-jam{color:var(--off)}
.op-cap{text-align:right;font-size:13px;color:var(--muted);padding-bottom:2px}
.op-cap strong{display:block;font-size:16px;font-weight:600;color:var(--ink);letter-spacing:-.02em;font-variant-numeric:tabular-nums}
.op-bar{height:6px;background:var(--surface);border-radius:999px;overflow:hidden;margin-bottom:10px}
.op-bar > span{display:block;height:100%;border-radius:999px;background:var(--accent);transition:width .4s ease}
.op-card.is-berlangsung .op-bar > span{background:var(--warn)}
.op-card.is-selesai .op-bar > span{background:var(--ok)}
.op-meta{display:flex;justify-content:space-between;gap:10px;font-size:12px;color:var(--muted)}
.op-meta strong{color:var(--ink);font-weight:500}
.op-meta .op-kode{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;max-width:55%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.op-empty{padding:48px 24px;text-align:center;color:var(--muted);border:1px dashed var(--line-strong);border-radius:var(--r);background:rgba(255,255,255,.35)}
.op-empty strong{display:block;font-size:20px;font-weight:600;color:var(--ink);margin-bottom:6px}
.op-footer{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:12px 24px;border-top:1px solid var(--line);font-size:13px;color:var(--muted)}
.op-footer .sum{color:var(--ink)}
@media (max-width:1100px){
  .op-toolbar,.op-main,.op-footer{padding-left:16px;padding-right:16px}
}
@media (max-width:760px){
  .op-search{width:100%}
  .op-grid{grid-template-columns:1fr}
}
@media (prefers-reduced-motion: reduce){
  .op-card,.op-tab,.op-bar > span{transition:none}
  .op-card:hover{transform:none}
  .op-badge.berlangsung::before{animation:none}
}
`;function fe(){if(document.getElementById(m))return;let e={rows:[],query:"",tab:"all",failed:!1,lastSync:null},n=!1,o=0,i=t("style");i.textContent=ge;let s=t("div");s.id=m,s.setAttribute("role","application"),s.setAttribute("aria-label","Jadwal operasi"),s.appendChild(i);let u=t("header","ext-display-header"),l=t("div","ext-display-brand"),d=t("img","ext-display-logo");d.src="/assets/images/logo/Kota%20Jambi.png",d.alt="Logo RSUD H. Abdul Manap",d.addEventListener("error",()=>{d.style.display="none"},{once:!0});let w=t("div","ext-display-brand-text");w.append(t("span","ext-display-eyebrow","RSUD H. Abdul Manap"),t("h1",void 0,"Jadwal operasi")),l.append(d,w);let j=t("div","ext-display-clock"),A=t("strong",void 0,"--:--:--"),D=t("span",void 0,"-");j.append(A,D);let L=t("div","ext-display-actions"),v=t("button","ext-display-btn","Layar penuh");v.type="button",L.append(v);let R=t("div","ext-display-right");R.append(j,L),u.append(l,R);let M=t("div","op-toolbar"),F=t("div","op-summary"),I=t("div","op-filters"),b=t("input","op-search");b.type="search",b.placeholder="Cari pasien, tindakan, atau kode booking...",b.setAttribute("aria-label","Cari pasien, tindakan, atau kode booking");let S=t("div","op-tabs");I.append(b,S),M.append(F,I);let $=t("main","op-main"),y=t("div","op-grid");$.appendChild(y);let q=t("footer","op-footer"),G=t("span","sum","Memuat data..."),z=t("span",void 0,"Pembaruan otomatis");q.append(G,z),s.append(u,M,$,q);function O(){let r=new Date;A.textContent=X(r),D.textContent=ce(r)}function P(){let r=e.query.toLocaleLowerCase("id-ID").trim();return e.rows.filter(a=>!(e.tab!=="all"&&f(a.status)!==e.tab||r&&!`${a.pasien} ${a.tindakan} ${a.kode}`.toLocaleLowerCase("id-ID").includes(r)))}function te(){let r=e.rows.length,a=e.rows.filter(c=>f(c.status)==="berlangsung").length,p=e.rows.filter(c=>f(c.status)==="terjadwal").length,g=e.rows.filter(c=>f(c.status)==="selesai").length;F.textContent="";let k=[[String(r),"Total jadwal",""],[String(a),"Berlangsung","warn"],[String(p),"Terjadwal",""],[String(g),"Selesai","ok"]];for(let[c,x,T]of k){let h=t("span",`op-chip ${T}`.trim());h.append(t("strong",void 0,c),document.createTextNode(" "+x)),F.appendChild(h)}}function ne(){S.textContent="";let r=[["all","Semua"],["berlangsung","Berlangsung"],["terjadwal","Terjadwal"],["selesai","Selesai"]];for(let[a,p]of r){let g=t("button","op-tab",p);g.type="button",g.setAttribute("aria-pressed",String(e.tab===a)),g.addEventListener("click",()=>{e.tab=a,C()}),S.appendChild(g)}}function K(){let r=P();if(y.textContent="",r.length===0){let a=t("div","op-empty");a.append(t("strong",void 0,e.rows.length===0?"Tidak Ada Jadwal Operasi Hari Ini":"Tidak ada data yang cocok dengan filter."),document.createTextNode("Informasi akan diperbarui secara otomatis")),y.appendChild(a);return}for(let a of r){let p=f(a.status),g=t("article",`op-card is-${p}`),k=t("div","op-card-head"),c=t("div");c.append(t("h2","op-name",a.pasien||"Pasien"),t("div","op-action",a.tindakan||"\u2014")),k.append(c,t("span",`op-badge ${p}`,a.status||p));let x=t("div","op-jamrow"),T=a.mulai&&a.selesai?`${a.mulai} \u2013 ${a.selesai}`:a.mulai||"\u2014";x.appendChild(t("div","op-jam",T));let h=t("div","op-cap");h.append(t("strong",a.mulai||"\u2014"),document.createTextNode("mulai")),x.appendChild(h);let _=t("div","op-bar"),J=t("span");J.style.width=`${de(a)}%`,_.appendChild(J);let U=t("div","op-meta"),Z=t("span");Z.append(document.createTextNode("No. urut "),t("strong",void 0,a.no||"\u2014"));let oe=t("span","op-kode",a.kode||"\u2014");U.append(Z,oe),g.append(k,x,_,U),y.appendChild(g)}}function N(){let r=P(),a=r.filter(p=>f(p.status)==="berlangsung").length;G.textContent=`${r.length} jadwal ditampilkan \xB7 ${a} berlangsung dari ${e.rows.length} total`}function C(){te(),ne(),K(),N()}function B(r){e.failed=!r,e.lastSync=new Date,z.textContent=r?`Diperbarui ${X(e.lastSync)}`:"Koneksi data terganggu, mencoba lagi..."}async function H(){try{let r=await fetch("/public/jadwal-operasi/data",{credentials:"same-origin",cache:"no-store"});return r.ok?(e.rows=pe(await r.text()),!0):!1}catch{return!1}}async function ae(){let r=await H();B(r),r&&C()}b.addEventListener("input",()=>{e.query=b.value,K(),N()}),v.addEventListener("click",()=>{if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});else{let r=s,a=r.requestFullscreen?r.requestFullscreen():r.webkitRequestFullscreen?.();Promise.resolve(a).catch(()=>{})}}),document.addEventListener("fullscreenchange",()=>{v.textContent=document.fullscreenElement?"Keluar layar penuh":"Layar penuh"});async function E(){if(n)return;await H().catch(()=>!1)&&document.body?(n=!0,ue(),document.body.classList.add("ext-own-takeover"),document.body.appendChild(s),B(!0),O(),C(),window.setInterval(O,se),window.setInterval(()=>{ae()},ie)):o<5&&(o++,window.setTimeout(()=>{E()},3e3))}document.readyState==="loading"?document.addEventListener("DOMContentLoaded",()=>{E()},{once:!0}):E()}Q("jadwalOperasiDisplay",fe);})();
