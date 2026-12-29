// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type HitungFn = (this: unknown, no?: string | number) => void;

describe('billingEditFix — wrapper hitungTotal MAIN world', () => {
  beforeEach(() => {
    document.body.innerHTML =
      '<input id="id_detail_1" type="hidden" value="edit_edit_2035347">' +
      '<input id="id_detail_2" type="hidden" value="2029185">';
    document.documentElement.setAttribute('data-ext-billing-edit-fix', '1');
  });

  afterEach(() => {
    delete (window as unknown as Record<string, unknown>).hitungTotal;
    delete (window as unknown as Record<string, unknown>).__extBillingEditFix;
    document.documentElement.removeAttribute('data-ext-billing-edit-fix');
  });

  it('menormalkan prefix edit_ sebelum fungsi asli lalu hanya menyisakan satu edit_', async () => {
    const original = vi.fn(function (this: unknown, no?: string | number) {
      const el = document.getElementById('id_detail_' + String(no)) as HTMLInputElement | null;
      if (el) el.value = 'edit_' + (el.value || '');
    });
    (window as unknown as Record<string, unknown>).hitungTotal = original;

    vi.resetModules();
    await import('../../src/features/billingEditFix.js');
    await vi.waitFor(
      () => {
        expect((window as unknown as Record<string, unknown>).hitungTotal).not.toBe(original);
      },
      { timeout: 3000, interval: 50 },
    );

    const hitungTotal = (window as unknown as Record<string, unknown>).hitungTotal as HitungFn;
    const el1 = document.getElementById('id_detail_1') as HTMLInputElement;
    const el2 = document.getElementById('id_detail_2') as HTMLInputElement;
    hitungTotal(1);
    expect(el1.value).toBe('edit_2035347');
    expect(original).toHaveBeenCalledTimes(1);

    // Baris existing tanpa prefix tetap menjadi satu edit_.
    hitungTotal(2);
    expect(el2.value).toBe('edit_2029185');

    // Baris baru tanpa #id_detail_<n> tidak error.
    expect(() => hitungTotal(9)).not.toThrow();
  });
});
