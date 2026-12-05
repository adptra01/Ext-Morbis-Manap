"use strict";var __morbis_feature=(()=>{var it="extensionConfig";function ot(e,t,n){if(t?.extensionEnabled===!1)return!1;let o=t?.features?.[e];if(!o)return!0;if(o.enabled===!1)return!1;let r=n??t?.currentRole??"admin";if(r==="admin")return!0;let u=o.allowedRoles;return!Array.isArray(u)||u.length===0?!0:u.includes(r)}async function vt(e){try{let t=await chrome.runtime.sendMessage({type:"GET_CONFIG"});if(t?.config)return ot(e,t.config)}catch{}try{let n=(await chrome.storage.local.get(it))?.[it]??null;return ot(e,n)}catch{return!0}}function rt(e,t){vt(e).then(n=>{if(n)try{t()}catch(o){console.error(`[featureGate:${e}] gagal jalan:`,o)}}).catch(n=>console.error(`[featureGate:${e}] gagal baca config:`,n))}function D(e){return typeof e=="object"&&e!==null&&!Array.isArray(e)}function c(e){return typeof e=="string"?e.trim():typeof e=="number"&&Number.isFinite(e)?String(e):""}function I(e){if(typeof e=="number")return Number.isFinite(e)?e:null;if(typeof e!="string")return null;let t=e.trim();if(!/^\d+$/.test(t))return null;let n=Number(t);return Number.isFinite(n)?n:null}function pt(e){let t=c(e).split(/\s+/).filter(Boolean);if(t.length===0)return"";let n=r=>r.charAt(0).toLocaleUpperCase("id-ID")+r.slice(1).toLocaleLowerCase("id-ID");if(t.length===1)return n(t[0]);let o=t.slice(1).map(r=>r.charAt(0).toLocaleUpperCase("id-ID")+".").join(" ");return`${n(t[0])} ${o}`}function st(e){let t=I(e);return t===null?null:String(t+1)}function v(e){return c(e).toLocaleLowerCase("id-ID").replace(/\s+/g," ").replace(/\.+$/,"").trim()}function wt(e,t){if(!t||!e.pasien||c(t.noAntrian)!==c(e.pasien.noAntrian))return!1;let n=v(e.dokter),o=v(t.dokter??""),r=!!n&&!!o&&(n===o||n.startsWith(o.slice(0,12))||o.startsWith(n.slice(0,12))),u=!!e.pasien.nama&&v(t.nama??"")===v(e.pasien.nama);return r||u}function kt(e,t){if(!t)return!1;let n=v(e.dokter),o=v(t.dokter??"");return!!n&&!!o&&(n===o||n.startsWith(o.slice(0,12))||o.startsWith(n.slice(0,12)))}function E(e,t){if(!e.pasien){if(e.total!==null&&e.total>0&&(e.sisa??0)>0)return"waiting";if(e.total!==null&&e.total>0){let n=I(t?.noAntrian??null);return n!==null&&kt(e,t)&&n>=e.total?"finished":"not_called"}return"inactive"}return wt(e,t)?"calling":"examining"}function Lt(e){if(!D(e))return null;let t=c(e.NOANTRIAN),n=c(e.NORM),o=c(e.NAMAPASIEN);return!t&&!n&&!o?null:{noAntrian:t||null,norm:n||null,nama:o||null}}function At(e){if(!D(e))return null;let t=c(e.NAMA_POLI),n=c(e.NAMA_DOKTER);return!t&&!n?null:{idDokter:c(e.ID_DOKTER),idUnit:c(e.ID_UNIT),poli:t||"POLI LAIN",dokter:n||"-",pasien:Lt(e.PASIEN),sisa:I(e.SISA),total:I(e.TOTAL)}}function zt(e){return D(e)?{id:c(e.ID)||null,noAntrian:c(e.NO_ANTRIAN)||null,nama:c(e.NAMA)||null,dokter:c(e.DOKTER)||null,poli:c(e.POLI)||null}:null}function dt(e){return!D(e)||!Array.isArray(e.list)?{lanes:[],last:null}:{lanes:e.list.map(At).filter(n=>n!==null),last:zt(e.last)}}function lt(e){let t=new Map;for(let n of e){let o=n.poli.toLocaleUpperCase("id-ID"),r=t.get(o);r||(r={name:n.poli,lanes:[],remaining:0,total:0},t.set(o,r)),r.lanes.push(n),r.remaining+=n.sisa??0,r.total+=n.total??0}return[...t.values()]}var ct="ext-poli-queue-board",Ct="/public/display/antrian-poliklinik/data",St=5e3;function ut(){let e=window.innerWidth,t=window.innerHeight;return e<760||t<460?"tiny":t<650?"short":e<1400||t<800?"compact":"wide"}function U(e){return e==="wide"||e==="compact"?4:e==="short"?2:1}function Pt(e){return e==="tiny"?1:2}var It=`
html.pq-active body > *:not(#ext-poli-queue-board) { display: none !important; }
#ext-poli-queue-board {
  /* Palet "Linen and harbour blue" (dealt untuk klinik) + Rethink Sans. */
  --bg:#F3F1EC; --card:#FFFFFF; --surface:#E9E5DC;
  --ink:#1D2530; --muted:#5A6270;
  --line:rgba(29,37,48,.13); --line-strong:rgba(29,37,48,.24);
  --accent:#2C5877; --accent-soft:#EDF1F4; --accent-ink:#FFFFFF;
  --warm:#9A6A1F; --quiet:#8A8F96;
  --r-lg:20px; --r-md:12px; --r-sm:8px;
  position: fixed; inset: 0; z-index: 2147483000;
  display: grid; grid-template-rows: auto auto minmax(0,1fr) auto;
  background: var(--bg); color: var(--ink); overflow: hidden;
  font-family: "Rethink Sans", "Segoe UI Variable Text", "Segoe UI", system-ui, -apple-system, sans-serif;
  font-variant-numeric: tabular-nums;
  font-feature-settings: "tnum" 1;
  -webkit-font-smoothing: antialiased;
}
#ext-poli-queue-board * { box-sizing: border-box; }

/* ---------- Header: tipografi di atas kertas, bukan bar warna ---------- */
.pq-header {
  display: flex; align-items: center; gap: 28px;
  padding: 18px 24px 16px; border-bottom: 1px solid var(--line);
}
.pq-brand { display: flex; align-items: center; gap: 14px; min-width: 0; }
.pq-logo { width: 52px; height: 52px; object-fit: contain; flex: none; }
.pq-brand-text { min-width: 0; }
.pq-brand .pq-eyebrow {
  display: block; margin-bottom: 4px;
  font-size: 13px; font-weight: 500; color: var(--muted);
}
.pq-brand h1 {
  margin: 0; font-size: clamp(24px, 1.4vw + 10px, 36px);
  font-weight: 500; line-height: 1.04; letter-spacing: -0.032em;
}
.pq-clock { margin-left: auto; text-align: right; }
.pq-clock strong {
  display: block; font-size: clamp(28px, 3.4vmin, 44px);
  font-weight: 500; line-height: 1; letter-spacing: -0.03em;
}
.pq-clock span { display: block; margin-top: 5px; font-size: 13px; color: var(--muted); }
.pq-actions {
  display: flex; gap: 8px; flex-wrap: wrap; justify-content: flex-end;
  padding-left: 24px; border-left: 1px solid var(--line);
}
.pq-btn {
  height: 40px; padding: 0 14px; border: 1px solid var(--line-strong);
  background: transparent; color: var(--ink); border-radius: 10px;
  font: 500 13px/1 inherit; cursor: pointer; white-space: nowrap;
  transition: background .16s ease, border-color .16s ease, transform .16s ease;
}
.pq-btn:hover { background: var(--surface); }
.pq-btn:active { transform: scale(.98); }
.pq-btn[aria-pressed="true"] { background: var(--ink); border-color: var(--ink); color: var(--bg); }
.pq-btn:focus-visible, .pq-tab:focus-visible, .pq-page-btn:focus-visible {
  outline: 2px solid var(--accent); outline-offset: 2px;
}

/* ---------- Filter: kata dengan garis bawah, bukan chip ---------- */
.pq-tabs {
  display: flex; gap: 2px; padding: 0 16px;
  border-bottom: 1px solid var(--line);
  overflow-x: auto; overscroll-behavior-x: contain;
  scrollbar-width: none;
}
.pq-tabs::-webkit-scrollbar { display: none; }
.pq-tab {
  margin-bottom: -1px; padding: 13px 12px 12px;
  border: 0; border-bottom: 2px solid transparent; background: none;
  color: var(--muted); font: 500 15px/1 inherit; cursor: pointer; white-space: nowrap;
  transition: color .16s ease, border-color .16s ease;
}
.pq-tab:hover { color: var(--ink); }
.pq-tab[aria-pressed="true"] { color: var(--ink); border-bottom-color: var(--ink); }

/* ---------- Main & grid ---------- */
.pq-main { display: flex; flex-direction: column; gap: 12px; min-height: 0; padding: 14px 24px 8px; }
.pq-page-info {
  display: flex; align-items: center; gap: 10px;
  min-height: 26px; font-size: 13px; color: var(--muted);
}
.pq-page-info .pq-spacer { margin-left: auto; }
.pq-page-count { color: var(--ink); font-weight: 500; }
.pq-page-btn {
  height: 28px; min-width: 28px; padding: 0 8px;
  border: 1px solid var(--line-strong); border-radius: var(--r-sm);
  background: transparent; color: var(--ink);
  font: 500 15px/1 inherit; cursor: pointer;
  transition: background .16s ease, border-color .16s ease;
}
.pq-page-btn:hover { background: var(--surface); }
.pq-grid {
  display: grid; grid-template-columns: repeat(2, minmax(0,1fr));
  grid-auto-rows: minmax(0,1fr); gap: 16px;
  flex: 1 1 auto; min-height: 0; overflow: hidden; align-content: stretch;
}
.pq-grid[data-cols="1"] { grid-template-columns: minmax(0,1fr); }
.pq-grid.is-focus { grid-template-columns: minmax(0,1fr); }

/* ---------- Kartu poli: permukaan putih, hairline, tanpa bayangan ---------- */
.pq-card {
  display: flex; flex-direction: column; min-height: 0; height: 100%;
  overflow: hidden; background: var(--card);
  border: 1px solid var(--line); border-radius: var(--r-lg);
  transition: transform .18s ease, border-color .18s ease;
}
.pq-card:hover { transform: translateY(-2px); border-color: var(--line-strong); }
.pq-card-head {
  display: flex; align-items: baseline; justify-content: space-between; gap: 12px;
  padding: 16px 20px 12px; border-bottom: 1px solid var(--line);
}
.pq-card-head h2 {
  margin: 0; font-size: clamp(19px, 1.6vmin + 8px, 26px);
  font-weight: 500; line-height: 1.15; letter-spacing: -0.022em;
}
.pq-card-head span { font-size: 13px; color: var(--muted); white-space: nowrap; }

/* Lane = baris tipografi dengan hairline, bukan kotak berwarna. */
.pq-lanes {
  display: flex; flex-direction: column; flex: 1 1 auto;
  min-height: 0; overflow: auto; padding: 2px 20px;
  scrollbar-width: thin; scrollbar-color: var(--line-strong) transparent;
}
.pq-lane {
  display: flex; flex-direction: column; justify-content: center; gap: 4px;
  flex: 1 1 auto; min-height: 0; padding: 10px 0;
}
.pq-lane + .pq-lane { border-top: 1px solid var(--line); }
/* Kartu overview dengan lebih dari satu dokter: angka tetap besar tetapi
   dipadatkan agar kedua lane muat tanpa scroll. */
.pq-lanes--overview { overflow: hidden; }
[data-density] .pq-lanes--overview .pq-lane { padding: 4px 0; gap: 2px; }
.pq-lanes--overview .pq-number { font-size: clamp(40px, 6.2vmin, 68px); }
.pq-lanes--duo { display: grid; grid-template-columns: repeat(2, minmax(0,1fr)); gap: 0 36px; align-content: stretch; }
.pq-lanes--duo .pq-lane { padding: 24px 0; }
.pq-lanes--duo .pq-lane + .pq-lane { border-top: 0; border-left: 1px solid var(--line); padding-left: 36px; }
.pq-lanes--grid { display: grid; grid-template-columns: repeat(2, minmax(0,1fr)); gap: 0 32px; align-content: start; }
.pq-lanes--grid .pq-lane { padding: 16px 0; }
.pq-lanes--grid .pq-lane:nth-child(even) { border-left: 1px solid var(--line); padding-left: 32px; }
.pq-lanes--grid .pq-lane:nth-child(-n+2) { border-top: 0; }

.pq-lane-head { display: flex; align-items: center; justify-content: space-between; gap: 14px; }
.pq-doctor {
  font-size: clamp(14px, 1.2vmin + 4px, 18px); font-weight: 500; color: var(--ink);
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}
.pq-badge {
  display: inline-flex; align-items: center; gap: 7px;
  font-size: 13px; font-weight: 500; color: var(--muted); white-space: nowrap;
}
.pq-badge::before {
  content: ""; width: 7px; height: 7px; border-radius: 50%;
  background: currentColor; flex: none;
}
.pq-lane--calling .pq-badge { color: var(--accent); }
.pq-lane--examining .pq-badge { color: var(--accent); }
.pq-lane--waiting .pq-badge { color: var(--warm); }
.pq-lane--finished .pq-badge, .pq-lane--inactive .pq-badge { color: var(--quiet); }
.pq-lane--calling .pq-badge::before {
  box-shadow: 0 0 0 0 rgba(44,88,119,.35);
  animation: pqPulse 2.6s ease-out infinite;
}
@keyframes pqPulse {
  0% { box-shadow: 0 0 0 0 rgba(44,88,119,.32); }
  70% { box-shadow: 0 0 0 7px rgba(44,88,119,0); }
  100% { box-shadow: 0 0 0 0 rgba(44,88,119,0); }
}

.pq-lane-body {
  display: flex; align-items: flex-end; justify-content: space-between;
  gap: 20px; flex-wrap: wrap;
}
.pq-number-wrap { min-width: 0; }
.pq-label { display: block; margin-bottom: 3px; font-size: 12px; font-weight: 500; color: var(--muted); }
.pq-number {
  font-size: clamp(52px, 7vmin, 76px); font-weight: 500;
  line-height: .96; letter-spacing: -0.045em; color: var(--ink);
}
.pq-lane--calling .pq-number { color: var(--accent); }
.pq-patient { margin-top: 4px; font-size: clamp(13px, 1.2vmin + 4px, 17px); color: var(--muted); }
.pq-patient--empty { opacity: .55; }
.pq-flash .pq-number { animation: pqPop 1.5s cubic-bezier(.2,.8,.2,1); }
@keyframes pqPop {
  0% { opacity: 0; transform: translateY(7px); }
  100% { opacity: 1; transform: none; }
}

.pq-side { display: flex; align-items: flex-end; gap: 24px; text-align: right; padding-bottom: 4px; }
.pq-stat { display: flex; flex-direction: column; gap: 2px; }
.pq-stat + .pq-stat { padding-left: 24px; border-left: 1px solid var(--line); }
.pq-stat > span { font-size: 12px; font-weight: 500; color: var(--muted); }
.pq-stat strong {
  font-size: clamp(28px, 3.6vmin, 44px); font-weight: 500;
  line-height: 1; letter-spacing: -0.035em; color: var(--ink);
}
.pq-stat .pq-unit { font-size: 13px; font-weight: 400; color: var(--muted); }
.pq-sisa-row { display: flex; align-items: baseline; justify-content: flex-end; gap: 4px; }

.pq-card-foot {
  display: flex; justify-content: space-between; gap: 12px;
  padding: 10px 20px; border-top: 1px solid var(--line);
  font-size: 12px; color: var(--muted);
}
.pq-empty { padding: 24px; text-align: center; font-size: clamp(18px, 2.2vmin, 24px); color: var(--muted); }

/* ---------- Footer: satu baris tenang ---------- */
.pq-footer {
  display: flex; align-items: center; justify-content: space-between; gap: 18px;
  padding: 12px 24px; border-top: 1px solid var(--line);
  font-size: 13px; color: var(--muted);
}
.pq-footer .pq-summary { color: var(--ink); }
.pq-footer .pq-sync { white-space: nowrap; }

/* ---------- Fokus satu poli ---------- */
.is-focus .pq-card-head h2 { font-size: clamp(24px, 3vmin, 34px); }
.is-focus .pq-doctor { font-size: clamp(16px, 1.8vmin, 22px); white-space: normal; }
.is-focus .pq-number { font-size: clamp(64px, 8.4vmin, 96px); }
.is-focus .pq-patient { font-size: clamp(15px, 1.6vmin, 19px); }
.is-focus .pq-stat strong { font-size: clamp(32px, 4vmin, 48px); }

/* ---------- Layar setengah ---------- */
[data-density="compact"] .pq-header { padding: 10px 16px 9px; gap: 18px; }
[data-density="compact"] .pq-logo { width: 42px; height: 42px; }
[data-density="compact"] .pq-brand .pq-eyebrow { font-size: 12px; margin-bottom: 2px; }
[data-density="compact"] .pq-brand h1 { font-size: clamp(20px, 2.4vmin, 28px); }
[data-density="compact"] .pq-clock strong { font-size: clamp(24px, 3vmin, 34px); }
[data-density="compact"] .pq-clock span { font-size: 11px; margin-top: 3px; }
[data-density="compact"] .pq-actions { padding-left: 16px; }
[data-density="compact"] .pq-btn { height: 32px; padding: 0 10px; font-size: 12px; border-radius: 8px; }
[data-density="compact"] .pq-tabs { padding: 0 10px; }
[data-density="compact"] .pq-tab { padding: 10px 9px 9px; font-size: 13px; }
[data-density="compact"] .pq-main { padding: 10px 16px 6px; gap: 8px; }
[data-density="compact"] .pq-page-info { min-height: 22px; font-size: 12px; }
[data-density="compact"] .pq-page-btn { height: 24px; min-width: 24px; font-size: 13px; }
[data-density="compact"] .pq-grid { gap: 12px; }
[data-density="compact"] .pq-card { border-radius: 16px; }
[data-density="compact"] .pq-card-head { padding: 11px 14px 9px; }
[data-density="compact"] .pq-card-head h2 { font-size: clamp(17px, 2.2vmin, 22px); }
[data-density="compact"] .pq-card-head span { font-size: 12px; }
[data-density="compact"] .pq-lanes { padding: 2px 14px; }
[data-density="compact"] .pq-lane { padding: 7px 0; gap: 4px; }
[data-density="compact"] .pq-doctor { font-size: clamp(13px, 1.5vmin, 16px); }
[data-density="compact"] .pq-badge { font-size: 12px; gap: 6px; }
[data-density="compact"] .pq-label { font-size: 11px; margin-bottom: 2px; }
[data-density="compact"] .pq-number { font-size: clamp(44px, 6.2vmin, 64px); }
[data-density="compact"] .is-focus .pq-number { font-size: clamp(56px, 8vmin, 84px); }
[data-density="compact"] .pq-patient { font-size: clamp(12px, 1.4vmin, 15px); }
[data-density="compact"] .pq-side { gap: 18px; }
[data-density="compact"] .pq-stat + .pq-stat { padding-left: 18px; }
[data-density="compact"] .pq-stat > span { font-size: 11px; }
[data-density="compact"] .pq-stat strong { font-size: clamp(24px, 3.2vmin, 34px); }
[data-density="compact"] .pq-card-foot { padding: 7px 14px; font-size: 11px; }
[data-density="compact"] .pq-footer { padding: 8px 16px; font-size: 12px; }
[data-density="compact"] .pq-footer .pq-hint { display: none; }

[data-density="short"] .pq-header { padding: 8px 16px 7px; gap: 16px; }
[data-density="short"] .pq-logo { width: 36px; height: 36px; }
[data-density="short"] .pq-brand .pq-eyebrow { font-size: 11px; margin-bottom: 1px; }
[data-density="short"] .pq-brand h1 { font-size: clamp(19px, 3.4vmin, 24px); }
[data-density="short"] .pq-clock strong { font-size: clamp(22px, 4.2vmin, 28px); }
[data-density="short"] .pq-clock span { font-size: 10px; margin-top: 2px; }
[data-density="short"] .pq-actions { padding-left: 14px; gap: 6px; }
[data-density="short"] .pq-btn { height: 28px; padding: 0 9px; font-size: 11px; }
[data-density="short"] .pq-tabs { padding: 0 10px; }
[data-density="short"] .pq-tab { padding: 9px 8px 8px; font-size: 12px; }
[data-density="short"] .pq-main { padding: 8px 16px 4px; gap: 6px; }
[data-density="short"] .pq-page-info { min-height: 20px; font-size: 11px; }
[data-density="short"] .pq-page-btn { height: 22px; min-width: 22px; font-size: 12px; }
[data-density="short"] .pq-grid { gap: 10px; }
[data-density="short"] .pq-card { border-radius: 14px; }
[data-density="short"] .pq-card-head { padding: 9px 14px 7px; }
[data-density="short"] .pq-card-head h2 { font-size: clamp(16px, 3.4vmin, 20px); }
[data-density="short"] .pq-card-head span { font-size: 11px; }
[data-density="short"] .pq-lanes { padding: 2px 14px; }
[data-density="short"] .pq-lane { padding: 5px 0; gap: 3px; }
[data-density="short"] .pq-doctor { font-size: clamp(12px, 2.2vmin, 15px); }
[data-density="short"] .pq-badge { font-size: 11px; gap: 5px; }
[data-density="short"] .pq-badge::before { width: 6px; height: 6px; }
[data-density="short"] .pq-label { font-size: 10px; margin-bottom: 1px; }
[data-density="short"] .pq-number { font-size: clamp(40px, 9vmin, 52px); }
[data-density="short"] .is-focus .pq-number { font-size: clamp(48px, 12vmin, 64px); }
[data-density="short"] .pq-patient { font-size: clamp(11px, 2vmin, 14px); margin-top: 2px; }
[data-density="short"] .pq-side { gap: 14px; padding-bottom: 2px; }
[data-density="short"] .pq-stat + .pq-stat { padding-left: 14px; }
[data-density="short"] .pq-stat > span { font-size: 10px; }
[data-density="short"] .pq-stat strong { font-size: clamp(22px, 4.6vmin, 30px); }
[data-density="short"] .pq-stat .pq-unit { font-size: 11px; }
[data-density="short"] .pq-card-foot { padding: 5px 14px; font-size: 10px; }
[data-density="short"] .pq-footer { padding: 6px 16px; font-size: 11px; }
[data-density="short"] .pq-footer .pq-hint { display: none; }

[data-density="tiny"] .pq-header { padding: 6px 10px; gap: 10px; }
[data-density="tiny"] .pq-logo { width: 34px; height: 34px; }
[data-density="tiny"] .pq-brand h1 { font-size: 18px; }
[data-density="tiny"] .pq-clock span { display: none; }
[data-density="tiny"] .pq-actions { padding-left: 10px; }
[data-density="tiny"] .pq-btn:not(:first-child) { display: none; }
[data-density="tiny"] .pq-tabs { padding: 0 6px; }
[data-density="tiny"] .pq-main { padding: 6px 10px 3px; }
[data-density="tiny"] .pq-grid { gap: 8px; }
[data-density="tiny"] .pq-footer { padding: 5px 10px; font-size: 10px; }
[data-density="tiny"] .pq-footer .pq-hint { display: none; }

@media (prefers-reduced-motion: reduce) {
  .pq-card, .pq-btn, .pq-tab, .pq-page-btn { transition: none; }
  .pq-card:hover { transform: none; }
  .pq-lane--calling .pq-badge::before, .pq-flash .pq-number { animation: none; }
}
`;function a(e,t,n){let o=document.createElement(e);return t&&(o.className=t),n!==void 0&&(o.textContent=n),o}var gt=!1;function Dt(){if(gt||document.getElementById("pq-font-links"))return;gt=!0;let e=document.head??document.documentElement,t=(o,r=!1)=>{let u=a("link");return u.rel="preconnect",u.href=o,r&&(u.crossOrigin="anonymous"),u},n=a("link");n.id="pq-font-links",n.rel="stylesheet",n.href="https://fonts.googleapis.com/css2?family=Rethink+Sans:wght@400..700&display=swap",e.append(t("https://fonts.googleapis.com"),t("https://fonts.gstatic.com",!0),n)}var mt={calling:0,examining:1,waiting:2,not_called:3,finished:4,inactive:5},Et={calling:"Sedang dipanggil",examining:"Sedang diperiksa",waiting:"Menunggu panggilan",not_called:"Belum dipanggil",finished:"Antrian selesai",inactive:"Poli tidak melayani"},Nt=new Set(["THT","IGD","UGD","ICU","NICU","PICU","HCU","VK","KB","KIA","PONEK","PONED","HD","CAPD","VCT","PTRM","MTBS","IPWL","BPJS"]);function ft(e){return e.split(/\s+/).filter(Boolean).map(t=>t.charAt(0).toLocaleUpperCase("id-ID")+t.slice(1).toLocaleLowerCase("id-ID")).join(" ")}function $(e){return e.split(/\s+/).filter(Boolean).map(t=>{let n=t.toLocaleUpperCase("id-ID");return Nt.has(n)?n:ft(t)}).join(" ")}function Mt(e){return e.replace(/\b[A-Z]{2,}\b/g,t=>/^(DR|DRG|PROF|SP)$/.test(t)?t.toLocaleLowerCase("id-ID"):ft(t))}function B(e){return e===null?"\u2014":String(e)}function Tt(e,t,n,o){if(e===null||e.trim()==="")return o;let r=Number(e);return Number.isFinite(r)?Math.min(n,Math.max(t,Math.round(r))):o}rt("antrianPoliklinikDisplay",function(){if(document.getElementById(ct))return;let e=new URLSearchParams(location.search),t={snapshot:null,activePoli:e.get("poli")?.trim()||null,rotate:e.get("rotate")==="1",intervalMs:Tt(e.get("interval"),5,120,15)*1e3,page:0,failed:!1,density:ut(),lastNumbers:new Map},n=a("div");n.id=ct,n.dataset.density=t.density;let o=a("style");o.textContent=It,n.appendChild(o);let r=a("header","pq-header"),u=a("div","pq-brand"),h=a("img","pq-logo");h.src="/assets/images/logo/Kota%20Jambi.png",h.alt="Logo RSUD H. Abdul Manap",h.loading="eager",h.decoding="async",h.addEventListener("error",()=>{h.style.display="none"},{once:!0});let N=a("div","pq-brand-text");N.appendChild(a("span","pq-eyebrow","RSUD H. Abdul Manap")),N.appendChild(a("h1",void 0,"Antrian Poliklinik")),u.append(h,N);let O=a("div","pq-clock"),_=a("strong",void 0,"--:--:--"),K=a("span",void 0,"");O.append(_,K);let H=a("div","pq-actions"),w=a("button","pq-btn");w.type="button";let k=a("button","pq-btn","Suara panggilan");k.type="button";let M=a("button","pq-btn","Layar penuh");M.type="button",H.append(w,k,M),r.append(u,O,H);let C=a("nav","pq-tabs");C.setAttribute("aria-label","Filter poli");let j=a("main","pq-main"),b=a("div","pq-page-info"),f=a("div","pq-grid");j.append(b,f);let W=a("footer","pq-footer"),Y=a("span","pq-summary","Menunggu data antrian\u2026"),xt=a("span","pq-hint","Mohon perhatikan nomor antrian Anda"),V=a("span","pq-sync","Diperbarui otomatis");W.append(Y,xt,V),n.append(r,C,j,W);let q,T;function J(){return lt(t.snapshot?.lanes??[])}function S(){let i=U(t.density);return Math.max(1,Math.ceil(J().length/i))}function ht(i){C.textContent="";let p=[{label:"Semua poli",value:null},...i.map(s=>({label:$(s.name),value:s.name}))];for(let s of p){let d=s.value===null?t.activePoli===null:t.activePoli===s.value,l=a("button","pq-tab",s.label);l.type="button",l.setAttribute("aria-pressed",String(d)),l.addEventListener("click",()=>{t.activePoli=s.value,t.page=0,A(),L()}),C.appendChild(l)}}function bt(i,p){let s=`${i.poli}|${i.idDokter}`,d=i.pasien?.noAntrian??null,l=t.lastNumbers.get(s),x=l!==void 0&&d!==null&&l!==d;t.lastNumbers.set(s,d);let m=E(i,p.last),g=a("div",`pq-lane pq-lane--${m}`);x&&g.classList.add("pq-flash");let y=a("div","pq-lane-head");y.append(a("span","pq-doctor",Mt(i.dokter||"-")),a("span","pq-badge",Et[m]));let P=a("div","pq-lane-body"),et=a("div","pq-number-wrap"),R=i.pasien?pt(i.pasien.nama):"";et.append(a("span","pq-label","Nomor antrian"),a("div","pq-number",d??"\u2014"),a("div",R?"pq-patient":"pq-patient pq-patient--empty",R?`Pasien \xB7 ${R}`:"Pasien \xB7 \u2014"));let nt=a("div","pq-side"),at=a("div","pq-stat");at.append(a("span",void 0,"Berikutnya"),a("strong",void 0,st(d)??"\u2014"));let Q=a("div","pq-stat");Q.appendChild(a("span",void 0,"Sisa"));let G=a("div","pq-sisa-row");return G.appendChild(a("strong",void 0,B(i.sisa))),i.sisa!==null&&G.appendChild(a("span","pq-unit","pasien")),Q.appendChild(G),nt.append(at,Q),P.append(et,nt),g.append(y,P),g}function qt(i,p,s){let d=a("article","pq-card"),l=a("div","pq-card-head");l.append(a("h2",void 0,$(i.name)),a("span",void 0,`${i.lanes.length} dokter`));let x=a("div","pq-lanes");s&&i.lanes.length===2?x.classList.add("pq-lanes--duo"):s&&i.lanes.length>2?x.classList.add("pq-lanes--grid"):!s&&i.lanes.length>1&&x.classList.add("pq-lanes--overview");let m=[...i.lanes].sort((y,P)=>mt[E(y,p.last)]-mt[E(P,p.last)]);for(let y of m)x.appendChild(bt(y,p));let g=a("div","pq-card-foot");return g.append(a("span","pq-foot-sisa",`Sisa ${B(i.remaining)} pasien`),a("span","pq-foot-total",`Total hari ini ${B(i.total)} pasien`)),d.append(l,x,g),d}function yt(i){b.textContent="";let p=S();if(t.activePoli){b.appendChild(a("span",void 0,`Fokus poli \xB7 ${$(t.activePoli)}`));return}if(b.appendChild(a("span",void 0,`${Math.min(U(t.density),i)} dari ${i} poli`)),p<=1)return;b.appendChild(a("span","pq-spacer"));let s=a("button","pq-page-btn","\u2039");s.type="button",s.setAttribute("aria-label","Halaman sebelumnya"),s.addEventListener("click",()=>F(-1));let d=a("span","pq-page-count",`${t.page+1} / ${p}`),l=a("button","pq-page-btn","\u203A");l.type="button",l.setAttribute("aria-label","Halaman berikutnya"),l.addEventListener("click",()=>F(1)),b.append(s,d,l)}function L(){let i=t.snapshot;if(!i){f.textContent="",f.appendChild(a("div","pq-empty","Memuat data antrian\u2026"));return}let p=J();ht(p);let s=t.activePoli!==null,d;if(s){let m=t.activePoli?.toLocaleLowerCase("id-ID");d=p.filter(g=>g.name.toLocaleLowerCase("id-ID")===m),f.classList.add("is-focus"),delete f.dataset.cols}else{let m=S();t.page>=m&&(t.page=0);let g=U(t.density);d=p.slice(t.page*g,(t.page+1)*g),f.classList.remove("is-focus"),f.dataset.cols=String(Math.min(Pt(t.density),Math.max(1,d.length)))}if(f.textContent="",d.length===0)f.appendChild(a("div","pq-empty","Belum ada data antrian untuk poli ini."));else for(let m of d)f.appendChild(qt(m,i,s));yt(p.length);let l=i.lanes.length,x=p.reduce((m,g)=>m+g.remaining,0);Y.textContent=`${p.length} poli \xB7 ${l} dokter \xB7 ${x} pasien menunggu`,V.textContent=t.failed?"Koneksi data terganggu, mencoba lagi\u2026":`Diperbarui ${new Date().toLocaleTimeString("id-ID",{hour12:!1})}`}function F(i){let p=S();t.page=(t.page+i+p)%p,A(),L()}function A(){q!==void 0&&window.clearInterval(q),q=void 0,w.setAttribute("aria-pressed",String(t.rotate)),w.textContent=t.rotate?`Rotasi aktif \xB7 ${Math.round(t.intervalMs/1e3)} dtk`:"Rotasi mati",!(!t.rotate||t.activePoli)&&(q=window.setInterval(()=>F(1),t.intervalMs))}async function X(){try{let i=await fetch(`${Ct}?opsi=get_data&_=${Date.now()}`,{cache:"no-store",credentials:"same-origin"});if(!i.ok)throw new Error(`HTTP ${i.status}`);t.snapshot=dt(await i.json()),t.failed=!1}catch{t.failed=!0}L()}function Z(){let i=new Date;_.textContent=i.toLocaleTimeString("id-ID",{hour12:!1}),K.textContent=i.toLocaleDateString("id-ID",{weekday:"long",day:"numeric",month:"long",year:"numeric"})}w.addEventListener("click",()=>{t.rotate=!t.rotate,t.rotate&&(t.activePoli=null,t.page=0),A(),L()}),k.addEventListener("click",()=>{let i=document.querySelector(".swal-button--confirm");i&&i.click(),k.textContent="Suara aktif"}),M.addEventListener("click",()=>{document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.()});let z=0;window.addEventListener("resize",()=>{z||(z=window.requestAnimationFrame(()=>{z=0;let i=ut();i!==t.density&&(t.density=i,n.dataset.density=i,t.page=0,A());let p=S();t.page>=p&&(t.page=0),L()}))});let tt=()=>{Dt(),document.documentElement.classList.add("pq-active"),(document.body??document.documentElement).appendChild(n),Z(),X(),T=window.setInterval(Z,1e3),window.setInterval(()=>{X()},St),A()};document.readyState==="loading"?document.addEventListener("DOMContentLoaded",tt,{once:!0}):tt(),window.addEventListener("beforeunload",()=>{T!==void 0&&window.clearInterval(T),q!==void 0&&window.clearInterval(q),z&&window.cancelAnimationFrame(z)})});})();
