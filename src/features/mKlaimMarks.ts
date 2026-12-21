/**
 * mKlaimMarks — mark tambahan M-KLAIM (Labor, Radiologi, Batal Berobat,
 * Readmisi, Pulang Sendiri, Anamnesa, Billing).
 * Satu engine generik untuk 7 mark, masing-masing punya toggle config,
 * tombol + badge di list & footer detail, sinkron pusat lintas-PC.
 *
 * Alur tulis (tahan offline/mati):
 *   klik → state lokal + chip langsung berubah → `markOutbox.enqueue()`
 *   (chrome.storage.local) → service worker mengirim dengan retry sampai
 *   server menjawab 2xx. Tidak ada lagi "pending" yang menelan klik.
 *
 * Alur baca:
 *   refresh pusat 15 dtk (atau segera saat daftar id halaman berubah) →
 *   merge (bukan replace) → simpan mark pusat sebagai `fromCentral` →
 *   rekonsiliasi unmark lintas-PC (mark yang tak ada di pusat & tak punya
 *   antrean lokal dibuang).
 */
import { getMorbisGlobals } from './shared/types.js';
import { isFeatureEnabled, whenFeatureEnabled } from './shared/featureGate.js';
import { MARK_DEFS, startMarkBar, startDetailMarkBar } from './shared/mKlaimMarkBar.js';
import { injectCSS } from '../shared/ui/index.js';
import { logUsage } from './shared/usageLog.js';
import { readPetugas } from './shared/resumeHistory.js';
import { runWhenIdle } from './shared/whenIdle.js';
import {
  loadMarkMap,
  setMark,
  setMarks,
  removeMark,
  resolveMark,
  clearUnmark,
  readUnmarks,
  forgetMarks,
  collectAbsentMarks,
  reconcileTombstones,
  type MarkMap,
} from './shared/markStorage.js';
import { fetchMarkBatch, type CentralMark } from './shared/markApi.js';
import {
  enqueue,
  statesByMark,
  pendingIds,
  retryAll,
  retryOne,
  discardIfFailed,
  subscribeOutbox,
  type OutboxState,
} from './shared/markOutbox.js';
import { fetchResumeCentral } from './shared/casemixApi.js';
import {
  isPulangSendiriSnap,
  latestResumeAfter,
  readmisiHintIds,
  type VisitHintInput,
} from './shared/markHints.js';
import { MARK_CACHE_PREFIX } from './shared/dailyJob.js';
import {
  detailIdVisit,
  parseDetailPairs,
  collectDetailPairs,
  findDetailFooter,
} from './mKlaimTelaah.js';
import { extractPatientInfo, badgeCellFor, type PatientInfo } from './mKlaimPreOp.js';

const g = getMorbisGlobals();

interface MarkConfig {
  key: string;
  mark: string;
  label: string;
  badge: string;
  color: string;
  border: string;
  bg: string;
}

const CONFIGS: MarkConfig[] = [
  {
    key: 'laborMarker',
    mark: 'labor',
    label: 'Labor',
    badge: 'LABOR',
    color: '#15803d',
    border: '#86efac',
    bg: '#dcfce7',
  },
  {
    key: 'radiologiMarker',
    mark: 'radiologi',
    label: 'Radiologi',
    badge: 'RADIOLOGI',
    color: '#0f766e',
    border: '#5eead4',
    bg: '#ccfbf1',
  },
  {
    key: 'batalBerobatMarker',
    mark: 'batal-berobat',
    label: 'Batal Berobat',
    badge: 'BATAL BEROBAT',
    color: '#b91c1c',
    border: '#fca5a5',
    bg: '#fee2e2',
  },
  {
    key: 'readmisiMarker',
    mark: 'readmisi',
    label: 'Readmisi',
    badge: 'READMISI',
    color: '#ea580c',
    border: '#fed7aa',
    bg: '#ffedd5',
  },
  {
    key: 'pulangSendiriMarker',
    mark: 'pulang-sendiri',
    label: 'Pulang Sendiri',
    badge: 'PULANG SENDIRI',
    color: '#0d9488',
    border: '#99f6e4',
    bg: '#ccfbf1',
  },
  {
    key: 'anamnesaMarker',
    mark: 'anamnesa',
    label: 'Anamnesa',
    badge: 'ANAMNESA',
    color: '#4338ca',
    border: '#c7d2fe',
    bg: '#e0e7ff',
  },
  {
    key: 'billingMarker',
    mark: 'billing',
    label: 'Billing',
    badge: 'BILLING',
    color: '#be185d',
    border: '#fbcfe8',
    bg: '#fce7f3',
  },
];

let cssInjected = false;
function ensureCss(): void {
  if (cssInjected) return;
  cssInjected = true;
  const rgba = (hex: string, a: number): string =>
    `rgba(${parseInt(hex.slice(1, 3), 16)}, ${parseInt(hex.slice(3, 5), 16)}, ${parseInt(hex.slice(5, 7), 16)}, ${a})`;
  const rules = CONFIGS.map(
    (c) => `
    .ext-mk-btn[data-ext-mk="${c.mark}"].active {
      background:${c.color} !important;border-color:${c.color} !important;color:#ffffff !important;
      font-weight:700;box-shadow:0 2px 6px ${rgba(c.color, 0.35)};
    }
    .ext-mk-btn[data-ext-mk="${c.mark}"].active:hover {
      background:${c.color} !important;border-color:${c.color} !important;
    }
    /* Footer detail: ukuran Bootstrap seperti Telaah/Partial, warna khas mark. */
    .ext-mk-btn.ext-mk-large[data-ext-mk="${c.mark}"] {
      display:inline-block;margin-left:8px;padding:6px 12px;
      font-size:14px;line-height:1.42857143;border-radius:4px;font-weight:600;
      background:${c.color} !important;border-color:${c.color} !important;color:#ffffff !important;
    }
    .ext-mk-btn.ext-mk-large[data-ext-mk="${c.mark}"]:hover {
      background:${c.color} !important;border-color:${c.color} !important;opacity:.9;
      transform:none;
    }
    .ext-mk-btn.ext-mk-large[data-ext-mk="${c.mark}"].active {
      box-shadow:0 2px 6px ${rgba(c.color, 0.45)};font-weight:700;
    }
    .ext-mk-badge[data-ext-mk="${c.mark}"] { background:${c.bg}; color:${c.color}; border-color:${c.border}; }
  `,
  ).join('');
  injectCSS(
    'ext-marks-styles',
    `@media print { .ext-mk-btn, .ext-mk-badge { display:none !important; } }
    /* Sama persis dengan tombol kecil Pre-op / Verif / Telaah / Detail. */
    .ext-mk-btn {
      display:inline-flex;align-items:center;justify-content:center;padding:3px 8px;
      font-size:11px;font-weight:600;line-height:1.4;border-radius:6px;border:1px solid #cbd5e1;
      background:#f8fafc;color:#475569;cursor:pointer;transition:all .15s ease;
      margin-left:4px;vertical-align:middle;user-select:none;text-decoration:none !important;
    }
    .ext-mk-btn:hover { background:#f1f5f9;border-color:#94a3b8;color:#1e293b;transform:translateY(-1px); }
    .ext-mk-btn:disabled { opacity:.65;cursor:wait;transform:none; }
    /* Status antrean: garis putus-putus = belum terkirim, merah = ditolak. */
    .ext-mk-btn[data-ext-outbox="pending"] { border-style:dashed; }
    .ext-mk-btn[data-ext-outbox="failed"] { border-color:#dc2626 !important; color:#b91c1c !important; }
    @keyframes ext-mk-pulse { 0%,100%{opacity:1} 50%{opacity:.55} }
    .ext-mk-badge {
      display:inline-block;padding:2px 6px;font-size:10px;font-weight:700;line-height:1.2;
      border-radius:4px;border:1px solid #cbd5e1;margin-left:6px;vertical-align:middle;
    }
    ${rules}`,
  );
}

interface Runtime {
  cfg: MarkConfig;
  central: Record<string, CentralMark> | null;
  /** Sukses fetch pusat terakhir — hanya maju bila respons OK. */
  centralAt: number;
  /** Percobaan fetch terakhir (termasuk gagal) — throttle, bukan sumber status. */
  centralTriedAt: number;
  /** Signature id halaman saat fetch terakhir dimulai. */
  centralSig: string;
  /** Nomor urut request — respons lama (out-of-order) dibuang. */
  centralSeq: number;
  /** Status antrean per id_visit untuk chip/popover. */
  outbox: Record<string, OutboxState>;
  observer: MutationObserver | null;
  /** Timeout scan tertunda dari observer (coalesce: hanya satu yang menunggu). */
  scanTimer: number | null;
  /** True setelah pagehide — runScan tidak boleh menyambung observer lagi. */
  stopped: boolean;
  interval: number | null;
  booted: boolean;
  scanning: boolean;
  /** Daftar id dari scanList terakhir (dedupe) — dipakai ulang refreshCentral
   *  non-force agar tidak mengumpulkan id dari DOM dua kali per siklus. */
  lastIds: string[];
  /** Waktu (epoch ms) scanList terakhir selesai memperbarui lastIds. */
  lastScanAt: number;
}

const runtimes: Record<string, Runtime> = {};

/** Jeda minimal antar-fetch untuk id yang sama (pusat). */
const CENTRAL_TTL_MS = 15000;
/** Cache prefetch 09:00 masih dianggap segar selama ini. */
const CENTRAL_CACHE_TTL_MS = 48 * 60 * 60 * 1000;

function effective(
  rt: Runtime,
  id: string,
  local: MarkMap,
  unmarks?: Record<string, number>,
): boolean {
  const centralHas = rt.central ? !!rt.central[id] : null;
  return resolveMark(rt.cfg.mark, id, id in local, centralHas, Date.now(), unmarks);
}

/**
 * Ambil id_visit dari NILAI-NILAI atribut (onclick/href/data-*) dengan regex
 * yang sama seperti pola innerHTML lama — murni, unit-tested. Urutan sama:
 * detail(...) dulu, baru id_visit=.
 */
export function extractIdFromAttributeValues(
  values: Iterable<string | null | undefined>,
): string | null {
  const list: string[] = [];
  for (const v of values) {
    if (typeof v === 'string' && v) list.push(v);
  }
  for (const v of list) {
    const m = v.match(/detail[^(]*\(\s*['"]?(\d+)/i);
    if (m) return m[1];
  }
  for (const v of list) {
    const m = v.match(/id_visit=(\d+)/);
    if (m) return m[1];
  }
  return null;
}

export function extractId(row: HTMLTableRowElement): string | null {
  // Preseden DIPERTAHANKAN persis seperti kode lama (review RA):
  //  1) nilai atribut elemen aksi interaktif (a[href], [onclick]) — murah,
  //     tanpa serialisasi innerHTML; detail(...) dulu lalu id_visit=
  //  2) innerHTML pola detail(...)
  //  3) innerHTML pola id_visit=
  //  4) data-id-visit (descendant, lalu atribut baris) — TERAKHIR, karena
  //     atribut data bisa tertinggal saat DataTables memakai ulang <tr>
  //     sedangkan anchor aksi diperbarui engine.
  const values: Array<string | null> = [];
  try {
    for (const el of row.querySelectorAll<HTMLElement>('a[href], [onclick]')) {
      values.push(el.getAttribute('onclick'), el.getAttribute('href'));
    }
  } catch {
    /* baris bukan elemen DOM asli (test) — lanjut ke innerHTML/data */
  }
  const cheap = extractIdFromAttributeValues(values);
  if (cheap) return cheap;

  const html = row.innerHTML ?? '';
  const detailM = html.match(/detail[^(]*\(\s*['"]?(\d+)/i);
  if (detailM) return detailM[1];
  const idVisitM = html.match(/id_visit=(\d+)/);
  if (idVisitM) return idVisitM[1];

  const dataValues: Array<string | null> = [];
  try {
    for (const el of row.querySelectorAll<HTMLElement>('[data-id-visit]')) {
      const d = el.getAttribute('data-id-visit');
      if (d) dataValues.push(d);
    }
  } catch {
    /* abaikan — atribut baris di bawah tetap dicoba */
  }
  const rowData = row.getAttribute?.('data-id-visit');
  if (rowData) dataValues.push(rowData);
  for (const d of dataValues) {
    const m = d?.match(/(\d+)/);
    if (m) return m[1];
  }
  return null;
}

function outboxTitle(state: OutboxState | undefined): string {
  if (state === 'pending') return 'Menunggu terkirim ke pusat (otomatis, tahan offline)';
  if (state === 'failed') return 'Gagal terkirim — server menolak. Klik lagi untuk coba ulang';
  return '';
}

function paintButton(
  rt: Runtime,
  btn: HTMLButtonElement,
  marked: boolean,
  state?: OutboxState,
): void {
  const { cfg } = rt;
  btn.disabled = false;
  btn.classList.remove('pending');
  const text = marked ? '✓ ' + cfg.label : cfg.label;
  if (btn.textContent !== text) btn.textContent = text;
  const base = marked
    ? `Ditandai sebagai ${cfg.label} (klik untuk batalkan)`
    : `Tandai pasien sebagai ${cfg.label}`;
  const extra = outboxTitle(state);
  const title = extra ? `${base} — ${extra}` : base;
  if (btn.title !== title) btn.title = title;
  const want = String(marked);
  if (btn.getAttribute('data-ext-mk-marked') !== want) btn.setAttribute('data-ext-mk-marked', want);
  if (state) {
    if (btn.getAttribute('data-ext-outbox') !== state) btn.setAttribute('data-ext-outbox', state);
  } else if (btn.hasAttribute('data-ext-outbox')) {
    btn.removeAttribute('data-ext-outbox');
  }
  btn.classList.toggle('active', marked);
}

function paintBadge(rt: Runtime, row: HTMLTableRowElement, marked: boolean): void {
  const { cfg } = rt;
  row.setAttribute('data-ext-mk-marked', cfg.mark + '=' + String(marked));
  let badge = row.querySelector<HTMLElement>(`.ext-mk-badge[data-ext-mk="${cfg.mark}"]`);
  if (marked) {
    const cell = badgeCellFor(row);
    if (!cell) return;
    if (!badge) {
      badge = document.createElement('span');
      badge.className = 'ext-mk-badge';
      badge.setAttribute('data-ext-mk', cfg.mark);
      badge.textContent = cfg.badge;
    }
    if (badge.parentElement !== cell) cell.appendChild(badge);
  } else {
    badge?.remove();
  }
}

function ensureButton(rt: Runtime, row: HTMLTableRowElement, id: string): HTMLButtonElement | null {
  let btn = row.querySelector<HTMLButtonElement>(`button.ext-mk-btn[data-ext-mk="${rt.cfg.mark}"]`);
  if (btn) return btn;
  btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'ext-mk-btn';
  btn.setAttribute('data-ext-mk', rt.cfg.mark);
  btn.setAttribute('data-ext-mk-id', id);
  const anchor =
    row.querySelector('[data-ext-partial-btn]') ??
    row.querySelector('[data-ext-telaah-btn]') ??
    row.querySelector('[data-ext-preop-btn]');
  if (anchor?.parentNode) anchor.parentNode.insertBefore(btn, anchor.nextSibling);
  else row.querySelector('td:last-child')?.appendChild(btn);
  return btn;
}

let flushRequestedAt = 0;
/** Minta service worker mengirim antrean sekarang (debounce 3 dtk). */
function requestFlush(): void {
  const now = Date.now();
  if (now - flushRequestedAt < 3000) return;
  flushRequestedAt = now;
  try {
    const p = chrome.runtime.sendMessage({ type: 'MARKS_FLUSH', mode: 'non-farmasi' }) as unknown;
    if (p && typeof (p as Promise<unknown>).catch === 'function') {
      (p as Promise<unknown>).catch(() => {});
    }
  } catch {
    /* SW tidak siap — alarm 1 menit tetap mengirim */
  }
}

let retryBound = false;
function bindRetryEvent(): void {
  if (retryBound) return;
  retryBound = true;
  document.addEventListener('ext:marks-outbox-retry', (e: Event) => {
    // Chip failed yang diklik membawa {mark,idVisit}: retry HANYA entry itu.
    // Event tanpa detail (pemakai lama) tetap retryAll() seperti sebelumnya.
    const detail = (e as CustomEvent<unknown>).detail as
      { mark?: unknown; idVisit?: unknown } | undefined;
    const retry =
      detail &&
      typeof detail.mark === 'string' &&
      detail.mark &&
      typeof detail.idVisit === 'string' &&
      detail.idVisit
        ? retryOne(detail.mark, detail.idVisit).then(() => 1)
        : retryAll();
    void retry.then(() => requestFlush()).catch(() => {});
  });
}

function toggle(rt: Runtime, id: string, btn: HTMLButtonElement, info?: PatientInfo): void {
  if (!id) return;
  const local = loadMarkMap(rt.cfg.mark);
  const unmarks = readUnmarks(rt.cfg.mark);
  const next = !effective(rt, id, local, unmarks);
  if (next) {
    setMark(rt.cfg.mark, id);
    clearUnmark(rt.cfg.mark, id);
  } else {
    removeMark(rt.cfg.mark, id);
  }
  const row = btn.closest('tr');
  rt.outbox = { ...rt.outbox, [id]: 'pending' };
  paintButton(rt, btn, next, 'pending');
  if (row) paintBadge(rt, row, next);

  const payload: PatientInfo & { user?: string } = {
    norm: info?.norm,
    nama: info?.nama,
    noReg: info?.noReg,
    visitDatetime: info?.visitDatetime,
    poli: info?.poli,
    user: readPetugas(),
  };
  void enqueue(rt.cfg.mark, id, next, payload)
    .then(() => {
      requestFlush();
    })
    .catch(() => {
      // Storage penuh/diblokir: jangan diam-diam. Tandai gagal agar terlihat
      // dan user bisa mencoba lagi (klik berikutnya enqueue ulang).
      rt.outbox = { ...rt.outbox, [id]: 'failed' };
      try {
        paintButton(rt, btn, effective(rt, id, loadMarkMap(rt.cfg.mark)), 'failed');
      } catch {
        /* DOM hilang */
      }
    });
  void logUsage(rt.cfg.key, next ? 'mark' : 'unmark', true, { idVisit: id });
}

/* ── Auto-hint Readmisi & Pulang Sendiri ──
 * Hint TIDAK pernah disimpan sebagai mark (lokal/pusat): hanya atribut
 * `data-ext-mk-hint` pada tombol legacy sebagai sinyal untuk mKlaimMarkBar
 * menggambar chip "terdeteksi". User tetap harus klik popover untuk menandai. */
const pulangHintCache = new Map<string, boolean>();
const pulangHintChecked = new Set<string>();
const pulangHintQueue: string[] = [];
/** Pendamping Set untuk queue (menghindari includes O(n) per id per scan). */
const pulangHintQueued = new Set<string>();
/** Kegagalan fetch terakhir per id: tidak di-cache permanen — boleh dicoba
 *  lagi setelah jeda ini, hanya bila belum pernah berhasil. */
const pulangHintFailedAt = new Map<string, number>();
const PULANG_HINT_RETRY_MS = 60000;
let pulangHintActive = 0;

function pumpPulangHints(): void {
  while (pulangHintActive < 3 && pulangHintQueue.length) {
    const id = pulangHintQueue.shift();
    if (!id) break;
    pulangHintQueued.delete(id);
    pulangHintActive++;
    void fetchResumeCentral(id, 'ranap')
      .then((entries) => {
        pulangHintCache.set(id, isPulangSendiriSnap(latestResumeAfter(entries)));
        pulangHintFailedAt.delete(id);
        pulangHintChecked.add(id);
      })
      .catch(() => {
        // Gagal: JANGAN cache false permanen & jangan tandai checked —
        // ensurePulangHints boleh mencoba lagi setelah PULANG_HINT_RETRY_MS.
        pulangHintFailedAt.set(id, Date.now());
      })
      .finally(() => {
        pulangHintActive--;
        const hint = pulangHintCache.get(id) === true;
        const detailBtn = document.getElementById('ext-mk-detail-pulang-sendiri');
        if (detailBtn) syncHintAttr(detailBtn, hint);
        // Update HANYA tombol baris id ini pada runtime pulang — tanpa
        // scanList penuh (scan normal tetap menyinkronkan sisanya).
        try {
          document
            .querySelectorAll<HTMLButtonElement>(
              `button[data-ext-mk-id="${id}"][data-ext-mk="pulang-sendiri"]`,
            )
            .forEach((b) => syncHintAttr(b, hint));
        } catch {
          /* id tak valid sebagai selector — scan berikutnya yang urus */
        }
        pumpPulangHints();
      });
  }
}

function ensurePulangHints(ids: string[]): void {
  const now = Date.now();
  for (const id of ids) {
    if (!id || pulangHintChecked.has(id) || pulangHintCache.has(id)) continue;
    if (pulangHintQueued.has(id)) continue;
    const failedAt = pulangHintFailedAt.get(id);
    if (failedAt !== undefined && now - failedAt < PULANG_HINT_RETRY_MS) continue;
    pulangHintQueued.add(id);
    pulangHintQueue.push(id);
  }
  pumpPulangHints();
}

function syncHintAttr(btn: HTMLElement, hint: boolean): void {
  if (hint) btn.setAttribute('data-ext-mk-hint', 'true');
  else btn.removeAttribute('data-ext-mk-hint');
}

function scanList(rt: Runtime): void {
  if (rt.scanning) return;
  try {
    if (document.hidden) return; // tab tak terlihat — interval berikut yang urus
  } catch {
    /* ignore */
  }
  rt.scanning = true;
  try {
    const local = loadMarkMap(rt.cfg.mark);
    // Tombstone unmark dibaca SEKALI per siklus scan (bukan per baris).
    const unmarks = readUnmarks(rt.cfg.mark);
    const isReadmisi = rt.cfg.mark === 'readmisi';
    const isPulang = rt.cfg.mark === 'pulang-sendiri';
    const seenBtns: Array<{ btn: HTMLButtonElement; id: string }> = [];
    const visits: VisitHintInput[] = [];
    const scannedIds: string[] = [];
    for (const table of document.querySelectorAll<HTMLTableElement>('table')) {
      // Kolom "Tanggal Keluar" ada di header tabel ini? (sekali per tabel)
      const hasKeluarColumn =
        isReadmisi &&
        Array.from(table.querySelectorAll<HTMLElement>('thead th')).some((th) =>
          /tanggal\s*keluar|waktu\s*keluar/i.test(th.textContent ?? ''),
        );
      for (const row of table.querySelectorAll<HTMLTableRowElement>('tbody tr')) {
        if (row.classList.contains('dataTables_empty')) continue;
        const id = extractId(row);
        if (!id) continue;
        scannedIds.push(id);
        const btn = ensureButton(rt, row, id);
        if (!btn) continue;
        // DataTables memakai ulang <tr>: id di tombol WAJIB ikut baris saat ini.
        if (btn.getAttribute('data-ext-mk-id') !== id) btn.setAttribute('data-ext-mk-id', id);
        if (!btn.dataset.bound) {
          btn.dataset.bound = '1';
          btn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            // Baca id SAAT KLIK (bukan closure scan) — baris bisa sudah
            // dipakai ulang untuk pasien lain → dulu mark salah pasien.
            const liveId = btn.getAttribute('data-ext-mk-id') || '';
            if (!liveId) return;
            const liveRow = btn.closest('tr') as HTMLTableRowElement | null;
            let info: PatientInfo | undefined;
            try {
              info = liveRow ? extractPatientInfo(liveRow) : undefined;
            } catch {
              info = undefined;
            }
            toggle(rt, liveId, btn, info);
          });
        }
        const marked = effective(rt, id, local, unmarks);
        const state = rt.outbox[id];
        if (
          btn.getAttribute('data-ext-mk-marked') !== String(marked) ||
          (btn.getAttribute('data-ext-outbox') ?? undefined) !== state
        ) {
          paintButton(rt, btn, marked, state);
          paintBadge(rt, row, marked);
        } else if (marked && !row.querySelector(`.ext-mk-badge[data-ext-mk="${rt.cfg.mark}"]`)) {
          // Badge hilang (sel dibersihkan DataTables) walau status tombol
          // belum berubah → gambar ulang badge saja.
          paintBadge(rt, row, marked);
        }
        if (isReadmisi || isPulang) seenBtns.push({ btn, id });
        if (isReadmisi) {
          try {
            const info = extractPatientInfo(row);
            visits.push({
              idVisit: id,
              norm: info?.norm ?? null,
              visitDatetime: info?.visitDatetime ?? null,
              // Syarat ketat server: hanya rawat inap, masuk setelah pulang.
              // Tanpa dua field ini hint lama memicu READMISI? pada kontrol RJ.
              jenisKunjungan: info?.jenisKunjungan ?? null,
              // Kolom Tanggal Keluar TIDAK ada di header → undefined
              // (fallback masuk-ke-masuk di markHints tetap bisa); null
              // hanya bila kolom ada tetapi selnya kosong.
              dischargeDatetime: hasKeluarColumn ? (info?.tanggalKeluar ?? null) : undefined,
            });
          } catch {
            visits.push({ idVisit: id });
          }
        }
      }
    }
    if (isReadmisi) {
      const hints = new Set(readmisiHintIds(visits));
      for (const { btn, id } of seenBtns) syncHintAttr(btn, hints.has(id));
    } else if (isPulang) {
      ensurePulangHints(seenBtns.map((x) => x.id));
      for (const { btn, id } of seenBtns) syncHintAttr(btn, pulangHintCache.get(id) === true);
    }
    // Ingat daftar id scan ini untuk refreshCentral non-force berikutnya.
    rt.lastIds = [...new Set(scannedIds)];
    rt.lastScanAt = Date.now();
  } finally {
    rt.scanning = false;
  }
}

function collectListIds(): string[] {
  const ids: string[] = [];
  for (const row of document.querySelectorAll<HTMLTableRowElement>('table tbody tr')) {
    if (row.classList.contains('dataTables_empty')) continue;
    const id = extractId(row);
    if (id) ids.push(id);
  }
  return [...new Set(ids)];
}

/** Gabung hasil batch: hanya id yang di-fetch yang boleh menghapus entry lama. */
function mergeCentral(
  prev: Record<string, CentralMark> | null,
  marks: Record<string, CentralMark>,
  ids: string[],
): Record<string, CentralMark> {
  const next: Record<string, CentralMark> = { ...(prev ?? {}) };
  for (const id of ids) {
    if (marks[id]) next[id] = marks[id];
    else delete next[id];
  }
  return next;
}

/**
 * Terapkan hasil pusat: simpan cerminan lokal, buang mark yang sudah hilang
 * dari pusat (PC lain unmark), dan segarkan status antrean.
 */
async function applyCentral(
  rt: Runtime,
  marks: Record<string, CentralMark>,
  ids: string[],
  complete: boolean,
  seq: number,
): Promise<void> {
  const slug = rt.cfg.mark;
  const local = loadMarkMap(slug);
  const pending = await pendingIds(slug);
  if (seq !== rt.centralSeq) return; // sudah ada fetch lebih baru

  const now = Date.now();
  const unmarks = readUnmarks(slug);
  const freshIds: string[] = [];
  for (const id of Object.keys(marks)) {
    if (id in local) continue;
    if (unmarks[id] !== undefined) continue; // PC ini sudah unmark — jangan hidupkan
    freshIds.push(id);
  }
  // Satu load/save untuk semua cerminan baru (sebelumnya setMark per id).
  setMarks(slug, freshIds, { now, fromCentral: true });

  if (complete) {
    const map = loadMarkMap(slug);
    // Hanya id yang benar-benar diperiksa pada batch ini. Tanpa filter ini,
    // mark dari halaman lain (paginasi) yang tidak ikut di-fetch akan
    // dianggap "hilang dari pusat" lalu terhapus.
    const checked: MarkMap = {};
    for (const id of ids) if (map[id]) checked[id] = map[id];
    const absentIds = collectAbsentMarks(
      checked,
      (x) => !!marks[x],
      (x) => pending.has(x),
      now,
    );
    forgetMarks(slug, absentIds);
    // Entry outbox id yang dilupakan: hanya yang sudah failed yang dibuang
    // (pending tidak pernah disentuh discardIfFailed) — mencegah retryAll
    // lama menghidupkan lagi mark yang sudah direkonsiliasi pergi.
    for (const id of absentIds) {
      await discardIfFailed(slug, id).catch(() => false);
    }
    // Tombstone hanya berguna selama mark masih ada di pusat / masih antre.
    reconcileTombstones(
      slug,
      (x) => !!marks[x],
      (x) => pending.has(x),
    );
  }

  rt.outbox = await statesByMark(slug);
  if (seq !== rt.centralSeq) return;
}

function refreshCentral(rt: Runtime, force = false): void {
  try {
    if (document.hidden) return; // tab tak terlihat → tunda, hemat baterai/CPU
  } catch {
    /* ignore */
  }
  const now = Date.now();
  // Non-force: pakai daftar id dari scanList terakhir bila masih segar
  // (<5 dtk; interval selalu scanList→refreshCentral) agar DOM tidak
  // disisir dua kali per siklus. Force SELALU mengumpulkan ulang dari DOM
  // supaya refresh saat halaman berubah tidak memakai data basi.
  let ids: string[];
  if (!force && now - rt.lastScanAt < 5000 && rt.lastIds.length) {
    ids = rt.lastIds;
  } else {
    ids = collectListIds();
    rt.lastIds = ids;
    rt.lastScanAt = now;
  }
  if (!ids.length) return;
  // Batas server 500 id; di atas itu tetap kirim 500 pertama tapi jangan
  // lakukan rekonsiliasi (ketidakadaan id terpotong bukan bukti unmark).
  const complete = ids.length <= 400;
  const batch = ids.slice(0, 500);
  // Signature terurut: reorder baris saja tidak memicu fetch ulang.
  const sig = [...batch].sort().join(',');
  const sigChanged = sig !== rt.centralSig;
  if (!force && !sigChanged && now - rt.centralTriedAt < CENTRAL_TTL_MS) return;
  rt.centralSig = sig;
  rt.centralTriedAt = now;
  const seq = ++rt.centralSeq;
  void fetchMarkBatch(rt.cfg.mark, batch)
    .then(async (marks) => {
      if (seq !== rt.centralSeq) return; // respons out-of-order — buang
      if (marks === null) return; // offline/gagal: centralAt TIDAK maju
      rt.centralAt = Date.now();
      rt.central = mergeCentral(rt.central, marks, batch);
      await applyCentral(rt, marks, batch, complete, seq);
      runScan(rt, false);
    })
    .catch(() => {
      /* jaringan — tetap pakai state lokal, coba lagi nanti */
    });
}

function setCentralFromBatch(rt: Runtime, marks: Record<string, CentralMark>, ids: string[]): void {
  rt.central = mergeCentral(rt.central, marks, ids);
}

function scanDetail(rt: Runtime): void {
  const id = detailIdVisit(window.location.search);
  if (!id) return;
  const unmarks = readUnmarks(rt.cfg.mark);
  const domId = 'ext-mk-detail-' + rt.cfg.mark;
  let btn = document.getElementById(domId) as HTMLButtonElement | null;
  if (btn) {
    // Tombol sudah ada: cukup segarkan id + status (mark pusat/antrean bisa
    // berubah tanpa reload halaman).
    if (btn.getAttribute('data-ext-mk-id') !== id) btn.setAttribute('data-ext-mk-id', id);
    paintButton(rt, btn, effective(rt, id, loadMarkMap(rt.cfg.mark), unmarks), rt.outbox[id]);
    if (rt.cfg.mark === 'pulang-sendiri') syncHintAttr(btn, pulangHintCache.get(id) === true);
    return;
  }
  const footer = findDetailFooter(document);
  if (!footer) return;
  btn = document.createElement('button');
  btn.type = 'button';
  // Footer detail: samakan ukuranBootstrap dengan tombol Telaah/Partial
  // (btn btn-primary), tapi warna khas tiap mark lewat .ext-mk-large.
  btn.className = 'btn btn-primary ext-mk-btn ext-mk-large';
  btn.id = domId;
  btn.setAttribute('data-ext-mk', rt.cfg.mark);
  btn.setAttribute('data-ext-mk-id', id);
  const last = Array.from(
    footer.querySelectorAll<HTMLElement>(
      'button, a.btn, input[type="button"], input[type="submit"]',
    ),
  ).pop();
  if (last?.parentNode === footer) footer.insertBefore(btn, last.nextSibling);
  else footer.appendChild(btn);
  paintButton(rt, btn, effective(rt, id, loadMarkMap(rt.cfg.mark), unmarks), rt.outbox[id]);
  if (rt.cfg.mark === 'pulang-sendiri') {
    ensurePulangHints([id]);
    syncHintAttr(btn, pulangHintCache.get(id) === true);
  }
  void fetchMarkBatch(rt.cfg.mark, [id]).then(async (marks) => {
    if (marks === null) return;
    setCentralFromBatch(rt, marks, [id]);
    const seq = rt.centralSeq;
    await applyCentral(rt, marks, [id], true, seq);
    const live = document.getElementById(domId) as HTMLButtonElement | null;
    if (!live) return;
    const liveId = live.getAttribute('data-ext-mk-id') || id;
    paintButton(rt, live, effective(rt, liveId, loadMarkMap(rt.cfg.mark)), rt.outbox[liveId]);
  });
  // Klik SELALU memakai id terkini dari tombol (detail page pun bisa rerender).
  btn.addEventListener('click', () => {
    const liveId = btn?.getAttribute('data-ext-mk-id') || '';
    if (!liveId) return;
    const info = parseDetailPairs(collectDetailPairs(document));
    const marked = effective(rt, liveId, loadMarkMap(rt.cfg.mark));
    const who = info.nama?.trim() || `kunjungan ID ${liveId}`;
    const ok = window.confirm(
      marked
        ? `Batalkan tanda ${rt.cfg.label} untuk ${who}?`
        : `Tandai ${rt.cfg.label} untuk ${who}?`,
    );
    if (ok) toggle(rt, liveId, btn as HTMLButtonElement, info);
  });
}

/** Pull cepat saat halaman dibuka: cerminan pusat dari cache prefetch 09:00. */
async function seedFromCache(rt: Runtime): Promise<void> {
  try {
    const key = MARK_CACHE_PREFIX + rt.cfg.mark;
    const raw = (await chrome.storage.local.get(key)) as Record<string, unknown>;
    const cache = raw[key] as { at?: number; ids?: unknown } | undefined;
    if (!cache || typeof cache.at !== 'number' || !Array.isArray(cache.ids)) return;
    if (Date.now() - cache.at > CENTRAL_CACHE_TTL_MS) return;
    const local = loadMarkMap(rt.cfg.mark);
    const unmarks = readUnmarks(rt.cfg.mark);
    const now = Date.now();
    const freshIds: string[] = [];
    for (const id of cache.ids) {
      if (typeof id !== 'string' || !id) continue;
      if (id in local || unmarks[id] !== undefined) continue;
      freshIds.push(id);
    }
    // Satu load/save untuk seluruh cerminan cache (sebelumnya per id).
    setMarks(rt.cfg.mark, freshIds, { now, fromCentral: true });
  } catch {
    /* cache opsional */
  }
}

/**
 * Jalankan satu scan dengan observer dimatikan sementara.
 *
 * Scan menulis badge/tombol ekstensi ke baris tabel — mutasi itu sendiri
 * berada di subtree yang diobservasi dan akan memicu scan berikutnya
 * (self-trigger berantai, terutama saat MORBIS merender ulang tabel).
 * Disconnect selama scan + reconnect setelahnya memutus rantai itu;
 * record yang hilang selama disconnect tidak masalah karena scan yang
 * sedang jalan membaca DOM terkini secara utuh.
 */
function runScan(rt: Runtime, detail: boolean): void {
  rt.observer?.disconnect();
  try {
    if (detail) scanDetail(rt);
    else scanList(rt);
  } finally {
    // Jangan sambung ulang setelah pagehide (halaman sedang dibongkar /
    // masuk bfcache) — penyelesaian async yang telat tidak boleh
    // menghidupkan observer yang sudah dimatikan handler pagehide.
    if (!rt.stopped) {
      rt.observer?.observe(document.body, { childList: true, subtree: true });
    }
  }
}

function start(rt: Runtime): void {
  // Catatan RA#1 (shared scan driver): SATU observer+interval bersama untuk
  // semua runtime sengaja TIDAK diterapkan — urutan hint readmisi/pulang,
  // signature pusat, dan tombol detail saling bergantung pada siklus
  // per-runtime saat ini, dan refactor itu berisiko mematahkan perilaku
  // yang teruji. Penghematan yang diambil sebagai gantinya: extractId jalur
  // atribut murah (dipakai semua runtime), unmarks dibaca sekali per scan,
  // dan refreshCentral memakai lastIds scan terakhir. Interval tetap per
  // runtime.
  // featureModules + whenFeatureEnabled bisa sama-sama memanggil start;
  // double observer/interval membuat scan & fetch pusat berlipat.
  if (rt.observer) return;
  // Guard lintas-bundel: salinan modul lain (IIFE terpisah) punya `runtimes`
  // sendiri, jadi cek objek lokal saja tidak cukup.
  const startedKey = `__extMkMarksStarted_${rt.cfg.mark}`;
  const startedW = window as unknown as Record<string, unknown>;
  if (startedW[startedKey]) return;
  startedW[startedKey] = true;
  ensureCss();
  bindRetryEvent();
  const detail = (window.location.pathname || '').includes('/detail');
  rt.observer = new MutationObserver(() => {
    // Coalesce: rentetan mutasi DOM (render ulang tabel MORBIS) menjadi
    // SATU scan tertunda, bukan satu timeout per mutasi.
    if (rt.scanTimer !== null) return;
    rt.scanTimer = window.setTimeout(() => {
      rt.scanTimer = null;
      runScan(rt, detail);
    }, 100);
  });
  rt.observer.observe(document.body, { childList: true, subtree: true });
  const unsubscribeOutbox = subscribeOutbox(() => {
    void statesByMark(rt.cfg.mark).then((states) => {
      rt.outbox = states;
      runScan(rt, detail);
    });
  });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && !detail) refreshCentral(rt, true);
  });
  runWhenIdle(() => {
    rt.booted = true;
    if (detail) {
      void statesByMark(rt.cfg.mark).then((states) => {
        rt.outbox = states;
        runScan(rt, true);
      });
    } else {
      void seedFromCache(rt)
        .then(() => statesByMark(rt.cfg.mark))
        .then((states) => {
          rt.outbox = states;
          runScan(rt, false);
          refreshCentral(rt, true);
        })
        .catch(() => {
          runScan(rt, false);
          refreshCentral(rt, true);
        });
    }
    // Fallback scan berkala 3 dtk (sebelumnya 1,5 dtk): deteksi baris baru
    // tetap segera via observer; interval ini hanya jaring pengaman bila
    // mutasi terlewat. Scan & refresh server adalah dua jadwal terpisah —
    // refreshCentral sudah signature-gated di dalamnya.
    rt.interval = window.setInterval(() => {
      runScan(rt, detail);
      if (!detail) refreshCentral(rt);
    }, 3000);
  });
  window.addEventListener('pagehide', (event) => {
    // bfcache: browser membekukan timer/observer; jangan matikan permanen.
    if (event.persisted) return;
    unsubscribeOutbox();
    rt.stopped = true;
    rt.observer?.disconnect();
    if (rt.scanTimer !== null) window.clearTimeout(rt.scanTimer);
    rt.scanTimer = null;
    if (rt.interval !== null) window.clearInterval(rt.interval);
    rt.interval = null;
  });
}

for (const cfg of CONFIGS) {
  runtimes[cfg.key] = {
    cfg,
    central: null,
    centralAt: 0,
    centralTriedAt: 0,
    centralSig: '',
    centralSeq: 0,
    outbox: {},
    observer: null,
    scanTimer: null,
    stopped: false,
    interval: null,
    booted: false,
    scanning: false,
    lastIds: [],
    lastScanAt: 0,
  };
  if (typeof g.featureModules !== 'undefined') {
    g.featureModules[cfg.key] = {
      id: cfg.key,
      name: cfg.label + ' Marker (M-KLAIM)',
      description: `Tandai pasien ${cfg.label} di list + footer detail klaim, sinkron lintas-PC`,
      match: {
        oneOf: [
          { pathname: '/v2/m-klaim' },
          { pathname: '/v2/m-klaim/' },
          { pathname: '/v2/m-klaim/index' },
          { prefix: '/v2/m-klaim/detail' },
        ],
      },
      run: () => start(runtimes[cfg.key]),
    };
  }
  whenFeatureEnabled('mKlaimMarks', () => {
    if (!(window.location?.pathname ?? '').startsWith('/v2/m-klaim')) return;
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => start(runtimes[cfg.key]));
    } else {
      start(runtimes[cfg.key]);
    }
  });
}

// UI mark terpadu: 1 tombol pemicu + 1 popover + multi-chip untuk 10 mark.
// Engine lama tetap jalan sebagai backend (toggle + sinkron pusat); tombolnya
// disembunyikan CSS dan dipicu lewat .click() dari popover.
void isFeatureEnabled('mKlaimMarks')
  .then((enabled) => {
    const path = window.location?.pathname ?? '';
    if (!enabled || !path.startsWith('/v2/m-klaim')) return;
    const keys = new Set(MARK_DEFS.map((d) => d.configKey));
    if (path.includes('/detail')) startDetailMarkBar(keys);
    else startMarkBar(keys);
  })
  .catch((e: unknown) => console.error('[mKlaimMarks] gate gagal:', e));
