"use strict";
var __morbis_feature = (() => {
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

  // src/features/shared/freeText.ts
  var FREE_TEXT_MARK = "ext-free-text-noop";
  var FREE_TEXT_CSS = 'input:not([type="checkbox"]):not([type="radio"]):not([type="button"]):not([type="submit"]),textarea,select{text-transform:none!important}';
  function neutralizeToUpper(w) {
    try {
      const cur = w.toUpper;
      if (typeof cur === "function" && cur[FREE_TEXT_MARK] === true) return true;
      const noop = function(obj) {
        return obj?.value ?? "";
      };
      noop[FREE_TEXT_MARK] = true;
      try {
        Object.defineProperty(w, "toUpper", {
          value: noop,
          writable: true,
          configurable: true
        });
      } catch {
        w.toUpper = noop;
      }
      return true;
    } catch {
      return false;
    }
  }

  // src/features/shared/paTypo.ts
  var TYPO_KEY = "ext-pa-typo";
  var TYPO_GROUPS = [
    { key: "kop", label: "Kop Surat" },
    { key: "pasien", label: "Data Pasien" },
    { key: "judul", label: "Judul Bagian Isi" },
    { key: "isi", label: "Isi (termasuk ICD-O, Saran & Catatan)" },
    { key: "kesimpulan", label: "Kesimpulan" },
    { key: "ttd", label: "TTD" }
  ];
  var DEFAULT_TYPO = {
    kop: { fs: 16, lh: 1.2 },
    pasien: { fs: 4, lh: 1 },
    judul: { fs: 6, lh: 1.2 },
    isi: { fs: 5, lh: 1.25 },
    kesimpulan: { fs: 5, lh: 1.25 },
    icdo: { fs: 6, lh: 1.2 },
    catatan: { fs: 5, lh: 1.25 },
    ttd: { fs: 6, lh: 1.2 }
  };
  var FS_MIN = 4;
  var FS_MAX = 24;
  var LH_MIN = 0.5;
  var LH_MAX = 2.5;
  function num(v, fallback, min, max) {
    const n = typeof v === "number" ? v : Number(v);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, n));
  }
  function group(v, fb) {
    const o = v ?? {};
    return {
      fs: num(o.fs, fb.fs, FS_MIN, FS_MAX),
      lh: num(o.lh, fb.lh, LH_MIN, LH_MAX)
    };
  }
  function sanitizeTypo(v) {
    const o = v ?? {};
    return {
      kop: group(o.kop, DEFAULT_TYPO.kop),
      pasien: group(o.pasien, DEFAULT_TYPO.pasien),
      judul: group(o.judul, DEFAULT_TYPO.judul),
      isi: group(o.isi, DEFAULT_TYPO.isi),
      kesimpulan: group(o.kesimpulan, DEFAULT_TYPO.kesimpulan),
      icdo: group(o.icdo, DEFAULT_TYPO.icdo),
      catatan: group(o.catatan, DEFAULT_TYPO.catatan),
      ttd: group(o.ttd, DEFAULT_TYPO.ttd)
    };
  }
  function defaultTypo() {
    return sanitizeTypo(null);
  }
  function loadTypo(store) {
    try {
      if (!store) return defaultTypo();
      const raw = store.getItem(TYPO_KEY);
      if (!raw) return defaultTypo();
      return sanitizeTypo(JSON.parse(raw));
    } catch {
      return defaultTypo();
    }
  }
  function saveTypo(store, t) {
    try {
      if (!store) return false;
      store.setItem(TYPO_KEY, JSON.stringify(sanitizeTypo(t)));
      return true;
    } catch {
      return false;
    }
  }
  function resetTypo(store) {
    try {
      store?.removeItem(TYPO_KEY);
    } catch {
    }
  }
  function resolveTypo(t) {
    const s = sanitizeTypo(t);
    const clamp = (n) => Math.min(FS_MAX, Math.max(FS_MIN, n));
    return {
      ...s,
      alamatFs: clamp(s.kop.fs - 8.5),
      judulLapFs: clamp(s.kop.fs - 4)
    };
  }
  var r2 = (n) => String(Math.round(n * 100) / 100);
  function typoCssVars(t) {
    const r = resolveTypo(t);
    return {
      "--pa-kop-fs": `${r2(r.kop.fs)}pt`,
      "--pa-kop-lh": r2(r.kop.lh),
      "--pa-alamat-fs": `${r2(r.alamatFs)}pt`,
      "--pa-judul-lap-fs": `${r2(r.judulLapFs)}pt`,
      "--pa-pasien-fs": `${r2(r.pasien.fs)}pt`,
      "--pa-pasien-lh": r2(r.pasien.lh),
      "--pa-judul-fs": `${r2(r.judul.fs)}pt`,
      "--pa-judul-lh": r2(r.judul.lh),
      "--pa-isi-fs": `${r2(r.isi.fs)}pt`,
      "--pa-isi-lh": r2(r.isi.lh),
      "--pa-kesimpulan-fs": `${r2(r.kesimpulan.fs)}pt`,
      "--pa-kesimpulan-lh": r2(r.kesimpulan.lh),
      "--pa-icdo-fs": `${r2(r.icdo.fs)}pt`,
      "--pa-icdo-lh": r2(r.icdo.lh),
      "--pa-catatan-fs": `${r2(r.catatan.fs)}pt`,
      "--pa-catatan-lh": r2(r.catatan.lh),
      "--pa-ttd-fs": `${r2(r.ttd.fs)}pt`,
      "--pa-ttd-lh": r2(r.ttd.lh)
    };
  }
  function applyTypoVars(target, t) {
    if (!target) return;
    try {
      for (const [k, v] of Object.entries(typoCssVars(t))) target.setProperty(k, v);
    } catch {
    }
  }

  // src/features/shared/paList.ts
  var MARKER_RE = /^(---|--|\(?[IVXLC]+[.)]|\d+[.)]|[a-z][.)]|[-•–—*])\s+/i;
  function parseIndentedListLine(rawLine) {
    const leadingSpaces = rawLine.match(/^( +)/)?.[1].length ?? 0;
    const spaceIndent = Math.floor(leadingSpaces / 2);
    const afterSpaces = rawLine.slice(spaceIndent * 2);
    const quoteIndent = afterSpaces.match(/^(>{1,3})\s+(.*)$/);
    if (quoteIndent) {
      return {
        indentLevel: spaceIndent + quoteIndent[1].length,
        trimmed: quoteIndent[2]
      };
    }
    return {
      indentLevel: spaceIndent,
      trimmed: afterSpaces
    };
  }
  function shouldRestoreInitialRomanMarker(items) {
    if (items.length < 2) return false;
    const first = items[0].trimStart();
    const second = items[1].trimStart();
    const secondIsRomanOne = /^I\.\s/.test(second);
    return !/^[IVXLC]+\.\s/.test(first) && (!/:\s*$/.test(first) || !secondIsRomanOne) && items.slice(1).some((item) => /^II\.\s/.test(item.trimStart()));
  }
  function splitListMarker(text) {
    const t = text ?? "";
    const m = t.match(MARKER_RE);
    if (!m) return null;
    const rest = t.slice(m[0].length).trim();
    if (rest === "") return null;
    return [m[1], rest];
  }

  // src/features/shared/paEntities.ts
  var NAMED_ENTITIES = {
    amp: "&",
    lt: "<",
    gt: ">",
    quot: '"',
    apos: "'",
    nbsp: " ",
    plusmn: "\xB1",
    pm: "\xB1",
    equals: "=",
    ge: "\u2265",
    geq: "\u2265",
    le: "\u2264",
    leq: "\u2264",
    ne: "\u2260",
    neq: "\u2260",
    times: "\xD7",
    divide: "\xF7",
    deg: "\xB0",
    micro: "\xB5",
    hellip: "\u2026",
    ndash: "\u2013",
    mdash: "\u2014",
    bull: "\u2022",
    middot: "\xB7",
    ldquo: "\u201C",
    rdquo: "\u201D",
    lsquo: "\u2018",
    rsquo: "\u2019",
    laquo: "\xAB",
    raquo: "\xBB",
    trade: "\u2122",
    reg: "\xAE",
    copy: "\xA9"
  };
  var ENTITY_RE = /&(#x[0-9a-f]+|#\d+|[a-z][a-z0-9]*);/gi;
  function safeCodePoint(code) {
    if (!Number.isFinite(code) || code < 32 || code > 1114111) return " ";
    try {
      return String.fromCodePoint(code);
    } catch {
      return " ";
    }
  }
  function decodePaEntities(value) {
    return String(value ?? "").replace(ENTITY_RE, (match, body) => {
      if (body[0] === "#") {
        const hex = /^#x([0-9a-f]+)$/i.exec(body);
        return hex ? safeCodePoint(parseInt(hex[1], 16)) : safeCodePoint(parseInt(body.slice(1), 10));
      }
      return NAMED_ENTITIES[body.toLowerCase()] ?? match;
    });
  }

  // src/features/shared/paInline.ts
  function applyInlineMarkdown(escapedHtml) {
    return escapedHtml.replace(/\*\*\*(.+?)\*\*\*/g, "<strong><em>$1</em></strong>").replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/(?<!\*)\*(?!\s)([^*\n]+?)(?<!\s)\*(?!\*)/g, "<strong>$1</strong>").replace(/__(.+?)__/g, "<u>$1</u>").replace(/(?<!_)_(?!\s)([^_\n]+?)(?<!\s)_(?!_)/g, "<em>$1</em>").replace(/\*\*/g, "").replace(/__/g, "");
  }

  // src/features/paLabPrint.ts
  whenFeatureEnabled("paLabPrint", function() {
    "use strict";
    function freeTextNow() {
      try {
        neutralizeToUpper(window);
      } catch {
      }
      try {
        if (document.head && !document.getElementById("ext-free-text-style")) {
          const s = document.createElement("style");
          s.id = "ext-free-text-style";
          s.textContent = FREE_TEXT_CSS;
          document.head.appendChild(s);
        }
      } catch {
      }
    }
    freeTextNow();
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", freeTextNow);
    }
    window.setInterval(freeTextNow, 3e3);
    const isPrintPage = window.location.pathname.includes("/laboratorium/print/");
    if (!isPrintPage) {
      if (window.location.pathname.includes("/laboratorium/input-hasil/")) {
        const startRte = () => mountPaRichEditors();
        if (document.readyState === "loading") {
          document.addEventListener("DOMContentLoaded", startRte);
        } else {
          startRte();
        }
        window.setInterval(startRte, 2e3);
      }
      return;
    }
    async function apply() {
      const PAGE_GUARD = "ext-pa-print-proc";
      if (document.documentElement.getAttribute(PAGE_GUARD)) return;
      document.documentElement.setAttribute(PAGE_GUARD, "1");
      const typoStore = () => {
        try {
          return window.localStorage ?? null;
        } catch {
          return null;
        }
      };
      let typo = loadTypo(typoStore());
      const applyTypo = () => {
        try {
          applyTypoVars(document.documentElement.style, typo);
        } catch {
        }
      };
      applyTypo();
      const txt = (el) => cleanPhpNoise(el?.textContent || "");
      function stripTags(s) {
        return s.replace(/<[^>]+>/g, " ");
      }
      function fixRsName(s) {
        return s.replace(/\b(?:KH\.?|H\.)\s*(?=ABDUL\s+MANAP)/gi, "H. ");
      }
      function cleanPhpNoise(s) {
        const cleaned = fixRsName(s).replace(
          /\b(?:Notice|Warning|Fatal error|Parse error|Deprecated)\s*:[\s\S]*?\.php\s*on\s*line\s*\d+/gi,
          " "
        ).replace(/\b(?:Notice|Warning)\s*:\s*Undefined\s+(?:index|variable)\s*:.*$/gi, " ");
        return decodePaEntities(decodePaEntities(cleaned)).replace(/\s+/g, " ").trim();
      }
      const RICH_SECTIONS = ["makroskopik", "mikroskopik", "kesimpulan", "catatan", "saran"];
      const RAW_HTML_SECTIONS = ["catatan", "saran"];
      function decodeEscapedRichTags(html) {
        let out = html;
        for (let pass = 0; pass < 2; pass++) {
          out = out.replace(
            /&lt;(\/?(?:p|div|br|ol|ul|li|b|strong|i|em|u|span|blockquote|font)\b[^&]*?)&gt;/gi,
            "<$1>"
          );
        }
        return out;
      }
      function upgradeRomanParagraphsToOl(root) {
        const blocks = Array.from(root.children).filter(
          (el) => ["P", "DIV"].includes(el.tagName)
        );
        let currentOl = null;
        for (const block of blocks) {
          if (block.closest("li")) {
            currentOl = null;
            continue;
          }
          const rawText = (block.textContent || "").replace(/\u00a0/g, " ").trimStart();
          const m = rawText.match(/^([IVXLC]+)\.\s+/);
          const isRomanItem = m !== null && (m[1] === "I" || currentOl !== null);
          if (!isRomanItem) {
            currentOl = null;
            continue;
          }
          const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
          while (walker.nextNode()) {
            const textNode = walker.currentNode;
            if (!(textNode.nodeValue || "").trim()) continue;
            textNode.nodeValue = (textNode.nodeValue || "").replace(/^\s*[IVXLC]+\.\s+/, "");
            break;
          }
          if (!currentOl) {
            currentOl = document.createElement("ol");
            currentOl.className = "rich-roman";
            block.before(currentOl);
          }
          const li = document.createElement("li");
          li.innerHTML = block.innerHTML.trim();
          currentOl.appendChild(li);
          block.remove();
        }
      }
      function normalizeRichFragment(html) {
        let out = decodeEscapedRichTags(fixRsName(html)).replace(
          /\b(?:Notice|Warning|Fatal error|Parse error|Deprecated)\s*:[\s\S]*?\.php\s*on\s*line\s*\d+/gi,
          ""
        ).replace(/\b(?:Notice|Warning)\s*:\s*Undefined\s+(?:index|variable)\s*:[^<\n]*/gi, "").replace(/\r\n?/g, "\n");
        out = out.replace(
          /\n{2,}/g,
          (match) => "<br>" + '<span class="rich-blank-line">&nbsp;</span>'.repeat(match.length - 1)
        ).replace(/(<\/(?:p|div|li|ol|ul|blockquote)>|<(?:ol|ul)>)\n/gi, "$1").replace(/\n(<(?:p|div|li|ol|ul|blockquote)\b|<\/(?:ol|ul)>)/gi, "$1").replace(/\n/g, "<br>");
        const wrap = document.createElement("div");
        wrap.innerHTML = out;
        wrap.querySelectorAll("[style]").forEach((el) => {
          el.style.removeProperty("font-family");
          el.style.removeProperty("font-size");
          el.style.removeProperty("line-height");
          if (!el.getAttribute("style")?.trim()) el.removeAttribute("style");
        });
        wrap.querySelectorAll("font").forEach((f) => {
          f.removeAttribute("face");
          f.removeAttribute("size");
        });
        wrap.querySelectorAll("p, div, li").forEach((block) => {
          if (block.classList.contains("rich-blank-line")) return;
          if (block.tagName !== "LI" && !block.closest("li")) {
            const text = (block.textContent || "").replace(/\u00a0/g, "").trim();
            const hasMedia = block.querySelector("img, table, hr");
            if (!text && !hasMedia) {
              const spacer = document.createElement("div");
              spacer.className = "rich-blank-line";
              spacer.innerHTML = "&nbsp;";
              block.replaceWith(spacer);
              return;
            }
          }
          let trailingBrs = 0;
          while (block.lastChild) {
            const last = block.lastChild;
            if (last.nodeType === Node.TEXT_NODE && !(last.nodeValue || "").trim()) {
              last.remove();
              continue;
            }
            if (last.nodeName === "BR") {
              trailingBrs++;
              last.remove();
              continue;
            }
            break;
          }
          for (let k = 0; k < trailingBrs; k++) {
            const spacer = document.createElement("div");
            spacer.className = "rich-blank-line";
            spacer.innerHTML = "&nbsp;";
            block.after(spacer);
          }
        });
        upgradeRomanParagraphsToOl(wrap);
        return wrap.innerHTML.replace(/(?:<br\s*\/?>\s*){2,}/gi, (match) => {
          const count = (match.match(/<br/gi) || []).length;
          return "<br>" + '<span class="rich-blank-line">&nbsp;</span>'.repeat(count - 1);
        }).trim();
      }
      function stripLeadingSectionLabel(node, labelRe) {
        const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
        let firstText = null;
        while (walker.nextNode()) {
          const t = walker.currentNode;
          if ((t.nodeValue || "").trim()) {
            firstText = t;
            break;
          }
        }
        if (!firstText || !firstText.nodeValue) return;
        firstText.nodeValue = firstText.nodeValue.replace(labelRe, "");
        if (!firstText.nodeValue.trim()) {
          const parent = firstText.parentElement;
          firstText.remove();
          if (parent && parent !== node && !(parent.textContent || "").trim() && !parent.querySelector("img")) {
            parent.remove();
          }
        }
        if (node instanceof Element) {
          while (node.firstChild?.nodeName === "BR") node.firstChild.remove();
        }
      }
      function splitRichHtmlByMarkers(html, baseTitle) {
        const wrap = document.createElement("div");
        wrap.innerHTML = html;
        const baseKey = normTitle(baseTitle);
        const buckets = {
          [baseKey]: document.createElement("div")
        };
        let curKey = baseKey;
        Array.from(wrap.childNodes).forEach((node) => {
          const text = (node.textContent || "").trim();
          const markerText = text.replace(/^\*+/, "").replace(/\*+$/, "").trim();
          if (/^catatan\s*:/i.test(markerText)) {
            curKey = "catatan";
            buckets[curKey] ?? (buckets[curKey] = document.createElement("div"));
            const clone = node.cloneNode(true);
            stripLeadingSectionLabel(clone, /^\s*\*?catatan\s*:\*?\s*/i);
            if ((clone.textContent || "").trim() || clone instanceof Element && !!clone.querySelector("img, br")) {
              buckets[curKey].appendChild(clone);
            }
            return;
          }
          if (/^saran\s*:/i.test(markerText)) {
            curKey = "saran";
            buckets[curKey] ?? (buckets[curKey] = document.createElement("div"));
            const clone = node.cloneNode(true);
            stripLeadingSectionLabel(clone, /^\s*\*?saran\s*:\*?\s*/i);
            if ((clone.textContent || "").trim() || clone instanceof Element && !!clone.querySelector("img, br")) {
              buckets[curKey].appendChild(clone);
            }
            return;
          }
          if (/^icd[\s-]*[o0]\b\s*:/i.test(text)) {
            curKey = "icdo";
            return;
          }
          if (curKey !== "icdo") buckets[curKey].appendChild(node.cloneNode(true));
        });
        const result = {};
        for (const [k, el] of Object.entries(buckets)) {
          result[k] = normalizeRichFragment(el.innerHTML);
        }
        return result;
      }
      function esc(s) {
        return String(s ?? "").replace(
          /[&<>"']/g,
          (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]
        );
      }
      const logoSrc = document.querySelector("#logo img")?.getAttribute("src") || "/assets/images/logo/Kota Jambi.png";
      const kopLines = Array.from(document.querySelectorAll("h1.kop-atas")).map((h) => txt(h)).filter(Boolean);
      while (kopLines.length < 3) kopLines.push("");
      let addrLines = [];
      const headLogo = document.querySelector("#head-cetak-logo center, #head-cetak-logo");
      if (headLogo) {
        const tmp = document.createElement("div");
        tmp.innerHTML = headLogo.innerHTML;
        tmp.querySelectorAll("h1").forEach((h) => h.remove());
        addrLines = (tmp.innerHTML || "").split(/<br\s*\/?>/gi).map((l) => tmp.textContent && l.replace(/<[^>]+>/g, "").trim()).map((l) => String(l || "").trim()).filter(Boolean);
      }
      const addrText = addrLines.join(" ");
      const pickPhone = (label) => {
        const m = addrText.match(new RegExp(label + "\\s*:([\\d\\s().+-]+)", "i"));
        return m ? m[1].trim() : "";
      };
      const telp = pickPhone("telp");
      const fax = pickPhone("fax");
      const email = (addrText.match(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/) || [""])[0];
      const website = (addrText.match(/https?:\/\/[^\s;,]+/) || [""])[0];
      let street = addrText.replace(/telp\s*:[\d\s().+-]+/gi, "").replace(/fax\s*:[\d\s().+-]+/gi, "").replace(/website\s*:?/gi, "").replace(/email\s*:?/gi, "");
      if (email) street = street.split(email).join("");
      if (website) street = street.split(website).join("");
      street = street.split(/[;]+/).map((s) => s.replace(/\s+/g, " ").trim()).filter(Boolean).join(", ").replace(/,\s*,+/g, ",").replace(/^[,;\s]+|[,;\s]+$/g, "");
      const addrLine1 = ["Alamat: " + street, telp ? "Telp: " + telp : "", fax ? "Fax: " + fax : ""].filter(Boolean).join(", ");
      const addrLine2 = [email ? "Email: " + email : "", website ? "Website: " + website : ""].filter(Boolean).join(", ");
      addrLines = [addrLine1, addrLine2].filter(Boolean);
      const judul = txt(document.querySelector(".head-cetak-instansi")) || "LAPORAN HASIL PEMERIKSAAN";
      const infoItems = [];
      document.querySelectorAll(".table-outer tr").forEach((tr) => {
        const tds = tr.querySelectorAll("td");
        if (tds.length >= 6) {
          const l1 = txt(tds[0]);
          const v1 = txt(tds[2]);
          const l2 = txt(tds[3]);
          const v2 = txt(tds[5]);
          if (l1) infoItems.push([l1, v1]);
          if (l2) infoItems.push([l2, v2]);
        }
      });
      const ORDER = ["makroskopik", "mikroskopik", "kesimpulan", "icdo", "catatan", "saran"];
      const normTitle = (t) => t.toLowerCase().replace(/0/g, "o").replace(/[^a-z]/g, "");
      const sections = [];
      document.querySelectorAll(".contentlab td").forEach((td) => {
        let title = "";
        let hasSt = false;
        const st = td.querySelector(".section-title");
        if (st) {
          title = txt(st);
          hasSt = true;
        } else {
          const head = (t) => t.split(":")[0].trim();
          for (const el of Array.from(td.children).slice(0, 3)) {
            const t = txt(el);
            if (t && t.length <= 24 && ORDER.includes(normTitle(head(t)))) {
              title = head(t);
              break;
            }
          }
          if (!title) {
            const firstLine = (td.textContent || "").split("\n").map((l) => l.trim()).find(Boolean) || "";
            if (firstLine && ORDER.includes(normTitle(head(firstLine)))) title = head(firstLine);
          }
          if (!title) return;
        }
        const tmp = document.createElement("div");
        tmp.innerHTML = td.innerHTML;
        tmp.querySelector(".section-title")?.remove();
        const paras = tmp.innerHTML.replace(/\r\n?/g, "\n").replace(/<(?:p|div)[^>]*>\s*(?:<br\s*\/?>|&nbsp;|&#160;|\s)*<\/(?:p|div)>/gi, "\u2028").replace(/<\/(?:p|div|li|h[1-6]|tr|blockquote)\s*>/gi, "\n").replace(/<(?:p|div|li|h[1-6]|tr|blockquote)[^>]*>/gi, "").replace(/<br\s*\/?>[ \t]*\n?/gi, "\n").replace(/\n(?:[ \t]*\n)+/g, "\u2028").split("\u2028").map(
          (block) => block.split(/\n/).map((l) => {
            const line = l.replace(/<(b|strong)\b[^>]*>/gi, "*").replace(/<\/(b|strong)>/gi, "*").replace(/<(i|em)\b[^>]*>/gi, "_").replace(/<\/(i|em)>/gi, "_").replace(/<u\b[^>]*>/gi, "__").replace(/<\/u>/gi, "__").replace(/&nbsp;/gi, " ").replace(/&#160;/gi, " ").replace(/<[^>]+>/g, " ");
            const leading = line.match(/^( +)/)?.[1].length ?? 0;
            const indentLevel = Math.floor(leading / 2);
            let cleaned = cleanPhpNoise(line.trimStart());
            cleaned = cleaned.replace(/\*\*(.+?)\*\*/g, "\0S$1\0S").replace(/(?<!\*)\*(?!\s)([^*\n]+?)(?<!\s)\*(?!\*)/g, "\0B$1\0B").replace(/\*/g, "").replace(/\u0000B/g, "*").replace(/\u0000S/g, "**").replace(/__(.+?)__/g, "\0U$1\0U").replace(/_([^_\n]+?)_/g, "\0I$1\0I").replace(/_/g, "").replace(/\u0000U/g, "__").replace(/\u0000I/g, "_");
            if (!cleaned) return "";
            return indentLevel > 0 ? "  ".repeat(indentLevel) + cleaned : cleaned;
          }).filter(Boolean)
        ).filter((b) => b.length);
        const items = [];
        const paraIdx = [];
        paras.forEach((block, bi) => {
          block.forEach((it, ii) => {
            if (bi > 0 && ii === 0 && items.length) paraIdx.push(items.length);
            items.push(it);
          });
        });
        const finalItems = items;
        if (!hasSt && finalItems.length && normTitle(finalItems[0]) === normTitle(title)) {
          finalItems.shift();
          for (let k = 0; k < paraIdx.length; k++) paraIdx[k] -= 1;
          while (paraIdx.length && paraIdx[0] <= 0) paraIdx.shift();
        }
        if (shouldRestoreInitialRomanMarker(finalItems)) {
          finalItems[0] = "I. " + finalItems[0];
        }
        const ntSec = normTitle(title);
        let rawHtml;
        const extraRich = {};
        if (RICH_SECTIONS.includes(ntSec)) {
          const splitMap = splitRichHtmlByMarkers(tmp.innerHTML, title);
          const candidate = splitMap[ntSec] ?? "";
          const hasRichFormatting = (html) => /<(?:b|strong|i|em|u|ol|ul|li|blockquote|h[1-6])\b/i.test(html) || /\bstyle\s*=\s*["'][^"']*(?:font-weight|font-style|text-decoration|margin-left|padding-left)/i.test(
            html
          );
          if (RAW_HTML_SECTIONS.includes(ntSec) && candidate && hasRichFormatting(candidate)) {
            let cleaned = candidate;
            if (!hasSt) {
              const w = document.createElement("div");
              w.innerHTML = cleaned;
              const firstEl = w.firstElementChild;
              if (firstEl && normTitle(firstEl.textContent || "") === ntSec) {
                firstEl.remove();
                cleaned = w.innerHTML.trim();
              }
            }
            rawHtml = cleaned;
          }
          for (const [k, v] of Object.entries(splitMap)) {
            if (k === ntSec) continue;
            if (v && hasRichFormatting(v)) extraRich[k] = v;
          }
        }
        if (title) {
          sections.push({
            title,
            items: finalItems,
            para: paraIdx,
            rawHtml,
            ...Object.keys(extraRich).length > 0 ? { _extraRich: extraRich } : {}
          });
        }
      });
      const MARK_CATATAN = /^\*?catatan\s*:?\*?/i;
      const MARK_SARAN = /^\*?saran\s*:?\*?/i;
      const MARK_ICDO = /^\*{0,2}\s*icd[\s-]*[o0]\b\s*\*{0,2}\s*:?/i;
      const splitSections = [];
      for (const s of sections) {
        const extraRich = s._extraRich || {};
        const richFor = (t) => extraRich[normTitle(t)] || void 0;
        const parts = [
          {
            title: s.title,
            items: [],
            para: [],
            rawHtml: richFor(s.title) ?? s.rawHtml
          }
        ];
        let cur = parts[0];
        let openedVirtual = false;
        const open = (t, bare) => {
          cur = { title: t, items: [], para: [], bare };
          const rich = richFor(t);
          if (rich) cur.rawHtml = rich;
          parts.push(cur);
          openedVirtual = true;
        };
        s.items.forEach((it, i) => {
          const itTrim = it.trimStart();
          const mCat = itTrim.match(MARK_CATATAN);
          const mSaran = mCat ? null : itTrim.match(MARK_SARAN);
          const mIc = mCat || mSaran ? null : itTrim.match(MARK_ICDO);
          if (mCat) {
            if (normTitle(cur.title) !== "catatan") open("Catatan");
            const rest = itTrim.slice(mCat[0].length).trim();
            if (rest) {
              if (s.para.includes(i)) cur.para.push(cur.items.length);
              cur.items.push(rest);
            }
            return;
          }
          if (mSaran) {
            if (normTitle(cur.title) !== "saran") open("Saran");
            const rest = itTrim.slice(mSaran[0].length).trim();
            if (rest) {
              if (s.para.includes(i)) cur.para.push(cur.items.length);
              cur.items.push(rest);
            }
            return;
          }
          if (mIc) {
            if (normTitle(cur.title) !== "icdo") open("ICD-0", true);
            const rest = itTrim.slice(mIc[0].length).trim();
            if (s.para.includes(i)) cur.para.push(cur.items.length);
            cur.items.push(rest ? "ICD-O : " + rest : "ICD-O");
            return;
          }
          if (s.para.includes(i)) cur.para.push(cur.items.length);
          cur.items.push(it);
        });
        if (openedVirtual) {
          for (const p of parts) if (p.items.length) splitSections.push(p);
        } else {
          splitSections.push(parts[0]);
        }
      }
      sections.length = 0;
      sections.push(...splitSections);
      sections.forEach((s, i) => s._i = i);
      sections.sort((a, b) => {
        const ai = a._i ?? 0;
        const bi = b._i ?? 0;
        const ao = ORDER.indexOf(normTitle(a.title));
        const bo = ORDER.indexOf(normTitle(b.title));
        const ra = ao === -1 ? ORDER.length : ao;
        const rb = bo === -1 ? ORDER.length : bo;
        return ra !== rb ? ra - rb : ai - bi;
      });
      function fieldText(el) {
        let val = "";
        if (el instanceof HTMLSelectElement) {
          const opt = el.selectedIndex >= 0 ? el.options[el.selectedIndex] : void 0;
          val = (opt?.textContent || el.value || "").trim();
        } else if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
          val = (el.value || "").trim();
        }
        const ids = (el.getAttribute("name") || "") + " " + (el.getAttribute("id") || "");
        const ph = el.getAttribute("placeholder") || "";
        const row = el.closest("tr, .form-group, .form-row, div")?.textContent || "";
        return { val, ctx: (ids + " " + ph + " " + row).slice(0, 300) };
      }
      function originalValue(doc2, printVal, ctxRe) {
        const toks = printVal.toLowerCase().split(/[^a-z0-9]+/).filter(
          (t) => t.length >= 4 && !/^(dokter|pengirim|rumah|sakit|klinik|tanpa|kelas|rsud|rs|sp|dr|dalam|luar)$/.test(t)
        );
        if (!toks.length) return "";
        const anchor = toks.sort((a, b) => b.length - a.length)[0];
        let best = "";
        let bestScore = -1;
        doc2.querySelectorAll("input, textarea, select").forEach((el) => {
          const { val, ctx } = fieldText(el);
          if (!val || val === printVal) return;
          if (!val.toLowerCase().includes(anchor)) return;
          if (!ctxRe.test(ctx)) return;
          const score = 2;
          if (score > bestScore) {
            bestScore = score;
            best = val;
          }
        });
        return best;
      }
      function inputFieldValue(doc2, sel) {
        const el = doc2.querySelector(sel);
        return (el?.value || "").trim();
      }
      function extractInputFirstLine(doc2, sectionTitle) {
        const key = normTitle(sectionTitle);
        const fieldRe = key === "makroskopik" ? /makroskopi[ks]/i : key === "mikroskopik" ? /mikroskopi[ks]/i : key === "kesimpulan" ? /kesimpulan/i : null;
        if (!fieldRe) return "";
        let target = Array.from(doc2.querySelectorAll('textarea, [contenteditable="true"]')).find(
          (el) => fieldRe.test((el.getAttribute("name") || "") + " " + (el.getAttribute("id") || ""))
        ) || null;
        if (!target) {
          for (const cell of Array.from(doc2.querySelectorAll("th, td"))) {
            const label = (cell.textContent || "").trim();
            if (label.length > 24 || !fieldRe.test(label)) continue;
            target = cell.querySelector('textarea, [contenteditable="true"]') || cell.nextElementSibling?.querySelector('textarea, [contenteditable="true"]') || null;
            if (target) break;
          }
        }
        if (!target) return "";
        const rawHtml = target instanceof HTMLTextAreaElement ? target.value : target.innerHTML || "";
        const plain = decodePaEntities(rawHtml).replace(/<\/(?:p|div|li|h[1-6])\s*>/gi, "\n").replace(/<br\s*\/?>/gi, "\n").replace(/&nbsp;|&#160;/gi, " ").replace(/<[^>]+>/g, " ");
        return plain.split(/\r?\n/).map((line) => cleanPhpNoise(line)).find(Boolean) || "";
      }
      function extractInputRichHtml(doc2, sectionTitle) {
        const key = normTitle(sectionTitle);
        const fieldRe = key === "makroskopik" ? /makroskopi[ks]/i : key === "mikroskopik" ? /mikroskopi[ks]/i : key === "kesimpulan" ? /kesimpulan/i : key === "catatan" ? /catatan/i : key === "saran" ? /saran/i : null;
        if (!fieldRe) return "";
        let ta = Array.from(doc2.querySelectorAll("textarea")).find(
          (el) => fieldRe.test((el.getAttribute("name") || "") + " " + (el.getAttribute("id") || ""))
        );
        if (!ta) {
          for (const cell of Array.from(doc2.querySelectorAll("th, td"))) {
            const label = (cell.textContent || "").trim();
            if (label.length > 24 || !fieldRe.test(label)) continue;
            ta = cell.querySelector("textarea") || cell.nextElementSibling?.querySelector("textarea") || void 0;
            if (!ta && cell.parentElement) {
              const colIdx = Array.from(cell.parentElement.children).indexOf(cell);
              const nextRow = cell.parentElement.nextElementSibling;
              ta = nextRow?.children[colIdx]?.querySelector("textarea") || void 0;
            }
            if (ta) break;
          }
        }
        const raw = ta ? ta.value : "";
        if (!raw.trim()) return "";
        return raw;
      }
      async function overrideFromInput(info, secs) {
        const id = new URLSearchParams(window.location.search).get("id");
        if (!id) return;
        const isKlinis = (l) => /ket\w*\s*klinis/i.test(l);
        const isDokRs = (l) => /^dokter/i.test(l) || /^rs\b/i.test(l);
        const infoTargets = info.map(([l, v], i) => ({ label: l, value: v, idx: i })).filter((t) => isDokRs(t.label) ? !!t.value : isKlinis(t.label));
        const secTargets = secs.filter(
          (section) => section.items.length > 0 && ["makroskopik", "mikroskopik", "kesimpulan"].includes(normTitle(section.title)) && !/^[IVXLC]+\.\s/.test(section.items[0].trimStart())
        );
        const richTargets = secs.filter((s) => RICH_SECTIONS.includes(normTitle(s.title)));
        if (!infoTargets.length && !secTargets.length && !richTargets.length) return;
        const ctrl = new AbortController();
        const timer = window.setTimeout(() => ctrl.abort(), 6e3);
        try {
          const url = new URL(
            "/laboratorium/input-hasil/input-hasil-pa?id_lab=" + encodeURIComponent(id),
            window.location.href
          );
          const res = await fetch(url.toString(), {
            credentials: "same-origin",
            signal: ctrl.signal
          });
          if (!res.ok) {
            window.console.info("[paPrint] override: fetch input status " + res.status);
            return;
          }
          const html = await res.text();
          const doc2 = new DOMParser().parseFromString(html, "text/html");
          window.console.info(
            '[paPrint] override: input title="' + (doc2.title || "").slice(0, 60) + '" len=' + html.length + " fields=" + doc2.querySelectorAll("input, textarea, select").length
          );
          for (const section of richTargets) {
            const nt = normTitle(section.title);
            const inputHtml = extractInputRichHtml(doc2, section.title);
            if (!inputHtml.trim()) continue;
            const splitMap = splitRichHtmlByMarkers(inputHtml, section.title);
            const mainRaw = splitMap[nt] ?? inputHtml;
            if (RAW_HTML_SECTIONS.includes(nt)) {
              section.rawHtml = normalizeRichFragment(mainRaw);
            }
            for (const [k, v] of Object.entries(splitMap)) {
              if (k === nt || !v.trim()) continue;
              const target = secs.find((x) => normTitle(x.title) === k);
              if (target && RAW_HTML_SECTIONS.includes(k)) {
                target.rawHtml = normalizeRichFragment(v);
              }
            }
          }
          for (const section of secTargets) {
            const inputFirst = extractInputFirstLine(doc2, section.title);
            const match = inputFirst.match(/^([IVXLC]+\.)\s+(.+)$/i);
            if (!match) continue;
            const parsed = parseIndentedListLine(section.items[0]);
            const printBody = parsed.trimmed.trimStart();
            const normalizeComparable = (value) => value.replace(/\*\*|__|\*/g, "").trim().toLowerCase();
            const bodyPrefix = normalizeComparable(match[2]).slice(0, 24);
            if (bodyPrefix && normalizeComparable(printBody).startsWith(bodyPrefix)) {
              section.items[0] = "  ".repeat(parsed.indentLevel) + match[1].toUpperCase() + " " + printBody;
            }
          }
          for (const t of infoTargets) {
            if (isKlinis(t.label)) {
              const rawK = inputFieldValue(
                doc2,
                '#keterangan_klinis, textarea[name="keterangan_klinis"], input[name="keterangan_klinis"]'
              );
              const klinis = cleanPhpNoise(stripTags(rawK));
              window.console.info(
                "[paPrint] override: " + t.label + ' cetak="' + t.value + '" input="' + klinis + '"'
              );
              if (klinis && klinis !== t.value) info[t.idx][1] = klinis;
              continue;
            }
            const ctxRe = /^dokter/i.test(t.label) ? /dokter|pengirim|luar|dalam|rujuk/i : /rs\b|rumah\s*sakit|faskes|asal/i;
            const raw = originalValue(doc2, t.value, ctxRe);
            const orig = cleanPhpNoise(stripTags(raw || ""));
            window.console.info(
              "[paPrint] override: " + t.label + ' cetak="' + t.value + '" input="' + orig + '"'
            );
            if (orig && orig !== t.value) info[t.idx][1] = orig;
          }
        } catch {
          window.console.info("[paPrint] override: fetch gagal, pakai nilai server");
        } finally {
          window.clearTimeout(timer);
        }
      }
      await overrideFromInput(infoItems, sections).catch(() => {
      });
      const syncRawRomanMarker = (section) => {
        if (!section.rawHtml) return;
        const m = (section.items[0] || "").trimStart().match(/^([IVXLC]+\.)\s+(.+)$/i);
        if (!m) return;
        const wrap = document.createElement("div");
        wrap.innerHTML = section.rawHtml;
        const walker = document.createTreeWalker(wrap, NodeFilter.SHOW_TEXT);
        let node = walker.nextNode();
        while (node) {
          const text = node.nodeValue || "";
          if (text.trim()) {
            if (node.parentElement?.closest("li, ol, ul")) return;
            if (/^\s*[IVXLC]+\.\s+/.test(text)) return;
            const idx = text.search(/\S/);
            node.nodeValue = text.slice(0, idx) + m[1] + " " + text.slice(idx);
            section.rawHtml = wrap.innerHTML.trim();
            return;
          }
          node = walker.nextNode();
        }
      };
      for (const s of sections) syncRawRomanMarker(s);
      const sigTds = Array.from(document.querySelectorAll(".contentlab ~ div table td"));
      const sigTexts = sigTds.map((td) => txt(td)).filter(Boolean);
      const thanks = sigTexts[0] || "";
      const dateLine = sigTexts[1] || "";
      const qrSrc = document.querySelector(".contentlab ~ div table img")?.getAttribute("src") || "";
      const docName = sigTexts.find((t) => /^\(.*\)$/.test(t)) || sigTexts[2] || "";
      const nip = sigTexts.find((t) => /^nip\.?/i.test(t)) || sigTexts[3] || "";
      const exportHref = document.querySelector('a.tombol[href*="export"]')?.getAttribute("href") || window.location.href + "&export=word";
      const bodyScripts = Array.from(
        document.body.querySelectorAll("script")
      );
      const titleCase = (s) => s.toLowerCase().split(/\s+/).map((w) => w ? w.charAt(0).toUpperCase() + w.slice(1) : w).join(" ");
      const infoClean = infoItems.map(([l, v]) => {
        if (/^(cara|care)\s+peroleh(an)?$/i.test(l.trim())) return ["Cara Perolehan", v];
        if (!/^ruang/i.test(l)) return [l, v];
        const dedup = v.replace(/^poli\s+.+?-\s*(?=klinik)/i, "").trim() || v;
        const segDup = dedup.replace(/^(\S+)\s+-\s*(?=\1\b)/i, "").trim();
        const base = segDup || dedup;
        const segs = base.split(/\s+-\s*/);
        if (segs.length >= 3 && /rawat\s+inap/i.test(segs[1])) {
          const mid = titleCase(segs[1].trim());
          const rest = segs.slice(2).join(" - ").trim();
          const out = rest ? mid + " - " + rest : mid;
          if (out) return [l, out];
        }
        return [l, base];
      });
      const infoHtml = infoClean.map(
        ([l, v]) => '<div class="info-item"><div class="info-label">' + esc(l) + '</div><div class="info-colon">:</div><div class="info-value">' + esc(v) + "</div></div>"
      ).join("");
      const fmtItem = (it) => (
        // Baris ICD-O tampil bold seperti prototype (ICD-0: 8210/0 …).
        /^icd-?o\s*:/i.test(it) ? "<strong>" + applyInlineMarkdown(esc(it)) + "</strong>" : applyInlineMarkdown(esc(it))
      );
      const isCatatan = (t) => /^\*?catatan\b/i.test(t.trim());
      const isSaran = (t) => /^saran/i.test(t.trim());
      const isSide = (t) => isCatatan(t) || isSaran(t);
      const sideLabel = (t) => isSaran(t) ? "Saran:" : "Catatan:";
      const stripSideLabel = (it) => it.trimStart().replace(/^(catatan|saran)\s*:?\s*/i, "").trim();
      const parseSideItem = (it) => {
        const cleanedRaw = stripSideLabel(it);
        const parsedLine = parseIndentedListLine(cleanedRaw);
        const cleaned = parsedLine.trimmed;
        const mk = splitListMarker(cleaned);
        if (mk) {
          const level = mk[0] === "---" ? 2 : mk[0] === "--" ? 1 : parsedLine.indentLevel;
          return { marker: mk[0], text: mk[1], indent: level };
        }
        const mBullet = cleaned.match(/^([-•–—*]+)\s+(.+)$/);
        if (mBullet) {
          const level = mBullet[1] === "---" ? 2 : mBullet[1] === "--" ? 1 : parsedLine.indentLevel;
          return { marker: mBullet[1], text: mBullet[2].trim(), indent: level };
        }
        return { marker: "", text: cleaned.trim(), indent: parsedLine.indentLevel };
      };
      const noPA = infoClean.find(([l]) => /^no\.?pa/i.test(l))?.[1].replace(/[^a-zA-Z0-9]+/g, "-") || "tanpa-no";
      function dataUrl(src) {
        if (/^data:/i.test(src)) return Promise.resolve(src);
        const abs = new URL(src, window.location.href).href;
        return fetch(abs, { signal: AbortSignal.timeout(8e3), credentials: "same-origin" }).then((res) => {
          if (!res.ok) throw new Error("img " + res.status);
          return res.blob();
        }).then(
          (blob) => new Promise((resolve, reject) => {
            const fr = new FileReader();
            fr.onload = () => resolve(String(fr.result));
            fr.onerror = () => reject(fr.error);
            fr.readAsDataURL(blob);
          })
        ).catch(() => abs);
      }
      async function exportWord() {
        const r = resolveTypo(typo);
        const [logo, qr] = await Promise.all([
          dataUrl(logoSrc),
          qrSrc ? dataUrl(qrSrc) : Promise.resolve("")
        ]);
        let infoTbl = "";
        for (let r3 = 0; r3 < infoClean.length; r3 += 2) {
          const a2 = infoClean[r3];
          const b = infoClean[r3 + 1];
          infoTbl += "<tr><td>" + esc(a2[0]) + "</td><td>:</td><td>" + esc(a2[1]) + "</td>" + (b ? "<td>" + esc(b[0]) + "</td><td>:</td><td>" + esc(b[1]) + "</td>" : "<td></td><td></td><td></td>") + "</tr>";
        }
        let hasilDoc = "";
        const toWordRichHtml = (html, fs, lh, boldAll) => {
          const root = document.createElement("div");
          root.innerHTML = html.replace(
            /<(?:div|span)\b[^>]*class="[^"]*\brich-blank-line\b[^"]*"[^>]*>[\s\S]*?<\/(?:div|span)>/gi,
            "<br>&nbsp;<br>"
          );
          const cellStyle = `vertical-align:top;font-family:Arial,sans-serif;font-size:${fs}pt;line-height:${lh};${boldAll ? "font-weight:bold;" : ""}`;
          const formatListMarker = (listEl, idx) => {
            if (listEl.tagName === "UL") {
              return listEl.getAttribute("data-bullet") === "disc" ? "\u2022" : "-";
            }
            const start = parseInt(listEl.getAttribute("start") || "1", 10) || 1;
            const n = start + idx;
            const t = listEl.getAttribute("type") || (listEl.classList.contains("rich-roman") ? "I" : "1");
            if (t === "I") return `${n}.`;
            if (t === "i") return `${n}.`.toLowerCase();
            if (t === "A") return `${n}.`.toUpperCase();
            if (t === "a") return `${n}.`;
            return `${n}.`;
          };
          const convertList = (listEl) => {
            let tbl = '<table border="0" width="100%" cellspacing="0" cellpadding="0" style="width:100%;border-collapse:collapse;table-layout:fixed;mso-table-lspace:0pt;mso-table-rspace:0pt;margin:2pt 0 4pt 0;">';
            const items = Array.from(listEl.children).filter((c) => c.tagName === "LI");
            const colPt = listEl.tagName === "UL" ? Math.round(fs * 1.15) : Math.max(Math.round(fs * 1.9), Math.round(fs * (items.length >= 3 ? 2.4 : 2)));
            items.forEach((li, idx) => {
              let tr = "<tr>";
              const markerHTML = `${boldAll ? "<b>" : ""}${formatListMarker(listEl, idx)}${boldAll ? "</b>" : ""}`;
              const tdMark = `<td style="width:${colPt}pt;padding:0 0 3pt 0;${cellStyle}">${markerHTML}</td>`;
              const tdBody = `<td style="padding:0 0 3pt 0;${cellStyle}text-align:justify;">`;
              let bodyHtml = "";
              Array.from(li.childNodes).forEach((child) => {
                if (child.tagName === "OL" || child.tagName === "UL") {
                  bodyHtml += convertList(child);
                } else if (child.tagName === "P") {
                  const p = child.cloneNode(true);
                  p.style.cssText = `margin:0 0 2pt 0;${boldAll ? "font-weight:bold;" : ""}`;
                  bodyHtml += "<p>" + p.innerHTML + "</p>";
                } else {
                  bodyHtml += child.cloneNode(true).outerHTML;
                }
              });
              tr += tdMark;
              tr += `${tdBody}${bodyHtml}</td>`;
              tr += "</tr>";
              tbl += tr;
            });
            return tbl;
          };
          root.querySelectorAll(":scope > ol, :scope > ul").forEach((el) => {
            el.outerHTML = convertList(el);
          });
          return root.innerHTML;
        };
        for (const s of sections) {
          if (isSide(s.title)) {
            const rows = s.items.length ? s.items : ["Tidak ada"];
            const label = isSaran(s.title) ? "SARAN" : "CATATAN";
            const bodyHtml = rows.map((it) => {
              const parsed = parseSideItem(it);
              const text = parsed.text || "Tidak ada";
              const marker = parsed.marker;
              const displayMarker = marker === "---" || marker === "--" ? "-" : marker;
              const prefix = marker ? displayMarker + " " : "";
              const indent = ' style="margin-left:22pt;"';
              return "<div" + indent + "><b>" + esc(prefix) + applyInlineMarkdown(esc(text)) + "</b></div>";
            }).join("");
            hasilDoc += '<p style="margin:12pt 0 0 0;font-size:' + r.judul.fs + "pt;line-height:" + r.judul.lh + ';"><b><u>' + label + '</u></b></p><div style="margin:0 0 6pt 0;font-size:' + r.isi.fs + "pt;line-height:" + r.isi.lh + ';font-weight:bold;text-align:justify;">' + bodyHtml + "</div>";
            continue;
          }
          if (s.bare) {
            s.items.forEach((it, i) => {
              hasilDoc += '<p style="margin:' + (i === 0 ? "12pt" : "0") + " 0 6pt 0;font-size:" + r.isi.fs + "pt;line-height:" + r.isi.lh + ';"><b>' + esc(it.toUpperCase()) + "</b></p>";
            });
            continue;
          }
          const uOn = ["makroskopik", "mikroskopik", "kesimpulan", "icdo"].includes(
            normTitle(s.title)
          );
          hasilDoc += '<p style="margin:12pt 0 0 0;font-size:' + r.judul.fs + "pt;line-height:" + r.judul.lh + ';"><b>' + (uOn ? "<u>" : "") + esc(s.title.toUpperCase()) + (uOn ? "</u>" : "") + "</b></p>";
          const isKesimpulan = normTitle(s.title) === "kesimpulan";
          const isIcdo = normTitle(s.title) === "icdo";
          const boldAll = isIcdo || isKesimpulan;
          const hasRomanSibling = s.items.some(
            (sibling) => /^[IVXLC]+\.\s+/i.test(parseIndentedListLine(sibling).trimmed)
          );
          const fs = isKesimpulan ? r.kesimpulan.fs : r.isi.fs;
          const lh = isKesimpulan ? r.kesimpulan.lh : r.isi.lh;
          if (s.rawHtml !== void 0) {
            hasilDoc += '<div style="margin:0 0 6pt 0;font-size:' + fs + "pt;line-height:" + lh + ";text-align:justify;" + (boldAll ? "font-weight:bold;" : "") + '">' + toWordRichHtml(s.rawHtml, fs, lh, boldAll) + "</div>";
            continue;
          }
          s.items.forEach((it, i) => {
            const parsed = parseIndentedListLine(it);
            const itemText = parsed.trimmed;
            const mk = splitListMarker(itemText);
            const isTripleDash = mk?.[0] === "---";
            const isDoubleDash = mk?.[0] === "--";
            const isSingleDash = mk !== null && /^[-•–—*]$/.test(mk[0]);
            const isSubDash = hasRomanSibling && parsed.indentLevel === 0 && isSingleDash;
            const effectiveIndent = isTripleDash ? hasRomanSibling ? 3 : 2 : isDoubleDash ? hasRomanSibling ? 2 : 1 : isSubDash ? 1 : parsed.indentLevel;
            const hasNumberedSibling = s.items.some((sibling) => {
              const siblingParsed = parseIndentedListLine(sibling);
              return /^[\dIVXLCa-z]+[.)]\s+/i.test(siblingParsed.trimmed);
            });
            const isPara = s.para.includes(i);
            const isNestedDash = mk?.[0] === "--" || mk?.[0] === "---";
            const dashOnly = s.items.length === 1 && effectiveIndent === 0 && mk !== null && /^[-•–—*]$/.test(mk[0]) && !hasNumberedSibling;
            const displayText = isNestedDash ? "- " + (mk?.[1] ?? itemText) : itemText;
            const plain = dashOnly ? stripSideLabel(itemText).replace(/^[-•–—*]+\s*/, "").trim() || mk[1] : displayText;
            const body = boldAll ? "<b>" + applyInlineMarkdown(esc(plain)) + "</b>" : fmtItem(plain);
            const isIntro = !mk && (/:\s*$/.test(itemText) && i + 1 < s.items.length && !!splitListMarker(s.items[i + 1]) && s.para.includes(i + 1) || isPara && effectiveIndent === 0);
            const hang = mk && !dashOnly ? `margin-left:${18 + effectiveIndent * 18}pt;text-indent:-18pt;` : effectiveIndent > 0 && !isIntro ? `margin-left:${effectiveIndent * 18}pt;` : "";
            hasilDoc += '<p style="margin:' + (isPara ? "10pt" : "0") + " 0 6pt 0;font-size:" + fs + "pt;line-height:" + lh + ";text-align:justify;" + hang + '">' + body + "</p>";
          });
        }
        const doc = '<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40"><head><meta charset="utf-8"><title>' + esc(judul) + '</title></head><body style="font-family:Arial,sans-serif;font-size:' + r.isi.fs + "pt;line-height:" + r.isi.lh + ';"><table border="0" width="100%" cellspacing="0" cellpadding="4"><tr><td width="110" valign="middle"><img src="' + logo + '" width="90"></td><td align="center">' + kopLines.slice(0, 3).map((l) => '<b style="font-size:' + r.kop.fs + 'pt;">' + esc(l) + "</b>").join("<br>") + '<br><span style="font-size:' + r.alamatFs + 'pt;">' + addrLines.map((l) => esc(l)).join("<br>") + '</span></td></tr></table><hr><p align="center" style="font-size:' + r.judulLapFs + 'pt;"><b><u>' + esc(judul.toUpperCase()) + '</u></b></p><table border="0" cellspacing="0" cellpadding="2" style="font-size:' + r.pasien.fs + "pt;line-height:" + r.pasien.lh + ';">' + infoTbl + "</table>" + hasilDoc + '<table border="0" width="100%" cellspacing="0" cellpadding="0" style="font-size:' + r.ttd.fs + "pt;line-height:" + r.ttd.lh + ';"><tr><td width="60%"></td><td align="center"><p style="margin:0 0 6pt 0;">' + esc(thanks) + '</p><p style="margin:0 0 6pt 0;">' + esc(dateLine) + "</p>" + (qr ? '<p style="margin:0 0 6pt 0;"><img src="' + qr + '" width="80" height="80"></p>' : "") + '<p style="margin:0 0 6pt 0;"><b>' + esc(docName) + '</b></p><p style="margin:0 0 6pt 0;">' + esc(nip) + "</p></td></tr></table></body></html>";
        const blob = new Blob(["\uFEFF" + doc], { type: "application/msword" });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = "Hasil-PA-" + noPA + ".doc";
        document.body.appendChild(a);
        a.click();
        window.setTimeout(() => {
          URL.revokeObjectURL(a.href);
          a.remove();
        }, 4e3);
      }
      const hasilHtml = sections.map((s) => {
        if (isSide(s.title)) {
          const label = sideLabel(s.title).replace(/:$/, "");
          const rows = s.items.length ? s.items : ["Tidak ada"];
          const sideBody = rows.map((it, i) => {
            const paraCls = s.para.includes(i) ? " item-para" : "";
            const parsed = parseSideItem(it);
            const text = parsed.text || "Tidak ada";
            const marker = parsed.marker;
            const level = marker === "---" || marker === "--" ? marker === "---" ? 2 : 1 : parsed.indent;
            const displayMarker = marker === "---" || marker === "--" ? "-" : marker;
            const indentStyle = level > 0 ? ` style="margin-left:${level * 2.8}ch;"` : "";
            return '<div class="catatan-item' + (marker ? " has-marker" : "") + paraCls + '"' + indentStyle + ">" + (marker ? '<span class="catatan-dash"><strong>' + esc(displayMarker) + "</strong></span>" : "") + "<span><strong>" + applyInlineMarkdown(esc(text)) + "</strong></span></div>";
          }).join("");
          return '<div class="section-catatan"><span class="catatan-label">' + esc(label.toUpperCase()) + ':</span><div class="catatan-list">' + sideBody + "</div></div>";
        }
        const isKesimpulan = normTitle(s.title) === "kesimpulan";
        const isIcdo = normTitle(s.title) === "icdo";
        const boldAll = isIcdo || isKesimpulan;
        const hasRomanSibling = s.items.some(
          (sibling) => /^[IVXLC]+\.\s+/i.test(parseIndentedListLine(sibling).trimmed)
        );
        let isi;
        if (s.rawHtml !== void 0 && !s.bare) {
          isi = '<div class="section-isi rich-html' + (isKesimpulan ? " section-kesimpulan" : "") + '">' + s.rawHtml + "</div>";
        } else {
          isi = '<div class="' + (s.bare ? "section-isi section-isi-bare" : "section-isi") + (isKesimpulan ? " section-kesimpulan" : "") + (isIcdo && !s.bare ? " section-icdo" : "") + '">' + s.items.map((it, i) => {
            const paraCls = s.para.includes(i) ? " item-para" : "";
            const parsed = parseIndentedListLine(it);
            const itemText = parsed.trimmed;
            const mk = splitListMarker(itemText);
            const isTripleDash = mk?.[0] === "---";
            const isDoubleDash = mk?.[0] === "--";
            const isSingleDash = mk !== null && /^[-•–—*]$/.test(mk[0]);
            const isSubDash = hasRomanSibling && parsed.indentLevel === 0 && isSingleDash;
            const effectiveIndent = s.bare || isIcdo ? 0 : isTripleDash ? hasRomanSibling ? 3 : 2 : isDoubleDash ? hasRomanSibling ? 2 : 1 : isSubDash ? 1 : parsed.indentLevel;
            const indentStyle = effectiveIndent > 0 ? ` style="margin-left:${effectiveIndent * 2.8}ch;"` : "";
            const isIntro = !mk && (/:\s*$/.test(itemText) && i + 1 < s.items.length && !!splitListMarker(s.items[i + 1]) && s.para.includes(i + 1) || !!paraCls && effectiveIndent === 0);
            const hasNumberedSibling = s.items.some((sibling) => {
              const siblingParsed = parseIndentedListLine(sibling);
              return /^[\dIVXLCa-z]+[.)]\s+/i.test(siblingParsed.trimmed);
            });
            const hideSingleBullet = s.items.length === 1 && effectiveIndent === 0 && /^[-•–—*]$/.test(mk?.[0] || "") && !hasNumberedSibling;
            if (mk && !hideSingleBullet) {
              const isNestedDash = mk[0] === "--" || mk[0] === "---";
              const displayMarker = isNestedDash ? "-" : mk[0];
              const rest = boldAll ? "<strong>" + applyInlineMarkdown(esc(mk[1])) + "</strong>" : fmtItem(mk[1]);
              return '<div class="item-list has-marker' + (isSubDash ? " sub-dash" : "") + paraCls + '"' + indentStyle + '><span class="item-marker">' + (boldAll ? "<strong>" + esc(displayMarker) + "</strong>" : esc(displayMarker)) + "</span><span>" + rest + "</span></div>";
            }
            return '<div class="item-list' + paraCls + (isIntro ? " item-intro item-flush" : "") + '"' + indentStyle + ">" + (boldAll ? "<strong>" + applyInlineMarkdown(esc(itemText)) + "</strong>" : fmtItem(itemText)) + "</div>";
          }).join("") + "</div>";
        }
        if (s.bare) return isi;
        const nt = normTitle(s.title);
        const u = ["makroskopik", "mikroskopik", "kesimpulan", "icdo"].includes(nt) ? " u" : "";
        const icls = nt === "icdo" ? " i" : "";
        return '<div class="section-judul' + u + icls + '">' + esc(s.title) + "</div>" + isi;
      }).join("");
      document.body.innerHTML = '<a href="' + esc(exportHref) + '" class="btn-back" id="btn-word">Export Word</a><span id="SCETAK"><button onclick="cetak()" class="btn-print">Cetak Dokumen</button></span><button type="button" class="no-print" id="btn-typo" title="Atur font & spasi cetakan">\u2699\uFE0F Gaya</button><div class="t-typo no-print" id="ext-pa-typo" hidden></div><div class="page-a4"><div class="head-cetak"><div id="logo"><img src="' + esc(logoSrc) + '" alt="Logo"></div><div class="kop-text">' + kopLines.slice(0, 3).map((l) => '<h1 class="kop-atas">' + esc(l) + "</h1>").join("") + '<div class="kop-alamat">' + addrLines.map((l) => esc(l)).join("<br>") + '</div></div></div><hr class="kop-hr"><div class="head-cetak-instansi">' + esc(judul) + '</div><div class="patient-info-container">' + infoHtml + '</div><div class="hasil-pa">' + hasilHtml + '</div><div class="ttd-container clearfix"><div class="ttd-box"><p>' + esc(thanks) + "</p><p>" + esc(dateLine) + "</p>" + (qrSrc ? '<img src="' + esc(qrSrc) + '" alt="QR Code TTD">' : "") + '<p style="font-weight: bold; margin-bottom: 0;">' + esc(docName) + '</p><p style="margin-top: 2px;">' + esc(nip) + "</p></div></div></div>";
      bodyScripts.forEach((s) => document.body.appendChild(s));
      document.querySelector("#btn-word")?.addEventListener("click", (e) => {
        e.preventDefault();
        exportWord().catch(() => {
          window.location.href = exportHref;
        });
      });
      const renderTypoPanel = () => {
        const panel = document.getElementById("ext-pa-typo");
        if (!panel) return;
        const row = (gkey, field, label, min, max, step, val, unit) => "<label>" + esc(label) + '<input type="range" data-g="' + esc(gkey) + '" data-f="' + field + '" min="' + min + '" max="' + max + '" step="' + step + '" value="' + val + '"><output data-o="' + esc(gkey + "-" + field) + '">' + esc(String(val) + unit) + "</output></label>";
        panel.innerHTML = "<h4>Gaya Cetakan PA</h4>" + TYPO_GROUPS.map(
          (g) => '<div class="t-typo-group"><strong>' + esc(g.label) + '</strong><div class="t-typo-row">' + row(g.key, "fs", "Font (pt)", 4, 20, 0.5, typo[g.key].fs, "pt") + row(g.key, "lh", "Spasi baris", 0.5, 2.5, 0.05, typo[g.key].lh, "") + "</div></div>"
        ).join("") + '<div class="t-typo-actions"><button type="button" data-act="save" class="primary">Simpan</button><button type="button" data-act="reset">Reset</button></div><div class="t-typo-note" data-note></div>';
        panel.querySelectorAll('input[type="range"]').forEach((el) => {
          const input = el;
          input.addEventListener("input", () => {
            const gk = input.dataset.g;
            const fd = input.dataset.f;
            if (!gk || !fd || !typo[gk]) return;
            typo[gk][fd] = Number(input.value);
            applyTypo();
            const out = panel.querySelector(`output[data-o="${gk}-${fd}"]`);
            if (out) out.textContent = input.value + (fd === "fs" ? "pt" : "");
          });
        });
        const note = panel.querySelector("[data-note]");
        panel.querySelector('[data-act="save"]')?.addEventListener("click", () => {
          const ok = saveTypo(typoStore(), typo);
          if (note) note.textContent = ok ? "Tersimpan \u2713" : "Gagal menyimpan";
        });
        panel.querySelector('[data-act="reset"]')?.addEventListener("click", () => {
          resetTypo(typoStore());
          typo = loadTypo(typoStore());
          applyTypo();
          renderTypoPanel();
          if (note) {
            const n2 = panel.querySelector("[data-note]");
            if (n2) n2.textContent = "Kembali ke default \u2713";
          }
        });
      };
      document.querySelector("#btn-typo")?.addEventListener("click", () => {
        const panel = document.getElementById("ext-pa-typo");
        if (!panel) return;
        const willOpen = panel.hidden;
        if (willOpen) renderTypoPanel();
        panel.hidden = !willOpen;
      });
      document.head.querySelectorAll('style, link[rel="stylesheet"]').forEach((el) => el.remove());
      const STYLE_ID = "ext-pa-print-style";
      if (!document.getElementById(STYLE_ID)) {
        const s = document.createElement("style");
        s.id = STYLE_ID;
        s.textContent = `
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

        /* Baris tanpa penomoran tetap rata kiri (jangan auto-tab).
           Untuk geser kanan manual tanpa nomor/poin gunakan sintaks:
           "> teks" (level 1), ">> teks" (level 2), atau indent spasi. */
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
      `;
        document.head.appendChild(s);
      }
    }
    const t0 = Date.now();
    const iv = window.setInterval(() => {
      if (document.documentElement.getAttribute("data-ext-pa-print") === "1") {
        window.clearInterval(iv);
        apply().catch(() => {
        });
      } else if (Date.now() - t0 > 5e3) {
        window.clearInterval(iv);
      }
    }, 200);
  });
})();
