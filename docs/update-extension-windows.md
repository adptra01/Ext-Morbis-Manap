# Update Extension di Windows (tanpa jendela terminal)

Panduan ini untuk PC pemakai Windows yang menjalankan update extension MORBIS
secara berkala. Tujuannya: penarikan versi baru berjalan di latar belakang
(tanpa jendela terminal), dan pemakai tahu langkah kecil yang tetap harus
dilakukan di Chrome setelahnya.

## Alur singkat

```
Task Scheduler
  -> wscript.exe "...\scripts\morbis-update-hidden.vbs"   (tanpa UI)
       -> morbis-update-main.bat --silent                   (tersembunyi)
            -> git fetch + reset --hard ke %USERPROFILE%\morbis-ext
       -> log: %USERPROFILE%\morbis-ext-update.log
  -> (setelahnya) user klik REFRESH di chrome://extensions
```

File terkait di repo:

| File                               | Fungsi                                                                                                                        |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `scripts/morbis-update-main.bat`   | Penarik versi (clone/reset branch `main` ke `%USERPROFILE%\morbis-ext`). Mode normal membuka Chrome; `--silent` / `-s` tidak. |
| `scripts/morbis-update-hidden.vbs` | Launcher tanpa jendela: menjalankan bat `--silent`, redirect output ke log.                                                   |
| `deploy/Install_Morbis_Ext.bat`    | Utilitas pasang/perbarui/uninstall (termasuk mode `pull` dan penjadwalan bawaan).                                             |

> Catatan: `deploy/Install_Morbis_Ext.bat` punya mekanisme jadwal sendiri
> (mode `[5]`, task "Morbis Ext Update" memanggil `morbis-utilitas.bat pull`).
> Panduan ini berlaku untuk task yang memanggil `morbis-update-main.bat`
> (mis. task buatan IT dengan nama lain). Prinsip VBS-nya sama untuk keduanya.

## Migrasi otomatis: task lama pindah sendiri ke mode tersembunyi

Extension Chrome **tidak bisa** mengubah Windows Task Scheduler sendiri
(sandbox browser). Yang menjembatani adalah skrip update yang sudah berjalan
di PC itu:

1. `deploy/Install_Morbis_Ext.bat` versi baru menulis launcher
   `%LOCALAPPDATA%\Morbis\morbis-update-hidden.vbs` dan mengarahkan task
   "Morbis Ext Update" + protokol `morbisext://update` ke launcher itu.
2. Saat task **lama** masih berjalan (update berikutnya, jendela terminal
   masih muncul sekali), mode `pull` memanggil `:MigrateHiddenTask`:
   `schtasks /Change /TN "Morbis Ext Update" /TR "wscript.exe ...vbs"`.
3. Update **berikutnya dan seterusnya** berjalan tanpa jendela terminal.

Mode mesin (`pull`) selalu berjalan tanpa membuka Chrome - skrip
`deploy/Install_Morbis_Ext.bat` menyetel `PULL_QUIET=1` di :DISPATCH_PULL.
Launcher VBS sekarang memanggil salinan repo
(`%USERPROFILE%\morbis-ext\docs\Install_Morbis_Ext.bat pull`), bukan
salinan lokal. Setelah pull berhasil, skrip juga mensinkron salinan terbaru
(`docs/Install_Morbis_Ext.bat`) ke `%LOCALAPPDATA%\Morbis\morbis-utilitas.bat`,
supaya jalur manual tetap memakai skrip terbaru. Kalau migrasi gagal
(mis. task milik admin lain), skrip mencatatnya di log dan tetap memakai
cara lama - bukan error.

Tidak perlu langkah manual di tiap PC: cukup versi installer baru dijalankan
sekali (atau task lama menjalankan `pull` sekali) maka task-nya berpindah
sendiri. Untuk menerapkannya sekarang tanpa menunggu jadwal:
`%LOCALAPPDATA%\Morbis\morbis-utilitas.bat pull`.

## 1. Menjalankan update

### Mode normal (jendela terlihat)

Klik dua kali `scripts\morbis-update-main.bat`. Jendela cmd tampil, progres
tercetak, dan di akhir Chrome dibuka ke `chrome://extensions`.

### Mode senyap (tanpa jendela)

Dari Run dialog (`Win+R`) atau shortcut:

```
wscript.exe "C:\Users\<user>\...\scripts\morbis-update-hidden.vbs"
```

Tidak ada jendela yang muncul. Semua output masuk ke
`%USERPROFILE%\morbis-ext-update.log`.

### Untuk debugging (tetap senyap tapi bisa dilihat)

Jalankan bat langsung dari cmd:

```
scripts\morbis-update-main.bat --silent
```

Output tampil di konsol; Chrome tidak dibuka dan tidak ada jeda `timeout`.

Melihat log terakhir:

```
powershell -NoProfile -Command "Get-Content -Tail 40 (Join-Path $env:USERPROFILE 'morbis-ext-update.log')"
```

atau di cmd: `type "%USERPROFILE%\morbis-ext-update.log"`.

## 2. Mengubah Task Scheduler agar memanggil VBS

1. Buka **Task Scheduler** (`taskschd.msc`).
2. Pilih task yang selama ini memanggil `morbis-update-main.bat`
   (namanya bisa berbeda di tiap PC).
3. Tab **Actions** -> pilih action-nya -> **Edit**.
4. Isi:
   - **Program/script**: `wscript.exe`
     (lebih aman: `C:\Windows\System32\wscript.exe`)
   - **Add arguments**:
     `"C:\Users\<user>\...\scripts\morbis-update-hidden.vbs"`
     (kutip karena path biasanya mengandung spasi)
   - **Start in**: boleh dikosongkan. VBS mencari bat relatif terhadap
     lokasi file VBS itu sendiri.
5. **OK**. Trigger (mis. tiap 30 menit atau saat logon) tidak perlu diubah.

Untuk membuat task baru: **Create Task** (bukan _Basic Task_) -> tab
**Triggers** (mis. _Daily_ atau _At log on_) -> tab **Actions** dengan isian
di atas -> **OK**.

### Opsi "Run whether user is logged on or not"

Di tab **General**, pilih **Run whether user is logged on or not**, lalu
**OK** dan masukkan password akun Windows tersebut (task tetap tersimpan
walau user belum login).

Yang perlu dipertimbangkan sebelum memilih opsi ini (lihat juga bagian 7):

- Task berjalan di sesi latar (tanpa desktop), jadi tidak ada UI yang bisa
  diklik - termasuk prompt UAC.
- `%USERPROFILE%` mengikuti akun yang menjalankan task. Jalankan sebagai
  user yang sama yang memiliki folder `%USERPROFILE%\morbis-ext` dan Git.
- Instalasi Git lewat `winget` (kalau Git belum ada) atau akses jaringan
  khusus (drive ter-map) belum tentu berjalan di sesi non-interaktif.
  Rekomendasi: pastikan Git dan folder clone sudah siap sebelum memakai
  opsi ini.
- Opsi ini tidak mempercepat langkah REFRESH di Chrome: klik di
  `chrome://extensions` tetap butuh sesi desktop user.

### Verifikasi task berjalan

- Tab **History** (aktifkan _Enable All Tasks History_ bila kosong) atau
  kolom **Last Run Result**: `0x0` = sukses, `0x1` = bat gagal (baca log).
- Buka `%USERPROFILE%\morbis-ext-update.log`: harus ada baris
  `===== mulai ... =====` dan `===== selesai ..., exit code 0 =====`
  dengan timestamp baru.

## 3. Mengaktifkan versi baru di Chrome

Update terjadwal hanya mengganti file di disk. Chrome yang memuat extension
`unpacked` **tidak** otomatis membaca ulang file tersebut.

### Extension unpacked (Load unpacked)

1. Buka `chrome://extensions`, nyalakan **Developer mode** bila belum.
2. Pada kartu **MORBIS Ext Unofficial**, klik tombol **Reload**
   (ikon panah melingkar). Versi di kartu harus berubah.
3. Buka halaman MORBIS lalu tekan **Ctrl+Shift+R** (hard reload), atau
   tutup semua tab MORBIS dan buka lagi.
4. Alternatif: **restart Chrome** - saat start, extension unpacked dimuat
   ulang dari foldernya. Tetap cek versinya di `chrome://extensions`.

Pastikan extension dimuat dari `%USERPROFILE%\morbis-ext` (bukan folder
lain), kalau tidak update tadi tidak berpengaruh.

### Extension dari CRX / CI / policy

Kalau extension dipasang lewat policy atau CRX dari `update.xml`, browser
akan mengecek versi baru sendiri secara berkala lalu memasangnya - tidak
perlu klik REFRESH. Untuk memaksa manual:

1. Buka halaman deploy/update:
   `https://adptra01.github.io/Ext-Morbis-Manap/` (lihat `update.xml`).
2. Catat versi di `update.xml` dan unduh CRX terbaru, biasanya di
   `https://adptra01.github.io/Ext-Morbis-Manap/releases/v<versi>/morbis-v<versi>.crx`.
3. Pasang CRX (dengan Developer mode, drag ke `chrome://extensions` atau
   lewat jalur policy yang dipakai PC).
4. **Versi di `manifest.json` harus lebih tinggi** dari yang terpasang.
   Chrome menolak versi sama atau lebih lama, jadi kalau CRX tidak berubah,
   periksa dulu versinya di `update.xml`.

Jangan mengedit `update.xml` manual - file itu dibuat CI (`scripts/pack.mjs`).

> Langkah reload/refresh di `chrome://extensions` **tidak bisa
> diotomatisasi dari luar Chrome**. Chrome tidak menyediakan perintah
> baris-komando atau API eksternal untuk me-reload extension unpacked;
> ini sengaja demi keamanan. Karena itu task terjadwal hanya menarik file,
> dan satu klik REFRESH tetap milik user.

## 4. Mengecek versi terpasang

- **Manifest** di folder extension:
  `manifest.json` -> `"version"` (mis. `"1.5.391"`).
  PowerShell: `(Get-Content "$env:USERPROFILE\morbis-ext\manifest.json" -Raw | ConvertFrom-Json).version`
- **Commit terakhir** folder repo extension:
  `git -C "%USERPROFILE%\morbis-ext" log --oneline -1`
  (tag rilis, kalau ada: `git describe --tags`)
- **Chrome**: kartu extension di `chrome://extensions` menampilkan versi
  yang sedang dimuat.
- **Update live**: versi di `https://adptra01.github.io/Ext-Morbis-Manap/update.xml`.
- **Log update**: baris `===== selesai ..., exit code 0 =====` di
  `%USERPROFILE%\morbis-ext-update.log`.

Versi di Chrome bisa lebih lama daripada `manifest.json` di disk - itulah
tanda masih perlu klik REFRESH.

## 5. Pola generik untuk extension lain yang terjadwal

`morbis-update-hidden.vbs` tidak khusus MORBIS. Untuk extension lain:

1. Salin file VBS ke folder script extension tersebut (mis.
   `D:\lain\scripts\update-hidden.vbs`).
2. Ubah tiga konstanta di bagian atas:
   - `BAT_NAME` -> nama bat di folder yang sama (path relatif ke VBS),
   - `BAT_ARGS` -> argumen senyap bat tersebut (`--silent`, `-s`, atau
     kosong bila bat-nya memang tidak interaktif),
   - `LOG_NAME` -> nama log unik per extension (mis.
     `lain-ext-update.log`), supaya log tidak bercampur.
3. Pastikan bat-nya mendukung argumen senyap seperti
   `morbis-update-main.bat` (tidak menunggu tombol, tidak membuka UI).
   Kalau belum, tambahkan pola yang sama di bat-nya:
   `set "SILENT="` + `if /i "%~1"=="--silent" set "SILENT=1"`, lalu
   bungkus `timeout`/pembukaan browser dengan `if not defined SILENT`.
4. Arahkan action Task Scheduler ke
   `wscript.exe "...\update-hidden.vbs"`.

Verifikasi log berjalan: jalankan VBS sekali lewat `wscript.exe`, lalu cek
baris `mulai`/`selesai` dengan timestamp baru dan `exit code 0`. Setelah itu
baru percayakan ke jadwal.

## 6. Troubleshooting

| Gejala                              | Periksa                                                                                                                  |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Log tidak bertambah                 | Action task masih menunjuk bat lama / path VBS salah / task tidak berjalan (lihat History).                              |
| `exit code 1` di log                | Penyebabnya tercetak di log di atas baris `selesai` (mis. `git fetch` gagal karena jaringan).                            |
| Git tidak ditemukan saat task jalan | Git belum terpasang untuk akun itu, atau PATH berbeda di sesi task. Pasang Git, lalu jalankan task sekali secara manual. |
| Versi di Chrome tidak berubah       | File sudah baru tapi extension belum di-REFRESH; atau extension dimuat dari folder lain.                                 |
| Chrome tidak menerima CRX           | Versi CRX <= versi terpasang, atau `update.xml` menunjuk CRX yang belum ada (404).                                       |

## 7. Asumsi yang perlu diverifikasi di Windows

Panduan ini ditulis tanpa bisa menguji Windows langsung. Yang perlu dicek
saat pertama dipakai:

- `wscript.exe` + `WScript.Shell.Run(cmd, 0, True)` benar-benar tidak
  memunculkan jendela cmd sama sekali, dan exit code bat diteruskan.
- Pola kutip ganda `cmd /c ""<bat>" ... >> "<log>" 2>&1"` tetap benar untuk
  path yang mengandung spasi di PC user.
- Pada opsi **Run whether user is logged on or not**: perilaku `winget`
  (instal Git), `git` (kredensial/PATH), dan akses drive jaringan belum
  teruji - disarankan Git + clone sudah siap sebelum opsi ini dipakai.
- Restart Chrome dianggap memuat ulang extension unpacked dari disk; tetap
  verifikasi versinya di kartu extension.
- Rotasi log (512 KB -> `morbis-ext-update-prev.log`) bisa gagal bila log
  sedang dibuka aplikasi lain; update tetap lanjut, hanya log tidak dirotasi.
