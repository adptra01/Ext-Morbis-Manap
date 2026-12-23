import { whenFeatureEnabled } from './shared/featureGate.js';
import { isResepAsliAllowed } from './shared/unitGate.js';
import {
  attachResepQueueNumber,
  buildResepMedListHtml,
  buildResepPrintHeader,
  installResepPrintFormatStyle,
  normalizeResepPrintIds,
  resepPrintMarkHtml,
  resepPrintPasienRow,
  scheduleTelaahBiodataSync,
  startResepPrintMarkLabel,
  wireResepPrintMarkBadge,
  type ResepPrintMed,
} from './shared/resepPrintFormat.js';
import { getConfig } from '../shared/storage.js';
whenFeatureEnabled('resepAsli', function () {
  'use strict';

  /**
   * Gate fitur: hanya eksekusi bila fitur 'resepAsli' aktif (di-set oleh
   * init.js di world ISOLATED via data-ext-resepAsli).
   * Halaman target: /inventory/print/cetak-resep-asli?id=<ID> (rawat inap).
   * Header, daftar obat, antrian, dan mark farmasi memakai format
   * global `shared/resepPrintFormat` (persis format resep asli);
   * tabel-tabel lain di bawahnya milik file ini.
   */
  async function apply() {
    const PAGE_GUARD = 'ext-resepAsli-proc';

    const root = document.querySelector('.halaman');
    if (!root || root.getAttribute(PAGE_GUARD)) return;

    // Gate unit: hanya depo ranap (pasien rawat inap/IGD). Admin selalu boleh.
    // Role lain sudah disaring `resepAsli.allowedRoles` di featureGate.
    const role = (await getConfig().catch(() => null))?.currentRole ?? 'admin';
    if (role !== 'admin' && !isResepAsliAllowed()) return;

    const page: Element = root;
    page.setAttribute(PAGE_GUARD, '1');

    /** --- utilitas teks --- */
    const txt = (el: Element | null | undefined): string =>
      (el?.textContent || '').replace(/\s+/g, ' ').trim();

    function esc(s: unknown): string {
      return String(s ?? '').replace(
        /[&<>"']/g,
        (c) =>
          ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string,
      );
    }

    /** --- ekstraksi metadata dari tabel di halaman cetak --- */
    const metaMap = new Map<string, string>();
    // Biodata native berupa div:
    // <div class="row"><span>Label</span><b>:</b><span>Nilai</span></div>
    page.querySelectorAll('.pasien .row').forEach((row) => {
      const parsed = resepPrintPasienRow(row);
      if (parsed && !metaMap.has(parsed[0])) metaMap.set(parsed[0], parsed[1]);
    });
    page.querySelectorAll('table').forEach((t) => {
      t.querySelectorAll('tr').forEach((tr) => {
        const tds = tr.querySelectorAll('td');
        if (tds.length < 2) return;
        const label = txt(tds[0]);
        const value = txt(tds[1]).replace(/^:\s*/, '');
        if (label && !metaMap.has(label)) metaMap.set(label, value);
      });
    });
    const getMeta = (label: string): string => metaMap.get(label) ?? '';

    // Tabel admin (Hitung/Timbang/Kemas/Paraf) — sama seperti telaah.
    const medsTables = Array.from(page.querySelectorAll('table.resep-item'));
    const adminTable = medsTables[1];

    // --- params ---
    const params = new URLSearchParams(window.location.search);
    // ID resep utk mark farmasi (PRB/ITER): query ?id= adalah sumber utama
    // halaman cetak ini (rantai yg sama dipakai fetch detail/envelope/antrian
    // di bawah); input #id_resep hanya cadangan bila query kosong.
    const idResepInput = page.querySelector<HTMLInputElement>('#id_resep, input[name="id_resep"]');
    const resepId = params.get('id') || params.get('id_resep') || idResepInput?.value?.trim() || '';

    // Kandidat id mark farmasi (query + input cadangan). Promise dimulai di
    // sini — SEBELUM fetch envelope/detail — supaya jaringan pusat berjalan
    // paralel dengan pengumpulan data cetak.
    const markIds = normalizeResepPrintIds([resepId, idResepInput?.value?.trim() ?? '']);
    const markLabelPromise = startResepPrintMarkLabel(markIds);

    let noSep = '';
    let catatan = '';
    let diagnosisUtama: string[] = [];
    let diagnosisSekunder: string[] = [];

    /** --- fetch detail dari halaman detail resep --- */
    async function fetchDetailData(): Promise<void> {
      if (!resepId) return;
      const detailUrl = '/inventory/resep/penerimaan/detail?id=' + encodeURIComponent(resepId);
      try {
        // Timeout keras: tanpa ini apply() (dan rebuild halaman) menggantung
        // selama server detail tidak menjawab.
        const resp = await fetch(detailUrl, {
          credentials: 'include',
          signal: AbortSignal.timeout(8000),
        });
        if (!resp.ok) return;
        const html = await resp.text();
        const doc = new DOMParser().parseFromString(html, 'text/html');

        const inVal = (name: string): string => {
          const el =
            doc.querySelector<HTMLInputElement>('#' + name) ||
            doc.querySelector<HTMLInputElement>('input[name="' + name + '"]') ||
            doc.querySelector<HTMLInputElement>('input[id*="' + name + '"]') ||
            doc.querySelector<HTMLTextAreaElement>('textarea#' + name) ||
            doc.querySelector<HTMLTextAreaElement>('textarea[name="' + name + '"]');
          return el?.value?.trim() || '';
        };
        noSep = inVal('no_sep') || noSep;
        catatan = inVal('catatan') || catatan;

        // Ambil diagnosa dari fieldset#perhatian yg punya legend "Riwayat Diagnosa Pasien"
        const fieldsets = Array.from(doc.querySelectorAll('fieldset#perhatian'));
        const fs = fieldsets.find((f) => {
          const leg = f.querySelector('legend');
          return leg && /riwayat\s*diagnosa\s*pasien/i.test(txt(leg));
        });
        if (fs) {
          const allLis = Array.from(fs.querySelectorAll('li'))
            .map((li) => txt(li))
            .filter(Boolean);

          let sekunderStartIdx = -1;
          const strongs = Array.from(fs.querySelectorAll('strong, b'));
          for (const s of strongs) {
            if (/diagnosa\s*sekunder/i.test(txt(s))) {
              const parentLi = s.closest('li');
              if (parentLi) {
                const idx = Array.from(fs.querySelectorAll('li')).indexOf(parentLi);
                if (idx >= 0) sekunderStartIdx = idx;
              } else {
                const nextOl = s.nextElementSibling;
                if (nextOl && nextOl.tagName === 'OL') {
                  const firstSekunderLi = nextOl.querySelector('li');
                  if (firstSekunderLi) {
                    const idx = Array.from(fs.querySelectorAll('li')).indexOf(firstSekunderLi);
                    if (idx >= 0) sekunderStartIdx = idx;
                  }
                }
              }
              break;
            }
          }

          if (sekunderStartIdx >= 0 && sekunderStartIdx < allLis.length) {
            diagnosisUtama = allLis.slice(0, sekunderStartIdx);
            diagnosisSekunder = allLis
              .slice(sekunderStartIdx)
              .filter((v) => v && !/tidak ada/i.test(v));
          } else if (allLis.length) {
            diagnosisUtama = allLis;
          }
        }
      } catch {
        /* detail page tidak terjangkau — biarkan fallback */
      }
    }

    // Fallback catatan dari API
    if (!catatan && resepId) {
      try {
        const envResp = await fetch(
          '/inventory/resep/akses/penerimaan?type=ajax&opsi=data-resep-new&q=1&id=' +
            encodeURIComponent(resepId),
          { credentials: 'include', cache: 'no-store', signal: AbortSignal.timeout(8000) },
        );
        if (envResp.ok) {
          const env = await envResp.json();
          const c = String(env?.CATATAN ?? '').trim();
          if (c) catatan = c;
        }
      } catch {
        /* skip */
      }
    }

    await fetchDetailData();

    // Fallback diagnosa dari metadata "Diagnosa" jika detail fetch tidak hasil
    if (!diagnosisUtama.length) {
      const d = getMeta('Diagnosa');
      if (d)
        diagnosisUtama = d
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
    }

    // --- Pasien & Dokter ---
    const jk = getMeta('Jenis Kelamin');
    const jkShort = /^perempuan$/i.test(jk) ? 'P' : /^laki-laki$/i.test(jk) ? 'L' : jk;
    const pasienJK = (getMeta('Nama Pasien') || '-') + (jk ? ' (' + jkShort + ')' : '');
    const dokterRuang =
      (getMeta('Dokter Pengirim') || getMeta('Dokter') || '-') +
      (getMeta('Ruangan') || getMeta('Ruangan/Poli')
        ? ' / ' + (getMeta('Ruangan') || getMeta('Ruangan/Poli'))
        : '');

    const look = (re: RegExp): string => {
      for (const k of metaMap.keys()) if (re.test(k)) return metaMap.get(k) || '';
      return '';
    };
    const alergi = look(/alergi/i);
    const bb = look(/berat|\bbb\b/i);
    const bbTxt = bb ? (/\bkg\b/i.test(bb) ? bb : bb + ' kg') : '- kg';
    const alergiBB = (alergi ? alergi : '-') + ' / ' + (bb ? 'BB ' + bbTxt : bbTxt);

    // --- Helpers ---
    // metaLine dipakai saat membangun patientMetaHtml/doctorMetaHtml di bawah,
    // jadi wajib dideklarasikan lebih dulu (const → TDZ bila dipakai sebelum init).
    const metaLine = (label: string, value: string, vClass = '', rowClass = ''): string =>
      '<div class="tm-row' +
      (rowClass ? ' ' + rowClass : '') +
      '">' +
      '<span class="tm-label">' +
      esc(label) +
      ':</span>' +
      '<span class="tm-val' +
      (vClass ? ' ' + vClass : '') +
      '">' +
      (value && value.trim() ? esc(value) : '-') +
      '</span>' +
      '</div>';

    // ==== KIRI ====
    const patientRows: [string, string, string][] = [
      ['Pasien', pasienJK, ''],
      ['No. RM', getMeta('No. RM'), ''],
      ['No. SEP', noSep || getMeta('No. SEP') || '-', ''],
      ['No. Kartu', getMeta('No. Kartu') || '-', ''],
      ['Tgl. Lahir', getMeta('Tanggal Lahir') || getMeta('Tgl. Lahir/Umur') || '-', ''],
      ['Alergi & BB', alergiBB, ''],
      ['Alamat', getMeta('Alamat') || '-', 'long'],
    ];

    // ==== KANAN ====
    const doctorRows: [string, string, string][] = [
      ['Dokter', dokterRuang, ''],
      ['SIP', getMeta('SIP') || getMeta('SIP Dokter') || '-', ''],
      ['No Resep', getMeta('No. Resep') || '-', ''],
      ['Ruangan', getMeta('Ruangan') || getMeta('Ruangan/Poli') || '-', ''],
      ['Tanggal', getMeta('Tanggal') || getMeta('Tanggal & Jam') || '-', ''],
      ['Penjamin', getMeta('Penjamin') || '-', ''],
    ];

    // Diagnosa
    const diagValues = [
      ...(diagnosisUtama.length ? [diagnosisUtama.join(', ')] : []),
      ...(diagnosisSekunder.length ? [diagnosisSekunder.join(', ')] : []),
    ];

    const diagThen =
      '<div class="tm-row long">' +
      '<span class="tm-label">Diagnosa:</span>' +
      '<span class="tm-val long-val">' +
      (diagValues.length ? esc(diagValues.join(', ')) : '-') +
      '</span>' +
      '</div>';

    const patientMetaHtml =
      '<section class="tm-card tm-card--small tm-card--left">' +
      '<div class="tm-col">' +
      patientRows.map(([l, v, rc]) => metaLine(l, v, '', rc)).join('') +
      diagThen +
      '</div>' +
      '</section>';

    const doctorMetaHtml =
      '<section class="tm-card tm-card--right">' +
      '<div class="tm-col">' +
      doctorRows.map(([l, v]) => metaLine(l, v)).join('') +
      '</div>' +
      '</section>';

    /** --- Daftar obat dari DOM --- */
    interface ResepItem {
      NO_R?: unknown;
      no_r?: unknown;
      JENIS_R?: unknown;
      JENIS_RSP?: unknown;
      NAMA_RACIKAN?: unknown;
      ATURAN_PAKAI_MANUAL?: unknown;
      JUMLAH_RACIKAN?: unknown;
      NAMA?: unknown;
      KEKUATAN_R_RACIK?: unknown;
      KEKUATAN?: unknown;
      JUMLAH_R_PAKAI?: unknown;
      SEDAAN?: unknown;
      SATUAN?: unknown;
      JUMLAH_R_RESEP?: unknown;
      [key: string]: unknown;
    }

    const meds: ResepPrintMed[] = [];

    // Halaman asli: baris aturan pakai sering berbentuk "- simm" / "- - 1x1 tab" / "- - -".
    const cleanAturan = (v: string): string => v.replace(/^(?:-\s*)+/, '').trim();

    // Hanya tabel obat asli (baris pertama diawali "R/N"); tabel lain = metadata/admin.
    // ponytail: heuristik markup cetak ini; bila markup berubah, semua tabel diperiksa lagi.
    const allTables = Array.from(page.querySelectorAll('table'));
    const medTables = allTables.filter((t) => /^R\/\d+/i.test(txt(t.querySelector('tr td'))));
    (medTables.length ? medTables : allTables).forEach((table) => {
      table.querySelectorAll('tbody tr').forEach((tr) => {
        const cells = tr.querySelectorAll('td');
        if (cells.length < 2) return;
        const no = txt(cells[0]);
        const nameRaw = txt(cells[1]);
        // Halaman asli: baris tanpa nomor = aturan pakai obat di atasnya ("3x2", "simm").
        if (!no) {
          const prev = meds[meds.length - 1];
          const at = cleanAturan(nameRaw);
          if (prev && at && !prev.aturan) prev.aturan = at;
          return;
        }
        // "Iv Catheter 22G Jml. 1" → nama + jumlah (format sama dgn telaah).
        const mJml = nameRaw.match(/^(.*?)\s*Jml\.?\s*([\d.,/]+)$/i);
        const name = mJml ? mJml[1] : nameRaw;
        const jml = cells.length > 2 ? txt(cells[2]) : mJml ? mJml[2] : '';
        const aturan = cells.length > 3 ? cleanAturan(txt(cells[3])) : '';
        if (name) meds.push({ no, name, jml, aturan });
      });
    });

    // Fallback dari API
    if (!meds.length && resepId) {
      try {
        // Field API bertipe unknown & nama field sediaan tidak konsisten
        // antar-endpoint (SEDIAAN/SEDAAN) — baca lewat helper ini dengan
        // koersi String() agar nilai non-string (angka/null) tidak melempar
        // dan mengugurkan seluruh fallback.
        const strField = (it: ResepItem, ...keys: string[]): string => {
          const rec = it as Record<string, unknown>;
          for (const k of keys) {
            const v = rec[k];
            if (v != null && String(v).trim() !== '') return String(v).trim();
          }
          return '';
        };
        const drugName = (it: ResepItem): string => {
          const nama = strField(it, 'NAMA');
          const kekuatan = strField(it, 'KEKUATAN_R_RACIK', 'KEKUATAN');
          const sediaan = strField(it, 'SEDIAAN', 'SEDAAN', 'SEDIAN');
          const satuan = strField(it, 'SATUAN');
          return (
            nama +
            (kekuatan ? ' ' + kekuatan : '') +
            (sediaan ? ', ' + sediaan : '') +
            (satuan ? ' @' + satuan : '')
          );
        };
        const penjualanId = getMeta('ID Penjualan');
        let items: ResepItem[] = [];
        if (penjualanId && penjualanId !== '0') {
          const r = await fetch(
            '/inventory/search?opsi=tabel_penjualan_lama&id_penjualan=' +
              encodeURIComponent(penjualanId),
            { credentials: 'include', cache: 'no-store', signal: AbortSignal.timeout(8000) },
          );
          if (r.ok) {
            const p = await r.json();
            items = Array.isArray(p) ? p : p && typeof p === 'object' ? Object.values(p) : [];
          }
        }
        if (!items.length) {
          const r2 = await fetch(
            '/inventory/resep/akses/penerimaan?type=ajax&opsi=data-resep-new&q=1&id=' +
              encodeURIComponent(resepId),
            { credentials: 'include', cache: 'no-store', signal: AbortSignal.timeout(8000) },
          );
          if (r2.ok) {
            const env = await r2.json();
            items = Array.isArray(env?.resep) ? env.resep : [];
          }
        }

        if (items.length) {
          meds.length = 0;
          const groups = new Map<string, ResepItem[]>();
          for (const it of items) {
            const nr = strField(it, 'NO_R', 'no_r');
            if (!nr) continue;
            if (!groups.has(nr)) groups.set(nr, []);
            groups.get(nr)!.push(it);
          }
          for (const [nr, gitems] of groups) {
            const first = gitems[0];
            const isRacikan =
              strField(first, 'JENIS_R', 'JENIS_RSP').toLowerCase() === 'racikan' ||
              gitems.length > 1;

            if (isRacikan) {
              const sediaan = strField(first, 'NAMA_RACIKAN');
              const aturanTxt = strField(first, 'ATURAN_PAKAI_MANUAL').replace(/^-\s*/, '').trim();
              const subLines = gitems
                .map((it) => ({ name: drugName(it), jml: strField(it, 'JUMLAH_R_PAKAI') }))
                .filter((s) => s.name);
              const total = strField(first, 'JUMLAH_RACIKAN');
              meds.push({
                no: 'R/' + nr,
                name: sediaan || 'Racikan',
                jml: total ? total + ' ' + (sediaan || 'Racikan') : '',
                aturan: aturanTxt,
                subMeds: subLines,
              });
            } else {
              const dn = drugName(first);
              const jml = strField(first, 'JUMLAH_R_RESEP', 'JUMLAH_R_PAKAI');
              const rawA = strField(first, 'ATURAN_PAKAI_MANUAL');
              meds.push({ no: 'R/' + nr, name: dn, jml, aturan: rawA.replace(/^-\s*/, '').trim() });
            }
          }
        }
      } catch {
        /* skip */
      }
    }

    // Fallback terakhir: baca elemen pre/code di halaman
    if (!meds.length) {
      const pre = page.querySelector('pre, code, .resep-content');
      if (pre) {
        const lines = (pre.textContent || '').split('\n').filter((l) => l.trim());
        lines.forEach((line, i) => {
          meds.push({ no: 'R/' + (i + 1), name: line.trim(), jml: '', aturan: '', raw: true });
        });
      }
    }

    // Daftar obat: render format global (persis format resep asli).
    const medListHtml = buildResepMedListHtml(meds);

    // --- Checklist Telaah Resep & Telaah Obat ---
    const chkForm = page.querySelector<HTMLFormElement>('#form_checklist_telaah_resep');
    const readCheck = (title: string): string[][] => {
      const rows: string[][] = [];
      if (!chkForm) return rows;
      const tbl = Array.from(chkForm.querySelectorAll('table')).find((t) => {
        const th = txt(t.querySelector('tr td'));
        return th === title;
      });
      if (!tbl) return rows;
      tbl.querySelectorAll('tr').forEach((tr, i) => {
        if (i === 0) return;
        const tds = tr.querySelectorAll('td');
        if (tds.length < 2) return;
        const num = txt(tds[0]);
        const item = txt(tds[1]);
        if (num && item && item !== title) rows.push([num, item]);
      });
      return rows;
    };
    const telaahResep = readCheck('Telaah Resep');
    const telaahObat = readCheck('Telaah Obat');
    // Halaman cetak resep asli tak punya form checklist → pakai daftar baku telaah.
    if (!telaahResep.length)
      telaahResep.push(
        ['1', 'Kejelasan Tulisan'],
        ['2', 'Benar nama pasien'],
        ['3', 'Benar nama obat'],
        ['4', 'Benar dosis'],
        ['5', 'Benar waktu dan frekuensi pemberian'],
        ['6', 'Benar aturan minum obat'],
        ['7', 'Ada atau tidaknya interaksi obat'],
        ['8', 'Ada atau tidaknya kontraindikasi'],
        ['9', 'Ada atau tidaknya polifarmasi'],
        ['10', 'Ada atau tidaknya duplikasi'],
      );
    if (!telaahObat.length)
      telaahObat.push(
        ['1', 'Benar identitas pasien'],
        ['2', 'Benar ketepatan obat'],
        ['3', 'Benar dosis'],
        ['4', 'Benar rute pemberian'],
        ['5', 'Benar waktu pemberian'],
        ['6', 'Kesesuaian obat dengan formularium'],
      );

    // --- Footer ---
    const footerEl = Array.from(page.querySelectorAll('center, strong')).find((el) =>
      /Obat tidak boleh diganti/i.test(txt(el)),
    );
    const footerText = footerEl
      ? txt(footerEl)
      : 'Obat tidak boleh diganti tanpa sepengetahuan Dokter';

    const checkTable = (title: string, rows: string[][]): string =>
      '<table class="t-check">' +
      '<thead><tr>' +
      '<th class="l" colspan="2">' +
      esc(title) +
      '</th>' +
      '<th class="yt">Y/T</th>' +
      '</tr></thead><tbody>' +
      rows
        .map(
          ([num, item]) =>
            '<tr><td class="num">' +
            esc(num) +
            '</td><td>' +
            esc(item) +
            '</td><td class="yt"></td></tr>',
        )
        .join('') +
      '</tbody></table>';

    // Tabel admin (Hitung/Timbang/Kemas/Paraf). Baris header sumber memuat sel
    // kosong → filter, lalu tambah kolom "Paraf" sesuai template.
    const adminHeads: string[] = adminTable
      ? Array.from(adminTable.querySelectorAll('tr:first-child td'))
          .map((td) => txt(td))
          .filter(Boolean)
      : ['Hitung', 'Timbang', 'Kemas'];
    if (!adminHeads.some((h) => /paraf/i.test(h))) adminHeads.push('Paraf');
    const adminCols = adminHeads.length;

    const adminHtml =
      '<table class="t-admin">' +
      '<thead><tr>' +
      adminHeads.map((h) => '<th class="c">' + esc(h) + '</th>').join('') +
      '</tr></thead><tbody><tr>' +
      Array.from({ length: adminCols })
        .map(() => '<td class="blk"></td>')
        .join('') +
      '</tr></tbody></table>';

    // Grid lampiran 3 kolom: Srt. Rujuk Balik | Surat Iter | Hasil Lab.
    const lampiranHtml =
      '<table class="t-admin t-lampiran">' +
      '<thead><tr>' +
      '<th class="c third">Srt. Rujuk Balik</th>' +
      '<th class="c third">Surat Iter</th>' +
      '<th class="c third">Hasil Lab</th>' +
      '</tr></thead><tbody>' +
      '<tr><td class="blk"></td><td class="blk"></td><td class="blk"></td></tr>' +
      '</tbody></table>';

    const bawahHtml =
      '<table class="t-check">' +
      '<thead>' +
      '<tr><th class="c" colspan="2">Perubahan resep</th></tr>' +
      '<tr><th class="c half">Tertulis</th><th class="c half">Menjadi</th></tr>' +
      '</thead><tbody>' +
      '<tr><td class="blk4"></td><td class="blk4"></td></tr>' +
      '<tr><td class="c">Apoteker</td><td class="c">Disetujui Dokter</td></tr>' +
      '<tr><td class="blk4"></td><td class="blk4"></td></tr>' +
      '<tr><td class="c" colspan="2">Waktu Tunggu</td></tr>' +
      '<tr><td class="third">Masuk</td><td></td></tr>' +
      '<tr><td>Diserahkan</td><td></td></tr>' +
      '<tr><td class="twothird">Paraf Pasien/Keluarga</td><td class="blk3"></td></tr>' +
      '</tbody></table>';

    // Mark farmasi terpilih (PRB/ITER 1X/ITER 2X/UMUM/PRE-OP/POST OP/TEST) utk resep ini — '' bila tak
    // ada mark, sehingga HTML cetak identik seperti sebelumnya. Badge ditaruh
    // sesudah header (bukan di dalam .t-antrian: nomor antrian async menimpa
    // textContent elemen itu). Label bisa berasal dari lokal atau pusat
    // (mark buatan PC lain); promise-nya sudah berjalan sejak awal apply().
    const farmasiMarkHtml = resepPrintMarkHtml(await markLabelPromise);

    // Judul cetak native (mis. "RESEP ASLI") dipertahankan bila ada.
    // Prioritas elemen judul khusus; elemen generik (center/h1/h2) hanya
    // dipakai bila teksnya pendek — blok kop panjang yang kebetulan memuat
    // kata "resep" tidak boleh menjadi judul.
    const pickShortTitle = (sel: string): string => {
      const found = Array.from(page.querySelectorAll(sel))
        .map((el) => txt(el))
        .find((t) => t.length > 0 && t.length <= 80 && /resep/i.test(t) && !/tidak boleh/i.test(t));
      return found ?? '';
    };
    const titleText =
      pickShortTitle('.judul, .t-title') || pickShortTitle('center, h1, h2') || 'RESEP ASLI';

    // --- HTML ---
    const html =
      buildResepPrintHeader({
        logoSrc: '/assets/images/logo/Kota Jambi.png',
        hospitalName: 'RSUD H. ABDUL MANAP',
        subHtml:
          'Jl. Sk. Rd. Syahbudin, Mayang Mangurai, Alam Barajo, Kota Jambi<br/>Telp: (0741) 5910190',
      }) +
      farmasiMarkHtml +
      '<div class="t-title">' +
      esc(titleText) +
      '</div>' +
      '<main class="t-main">' +
      '<div class="tm-meta-grid">' +
      patientMetaHtml +
      doctorMetaHtml +
      '</div>' +
      '<section class="t-left">' +
      '<div class="t-meds">' +
      medListHtml +
      '</div>' +
      (catatan.trim() !== ''
        ? '<div class="t-catatan"><div class="t-catatan-title">Catatan</div><div class="t-catatan-body">' +
          esc(catatan)
            .split('\n')
            .map((l) => l.trim())
            .filter(Boolean)
            .join('<br/>') +
          '</div></div>'
        : '') +
      adminHtml +
      lampiranHtml +
      '</section>' +
      '<section class="t-right">' +
      (telaahResep.length ? checkTable('Telaah Resep', telaahResep) : '') +
      (telaahObat.length ? checkTable('Telaah Obat', telaahObat) : '') +
      bawahHtml +
      '</section>' +
      '</main>' +
      '<footer class="t-footer">' +
      esc(footerText) +
      '</footer>' +
      '<div class="t-print no-print"><button type="button" class="t-btn">Cetak</button></div>';

    page.innerHTML = html;

    // Tombol Cetak via listener — inline onclick bisa diblokir CSP halaman.
    page.querySelector('.t-btn')?.addEventListener('click', () => {
      try {
        window.print();
      } catch {
        /* abaikan */
      }
    });

    // Non-blocking: fetch nomor antrian (header global)
    attachResepQueueNumber(page, resepId);
    // Biodata pasien/dokter mengikuti halaman telaah (bila terjangkau).
    scheduleTelaahBiodataSync(page, resepId, () => true, {
      diagnosa: diagValues.join(', '),
      sip: getMeta('SIP') || getMeta('SIP Dokter'),
    });

    // === ADAPTIVE DENSITY ===
    // Diukur ulang setelah font/gambar/data async siap — sekali ukur terlalu awal
    // (halaman masih lebih pendek) sehingga hasil cetak bisa melewati 241mm.
    // A4 ≈ 1122px (target lama 866 = kertas sempit 105x241mm, membuat
    // halaman A4 selalu compact/ultra).
    const TARGET = 1120;
    const settle = (): void => {
      page.classList.remove('compact', 'ultra');
      if (page.scrollHeight > TARGET) {
        page.classList.add('compact');
        void (page as HTMLElement).offsetHeight;
        if (page.scrollHeight > TARGET) {
          page.classList.remove('compact');
          page.classList.add('ultra');
        }
      }
    };
    settle();
    setTimeout(settle, 400);
    setTimeout(settle, 1500);

    // === SELF-CONTAINED CSS ===
    const SID = 'ext-resepAsli-style';
    if (!document.getElementById(SID)) {
      document.head.appendChild(
        Object.assign(document.createElement('style'), {
          id: SID,
          textContent: [
            '/* PRINT: A4 portrait */',
            '#telaah-resep{display:none!important}',
            'body{background:#e6e6e6}',
            '.halaman{box-sizing:border-box;width:100%!important;max-width:210mm;height:auto!important;max-height:none;margin:12px auto!important;padding:8mm!important;background:#fff;box-shadow:0 1px 6px rgba(0,0,0,.25)}',
            '@page{size:A4 portrait;margin:8mm}',
            '.halaman *{box-sizing:border-box}',
            '.halaman{font-family:"Times New Roman",Times,serif;font-size:9pt;line-height:1.25;color:#000;background:#fff;-webkit-print-color-adjust:exact;print-color-adjust:exact}',
            '.t-hname{font-size:14pt!important}',
            '.t-hsub{font-size:8pt!important}',
            '.t-title{text-align:center;font-weight:700;font-size:11.5pt;letter-spacing:.3px;margin:2px 0 4px;text-transform:uppercase}',
            /* Header & obat: CSS global dari shared/resepPrintFormat */
            /* Metadata cards */
            '.tm-card{background:#fff;padding:2px 0 4px;margin-bottom:4px;font-size:9pt;border-bottom:0.5pt solid #333}',
            '.tm-card--small .tm-label{font-size:8pt!important}',
            '.tm-card--small .tm-val{font-size:8.2pt!important}',
            '.tm-col{display:flex;flex-direction:column;gap:3px}',
            '.tm-row{display:grid;grid-template-columns:35% 65%;column-gap:4px;align-items:start}',
            '.tm-card--left .tm-row{grid-template-columns:20% 65%}',
            '.tm-card--right .tm-row{grid-template-columns:30% 65%}',
            '.tm-label{color:#5b6470;font-size:8.2pt;line-height:1.25;text-align:left}',
            '.tm-val{color:#000;line-height:1.25;word-wrap:break-word;overflow-wrap:anywhere}',
            '.tm-row.long{display:grid}',
            '.tm-row.long .tm-label{display:block}',
            /* Main 2-col */
            '.t-main{display:grid;grid-template-columns:62% 38%;gap:6px;align-items:start}',
            '.t-main > .tm-meta-grid{grid-column:1/-1}',
            '.tm-meta-grid{display:grid;grid-template-columns:minmax(0,1.5fr) minmax(0,1fr);gap:6mm;align-items:start}',
            '.t-left,.t-right{display:flex;flex-direction:column;gap:5px;min-width:0}',
            '.t-right .t-check{margin-bottom:0}',
            /* Daftar obat: CSS global dari shared/resepPrintFormat */
            /* Baris obat gaya telaah: putus-putus + Jml pojok kanan. Prefix
               .halaman .t-meds (0,3,0) agar menang dari CSS global
               .halaman .med-jml hijau dsb. (0,2,0) yang dipasang sesudahnya. */
            '.halaman .t-meds .med{display:flex;flex-wrap:wrap;align-items:baseline;gap:0 2mm;padding:1.6mm 0;border-bottom:.5px dotted #999;margin-bottom:0}',
            '.halaman .t-meds .med-line{display:flex;flex:1 1 100%;align-items:baseline;gap:0 1.5mm;min-width:0;text-align:left}',
            '.halaman .t-meds .med-no{width:9mm;flex:none;font-weight:700}',
            '.halaman .t-meds .med-name{flex:1;min-width:0;font-weight:400}',
            '.halaman .t-meds .med-jml{flex:none;white-space:nowrap;margin-left:auto;font-weight:400;color:#000}',
            '.halaman .t-meds .med-aturan{flex-basis:100%;margin:0 0 0 11mm;font-size:8.5pt;color:#000}',
            '.halaman .t-meds .med-jadiracik{margin-left:11mm;font-size:8.5pt;font-weight:400}',
            /* Catatan */
            '.t-catatan{margin-bottom:8px;border:1px solid #f87171;border-radius:4px;padding:4px 6px;background:#fef2f2}',
            '.t-catatan-title{font-weight:700;font-size:8.2pt;color:#b91c1c;margin-bottom:2px}',
            '.t-catatan-body{font-size:9pt;color:#7f1d1d;line-height:1.35;white-space:normal}',
            /* Tables */
            'table{width:100%;border-collapse:collapse;font-size:8.2pt}',
            '.halaman th,.halaman td{border:0.5pt solid #333;padding:1px 3px;font-weight:400;font-size:8.2pt!important;line-height:1.2}',
            'thead th{font-weight:400}',
            '.yt{width:32px;text-align:center}',
            '.num{width:16px;text-align:center}',
            '.l{text-align:left}',
            '.c{text-align:center}',
            '.half{width:50%}',
            '.third{width:33.333%}',
            '.twothird{width:66.667%}',
            '.blk{height:40px;padding:.5pt 3px}',
            '.blk2{min-height:10px}',
            '.blk3{min-height:35px}',
            '.blk4{height:40px;padding:.5pt 3px}',
            '.t-lampiran{margin-top:0}',
            '.t-sub{text-align:center;font-size:8.2pt!important;margin:3px 0}',
            /* Footer */
            '.t-footer{margin-top:10px;text-align:center;font-weight:700;font-style:italic;font-size:9pt}',
            '.t-print{margin-top:24px;display:flex;gap:8px}',
            '.t-btn{border:1px solid #d1d5db;background:#fff;border-radius:6px;padding:6px 14px;font-size:9pt;cursor:pointer}',
            '.t-btn:hover{background:#f9fafb}',
            '@media print{body{background:#fff}.halaman{margin:0!important;padding:0!important;box-shadow:none!important;min-height:0!important;max-width:none!important;width:auto!important}.no-print{display:none!important}}',
            /* ADAPTIVE DENSITY */
            '.halaman.compact .tm-card{padding:1px 0 2px;margin-bottom:2px}',
            '.halaman.compact .tm-col{gap:2px}',
            '.halaman.compact .tm-label{font-size:8pt!important}',
            '.halaman.compact .tm-val{font-size:8.2pt!important}',
            '.halaman.compact .t-main{gap:4px}',
            '.halaman.compact .t-left,.halaman.compact .t-right{gap:3px}',
            '.halaman.compact .blk{height:30px}',
            '.halaman.compact .blk3{min-height:25px}',
            '.halaman.compact .blk4{height:30px}',
            '.halaman.compact .t-lampiran{margin-top:0}',
            '.halaman.compact .t-footer{margin-top:6px}',
            '.halaman.ultra .tm-card{padding:1px 0;margin-bottom:1px}',
            '.halaman.ultra .tm-col{gap:1px}',
            '.halaman.ultra .tm-label{font-size:7.5pt!important}',
            '.halaman.ultra .tm-val{font-size:8pt!important}',
            '.halaman.ultra .t-main{gap:3px}',
            '.halaman.ultra .t-left,.halaman.ultra .t-right{gap:2px}',
            '.halaman.ultra .blk{height:30px}',
            '.halaman.ultra .blk3{min-height:20px}',
            '.halaman.ultra .blk4{height:30px}',
            '.halaman.ultra .t-lampiran{margin-top:0}',
            '.halaman.ultra .t-footer{margin-top:4px;font-size:8.2pt!important}',
          ].join('\n'),
        }),
      );
    }

    // CSS format global (header + obat) di-inject SETELAH style body
    // self-contained di atas: specificity `.halaman *` vs `.t-antrian` sama,
    // jadi urutan sumber menentukan pemenang cascade header.
    installResepPrintFormatStyle();

    // Jaring pengaman mark farmasi (format global): kesempatan kedua
    // 8 dtk + beforeprint lokal sinkron.
    wireResepPrintMarkBadge(page, markIds);
  }

  // --- register ---
  void apply().catch(() => {
    /* jangan ganggu halaman cetak */
  });
});
