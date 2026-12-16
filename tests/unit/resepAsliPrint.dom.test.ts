// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setMark } from '../../src/features/shared/markStorage.js';

/**
 * DOM integration resepAsliPrint: halaman cetak resep asli native berakar
 * `.halaman` dengan tabel metadata, tabel obat `resep-item`, dan tabel admin
 * `resep-item` kedua. Fitur me-rebuild isi halaman memakai format global
 * (header + daftar obat + antrian + mark farmasi) dan tetap mempertahankan
 * CSS body self-contained miliknya.
 */
const RESEP = '244453';

function setUrl(url: string): void {
  (window as unknown as { happyDOM: { setURL: (u: string) => void } }).happyDOM.setURL(url);
}

function styleIds(): string[] {
  return Array.from(document.head.querySelectorAll('style')).map((s) => s.id);
}

beforeEach(() => {
  vi.resetModules();
  window.localStorage.clear();
  document.querySelectorAll('style').forEach((s) => s.remove());
  setUrl('http://localhost/inventory/print/cetak-resep-asli?id=' + RESEP);
  document.body.innerHTML =
    '<div class="halaman">' +
    '<table class="meta">' +
    '<tr><td>Nama Pasien</td><td>: PASIEN UJI</td></tr>' +
    '<tr><td>Ruangan</td><td>: RAWAT INAP</td></tr>' +
    '</table>' +
    '<table class="resep-item"><tbody>' +
    '<tr><td>R/1</td><td>Amlodipin Tablet 10 mg</td><td>10</td><td></td></tr>' +
    '<tr><td></td><td>1x1 pagi</td><td></td><td></td></tr>' +
    '</tbody></table>' +
    '<table class="resep-item"><tbody>' +
    '<tr><td>Hitung</td><td>Timbang</td><td>Kemas</td></tr>' +
    '</tbody></table>' +
    '</div>';
  vi.stubGlobal('fetch', async () => ({ ok: false, status: 404, json: async () => ({}) }));
  // Mark lokal: badge harus muncul sebelum .t-main.
  setMark('farmasi-prb', RESEP, window.localStorage, Date.now(), false);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('resepAsliPrint DOM — format global resep asli', () => {
  it('header, obat, antrian, badge mark, dan style global terpasang', async () => {
    await import('../../src/features/resepAsliPrint.js');
    await vi.waitFor(
      () => {
        expect(document.querySelector('.halaman header.t-head')).not.toBeNull();
      },
      { timeout: 3000, interval: 50 },
    );

    const page = document.querySelector('.halaman') as HTMLElement;

    // Header global + placeholder antrian (fetch antrian gagal → tetap '-').
    expect(page.querySelector('header.t-head')).not.toBeNull();
    expect(page.querySelector('.t-hname')?.textContent).toBe('RSUD H. ABDUL MANAP');
    expect(page.querySelector('.t-antrian')?.textContent?.trim()).toBe('-');

    // Markup obat format global.
    expect(page.querySelector('.t-meds .med')).not.toBeNull();
    expect(page.querySelector('.med-line')?.textContent).toContain('Amlodipin Tablet 10 mg');
    expect(page.querySelector('.med-aturan')?.textContent).toBe('1x1 pagi');

    // Style global ter-inject bersama style body self-contained.
    expect(document.getElementById('ext-resep-print-format-style')).not.toBeNull();
    expect(document.getElementById('ext-resepAsli-style')).not.toBeNull();

    // Badge mark farmasi tepat sebelum body utama (sesudah header).
    const badge = page.querySelector('.ext-farmasi-mark');
    const main = page.querySelector('.t-main');
    expect(badge).not.toBeNull();
    expect(badge?.parentElement).toBe(page);
    expect(badge?.nextElementSibling).toBe(main);
    expect(badge?.textContent).toBe('PRB');
  });

  it('style global di-inject setelah style body: .t-antrian tidak tertimpa .halaman *', async () => {
    await import('../../src/features/resepAsliPrint.js');
    await vi.waitFor(
      () => {
        expect(document.getElementById('ext-resep-print-format-style')).not.toBeNull();
      },
      { timeout: 3000, interval: 50 },
    );

    const ids = styleIds();
    const bodyIdx = ids.indexOf('ext-resepAsli-style');
    const globalIdx = ids.indexOf('ext-resep-print-format-style');
    expect(bodyIdx).toBeGreaterThanOrEqual(0);
    expect(globalIdx).toBeGreaterThanOrEqual(0);
    // Specificity `.halaman *` dan `.t-antrian` sama → yang belakangan menang.
    expect(bodyIdx).toBeLessThan(globalIdx);

    const globalCss = document.getElementById('ext-resep-print-format-style')?.textContent ?? '';
    const bodyCss = document.getElementById('ext-resepAsli-style')?.textContent ?? '';
    expect(bodyCss).toContain('.halaman *{box-sizing:border-box;font-size:11px!important}');
    // Base ber-prefix root cetak → specificity di atas `.halaman *`.
    expect(globalCss).toContain('.halaman .t-antrian');
    expect(globalCss).toContain('.page .t-antrian');
    expect(globalCss).toContain('font-size:36px!important');
  });

  it('computed: .t-antrian 36px (compact 30px, ultra 26px) walau body .halaman * 11px !important', async () => {
    // Style body self-contained, pola yang sama dengan resepAsliPrint/farmasiMarks.
    document.head.appendChild(
      Object.assign(document.createElement('style'), {
        id: 'test-body-style',
        textContent: '.halaman *{box-sizing:border-box;font-size:11px!important}',
      }),
    );
    const { installResepPrintFormatStyle } =
      await import('../../src/features/shared/resepPrintFormat.js');
    installResepPrintFormatStyle();

    // Render segar per density: happy-dom menyimpan hasil match selector lama
    // per elemen, jadi class ditukar dengan membuat elemen baru (bukan toggling).
    const renderAntrian = (density = ''): HTMLElement => {
      document.body.innerHTML =
        '<div class="halaman ' +
        density +
        '">' +
        '<header class="t-head">' +
        '<div class="t-bhead"><h1 class="t-hname">RSUD UJI</h1><div class="t-hsub">Alamat</div></div>' +
        '<div class="t-antrian">T-1</div>' +
        '</header>' +
        '<main class="t-main"><div class="t-meds"><div class="med">' +
        '<div class="med-line"><span class="med-name">Obat</span>, Jml: 1</div>' +
        '<div class="med-aturan">1x1</div>' +
        '</div></div></main>' +
        '</div>';
      return document.querySelector('.t-antrian') as HTMLElement;
    };

    // Base menang atas `.halaman *` karena specificity (0,2,0) > (0,1,0).
    expect(getComputedStyle(renderAntrian()).fontSize).toBe('36px');
    // Density tetap menang atas base.
    expect(getComputedStyle(renderAntrian('compact')).fontSize).toBe('30px');
    expect(getComputedStyle(renderAntrian('ultra')).fontSize).toBe('26px');
  });
});
