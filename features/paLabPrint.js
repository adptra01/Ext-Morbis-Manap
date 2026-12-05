"use strict";var __morbis_feature=(()=>{var Ot="extensionConfig";function Ft(p,l,b){if(l?.extensionEnabled===!1)return!1;let T=l?.features?.[p];if(!T)return!0;if(T.enabled===!1)return!1;let R=b??l?.currentRole??"admin";if(R==="admin")return!0;let j=T.allowedRoles;return!Array.isArray(j)||j.length===0?!0:j.includes(R)}async function Ce(p){try{let l=await chrome.runtime.sendMessage({type:"GET_CONFIG"});if(l?.config)return Ft(p,l.config)}catch{}try{let b=(await chrome.storage.local.get(Ot))?.[Ot]??null;return Ft(p,b)}catch{return!0}}function Gt(p,l){Ce(p).then(b=>{if(b)try{l()}catch(T){console.error(`[featureGate:${p}] gagal jalan:`,T)}}).catch(b=>console.error(`[featureGate:${p}] gagal baca config:`,b))}var Ut="ext-free-text-noop",Vt='input:not([type="checkbox"]):not([type="radio"]):not([type="button"]):not([type="submit"]),textarea,select{text-transform:none!important}';function Bt(p){try{let l=p.toUpper;if(typeof l=="function"&&l[Ut]===!0)return!0;let b=function(T){return T?.value??""};b[Ut]=!0;try{Object.defineProperty(p,"toUpper",{value:b,writable:!0,configurable:!0})}catch{p.toUpper=b}return!0}catch{return!1}}var mt="ext-pa-typo",Xt=[{key:"kop",label:"Kop Surat"},{key:"pasien",label:"Data Pasien"},{key:"judul",label:"Judul Bagian Isi"},{key:"isi",label:"Isi (termasuk ICD-O, Saran & Catatan)"},{key:"kesimpulan",label:"Kesimpulan"},{key:"ttd",label:"TTD"}],N={kop:{fs:16,lh:1.2},pasien:{fs:4,lh:1},judul:{fs:6,lh:1.2},isi:{fs:5,lh:1.25},kesimpulan:{fs:5,lh:1.25},icdo:{fs:6,lh:1.2},catatan:{fs:5,lh:1.25},ttd:{fs:6,lh:1.2}},Wt=4,Yt=24,Re=.5,je=2.5;function Kt(p,l,b,T){let R=typeof p=="number"?p:Number(p);return Number.isFinite(R)?Math.min(T,Math.max(b,R)):l}function D(p,l){let b=p??{};return{fs:Kt(b.fs,l.fs,Wt,Yt),lh:Kt(b.lh,l.lh,Re,je)}}function it(p){let l=p??{};return{kop:D(l.kop,N.kop),pasien:D(l.pasien,N.pasien),judul:D(l.judul,N.judul),isi:D(l.isi,N.isi),kesimpulan:D(l.kesimpulan,N.kesimpulan),icdo:D(l.icdo,N.icdo),catatan:D(l.catatan,N.catatan),ttd:D(l.ttd,N.ttd)}}function ut(){return it(null)}function gt(p){try{if(!p)return ut();let l=p.getItem(mt);return l?it(JSON.parse(l)):ut()}catch{return ut()}}function Jt(p,l){try{return p?(p.setItem(mt,JSON.stringify(it(l))),!0):!1}catch{return!1}}function Qt(p){try{p?.removeItem(mt)}catch{}}function ft(p){let l=it(p),b=T=>Math.min(Yt,Math.max(Wt,T));return{...l,alamatFs:b(l.kop.fs-8.5),judulLapFs:b(l.kop.fs-4)}}var L=p=>String(Math.round(p*100)/100);function He(p){let l=ft(p);return{"--pa-kop-fs":`${L(l.kop.fs)}pt`,"--pa-kop-lh":L(l.kop.lh),"--pa-alamat-fs":`${L(l.alamatFs)}pt`,"--pa-judul-lap-fs":`${L(l.judulLapFs)}pt`,"--pa-pasien-fs":`${L(l.pasien.fs)}pt`,"--pa-pasien-lh":L(l.pasien.lh),"--pa-judul-fs":`${L(l.judul.fs)}pt`,"--pa-judul-lh":L(l.judul.lh),"--pa-isi-fs":`${L(l.isi.fs)}pt`,"--pa-isi-lh":L(l.isi.lh),"--pa-kesimpulan-fs":`${L(l.kesimpulan.fs)}pt`,"--pa-kesimpulan-lh":L(l.kesimpulan.lh),"--pa-icdo-fs":`${L(l.icdo.fs)}pt`,"--pa-icdo-lh":L(l.icdo.lh),"--pa-catatan-fs":`${L(l.catatan.fs)}pt`,"--pa-catatan-lh":L(l.catatan.lh),"--pa-ttd-fs":`${L(l.ttd.fs)}pt`,"--pa-ttd-lh":L(l.ttd.lh)}}function Zt(p,l){if(p)try{for(let[b,T]of Object.entries(He(l)))p.setProperty(b,T)}catch{}}var Me=/^(---|--|\(?[IVXLC]+[.)]|\d+[.)]|[a-z][.)]|[-•–—*])\s+/i;function P(p){let l=p.match(/^( +)/)?.[1].length??0,b=Math.floor(l/2);return{indentLevel:b,trimmed:p.slice(b*2)}}function te(p){if(p.length<2)return!1;let l=p[0].trimStart(),b=p[1].trimStart(),T=/^I\.\s/.test(b);return!/^[IVXLC]+\.\s/.test(l)&&(!/:\s*$/.test(l)||!T)&&p.slice(1).some(R=>/^II\.\s/.test(R.trimStart()))}function V(p){let l=p??"",b=l.match(Me);if(!b)return null;let T=l.slice(b[0].length).trim();return T===""?null:[b[1],T]}var Pe={amp:"&",lt:"<",gt:">",quot:'"',apos:"'",nbsp:" ",plusmn:"\xB1",pm:"\xB1",equals:"=",ge:"\u2265",geq:"\u2265",le:"\u2264",leq:"\u2264",ne:"\u2260",neq:"\u2260",times:"\xD7",divide:"\xF7",deg:"\xB0",micro:"\xB5",hellip:"\u2026",ndash:"\u2013",mdash:"\u2014",bull:"\u2022",middot:"\xB7",ldquo:"\u201C",rdquo:"\u201D",lsquo:"\u2018",rsquo:"\u2019",laquo:"\xAB",raquo:"\xBB",trade:"\u2122",reg:"\xAE",copy:"\xA9"},_e=/&(#x[0-9a-f]+|#\d+|[a-z][a-z0-9]*);/gi;function ee(p){if(!Number.isFinite(p)||p<32||p>1114111)return" ";try{return String.fromCodePoint(p)}catch{return" "}}function at(p){return String(p??"").replace(_e,(l,b)=>{if(b[0]==="#"){let T=/^#x([0-9a-f]+)$/i.exec(b);return ee(T?parseInt(T[1],16):parseInt(b.slice(1),10))}return Pe[b.toLowerCase()]??l})}function z(p){return p.replace(/\*\*\*(.+?)\*\*\*/g,"<strong><em>$1</em></strong>").replace(/\*\*(.+?)\*\*/g,"<strong>$1</strong>").replace(/(?<!\*)\*(?!\s)([^*\n]+?)(?<!\s)\*(?!\*)/g,"<strong>$1</strong>").replace(/__(.+?)__/g,"<u>$1</u>").replace(/(?<!_)_(?!\s)([^_\n]+?)(?<!\s)_(?!_)/g,"<em>$1</em>").replace(/\*\*/g,"").replace(/__/g,"")}Gt("paLabPrint",function(){"use strict";function p(){try{Bt(window)}catch{}try{if(document.head&&!document.getElementById("ext-free-text-style")){let j=document.createElement("style");j.id="ext-free-text-style",j.textContent=Vt,document.head.appendChild(j)}}catch{}}if(p(),document.readyState==="loading"&&document.addEventListener("DOMContentLoaded",p),window.setInterval(p,3e3),!window.location.pathname.includes("/laboratorium/print/"))return;async function b(){let j="ext-pa-print-proc";if(document.documentElement.getAttribute(j))return;document.documentElement.setAttribute(j,"1");let Y=()=>{try{return window.localStorage??null}catch{return null}},_=gt(Y()),rt=()=>{try{Zt(document.documentElement.style,_)}catch{}};rt();let M=t=>B(t?.textContent||"");function ht(t){return t.replace(/<[^>]+>/g," ")}function bt(t){return t.replace(/\b(?:KH\.?|H\.)\s*(?=ABDUL\s+MANAP)/gi,"H. ")}function B(t){let i=bt(t).replace(/\b(?:Notice|Warning|Fatal error|Parse error|Deprecated)\s*:[\s\S]*?\.php\s*on\s*line\s*\d+/gi," ").replace(/\b(?:Notice|Warning)\s*:\s*Undefined\s+(?:index|variable)\s*:.*$/gi," ");return at(at(i)).replace(/\s+/g," ").trim()}let kt=["makroskopik","mikroskopik","kesimpulan","catatan","saran"],xt=["catatan","saran"];function ne(t){let i=t;for(let r=0;r<2;r++)i=i.replace(/&lt;(\/?(?:p|div|br|ol|ul|li|b|strong|i|em|u|span|blockquote|font)\b[^&]*?)&gt;/gi,"<$1>");return i}function ie(t){let i=Array.from(t.children).filter(n=>["P","DIV"].includes(n.tagName)),r=null;for(let n of i){if(n.closest("li")){r=null;continue}let a=(n.textContent||"").replace(/\u00a0/g," ").trimStart().match(/^([IVXLC]+)\.\s+/);if(!(a!==null&&(a[1]==="I"||r!==null))){r=null;continue}let o=document.createTreeWalker(n,NodeFilter.SHOW_TEXT);for(;o.nextNode();){let s=o.currentNode;if((s.nodeValue||"").trim()){s.nodeValue=(s.nodeValue||"").replace(/^\s*[IVXLC]+\.\s+/,"");break}}r||(r=document.createElement("ol"),r.className="rich-roman",n.before(r));let m=document.createElement("li");m.innerHTML=n.innerHTML.trim(),r.appendChild(m),n.remove()}}function ot(t){let i=ne(bt(t)).replace(/\b(?:Notice|Warning|Fatal error|Parse error|Deprecated)\s*:[\s\S]*?\.php\s*on\s*line\s*\d+/gi,"").replace(/\b(?:Notice|Warning)\s*:\s*Undefined\s+(?:index|variable)\s*:[^<\n]*/gi,"").replace(/\r\n?/g,`
`);i=i.replace(/\n{2,}/g,n=>"<br>"+'<span class="rich-blank-line">&nbsp;</span>'.repeat(n.length-1)).replace(/(<\/(?:p|div|li|ol|ul|blockquote)>|<(?:ol|ul)>)\n/gi,"$1").replace(/\n(<(?:p|div|li|ol|ul|blockquote)\b|<\/(?:ol|ul)>)/gi,"$1").replace(/\n/g,"<br>");let r=document.createElement("div");return r.innerHTML=i,r.querySelectorAll("[style]").forEach(n=>{n.style.removeProperty("font-family"),n.style.removeProperty("font-size"),n.style.removeProperty("line-height"),n.getAttribute("style")?.trim()||n.removeAttribute("style")}),r.querySelectorAll("font").forEach(n=>{n.removeAttribute("face"),n.removeAttribute("size")}),r.querySelectorAll("p, div, li").forEach(n=>{if(n.classList.contains("rich-blank-line"))return;if(n.tagName!=="LI"&&!n.closest("li")){let a=(n.textContent||"").replace(/\u00a0/g,"").trim(),c=n.querySelector("img, table, hr");if(!a&&!c){let o=document.createElement("div");o.className="rich-blank-line",o.innerHTML="&nbsp;",n.replaceWith(o);return}}let e=0;for(;n.lastChild;){let a=n.lastChild;if(a.nodeType===Node.TEXT_NODE&&!(a.nodeValue||"").trim()){a.remove();continue}if(a.nodeName==="BR"){e++,a.remove();continue}break}for(let a=0;a<e;a++){let c=document.createElement("div");c.className="rich-blank-line",c.innerHTML="&nbsp;",n.after(c)}}),ie(r),r.innerHTML.replace(/(?:<br\s*\/?>\s*){2,}/gi,n=>{let e=(n.match(/<br/gi)||[]).length;return"<br>"+'<span class="rich-blank-line">&nbsp;</span>'.repeat(e-1)}).trim()}function yt(t,i){let r=document.createTreeWalker(t,NodeFilter.SHOW_TEXT),n=null;for(;r.nextNode();){let e=r.currentNode;if((e.nodeValue||"").trim()){n=e;break}}if(!(!n||!n.nodeValue)){if(n.nodeValue=n.nodeValue.replace(i,""),!n.nodeValue.trim()){let e=n.parentElement;n.remove(),e&&e!==t&&!(e.textContent||"").trim()&&!e.querySelector("img")&&e.remove()}if(t instanceof Element)for(;t.firstChild?.nodeName==="BR";)t.firstChild.remove()}}function vt(t,i){let r=document.createElement("div");r.innerHTML=t;let n=w(i),e={[n]:document.createElement("div")},a=n;Array.from(r.childNodes).forEach(o=>{let m=(o.textContent||"").trim(),s=m.replace(/^\*+/,"").replace(/\*+$/,"").trim();if(/^catatan\s*:/i.test(s)){a="catatan",e[a]??(e[a]=document.createElement("div"));let d=o.cloneNode(!0);yt(d,/^\s*\*?catatan\s*:\*?\s*/i),((d.textContent||"").trim()||d instanceof Element&&d.querySelector("img, br"))&&e[a].appendChild(d);return}if(/^saran\s*:/i.test(s)){a="saran",e[a]??(e[a]=document.createElement("div"));let d=o.cloneNode(!0);yt(d,/^\s*\*?saran\s*:\*?\s*/i),((d.textContent||"").trim()||d instanceof Element&&d.querySelector("img, br"))&&e[a].appendChild(d);return}if(/^icd[\s-]*[o0]\b\s*:/i.test(m)){a="icdo";return}a!=="icdo"&&e[a].appendChild(o.cloneNode(!0))});let c={};for(let[o,m]of Object.entries(e))c[o]=ot(m.innerHTML);return c}function g(t){return String(t??"").replace(/[&<>"']/g,i=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[i])}let wt=document.querySelector("#logo img")?.getAttribute("src")||"/assets/images/logo/Kota Jambi.png",J=Array.from(document.querySelectorAll("h1.kop-atas")).map(t=>M(t)).filter(Boolean);for(;J.length<3;)J.push("");let K=[],Tt=document.querySelector("#head-cetak-logo center, #head-cetak-logo");if(Tt){let t=document.createElement("div");t.innerHTML=Tt.innerHTML,t.querySelectorAll("h1").forEach(i=>i.remove()),K=(t.innerHTML||"").split(/<br\s*\/?>/gi).map(i=>t.textContent&&i.replace(/<[^>]+>/g,"").trim()).map(i=>String(i||"").trim()).filter(Boolean)}let Q=K.join(" "),St=t=>{let i=Q.match(new RegExp(t+"\\s*:([\\d\\s().+-]+)","i"));return i?i[1].trim():""},Et=St("telp"),Lt=St("fax"),Z=(Q.match(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/)||[""])[0],tt=(Q.match(/https?:\/\/[^\s;,]+/)||[""])[0],$=Q.replace(/telp\s*:[\d\s().+-]+/gi,"").replace(/fax\s*:[\d\s().+-]+/gi,"").replace(/website\s*:?/gi,"").replace(/email\s*:?/gi,"");Z&&($=$.split(Z).join("")),tt&&($=$.split(tt).join("")),$=$.split(/[;]+/).map(t=>t.replace(/\s+/g," ").trim()).filter(Boolean).join(", ").replace(/,\s*,+/g,",").replace(/^[,;\s]+|[,;\s]+$/g,"");let ae=["Alamat: "+$,Et?"Telp: "+Et:"",Lt?"Fax: "+Lt:""].filter(Boolean).join(", "),re=[Z?"Email: "+Z:"",tt?"Website: "+tt:""].filter(Boolean).join(", ");K=[ae,re].filter(Boolean);let st=M(document.querySelector(".head-cetak-instansi"))||"LAPORAN HASIL PEMERIKSAAN",et=[];document.querySelectorAll(".table-outer tr").forEach(t=>{let i=t.querySelectorAll("td");if(i.length>=6){let r=M(i[0]),n=M(i[2]),e=M(i[3]),a=M(i[5]);r&&et.push([r,n]),e&&et.push([e,a])}});let F=["makroskopik","mikroskopik","kesimpulan","icdo","catatan","saran"],w=t=>t.toLowerCase().replace(/0/g,"o").replace(/[^a-z]/g,""),H=[];document.querySelectorAll(".contentlab td").forEach(t=>{let i="",r=!1,n=t.querySelector(".section-title");if(n)i=M(n),r=!0;else{let f=u=>u.split(":")[0].trim();for(let u of Array.from(t.children).slice(0,3)){let x=M(u);if(x&&x.length<=24&&F.includes(w(f(x)))){i=f(x);break}}if(!i){let u=(t.textContent||"").split(`
`).map(x=>x.trim()).find(Boolean)||"";u&&F.includes(w(f(u)))&&(i=f(u))}if(!i)return}let e=document.createElement("div");e.innerHTML=t.innerHTML,e.querySelector(".section-title")?.remove();let a=e.innerHTML.replace(/\r\n?/g,`
`).replace(/<(?:p|div)[^>]*>\s*(?:<br\s*\/?>|&nbsp;|&#160;|\s)*<\/(?:p|div)>/gi,"\u2028").replace(/<\/(?:p|div|li|h[1-6]|tr|blockquote)\s*>/gi,`
`).replace(/<(?:p|div|li|h[1-6]|tr|blockquote)[^>]*>/gi,"").replace(/<br\s*\/?>[ \t]*\n?/gi,`
`).replace(/\n(?:[ \t]*\n)+/g,"\u2028").split("\u2028").map(f=>f.split(/\n/).map(u=>{let x=u.replace(/<(b|strong)\b[^>]*>/gi,"*").replace(/<\/(b|strong)>/gi,"*").replace(/<(i|em)\b[^>]*>/gi,"_").replace(/<\/(i|em)>/gi,"_").replace(/<u\b[^>]*>/gi,"__").replace(/<\/u>/gi,"__").replace(/&nbsp;/gi," ").replace(/&#160;/gi," ").replace(/<[^>]+>/g," "),y=x.match(/^( +)/)?.[1].length??0,h=Math.floor(y/2),k=B(x.trimStart());return k=k.replace(/\*\*(.+?)\*\*/g,"\0S$1\0S").replace(/(?<!\*)\*(?!\s)([^*\n]+?)(?<!\s)\*(?!\*)/g,"\0B$1\0B").replace(/\*/g,"").replace(/\u0000B/g,"*").replace(/\u0000S/g,"**").replace(/__(.+?)__/g,"\0U$1\0U").replace(/_([^_\n]+?)_/g,"\0I$1\0I").replace(/_/g,"").replace(/\u0000U/g,"__").replace(/\u0000I/g,"_"),k?h>0?"  ".repeat(h)+k:k:""}).filter(Boolean)).filter(f=>f.length),c=[],o=[];a.forEach((f,u)=>{f.forEach((x,y)=>{u>0&&y===0&&c.length&&o.push(c.length),c.push(x)})});let m=c;if(!r&&m.length&&w(m[0])===w(i)){m.shift();for(let f=0;f<o.length;f++)o[f]-=1;for(;o.length&&o[0]<=0;)o.shift()}te(m)&&(m[0]="I. "+m[0]);let s=w(i),d,v={},I=["catatan","saran"];if(kt.includes(s)){let f=vt(e.innerHTML,i),u=f[s]??"",x=y=>/<(?:b|strong|i|em|u|ol|ul|li|blockquote|h[1-6])\b/i.test(y)||/\bstyle\s*=\s*["'][^"']*(?:font-weight|font-style|text-decoration|margin-left|padding-left)/i.test(y);if(I.includes(s)&&u&&x(u)){let y=u;if(!r){let h=document.createElement("div");h.innerHTML=y;let k=h.firstElementChild;k&&w(k.textContent||"")===s&&(k.remove(),y=h.innerHTML.trim())}d=y}for(let[y,h]of Object.entries(f))y!==s&&h&&x(h)&&(v[y]=h)}i&&H.push({title:i,items:m,para:o,rawHtml:d,...Object.keys(v).length>0?{_extraRich:v}:{}})});let oe=/^\*?catatan\s*:?\*?/i,se=/^\*?saran\s*:?\*?/i,le=/^\*{0,2}\s*icd[\s-]*[o0]\b\s*\*{0,2}\s*:?/i,lt=[];for(let t of H){let i=t._extraRich||{},r=o=>i[w(o)]||void 0,n=[{title:t.title,items:[],para:[],rawHtml:r(t.title)??t.rawHtml}],e=n[0],a=!1,c=(o,m)=>{e={title:o,items:[],para:[],bare:m};let s=r(o);s&&(e.rawHtml=s),n.push(e),a=!0};if(t.items.forEach((o,m)=>{let s=o.trimStart(),d=s.match(oe),v=d?null:s.match(se),I=d||v?null:s.match(le);if(d){w(e.title)!=="catatan"&&c("Catatan");let f=s.slice(d[0].length).trim();f&&(t.para.includes(m)&&e.para.push(e.items.length),e.items.push(f));return}if(v){w(e.title)!=="saran"&&c("Saran");let f=s.slice(v[0].length).trim();f&&(t.para.includes(m)&&e.para.push(e.items.length),e.items.push(f));return}if(I){w(e.title)!=="icdo"&&c("ICD-0",!0);let f=s.slice(I[0].length).trim();t.para.includes(m)&&e.para.push(e.items.length),e.items.push(f?"ICD-O : "+f:"ICD-O");return}t.para.includes(m)&&e.para.push(e.items.length),e.items.push(o)}),a)for(let o of n)o.items.length&&lt.push(o);else lt.push(n[0])}H.length=0,H.push(...lt),H.forEach((t,i)=>t._i=i),H.sort((t,i)=>{let r=t._i??0,n=i._i??0,e=F.indexOf(w(t.title)),a=F.indexOf(w(i.title)),c=e===-1?F.length:e,o=a===-1?F.length:a;return c!==o?c-o:r-n});function ce(t){let i="";t instanceof HTMLSelectElement?i=((t.selectedIndex>=0?t.options[t.selectedIndex]:void 0)?.textContent||t.value||"").trim():(t instanceof HTMLInputElement||t instanceof HTMLTextAreaElement)&&(i=(t.value||"").trim());let r=(t.getAttribute("name")||"")+" "+(t.getAttribute("id")||""),n=t.getAttribute("placeholder")||"",e=t.closest("tr, .form-group, .form-row, div")?.textContent||"";return{val:i,ctx:(r+" "+n+" "+e).slice(0,300)}}function pe(t,i,r){let n=i.toLowerCase().split(/[^a-z0-9]+/).filter(o=>o.length>=4&&!/^(dokter|pengirim|rumah|sakit|klinik|tanpa|kelas|rsud|rs|sp|dr|dalam|luar)$/.test(o));if(!n.length)return"";let e=n.sort((o,m)=>m.length-o.length)[0],a="",c=-1;return t.querySelectorAll("input, textarea, select").forEach(o=>{let{val:m,ctx:s}=ce(o);if(!m||m===i||!m.toLowerCase().includes(e))return;let d=r.test(s)?2:0;d>c&&(c=d,a=m)}),a}function de(t,i){return(t.querySelector(i)?.value||"").trim()}function ue(t,i){let r=w(i),n=r==="makroskopik"?/makroskopi[ks]/i:r==="mikroskopik"?/mikroskopi[ks]/i:r==="kesimpulan"?/kesimpulan/i:null;if(!n)return"";let e=Array.from(t.querySelectorAll('textarea, [contenteditable="true"]')).find(o=>n.test((o.getAttribute("name")||"")+" "+(o.getAttribute("id")||"")))||null;if(!e)for(let o of Array.from(t.querySelectorAll("th, td"))){let m=(o.textContent||"").trim();if(!(m.length>24||!n.test(m))&&(e=o.querySelector('textarea, [contenteditable="true"]')||o.nextElementSibling?.querySelector('textarea, [contenteditable="true"]')||null,e))break}if(!e)return"";let a=e instanceof HTMLTextAreaElement?e.value:e.innerHTML||"";return at(a).replace(/<\/(?:p|div|li|h[1-6])\s*>/gi,`
`).replace(/<br\s*\/?>/gi,`
`).replace(/&nbsp;|&#160;/gi," ").replace(/<[^>]+>/g," ").split(/\r?\n/).map(o=>B(o)).find(Boolean)||""}function me(t,i){let r=w(i),n=r==="makroskopik"?/makroskopi[ks]/i:r==="mikroskopik"?/mikroskopi[ks]/i:r==="kesimpulan"?/kesimpulan/i:r==="catatan"?/catatan/i:r==="saran"?/saran/i:null;if(!n)return"";let e=Array.from(t.querySelectorAll("textarea")).find(c=>n.test((c.getAttribute("name")||"")+" "+(c.getAttribute("id")||"")));if(!e)for(let c of Array.from(t.querySelectorAll("th, td"))){let o=(c.textContent||"").trim();if(!(o.length>24||!n.test(o))){if(e=c.querySelector("textarea")||c.nextElementSibling?.querySelector("textarea")||void 0,!e&&c.parentElement){let m=Array.from(c.parentElement.children).indexOf(c);e=c.parentElement.nextElementSibling?.children[m]?.querySelector("textarea")||void 0}if(e)break}}let a=e?e.value:"";return a.trim()?a:""}async function ge(t,i){let r=new URLSearchParams(window.location.search).get("id");if(!r)return;let n=d=>/ket\w*\s*klinis/i.test(d),e=d=>/^dokter/i.test(d)||/^rs\b/i.test(d),a=t.map(([d,v],I)=>({label:d,value:v,idx:I})).filter(d=>e(d.label)?!!d.value:n(d.label)),c=i.filter(d=>d.items.length>0&&["makroskopik","mikroskopik","kesimpulan"].includes(w(d.title))&&!/^[IVXLC]+\.\s/.test(d.items[0].trimStart())),o=i.filter(d=>kt.includes(w(d.title)));if(!a.length&&!c.length&&!o.length)return;let m=new AbortController,s=window.setTimeout(()=>m.abort(),6e3);try{let d=new URL("/laboratorium/input-hasil/input-hasil-pa?id_lab="+encodeURIComponent(r),window.location.href),v=await fetch(d.toString(),{credentials:"same-origin",signal:m.signal});if(!v.ok){window.console.info("[paPrint] override: fetch input status "+v.status);return}let I=await v.text(),f=new DOMParser().parseFromString(I,"text/html");window.console.info('[paPrint] override: input title="'+(f.title||"").slice(0,60)+'" len='+I.length+" fields="+f.querySelectorAll("input, textarea, select").length);for(let u of o){let x=w(u.title),y=me(f,u.title);if(!y.trim())continue;let h=vt(y,u.title),k=h[x]??y;xt.includes(x)&&(u.rawHtml=ot(k));for(let[S,A]of Object.entries(h)){if(S===x||!A.trim())continue;let E=i.find(O=>w(O.title)===S);E&&xt.includes(S)&&(E.rawHtml=ot(A))}}for(let u of c){let y=ue(f,u.title).match(/^([IVXLC]+\.)\s+(.+)$/i);if(!y)continue;let h=P(u.items[0]),k=h.trimmed.trimStart(),S=E=>E.replace(/\*\*|__|\*/g,"").trim().toLowerCase(),A=S(y[2]).slice(0,24);A&&S(k).startsWith(A)&&(u.items[0]="  ".repeat(h.indentLevel)+y[1].toUpperCase()+" "+k)}for(let u of a){if(n(u.label)){let k=de(f,'#keterangan_klinis, textarea[name="keterangan_klinis"], input[name="keterangan_klinis"]'),S=B(ht(k));window.console.info("[paPrint] override: "+u.label+' cetak="'+u.value+'" input="'+S+'"'),S&&S!==u.value&&(t[u.idx][1]=S);continue}let x=/^dokter/i.test(u.label)?/dokter|pengirim|luar|dalam|rujuk/i:/rs\b|rumah\s*sakit|faskes|asal/i,y=pe(f,u.value,x),h=B(ht(y||""));window.console.info("[paPrint] override: "+u.label+' cetak="'+u.value+'" input="'+h+'"'),h&&h!==u.value&&(t[u.idx][1]=h)}}catch{window.console.info("[paPrint] override: fetch gagal, pakai nilai server")}finally{window.clearTimeout(s)}}await ge(et,H).catch(()=>{});let fe=t=>{if(!t.rawHtml)return;let i=(t.items[0]||"").trimStart().match(/^([IVXLC]+\.)\s+(.+)$/i);if(!i)return;let r=document.createElement("div");r.innerHTML=t.rawHtml;let n=document.createTreeWalker(r,NodeFilter.SHOW_TEXT),e=n.nextNode();for(;e;){let a=e.nodeValue||"";if(a.trim()){if(e.parentElement?.closest("li, ol, ul")||/^\s*[IVXLC]+\.\s+/.test(a))return;let c=a.search(/\S/);e.nodeValue=a.slice(0,c)+i[1]+" "+a.slice(c),t.rawHtml=r.innerHTML.trim();return}e=n.nextNode()}};for(let t of H)fe(t);let G=Array.from(document.querySelectorAll(".contentlab ~ div table td")).map(t=>M(t)).filter(Boolean),At=G[0]||"",It=G[1]||"",nt=document.querySelector(".contentlab ~ div table img")?.getAttribute("src")||"",Ct=G.find(t=>/^\(.*\)$/.test(t))||G[2]||"",Rt=G.find(t=>/^nip\.?/i.test(t))||G[3]||"",jt=document.querySelector('a.tombol[href*="export"]')?.getAttribute("href")||window.location.href+"&export=word",he=Array.from(document.body.querySelectorAll("script")),be=t=>t.toLowerCase().split(/\s+/).map(i=>i&&i.charAt(0).toUpperCase()+i.slice(1)).join(" "),X=et.map(([t,i])=>{if(/^(cara|care)\s+peroleh(an)?$/i.test(t.trim()))return["Cara Perolehan",i];if(!/^ruang/i.test(t))return[t,i];let r=i.replace(/^poli\s+.+?-\s*(?=klinik)/i,"").trim()||i,e=r.replace(/^(\S+)\s+-\s*(?=\1\b)/i,"").trim()||r,a=e.split(/\s+-\s*/);if(a.length>=3&&/rawat\s+inap/i.test(a[1])){let c=be(a[1].trim()),o=a.slice(2).join(" - ").trim(),m=o?c+" - "+o:c;if(m)return[t,m]}return[t,e]}),ke=X.map(([t,i])=>'<div class="info-item"><div class="info-label">'+g(t)+'</div><div class="info-colon">:</div><div class="info-value">'+g(i)+"</div></div>").join(""),ct=t=>/^icd-?o\s*:/i.test(t)?"<strong>"+z(g(t))+"</strong>":z(g(t)),xe=t=>/^\*?catatan\b/i.test(t.trim()),pt=t=>/^saran/i.test(t.trim()),Ht=t=>xe(t)||pt(t),ye=t=>pt(t)?"Saran:":"Catatan:",Mt=t=>t.trimStart().replace(/^(catatan|saran)\s*:?\s*/i,"").trim(),Pt=t=>{let i=Mt(t),r=P(i),n=r.trimmed,e=V(n);if(e){let c=e[0]==="---"?2:e[0]==="--"?1:r.indentLevel;return{marker:e[0],text:e[1],indent:c}}let a=n.match(/^([-•–—*]+)\s+(.+)$/);if(a){let c=a[1]==="---"?2:a[1]==="--"?1:r.indentLevel;return{marker:a[1],text:a[2].trim(),indent:c}}return{marker:"",text:n.trim(),indent:r.indentLevel}},ve=X.find(([t])=>/^no\.?pa/i.test(t))?.[1].replace(/[^a-zA-Z0-9]+/g,"-")||"tanpa-no";function _t(t){if(/^data:/i.test(t))return Promise.resolve(t);let i=new URL(t,window.location.href).href;return fetch(i,{signal:AbortSignal.timeout(8e3),credentials:"same-origin"}).then(r=>{if(!r.ok)throw new Error("img "+r.status);return r.blob()}).then(r=>new Promise((n,e)=>{let a=new FileReader;a.onload=()=>n(String(a.result)),a.onerror=()=>e(a.error),a.readAsDataURL(r)})).catch(()=>i)}async function we(){let t=ft(_),[i,r]=await Promise.all([_t(wt),nt?_t(nt):Promise.resolve("")]),n="";for(let s=0;s<X.length;s+=2){let d=X[s],v=X[s+1];n+="<tr><td>"+g(d[0])+"</td><td>:</td><td>"+g(d[1])+"</td>"+(v?"<td>"+g(v[0])+"</td><td>:</td><td>"+g(v[1])+"</td>":"<td></td><td></td><td></td>")+"</tr>"}let e="",a=s=>s.replace(/<(?:div|span)\b[^>]*class="[^"]*\brich-blank-line\b[^"]*"[^>]*>[\s\S]*?<\/(?:div|span)>/gi,"<br>&nbsp;<br>").replace(/<ol\b([^>]*?)class="([^"]*\brich-roman\b[^"]*)"([^>]*)>/gi,'<ol$1class="$2"$3 type="I" style="list-style-type:upper-roman;margin:0 0 6px 0;padding-left:22px;">');for(let s of H){if(Ht(s.title)){let h=s.items.length?s.items:["Tidak ada"],k=pt(s.title)?"SARAN":"CATATAN",S=h.map(A=>{let E=Pt(A),O=E.text||"Tidak ada",C=E.marker,q=C==="---"||C==="--"?C==="---"?2:1:E.indent,W=C==="---"||C==="--"?"-":C,U=q>0?` style="margin-left:${q*18}pt;"`:"",dt=C?W+" ":"";return"<div"+U+"><b>"+g(dt)+z(g(O))+"</b></div>"}).join("");e+='<p style="margin:12pt 0 0 0;font-size:'+t.judul.fs+"pt;line-height:"+t.judul.lh+';"><b><u>'+k+'</u></b></p><div style="margin:0 0 6pt 0;font-size:'+t.isi.fs+"pt;line-height:"+t.isi.lh+';font-weight:bold;text-align:justify;">'+S+"</div>";continue}if(s.bare){s.items.forEach((h,k)=>{e+='<p style="margin:'+(k===0?"12pt":"0")+" 0 6pt 0;font-size:"+t.isi.fs+"pt;line-height:"+t.isi.lh+';"><b>'+g(h.toUpperCase())+"</b></p>"});continue}let d=["makroskopik","mikroskopik","kesimpulan","icdo"].includes(w(s.title));e+='<p style="margin:12pt 0 0 0;font-size:'+t.judul.fs+"pt;line-height:"+t.judul.lh+';"><b>'+(d?"<u>":"")+g(s.title.toUpperCase())+(d?"</u>":"")+"</b></p>";let v=w(s.title)==="kesimpulan",f=w(s.title)==="icdo"||v,u=s.items.some(h=>/^[IVXLC]+\.\s+/i.test(P(h).trimmed)),x=v?t.kesimpulan.fs:t.isi.fs,y=v?t.kesimpulan.lh:t.isi.lh;if(s.rawHtml!==void 0){e+='<div style="margin:0 0 6pt 0;font-size:'+x+"pt;line-height:"+y+";text-align:justify;"+(f?"font-weight:bold;":"")+'">'+a(s.rawHtml)+"</div>";continue}s.items.forEach((h,k)=>{let S=P(h),A=S.trimmed,E=V(A),O=E?.[0]==="---",C=E?.[0]==="--",q=E!==null&&/^[-•–—*]$/.test(E[0]),W=u&&S.indentLevel===0&&q,U=O?u?3:2:C?u?2:1:W?1:S.indentLevel,dt=s.items.some(Ae=>{let Ie=P(Ae);return/^[\dIVXLCa-z]+[.)]\s+/i.test(Ie.trimmed)}),Dt=s.para.includes(k),zt=s.items.length===1&&U===0&&E!==null&&/^[-•–—*]$/.test(E[0])&&!dt,$t=zt?Mt(A).replace(/^[-•–—*]+\s*/,"").trim()||E[1]:A,Se=f?"<b>"+z(g($t))+"</b>":ct($t),Ee=!E&&/:\s*$/.test(A)&&k+1<s.items.length&&!!V(s.items[k+1])&&s.para.includes(k+1)||Dt&&!E,Le=E&&!zt?`margin-left:${18+U*18}pt;text-indent:-18pt;`:U>0&&!Ee?`margin-left:${U*18}pt;`:"";e+='<p style="margin:'+(Dt?"10pt":"0")+" 0 6pt 0;font-size:"+x+"pt;line-height:"+y+";text-align:justify;"+Le+'">'+Se+"</p>"})}let c='<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40"><head><meta charset="utf-8"><title>'+g(st)+'</title></head><body style="font-family:Arial,sans-serif;font-size:'+t.isi.fs+"pt;line-height:"+t.isi.lh+';"><table border="0" width="100%" cellspacing="0" cellpadding="4"><tr><td width="110" valign="middle"><img src="'+i+'" width="90"></td><td align="center">'+J.slice(0,3).map(s=>'<b style="font-size:'+t.kop.fs+'pt;">'+g(s)+"</b>").join("<br>")+'<br><span style="font-size:'+t.alamatFs+'pt;">'+K.map(s=>g(s)).join("<br>")+'</span></td></tr></table><hr><p align="center" style="font-size:'+t.judulLapFs+'pt;"><b><u>'+g(st.toUpperCase())+'</u></b></p><table border="0" cellspacing="0" cellpadding="2" style="font-size:'+t.pasien.fs+"pt;line-height:"+t.pasien.lh+';">'+n+"</table>"+e+'<table border="0" width="100%" cellspacing="0" cellpadding="0" style="font-size:'+t.ttd.fs+"pt;line-height:"+t.ttd.lh+';"><tr><td width="60%"></td><td align="center"><p style="margin:0 0 6pt 0;">'+g(At)+'</p><p style="margin:0 0 6pt 0;">'+g(It)+"</p>"+(r?'<p style="margin:0 0 6pt 0;"><img src="'+r+'" width="80" height="80"></p>':"")+'<p style="margin:0 0 6pt 0;"><b>'+g(Ct)+'</b></p><p style="margin:0 0 6pt 0;">'+g(Rt)+"</p></td></tr></table></body></html>",o=new Blob(["\uFEFF"+c],{type:"application/msword"}),m=document.createElement("a");m.href=URL.createObjectURL(o),m.download="Hasil-PA-"+ve+".doc",document.body.appendChild(m),m.click(),window.setTimeout(()=>{URL.revokeObjectURL(m.href),m.remove()},4e3)}let Te=H.map(t=>{if(Ht(t.title)){let s=ye(t.title).replace(/:$/,""),v=(t.items.length?t.items:["Tidak ada"]).map((I,f)=>{let u=t.para.includes(f)?" item-para":"",x=Pt(I),y=x.text||"Tidak ada",h=x.marker,k=h==="---"||h==="--"?h==="---"?2:1:x.indent,S=h==="---"||h==="--"?"-":h,A=k>0?` style="margin-left:${k*2.8}ch;"`:"";return'<div class="catatan-item'+(h?" has-marker":"")+u+'"'+A+">"+(h?'<span class="catatan-dash"><strong>'+g(S)+"</strong></span>":"")+"<span><strong>"+z(g(y))+"</strong></span></div>"}).join("");return'<div class="section-catatan"><span class="catatan-label">'+g(s.toUpperCase())+':</span><div class="catatan-list">'+v+"</div></div>"}let i=w(t.title)==="kesimpulan",r=w(t.title)==="icdo",n=r||i,e=t.items.some(s=>/^[IVXLC]+\.\s+/i.test(P(s).trimmed)),a;if(t.rawHtml!==void 0&&!t.bare?a='<div class="section-isi rich-html'+(i?" section-kesimpulan":"")+'">'+t.rawHtml+"</div>":a='<div class="'+(t.bare?"section-isi section-isi-bare":"section-isi")+(i?" section-kesimpulan":"")+(r&&!t.bare?" section-icdo":"")+'">'+t.items.map((s,d)=>{let v=t.para.includes(d)?" item-para":"",I=P(s),f=I.trimmed,u=V(f),x=u?.[0]==="---",y=u?.[0]==="--",h=u!==null&&/^[-•–—*]$/.test(u[0]),k=e&&I.indentLevel===0&&h,S=t.bare||r?0:x?e?3:2:y?e?2:1:k?1:I.indentLevel,A=S>0?` style="margin-left:${S*2.8}ch;"`:"",E=!u&&/:\s*$/.test(f)&&d+1<t.items.length&&!!V(t.items[d+1])&&t.para.includes(d+1)||!!v&&!u,O=t.items.some(q=>{let W=P(q);return/^[\dIVXLCa-z]+[.)]\s+/i.test(W.trimmed)}),C=t.items.length===1&&S===0&&/^[-•–—*]$/.test(u?.[0]||"")&&!O;if(u&&!C){let q=n?"<strong>"+z(g(u[1]))+"</strong>":ct(u[1]);return'<div class="item-list has-marker'+(k?" sub-dash":"")+v+'"'+A+'><span class="item-marker">'+(n?"<strong>"+g(u[0])+"</strong>":g(u[0]))+"</span><span>"+q+"</span></div>"}return'<div class="item-list'+v+(E?" item-intro item-flush":"")+'"'+A+">"+(n?"<strong>"+z(g(f))+"</strong>":ct(f))+"</div>"}).join("")+"</div>",t.bare)return a;let c=w(t.title),o=["makroskopik","mikroskopik","kesimpulan","icdo"].includes(c)?" u":"",m=c==="icdo"?" i":"";return'<div class="section-judul'+o+m+'">'+g(t.title)+"</div>"+a}).join("");document.body.innerHTML='<a href="'+g(jt)+'" class="btn-back" id="btn-word">Export Word</a><span id="SCETAK"><button onclick="cetak()" class="btn-print">Cetak Dokumen</button></span><button type="button" class="no-print" id="btn-typo" title="Atur font & spasi cetakan">\u2699\uFE0F Gaya</button><div class="t-typo no-print" id="ext-pa-typo" hidden></div><div class="page-a4"><div class="head-cetak"><div id="logo"><img src="'+g(wt)+'" alt="Logo"></div><div class="kop-text">'+J.slice(0,3).map(t=>'<h1 class="kop-atas">'+g(t)+"</h1>").join("")+'<div class="kop-alamat">'+K.map(t=>g(t)).join("<br>")+'</div></div></div><hr class="kop-hr"><div class="head-cetak-instansi">'+g(st)+'</div><div class="patient-info-container">'+ke+'</div><div class="hasil-pa">'+Te+'</div><div class="ttd-container clearfix"><div class="ttd-box"><p>'+g(At)+"</p><p>"+g(It)+"</p>"+(nt?'<img src="'+g(nt)+'" alt="QR Code TTD">':"")+'<p style="font-weight: bold; margin-bottom: 0;">'+g(Ct)+'</p><p style="margin-top: 2px;">'+g(Rt)+"</p></div></div></div>",he.forEach(t=>document.body.appendChild(t)),document.querySelector("#btn-word")?.addEventListener("click",t=>{t.preventDefault(),we().catch(()=>{window.location.href=jt})});let qt=()=>{let t=document.getElementById("ext-pa-typo");if(!t)return;let i=(n,e,a,c,o,m,s,d)=>"<label>"+g(a)+'<input type="range" data-g="'+g(n)+'" data-f="'+e+'" min="'+c+'" max="'+o+'" step="'+m+'" value="'+s+'"><output data-o="'+g(n+"-"+e)+'">'+g(String(s)+d)+"</output></label>";t.innerHTML="<h4>Gaya Cetakan PA</h4>"+Xt.map(n=>'<div class="t-typo-group"><strong>'+g(n.label)+'</strong><div class="t-typo-row">'+i(n.key,"fs","Font (pt)",4,20,.5,_[n.key].fs,"pt")+i(n.key,"lh","Spasi baris",.5,2.5,.05,_[n.key].lh,"")+"</div></div>").join("")+'<div class="t-typo-actions"><button type="button" data-act="save" class="primary">Simpan</button><button type="button" data-act="reset">Reset</button></div><div class="t-typo-note" data-note></div>',t.querySelectorAll('input[type="range"]').forEach(n=>{let e=n;e.addEventListener("input",()=>{let a=e.dataset.g,c=e.dataset.f;if(!a||!c||!_[a])return;_[a][c]=Number(e.value),rt();let o=t.querySelector(`output[data-o="${a}-${c}"]`);o&&(o.textContent=e.value+(c==="fs"?"pt":""))})});let r=t.querySelector("[data-note]");t.querySelector('[data-act="save"]')?.addEventListener("click",()=>{let n=Jt(Y(),_);r&&(r.textContent=n?"Tersimpan \u2713":"Gagal menyimpan")}),t.querySelector('[data-act="reset"]')?.addEventListener("click",()=>{if(Qt(Y()),_=gt(Y()),rt(),qt(),r){let n=t.querySelector("[data-note]");n&&(n.textContent="Kembali ke default \u2713")}})};document.querySelector("#btn-typo")?.addEventListener("click",()=>{let t=document.getElementById("ext-pa-typo");if(!t)return;let i=t.hidden;i&&qt(),t.hidden=!i}),document.head.querySelectorAll('style, link[rel="stylesheet"]').forEach(t=>t.remove());let Nt="ext-pa-print-style";if(!document.getElementById(Nt)){let t=document.createElement("style");t.id=Nt,t.textContent=`
        @import url('https://fonts.googleapis.com/css2?family=Roboto:ital,wght@0,100..900;1,100..900&display=swap');

        /* Pengaturan Font dan Kertas untuk Cetak */
        body {
            font-family: 'Roboto', sans-serif;
            font-size: 6pt;
            color: #000;
            line-height: 1.2;
            margin: 0;
            padding: 0;
            background-color: #f1f5f9;
        }

        .page-a4 {
            width: 210mm;
            min-height: 297mm;
            padding: 15mm 20mm;
            margin: 20px auto;
            background: white;
            box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.1);
            box-sizing: border-box;
            border-radius: 4px;
        }

        /* User Header Styles */
        .head-cetak {
            display: flex;
            align-items: center;
            justify-content: center;
            gap: 30px;
            margin-bottom: 5px;
            width: 100%;
        }

        #logo img {
            height: 90px;
            width: auto;
        }

        .kop-text {
            text-align: center;
        }

        .kop-atas {
            font-size: var(--pa-kop-fs, 16pt);
            margin: 0;
            line-height: var(--pa-kop-lh, 1.2);
            font-weight: bold;
            color: #000;
        }

        .kop-alamat {
            font-size: var(--pa-alamat-fs, 7.5pt);
            margin-top: 5px;
            color: #334155;
            line-height: var(--pa-kop-lh, 1.3);
        }

        hr.kop-hr {
            border: none;
            border-top: 2px solid #000;
            margin: 10px 0;
            width: 100%;
        }

        .head-cetak-instansi {
            font-size: var(--pa-judul-lap-fs, 12pt);
            font-weight: bold;
            text-align: center;
            margin: 15px 0 20px 0;
            text-decoration: underline;
            text-transform: uppercase;
            line-height: var(--pa-kop-lh, 1.2);
        }

        /* Kontainer utama dengan 2 kolom */
        .patient-info-container {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 10px 40px;
            font-family: Arial, sans-serif;
            max-width: 900px;
        }

        /* Tata letak untuk setiap baris data (Label : Nilai) */
        .info-item {
            display: grid;
            grid-template-columns: 110px 15px 1fr;
            align-items: start;
        }

        .info-label {
            font-weight: 500;
        }

        .info-colon {
            text-align: center;
        }

        /* Responsif: Ubah jadi 1 kolom di layar HP (lebar maksimal 768px) */
        @media (max-width: 768px) {
            .patient-info-container {
                grid-template-columns: 1fr;
            }
        }

        /* Result Sections */
        .hasil-pa {
            margin-top: 20px;
        }

        .hasil-title {
            text-align: center;
            font-weight: bold;
            font-size: 8pt;
            margin-bottom: 20px;
            text-decoration: underline;
        }

        .section-judul {
            font-weight: bold;
            margin-top: 12px;
            font-size: 6pt;
            text-transform: uppercase;
        }

        /* Garis bawah hanya untuk header Makroskopik/Mikroskopik/Kesimpulan
           (permintaan user 2026-11-06). */
        .section-judul.u {
            text-decoration: underline;
        }

        .section-isi {
            margin-top: 8px;
            text-align: justify;
            line-height: 1.25;
        }

        .item-list {
            margin-bottom: 12px;
        }

        .group-title {
            margin-bottom: 6px;
            font-weight: 500;
        }

        .empty-field {
            color: #9ca3af;
            font-style: italic;
        }

        /* Signature Section */
        .ttd-container {
            margin-top: 15px;
        }

        .ttd-box {
            float: right;
            width: 300px;
            text-align: center;
            font-size: var(--pa-ttd-fs, 6pt);
            line-height: var(--pa-ttd-lh, 1.2);
        }

        .ttd-box p {
            margin: 5px 0;
        }

        .clearfix::after {
            content: "";
            clear: both;
            display: table;
        }

        @media print {
            body {
                background-color: transparent;
                padding: 0;
            }

            .page-a4 {
                margin: 0;
                box-shadow: none;
                width: 100%;
                padding: 10mm;
            }

            .nav-container,
            .nav-button,
            .btn-print,
            .btn-back {
                display: none !important;
            }
        }

        /* Buttons */
        .nav-button {
            display: inline-block;
            padding: 10px 20px;
            background-color: #64748b;
            color: white;
            text-decoration: none;
            border-radius: 6px;
            font-weight: bold;
            margin: 20px;
            transition: background 0.2s;
        }

        .nav-button:hover {
            background-color: #475569;
        }

        .btn-print {
            position: fixed;
            top: 20px;
            right: 20px;
            background: #1e293b;
            color: white;
            border: none;
            padding: 10px 20px;
            border-radius: 6px;
            cursor: pointer;
            font-family: 'Roboto', sans-serif;
            font-weight: 500;
            transition: background 0.2s;
        }

        .btn-print:hover {
            background: #0f172a;
        }

        .btn-back {
            position: fixed;
            top: 20px;
            right: 170px;
            background: #64748b;
            color: white;
            border: none;
            padding: 10px 20px;
            border-radius: 6px;
            cursor: pointer;
            font-family: 'Roboto', sans-serif;
            font-weight: 500;
            transition: background 0.2s;
            text-decoration: none;
            display: inline-flex;
            align-items: center;
            gap: 6px;
        }

        .btn-back:hover {
            background: #475569;
        }

        /* === OVERRIDE: QR sedang + info rapat + print 2 kolom ===
           Layout tetap prioritas; hanya: QR 80px, jarak baris info
           rapat, info pasien tetap grid 2 kolom saat cetak. */
        .ttd-box img {
            width: 80px;
            height: 80px;
        }

        .patient-info-container {
            font-size: var(--pa-pasien-fs, 4pt);
            line-height: var(--pa-pasien-lh, 1);
            gap: 4px 40px;
            border: 1px solid #000;
            padding: 10px 12px;
        }

        @media print {
            .patient-info-container {
                grid-template-columns: 1fr 1fr !important;
            }

            .section-judul {
                break-after: avoid;
            }
        }

        .section-judul {
            font-size: var(--pa-judul-fs, 6pt);
            line-height: var(--pa-judul-lh, 1.2);
        }

        .section-isi {
            font-size: var(--pa-isi-fs, 5pt);
            line-height: var(--pa-isi-lh, 1.25);
        }

        /* Isi Kesimpulan: grup gaya sendiri, tebal sesuai format baku PA. */
        .section-kesimpulan {
            font-size: var(--pa-kesimpulan-fs, 5pt);
            line-height: var(--pa-kesimpulan-lh, 1.25);
            font-weight: bold;
        }

        /* Format penuh bawaan rich editor untuk Makroskopik, Mikroskopik,
           Kesimpulan, Catatan, dan Saran (ol/ul/li/p/blockquote + indentasi). */
        .rich-html p,
        .rich-html div {
            margin: 0 0 4px 0;
        }

        .rich-html ol,
        .rich-html ul {
            margin: 0 0 6px 0;
            padding-left: 22px;
        }

        .rich-html ol.rich-roman {
            list-style-type: upper-roman;
        }

        .rich-html ol ol,
        .rich-html ol ul,
        .rich-html ul ol,
        .rich-html ul ul {
            margin: 4px 0 4px 0;
            padding-left: 20px;
        }

        .rich-html li {
            margin-bottom: 4px;
        }

        .rich-html blockquote {
            margin: 0 0 6px 22px;
            padding: 0;
            border: none;
        }

        /* Baris kosong dari Enter / <p><br></p> / <p>&nbsp;</p> / <br><br>.
           display:block agar bekerja sebagai <div> (antar blok) maupun <span> (di dalam <p>/<li>). */
        .rich-html .rich-blank-line {
            display: block;
            height: 1em;
            min-height: 1em;
            line-height: inherit;
            margin: 0;
            padding: 0;
            user-select: none;
        }

        /* Kesimpulan, Catatan, Saran, ICD-O: tebal sesuai format baku PA. */
        .section-isi.rich-html.section-kesimpulan {
            font-weight: bold;
        }

        /* Samakan bobot bold antar section. <b>/<strong> di dalam section
           yang sudah bold memakai bolder bawaan browser sehingga naik ke
           900 (Saran/ICD-O), sedangkan Kesimpulan dari rich editor tetap
           700 \u2014 terlihat berbeda. Paksa semuanya 700 (format baku PA). */
        .section-kesimpulan :is(b, strong),
        .section-icdo :is(b, strong),
        .section-isi-bare :is(b, strong),
        .section-catatan :is(b, strong) {
            font-weight: bold;
        }

        /* Isi ICD-O yang dirender server DENGAN judul section sendiri:
           menyatu dengan Catatan/Saran \u2192 ikut grup Isi yang sama
           (user 2026-11-06), selalu bold.
           Varian tanpa judul memakai .section-isi-bare (grup Isi sama). */
        .section-icdo {
            font-size: var(--pa-isi-fs, 5pt);
            font-weight: bold;
            line-height: var(--pa-isi-lh, 1.25);
        }

        /* Header ICD-O sejajar dengan judul section lain. */
        .section-judul.i {
            font-size: var(--pa-judul-fs, 6pt);
            line-height: var(--pa-judul-lh, 1.2);
        }

        /* Hanging indent: baris bernomor/berpoin \u2014 penanda di kolom
           kiri tetap, teks lanjutan sejajar di bawah teks. */
        /* Hanging indent: penanda (I., II., VII., ...) di kolom kiri tetap
           (posisi absolut), teks paragraf mulai di indent tetap sehingga
           baris lanjutan & antar item sejajar meski lebar penanda beda. */
        .item-list.has-marker {
            position: relative;
            padding-left: 2.8ch;
        }

        /* Sub-poin "-" di dalam section Romawi: penanda ikut gutter 2.8ch,
           teks lanjutan menggantung di 4.8ch (2.8ch + 2ch). */
        .item-list.has-marker.sub-dash {
            padding-left: 2ch;
        }

        .item-marker {
            position: absolute;
            left: 0;
            top: 0;
            white-space: nowrap;
        }

        /* Item tanpa penomoran dalam section yang punya penomoran (mis.
           "Diterima 2 buah jaringan..." di Makroskopik) ikut terindent
           agar sejajar dengan teks setelah Romawi. */
        .section-isi:not(.section-isi-bare):has(.item-list.has-marker) .item-list:not(.has-marker) {
            padding-left: 2.8ch;
        }

        /* Baris pengantar / paragraf baru setelah baris kosong \u2192 rata kiri. */
        .section-isi:not(.section-isi-bare):has(.item-list.has-marker) .item-list.item-intro,
        .section-isi:not(.section-isi-bare):has(.item-list.has-marker) .item-list.item-flush {
            padding-left: 0;
        }

        .item-list {
            margin-bottom: 6px;
        }

        /* Awal paragraf baru (baris kosong di input): jeda baris kosong. */
        .item-list.item-para {
            margin-top: 10px;
        }

        /* ICD-O tanpa judul (bare, id=154696): "ICD-O : \u2026" saja tanpa
           dobel judul "ICD-0" \u2014 font, margin & padding sama persis
           seperti section-judul (minus garis bawah), dan memakai grup
           Isi yang sama dengan Catatan/Saran (user 2026-11-06). */
        .section-isi-bare {
            margin: 12px 0 0;
            padding: 0;
            font-size: var(--pa-isi-fs, 5pt);
            font-weight: bold;
            line-height: var(--pa-isi-lh, 1.25);
            text-transform: uppercase;
        }

        .section-isi-bare .item-list {
            margin: 0;
            padding: 0;
        }

        /* CATATAN & SARAN: label di kiri tetap bold, isi di kanan murni
           mengikuti rich editor. Fallback halaman lama tetap memakai list
           gantung (baris lanjutan rata di bawah dash pertama). */
        .section-catatan {
            display: flex !important;
            align-items: flex-start;
            gap: 8px;
            margin-top: 12px;
            font-size: var(--pa-isi-fs, 5pt);
            font-weight: bold;
            line-height: var(--pa-isi-lh, 1.25);
            text-align: justify;
        }

        .catatan-label {
            flex-shrink: 0;
            font-weight: bold;
            font-size: var(--pa-isi-fs, 5pt);
            line-height: var(--pa-isi-lh, 1.25);
            text-transform: uppercase;
        }

        .catatan-body {
            flex: 1;
            min-width: 0;
            font-weight: bold;
        }

        .catatan-list {
            display: flex;
            flex-direction: column;
            gap: 4px;
            flex: 1;
            min-width: 0;
            font-weight: normal;
        }

        .catatan-item {
            display: flex;
            gap: 6px;
        }

        .catatan-dash {
            flex-shrink: 0;
        }

        /* Panel pengaturan tipografi (tombol \u2699\uFE0F Gaya) \u2014 no-print. */
        #btn-typo {
            position: fixed;
            top: 70px;
            right: 20px;
            background: #1e293b;
            color: white;
            border: none;
            padding: 10px 20px;
            border-radius: 6px;
            cursor: pointer;
            font-family: 'Roboto', sans-serif;
            font-weight: 500;
            z-index: 9999;
        }
        #btn-typo:hover { background: #0f172a; }
        .t-typo {
            position: fixed;
            top: 120px;
            right: 20px;
            width: 280px;
            max-height: 70vh;
            overflow-y: auto;
            background: white;
            border: 1px solid #cbd5e1;
            border-radius: 8px;
            box-shadow: 0 10px 25px rgba(0, 0, 0, 0.18);
            padding: 12px 14px;
            z-index: 9999;
            font-family: 'Roboto', sans-serif;
        }
        .t-typo h4 { margin: 0 0 8px; font-size: 13px; }
        .t-typo-group { margin-bottom: 10px; border-top: 1px solid #e2e8f0; padding-top: 8px; }
        .t-typo-group > strong { display: block; font-size: 12px; margin-bottom: 4px; }
        .t-typo-row { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
        .t-typo-row label { display: flex; flex-direction: column; font-size: 11px; color: #475569; gap: 2px; }
        .t-typo-row input[type="range"] { width: 100%; }
        .t-typo-row output { font-size: 11px; color: #0f172a; font-weight: 600; }
        .t-typo-actions { display: flex; gap: 8px; margin-top: 4px; }
        .t-typo-actions button {
            flex: 1;
            border: 1px solid #cbd5e1;
            background: #f8fafc;
            border-radius: 6px;
            padding: 6px 0;
            font-size: 12px;
            cursor: pointer;
        }
        .t-typo-actions button.primary { background: #1e293b; color: white; border-color: #1e293b; }
        .t-typo-note { font-size: 11px; color: #15803d; min-height: 16px; margin-top: 6px; }
        @media print { .no-print { display: none !important; } }
      `,document.head.appendChild(t)}}let T=Date.now(),R=window.setInterval(()=>{document.documentElement.getAttribute("data-ext-pa-print")==="1"?(window.clearInterval(R),b().catch(()=>{})):Date.now()-T>5e3&&window.clearInterval(R)},200)});})();
