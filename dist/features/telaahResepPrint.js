"use strict";
var __morbis_feature = (() => {
  // src/features/shared/featureGate.ts
  var STORAGE_KEY = "extensionConfig";
  function decideFeatureGate(key2, config, role) {
    if (config?.extensionEnabled === false) return false;
    const entry = config?.features?.[key2];
    if (!entry) return true;
    if (entry.enabled === false) return false;
    const r = role ?? config?.currentRole ?? "admin";
    if (r === "admin") return true;
    const allowed = entry.allowedRoles;
    if (!Array.isArray(allowed) || allowed.length === 0) return true;
    return allowed.includes(r);
  }
  async function isFeatureEnabled(key2) {
    try {
      const resp = await chrome.runtime.sendMessage({ type: "GET_CONFIG" });
      if (resp?.config) return decideFeatureGate(key2, resp.config);
    } catch {
    }
    try {
      const store2 = await chrome.storage.local.get(STORAGE_KEY);
      const cfg = store2?.[STORAGE_KEY] ?? null;
      return decideFeatureGate(key2, cfg);
    } catch {
      return true;
    }
  }
  function whenFeatureEnabled(key2, fn) {
    isFeatureEnabled(key2).then((ok) => {
      if (!ok) return;
      try {
        fn();
      } catch (e) {
        console.error(`[featureGate:${key2}] gagal jalan:`, e);
      }
    }).catch((e) => console.error(`[featureGate:${key2}] gagal baca config:`, e));
  }

  // src/features/shared/preOpStorage.ts
  var PRE_OP_TTL_MS = 30 * 24 * 60 * 60 * 1e3;

  // src/features/shared/markStorage.ts
  var TTL_MS = 30 * 24 * 60 * 60 * 1e3;
  var key = (mark) => "morbis_mark_" + mark + "_markers";
  function store() {
    try {
      return typeof window === "undefined" ? null : window.localStorage;
    } catch {
      return null;
    }
  }
  function loadMarkMap(mark, s = store(), now = Date.now()) {
    try {
      const raw = s?.getItem(key(mark));
      if (!raw) return {};
      const obj = JSON.parse(raw);
      const out = {};
      for (const [id, v] of Object.entries(obj)) {
        if (v && typeof v.markedAt === "number" && now - v.markedAt < TTL_MS) {
          out[id] = { idVisit: id, markedAt: v.markedAt, fromCentral: !!v.fromCentral };
        }
      }
      return out;
    } catch {
      return {};
    }
  }

  // src/features/shared/farmasiMarkApi.ts
  var FARMASI_MARK_SLUGS = ["farmasi-prb", "farmasi-iter1", "farmasi-iter2"];
  var FARMASI_MARK_LABELS = {
    "farmasi-prb": "PRB",
    "farmasi-iter1": "ITER 1X",
    "farmasi-iter2": "ITER 2X"
  };

  // src/features/shared/farmasiPrintMark.ts
  var hitTime = (h) => typeof h.markedAt === "number" && Number.isFinite(h.markedAt) ? h.markedAt : -Infinity;
  function pickFarmasiMarkLabel(hits) {
    let best = null;
    for (const hit of hits) {
      if (!FARMASI_MARK_SLUGS.includes(hit.slug)) continue;
      if (!best) {
        best = hit;
        continue;
      }
      const t = hitTime(hit);
      const bt = hitTime(best);
      if (t > bt) {
        best = hit;
      } else if (t === bt && FARMASI_MARK_SLUGS.indexOf(hit.slug) < FARMASI_MARK_SLUGS.indexOf(best.slug)) {
        best = hit;
      }
    }
    return best ? FARMASI_MARK_LABELS[best.slug] : "";
  }
  function resolveFarmasiMarkLabelFromMaps(resepId, maps) {
    const id = resepId.trim();
    if (!id) return "";
    const hits = [];
    for (const slug of FARMASI_MARK_SLUGS) {
      const item = maps[slug]?.[id];
      if (item) hits.push({ slug, markedAt: item.markedAt });
    }
    return pickFarmasiMarkLabel(hits);
  }
  function resolveFarmasiMarkLabel(resepId, s) {
    const id = resepId.trim();
    if (!id) return "";
    const maps = {};
    for (const slug of FARMASI_MARK_SLUGS) {
      maps[slug] = loadMarkMap(slug, s);
    }
    return resolveFarmasiMarkLabelFromMaps(id, maps);
  }
  function farmasiMarkPrintHtml(label) {
    const text = label.trim();
    if (!text) return "";
    const safe = text.replace(
      /[&<>"']/g,
      (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]
    );
    return '<div class="ext-farmasi-mark" style="font-weight:800;color:#b91c1c;border:1.5px solid #b91c1c;background:#fff;text-align:center;font-size:15px!important;line-height:1.3;letter-spacing:.08em;padding:3px 8px;margin:0 0 6px;-webkit-print-color-adjust:exact;print-color-adjust:exact">' + safe + "</div>";
  }

  // src/features/telaahResepPrint.ts
  whenFeatureEnabled("telaahResep", function() {
    "use strict";
    async function apply() {
      const PAGE_GUARD = "ext-telaah-proc";
      const root = document.querySelector(".halaman");
      if (!root || root.getAttribute(PAGE_GUARD)) return;
      const page = root;
      page.setAttribute(PAGE_GUARD, "1");
      const txt = (el) => (el?.textContent || "").replace(/\s+/g, " ").trim();
      function esc(s) {
        return String(s ?? "").replace(
          /[&<>"']/g,
          (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]
        );
      }
      const formatAntrian = (v) => v ? esc(v.replace(/^(.*?)(\d+)$/, "$1\n$2")) : "-";
      const logoImg = page.querySelector("#logo img");
      const logoSrc = logoImg?.getAttribute("src") || "/assets/images/logo/Kota Jambi.png";
      let hospitalName = "RSUD H. ABDUL MANAP";
      let headBody = [];
      const headEl = page.querySelector("#head-cetak-logo");
      if (headEl) {
        const b = headEl.querySelector("b");
        hospitalName = b ? txt(b) : hospitalName;
        const tmp = document.createElement("div");
        tmp.innerHTML = headEl.innerHTML.replace(/<br\s*\/?>/gi, "\n");
        headBody = (tmp.textContent || "").split("\n").map((l) => l.trim()).filter(Boolean).filter((l) => l !== hospitalName);
      }
      const metaMap = /* @__PURE__ */ new Map();
      let serverDiag = [];
      page.querySelectorAll(".halaman > table:first-of-type table").forEach((t) => {
        t.querySelectorAll("tr").forEach((tr) => {
          const tds = tr.querySelectorAll("td");
          if (tds.length < 2) return;
          const label = txt(tds[0]);
          const value = txt(tds[1]).replace(/^:\s*/, "");
          if (label && !metaMap.has(label)) metaMap.set(label, value);
          if (/^diagnosa$/i.test(label)) {
            const raw = (tds[1].innerHTML || "").replace(/<br\s*\/?>/gi, "\n");
            const cd = document.createElement("div");
            cd.innerHTML = raw;
            serverDiag = (cd.textContent || "").split("\n").map((l) => l.trim()).filter((l) => l && !/^:/.test(l) && !/tidak ada/i.test(l));
          }
        });
      });
      const getMeta = (label) => metaMap.get(label) ?? "";
      const meds = [];
      const medsTables = Array.from(page.querySelectorAll("table.resep-item"));
      const adminTable = medsTables[1];
      let diagVisit = "";
      let diagKunjungan = "";
      let diagnosisUtama = [];
      let diagnosisSekunder = [];
      const antrianNumber = "";
      let noSep = "";
      let catatan = "";
      async function fetchRacikanDetails() {
        const params2 = new URLSearchParams(window.location.search);
        const resepId = params2.get("id_resep") || params2.get("id") || params2.get("penjualan") || "";
        if (!resepId) return;
        const detailUrl = "/inventory/resep/penerimaan/detail?id=" + resepId;
        try {
          const resp = await fetch(detailUrl, { credentials: "include" });
          if (!resp.ok) return;
          const html2 = await resp.text();
          const doc = new DOMParser().parseFromString(html2, "text/html");
          const inVal = (name) => {
            const el = doc.querySelector("#" + name) || doc.querySelector('input[name="' + name + '"]') || doc.querySelector('input[id*="' + name + '"]') || doc.querySelector("textarea#" + name) || doc.querySelector('textarea[name="' + name + '"]');
            return el?.value?.trim() || "";
          };
          diagVisit = inVal("id_visit") || params2.get("visit") || diagVisit;
          diagKunjungan = inVal("id_kunjungan") || diagKunjungan;
          noSep = inVal("no_sep") || noSep;
          catatan = inVal("catatan") || catatan;
          const fieldsets = Array.from(doc.querySelectorAll("fieldset#perhatian"));
          const fs = fieldsets.find((f) => {
            const leg = f.querySelector("legend");
            return leg && /riwayat\s*diagnosa\s*pasien/i.test(txt(leg));
          });
          if (fs) {
            const allLis = Array.from(fs.querySelectorAll("li")).map((li) => txt(li)).filter(Boolean);
            let sekunderStartIdx = -1;
            const strongs = Array.from(fs.querySelectorAll("strong, b"));
            for (const s of strongs) {
              if (/diagnosa\s*sekunder/i.test(txt(s))) {
                const parentLi = s.closest("li");
                if (parentLi) {
                  const idx = Array.from(fs.querySelectorAll("li")).indexOf(parentLi);
                  if (idx >= 0) sekunderStartIdx = idx;
                } else {
                  const nextOl = s.nextElementSibling;
                  if (nextOl && nextOl.tagName === "OL") {
                    const firstSekunderLi = nextOl.querySelector("li");
                    if (firstSekunderLi) {
                      const idx = Array.from(fs.querySelectorAll("li")).indexOf(firstSekunderLi);
                      if (idx >= 0) sekunderStartIdx = idx;
                    }
                  }
                }
                break;
              }
            }
            if (sekunderStartIdx >= 0 && sekunderStartIdx < allLis.length) {
              diagnosisUtama = allLis.slice(0, sekunderStartIdx);
              diagnosisSekunder = allLis.slice(sekunderStartIdx).filter((v) => v && !/tidak ada/i.test(v));
            } else if (allLis.length) {
              diagnosisUtama = allLis;
            }
          }
        } catch {
        }
      }
      function editDisplayName(row) {
        const str = (v) => typeof v === "string" ? v.trim() : "";
        const display = str(row.nama_barang);
        const sediaan = str(row.sediaan);
        if (!sediaan) return display;
        const sed = sediaan.charAt(0).toUpperCase() + sediaan.slice(1).toLowerCase();
        if (display.toLowerCase().includes(sed.toLowerCase())) return display;
        return display ? display + ", " + sed : sed;
      }
      function normalizeEditRow(row) {
        return {
          NO_R: row.no_r,
          JENIS_R: row.jenis_r,
          JENIS_RSP: row.jenis_r,
          NAMA_RACIKAN: row.nama_racikan,
          ATURAN_PAKAI_MANUAL: row.aturan_pakai_manual,
          JUMLAH_RACIKAN: row.jumlah_racikan,
          NAMA: editDisplayName(row),
          KEKUATAN_R_RACIK: row.kekuatan_r_racik,
          KEKUATAN: row.kekuatan,
          JUMLAH_R_PAKAI: row.jumlah_r_pakai,
          SEDIAAN: row.sediaan,
          JUMLAH_R_RESEP: row.jumlah_r_resep
        };
      }
      async function fetchEditItems(penjualanId) {
        try {
          const resp = await fetch(
            "/inventory/search?opsi=tabel_penjualan_lama&id_penjualan=" + encodeURIComponent(penjualanId),
            { credentials: "include", cache: "no-store" }
          );
          if (!resp.ok) return [];
          const payload = await resp.json();
          const rows = Array.isArray(payload) ? payload : Object.values(payload ?? {});
          const seq = (r) => Number(r.id_detail_penjualan_resep ?? r.id_detail_penjualan ?? r.ID ?? 0) || 0;
          return rows.filter((row) => typeof row === "object" && row !== null).sort((a, b) => seq(a) - seq(b)).map(normalizeEditRow).filter((item) => String(item.NO_R ?? "").trim() !== "");
        } catch {
          return [];
        }
      }
      async function fetchResepItems() {
        const resepId = params.get("id_resep") || params.get("id") || params.get("penjualan") || "";
        if (!resepId) return [];
        try {
          const resp = await fetch(
            "/inventory/resep/akses/penerimaan?type=ajax&opsi=data-resep-new&q=1&id=" + encodeURIComponent(resepId),
            { credentials: "include", cache: "no-store" }
          );
          if (!resp.ok) return [];
          const envelope = await resp.json();
          const envCatatan = String(envelope?.CATATAN ?? "").trim();
          if (envCatatan !== "") catatan = envCatatan;
          const envItems = Array.isArray(envelope?.resep) ? envelope.resep : [];
          if (envItems.some((it) => String(it.JENIS_R ?? "").trim() !== "")) return envItems;
          const penjualanId = String(envelope?.ID_PENJUALAN ?? "").trim();
          if (penjualanId && penjualanId !== "0") {
            const editItems = await fetchEditItems(penjualanId);
            if (editItems.length) return editItems;
          }
          return envItems;
        } catch {
          return [];
        }
      }
      function isAllowedBase(url) {
        try {
          const u = new URL(url);
          if (u.protocol !== "http:" && u.protocol !== "https:") return false;
          const h = u.hostname.toLowerCase();
          if (["dev.rsudkotajambi.id", "103.147.236.138", "localhost", "127.0.0.1"].includes(h))
            return true;
          return h.endsWith(".rsudkotajambi.id") || h.endsWith(".ddev.site");
        } catch {
          return false;
        }
      }
      async function fetchAntrianNumber(resepId) {
        try {
          let base = "http://dev.rsudkotajambi.id/rs";
          try {
            const ov = localStorage.getItem("ext-farmasi-app-base");
            if (ov && isAllowedBase(ov)) base = ov.replace(/\/+$/, "");
          } catch {
          }
          const resp = await fetch(
            base + "/api/queue/lookup?resep_id=" + encodeURIComponent(resepId),
            {
              cache: "no-store",
              credentials: "omit",
              signal: AbortSignal.timeout(8e3)
              // app antrian lambat → jangan bikin halaman hang
            }
          );
          if (!resp.ok) return "";
          const j = await resp.json();
          if (j.ok && j.found && j.queue?.queue_number) return j.queue.queue_number;
        } catch {
        }
        return "";
      }
      const params = new URLSearchParams(window.location.search);
      const idResepInput = page.querySelector('#id_resep, input[name="id_resep"]');
      const resepIdForQueue = params.get("id_resep") || params.get("id") || params.get("penjualan") || idResepInput?.value?.trim() || "";
      await fetchRacikanDetails();
      const resepItems = await fetchResepItems();
      if (resepItems.length) {
        meds.length = 0;
        const groups = /* @__PURE__ */ new Map();
        for (const it of resepItems) {
          const noR = String(it.NO_R ?? "").trim();
          if (!noR) continue;
          if (!groups.has(noR)) groups.set(noR, []);
          groups.get(noR).push(it);
        }
        for (const [noR, items] of groups) {
          const first = items[0];
          const isRacikan = String(first.JENIS_R ?? "").toLowerCase() === "racikan" || String(first.JENIS_RSP ?? "").toLowerCase() === "racikan" || Number(first.JUMLAH_RACIKAN ?? 0) > 0 || String(first.NAMA_RACIKAN ?? "").trim() !== "";
          const sediaanRacikan = String(first.NAMA_RACIKAN ?? "").trim();
          const rawAturan = String(first.ATURAN_PAKAI_MANUAL ?? "").trim();
          const aturanTxt = rawAturan.replace(/^-\s*/, "").trim();
          if (isRacikan || items.length > 1) {
            const med = {
              no: "R/" + noR,
              name: sediaanRacikan || "",
              jml: "",
              jumlahJadi: String(first.JUMLAH_RACIKAN ?? "").trim() || "",
              sediaan: sediaanRacikan,
              aturan: aturanTxt ? [aturanTxt] : [],
              subMeds: items.map((it) => ({
                name: String(it.NAMA ?? "").trim(),
                strength: String(it.KEKUATAN_R_RACIK ?? it.KEKUATAN ?? "").trim(),
                dose: "",
                jmlPerR: String(it.JUMLAH_R_PAKAI ?? "").trim(),
                sediaan: String(it.SEDIAAN ?? "").trim()
              }))
            };
            meds.push(med);
          } else {
            const med = {
              no: "R/" + noR,
              name: String(first.NAMA ?? "").trim(),
              jml: String(first.JUMLAH_R_RESEP ?? first.JUMLAH_R_PAKAI ?? "").trim(),
              jumlahJadi: "",
              sediaan: String(first.SEDIAAN ?? "").trim(),
              aturan: aturanTxt ? [aturanTxt] : [],
              subMeds: []
            };
            meds.push(med);
          }
        }
      }
      if (!diagnosisUtama.length && serverDiag.length) diagnosisUtama = serverDiag;
      const chkForm = page.querySelector("#form_checklist_telaah_resep");
      const readCheck = (title) => {
        const rows = [];
        if (!chkForm) return rows;
        const tbl = Array.from(chkForm.querySelectorAll("table")).find((t) => {
          const th = txt(t.querySelector("tr td"));
          return th === title;
        });
        if (!tbl) return rows;
        tbl.querySelectorAll("tr").forEach((tr, i) => {
          if (i === 0) return;
          const tds = tr.querySelectorAll("td");
          if (tds.length < 2) return;
          const num = txt(tds[0]);
          const item = txt(tds[1]);
          if (num && item && item !== title) rows.push([num, item]);
        });
        return rows;
      };
      const telaahResep = readCheck("Telaah Resep");
      const telaahObat = readCheck("Telaah Obat");
      const footerEl = Array.from(page.querySelectorAll("center, strong")).find(
        (el) => /Obat tidak boleh diganti/i.test(txt(el))
      );
      const footerText = footerEl ? txt(footerEl) : "Obat tidak boleh diganti tanpa sepengetahuan Dokter";
      const metaLine = (label, value, vClass = "", rowClass = "") => '<div class="tm-row' + (rowClass ? " " + rowClass : "") + '"><span class="tm-label">' + esc(label) + ':</span><span class="tm-val' + (vClass ? " " + vClass : "") + '">' + (value && value.trim() ? esc(value) : "-") + "</span></div>";
      const diagValues = [
        ...diagnosisUtama.length ? [diagnosisUtama.join(", ")] : [],
        ...diagnosisSekunder.length ? [diagnosisSekunder.join(", ")] : []
      ];
      const g = (l) => getMeta(l);
      const jk = g("Jenis Kelamin");
      const jkShort = /^perempuan$/i.test(jk) ? "P" : /^laki-laki$/i.test(jk) ? "L" : jk;
      const pasienJK = (g("Nama Pasien") || "-") + (jk ? " (" + jkShort + ")" : "");
      const dokterRuang = (g("Dokter") || "-") + (g("Ruangan/Poli") ? " / " + g("Ruangan/Poli") : "");
      const look = (re) => {
        for (const k of metaMap.keys()) if (re.test(k)) return metaMap.get(k) || "";
        return "";
      };
      const alergi = look(/alergi/i);
      const bb = look(/berat|\bbb\b/i);
      const bbTxt = bb ? /\bkg\b/i.test(bb) ? bb : bb + " kg" : "- kg";
      const alergiBB = (alergi ? alergi : "-") + " / " + (bb ? "BB " + bbTxt : bbTxt);
      const patientRows = [
        ["Pasien", pasienJK, ""],
        ["No. RM", g("No. RM"), ""],
        ["Tgl. Lahir", g("Tgl. Lahir/Umur"), ""],
        ["Alergi & BB", alergiBB, ""],
        ["Alamat", g("Alamat"), "long"],
        ["No HP", g("No HP"), ""]
      ];
      const doctorRows = [
        ["Dokter", dokterRuang, ""],
        ["SIP Dokter", g("SIP Dokter"), ""],
        ["No Resep", g("No Resep"), ""],
        ["No SEP", noSep || "-", ""],
        ["Tanggal", g("Tanggal & Jam"), ""],
        ["Penjamin", g("Penjamin"), ""]
      ];
      const diagThen = metaLine(
        "Diagnosa",
        diagValues.length ? diagValues.join(", ") : "-",
        "",
        "long"
      );
      const patientMetaHtml = '<section class="tm-card tm-card--small tm-card--left"><div class="tm-col">' + patientRows.map(([l, v, rc]) => metaLine(l, v, "", rc)).join("") + diagThen + "</div></section>";
      const doctorMetaHtml = '<section class="tm-card tm-card--right"><div class="tm-col">' + doctorRows.map(([l, v, rc]) => metaLine(l, v, "", rc)).join("") + "</div></section>";
      const medListHtml = meds.map((m) => {
        if (m.subMeds.length) {
          const lines = m.subMeds.map((s, i) => {
            const jml2 = s.jmlPerR || "";
            return '<div class="med-line' + (i > 0 ? " indent" : "") + '">' + (i === 0 ? '<span class="med-no">' + esc(m.no) + "</span> " : "") + '<span class="med-name">' + esc(s.name) + "</span>" + (jml2 ? ', <span class="med-jml">Jml: ' + esc(jml2) + "</span>" : "") + "</div>";
          }).join("");
          const embalage = m.jumlahJadi ? '<div class="med-line indent"><span class="med-name">Sediaan Racikan: ' + esc(m.sediaan || "Racikan") + '</span>, <span class="med-jml">Jml: ' + esc(m.jumlahJadi) + "</span></div>" : "";
          const aturan = m.aturan.length ? '<div class="med-aturan">Aturan pakai: ' + m.aturan.map((a) => esc(a.replace(/^\(|\)$/g, ""))).join(" ") + "</div>" : "";
          return '<div class="med">' + lines + embalage + aturan + "</div>";
        }
        const jml = m.jml || "";
        return '<div class="med"><div class="med-line"><span class="med-no">' + esc(m.no) + '</span> <span class="med-name">' + esc(m.name) + "</span>" + (jml ? ', <span class="med-jml">Jml: ' + esc(jml) + "</span>" : "") + "</div>" + (m.aturan.length ? '<div class="med-aturan">' + m.aturan.map((a) => esc(a)).join("<br/>") + "</div>" : "") + "</div>";
      }).join("");
      const adminHeads = adminTable ? Array.from(adminTable.querySelectorAll("tr:first-child td")).map((td) => txt(td)).filter(Boolean) : ["Hitung", "Timbang", "Kemas"];
      if (!adminHeads.some((h) => /paraf/i.test(h))) adminHeads.push("Paraf");
      const adminCols = adminHeads.length;
      const adminHtml = '<table class="t-admin"><thead><tr>' + adminHeads.map((h) => '<th class="c">' + esc(h) + "</th>").join("") + "</tr></thead><tbody><tr>" + Array.from({ length: adminCols }).map(() => '<td class="blk"></td>').join("") + "</tr></tbody></table>";
      const checkTable = (title, rows) => '<table class="t-check"><thead><tr><th class="l" colspan="2">' + esc(title) + '</th><th class="yt">Y/T</th></tr></thead><tbody>' + rows.map(
        ([num, item]) => '<tr><td class="num">' + esc(num) + "</td><td>" + esc(item) + '</td><td class="yt"></td></tr>'
      ).join("") + "</tbody></table>";
      const bawahHtml = '<table class="t-check"><thead><tr><th class="c" colspan="2">Perubahan resep</th></tr><tr><th class="c half">Tertulis</th><th class="c half">Menjadi</th></tr></thead><tbody><tr><td class="blk4"></td><td class="blk4"></td></tr><tr><td class="c">Apoteker</td><td class="c">Disetujui Dokter</td></tr><tr><td class="blk4"></td><td class="blk4"></td></tr><tr><td class="c" colspan="2">Waktu Tunggu</td></tr><tr><td class="third">Masuk</td><td></td></tr><tr><td>Diserahkan</td><td></td></tr><tr><td class="twothird">Paraf Pasien/Keluarga</td><td class="blk3"></td></tr></tbody></table>';
      const lampiranHtml = '<table class="t-admin t-lampiran"><thead><tr><th class="c third">Srt. Rujuk Balik</th><th class="c third">Surat Iter</th><th class="c third">Hasil Lab</th></tr></thead><tbody><tr><td class="blk"></td><td class="blk"></td><td class="blk"></td></tr></tbody></table>';
      const farmasiMarkHtml = farmasiMarkPrintHtml(resolveFarmasiMarkLabel(resepIdForQueue));
      const html = (
        // HEADER 3 kolom: logo | brand & alamat | no antrian
        '<header class="t-head"><img class="t-logo" alt="Logo" src="' + esc(logoSrc) + '"/><div class="t-bhead"><h1 class="t-hname">' + esc(hospitalName) + "</h1>" + (headBody[0] ? '<div class="t-hsub">' + esc(headBody[0]) + "</div>" : "") + '</div><div class="t-antrian">' + formatAntrian(antrianNumber) + "</div></header>" + farmasiMarkHtml + // METADATA + MAIN (2 kolom, metadata nyambung ke isi kolom masing-masing)
        '<main class="t-main"><section class="t-left">' + patientMetaHtml + '<div class="t-meds">' + medListHtml + "</div>" + // Catatan resep dari halaman detail (textarea merah #catatan).
        // Hanya tampil bila ada isi — blok merah agar terbaca apoteker.
        (catatan.trim() !== "" ? '<div class="t-catatan"><div class="t-catatan-title">Catatan</div><div class="t-catatan-body">' + esc(catatan).split("\n").map((l) => l.trim()).filter(Boolean).join("<br/>") + "</div></div>" : "") + adminHtml + lampiranHtml + '</section><section class="t-right">' + doctorMetaHtml + checkTable("Telaah Resep", telaahResep) + checkTable("Telaah Obat", telaahObat) + bawahHtml + '</section></main><footer class="t-footer">' + esc(footerText) + '</footer><div class="t-print no-print"><button type="button" class="t-btn" onclick="window.print()">Cetak</button></div>'
      );
      page.innerHTML = html;
      if (resepIdForQueue) {
        const antrianEl = page.querySelector(".t-antrian");
        void fetchAntrianNumber(resepIdForQueue).then((n) => {
          if (n && antrianEl && antrianEl.isConnected) {
            antrianEl.textContent = n.replace(/^(.*?)(\d+)$/, "$1\n$2");
          }
        });
      }
      const TARGET_HEIGHT_PX = 866;
      const pageH = page.scrollHeight;
      if (pageH > TARGET_HEIGHT_PX) {
        page.classList.add("compact");
        void page.offsetHeight;
        if (page.scrollHeight > TARGET_HEIGHT_PX) {
          page.classList.remove("compact");
          page.classList.add("ultra");
        }
      }
      const STYLE_ID = "ext-telaah-style";
      if (!document.getElementById(STYLE_ID)) {
        const s = document.createElement("style");
        s.id = STYLE_ID;
        s.textContent = `
        /* === PRINT CONTRACT: 105mm \xD7 241mm === */
        .halaman{box-sizing:border-box;width:105mm!important;height:auto!important;max-height:241mm;margin:0!important;padding:0 3mm}
        @page{size:105mm 241mm;margin:0}
        .halaman *{box-sizing:border-box;font-size:11px!important}
        .halaman{font-family:Arial,Helvetica,sans-serif;font-size:11px;line-height:1.25;color:#000;background:#fff;-webkit-print-color-adjust:exact;print-color-adjust:exact}

        /* HEADER 3 kolom: logo | brand & alamat | no antrian */
        .t-head{display:flex;align-items:center;padding-bottom:6px;border-bottom:1.5px solid #000;margin-bottom:8px;gap:10px}
        .t-logo{width:50px;height:50px;object-fit:contain;object-position:left top;flex:none}
        .t-bhead{flex:1;font-size:11px;min-width:0}
        .t-hname{font-size:12px;font-weight:800;margin:0 0 2px;letter-spacing:-.01em}
        .t-hsub{line-height:1.2;font-size:10px}
        .t-antrian{flex:none;text-align:right;font-size:36px!important;font-weight:800;color:#198754;letter-spacing:-.02em;font-variant-numeric:tabular-nums;min-width:0;overflow-wrap:anywhere;line-height:1;white-space:pre-line}

        /* METADATA \u2014 grid: label kiri, nilai kanan (efisien tinggi) */
        .tm-card{background:#fff;padding:2px 0 4px;margin-bottom:4px;font-size:11px;border-bottom:0.5pt solid #333}
        .tm-card--small .tm-label{font-size:9px!important}
        .tm-card--small .tm-val{font-size:10px!important}
        .tm-col{display:flex;flex-direction:column;gap:3px}
        .tm-row{display:grid;grid-template-columns:35% 65%;column-gap:4px;align-items:start}
        .tm-card--left .tm-row{grid-template-columns:20% 65%}
        .tm-card--right .tm-row{grid-template-columns:30% 65%}
        .tm-label{color:#5b6470;font-size:10px;line-height:1.25;text-align:left}
        .tm-val{color:#000;line-height:1.25;word-wrap:break-word;overflow-wrap:anywhere}
        /* field panjang (alamat, diagnosa) tetap di grid 2 kolom biar wrap di kanan */
        .tm-row.long{display:grid}
        .tm-row.long .tm-label{display:block}

        /* MAIN 2 kolom \u2014 kiri lebih lebar utk nama obat */
        .t-main{display:grid;grid-template-columns:62% 38%;gap:6px;align-items:start}
        .t-left,.t-right{display:flex;flex-direction:column;gap:5px;min-width:0}
        .t-right .t-check{margin-bottom:0}
        .t-meds{margin-bottom:8px;font-size:11px;min-width:0}

        /* DAFTAR OBAT */
        .med{margin-bottom:6px}        .med-line{font-size:11px;line-height:1.35;text-align:left}
        .med-line.indent{margin-left:0}
        .med-no{font-weight:400}
        .med-name{font-weight:600}
        .med-sep{color:#374151}
        .med-jml{white-space:nowrap;font-weight:600;color:#047857}
        .med-aturan{margin-left:0;font-size:10px;color:#374151;margin-top:1px}

        /* CATATAN resep (dari textarea #catatan halaman detail) */
        .t-catatan{margin-bottom:8px;border:1px solid #f87171;border-radius:4px;padding:4px 6px;background:#fef2f2}
        .t-catatan-title{font-weight:700;font-size:10px;color:#b91c1c;margin-bottom:2px}
        .t-catatan-body{font-size:11px;color:#7f1d1d;line-height:1.35;white-space:normal}

        /* TABEL \u2014 checklist (font sama dengan info pasien & dokter = 10px) */
        table{width:100%;border-collapse:collapse;font-size:10px}
        .halaman th,.halaman td{border:0.5pt solid #333;padding:1px 3px;font-weight:400;font-size:10px!important;line-height:1.2}
        thead th{font-weight:400}
        .yt{width:32px;text-align:center}
        .num{width:16px;text-align:center}
        .l{text-align:left}
        .c{text-align:center}
        .half{width:50%}
        .third{width:33.333%}
        .twothird{width:66.667%}
        .blk{height:40px;padding:.5pt 3px}
        .blk2{min-height:10px}
        .blk3{min-height:35px}
        .blk4{height:40px;padding:.5pt 3px}
        .t-lampiran{margin-top:0}
        .t-sub{text-align:center;font-size:10px!important;margin:3px 0}

        /* FOOTER + BUTTON */
        .t-footer{margin-top:10px;text-align:center;font-weight:700;font-style:italic;font-size:11px}
        .t-print{margin-top:24px;display:flex;gap:8px}
        .t-btn{border:1px solid #d1d5db;background:#fff;border-radius:6px;padding:6px 14px;font-size:11px;cursor:pointer}
        .t-btn:hover{background:#f9fafb}
        @media print{.no-print{display:none!important}}

        /* === ADAPTIVE DENSITY (gentle fallback) === */
        .halaman.compact .t-head{padding-bottom:4px;margin-bottom:6px;gap:8px}
        .halaman.compact .t-logo{width:45px;height:45px}
        .halaman.compact .t-hname{font-size:11px!important}
        .halaman.compact .t-antrian{font-size:30px!important}
        .halaman.compact .tm-card{padding:1px 0 2px;margin-bottom:2px}
        .halaman.compact .tm-col{gap:2px}
        .halaman.compact .tm-label{font-size:9px!important}
        .halaman.compact .tm-val{font-size:10px!important}
        .halaman.compact .t-main{gap:4px}
        .halaman.compact .t-left,.halaman.compact .t-right{gap:3px}
        .halaman.compact .t-meds{margin-bottom:4px}
        .halaman.compact .med{margin-bottom:3px}
        .halaman.compact .blk{height:30px}
        .halaman.compact .blk3{min-height:25px}
        .halaman.compact .blk4{height:30px}
        .halaman.compact .t-lampiran{margin-top:0}
        .halaman.compact .t-footer{margin-top:6px}

        .halaman.ultra .t-head{padding-bottom:3px;margin-bottom:4px;gap:6px}
        .halaman.ultra .t-logo{width:40px;height:40px}
        .halaman.ultra .t-hname{font-size:10px!important}
        .halaman.ultra .t-antrian{font-size:26px!important}
        .halaman.ultra .tm-card{padding:1px 0;margin-bottom:1px}
        .halaman.ultra .tm-col{gap:1px}
        .halaman.ultra .tm-label{font-size:8px!important}
        .halaman.ultra .tm-val{font-size:9px!important}
        .halaman.ultra .t-main{gap:3px}
        .halaman.ultra .t-left,.halaman.ultra .t-right{gap:2px}
        .halaman.ultra .t-meds{margin-bottom:2px}
        .halaman.ultra .med{margin-bottom:2px}
        .halaman.ultra .med-line{font-size:10px!important}
        .halaman.ultra .blk{height:30px}
        .halaman.ultra .blk3{min-height:20px}
        .halaman.ultra .blk4{height:30px}
        .halaman.ultra .t-lampiran{margin-top:0}
        .halaman.ultra .t-footer{margin-top:4px;font-size:10px!important}
      `;
        document.head.appendChild(s);
      }
    }
    const run = apply;
    const t0 = Date.now();
    const iv = window.setInterval(() => {
      if (document.documentElement.getAttribute("data-ext-telaah") === "1") {
        window.clearInterval(iv);
        run();
      } else if (Date.now() - t0 > 5e3) {
        window.clearInterval(iv);
      }
    }, 200);
  });
})();
