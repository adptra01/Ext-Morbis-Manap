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

  // src/features/shared/unitGate.ts
  function isDepoRanap(doc = document) {
    const text = (doc.body?.textContent || "").toUpperCase();
    return text.includes("DEPO RANAP");
  }
  function isRawatInapAtauIgd(doc = document) {
    const metaMap = /* @__PURE__ */ new Map();
    doc.querySelectorAll("table").forEach((t) => {
      t.querySelectorAll("tr").forEach((tr) => {
        const tds = tr.querySelectorAll("td");
        if (tds.length < 2) return;
        const label = (tds[0]?.textContent || "").replace(/\s+/g, " ").trim().toLowerCase();
        const value = (tds[1]?.textContent || "").replace(/\s+/g, " ").trim();
        if (label && !metaMap.has(label)) metaMap.set(label, value);
      });
    });
    const ruangan = (metaMap.get("ruangan") || metaMap.get("ruangan/poli") || "").toUpperCase();
    const kelas = (metaMap.get("kelas") || metaMap.get("kelas rawat") || "").toUpperCase();
    const jenis = (metaMap.get("jenis kunjungan") || metaMap.get("jenis") || "").toUpperCase();
    if (ruangan.includes("IGD") || ruangan.includes("RAWAT INAP")) return true;
    if (kelas.includes("IGD") || kelas.includes("RAWAT INAP")) return true;
    if (jenis.includes("RAWAT INAP") || jenis.includes("IGD")) return true;
    const bodyText = (doc.body?.textContent || "").toUpperCase();
    if (bodyText.includes("RAWAT INAP") || bodyText.includes("IGD")) return true;
    return false;
  }
  function isResepAsliAllowed(doc = document) {
    return isDepoRanap(doc) || isRawatInapAtauIgd(doc);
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

  // src/shared/storage.ts
  var STORAGE_KEY2 = "extensionConfig";
  async function getConfig() {
    const result = await chrome.storage.local.get(STORAGE_KEY2);
    return result[STORAGE_KEY2] ?? null;
  }

  // src/features/resepAsliPrint.ts
  whenFeatureEnabled("resepAsli", function() {
    "use strict";
    async function apply() {
      const PAGE_GUARD = "ext-resepAsli-proc";
      const root = document.querySelector(".halaman");
      if (!root || root.getAttribute(PAGE_GUARD)) return;
      const role = (await getConfig().catch(() => null))?.currentRole ?? "admin";
      if (role !== "admin" && !isResepAsliAllowed()) return;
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
      const metaMap = /* @__PURE__ */ new Map();
      page.querySelectorAll("table").forEach((t) => {
        t.querySelectorAll("tr").forEach((tr) => {
          const tds = tr.querySelectorAll("td");
          if (tds.length < 2) return;
          const label = txt(tds[0]);
          const value = txt(tds[1]).replace(/^:\s*/, "");
          if (label && !metaMap.has(label)) metaMap.set(label, value);
        });
      });
      const getMeta = (label) => metaMap.get(label) ?? "";
      const medsTables = Array.from(page.querySelectorAll("table.resep-item"));
      const adminTable = medsTables[1];
      const params = new URLSearchParams(window.location.search);
      const idResepInput = page.querySelector('#id_resep, input[name="id_resep"]');
      const resepId = params.get("id") || params.get("id_resep") || idResepInput?.value?.trim() || "";
      let noSep = "";
      let catatan = "";
      let bed = "";
      let alamatKeluarga = "";
      let namaKeluarga = "";
      let dokterApi = "";
      let diagnosisUtama = [];
      let diagnosisSekunder = [];
      async function fetchDetailData() {
        if (!resepId) return;
        const detailUrl = "/inventory/resep/penerimaan/detail?id=" + encodeURIComponent(resepId);
        try {
          const resp = await fetch(detailUrl, { credentials: "include" });
          if (!resp.ok) return;
          const html2 = await resp.text();
          const doc = new DOMParser().parseFromString(html2, "text/html");
          const inVal = (name) => {
            const el = doc.querySelector("#" + name) || doc.querySelector('input[name="' + name + '"]') || doc.querySelector('input[id*="' + name + '"]') || doc.querySelector("textarea#" + name) || doc.querySelector('textarea[name="' + name + '"]');
            return el?.value?.trim() || "";
          };
          noSep = inVal("no_sep") || noSep;
          catatan = inVal("catatan") || catatan;
          const rowVal = (label) => {
            const tr = Array.from(doc.querySelectorAll("tr")).find(
              (t) => txt(t.querySelector("td")) === label
            );
            const tds = tr ? tr.querySelectorAll("td") : [];
            return tds.length >= 3 ? txt(tds[2]) : "";
          };
          bed = rowVal("Bed") || bed;
          alamatKeluarga = rowVal("Alamat") || inVal("alamat") || alamatKeluarga;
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
      if (resepId) {
        try {
          const envResp = await fetch(
            "/inventory/resep/akses/penerimaan?type=ajax&opsi=data-resep-new&q=1&id=" + encodeURIComponent(resepId),
            { credentials: "include", cache: "no-store" }
          );
          if (envResp.ok) {
            const env = await envResp.json();
            const str = (v) => String(v ?? "").trim();
            if (!catatan) catatan = str(env?.CATATAN);
            namaKeluarga = str(env?.NAMA_KELUARGA) || namaKeluarga;
            alamatKeluarga = alamatKeluarga || str(env?.ALAMAT_KELUARGA);
            dokterApi = str(env?.DOKTER) || dokterApi;
          }
        } catch {
        }
      }
      await fetchDetailData();
      if (!diagnosisUtama.length) {
        const d = getMeta("Diagnosa");
        if (d)
          diagnosisUtama = d.split(",").map((s) => s.trim()).filter(Boolean);
      }
      const jk = getMeta("Jenis Kelamin");
      const jkShort = /^perempuan$/i.test(jk) ? "P" : /^laki-laki$/i.test(jk) ? "L" : jk;
      const pasienJK = (getMeta("Nama Pasien") || "-") + (jk ? " (" + jkShort + ")" : "");
      const namaDokter = getMeta("Nama Dokter") || dokterApi || getMeta("Dokter") || "-";
      const unitAsal = getMeta("Unit Asal") || getMeta("Ruangan") || getMeta("Ruangan/Poli") || "";
      const ruangBed = [unitAsal, bed].filter(Boolean).join(" / ") || "-";
      const look = (re) => {
        for (const k of metaMap.keys()) if (re.test(k)) return metaMap.get(k) || "";
        return "";
      };
      const alergi = look(/alergi/i);
      const bb = look(/berat|\bbb\b/i);
      const bbTxt = bb ? /\bkg\b/i.test(bb) ? bb : bb + " kg" : "- kg";
      const alergiBB = (alergi ? alergi : "-") + " / " + (bb ? "BB " + bbTxt : bbTxt);
      const metaLine = (label, value, vClass = "", rowClass = "") => '<div class="tm-row' + (rowClass ? " " + rowClass : "") + '"><span class="tm-label">' + esc(label) + ':</span><span class="tm-val' + (vClass ? " " + vClass : "") + '">' + (value && value.trim() ? esc(value) : "-") + "</span></div>";
      const patientRows = [
        ["Pasien", pasienJK, ""],
        ["No. RM", getMeta("No. RM"), ""],
        ["No. SEP", noSep || getMeta("No. SEP") || "-", ""],
        ["Tgl. Lahir", getMeta("Tanggal Lahir") || getMeta("Tgl. Lahir/Umur") || "-", ""],
        ["No. Telpon", getMeta("No. Telpon") || getMeta("No. HP") || "-", ""],
        ["Unit Asal", ruangBed, ""],
        ["Alergi & BB", alergiBB, ""],
        ["Alamat", alamatKeluarga || getMeta("Alamat") || "-", "long"],
        ...namaKeluarga ? [["Keluarga", namaKeluarga, ""]] : []
      ];
      const doctorRows = [
        ["Dokter", namaDokter, ""],
        ["SIP", getMeta("SIP") || getMeta("SIP Dokter") || "-", ""],
        ["No Resep", getMeta("No. Resep") || "-", ""],
        ["Ruangan", ruangBed, ""],
        [
          "Tanggal",
          getMeta("Tanggal Resep") || getMeta("Tanggal") || getMeta("Tanggal & Jam") || "-",
          ""
        ],
        ["Penjamin", getMeta("Penjamin") || "-", ""]
      ];
      const diagValues = [
        ...diagnosisUtama.length ? [diagnosisUtama.join(", ")] : [],
        ...diagnosisSekunder.length ? [diagnosisSekunder.join(", ")] : []
      ];
      const diagThen = '<div class="tm-row long"><span class="tm-label">Diagnosa:</span><span class="tm-val long-val">' + (diagValues.length ? esc(diagValues.join(", ")) : "-") + "</span></div>";
      const patientMetaHtml = '<section class="tm-card tm-card--left"><div class="tm-col">' + patientRows.map(([l, v, rc]) => metaLine(l, v, "", rc)).join("") + diagThen + "</div></section>";
      const doctorMetaHtml = '<section class="tm-card tm-card--right"><div class="tm-col">' + doctorRows.map(([l, v]) => metaLine(l, v)).join("") + "</div></section>";
      const meds = [];
      const cleanAturan = (v) => v.replace(/^(?:-\s*)+/, "").trim();
      const allTables = Array.from(page.querySelectorAll("table"));
      const medTables = allTables.filter((t) => /^R\/\d+/i.test(txt(t.querySelector("tr td"))));
      (medTables.length ? medTables : allTables).forEach((table) => {
        table.querySelectorAll("tbody tr").forEach((tr) => {
          const cells = tr.querySelectorAll("td");
          if (cells.length < 2) return;
          const no = txt(cells[0]);
          const nameRaw = txt(cells[1]);
          if (!no) {
            const prev = meds[meds.length - 1];
            const at = cleanAturan(nameRaw);
            if (prev && at && !prev.aturan) prev.aturan = at;
            return;
          }
          const mJml = nameRaw.match(/^(.*?)\s*Jml\.?\s*([\d.,/]+)$/i);
          const name = mJml ? mJml[1] : nameRaw;
          const jml = cells.length > 2 ? txt(cells[2]) : mJml ? mJml[2] : "";
          const aturan = cells.length > 3 ? cleanAturan(txt(cells[3])) : "";
          if (name) meds.push({ no, name, jml, aturan });
        });
      });
      if (!meds.length && resepId) {
        try {
          const penjualanId = getMeta("ID Penjualan");
          let items = [];
          if (penjualanId && penjualanId !== "0") {
            const r = await fetch(
              "/inventory/search?opsi=tabel_penjualan_lama&id_penjualan=" + encodeURIComponent(penjualanId),
              { credentials: "include", cache: "no-store" }
            );
            if (r.ok) {
              const p = await r.json();
              items = Array.isArray(p) ? p : Object.values(p || {});
            }
          }
          if (!items.length) {
            const r2 = await fetch(
              "/inventory/resep/akses/penerimaan?type=ajax&opsi=data-resep-new&q=1&id=" + encodeURIComponent(resepId),
              { credentials: "include", cache: "no-store" }
            );
            if (r2.ok) {
              const env = await r2.json();
              items = Array.isArray(env?.resep) ? env.resep : [];
            }
          }
          if (items.length) {
            meds.length = 0;
            const groups = /* @__PURE__ */ new Map();
            for (const it of items) {
              const nr = String(it.NO_R ?? it.no_r ?? "").trim();
              if (!nr) continue;
              if (!groups.has(nr)) groups.set(nr, []);
              groups.get(nr).push(it);
            }
            for (const [nr, gitems] of groups) {
              const first = gitems[0];
              const isRacikan = String(first.JENIS_R ?? first.JENIS_RSP ?? "").toLowerCase() === "racikan" || gitems.length > 1;
              if (isRacikan) {
                const sediaan = String(first.NAMA_RACIKAN ?? "").trim();
                const rawAturan = String(first.ATURAN_PAKAI_MANUAL ?? "").trim();
                const aturanTxt = rawAturan.replace(/^-\s*/, "").trim();
                const subLines = gitems.map((it) => {
                  const dn = (it.NAMA || "").trim() + (it.KEKUATAN_R_RACIK || it.KEKUATAN ? " " + (it.KEKUATAN_R_RACIK || it.KEKUATAN) : "") + (it.SEDAAN ? ", " + it.SEDAAN : "") + (it.SATUAN ? " @" + it.SATUAN : "");
                  return { name: dn, jml: String(it.JUMLAH_R_PAKAI ?? "").trim() };
                }).filter((s) => s.name);
                const total = String(first.JUMLAH_RACIKAN ?? "").trim();
                meds.push({
                  no: "R/" + nr,
                  name: sediaan || "Racikan",
                  jml: total ? total + " " + (sediaan || "Racikan") : "",
                  aturan: aturanTxt,
                  subMeds: subLines
                });
              } else {
                const dn = (first.NAMA || "").trim() + (first.KEKUATAN ? " " + first.KEKUATAN : "") + (first.SEDAAN ? ", " + first.SEDAAN : "") + (first.SATUAN ? " @" + first.SATUAN : "");
                const jml = String(first.JUMLAH_R_RESEP ?? first.JUMLAH_R_PAKAI ?? "").trim();
                const rawA = String(first.ATURAN_PAKAI_MANUAL ?? "").trim();
                meds.push({ no: "R/" + nr, name: dn, jml, aturan: rawA.replace(/^-\s*/, "").trim() });
              }
            }
          }
        } catch {
        }
      }
      if (!meds.length) {
        const pre = page.querySelector("pre, code, .resep-content");
        if (pre) {
          const lines = (pre.textContent || "").split("\n").filter((l) => l.trim());
          lines.forEach((line, i) => {
            meds.push({ no: "R/" + (i + 1), name: line.trim(), jml: "", aturan: "", raw: true });
          });
        }
      }
      const medListHtml = meds.map((m) => {
        if (m.subMeds && m.subMeds.length) {
          const lines = m.subMeds.map((s, i) => {
            const jml2 = s.jml ? ", Jml: " + esc(s.jml) : "";
            return '<div class="med-line' + (i > 0 ? " indent" : "") + '">' + (i === 0 ? '<span class="med-no">' + esc(m.no) + "</span> " : "") + '<span class="med-name">' + esc(s.name) + "</span>" + jml2 + "</div>";
          }).join("");
          const jadi = m.jml ? '<div class="med-jadiracik">Jml ' + esc(m.jml) + "</div>" : "";
          const atr2 = m.aturan ? '<div class="med-aturan">' + esc(m.aturan) + "</div>" : "";
          return '<div class="med">' + lines + jadi + atr2 + "</div>";
        }
        const jml = (m.jml ? ", Jml: " + esc(m.jml) : "") + (m.aturan ? " \xB7 " + esc(m.aturan) : "");
        const atr = "";
        const raw = m.raw ? ' style="font-family:monospace;font-size:10px;white-space:pre-wrap"' : "";
        return '<div class="med"><div class="med-line"' + raw + '><span class="med-no">' + esc(m.no) + '</span> <span class="med-name">' + esc(m.name) + "</span>" + jml + "</div>" + atr + "</div>";
      }).join("");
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
      if (!telaahResep.length)
        telaahResep.push(
          ["1", "Kejelasan Tulisan"],
          ["2", "Benar nama pasien"],
          ["3", "Benar nama obat"],
          ["4", "Benar dosis"],
          ["5", "Benar waktu dan frekuensi pemberian"],
          ["6", "Benar aturan minum obat"],
          ["7", "Ada atau tidaknya interaksi obat"],
          ["8", "Ada atau tidaknya kontraindikasi"],
          ["9", "Ada atau tidaknya polifarmasi"],
          ["10", "Ada atau tidaknya duplikasi"]
        );
      if (!telaahObat.length)
        telaahObat.push(
          ["1", "Benar identitas pasien"],
          ["2", "Benar ketepatan obat"],
          ["3", "Benar dosis"],
          ["4", "Benar rute pemberian"],
          ["5", "Benar waktu pemberian"],
          ["6", "Kesesuaian obat dengan formularium"]
        );
      const footerEl = Array.from(page.querySelectorAll("center, strong")).find(
        (el) => /Obat tidak boleh diganti/i.test(txt(el))
      );
      const footerText = footerEl ? txt(footerEl) : "Obat tidak boleh diganti tanpa sepengetahuan Dokter";
      const checkTable = (title, rows) => '<table class="t-check"><thead><tr><th class="l" colspan="2">' + esc(title) + '</th><th class="yt">Y/T</th></tr></thead><tbody>' + rows.map(
        ([num, item]) => '<tr><td class="num">' + esc(num) + "</td><td>" + esc(item) + '</td><td class="yt"></td></tr>'
      ).join("") + "</tbody></table>";
      const adminHeads = adminTable ? Array.from(adminTable.querySelectorAll("tr:first-child td")).map((td) => txt(td)).filter(Boolean) : ["Hitung", "Timbang", "Kemas"];
      if (!adminHeads.some((h) => /paraf/i.test(h))) adminHeads.push("Paraf");
      const adminCols = adminHeads.length;
      const adminHtml = '<table class="t-admin"><thead><tr>' + adminHeads.map((h) => '<th class="c">' + esc(h) + "</th>").join("") + "</tr></thead><tbody><tr>" + Array.from({ length: adminCols }).map(() => '<td class="blk"></td>').join("") + "</tr></tbody></table>";
      const bawahHtml = '<table class="t-check"><thead><tr><th class="c" colspan="2">Perubahan resep</th></tr><tr><th class="c half">Tertulis</th><th class="c half">Menjadi</th></tr></thead><tbody><tr><td class="blk4"></td><td class="blk4"></td></tr><tr><td class="c">Apoteker</td><td class="c">Disetujui Dokter</td></tr><tr><td class="blk4"></td><td class="blk4"></td></tr><tr><td class="c" colspan="2">Waktu Tunggu</td></tr><tr><td class="third">Masuk</td><td></td></tr><tr><td>Diserahkan</td><td></td></tr><tr><td class="twothird">Paraf Pasien/Keluarga</td><td class="blk3"></td></tr></tbody></table>';
      const farmasiMarkHtml = farmasiMarkPrintHtml(resolveFarmasiMarkLabel(resepId));
      const html = '<header class="t-head"><img class="t-logo" alt="Logo" src="' + esc("/assets/images/logo/Kota Jambi.png") + '"/><div class="t-bhead"><h1 class="t-hname">RSUD H. ABDUL MANAP</h1><div class="t-hsub">Jl. Sk. Rd. Syahbudin, Mayang Mangurai, Alam Barajo, Kota Jambi<br/>Telp: (0741) 5910190</div></div><div class="t-antrian">' + formatAntrian("") + "</div></header>" + farmasiMarkHtml + '<main class="t-main"><section class="t-left">' + patientMetaHtml + '<div class="t-meds">' + medListHtml + "</div>" + (catatan.trim() !== "" ? '<div class="t-catatan"><div class="t-catatan-title">Catatan</div><div class="t-catatan-body">' + esc(catatan).split("\n").map((l) => l.trim()).filter(Boolean).join("<br/>") + "</div></div>" : "") + adminHtml + '</section><section class="t-right">' + doctorMetaHtml + (telaahResep.length ? checkTable("Telaah Resep", telaahResep) : "") + (telaahObat.length ? checkTable("Telaah Obat", telaahObat) : "") + bawahHtml + '</section></main><footer class="t-footer">' + esc(footerText) + '</footer><div class="t-print no-print"><button type="button" class="t-btn" onclick="window.print()">Cetak</button></div>';
      page.innerHTML = html;
      if (resepId) {
        void (async () => {
          try {
            let base = "http://dev.rsudkotajambi.id/rs";
            try {
              const ov = localStorage.getItem("ext-farmasi-app-base");
              if (ov && /^https?:\/\//.test(ov)) base = ov.replace(/\/+$/, "");
            } catch {
            }
            const resp = await fetch(
              base + "/api/queue/lookup?resep_id=" + encodeURIComponent(resepId),
              { cache: "no-store", credentials: "omit", signal: AbortSignal.timeout(8e3) }
            );
            if (!resp.ok) return;
            const j = await resp.json();
            if (j?.ok && j?.found && j?.queue?.queue_number) {
              const el = page.querySelector(".t-antrian");
              if (el && el.isConnected) {
                el.textContent = j.queue.queue_number.replace(/^(.*?)(\d+)$/, "$1\n$2");
              }
            }
          } catch {
          }
        })();
      }
      const TARGET = 866;
      const settle = () => {
        page.classList.remove("compact", "ultra");
        if (page.scrollHeight > TARGET) {
          page.classList.add("compact");
          void page.offsetHeight;
          if (page.scrollHeight > TARGET) {
            page.classList.remove("compact");
            page.classList.add("ultra");
          }
        }
      };
      settle();
      setTimeout(settle, 400);
      setTimeout(settle, 1500);
      const SID = "ext-resepAsli-style";
      if (!document.getElementById(SID)) {
        document.head.appendChild(
          Object.assign(document.createElement("style"), {
            id: SID,
            textContent: [
              "/* PRINT: 105x241mm */",
              "#telaah-resep{display:none!important}",
              ".halaman{box-sizing:border-box;width:105mm!important;height:auto!important;max-height:241mm;margin:0!important;padding:0 3mm}",
              "@page{size:105mm 241mm;margin:0}",
              ".halaman *{box-sizing:border-box;font-size:11px!important}",
              ".halaman{font-family:Arial,Helvetica,sans-serif;font-size:11px;line-height:1.25;color:#000;background:#fff;-webkit-print-color-adjust:exact;print-color-adjust:exact}",
              /* Header */
              ".t-head{display:flex;align-items:center;padding-bottom:6px;border-bottom:1.5px solid #000;margin-bottom:8px;gap:10px}",
              ".t-logo{width:50px;height:50px;object-fit:contain;flex:none}",
              ".t-bhead{flex:1;font-size:11px;min-width:0}",
              ".t-hname{font-size:12px;font-weight:800;margin:0 0 2px;letter-spacing:-.01em}",
              ".t-hsub{line-height:1.2;font-size:10px}",
              ".t-antrian{flex:none;text-align:right;font-size:36px!important;font-weight:800;color:#198754;letter-spacing:-.02em;font-variant-numeric:tabular-nums;line-height:1;white-space:pre-line;min-width:0;overflow-wrap:anywhere}",
              /* Metadata cards */
              ".tm-card{background:#fff;padding:2px 0 4px;margin-bottom:4px;font-size:11px;border-bottom:0.5pt solid #333}",
              ".tm-card--small .tm-label{font-size:9px!important}",
              ".tm-card--small .tm-val{font-size:10px!important}",
              ".tm-col{display:flex;flex-direction:column;gap:3px}",
              ".tm-row{display:grid;grid-template-columns:35% 65%;column-gap:4px;align-items:start}",
              ".tm-card--left .tm-row{grid-template-columns:20% 65%}",
              ".tm-card--right .tm-row{grid-template-columns:30% 65%}",
              ".tm-label{color:#198754;font-weight:700;font-size:10px;line-height:1.25;text-align:left}",
              ".tm-val{color:#000;line-height:1.25;word-wrap:break-word;overflow-wrap:anywhere}",
              ".tm-row.long{display:grid}",
              ".tm-row.long .tm-label{display:block}",
              /* Main 2-col */
              ".t-main{display:grid;grid-template-columns:62% 38%;gap:6px;align-items:start}",
              ".t-left,.t-right{display:flex;flex-direction:column;gap:5px;min-width:0}",
              ".t-right .t-check{margin-bottom:0}",
              ".t-meds{margin-bottom:8px;font-size:11px;min-width:0}",
              /* Med list */
              ".med{margin-bottom:6px}",
              ".med-line{font-size:11px;line-height:1.35;text-align:left}",
              ".med-line.indent{margin-left:0}",
              ".med-no{font-weight:400}",
              ".med-name{font-weight:600}",
              ".med-jml{white-space:nowrap;font-weight:600;color:#047857}",
              ".med-aturan{margin-left:0;font-size:10px;color:#374151;margin-top:1px}",
              ".med-jadiracik{margin-top:3px;padding-top:1px;font-size:11px;font-weight:700}",
              /* Catatan */
              ".t-catatan{margin-bottom:8px;border:1px solid #f87171;border-radius:4px;padding:4px 6px;background:#fef2f2}",
              ".t-catatan-title{font-weight:700;font-size:10px;color:#b91c1c;margin-bottom:2px}",
              ".t-catatan-body{font-size:11px;color:#7f1d1d;line-height:1.35;white-space:normal}",
              /* Tables */
              "table{width:100%;border-collapse:collapse;font-size:10px}",
              ".halaman th,.halaman td{border:0.5pt solid #333;padding:1px 3px;font-weight:400;font-size:10px!important;line-height:1.2}",
              "thead th{font-weight:400}",
              ".yt{width:32px;text-align:center}",
              ".num{width:16px;text-align:center}",
              ".l{text-align:left}",
              ".c{text-align:center}",
              ".half{width:50%}",
              ".third{width:33.333%}",
              ".twothird{width:66.667%}",
              ".blk{height:40px;padding:.5pt 3px}",
              ".blk2{min-height:10px}",
              ".blk3{min-height:35px}",
              ".blk4{height:40px;padding:.5pt 3px}",
              ".t-sub{text-align:center;font-size:10px!important;margin:3px 0}",
              /* Footer */
              ".t-footer{margin-top:10px;text-align:center;font-weight:700;font-style:italic;font-size:11px}",
              ".t-print{margin-top:24px;display:flex;gap:8px}",
              ".t-btn{border:1px solid #d1d5db;border-radius:4px;background:#fff;color:#374151;padding:4px 12px;cursor:pointer;font-size:11px}",
              ".t-btn:hover{background:#f3f4f6}",
              ".no-print{display:none}",
              "@media print{.no-print{display:none!important}}",
              /* ADAPTIVE DENSITY — sama persis dengan telaahResepPrint */
              ".halaman.compact .t-head{padding-bottom:4px;margin-bottom:6px;gap:8px}",
              ".halaman.compact .t-logo{width:45px;height:45px}",
              ".halaman.compact .t-hname{font-size:11px!important}",
              ".halaman.compact .t-antrian{font-size:30px!important}",
              ".halaman.compact .tm-card{padding:1px 0 2px;margin-bottom:2px}",
              ".halaman.compact .tm-col{gap:2px}",
              ".halaman.compact .tm-label{font-size:9px!important}",
              ".halaman.compact .tm-val{font-size:10px!important}",
              ".halaman.compact .t-main{gap:4px}",
              ".halaman.compact .t-left,.halaman.compact .t-right{gap:3px}",
              ".halaman.compact .t-meds{margin-bottom:4px}",
              ".halaman.compact .med{margin-bottom:3px}",
              ".halaman.compact .blk{height:30px}",
              ".halaman.compact .blk3{min-height:25px}",
              ".halaman.compact .blk4{height:30px}",
              ".halaman.compact .t-footer{margin-top:6px}",
              ".halaman.ultra .t-head{padding-bottom:3px;margin-bottom:4px;gap:6px}",
              ".halaman.ultra .t-logo{width:40px;height:40px}",
              ".halaman.ultra .t-hname{font-size:10px!important}",
              ".halaman.ultra .t-antrian{font-size:26px!important}",
              ".halaman.ultra .tm-card{padding:1px 0;margin-bottom:1px}",
              ".halaman.ultra .tm-col{gap:1px}",
              ".halaman.ultra .tm-label{font-size:8px!important}",
              ".halaman.ultra .tm-val{font-size:9px!important}",
              ".halaman.ultra .t-main{gap:3px}",
              ".halaman.ultra .t-left,.halaman.ultra .t-right{gap:2px}",
              ".halaman.ultra .t-meds{margin-bottom:2px}",
              ".halaman.ultra .med{margin-bottom:2px}",
              ".halaman.ultra .med-line{font-size:10px!important}",
              ".halaman.ultra .blk{height:30px}",
              ".halaman.ultra .blk3{min-height:20px}",
              ".halaman.ultra .blk4{height:30px}",
              ".halaman.ultra .t-footer{margin-top:4px;font-size:10px!important}"
            ].join("\n")
          })
        );
      }
    }
    apply();
  });
})();
