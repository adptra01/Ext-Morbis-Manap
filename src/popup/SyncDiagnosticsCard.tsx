import { useCallback, useEffect, useState } from 'react';
import { sendMessage, MessageTypes } from '../shared/messaging';
import { Button } from '../ui/components/button';
import { DEFAULT_FARMASI_BASE, resolveMirrorBase } from './diagnosticsBase';

/**
 * Diagnostik sinkronisasi mark farmasi: base URL yang benar-benar dipakai,
 * tes koneksi ke endpoint mark (slug TEST, ids=0 → tidak menyentuh pasien),
 * dan kirim paksa antrean outbox mark lewat service worker.
 * Base dibaca dari cermin chrome.storage.local (sumber yang sama dengan SW),
 * bukan localStorage halaman yang tidak ada di konteks background.
 */
const MIRROR_KEY = 'ext-farmasi-app-base';

export function SyncDiagnosticsCard() {
  const [base, setBase] = useState(DEFAULT_FARMASI_BASE);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<string | null>(null);
  const [flushing, setFlushing] = useState(false);
  const [flushResult, setFlushResult] = useState<string | null>(null);

  useEffect(() => {
    chrome.storage.local
      .get(MIRROR_KEY)
      .then((v) => setBase(resolveMirrorBase(v?.[MIRROR_KEY])))
      .catch(() => undefined);
  }, []);

  const testConnection = useCallback(async () => {
    setTesting(true);
    setTestResult(null);
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 10000);
    try {
      const res = await fetch(base + '/api/farmasi/mark/farmasi-test/list?ids=0', {
        cache: 'no-store',
        signal: ctrl.signal,
      });
      const body = (await res.text()).replace(/\s+/g, ' ').slice(0, 90);
      setTestResult(`HTTP ${res.status} ${body}`);
    } catch (e) {
      setTestResult('Gagal: ' + (e as Error).message);
    } finally {
      clearTimeout(timer);
      setTesting(false);
    }
  }, [base]);

  const flushMarks = useCallback(async () => {
    setFlushing(true);
    setFlushResult(null);
    try {
      const r = await sendMessage<'MARKS_FLUSH'>({ type: MessageTypes.MARKS_FLUSH });
      setFlushResult(
        r?.ok === false
          ? 'Gagal: ' + (r.error || 'service worker menolak')
          : `terkirim ${r?.sent ?? 0}, gagal ${r?.failed ?? 0}, sisa ${r?.pending ?? 0}`,
      );
    } catch (e) {
      setFlushResult('Gagal: ' + (e as Error).message);
    } finally {
      setFlushing(false);
    }
  }, []);

  return (
    <div className="mt-3 rounded-lg border border-border p-3">
      <p className="text-md-xs font-medium text-foreground">Sinkronisasi Mark Farmasi</p>
      <p className="mt-1 text-[10px] text-muted-foreground break-all">Base: {base}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        <Button variant="secondary" size="xs" onClick={testConnection} disabled={testing}>
          {testing ? 'Menguji…' : 'Test koneksi'}
        </Button>
        <Button variant="secondary" size="xs" onClick={flushMarks} disabled={flushing}>
          {flushing ? 'Mengirim…' : 'Kirim antrean mark'}
        </Button>
      </div>
      {testResult && (
        <p className="mt-1 text-[10px] text-foreground break-all">Test: {testResult}</p>
      )}
      {flushResult && (
        <p className="mt-1 text-[10px] text-foreground break-all">Flush: {flushResult}</p>
      )}
    </div>
  );
}
