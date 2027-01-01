import { whenFeatureEnabled } from './shared/featureGate.js';
import {
  installFarmasiMarkPrintBadge,
  removeFarmasiMarkPrintBadge,
  resolveFarmasiMarkLabelForIds,
} from './shared/farmasiPrintMark.js';
import {
  attachResepQueueNumber,
  buildResepPrintHeader,
  installResepPrintFormatStyle,
  normalizeResepPrintIds,
  resepPrintTxt,
  startResepPrintMarkLabel,
} from './shared/resepPrintFormat.js';
whenFeatureEnabled('telaahResep', function () {
  'use strict';

  /**
   * Gate fitur: hanya eksekusi bila fitur 'telaahResep' aktif (di-set oleh
   * init.js di world ISOLATED via data-ext-telaah). Karena halaman ini
   * content script world:MAIN (tanpa akses chrome.*), kita polling atribut
   * di <html> — pola sama dengan whenAntrianFarmasiActive().
   *
   * Halaman target: /inventory/print/telaah-resep-manap* (termasuk -new,
   * format A4 native server dengan root `.page`).
   *
   * Perilaku: body halaman asli TIDAK diubah (format baru server
   * dipertahankan apa adanya). Yang diterapkan hanya format global
   * resep farmasi bagian header: blok kop native (`.kop`) diganti
   * header global (logo | nama RS + alamat | nomor antrian), nomor
   * antrian diambil dari server antrian, dan badge mark farmasi
   * dipasang sesudah header.
   */
  async function apply() {
    const PAGE_GUARD = 'ext-telaah-proc';

    const root = document.querySelector('.page') || document.querySelector('.halaman');
    if (!root || root.getAttribute(PAGE_GUARD)) return;
    const page: Element = root;

    const escHtml = (s: unknown): string =>
      String(s ?? '').replace(
        /[&<>"']/g,
        (c) =>
          ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string,
      );

    // ID resep: query utama (id_resep di telaah, id di endpoint lain),
    // input #id_resep hanya cadangan.
    const params = new URLSearchParams(window.location.search);
    const idResepInput = page.querySelector<HTMLInputElement>('#id_resep, input[name="id_resep"]');
    const resepId =
      params.get('id_resep') ||
      params.get('id') ||
      params.get('penjualan') ||
      idResepInput?.value?.trim() ||
      '';
    const markIds = normalizeResepPrintIds([resepId, idResepInput?.value?.trim() ?? '']);

    // Data header diambil dari kop native (logo, nama RS, baris alamat) —
    // formatnya global, isinya mengikuti halaman asli.
    // Kontrak halaman ini: ganti blok kop bila ada; bila tidak ada, jangan
    // ubah layout native tapi tetap tampilkan mark farmasi (bug: mark hilang).
    const kop = page.querySelector('.kop') || page.querySelector('#head-cetak-logo');
    page.setAttribute(PAGE_GUARD, '1');
    const markLabelPromise = startResepPrintMarkLabel(markIds);

    let headerEl: Element | null = null;
    if (kop) {
      let logoSrc = '/assets/images/logo/Kota Jambi.png';
      let hospitalName = 'RSUD H. ABDUL MANAP';
      let subHtml =
        'Jl. Sk. Rd. Syahbudin, Mayang Mangurai, Alam Barajo, Kota Jambi<br/>Telp: (0741) 5910190';
      const img = kop.querySelector('img') || document.querySelector('#logo img');
      logoSrc = img?.getAttribute('src') || logoSrc;
      const namaEl = kop.querySelector('.nama') || kop.querySelector('b');
      hospitalName = (namaEl ? resepPrintTxt(namaEl) : '') || hospitalName;
      const alamatLines = Array.from(kop.querySelectorAll('.alamat'))
        .map((el) => resepPrintTxt(el))
        .filter(Boolean);
      if (alamatLines.length) {
        subHtml = alamatLines.map(escHtml).join('<br/>');
      } else {
        // Markup lama: nama RS di <b>, alamat/kontak dipisah <br>.
        const tmp = document.createElement('div');
        tmp.innerHTML = kop.innerHTML.replace(/<br\s*\/?>/gi, '\n');
        const lines = (tmp.textContent || '')
          .split('\n')
          .map((l) => l.trim())
          .filter(Boolean)
          .filter((l) => l !== hospitalName);
        if (lines.length) subHtml = lines.map(escHtml).join('<br/>');
      }

      const tmp = document.createElement('div');
      tmp.innerHTML = buildResepPrintHeader({ logoSrc, hospitalName, subHtml });
      headerEl = tmp.firstElementChild;
      if (headerEl) {
        kop.replaceWith(headerEl);
        installResepPrintFormatStyle();
      }
    }

    attachResepQueueNumber(page, resepId);

    // Ekstrak catatan dari halaman detail resep (mirip resepAsliPrint).
    // eslint-disable-next-line no-useless-assignment
    let catatan = '';
    try {
      const detailUrl = '/inventory/resep/detail-v2-refaktor?id=' + encodeURIComponent(resepId);
      const resp = await fetch(detailUrl, {
        credentials: 'include',
        signal: AbortSignal.timeout(8000),
      });
      if (resp.ok) {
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
        catatan = inVal('catatan') || '';

        // Fallback dari API jika field tidak ditemukan di DOM
        if (!catatan) {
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
      }
    } catch {
      /* detail page tidak terjangkau — biarkan fallback */
    }

    // Mark farmasi sesudah header (atau di awal root bila header native tak ada).
    const anchor = headerEl?.nextElementSibling ?? page.firstElementChild;
    const installBadge = (label: string): void => {
      try {
        if (label) installFarmasiMarkPrintBadge(page, label, anchor);
        else removeFarmasiMarkPrintBadge(page);
      } catch {
        /* halaman cetak tanpa badge lebih baik daripada error */
      }
    };
    void markLabelPromise.then(installBadge).catch(() => undefined);
    void startResepPrintMarkLabel(markIds, 8000)
      .then(installBadge)
      .catch(() => undefined);
    window.addEventListener('beforeprint', () => {
      try {
        installBadge(resolveFarmasiMarkLabelForIds(markIds));
      } catch {
        /* abaikan — badge yang sudah ada tetap terpakai */
      }
    });
  }

  // Jalankan segera jika tanda sudah ada; jika belum, polling sebentar.
  const run = apply;
  const t0 = Date.now();
  const iv = window.setInterval(() => {
    if (document.documentElement.getAttribute('data-ext-telaah') === '1') {
      window.clearInterval(iv);
      void run().catch(() => {
        /* jangan ganggu halaman cetak */
      });
    } else if (Date.now() - t0 > 5000) {
      window.clearInterval(iv); // fitur telaah resep tidak aktif -> biarkan halaman default
    }
  }, 200);
});
