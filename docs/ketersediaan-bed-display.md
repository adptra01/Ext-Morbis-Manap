# Papan Ketersediaan Bed (Publik)

Fitur ekstensi `ketersediaanBedDisplay` mengubah halaman publik
`http://103.147.236.140/public/ketersediaan-bed` menjadi papan ketersediaan
tempat tidur yang lebih mudah dipindai.

## Yang tidak diubah

- Endpoint/data native tetap dipakai:
  - `GET /public/ketersediaan-bed/ketersediaan?tipe=sisa` (polling 30 detik)
  - `GET /public/ketersediaan-bed/ketersediaan?tipe=daya_tampung` (polling 1 jam)
- Tidak ada perubahan backend/logika antrian bed. Nama ruang dan kelas dibaca
  dari markup HTML awal karena API hanya mengembalikan `ID_UNIT`, `ID_KELAS`,
  `SISA/TAMPUNG`.

## UI/UX

- **Ringkasan atas**: total bed tersedia/kapasitas, ruang aktif, ruang perlu
  perhatian, ruang penuh.
- **Filter**: cari ruang/kelas, filter kelas, filter status (Semua/Tersedia/
  Terbatas/Penuh).
- **Kartu per ruang+kelas**: nama ruang, kelas, badge status, angka tersedia
  besar, kapasitas, bar kapasitas, teks `Tersedia X dari Y bed`.
- **Status**:
  - `Tersedia`: sisa > 0 dan tidak masuk ambang terbatas.
  - `Terbatas`: sisa > 0 dan (`sisa <= 2` atau `sisa/tampung <= 20%`).
  - `Penuh`: sisa == 0 dan tampung > 0.
  - `Tidak aktif`: tampung == 0 (disembunyikan dari grid utama).
- **Visual**: mengikuti arah taste-skill RSUD — netral linen/putih, satu aksen
  harbour blue, status fungsional lembut, Rethink Sans, hairline, tanpa gradient.
- **Responsive**: grid adaptif desktop/tablet/monitor; ada tombol layar penuh.

## Catatan

- Halaman publik hanya menampilkan agregat ketersediaan; tidak ada data pasien.
- Respons API `tipe=sisa` dapat berisi duplikasi per bed; UI melakukan dedupe
  berdasarkan `ID_UNIT+ID_KELAS`.