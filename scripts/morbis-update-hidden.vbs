' =====================================================================
'  MORBIS Ext -- launcher update TERSEMBUNYI (Windows)
'
'  Menjalankan morbis-update-main.bat --silent TANPA jendela terminal,
'  lalu menulis seluruh output ke:
'      %USERPROFILE%\morbis-ext-update.log
'  Log lama yang sudah lewat 512 KB digeser ke morbis-ext-update-prev.log.
'
'  Dipakai Task Scheduler, misalnya:
'      wscript.exe "C:\...\scripts\morbis-update-hidden.vbs"
'
'  GENERIK: untuk extension lain, salin file ini ke folder script
'  extension tersebut lalu ubah BAT_NAME / BAT_ARGS / LOG_NAME di bawah.
'  Path bat selalu dicari relatif terhadap lokasi file VBS ini, jadi
'  task tidak perlu menyetel "Start in".
' =====================================================================
Option Explicit

' ---------- KONFIGURASI ----------
Const BAT_NAME = "morbis-update-main.bat"
Const BAT_ARGS = "--silent"
Const LOG_NAME = "morbis-ext-update.log"
Const LOG_MAX_BYTES = 524288   ' 512 KB

Dim fso, sh, Q, scriptDir, batPath, logPath, prevLogPath, cmd, rc
Set fso = CreateObject("Scripting.FileSystemObject")
Set sh  = CreateObject("WScript.Shell")
Q = Chr(34)

scriptDir   = fso.GetParentFolderName(WScript.ScriptFullName)
batPath     = fso.BuildPath(scriptDir, BAT_NAME)
logPath     = fso.BuildPath(sh.ExpandEnvironmentStrings("%USERPROFILE%"), LOG_NAME)
prevLogPath = fso.BuildPath(fso.GetParentFolderName(logPath), _
                            fso.GetBaseName(LOG_NAME) & "-prev." & fso.GetExtensionName(LOG_NAME))

' Rotasi sederhana supaya log tugas berkala tidak membengkak tanpa batas.
' Gagal rotasi (mis. log sedang dibuka aplikasi lain) tidak boleh
' menggagalkan update - lanjut saja menulis ke log yang ada.
If fso.FileExists(logPath) Then
    On Error Resume Next
    If fso.GetFile(logPath).Size > LOG_MAX_BYTES Then
        If fso.FileExists(prevLogPath) Then fso.DeleteFile prevLogPath, True
        fso.MoveFile logPath, prevLogPath
    End If
    On Error GoTo 0
End If

If Not fso.FileExists(batPath) Then
    TulisLog "GAGAL: file bat tidak ditemukan: " & batPath
    WScript.Quit 1
End If

TulisLog "===== mulai " & Now & " ====="

' Bentuk perintah: cmd /c ""<bat>" <args> >> "<log>" 2>&1"
' Dua kutip di depan wajib: cmd melepas satu pasang kutip terluar,
' sehingga path bat/log yang mengandung spasi tetap utuh.
cmd = "cmd /c " & Q & Q & batPath & Q & " " & BAT_ARGS & _
      " >> " & Q & logPath & Q & " 2>&1" & Q

' 0 = jendela tersembunyi, True = tunggu sampai proses selesai
' (supaya Task Scheduler baru menandai task selesai saat update benar-benar
' beres dan log sudah lengkap).
rc = sh.Run(cmd, 0, True)

TulisLog "===== selesai " & Now & ", exit code " & rc & " ====="
WScript.Quit rc

' Menulis satu baris ke log (mode append). Dipakai sebelum & sesudah bat.
Sub TulisLog(teks)
    Dim f
    On Error Resume Next
    Set f = fso.OpenTextFile(logPath, 8, True)   ' 8 = ForAppending
    If Err.Number = 0 Then
        f.WriteLine teks
        f.Close
    End If
    On Error GoTo 0
End Sub
