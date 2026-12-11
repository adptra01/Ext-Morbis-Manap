# Mark M-KLAIM (10 Mark)

## Gambaran Fitur dan Tujuan

Fitur Mark M-KLAIM adalah sistem penanda kunjungan pasien di halaman M-KLAIM: **10 mark** yang bisa dipasang/dilepas per `id_visit` dari list pencarian maupun footer detail klaim, tampil sebagai chip/badge, dan tersinkron ke server pusat lintas-PC. Tujuh mark berbagi satu engine generik (`src/features/mKlaimMarks.ts`); tiga mark khusus berjalan di engine masing-masing. Seluruhnya ditampilkan lewat satu UI bar terpadu (`src/features/shared/mKlaimMarkBar.ts`): tombol pemicu "+ Mark" di list dan "TANDAI" di footer detail.

## Masalah yang Diselesaikan untuk Pengguna

- Petugas perlu menandai kunjungan dengan banyak jenis tanda (pre-op, telaah, partial, labor, dan seterusnya) tanpa membuka banyak halaman atau mengingat tanda dari PC lain.
- Klik mark harus langsung terlihat di layar, tetapi tetap sampai ke pusat walau jaringan putus, tab ditutup, atau PC dimatikan sebelum server menjawab.
- Mark yang dibatalkan di PC lain harus hilang di PC ini (rekonsiliasi unmark lintas-PC), tanpa menghidupkan lagi tanda yang baru saja dibatalkan secara lokal.
- Dua jenis mark (readmisi dan pulang sendiri) bisa terdeteksi otomatis dari data yang sudah ada di halaman/resume — sebagai **saran** ("terdeteksi"), bukan tanda yang terpasang sendiri.

## Daftar 10 Mark

| # | Slug UI | Label | Badge chip | Engine | Endpoint toggle server |
| --- | --- | --- | --- | --- | --- |
| 1 | `labor` | Labor | LABOR | Generik | `POST /api/casemix/mark/labor/toggle` |
| 2 | `radiologi` | Radiologi | RADIOLOGI | Generik | `POST /api/casemix/mark/radiologi/toggle` |
| 3 | `batal-berobat` | Batal Berobat | BATAL BEROBAT | Generik | `POST /api/casemix/mark/batal-berobat/toggle` |
| 4 | `readmisi` | Readmisi | READMISI | Generik | `POST /api/casemix/mark/readmisi/toggle` |
| 5 | `pulang-sendiri` | Pulang Sendiri | PULANG SENDIRI | Generik | `POST /api/casemix/mark/pulang-sendiri/toggle` |
| 6 | `anamnesa` | Anamnesa | ANAMNESA | Generik | `POST /api/casemix/mark/anamnesa/toggle` |
| 7 | `billing` | Billing | BILLING | Generik | `POST /api/casemix/mark/billing/toggle` |
| 8 | `pre-op` | Pre-op | PRE-OP | Khusus (`mKlaimPreOp.ts`) | `POST /api/casemix/pre-op/toggle` |
| 9 | `telaah` | Telaah | TELAAH | Khusus (`mKlaimTelaah.ts`) | `POST /api/casemix/telaah-berkas/toggle` |
| 10 | `partial` | Partial | PARTIAL | Khusus (`mKlaimPartial.ts`) | `POST /api/casemix/partial-berkas/toggle` |

- Slug dan badge baris 1–7 berasal dari `CONFIGS` di `src/features/mKlaimMarks.ts`; urutan tampil UI mengikuti `MARK_DEFS` di `src/features/shared/mKlaimMarkBar.ts` (10 entri, dalam urutan yang sama seperti tabel).
- Untuk 7 slug generik, endpoint list dan export mengikuti pola yang sama: `GET /api/casemix/mark/{slug}/list?ids=...` dan `GET /api/casemix/mark/{slug}/export?tanggalAwal=...&tanggalAkhir=...` (`src/features/shared/markApi.ts`). Tiga mark khusus memakai pola yang sama di bawah prefix-nya sendiri (`pre-op`, `telaah-berkas`, `partial-berkas`).
- Body toggle membawa `id_visit`, `marked`, dan field identitas bila diketahui (`norm`, `nama`, `no_reg`, `user`, `visit_datetime`, `poli`) — field inilah yang ditampilkan laporan/admin server.

## Detail Implementasi Teknis

**Teknologi Utama:**

- Engine generik satu untuk 7 mark: `src/features/mKlaimMarks.ts` (state per slug, tombol legacy per baris/footer, refresh pusat).
- Penyimpanan lokal per mark: `src/features/shared/markStorage.ts` (`localStorage` halaman, key `morbis_mark_{slug}_markers` + tombstone unmark `morbis_mark_{slug}_unmarks`).
- Antrean tulis tahan-offline: `src/features/shared/markOutbox.ts` + pengirim SW `src/features/shared/markOutboxFlush.ts` (melayani 7 mark generik casemix **dan** mark farmasi `farmasi-prb`/`farmasi-iter1`/`farmasi-iter2` — endpoint toggle dipilih dari slug: farmasi-* ke `/api/farmasi/mark/*`, sisanya ke `/api/casemix/mark/*`).
- Klien HTTP generik: `src/features/shared/markApi.ts` (toggle/list/export per slug).
- UI bar terpadu: `src/features/shared/mKlaimMarkBar.ts` (satu popover untuk 10 mark; tombol lama tetap di DOM sebagai backend).
- Hint otomatis: `src/features/shared/markHints.ts` (helper murni, hanya readmisi & pulang-sendiri).
- Prefetch harian: `src/features/shared/dailyJob.ts` (job 09:00, cache `morbis_mark_cache_{slug}`).

## Panduan Penggunaan Langkah demi Langkah

### Di list M-KLAIM

1. Buka halaman list M-KLAIM (`/v2/m-klaim`). Baris klaim untuk pasien yang punya `id_visit` mendapat tombol pemicu **"+ Mark"** (atau **"Mark (n)"** bila sudah ada mark aktif).
2. Klik tombol pemicu → popover berisi checkbox ke-10 mark terbuka; yang sudah aktif tercentang, yang terdeteksi otomatis berlabel kecil "terdeteksi".
3. Centang mark yang diinginkan → chip badge langsung berubah di baris (optimistis), tanpa reload. Hilangkan centang untuk melepas mark.
4. Chip dengan garis putus-putus = mark belum terkirim ke pusat (menunggu, tahan offline). Chip merah = ditolak server; klik chip merah untuk mengirim ulang.
5. Chip **"READMISI?" / "PULANG SENDIRI?"** bergaris putus-putus = terdeteksi otomatis, **belum** tertandai. Buka "+ Mark" lalu centang untuk menandai secara manual.

### Di footer detail klaim

1. Buka detail klaim (`/v2/m-klaim/detail...`). Footer memiliki satu tombol **"TANDAI"** (**"TANDAI (n)"** bila ada mark aktif).
2. Klik "TANDAI" → popover selalu membuka ke atas berisi checkbox ke-10 mark.
3. Centang/lepaskan mark seperti di list. (Tombol legacy generik per-mark di footer detail meminta konfirmasi `confirm()` sebelum toggle — jalur ini tetap dipakai engine di belakang popover.)

## Analisis Kode

### Fungsi Utama (engine generik, `mKlaimMarks.ts`)

**`toggle(rt, id, btn, info)`**

- Menentukan status berikutnya dari status efektif (lokal + pusat + tombstone, lihat `resolveMark` di `markStorage.ts`): lokal menang, tombstone unmark menutup pusat yang basi.
- Langsung mengubah state lokal (`setMark`/`removeMark`) dan mengecat ulang tombol + badge, lalu `enqueue()` ke outbox dan meminta flush (debounce 3 detik, pesan `MARKS_FLUSH` ke service worker).
- Gagal menulis antrean (storage penuh/diblokir) ditandai `failed` di UI — tidak diam-diam hilang.

**`scanList(rt)` / `scanDetail(rt)`**

- Memastikan tombol legacy per baris/footer ada, mengikat klik (id dibaca **saat klik** dari atribut tombol, karena DataTables memakai ulang `<tr>` untuk pasien lain), lalu mengecat status efektif + status antrean.
- Pada halaman list, interval 1,5 detik + `MutationObserver` menjaga baris dinamis tetap sinkron; tab tersembunyi dilewati.

**`refreshCentral(rt)` / `applyCentral(...)`**

- Fetch batch pusat per daftar id halaman, digabung (merge, bukan replace) ke cache runtime; respons lama (out-of-order) dibuang lewat nomor urut.
- Hasil pusat disimpan sebagai cermin lokal `fromCentral`; bila sebuah mark sudah tidak ada di pusat, tidak dalam antrean kirim, dan sudah lewat tenggang, mark lokal dibuang (`forgetMark`) — inilah rekonsiliasi unmark lintas-PC.
- Re-konsiliasi hanya bila batch lengkap (≤ 400 id diperiksa; di atas itu tetap fetch maksimal 500 id pertama tanpa rekonsiliasi, agar id terpotong tidak disalahartikan sebagai "sudah di-unmark").

### Alur Tulis — 7 mark generik (outbox tahan-offline)

```
Klik popover/tombol legacy
  → toggle(): state lokal berubah + chip langsung berubah
  → markOutbox.enqueue(slug, id_visit, marked, info)     [chrome.storage.local, prefix morbis_outbox_]
  → requestFlush() → service worker: flushMarkOutbox()
      → POST /api/casemix/mark/{slug}/toggle   (markApi.markToggleRequest)
        → 2xx        : ACK — entry dibuang (hanya bila intent belum berubah)
        → 400 / 422  : permanen → status failed, berhenti sampai user kirim ulang
        → jaringan putus / 5xx / 408 / 429 : backoff 5 dtk … 2 jam, TIDAK PERNAH dibuang otomatis
```

- Satu key antrean per `(slug, id_visit)` (`morbis_outbox_{slug}_{id}`): intent terbaru menang, klik mark→unmark→mark saat offline tidak menumpuk. Intent baru mereset backoff agar langsung dicoba.
- ACK bersifat kondisional (`ackIfUnchanged`): klik baru yang terjadi saat POST masih berjalan tidak boleh terhapus oleh respons lama.
- Pemicu flush: pesan `MARKS_FLUSH` dari halaman (latensi klik), alarm heartbeat 1 menit, `onInstalled`/`onStartup`, dan langkah pertama daily job 09:00 (`src/background.ts`, `src/features/shared/markOutboxFlush.ts`).
- Kirim ulang manual: klik chip merah `failed` mengirim event `ext:marks-outbox-retry` → `retryAll()` mereset status gagal untuk dicoba lagi. Intent tidak diubah.

> Cakupan penting: di antara mark M-KLAIM, alur outbox di atas **hanya untuk 7 mark generik** (mark farmasi resep juga memakai `markOutbox`/`markOutboxFlush`, dengan endpoint `/api/farmasi/mark/*` — lihat `farmasi-marks.md`). Tiga mark khusus (pre-op, telaah, partial) memakai engine dan sinkronisasinya sendiri (`togglePreOpCentral`/`toggleTelaahCentral`/`togglePartialCentral` ke endpoint masing-masing, plus backfill/sync per mark) — bukan `markOutbox`.

### Alur Baca — 7 mark generik (list batch + cache seed + daily prefetch)

1. **Seed dari cache**: saat halaman list dibuka, `seedFromCache()` membaca cache prefetch `morbis_mark_cache_{slug}` di `chrome.storage.local`; cache yang umurnya ≤ 48 jam dipakai sebagai cermin pusat awal (melewati id yang sudah ada secara lokal atau punya tombstone unmark).
2. **Batch list**: `fetchMarkBatch(slug, ids)` → `GET /api/casemix/mark/{slug}/list?ids=...`. Refresh berthrottle: jarak minimal 15 detik untuk signature id yang sama, segera bila daftar id berubah, dan dipaksa saat tab kembali terlihat. Hasil `null` (gagal jaringan) dibedakan dari "konfirmasi kosong" — state lokal tetap dipakai dan dicoba lagi nanti.
3. **Merge + rekonsiliasi**: hasil batch digabung ke peta pusat runtime, dicerminkan ke `markStorage` sebagai `fromCentral`, lalu mark yang hilang dari pusat direkonsiliasi (lihat `applyCentral` di atas). Di halaman detail, batch cukup satu id (`scanDetail`).
4. **Daily prefetch 09:00**: alarm `morbis-daily` dijadwalkan ke pukul 09:00 lokal (`nextNineAm()`), dengan catch-up sekali sehari bila PC/Chrome mati saat jam itu (`runDailyJob` di `dailyJob.ts`: flush antrean → prefetch → cek versi). Prefetch mengambil id mark **30 hari terakhir** per slug generik (`fetchMarkRecentIds` → endpoint export) dan menyimpan daftar id saja (tanpa data pasien) sebagai `morbis_mark_cache_{slug}` = `{ at, ids }`. Gagal jaringan pada satu slug tidak menghapus cache lamanya dan tidak menghalangi slug lain.

### UI Bar Terpadu (`mKlaimMarkBar.ts`)

- `MARK_DEFS` memuat tepat **10 definisi** (7 slug generik + `pre-op`, `telaah`, `partial`); semuanya memakai satu `configKey: 'mKlaimMarks'`.
- Di list: tombol pemicu `.ext-mark-trigger` ("+ Mark" / "Mark (n)") + satu popover bersama `#ext-shared-popover` (175px, auto-flip ke atas bila ruang bawah tidak cukup) + wrap chip `.ext-chips-wrap` di sel badge baris. Perubahan checkbox dikirim sebagai `.click()` ke tombol legacy, jadi logika simpan tidak terduplikasi. Tombol/badge legacy disembunyikan CSS di list tetapi tetap hidup di DOM.
- Di footer detail: satu tombol `#ext-detail-mark-trigger` ("TANDAI" / "TANDAI (n)") + popover `#ext-detail-popover` (190px) yang **selalu membuka ke atas**; tombol legacy besar disembunyikan lewat `body.ext-detail-marks`.
- State popover/chip dibaca dari tombol legacy (`readRowMarks`, `readRowOutbox` untuk `data-ext-outbox`, `readRowHints` untuk `data-ext-mk-hint`) dengan diff per node baris — hanya baris yang berubah yang digambar ulang (rAF), sehingga tabel tidak bergeser/getar.
- Baris hanya dianggap baris klaim bila punya tombol mark legacy (`hasLegacyMarkButton`) — tabel kalender/datepicker di form pencarian sengaja dilewati.
- UI dan chip disembunyikan saat mencetak (`@media print`).

### Hint Otomatis — hanya readmisi & pulang-sendiri

Hint **tidak pernah** disimpan sebagai mark (lokal maupun pusat). Engine hanya menulis atribut `data-ext-mk-hint` pada tombol legacy; UI menggambarnya sebagai chip dashed berlabel badge + "?" dan tag kecil "terdeteksi" di popover. User tetap harus mengklik untuk menandai. **Lima mark generik lain (labor, radiologi, batal-berobat, anamnesa, billing — termasuk dua mark baru) dan ketiga mark khusus tidak punya hint otomatis sama sekali.**

- **Readmisi** (`readmisiHintIds`, `markHints.ts`): kunjungan rawat inap yang masuk **setelah** kunjungan sebelumnya (norm sama, id berbeda) pulang, dengan jeda ≤ 30 hari sejak pulang sebelumnya — definisi yang sama dengan server. Kontrol rawat jalan berulang tidak pernah menjadi hint pada jalur lengkap. Fallback lama masuk-ke-masuk ≤ 30 hari hanya berlaku bila waktu pulang kunjungan sebelumnya sama sekali tidak diketahui (`dischargeDatetime` undefined dari pemanggil lama); jalur list saat ini selalu mengirim field itu (null = diketahui kosong → pasangan tidak valid), jadi jalur list selalu memakai aturan ketat.
- **Pulang sendiri** (`isPulangSendiriSnap` + `latestResumeAfter`, `markHints.ts`): resume ranap pusat diambil per kunjungan (antrean maks. 3 bersamaan di engine), snapshot "after" terbaru diperiksa — kode `keadaan_keluar '31'`, `cara_keluar '167'`/`'35'`, atau teks "atas permintaan sendiri"/kata "aps".

## Opsi Konfigurasi

Satu kunci konfigurasi gabungan untuk kesepuluh mark (default di `src/background.ts`):

```json
{
  "mKlaimMarks": {
    "enabled": true,
    "allowedRoles": ["casemix", "admin"],
    "name": "Mark M-KLAIM",
    "description": "Tandai pasien (Pre-op, Telaah, Partial, Labor, Radiologi, Batal, Readmisi, Pulang Sendiri, Anamnesa, Billing) di list + footer klaim, sinkron lintas-PC"
  }
}
```

- **Satu toggle untuk semua 10 mark** — tidak ada toggle per-mark. Key marker lama (10 key: 7 `*Marker` generik + `preOpMarker`, `telaahBerkas`, `partialBerkas`) dipetakan ke `mKlaimMarks` lewat `MARK_MODULES` (`src/core.ts`, `src/init.ts`, untuk gating role/awal) dan `MARK_KEYS` pada handler `TOGGLE_FEATURE` (`src/background.ts`); migrasi config lama juga melipat subset key pra-konsolidasi ke key gabungan agar toggle OFF lama tidak menyala lagi.
- Role yang diizinkan: `casemix` dan `admin` (admin selalu diizinkan di semua gerbang, termasuk `featureGate.ts`). Role lain tidak melihat UI mark sama sekali.
- Halaman sasaran engine generik: `/v2/m-klaim`, `/v2/m-klaim/`, `/v2/m-klaim/index`, dan prefix `/v2/m-klaim/detail` (`featureModules` di `mKlaimMarks.ts`); UI bar terpadu aktif di semua path yang diawali `/v2/m-klaim` (list vs detail dibedakan dari kemunculan `/detail`).
- Mengubah toggle/role memicu reload halaman (mekanisme config global `core.ts`), dan bar terpadu juga memasang pengaman `storage.onChanged` untuk reload bila pesan config tidak sampai ke tab.

## Edge Cases dan Keterbatasan

### Edge Cases yang Ditangani

- **Offline / PC mati / tab ditutup**: intent klik 7 mark generik tersimpan di `chrome.storage.local` dan dikirim ulang oleh service worker (alarm 1 menit, startup, daily job 09:00) sampai server menjawab 2xx. Chip dashed memberi tahu user bahwa mark belum sampai pusat.
- **Server menolak permanen (400/422)**: entry berhenti sebagai `failed` (chip merah), tidak di-retry otomatis; klik chip merah untuk kirim ulang.
- **Klik cepat berurutan / respons lama**: satu entry per `(slug, id_visit)`, intent terakhir menang; ACK tidak menghapus intent yang berubah saat POST berjalan.
- **Unmark lintas-PC**: mark yang hilang dari pusat direkonsiliasi pada PC lain; tombstone unmark lokal bertahan sampai pusat + antrean kosong, sehingga mark tidak "hidup sendiri" saat POST unmark belum sampai.
- **Baris DataTables dipakai ulang**: id selalu dibaca live dari tombol/baris saat klik dan saat repaint, bukan closure scan.
- **Respons pusat out-of-order**: nomor urut request membuang respons yang lebih lama.
- **Batch besar**: di atas 400 id, fetch tetap jalan (maks. 500 id pertama) tetapi rekonsiliasi unmark dimatikan untuk batch itu.
- **Tab tersembunyi**: scan dan refresh pusat ditunda sampai tab terlihat lagi.

### Keterbatasan

- Outbox tahan-offline **hanya berlaku untuk 7 mark generik**. Pre-op, telaah, dan partial memakai jalur toggle/sync masing-masing (fire-and-forget ke endpointnya sendiri dengan pending/backfill per engine), sehingga perilaku offline-nya tidak sama dengan mark generik.
- Mark pusat dari PC lain butuh refresh batch untuk terlihat (throttle 15 dtk untuk daftar id yang sama); cache seed harian hanya berisi daftar id 30 hari terakhir dan dianggap segar selama 48 jam.
- Umur mark lokal di `markStorage` 30 hari (TTL dibaca saat load); tombstone unmark juga berumur 30 hari bila tidak direkonsiliasi lebih dulu.
- Hint adalah saran berbasis data baris/resume yang terlihat (readmisi) atau resume ranap yang berhasil diambil (pulang sendiri). Bila data penentu tidak ada/gagal diambil, hint tidak muncul — dan sebaliknya hint tidak pernah memasang mark tanpa klik user.
- Slug generik harus diterima server (route `where('jenis', ...)`); slug di luar daftar itu ditolak server sebelum masuk controller.
- **Verifikasi login scripted ke MORBIS**: uji login otomatis harus meniru `MorbisAntrolClient` reports-app (POST `/login/check` + `login_button=Login`, tanpa mengikuti redirect — sukses = 3xx + cookie PHPSESSID baru). Browser automation dari lingkungan sandbox tertentu yang teramati bisa terblokir (`ERR_BLOCKED_BY_CLIENT`) ke server MORBIS (HTTP polos/IP) padahal login lewat browser pengguna dan client produksi reports-app berhasil — jadi hasil gagal dari sandbox bukan bukti kredensial salah. Detail di repo reports-app: `docs/api/morbis-login.md`.

## Dependensi Server (reports-app)

Ekstensi hanya menyimpan sisi klien; kebenaran pusat ada di repo server reports-app:

- **Route generik** (`routes/api.php`, grup `/api/casemix`): `POST /api/casemix/mark/{jenis}/toggle`, `GET /api/casemix/mark/{jenis}/list`, `GET /api/casemix/mark/{jenis}/export`, masing-masing dibatasi `{jenis}` pada tepat 7 slug generik (`labor|radiologi|batal-berobat|readmisi|pulang-sendiri|anamnesa|billing`, sumbernya `CasemixMark::JENIS`).
- **Controller generik**: `CasemixMarkController` dengan konstanta `JENIS` berisi 7 slug yang sama — toggle (tulis/hapus baris `CasemixMark` per jenis+id_visit), list batch (maks. 500 id), dan export rentang tanggal. Toggle hanya menimpa field identitas yang non-kosong, jadi kiriman parsial tidak menghapus data baik.
- **Mark khusus**: route terpisah di `routes/api.php` dengan prefix sendiri — `/api/casemix/pre-op/*`, `/api/casemix/telaah-berkas/*`, `/api/casemix/partial-berkas/*` (masing-masing toggle/list/export), dengan controller sendiri. `/api/casemix/revisions*` di grup yang sama adalah route revisi klaim BPJS, bukan mark.
- **Laporan & admin**: `CasemixMarkAdminController` menggabungkan kesepuluh jenis (`ALL_JENIS` = pre-op, telaah, partial + 7 `GENERIC_JENIS`) ke satu panel admin; halaman laporan/admin membaca field identitas (`norm`, `nama`, `no_reg`, `visit_datetime`, `poli`, `user`, `marked_at`) yang dikirim toggle ekstensi lewat endpoint list/export.
- **Auto-mark server (terpisah dari hint ekstensi)**: `CasemixAutoMarkService` di server juga dapat menulis mark `readmisi` dan `pulang-sendiri` sebagai user `auto-casemix`; unmark manual user atas mark otomatis dicatat sebagai dismissal. Mark hasil auto-job ini diterima ekstensi sebagai mark pusat biasa lewat batch list — berbeda dari chip hint dashed di UI, yang tidak pernah menjadi mark.

## File Terkait

| File | Peran |
| --- | --- |
| `src/features/mKlaimMarks.ts` | Engine generik 7 mark: `CONFIGS`, toggle lokal, refresh pusat, tombol legacy list & footer detail |
| `src/features/shared/mKlaimMarkBar.ts` | UI bar terpadu 10 mark: `MARK_DEFS`, popover list & detail, chip, baca state dari tombol legacy |
| `src/features/shared/markApi.ts` | Klien HTTP generik per slug: toggle/list/export (`/api/casemix/mark/{slug}/...`) |
| `src/features/shared/markOutbox.ts` | Antrean tulis durable di `chrome.storage.local` (enqueue/ack/fail/backoff/retry) |
| `src/features/shared/markOutboxFlush.ts` | Pengirim antrean di service worker: klasifikasi 2xx / 400-422 permanen / retry |
| `src/features/shared/markStorage.ts` | Penyimpanan lokal per slug + tombstone unmark + rekonsiliasi |
| `src/features/shared/markHints.ts` | Deteksi readmisi & pulang-sendiri (helper murni) |
| `src/features/shared/dailyJob.ts` | Job 09:00: flush antrean + prefetch cache 30 hari (`MARK_SLUGS`, `MARK_CACHE_PREFIX`) |
| `src/features/mKlaimPreOp.ts`, `mKlaimTelaah.ts`, `mKlaimPartial.ts` | Engine khusus pre-op / telaah / partial (tombol legacy, storage & endpoint sendiri) |
| `src/features/shared/casemixApi.ts`, `telaahApi.ts`, `partialApi.ts` | Transport toggle/list/export ketiga mark khusus |
| `src/background.ts` | Config `mKlaimMarks`, handler `MARKS_FLUSH`, alarm heartbeat 1 menit & daily 09:00 |
| `src/core.ts`, `src/init.ts` | Alias 10 key marker lama → `mKlaimMarks` untuk gating role/toggle |

## Test Terkait

| File test | Yang dipin |
| --- | --- |
| `tests/unit/mKlaimMarkBar.test.ts` | 10 `MARK_DEFS` (slug, urutan, `configKey 'mKlaimMarks'`), label tombol, baca mark/hint/status outbox dari tombol legacy, baris datepicker dilewati |
| `tests/unit/markSlugsSync.test.ts` | `MARK_SLUGS` dailyJob persis 7 slug `CONFIGS`; `MARK_MODULES` (core+init) dan `MARK_KEYS` (background) persis 10 key terpin |
| `tests/unit/markOutbox.test.ts` | Intent terbaru menang, backoff, 400/422 = failed permanen, ACK kondisional; klasifikasi flush 2xx/5xx/422/null |
| `tests/unit/markStorage.test.ts` | Isolasi antar-mark, resolusi lokal > tombstone > pusat, TTL 30 hari, tidak menimpa mark user, `collectAbsentMarks`/`reconcileTombstones` |
| `tests/unit/markHints.test.ts` | Kode pulang-sendiri (31/167/35 + fallback teks), snapshot resume terbaru, readmisi ketat rawat-inap masuk-setelah-pulang ≤ 30 hari |

## Contoh Perubahan DOM

### Baris list — tombol pemicu dan chip

```html
<!-- Belum ada mark -->
<button class="ext-mark-trigger" data-ext-mark-trigger="12345">+ Mark</button>

<!-- Sudah bertanda labor + billing; readmisi terdeteksi (belum ditandai) -->
<button class="ext-mark-trigger has-count" data-ext-mark-trigger="12345">Mark (2)</button>
<div class="ext-chips-wrap">
  <span class="ext-chip" data-type="labor">LABOR</span>
  <span class="ext-chip" data-type="billing" data-outbox="pending"
        title="Menunggu terkirim ke pusat (otomatis, tahan offline)">BILLING</span>
  <span class="ext-chip hint" data-type="readmisi"
        title="Terdeteksi otomatis — buka + Mark untuk menandai">READMISI?</span>
</div>
```

### Popover list (ringkasan)

```html
<div id="ext-shared-popover">
  <label class="ext-pop-item" data-ext-pop="labor">
    <input type="checkbox" value="labor" checked>
    <span class="ext-pop-dot" data-type="labor"></span><span>Labor</span>
  </label>
  <!-- ... item lain sesuai MARK_DEFS ... -->
  <label class="ext-pop-item" data-ext-pop="readmisi">
    <input type="checkbox" value="readmisi">
    <span class="ext-pop-dot" data-type="readmisi"></span><span>Readmisi</span>
    <span class="ext-pop-hint">terdeteksi</span>
  </label>
</div>
```

### Footer detail — satu tombol TANDAI

```html
<button id="ext-detail-mark-trigger">TANDAI (2)</button>
<div id="ext-detail-popover"><!-- checkbox ke-10 mark, selalu membuka ke atas --></div>
```

### Status kirim pada tombol legacy (sumber state UI bar)

```html
<!-- pending: garis putus-putus; failed: merah, klik chip-nya untuk kirim ulang -->
<button class="ext-mk-btn" data-ext-mk="billing" data-ext-mk-id="12345"
        data-ext-mk-marked="true" data-ext-outbox="pending">✓ Billing</button>
```
