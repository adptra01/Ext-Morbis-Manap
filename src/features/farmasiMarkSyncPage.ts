/**
 * farmasiMarkSyncPage — tombol "Sinkron Data Penanda Farmasi" pada halaman
 * rekap penerimaan resep antrian (Reports SIMRS): /rs/penerimaan-resep-antrian.
 *
 * Sinkron manual:
 * - PUSH: kirim mark farmasi lokal (outbox chrome.storage.local) ke server bertahap.
 * - PULL status server ke local terjadi saat halaman detail resep MORBIS dibuka/refresh
 *   (refreshCentral). Halaman rekap ini fokus mengirim antrean lokal.
 *
 * Berjalan di domain reports (dev.rsudkotajambi.id/rs) — bukan halaman MORBIS.
 */
const BTN_ID = 'ext-sync-farmasi-mark-report-btn';
const STATUS_ID = 'ext-sync-farmasi-mark-report-status';

function byId<T extends HTMLElement>(id: string): T | null {
  return document.getElementById(id) as T | null;
}

async function getStats(): Promise<{ pending: number; failed: number; total: number }> {
  try {
    const all = (await chrome.storage.local.get(null)) as Record<string, unknown>;
    let pending = 0;
    let failed = 0;
    for (const [k, v] of Object.entries(all)) {
      if (!k.startsWith('morbis_outbox_farmasi-')) continue;
      const e = v as { failed?: boolean } | null;
      if (!e || typeof e !== 'object') continue;
      if (e.failed) failed++;
      else pending++;
    }
    return { pending, failed, total: pending + failed };
  } catch {
    return { pending: 0, failed: 0, total: 0 };
  }
}

function setStatus(text: string, busy = false): void {
  const el = byId<HTMLSpanElement>(STATUS_ID);
  const btn = byId<HTMLButtonElement>(BTN_ID);
  if (el) {
    el.textContent = text;
    el.style.display = text ? 'inline-block' : 'none';
  }
  if (btn) {
    btn.disabled = busy;
    btn.style.opacity = busy ? '0.7' : '';
    btn.style.cursor = busy ? 'wait' : 'pointer';
  }
}

async function refreshBadge(): Promise<void> {
  const btn = byId<HTMLButtonElement>(BTN_ID);
  if (btn?.dataset.syncing === '1') return;
  const s = await getStats();
  if (s.total > 0)
    setStatus(`Belum sinkron: ${s.pending}${s.failed ? `, gagal: ${s.failed}` : ''}`);
  else setStatus('');
}

function sendFlush(limit: number): Promise<{
  ok: boolean;
  sent?: number;
  failed?: number;
  pending?: number;
  locked?: boolean;
  error?: string;
}> {
  return new Promise((resolve) => {
    try {
      chrome.runtime.sendMessage({ type: 'MARKS_FLUSH', mode: 'farmasi', limit }, (r) => {
        const err = chrome.runtime.lastError;
        if (err) resolve({ ok: false, error: err.message });
        else
          resolve(
            (r as {
              ok: boolean;
              sent?: number;
              failed?: number;
              pending?: number;
              locked?: boolean;
              error?: string;
            }) || { ok: false, error: 'no response' },
          );
      });
    } catch (e) {
      resolve({ ok: false, error: e instanceof Error ? e.message : 'send failed' });
    }
  });
}

async function runSync(): Promise<void> {
  const btn = byId<HTMLButtonElement>(BTN_ID);
  if (!btn || btn.dataset.syncing === '1') return;
  btn.dataset.syncing = '1';
  setStatus('Menyiapkan sinkron...', true);
  try {
    const before = await getStats();
    const total = before.total;
    let sentTotal = 0;
    let loops = 0;
    const maxLoops = Math.max(10, Math.ceil(total / 10) + 8);
    while (total > 0 && loops < maxLoops) {
      loops++;
      const stats = await getStats();
      const done = Math.max(0, total - stats.total);
      const pct = total > 0 ? Math.min(100, Math.round((done / total) * 100)) : 100;
      setStatus(`Sinkron ${pct}% (${done}/${total})...`, true);
      if (stats.total === 0) break;

      const res = await sendFlush(20);
      if (!res.ok) {
        setStatus(`Gagal sinkron: ${res.error || 'error'}`);
        return;
      }
      const sent = res.sent || 0;
      const failed = res.failed || 0;
      const pending = res.pending || 0;
      sentTotal += sent;
      if (res.locked) {
        setStatus(`Sinkron sedang berjalan di proses lain... (${done}/${total})`);
        await new Promise((r2) => setTimeout(r2, 1200));
        continue;
      }
      if (sent === 0 && failed === 0 && pending > 0) {
        const s = await getStats();
        setStatus(`Tertunda ${s.total} (jaringan/backoff). Terkirim: ${sentTotal}`);
        return;
      }
      await new Promise((r2) => setTimeout(r2, 350));
    }
    const after = await getStats();
    if (after.total === 0) {
      setStatus(
        total === 0 ? 'Tidak ada penanda lokal yang tertunda.' : `Selesai. Terkirim: ${sentTotal}`,
      );
    } else {
      setStatus(
        `Sisa belum sinkron: ${after.total}. Terkirim: ${sentTotal}${after.failed ? `, gagal: ${after.failed}` : ''}`,
      );
    }
  } finally {
    btn.dataset.syncing = '0';
    btn.disabled = false;
    btn.style.opacity = '';
    btn.style.cursor = 'pointer';
    window.setTimeout(() => {
      void refreshBadge();
    }, 1500);
  }
}

function mount(): void {
  const existingBtn = byId<HTMLButtonElement>(BTN_ID);
  const btn = existingBtn || document.createElement('button');
  if (!existingBtn) {
    const anchor =
      (document.querySelector(
        'a[href*="export"], button[type="submit"], .btn-primary, .btn-success',
      ) as HTMLElement | null) ||
      document.querySelector('form') ||
      document.body;

    const wrap = document.createElement('div');
    wrap.id = 'ext-sync-farmasi-mark-report-wrap';
    wrap.style.cssText =
      'display:inline-flex;align-items:center;gap:8px;margin:8px 0;flex-wrap:wrap;';

    btn.id = BTN_ID;
    btn.type = 'button';
    btn.textContent = 'Sinkron Data Penanda Farmasi';
    btn.style.cssText =
      'padding:8px 14px;border-radius:6px;border:1px solid #2563eb;background:#2563eb;color:#fff;font-weight:600;cursor:pointer;';
    btn.title = 'Kirim penanda farmasi lokal (belum sinkron) ke server secara bertahap';

    const status = document.createElement('span');
    status.id = STATUS_ID;
    status.style.cssText = 'display:none;font-size:12px;color:#444;';

    const note = document.createElement('span');
    note.style.cssText = 'font-size:11px;color:#666;';
    note.textContent =
      'Penanda lokal dikirim bertahap; data server terbaca saat buka detail resep.';

    wrap.appendChild(btn);
    wrap.appendChild(status);
    wrap.appendChild(note);
    if (anchor.parentNode) anchor.parentNode.insertBefore(wrap, anchor.nextSibling);
    else document.body.insertBefore(wrap, document.body.firstChild);
  } else {
    // Tombol native (blade reports-app) sudah ada — cukup tambahkan span status bila belum ada.
    if (!byId(STATUS_ID)) {
      const status = document.createElement('span');
      status.id = STATUS_ID;
      status.className = 'text-xs text-gray-500 dark:text-gray-400';
      status.style.display = 'none';
      existingBtn.parentNode?.insertBefore(status, existingBtn.nextSibling);
    }
  }

  if (!btn.dataset.extFarmasiSyncWired) {
    btn.dataset.extFarmasiSyncWired = '1';
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      void runSync();
    });
  }

  try {
    const w = window as unknown as {
      __extFarmasiMarkSyncPageListener?: (
        changes: Record<string, chrome.storage.StorageChange>,
        area: string,
      ) => void;
    };
    if (!w.__extFarmasiMarkSyncPageListener) {
      w.__extFarmasiMarkSyncPageListener = (changes, area) => {
        if (area !== 'local') return;
        if (Object.keys(changes).some((k) => k.startsWith('morbis_outbox_farmasi-')))
          void refreshBadge();
      };
      chrome.storage.onChanged.addListener(w.__extFarmasiMarkSyncPageListener);
    }
  } catch {
    /* ignore */
  }

  void refreshBadge();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', mount);
} else {
  mount();
}
