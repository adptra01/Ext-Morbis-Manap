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

  // src/features/batchUploadUrl.ts
  var batchUploadUrl_exports = {};
  __export(batchUploadUrl_exports, {
    bytesEqual: () => bytesEqual,
    currentDocumentVisit: () => currentDocumentVisit,
    filterMoveDocuments: () => filterMoveDocuments,
    findDuplicateByName: () => findDuplicateByName,
    findExistingDuplicate: () => findExistingDuplicate,
    moveDocumentToVisit: () => moveDocumentToVisit,
    normalizeDocName: () => normalizeDocName,
    parseDocumentRowsFromHtml: () => parseDocumentRowsFromHtml,
    resolveNorm: () => resolveNorm,
    serializeEditDocumentForm: () => serializeEditDocumentForm
  });

  // src/features/shared/types.ts
  function getMorbisGlobals() {
    return window;
  }

  // src/features/shared/batchUtils.ts
  var BATCH_UTILS_STYLE_ID = "ext-batch-shared-style";
  function injectSharedCSS() {
    if (document.getElementById(BATCH_UTILS_STYLE_ID)) return;
    const style = document.createElement("style");
    style.id = BATCH_UTILS_STYLE_ID;
    style.textContent = `
    .ext-modal-content {
      background: #ffffff; border-radius: 16px; padding: 28px 32px;
      max-width: 860px; width: 95%; max-height: 85vh; overflow-y: auto;
      box-shadow: 0 4px 6px -1px rgba(0,0,0,0.04), 0 20px 40px -15px rgba(0,0,0,0.08);
      margin: auto; font-family: 'Inter', system-ui, -apple-system, sans-serif;
    }
    .ext-modal-content * { font-family: 'Inter', system-ui, -apple-system, sans-serif; }

    .ext-modal-header {
      display: flex; justify-content: space-between; align-items: center;
      margin-bottom: 20px; padding-bottom: 14px;
      border-bottom: 1px solid #f1f5f9;
    }
    .ext-modal-header h3 {
      margin: 0; font-size: 18px; color: #0f172a; font-weight: 700;
      letter-spacing: -0.3px;
    }

    .ext-modal-close {
      width: 36px; height: 36px; font-size: 18px; color: #94a3b8;
      border-radius: 10px; background: #f8fafc; border: 1px solid #e2e8f0;
      cursor: pointer; display: flex; align-items: center; justify-content: center;
      font-weight: 500; transition: all 0.15s ease;
    }
    .ext-modal-close:hover { background: #fef2f2; color: #dc2626; border-color: #fecaca; transform: scale(1.05); }
    .ext-modal-close:active { transform: scale(0.95); }

    /* Base styles for batch modals (upload + delete). Same class is used by
       both features so opening one closes the other; CSS must live here in
       shared utils or a role-gated feature (delete off, upload on) renders
       an unstyled, non-fixed modal. */
    .ext-batch-delete-modal {
      position: fixed; top: 0; left: 0; width: 100%; height: 100%;
      background: rgba(15,23,42,0.45); display: none; z-index: 10000;
      align-items: center; justify-content: center;
      backdrop-filter: blur(2px); -webkit-backdrop-filter: blur(2px);
    }
    .ext-batch-delete-modal.show { display: flex; }

    .ext-modal-buttons {
      margin-top: 20px; display: flex; gap: 10px; justify-content: flex-end;
    }

    .ext-btn {
      padding: 10px 22px; border: none; border-radius: 10px; cursor: pointer;
      font-size: 13px; font-weight: 600; transition: all 0.15s ease;
      letter-spacing: -0.1px; display: inline-flex; align-items: center; gap: 7px;
    }
    .ext-btn:active { transform: scale(0.97); }

    .ext-btn-primary { background: #2563eb; color: white; }
    .ext-btn-primary:hover { background: #1d4ed8; box-shadow: 0 4px 12px rgba(37,99,235,0.2); }
    .ext-btn-primary:disabled { opacity: 0.4; cursor: not-allowed; box-shadow: none; transform: none; }

    .ext-btn-secondary { background: #ffffff; color: #334155; border: 1px solid #e2e8f0; }
    .ext-btn-secondary:hover { background: #f8fafc; border-color: #cbd5e1; }
    .ext-btn-secondary:disabled { opacity: 0.4; cursor: not-allowed; transform: none; }

    .ext-btn-danger { background: #ef4444; color: white; }
    .ext-btn-danger:hover { background: #dc2626; box-shadow: 0 4px 12px rgba(239,68,68,0.2); }
    .ext-btn-danger:disabled { opacity: 0.4; cursor: not-allowed; box-shadow: none; transform: none; }
    .ext-btn-danger.disabled { opacity: 0.4; cursor: not-allowed; box-shadow: none; }

    .ext-btn-purple {
      background: #f5f3ff; color: #7c3aed; border: 1px solid #ddd6fe;
    }
    .ext-btn-purple:hover { background: #7c3aed; color: white; border-color: #7c3aed; box-shadow: 0 4px 12px rgba(124,58,237,0.2); }
    .ext-btn-purple:disabled { opacity: 0.4; cursor: not-allowed; box-shadow: none; transform: none; }

    .ext-warning-box {
      background: #fff7ed; border: 1px solid #fed7aa; border-radius: 12px;
      padding: 16px 18px; margin-bottom: 20px; color: #9a3412;
      font-size: 13px; line-height: 1.6;
    }
    .ext-warning-box strong { color: #7c2d12; }

    .ext-search-input {
      width: 100%; padding: 10px 14px; font-size: 13px;
      border: 1px solid #e2e8f0; border-radius: 10px; outline: none;
      color: #1e293b; background: #f8fafc; box-sizing: border-box;
      pointer-events: auto;
      transition: border-color 0.15s ease, box-shadow 0.15s ease;
    }
    .ext-search-input:focus { border-color: #94a3b8; box-shadow: 0 0 0 3px rgba(148,163,184,0.1); background: #fff; }
    .ext-search-input::placeholder { color: #94a3b8; }

    .ext-status-badge {
      font-size: 10px; padding: 3px 10px; background: #f1f5f9;
      border-radius: 20px; color: #475569; font-weight: 600;
      white-space: nowrap; border: 1px solid #e2e8f0;
      letter-spacing: 0.2px;
    }
    .ext-status-badge[data-status="success"] { background: #ecfdf5; color: #065f46; border-color: #a7f3d0; }
    .ext-status-badge[data-status="error"] { background: #fef2f2; color: #991b1b; border-color: #fecaca; }
    .ext-status-badge[data-status="deleting"] { background: #fffbeb; color: #92400e; border-color: #fde68a; }
    .ext-status-badge[data-status="warning"] { background: #fffbeb; color: #92400e; border-color: #fde68a; }

    .ext-modal-content input,
    .ext-modal-content textarea,
    .ext-modal-content select,
    .ext-modal-content button {
      pointer-events: auto !important;
    }

    .ext-checkbox {
      margin-top: 4px; cursor: pointer; accent-color: #2563eb;
      width: 20px; height: 20px; flex-shrink: 0; border-radius: 4px;
    }

    .ext-checkbox-label {
      display: flex; gap: 12px; align-items: flex-start;
      cursor: pointer; flex: 1; min-width: 0;
    }

    .ext-delete-preview-item {
      padding: 12px 16px; border-bottom: 1px solid #f1f5f9; font-size: 12px;
      display: flex; gap: 12px; align-items: flex-start;
      background: #fff; transition: background-color 0.15s ease;
    }
    .ext-delete-preview-item:hover { background: #f8fafc; }
    .ext-delete-preview-item.selected {
      background: #fef2f2; border-left: 3px solid #ef4444;
    }

    .ext-delete-preview-btn {
      padding: 7px 14px; background: #f8fafc; color: #475569;
      border: 1px solid #e2e8f0; border-radius: 8px; font-size: 11px;
      font-weight: 600; cursor: pointer; white-space: nowrap;
      display: inline-flex; align-items: center; gap: 5px;
      transition: all 0.15s ease;
    }
    .ext-delete-preview-btn:hover { background: #475569; color: white; border-color: #475569; }
    .ext-delete-preview-btn:active { transform: scale(0.97); }
    .ext-delete-preview-btn:disabled { opacity: 0.4; cursor: not-allowed; }

    .ext-delete-single-btn {
      width: 32px; height: 32px; color: #dc2626; border-radius: 8px;
      background: #fef2f2; border: 1px solid #fecaca;
      cursor: pointer; display: flex; align-items: center; justify-content: center;
      transition: all 0.15s ease; flex-shrink: 0;
    }
    .ext-delete-single-btn:hover { background: #dc2626; color: white; border-color: #dc2626; }
    .ext-delete-single-btn:active { transform: scale(0.93); }

    .progress-fill {
      height: 100%; background: #2563eb; width: 0%;
      border-radius: 2px; transition: width 0.3s cubic-bezier(0.16, 1, 0.3, 1);
    }

    .ext-preview-item {
      padding: 5px 0; border-bottom: 1px solid #f1f5f9; font-size: 12px;
    }
    .ext-preview-item.success { color: #059669; }
    .ext-preview-item.error { color: #dc2626; }
    .ext-preview-item.pending { color: #64748b; }
  `;
    document.head.appendChild(style);
  }
  var Icons = {
    search: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>`,
    trash: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>`,
    xClose: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>`,
    warning: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m21.73 18-8-14a2 2 0 00-3.48 0l-8 14A2 2 0 004 21h16a2 2 0 001.73-3Z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>`,
    eye: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>`,
    refresh: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 11-9-9c2.52 0 4.93 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/></svg>`,
    upload: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>`,
    file: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>`,
    check: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`,
    arrowRight: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>`
  };
  async function showInlinePreviewSafe(url, filename) {
    try {
      const response = await fetch(url, { method: "GET", mode: "cors", credentials: "omit" });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const blob = await response.blob();
      const blobUrl = URL.createObjectURL(blob);
      showInlinePreview(blobUrl, filename, url, () => URL.revokeObjectURL(blobUrl));
    } catch {
      showInlinePreview(url, filename, url);
    }
  }
  var activePreviewClose = null;
  function showInlinePreview(previewUrl, filename, originalUrl, onCleanup) {
    if (activePreviewClose) activePreviewClose();
    const ext = filename.toLowerCase().split(".").pop() || "";
    const isPdf = ext === "pdf";
    const isImage = ["jpg", "jpeg", "png", "gif", "webp"].includes(ext);
    const modal = document.createElement("div");
    modal.id = "ext-inline-preview-modal";
    modal.style.cssText = "position:fixed !important;top:0 !important;left:0 !important;width:100vw !important;height:100vh !important;background:rgba(15,23,42,0.88) !important;z-index:10001 !important;display:flex !important;align-items:center !important;justify-content:center !important;flex-direction:column !important;padding:20px !important;box-sizing:border-box !important;backdrop-filter:blur(8px) !important;-webkit-backdrop-filter:blur(8px) !important;";
    let contentHtml;
    if (isPdf)
      contentHtml = `<iframe id="ext-inline-preview-iframe" src="${previewUrl}" style="width:100%;height:100%;border:none;display:block;border-radius:12px;"></iframe>`;
    else if (isImage)
      contentHtml = `<img id="ext-inline-preview-img" src="${previewUrl}" alt="Image Preview" style="width:100%;height:100%;border:none;display:block;object-fit:contain;border-radius:12px;">`;
    else
      contentHtml = `<div style="display:flex;align-items:center;justify-content:center;height:100%;font-size:15px;color:#64748b;background:#f8fafc;flex-direction:column;gap:16px;border-radius:12px;">${Icons.file}<div>Preview not available for this format</div></div>`;
    const safeFilename = filename.replace(/"/g, "&quot;").replace(/</g, "&lt;");
    modal.innerHTML = `
    <div style="position:absolute;top:20px;right:20px;display:flex;gap:10px;align-items:center;background:rgba(15,23,42,0.8);padding:10px 16px;border-radius:12px;backdrop-filter:blur(12px);z-index:10002;border:1px solid rgba(255,255,255,0.1);">
      <span style="color:#e2e8f0;font-size:13px;max-width:320px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:500;">${safeFilename}</span>
      <button id="ext-preview-newtab" style="padding:7px 14px;background:#3b82f6;color:white;border:none;border-radius:8px;cursor:pointer;font-size:12px;font-weight:600;transition:background 0.15s ease;display:inline-flex;align-items:center;gap:6px;">${Icons.arrowRight} Open Tab</button>
      <button id="ext-preview-close" style="padding:7px 12px;background:rgba(255,255,255,0.1);color:#e2e8f0;border:1px solid rgba(255,255,255,0.15);border-radius:8px;cursor:pointer;font-size:16px;font-weight:500;transition:all 0.15s ease;line-height:1;">${Icons.xClose}</button>
    </div>
    <div style="width:clamp(400px,90vw,1200px);height:clamp(300px,90vh,800px);background:white;border-radius:16px;box-shadow:0 25px 60px rgba(0,0,0,0.4);overflow:hidden;position:relative;">${contentHtml}</div>
  `;
    document.body.appendChild(modal);
    let closed = false;
    let loadCheck;
    const keyHandler = (ev) => {
      if (ev.key === "Escape") close();
    };
    const close = () => {
      if (closed) return;
      closed = true;
      if (activePreviewClose === close) activePreviewClose = null;
      if (onCleanup) onCleanup();
      document.removeEventListener("keydown", keyHandler);
      if (loadCheck !== void 0) clearInterval(loadCheck);
      modal.remove();
    };
    activePreviewClose = close;
    document.getElementById("ext-preview-close")?.addEventListener("click", close);
    document.getElementById("ext-preview-newtab")?.addEventListener("click", () => {
      window.open(originalUrl || previewUrl, "_blank");
      close();
    });
    modal.addEventListener("click", (e) => {
      if (e.target === modal) close();
    });
    document.addEventListener("keydown", keyHandler);
    if (isPdf || isImage) {
      loadCheck = window.setInterval(() => {
        const loaded = isPdf ? document.getElementById("ext-inline-preview-iframe")?.getAttribute("src") : document.getElementById("ext-inline-preview-img")?.complete;
        if (loaded) {
          const container = modal.querySelector(".ext-inline-preview-loading");
          if (container) container.remove();
          clearInterval(loadCheck);
        }
      }, 500);
    }
  }
  function confirmLegacy(opts) {
    return new Promise((resolve) => {
      injectSharedCSS();
      const variantClass = opts.variant === "danger" ? "ext-btn-danger" : "ext-btn-primary";
      const overlay = document.createElement("div");
      overlay.style.cssText = "position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;background:rgba(15,23,42,0.55);backdrop-filter:blur(2px);";
      overlay.innerHTML = `
      <div class="ext-modal-content" style="max-width:480px;">
        <div class="ext-modal-header">
          <h3></h3>
          <button class="ext-modal-close">&times;</button>
        </div>
        <div class="ext-confirm-body" style="font-size:14px;color:#334155;line-height:1.6;"></div>
        <div class="ext-modal-buttons">
          ${opts.hideCancel ? "" : `<button class="ext-btn ext-btn-secondary" data-ext-cancel>${opts.cancelLabel ?? "Batal"}</button>`}
          <button class="ext-btn ${variantClass}" data-ext-ok>${opts.okLabel ?? "Lanjut"}</button>
        </div>
      </div>`;
      overlay.querySelector("h3").textContent = opts.title;
      const body = overlay.querySelector(".ext-confirm-body");
      if (opts.message) {
        opts.message.split("\n").forEach((line, i) => {
          if (i > 0) body.appendChild(document.createElement("br"));
          body.appendChild(document.createTextNode(line));
        });
      }
      const done = (result) => {
        overlay.remove();
        document.removeEventListener("keydown", onKey);
        resolve(result);
      };
      const onKey = (e) => {
        if (e.key === "Escape") done(false);
      };
      overlay.querySelector(".ext-modal-close").addEventListener("click", () => done(false));
      overlay.addEventListener("click", (e) => {
        if (e.target === overlay) done(false);
      });
      overlay.querySelector("[data-ext-ok]").addEventListener("click", () => done(true));
      const cancelBtn = overlay.querySelector("[data-ext-cancel]");
      if (cancelBtn) cancelBtn.addEventListener("click", () => done(false));
      document.addEventListener("keydown", onKey);
      document.body.appendChild(overlay);
    });
  }

  // src/features/shared/uploadName.ts
  function generateTimestampName(ext) {
    const now = /* @__PURE__ */ new Date();
    const dateStr = now.toISOString().slice(0, 10).replace(/-/g, "");
    const timeStr = now.toTimeString().slice(0, 8).replace(/:/g, "");
    const random = Math.floor(Math.random() * 1e4).toString().padStart(4, "0");
    return `upload-ulang-${dateStr}-${timeStr}-${random}${ext}`;
  }
  function rewriteUploadFilename(_item, _customBase) {
    return generateTimestampName(".pdf");
  }

  // src/features/shared/pdfWriter.ts
  function buildSingleJpegPdf(jpeg, width, height) {
    const w = Math.max(1, Math.round(width));
    const h = Math.max(1, Math.round(height));
    const enc = new TextEncoder();
    const sof = readJpegSof(jpeg);
    const components = sof?.components ?? 3;
    const colorspace = components === 1 ? "/DeviceGray" : components === 4 ? "/DeviceCMYK" : "/DeviceRGB";
    const rawW = sof && sof.width > 0 ? sof.width : w;
    const rawH = sof && sof.height > 0 ? sof.height : h;
    const os = getJpegExifOrientation(jpeg);
    const cm = orientationCm(os, w, h);
    const s1 = "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n";
    const s2 = "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n";
    const s3 = `3 0 obj
<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>
endobj
`;
    const s4Pre = `4 0 obj
<< /Type /XObject /Subtype /Image /Width ${rawW} /Height ${rawH} /ColorSpace ${colorspace} /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>
stream
`;
    const s4Post = "\nendstream\nendobj\n";
    const content = `q
${cm} cm
/Im0 Do
Q
`;
    const s5 = `5 0 obj
<< /Length ${enc.encode(content).length} >>
stream
${content}endstream
endobj
`;
    const header = "%PDF-1.4\n";
    const parts = [];
    let offset = 0;
    const offsets = [];
    const push = (u) => {
      parts.push(u);
      offset += u.length;
    };
    push(enc.encode(header));
    offsets[0] = offset;
    push(enc.encode(s1));
    offsets[1] = offset;
    push(enc.encode(s2));
    offsets[2] = offset;
    push(enc.encode(s3));
    offsets[3] = offset;
    push(enc.encode(s4Pre));
    push(jpeg);
    push(enc.encode(s4Post));
    offsets[4] = offset;
    push(enc.encode(s5));
    const xrefOffset = offset;
    let xref = "xref\n0 6\n0000000000 65535 f \n";
    for (const o of offsets) {
      xref += `${String(o).padStart(10, "0")} 00000 n 
`;
    }
    xref += `trailer
<< /Size 6 /Root 1 0 R >>
startxref
${xrefOffset}
%%EOF
`;
    push(enc.encode(xref));
    return new Blob(parts, { type: "application/pdf" });
  }
  function readJpegSof(jpeg) {
    const len = jpeg.length;
    let i = 2;
    while (i + 4 < len) {
      if (jpeg[i] !== 255) {
        i++;
        continue;
      }
      let m = i + 1;
      while (m < len && jpeg[m] === 255) m++;
      if (m >= len) break;
      const marker = jpeg[m];
      const segStart = m + 1;
      if (marker === 216 || marker === 217 || marker === 1) break;
      if (marker >= 208 && marker <= 215) {
        i = segStart;
        continue;
      }
      if (segStart + 2 > len) break;
      const segLen = jpeg[segStart] << 8 | jpeg[segStart + 1];
      if (segLen < 2) break;
      const isSof = marker >= 192 && marker <= 195 || marker >= 197 && marker <= 199 || marker >= 201 && marker <= 203 || marker >= 205 && marker <= 207;
      if (isSof) {
        const p = segStart + 2;
        if (p + 6 > len) break;
        const height = jpeg[p + 1] << 8 | jpeg[p + 2];
        const width = jpeg[p + 3] << 8 | jpeg[p + 4];
        const components = jpeg[p + 5];
        if (components >= 1 && components <= 4 && height > 0 && width > 0) {
          return { width, height, components };
        }
        return null;
      }
      i = segStart + segLen;
    }
    return null;
  }
  function getJpegExifOrientation(jpeg) {
    const len = jpeg.length;
    let i = 2;
    while (i + 4 < len) {
      if (jpeg[i] !== 255) {
        i++;
        continue;
      }
      let m = i + 1;
      while (m < len && jpeg[m] === 255) m++;
      if (m >= len) break;
      const marker = jpeg[m];
      const segStart = m + 1;
      if (marker === 216 || marker === 217 || marker === 1) break;
      if (marker >= 208 && marker <= 215) {
        i = segStart;
        continue;
      }
      if (segStart + 2 > len) break;
      const segLen = jpeg[segStart] << 8 | jpeg[segStart + 1];
      if (segLen < 2) break;
      if (marker === 225) {
        const payload = segStart + 2;
        const dataLen = segLen - 2;
        if (dataLen >= 12 && jpeg[payload] === 69 && jpeg[payload + 1] === 120 && jpeg[payload + 2] === 105 && jpeg[payload + 3] === 102 && // "Exif"
        jpeg[payload + 4] === 0 && jpeg[payload + 5] === 0) {
          const t = payload + 6;
          const tiffLen = dataLen - 6;
          if (tiffLen >= 8) {
            const le = jpeg[t] === 73 && jpeg[t + 1] === 73;
            const be = jpeg[t] === 77 && jpeg[t + 1] === 77;
            if (le || be) {
              const u16 = (o) => le ? jpeg[t + o] | jpeg[t + o + 1] << 8 : jpeg[t + o] << 8 | jpeg[t + o + 1];
              const u32 = (o) => le ? jpeg[t + o] | jpeg[t + o + 1] << 8 | jpeg[t + o + 2] << 16 | jpeg[t + o + 3] << 24 : jpeg[t + o] << 24 | jpeg[t + o + 1] << 16 | jpeg[t + o + 2] << 8 | jpeg[t + o + 3];
              if (u16(2) === 42) {
                const ifd0 = u32(4);
                if (ifd0 + 2 <= tiffLen) {
                  const n = u16(ifd0);
                  for (let e = 0; e < n; e++) {
                    const off = ifd0 + 2 + e * 12;
                    if (off + 12 > tiffLen) break;
                    if (u16(off) !== 274) continue;
                    const type = u16(off + 2);
                    const val = le ? jpeg[t + off + 8] | jpeg[t + off + 9] << 8 : jpeg[t + off + 8] << 8 | jpeg[t + off + 9];
                    if (type === 3 && val >= 1 && val <= 8) return val;
                    return 1;
                  }
                  return 1;
                }
              }
            }
          }
        }
      }
      i = segStart + segLen;
    }
    return 1;
  }
  function orientationCm(os, w, h) {
    switch (os) {
      case 2:
        return `${-w} 0 0 ${h} ${w} 0`;
      case 3:
        return `${-w} 0 0 ${-h} ${w} ${h}`;
      case 4:
        return `${w} 0 0 ${-h} 0 ${h}`;
      case 5:
        return `0 ${-h} ${-w} 0 ${w} ${h}`;
      case 6:
        return `0 ${-h} ${w} 0 0 ${h}`;
      case 7:
        return `0 ${h} ${w} 0 0 0`;
      case 8:
        return `0 ${h} ${-w} 0 ${w} 0`;
      case 1:
      default:
        return `${w} 0 0 ${h} 0 0`;
    }
  }
  function sniffFileKind(bytes) {
    if (bytes.length >= 5 && bytes[0] === 37 && bytes[1] === 80 && bytes[2] === 68 && bytes[3] === 70 && bytes[4] === 45) {
      return "pdf";
    }
    if (bytes.length >= 3 && bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) {
      return "jpeg";
    }
    if (bytes.length >= 8 && bytes[0] === 137 && bytes[1] === 80 && bytes[2] === 78 && bytes[3] === 71) {
      return "png";
    }
    if (bytes.length >= 6 && bytes[0] === 71 && bytes[1] === 73 && bytes[2] === 70 && bytes[3] === 56) {
      return "gif";
    }
    if (bytes.length >= 12 && bytes[0] === 82 && bytes[1] === 73 && bytes[2] === 70 && bytes[3] === 70 && bytes[8] === 87 && bytes[9] === 69 && bytes[10] === 66 && bytes[11] === 80) {
      return "webp";
    }
    return "unknown";
  }

  // src/features/shared/morbisResponse.ts
  var NON_TEXT_TAGS = [
    "script",
    "style",
    "noscript",
    "template",
    "svg",
    "iframe",
    "object",
    "embed",
    "canvas"
  ];
  var NON_TEXT_TAGS_SOURCE = NON_TEXT_TAGS.join("|");
  var ERROR_CLASS_RE = /(?:^|[\s"'_-])(?:alert-danger|alert-error|toast-error|notif-error|invalid-feedback|invalid-tooltip|form-error|error-message|error_message|error-msg|error_msg)(?=$|[\s"'_-])/i;
  var MORBIS_APP_ERROR_PAGE_RE = /\berror\s*-\s*aplikasi\b/i;
  var MAX_FLASH_SCRIPT_LENGTH = 1200;
  function safeCodePoint(code) {
    if (!Number.isFinite(code) || code < 32 || code > 1114111) return " ";
    try {
      return String.fromCodePoint(code);
    } catch {
      return " ";
    }
  }
  function decodeEntities(text) {
    return text.replace(/&#x([0-9a-f]+);/gi, (_m, hex) => safeCodePoint(parseInt(hex, 16))).replace(/&#(\d+);/g, (_m, dec) => safeCodePoint(parseInt(dec, 10))).replace(/&nbsp;/gi, " ").replace(/&quot;/gi, '"').replace(/&apos;|&#0*39;/gi, "'").replace(/&lt;/gi, "<").replace(/&gt;/gi, ">").replace(/&amp;/gi, "&");
  }
  function stripNonTextMarkup(html) {
    if (!html) return "";
    const paired = new RegExp(`<(${NON_TEXT_TAGS_SOURCE})\\b[^>]*>[\\s\\S]*?<\\/\\1\\s*>`, "gi");
    const opening = new RegExp(`<(${NON_TEXT_TAGS_SOURCE})\\b[^>]*>`, "gi");
    return html.replace(/<!--[\s\S]*?-->/g, " ").replace(paired, " ").replace(/<(script|style)\b[^>]*>[\s\S]*$/gi, " ").replace(opening, " ");
  }
  function htmlToVisibleText(html) {
    if (!html) return "";
    return decodeEntities(stripNonTextMarkup(html).replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim();
  }
  function stripControlChars(text) {
    let out = "";
    for (const char of text) {
      const code = char.codePointAt(0) ?? 0;
      out += code < 32 || code === 127 ? " " : char;
    }
    return out;
  }
  function cleanServerMessage(raw, maxLength = 200) {
    const text = stripControlChars(decodeEntities(String(raw ?? ""))).replace(/\s+/g, " ").trim();
    if (text.length <= maxLength) return text;
    return `${text.slice(0, Math.max(0, maxLength - 1)).trimEnd()}\u2026`;
  }
  function looksLikeHumanMessage(text) {
    const value = cleanServerMessage(text, 400);
    if (value.length < 3 || value.length > 300) return false;
    const letters = (value.match(/[A-Za-z]/g) || []).length;
    if (letters < 3) return false;
    if (letters / value.length < 0.45) return false;
    if (/<\/?[a-z]/i.test(value) || /[{}]|=>/.test(value)) return false;
    if (/\b(?:function|return|typeof|var|let|const|window|document|nreum|newrelic)\b/i.test(value)) {
      return false;
    }
    if (/--[a-z0-9-]+\s*:/i.test(value)) return false;
    if (/\b[a-z-]{2,}\s*:\s*(?:#[0-9a-f]{3,8}|\d+(?:\.\d+)?(?:px|rem|em|%|vh|vw|s|ms))\b/i.test(value)) {
      return false;
    }
    if (/[A-Za-z0-9+/]{40,}={0,2}/.test(value)) return false;
    return true;
  }
  function readJsStringLiteral(source, start) {
    const quote = source[start];
    if (quote !== '"' && quote !== "'") return null;
    let out = "";
    for (let i = start + 1; i < source.length && i < start + 600; i += 1) {
      const char = source[i];
      if (char === "\\") {
        const next = source[i + 1] ?? "";
        out += next === "n" || next === "r" || next === "t" ? " " : next;
        i += 1;
        continue;
      }
      if (char === quote) return out;
      out += char;
    }
    return null;
  }
  function extractToastrError(js) {
    const re = /toastr\s*(?:\.\s*error|\[\s*(['"])error\1\s*\])\s*\(\s*/g;
    for (let found = re.exec(js); found !== null; found = re.exec(js)) {
      const literal = readJsStringLiteral(js, re.lastIndex);
      if (literal && looksLikeHumanMessage(literal)) return cleanServerMessage(literal, 300);
    }
    return null;
  }
  function extractSwalError(js) {
    const re = /swal\s*\(\s*\{/g;
    for (let found = re.exec(js); found !== null; found = re.exec(js)) {
      const chunk = js.slice(re.lastIndex, re.lastIndex + 800);
      if (!/icon\s*:\s*(['"])error\1/i.test(chunk)) continue;
      for (const keyRe of [/(?:text|html)\s*:\s*(['"])/i, /title\s*:\s*(['"])/i]) {
        const keyMatch = keyRe.exec(chunk);
        if (!keyMatch) continue;
        const literal = readJsStringLiteral(chunk, keyMatch.index + keyMatch[0].length - 1);
        if (literal && looksLikeHumanMessage(literal)) return cleanServerMessage(literal, 300);
      }
    }
    return null;
  }
  function extractInlineJsMessage(html) {
    const re = /<script\b[^>]*>([\s\S]*?)<\/script\s*>/gi;
    let match;
    while ((match = re.exec(html)) !== null) {
      const js = match[1] ?? "";
      if (!js || js.length > MAX_FLASH_SCRIPT_LENGTH) continue;
      const message = extractToastrError(js) ?? extractSwalError(js);
      if (message) return message;
    }
    return null;
  }
  function readElementInner(html, from, tag) {
    const re = new RegExp(`<(/?)${tag}\\b[^>]*>`, "gi");
    re.lastIndex = from;
    let depth = 1;
    let match;
    while ((match = re.exec(html)) !== null) {
      if (match.index - from > 1500) break;
      if (match[0].startsWith("</")) depth -= 1;
      else if (!match[0].endsWith("/>")) depth += 1;
      if (depth === 0) return html.slice(from, match.index);
    }
    return html.slice(from, Math.min(html.length, from + 500));
  }
  function findErrorBlocks(html) {
    const blocks = [];
    const tagRe = /<([a-z][a-z0-9]*)\b[^>]*\bclass\s*=\s*(?:"([^"]*)"|'([^']*)')[^>]*>/gi;
    let match;
    while (blocks.length < 50 && (match = tagRe.exec(html)) !== null) {
      const classAttr = match[2] ?? match[3] ?? "";
      if (!ERROR_CLASS_RE.test(classAttr)) continue;
      blocks.push({
        classAttr,
        inner: readElementInner(html, tagRe.lastIndex, match[1].toLowerCase())
      });
    }
    return blocks;
  }
  function extractContainerMessage(html) {
    for (const block of findErrorBlocks(stripNonTextMarkup(html))) {
      const text = htmlToVisibleText(block.inner);
      if (looksLikeHumanMessage(text)) return cleanServerMessage(text, 300);
    }
    return null;
  }
  var FAILURE_STATUSES = /* @__PURE__ */ new Set(["error", "failed", "fail", "gagal", "false", "0"]);
  function jsonIndicatesFailure(value) {
    if (Array.isArray(value)) return value.some(jsonIndicatesFailure);
    if (!value || typeof value !== "object") return false;
    const record = value;
    if (record.success === false || record.ok === false) return true;
    if (record.status === false || record.status === 0) return true;
    if (typeof record.status === "string" && FAILURE_STATUSES.has(record.status.trim().toLowerCase())) {
      return true;
    }
    if (typeof record.error === "string" && record.error.trim() !== "") return true;
    if (Array.isArray(record.errors) && record.errors.length > 0) return true;
    if (record.errors && typeof record.errors === "object" && !Array.isArray(record.errors))
      return true;
    if (record.data && typeof record.data === "object" && jsonIndicatesFailure(record.data))
      return true;
    return false;
  }
  function findJsonMessage(value, depth = 0) {
    if (Array.isArray(value)) {
      for (const item of value) {
        const message = findJsonMessage(item, depth + 1);
        if (message) return message;
      }
      return void 0;
    }
    if (!value || typeof value !== "object" || depth > 3) return void 0;
    const record = value;
    for (const key of ["message", "msg", "error", "pesan", "keterangan", "description"]) {
      const candidate = record[key];
      if (typeof candidate === "string" && looksLikeHumanMessage(candidate)) {
        return cleanServerMessage(candidate, 300);
      }
    }
    for (const key of ["data", "error"]) {
      if (record[key] && typeof record[key] === "object") {
        const message = findJsonMessage(record[key], depth + 1);
        if (message) return message;
      }
    }
    return void 0;
  }
  function evaluateJsonPayload(body) {
    const trimmed = body.trim();
    if (!trimmed.startsWith("{") && !trimmed.startsWith("[")) return { isJson: false, ok: true };
    let parsed;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      return { isJson: false, ok: true };
    }
    if (!jsonIndicatesFailure(parsed)) return { isJson: true, ok: true };
    return {
      isJson: true,
      ok: false,
      message: findJsonMessage(parsed) || "Server menolak permintaan"
    };
  }
  function isMorbisLoginPage(html) {
    if (!/<input\b[^>]*\btype\s*=\s*['"]?password/i.test(html)) return false;
    return /<form\b[^>]*\baction\s*=\s*['"][^'"]*(?:login|signin|auth)[^'"]*['"]/i.test(html) || /<title[^>]*>[^<]*\b(?:login|masuk)\b/i.test(html);
  }
  function isMorbisApplicationErrorMessage(text) {
    const value = text.trim();
    return value.length > 0 && value.length <= 300 && MORBIS_APP_ERROR_PAGE_RE.test(value);
  }
  function parseMorbisHtmlResponse(html) {
    if (!html || !html.trim()) return { ok: true };
    if (isMorbisLoginPage(html)) {
      return {
        ok: false,
        loginExpired: true,
        message: "Sesi login kadaluarsa \u2014 login ulang di tab ini lalu coba lagi"
      };
    }
    const json = evaluateJsonPayload(html);
    if (json.isJson) {
      return json.ok ? { ok: true } : { ok: false, message: json.message };
    }
    const visible = htmlToVisibleText(html);
    if (MORBIS_APP_ERROR_PAGE_RE.test(visible) || /<title[^>]*>[^<]*error\s*-\s*aplikasi/i.test(html)) {
      return { ok: true, rejectedMarker: true };
    }
    const containerMessage = extractContainerMessage(html);
    if (containerMessage) return { ok: false, message: containerMessage };
    const flashMessage = extractInlineJsMessage(html);
    if (flashMessage) return { ok: false, message: flashMessage };
    return { ok: true, rejectedMarker: ERROR_CLASS_RE.test(html) };
  }
  function extractServerErrorMessage(body) {
    const json = evaluateJsonPayload(body);
    if (json.isJson && !json.ok && json.message) return json.message;
    return extractContainerMessage(body) ?? extractInlineJsMessage(body);
  }
  function extractJsonServerMessage(body) {
    const trimmed = String(body ?? "").trim();
    if (!trimmed.startsWith("{") && !trimmed.startsWith("[")) return null;
    let parsed;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      return null;
    }
    return findJsonMessage(parsed) ?? null;
  }
  function summarizeMorbisResponse(body, maxLength = 220) {
    const raw = String(body ?? "");
    if (!raw.trim()) return "(body kosong)";
    const text = cleanServerMessage(htmlToVisibleText(raw), maxLength);
    if (text) return text;
    return `(teks tidak terbaca, ${raw.length} byte)`;
  }

  // src/features/shared/uploadVerification.ts
  var MIN_NEEDLE_LENGTH = 6;
  var MAX_ADDED_ROWS_REPORTED = 3;
  function normalizeForMatch(value) {
    return String(value ?? "").toLowerCase().replace(/[^a-z0-9]+/g, "");
  }
  function documentMatchNeedle(fileName) {
    return normalizeForMatch(String(fileName ?? "").replace(/\.[a-z0-9]{1,6}$/i, ""));
  }
  function usableNeedles(needles) {
    return needles.map((n) => normalizeForMatch(n)).filter((n) => n.length >= MIN_NEEDLE_LENGTH);
  }
  function countDocumentMatches(rows, needles) {
    if (!rows || rows.length === 0) return 0;
    const usable = usableNeedles(needles);
    if (usable.length === 0) return 0;
    let count = 0;
    for (const row of rows) {
      const hay = normalizeForMatch(row);
      if (usable.some((needle) => hay.includes(needle))) count += 1;
    }
    return count;
  }
  function rowForDisplay(row, maxLength = 160) {
    const clean = String(row ?? "").replace(/\s+/g, " ").trim();
    if (clean.length <= maxLength) return clean;
    return `${clean.slice(0, Math.max(0, maxLength - 1)).trimEnd()}\u2026`;
  }
  function rowKey(row) {
    return normalizeForMatch(String(row ?? "").replace(/^\s*\d+\s+/, ""));
  }
  function diffDocumentRows(before, after) {
    const beforeKeys = new Set(before.map(rowKey));
    const seen = /* @__PURE__ */ new Set();
    const added = [];
    for (const row of after) {
      const key = rowKey(row);
      if (!key || beforeKeys.has(key) || seen.has(key)) continue;
      seen.add(key);
      added.push(rowForDisplay(row));
    }
    return added;
  }
  function verifyDocumentSaved(input) {
    const before = input.rowsBefore;
    const after = input.rowsAfter;
    const fileNeedle = documentMatchNeedle(input.fileName);
    const needles = usableNeedles([fileNeedle, ...input.extraNeedles ?? []]);
    const result = {
      status: "unknown",
      addedRows: [],
      rowsBeforeCount: before ? before.length : null,
      rowsAfterCount: after ? after.length : null
    };
    if (before === null || after === null) return result;
    for (const needle of needles) {
      if (countDocumentMatches(after, [needle]) > countDocumentMatches(before, [needle])) {
        return { ...result, status: "saved", matchedNeedle: needle };
      }
    }
    const added = diffDocumentRows(before, after);
    if (added.length === 0) return { ...result, status: "missing" };
    const capped = added.slice(0, MAX_ADDED_ROWS_REPORTED);
    if (added.length <= MAX_ADDED_ROWS_REPORTED) {
      return { ...result, status: "mismatch", addedRows: capped };
    }
    return { ...result, status: "unknown", addedRows: capped };
  }

  // src/features/batchUploadUrl.ts
  var g = getMorbisGlobals();
  var BATCH_UPLOAD_URL_CONFIG = {
    targetUrl: "/v2/m-klaim/detail-v2-refaktor",
    uploadEndpoint: "/v2/m-klaim/uploda-dokumen/control?sub=simpan",
    maxConcurrent: 3,
    maxBatchSize: 50,
    supportedExtensions: [".pdf", ".jpg", ".jpeg", ".png", ".gif"],
    modalId: "ext-batch-url-modal",
    textareaId: "ext-url-input",
    previewId: "ext-preview-list",
    progressId: "ext-progress-bar",
    statusId: "ext-status-text"
  };
  function formatDateYMD(date) {
    const yyyy = date.getFullYear();
    const mm = String(date.getMonth() + 1).padStart(2, "0");
    const dd = String(date.getDate()).padStart(2, "0");
    return `${yyyy}-${mm}-${dd}`;
  }
  function getTodayFormatted() {
    return formatDateYMD(/* @__PURE__ */ new Date());
  }
  function getTanggalMasukFromPage() {
    const toYmd = (raw) => {
      if (!raw) return null;
      const s = String(raw).trim();
      const iso = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
      if (iso) return `${iso[1]}-${iso[2].padStart(2, "0")}-${iso[3].padStart(2, "0")}`;
      const idSlash = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
      if (idSlash) {
        return `${idSlash[3]}-${idSlash[2].padStart(2, "0")}-${idSlash[1].padStart(2, "0")}`;
      }
      const idDash = s.match(/^(\d{1,2})-(\d{1,2})-(\d{4})/);
      if (idDash) {
        return `${idDash[3]}-${idDash[2].padStart(2, "0")}-${idDash[1].padStart(2, "0")}`;
      }
      return null;
    };
    const inputSelectors = ["#tgl", "#tanggal", "#tanggal_masuk", 'input[name="tanggal"]'];
    for (const sel of inputSelectors) {
      const el = document.querySelector(sel);
      const ymd = toYmd(el?.value);
      if (ymd) return ymd;
    }
    const params = new URLSearchParams(window.location.search);
    for (const key of ["tanggalAwal", "tanggalAkhir", "tanggal", "tgl"]) {
      const ymd = toYmd(params.get(key));
      if (ymd) return ymd;
    }
    console.warn(
      "[Batch Upload] Tanggal klaim tidak ditemukan (input #tgl & URL), pakai tanggal hari ini"
    );
    return getTodayFormatted();
  }
  function escHtml(s) {
    return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  function fetchWithTimeout(url, init = {}, timeoutMs = 3e4) {
    const ac = new AbortController();
    const timer = setTimeout(() => ac.abort(), timeoutMs);
    const externalSignal = init.signal;
    const onExternalAbort = () => ac.abort();
    if (externalSignal) {
      if (externalSignal.aborted) {
        clearTimeout(timer);
        ac.abort();
      } else {
        externalSignal.addEventListener("abort", onExternalAbort, { once: true });
      }
    }
    return fetch(url, { ...init, signal: ac.signal }).finally(() => {
      clearTimeout(timer);
      if (externalSignal) externalSignal.removeEventListener("abort", onExternalAbort);
    });
  }
  async function fetchWithRetry(url, init = {}, retries = 2) {
    const signal = init.signal;
    let lastErr = null;
    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        const attemptInit = signal ? { ...init, signal } : init;
        const resp = await fetchWithTimeout(url, attemptInit);
        if (resp.ok) return resp;
        if (resp.status >= 400 && resp.status < 500 && resp.status !== 429) return resp;
        lastErr = new Error(`HTTP ${resp.status}: ${resp.statusText}`);
      } catch (err) {
        const isAbort = err instanceof DOMException ? err.name === "AbortError" : /abort/i.test(err?.message ?? "");
        if (!isAbort) {
          lastErr = err;
        } else if (signal?.aborted) {
          throw new Error("Batch cancelled", { cause: err });
        } else {
          lastErr = new Error("Request timeout");
        }
      }
      if (attempt < retries && !(lastErr instanceof Error && lastErr.message === "Batch cancelled")) {
        await new Promise((r) => setTimeout(r, 1e3 * (attempt + 1)));
        console.log(`[Batch Upload] Retry ${attempt + 1}/${retries} for ${url}`);
      }
    }
    throw lastErr || new Error("Fetch failed after retries");
  }
  var batchQueue = [];
  var isProcessing = false;
  var batchRunSeq = 0;
  function isUploadCandidate(item) {
    return item.selected !== false && item.status !== "success";
  }
  var _batchAbortController = null;
  function _getBatchAbortSignal() {
    if (!_batchAbortController) _batchAbortController = new AbortController();
    return _batchAbortController.signal;
  }
  function cancelBatchUpload() {
    if (_batchAbortController) {
      _batchAbortController.abort();
    }
    isProcessing = false;
  }
  function resetBatchAbort() {
    _batchAbortController = new AbortController();
  }
  function extractUrls(inputText) {
    if (!inputText || typeof inputText !== "string") return [];
    const lines = inputText.split("\n").map((l) => l.trim()).filter((l) => l.length > 0);
    return lines.map((url) => url.replace(/ /g, "%20")).filter((url) => {
      try {
        new URL(url);
        const pathname = url.split(/[?#]/)[0].toLowerCase();
        return BATCH_UPLOAD_URL_CONFIG.supportedExtensions.some((ext) => pathname.endsWith(ext));
      } catch {
        return false;
      }
    });
  }
  function parseMetadataFromUrl(url) {
    try {
      const urlObj = new URL(url);
      const pathname = decodeURIComponent(urlObj.pathname);
      const filename = pathname.split("/").pop() || "unknown";
      const nameWithoutExt = filename.replace(/\.[^/.]+$/, "");
      const parts = nameWithoutExt.split(/[-_\s]+/);
      let norm = "";
      const tanggal = getTanggalMasukFromPage();
      const normCandidates = parts.filter((p) => {
        const isNumeric = /^\d+$/.test(p);
        const len = p.length;
        return isNumeric && len >= 6 && len <= 12 && len !== 10 && len !== 13;
      });
      if (normCandidates.length > 0) {
        norm = normCandidates[0];
      } else {
        const normFromQuery = urlObj.searchParams.get("norm") || urlObj.searchParams.get("no_rm");
        if (normFromQuery && /^\d{6,12}$/.test(normFromQuery)) {
          norm = normFromQuery;
        }
      }
      const keteranganParts = parts.filter((p) => !/^\d{10}$/.test(p) && p !== norm);
      const keterangan = keteranganParts.join(" ").trim() || nameWithoutExt.replace(/[-_]+/g, " ");
      return {
        filename,
        norm,
        tanggal,
        jenis_dokumen: "Lain-lain",
        keterangan,
        url,
        status: "pending"
      };
    } catch {
      return {
        filename: "error",
        norm: "",
        tanggal: getTanggalMasukFromPage(),
        jenis_dokumen: "Lain-lain",
        keterangan: "URL tidak valid",
        url,
        status: "error",
        error: "Invalid URL format"
      };
    }
  }
  function bindOnce(el, type, fn) {
    if (!el) return;
    const holder = el;
    const key = `extBound_${type}`;
    if (holder[key]) return;
    holder[key] = true;
    el.addEventListener(type, fn);
  }
  function showBatchUploadModal() {
    resetBatchAbort();
    let modal = document.getElementById(BATCH_UPLOAD_URL_CONFIG.modalId);
    if (!modal) {
      modal = document.createElement("div");
      modal.id = BATCH_UPLOAD_URL_CONFIG.modalId;
      modal.className = "ext-batch-delete-modal";
      modal.innerHTML = `
      <div class="ext-modal-content">
        <div class="ext-modal-header">
          <div style="min-width: 0;">
            <h3 style="margin: 0; font-size: 18px; color: #0f172a; font-weight: 700; letter-spacing: -0.3px;">Upload Dokumen Ulang</h3>
            <p style="margin: 4px 0 0; font-size: 12px; color: #64748b; line-height: 1.4;">Jika dokumen sudah ada: dipindahkan ke kunjungan ini (tidak di-upload ulang / menumpuk).</p>
          </div>
          <button class="ext-modal-close" id="ext-modal-close-btn">${Icons.xClose}</button>
        </div>
        <div class="ext-mode-radio ext-tabs" role="tablist" aria-label="Mode upload">
          <label class="ext-tab" role="tab">
            <input type="radio" name="ext-upload-mode" value="file" checked>
            <span class="ext-tab-title">Upload File</span>
            <span class="ext-tab-sub">dari komputer</span>
          </label>
          <label class="ext-tab" role="tab">
            <input type="radio" name="ext-upload-mode" value="auto">
            <span class="ext-tab-title">Auto-Crawl</span>
            <span class="ext-tab-sub">Rekam Medis</span>
          </label>
          <label class="ext-tab" role="tab">
            <input type="radio" name="ext-upload-mode" value="move">
            <span class="ext-tab-title">Pindah Dokumen</span>
            <span class="ext-tab-sub">ke kunjungan ini</span>
          </label>
        </div>
        <div id="ext-file-section">
          <div id="ext-dropzone" style="border:2px dashed #cbd5e1;border-radius:8px;padding:28px 20px;text-align:center;cursor:pointer;background:#f8fafc;transition:background .15s,border-color .15s;">
            <div style="font-size:14px;color:#475569;font-weight:600;margin-bottom:6px;">Seret banyak file ke sini, atau klik untuk memilih</div>
            <div style="font-size:12px;color:#94a3b8;">PDF, JPG, PNG, GIF \u2014 otomatis terdeteksi & siap di-upload (maks. ${BATCH_UPLOAD_URL_CONFIG.maxBatchSize} file)</div>
            <input type="file" id="ext-file-input" multiple accept=".pdf,.jpg,.jpeg,.png,.gif" style="display:none;">
          </div>
        </div>
        <div id="ext-auto-section" style="display: none;">
          <p style="font-size: 13px; color: #64748b; margin-bottom: 12px;">Mendeteksi dokumen otomatis dari halaman Rekam Medis pasien ini.</p>
          <div style="margin-bottom: 12px; display: flex; gap: 10px;">
            <button class="ext-btn ext-btn-purple" id="ext-crawl-btn">${Icons.search} Cari Dokumen Pasien Otomatis</button>
          </div>
          <div id="ext-upload-search-wrap" class="ext-upload-search-wrap" style="display: none;">
            <input type="text" id="ext-upload-search-input" class="ext-search-input" placeholder="Cari dokumen...">
          </div>
        </div>
        <div id="ext-move-section" style="display: none;">
          <p style="font-size: 13px; color: #64748b; margin-bottom: 12px;">Pindahkan dokumen yang sudah ada ke kunjungan yang sedang dibuka (detail klaim ini) tanpa upload ulang.</p>
          <div style="display: flex; gap: 10px; flex-wrap: wrap; margin-bottom: 10px;">
            <button class="ext-btn ext-btn-secondary" id="ext-move-load-btn">Muat Daftar Dokumen</button>
            <input type="text" id="ext-move-search" class="ext-search-input" placeholder="Cari dokumen..." style="display: none; flex: 1; min-width: 180px;">
          </div>
          <div id="ext-move-info" style="font-size: 12px; color: #64748b; margin-bottom: 8px;"></div>
          <div id="ext-move-list" style="display: none; max-height: 320px; overflow: auto; border: 1px solid #e5e7eb; border-radius: 6px;"></div>
          <div style="display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-top: 10px; flex-wrap: wrap;">
            <label style="display: flex; align-items: center; gap: 6px; font-size: 12px; color: #334155; cursor: pointer;">
              <input type="checkbox" id="ext-move-select-all"> Pilih semua yang tampil
            </label>
            <button class="ext-btn ext-btn-primary" id="ext-move-start-btn" disabled>Pindahkan ke Kunjungan Ini</button>
          </div>
        </div>
        <div id="${BATCH_UPLOAD_URL_CONFIG.previewId}" style="display: none; border: 1px solid #e5e7eb; border-radius: 6px; overflow: hidden;"></div>
        <div id="${BATCH_UPLOAD_URL_CONFIG.progressId}" style="display: none; height: 4px; background: #374151; margin: 12px 0; border-radius: 2px; overflow: hidden;">
          <div class="progress-fill"></div>
        </div>
        <div id="${BATCH_UPLOAD_URL_CONFIG.statusId}" style="margin: 8px 0; font-size: 11px; color: #9ca3af; font-weight: 500; letter-spacing: 0.3px;"></div>
        <div class="ext-modal-buttons">
          <button class="ext-btn ext-btn-secondary" id="ext-cancel-btn">Tutup</button>
          <button class="ext-btn ext-btn-danger" id="ext-cancel-batch-btn" style="display:none;" title="Batalkan proses upload yang sedang berjalan">${Icons.xClose} Batalkan Upload</button>
          <button id="ext-test-single-btn" class="ext-btn ext-btn-secondary" style="background: #fef3c7; color: #92400e; border-color: #fde68a;">Test 1 Dokumen</button>
          <button id="ext-start-upload-btn" class="ext-btn ext-btn-primary" disabled>${Icons.upload} Mulai Upload</button>
        </div>
      </div>
    `;
      setTimeout(() => {
        document.getElementById("ext-modal-close-btn")?.addEventListener("click", () => modal?.classList.remove("show"));
        document.getElementById("ext-file-input")?.addEventListener("change", () => {
          analyzeFiles();
        });
        const dropzone2 = document.getElementById("ext-dropzone");
        const fileInput = document.getElementById("ext-file-input");
        if (dropzone2 && fileInput) {
          dropzone2.addEventListener("click", () => fileInput.click());
          dropzone2.addEventListener("dragover", (e) => {
            e.preventDefault();
            dropzone2.style.background = "#e0e7ff";
            dropzone2.style.borderColor = "#6366f1";
          });
          dropzone2.addEventListener("dragleave", () => {
            dropzone2.style.background = "#f8fafc";
            dropzone2.style.borderColor = "#cbd5e1";
          });
          dropzone2.addEventListener("drop", (e) => {
            e.preventDefault();
            dropzone2.style.background = "#f8fafc";
            dropzone2.style.borderColor = "#cbd5e1";
            if (e.dataTransfer?.files && e.dataTransfer.files.length > 0) {
              const dt = new DataTransfer();
              for (let i = 0; i < e.dataTransfer.files.length; i++)
                dt.items.add(e.dataTransfer.files[i]);
              fileInput.files = dt.files;
              analyzeFiles();
            }
          });
        }
        bindOnce(document.getElementById("ext-move-load-btn"), "click", () => {
          void loadMoveDocs();
        });
        bindOnce(document.getElementById("ext-move-search"), "input", renderMoveList);
        bindOnce(document.getElementById("ext-move-select-all"), "change", (e) => {
          const on = e.target.checked;
          document.querySelectorAll("#ext-move-list input[data-doc-id]").forEach((cb) => {
            cb.checked = on;
          });
          updateMoveStartState();
        });
        bindOnce(document.getElementById("ext-move-list"), "change", () => {
          updateMoveStartState();
        });
        const moveListEl = document.getElementById("ext-move-list");
        if (moveListEl && !moveListEl.dataset.previewBound) {
          moveListEl.dataset.previewBound = "1";
          moveListEl.addEventListener("click", (e) => {
            const btn = e.target?.closest(
              "[data-preview-action]"
            );
            if (!btn) return;
            e.preventDefault();
            e.stopPropagation();
            const href = btn.getAttribute("data-preview-href");
            if (href) window.open(href, "_blank", "noopener,noreferrer");
          });
        }
        bindOnce(document.getElementById("ext-move-start-btn"), "click", () => {
          void moveSelectedDocs();
        });
        document.getElementById("ext-cancel-btn")?.addEventListener("click", closeBatchModal);
        document.getElementById("ext-cancel-batch-btn")?.addEventListener("click", cancelBatchUpload);
        document.getElementById("ext-test-single-btn")?.addEventListener("click", testSingleUpload);
        document.getElementById("ext-start-upload-btn")?.addEventListener("click", startBatchUpload);
        document.querySelectorAll('input[name="ext-upload-mode"]').forEach((radio) => {
          radio.addEventListener("change", (e) => {
            const target = e.target;
            const auto = document.getElementById("ext-auto-section");
            const fileSec = document.getElementById("ext-file-section");
            const moveSec = document.getElementById("ext-move-section");
            if (auto) auto.style.display = target.value === "auto" ? "block" : "none";
            if (fileSec) fileSec.style.display = target.value === "file" ? "block" : "none";
            if (moveSec) moveSec.style.display = target.value === "move" ? "block" : "none";
            batchQueue = [];
            updatePreview([]);
            updateStatus("");
          });
        });
        document.getElementById("ext-crawl-btn")?.addEventListener("click", crawlDokumenPasien);
        document.getElementById("ext-upload-search-input")?.addEventListener("input", () => updatePreview(batchQueue));
        modal?.addEventListener("click", function(e) {
          if (e.target === modal) closeBatchModal();
        });
      }, 0);
      document.body.appendChild(modal);
    }
    document.querySelectorAll(".ext-batch-delete-modal.show").forEach((m) => {
      if (m !== modal) m.classList.remove("show");
    });
    modal.classList.add("show");
    const dropzone = document.getElementById("ext-dropzone");
    dropzone?.focus();
  }
  function closeBatchModal() {
    cancelBatchUpload();
    batchRunSeq++;
    toggleUIProcessingState(false);
    const modal = document.getElementById(BATCH_UPLOAD_URL_CONFIG.modalId);
    if (modal) {
      modal.classList.remove("show");
      batchQueue = [];
      isProcessing = false;
      updatePreview([]);
      updateProgress(0);
      updateStatus("");
      const searchInput = document.getElementById(
        "ext-upload-search-input"
      );
      if (searchInput) searchInput.value = "";
      const searchWrap = document.getElementById("ext-upload-search-wrap");
      if (searchWrap) searchWrap.style.display = "none";
      const buttonsContainer = document.querySelector(
        "#" + BATCH_UPLOAD_URL_CONFIG.modalId + " .ext-modal-buttons"
      );
      if (buttonsContainer) {
        buttonsContainer.innerHTML = '<button class="ext-btn ext-btn-secondary" id="ext-cancel-btn">Tutup</button><button class="ext-btn ext-btn-danger" id="ext-cancel-batch-btn" style="display:none;" title="Batalkan proses upload yang sedang berjalan">' + Icons.xClose + ' Batalkan Upload</button><button id="ext-test-single-btn" class="ext-btn ext-btn-secondary" style="background: #fef3c7; color: #92400e; border-color: #fde68a;">Test 1 Dokumen</button><button id="ext-start-upload-btn" class="ext-btn ext-btn-primary" disabled>' + Icons.upload + " Mulai Upload</button>";
        bindOnce(document.getElementById("ext-move-load-btn"), "click", () => {
          void loadMoveDocs();
        });
        bindOnce(document.getElementById("ext-move-search"), "input", renderMoveList);
        bindOnce(document.getElementById("ext-move-select-all"), "change", (e) => {
          const on = e.target.checked;
          document.querySelectorAll("#ext-move-list input[data-doc-id]").forEach((cb) => {
            cb.checked = on;
          });
          updateMoveStartState();
        });
        bindOnce(document.getElementById("ext-move-list"), "change", () => {
          updateMoveStartState();
        });
        const moveListEl = document.getElementById("ext-move-list");
        if (moveListEl && !moveListEl.dataset.previewBound) {
          moveListEl.dataset.previewBound = "1";
          moveListEl.addEventListener("click", (e) => {
            const btn = e.target?.closest(
              "[data-preview-action]"
            );
            if (!btn) return;
            e.preventDefault();
            e.stopPropagation();
            const href = btn.getAttribute("data-preview-href");
            if (href) window.open(href, "_blank", "noopener,noreferrer");
          });
        }
        bindOnce(document.getElementById("ext-move-start-btn"), "click", () => {
          void moveSelectedDocs();
        });
        document.getElementById("ext-cancel-btn")?.addEventListener("click", closeBatchModal);
        document.getElementById("ext-cancel-batch-btn")?.addEventListener("click", cancelBatchUpload);
        document.getElementById("ext-test-single-btn")?.addEventListener("click", testSingleUpload);
        document.getElementById("ext-start-upload-btn")?.addEventListener("click", startBatchUpload);
      }
    }
  }
  function renderItemBadge(item) {
    const known = {
      success: { status: "success", label: "Sukses" },
      warning: { status: "warning", label: "Belum pasti" },
      error: { status: "error", label: "Gagal" }
    };
    const info = known[item.status] ?? { status: "deleting", label: "Memproses" };
    return `<span class="ext-status-badge" data-status="${info.status}">${info.label}</span>`;
  }
  function updatePreview(items) {
    const previewEl = document.getElementById(
      BATCH_UPLOAD_URL_CONFIG.previewId
    );
    const startBtn = document.getElementById("ext-start-upload-btn");
    const searchWrap = document.getElementById("ext-upload-search-wrap");
    const searchInput = document.getElementById("ext-upload-search-input");
    const isAutoMode = document.getElementById("ext-auto-section")?.style.display !== "none";
    const query = (searchInput?.value || "").toLowerCase();
    if (!items || items.length === 0) {
      if (previewEl) previewEl.style.display = "none";
      if (startBtn) startBtn.disabled = true;
      if (searchWrap) searchWrap.style.display = "none";
      if (searchInput) searchInput.value = "";
      return;
    }
    if (searchWrap && isAutoMode) searchWrap.style.display = "block";
    const filtered = items.map((item, i) => ({ item, i })).filter(
      ({ item }) => !query || item.filename.toLowerCase().includes(query) || item.keterangan.toLowerCase().includes(query) || item.norm.toLowerCase().includes(query)
    );
    if (previewEl) previewEl.style.display = "block";
    const headerDiv = document.createElement("div");
    headerDiv.style.marginBottom = "10px";
    headerDiv.innerHTML = `<strong class="preview-header-text">Preview (${filtered.length} dari ${items.length} dokumen, ${items.filter((i) => i.selected !== false).length} dipilih):</strong>`;
    if (previewEl) {
      previewEl.innerHTML = "";
      previewEl.appendChild(headerDiv);
    }
    if (filtered.length === 0) {
      const empty = document.createElement("div");
      empty.style.cssText = "padding:24px;text-align:center;font-size:13px;color:#9ca3af;";
      empty.textContent = "Tidak ada dokumen yang cocok dengan pencarian.";
      previewEl?.appendChild(empty);
    }
    filtered.forEach(({ item, i }) => {
      let modeText;
      if (item.tglFileTabel) {
        modeText = `<div style="font-size:11px;color:#4b5563;margin-top:6px;display:flex;gap:8px;flex-wrap:wrap;">
        <span>Dibuat: <strong style="color:#111827;">${escHtml(item.tglFileTabel || "")}</strong></span>
        <span style="color:#d1d5db;">|</span>
        <span>Diunggah: <strong style="color:#111827;">${escHtml(item.tglUploadTabel || "")}</strong></span>
      </div>`;
      } else {
        modeText = `<div style="font-size:11px;color:#4b5563;margin-top:6px;display:flex;gap:8px;flex-wrap:wrap;">
        <span>NORM: <strong style="color:#111827;">${escHtml(item.norm || "-")}</strong></span>
        <span style="color:#d1d5db;">|</span>
        <span>Tgl Klaim: <strong style="color:#111827;">${escHtml(item.tanggal)}</strong></span>
      </div>`;
      }
      const ext = (item.filename.split(".").pop() || "").toLowerCase();
      const extColors = {
        pdf: "bg-red-100 text-red-700",
        jpg: "bg-blue-100 text-blue-700",
        jpeg: "bg-blue-100 text-blue-700",
        png: "bg-green-100 text-green-700"
      };
      const extClass = extColors[ext] || "bg-gray-100 text-gray-700";
      const extBadge = ext ? `<span class="${extClass}" style="font-size:10px;padding:1px 5px;border-radius:4px;font-weight:600;text-transform:uppercase;margin-left:6px;">${ext}</span>` : "";
      const itemEl = document.createElement("div");
      itemEl.className = "ext-delete-preview-item";
      if (item.selected) itemEl.classList.add("selected");
      itemEl.innerHTML = `
      <label class="ext-checkbox-label" style="flex:1;min-width:0;">
        <input type="checkbox" class="ext-checkbox" data-index="${i}" ${item.selected !== false ? "checked" : ""} ${isProcessing ? "disabled" : ""}>
        <div style="flex: 1; min-width: 0;">
          <div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 8px;">
            <strong style="font-size: 13px; color: #000000; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${i + 1}. ${escHtml(item.filename)}${extBadge}</strong>
            ${item.status !== "pending" ? renderItemBadge(item) : ""}
          </div>
          ${modeText}
          ${item.info ? `<div style="font-size:11px;color:#065f46;margin-top:4px;">\u2139\uFE0F ${escHtml(item.info)}</div>` : ""}
          <input type="text" class="ext-keterangan-input" data-index="${i}" value="${escHtml(item.keterangan || "")}" placeholder="Keterangan dokumen..." ${isProcessing ? "disabled" : ""}>
          ${item.error ? `<div style="font-size: 11px; color: ${item.status === "warning" ? "#92400e" : "#dc2626"}; margin-top: 4px;"><strong>${item.status === "warning" ? "Perhatian" : "Error"}:</strong> ${escHtml(item.error)}</div>` : ""}
        </div>
      </label>
      <button data-index="${i}" class="ext-delete-preview-btn" ${isProcessing ? "disabled" : ""}>${Icons.eye} Preview</button>
      <button data-index="${i}" class="ext-delete-single-btn" title="Buang dari Antrian" ${isProcessing ? "disabled" : ""}>${Icons.xClose}</button>
    `;
      const checkbox = itemEl.querySelector(".ext-checkbox");
      const previewBtn = itemEl.querySelector(".ext-delete-preview-btn");
      const buangBtn = itemEl.querySelector(".ext-delete-single-btn");
      const updateSelection = (isSelected) => {
        if (isProcessing) return;
        item.selected = isSelected;
        if (checkbox) checkbox.checked = isSelected;
        if (isSelected) {
          itemEl.classList.add("selected");
        } else {
          itemEl.classList.remove("selected");
        }
        const currentSelected = items.filter((i2) => i2.selected !== false).length;
        headerDiv.innerHTML = `<strong class="preview-header-text">Preview (${currentSelected} Dokumen Dipilih):</strong>`;
        if (startBtn) startBtn.disabled = currentSelected === 0;
      };
      checkbox?.addEventListener(
        "change",
        (e) => updateSelection(e.target.checked)
      );
      buangBtn?.addEventListener("click", () => updateSelection(false));
      const ketInput = itemEl.querySelector(".ext-keterangan-input");
      ketInput?.addEventListener("input", function() {
        batchQueue[i].keterangan = ketInput.value;
      });
      if (previewBtn) {
        previewBtn.addEventListener("click", async () => {
          try {
            await showInlinePreviewSafe(batchQueue[i].url, batchQueue[i].filename);
          } catch {
            window.open(batchQueue[i].url, "_blank");
          }
        });
        if (isProcessing) previewBtn.disabled = true;
      }
      previewEl?.appendChild(itemEl);
    });
    if (startBtn) {
      startBtn.disabled = items.filter((i) => i.selected !== false).length === 0;
    }
  }
  function updateProgress(percent) {
    const progressEl = document.getElementById(
      BATCH_UPLOAD_URL_CONFIG.progressId
    );
    if (!progressEl) return;
    const fillEl = progressEl.querySelector(".progress-fill");
    if (percent > 0) {
      progressEl.style.display = "block";
      if (fillEl) fillEl.style.width = `${percent}%`;
    } else {
      progressEl.style.display = "none";
    }
  }
  function updateStatus(text) {
    const statusEl = document.getElementById(BATCH_UPLOAD_URL_CONFIG.statusId);
    if (statusEl) statusEl.textContent = text;
  }
  function toggleUIProcessingState(isUploading) {
    const elementsToToggle = [
      "ext-cancel-btn",
      "ext-test-single-btn",
      "ext-start-upload-btn",
      "ext-modal-close-btn",
      "ext-crawl-btn",
      "ext-file-input"
    ];
    document.querySelectorAll('input[name="ext-upload-mode"]').forEach((radio) => {
      radio.disabled = isUploading;
    });
    const cancelBatchBtn = document.getElementById(
      "ext-cancel-batch-btn"
    );
    if (cancelBatchBtn) {
      cancelBatchBtn.style.display = isUploading ? "inline-flex" : "none";
    }
    elementsToToggle.forEach((id) => {
      const el = document.getElementById(id);
      if (el) {
        el.disabled = isUploading;
        if (id === "ext-modal-close-btn") {
          el.style.opacity = isUploading ? "0.5" : "1";
          el.style.cursor = isUploading ? "not-allowed" : "pointer";
        }
      }
    });
  }
  function getPatientNormFromPage() {
    const el = document.querySelector('#norm, input[name="norm"]');
    return (el?.value || "").trim();
  }
  function resolveNorm(metadata, pageNorm = getPatientNormFromPage()) {
    const candidates = [pageNorm, metadata.norm];
    for (const candidate of candidates) {
      const value = String(candidate ?? "").trim();
      if (/^\d{1,12}$/.test(value)) return value;
    }
    return "";
  }
  function extractNormFromName(name) {
    const nameWithoutExt = name.replace(/\.[^/.]+$/, "");
    const parts = nameWithoutExt.split(/[-_\s]+/);
    const candidates = parts.filter((p) => {
      const isNumeric = /^\d+$/.test(p);
      const len = p.length;
      return isNumeric && len >= 6 && len <= 12 && len !== 10 && len !== 13;
    });
    if (candidates.length > 0) return candidates[0];
    return "";
  }
  function analyzeFiles() {
    const input = document.getElementById("ext-file-input");
    const files = input?.files;
    if (!files || files.length === 0) {
      void confirmLegacy({
        title: "Tidak ada file",
        message: "Pilih file terlebih dahulu.",
        variant: "warning",
        okLabel: "OK",
        hideCancel: true
      });
      return;
    }
    const supported = BATCH_UPLOAD_URL_CONFIG.supportedExtensions;
    const validFiles = [];
    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      const lower = f.name.toLowerCase();
      if (!supported.some((ext) => lower.endsWith(ext))) continue;
      if (f.size === 0) continue;
      validFiles.push(f);
    }
    if (validFiles.length === 0) {
      void confirmLegacy({
        title: "Tidak ada file valid",
        message: "Pastikan file berupa PDF/JPG/PNG/GIF dan tidak kosong.",
        variant: "warning",
        okLabel: "OK",
        hideCancel: true
      });
      return;
    }
    if (validFiles.length > BATCH_UPLOAD_URL_CONFIG.maxBatchSize) {
      void confirmLegacy({
        title: "Terlalu banyak file",
        message: `Maksimal ${BATCH_UPLOAD_URL_CONFIG.maxBatchSize} file per batch.`,
        variant: "warning",
        okLabel: "OK",
        hideCancel: true
      });
      return;
    }
    const tanggal = getTanggalMasukFromPage();
    batchQueue = validFiles.map((file) => {
      const filename = file.name;
      const nameWithoutExt = filename.replace(/\.[^/.]+$/, "");
      const norm = getPatientNormFromPage() || extractNormFromName(filename);
      const keteranganParts = nameWithoutExt.split(/[-_\s]+/).filter((p) => !/^\d{10}$/.test(p) && p !== norm);
      const keterangan = keteranganParts.join(" ").trim() || nameWithoutExt.replace(/[-_]+/g, " ");
      return {
        filename,
        norm,
        tanggal,
        jenis_dokumen: "Lain-lain",
        keterangan,
        url: "",
        file,
        status: "pending"
      };
    });
    updatePreview(batchQueue);
    updateStatus(`${validFiles.length} file siap diproses`);
  }
  async function crawlDokumenPasien() {
    const urlParams = new URLSearchParams(window.location.search);
    const idVisit = urlParams.get("id_visit");
    if (!idVisit) {
      void confirmLegacy({
        title: "Parameter id_visit tidak ditemukan",
        message: "Pastikan buka dari halaman detail pasien.",
        variant: "warning",
        okLabel: "OK",
        hideCancel: true
      });
      return;
    }
    updateStatus("Sedang mencari dokumen di rekam medis...");
    resetBatchAbort();
    const crawlBtn = document.getElementById("ext-crawl-btn");
    if (crawlBtn) {
      crawlBtn.disabled = true;
      crawlBtn.textContent = "Mencari...";
    }
    try {
      const targetUrl = `${window.location.origin}/admisi/pelaksanaan_pelayanan/dokumen-pasien?id_visit=${idVisit}&id_kunjungan=`;
      const response = await fetch(targetUrl, { signal: _getBatchAbortSignal() });
      if (!response.ok) throw new Error("Gagal memuat halaman dokumen pasien");
      const html = await response.text();
      const doc = new DOMParser().parseFromString(html, "text/html");
      let rows = doc.querySelectorAll("table.data-list.tabel tr");
      if (rows.length <= 1) {
        rows = doc.querySelectorAll("table.tabel tr");
      }
      if (rows.length <= 1) {
        rows = doc.querySelectorAll('table[id*="dokumen"] tr, table[class*="dokumen"] tr');
      }
      if (rows.length <= 1) {
        rows = doc.querySelectorAll("tbody tr");
      }
      const urls = [];
      for (let i = 1; i < rows.length; i++) {
        const tr = rows[i];
        let linkEl = tr.querySelector('td a[href*="/assets/dokumen-pasien/"]');
        if (!linkEl) linkEl = tr.querySelector('td a[href*="dokumen-pasien"]');
        if (!linkEl) linkEl = tr.querySelector("a[href]");
        if (!linkEl) continue;
        const urlPath = linkEl.getAttribute("href");
        if (!urlPath?.includes("/assets/dokumen-pasien/")) continue;
        const fullUrl = urlPath.startsWith("http") ? urlPath : `${window.location.origin}${urlPath}`;
        const cells = Array.from(tr.querySelectorAll("td"));
        const filenameTabel = cells[1]?.textContent?.trim() || cells[0]?.textContent?.trim() || "";
        const keteranganTd = cells[2]?.textContent?.trim() || cells[1]?.textContent?.trim() || "";
        const tglFile = cells[3]?.textContent?.trim() || cells[2]?.textContent?.trim() || "";
        const tglUpload = cells[4]?.textContent?.trim() || cells[3]?.textContent?.trim() || "";
        urls.push({ url: fullUrl, filenameTabel, tglFile, tglUpload, keteranganTabel: keteranganTd });
      }
      if (urls.length === 0) {
        updateStatus("Tidak ada dokumen ditemukan di rekam medis.");
        if (crawlBtn) {
          crawlBtn.disabled = false;
          crawlBtn.textContent = "Cari Dokumen Pasien Otomatis";
        }
        return;
      }
      batchQueue = urls.map((item) => {
        const metadata = parseMetadataFromUrl(item.url);
        metadata.tglFileTabel = item.tglFile;
        metadata.tglUploadTabel = item.tglUpload;
        metadata.filename = item.filenameTabel || metadata.filename;
        metadata.keterangan = item.keteranganTabel || metadata.filename || "-";
        metadata.selected = false;
        return metadata;
      });
      updatePreview(batchQueue);
      updateStatus(`${batchQueue.length} dokumen berhasil ditemukan!`);
    } catch (err) {
      if (err?.name === "AbortError") updateStatus("Dibatalkan.");
      else updateStatus("Error: " + err.message);
    } finally {
      if (crawlBtn) {
        crawlBtn.disabled = false;
        crawlBtn.textContent = "Cari Dokumen Pasien Otomatis";
      }
    }
  }
  async function fetchFileFromUrl(url, filename) {
    updateStatus(`Mengunduh: ${escHtml(filename)}...`);
    console.log("[Batch Upload] Fetching URL:", url);
    let response;
    const signal = _getBatchAbortSignal();
    try {
      response = await fetchWithRetry(url, { method: "GET", credentials: "same-origin", signal }, 2);
    } catch {
      response = await fetchWithRetry(
        url,
        { method: "GET", mode: "cors", credentials: "omit", signal },
        1
      );
    }
    if (!response.ok) {
      const errText = await response.text().catch(() => "");
      throw new Error(`HTTP ${response.status} \u2014 ${response.statusText || errText.slice(0, 120)}`);
    }
    const blob = await response.blob();
    if (blob.size === 0) throw new Error("File kosong (0 bytes) dari server");
    const sniff = await blob.slice(0, 512).text().catch(() => "");
    if (/^\s*<!doctype html|<html[\s>]/i.test(sniff)) {
      throw new Error(
        "Server mengembalikan halaman HTML (sesi login kadaluarsa?) \u2014 bukan file dokumen"
      );
    }
    const ext = filename.includes(".") ? "." + filename.split(".").pop() : "";
    const safeName = filename.replace(/[<>:"/\\|?*]/g, "_");
    return new File([blob], safeName, {
      type: blob.type || `application/${ext.slice(1) || "octet-stream"}`
    });
  }
  async function getImageDimensions(blob) {
    if (typeof createImageBitmap === "function") {
      const bmp = await createImageBitmap(blob);
      try {
        return { width: bmp.width, height: bmp.height };
      } finally {
        bmp.close?.();
      }
    }
    return new Promise((resolve, reject) => {
      const img = new Image();
      const url = URL.createObjectURL(blob);
      img.onload = () => {
        URL.revokeObjectURL(url);
        resolve({ width: img.naturalWidth, height: img.naturalHeight });
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error("Tidak bisa membaca dimensi gambar"));
      };
      img.src = url;
    });
  }
  async function rasterizeToJpeg(file) {
    const canvas = document.createElement("canvas");
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error("Gagal memuat gambar untuk konversi ke PDF"));
        el.src = url;
      });
      const width = Math.max(1, img.naturalWidth);
      const height = Math.max(1, img.naturalHeight);
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas 2D tidak tersedia");
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0);
      const jpegBlob = await new Promise(
        (resolve) => canvas.toBlob(resolve, "image/jpeg", 0.92)
      );
      if (!jpegBlob) throw new Error("Gagal rasterisasi gambar ke JPEG");
      return {
        bytes: new Uint8Array(await jpegBlob.arrayBuffer()),
        width,
        height
      };
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  async function convertFileToPdf(file) {
    const head = new Uint8Array(await file.slice(0, 16).arrayBuffer());
    const kind = sniffFileKind(head);
    const name = file.name.replace(/\.[a-z0-9]+$/i, ".pdf");
    if (kind === "pdf") {
      return new File([file], name, { type: "application/pdf" });
    }
    if (kind === "jpeg") {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const { width, height } = await getImageDimensions(file);
      return new File([buildSingleJpegPdf(bytes, width, height)], name, {
        type: "application/pdf"
      });
    }
    if (kind === "png" || kind === "gif" || kind === "webp") {
      const { bytes, width, height } = await rasterizeToJpeg(file);
      return new File([buildSingleJpegPdf(bytes, width, height)], name, {
        type: "application/pdf"
      });
    }
    throw new Error(
      `File bukan PDF/gambar yang bisa dikonversi (${file.type || "tipe tidak diketahui"}) \u2014 upload dibatalkan`
    );
  }
  function generateTimestampKeterangan() {
    const now = /* @__PURE__ */ new Date();
    const yyyy = now.getFullYear();
    const mm = String(now.getMonth() + 1).padStart(2, "0");
    const dd = String(now.getDate()).padStart(2, "0");
    const hh = String(now.getHours()).padStart(2, "0");
    const mi = String(now.getMinutes()).padStart(2, "0");
    const ss = String(now.getSeconds()).padStart(2, "0");
    return `${yyyy}-${mm}-${dd} ${hh}:${mi}:${ss}`;
  }
  function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
  var _docRowsCache = null;
  var _docRowsLookupFailures = 0;
  var DOC_ROWS_CACHE_TTL_MS = 6e4;
  var MAX_DOC_ROWS_LOOKUP_FAILURES = 2;
  function resetDocRowsCache() {
    _docRowsCache = null;
    _docRowsLookupFailures = 0;
  }
  function findDocumentTable(doc) {
    const selectors = [
      "table.data-list.tabel",
      "table.tabel",
      'table[id*="dokumen"]',
      'table[class*="dokumen"]'
    ];
    for (const selector of selectors) {
      const table = doc.querySelector(selector);
      if (table && table.querySelectorAll("tr").length > 1) return table;
    }
    const fallback = doc.querySelector("table");
    return fallback && fallback.querySelectorAll("tr").length > 1 ? fallback : null;
  }
  async function fetchVisitDocumentRows(idVisit) {
    const targetUrl = `${window.location.origin}/admisi/pelaksanaan_pelayanan/dokumen-pasien?id_visit=${encodeURIComponent(idVisit)}&id_kunjungan=`;
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        const response = await fetch(targetUrl, {
          credentials: "same-origin",
          cache: "no-store",
          signal: _getBatchAbortSignal()
        });
        if (!response.ok) {
          console.warn(
            `[Batch Upload] Daftar dokumen tidak terbaca: HTTP ${response.status} (percobaan ${attempt}/2)`
          );
          if (attempt < 2) {
            await sleep(800);
            continue;
          }
          return null;
        }
        const doc = new DOMParser().parseFromString(await response.text(), "text/html");
        const table = findDocumentTable(doc);
        if (!table) {
          console.warn(
            `[Batch Upload] Daftar dokumen tidak terbaca: tabel dokumen tidak ditemukan (percobaan ${attempt}/2)`
          );
          if (attempt < 2) {
            await sleep(800);
            continue;
          }
          return null;
        }
        return Array.from(table.querySelectorAll("tr")).map((tr) => (tr.textContent || "").replace(/\s+/g, " ").trim().toLowerCase()).filter((row) => row.length > 0);
      } catch (e) {
        console.warn(
          `[Batch Upload] Daftar dokumen tidak terbaca: ${e.message} (percobaan ${attempt}/2)`
        );
        if (_getBatchAbortSignal().aborted) return null;
        if (attempt < 2) {
          await sleep(800);
          continue;
        }
        return null;
      }
    }
    return null;
  }
  function claimPageShowsDocument(fileName, extraNeedles = []) {
    const needles = usableNeedles([documentMatchNeedle(fileName), ...extraNeedles]).filter(
      (n) => n.length >= 12
    );
    if (!needles.length) return false;
    const modalId = BATCH_UPLOAD_URL_CONFIG.modalId;
    const modal = document.getElementById(modalId);
    const modalText = modal ? modal.textContent || "" : "";
    const pageText = (document.body?.innerText || "").split(modalText).join(" ");
    const attrHay = Array.from(document.querySelectorAll("[src], [href], [data]")).filter((el) => !el.closest("#" + modalId)).map(
      (el) => `${el.getAttribute("src") || ""} ${el.getAttribute("href") || ""} ${el.getAttribute("data") || ""}`
    ).join(" ");
    const scriptHay = Array.from(document.scripts).map((sc) => sc.textContent || "").join(" ");
    const hay = normalizeForMatch(`${pageText} ${attrHay} ${scriptHay}`);
    return needles.some((n) => hay.includes(n));
  }
  function parseDocumentRowsFromHtml(html) {
    const doc = new DOMParser().parseFromString(html, "text/html");
    const table = findDocumentTable(doc);
    if (!table) return [];
    const out = [];
    table.querySelectorAll("tr").forEach((tr) => {
      const idDokumen = tr.querySelector("[id-dokumen]")?.getAttribute("id-dokumen") || "";
      if (!idDokumen) return;
      const link = tr.querySelector('a[href*="/assets/dokumen-pasien/"]');
      const cells = Array.from(tr.querySelectorAll("td")).map((td) => (td.textContent || "").trim());
      out.push({
        idDokumen,
        namaFile: cells[1] || "",
        href: link?.getAttribute("href") || "",
        jenis: cells[2] || "",
        keterangan: cells[3] || "",
        tglFile: cells[4] || "",
        tglUpload: cells[5] || ""
      });
    });
    return out;
  }
  function normalizeDocName(name) {
    const base = String(name ?? "").split(/[\\/]/).pop() || "";
    return base.trim().toLowerCase();
  }
  function findDuplicateByName(docs, names) {
    const wanted = new Set(names.map(normalizeDocName).filter(Boolean));
    if (!wanted.size) return null;
    for (const doc of docs) {
      if (wanted.has(normalizeDocName(doc.namaFile))) return doc;
    }
    return null;
  }
  function bytesEqual(a, b) {
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
    return true;
  }
  function serializeEditDocumentForm(doc, idVisit) {
    const form = doc.getElementById("data-form");
    const body = new URLSearchParams();
    if (!form) return body;
    new FormData(form).forEach((v, k) => {
      if (typeof v === "string") body.append(k, v);
    });
    body.set("id-visit", idVisit);
    return body;
  }
  function currentDocumentVisit(doc) {
    const sel = doc.querySelector("#id-visit");
    return (sel?.value || "").trim();
  }
  var _existingDocsCache = null;
  var _existingDocSizeCache = /* @__PURE__ */ new Map();
  function resetDedupeCache() {
    _existingDocsCache = null;
    _existingDocSizeCache.clear();
  }
  async function getExistingDocuments(idVisit) {
    if (_existingDocsCache && _existingDocsCache.idVisit === idVisit) {
      return _existingDocsCache.docs;
    }
    try {
      const targetUrl = `${window.location.origin}/admisi/pelaksanaan_pelayanan/dokumen-pasien?id_visit=${encodeURIComponent(idVisit)}&id_kunjungan=`;
      const response = await fetch(targetUrl, {
        credentials: "same-origin",
        cache: "no-store",
        signal: _getBatchAbortSignal()
      });
      if (!response.ok) {
        console.warn(
          "[Batch Upload] Daftar dokumen tidak terbaca (HTTP " + response.status + ") \u2014 dedupe tidak aktif untuk batch ini"
        );
        return null;
      }
      const docs = parseDocumentRowsFromHtml(await response.text());
      _existingDocsCache = { idVisit, docs };
      return docs;
    } catch (e) {
      console.warn(
        "[Batch Upload] Daftar dokumen gagal dimuat \u2014 dedupe tidak aktif:",
        e.message
      );
      return null;
    }
  }
  async function getExistingDocSize(doc) {
    if (!doc.href) return null;
    const cached = _existingDocSizeCache.get(doc.idDokumen);
    if (cached !== void 0) return cached;
    let size = null;
    try {
      const res = await fetch(doc.href, {
        method: "HEAD",
        credentials: "same-origin",
        cache: "no-store",
        signal: _getBatchAbortSignal()
      });
      const len = res.headers.get("content-length");
      if (res.ok && len !== null && Number.isFinite(Number(len))) size = Number(len);
    } catch {
      size = null;
    }
    _existingDocSizeCache.set(doc.idDokumen, size);
    return size;
  }
  async function fetchExistingDocBytes(doc) {
    if (!doc.href) return null;
    try {
      const res = await fetch(doc.href, {
        credentials: "same-origin",
        cache: "no-store",
        signal: _getBatchAbortSignal()
      });
      if (!res.ok) return null;
      const buf = new Uint8Array(await res.arrayBuffer());
      return buf.length ? buf : null;
    } catch {
      return null;
    }
  }
  async function compareDocBytes(doc, buffers, sizes) {
    const size = await getExistingDocSize(doc);
    if (size !== null && !sizes.has(size)) return "different";
    const bytes = await fetchExistingDocBytes(doc);
    if (!bytes) return "unknown";
    return buffers.some((b) => bytesEqual(b, bytes)) ? "same" : "different";
  }
  async function findExistingDuplicate(idVisit, candidates) {
    const docs = await getExistingDocuments(idVisit);
    if (!docs || !docs.length) return null;
    const buffers = [];
    for (const c of candidates) {
      try {
        buffers.push(new Uint8Array(await c.arrayBuffer()));
      } catch {
      }
    }
    if (!buffers.length) return null;
    const sizes = new Set(buffers.map((b) => b.length));
    const wanted = new Set(candidates.map((c) => normalizeDocName(c.name)).filter(Boolean));
    for (const doc of docs) {
      if (!wanted.has(normalizeDocName(doc.namaFile))) continue;
      const cmp = await compareDocBytes(doc, buffers, sizes);
      if (cmp === "same") return { doc, verified: true };
      if (cmp === "unknown") return { doc, verified: false };
    }
    for (const doc of docs) {
      const cmp = await compareDocBytes(doc, buffers, sizes);
      if (cmp === "same") return { doc, verified: true };
    }
    return null;
  }
  async function moveDocumentToVisit(norm, idDokumen, idVisit) {
    const formUrl = `${window.location.origin}/admisi/pelaksanaan_pelayanan/dokumen-pasien/form-edit-tanggal-dokumen?id-pasien=${encodeURIComponent(norm)}&id-dokumen=${encodeURIComponent(idDokumen)}`;
    const loadForm = async () => {
      try {
        const r = await fetch(formUrl, {
          credentials: "same-origin",
          cache: "no-store",
          signal: _getBatchAbortSignal()
        });
        if (!r.ok) return null;
        return new DOMParser().parseFromString(await r.text(), "text/html");
      } catch {
        return null;
      }
    };
    const doc = await loadForm();
    if (!doc || !doc.getElementById("data-form")) {
      return { ok: false, message: "form edit dokumen tidak tersedia" };
    }
    const before = currentDocumentVisit(doc);
    if (before === idVisit) {
      return { ok: true, message: "sudah di kunjungan ini (dilewati)" };
    }
    const body = serializeEditDocumentForm(doc, idVisit);
    try {
      const res = await fetchWithRetry(
        "/admisi/pelaksanaan_pelayanan/dokumen-pasien/control?sub=edit-tanggal-file",
        {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: body.toString(),
          signal: _getBatchAbortSignal()
        },
        1
      );
      const text = await res.text().catch(() => "");
      let status = "";
      let message = "";
      try {
        const j = JSON.parse(text);
        status = String(j.status ?? "");
        message = String(j.message ?? "");
      } catch {
      }
      if (!res.ok || status !== "success") {
        return {
          ok: false,
          message: message || `server menolak (${res.status}) ${text.slice(0, 120)}`
        };
      }
      const afterDoc = await loadForm();
      const after = afterDoc ? currentDocumentVisit(afterDoc) : "";
      if (after !== idVisit) {
        return {
          ok: false,
          message: `tersimpan tapi kunjungan belum berubah (${after || "tidak terbaca"})`
        };
      }
      _existingDocsCache = null;
      _existingDocSizeCache.clear();
      return { ok: true, message: message || `dipindah dari kunjungan ${before || "-"}` };
    } catch (e) {
      return { ok: false, message: e.message };
    }
  }
  function currentVisitId() {
    return new URLSearchParams(window.location.search).get("id_visit") || "";
  }
  function filterMoveDocuments(docs, query) {
    const q = (query || "").trim().toLowerCase();
    if (!q) return [...docs];
    return docs.filter(
      (d) => [d.namaFile, d.jenis, d.keterangan, d.tglFile, d.tglUpload].some(
        (v) => String(v || "").toLowerCase().includes(q)
      )
    );
  }
  var _moveDocs = [];
  function setMoveInfo(text) {
    const info = document.getElementById("ext-move-info");
    if (info) info.textContent = text;
  }
  function updateMoveStartState() {
    const checked = document.querySelectorAll("#ext-move-list input[data-doc-id]:checked").length;
    const btn = document.getElementById("ext-move-start-btn");
    if (!btn) return;
    btn.disabled = checked === 0;
    btn.textContent = checked ? `Pindahkan ke Kunjungan Ini (${checked})` : "Pindahkan ke Kunjungan Ini";
  }
  function renderMoveList() {
    const listEl = document.getElementById("ext-move-list");
    if (!listEl) return;
    if (!_moveDocs.length) {
      listEl.style.display = "none";
      return;
    }
    const searchEl = document.getElementById("ext-move-search");
    const docs = filterMoveDocuments(_moveDocs, searchEl?.value || "");
    listEl.style.display = "block";
    listEl.innerHTML = docs.length ? docs.map((d) => {
      let href = "";
      if (d.href) {
        try {
          const u = new URL(d.href, window.location.origin);
          if (u.protocol === "http:" || u.protocol === "https:") href = u.href;
        } catch {
          href = "";
        }
      }
      const previewBtn = href ? `<button type="button" data-preview-action="1" data-preview-href="${escHtml(href)}" class="ext-btn ext-btn-secondary ext-move-preview-btn" style="padding:4px 8px;font-size:11px;line-height:1;flex:0 0 auto;">Preview</button>` : `<button type="button" data-preview-action="1" aria-disabled="true" tabindex="-1" class="ext-btn ext-btn-secondary ext-move-preview-btn" style="padding:4px 8px;font-size:11px;line-height:1;flex:0 0 auto;opacity:.5;cursor:not-allowed;">Preview</button>`;
      return `
      <label style="display:flex;gap:8px;align-items:flex-start;padding:8px 10px;border-bottom:1px solid #f1f5f9;cursor:pointer;">
        <input type="checkbox" data-doc-id="${escHtml(d.idDokumen)}" style="margin-top:3px;">
        <span style="min-width:0;flex:1;">
          <span style="display:block;font-size:12px;font-weight:600;color:#0f172a;word-break:break-all;">${escHtml(d.namaFile || d.href || "(tanpa nama)")}</span>
          <span style="display:block;font-size:11px;color:#64748b;">${escHtml([d.jenis, d.keterangan].filter(Boolean).join(" \u2022 ") || "-")}</span>
          <span style="display:block;font-size:11px;color:#94a3b8;">File: ${escHtml(d.tglFile || "-")} \u2022 Upload: ${escHtml(d.tglUpload || "-")}</span>
          <span data-status-for="${escHtml(d.idDokumen)}" style="display:block;font-size:11px;margin-top:2px;"></span>
        </span>
        ${previewBtn}
      </label>`;
    }).join("") : '<div style="padding:10px;font-size:12px;color:#64748b;">Tidak ada dokumen yang cocok.</div>';
    updateMoveStartState();
  }
  async function loadMoveDocs() {
    const idVisit = currentVisitId();
    if (!idVisit) {
      setMoveInfo("Parameter id_visit tidak ditemukan di URL.");
      return;
    }
    setMoveInfo("Memuat daftar dokumen...");
    resetDedupeCache();
    const docs = await getExistingDocuments(idVisit);
    if (!docs) {
      setMoveInfo("Daftar dokumen tidak terbaca (sesi/login?). Muat ulang halaman lalu coba lagi.");
      return;
    }
    _moveDocs = docs;
    const searchEl = document.getElementById("ext-move-search");
    if (searchEl) searchEl.style.display = docs.length ? "block" : "none";
    setMoveInfo(
      `${docs.length} dokumen ditemukan. Pilih satu atau beberapa lalu pindahkan ke kunjungan ini.`
    );
    renderMoveList();
  }
  async function moveSelectedDocs() {
    const idVisit = currentVisitId();
    const norm = getPatientNormFromPage();
    if (!idVisit) {
      setMoveInfo("Parameter id_visit tidak ditemukan di URL.");
      return;
    }
    if (!norm) {
      setMoveInfo("NORM pasien tidak terbaca dari halaman.");
      return;
    }
    const ids = Array.from(
      document.querySelectorAll("#ext-move-list input[data-doc-id]:checked")
    ).map((cb) => cb.dataset.docId || "").filter(Boolean);
    if (!ids.length) return;
    const btn = document.getElementById("ext-move-start-btn");
    if (btn) btn.disabled = true;
    let moved = 0;
    let skipped = 0;
    let failed = 0;
    for (let i = 0; i < ids.length; i++) {
      const id = ids[i];
      const esc = typeof CSS !== "undefined" && CSS.escape ? CSS.escape(id) : id;
      const st = document.querySelector(`[data-status-for="${esc}"]`);
      if (st) {
        st.textContent = `Memproses ${i + 1}/${ids.length}...`;
        st.style.color = "#2563eb";
      }
      const res = await moveDocumentToVisit(norm, id, idVisit);
      const isSkip = res.ok && /dilewati/.test(res.message);
      if (res.ok) {
        if (isSkip) skipped++;
        else moved++;
        if (st) {
          st.textContent = (isSkip ? "\u2139\uFE0F " : "\u2705 ") + res.message;
          st.style.color = isSkip ? "#64748b" : "#059669";
        }
      } else {
        failed++;
        if (st) {
          st.textContent = "\u274C " + res.message;
          st.style.color = "#dc2626";
        }
      }
    }
    setMoveInfo(`Selesai: ${moved} dipindah, ${skipped} sudah di kunjungan ini, ${failed} gagal.`);
    resetDedupeCache();
    if (btn) btn.disabled = false;
  }
  async function getDocRowsSnapshot(idVisit, options = {}) {
    if (_getBatchAbortSignal().aborted) return null;
    const cached = _docRowsCache;
    if (!options.fresh && cached && cached.idVisit === idVisit && Date.now() - cached.at < DOC_ROWS_CACHE_TTL_MS) {
      return cached.rows;
    }
    if (_docRowsLookupFailures >= MAX_DOC_ROWS_LOOKUP_FAILURES) return null;
    const rows = await fetchVisitDocumentRows(idVisit);
    _docRowsCache = { idVisit, rows, at: Date.now() };
    if (rows) _docRowsLookupFailures = 0;
    else _docRowsLookupFailures += 1;
    return rows;
  }
  function describeVerification(result) {
    const parts = [];
    parts.push(
      result.rowsBeforeCount === null || result.rowsAfterCount === null ? "daftar dokumen tidak terbaca" : `daftar dokumen ${result.rowsBeforeCount} \u2192 ${result.rowsAfterCount} baris`
    );
    if (result.status === "mismatch" && result.addedRows.length > 0) {
      parts.push(`baris baru: ${result.addedRows.map((row) => `"${row}"`).join(" | ")}`);
    } else if (result.status === "missing") {
      parts.push("tidak ada baris baru");
    }
    return parts.join(", ");
  }
  async function verifyDocumentUpload(idVisit, fileName, extraNeedles, rowsBefore) {
    const snapshot = async () => verifyDocumentSaved({
      responseBody: "",
      fileName,
      extraNeedles,
      rowsBefore,
      rowsAfter: await getDocRowsSnapshot(idVisit, { fresh: true })
    });
    let result = await snapshot();
    if (result.status === "saved") {
      return { status: "saved", detail: describeVerification(result), source: "rows" };
    }
    if (result.status === "missing") {
      await sleep(1500);
      result = await snapshot();
      if (result.status === "saved") {
        return { status: "saved", detail: describeVerification(result), source: "rows" };
      }
    }
    if (result.status === "unknown" && claimPageShowsDocument(fileName, extraNeedles)) {
      return {
        status: "saved",
        detail: "terlihat di halaman klaim (daftar dokumen tidak terbaca)",
        source: "claim"
      };
    }
    return { status: result.status, detail: describeVerification(result) };
  }
  function evaluateUploadResponse(body, contentType) {
    const serverMessage = extractJsonServerMessage(body) ?? void 0;
    const withMessage = (verdict) => serverMessage && !verdict.serverMessage ? { ...verdict, serverMessage } : verdict;
    if (/application\/json/i.test(contentType)) {
      const json = evaluateJsonPayload(body);
      return withMessage(
        json.ok ? { ok: true } : { ok: false, message: json.message || "Server rejected" }
      );
    }
    const looksHtml = /text\/html/i.test(contentType) || /^\s*(?:<!doctype\s+html|<html[\s>])/i.test(body);
    if (looksHtml) {
      const verdict = parseMorbisHtmlResponse(body);
      if (verdict.loginExpired) {
        return withMessage({
          ok: false,
          message: verdict.message || "Sesi login kadaluarsa \u2014 login ulang lalu coba lagi"
        });
      }
      if (!verdict.ok) {
        return withMessage({ ok: false, message: verdict.message || "Server menolak upload" });
      }
      return withMessage({ ok: true, rejectedMarker: verdict.rejectedMarker });
    }
    const trimmed = body.trim();
    const plainMessage = cleanServerMessage(trimmed, 200) || void 0;
    if (isMorbisApplicationErrorMessage(trimmed)) {
      return withMessage({ ok: true, rejectedMarker: true, serverMessage: plainMessage });
    }
    if (/^(error|gagal|failed)/i.test(trimmed)) {
      return withMessage({ ok: false, message: `Server: ${plainMessage}` });
    }
    return withMessage({ ok: true, serverMessage: plainMessage });
  }
  function describeServerFailure(body, statusText) {
    return extractServerErrorMessage(body) || cleanServerMessage(htmlToVisibleText(body), 200) || statusText || "tanpa keterangan";
  }
  async function processAndUploadSingleUrl(metadata, idVisitStr) {
    try {
      const uploadName = rewriteUploadFilename(metadata, metadata.keterangan);
      updateStatus(`Download: ${escHtml(metadata.filename)}...`);
      let file;
      let sourceFile = null;
      if (metadata.file) {
        file = new File([metadata.file], uploadName, { type: metadata.file.type });
        sourceFile = metadata.file;
        updateStatus(`Konversi ke PDF: ${escHtml(metadata.filename)}...`);
      } else {
        file = await fetchFileFromUrl(metadata.url, uploadName);
        sourceFile = new File([file], metadata.filename, { type: file.type });
        updateStatus(`Konversi ke PDF: ${escHtml(metadata.filename)}...`);
      }
      file = await convertFileToPdf(file);
      const norm = resolveNorm(metadata);
      if (!norm) {
        return {
          success: false,
          error: "NORM pasien tidak terbaca dari halaman \u2014 upload dibatalkan (bukan sukses)"
        };
      }
      metadata.norm = norm;
      {
        const candidates = sourceFile ? [file, sourceFile] : [file];
        const dup = await findExistingDuplicate(idVisitStr, candidates);
        if (dup && !dup.verified) {
          return {
            success: false,
            unverified: true,
            error: `Nama dokumen sama (${dup.doc.namaFile}) tapi isinya tidak bisa diverifikasi \u2014 tidak dipindah & tidak di-upload. Cek manual halaman dokumen pasien.`
          };
        }
        if (dup) {
          updateStatus(`Dokumen sudah ada (${dup.doc.namaFile}) \u2014 pindahkan kunjungan...`);
          const moved = await moveDocumentToVisit(norm, dup.doc.idDokumen, idVisitStr);
          if (moved.ok) {
            return {
              success: true,
              moved: true,
              info: `Sudah ada: ${dup.doc.namaFile} \u2192 ${moved.message} (tidak di-upload ulang)`
            };
          }
          return {
            success: false,
            error: `Dokumen sudah ada (${dup.doc.namaFile}) tapi gagal dipindah: ${moved.message}`
          };
        }
      }
      const formData = new FormData();
      formData.append("id_visit", idVisitStr);
      formData.append("norm", norm);
      formData.append("tgl_file", metadata.tanggal);
      formData.append("jenis_dokumen", metadata.jenis_dokumen || "Lain-lain");
      formData.append("dok", file);
      const keterangan = generateTimestampKeterangan();
      formData.append("keterangan", keterangan);
      const rowsBefore = await getDocRowsSnapshot(idVisitStr);
      updateStatus(`Upload: ${escHtml(file.name)} (${(file.size / 1024).toFixed(0)} KB)...`);
      const uploadResponse = await fetchWithRetry(
        BATCH_UPLOAD_URL_CONFIG.uploadEndpoint,
        {
          method: "POST",
          body: formData,
          credentials: "same-origin",
          signal: _getBatchAbortSignal()
        },
        2
      );
      if (!uploadResponse.ok && uploadResponse.redirected) {
        throw new Error("Sesi login kadaluarsa \u2014 login ulang di tab ini lalu coba lagi");
      }
      const result = await uploadResponse.text().catch(() => "");
      const responseType = uploadResponse.headers.get("content-type") || "";
      const verdict = uploadResponse.ok ? evaluateUploadResponse(result, responseType) : {
        ok: false,
        message: `Server ${uploadResponse.status}: ${describeServerFailure(result, uploadResponse.statusText)}`
      };
      const verification = _getBatchAbortSignal().aborted ? { status: "unknown", detail: "batch dibatalkan" } : await verifyDocumentUpload(idVisitStr, file.name, [keterangan], rowsBefore);
      if (verification.status === "saved") {
        resetDedupeCache();
        if (!verdict.ok) {
          console.warn(
            "[Batch Upload] Respons server terlihat gagal, tapi dokumen ADA di daftar dokumen \u2014 dianggap sukses.",
            verdict.message
          );
        }
        return { success: true, result };
      }
      const serverSaid = verdict.serverMessage || verdict.message || summarizeMorbisResponse(result);
      const httpInfo = `${uploadResponse.status} ${responseType || "tanpa content-type"}`;
      if (verification.status === "mismatch") {
        console.warn(
          "[Batch Upload] Ada baris baru di daftar tapi nama tidak cocok:",
          file.name,
          "|",
          serverSaid,
          "|",
          verification.detail
        );
        return {
          success: false,
          unverified: true,
          error: `Server: ${serverSaid} \u2014 tapi baris baru di daftar tidak memuat nama upload kita (${verification.detail}). Cek manual.`
        };
      }
      if (verification.status === "missing") {
        console.warn(
          "[Batch Upload] Dokumen TIDAK tersimpan:",
          file.name,
          "|",
          serverSaid,
          "|",
          verification.detail,
          `| ${httpInfo}`
        );
        return {
          success: false,
          error: `Dokumen tidak tersimpan \u2014 ${verification.detail}. Server: ${serverSaid}. Respons ${httpInfo}.`
        };
      }
      if (!verdict.ok) return { success: false, error: verdict.message || "Server menolak upload" };
      if (verdict.rejectedMarker) {
        console.debug(
          "[Batch Upload] Respons HTML berisi marker error tanpa pesan terbaca \u2014 terkirim, tapi belum terverifikasi.",
          summarizeMorbisResponse(result)
        );
      }
      return {
        success: false,
        unverified: true,
        error: `Terkirim (server: ${serverSaid || "tanpa pesan"}), tapi belum bisa dipastikan tersimpan \u2014 ${verification.detail}.`
      };
    } catch (error) {
      const msg = error.message;
      if (msg === "Batch cancelled") throw error;
      let friendly = msg;
      if (msg.includes("Failed to fetch") || msg.includes("NetworkError")) {
        friendly = "Network error \u2014 cek koneksi atau CORS";
      } else if (msg.includes("timeout") || msg.includes("AbortError")) {
        friendly = "Timeout \u2014 server tidak merespon dalam 30 detik";
      } else if (/abort/i.test(msg)) {
        friendly = "Permintaan dihentikan sebelum server menjawab (timeout halaman/cancel) \u2014 coba lagi";
      } else if (msg.includes("0 bytes")) {
        friendly = "File kosong dari server";
      }
      return { success: false, error: friendly };
    }
  }
  async function runBatchQueue() {
    if (isProcessing) return;
    resetBatchAbort();
    resetDocRowsCache();
    resetDedupeCache();
    isProcessing = true;
    const runSeq = ++batchRunSeq;
    toggleUIProcessingState(true);
    const startBtn = document.getElementById("ext-start-upload-btn");
    if (startBtn) startBtn.textContent = "Memproses...";
    const urlParams = new URLSearchParams(window.location.search);
    const idVisitStr = urlParams.get("id_visit") || "";
    if (!idVisitStr) {
      void confirmLegacy({
        title: "ID Visit tidak ditemukan",
        message: "Pastikan buka dari halaman detail pasien.",
        variant: "warning",
        okLabel: "OK",
        hideCancel: true
      });
      toggleUIProcessingState(false);
      isProcessing = false;
      if (startBtn) startBtn.textContent = "Mulai Upload";
      return;
    }
    let successCount = 0;
    let errorCount = 0;
    let unverifiedCount = 0;
    let cancelled = false;
    const itemsToUpload = batchQueue.filter(isUploadCandidate);
    const total = itemsToUpload.length;
    if (total === 0) {
      void confirmLegacy({
        title: "Tidak ada dokumen dipilih",
        message: "Tidak ada dokumen yang dipilih untuk diupload.",
        variant: "warning",
        okLabel: "OK",
        hideCancel: true
      });
      toggleUIProcessingState(false);
      isProcessing = false;
      updateStatus("");
      if (startBtn) startBtn.textContent = "Mulai Upload";
      return;
    }
    for (let i = 0; i < total; i++) {
      if (_getBatchAbortSignal().aborted) {
        cancelled = true;
        updateStatus("Batch dibatalkan oleh user");
        break;
      }
      const currentIdVisit = new URLSearchParams(window.location.search).get("id_visit") || "";
      if (!currentIdVisit) {
        updateStatus("ID Visit hilang dari URL \u2014 batch dihentikan");
        break;
      }
      if (currentIdVisit !== idVisitStr) {
        console.warn("[Batch Upload] ID Visit berubah mid-batch:", idVisitStr, "->", currentIdVisit);
      }
      const metadata = itemsToUpload[i];
      updateStatus(`[${i + 1}/${total}] ${escHtml(metadata.filename)}...`);
      try {
        const currentIdVisit2 = new URLSearchParams(window.location.search).get("id_visit") || idVisitStr;
        const result = await processAndUploadSingleUrl(metadata, currentIdVisit2);
        if (result.success) {
          metadata.status = "success";
          metadata.info = result.moved ? result.info : void 0;
          successCount++;
        } else if (result.unverified) {
          metadata.status = "warning";
          metadata.error = result.error;
          unverifiedCount++;
        } else {
          metadata.status = "error";
          metadata.error = result.error;
          errorCount++;
        }
      } catch (error) {
        if (error instanceof Error && error.message === "Batch cancelled") {
          cancelled = true;
          updateStatus("Batch dibatalkan");
          break;
        }
        metadata.status = "error";
        metadata.error = error.message;
        errorCount++;
      }
      const progress = (i + 1) / total * 100;
      updateProgress(progress);
      updatePreview(batchQueue);
    }
    const summaryParts = cancelled ? ["Batch dibatalkan:", `${successCount} sukses`] : [`Selesai ${total} dokumen:`, `${successCount} sukses`];
    if (unverifiedCount > 0) summaryParts.push(`${unverifiedCount} belum terverifikasi`);
    if (errorCount > 0) summaryParts.push(`${errorCount} gagal`);
    updateStatus(summaryParts.join(" "));
    if (errorCount > 0) {
      console.warn(
        "[Batch Upload] Failed:",
        batchQueue.filter((item) => item.status === "error").map((item) => `${item.filename}: ${item.error}`)
      );
    }
    if (unverifiedCount > 0) {
      console.warn(
        "[Batch Upload] Belum terverifikasi (dokumen tidak terlihat di daftar):",
        batchQueue.filter((item) => item.status === "warning").map((item) => `${item.filename}: ${item.error}`)
      );
    }
    const buttonsContainer = document.querySelector(
      "#" + BATCH_UPLOAD_URL_CONFIG.modalId + " .ext-modal-buttons"
    );
    const retryableCount = errorCount + unverifiedCount;
    if (buttonsContainer) {
      const reloadBtn = `<button class="ext-btn ext-btn-purple" id="ext-reload-btn"><span style="display:inline-flex;align-items:center;gap:7px;">${Icons.refresh} Reload Halaman</span></button>`;
      const retryBtn = retryableCount > 0 ? `<button class="ext-btn ext-btn-secondary" id="ext-retry-failed-btn" style="border-color:#fbbf24;color:#92400e;">${unverifiedCount > 0 ? "Ulangi Gagal/Belum Pasti" : "Ulangi yang Gagal"}</button>` : "";
      buttonsContainer.innerHTML = `<div style="display:flex;gap:8px;justify-content:flex-end;">${retryBtn}${reloadBtn}</div>`;
      document.getElementById("ext-reload-btn")?.addEventListener("click", () => window.location.reload());
      if (retryableCount > 0) {
        document.getElementById("ext-retry-failed-btn")?.addEventListener("click", () => {
          batchQueue.forEach((item) => {
            if (item.status === "error" || item.status === "warning") {
              item.status = "pending";
              item.error = void 0;
              item.info = void 0;
            }
          });
          updatePreview(batchQueue);
          void runBatchQueue();
        });
      }
    }
    if (runSeq === batchRunSeq) {
      isProcessing = false;
      toggleUIProcessingState(false);
    }
  }
  async function testSingleUpload() {
    if (batchQueue.length === 0) {
      void confirmLegacy({
        title: "Tidak ada dokumen",
        message: "Tidak ada dokumen untuk ditest.",
        variant: "warning",
        okLabel: "OK",
        hideCancel: true
      });
      return;
    }
    if (isProcessing) return;
    isProcessing = true;
    resetBatchAbort();
    resetDocRowsCache();
    resetDedupeCache();
    toggleUIProcessingState(true);
    const firstItem = batchQueue[0];
    updateStatus("Testing single upload...");
    const urlParams = new URLSearchParams(window.location.search);
    const idVisitStr = urlParams.get("id_visit") || "";
    try {
      const result = await processAndUploadSingleUrl(firstItem, idVisitStr);
      if (result.success) {
        firstItem.status = "success";
        firstItem.info = result.moved ? result.info : void 0;
        updateStatus(
          result.moved ? "Test sukses: dokumen sudah ada \u2192 kunjungan dipindah." : "Test sukses! Detail di console."
        );
      } else if (result.unverified) {
        firstItem.status = "warning";
        firstItem.error = result.error;
        updateStatus("Terkirim, tapi belum terverifikasi (lihat console).");
      } else {
        firstItem.status = "error";
        firstItem.error = result.error;
        updateStatus("Test gagal! Detail di console.");
      }
    } catch (error) {
      firstItem.status = "error";
      firstItem.error = error.message;
      updateStatus("Test error! Detail di console.");
    }
    updatePreview(batchQueue);
    toggleUIProcessingState(false);
    isProcessing = false;
  }
  function startBatchUpload() {
    if (batchQueue.length === 0) {
      void confirmLegacy({
        title: "Tidak ada dokumen",
        message: "Tidak ada dokumen untuk diproses.",
        variant: "warning",
        okLabel: "OK",
        hideCancel: true
      });
      return;
    }
    const selectedCount = batchQueue.filter((i) => i.selected !== false).length;
    if (selectedCount === 0) {
      void confirmLegacy({
        title: "Tidak ada dokumen dipilih",
        message: "Centang dokumen yang ingin diupload.",
        variant: "warning",
        okLabel: "OK",
        hideCancel: true
      });
      return;
    }
    void (async () => {
      const yes = await confirmLegacy({
        title: `Upload ${selectedCount} dokumen?`,
        message: "Proses ini tidak dapat dibatalkan.",
        variant: "warning",
        okLabel: "Ya, Upload"
      });
      if (yes) runBatchQueue();
    })();
  }
  function hasIdVisitParam() {
    return !!new URLSearchParams(window.location.search).get("id_visit");
  }
  async function crawlDokumenPasienToSidepanel() {
    const urlParams = new URLSearchParams(window.location.search);
    const idVisit = urlParams.get("id_visit");
    if (!idVisit) {
      chrome.runtime.sendMessage({
        type: "TAB_ACTION_RESULT",
        action: "BATCH_UPLOAD_ERROR",
        data: { error: "Parameter id_visit tidak ditemukan di URL." }
      }).catch(console.error);
      return;
    }
    try {
      resetBatchAbort();
      const targetUrl = `${window.location.origin}/admisi/pelaksanaan_pelayanan/dokumen-pasien?id_visit=${idVisit}&page=85&id_kunjungan=`;
      const response = await fetch(targetUrl);
      if (!response.ok) throw new Error("Gagal memuat halaman dokumen pasien");
      const html = await response.text();
      const doc = new DOMParser().parseFromString(html, "text/html");
      const rows = doc.querySelectorAll("table.data-list.tabel tr");
      const urls = [];
      for (let i = 1; i < rows.length; i++) {
        const tr = rows[i];
        const linkEl = tr.querySelector("td:nth-child(2) a");
        if (!linkEl) continue;
        const urlPath = linkEl.getAttribute("href");
        if (!urlPath?.includes("/assets/dokumen-pasien/")) continue;
        const fullUrl = urlPath.startsWith("http") ? urlPath : `${window.location.origin}${urlPath}`;
        const filenameTabel = tr.cells[1]?.textContent?.trim() || "";
        const keteranganTd = tr.cells[2]?.textContent?.trim() || "";
        const tglFile = tr.cells[3]?.textContent?.trim() || "";
        const tglUpload = tr.cells[4]?.textContent?.trim() || "";
        urls.push({ url: fullUrl, filenameTabel, tglFile, tglUpload, keteranganTabel: keteranganTd });
      }
      if (urls.length === 0) {
        chrome.runtime.sendMessage({
          type: "TAB_ACTION_RESULT",
          action: "BATCH_UPLOAD_CRAWL_RESULT",
          data: { items: [] }
        }).catch(console.error);
        return;
      }
      batchQueue = urls.map((item) => {
        const metadata = parseMetadataFromUrl(item.url);
        metadata.tglFileTabel = item.tglFile;
        metadata.tglUploadTabel = item.tglUpload;
        metadata.filename = item.filenameTabel || metadata.filename;
        metadata.keterangan = item.keteranganTabel || metadata.filename || "-";
        metadata.selected = false;
        return metadata;
      });
      chrome.runtime.sendMessage({
        type: "TAB_ACTION_RESULT",
        action: "BATCH_UPLOAD_CRAWL_RESULT",
        data: { items: batchQueue }
      }).catch(console.error);
    } catch (err) {
      chrome.runtime.sendMessage({
        type: "TAB_ACTION_RESULT",
        action: "BATCH_UPLOAD_ERROR",
        data: { error: err.message }
      }).catch(console.error);
    }
  }
  async function runBatchQueueToSidepanel() {
    resetBatchAbort();
    resetDocRowsCache();
    try {
      const urlParams = new URLSearchParams(window.location.search);
      const idVisitStr = urlParams.get("id_visit") || "";
      if (!idVisitStr) {
        chrome.runtime.sendMessage({
          type: "TAB_ACTION_RESULT",
          action: "BATCH_UPLOAD_ERROR",
          data: { error: "ID Visit tidak ditemukan di URL" }
        }).catch(console.error);
        return;
      }
      let successCount = 0;
      let errorCount = 0;
      let unverifiedCount = 0;
      const itemsToUpload = batchQueue.filter(isUploadCandidate);
      const total = itemsToUpload.length;
      if (total === 0) {
        chrome.runtime.sendMessage({
          type: "TAB_ACTION_RESULT",
          action: "BATCH_UPLOAD_ERROR",
          data: { error: "Tidak ada dokumen yang dipilih." }
        }).catch(console.error);
        return;
      }
      for (let i = 0; i < total; i++) {
        const metadata = itemsToUpload[i];
        metadata.status = "uploading";
        sendProgress(i, total, successCount, errorCount, unverifiedCount, batchQueue);
        try {
          const result = await processAndUploadSingleUrl(metadata, idVisitStr);
          if (result.success) {
            metadata.status = "success";
            successCount++;
          } else if (result.unverified) {
            metadata.status = "warning";
            metadata.error = result.error;
            unverifiedCount++;
          } else {
            metadata.status = "error";
            metadata.error = result.error;
            errorCount++;
          }
        } catch (error) {
          metadata.status = "error";
          metadata.error = error.message;
          errorCount++;
        }
        sendProgress(i + 1, total, successCount, errorCount, unverifiedCount, batchQueue);
      }
    } catch (err) {
      chrome.runtime.sendMessage({
        type: "TAB_ACTION_RESULT",
        action: "BATCH_UPLOAD_ERROR",
        data: { error: err.message }
      }).catch(console.error);
    }
  }
  function sendProgress(current, total, success, fail, unverified, items) {
    const parts = [`Sukses: ${success}`];
    if (unverified > 0) parts.push(`Belum pasti: ${unverified}`);
    parts.push(`Gagal: ${fail}`);
    chrome.runtime.sendMessage({
      type: "TAB_ACTION_RESULT",
      action: "BATCH_UPLOAD_PROGRESS",
      data: {
        percent: current / total * 100,
        status: `Diproses: ${current}/${total} - ${parts.join(", ")}`,
        items,
        finished: current >= total
      }
    }).catch(console.error);
  }
  async function testSingleUploadToSidepanel() {
    if (batchQueue.length === 0) return;
    resetBatchAbort();
    const firstItem = batchQueue[0];
    const urlParams = new URLSearchParams(window.location.search);
    const idVisitStr = urlParams.get("id_visit") || "";
    firstItem.status = "uploading";
    chrome.runtime.sendMessage({
      type: "TAB_ACTION_RESULT",
      action: "BATCH_UPLOAD_PROGRESS",
      data: {
        percent: 50,
        status: `Testing single upload: ${firstItem.filename}...`,
        items: batchQueue,
        finished: false
      }
    }).catch(console.error);
    try {
      const result = await processAndUploadSingleUrl(firstItem, idVisitStr);
      if (result.success) {
        firstItem.status = "success";
      } else if (result.unverified) {
        firstItem.status = "warning";
        firstItem.error = result.error;
      } else {
        firstItem.status = "error";
        firstItem.error = result.error;
      }
    } catch (error) {
      firstItem.status = "error";
      firstItem.error = error.message;
    }
    chrome.runtime.sendMessage({
      type: "TAB_ACTION_RESULT",
      action: "BATCH_UPLOAD_PROGRESS",
      data: {
        percent: 100,
        status: firstItem.status === "success" ? "Test upload sukses!" : firstItem.status === "warning" ? "Terkirim, belum terverifikasi \u2014 cek daftar dokumen!" : "Test upload gagal!",
        items: batchQueue,
        finished: true
      }
    }).catch(console.error);
  }
  function injectBatchUploadCSS() {
    if (document.getElementById("ext-batch-url-style")) return;
    const style = document.createElement("style");
    style.id = "ext-batch-url-style";
    style.textContent = `
    #${BATCH_UPLOAD_URL_CONFIG.textareaId} {
      width:100%;height:150px;padding:12px;border:1px solid #e2e8f0;
      border-radius:10px;font-size:12px;resize:vertical;
      background:#f8fafc;color:#1e293b;
      transition:border-color .15s ease;box-sizing:border-box;
    }
    #${BATCH_UPLOAD_URL_CONFIG.textareaId}:focus {
      border-color:#94a3b8;box-shadow:0 0 0 3px rgba(148,163,184,.1);
      background:#fff;outline:none;
    }
    #${BATCH_UPLOAD_URL_CONFIG.previewId} {
      margin-top:15px;max-height:none;overflow-y:visible;
      border:1px solid #f1f5f9;border-radius:10px;padding:12px;
    }
    #${BATCH_UPLOAD_URL_CONFIG.progressId} .progress-fill {
      height:100%;background:#2563eb;border-radius:3px;
      width:0%;transition:width .3s cubic-bezier(.16,1,.3,1);
    }
    .ext-input-label{display:block;margin-bottom:6px;font-weight:600;font-size:13px;color:#334155}
    .ext-mode-radio.ext-tabs{display:flex;gap:4px;flex-wrap:wrap;align-items:flex-end;margin:0 0 16px;padding:0;border-bottom:2px solid #e2e8f0}
    .ext-tab{position:relative;display:flex;flex-direction:column;gap:1px;padding:9px 16px;margin-bottom:-2px;border:1px solid transparent;border-bottom:2px solid transparent;border-radius:8px 8px 0 0;background:transparent;cursor:pointer;color:#64748b;font-weight:600;line-height:1.2;transition:background .15s,color .15s,border-color .15s;user-select:none}
    .ext-tab:hover{color:#1e293b;background:#f1f5f9}
    .ext-tab:has(input:checked){color:#1d4ed8;background:#fff;border-color:#e2e8f0 #e2e8f0 #2563eb}
    .ext-tab input[type="radio"]{position:absolute;opacity:0;width:1px;height:1px;margin:0;pointer-events:none}
    .ext-tab:has(input:focus-visible){outline:2px solid #93c5fd;outline-offset:2px}
    .ext-tab-title{font-size:13px}
    .ext-tab-sub{font-size:11px;font-weight:400;color:#94a3b8}
    .ext-tab:has(input:checked) .ext-tab-sub{color:#3b82f6}
    .ext-upload-search-wrap{display:none;margin-bottom:10px}
    .ext-keterangan-input{
      width:100%;padding:6px 10px;font-size:11px;border:1px solid #e2e8f0;border-radius:6px;
      outline:none;color:#475569;background:#f8fafc;box-sizing:border-box;margin-top:5px;
    }
    .ext-keterangan-input:focus{border-color:#94a3b8;background:#fff}
    .ext-keterangan-input::placeholder{color:#94a3b8}
    .ext-inline-preview-spinner{
      width:40px;height:40px;border:4px solid rgba(255,255,255,.15);
      border-top:4px solid #fff;border-radius:50%;animation:ext-spin .8s linear infinite
    }
    @keyframes ext-spin{0%{transform:rotate(0deg)}100%{transform:rotate(360deg)}}
  `;
    document.head.appendChild(style);
    injectSharedCSS();
  }
  function initBatchUploadUrlFeature() {
    if (!g.currentConfig?.features?.batchUpload?.enabled || !g.ExtensionCore.isFeatureAllowed("batchUpload"))
      return;
    if (!hasIdVisitParam()) return;
    injectBatchUploadCSS();
    chrome.runtime.sendMessage({
      type: "PAGE_CONTEXT",
      feature: "mKlaimDetail",
      data: {
        idVisit: new URLSearchParams(window.location.search).get("id_visit"),
        tanggalMasuk: getTanggalMasukFromPage()
      }
    }).catch(console.error);
    if (window.__extBatchUploadRegistered)
      return;
    window.__extBatchUploadRegistered = true;
    if (!window.__extPageContextRegistered) {
      window.__extPageContextRegistered = true;
      chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
        if (msg?.type !== "PAGE_CONTEXT_REQUEST") return;
        sendResponse({
          feature: "mKlaimDetail",
          data: { idVisit: new URLSearchParams(window.location.search).get("id_visit") }
        });
      });
    }
    chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
      if (message.type === "TAB_ACTION") {
        const { action, payload } = message;
        if (action === "BATCH_UPLOAD_ANALYZE") {
          const urls = extractUrls(payload.inputText);
          batchQueue = urls.map((url) => parseMetadataFromUrl(url));
          chrome.runtime.sendMessage({
            type: "TAB_ACTION_RESULT",
            action: "BATCH_UPLOAD_ANALYZE_RESULT",
            data: { items: batchQueue }
          }).catch(console.error);
        } else if (action === "BATCH_UPLOAD_CRAWL") {
          crawlDokumenPasienToSidepanel();
        } else if (action === "BATCH_UPLOAD_UPDATE_ITEMS") {
          batchQueue = payload.items;
        } else if (action === "BATCH_UPLOAD_PREVIEW") {
          showInlinePreviewSafe(payload.url, payload.filename).catch(() => {
            window.open(payload.url, "_blank");
          });
        } else if (action === "BATCH_UPLOAD_START") {
          runBatchQueueToSidepanel();
        } else if (action === "BATCH_UPLOAD_TEST_SINGLE") {
          testSingleUploadToSidepanel();
        }
        sendResponse({ success: true });
      } else if (message.type === "BATCH_UPLOAD_ACTION") {
        sendResponse({ success: true });
        return true;
      }
      return void 0;
    });
  }
  window.batchUploadShowModal = showBatchUploadModal;
  if (typeof g.featureModules !== "undefined" && g.featureModules !== null) {
    g.featureModules.batchUpload = {
      id: "batchUpload",
      name: "Upload Dokumen Ulang",
      description: "Upload Dokumen Ulang via paste URL dengan metadata extraction otomatis",
      match: { regex: /^\/v2\/m-klaim\/detail-v2-refaktor\/?$/ },
      run: initBatchUploadUrlFeature
    };
  } else {
    console.warn("[Batch Upload] featureModules not defined, module registration skipped");
  }
  return __toCommonJS(batchUploadUrl_exports);
})();
