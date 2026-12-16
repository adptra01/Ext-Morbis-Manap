// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * DOM integration fontInterGlobal: style global dipasang sekali dengan
 * @font-face Inter (file bundle) + rule font-family !important yang
 * memaksa menimpa font halaman — ikon font dikecualikan.
 */
beforeEach(() => {
  document.head.innerHTML = '';
  document.documentElement.removeAttribute('data-ext-font-logo-bound');
  document.body.innerHTML =
    '<header><div class="logo"><a href=""><img src="/assets/images/logo.svg" alt="Morbis"></a></div>' +
    '<a href="/?logout=1"><img src="/assets/images/logout.svg" alt=""></a>' +
    '<ul class="mainmodule"><li class="mod-3"><center>' +
    '<img src="/assets/images/menu/logo-transaksi.png" alt=""><p>Transaksi</p>' +
    '</center></li></ul></header>' +
    '<div class="halaman"><p>TEKS UJI</p><i class="fa fa-home"></i></div>';
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('fontInterGlobal — font-family Inter global', () => {
  it('memasang style Inter dengan !important + @font-face bundle', async () => {
    vi.resetModules();
    await import('../../src/features/fontInterGlobal.js');

    await vi.waitFor(
      () => {
        expect(document.getElementById('ext-font-inter-global')).not.toBeNull();
      },
      { timeout: 3000, interval: 50 },
    );

    const css = document.getElementById('ext-font-inter-global')?.textContent ?? '';
    expect(css).toContain('@font-face');
    expect(css).toContain('InterVariable.woff2');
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

  it('klik logo header dicegah (diarahkan ke /), ikon logout tidak', async () => {
    vi.resetModules();
    const mod = await import('../../src/features/fontInterGlobal.js');
    expect(mod.logoHomeUrl('http://103.147.236.140')).toBe('http://103.147.236.140/');
    expect(mod.logoHomeUrl('http://x/')).toBe('http://x/');

    await vi.waitFor(
      () => {
        expect(document.getElementById('ext-font-inter-global')).not.toBeNull();
      },
      { timeout: 3000, interval: 50 },
    );

    const logoImg = document.querySelector('.logo img');
    expect(logoImg).not.toBeNull();
    const evLogo = new MouseEvent('click', { bubbles: true, cancelable: true });
    logoImg!.dispatchEvent(evLogo);
    expect(evLogo.defaultPrevented).toBe(true);

    const logoutImg = document.querySelector('img[src*="logout"]');
    expect(logoutImg).not.toBeNull();
    const evLogout = new MouseEvent('click', { bubbles: true, cancelable: true });
    logoutImg!.dispatchEvent(evLogout);
    expect(evLogout.defaultPrevented).toBe(false);

    // Menu besar (Transaksi dst. di .mainmodule) tidak pernah diarahkan ke /.
    const menuImg = document.querySelector('.mainmodule img');
    expect(menuImg).not.toBeNull();
    const evMenuImg = new MouseEvent('click', { bubbles: true, cancelable: true });
    menuImg!.dispatchEvent(evMenuImg);
    expect(evMenuImg.defaultPrevented).toBe(false);
    const menuLabel = document.querySelector('.mainmodule p');
    const evMenuLabel = new MouseEvent('click', { bubbles: true, cancelable: true });
    menuLabel!.dispatchEvent(evMenuLabel);
    expect(evMenuLabel.defaultPrevented).toBe(false);
  });

  it('di halaman cetak/print klik logo TIDAK diarahkan ke /', async () => {
    const mod = await import('../../src/features/fontInterGlobal.js');
    expect(mod.isPrintPagePath('/inventory/print/cetak-resep-asli')).toBe(true);
    expect(mod.isPrintPagePath('/inventory/print/telaah-resep-manap-new')).toBe(true);
    expect(mod.isPrintPagePath('/inventory/print/cetak-resep')).toBe(true);
    expect(mod.isPrintPagePath('/all-cetak/resep/cetak-copy-resep')).toBe(true);
    expect(mod.isPrintPagePath('/inventory/resep/penerimaan/detail')).toBe(false);

    (window as unknown as { happyDOM: { setURL: (u: string) => void } }).happyDOM.setURL(
      'http://localhost/inventory/print/cetak-resep-asli?id=244453',
    );
    const logoImg = document.querySelector('.logo img');
    expect(logoImg).not.toBeNull();
    const ev = new MouseEvent('click', { bubbles: true, cancelable: true });
    logoImg!.dispatchEvent(ev);
    expect(ev.defaultPrevented).toBe(false);
  });
});
