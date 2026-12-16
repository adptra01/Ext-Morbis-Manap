// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';

const SID = 'ext-font-inter-global';
const FONT_PATH = 'assets/fonts/InterVariable.woff2';

let addListenerSpy: MockInstance;

function setURL(url: string): void {
  (window as unknown as { happyDOM: { setURL: (u: string) => void } }).happyDOM.setURL(url);
}

async function waitForStyle(): Promise<void> {
  await vi.waitFor(
    () => {
      expect(document.getElementById(SID)).not.toBeNull();
    },
    { timeout: 3000, interval: 50 },
  );
}

function styleCss(): string {
  return document.getElementById(SID)?.textContent ?? '';
}

function click(target: Element, init: MouseEventInit = {}): MouseEvent {
  const ev = new MouseEvent('click', { bubbles: true, cancelable: true, ...init });
  target.dispatchEvent(ev);
  return ev;
}

/**
 * DOM integration fontInterGlobal: style global dipasang sekali dengan
 * @font-face Inter (file bundle) + rule font-family !important yang
 * memaksa menimpa font halaman — ikon font dikecualikan.
 */
beforeEach(() => {
  document.head.innerHTML = '';
  document.documentElement.removeAttribute('data-ext-font-logo-bound');
  document.body.innerHTML =
    '<header>' +
    '<div class="logo"><a id="logo-anchor" href=""><img id="logo-img" src="/assets/images/logo.svg" alt="Morbis"></a></div>' +
    '<a id="logo-wrapped-anchor" href=""><img id="logo-wrapped-img" src="/assets/images/logo.svg" alt="Morbis"></a>' +
    '<a id="logo-query-anchor" href=""><img id="logo-query-img" src="/assets/images/logo.svg?v=1#top" alt="Morbis"></a>' +
    '<a id="logout-anchor" href="/?logout=1"><img id="logout-img" src="/assets/images/logout.svg" alt=""></a>' +
    '<ul class="mainmodule"><li class="mod-3"><center>' +
    '<img id="menu-img" src="/assets/images/menu/logo-transaksi.png" alt=""><p>Transaksi</p>' +
    '</center></li></ul></header>' +
    '<div class="halaman"><p>TEKS UJI</p><i class="fa fa-home"></i></div>';
  setURL('http://localhost/inventory/resep/penerimaan/detail');

  // Tangkap listener click yang dipasang modul agar tidak menumpuk antar test.
  addListenerSpy = vi.spyOn(EventTarget.prototype, 'addEventListener');
});

afterEach(() => {
  for (const [type, listener, options] of addListenerSpy.mock.calls) {
    if (type === 'click' && listener) {
      EventTarget.prototype.removeEventListener.call(document, type, listener, options);
    }
  }
  addListenerSpy.mockRestore();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('fontInterGlobal — font-family Inter global', () => {
  it('memasang style Inter dengan !important + @font-face bundle absolut', async () => {
    vi.stubGlobal('chrome', {
      runtime: {
        getURL: (path: string) => `chrome-extension://test-extension-id/${path}`,
      },
    });
    vi.resetModules();
    await import('../../src/features/fontInterGlobal.js');
    await waitForStyle();

    const css = styleCss();
    expect(css).toContain('@font-face');
    expect(css).toContain(`url("chrome-extension://test-extension-id/${FONT_PATH}")`);
    expect(css).toContain("font-family:'Inter'");
    expect(css).toContain('!important');
    // Ikon font dikecualikan agar glif tidak rusak.
    expect(css).toContain(':not(i)');
    expect(css).toContain('icofont');
    // Hanya satu style terpasang (idempoten per id).
    expect(document.querySelectorAll('#ext-font-inter-global')).toHaveLength(1);
    // Label sub-navigasi dipaksa bold menimpa font-weight inline 100.
    expect(css).toContain('.leafribbon .asseticon p{font-weight:700 !important;}');
  });

  it('tanpa chrome.runtime.getURL: tidak ada @font-face relatif, rule font-family tetap', async () => {
    vi.resetModules();
    await import('../../src/features/fontInterGlobal.js');
    await waitForStyle();

    const css = styleCss();
    // URL relatif akan resolve ke origin halaman (bukan folder ekstensi) → jangan dipasang.
    expect(css).not.toContain('@font-face');
    expect(css).not.toContain('url(');
    expect(css).toContain(
      "font-family:'Inter',system-ui,-apple-system,'Segoe UI',Arial,sans-serif !important;",
    );
    expect(css).toContain('.leafribbon .asseticon p{font-weight:700 !important;}');
  });

  it('klik logo header dicegah (diarahkan ke /), ikon logout/menu besar tidak', async () => {
    vi.resetModules();
    const mod = await import('../../src/features/fontInterGlobal.js');
    expect(mod.logoHomeUrl('http://103.147.236.140')).toBe('http://103.147.236.140/');
    expect(mod.logoHomeUrl('http://x/')).toBe('http://x/');
    await waitForStyle();

    // img logo di dalam .logo.
    expect(click(document.getElementById('logo-img')!).defaultPrevented).toBe(true);
    // Anchor yang membungkus logo (target anchor, bukan img).
    expect(click(document.getElementById('logo-anchor')!).defaultPrevented).toBe(true);
    expect(click(document.getElementById('logo-wrapped-anchor')!).defaultPrevented).toBe(true);
    // src berquery/hash tetap dikenali sebagai logo.
    expect(click(document.getElementById('logo-query-img')!).defaultPrevented).toBe(true);
    expect(click(document.getElementById('logo-query-anchor')!).defaultPrevented).toBe(true);

    // Ikon/anchor logout dikecualikan.
    expect(click(document.getElementById('logout-img')!).defaultPrevented).toBe(false);
    expect(click(document.getElementById('logout-anchor')!).defaultPrevented).toBe(false);

    // Menu besar (Transaksi dst. di .mainmodule) tidak pernah diarahkan ke /.
    expect(click(document.getElementById('menu-img')!).defaultPrevented).toBe(false);
    expect(click(document.querySelector('.mainmodule p')!).defaultPrevented).toBe(false);
  });

  it('klik logo dengan modifier/middle click tidak di-hijack', async () => {
    vi.resetModules();
    await import('../../src/features/fontInterGlobal.js');
    await waitForStyle();

    const logoImg = document.getElementById('logo-img')!;
    const modifierClicks: MouseEventInit[] = [
      { ctrlKey: true },
      { metaKey: true },
      { shiftKey: true },
      { altKey: true },
      { button: 1 },
    ];
    for (const init of modifierClicks) {
      expect(click(logoImg, init).defaultPrevented, JSON.stringify(init)).toBe(false);
    }
  });

  it('di halaman cetak/print: style tetap ada dan klik logo TIDAK diarahkan ke /', async () => {
    setURL('http://localhost/inventory/print/cetak-resep-asli?id=244453');
    vi.resetModules();
    const mod = await import('../../src/features/fontInterGlobal.js');
    await waitForStyle();

    expect(mod.isPrintPagePath('/inventory/print/cetak-resep-asli')).toBe(true);
    expect(mod.isPrintPagePath('/inventory/print/telaah-resep-manap-new')).toBe(true);
    expect(mod.isPrintPagePath('/all-cetak/resep/cetak-copy-resep')).toBe(true);
    // Bentuk tanpa trailing slash juga terdeteksi.
    expect(mod.isPrintPagePath('/all-cetak')).toBe(true);
    expect(mod.isPrintPagePath('/foo/print')).toBe(true);
    // Bukan segmen "print" → bukan halaman cetak.
    expect(mod.isPrintPagePath('/printer/antrian')).toBe(false);
    expect(mod.isPrintPagePath('/inventory/resep/penerimaan/detail')).toBe(false);

    // Style tetap terpasang di halaman cetak.
    expect(document.getElementById(SID)).not.toBeNull();
    expect(click(document.getElementById('logo-img')!).defaultPrevented).toBe(false);
  });
});
