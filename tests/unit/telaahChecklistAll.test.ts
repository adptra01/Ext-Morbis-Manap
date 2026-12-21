// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * telaahChecklistAll: regresi untuk tombol "Centang Semua / Batal Centang"
 * dan "Centang Semua Ya" pada popup telaah resep.
 *
 * Script aslinya IIFE tanpa export, jadi tiap test me-reset module registry
 * lalu mengimpor ulang setelah DOM dipasang.
 */
async function loadFeature(): Promise<void> {
  vi.resetModules();
  await import('../../src/features/telaahChecklistAll.js');
}

function modalHtml(): string {
  return `
    <div id="tr-modal">
      <form id="form_telaah">
        <div class="tr-card">
          <button type="button" class="tr-btn tr-btn-check-all" data-check-group="telaah_resep">Centang Semua</button>
          <span data-count-for="telaah_resep">0 / 3</span>
          <input type="checkbox" class="tr-check-input" data-check-group="telaah_resep" name="a" value="1">
          <input type="checkbox" class="tr-check-input" data-check-group="telaah_resep" name="b" value="1">
          <input type="checkbox" class="tr-check-input" data-check-group="telaah_resep" name="c" value="1">
        </div>
        <button type="button" class="tr-btn tr-btn-check-all-konseling" data-check-value="1">Centang Semua Ya</button>
        <button type="button" class="tr-btn tr-btn-check-all-konseling" data-check-value="0">Centang Semua Tidak</button>
        <input type="radio" class="tr-konseling-radio" name="k1" value="1">
        <input type="radio" class="tr-konseling-radio" name="k1" value="0">
        <input type="radio" class="tr-konseling-radio" name="k2" value="1">
        <input type="radio" class="tr-konseling-radio" name="k2" value="0">
      </form>
    </div>`;
}

const boxes = (): HTMLInputElement[] =>
  Array.from(document.querySelectorAll<HTMLInputElement>('input[data-check-group="telaah_resep"]'));

beforeEach(() => {
  document.body.innerHTML = modalHtml();
});

afterEach(() => {
  delete (window as unknown as Record<string, unknown>).__extTelaahChecklistAll;
});

describe('telaahChecklistAll', () => {
  it('tombol Centang Semua mencentang semua item lalu Batal Centang melepasnya', async () => {
    await loadFeature();
    const btn = document.querySelector<HTMLButtonElement>('.tr-btn-check-all')!;
    btn.click();
    expect(boxes().map((b) => b.checked)).toEqual([true, true, true]);
    expect(btn.textContent).toBe('Batal Centang');
    btn.click();
    expect(boxes().map((b) => b.checked)).toEqual([false, false, false]);
    expect(btn.textContent).toBe('Centang Semua');
  });

  it('tombol Centang Semua Ya memilih semua radio bernilai 1', async () => {
    await loadFeature();
    const btn = document.querySelector<HTMLButtonElement>(
      '.tr-btn-check-all-konseling[data-check-value="1"]',
    )!;
    btn.click();
    const radios = Array.from(
      document.querySelectorAll<HTMLInputElement>('input.tr-konseling-radio'),
    );
    expect(radios.filter((r) => r.value === '1').every((r) => r.checked)).toBe(true);
    expect(radios.filter((r) => r.value === '0').every((r) => !r.checked)).toBe(true);
  });

  it('checkbox master tidak berhenti setelah item pertama (snapshot state)', async () => {
    document.body.innerHTML = `
      <form id="f">
        <input type="checkbox" id="pilih-semua" aria-label="Pilih semua">
        <input type="checkbox" name="i1">
        <input type="checkbox" name="i2">
        <input type="checkbox" name="i3">
      </form>`;
    await loadFeature();
    const master = document.getElementById('pilih-semua') as HTMLInputElement;
    master.click(); // toggle ke checked lalu dispatch change
    const items = Array.from(document.querySelectorAll<HTMLInputElement>('#f input[name^="i"]'));
    expect(items.map((b) => b.checked)).toEqual([true, true, true]);
  });
});
