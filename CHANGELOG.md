# Changelog — MORBIS Ext Unofficial

> Riwayat perubahan kode **harian**, di-generate otomatis oleh
> `scripts/changelog.mjs` dari git history (conventional commits).
> **Jangan edit manual** — regenerate dengan `npm run changelog`.
> Commit bump versi otomatis CI, commit deploy orphan, dan merge disembunyikan.

---

## 2027-01-02

### ✨ feat

- **m-klaim** — tambah snapshot dossier klaim via API reports (`4ca635a`)

## 2027-01-01

### ✨ feat

- **farmasi-marks** — tambah tombol Sinkron Penanda di halaman detail resep (`c242d59`)
- add .ddev.site to CASEMIX_ALLOWED_HOSTS — enables extension base override for ddev development environment (`4f80563`)
- **m-klaim** — panel monitoring SATUSEHAT — a11y & hardening, default OFF (`8c027a5`)
- **m-klaim** — monitoring keselarasan RME–SATUSEHAT–E-Klaim + fix farmasi print & updater VBS (`47f8e87`)

### 🐛 fix

- **casemix-api** — fallback base RS sekunder saat base default gagal (`bce4403`)
- **farmasi-marks** — sinkron outbox lebih andal + mark tampil di print salinan/copy (`08774d0`)
- **openDetail** — jangan bajak klik UI ekstensi — cegah reload panel monitoring (`239073e`)
- wireActions preventDefault + mount guard + link target _blank — avoid reload on refresh/reports click (`b084367`)

### ♻️ refactor

- **openDetail** — persempit guard morbis ke #morbis-manap-root (`8149a5a`)

### 🎨 style

- **m-klaim** — hapus ikon/emoji di panel monitoring per kunjungan (`4123102`)

## 2026-12-29

### ✨ feat

- **billing** — dukungan billingEditTools di verifikasi/pembayaran-native + fix prefix edit_ berulang (`1e87b80`)

## 2026-12-28

### 🐛 fix

- **resumeHistory** — readPetugas fallback jadi string kosong (bukan 'petugas') + test lolos (`c18a1ed`)
- **telaahResepPrint** — ekstraksi data catatan dari detail resep + fallback API (`8232c0b`)
- **deploy** — VBS launcher memanggil salinan repo + sinkoni launcher (`0db8f68`)
- **deploy** — mode pull mesin tanpa membuka Chrome + sinkron skrip (`4fa6ed4`)

## 2026-12-26

### ✨ feat

- kartu APM mesin antrian + palet kanonik semua display publik (`1d5595e`)
- takeover redesign display panggilan/jadwal/jadwal-operasi gaya ketersediaan bed (`e256110`)
- tambah kartu bridge kiosk di mesin antrian (`71da9f4`)

### 🐛 fix

- **antrianTools** — validasi URL sebelum guard + update test bridge APM (`03964d0`)
- **antrianTools** — guard double-click APM bridge window.open\n\nMenambahkan __extApmBridgeHooked untuk mencegah klik berurutan dalam 2 detik,\nyang mencegah browser memblokir popup window.open akibat gesture pengguna berulang.\nSama seperti __extPrintHooked yang ada di fungsi print. (`b3f7332`)

## 2026-12-24

### 🧹 chore

- add REA bridge-anything skill and update skills-lock.json (`fd1bef9`)

## 2026-12-23

### 🐛 fix

- **farmasi** — review cetak & mark farmasi — berbagai kasus error diperbaiki (`a148a8b`)

## 2026-12-22

### ✨ feat

- **resep** — hapus kotak PELAYANAN/HARGA/KETERANGAN dari salinan (`a38e373`)
- **resep** — biodata salinan murni dari halaman telaah (`092db16`)
- **resep** — biodata salinan diambil dari telaah + dilengkapi data kita (`1c8b79e`)
- **resep** — salinan pakai data obat asli & sembunyikan kotak kosong (`4961e2d`)
- **resep** — header & biodata salinan mengikuti pola ekstensi (`54f9d0f`)
- **resep** — redesign cetak salinan mengikuti kerangka telaah A4 (`cb0bf8f`)
- **resep** — salinan pakai UI copy dengan metrik native A4 (`3f782f4`)
- **resepPrint** — perbesar ukuran teks/label salinan resep (`2b06c7f`)
- **resepPrint** — judul Copy Resep & Salinan Resep (`5d40065`)

### 🐛 fix

- **resepPrint** — samakan ukuran cetak salinan dengan format native A4 (`edfa31c`)
- **resepPrint** — bio data pasien & dokter salinan dalam 1 container 2 kolom (`696ed81`)
- **resepPrint** — hapus kotak tabel kosong di salinan resep (`94f5b4f`)
- **resepPrint** — salinan resep di-rebuild dengan format yang sama seperti copy (`9e09b97`)
- **resepPrint** — samakan layout salinan resep dengan copy resep (`d7c6764`)
- **resepPrint** — judul di bawah mark + metadata salinan resep (`037f85c`)
- **paPrint** — sejajarkan dash lanjutan dengan dash pertama (`cf024bd`)

## 2026-12-21

### ✨ feat

- **batchUpload** — tombol preview dokumen di tab Pindah Dokumen (`6da8226`)
- **farmasiMark** — simpan lokal, sinkron manual/bertahap + tombol sinkron (`3d355ae`)
- **batchUpload** — tab Pindah Dokumen untuk memindahkan dokumen ke kunjungan ini (`534e81d`)

### 🐛 fix

- **sidepanel** — tambah role Labor di pemilih role (`042bfaa`)
- implementasi rekomendasi reviewer (batch 2) (`502fc5e`)
- tindak lanjut audit 6 cluster fitur (temuan reviewer) (`7962ff4`)
- **telaahResep** — cegah double-inject + harden preview pindah dokumen (`f0faf7d`)
- **telaahResep** — tombol centang semua popup telaah + judul resep asli (`1f52b96`)
- **farmasiMark** — ganti label mark menjadi penanda (`950c5f3`)
- **farmasiMark** — tombol sinkron halaman rekap kompatibel tombol native blade (`06ae125`)
- **paPrint** — rapikan indentasi lintas section + audit lanjutan (`2a78248`)
- **paPrint** — dedent dihitung dari leading asli; cek Romawi/angka (`094bdb4`)
- **paPrint** — baris pertama ber-marker tidak lagi menjorok (`08b1286`)
- **paPrint,batchUpload** — indentasi baris pertama + verifikasi upload lebih tahan (`27bfa95`)

## 2026-12-20

### ✨ feat

- **sidepanel** — pencarian global, toggle tema, dan badge versi (`bc58646`)
- **update** — pakai requestUpdateCheck + onUpdateAvailable, fallback ke protokol (`95d3b12`)

## 2026-12-19

### ✨ feat

- **installer** — kembali ke menu setelah satu mode selesai (`844d427`)
- **paInput** — redesign body form input hasil PA (`3896f7e`)

### 🐛 fix

- **paRichEditor,deploy** — tutup bypass sanitasi + migrasi task update ke mode tersembunyi (`d91efce`)
- **paRichEditor** — escape marker literal, sanitasi HTML lama, lifecycle editor (`019d9e1`)
- **paInput** — hardening dari review multi-model (`a82782d`)
- **paPrint** — dedent format HTML sumber + baris lanjutan ikut kolom teks (`a55369e`)
- **paInput** — amankan simpan editor & rapikan kartu hasil (`78e36e1`)
- sejajarkan teks lanjutan cetak PA + lanjut penomoran setelah dash (`2b6d405`)

### 🧹 chore

- **windows** — update extension tanpa jendela terminal + panduan update extension (`6528bcf`)

## 2026-12-18

### ✨ feat

- implement Tiptap v3 rich text editor for PA laboratorium input sections (final verification) (`eb57de4`)
- implement Tiptap v3 rich text editor for PA laboratorium input sections (`f94e43a`)

### 🐛 fix

- editor marker PA + sejajarkan dash cetak di bawah item Romawi (`71f1adf`)

## 2026-12-17

### ✨ feat

- **paLabPrint** — bullet points indent konsisten seperti Word (margin-left: 22pt)\n\n- Cetak Catatan/Saran: gunakan margin-left 22pt tetap untuk semua item\n- Mendorong cetak dan Word export memiliki jarak kiri yang sama\n- Tidak mengubah body native (pasien/dokter/obat) dan header (`dc54a51`)
- **batch** — dedupe upload dokumen & jadwal update berkala saat online (`3738a8a`)

### 🐛 fix

- **ext** — base SW dari storage, allowlist host LAN, diagnostik popup, salinan header-only (`3d54c40`)
- **farmasi** — konsistensi presence mark, guard root salinan, rapikan toolbar (`5d722f3`)

### 🧹 chore

- rebuild dist 1.5.385 (`994b596`)
- rebuild dist 1.5.384 (`645ee0b`)
- rebuild dist 1.5.383 (`24670e3`)

## 2026-12-16

### ✨ feat

- **farmasi** — tambah mark farmasi TEST untuk pengujian user (`9c0c5c1`)
- **farmasi** — format global resep (header/obat/antrian/mark) + rebuild copy resep (`6226782`)

### 🐛 fix

- **resep** — perbaiki format cetak global, font Inter global, dan staging pack (`b95b684`)
- **antrol** — perbaiki typo ANTLR_POLL_INTERVAL_MS dan typecheck file watch (`00f46ed`)

### ♻️ refactor

- **billing** — hapus modal editor billing yang tidak terpakai (`01f2230`)

### 🧹 chore

- rebuild dist 1.5.382 (`df791b9`)
- rebuild dist 1.5.381 (`22e84d8`)
- rebuild dist farmasiMarks (`6b6c80b`)
- rebuild dist manifest 1.5.379 (`853a365`)
- rebuild dist 1.5.378 (`ff21b3b`)
- hapus fitur print telaah resep di penerimaan resep (`9ae2cb4`)

## 2026-12-15

### ✨ feat

- **farmasi** — tambah opsi mark PRE-OP dan POST OP (`a2d73db`)

### 🐛 fix

- **telaah** — samakan tampilan telaah resep mengikuti resep asli (`4f48315`)
- **farmasi** — perbaiki template CSS rusak yang melempar ReferenceError saat mount (`d33edc4`)

### 🧹 chore

- rebuild dist manifest 1.5.376 (`ffc830d`)
- rebuild dist manifest 1.5.374 (`73cc587`)

## 2026-12-14

### ✨ feat

- **billing** — Edit Billing langsung ke halaman edit native MORBIS (`69550af`)
- **farmasi** — opsi UMUM pada mark farmasi (`e8f4001`)

### ⚡ perf

- **mklaim** — Tingkat 1 revisi — anti self-trigger, guard hidden, backoff antrol, rute farmasi saja (`1c17080`)

### 📝 docs

- **pages** — tombol download langsung Install_Morbis_Ext.bat di GitHub Pages (`6bb467c`)

## 2026-12-12

### 🐛 fix

- **farmasi** — dahulukan mark lokal dan pastikan badge cetak lintas-PC (`3c02a0d`)

### 📝 docs

- lengkapi tabel file dan test mark farmasi (`6dc2a5e`)
- update changelog (`f705488`)

### 🧹 chore

- rebuild dist untuk versi 1.5.367 (`cbb200d`)

## 2026-12-11

### ✨ feat

- **farmasi** — tambah mark farmasi PRB/Iter di detail resep (`7014fa0`)
- **mark** — tambah mark Anamnesa & Billing (`6304d22`)

### 🐛 fix

- **penerimaan** — guard klik ulang sudah-terantri sebelum POST (`c30b920`)
- **farmasi** — tampilkan mark pada cetak copy resep (`235b152`)
- **penerimaan** — hapus pengubahan tombol No. Antrian menjadi Cetak Kembali (`ff0bac8`)

### ⚡ perf

- **farmasi** — observer sempit, cache pasien, dan batas kirim (`4c0b0df`)
- **mark** — storage massal, fail kondisional, dan scan lebih murah (`890fff9`)

### 📝 docs

- update changelog (`78a562c`)
- update changelog (`bd6c972`)
- update changelog (`f56629c`)
- **mark** — dokumentasikan kendala login MORBIS dari client HTTP (`9fa508c`)
- update changelog (`1327201`)
- update changelog (`3a798b1`)

### 🧹 chore

- rebuild dist untuk versi 1.5.366 (`05a890f`)
- rebuild dist untuk versi 1.5.364 (`77f58f2`)
- rebuild dist untuk versi 1.5.363 (`70bfbb4`)
- rebuild dist untuk versi 1.5.361 (`146911e`)
- rebuild dist (mark Anamnesa & Billing) (`f1d5bf6`)

### 📌 misc

- test/docs: DOM test farmasi, selfcheck di npm test, dan dokumentasi fitur (`cc660d2`)

## 2026-12-09

### 🐛 fix

- **mark** — hint READMISI hanya rawat inap masuk-setelah-pulang (`8361837`)

### 🧹 chore

- rebuild dist untuk versi 1.5.359 (`b351690`)

## 2026-12-08

### ✨ feat

- **mark** — mark M-KLAIM tahan refresh/offline + sinkron pusat + job harian 09:00 (`f9b776b`)

### 🧹 chore

- rebuild dist untuk versi 1.5.358 (`f8db84d`)
- rebuild dist (mark outbox + job harian 09:00) (`a38730c`)

## 2026-12-07

### ✨ feat

- mark Readmisi & Pulang Sendiri di M-KLAIM + hint deteksi otomatis (`97b6a0f`)

### 🐛 fix

- jangan salah map field RS ke nama pasien saat override cetak PA (`3400ce7`)
- bullet bertingkat tampil seperti Word + indent manual > (`28f09f0`)

### 🧹 chore

- rebuild dist untuk versi 1.5.356 (`8ca80a4`)

## 2026-12-05

### ✨ feat

- panduan simbol input PA + ICD-O rata kiri (`b82548d`)

### 🐛 fix

- rapikan bullet bertingkat & hanging indent cetak PA (`542e941`)
- jangan paksa dash otomatis pada catatan/saran PA (`46add8d`)

## 2026-12-03

### ✨ feat

- add PA rich text mixed lists (`2e0d181`)

### 📌 misc

- samakan SARAN dengan format simbol CATATAN (`4fe09e2`)
- perkuat split CATATAN dan render samping judul (`5c003a8`)
- paksa section-catatan flex untuk CATATAN samping judul (`eed6d92`)
- rapikan layout CATATAN samping judul (`a7b37a7`)
- tampilkan CATATAN samping judul dengan daftar dash (`badddcd`)
- tampilkan nilai Catatan dan ICD-O di samping judul (`0ab993d`)
- perketat hint PA, panduan, dan dukung marker --- (`66d680a`)
- tambah panduan input PA dan flush baris DD setelah paragraf (`804273c`)
- rapikan judul Catatan/Saran/ICD-O dan baris kosong cetak PA (`c800c92`)
- tambah placeholder petunjuk input PA (`e0aa290`)
- hapus bersih rich editor input PA (`6570d81`)
- ganti rich editor PA ke textarea toolbar dan parser marker (`c001683`)
- bold baku Kesimpulan/Catatan/Saran/ICD-O dan bersihkan stray markdown (`500d279`)
- ambil raw HTML section PA dari input-hasil saat cetak (`963a546`)
- perbaiki newline dan trailing br rich editor di cetak PA (`4f658da`)
- perbaiki baris kosong rich editor pada cetak PA (`54a984b`)
- samakan hanging indent numbering Romawi di cetak PA (`a7a77d3`)
- kunci posisi rich editor PA dan tambah tombol baris baru (`f1d4f04`)
- perbaiki posisi rich editor Saran/Catatan form atas PA (`38a08bb`)
- aktifkan rich editor Saran dan Catatan input PA (`e3f4c8d`)
- rapikan baris kosong rich editor dan format Catatan/Saran (`8d59c86`)
- render rich editor dan hanging indent Kesimpulan (`bf0df71`)
- rapikan indentasi sub-poin hasil PA (`4ad868d`)
- perbaikan block I. (`9ef78c9`)

## 2026-12-01

### ✨ feat

- redesign antrian poliklinik display + ketersediaan bed display (`146ff57`)

## 2026-11-28

### ✨ feat

- **mKlaimMarks** — 1 tombol TANDAI + dropdown ke atas di footer detail klaim (`b06bbbb`)
- **randomKodeGenerator** — format RWJ/RWI/LAB sesuai permintaan (`4704661`)
- **randomKodeGenerator** — tombol kode acak unik di form layanan & pemeriksaan lab (`35f7095`)

### 🧹 chore

- hapus fitur billingAdjustment (source, config, manifest, dist) (`18fd4d6`)

## 2026-11-26

### ✨ feat

- **billingEditTools** — autocomplete tampilkan kelas & harga Rupiah (`f700f9c`)
- **billingEditTools** — toggle di toolbar, autocomplete tarif & id_billing presisi; antrol log ke Reports (`7fbf02c`)
- **billingEditTools** — UI modal sendiri + verify BPJS klaim penuh via fetch (tanpa redirect) (`9bf7ded`)
- **billingEditTools** — panel toggle ⚡ + modal edit billing sesuai prototipe (`8f6acc3`)
- **billingEditTools** — batal verif & edit billing langsung di detail M-KLAIM (`6d6f2c7`)
- **cpptReader** — auto ceklist Pilih Obat Kronis BPJS + tombol Ceklist Semua (`89c09a3`)

### 🐛 fix

- review 4 lanjutan — anti-stale autocomplete/iframe, dedupe storage, CSRF batal-verif (`298d981`)
- deep review 4 — verif guard, norm/verified, observer gate, log antrol senyap (`349db56`)
- **billingEditTools** — samakan pilih tarif dengan form asli (tanpa harga/total & diskon pada baris existing) (`3d4707b`)
- **paLabPrint** — Kesimpulan rata kiri tanpa indent penomoran (`ec5025d`)
- **antrolKirim** — baca body QUEUE_API sekali — hentikan 'body stream already read' (`df848e2`)
- **paLabPrint** — sejajarkan penanda romawi majemuk & tanpa spasi di Kesimpulan (`2bee8fc`)

### 🔙 revert

- **paLabPrint** — kembalikan kode print lab PA sebelum perubahan Kesimpulan (`e756011`)

### 🎨 style

- **billingEditTools** — ganti ikon toggle ke 💰 (`316e0c6`)

## 2026-11-24

### ✨ feat

- **ui** — redesign popup & sidepanel — 2 tab, kontekstual fitur, pills, WIG fixes (`e16bd10`)
- consolidated mark features + feature search in popup/sidepanel (`caf1607`)
- **pindahOperasi** — dukung detail endoskopi & cathlab (endpoint simpan per halaman) (`9921598`)

### 🐛 fix

- deep audit 3 — filtered index, message channel, batch upload name, restart/retry guard (`03a7ee1`)
- deep audit 2 — tombstone persist, resume patient guard, messaging gates, page context (`93b41c6`)
- deep review — migrate fold, QR mapping, tab context, URL id, toast timer (`5f74af9`)
- robust — QR decode guard, pindah onclick listener, mark migrasi, toggle rollback, context tab filter (`7fc4c8d`)
- **resumeRanapTab** — deteksi id_resume_inap dari form fallback (hilangkan warning palsu) (`d587bc7`)
- **mKlaimPrint** — rapikan jarak antar baris cetak — nl2br spacer + line-height 1.2 (`6efdfb8`)
- **pindahOperasi** — rollback status Selesai ke Belum Dilaksanakan di endoskopi & cathlab (`0abfd8f`)

## 2026-11-23

### ✨ feat

- **mKlaimPrint** — Resume — branch Rajal vs Ranap dengan field berbeda (`9ac4749`)
- **mKlaimPrint** — Anestesi — skor & vitals dari input, regression test happy-dom (`1ba4a86`)
- **mKlaimPrint** — Konsultasi — BAGIAN I/II, tujuan checkbox, normalisasi jam/typo, dugaan fallback, demografi (`bb2ed38`)
- **mKlaimPrint** — redesign Laporan Anestesi RM.21 jadi 2 halaman A4 (`31cc140`)
- **mKlaimPrint** — redesign Laporan Operasi jadi grid RM.20 1 halaman (`6d6e335`)
- **mKlaimPrint** — Surat Kontrol pakai sheet BPJS identik SEP (`0b74d2d`)
- **mKlaimPrint** — RM.19A ruang tanda tangan kosong saat QR tidak ada (`e01a7e1`)
- **mKlaimPrint** — RM.19A hapus timestamp, TTD label-barcode-nama, paragraf & saksi terstruktur (`9202860`)
- **mKlaimPrint** — redesign RM.19A dari 4 tabel asli (info, checklist, pernyataan, saksi) (`d9d06d2`)

### 🐛 fix

- **mKlaimPrint** — Resume — parser Label|:nilai, vital, rujukan/KB, ICD9, tanggal keluar (`1ed0bfd`)
- **mKlaimPrint** — pulihkan tombol rotasi 90° lampiran di jalur tab-langsung (`10af06a`)
- **mKlaimPrint** — Anestesi — QR peran benar, cek arah, chart base64, spinal, formFields multi-pasangan (`f84dca5`)
- **mKlaimPrint** — Anestesi — cek radio dua arah + tabel persiapan/penyakit/instruksi dari sel sendiri (`630125d`)
- **mKlaimPrint** — Anestesi — lengkapi nilai (demografi lintas-section, medikasi/cairan, napas, tanggal) (`850cbed`)
- **mKlaimPrint** — formFields — dukung format 'Label : nilai' (Anestesi) + nilai mengandung ':' (`459f429`)
- **mKlaimPrint** — Operasi — temukan sel Uraian Pembedahan langsung (bukan baris pembungkus luar) (`e7e79ec`)
- **mKlaimPrint** — Operasi — pecah uraian pembedahan per kalimat (newline hilang saat scrape) (`4465742`)
- **mKlaimPrint** — Operasi — ekstraksi Nama Pasien (label 'Nama' di header) (`9935a59`)
- **mKlaimPrint** — Rincian Biaya footer — 'Yang Menerima' di atas QR, '(Petugas Billing / Kasir)' di bawah (`c305d0b`)
- **mKlaimPrint** — TTD SPRI diposisikan di kanan (`9f9f061`)
- **mKlaimPrint** — urutan TTD RM.05 — label di atas QR, nama di bawah (`72f40af`)
- **mKlaimPrint** — fallback QR DPJP Surat Kontrol dari SEP/Resume (`51faf1a`)
- **mKlaimPrint** — tanda tangan Mengetahui Surat Kontrol = DPJP (`104aa16`)
- **mKlaimPrint** — Surat Rencana Kontrol isi sesuai cetakan asli (`2261afc`)
- **config** — on/off fitur & sakelar global benar-benar berlaku (`0b0ef07`)
- **mKlaimMarks** — mark bar ikut toggle aktif/nonaktif tiap fitur (`715bea0`)
- **mKlaimMarks** — + Mark jangan muncul di kalender datepicker (`827996d`)
- **paLabPrint** — decode simbol ± = ≥ ≤ dari input form labor PA (`7ad7295`)
- **batchUpload** — NORM halaman didahulukan — Auto-Crawl ORA-02291 FK2 (`cffcf4a`)
- **test** — CI tidak baca file referensi di docs/evidence (gitignore) (`ab422d1`)
- **inputHasilPa** — fallback id permintaan tanpa warning menyesatkan (`7de86a6`)
- **paLabPrint** — decode entity &lt;/&gt; pada teks medis hasil scrape (`b10a7d7`)
- **mKlaimPrint** — RM.19A bersihkan artefak SIMRS & ejaan mediko-legal (`3cce138`)

### ♻️ refactor

- **mKlaimPrint** — redesign Bon Makan, Uji Fungsi, Permintaan Terapi dari form asli (`6cc6842`)
- **mKlaimPrint** — hapus kode formulir kanan atas (RM.20 dll) yang penomorannya salah (`bac9729`)
- **mKlaimPrint** — Konsultasi — hapus footer TTD (QR tidak pernah ada) (`3d2d7de`)
- **mKlaimPrint** — Operasi — hapus tebakan pemisah uraian, semua baris jadi langkah bernomor (`a46e504`)
- **mKlaimMarks** — 1 tombol + popover + multi-chip untuk ke-6 mark (`bb5c06f`)

### 📝 docs

- **mKlaimPrint** — buang sebutan Tanggal Cetak dari komentar Surat Kontrol (`d3cbc03`)
- rapikan struktur folder — pisahkan dokumen tracked & bukti lokal (`8abf1c3`)

### 🎨 style

- **mKlaimPrint** — Anestesi — hapus border kotak QR TTE (`47d7ce7`)
- **mKlaimPrint** — Anestesi & Konsul — rapikan header span-2, TTE tanpa kotak/underline (`ad300d2`)
- **mKlaimMarks** — micro-polish mark bar — label count, chip ramping, popover anti-potong (`65d5b93`)

### 🧹 chore

- bump versi 1.5.275 (redesign Laporan Anestesi) [skip ci] (`970b633`)
- bump versi 1.5.274 (redesign Laporan Operasi) [skip ci] (`5456586`)
- **changelog** — sync dist SPRI (`443d6e2`)
- **dist** — sync mKlaimPrint — TTD SPRI kanan (`51514b5`)
- bump versi 1.5.273 (TTD SPRI kanan) [skip ci] (`622721d`)
- **changelog** — sync entri urutan TTD RM.05 (`1dd3258`)
- bump versi 1.5.271 (urutan TTD RM.05) [skip ci] (`282b9e4`)
- **changelog** — sync entri fallback QR DPJP (`233a4a3`)
- bump versi 1.5.270 (fallback QR DPJP) [skip ci] (`79d526b`)
- **changelog** — sync entri TTD DPJP Surat Kontrol (`20ff88f`)
- bump versi 1.5.269 (TTD DPJP Surat Kontrol) [skip ci] (`cde398a`)
- **changelog** — sync komentar Surat Kontrol (`e5a429c`)
- **changelog** — sync entri Surat Rencana Kontrol (`77a5630`)
- bump versi 1.5.268 (Surat Rencana Kontrol) [skip ci] (`2c84b19`)
- **changelog** — sync entri Surat Kontrol (`14b09ea`)
- bump versi 1.5.267 (Surat Kontrol sheet SEP) [skip ci] (`de85982`)
- **changelog** — sync entri on/off config (`b0ca599`)
- **changelog** — sync entri gate mark bar (`d8c6663`)
- bump versi 1.5.265 (gate mark bar) [skip ci] (`c46d301`)
- **changelog** — sync entri micro-polish mark bar (`cb8c33a`)
- bump versi 1.5.264 (micro-polish mark bar) [skip ci] (`083ae53`)
- **changelog** — sync entri scope mark bar (`7a437d0`)
- bump versi 1.5.263 (scope mark bar) [skip ci] (`d8cabff`)
- **changelog** — sync entri unified mark bar (`6c313b0`)
- bump versi 1.5.262 (unified mark bar) [skip ci] (`4e80d1a`)
- **changelog** — sync entri simbol PA (`1ebf45a`)
- bump versi 1.5.261 (simbol PA) [skip ci] (`28be175`)
- **changelog** — sync marker fix NORM Auto-Crawl (`d1d6a53`)
- **changelog** — sync entr fix NORM Auto-Crawl (`7b47b1c`)
- bump versi 1.5.260 (fix NORM Auto-Crawl) [skip ci] (`de883a8`)
- **changelog** — sync entr rapikan docs (`14ae23b`)
- **changelog** — sync entr fix CI test (`928a10e`)
- **changelog** — sync entr inputHasilPa fallback (`9968452`)
- **changelog** — sync entr decode tanda lab (`cc74406`)
- **changelog** — sync entr ruang TTD RM.19A (`e6ad15f`)
- **changelog** — sync entr RM.19A terstruktur (`b8a5713`)
- **changelog** — sync entr cleanup RM.19A (`48e18a5`)
- **changelog** — sync entr redesign persetujuan tindakan (`8d802de`)

## 2026-11-22

### ✨ feat

- **mKlaimPrint** — redesign risiko jatuh — ringkasan skor terpilih + kategori (`6552805`)
- **mKlaimPrint** — redesign risiko jatuh anak/dewasa mengikuti tabel asli (rowspan) (`6c5d03b`)
- **mKlaimPrint** — loading state pada tombol Cetak Rapi M-KLAIM (`f1f7fd7`)
- **mKlaimPrint** — redesign X. Planning / Terapi terintegrasi (parse advis Kardiologi/Paru) (`0a60868`)
- **mKlaimPrint** — redesign section X. Planning / Terapi terintegrasi (`a6522e9`)
- **printDossier** — tambah tombol scroll naik/turun; radiologi/konsul tab tampilkan semua entri (`79019cb`)
- **mKlaimPrint** — IGD checkbox -> nilai terpilih, kolom rapi, planning/disposisi terpisah (`1821e8f`)
- **mKlaimPrint** — IGD checkbox -> nilai terpilih, kolom rapi, planning/disposisi terpisah (`a292de8`)
- **mKlaimPrint** — pisahkan kembali Triage & Pengkajian IGD, redesign IGD tanpa gambar (RM.02) (`5f61c0b`)
- **mKlaimPrint** — IGD redesign ulang mengikuti RM.02/IGD (TTV banding, anamnesis, Morse) (`9d5ca2d`)
- **mKlaimPrint** — redesign RM.19A Persetujuan Tindakan Kedoksteran (`aea54f0`)
- **mKlaimPrint** — redesign RM.02 IGD & triase, konsul/radiologi multi-lembar (`9633f71`)
- **mKlaimPrint** — konsul & radiologi multi-entri terpisah, redesign pengkajian IGD (`ded436d`)

### 🐛 fix

- **mKlaimPrint** — temukan tabel risiko jatuh dari baris data (bukan judul di luar tabel) (`ddd0a94`)
- **mKlaimPrint** — FLACC baris TOTAL span 4 kolom, angka sejajar NILAI (`c53b161`)
- **mKlaimPrint** — TRIASE parse kolom PILIH/SKALA/KET/RESPON sejajar (`7e75f11`)
- **mKlaimPrint** — trim planning text, hapus header berulang halaman 2 (`cb97827`)
- **mKlaimPrint** — TRIASE tabel pakai triase rows (bukan string) agar tidak crash (`d4b520e`)
- **mKlaimPrint** — kolom TRIASE & FLACC total rapi (header/body sejajar) (`f068633`)
- **mKlaimPrint** — rm.19A QR tanda tangan pakai src dengan quote benar (`15294a9`)
- **mKlaimPrint** — triage tidak dirender section ganda — gabung penuh ke IGD (`c71c2a1`)
- **mKlaimPrint** — Triage/Konsul/Radiologi TTD, hapus Kota Jambi, QR tagihan (`4c5878f`)

### ⚡ perf

- **mKlaimPrint** — sampel canvas kosong di probe sendiri, hindari warning Canvas2D (`3eba7e4`)

### 🧹 chore

- **changelog** — sync entr ringkasan risiko jatuh (`b34e861`)
- **changelog** — sync entr fix tabel risiko jatuh (`9212d8a`)
- **changelog** — sync entr FLACC total span (`364364d`)
- **changelog** — sync entr redesign risiko jatuh (`369249c`)
- **changelog** — sync entr fix triase kolom (`245adb2`)
- **changelog** — sync entr trim planning/header (`b0e0cd4`)
- **changelog** — sync entr fix triase rows (`5969022`)
- **changelog** — sync entr loading print klaim (`9f5b7d1`)
- **changelog** — sync entr kolom triase/flacc (`a4468a0`)
- **changelog** — sync entr redesign planning/terapi (`d1f143d`)
- **changelog** — sync entr redesign planning/terapi (`490d1d4`)
- **changelog** — sync entr scroll & tab filter (`00419ae`)
- **changelog** — sync entr pemisahan triage-IGD (`8cd04cd`)
- bump versi 1.5.258 (RM.19A redesign + TRIASE-IGD merge) (`48d07b9`)
- **changelog** — sync entr rm.19A QR fix (`5101f66`)
- **changelog** — sync entr RM.19A redesign (`fa7f0f9`)
- **changelog** — sync entri gabung triage-IGD (`9468d3d`)
- **changelog** — sync entri redesign IGD & triase (`38d1c8d`)
- **changelog** — sync entri mKlaimPrint (feat multi-entri + perf canvas) (`9ba2079`)

## 2026-11-21

### ✨ feat

- **mKlaimPrint** — QR TTD di semua section, hapus spacer saat QR tersedia (`c3fd523`)
- **mKlaimPrint** — QR pasien & DPJP di SBPK/Rincian Biaya dari data asli (`c030655`)
- **mKlaimPrint** — SBPK pakai diagnosa & dokter penanggung dari tabel asli (`3c16d67`)
- **mKlaimPrint** — lengkapi SEP — QR code, kelamin & item kunjungan terpisah (`ccd5a9f`)
- **mKlaimPrint** — logo BPJS resmi & satukan margin @page A4 portrait 12mm (`11f6f1d`)
- **mKlaimPrint** — alternatif tab dossier via blob: & document.write (`4807f59`)
- **mKlaimPrint** — sheet SEP BPJS VClaim + 14 formulir RM dedicated (`edb4273`)
- **mKlaimPrint** — redesign Pengkajian IGD — triase, FLACC, risiko jatuh, tindakan (`4f55ab8`)
- **mKlaimPrint** — redesign section Triage IGD — pengkajian awal terstruktur (`357d061`)
- **mKlaimPrint** — redesign RM.08 Radiologi — hasil pemeriksaan terstruktur (`d874b61`)
- **mKlaimPrint** — redesign RM.07 Telaah ikut format telaahResepPrint (data scrape) (`aaf9239`)
- **mKlaimPrint** — redesign Section RM.06 (Resume) — ringkasan pulang (`849b335`)
- **mKlaimPrint** — buka dossier via extension page print-berkas-klaim (tahan refresh) (`9aee17d`)
- **mKlaimPrint** — footer ringkasan Rincian Biaya ala contoh billing BPJS (`d0a5339`)
- **mKlaimPrint** — redesign RM.05 Rincian Biaya — tanpa tanggal/VER, agregasi frek obat (`7b41728`)
- **shortcutButtons** — tambah tombol Cetak Rapi M-KLAIM (tanpa icon) (`8e0912f`)
- **mKlaimPrint** — logo asli di kop surat & matikan auto-print tab cetak (`c15b288`)
- **mKlaimPrint** — redesign Section RM.02 (SBPK) — parser 2 pass, hapus formatSbpkActions (`d856973`)
- **mKlaimPrint** — redesign Section RM.03 (SPRI) — vital, fisik/catatan, diit (`aab730f`)
- **mKlaimPrint** — replikasi Section RM.01 (SEP) sesuai referensi (`73bfa31`)

### 🐛 fix

- **mKlaimPrint** — rapikan TTD/QR banyak section, entity & format radiologi/lab/konsul (`dd83992`)
- **shortcutButtons** — fallback tombol Cetak Rapi di halaman detail (`dedaf7e`)
- **mKlaimPrint** — SBPK pakai cells (ReferenceError c tidak terdefinisi) (`22adc21`)
- **mKlaimPrint** — expertise radiologi pertahankan baris baru asli (`fab8f3b`)
- **mKlaimPrint** — peserta SEP tak menelan seluruh teks dari judul (`0e84800`)
- **mKlaimPrint** — field Peserta tidak menangkap Nama Peserta di SEP (`99b413a`)
- **mKlaimPrint** — SEP hanya sheet BPJS — hapus blok INA-CBG & nama ganda di ttd (`bf9188c`)
- **mKlaimPrint** — grid() terima string baris — perbaiki body.join is not a function (`c1de84a`)
- **mKlaimPrint** — fallback dossier lokal via iframe saat background gagal (`cf74d63`)
- **mKlaimPrint** — SEP field scrape, alamat lintas-section & print self-healing (`5cfbd9a`)
- **mKlaimPrint** — RM.07 ambil Ruangan/Poli, Tanggal, Jam dari detail klaim (`4dc4416`)
- **mKlaimPrint** — RM.07 lengkapi data pasien/dokter & samakan grid telaahResepPrint (`02c7a16`)
- **mKlaimPrint** — kirim HTML ke background (hindari Extension context invalidated) (`a0000a8`)
- **mKlaimPrint** — buka dossier lewat background tabs.create (Brave ERR_BLOCKED_BY_CLIENT) (`53948dd`)
- **mKlaimPrint** — seragamkan newline jadi <br/> rapat, baris kosong tetap (`a091e04`)
- **mKlaimPrint** — pertahankan baris baru pada value SPRI (`e28d820`)
- **mKlaimPrint** — perbaiki ID field cover & kode section RM sesuai produksi (`0de750e`)
- **penerimaan** — tampilkan kembali kolom No Antrian di daftar resep (`52e8515`)

### 🔙 revert

- **mKlaimPrint** — kembali ke dossier tab halaman ekstensi (tanpa overlay/blob) (`9580894`)

### ⚡ perf

- **mKlaimPrint** — buka dossier langsung via tab kosong (jalan cepat) (`fd459d0`)

### 🎨 style

- **mKlaimPrint** — rapikan jarak QR SEP — hapus sep-sig-space & sep-sig-line (`5fa8509`)
- **mKlaimPrint** — TTD SEP hanya pasien di kanan + font isi seragam (`6b6d739`)
- **mKlaimPrint** — hapus tanggal Kota Jambi dari TTD SBPK (`e41ac9f`)
- **mKlaimPrint** — ukuran judul SEP disamakan dengan nama RS (`2847f3a`)
- **mKlaimPrint** — judul SEP & nama RS ke pojok kanan atas (`52472f1`)
- **mKlaimPrint** — footer TTD SEP di-center di blok kiri/kanan (`e4ad655`)
- **mKlaimMarks** — samakan tombol mark footer detail dengan Telaah/Partial (`591b8e8`)
- **mKlaimMarks** — samakan tombol mark dengan tombol Pre-op/Verif/Detail (`98dfd91`)

### 🧹 chore

- **policy** — kosongkan ExtensionSettings staging (hapus force_installed) (`af3b920`)
- **changelog** — sync entri alternatif tab dossier (`2bae6b8`)
- **dist** — sync mKlaimPrint — fallback dossier lokal (`5f6fe33`)
- **dist** — sync mKlaimPrint — audit fixes & self-healing print button (`600348f`)
- **dist** — sync mKlaimPrint — SEP BPJS + formulir RM dedicated (`60e1b39`)
- **mKlaimPrint** — sync dist setelah rebase (Pengkajian IGD) (`25d7426`)
- hapus fitur CPPT Search & Filter (`f08e87a`)

## 2026-11-20

### ✨ feat

- **mKlaimPrint** — replikasi persis Section RM.00 sesuai referensi (`38f9281`)
- **mKlaimPrint** — tata letak Lembar Kendali sesuai evidence (`6b0f029`)
- **mKlaimPrint** — redesign dossier monokrom & telaah resep (`30f329c`)
- **mKlaimPrint** — catatan pemeriksaan lintas berkas, kolom Ver tabel, alat rotasi/hapus lampiran (`0a8a2b4`)
- **mKlaimPrint** — lembar kendali berkas (halaman 1) + filter canvas kosong/hitam + header tabel berulang (`5a7e6e9`)
- **mKlaimPrint** — dossier cetak A4 semua section + tombol di action bar + dialog tutup (`fee3727`)
- **mKlaimMarks** — mark Labor/Radiologi/Batal Berobat (tombol+badge, sinkron pusat generik) (`f408ac3`)

### 🐛 fix

- **mKlaimPrint** — hilangkan inline script (CSP), pasang handler dari opener (`99f5ce7`)
- **config** — pindah storage.sync -> local (quota 8KB/item) + migrasi sekali dari sync (`74dad0a`)
- **mKlaimPrint** — pindahkan tombol cetak ke paling akhir action bar bawah (`5917756`)
- **mKlaimPrint** — rapikan nilai radio/checkbox & buang kolom kosong tabel Rincian Biaya (`f6eacef`)
- **mKlaimPrint** — amankan data input/textarea + PDF canvas & perbaiki dedup section (`d143d88`)

### 🎨 style

- **mKlaimPrint** — format formal RS — hilangkan card/border kotak, garis heading + baris saja (`a4eb573`)

## 2026-11-18

### 🐛 fix

- **paLabPrint** — penanda Romawi ikut bold pada section bold (Kesimpulan) (`ad1b2e4`)
- **paLabPrint** — rapatkan jarak paragraf baris kosong (14px/14pt -> 4px/4pt) (`c5e8e5b`)
- **paLabPrint** — baris pengantar (diikuti enter) rata kiri, tanpa enter tetap mengikuti indent (`0321f91`)
- **paLabPrint** — penanda Romawi di left:0 padding box (sebelum -2ch bikin dobel offset) (`7d14c23`)
- **paLabPrint** — kurangi offset penanda Romawi (3ch -> 2ch) agar tidak keluar jalur (`965ee79`)
- **paLabPrint** — sejajarkan teks setelah penomoran dengan teks tanpa penomoran (Makroskopik) (`df5d796`)
- **paLabPrint** — kurangi lebar indent penanda Romawi (4ch -> 3ch) (`741f542`)
- **paLabPrint** — indent penanda Romawi tetap (posisi absolut) agar teks paragraf sejajar (`f560259`)
- **paLabPrint** — pulihkan 'I.' yang dihilangkan server pada Mikroskopik, tetap jaga baris pengantar ':' (Makroskopik) (`11af549`)
- **paLabPrint** — jangan auto-tambah 'I.' + hanging indent konsisten (Makroskopik/Mikroskopik) (`9c9d17b`)

### 🧹 chore

- hapus fitur Total Pasien Rajal (file, config, manifest, build, test) (`80087a3`)

## 2026-11-14

### ✨ feat

- **pasienRajalCounter** — counter Total Resep (Sudah/Belum Diterima) + modal daftar pasien (`11f1ce2`)

### 🐛 fix

- **pasienRajalCounter** — sembunyikan kotak Rajal/Ranap untuk role apotek (gate per role) (`ecae14c`)

## 2026-11-13

### ✨ feat

- toggle Detail Kunjungan terpisah + hapus fitur Sembunyikan Telaah Resep (Depo Ranap) (`d9ec18e`)
- **pasienRajalCounter** — tambah box 'Dengan Resep' (hitung semua halaman paginate) (`9b68007`)
- **pasienRajalCounter** — tambah total pasien ranap (belum/sudah discharge) (`ffef4bf`)
- cpptReader tampilkan riwayat kunjungan + tambah pasienRajalCounter di penerimaan (`4a18ec1`)
- **cpptReader** — tombol Detail Kunjungan di sebelah Baca CPPT (`3844ed7`)

### 🐛 fix

- **pasienRajalCounter** — lazy hover hitung resep (tidak ganggu page load) (`275c4c0`)
- **pasienRajalCounter** — tooltip per angka (belum/selesai/bayar) tampilkan jumlah dengan resep (`c3333c6`)
- **pasienRajalCounter** — tooltip hover pada angka Dengan Resep (`02ea8aa`)
- **pasienRajalCounter** — ambil total dari teks 'Jumlah Total' (bukan hitung <tr> halaman) (`6d313b9`)
- **pasienRajalCounter** — kirim X-Requested-With agar endpoint admisi mengembalikan data untuk role apotek (`3738f7d`)
- **gate** — toggle popup/sidepanel langsung berlaku untuk semua fitur (`3f14f88`)

### 🔙 revert

- **pasienRajalCounter** — kembalikan layout fieldset bertumpuk (seperti semula) (`f0308bb`)

### 🎨 style

- **pasienRajalCounter** — flex sejajar, wrap jika sempit (`3be0af1`)
- **pasienRajalCounter** — rajal & ranap sejajar 2 kolom grid (`8512cb6`)

## 2026-11-12

### ✨ feat

- **resepAsliPrint** — checklist telaah resep & obat pakai daftar baku (setara telaah) (`73b49fa`)
- **cpptReader** — toggle popup/sidepanel berlaku seketika (tanpa reload) (`7456235`)
- **cpptReader** — tombol Baca CPPT di detail/edit resep (gabung section Antrian Farmasi) (`095d9c5`)

### 🐛 fix

- **telaahResepPrint** — urutan, satuan, dan embalage racikan sesuai form (`c10e061`)
- **resepAsliPrint** — lengkapi obat (aturan pakai) & data pasien/dokter dari detail + density compact (`87c9047`)
- **resepAsliPrint** — scrape obat hanya tabel R/N + gate unit apotek ranap + hide telaah-resep (`9583858`)
- **resepAsliPrint** — hapus gate isResepAsliAllowed agar redesign selalu jalan di cetak-resep-asli (`8b26482`)

### ♻️ refactor

- **resepAsliPrint** — hapus grid lampiran (Srt. Rujuk Balik | Surat Iter | Hasil Lab) (`da14dc2`)

### 🎨 style

- **telaahResepPrint** — label Embalage -> Sediaan Racikan (`da8163f`)
- **resepAsliPrint** — samakan tier font dengan telaahResepPrint (`68a2ea5`)
- **resepAsliPrint** — label metadata pasien & dokter hijau + bold (`3d7f87d`)

### 🧹 chore

- rebuild dist (resepAsliPrint gate removed) (`b49f862`)

## 2026-11-10

### ✨ feat

- **igdPukulAutofill** — tambah toggle on/off di popup & sidebar (gate via data-ext-igd-pukul) (`0e8941d`)
- **igdPukulAutofill** — auto-fill waktu sekarang + fix deleteElementObat selector (Rajal/Ranap IGD) (`7d287f1`)
- **visiteKonsul** — simpan lokal dulu + antrian pending + tombol Sinkron (offline-resilient) (`e68c87c`)

### 🐛 fix

- **igdPukulAutofill** — kembalikan datetime-local (picker native) + anti-reset blur + auto-fill (`0fed5f4`)
- **igdPukulAutofill** — kolom Pukul jadi input teks biasa (hindari reset datetime-local) + auto-fill (`ec77bff`)
- **visiteKonsul** — fallback native button ber-styling saat ext-btn tidak terdaftar (`8a6de99`)
- **visiteKonsul** — guard registrasi custom element + fallback native input (cegah crash 'reading get') (`816bf5b`)
- **visiteKonsul** — tampilkan galat API visite-konsul (503) di banner + kotak pencarian dokter, bukan gagal senyap (`0ed6948`)
- **visiteKonsul** — card di bawah judul HALAMAN UTAMA + tombol Simpan eksplisit per bagian (`ff6ef6c`)

### ♻️ refactor

- **visiteKonsul** — tombol & input pakai shared UI components (ext-btn, ext-input) (`0a9d851`)

### 🧹 chore

- hapus fitur igdPukulAutofill (revert) (`dab9ed0`)
- remove trigger.tmp (`8b4365e`)
- trigger production deploy (`7c9cc50`)
- rebuild dist (igdPukulAutofill manifest + sourcemap) (`c627613`)

## 2026-11-07

### 🐛 fix

- **pa-print** — label Cara Peroleh menjadi Cara Perolehan (cetak + Word + form input) (`96ce554`)

## 2026-11-06

### ✨ feat

- **mKlaimPrint** — daftarkan fitur Cetak Rapi M-KLAIM ke manifest + build (`c9965a8`)

### 🐛 fix

- **toolbar** — tombol Edit Resume Rajal ke /rj (daftar), bukan langsung form rm-rawat-jalan-new (`333393d`)
- **pa-print** — ICD-O/Catatan/Saran menyatu pakai grup Isi (pensiun grup ICD-O) (`62d3996`)
- **pa-print** — Saran/Catatan header+isi ikuti grup Isi (menyatu, pensiun grup Catatan) (`5591ebe`)
- **pa-print** — header Makroskopik/Mikroskopik/Kesimpulan pakai garis bawah (`29b113e`)
- **pa-print** — hapus garis bawah header isi (layar + Export Word) (`23d7ae0`)
- **pa-print** — Saran side-by-side seperti Catatan; 1 baris tanpa dash (`674e23a`)
- **gate** — pindahOperasi dapat toggle + banner antrian farmasi senyap saat OFF (`58c4caa`)
- **visiteKonsul** — scope ke halaman utama + gate config & role idg (`1432385`)

### 🧹 chore

- hapus 5 file mati + lengkapi FALLBACK_FEATURES 12 key (Hapus antrianFarmasiDisplay/billingFilterPersistence/farmasiBridge/farmasiIssue/antrianFarmasiTotal; test purification guard pensiun karena file target dihapus) (`590888b`)
- **dist** — sync mKlaimPrint + pindahOperasi gate (v1.5.189) (`fe7c6c6`)
- **dist** — sync versi 1.5.187 (`b60292f`)
- **dist** — sync (visiteKonsul scope + role igd) (`4b7a3a5`)

## 2026-11-04

### ✨ feat

- add visiteKonsul feature for manual input of doctor visits and consultations (`5dd9fd5`)
- **batchUpload** — hapus tombol Analisis File — auto-deteksi langsung saat pilih/drop file (`d4900a0`)
- **batchUpload** — ganti Mode Manual (Paste URL) dengan dropzone upload file (`9092c57`)

### 🐛 fix

- **batchUpload** — Ulangi hanya kirim dokumen yang gagal/belum pasti (`6d94a6f`)
- **batchUpload** — NORM dari halaman + sukses hanya dibuktikan daftar dokumen (`3dbf78b`)

### 🧹 chore

- **dist** — sync (v1.5.186) (`7a717ec`)
- **dist** — sync (`75d2716`)
- **dist** — sync (v1.5.185) (`628e6cc`)
- **dist** — sync (`dda5ae1`)
- **dist** — sync (`751aada`)
- **dist** — sync (`bc57291`)

## 2026-11-03

### ✨ feat

- **batchUpload** — tambah mode Upload File (pilih dari komputer) (`eee8f61`)
- **batchUpload** — hapus banner 'berkas tidak tampil di halaman' (`1c02e33`)
- resepAsli samakan style telaah + gate depo ranap/RI-IGD + sembunyikan telaah resep depo ranap (`bb9eddb`)
- resepAsli samakan style telaah + gate depo ranap/RI-IGD + sembunyikan telaah resep depo ranap (`be3e071`)

### 🐛 fix

- **antrolKirim** — sembunyikan log 'message channel closed' (noise, retry otomatis) (`2982440`)
- **toolbar** — jadwal render lebih tangguh + log diagnostik (idempotent, coba ulang 3s) (`fcbc44e`)
- **batchUpload** — bukti berkas tampil dari DOM + semua section, bukan partial file-upload (`791d730`)
- **batchUpload** — reset signal abort tiap aksi + banner berkas tak tampil (`a84d33b`)
- hindari substring 'lab' di nama upload + daftar lengkap dokumen di halaman detail (`7db3db9`)

### 🧹 chore

- **dist** — sync (`4df5c60`)
- **dist** — sync (`b9ec7bf`)
- **dist** — sync (`7044b20`)
- **dist** — sync (`a3d51c3`)
- **dist** — sync versi 1.5.178 (`a29c7f0`)
- **dist** — sync versi 1.5.177 (`2acc05d`)
- **dist** — sync versi 1.5.176 (`af80780`)

## 2026-10-30

### ✨ feat

- registrasi fitur resepAsli ke build.mjs, background.ts, manifest.json (`ff6417f`)
- tambah fitur cetak resep asli rawat inap (resepAsliPrint.ts) (`6a572be`)
- **mKlaimPartial** — mark pasien partial sinkron lintas-PC (`99f36c0`)

## 2026-10-23

### 🐛 fix

- **resumeValidator** — toleransi inputan 2-tier (soft warning vs hard error) (`bfdbf71`)
- **mKlaimBulkVerif** — terapkan ulang filter halaman setelah reload (`a1f5010`)
- **mKlaimBulkVerif** — pulihkan filter pencarian lewat input DOM (`2dc3ec7`)

## 2026-10-22

### ✨ feat

- **pa-print** — isi ICD-O dan Catatan dibuat bold (`c7d05af`)

### 🐛 fix

- **mKlaimBulkVerif** — pertahankan filter pencarian saat reload setelah verif/batal verif (`c04e595`)
- **resume** — jangan timpa baseline 'last form' pada verif + dukung batal verif (`9b77cf7`)
- **ci** — pin React 19.3.1 agar npm ci tidak gagal (`cd69554`)

### 🧹 chore

- hapus fitur Laporan Kasir Time Integration (`b890e82`)
- **build** — sinkronkan dist dengan React 19.3.1 (`3f1b63b`)

### 📌 misc

- ci: publish Edge hanya saat digit minor (ke-2) berubah (`71a0a70`)

## 2026-10-21

### ✨ feat

- **pa-print** — grup font & spasi terpisah untuk ICD-O dan Catatan (`1dd7846`)

### 📌 misc

- Update import paths in popup.js and sidepanel.js to reference new chunk versions (`c39311e`)

## 2026-10-19

### 🐛 fix

- **batch-upload** — verifikasi lebih dalam — baris baru tak cocok, probe halaman klaim, jumlah baris (`0adf057`)
- **batch-upload** — sukses diverifikasi ke daftar dokumen, bukan diasumsikan (`b6d474d`)
- **batch-upload** — buang script New Relic dari pesan error respons HTML (`ce26f6b`)

### 🧹 chore

- **changelog** — entri verifikasi batch-upload (0adf057) (`93b777a`)
- **changelog** — entri verifikasi batch-upload (b6d474d) (`a98df95`)
- **changelog** — regenerasi untuk entri batch-upload 2026-10-19 (`b0bac2d`)
- **build** — sinkronkan versi dist/manifest.json ke 1.5.161 (`74b41d3`)

## 2026-10-15

### ✨ feat

- **pa-print** — isi Saran dan Catatan dibuat bold (layar + Export Word) (`aaee91d`)

## 2026-10-14

### ✨ feat

- **telaahResepPrint** — singkat header Surat Rujuk Balik jadi Srt. Rujuk Balik (`85280e4`)
- **telaahResepPrint** — pindah grid lampiran ke bawah t-admin, samakan ukuran t-admin, header tengah semua (`b2ed851`)
- **telaahResepPrint** — tambah grid 3 kolom Surat Rujuk Balik | Surat Iter | Hasil Lab + baris paraf manual (`4e80415`)

### 🧹 chore

- update version to 1.5.158 in manifest file (`e8879fd`)

## 2026-10-08

### ✨ feat

- **pa-print** — spasi baris bisa sampai 0.5 (lebih rapat) (`ce48d09`)
- **pa-print** — hanging indent poin + grup gaya Kesimpulan terpisah (`2f792ba`)

### 🐛 fix

- **pa-print** — 2-pass global max marker width & fix marker min-width (1. & XIII. sejajar sempurna) (`457ffd4`)
- **pa-print** — gutter container-level alignment (semua item polos & ber-marker rata vertikal) (`0631c96`)
- **pa-print** — gutter hanging indent terukur per section (XIII. sejajar) (`747524c`)
- **pa-print** — gutter hanging indent di container (teks sejajar vertikal) (`dfcb491`)

### 🧹 chore

- downgrade version to 1.5.157 in manifest and package files (`7e912d9`)

## 2026-10-07

### ✨ feat

- **pa-print** — panel tipografi dinamis 5 grup + simpan/reset (`3dcaec7`)

### 🐛 fix

- **pa-typo** — reset kembali ke default (deep-copy, anti shallow-copy) (`6d2290f`)
- **pa-print** — logika cetak + tipografi hanya di halaman print (`400ed2d`)

### 🧹 chore

- rebuild dist (fix reset tipografi) (`59cb65d`)
- rebuild dist (gate print-only) (`0ed906e`)
- rebuild dist (panel tipografi pa-print) (`132d2cc`)

## 2026-10-06

### ✨ feat

- **pa-print** — free text tanpa auto-camelcase di form input + footer ttd = isi (`92a8cd7`)
- **telaah-print** — ambil + tampilkan Catatan resep dari halaman detail (`08fab80`)
- **telaah** — tombol detail jadi 'Batal Telaah' saat sudah ditandai (`45537c6`)

### 🐛 fix

- **telaah-print** — Catatan dari envelope API, bukan scraping HTML (`5b95ebe`)

### 🎨 style

- **pa-print** — isi -1pt, info pasien -2pt (`fc3f1ae`)
- **pa-print** — font info pasien + isi -1pt lagi (`767954c`)
- **pa-print** — font isi -1pt lagi (kop/header tidak berubah) (`112a9a1`)
- **pa-print** — kop/header kembali seperti semula (`a52c6a4`)
- **pa-print** — rapatkan line-height + font -2pt + isi Kesimpulan bold (`c68ecee`)

### 🧹 chore

- rebuild dist (pa-print isi-1 info-2) (`d5afcc8`)
- rebuild dist (pa-print info+isi -1pt) (`3a63530`)
- rebuild dist (pa-print font -1pt) (`047a18a`)
- rebuild dist (kop kembali semula) (`460e18f`)
- rebuild dist (pa-print rapat + kecil + kesimpulan bold) (`46e113d`)
- kembalikan scripts/morbis-update-main.bat (update satu-klik main) (`9429ee9`)
- rebuild dist (catatan dari envelope API) (`7f6aa9e`)
- rebuild dist (catatan resep di print telaah) (`e02ca02`)
- rebuild dist (tombol detail Batal Telaah) (`f414e9b`)

## 2026-10-05

### ✨ feat

- **telaah** — badge kolom Status Revisi + konfirmasi detail + anti-sampah DOM (`e703bc3`)
- **telaah** — mark Telaah Berkas list + footer detail, konsep sama pre-op (`98761f7`)
- **pre-op** — unmark lintas-PC direkonsiliasi, semua PC tampil sama (`15183c8`)
- **pre-op** — poli ikut terkirim + backfill otomatis field lengkap (`0bab2d3`)
- **laporan** — tombol buka halaman polos tanpa prefill filter (`51b450a`)
- **pre-op** — realtime toggle now sends visit_datetime (`adc491d`)
- **pre-op** — send visit_datetime from M-KLAIM endpoint (`31a5228`)
- **pre-op** — fetch patient identity from M-KLAIM data endpoint (`6f77c3e`)
- **preop** — sinkron baca data lokal versi lama + badge belum-terkirim (`e6c0ac0`)
- **preop** — tombol Sinkron tampilkan jumlah belum terkirim (`0f49a60`)
- **preop** — hapus tombol Export PDF + sinkron dua arah + perbaiki identitas (`eb4585b`)

### 🐛 fix

- **glitch** — tulis DOM hanya bila berubah (scan/refresh/settle quiet) (`8e7f234`)
- **pre-op** — backfill/sync tak resurrect unmark lintas-PC (`10fa4a3`)
- **pre-op** — normalize visit_datetime format to ISO Y-m-d H:i:s (`2bf4ba6`)
- **pre-op** — prevent stale unmark wiping old marks + fix cross-PC toggle (`cbdae89`)
- **laporanLinks** — kirim ID unit sebagai id_poli, bukan nama saja (`b57a16a`)
- **antrolKirim** — hentikan polling saat konteks extension mati (`8896393`)

### 🎨 style

- **telaah** — tombol footer detail ukuran + biru samakan tombol MORBIS (`3c96a0a`)

### 🧹 chore

- rebuild dist (anti-glitch repaint guards) (`c7b6d5c`)
- rebuild dist (badge telaah + konfirmasi detail) (`dead5e9`)
- rebuild dist (tombol telaah footer biru Bootstrap) (`db9ec10`)
- rebuild dist (telaah berkas list + footer detail) (`fe3c2c9`)
- rebuild dist (anti-resurrect + reconcile unmark lintas-PC) (`ceb04f7`)
- rebuild dist (poli + backfill full-field + laporan polos) (`3dbab55`)

### 📌 misc

- Bump version to 1.5.134 in manifest.json (`a7b33f6`)

## 2026-10-02

### ✨ feat

- **laporanLinks** — satu tombol "Laporan Klaim BPJS" (halaman digabung) (`5074bc8`)
- **laporanLinks** — tombol buka laporan Pre-op & Revisi BPJS di Reports (W-7.19) (`0d37acc`)

### 🐛 fix

- **antrolKirim** — extractDisplayRows tidak pernah jalan di produksi (W-7.18) (`4cd1b29`)
- **antrolKirim** — auto_cap ikut dikirim; done_by jadi metadata audit (`57cde49`)

### 🧹 chore

- sync CHANGELOG (`bbb2058`)
- sync CHANGELOG (`63fc372`)
- sync CHANGELOG (`cde829d`)
- sync CHANGELOG + build dist (manifest 1.5.127) (`6342334`)

## 2026-10-01

### ✨ feat

- **antrolKirim** — kirim otomatis MJKN update_bulk saat antrian farmasi selesai — watch realtime di belakang layar (poll display → deteksi DONE → klaim → resolve ID_VISIT → kirim → audit Reports) (`cce9fad`)
- **resumeHistory** — tampilkan diff field sebagai tabel (Field/Sebelum/Sesudah + badge tambah-hapus) (`4eef706`)
- **ui** — urutkan daftar fitur popup & sidepanel abjad (locale Indonesia) (`a98810a`)
- **print** — cetak otomatis berkas M-KLAIM — hanya section berisi, tiap dokumen pas 1 lembar A4 (tanpa checkbox) (`79cc8b9`)

### 🐛 fix

- **antrolKirim** — pakai status mentah DONE (bukan label 'Selesai') + skip DONE palsu enforceActiveCap via done_by (`e5bd295`)
- **resume** — simpan textarea dengan baris baru — kirim \n mentah, bukan <br/> (`8fc4df6`)
- **resumeTab** — endpoint simpan RJ -> /rekam-medik/control/rm-rawat-jalan (path ber-dash) (`486485b`)
- **resumeTab** — samakan validasi simpan dengan form RJ asli (`3342fcb`)
- **resumeTab** — simpan via endpoint lama /rekam-medik/control/rm-rawatjalan (`fb76f0a`)
- **ri** — cari resume ID + form RI dari /rekam-medik endpoint + perbaiki log skala printSections (`edef1c1`)
- **resume** — kembalikan resumeTab ke endpoint lama + retry/error dialog untuk RJ & RI (`d696c62`)
- **gate** — toggle OFF kini berlaku untuk semua fitur — storage-gate untuk 13 file IIFE/auto-run + injeksi init.ts + migrasi config di core (`622355e`)

### ♻️ refactor

- **printSections** — hapus fitur optimasi cetak klaim (M-KLAIM) (`8a1465a`)

### 🧹 chore

- sync CHANGELOG (`d344cbb`)
- sync CHANGELOG (`fdf4563`)

### 📌 misc

- feat!: hapus total TTV Editor (Surat Pengantar) — file, config, manifest, build, init gate, sidepanel fallback (`726ed0f`)

## 2026-09-30

### ✨ feat

- **deploy** — konsolidasi semua .bat installer jadi Install_Morbis_Ext.bat (mode 1-6 + pull) (`a415f39`)

### 🐛 fix

- **build** — pakai @tailwindcss/postcss di build.mjs + restore ui/shadow.css (SHADOW_CSS resume*Tab) + fail-fast (`e305f76`)
- **m-klaim** — badge PRE-OP pindah ke kolom Status Revisi (bukan No Registrasi) (`d18f866`)
- **resumeHistory** — cegah salin kosong dari entri verifikasi berkas (`4874849`)

### 🧹 chore

- **repo** — untrack graphify-out (artifact lokal, di-regenerate graphify update) + .gitignore (`25d0518`)
- sync dist ke v1.5.112 (hasil build dengan ui/shadow.css) (`decc537`)
- **toolchain** — upgrade eslint 10, vitest 5, tailwind 4, react 19.3 + dead-code clean (rule eslint baru) (`44456a3`)
- sync dist+lock v1.5.110 & upgrade vite 8.3.1 + rolldown 1.2.11 (binding Linux) (`6eb75bd`)
- sync package-lock ke v1.5.109 (`7b9fbce`)

## 2026-09-29

### ✨ feat

- **m-klaim** — kolom checkbox terkunci (freeze pane) saat tabel digeser (`b8df29b`)
- **m-klaim** — progress bar saat proses massal berjalan (`10db7af`)
- **m-klaim** — aktifkan seleksi - UJI_SAJA=false (`9ffc230`)
- **m-klaim** — kolom checkbox tersendiri + mode uji (disabled) (`05d73ad`)
- **m-klaim** — bulk Verif / Batal Verif dengan checkbox per baris (`7c4c75e`)
- **deploy** — satu skrip untuk semua (menu: install/verify/uninstall) (`086c8ec`)
- **ui** — tampilkan versi ekstensi di popup & side panel (dari manifest) (`9f98c51`)
- **deploy** — installer .bat verifikasi lengkap otomatis (install + cek = 1 skrip) (`5a891ff`)

### 🐛 fix

- **changelog** — marker tak lagi menutupi commit baru - toleransi lag hanya utk tip commit + bump CI (`cb31a55`)
- **manifest** — hilangkan double core/init di new-pemeriksaan-lab + guard featureModules (`e37d9a9`)
- **deploy** — satu content-script utk billing + skrip update .bat lebih kebal (`856f071`)
- **filter** — radio billing tersimpan + guard API + buang stub doctor mati (`c6127f1`)
- **m-klaim** — kolom checkbox kini punya header sendiri - data tidak bergeser (`d3c0fda`)
- **m-klaim** — kolom checkbox tak lagi hilang saat data ditampilkan (`62c68de`)
- **m-klaim** — kolom checkbox selalu tampil walau markup host berbeda (`d8fa967`)
- **deploy** — tulis policy dengan rantai fallback + verifikasi nyata (`a410e80`)
- **deploy** — skrip .bat self-diagnosing - tunjukkan penyebab, bukan cuma FAIL (`267c380`)
- **release** — publish .zip sesuai sha256sums.txt + guard sha256sum -c (`52d1fda`)
- **policy** — runtime_allowed_hosts tanpa path — Chrome tolak seluruh ExtensionSettings (`215682b`)
- **changelog** — slice history-until-marker = ancestors (bukan prefix) (`4fd94cf`)
- **changelog** — marker pakai generation point (upto/HEAD) (`17593b9`)
- **changelog** — marker changelog-upto utk --check akurat (lag-1 + bump CI) (`266ccb8`)
- **changelog** — saring commit bump CI yang lolos klasifikasi conventional (`007072f`)

### ⚡ perf

- pack hygiene + minify release (optimasi ukuran CRX) (`37b757d`)

### 📝 docs

- **audit** — catat incomplete sha256sums.txt pada rilis < v1.5.91 (`ef059a7`)
- **policy** — dokumentasi siklus hidup force_installed (hapus policy = uninstall otomatis) (`ad3697d`)

### 🧹 chore

- update knowledge graph (changelog.mjs: marker slice + genPoint) (`69d9d3f`)
- **changelog** — --check toleran lag-1-commit + dokumentasi lag (`fd145fc`)
- update knowledge graph (scripts/changelog.mjs + filter bump) (`5446a93`)

## 2026-09-28

### ✨ feat

- **ci** — dua channel staging/production (tag-based) + policy GPO/Intune (Phase C+E) (`408b523`)
- **resumeTab** — perbesar font dropdown autocomplete ICD (`fc62541`)
- **resumeTab** — tombol naik/t urutan ICD + ic{N} ikut posisi baru (`da13397`)
- **resumeTab** — fix tindakan deletion persistence & PHP notices (`972c6e9`)

### 🐛 fix

- **ci** — Pages mode branch main/docs — hapus workflow pages.yml (`7672184`)
- **ci** — pages deploy via workflow terpisah (ref main) + release.sh (`95c2b56`)
- **resumeTab** — hapus font-mono +_text-xxl_ untuk kode ICD di dropdown (`09778e9`)
- **resumeTab** — id_rawat_jalan terkirim kosong — hapus/tambah ICD tidak berefek (`0f08258`)
- **resumeTab** — kembalikan cleanTindicated + ekstrak logika murni ke serializeIcd.ts (`7850d38`)
- **resumeTab** — hapus baris dummy, tambah retry fetch, no-store (`842080d`)
- **resumeTab** — match SIMRS form contract exactly (verified live) (`863a5c7`)
- **resumeTab** — fetch form from rm-rawat-jalan-new page, capture all controls (`cd02a2d`)
- **resumeTab** — restore targetPage to /v2/m-klaim/detail-v2-refaktor for RJ button visibility (`1d9efec`)
- **resumeTab** — replace serializer with form base + overlay approach (`5bcf86b`)
- update toolbar URL check + resumeTab endpoint and response handling (`f7d4315`)
- **resumeTab** — add kategoriProsedur fallback to prevent ORA-00936 (`17f7e5e`)

### 🔙 revert

- **resumeTab** — kembali ke kondisi 842080d (sebelum fitur urut) (`9780635`)

### ♻️ refactor

- **resumeTab** — buang ic{N} total + badge & ringkasan urutan (`ca9325c`)

### 📝 docs

- **changelog** — changelog harian dari git history + auto-refresh hook husky (`eac007a`)
- **security** — tutup item audit world MAIN di risk register (`8bdec23`)
- **security** — risk register enterprise (HTTP accepted-risk) + link di PANDUAN (`1702d04`)
- **deploy** — peringatan marker-skip di aturan emas PANDUAN (`dc8044f`)

### 🧹 chore

- **graphify** — update knowledge graph (enterprise distro Phase A-B-D-F) (`1031bb2`)
- **ci** — quality gate + version sync + immutable releases (enterprise distro Phase A-B-D-F) (`35dc7d3`)
- **resumeTab** — penanda build saat modul dimuat (bukan saat Simpan) (`976f95a`)
- **resumeTab** — penanda build di log + bump versi 1.5.67 (`78afc30`)
- **resumeTab** — log urutan ICD-9 & ic{N} per baris di payload (`23f022a`)

### 📌 misc

- debug(resumeTab): cetak stack trace penuh saat Simpan gagal (`714e150`)

## 2026-09-26

### ✨ feat

- **casemix** — allow HTTP to trusted Reports server (dev/localhost) (`475b9a5`)

### 📌 misc

- Bump version to 1.5.53 and add new icon assets (`7178be3`)

## 2026-09-25

### ✨ feat

- **penerimaan** — tombol export → halaman public Rekap Penerimaan Resep (konsep baru) (`f566200`)

### 🐛 fix

- **penerimaan** — trap loadTableExcel 3 jaring — hentikan warning "trap ditolak" (`4f288f2`)
- **penerimaanExport** — hapus fallback kunci teks No Resep (ambigu) — cegah data basi (`dcd5942`)
- **penerimaanExport** — mirror loadTableExcel bawaan (tanggal DD/MM/YYYY + alias param) + tanpa navigasi fallback (`e4ce071`)
- **penerimaanExport** — diagnostik respons export + deteksi header toleran th/td (`363313b`)
- **penerimaanExport** — kirim filter tanggal sebagai search[param] (CI-array) — server abaikan param flat & kembalikan seluruh DB (`af55204`)
- perbaikan kesiapan deploy MORBIS Ext (RF/RM/Rm) — integrasi 7 sesi (`973377f`)

### 📝 docs

- **penerimaan** — backfill 16 record legacy queues.resep_id → ID Oracle (unik, terverifikasi live) (`2256118`)
- **penerimaan** — checklist UAT operator Fase 3 + catatan doc 07 tidak ada di repo (`2ae6e09`)
- **penerimaan** — Fase 1 SELESAI — bukti live 87 baris, deploy d0a8c1b, catatan status_pasien (`97af630`)
- **penerimaan** — hasil Fase 0 — riset skema Oracle tuntas & query final terverifikasi (`8bb3b0a`)

### 🧹 chore

- **repo** — kelompokkan perkakas dev ke dev/, buang sisa era webpack (`e221adb`)
- **repo** — rapikan file — tests/ keluar dari .gitignore, docs/sirs lokal, buang junk (`a464a02`)
- sync dist manifest (`86962fb`)
- sync dist manifest to v1.5.44 (`1cef923`)
- sync dist manifest to v1.5.43 (`d471f3e`)
- sync dist manifest to v1.5.42 (`6756f58`)
- sync dist manifest to v1.5.41 (`8072fba`)
- sync dist manifest to v1.5.40 (`a7cc2f7`)
- sync dist manifest to v1.5.39 (`29bca84`)
- sync dist manifest to v1.5.38 (rebuild produksi pasca CI writeback) (`9d85791`)

## 2026-09-24

### ✨ feat

- **ci** — auto-update enterprise — CRX3 signed + update.xml di Pages, ID baru (`93a7aff`)
- **edge** — hapus telegram, suara via server RS, manifest store-ready (`c4eebf9`)
- **preop+resume** — anti-klik-ganda, riwayat tanpa validasi, outbox + read-back pusat (`c7436c6`)

### 🐛 fix

- **batch-upload** — konversi semua file ke PDF + deteksi sukses presisi (`89ca726`)
- **build** — gagalkan build saat feature compile error (anti stub ship) (`3139420`)
- **batchUpload** — hapus duplikat convertFileToImage yang gagalkan compile (`15072bc`)
- **resumeValidator** — disable/clear vital signs when patient deceased (`1d32b3e`)
- **resumeValidator** — clear invalid '-' values before type=number conversion (`91f8d6a`)
- resolve all prioritized bugs from code review (`62aebf3`)
- **resumeValidator** — skip vital signs validation when patient deceased (Meninggal Dunia) (`084669a`)
- **penerimaanExport** — normalisasi filter tanggal di buildExportUrl (`7777041`)
- **export+batch** — jelaskan selisih waktu antrian + tanggal klaim dari URL (`792364a`)
- **openDetail** — batasi hanya /v2/m-klaim (match + content_scripts) (`843db75`)
- **openDetail** — perbaiki 3 akar bug mode tab-sama + jaring MAIN-world window.open (`30a2025`)
- **openDetail** — mode tab-sama/tab-baru berfungsi + penjaring capture document (`f4c8d33`)
- **pack** — CRX3 signing sesuai spec Chromium (konteks CRX3 SignedData + shd + zip) (`8975b4d`)
- **ci** — guard versi baca updatecheck (bukan deklarasi xml version 1.0) (`eda4747`)
- EXT_ID 32-char, CRX3 signature valid, autoplay value, 6-browser bats, CI guard (`a08cf7c`)
- **edge** — atribut tts-server selalu eksplisit 1/0 (toggle OFF kini berlaku) (`1ff4f4d`)
- **ci** — tanpa job-if di reusable (event_name = event pemanggil) (`f94480f`)
- **ci** — rantai downstream via reusable workflow (push token tak picu workflow_run) (`d604f8a`)
- **ci** — Pages tayang dari main pasca-deploy (hindari balapan) (`fd632a3`)
- **ci** — poll publish jadi sanity-check (endpoint status 404 persisten) (`176b608`)
- **ci** — operationId toleran (body/header) + grep anti-bash-e (`2dbe512`)
- **ci** — trim whitespace kode HTTP Edge (gagal banding 202) (`9263842`)
- **ci** — docs/bat/md tak ikut zip Store (gerbang string) (`985c8b7`)
- **ci** — secrets check pindah ke step preflight (job-if menolak secrets) (`ad33cc0`)
- **ci** — VERSION berlaku di step sama + job-if null-safe (`1631ec5`)

### 📝 docs

- **edge** — URL privacy yang benar (root Pages) (`2ad0e6a`)

### 🧹 chore

- **graphify** — update knowledge graph (batch-upload konversi ke PDF) (`eb68f47`)
- **dist** — rebuild dist production (minified) — pulihkan konvensi (`d9a4e44`)
- **build** — rebuild produksi bersih + buang 46 sourcemap dari dist (`64b0f19`)
- **dist** — rebuild penuh + hapus deploy-pages (rantai via reusable) (`8d34d48`)
- **dist** — rebuild penuh dari src (esbuild 0.28.2) (`4971307`)

### 📌 misc

- Refactor CSS for improved readability and consistency (`e8b29e3`)
- Refactor CSS for improved readability and consistency (`61d94d5`)
- Refactor CSS for improved readability and consistency (`9909b37`)
- ci(edge): diagnostik poller publish + mentah list submission (`80be67f`)
- ci(edge): guard cetak status submission (diagnostik tanpa efek) (`d974421`)

## 2026-09-23

### ✨ feat

- **casemix+farmasi** — optimasi polling + allowlist base URL farmasi (`c057a08`)

### 🐛 fix

- **resume** — alur isi dari kolom kode tak lagi ditolak validator (`cb83d70`)
- **casemix** — allowlist base URL, guard unknown visit, dedup per-visit, tab-verif (`0916623`)
- **mklaim** — export casemix tanpa inline script (CSP script-src) (`7b62795`)
- **pa** — spasi gelar kop H.ABDUL MANAP → H. ABDUL MANAP (`46d3060`)
- **pa** — normalisasi nama RS default saat RS Luar kosong (KH.→H.) (`ef6bdc3`)

### 📝 docs

- **casemix** — catat keputusan tetap HTTP (https ditunda) (`060ba6c`)

### 📌 misc

- Refactor CSS for improved readability and consistency; update mKlaimPreOp to prioritize localStorage marks; enhance resumeHistory logging with snapshot storage (`c502faf`)
- Refactor shadow.css for improved readability and consistency (`45fe345`)

## 2026-09-22

### ✨ feat

- **casemix** — ketahanan offline/mati lampu/sinyal lambat (`b730386`)
- **casemix** — sinkronisasi Pre-op, revisi BPJS, resume ke DB pusat + export PDF (`5918484`)
- **export** — disable tombol export (pointer-events/opacity/disabled) selama proses menyiapkan data (`58e4530`)
- **export** — loading spinner + fallback No Resep= resep_id + buildLiveMap fix (`bd1f7bc`)
- **export** — trap defineProperty + sanitasi undefined + toast fallback (`3de1b4a`)
- **export** — bungkus loadTableExcel, URL dari filter search[] (`6d305a0`)
- **export** — flag khusus penerimaanExport admin+apotek + gali URL onclick (`73cc44e`)
- **farmasi** — export penerimaan ganti Waktu Penjualan dgn Verif/Antrikan + Selesai (`b1e71b6`)
- **pa** — Keterangan Klinis diambil dari Input Hasil, bukan Permintaan (`f9c6bbe`)
- **lab** — jaga ejaan asli dok_luar+nama_rs di payload simpan PA (`cb1dad2`)
- **lab** — Dokter Pengirim + RS pakai ejaan asli dari halaman input (`29b64a1`)
- **lab** — info pasien dalam kotak border full + tanpa garis putus (`18fc7e1`)
- **lab** — Export Word pakai format cetak baru (client-side .doc) (`18d3d68`)
- **lab** — paLabPrint urutan baku + format Catatan gantung (`a2e7681`)

### 🐛 fix

- **popup** — sumber varian xs + pemakaian di footer/domain (`1c7fc1d`)
- **popup** — tombol kompak xs khusus popup 340px (`6e262f8`)
- **pa-print** — 16px hanya saat cetak, layar tetap 9/10/11pt (`e860e2e`)
- **revisi** — panel Riwayat Revisi mandiri + deteksi submit/sukses lebih luas (`3bfc204`)
- **export** — buildExportUrl baca form #searchTable + inject tombol kustom re-trigger (`8adb3ab`)
- **export** — penjaga permanen re-wrap loadTableExcel tiap 2 detik (`b6b267d`)
- **export** — longgarkan match URL + diagnostik gate & tombol tanpa URL (`7c4fc88`)
- **updater** — morbis-update.bat reset paksa tanpa merge + tampilkan versi (`ce0dec9`)
- **updater** — reset paksa tanpa merge + tampilkan versi + cek folder (`a85825a`)
- **pa** — ringkas ruangan rawat inap 3 segmen jadi title-case + kelas (`5688653`)
- **pa** — tolak kandidat override berisi notice PHP, pertahankan nilai cetak (`569a4c5`)
- **pa** — buang notice PHP bocor dari cetakan + sinkron dist validator (`138e58a`)
- **validator** — hapus kunci/buka-kunci + cek sesi, tambah validasi total GCS 15 (`488a6d6`)
- **ri** — GCS Verbal kembali 1-5 (`56a4b80`)
- **ri** — longgarkan GCS Verbal ke 1-10 (`5962c24`)
- **ri** — kunci GCS E 1-4, M 1-6, V 1-5 + placeholder rentang (`84bfa83`)
- **ri** — vital 4+4, ICD 2 kontainer, tambah full-width, modal 1140px (`e73e716`)
- **ranap** — sinkron state autocomplete ICD saat data parent berubah (`80254b3`)
- **resume** — option/optgroup native dipaksa Roboto 16px eksplisit (`083477f`)
- **resume** — paksa Roboto 16px/1.6 dengan !important di atas CSS host (`fd0ef71`)
- **resume** — font Roboto + seragam 16px/1.6, riwayat light-DOM dipaksa Roboto (`4761569`)
- **resume** — tipografi lansia — judul 24px, angka vital 18px/600, tombol 600, textarea lh 1.7 (`13db9da`)
- **resume** — aksesibilitas lansia — label vital lengkap + border lebih kontras (`57c6303`)
- **resume** — tombol Tambah ICD kembali berwarna primer (`f161a9a`)
- **resume** — sederhanakan form ICD jadi baris Nama | Kode | Hapus + Tambah (`e29e097`)
- **resume** — hapus modal konfirmasi simpan, langsung teks berhasil + reload (`33afc59`)
- **lab** — keep-case anti-mangler via model camel + poller-restore (`77fb4cf`)
- **lab** — label CATATAN tanpa garis bawah (`5ea4361`)
- **lab** — ttd-container margin-top 50px jadi 15px (`261d245`)
- **lab** — margin+padding baris ICD sama section-judul (`7c9f630`)
- **lab** — font baris ICD sama persis section-judul (`c654c05`)
- **lab** — paLabPrint pecah CATATAN + ICD-O dari dalam KESIMPULAN (`acf4ea8`)

### ⚡ perf

- **m-klaim** — tunda kerja berat sampai browser idle (`b5ebcc2`)
- **m-klaim** — jaminan tidak memperlambat website MORBIS asli (`1c8ffb6`)

### 🎨 style

- **export** — samakan tampilan tombol export kustom 100% dengan tombol MORBIS asli (className, inline style, icon, text label) (`90969c8`)

### 📌 misc

- Refactor code structure for improved readability and maintainability; removed redundant code blocks and optimized functions. (`a92c429`)
- debug(lab): log diagnostik override ejaan Dokter+RS (`c4283c5`)

## 2026-09-21

### ✨ feat

- **update** — morbis-update-main.bat — update satu-klik branch main (`863c529`)
- add web scraping script using Playwright for laboratory data extraction (`0ce38d7`)

### 🐛 fix

- **resume** — RR pulang max 120, tanggal keluar ambil tgl_keluar juga, parsing date aman (`82db859`)
- **lab** — paLabPrint font 10pt + line-height (`f46b156`)
- **resume** — tombol Buka Kunci modal tidak bisa diklik (`c3805ad`)
- **react** — pin react+react-dom exact 19.2.8, hapus chunk stale 19.3.0 (`24fe80a`)
- **ci** — samakan indentasi blok run deploy-to-main ke 10 spasi (`b61cd18`)

### 🧹 chore

- sync package-lock (react 19.3.0) — fix npm ci EUSAGE di CI (`bbe1592`)

### 📌 misc

- Refactor CSS for improved readability and consistency (`58cc91f`)

## 2026-09-20

### ✨ feat

- **lab** — aksi inputHasilPa pakai ext-btn + modal edit tanggal di bawah Tanggal Hasil, buka tab baru; rebuild dist + sync graphify (`00ec761`)

### 🐛 fix

- **lab** — paLabPrint tampilkan semua baris + jeda paragraf + pulihkan I. (`51cfe05`)

## 2026-09-19

### ✨ feat

- **lab** — cetak hasil lab PA redesign format prioritas v2 (`6e32a85`)
- **upload** — rename-by-keterangan + RI/RJ marker; fix modal cross-interference (`a8317da`)

### 🐛 fix

- **m-klaim** — throttle DOM observers + watchdog modal loading; feat: riwayat revisi BPJS (`1593d27`)

## 2026-09-17

### ✨ feat

- **lab** — extract all 5 action buttons (Edit, Tgl, Cetak, Cetak Form, Edit Form) from lab page (`c2a1fb1`)
- **m-klaim** — pre-op marker on table + verif claim resume logger to Reports SIMRS (`528246e`)

### 🐛 fix

- **lab** — inputHasilPa edit/cetak form → /laboratorium path (`c1b496d`)
- **lab** — live-fetch lab actions from list pages + auto-pilot bridge (`a1e095f`)
- **validator** — allow empty or dash values — only validate filled fields (`302034d`)

## 2026-09-16

### 🐛 fix

- **rj** — native selects + recolor buttons + default hidden fields (`085f425`)
- **modal** — RJ SelectContent z-[1050] override put dropdown behind modal — use base z-[2147483647] (`4110b93`)
- **icd-autocomplete** — option click never fired — shadow retargeting (`0f7bea5`)
- **modal** — dropdowns (select + ICD autocomplete) render above modal (`16e2bb8`)
- **modal** — inject .resume-modal/.ri-modal layout INSIDE shadow root (`87a1a23`)
- **modal** — host real box at max z-index so modal is truly front-most (`b83937a`)

### 🎨 style

- **modal** — unify label + value font size to text-base (`7d9e89b`)

### 🧹 chore

- **dist** — commit rebuilt bundles — sync modal fixes b83937a..0f7bea5 (`54d8cc4`)

## 2026-09-15

### ✨ feat

- **resume** — redesign Input Resume Medis for elderly — readable, confirm dialogs, sticky footer (`461b5f2`)
- **resumeTab** — default kategoriProsedur ke kategori pertama; perbaiki warna button delete & footer (`347a148`)
- **resume** — riwayat perubahan tersimpan + validator rajal/ranap tersatu (`0475127`)

### 🐛 fix

- **resume-modal** — hide float RJ/RI + scroll buttons while modal open (`80b6fdc`)
- **resume** — mount React inside ShadowRoot — checklist lengkap 2024-2026 (`9567638`)
- **shadow** — mirror reset + color-scheme to Shadow DOM, portal Select/Popover into #app (`8f49943`)
- **shadow-dom** — inject shadcn vars into ShadowRoot + mirror CSS to :host/#app (`ba5653b`)
- **resume** — kirim Accept json header di postToReports — hindari redirect 302 saat POST (`28db921`)

### 📌 misc

- theming: senior healthcare preset — high contrast + radius 12px + warning seam (`1dcb401`)

## 2026-09-14

### ✨ feat

- **resume** — hardening validasi resume + shared validators (unit-tested 110 kasus) (`d70f215`)

### 🧹 chore

- rebuild dist (resume validator hardening + billing adjustment) (`4434d09`)

## 2026-09-11

### 🐛 fix

- **telaah** — hapus q=1 di URL tabel_penjualan_lama (endpoint balas kosong, R/9 hilang) (`4187a2e`)
- **antrian** — jaga showFeatureGateNotif saat document.body null (server lambat) (`e67e11a`)

### 🧹 chore

- rebuild dist + graphify (prettier/lint-staged formatting, R/9 fix terverifikasi) (`89de40e`)

## 2026-09-10

### 🐛 fix

- **antrian** — guard document.body belum ada saat inject bar antrian (halaman edit) (`b02511e`)
- **telaah** — samakan nama obat dengan kolom tampil halaman edit (nama + kekuatan + sediaan + satuan) (`ead9575`)

### ♻️ refactor

- **telaah** — pakai tabel_penjualan_lama halaman edit sebagai sumber obat (`6828d95`)

## 2026-09-09

### 📌 misc

- - (`931cb73`)

## 2026-09-08

### 📌 misc

- Update manifest.json with new mtime and ast_hash for multiple files (`0e2fb92`)

## 2026-09-05

### ♻️ refactor

- **antrian** — stabilkan polling display (inflight guard + backoff + hidden-pause), TTS recovery probe, waitForDom ganti intervalPoll (`759a400`)
- **antrian** — ganti SSE → conditional polling (?since=304) + backoff + hidden-pause (A1a) (`02b92f6`)

### 🧹 chore

- ganti update-windows.bat -> morbis-update.bat mandiri (1-klik, bisa ditaruh di mana saja) (`6eb2acf`)
- gabung setup (cek+install Git/Node via winget) ke update-windows.bat — 1x jalan utk install, pull, build (`a28f354`)
- script update+build 1x jalan di Windows (git pull dev + npm ci + build) (`f032339`)

## 2026-09-04

### ✨ feat

- **operator** — search form live di tabel Ditunda/Lewat & Selesai Hari Ini; reset antrian pakai tombol sendiri (hapus tombol bawaan MORBIS). SRC only (`325e6b1`)

### ♻️ refactor

- **op** — Display FS via relay SSE server, bukan BroadcastChannel (`19fcb09`)
- hapus search live di tabel Ditunda/Lewat & Selesai Hari Ini di panel operator (`e90ec18`)

### 📦 build

- commit hasil build dist/ (artifak build user) (`6ff269a`)

## 2026-09-03

### ✨ feat

- **operator** — tombol Display Antrian/Tunggu buka TAB BARU langsung ke halaman display Reports (bukan ganti frame shell). SRC only (`0d84559`)
- **operator** — 3 tombol display — Display Antrian(frame panggilan aktif), Display Tunggu(frame antrian menunggu), Display FS(fullscreen). SRC only (`98734aa`)
- **display** — TV shell bisa ganti frame panggilan aktif <-> antrian menunggu via BroadcastChannel setDisplay; operator tambah button Display Antrian (2 button display). SRC only (`ceacb48`)
- **antrian** — remote fullscreen toggle via BroadcastChannel (operator → display TV) (`e4bca78`)
- **antrian** — TTS hanya nama pasien; display auto-focus + font besar; add antrianFarmasiDisplay to build; remove unused numberToWords (`ca45338`)

### 🐛 fix

- **antrian** — TTS 'Antrian resep obat, atas nama <pasien>. Silakan ke loket farmasi.' (`9f9c95c`)
- **antrian** — TTS format 'Antrian resep obat, atas nama <pasien>. Silakan ke farmasi.' (`2448e07`)
- **antrian** — TTS format 'Antrian farmasi, atas nama <pasien>. Silakan ke loket farmasi.' (`4921d57`)

### ♻️ refactor

- **telaah** — build meds from data-resep-new instead of table.resep-item (`d4721a8`)

### 📦 build

- **antrian** — dist untuk TTS 'Antrian resep obat, atas nama <pasien>. Silakan ke loket farmasi.' (`d622807`)

### 📌 misc

- Enhance Antrian Farmasi Display: Highlight matched entries and improve TTS message (`00222ba`)

## 2026-09-02

### 🐛 fix

- **print** — telaah resep — aturan dari ATURAN_PAKAI_MANUAL + satuan racikan dari NAMA_RACIKAN (`a2fa13d`)
- **print** — resume ranap + telaah resep print (`02f42b7`)

## 2026-09-01

### ✨ feat

- **telaahResepPrint** — tambah Jml: pada list obat, rata kiri, No SEP (`c844149`)
- telaah resep print ambil jml per-obat racikan dari resep asli (`a71726a`)

### 🐛 fix

- repair corrupted lucide-react maps, resumeTab/resumeRanapTab compile (`f8104d8`)
- ultra blk/blk4 height 30px (`5be9bf7`)
- label Tanggal & Jam -> Tanggal (`fb1f5b4`)
- left meta 20/65, right meta 30/65 grid columns (`c9f3d9f`)
- narrow label col to 28% — values tighter to left (`2ef5e88`)
- enlarge blk/blk4 empty cells equal + shorten label to Alergi & BB (`bb9990e`)
- keep long fields (alamat/diagnosa) in 2-col grid 35/65, wrap right col (`509eadd`)
- metadata labels back to left-align, add space after long label colon (`4c23026`)
- align metadata labels right so colons + values align (`886ab2b`)
- override .halaman * font with .halaman th/td so 10px applies (`6e0df68`)
- table font 10px + admin blk taller (`ac7dfd5`)
- merge Y|T columns into single Y/T column in checklist tables (`e0fd341`)
- long fields (alamat/diagnosa) inline flow — wrap only when overflow (`72b824a`)
- paper-constrained adaptive density — add max-height, min-width:0, !important, force reflow (`6fddd89`)
- **telaahResepPrint** — Arial 11px (`889d49c`)
- **telaahResepPrint** — antrian 2 baris, font lebih besar (`cda9c89`)
- **telaahResepPrint** — info pasien font lebih kecil (9px/10px) (`fcf5d5c`)
- **telaahResepPrint** — tambah ':' setelah label metadata (`7b1e05b`)
- **telaahResepPrint** — label Tgl. Lahir, kolom kiri 62% (`2bab5fa`)
- **telaahResepPrint** — optimasi layout 105×241mm (`210cdc0`)
- diagnosa digabung ke kolom pasien — tanpa border/card, menyatu setelah No HP (`108e4b1`)
- tinggi .blk4 (blank persetujuan) 34px → 20px (`5f560d9`)
- antrian — font-size !important; nilai panjang wrap ke bawah, tidak melebar (`13e8ed9`)
- nomor antrian diperbesar 24px → 34px (`619400b`)
- header 3 kolom — logo | brand & alamat | no antrian; antrian besar & tebal tanpa label (`e536285`)
- tinggi .blk (isi kosong) 34px → 20px (`574935c`)
- teks paraf — 'Paraf dan Pasien/Keluarga' → 'Paraf Pasien/Keluarga' (`625c7a8`)
- bagian bawah — hapus judul "Persetujuan Perubahan Resep", blank isi setinggi 34px, paraf singkat (`282e033`)
- alergi & BB — tampil "/ - kg" bila BB kosong, selalu sertakan satuan kg (`7618187`)
- riwayat alergi & BB — label diperjelas & format nilai "/ BB"; lookup BB tahan varian label (`507ce77`)
- satukan bagian bawah — Persetujuan Perubahan Resep + Waktu Tunggu + Paraf jadi 1 tabel (`63da288`)
- metadata pasien/dokter — gabung 3 pasang, data pasien pindah kanan, No HP tetap kiri (`1fd9176`)
- header metadata compact — pasien/dokter inline, alergi/BB 1 baris, SIP font kecil (`998d890`)
- metadata pasien/dokter dipasangkan dua-dua → kolom kiri jauh lebih pendek (`372a01f`)
- diagnosa utam+sekunder menyatu, tanpa label "Utama"/"Sekunder" (`df9c500`)
- ekspresi jadi racik "10 Tablet - (3x1)" + tampilkan R/ + tanpa border (`35bf356`)
- telaah print daftar obat berurutan + font diagnosa seragam (`2b2fa2b`)

### 🔙 revert

- **telaahResepPrint** — kembalikan layout sebelum horizontal clipping (`60f9069`)

### 🧹 chore

- **resumeTab** — remove leftover [RJ] debug console.log lines from save/serialize path (`abea864`)

### 📌 misc

- remake(telaahResepPrint): horizontal clipping, Arial, no margin (`a17bf2f`)
- Refactor code structure for improved readability and maintainability (`8feb934`)
- Revert "fix: header metadata compact — pasien/dokter inline, alergi/BB 1 baris, SIP font kecil" (`2602299`)
- Revert "fix: metadata pasien/dokter dipasangkan dua-dua → kolom kiri jauh lebih pendek" (`a4f5d0e`)

## 2026-08-31

### ✨ feat

- show each racikan drug individually + total (jumlah jadi racik) at bottom (`3f13556`)
- add antrian farmasi buttons to penjualan-resep-edit/detail; add diagnosis to telaah resep print; fix TUNDA 422 error (`1b8cdca`)
- Implement QUEUE_API for service worker to handle API requests (`942e4b9`)

### 🐛 fix

- racikan (compound) sub-ingredients on telaah print (`b8ce256`)
- telaah resep print diagnosis not matching (`fad0899`)
- robust diagnosis extraction for both HTML structures (`783e1ac`)
- getField empty id selector error; broaden diagnosis label matching (`4e74bc4`)

### 📌 misc

- update logo (`01c108c`)

## 2026-08-30

### ✨ feat

- use LOGO.png (tanpa teks) + icons RSUD untuk Chrome/Edge listing (`69ece77`)
- replace icons/logo with RSUD H Abdul Manap branding (`5e879ed`)
- add Edge listing screenshots (1280x800) (`020cc71`)
- add promotional tiles for Edge listing (1400x560, 440x280) (`3b7124a`)
- add 300x300 logo for Edge Add-ons listing (`552c9d0`)

### 🐛 fix

- promo tiles use RSUD landscape logo centered (`c86618f`)
- add farmasiRecallDeleg.ts to build list (`14b99bb`)

### 🧹 chore

- add LOGO.png source (`e315473`)

### 📌 misc

- Refactor code structure for improved readability and maintainability (`5cb6baf`)
- Refactor code structure for improved readability and maintainability (`116b136`)
- bump: version 1.4.1 (re-publish edge) (`cda5740`)
- ci: Edge Add-ons auto-publish workflow (`c3ff18e`)

## 2026-08-29

### ✨ feat

- **print** — info pasien & dokter stacked — label di atas, nilai di bawah (`f09384e`)
- **operator** — panjangkan kolom 'Penerbitan & Kasus Khusus' — daftar Selesai flex:1, grid stretch (`43fcd32`)
- **print** — redesign telaah resep MANAP (A5 2 kolom, pasien kiri/dokter kanan, Paraf, font 11px) (`d617c5f`)
- **operator** — tambah Tunda di row WAITING + tombol Hapus Semua (`1be6ea4`)

### 🐛 fix

- remove update_url from root manifest (Edge Add-ons requirement) (`ba4355f`)
- **retry** — discard stale events (404/422) from retry queue (`81cb8b4`)
- **operator** — flex column layout + scrollable areas (`bc51481`)
- **ui** — role dropdown native <select> (foolproof popup); sidepanel storage sync (`13512cc`)
- **ui** — dropdown role popup tidak auto-close; sidepanel sync role real-time; toggle telaah resep (`79b5897`)
- **ui** — popup role dropdown tidak menutup sendiri; sidepanel admin lihat semua fitur (`fff6a19`)
- **print** — perkecil logo header telaah 80px → 60px (`d7e5455`)
- **print** — border-bottom pada section info pasien & dokter (tm-card) (`df0d923`)
- **print** — aturan pakai (med-aturan) rata kiri sejajar nomor & nama obat (`9060084`)
- **print** — telaah resep cetak portrait (Envelope #10 105x241mm, margin none) (`6d4c9d9`)
- **display** — operator Display = 1 tab (native MORBIS only) + fullscreen di iframe (`9421db9`)
- **display** — 1 tab only + tombol fullscreen di layar TV (`a750450`)

### 📝 docs

- modern landing page for GitHub Pages (`96f956a`)
- update README for main branch root structure (`2ad9e8e`)

### 📌 misc

- ci: pages from dev, checkout main for docs (`64c524d`)
- ci: add workflow_dispatch to pages (`fa5f5d7`)
- ci: deploy docs/ to main + trigger pages from main (`09aba02`)
- ci: dist contents at root of main branch (`a46f154`)
- ci: auto-zip dist for Edge Add-ons on deploy (`131d4f0`)
- Refactor code structure for improved readability and maintainability (`78642fa`)
- Refactor code structure for improved readability and maintainability (`0254ef5`)
- - (`0fd52ed`)
- - (`daf70e9`)

## 2026-08-28

### ✨ feat

- **queue** — SSE + retry + debounce + config + error UX (v1.4.0) (`1835a8f`)

### 🐛 fix

- **print** — tambah @media print CSS global — sembunyikan elemen ekstensi (`c6151ef`)
- **operator** — DONE button tampil di baris WAITING (`e439485`)
- **queue** — tampilkan detail error backend saat pushQueueEvent gagal (`7c0bd48`)

### ⚡ perf

- **queue** — parallel resolveAntrianRow + pushQueueEvent, retry 5×400ms → 3×200ms (`3f8c2f1`)

### 📌 misc

- sebelum optimasi dari saran (`93ebb32`)

## 2026-08-24

### ✨ feat

- **queue** — kirim tgl_lahir saat ENQUEUE + perbaiki feedback BATAL (`828ac44`)
- **antrian** — tambah tanggal lahir di cetak struk farmasi & routing halaman detail resep (`c36988a`)
- redesign resumeTab modal UI (`f629d30`)

### 🐛 fix

- **antrian** — hapus tombol 'Cetak Struk' dari halaman resep detail (`7faa23b`)
- remove CSS button reset, restore Button component styling (`06ba2b5`)
- modal container missing class + batchUpload improvements (`bf8d995`)

### 📌 misc

- Refactor: Remove unused DataTables features and related configurations (`6672da5`)
- abc (`a28ad89`)
- debug: tambah logging detail BATAL untuk diagnose gagal hapus (`59b6de1`)

## 2026-08-23

### 🐛 fix

- critical runtime errors across 5 features (`5478e03`)
- sync sidepanel FALLBACK_FEATURES with background default config (`afcbaed`)
- remove unused isInitialized, clean eslint (`622e214`)
- rewrite lab/radiologi/konsul DataTables as client-side only (`49850f1`)

## 2026-08-22

### ✨ feat

- complete radiologi + konsul DataTables refactor (`1468fd3`)
- **labDataTables** — complete refactor with tabs, dropdown actions, accessibility (`57ec1bf`)

### 🐛 fix

- **DataTables** — load DT before restoring page jQuery + poll feature flags (`fd9de24`)
- resume tab + ranap poll data attribute (race condition init.ts async config) (`05da3ce`)
- resumeTab ESC-close check 'block'→'!==none', ttvEditor guard anti double-inject bar (`bd67f57`)
- SelectContent position=item-aligned (compatible popup/sidepanel, keeps Portal for z-index) (`f2dd629`)
- add timeout to farmasiAntrolShift POST + dedup warn when server unreachable (`4efc93a`)
- remove Radix Select Portal (dropdown flicker) + delay popup close on role change (`32c9baf`)
- CSS specificity reset for light-DOM resume modals + Radix Select portal styles (`f486a5a`)

### ♻️ refactor

- shared DataTables CDN loader, rewrite lab + radiologi + konsul (column defs, cell cleanup, truncation) (`d17daee`)

### 📦 build

- dist/ with rewritten DataTables (`c8f85a6`)
- dist/ with resume tab poll fix (`29db7a5`)
- production dist/ with ESC-close + ttvEditor fixes (`dab2451`)
- production dist/ with item-aligned Select fix (`67df7c7`)
- production dist/ with farmasiAntrolShift timeout fix (`a7dc122`)
- production dist/ with Select dropdown fix (`11fa97c`)
- production dist/ with CSS specificity fixes (`7c3ccdb`)

## 2026-08-21

### ✨ feat

- DataTables radiologi+konsul, telegram logger, shared UI components (`7ab21dd`)

### 📦 build

- production dist/ (`bf3a41c`)

## 2026-08-20

### ✨ feat

- **operator** — Cetak Banyak Antrian — rentang dari-sampai nomor (bukan selalu dari 1), max 300 kartu, format termal per kartu (`7153fb7`)
- **operator** — Set Nomor jadi 2 form (T kiri, R kanan) + alert sukses/gagal + auto-fill dari counter tersimpan. Cetak kosong format kartu termal (1 nomor/kartu, page-break). Baca counters dari display utk auto-fill. (`7aa5473`)
- **operator** — dialog Set Nomor (lanjut penomoran setelah kendala) + Cetak Sheet A4 kosong T/R tanpa record (pilih jenis & jumlah). POST /api/queue/counter utk titik lanjut. (`116f710`)
- **config** — default role = admin (bukan casemix) + sanitasi role tidak dikenal → admin (fix dropdown popup macet di PC lain). Semua fallback & reset ikut admin. (`f6c6591`)
- **operator** — tombol HAPUS (BATAL) utk antrian DITUNDA di panel kasus khusus — hapus record dari DB (dgn konfirmasi), resep bisa di-antrikan ulang (`ddbf0d5`)

### 🐛 fix

- gate semua fitur antrian farmasi ke toggle config (data-ext-antrian-farmasi) (`1abbd2d`)
- **farmasi** — probe validasi content-type JSON; default base kembali ke FARMASI_APP_BASE (origin MORBIS = SPA HTML, bukan app Reports) (`282fbb1`)
- **farmasi** — base app mengikuti daftar custom URLs dari popup, fallback konstanta PROD (`4ca046c`)
- **farmasi** — base app pakai origin MORBIS + /rs dulu (LAN 192.168.8.x tak butuh DNS publik) (`035b147`)
- **operator** — kartu antrian hari ini (dari app) cetak format termal sama dgn cetak kosong — 1 kartu per antrian + nama pasien, page-break per kartu (`2a23f13`)
- event_id ENQUEUE unik per klik (timestamp) — ENQUEUE ulang setelah BATAL gagal duplicate (record sudah dihapus tapi event lama masih ada); backend reuse Queue utk anti double-click (`80adba0`)
- **detail** — lookup coba SEMUA kandidat id resep (id_resep, nomor_resep, id URL) — ENQUEUE dari LIST & DETAIL pakai id beda utk resep sama, lookup 1 id bisa miss (`83ab190`)
- **detail** — BATAL gagal saat record sudah terhapus (404) — cek lookup, kalau sudah tidak ada anggap sukses (render tombol antrikan lagi) (`af25ed3`)
- **detail** — nama pasien — prioritas input #nama (readonly MORBIS) sebelum label/header; skip header di dalam modal/dropdown (PILIH ATURAN PAKAI) (`f670387`)
- **detail** — nama pasien di kartu salah tangkap 'PILIH ATURAN PAKAI' — perketat fallback header (keyword pilih/aturan/pakai/dosis/dll) (`79c66b0`)
- **detail** — tombol antrikan racik & tunggal SELALU tampil — user bebas memilih jenis (keputusan 2026-08-20); hapus detectJenisResep (`d183101`)

## 2026-08-19

### ✨ feat

- **operator** — hapus white bar header MORBIS; pindah tombol Reset (outline merah + jarak) & Display (hijau solid + tab baru) ke bar panel kanan (`a074453`)
- **detail resep** — 3 tombol — Antrikan obat racik (R-XX) / Antrikan obat tunggal (T-XX) / Batal antrian; deteksi sudah-antri & resep batal (sembunyikan tombol); list: kolom No Antrian di-hidden (`81e1e14`)
- **operator** — queue board satu daftar — badge status (BELUM DIPANGGIL/DIPANGGIL/DITUNDA/SELESAI) + aksi per status (Panggil/Panggil Ulang/Tunda/Selesai); hapus riwayat terpisah; TUNDA → api (`5c398a2`)
- **operator** — kembalikan fitur Penerbitan Antrian — cetak tiket per pasien + Cetak Sheet A4 (data dari app) (`8208dd8`)
- **antrian-farmasi** — Cetak Kembali utk resep sudah antri + fallback base IP + riwayat panggilan di operator (`ef35c93`)
- **antrian-farmasi** — Model B — nomor publik T-XX/R-XX dari App (app assign), operator panggil ulang (RECALL), display app TTS Bell + titleCase (`78fb421`)
- **antrian-farmasi** — operator panel + display app + base URL prod /rs + penerimaan Model A (nomor native) (`c75592c`)
- **shared** — FARMASI_APP_BASE → http://dev.rsudkotajambi.id/rs (skema URL nested prod) (`7fa62d5`)
- **farmasi-display** — TTS lebih responsif + cache TTS TTL 12 jam (`1aed815`)

### 🐛 fix

- **detail** — lookup ulang berkala 10x — resep yang sudah antri tetap tampil 'Sudah antri' setelah reload (field id_resep terisi belakangan via AJAX MORBIS); prioritas baca id_resep bukan nomor resep (`9eed33a`)
- **operator** — reset = reset STATUS semua antrian ke WAITING (record tidak dihapus) — display tampil ulang dari T-01/R-01 (`627c563`)
- **build** — matikan oxc-minify rolldown — segfault SIGSEGV di Node 26 (exit 139) bikin vite build crash setelah transform, dist/ tak tergenerate (`3fe1c4a`)
- **operator** — Reset = hapus antrian DB app via /api/queue/reset (bukan reset MORBIS); fix(detail): tampilkan tombol antrikan sesuai jenis resep (cegah R-XX utk resep tunggal) (`ff11ac0`)
- **detail** — teks 'Sudah antri' diperbesar; Batal antrian = hapus dari DB app (tanpa sentuh MORBIS) → tombol racik/tunggal muncul lagi (`30eb74c`)
- **detail** — tombol antrian pindah ke td valign=top (fieldset Antrian Farmasi baru); cetak ulang bg abu-abu tanpa emoji, batal antrian bg merah solid (`c2c8a79`)
- **farmasi** — kolom No Antrian list di-hide (deteksi th fleksibel + interval); detail: field dibaca saat klik (fix 'data resep belum dimuat'), lookup pakai probe base (fix tombol Batal antrian tak muncul), warna kontras racik oranye/tunggal biru bg putih (`ddfe888`)
- **display** — blokir bell native MORBIS di load pertama — patch play() no-op + mute media, world MAIN (`901c6e4`)
- **shift** — resolveNamaPasien lebih ketat — cari label 'Nama Pasien' dulu, tolak judul halaman (PENJUALAN E-RESEP dkk) sbg nama (`be5add2`)
- **operator** — riwayat 'Sudah dipanggil' dari tabel Queue (CALLED/DONE/SKIPPED), bukan QueueEvent — data lama tanpa event tetap tampil (`af56f59`)
- **manifest** — path antrianFarmasiOperator.js pakai prefix features/ — Chrome gagal load ('Tidak dapat memuat JavaScript') (`771752d`)
- **manifest** — kembalikan entry antrianFarmasiOperator (/antrian-farmasi/v2) — ikut terhapus saat cleanup legacy (`f324fe6`)

### 📦 build

- regenerate dist (operator dashboard 3 kolom) (`583889d`)

### 🧹 chore

- **antrian-farmasi** — hapus fitur legacy dari manifest+build — operator/display/penerimaan full pakai App Antrian (T-XX/R-XX dari DB) (`b04102c`)
- sync graphify-out (update graph setelah fitur antrian farmasi) (`a2113ea`)

### 📌 misc

- Enhance action bar layout and improve field lookup logic in farmasiAntrolShift.ts (`3a2d4bf`)
- hardening: cooldown 1.5s + disable visual pada tombol aksi operator (anti spam-click); guard double-inject farmasiAntrolShift & penerimaanAntrolCetak (`8d5d2d5`)
- tts(display): format ucapan 'Antrian farmasi T/R-XX atas nama xxx, silahkan menuju farmasi' (`fa3f274`)
- ui(operator): tombol Cetak Sheet A4 solid biru teks putih, Segarkan solid abu (#6c757d) teks putih (`616e4d2`)
- ui(operator): pertahankan warna oranye kolom Racikan (#d97706) — hanya hijau yang diganti biru MORBIS (`36a32c7`)
- ui(operator): tooltip hover di semua tombol (data-tip CSS ::after, muncul cepat tanpa delay title native) (`20f7534`)
- ui(operator): palet warna ikut theme MORBIS (#2193CF biru primary, #2445D6 indigo racikan) — hapus semua hijau (`4ce6c0d`)
- ui(operator): paksa render SVG (stroke warna eksplisit + style !important scoped) — imun terhadap CSS/FA global MORBIS (`da7c946`)
- ui(operator): ganti semua emoji dengan ikon SVG inline (speaker/recall/pause/check/printer/play) + dot warna di badge status (`975c07b`)
- ui(operator): rombak ke dashboard 3 kolom (Tunggal | Racikan | Penerbitan) — kartu aktif putih + angka besar + aksen warna, daftar Berikutnya 5, tombol Selanjutnya besar, aksi jadi ikon kecil tooltip, panel kanan berisi kasus khusus + sheet A4 + selesai (`3e29c39`)

## 2026-08-18

### ✨ feat

- **farmasi** — TTS tanpa Python — fallback Google TTS via Cloudflare Worker proxy di SW (`3ccdfc0`)
- **farmasi** — nomor terbit hanya saat cetak + QueueManager metadata + blokir bell native (`7c6795b`)

### 🐛 fix

- **farmasi-display** — TTS worker proxy di Layer 4 + timeout fetch local di SW (`b23b980`)
- **deploy** — pack.mjs jujur — buang chrome-extension-cli (scaffold tool, exit 0 tanpa hasil), verifikasi CRX ada, fallback zip + panduan pack manual dgn .pem; ignore *.zip (`f4a85d3`)
- **farmasi** — bridge getQueueState/reset ekstrak .state dari reply (`f52b474`)

### ⚡ perf

- **farmasi** — recursive setTimeout anti-overlap + indikator jaringan lambat (`ee6811e`)
- **farmasi** — kurangi latensi klik Selanjutnya → TTS TV (~1.9s → ~1.2s) (`d4662c1`)

### 📝 docs

- **farmasi** — SOP alur kerja petugas — penerimaan, pemanggilan, display TV (`27b7204`)

### 🧹 chore

- rebuild dist final (TTS worker proxy terverifikasi) (`521daeb`)
- sync graphify-out (update graph setelah perf farmasi) (`7ff10fc`)

## 2026-08-15

### ✨ feat

- **farmasi** — cooldown recall 1.5s + tab Aktif/Tertunda & tombol Panggil di panel (`9eeb1b5`)
- add scroll buttons, shortcut buttons, and billing simplification features (`5c19532`)

### 🐛 fix

- **farmasi** — issue tiket utk SEMUA baris tabel operator + sort semua tbody (`c16ef8f`)
- **farmasi** — penomoran deterministik by ID (bukan WAKTU/polling) + kolisi NOMOR duplikat + sort tabel operator by public code (`6ee6d3d`)
- **farmasi** — card samping display ikut panggilan aktif (current-number), bukan next-to-call (`172bf84`)
- **farmasi** — pakai check_antrian sbg sumber data — tabel display/operator T-xx, TTS publicCode (`a32ba25`)
- **farmasi** — patch kolom Antrian tabel display ke publicCode QueueManager (`ff86ec7`)

### 🧹 chore

- sync dist (`1b2f4a5`)

## 2026-08-14

### ✨ feat

- **farmasi-display** — deteksi panggilan ID-first + TTS/recall publicCode (`02210df`)
- **farmasi-operator** — current-number MORBIS -> publicCode via QueueManager (`b60964d`)
- **farmasi** — MORBIS event bridge (diffEvents/resolveEvents) + resolveCalledId (`7c42faa`)
- **farmasi** — identity API + atomic locking, farmasiBridge delegasi ke QueueManager v2 (`90d48d6`)
- **farmasi** — establish frozen public queue numbering (QueueManager v2) (`96ea0d2`)
- **farmasi-display** — public queue number via QueueManager + bridge (`39165f3`)
- **farmasi-display** — TTS lokal via bridge isolated world + tts_service.py (`e24717c`)
- **farmasi** — recall tanpa WebSocket — konsol tulis sinyal localStorage (same-origin), display announce; recall lokal diproses sebelum fetch (tidak buntu saat WS mati) (`e48e080`)
- **farmasi-display** — TTS berlapis (speech->MP3 Google->local) + panel hanya extension tulis di FALLBACK (anti konflik native) (`3ccf2a8`)
- **farmasi-display** — suara recall — deteksi panel native + signature penulis (anti false-positive), persist panel recall (`c4894af`)

### 🐛 fix

- **farmasi** — unify public queue numbering end-to-end (`657e25f`)
- align farmasi tickets with native queue numbers (`74d2796`)
- **display** — tampilkan & announce kode renumber (T-42) sama dengan kertas cetak (`cd55b39`)
- **display** — pertahankan panel recall native + observability announce (`e3345c8`)
- **farmasi-display** — mapping panel ke native — penyerahan=TUNGGAL, view=RACIKAN (`0c28cf2`)
- **farmasi** — smart baris recall bertahan dari reload #isi (event delegation MAIN world) (`8bca5ea`)
- **farmasi** — recall tanpa WS (localStorage konsol->display) + recall detection signature penulis + TTS fallback !started->MP3 (`3a23fd4`)
- **farmasi-display** — TTS berlapis — fallback MP3 Google + voice lokal saat speechSynthesis bisu (kiosk) (`e9997bd`)

### 🔙 revert

- **farmasi** — kembalikan ke 0321559 — hapus seluruh paket recall/TTS (delegation, mapping panel, suara recall, TTS fallback MM/1-per-1) (`7adc388`)

### 🧪 test

- **e2e** — update build-validity — shortcut/simplifyBilling/printOptimization di-consolidate ke toolbar (504cea9) (`f835a0e`)
- **farmasi** — E2E contract — ticket=operator=display=tts=recall=reprint utk ID sama (`9f6bd2f`)

### 📝 docs

- **farmasi-display** — catat temuan penomoran display vs kertas + display 1 vs penerimaan 2 (`c666c43`)
- **farmasi-display** — panduan fitur panggilan suara + recall + arsitektur 2 PC + verifikasi (`a94510b`)

### 🧹 chore

- **farmasi** — normalisasi format dist (prettier) (`9a437b5`)
- rebuild dist (noise from previous steps) (`67ca807`)
- rebuild dist (`7a7e1c3`)

## 2026-08-13

### ✨ feat

- **farmasi** — cetak nomor antrian 1-per-1 per pasien (`0321559`)
- **farmasi-display** — tempatkan kontrol (badge+Tes Suara+Full Screen) di kotak rounded bawah .side (`2c8d3c2`)
- **farmasi-display** — tombol Tes Suara + Full Screen di toolbar display (`300e67b`)
- **farmasi-display** — auto-unlock audio utk kiosk display + badge status (`89659da`)
- **farmasi-display** — badge status SIAP/MEMPERBARUI — tanda delay normal + fix body null (`bde5591`)
- **farmasi-display** — card pakai R-XX/T-XX hasil renumber + highlight tabel presisi (`aaeee6e`)
- **farmasi-display** — card panggilan dua-bagian — Obat Tunggal atas, Obat Racikan bawah (`36d3e02`)
- **farmasi-display** — card panggilan pakai nomor R/T-xx + highlight baris dipanggil (`8799161`)
- **farmasi** — toggle buka/tutup panel Penerbitan Antrian (`e1423aa`)
- **farmasi** — modul Penerbitan Antrian — nomor frozen R/T-xx + cetak sheet A4 (`c72b12b`)
- **farmasi** — baca nama pasien dari DOM #list-content — TTS selalu dapat nama (`fbf95ba`)
- **farmasi** — TTS dipanggil SETELAH bell benar-benar selesai + bell sintesis Web Audio (`caa8e9a`)
- **antrian** — loading overlay singkat saat klik nomor antrian (`42a0089`)
- **antrian** — cross-fade 200ms native→custom UI — progressive handoff (`0ee502a`)

### 🐛 fix

- **farmasi** — recall display — mapping panel native (penyerahan=tunggal, view=racikan) + suapi input #id-nomor (`b2e0ce4`)
- **farmasi** — freeze baris recall — event delegation MAIN world bertahan dari reload #isi (`eba0db0`)
- **farmasi** — recall panggil ulang — hapus wire duplikat (freeze) + suara recall di display (`1ac08c3`)
- **farmasi-display** — bell/TTS aktif di NATIVE mode + nama title-case utk TTS (`2727f17`)
- **farmasi-display** — card tampilkan nomor MORBIS current + nama konsisten (`727c462`)
- **farmasi-display** — card angka = current MORBIS per jenis (bukan renumber) (`39d3957`)
- **farmasi-display** — card bawah jadi Obat Racikan + nomor berbasis ID (`e33490b`)
- **farmasi** — sumber jenis = field JENIS, bukan COUNTER (`43e2e09`)
- **farmasi** — TTS tanpa segmen nama saat match pasien kosong — hindari kalimat janggal (`f5aeff8`)
- **antrian** — jaring pengaman blue-flash — body bg hijau dari document_start (`e3f1832`)
- **antrian** — hilangkan flash navbar biru bootstrap saat loading (`9978815`)
- **antrian** — overlay dijamin tampil penuh — perbaiki bug animasi 'gak nutup' + guard body retry (`1608b7f`)
- **antrian** — tirai loading awal tampil + tutup header native dari document_start (`4d7f25a`)
- **antrian** — tambah antrianTools.js ke web_accessible_resources (`402f773`)

### ♻️ refactor

- **farmasi** — cetak rentang lebih simpel — SATU input '1-20' per jenis (`626f0a9`)

### ⚡ perf

- **farmasi-display** — card responsif — refresh cepat ~1s tetap (`4da8eb9`)

### 📦 build

- **dist** — regenerate dist — sync hasil npm run build (prettier formatting) (`0cc9a1f`)

### 📌 misc

- Revert "feat(antrian): loading overlay singkat saat klik nomor antrian" (`28035e8`)

## 2026-08-12

### ✨ feat

- **antrian** — implement graceful native→custom UI transition via health-gated hand‑off; add programmatic injection from init.ts; retain watchdog loader (`6d36020`)
- **antrian** — fix MAIN world injection via programmatic script injection from init.ts (`9e27f96`)
- **antrian** — watchdog health-gated loader — kiosk tidak pernah macet lagi (`d0fd59c`)
- **farmasi** — guard reset antrian + total antrian per counter + antrean bell FIFO (`880a66b`)
- **farmasi** — resilient layer C1+C2+C3 — WS sehat=tak polling, fallback hanya saat native membeku, audio unlock gesture (`e6a1dd6`)

### 🐛 fix

- **farmasi** — extension kini benar-benar start & fallback menampilkan data di kiosk nyata (`5c03f0d`)
- **farmasi** — hardening idempotent + observability debug (?debug=1) — tanpa ubah perilaku production (`4a059e6`)
- **farmasi** — purifikasi display — stop override WS/syntzSynthesis/Swal, pisahkan STATUS 0/1 lain, pertahankan DOM native saat kosong/error (`644ba05`)

### 📦 build

- **dist** — regenerate dist — penyelarasan hasil npm run build (hindari prettier rewrite pada artefak build) (`c70440a`)

### 🧹 chore

- **graph** — graphify update — 2384 nodes, 3172 edges (isReset + antrianFarmasiTotal) (`7e77b9c`)
- **graph** — graphify update — 1775 nodes, 2466 edges, 161 communities (resilient layer C1+C2+C3) (`98cb0ed`)

## 2026-08-11

### ✨ feat

- **farmasi** — Phase B voice — queue TTS (nomor+nama+depo 2x), mute native speak, role admin/apotek, numberToWords id-ID + unit test (`4dd15ff`)
- **antrian farmasi** — audio unlock gesture kiosk di antrianFarmasiDisplay (`d580ffa`)
- **antrian farmasi** — ganti pendekatan ke trigger ws.onmessage native — stub WebSocket + polling check_antrian, tanpa window.call() (`959f2ab`)
- **antrian farmasi** — fallback polling WS + TTS layar view-call-websocet-v2 (`8b423c4`)
- **mesin** — teks struk diperkecil (nomor 40px, header 17px, footer 10px) (`6d73c3c`)
- **mesin** — struk antrian lebih pendek — kertas 80x80mm + spasi dirapatkan (`3672013`)
- **mesin** — tutup gap UI lama→baru dengan loading overlay (document_start) + tahun footer dinamis (`333498b`)
- **mesin** — icon card diganti nomor antrian di lingkaran (fallback ikon bila belum ada) (`ac5a5e5`)
- **mesin** — redesign UI kiosk — header badge+fullscreen kanan atas (ganti Emergency), logo asli, ikon card 80px (`f776a17`)
- **display** — control bar terpadu di bawah footer — badge + fullscreen + test (`dac1452`)
- **display** — tombol TEST PANGGILAN untuk uji di lokasi (`002ce1a`)
- **display** — calling animation + a11y + align design final (`28354b5`)
- **antrianTools** — overlay display ikuti HTML target view-antrian — palet emerald (#10b981/#065f46), header putih + pill jam, card hijau tua 50% kiri, kanan kosong, footer gradient rounded-full marquee (`3128881`)
- **antrianTools** — ganti chime jadi bell ding-dong (E5→C5) — sintesis harmonik + decay alami, tetap offline via WebAudio (`4f9d1bd`)
- **antrianTools** — REDESIGN TOTAL UI display antrian — overlay sendiri (header RS+jam live, card kiri gradient deep blue-teal, area kanan kosong, footer marquee), lepas dari DOM server yang jelek; polling update nomor ke overlay (`56179ab`)
- **antrianTools** — UI display ikut referensi gambar kedua — card kiri gradient biru-tosca (40%), kanan kosong; hapus teks nama layanan/loket & panel Berikutnya (`014b8f3`)
- **role** — tambah role PENDAFTARAN — beri akses fitur Antrian Tools (admin+pendaftaran), migrasi config lama, opsi role di popup & sidepanel (`2c7eeaa`)
- **antrianTools** — Lapis 3 TTS — suara lokal sistem (espeak/Microsoft) saat MP3 Google gagal (internet mati), hierarki: Google voice → MP3 → lokal (`96a74b6`)
- **antrianTools** — fallback MP3 Google TTS — jika speechSynthesis macet/error 1.5s, alih ke translate_tts audio (`96de8ab`)
- **antrianTools** — prioritas voice TTS online (Google) — pickVoice() + warmup voiceschanged, fallback offline (`6a67bb3`)
- **antrianTools** — chime 2 nada sebelum TTS (WebAudio) + offline indicator KONEKSI TERPUTUS setelah 3x polling gagal (`b5e1bd9`)

### 🐛 fix

- **farmasi** — hapus import shared/utils — numberToWords lokal agar bundle tak menarik side-effect global (SharedBatchUtils, injectCSS, onkeydown) ke halaman display (`acd068f`)
- **security** — gate semua fitur MAIN world & perbaiki pola fall-open saat extension disabled/role tak sesuai (`01ad027`)
- **mesin** — print via iframe tersembunyi (tanpa window.open blank) + panduan kiosk-printing silent (`25f31ad`)
- **logic** — 3 perbaikan logika non-UI — loket TTS dibaca saat panggil, guard respon basi polling display, badge offline pindah ke atas footer (`cbbacd0`)
- **display** — header teks logo kembali center (bukan flex-start) (`d317cd1`)
- **display** — teks logo naik 5px agar sejajar dengan lingkaran logo (`5da7820`)
- **display** — 3 perbaikan layout sesuai feedback screenshot (`6528de7`)
- **display header** — padding-left:0 pada .ext-titles h1 — timpa rule server 'header h1 { padding-left:100px }' yang menimpa judul overlay (`2dae475`)
- **antrianTools** — chime() TIDAK resume AudioContext — hanya unlockTts (dalam gesture) yang resume, hilangkan error autoplay tiap polling (`bdd6363`)
- **antrianTools** — chime AudioContext — dibuat+diresume hanya di gesture pertama (unlockTts), chime() diam tanpa error kalau belum running (`1c169a1`)
- **antrianTools** — TTS display baca NOMOR LOKET pemanggil (r.LOKET) bukan nama klinik — 'ke loket 2' bukan 'ke loket KLINIK' (`969744b`)
- **antrianTools** — skip espeak robotik — kalau voice online belum siap, langsung MP3 Google; voiceschanged reset _ttsDead saat voice siap (`c9c93ca`)
- **antrianTools** — anti print ganda di mesin — klik ganda sebelum reload 1s di-skip (key nomor+loket, window 4s) (`c6fa8c2`)
- **antrianTools** — TTS display aktif — polling permanen (intervalPoll mati 5s), guard JSON via body '{' (server balas text/html), unlock speechSynthesis autoplay + keepalive (`c30a2c6`)

### 📝 docs

- **deploy** — fix suara TTS kiosk — policy AutoplayAllowed=1 di installer (Edge/Chrome/Brave); catatan role Pendaftaran (`00baea5`)

### 🎨 style

- **mesin** — revert bg hijau ke #D5E9DB (1 tingkat di atas #C2DCCB) (`12874a9`)
- **mesin** — bg hijau kiosk digelapkan lagi #D5E9DB→#C2DCCB (`6a5c01b`)
- **mesin** — bg hijau kiosk digelapkan #E9F5EE→#D5E9DB (`f8a49c8`)
- **mesin** — hijau kiosk digelapkan lagi #157347→#0f5132 (`637cf45`)
- **mesin** — hijau utama kiosk digelapkan #198754→#157347 (`6109005`)
- **display header** — tanggal+j jam split jadi 2 hierarki visual — panel rounded rectangle (`e660d08`)
- **display** — responsive refinement — desktop/tablet/mobile breakpoints (`de4bbe5`)
- **display mobile** — .ext-card width 100% di-comment di media query — card tetap 47% di layar kecil (`3920541`)
- **display header** — ikuti mockup header h1 — padding-top 18px, rata kiri, warna #1e2421; gap logo→judul 18px→8px (judul mepet kiri, tanpa padding-left 100px) (`01a2566`)
- **display** — visual refinement per feedback — 80%^ resolusi mockup (`9c68d77`)

### 🧹 chore

- update knowledge graph (post gate-fix) (`833edf8`)
- **release** — bump versi 1.2.1 — siap repack XPI/CRX (`8e21974`)
- **build** — modulePreload false (hilangkan warning preload cross-world popup) + rebuild dist + prettier (`00dba85`)

## 2026-08-10

### ✨ feat

- **antrianTools** — rebuild mesin (fullscreen + auto-print on click + loket di struk) & TTS format 'Nomor antrian X, ke loket Y' + dedup display via ID (`5a9eba7`)
- **antrianTools** — tambah footer marquee teks berjalan di display v1 (`644be2f`)
- **antrianTools** — poles display v1 (gradient biru + nomor besar) & fix print mesin via window terpisah + capture click card (`663cf40`)
- **antrianTools** — format TTS jadi 'nomor antrian X di loket Y' (sesuai loket pemanggil) (`bc7bd00`)

### 🐛 fix

- **antrianTools** — routing display redesign hanya di view-antrian v1 (endsWith) — view-antrian-v2 tidak kena (`441adf7`)
- **antrianTools** — card antrian 40% kiri, area kanan kosong (negative space) sesuai referensi gambar kedua (`2c04a4f`)
- **antrianTools** — hapus blok routing lama pollTicket yang auto-print di mesin — print hanya via klik nomor (`f9159b5`)
- **antrianTools** — print struk hanya saat nomor antrian diklik di mesin, bukan auto-print (`3dcbf06`)
- **antrianTools** — hilangkan 'LOKET 0' dari struk & TTS saat ambil tiket baru di mesin (`6c6690d`)

### ♻️ refactor

- **antrianTools** — rewrite tanpa global counter & WS — mesin auto-print + fullscreen, display v1 overlay + TTS, counter TTS hook window.call (`291bfec`)

## 2026-08-08

### ✨ feat

- **usage-log** — log penggunaan & error tiap fitur, lokal per komputer, auto-hapus 1 minggu (`baaa0ff`)
- **transport** — wsUrl() ke tunnel Cloudflare antrian-relay (ws:// global, lintas jaringan) (`526b099`)
- **antrian** — Phase 3B - next queue V2 tampilkan global via translateNext (`c4d0c89`)

### 🧪 test

- **unit** — mock DOM minimal di setup.ts -> 122/122 hijau (`18e4722`)

### 📝 docs

- **antrian** — checklist verifikasi end-to-end Phase 1-3B utk tim lapangan (`79fd78e`)

## 2026-08-07

### ✨ feat

- **antrian** — Phase 3A - TTS pemanggilan baca nomor global (wrap window.call) (`22a0b17`)
- V2 current-called tampilkan global number via mapping lokal->global (`04da930`)
- global numbering antrian mesin daily reset + relasi nomor-loket (`8b1c940`)
- polling fallback layar antrian v2 + badge verifikasi aktif (`1b01a4e`)
- penomoran antrian unik per loket (L1-001) di mesin, display & counter (`5963ab8`)
- button fullscreen mesin-antrian (`4ce4558`)
- auto cetak struk antrian mesin-antrian (admin only) + rebuild dist (`ba11bf1`)

### 🧹 chore

- **tools** — config agent-browser project-local (session mriberbis, profile local gitignored) (`d482bf0`)
- **antrian** — snapshot ws recovery utk display baru nyala/restart (`18a1aa4`)

### 📌 misc

- abc (`012be4d`)

## 2026-07-23

### 🐛 fix

- pengkajianIgd URL ranap -> rajal (`1270e3f`)

### 🧹 chore

- rebuild dist + housekeeping (`8dc7f4d`)

## 2026-07-22

### ✨ feat

- laporanKasirTime — Flatpickr + auto-fill + table time (`dcb20f9`)

## 2026-07-17

### 📌 misc

- pindahOperasi: skip on login page (`5a62ec5`)
- resumeTab + resumeRanapTab: skip on login page (password field + URL pattern) (`9073089`)
- toolbar.ts: skip rendering on login page (URL pattern + password field detection) (`663617a`)
- ci: fix git author identity — use --global config for orphan repo (`36a4619`)
- ci: update actions/checkout@v5, actions/setup-node@v5, node 22; fix remote URL in git push (`f713cdf`)
- manifest: remove redundant http://*/* from optional_host_permissions (`8b3cee0`)
- manifest.json: replace hardcoded IPs with http://* wildcard — content scripts inject on any HTTP origin, filtered by init.ts domain list + login gate (`9635d93`)
- init.ts: skip all features on login page (URL pattern + password field detection) (`ddd344c`)
- resumeTab: warm theme redesign for all sections + dist build (`6f79d4b`)
- fix hardcoded IP references: use location.origin or dynamic customUrls (`acc6385`)
- redesign DiagnosaSection and TindakanSection: warm stacked cards, 48px/16px inputs, bigger autocomplete dropdowns (`851c4a8`)

## 2026-07-16

### ✨ feat

- tombol Lihat Riwayat Permintaan Lab + role labor (`2c98c82`)

### 🧹 chore

- leftover labPermintaanBridge files (`f8f975c`)

### 📌 misc

- ci: deploy-to-main workflow + branching strategy docs (`1f95ad4`)
- redesign resume ranap: card layout, auto-resize, fix pointer-events (`a41cbe2`)
- - (`273577f`)

## 2026-07-13

### 🐛 fix

- **batchUpload** — restore modal CSS after removing renderBatchUploadButton (`940e45b`)

### 📌 misc

- - (`a801115`)

## 2026-07-11

### ✨ feat

- **toolbar** — add SPRI and Pengkajian Awal IGD shortcut links (`2b6a024`)
- **toolbar** — consolidate shortcut, batchDelete, batchUpload into one toolbar (`504cea9`)

### 🐛 fix

- **resumeTab** — skip setup when resumeModal feature is disabled (`2ceec1c`)

## 2026-07-10

### ✨ feat

- **resumeRanap** — select value numeric, textarea auto-resize, ICD auto-complete, toggle, rajaltab guard (`ea000fd`)
- **resumeRanap** — fetch resume ID from list page, fix empty form data (`120db07`)

### 📌 misc

- - (`9bd6eb1`)

## 2026-07-09

### 🐛 fix

- **shortcutButtons** — tambah prefix detail-v2-refaktor di match agar tombol muncul (`7aae8f7`)

### 📌 misc

- berhasil (`4aefdd6`)

## 2026-06-29

### 📌 misc

- hapus fitur operationMigration total (`73d96fb`)

## 2026-06-27

### ✨ feat

- Phase 2 - Compare Engine and Dependency Mapper (`aaf2986`)

### 🐛 fix

- cleanup unused import and undeclared variable in operationMigration (`3371ec8`)

## 2026-06-25

### ✨ feat

- **resumeTab** — fetch terapi obat from history/resep page instead of billing DOM (`09757aa`)
- **resumeTab** — default system values for rujukan/keadaan_keluar/cara_keluar/pemeriksaan_lanjut (`fdec0fa`)
- sync resume tab validation with native Morbis behavior (`69732b3`)

### 🐛 fix

- **resumeTab** — multi-resep from DOM, ASCII-safe separator, no jumlah (`ee897fa`)
- **resumeTab** — always override terapi_pengobatan with prescription history data (`22fcb8a`)
- z-index modal dropdowns behind overlay (`c77cb68`)
- warning when deleting all diagnoses (backend doesn't support delete-all) (`cd0480a`)

## 2026-06-24

### 🐛 fix

- remove 'Minimal 1 ICD-10 harus dipilih' validation (`147f8ec`)
- remove fallback cache override for tindakan rows (`f55d834`)
- resume tab serialization match native payload (`963f6a7`)

### 🧪 test

- add serialization test cases and e2e browser test (`b027e92`)

## 2026-06-23

### ✨ feat

- bigger add buttons + larger form inputs for diagnosa/tindakan (`e9644b6`)
- native DOM events + bigger modal buttons (`804b5b6`)

### 🐛 fix

- batch upload scroll + resume modal UI improvements (`cf48696`)
- update editResumeRajal URL to new rm-rawat-jalan-new page (`9a18df2`)

### 📦 build

- full rebuild with Node v22 (`c6ce7d1`)
- update shortcutButtons dist (`cf22a41`)

### 📌 misc

- resumeTab: ganti ICD URL ke endpoint asli halaman namaicd/namaicd9 (`9f5fe8d`)
- resumeTab: styling flex center, resize vertical, auto-expand textarea (`7026379`)
- resumeTab: getFisik format rapi dari resume-view, fallback ke form (`48ee1ed`)
- resumeTab: fix ICD search URL, tambah catatan/tindakan/terapi field, debug log (`f9fdad5`)
- resumeTab: rm-rawat-jalan-new, #resume-view parse, ICD endpoint, serialize per halaman (`56f781f`)
- resumeTab: fix extractFormData, hapus shadow DOM, perbaiki selector (`261bfb9`)

## 2026-06-21

### 📌 misc

- hover popup: nama pasien, font Inter global, perbesar ukuran (`d360dd9`)
- penunjang medis: hapus tab modal, intercept button langsung, CSS narrow kolom (`68f57e0`)

## 2026-06-20

### 📌 misc

- update modal styling (`a763352`)
- update form pencarian jawaban konsul (`5bee59d`)

## 2026-06-19

### ✨ feat

- ganti custom truncation/more-less dgn pure JS responsive table (`2fd2240`)
- ganti custom truncation dengan DataTables Responsive extension (`6455108`)

### 🐛 fix

- Add truncation + expand to all consultation tables (`08692db`)
- Reliable text truncation in ServerTabRenderer (`fdb2fab`)

### 📌 misc

- - (`561a7b5`)
- - (`6999f93`)
- - (`b62a7d1`)

## 2026-06-18

### ✨ feat

- Modular consultationEnhancer + sidepanel batch tools + type fixes (`340500b`)

## 2026-06-17

### ✨ feat

- Migrate shortcutButtons, resumeValidator, cpptSearchFilter to shadcn UI (`c8f362b`)
- Shared UI layer + feature cleanup + migrate 3 features (`5b23b76`)
- Modernize resumeTab UI with shadcn components (`38a0ce5`)
- Complete UI modernization + audit fixes (`83982d7`)
- Migrate UI to shadcn/ui + ErrorBoundary + accessibility (`e66a684`)

### 🐛 fix

- resolve audit findings (tsconfig, feature keys, type errors) (`46bca89`)

### 🧹 chore

- Clean up legacy CSS - remove orphaned styles/ and unused md-* classes (`36a696e`)
- Rebuild dist files (Vite + esbuild) (`d70f191`)

### 📌 misc

- - (`620f9aa`)
- fixing (`fff1ccb`)
- Phase 1 fixes: storage unification, dynamic features, error handling (`533afdc`)

## 2026-06-16

### ✨ feat

- **shared** — migrate all entry points to shared layer (`343d663`)
- **shared** — create shared layer foundation (types, storage, messaging, logger) (`aaa45bc`)
- **build** — migrate sidepanel to Vite, cleanup esbuild config (`5064782`)
- **popup** — migrate popup from vanilla JS to React + Vite (`4eab896`)
- **build** — setup Vite + migrate branch foundation (`72b8fc7`)

### 🐛 fix

- immediate audit fixes — dead code cleanup + sendMessage lastError (`ccbd3c1`)
- **resumeTab** — remove kategoriProsedur mandatory validation (`735d5b0`)

### 📌 misc

- ci: add husky + lint-staged pre-commit hooks, update CI to test on dev (`617676c`)

## 2026-06-14

### ✨ feat

- **ui** — redesign with React + Tailwind + shadcn-inspired design system (`0c53c8c`)
- **resumeTab** — add client-side payload validation before submit (`64c8024`)

### 🐛 fix

- **resumeTab** — inject CSS via define instead of chrome.runtime.getURL; fix pointer-events on container (`851a0d2`)

## 2026-06-11

### ✨ feat

- **features** — implement ttvEditor and enhance existing modules (`fc70371`)

## 2026-06-08

### 📌 misc

- - (`6fea5c5`)

## 2026-06-04

### ✨ feat

- **ui** — modernize batch feature interfaces and add billing verification (`c89a24f`)
- **features** — implement resume validator and enhance batch features (`521c648`)

## 2026-06-03

### ✨ feat

- **features** — implement resume validator feature (`4ec9093`)
- **features** — add autoVerifBilling feature (`8fe83d6`)

## 2026-05-30

### ✨ feat

- add X dismiss + page-aware show/hide for clear filter button (`37d9e2e`)
- **ui** — add CPPT search & filter and triage IGD shortcut (`5cbf65d`)
- independent filter per table (Riwayat CPPT + History Kunjungan) (`cb21a76`)
- add CPPT Search & Filter feature (RAJAL/RANAP) (`edfd860`)

### 🐛 fix

- move clear filter button to bottom center (`ed292b7`)
- **cppt** — detect table replacement on resize by checking wrapper parent, not global ID (`2c9ffab`)
- **cppt** — bulletproof wrapper CSS with !important + inline styles (`524c314`)
- **cppt** — wrap table+filter in container to prevent CSS sibling reordering (`d1726ec`)
- use insertAdjacentElement, add debug logging (`844bada`)
- CPPT filter handle no-thead table, detect by id, add column keywords (`2975087`)
- remove uppercase from button text (`4c8009f`)

### ♻️ refactor

- **ui** — update cp**t filter labels and injection logic (`fcd3fb2`)

### 🧹 chore

- change label Dokter -> Penginput (`b65f168`)
- remove Edit Billing shortcut (`12c9d2e`)
- sync dist after uppercase fix (`97d4058`)
- add Triage IGD shortcut button (rawat inap only) (`01220a8`)
- add Edit Billing shortcut button (`d1cbe8e`)

### 📌 misc

- Update build files (`53424b5`)

## 2026-05-25

### ✨ feat

- **ui** — enhance UI styling and add edit resume shortcuts (`4766548`)

## 2026-05-21

### ✨ feat

- **core** — add admin role and enhance consultation features (`52f3080`)

### 🐛 fix

- DataTables conflict, :contains() selector, chrome.runtime in MAIN world (`f51ec21`)

### ♻️ refactor

- **core** — expose extension globals to window object (`745cf1b`)

### 🧹 chore

- bump to v1.2.1 (`ecd40fc`)
- full TS migration, vitest unit tests, MCP tools, docs update (`3cb2445`)

### 📌 misc

- migration to ts (`f54e4a3`)

## 2026-05-20

### ✨ feat

- **filter** — enable filterPersistence & doctorFilterPersistence for all roles (`7628a0e`)

### 🐛 fix

- **manifest** — match /v2/m-klaim without trailing slash (`6f7db8c`)
- **filterPersistence** — update M-Klaim fields and button selectors for new form (`fe032b9`)
- **consultationEnhancer** — handle missing thead, AJAX reload, and prevent double init (`2f175e2`)

### 🧹 chore

- unignore .playwright-mcp directory (`fe79120`)

## 2026-05-18

### 📌 misc

- - (`d02d0e9`)
- - (`3d99478`)

## 2026-05-16

### 📌 misc

- - (`224d900`)
- - (`e8ce7df`)
- update fitur filter (`8e76b02`)
- update fitur filter (`995f5e2`)

## 2026-05-10

### 🐛 fix

- **deploy** — update extension ID for new .pem key (`0b04ab2`)

### 📌 misc

- - (`4445910`)

## 2026-05-07

### 📝 docs

- rewrite README as installation-only guide with screenshots (`6b5c011`)

## 2026-05-06

### ✨ feat

- **print** — activate print optimization with continuous flow layout (`1c085ee`)

### 🧹 chore

- **claude** — add file management commands to settings (`30c3b4c`)

### 📌 misc

- @ fix(fixJasaPelayanan): reload page on feature toggle via storage listener (`1829536`)
- @ feat(fixJasaPelayanan): single-file MAIN world patch with DOM attribute bridge (`8a478e1`)
- @ feat: add Apotek role with Resep Tools and Fix Jasa Pelayanan features (`1cdb26f`)
- @ chore: remove implementation plan and add case study (`fb758b0`)

## 2026-05-01

### ✨ feat

- **config** — add billing filter persistence and batch delete URL scope checks (`f73faaf`)

### ♻️ refactor

- **filterPersistence** — scope filter listeners to nearest form/table container (`39d7962`)

## 2026-04-24

### ✨ feat

- improve role-based feature filtering in popup (`4f2a6b6`)
- add filter persistence features for kasir and dokter roles (`6320e50`)
- migrate CSS styles from external file to inline injection (`7e17c24`)

### 📌 misc

- update styling (`648054a`)
- - (`03f143b`)

## 2026-04-23

### ✨ feat

- add batch document deletion feature to manage patient files efficiently (`c088c08`)
- define roadmap for bulk file selection and action features in TODO list (`bb26c61`)
- implement inline document preview modal with CORS-safe blob fallback and batch upload functionality (`334aa48`)
- add batch upload functionality via URL with metadata extraction and UI modal (`3a69b23`)

## 2026-04-22

### ✨ feat

- **auth** — implement role-based feature filtering system (`213ae2d`)
- add shortcut buttons and back-to-detail navigation feature for M-KLAIM pages (`3133751`)

## 2026-04-09

### 📌 misc

- update (`b4f6f72`)

## 2026-04-08

### ✨ feat

- **ui** — add Dokumen Pasien shortcut button (`f962fba`)
- add automated batch script to force-install browser extension via registry policies (`5c581e5`)
- add registry script for automated browser extension deployment (`2acd3cd`)
- add registry script to force install browser extension across Chrome, Edge, Brave, and Firefox (`1e36a8d`)
- add deployment scripts and documentation for Firefox XPI and Chromium extension packaging (`30f76ce`)
- add automated deployment infrastructure including registry, update XML, and helper scripts for extension distribution (`4d6938b`)

### 🧹 chore

- rebrand extension to MORBIS Ext Unofficial, configure local Claude permissions, and remove test file (`d96d3c6`)

### 📌 misc

- release v1.2.0 - universal browser support (`fb2fa52`)

## 2026-04-07

### ✨ feat

- implement batch document upload feature via URL with metadata extraction and modal interface (`46f5ae8`)
- implement batch document upload feature via URL with automated metadata extraction and UI modal (`0c509ac`)

### ♻️ refactor

- consolidate multiple batch upload modules into a single batchUploadUrl feature and update manifest and core configurations (`afd1695`)

## 2026-04-06

### ✨ feat

- implement batch processing suite including validation, upload orchestration, progress UI, and rollback mechanisms with supporting documentation. (`27e5068`)
- add shortcut buttons and back-to-detail navigation feature for claim pages (`1e508fb`)
- add feature to override detail buttons to open in the same tab instead of new tab (`34c1c6f`)
- implement Open Detail in New Tab and Shortcut Buttons features with configuration permissions (`3c8a637`)
- implement modular feature system with print optimization, shortcut navigation, and persistent filters. (`a43df5b`)
- add coming soon status and UI handling for print optimization feature (`5931cd7`)
- implement print optimization module to auto-hide empty sections and sync checkboxes (`0bd0121`)
- add print optimization module and navigation shortcut buttons (`e15afc8`)
- add print optimization and auto-scroll button features to core configuration and UI (`72fb39a`)
- add shortcut buttons and back-to-detail navigation feature for claim pages (`017fecf`)
- add Simplify Billing feature to summarize medical billing details with toggleable view modes (`5168e50`)
- add simplifyBilling feature to summarize medical billing details and configure local development permissions (`9cd7c7c`)

### 📝 docs

- add comprehensive project documentation for extension features and architecture (`a786c99`)

## 2026-04-05

### ✨ feat

- implement simplify billing feature to summarize medical claim cost details (`aa318b2`)
- implement filter persistence using localStorage to retain search inputs across page navigation (`1b4b073`)
- add filter persistence and shortcut buttons features to enhance navigation and data entry efficiency (`90d4412`)
- add visual disabled state to feature toggles when extension is globally disabled (`92f492b`)
- add shortcut buttons for Rajal and Ranap navigation on detail pages (`f9dd804`)
- add extension toggle functionality via popup UI with storage persistence and custom branding icons (`602eb6a`)
- **ext** — add open detail in new tab Chrome extension (`8c9e0ef`)

### ♻️ refactor

- modularize codebase by splitting content script into core logic and feature-specific modules (`50c4d62`)
- update back button to close current tab and navigate to detail URL (`5ddcd8f`)
- implement modular configuration and feature-based architecture for extension settings (`832108b`)
- restrict extension scope and host permissions to specific SIMRS Klaim URLs (`b13cde6`)

### 📌 misc

- - (`f47b882`)

## 2026-04-02

### ✨ feat

- implement SIMRS print enhancement system with automated scraping and injection scripts (`53d3d22`)

## 2026-04-01

### ✨ feat

- add print document template and product requirement documentation (`21503df`)
- implement standardized print layout CSS, PDF rendering script, and refactored HTML templates with documentation. (`7946c8f`)

### 📌 misc

- first commit (`a943d05`)

<!-- changelog-upto: 4ca635a2c84f09c33233c8b45515620be16d8618 -->
