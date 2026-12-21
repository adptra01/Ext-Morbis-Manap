# Mark Farmasi (Resep) (7 Mark)

## Gambaran Fitur dan Tujuan

Fitur Mark Farmasi menempelkan **satu** penanda pada resep di halaman detail/edit resep MORBIS: **PRB**, **Iter 1x**, **Iter 2x**, **Umum**, **Pre-Op**, **Post Op**, atau **TEST** — eksklusif, klik opsi aktif = batal. Penanda tampil sebagai tombol dropdown "Tandai Farmasi" + badge merah di kiri nomor antrian, ikut tercetak di dokumen resep, dan tersinkron ke server pusat lintas-PC. Tujuh slug berbagi satu engine (`src/features/farmasiMarks.ts`), satu storage lokal generik (`markStorage`), dan satu antrean tulis tahan-offline (`markOutbox`).

## Masalah yang Diselesaikan untuk Pengguna

- Petugas farmasi perlu menandai resep PRB / Iter 1x / Iter 2x / Umum / Pre-Op / Post Op / TEST sekali klik, tanpa membuka halaman lain atau mencatat manual.
- Tanda harus langsung terlihat di layar (badge di kiri nomor antrian) dan tetap sampai ke pusat walau jaringan putus, tab ditutup, atau PC dimatikan sebelum server menjawab.
- Mark yang dibatalkan di PC lain harus hilang di PC ini, tanpa menghidupkan lagi tanda yang baru saja dibatalkan secara lokal.
- Dokumen cetak (resep asli, telaah resep, copy resep) harus menampilkan mark yang sama agar petugas tidak salah baca di kertas.

## Daftar 7 Mark

| #   | Slug             | Label   | Badge   | Endpoint toggle server                         |
| --- | ---------------- | ------- | ------- | ---------------------------------------------- |
| 1   | `farmasi-prb`    | PRB     | PRB     | `POST /api/farmasi/mark/farmasi-prb/toggle`    |
| 2   | `farmasi-iter1`  | Iter 1x | ITER 1X | `POST /api/farmasi/mark/farmasi-iter1/toggle`  |
| 3   | `farmasi-iter2`  | Iter 2x | ITER 2X | `POST /api/farmasi/mark/farmasi-iter2/toggle`  |
| 4   | `farmasi-umum`   | Umum    | UMUM    | `POST /api/farmasi/mark/farmasi-umum/toggle`   |
| 5   | `farmasi-preop`  | Pre-Op  | PRE-OP  | `POST /api/farmasi/mark/farmasi-preop/toggle`  |
| 6   | `farmasi-postop` | Post Op | POST OP | `POST /api/farmasi/mark/farmasi-postop/toggle` |
| 7   | `farmasi-test`   | Test    | TEST    | `POST /api/farmasi/mark/farmasi-test/toggle`   |

- Slug dan label adalah rumah tunggal `FARMASI_MARK_SLUGS` / `FARMASI_MARK_LABELS` di `src/features/shared/farmasiMarkApi.ts`; `farmasiMarks.ts` dan `farmasiPrintMark.ts` meng-import-nya (tidak mendefinisikan ulang).
- Urutan slug = urutan prioritas bila data basi memuat lebih dari satu mark: `farmasi-prb` > `farmasi-iter1` > `farmasi-iter2` > `farmasi-umum` > `farmasi-preop` > `farmasi-postop` > `farmasi-test` (`FARMASI_SLUGS`, `activeSlugFromPresence`).
- Endpoint list/export mengikuti pola yang sama: `GET /api/farmasi/mark/{slug}/list?ids=...` dan `GET /api/farmasi/mark/{slug}/export?tanggalAwal=...&tanggalAkhir=...` (`farmasiMarkPath`).

## Detail Implementasi Teknis

**Teknologi Utama:**

- Engine fitur: `src/features/farmasiMarks.ts` (mount dropdown, state per resep, refresh pusat, badge, drop cetak).
- Kontrak API & konstanta bersama: `src/features/shared/farmasiMarkApi.ts` (slug/label, path, `fetchFarmasiMarkBatch`, `fetchFarmasiMarkMapForIds`, `farmasiMarkToggleRequest`).
- Penyimpanan lokal mark (tampilan halaman MORBIS): `src/features/shared/markStorage.ts` (`localStorage` halaman, key `morbis_mark_{slug}_markers` + tombstone unmark `morbis_mark_{slug}_unmarks`) — dibagi dengan mark M-KLAIM.
- Antrean sinkron tahan-offline (extension-owned, lintas origin): `src/features/shared/markOutbox.ts` + pengirim SW `src/features/shared/markOutboxFlush.ts` (memilih endpoint dari slug: `farmasi-*` → `/api/farmasi/mark/*`, sisanya casemix).
- Tombol sinkron manual: `src/features/penerimaanExport.ts` (halaman penerimaan MORBIS) dan `src/features/farmasiMarkSyncPage.ts` (halaman rekap reports `/rs/penerimaan-resep-antrian`).
- Label cetak: `src/features/shared/farmasiPrintMark.ts` (`resolveFarmasiMarkLabel`, `resolveFarmasiMarkLabelForPrint`, `installFarmasiMarkPrintBadge`, `farmasiMarkPrintHtml`).

**Mode penyimpanan (farmasi, lokal-saja):**

- Klik mark **tidak** langsung mengirim ke server. Mark disimpan ke localStorage halaman + masuk antrean `chrome.storage.local` (outbox) dengan status **Belum disinkronkan**.
- Pengiriman ke server hanya saat user menekan **Sinkron Mark Farmasi** (manual, bertahap dengan progress) atau lewat sinkron latar belakang bertahap (alarm SW, batch kecil) untuk mark lama yang belum tersinkron.
- Auto-flush saat klik/online **dinonaktifkan untuk farmasi**; mark non-farmasi (M-KLAIM) tetap memakai alur auto-flush seperti sebelumnya.

## Panduan Penggunaan Langkah demi Langkah

1. Buka halaman detail/edit resep (`/inventory/resep/penerimaan/detail` atau `/inventory/penjualan-resep-edit/detail`) dengan role **apotek** atau **admin**.
2. Di section **Antrian Farmasi** (atau fieldset "Mark Farmasi" buatan ekstensi bila section itu tidak ada) klik tombol **"Tandai Farmasi ▾"**.
3. Popover berisi 7 opsi: **PRB**, **Iter 1x**, **Iter 2x**, **Umum**, **Pre-Op**, **Post Op**, **TEST**. Pilih satu → tombol berubah menjadi label pilihan dan badge merah muncul sebagai anak pertama bar nomor antrian.
4. Klik opsi yang sedang aktif (atau buka dropdown lalu klik lagi) untuk **membatalkan** mark.
5. Mark yang belum disinkronkan menampilkan cincin berputar (`data-ext-farmasi-outbox="pending"`, `aria-busy="true"`) dan status **Belum disinkronkan**. Klik tombol **Sinkron Mark Farmasi** (sebelah tombol Export resep sudah diterima di `/inventory/resep/penerimaan`, atau tombol sinkron di `/rs/penerimaan-resep-antrian`) untuk mengirim bertahap ke server. Cincin hilang setelah server meng-ACK (sudah sinkron). Gagal = merah putus-putus, coba sinkron ulang.

## Analisis Kode

### Fungsi Utama (`farmasiMarks.ts`)

**`start()` / `mount(allowOwn)`**

- Memasang listener global (klik luar & Escape menutup popover, resize menghitung ulang posisi) dan `MutationObserver` untuk memulihkan badge setelah bar antrian di-render ulang via `innerHTML` (paint idempotent, di-debounce 120 ms).
- Host diutamakan `#ext-antrian-fieldset` (dibuat `penjualanResepAntrian`/`farmasiAntrolShift`, bisa muncul belakangan); 6 tick pertama (~3 detik) hanya menempel ke section antrian, setelah itu membuat fieldset sendiri (`ownHost()`) di `td` berisi `fieldset#perhatian` → `form` → panel → fixed di body.
- Halaman copy resep (`/all-cetak/resep/cetak-copy-resep`) adalah cabang khusus: hanya menyisipkan badge cetak, tanpa dropdown/observer (`runCopyPrint()`). Badge lokal dipasang sinkron, lalu diperbarui dari pusat (multi-id, timeout 3 dtk) dan ditegaskan lagi saat `beforeprint`; badge cermin yang sudah tidak ada di pusat dilepas.

**`resolveResepId()`**

- Kunci data = **ID_RESEP**: `#id_resep` → `input[name="nomor_resep"]` → `input[name="id_resep"]` → query `?id=` (`pickResepId`). Tanpa ID, klik menampilkan pesan `RESEP_ID_NOT_FOUND_MESSAGE` (tidak diam).

**`choose(clicked)`**

- Hitung kehadiran efektif (lokal + pusat + tombstone, `resolveMark`), tentukan status berikutnya (`toggleExclusivePresence` → `nextActiveSlug`).
- **Lokal dulu (sinkron):** `setMark` untuk yang dipilih + `clearUnmark`; `removeMark` untuk slug lain yang sebelumnya aktif. Lalu `paintAll()` dan `closePopover()`.
- **Antrekan lokal (tanpa kirim langsung):** `enqueue(slug, resepId, marked, payload)` menyimpan intent ke outbox `chrome.storage.local` (lintas origin). `fetchPasienInfo` menyusul di latar (timeout 5 dtk) dan identitasnya ditulis lewat `updateInfo` tanpa mengubah intent/`tries`. Tidak ada `requestFlush()` otomatis saat klik.
- **Status dari isi outbox:** `readEntry` per slug menentukan `pending` (entry masih ada, belum di-ACK SW) / `failed` / `null`; `outboxFailedResepId` menjaga failed enqueue tetap tampil sampai enqueue berikutnya sukses, dan `outboxStatusResepId` mencegah status resep lama menempel setelah navigasi SPA. UI diperbarui lewat `subscribeOutbox`, event `online`, dan refresh ber-sequence.

**`refreshCentral(resepId)` / `applyCentralForResep(...)`**

- Membaca pusat sekali per resep saat halaman dimuat (retry minimal 15 detik bila gagal, tidak spam fetch). Hasil sukses disimpan sebagai cermin `fromCentral`; `decideCentralAction` menentukan: pusat ada & belum ada lokal/unmark → `set-central`; pusat tidak ada & lokal `fromCentral` & tidak pending → `forget` (rekonsiliasi unmark lintas-PC).

### Alur Tulis (outbox tahan-offline)

```
Klik opsi popover
  → choose(): markStorage berubah (localStorage) + badge/tombol langsung berubah
  → markOutbox.enqueue(slug, resep_id, marked, info)     [chrome.storage.local, prefix morbis_outbox_]
  → (TIDAK auto-flush) status = Belum disinkronkan

Tombol "Sinkron Mark Farmasi" / background batch kecil
  → MARKS_FLUSH (mode farmasi, limit bertahap) → service worker: flushMarkOutbox()
      → isFarmasiMarkSlug(entry.mark) ? farmasiMarkToggleRequest(...) : markToggleRequest(...)
      → POST /api/farmasi/mark/{slug}/toggle  (farmasi-*)
        → 2xx        : ACK — entry dibuang (hanya bila intent belum berubah)
        → 400 / 422  : permanen → status failed, berhenti sampai user kirim ulang
        → jaringan putus / 5xx / 408 / 429 : backoff 5 dtk … 2 jam, TIDAK PERNAH dibuang otomatis
```

- Satu key antrean per `(slug, resep_id)`; intent terbaru menang, ACK kondisional (`ackIfUnchanged`).
- Pemicu flush farmasi: tombol **Sinkron Mark Farmasi** (manual, batch/progress) dan sinkron latar belakang bertahap alarm heartbeat (batch kecil, limit 10) untuk mark lama. Tidak dipicu otomatis saat klik/online. Non-farmasi tetap auto-flush seperti sebelumnya (`src/background.ts`, `markOutboxFlush.ts`).
- Body toggle: `resep_id`, `marked`, `norm`, `nama`, `user` (`farmasiMarkToggleRequest`).

### Alur Baca (kontrak offline `null`)

- `fetchFarmasiMarkBatch(resepId)` memanggil list untuk semua slug. **Record** (boleh `{}` = tidak ada mark) hanya dikembalikan bila **semua** slug berhasil dimuat; bila ada satu yang gagal (`getJson` null / `ok === false` / throw) → **`null`** = offline/tidak tahu.
- Pemanggil **wajib** memperlakukan `null` sebagai "belum fetched": jangan menandai fetched, jangan menghapus mark lokal. Mark lokal `fromCentral` baru boleh dilupakan saat refresh pusat yang sukses menunjukkan mark sudah tidak ada dan antrean kosong.

### Cetak

- **Resep asli** (`src/features/resepAsliPrint.ts`): label lokal dibaca instan; bila lokal kosong atau semua hit hanya cermin, resolver pusat multi-id berjalan paralel sejak awal `apply()` dengan batas 3 dtk. Badge dipasang setelah header; safety-net 8 dtk menambah/menghapus badge bila jawaban pusat datang terlambat, dan `beforeprint` membaca lokal sinkron lalu memasang atau melepas badge agar cetak tidak pernah menunggu jaringan. Tanpa mark → tidak ada elemen tambahan, HTML cetak identik seperti sebelumnya. Bila satu resep ter-mark di beberapa slug, entri `markedAt` terbaru menang; seri → prioritas PRB > Iter 1x > Iter 2x (`farmasiPrintMark.ts`).
- **Copy resep** (dokumen native MORBIS): badge merah disisipkan `farmasiPrintMark` ke root `.halaman` (fallback `body`) — lokal instan, lalu pusat multi-id 3 dtk; `beforeprint` menegaskan label lokal terbaru dan badge cermin yang sudah tidak ada di pusat dilepas.

## Opsi Konfigurasi

Satu kunci `farmasiMarks` di `src/background.ts` (default):

```json
{
  "farmasiMarks": {
    "enabled": true,
    "allowedRoles": ["apotek", "admin"],
    "name": "Mark Farmasi (PRB/Iter/Umum/Pre-Op/Post Op)",
    "description": "Tandai resep PRB / Iter 1x / Iter 2x / Umum / Pre-Op / Post Op di detail/edit resep: badge merah di nomor antrian + label merah di cetakan, sinkron lintas-PC"
  }
}
```

- Role yang diizinkan: **apotek** dan **admin** (admin selalu diizinkan di semua gerbang, termasuk `featureGate.ts`).
- Halaman sasaran (`match.oneOf` di `farmasiMarks.ts`): pathname/prefix `/inventory/resep/penerimaan/detail`, `/inventory/penjualan-resep-edit/detail`, dan `/all-cetak/resep/cetak-copy-resep`.
- Toggle di popup/sidepanel berlaku seketika lewat `chrome.storage.onChanged` → `decideFeatureGate('farmasiMarks', cfg)` → `start()`/`stop()`.

## Edge Cases dan Keterbatasan

### Edge Cases yang Ditangani

- **Offline / PC mati / tab ditutup**: intent klik tersimpan di `chrome.storage.local` dan dikirim ulang service worker sampai server menjawab 2xx.
- **Server menolak permanen (400/422)**: entry berhenti sebagai `failed` (badge merah putus-putus), tidak di-retry otomatis.
- **Bar antrian di-render ulang**: badge dipulihkan observer (idempotent) dan selalu ditempatkan sebagai anak pertama `#ext-antrian-bar`.
- **Pusat offline saat buka halaman**: `fetchFarmasiMarkBatch` → `null`, state lokal tetap dipakai dan tidak dihapus.
- **Data basi multi-slug**: prioritas urutan slug (tampilan) / `markedAt` terbaru (cetak & laporan server) membuat hasil deterministik.
- **Popover mepet bawah**: arah dropdown dihitung dari ruang viewport (`resolveDropdownDirection`/`computePopoverPosition`), posisi di-clamp agar tidak keluar layar; navigasi keyboard ArrowUp/Down/Home/End (`nextPopoverIndex`).

### Keterbatasan

- Eksklusivitas satu mark per resep **diurus klien** (unmark slug lama + mark slug baru). Server tidak menghapus slug lain saat toggle `true`; bila dua PC menulis slug berbeda, server bisa menyimpan >1 baris untuk satu resep dan laporan menampilkan yang terbaru (`marked_at`).
- Mark pusat dari PC lain baru terlihat setelah refresh pusat saat halaman dibuka (tidak ada polling berkala di halaman detail).
- Umur mark lokal di `markStorage` 30 hari (TTL dibaca saat load); tombstone unmark juga 30 hari bila tidak direkonsiliasi lebih dulu.
- Badge mengikuti satu mark aktif; tidak ada ringkasan multi-mark di UI.

## Dependensi Server (reports-app)

Ekstensi hanya menyimpan sisi klien; kebenaran pusat ada di repo server reports-app:

- **Route**: grup `api.enabled:farmasi` prefix `/api/farmasi` di `routes/api.php` — `POST mark/{jenis}/toggle`, `GET mark/{jenis}/list`, `GET mark/{jenis}/export`, dengan `where('jenis', implode('|', FarmasiMark::JENIS))`.
- **Controller**: `app/Http/Controllers/FarmasiMarkController.php` — toggle `updateOrCreate` per `(jenis, resep_id)` (unmark = hapus baris), list batch (maks. 500 id), export rentang `marked_at` + `norm` + `limit` (default 2000, maks. 5000).
- **Model & skema**: `app/Models/FarmasiMark.php` (konstanta `JENIS`, tabel `farmasi_marks`); migrasi `database/migrations/2026_12_11_000001_create_farmasi_marks_table.php` — kolom `jenis string(30)`, `resep_id string(30)`, `norm`/`nama`/`user`, `marked_at`, unique `(jenis, resep_id)`, index `marked_at`/`resep_id`.
- **Laporan penerimaan resep antrian**: `app/Services/PenerimaanResepAntrianService.php` menambah kolom **MARK_FARMASI** (label `Mark Farmasi`, tampil di halaman & export) lewat `MARK_LABELS` (slug → PRB/ITER 1X/ITER 2X/UMUM/PRE-OP/POST OP/TEST) dan `loadFarmasiMarks()` (per resep, baris `marked_at` terbaru menang; tanpa mark = `—`).

## File Terkait

| File                                      | Peran                                                                                                                                                                             |
| ----------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/features/farmasiMarks.ts`            | Engine: mount dropdown, pilih eksklusif/toggle-off, badge, observer, drop cetak copy resep                                                                                        |
| `src/features/shared/farmasiMarkApi.ts`   | Rumah tunggal slug/label + path + `fetchFarmasiMarkBatch` + `fetchFarmasiMarkMapForIds` + `farmasiMarkToggleRequest`                                                              |
| `src/features/shared/farmasiPrintMark.ts` | Resolver label cetak lokal/pusat (`resolveFarmasiMarkLabelForPrint`) + pasang/lepas badge (`installFarmasiMarkPrintBadge`/`removeFarmasiMarkPrintBadge`) + `farmasiMarkPrintHtml` |
| `src/features/shared/markStorage.ts`      | Storage lokal per slug + tombstone unmark + resolusi lokal/pusat                                                                                                                  |
| `src/features/shared/markOutbox.ts`       | Antrean tulis durable di `chrome.storage.local` (enqueue/ack/fail/backoff/retry/updateInfo)                                                                                       |
| `src/features/shared/markOutboxFlush.ts`  | Pengirim antrean di SW; routing endpoint farmasi-* vs casemix                                                                                                                     |
| `src/features/resepAsliPrint.ts`          | Cetak resep asli: label lokal instan, pusat multi-id, safety-net & `beforeprint`                                                                                                  |
| `src/background.ts`                       | Config `farmasiMarks` (apotek/admin), handler `MARKS_FLUSH`, alarm flush                                                                                                          |
| `src/features/shared/featureGate.ts`      | Gerbang toggle/role untuk file fitur yang di-load manifest                                                                                                                        |

## Test Terkait

| File test                                              | Yang dipin                                                                                                                                                                                                                                    |
| ------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `tests/unit/farmasiMarks.test.ts`                      | Logika murni: label, eksklusivitas/toggle-off, arah dropdown, gabung pusat, status outbox dari entry, resolve ID                                                                                                                              |
| `tests/unit/farmasiMarks.dom.test.ts`                  | Wiring DOM happy-dom: mount ke fieldset antrian, popover 7 opsi, pilih PRB/POST OP/TEST → storage eksklusif + badge anak pertama bar, klik aktif = toggle off, alur ACK/SPA/Copy Resep, pusat `null` tidak menghapus mark lokal `fromCentral` |
| `tests/unit/farmasiMarkApi.test.ts`                    | Path/konstanta, `hasFarmasiMark`, kontrak `fetchFarmasiMarkBatch` (null bila ada slug gagal), `fetchFarmasiMarkMapForIds` multi-id + parser `marked_at`, bentuk body toggle                                                                   |
| `tests/unit/farmasiPrintMark.test.ts`                  | Pemilihan label terbaru + tie-break prioritas, tombstone unmark, cermin memakai `marked_at` server, timeout/abort, badge idempoten & aman-escape                                                                                              |
| `tests/unit/markOutbox.test.ts`, `markStorage.test.ts` | Primitif outbox (backoff, ACK kondisional, `updateInfo` tanpa mengubah intent) dan storage/tombstone yang dipakai bersama                                                                                                                     |
| reports-app `tests/Feature/FarmasiMarkTest.php`        | API toggle/list/export, gate, dan kolom MARK_FARMASI laporan (baris terbaru menang)                                                                                                                                                           |

## Contoh Perubahan DOM

```html
<!-- Row fitur di section antrian -->
<div id="ext-farmasi-mark-row" style="display:flex;...">
  <span id="ext-farmasi-mark-local-badge" class="ext-farmasi-badge" style="display:none"></span>
  <button
    id="ext-farmasi-mark-btn"
    class="btn ext-farmasi-mark-btn active"
    aria-haspopup="menu"
    aria-expanded="false"
  >
    PRB ▾
  </button>
</div>

<!-- Badge di kiri nomor antrian (anak pertama #ext-antrian-bar) -->
<div id="ext-antrian-bar">
  <span id="ext-farmasi-mark-badge" class="ext-farmasi-badge" data-ext-farmasi-slug="farmasi-prb"
    >PRB</span
  >
  <!-- nomor antrian, dsb. -->
</div>

<!-- Popover fixed -->
<div id="ext-farmasi-mark-popover" role="menu" aria-label="Tandai Farmasi" data-direction="down">
  <button
    class="ext-farmasi-pop-item active"
    data-ext-farmasi-slug="farmasi-prb"
    role="menuitemradio"
    aria-checked="true"
  >
    ✓ PRB
  </button>
  <button
    class="ext-farmasi-pop-item"
    data-ext-farmasi-slug="farmasi-iter1"
    role="menuitemradio"
    aria-checked="false"
  >
    ITER 1X
  </button>
  <button
    class="ext-farmasi-pop-item"
    data-ext-farmasi-slug="farmasi-iter2"
    role="menuitemradio"
    aria-checked="false"
  >
    ITER 2X
  </button>
</div>
```
