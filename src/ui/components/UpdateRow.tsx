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
 * Tombol Update memakai mekanisme resmi Chrome lebih dulu:
 * `runtime.requestUpdateCheck()` lalu `runtime.onUpdateAvailable` →
 * `runtime.reload()` (hanya untuk instalasi CRX/Store ber-update_url).
 * Bila tidak tersedia (mis. "Load unpacked"), fallback ke protokol
 * `morbisext://update` yang didaftarkan installer di PC ini, lalu
 * "Muat ulang" untuk membaca file baru.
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

  // Update yang sudah diunduh Chrome diterapkan saat komponen ini aktif.
  useEffect(() => {
    const onAvailable = (details: { version: string }): void => {
      setNote(`Versi ${details.version} siap dipasang - memuat ulang extension...`);
      try {
        chrome.runtime.reload();
      } catch {
        setNote('Update siap - buka chrome://extensions lalu klik REFRESH.');
      }
    };
    try {
      chrome.runtime.onUpdateAvailable.addListener(onAvailable);
    } catch {
      return;
    }
    return () => {
      try {
        chrome.runtime.onUpdateAvailable.removeListener(onAvailable);
      } catch {
        /* abaikan */
      }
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

  const openUpdaterProtocol = (): void => {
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

  const launchUpdater = (): void => {
    const done = (status?: string, version?: string): void => {
      if (status === 'update_available') {
        setNote(`Versi ${version ?? 'baru'} ditemukan - Chrome mengunduh & memasang otomatis...`);
      } else if (status === 'no_update') {
        setNote('Chrome menyatakan extension sudah versi terbaru.');
      } else if (status === 'throttled') {
        setNote('Cek update dibatasi Chrome - coba lagi beberapa menit.');
      } else {
        openUpdaterProtocol();
      }
    };
    try {
      chrome.runtime.requestUpdateCheck((status, details) => done(status, details?.version));
    } catch {
      // "Load unpacked" tidak mendukung update otomatis → jalur installer.
      openUpdaterProtocol();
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
