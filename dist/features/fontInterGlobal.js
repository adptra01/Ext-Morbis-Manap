"use strict";
var __morbis_feature = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // src/features/fontInterGlobal.ts
  var fontInterGlobal_exports = {};
  __export(fontInterGlobal_exports, {
    isAppLogoClick: () => isAppLogoClick,
    isPrintPagePath: () => isPrintPagePath,
    logoHomeUrl: () => logoHomeUrl
  });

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

  // src/features/fontInterGlobal.ts
  whenFeatureEnabled("fontInterGlobal", function() {
    const SID = "ext-font-inter-global";
    if (!document.getElementById(SID)) {
      let fontFace = "";
      try {
        if (typeof chrome !== "undefined" && chrome.runtime?.getURL) {
          fontFace = `@font-face{font-family:'Inter';src:url("` + chrome.runtime.getURL("assets/fonts/InterVariable.woff2") + `") format('woff2');font-weight:100 900;font-style:normal;font-display:swap;}`;
        }
      } catch {
      }
      const s = document.createElement("style");
      s.id = SID;
      s.textContent = fontFace + "*:not(i):not(.fa):not(.fas):not(.far):not(.fab):not(.ms):not([class*='material-symbols']):not([class*='icofont']):not(.glyphicon){font-family:'Inter',system-ui,-apple-system,'Segoe UI',Arial,sans-serif !important;}.leafribbon .asseticon p{font-weight:700 !important;}";
      (document.head || document.documentElement).appendChild(s);
    }
    const ROOT = document.documentElement;
    if (!ROOT.hasAttribute("data-ext-font-logo-bound")) {
      ROOT.setAttribute("data-ext-font-logo-bound", "1");
      document.addEventListener(
        "click",
        (e) => {
          if (isPrintPagePath(window.location.pathname)) return;
          if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
          if (!isAppLogoClick(e.target)) return;
          e.preventDefault();
          window.location.href = logoHomeUrl(window.location.origin);
        },
        true
      );
    }
  });
  function isPrintPagePath(pathname) {
    const p = pathname.toLowerCase().replace(/[?#].*$/, "");
    return /(^|\/)(print|all-cetak)(\/|$)/.test(p);
  }
  function logoHomeUrl(origin) {
    return origin.replace(/\/+$/, "") + "/";
  }
  function logoAssetPathname(src) {
    if (!src) return null;
    try {
      return new URL(src, window.location.origin).pathname.toLowerCase();
    } catch {
      return null;
    }
  }
  function isAppLogoClick(target) {
    if (!(target instanceof Element)) return false;
    if (target.closest(".mainmodule")) return false;
    const anchor = target.closest("a");
    const img = target.closest("img") || anchor?.querySelector("img") || null;
    if (!img) return false;
    const src = img.getAttribute("src") || "";
    if (/logout/i.test(src)) return false;
    if (anchor && /logout/i.test(anchor.getAttribute("href") || "")) return false;
    const pathname = logoAssetPathname(src);
    if (!pathname || !pathname.endsWith("/logo.svg")) return false;
    return img.getAttribute("alt") === "Morbis" || !!img.closest(".logo");
  }
  return __toCommonJS(fontInterGlobal_exports);
})();
