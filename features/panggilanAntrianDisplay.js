"use strict";var __morbis_feature=(()=>{var B="extensionConfig";function J(o,t,i){if(t?.extensionEnabled===!1)return!1;let m=t?.features?.[o];if(!m)return!0;if(m.enabled===!1)return!1;let n=i??t?.currentRole??"admin";if(n==="admin")return!0;let r=m.allowedRoles;return!Array.isArray(r)||r.length===0?!0:r.includes(n)}async function V(o){try{let t=await chrome.runtime.sendMessage({type:"GET_CONFIG"});if(t?.config)return J(o,t.config)}catch{}try{let i=(await chrome.storage.local.get(B))?.[B]??null;return J(o,i)}catch{return!0}}function O(o,t){V(o).then(i=>{if(i)try{t()}catch(m){console.error(`[featureGate:${o}] gagal jalan:`,m)}}).catch(i=>console.error(`[featureGate:${o}] gagal baca config:`,i))}var j="ext-panggilan-display-style",L="ext-own-root";function Y(){return`
  body.ext-own-takeover > :not(#${L}){display:none!important}
  #${L}{
    position:fixed!important; inset:0!important; z-index:2147483647!important;
    background:var(--pd-bg)!important; color:var(--pd-text)!important;
    display:flex!important; flex-direction:column!important; overflow:hidden!important;
    font-family:"Rethink Sans","Plus Jakarta Sans","Inter",system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif!important;
  }
  #${L} *{box-sizing:border-box!important}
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
    #${L} *{animation:none!important; transition:none!important}
  }
  `}function X(o){let t=o.replace(/\s+/g," ").trim().replace(/,(\S)/g,", $1"),i=t.replace(/[^A-Za-z]/g,"");return!i||(i.match(/[A-Z]/g)||[]).length/i.length<.6?t:t.replace(/[A-Za-z]+/g,(n,r,c)=>n!==n.toUpperCase()?n:n==="DR"?"dr":n.length<=1||n.length===2&&r>0&&c[r-1]==="."?n:n.charAt(0).toUpperCase()+n.slice(1).toLowerCase())}function e(o,t,i){let m=document.createElement(o);return t&&(m.className=t),i!==void 0&&(m.textContent=i),m}function K(){let o=new Date,t=["Minggu","Senin","Selasa","Rabu","Kamis","Jumat","Sabtu"],i=["Januari","Februari","Maret","April","Mei","Juni","Juli","Agustus","September","Oktober","November","Desember"],n=new Intl.DateTimeFormat("en-GB",{timeZone:"Asia/Jakarta",hour:"2-digit",minute:"2-digit",second:"2-digit",hour12:!1}).formatToParts(o),r=y=>n.find(v=>v.type===y)?.value||"",b=new Intl.DateTimeFormat("en-US",{timeZone:"Asia/Jakarta",weekday:"short",day:"numeric",month:"numeric",year:"numeric"}).formatToParts(o),g=y=>b.find(v=>v.type===y)?.value||"",z=g("weekday"),N=["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].indexOf(z),S=N>=0?t[N]:"",D=parseInt(g("month")||"1",10)-1;return`${S}, ${g("day")} ${i[D]||""} ${g("year")}  ${r("hour")}:${r("minute")}:${r("second")} WIB`}async function Q(o){let t=await fetch(o,{cache:"no-store"});if(!t.ok)throw new Error(`HTTP ${t.status}`);return await t.json()}var _=o=>X(o||"");function tt(o){let t=(o||"").trim();return/sedang diperiksa/i.test(t)?{bg:"#edf5f0",fg:"#2E6B4F",label:"Dipanggil"}:/menunggu/i.test(t)?{bg:"#f7f1e6",fg:"#9a6a1f",label:"Menunggu"}:t?{bg:"#edf2ee",fg:"#2C5877",label:t}:{bg:"#f3f1ec",fg:"#475569",label:"Kosong"}}function W(){if(document.getElementById(j))return;let o=document.createElement("style");o.id=j,o.textContent=Y(),document.documentElement.appendChild(o);let t=null,i=!1,m=0,n={},r=[],c=0,b=[],g="",z=()=>window.innerWidth<640?1:window.innerWidth<1024?2:4;function N(){if(!t)return;let a=t.querySelector(".eo-number"),l=t.querySelector(".eo-pill-label"),p=t.querySelector(".eo-patient"),f=t.querySelector(".eo-rm"),u=t.querySelector(".eo-foot-poli"),d=t.querySelector(".eo-foot-doc"),w=t.querySelector(".eo-history-nums"),s=(n.queueNumber||"").trim();a&&(a.textContent=s||"\u2014"),l&&(l.textContent=s?"SEDANG DIPANGGIL":"MENUNGGU PANGGILAN"),p&&(p.textContent=n.patientName?`An. ${n.patientName}`:""),f&&(f.textContent=n.patientId?`RM. ${n.patientId}`:""),u&&(u.textContent=n.poliName||"\u2014"),d&&(d.textContent=_(n.doctorName)),w&&(w.textContent=b.length?b.join("  \xB7  "):"\u2014")}function S(){if(!t)return;let a=t.querySelector(".eo-cards"),l=t.querySelector(".eo-tray-count"),p=t.querySelector(".eo-tray-page"),f=t.querySelector(".eo-progress > i");if(!a)return;let u=z(),d=Math.max(1,Math.ceil(r.length/u));c>d-1&&(c=d-1),c<0&&(c=0);let w=r.slice(c*u,c*u+u);a.innerHTML="";for(let s of w){let h=(s.poliName||"Poliklinik").trim(),I=(s.queueNumber||"--").toString().trim()||"--",A=I==="--",k=tt(s.status||""),G=/^igd/i.test(h)?"#a1493b":A?"#c9c2b4":"#2e6b4f",M=e("div",`eo-card${A?" eo-is-empty":""}`),T=e("div","eo-card-accent");T.style.background=G;let E=e("div","eo-card-main");E.append(e("div","eo-card-poli",h),e("div","eo-card-doc",_(s.doctorName||"")),e("div","eo-card-num",I),e("div","eo-card-patient",s.patientName?`${s.patientName}${s.patientId?` (${s.patientId})`:""}`:"Pasien (--)"));let C=e("span","eo-card-status",k.label);C.style.background=k.bg,C.style.color=k.fg,E.appendChild(C);let x=e("div","eo-card-foot");x.append(e("span","eo-wait-label","Menunggu"),e("span","eo-wait-num",String(s.remainingQueue??0))),M.append(T,E,x),a.appendChild(M)}l&&(l.textContent=r.length?`\xB7 ${r.length} poli / dokter`:""),p&&(p.textContent=d>1?`Hal. ${c+1} / ${d}`:""),f&&(f.style.width="0%")}function D(){if(i||!document.body)return;i=!0,t=e("div",""),t.id=L;let a=e("div","eo-header"),l=e("div","eo-brand"),p=e("img","");p.src="/assets/images/logo/Kota Jambi.png",p.alt="Logo RSUD H. Abdul Manap";let f=e("div","");f.append(e("div","eo-brand-name","RSUD H. ABDUL MANAP KOTA JAMBI"),e("div","eo-brand-sub","Melayani Dengan Sepenuh Hati")),l.append(p,f);let u=e("div","eo-head-right"),d=e("button","eo-speech-btn");d.type="button",d.title="Aktifkan panggilan suara (meneruskan ke tombol asli)";let w=e("span","eo-speech-dot"),s=e("span","","Suara mati");d.append(w,s),d.addEventListener("click",()=>{document.getElementById("speech-btn")?.click()});let h=document.getElementById("speech-status"),I=()=>{let U=!!h&&!h.classList.contains("hidden");d.classList.toggle("is-on",U),s.textContent=U?"Suara aktif":"Suara mati"};I(),h&&new MutationObserver(I).observe(h,{attributes:!0,attributeFilter:["class"]});let A=e("div","eo-clock",K());u.append(d,A),a.append(l,u),t.appendChild(a),window.setInterval(()=>{A.textContent=K()},1e3);let k=e("div","eo-main"),G=e("div","eo-call"),M=e("div","eo-call-body"),T=e("div","eo-pill");T.append(e("span","eo-pill-dot"),e("span","eo-pill-label","MENUNGGU PANGGILAN")),M.append(T,e("div","eo-number","\u2014"),e("div","eo-patient",""),e("div","eo-rm",""));let E=e("div","eo-call-foot");E.append(e("div","eo-foot-label","SILAKAN MENUJU RUANGAN"),e("div","eo-foot-poli","\u2014"),e("div","eo-foot-doc","")),G.append(M,E);let C=e("div","eo-side"),x=e("div","eo-video-box"),$=document.getElementById("main-video");$?($.muted=!0,$.playsInline=!0,x.appendChild($)):(x.textContent="Video tidak tersedia",x.style.color="#fff",x.style.display="grid",x.style.placeItems="center");let q=e("div","eo-history");q.append(e("span","eo-history-label","Panggilan Sebelumnya"),e("span","eo-history-nums","\u2014")),C.append(x,q),k.append(G,C),t.appendChild(k);let F=e("div","eo-tray"),R=e("div","eo-tray-head");R.append(e("span","eo-tray-title","Antrian per Poli / Dokter"),e("span","eo-tray-count",""),e("span","eo-tray-page",""));let H=e("div","eo-progress");H.appendChild(e("i",""));let Z=e("div","eo-cards");F.append(R,Z,H),t.appendChild(F),document.body.appendChild(t),document.body.classList.add("ext-own-takeover"),N(),S()}async function y(){try{let a=await Q("/public/panggilan-antrian/data?option=get_data_call");if(a&&typeof a=="object"&&Object.keys(a).length>0){let l=(a.queueNumber||"").trim();if(l&&g&&l!==g){b.unshift(g),b.splice(3);let p=t?.querySelector(".eo-call");p&&(p.classList.remove("eo-flash"),p.offsetWidth,p.classList.add("eo-flash"),window.setTimeout(()=>p.classList.remove("eo-flash"),5100))}return l&&(g=l),n=a,N(),!0}}catch{}return!1}async function v(){try{let a=await Q("/public/panggilan-antrian/data?option=get_data");if(Array.isArray(a))return r=a,S(),!0}catch{}return!1}async function P(){let a=await y().catch(()=>!1),l=await v().catch(()=>!1);(a||l)&&document.body?(D(),window.setInterval(()=>{y()},5e3),window.setInterval(()=>{v()},3e4),window.setInterval(()=>{let p=z(),f=Math.max(1,Math.ceil(r.length/p));if(f>1){c=(c+1)%f,S();let u=t?.querySelector(".eo-progress > i");u&&(u.style.width=`${(c+1)/f*100}%`)}},6e3)):m<5&&(m++,window.setTimeout(()=>{P()},3e3))}document.readyState==="loading"?document.addEventListener("DOMContentLoaded",()=>{P()},{once:!0}):P()}O("panggilanAntrianDisplay",()=>{document.readyState==="loading"?document.addEventListener("DOMContentLoaded",W,{once:!0}):W()});})();
