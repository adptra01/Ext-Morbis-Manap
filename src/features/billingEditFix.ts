/**
 * FEATURE: Fix Edit Prefix Berulang (Main World)
 * Berjalan di main world (world: "MAIN") agar bisa membungkus fungsi global
 * halaman `hitungTotal`.
 *
 * Root cause: hitungTotal(no) native melakukan
 *   awal = $('#id_detail_' + no).val(); $('#id_detail_' + no).val('edit_' + awal)
 * setiap kali dipanggil (blur frekuensi/diskon, pilih tarif, hapus baris, dll),
 * sehingga baris existing berubah menjadi `edit_edit_edit_<id_detail>`.
 * Wrapper menormalkan prefix `edit_` berulang pada #id_detail_<n> yang SUDAH
 * ada sebelum memanggil fungsi asli. Baris baru (`tambah_baris()`) tidak punya
 * id_detail sehingga tidak disentuh.
 *
 * Diaktifkan/dinonaktifkan via DOM attribute data-ext-billing-edit-fix yang
 * di-set oleh init.js (isolated world) berdasarkan config chrome.storage.
 */
import { stripEditPrefix } from './shared/billingTools.js';

(function () {
  const MAX_WAIT = 100;
  let waited = 0;
  const w = window as unknown as Record<string, unknown>;

  const check = setInterval(function () {
    waited++;
    const enabled = document.documentElement.getAttribute('data-ext-billing-edit-fix');

    if (enabled !== null) {
      clearInterval(check);
      if (enabled !== '1') return;
      patchFunction();
    } else if (waited >= MAX_WAIT) {
      clearInterval(check);
    }
  }, 50);

  function patchFunction(): void {
    const MAX_RETRIES = 50;
    let retries = 0;

    const poll = setInterval(function () {
      retries++;
      if (typeof w.hitungTotal === 'function') {
        clearInterval(poll);
        if (w.__extBillingEditFix) return;
        w.__extBillingEditFix = true;

        const originalFn = w.hitungTotal as (this: unknown, ...args: unknown[]) => unknown;
        // Patch permanen untuk lifecycle halaman ini. Perubahan toggle fitur
        // ditangani chrome.storage.onChanged → window.location.reload.
        w.hitungTotal = function (this: unknown, ...args: unknown[]): unknown {
          const no = args[0];
          if (no !== undefined && no !== null && String(no) !== '') {
            const el = document.getElementById(
              'id_detail_' + String(no),
            ) as HTMLInputElement | null;
            if (el) {
              const cleaned = stripEditPrefix(el.value || '');
              if (cleaned !== el.value) el.value = cleaned;
            }
          }
          return originalFn.apply(this, args);
        };
      } else if (retries >= MAX_RETRIES) {
        clearInterval(poll);
      }
    }, 200);
  }
})();
