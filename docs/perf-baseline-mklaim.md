# Baseline performa fitur M-Klaim & Antrol Watch (Tahap 0)

Dicatat sebelum optimasi Tingkat 1 (2026-12-14), dari pembacaan kode.
Gejala lapangan: dialog Chrome "Halaman Tidak Merespons" di PC Axioo
ruangan casemix saat jaringan lambat.

## Inventaris beban saat ini (per tab M-Klaim terbuka)

| Fitur                         | Observer                                                                             | Interval scan                        | Guard tab hidden                 | Fetch jaringan                                                                            |
| ----------------------------- | ------------------------------------------------------------------------------------ | ------------------------------------ | -------------------------------- | ----------------------------------------------------------------------------------------- |
| mKlaimMarks (≤7 runtime mark) | `document.body` subtree, callback `setTimeout` 100ms **per mutasi** (tidak coalesce) | **1.500 ms** (scan + refreshCentral) | scanList: ya; refreshCentral: ya | `fetchMarkBatch` — signature-gated + TTL, bagus                                           |
| mKlaimTelaah                  | — (interval)                                                                         | 3.000 ms                             | ya                               | refreshTelaahCentral tiap tick                                                            |
| mKlaimPartial                 | — (interval)                                                                         | 3.000 ms                             | ya                               | refreshPartialCentral tiap tick                                                           |
| mKlaimPreOp                   | `document.body` subtree, debounce terpisah                                           | **1.500 ms**                         | **tidak** (interval)             | refreshCentral tiap tick                                                                  |
| openDetail                    | body subtree, coalesce 200ms (sudah baik)                                            | 2.000 ms                             | **tidak** (interval)             | —                                                                                         |
| antrolKirimWatch              | —                                                                                    | `setInterval` 5.000 ms               | tidak                            | pollOnce dengan in-flight guard (`polling`), tanpa backoff                                |
| fetchWatchdog                 | —                                                                                    | —                                    | —                                | timeout 15s **abort sungguhan** (AbortController + signal digabung) — terverifikasi benar |

## Mekanisme dugaan utama (untuk diverifikasi saat eksekusi)

1. Scan Marks menulis badge ke baris tabel → mutasi di subtree yang
   diobservasi → observer menjadwalkan scan lagi → berantai selama
   MORBIS merender ulang tabelnya (DataTables redraw).
2. Beberapa scanner interval + observer jalan bersamaan di main thread
   yang sama dengan halaman MORBIS.
3. Jaringan lambat: fetch menggantung sampai watchdog 15s; interval
   tetap jalan sehingga kerja scan menumpuk di atas halaman yang
   lambat dirender.

## Protokol ukur lapangan (setelah perbaikan, di PC ruangan)

1. Buka M-Klaim, tunggu 60 detik idle. Catat di Chrome Task Manager
   (Shift+Esc): CPU extension vs tab.
2. Performance panel: rekam 30 detik halaman dipakai normal —
   target: tidak ada long task > 200ms dari content script.
3. Network panel: hitung request/menit dari ekstensi (harus turun
   dari baseline teoritis: Marks ≤ 20 scan/menit/runtime efektif,
   Antrol 12/menit/tab saat sehat, melambat dengan backoff saat gagal).
4. Fungsional: mark/telaah/partial/preop tetap muncul pada mutasi
   baris lama (bukan hanya baris baru), tab ditinggal 60 detik lalu
   dibuka kembali tetap sinkron.

## Sesudah Tingkat 1 revisi (2026-12-14)

Audit aktivasi rute (manifest + `init.ts`):

- Manifest `content_scripts` sudah ter-scope per rute; gating per fitur
  juga ada di `init.ts` (`matchPage(module.match)` → skip bila URL tidak
  cocok). Pengecualian yang ditemukan dan diperbaiki: `antrolKirimWatch`
  sebelumnya di-inject ke **semua halaman** (`/*`) dan polling-nya jalan
  di halaman M-Klaim juga. Kini matches-nya hanya halaman detail farmasi
  (`penjualan-resep-edit/detail`, `resep/penerimaan/detail`) dan
  `pageAllowsWatch()` menegakkan hal yang sama di kode.
- `fetchWatchdog` terverifikasi benar: timeout sungguhan via
  `AbortController` (bukan `Promise.race`), timer selalu dibersihkan;
  satu celah kecil diperbaiki — signal dari objek `Request` kini ikut
  digabung/di-forward.

Perubahan beban kerja:

| Fitur                | Sebelum                                                                                                              | Sesudah                                                                                                                                                  |
| -------------------- | -------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| mKlaimMarks          | observer per mutasi (timeout baru tiap mutasi) + interval 1,5s; scan menulis badge → observer memicu dirinya sendiri | observer di-disconnect selama scan (anti self-trigger) + coalesce satu timeout; fallback 3s; refresh server tetap signature-gated terpisah dari scan DOM |
| mKlaimPreOp          | interval 1,5s tanpa guard hidden                                                                                     | interval 3s + berhenti total saat tab hidden                                                                                                             |
| openDetail           | interval 2s tanpa guard hidden                                                                                       | berhenti saat tab hidden                                                                                                                                 |
| antrolKirimWatch     | `setInterval` 5s di semua halaman                                                                                    | hanya halaman farmasi; chained timeout pasca-respons + in-flight guard + backoff eksponensial+jitter (maks 60s), pause saat hidden                       |
| mKlaimTelaah/Partial | 3s + guard hidden                                                                                                    | tidak diubah (sudah sesuai)                                                                                                                              |

Catatan jujur: pengukuran runtime (long task/CPU) di PC ruangan belum
dilakukan dari lingkungan dev — verifikasi lapangan memakai protokol
butir 1–4 di atas pada PC yang sebelumnya memunculkan dialog
"Halaman Tidak Merespons", termasuk uji A/B ekstensi nonaktif.
