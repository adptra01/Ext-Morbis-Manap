/**
 * Guard regresi kartu bridge di mesin antrian (src/features/antrianTools.ts).
 *
 * antrianTools jalan di world:MAIN dan autostart saat di-import, sehingga logika
 * DOM-nya tidak mudah diuji tanpa DOM berat. Yang dipaku di sini adalah invarian
 * keamanan yang paling mudah rusak saat edit kecil:
 * - base Reports dibaca lewat allowlist (farmasiAppBase/isAllowedFarmasiBase),
 *   bukan override localStorage mentah;
 * - kartu bridge TIDAK punya onclick / hidden input, agar selector
 *   '[onclick^="antrian("]' dan scraper kartu existing tidak ever menangkapnya;
 * - klik bridge hanya membuka URL allowlisted di tab baru.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const src = readFileSync('src/features/antrianTools.ts', 'utf8');

function sliceBetween(start: string, end: string): string {
  const i = src.indexOf(start);
  expect(i, `marker awal tidak ditemukan: ${start}`).toBeGreaterThan(-1);
  const j = src.indexOf(end, i + start.length);
  expect(j, `marker akhir tidak ditemukan: ${end}`).toBeGreaterThan(i);
  return src.slice(i, j);
}

describe('antrianTools — bridge mesin antrian', () => {
  it('base Reports tervalidasi allowlist, bukan localStorage mentah', () => {
    expect(src).toContain(
      "import { farmasiAppBase, isAllowedFarmasiBase } from './shared/farmasiBase.js'",
    );
    expect(src).not.toContain("localStorage.getItem('ext-farmasi-app-base')");

    const baseHelper = sliceBetween('function reportAppBase()', 'function rsTtsUrl');
    expect(baseHelper).toContain('farmasiAppBase()');
    expect(baseHelper).toContain('http://dev.rsudkotajambi.id/rs');

    const bridgeUrl = sliceBetween('const reportBase = reportAppBase();', 'const bridgeCard =');
    expect(bridgeUrl).toContain('/kiosk/mesin-antrian?from=');
    expect(bridgeUrl).toContain('encodeURIComponent(mesinUrl)');
  });

  it('kartu bridge tidak punya onclick maupun hidden input kartu antrian', () => {
    const card = sliceBetween('const bridgeCard =', "const ui = document.createElement('div');");
    expect(card).toContain('ext-m-card-bridge');
    expect(card).toContain('data-bridge-url=');
    expect(card).not.toContain('onclick');
    expect(card).not.toContain('<input');
    expect(card).not.toMatch(/id="(nomor|poli|polinama|max|penjamin|kode|nomortampil)-/);

    // Daftar polis & hook cetak tetap memakai selector kartu native.
    expect(src).toContain('[onclick^="antrian("]');
  });

  it('klik bridge hanya window.open ke URL allowlisted', () => {
    const handler = sliceBetween(
      "ui.querySelectorAll<HTMLButtonElement>('.ext-m-card-bridge[data-bridge-url]')",
      "injectCSS('ext-mesin-ui-css'",
    );
    expect(handler).toContain('isAllowedFarmasiBase(url)');
    expect(handler).toContain("window.open(url, '_blank', 'noopener')");
    expect(handler).not.toContain('antrian(');
    expect(handler).not.toContain('cetakStrukAntrian');
  });
});
