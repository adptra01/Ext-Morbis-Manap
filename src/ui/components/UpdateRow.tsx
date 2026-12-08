import { useCallback, useEffect, useState, type ReactElement } from 'react';
import { Download, RefreshCw } from 'lucide-react';
import { Button } from './button';
import {
  UPDATE_INFO_KEY,
  currentVersion,
  fetchLatestVersion,
  isNewerVersion,
  type UpdateState,
} from '../../features/shared/updateCheck.js';

/**
 * Baris update versi ekstensi.
 *
 * Ekstensi tidak bisa memasang dirinya sendiri: tombol Update memanggil
 * protokol `morbisext://update` yang didaftarkan installer di PC ini
 * (menjalankan `morbis-utilitas.bat pull`). Setelah pull selesai, klik
 * "Muat ulang" agar Chrome membaca file baru.
 */
export function UpdateRow({ compact = false }: { compact?: boolean }): ReactElement {
  const current = currentVersion();
  const [state, setState] = useState<UpdateState | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');

  useEffect(() => {
    let alive = true;
    void chrome.storage.local
      .get(UPDATE_INFO_KEY)
      .then((raw) => {
        if (!alive) return;
        const v = raw?.[UPDATE_INFO_KEY] as UpdateState | undefined;
        if (v && typeof v.at === 'number') setState(v);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const check = useCallback(async () => {
    setBusy(true);
    setNote('');
    try {
      const info = await fetchLatestVersion('production');
      const next: UpdateState = {
        at: Date.now(),
        current,
        latest: info?.version ?? null,
        newer: info ? isNewerVersion(info.version, current) : false,
        codebase: info?.codebase,
      };
      setState(next);
      await chrome.storage.local.set({ [UPDATE_INFO_KEY]: next });
      if (!info) setNote('Gagal cek versi — server update tidak terjangkau.');
    } catch {
      setNote('Gagal cek versi.');
    } finally {
      setBusy(false);
    }
  }, [current]);

  const launchUpdater = (): void => {
    try {
      const a = document.createElement('a');
      a.href = 'morbisext://update';
      a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setNote('Updater dijalankan. Setelah selesai, klik "Muat ulang".');
    } catch {
      setNote('Protokol morbisext belum terdaftar — jalankan Install_Morbis_Ext.bat.');
    }
  };

  const reload = (): void => {
    try {
      chrome.runtime.reload();
    } catch {
      setNote('Muat ulang gagal — buka chrome://extensions dan klik REFRESH.');
    }
  };

  const status = state
    ? state.newer
      ? `Versi baru ${state.latest} tersedia (terpasang ${current}).`
      : state.latest
        ? `Versi terpasang ${current} — sudah terbaru.`
        : `Versi terpasang ${current}.`
    : `Versi terpasang ${current}.`;

  return (
    <div className={compact ? 'px-3 py-2 space-y-1.5' : 'px-4 py-2.5 space-y-1.5'}>
      <div className="flex items-center justify-between gap-2">
        <span
          className={`text-[11px] leading-tight ${
            state?.newer ? 'font-semibold text-destructive' : 'text-muted-foreground'
          }`}
        >
          {status}
        </span>
        <Button variant="ghost" size="xs" onClick={() => void check()} disabled={busy}>
          <RefreshCw className="size-3.5" />
          Cek
        </Button>
      </div>
      <div className="flex items-center gap-2">
        <Button
          variant={state?.newer ? 'default' : 'secondary'}
          size="xs"
          className="flex-1"
          onClick={launchUpdater}
        >
          <Download className="size-3.5" />
          Update
        </Button>
        <Button variant="secondary" size="xs" className="flex-1" onClick={reload}>
          <RefreshCw className="size-3.5" />
          Muat ulang
        </Button>
      </div>
      {note ? <p className="text-[10px] text-muted-foreground leading-tight">{note}</p> : null}
    </div>
  );
}
