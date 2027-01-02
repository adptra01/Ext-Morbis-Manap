# Papan Antrian Poliklinik (per Poli)

Fitur ekstensi `antrianPoliklinikDisplay` mengubah halaman TV
`http://103.147.236.140/public/display/antrian-poliklinik` dari daftar global
menjadi **papan antrian per poli**.

## Yang diubah / tidak diubah

- **Tidak diubah:** endpoint data, struktur antrian, proses panggil/TTS halaman
  asli. Content script hanya membaca
  `/public/display/antrian-poliklinik/data?opsi=get_data` setiap 5 detik —
  sumber yang sama dengan halaman bawaan.
- **Diubah:** tampilan. UI bawaan disembunyikan, diganti papan penuh layar
  (CSS inline agar tidak bergantung pada Tailwind build). Arah visual mengikuti
  skill `taste-skill`: satu sistem token, 90–95% netral (kertas linen `#F3F1EC`
  + putih) dengan satu aksen harbour blue `#2C5877`, tipografi Rethink Sans,
  hairline 1px, radius konsisten, tanpa gradient/ghost button/bayangan berlebih,
  skala tipe ≥13 px, sentence case.
- Audio/bel bawaan tetap berjalan. Tombol **SUARA PEMANGGILAN** di header
  meneruskan klik ke dialog "Ya" bawaan bila belum dikonfirmasi.

## Tata letak

```
┌──────────────────────────────────────────────────────────────┐
│ RSUD H. ABDUL MANAP  INFORMASI ANTRIAN POLIKLINIK    11:44:35 │
│                                  [ROTASI] [SUARA] [FULLSCREEN]│
├──────────────────────────────────────────────────────────────┤
│ Semua Poli | KLINIK MATA | KLINIK PARU | KLINIK KULIT | ...   │
├──────────────────────────────────────────────────────────────┤
│ Menampilkan 4 dari 16 poli            ‹  HALAMAN 1/4  ›       │
│ ┌──────────────────────────┐ ┌──────────────────────────┐     │
│ │ KLINIK MATA       2 dokter│ │ KLINIK PARU      1 dokter│     │
│ │ dr. A    SEDANG DIPANGGIL │ │ dr. B  SEDANG DIPERIKSA  │     │
│ │       38       Berikutnya │ │       21      Berikutnya │     │
│ │ Pasien: Rahma D.    39    │ │ Pasien: Ramlah    22     │     │
│ │ Sisa antrian  2 pasien    │ │ Sisa antrian  4 pasien   │     │
│ │ Sisa 2 pasien  Total 37   │ │ Sisa 4 pasien  Total 5    │     │
│ └──────────────────────────┘ └──────────────────────────┘     │
├──────────────────────────────────────────────────────────────┤
│ INFORMASI  16 poli · 23 dokter · 147 pasien menunggu          │
│            Diperbarui 11:44:35                                │
└──────────────────────────────────────────────────────────────┘
```

- **Mode global (default):** "Semua Poli". Jumlah kartu menyesuaikan ruang:
  - TV penuh (≥1400×800): 4 kartu, 2 kolom × 2 baris — kartu tinggi agar
    nomor panggilan dominan;
  - layar dibagi dua memanjang (mis. 960×1080): 4 kartu, 2×2;
  - layar dibagi dua melebar/pendek (mis. 1920×540, 960×540): 2 kartu
    bersampingan (2×1) — lane dokter kedua tetap terlihat tanpa scroll;
  - sangat sempit (<760 px atau <460 px): 1 kartu penuh layar.

  Tinggi kartu mengikuti ruang yang tersedia, bukan hanya isi, sehingga area
  kosong di bawah grid berkurang. Halaman berikutnya tersedia lewat tombol ‹/›
  atau rotasi. Kartu tidak dipaksa mengecil hanya agar semua poli muat.
- **Mode per poli:** klik tab poli → satu kartu besar, semua dokter poli itu
  tampil sebagai lane terpisah. Bila poli memiliki **2 dokter**, lane disusun
  berdampingan (2 kolom) agar tinggi layar terpakai dan angka lebih besar; 3
  dokter atau lebih memakai grid 2 kolom dengan scroll terkontrol.
- **Rotasi otomatis (opsional):** tombol `ROTASI` menyusuri halaman overview
  tiap 15 detik. Rotasi berhenti saat operator memilih satu poli.
- **Responsif:** ukuran huruf memakai `vmin`, jadi angka panggilan tetap
  dominan namun tidak terpotong saat tinggi layar dikurangi. Header, tab, dan
  footer juga dipangkas saat mode compact; tombol suara/fullscreen disembunyikan
  hanya pada mode sangat sempit. Perubahan ukuran jendela langsung disusun ulang
  tanpa reload.
- **Panel informasi:** footer berupa panel biru muda berlabel `INFORMASI`,
  berisi ringkasan poli/dokter/sisa antrian, petunjuk ruang tunggu, dan waktu
  pembaruan. Petunjuk panjang disembunyikan di layar setengah agar kartu tetap
  lega.

## Hierarki informasi

1. Nomor sedang berjalan (font terbesar, `tabular-nums`, ±80 px di 1920×1080).
2. Nama poli (header kartu) + status.
3. Nomor berikutnya (±44 px, berlabel **Berikutnya**).
4. Sisa antrian sebagai angka dengan label eksplisit: **Sisa antrian 6 pasien**;
   total hanya di footer kartu (**Total hari ini 7 pasien**), tidak lagi berupa
   rasio `6 / 7` yang ambigu.
5. Nama dokter (satu lane per dokter).
6. Nama pasien yang disamarkan (`Pasien: Rahma D.`).

Dalam satu kartu poli, lane diurutkan: sedang dipanggil → sedang diperiksa →
menunggu → belum dipanggil → selesai/tidak aktif. Jadi panggilan terbaru tetap
terlihat walau kartu perlu scroll.

Nomor berikutnya **diturunkan** dari nomor berjalan (`n + 1`) karena API tidak
menyediakan field tersendiri. Tidak ada tebakan nomor bila nomor berjalan bukan
angka — ditampilkan `—`.

## Status

| Status | Label | Warna |
| --- | --- | --- |
| `calling` | SEDANG DIPANGGIL | hijau (`#166534` / `#DCFCE7`) |
| `examining` | SEDANG DIPERIKSA | biru (`#1D4ED8` / `#DBEAFE`) |
| `waiting` | MENUNGGU PANGGILAN | amber (`#92400E` / `#FEF3C7`) |
| `not_called` | BELUM DIPANGGIL | biru muda (`#075985` / `#E0F2FE`) |
| `finished` | ANTRIAN SELESAI | abu-abu |
| `inactive` | POLI TIDAK MELAYANI | abu-abu |

`calling` hanya bila nomor lane cocok dengan objek `last` dari endpoint. Status
selalu memakai teks + warna (tidak hanya warna). Nomor yang berubah diberi
highlight 1,8 detik, tanpa marquee/animasi terus-menerus.

## Privasi

- Nama ditampilkan sebagai nama depan + inisial: `RAHMA DEWITA` → `Rahma D.`.
- `NORM` tidak pernah dirender ke layar publik.
- Alasan: layar ruang tunggu dapat dilihat semua pengunjung; nomor tiket sudah
  cukup untuk identifikasi, inisial hanya membantu bila ada nomor mirip.

## Kondisi khusus

- **Poli tanpa pasien:** tetap tampil. `sisa > 0` → `MENUNGGU PANGGILAN`,
  `sisa = 0` → `BELUM DIPANGGIL` (atau `ANTRIAN SELESAI` bila panggilan
  terakhir dokter sudah mencapai total), `total` kosong → `POLI TIDAK MELAYANI`.
- **Beberapa dokter satu poli:** satu kartu poli, beberapa lane; sisa/total pada
  footer kartu adalah akumulasi semua dokter.
- **Data gagal diambil:** data terakhir tetap tampil, footer menampilkan
  "Koneksi data terganggu — mencoba lagi…"; retry otomatis tiap 5 detik.
- **`last` berpindah ke poli/dokter lain:** highlight hanya pada lane yang
  nomornya benar-benar berubah.

## Cara pakai di TV

- Aktifkan toggle **Papan Antrian Poliklinik (per Poli)** di popup/sidepanel
  (kategori Antrian & MJKN). Default aktif untuk semua role.
- Buka halaman display seperti biasa, lalu klik **LAYAR PENUH**.
- Query param opsional:
  - `?rotate=1` — rotasi halaman overview aktif;
  - `?interval=20` — interval rotasi 20 detik (5–120, default 15);
  - `?poli=KLINIK%20MATA` — langsung fokus ke satu poli.

## Referensi pola UI

| Pola | Mengapa cocok |
| --- | --- |
| Multi-card dashboard | Pasien memindai poli yang dituju tanpa membaca seluruh layar. |
| Tab/filter kategori | Banyak poli tetap muat tanpa mengecilkan angka. |
| Papan keberangkatan (angka besar, `tabular-nums`) | Informasi berubah cepat dan dibaca dari jarak jauh. |
| Footer informatif | Petunjuk ruang tunggu tidak mengganggu nomor panggilan. |

## Implementasi

- Logika murni: `src/features/shared/antrianPoliklinikModel.ts`
  (dinormalisasi & diuji di `tests/unit/antrianPoliklinikModel.test.ts`).
- UI: `src/features/antrianPoliklinikDisplay.ts`.
- Content script terdaftar di `manifest.json` dan ikut di-build oleh
  `scripts/build.mjs`.
