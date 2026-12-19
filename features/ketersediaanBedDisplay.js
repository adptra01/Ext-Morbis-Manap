"use strict";var __morbis_feature=(()=>{var X="extensionConfig";function Z(e,n,a){if(n?.extensionEnabled===!1)return!1;let r=n?.features?.[e];if(!r)return!0;if(r.enabled===!1)return!1;let d=a??n?.currentRole??"admin";if(d==="admin")return!0;let s=r.allowedRoles;return!Array.isArray(s)||s.length===0?!0:s.includes(d)}async function le(e){try{let n=await chrome.runtime.sendMessage({type:"GET_CONFIG"});if(n?.config)return Z(e,n.config)}catch{}try{let a=(await chrome.storage.local.get(X))?.[X]??null;return Z(e,a)}catch{return!0}}function ee(e,n){le(e).then(a=>{if(a)try{n()}catch(r){console.error(`[featureGate:${e}] gagal jalan:`,r)}}).catch(a=>console.error(`[featureGate:${e}] gagal baca config:`,a))}var k="ext-bed-board",ce=3e4,pe=36e5,ue=1e3,be={available:"Tersedia",limited:"Terbatas",full:"Penuh",inactive:"Tidak aktif"};function M(e){if(typeof e=="number"&&Number.isFinite(e))return Math.trunc(e);if(typeof e!="string")return null;let n=e.trim();if(!/^-?\d+$/.test(n))return null;let a=Number(n);return Number.isFinite(a)?Math.trunc(a):null}function A(e){return typeof e=="string"?e.trim():""}function E(e){if(e.tampung<=0)return"inactive";if(e.sisa<=0)return"full";let n=e.sisa/e.tampung;return e.sisa<=2||n<=.2?"limited":"available"}function D(e){return e.replace(/\s+/g," ").trim()}function ge(){let e=Array.from(document.querySelectorAll('[id^="outer_"]')),n=[];for(let a of e){let r=/^outer_(\d+)_(\d+)$/.exec(a.id);if(!r)continue;let d=r[1],s=r[2],l=a.querySelector("p"),u=(l?.textContent||"").replace(/\s+/g," ").trim(),g=l?.querySelector("br"),f,y;if(g&&l){let x=[];l.childNodes.forEach(b=>{b.nodeName==="BR"?x.push(`
`):x.push(b.textContent||"")});let[F,v]=x.join("").split(`
`).map(b=>D(b));f=F||u,y=v||""}else{let x=u.match(/^(.*?)(Kelas\s+.+)$/i);f=D(x?.[1]||u||"Ruang"),y=D(x?.[2]||"")}let w=M(a.querySelector(`#sisa_${d}_${s}`)?.textContent)??0,C=a.querySelector(`#tampung_${d}_${s}`)?.textContent||"",R=M(C.replace(/[^\d-]/g,""))??0;n.push({key:`${d}_${s}`,idUnit:d,idKelas:s,room:f||"Ruang",kelas:y||"Kelas -",sisa:w,tampung:R})}return fe(n)}function fe(e){let n=new Map;for(let a of e)n.set(a.key,a);return[...n.values()]}function me(e,n){if(!Array.isArray(n))return e;let a=new Map(e.map(r=>[r.key,{...r}]));for(let r of n){if(!r||typeof r!="object")continue;let d=r,s=A(d.ID_UNIT),l=A(d.ID_KELAS),u=M(d.SISA);if(!s||!l||u===null)continue;let g=`${s}_${l}`,f=a.get(g);f?f.sisa=u:a.set(g,{key:g,idUnit:s,idKelas:l,room:`Ruang ${s}`,kelas:`Kelas ${l}`,sisa:u,tampung:0})}return[...a.values()]}function xe(e,n){if(!Array.isArray(n))return e;let a=new Map(e.map(r=>[r.key,{...r}]));for(let r of n){if(!r||typeof r!="object")continue;let d=r,s=A(d.ID_UNIT),l=A(d.ID_KELAS),u=M(d.TAMPUNG);if(!s||!l||u===null)continue;let g=`${s}_${l}`,f=a.get(g);f?f.tampung=u:a.set(g,{key:g,idUnit:s,idKelas:l,room:`Ruang ${s}`,kelas:`Kelas ${l}`,sisa:0,tampung:u})}return[...a.values()]}function te(e){let n=(e.query||"").toLocaleLowerCase("id-ID").trim();return e.rooms.filter(a=>{if(e.kelas!=="all"&&a.kelas!==e.kelas)return!1;let r=E(a);return!(e.status!=="all"&&r!==e.status||n&&!`${a.room||""} ${a.kelas||""}`.toLocaleLowerCase("id-ID").includes(n))})}function ne(e){let n=0,a=0,r=0,d=0;for(let s of e){if(s.tampung<=0)continue;n+=Math.max(0,s.sisa),a+=Math.max(0,s.tampung);let l=E(s);l==="full"&&(r+=1),l==="limited"&&(d+=1)}return{tersedia:n,kapasitas:a,penuh:r,terbatas:d,unit:e.filter(s=>s.tampung>0).length}}function ae(e){return e.toLocaleTimeString("id-ID",{hour12:!1})}function he(e){return e.toLocaleDateString("id-ID",{weekday:"long",day:"numeric",month:"long",year:"numeric"})}function t(e,n,a){let r=document.createElement(e);return n&&(r.className=n),a!==void 0&&(r.textContent=a),r}var re=!1;function ve(){if(re||document.getElementById("pq-bed-fonts"))return;re=!0;let e=document.head||document.documentElement,n=t("link");n.rel="preconnect",n.href="https://fonts.googleapis.com";let a=t("link");a.rel="preconnect",a.href="https://fonts.gstatic.com",a.crossOrigin="anonymous";let r=t("link");r.id="pq-bed-fonts",r.rel="stylesheet",r.href="https://fonts.googleapis.com/css2?family=Rethink+Sans:wght@400..700&display=swap",e.append(n,a,r)}var ke=`
html.pq-bed-active body > *:not(#${k}) { display:none !important; }
#${k}{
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
#${k} *, #${k} *::before, #${k} *::after { box-sizing:border-box; }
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
`;function ye(){if(document.getElementById(k))return;ve();let e={rooms:[],query:"",kelas:"all",status:"all",failed:!1,lastSync:null},n=t("div");n.id=k,n.setAttribute("role","application"),n.setAttribute("aria-label","Papan ketersediaan tempat tidur");let a=t("style");a.textContent=ke,n.appendChild(a);let r=t("header","bed-header"),d=t("div","bed-brand"),s=t("img","bed-logo");s.src="/assets/images/logo/Kota%20Jambi.png",s.alt="Logo RSUD H. Abdul Manap",s.loading="eager",s.decoding="async",s.addEventListener("error",()=>{s.style.display="none"},{once:!0});let l=t("div","bed-brand-text");l.append(t("span","eyebrow","RSUD H. Abdul Manap"),t("h1",void 0,"Ketersediaan tempat tidur")),d.append(s,l);let u=t("div","bed-clock"),g=t("strong",void 0,"--:--:--"),f=t("span",void 0,"-");u.append(g,f);let y=t("div","bed-actions"),w=t("button","bed-btn","Layar penuh");w.type="button",y.append(w);let C=t("div","bed-right");C.append(u,y),r.append(d,C);let R=t("div","bed-toolbar"),x=t("div","bed-summary"),F=t("div","bed-filters"),v=t("input","bed-search");v.type="search",v.placeholder="Cari ruang atau kelas...",v.setAttribute("aria-label","Cari ruang atau kelas");let b=t("select","bed-select");b.setAttribute("aria-label","Filter kelas");let B=t("div","bed-tabs");F.append(v,b,B),R.append(x,F);let I=t("main","bed-main"),T=t("div","bed-grid");I.appendChild(T);let K=t("footer","bed-footer"),z=t("span","sum","Memuat data..."),N=t("span",void 0,"Pembaruan otomatis");K.append(z,N),n.append(r,R,I,K);function q(){let i=new Date;g.textContent=ae(i),f.textContent=he(i)}function G(i){e.failed=!i,e.lastSync=new Date,N.textContent=i?`Diperbarui ${ae(e.lastSync)}`:"Koneksi data terganggu, mencoba lagi..."}function oe(){let i=Array.from(new Set(e.rooms.map(c=>c.kelas).filter(Boolean))).sort((c,m)=>c.localeCompare(m,"id")),o=e.kelas;b.textContent="";let p=t("option",void 0,"Semua kelas");p.value="all",b.appendChild(p);for(let c of i){let m=t("option",void 0,c);m.value=c,b.appendChild(m)}b.value=o==="all"||i.includes(o)?o:"all",b.value!==o&&(e.kelas="all")}function ie(){let i=ne(e.rooms.filter(p=>p.tampung>0));x.textContent="";let o=[[String(i.tersedia),`Tersedia dari ${i.kapasitas} bed`,"ok"],[String(i.unit),"Ruang aktif",""],[String(i.terbatas),"Perlu perhatian","warn"],[String(i.penuh),"Ruang penuh","bad"]];for(let[p,c,m]of o){let h=t("span",`bed-chip ${m}`.trim());h.append(t("strong",void 0,p),document.createTextNode(" "+c)),x.appendChild(h)}}function se(){B.textContent="";let i=[["all","Semua"],["available","Tersedia"],["limited","Terbatas"],["full","Penuh"]];for(let[o,p]of i){let c=t("button","bed-tab",p);c.type="button",c.setAttribute("aria-pressed",String(e.status===o)),c.addEventListener("click",()=>{e.status=o,$()}),B.appendChild(c)}}function _(){let i=te(e).filter(o=>o.tampung>0||E(o)!=="inactive").sort((o,p)=>{let c=E(o),m=E(p),h={available:0,limited:1,full:2,inactive:3};if(h[c]!==h[m])return h[c]-h[m];let S=o.room.localeCompare(p.room,"id");return S!==0?S:o.kelas.localeCompare(p.kelas,"id")});if(T.textContent="",i.length===0){T.appendChild(t("div","bed-empty","Tidak ada data yang cocok dengan filter."));return}for(let o of i){let p=E(o),c=t("article",`bed-card ${p}`),m=t("div","bed-card-head"),h=t("div");h.append(t("h2","bed-room",o.room),t("div","bed-kelas",o.kelas)),m.append(h,t("span",`bed-badge ${p}`,be[p]));let S=t("div","bed-numrow");S.appendChild(t("div","bed-num",String(Math.max(0,o.sisa))));let H=t("div","bed-cap");H.append(t("strong",String(Math.max(0,o.tampung))),document.createTextNode("kapasitas")),S.appendChild(H);let J=t("div","bed-bar"),Y=t("span"),de=o.tampung>0?Math.max(0,Math.min(100,o.sisa/o.tampung*100)):0;Y.style.width=`${de}%`,J.appendChild(Y);let V=t("div","bed-meta"),Q=t("span");Q.append(document.createTextNode("Tersedia "),t("strong",void 0,String(Math.max(0,o.sisa))));let W=t("span");W.append(document.createTextNode("dari "),t("strong",void 0,String(Math.max(0,o.tampung))),document.createTextNode(" bed")),V.append(Q,W),c.append(m,S,J,V),T.appendChild(c)}}function L(){let i=te(e).filter(p=>p.tampung>0),o=ne(i);z.textContent=`${i.length} ruang ditampilkan \xB7 ${o.tersedia} bed tersedia dari ${o.kapasitas} kapasitas`}function $(){oe(),ie(),se(),_(),L()}async function P(i){try{let o=await fetch(i,{credentials:"same-origin",cache:"no-store"});return o.ok?await o.json():null}catch{return null}}async function O(){let i=await P("/public/ketersediaan-bed/ketersediaan?tipe=sisa");if(i===null){G(!1),L();return}e.rooms=me(e.rooms,i),G(!0),$()}async function U(){let i=await P("/public/ketersediaan-bed/ketersediaan?tipe=daya_tampung");i!==null&&(e.rooms=xe(e.rooms,i),$())}v.addEventListener("input",()=>{e.query=v.value,_(),L()}),b.addEventListener("change",()=>{e.kelas=b.value||"all",_(),L()}),w.addEventListener("click",()=>{if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});else{let i=n,o=i.requestFullscreen?i.requestFullscreen():i.webkitRequestFullscreen?.();Promise.resolve(o).catch(()=>{})}}),document.addEventListener("fullscreenchange",()=>{w.textContent=document.fullscreenElement?"Keluar layar penuh":"Layar penuh"});let j=()=>{e.rooms=ge(),document.documentElement.classList.add("pq-bed-active"),(document.body||document.documentElement).appendChild(n),q(),$(),O(),U(),window.setInterval(q,ue),window.setInterval(()=>{O()},ce),window.setInterval(()=>{U()},pe)};document.readyState==="loading"?document.addEventListener("DOMContentLoaded",j,{once:!0}):j()}ee("ketersediaanBedDisplay",ye);})();
