import { whenFeatureEnabled } from './shared/featureGate.js';

/**
 * fontInterGlobal — fitur global: siapa pun yang memakai ekstensi ini,
 * jenis font yang tampil menjadi Inter. Hanya properti `font-family`
 * yang diubah (ukuran, berat, tata letak tetap); berlaku di seluruh
 * halaman MORBIS yang dimuat ekstensi, termasuk halaman cetak.
 *
 * Font di-bundle di `assets/fonts/InterVariable.woff2` (di-copy build
 * ke `dist/assets/fonts/`) dan dirujuk lewat @font-face absolut
 * chrome-extension:// — perlu entri web_accessible_resources.
 * Elemen ikon font (FontAwesome/IcoFont/glyphicon/<i>) dikecualikan
 * agar glif ikon tidak rusak.
 *
 * Sekaligus: klik logo aplikasi di header diarahkan ke `/`
 * (halaman utama origin). Dipasang di capture phase agar handler
 * bawaan logo (mis. toggle sidebar) tidak lebih dulu berjalan;
 * ikon logout dikecualikan. Di halaman CETAK/print perilaku ini
 * NONAKTIF — klik logo di halaman cetak dibiarkan apa adanya,
 * tidak pernah mengarahkan pengguna keluar dari halaman cetak.
 *
 * Sekaligus: label sub-navigasi menu (`.leafribbon .asseticon p`
 * yang aslinya font-weight 100 inline) dibuat bold agar lebih
 * jelas dibaca.
 *
 * Batasan yang diketahui (diterima, bukan bug):
 * - iframe & shadow DOM tidak tercakup: content script berjalan
 *   all_frames=false dan style global tidak menembus shadow root.
 * - Pengecualian ikon font mengikuti daftar yang ada; elemen
 *   monospace (code/pre) ikut Inter sesuai permintaan “seluruh halaman”.
 * - Inline style `!important` pada font-family tetap menang (batasan
 *   cascade CSS; rule kita juga !important tetapi inline menang).
 */
whenFeatureEnabled('fontInterGlobal', function () {
  const SID = 'ext-font-inter-global';
  if (!document.getElementById(SID)) {
    // @font-face hanya dipasang bila URL absolut ekstensi tersedia. URL relatif
    // ("assets/fonts/...") akan resolve terhadap origin halaman MORBIS, bukan
    // folder ekstensi, sehingga font gagal dimuat — lebih baik dilewati dan
    // fallback ke font sistem tetap berlaku lewat rule font-family di bawah.
    let fontFace = '';
    try {
      if (typeof chrome !== 'undefined' && chrome.runtime?.getURL) {
        fontFace =
          "@font-face{font-family:'Inter';src:url(\"" +
          chrome.runtime.getURL('assets/fonts/InterVariable.woff2') +
          "\") format('woff2');font-weight:100 900;font-style:normal;font-display:swap;}";
      }
    } catch {
      /* getURL gagal: lewati @font-face, rule font-family tetap dipasang */
    }

    const s = document.createElement('style');
    s.id = SID;
    s.textContent =
      fontFace +
      "*:not(i):not(.fa):not(.fas):not(.far):not(.fab):not(.ms):not([class*='material-symbols']):not([class*='icofont']):not(.glyphicon)" +
      "{font-family:'Inter',system-ui,-apple-system,'Segoe UI',Arial,sans-serif !important;}" +
      '.leafribbon .asseticon p{font-weight:700 !important;}';
    (document.head || document.documentElement).appendChild(s);
  }

  // Klik logo aplikasi di header → halaman utama ("/").
  const ROOT = document.documentElement;
  if (!ROOT.hasAttribute('data-ext-font-logo-bound')) {
    ROOT.setAttribute('data-ext-font-logo-bound', '1');
    document.addEventListener(
      'click',
      (e) => {
        // Halaman cetak/print: jangan pernah arahkan keluar halaman.
        if (isPrintPagePath(window.location.pathname)) return;
        // Modifier/middle click punya makna bawaan browser (tab baru, unduh, dsb.) — jangan di-hijack.
        if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        if (!isAppLogoClick(e.target)) return;
        e.preventDefault();
        window.location.href = logoHomeUrl(window.location.origin);
      },
      true,
    );
  }
});

/**
 * Path halaman cetak/print (termasuk all-cetak): klik logo tidak boleh mengarahkan keluar.
 * Cocok per-segmen, sehingga bentuk tanpa trailing slash (`/all-cetak`,
 * `/foo/print`) juga terdeteksi, tanpa false positive untuk `/printer/...`.
 */
export function isPrintPagePath(pathname: string): boolean {
  const p = pathname.toLowerCase().replace(/[?#].*$/, '');
  return /(^|\/)(print|all-cetak)(\/|$)/.test(p);
}

/** URL halaman utama aplikasi: origin + "/" persis. */
export function logoHomeUrl(origin: string): string {
  return origin.replace(/\/+$/, '') + '/';
}

/** Pathname aset dari `src` (query/hash/URL absolut dinormalisasi), atau null bila tak valid. */
function logoAssetPathname(src: string): string | null {
  if (!src) return null;
  try {
    return new URL(src, window.location.origin).pathname.toLowerCase();
  } catch {
    return null;
  }
}

/**
 * True HANYA bila target klik adalah logo aplikasi di header
 * (img `/logo.svg` alt “Morbis” di dalam kontainer `.logo`, atau
 * tautan yang langsung membungkus img tersebut).
 * Menu besar (`LI.mod-*` di dalam `.mainmodule`) dan ikon logout
 * tidak pernah cocok.
 */
export function isAppLogoClick(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  // Menu besar aplikasi (Transaksi, Informasi, Logistik, dst.) tidak pernah diartikan logo.
  if (target.closest('.mainmodule')) return false;

  const anchor = target.closest('a');
  const img = target.closest('img') || anchor?.querySelector('img') || null;
  if (!img) return false;

  const src = img.getAttribute('src') || '';
  if (/logout/i.test(src)) return false;
  if (anchor && /logout/i.test(anchor.getAttribute('href') || '')) return false;
  // Bandingkan pathname, bukan string mentah: `logo.svg?v=1#x` / URL absolut tetap cocok.
  const pathname = logoAssetPathname(src);
  if (!pathname || !pathname.endsWith('/logo.svg')) return false;
  return img.getAttribute('alt') === 'Morbis' || !!img.closest('.logo');
}
