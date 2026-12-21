// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * DOM integration telaahResepPrint (format baru): halaman native server
 * berakar `.page` dengan blok kop `.kop`, judul, metadata `.pasien`, dan
 * tabel-tabel `.kotak`. Fitur hanya mengganti kop menjadi header global
 * resep farmasi — body native harus utuh apa adanya.
 */
function setUrl(url: string): void {
  (window as unknown as { happyDOM: { setURL: (u: string) => void } }).happyDOM.setURL(url);
}

beforeEach(() => {
  document.documentElement.setAttribute('data-ext-telaah', '1');
  document.body.innerHTML =
    '<div class="page">' +
    '<div class="kop">' +
    '<div class="logo"><img src="/assets/images/logo/Kota Jambi.png" alt="Logo RS"></div>' +
    '<div class="kop-teks">' +
    '<div class="nama">RSUD H. ABDUL MANAP</div>' +
    '<div class="alamat">Jl. Sk. Rd. Syahbudin, Mayang Mangurai, Alam Barajo, Kota Jambi</div>' +
    '<div class="alamat">Telp: 0741-5910180, Fax: 0741-5910180</div>' +
    '</div>' +
    '</div>' +
    '<div class="judul">RESEP ASLI</div>' +
    '<div class="pasien"><div class="row"><span>Nama Pasien</span><b>:</b><span>PASIEN UJI</span></div></div>' +
    '<table class="kotak fixed"><tr><td>Telaah Resep</td><td>Y</td><td>T</td></tr></table>' +
    '<table class="kotak fixed"><tr><td>Perubahan Resep</td><td></td></tr></table>' +
    '</div>';
  vi.stubGlobal('fetch', async () => ({ ok: false, status: 404, json: async () => ({}) }));
});

afterEach(() => {
  vi.unstubAllGlobals();
  document.documentElement.removeAttribute('data-ext-telaah');
});

describe('telaahResepPrint — header global di format native baru', () => {
  it('kop native diganti header global, body native utuh', async () => {
    setUrl('http://localhost/inventory/print/telaah-resep-manap-new?id_resep=244453');
    vi.resetModules();
    await import('../../src/features/telaahResepPrint.js');

    await vi.waitFor(
      () => {
        expect(document.querySelector('.page .t-head')).not.toBeNull();
      },
      { timeout: 3000, interval: 50 },
    );

    // Header global terpasang dengan data kop native.
    expect(document.querySelector('.page > .kop')).toBeNull();
    expect(document.querySelector('.t-hname')?.textContent).toBe('RSUD H. ABDUL MANAP');
    expect(document.querySelector('.t-hsub')?.textContent).toContain('Telp: 0741-5910180');
    expect(document.querySelector('.t-logo')?.getAttribute('src')).toContain('Kota Jambi.png');
    expect(document.querySelector('.t-antrian')).not.toBeNull();
    expect(document.querySelector('.page')?.getAttribute('ext-telaah-proc')).toBe('1');

    // Body native tidak di-rebuild: judul, metadata, dan tabel tetap.
    expect(document.querySelector('.judul')?.textContent).toBe('RESEP ASLI');
    expect(document.querySelector('.pasien')?.textContent).toContain('PASIEN UJI');
    expect(document.querySelectorAll('table.kotak')).toHaveLength(2);
    expect(document.querySelector('.t-meds')).toBeNull();
  });

  it('tanpa .kop: halaman native dibiarkan utuh (tidak menambah header)', async () => {
    document.body.innerHTML =
      '<div class="page">' +
      '<div class="judul">RESEP ASLI</div>' +
      '<table class="kotak fixed"><tr><td>Telaah Resep</td><td>Y</td><td>T</td></tr></table>' +
      '</div>';
    setUrl('http://localhost/inventory/print/telaah-resep-manap-new?id_resep=244453');
    vi.resetModules();
    await import('../../src/features/telaahResepPrint.js');

    // Tanpa kop, guard TIDAK dipasang supaya percobaan berikutnya masih bisa
    // memproses halaman bila kop muncul belakangan. Tunggu sebentar agar
    // attempt pertama (async config) selesai.
    await new Promise((r) => setTimeout(r, 500));

    // Kontrak hanya mengganti kop: tanpa kop tidak ada header baru.
    expect(document.querySelector('.page')?.getAttribute('ext-telaah-proc')).toBeNull();
    expect(document.querySelector('.t-head')).toBeNull();
    expect(document.querySelector('.judul')?.textContent).toBe('RESEP ASLI');
    expect(document.querySelectorAll('table.kotak')).toHaveLength(1);
  });
});
