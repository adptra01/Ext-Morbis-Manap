import { getMorbisGlobals } from './shared/types.js';
import {
  injectSharedCSS,
  showInlinePreviewSafe,
  Icons,
  confirmLegacy,
} from './shared/batchUtils.js';
import { rewriteUploadFilename } from './shared/uploadName.js';
import { buildSingleJpegPdf, sniffFileKind } from './shared/pdfWriter.js';
import {
  cleanServerMessage,
  evaluateJsonPayload,
  extractJsonServerMessage,
  extractServerErrorMessage,
  htmlToVisibleText,
  isMorbisApplicationErrorMessage,
  parseMorbisHtmlResponse,
  summarizeMorbisResponse,
} from './shared/morbisResponse.js';
import {
  documentMatchNeedle,
  normalizeForMatch,
  usableNeedles,
  verifyDocumentSaved,
  type SaveVerification,
} from './shared/uploadVerification.js';

const g = getMorbisGlobals();

const BATCH_UPLOAD_URL_CONFIG = {
  targetUrl: '/v2/m-klaim/detail-v2-refaktor',
  uploadEndpoint: '/v2/m-klaim/uploda-dokumen/control?sub=simpan',
  maxConcurrent: 3,
  maxBatchSize: 50,
  supportedExtensions: ['.pdf', '.jpg', '.jpeg', '.png', '.gif'],
  modalId: 'ext-batch-url-modal',
  textareaId: 'ext-url-input',
  previewId: 'ext-preview-list',
  progressId: 'ext-progress-bar',
  statusId: 'ext-status-text',
};

interface BatchItem {
  filename: string;
  norm: string;
  file?: File;
  tanggal: string;
  jenis_dokumen: string;
  keterangan: string;
  url: string;
  status: string;
  tglFileTabel?: string;
  tglUploadTabel?: string;
  selected?: boolean;
  error?: string;
  /** Catatan sukses non-upload (mis. dokumen duplikat dipindah kunjungan). */
  info?: string;
}

function formatDateYMD(date: Date): string {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function getTodayFormatted(): string {
  return formatDateYMD(new Date());
}

/** Ambil tanggal masuk klaim dari berbagai sumber, sesuai format YYYY-MM-DD.
 *
 * Halaman detail (/v2/m-klaim/detail-v2-refaktor) TIDAK punya input #tgl —
 * tanggal ada di query string `tanggalAwal=DD-MM-YYYY` (format Indonesia).
 * Rantai fallback: input #tgl → input tanggal lain → query string →
 * hari ini. Dulu hanya #tgl, jadi halaman detail selalu jatuh ke "hari ini"
 * dan menghasilkan peringatan хотя tanggal klaimnya tersedia. */
function getTanggalMasukFromPage(): string {
  const toYmd = (raw: string | null | undefined): string | null => {
    if (!raw) return null;
    const s = String(raw).trim();
    // YYYY-MM-DD (sudah benar)
    const iso = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (iso) return `${iso[1]}-${iso[2].padStart(2, '0')}-${iso[3].padStart(2, '0')}`;
    // DD/MM/YYYY ( Indonesia )
    const idSlash = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
    if (idSlash) {
      return `${idSlash[3]}-${idSlash[2].padStart(2, '0')}-${idSlash[1].padStart(2, '0')}`;
    }
    // DD-MM-YYYY (format tanggalAwal/tanggalAkhir di URL MORBIS)
    const idDash = s.match(/^(\d{1,2})-(\d{1,2})-(\d{4})/);
    if (idDash) {
      return `${idDash[3]}-${idDash[2].padStart(2, '0')}-${idDash[1].padStart(2, '0')}`;
    }
    return null;
  };

  // 1) Input di DOM (bisa #tgl di halaman list, atau input tanggal lain).
  const inputSelectors = ['#tgl', '#tanggal', '#tanggal_masuk', 'input[name="tanggal"]'];
  for (const sel of inputSelectors) {
    const el = document.querySelector<HTMLInputElement>(sel);
    const ymd = toYmd(el?.value);
    if (ymd) return ymd;
  }

  // 2) Query string halaman detail: tanggalAwal / tanggalAkhir (DD-MM-YYYY).
  const params = new URLSearchParams(window.location.search);
  for (const key of ['tanggalAwal', 'tanggalAkhir', 'tanggal', 'tgl']) {
    const ymd = toYmd(params.get(key));
    if (ymd) return ymd;
  }

  console.warn(
    '[Batch Upload] Tanggal klaim tidak ditemukan (input #tgl & URL), pakai tanggal hari ini',
  );
  return getTodayFormatted();
}

/** Escape HTML entities to prevent XSS in innerHTML */
function escHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Fetch with timeout (AbortController) — ponytail: 30s default, bump if large files */
function fetchWithTimeout(
  url: string,
  init: RequestInit = {},
  timeoutMs = 30000,
): Promise<Response> {
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), timeoutMs);
  // Combine external signal (e.g., batch cancellation) with timeout
  const externalSignal = init.signal;
  const onExternalAbort = () => ac.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      clearTimeout(timer);
      ac.abort();
    } else {
      // once + explicit removal in finally: the batch controller is long-lived
      // and reused across runs — without cleanup listeners would accumulate.
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }
  }
  return fetch(url, { ...init, signal: ac.signal }).finally(() => {
    clearTimeout(timer);
    if (externalSignal) externalSignal.removeEventListener('abort', onExternalAbort);
  });
}

/** Retry wrapper — ponytail: 2 retries with 1s/2s backoff for transient failures */
async function fetchWithRetry(url: string, init: RequestInit = {}, retries = 2): Promise<Response> {
  const signal = init.signal;
  let lastErr: Error | null = null;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      // Create new init with fresh signal for each attempt (if external signal provided)
      const attemptInit = signal ? { ...init, signal } : init;
      const resp = await fetchWithTimeout(url, attemptInit);
      if (resp.ok) return resp;
      // Don't retry client errors (4xx) except 429 (rate limit)
      if (resp.status >= 400 && resp.status < 500 && resp.status !== 429) return resp;
      lastErr = new Error(`HTTP ${resp.status}: ${resp.statusText}`);
    } catch (err) {
      // AbortError bisa datang dari timer kita, watchdog halaman (15 s), atau
      // cancel batch. Jangan biarkan pesan mentahnya ("signal is aborted
      // without reason") sampai ke UI.
      const isAbort =
        err instanceof DOMException
          ? err.name === 'AbortError'
          : /abort/i.test((err as Error)?.message ?? '');
      if (!isAbort) {
        lastErr = err as Error;
      } else if (signal?.aborted) {
        // Batch was cancelled — don't retry
        throw new Error('Batch cancelled', { cause: err });
      } else {
        lastErr = new Error('Request timeout');
      }
    }
    if (attempt < retries && !(lastErr instanceof Error && lastErr.message === 'Batch cancelled')) {
      await new Promise((r) => setTimeout(r, 1000 * (attempt + 1)));
      console.log(`[Batch Upload] Retry ${attempt + 1}/${retries} for ${url}`);
    }
  }
  throw lastErr || new Error('Fetch failed after retries');
}

let batchQueue: BatchItem[] = [];
let isProcessing = false;
/** Nomor run batch; run lama tidak boleh menimpa state UI run baru. */
let batchRunSeq = 0;

/**
 * Dokumen yang benar-benar akan di-upload.
 *
 * WAJIB mengecualikan yang sudah `success`: tombol "Ulangi Gagal/Belum Pasti"
 * hanya mengembalikan item error/warning ke `pending`, sisanya tetap `success`
 * dan dulu ikut ter-upload ulang — satu dokumen bermasalah membuat SELURUH
 * batch terkirim lagi (2026-11-04).
 */
function isUploadCandidate(item: BatchItem): boolean {
  return item.selected !== false && item.status !== 'success';
}

// Batch cancellation support
let _batchAbortController: AbortController | null = null;

function _getBatchAbortSignal(): AbortSignal {
  if (!_batchAbortController) _batchAbortController = new AbortController();
  return _batchAbortController.signal;
}

function cancelBatchUpload(): void {
  if (_batchAbortController) {
    _batchAbortController.abort();
  }
  isProcessing = false;
}

/**
 * Siapkan signal baru untuk aksi berikutnya.
 *
 * `cancelBatchUpload()` sengaja TIDAK membuat controller baru — loop batch
 * memeriksa `.aborted` pada controller yang sama untuk berhenti. Jadi setiap
 * aksi baru (buka modal, crawl, test, jalankan batch) WAJIB memanggil ini;
 * kalau tidak, semua `fetch` langsung gagal dengan
 * "signal is aborted without reason".
 */
function resetBatchAbort(): void {
  _batchAbortController = new AbortController();
}

function extractUrls(inputText: string): string[] {
  if (!inputText || typeof inputText !== 'string') return [];

  const lines = inputText
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  return lines
    .map((url) => url.replace(/ /g, '%20'))
    .filter((url) => {
      try {
        new URL(url);
        const pathname = url.split(/[?#]/)[0].toLowerCase();
        return BATCH_UPLOAD_URL_CONFIG.supportedExtensions.some((ext) => pathname.endsWith(ext));
      } catch {
        return false;
      }
    });
}

function parseMetadataFromUrl(url: string): BatchItem {
  try {
    const urlObj = new URL(url);
    const pathname = decodeURIComponent(urlObj.pathname);
    const filename = pathname.split('/').pop() || 'unknown';
    const nameWithoutExt = filename.replace(/\.[^/.]+$/, '');
    const parts = nameWithoutExt.split(/[-_\s]+/);

    let norm = '';
    const tanggal = getTanggalMasukFromPage();

    // FIX: Fragile norm extraction — gunakan logika lebih robust
    // Prioritas:
    // 1. Part yang mirip NORM (6-12 digit, bukan timestamp 10-13 digit)
    // 2. Part di awal yang numeric dan panjangnya wajar untuk NORM
    // 3. Fallback: cari di query string ?norm= atau ?no_rm=
    const normCandidates = parts.filter((p) => {
      const isNumeric = /^\d+$/.test(p);
      const len = p.length;
      // NORM biasanya 6-12 digit, bukan 10 digit (timestamp) atau 13+ (ms timestamp)
      return isNumeric && len >= 6 && len <= 12 && len !== 10 && len !== 13;
    });

    if (normCandidates.length > 0) {
      // Ambil kandidat pertama yang paling mirip NORM (bukan di akhir sebagai sequence number)
      norm = normCandidates[0];
    } else {
      // Fallback: cari di query string
      const normFromQuery = urlObj.searchParams.get('norm') || urlObj.searchParams.get('no_rm');
      if (normFromQuery && /^\d{6,12}$/.test(normFromQuery)) {
        norm = normFromQuery;
      }
    }

    const keteranganParts = parts.filter((p) => !/^\d{10}$/.test(p) && p !== norm);
    const keterangan = keteranganParts.join(' ').trim() || nameWithoutExt.replace(/[-_]+/g, ' ');

    return {
      filename,
      norm,
      tanggal,
      jenis_dokumen: 'Lain-lain',
      keterangan,
      url,
      status: 'pending',
    };
  } catch {
    return {
      filename: 'error',
      norm: '',
      tanggal: getTanggalMasukFromPage(),
      jenis_dokumen: 'Lain-lain',
      keterangan: 'URL tidak valid',
      url,
      status: 'error',
      error: 'Invalid URL format',
    };
  }
}

/** Pasang listener sekali saja pada elemen yang dipakai ulang (modal dibuka/
 *  ditutup berulang) agar handler tidak menumpuk. */
function bindOnce(el: Element | null, type: string, fn: EventListener): void {
  if (!el) return;
  const holder = el as Element & Record<string, unknown>;
  const key = `extBound_${type}`;
  if (holder[key]) return;
  holder[key] = true;
  el.addEventListener(type, fn);
}

function showBatchUploadModal(): void {
  resetBatchAbort();
  let modal = document.getElementById(BATCH_UPLOAD_URL_CONFIG.modalId) as HTMLElement | null;
  if (!modal) {
    modal = document.createElement('div');
    modal.id = BATCH_UPLOAD_URL_CONFIG.modalId;
    modal.className = 'ext-batch-delete-modal';

    modal.innerHTML = `
      <div class="ext-modal-content">
        <div class="ext-modal-header">
          <div style="min-width: 0;">
            <h3 style="margin: 0; font-size: 18px; color: #0f172a; font-weight: 700; letter-spacing: -0.3px;">Upload Dokumen Ulang</h3>
            <p style="margin: 4px 0 0; font-size: 12px; color: #64748b; line-height: 1.4;">Jika dokumen sudah ada: dipindahkan ke kunjungan ini (tidak di-upload ulang / menumpuk).</p>
          </div>
          <button class="ext-modal-close" id="ext-modal-close-btn">${Icons.xClose}</button>
        </div>
        <div class="ext-mode-radio ext-tabs" role="tablist" aria-label="Mode upload">
          <label class="ext-tab" role="tab">
            <input type="radio" name="ext-upload-mode" value="file" checked>
            <span class="ext-tab-title">Upload File</span>
            <span class="ext-tab-sub">dari komputer</span>
          </label>
          <label class="ext-tab" role="tab">
            <input type="radio" name="ext-upload-mode" value="auto">
            <span class="ext-tab-title">Auto-Crawl</span>
            <span class="ext-tab-sub">Rekam Medis</span>
          </label>
          <label class="ext-tab" role="tab">
            <input type="radio" name="ext-upload-mode" value="move">
            <span class="ext-tab-title">Pindah Dokumen</span>
            <span class="ext-tab-sub">ke kunjungan ini</span>
          </label>
        </div>
        <div id="ext-file-section">
          <div id="ext-dropzone" style="border:2px dashed #cbd5e1;border-radius:8px;padding:28px 20px;text-align:center;cursor:pointer;background:#f8fafc;transition:background .15s,border-color .15s;">
            <div style="font-size:14px;color:#475569;font-weight:600;margin-bottom:6px;">Seret banyak file ke sini, atau klik untuk memilih</div>
            <div style="font-size:12px;color:#94a3b8;">PDF, JPG, PNG, GIF — otomatis terdeteksi & siap di-upload (maks. ${BATCH_UPLOAD_URL_CONFIG.maxBatchSize} file)</div>
            <input type="file" id="ext-file-input" multiple accept=".pdf,.jpg,.jpeg,.png,.gif" style="display:none;">
          </div>
        </div>
        <div id="ext-auto-section" style="display: none;">
          <p style="font-size: 13px; color: #64748b; margin-bottom: 12px;">Mendeteksi dokumen otomatis dari halaman Rekam Medis pasien ini.</p>
          <div style="margin-bottom: 12px; display: flex; gap: 10px;">
            <button class="ext-btn ext-btn-purple" id="ext-crawl-btn">${Icons.search} Cari Dokumen Pasien Otomatis</button>
          </div>
          <div id="ext-upload-search-wrap" class="ext-upload-search-wrap" style="display: none;">
            <input type="text" id="ext-upload-search-input" class="ext-search-input" placeholder="Cari dokumen...">
          </div>
        </div>
        <div id="ext-move-section" style="display: none;">
          <p style="font-size: 13px; color: #64748b; margin-bottom: 12px;">Pindahkan dokumen yang sudah ada ke kunjungan yang sedang dibuka (detail klaim ini) tanpa upload ulang.</p>
          <div style="display: flex; gap: 10px; flex-wrap: wrap; margin-bottom: 10px;">
            <button class="ext-btn ext-btn-secondary" id="ext-move-load-btn">Muat Daftar Dokumen</button>
            <input type="text" id="ext-move-search" class="ext-search-input" placeholder="Cari dokumen..." style="display: none; flex: 1; min-width: 180px;">
          </div>
          <div id="ext-move-info" style="font-size: 12px; color: #64748b; margin-bottom: 8px;"></div>
          <div id="ext-move-list" style="display: none; max-height: 320px; overflow: auto; border: 1px solid #e5e7eb; border-radius: 6px;"></div>
          <div style="display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-top: 10px; flex-wrap: wrap;">
            <label style="display: flex; align-items: center; gap: 6px; font-size: 12px; color: #334155; cursor: pointer;">
              <input type="checkbox" id="ext-move-select-all"> Pilih semua yang tampil
            </label>
            <button class="ext-btn ext-btn-primary" id="ext-move-start-btn" disabled>Pindahkan ke Kunjungan Ini</button>
          </div>
        </div>
        <div id="${BATCH_UPLOAD_URL_CONFIG.previewId}" style="display: none; border: 1px solid #e5e7eb; border-radius: 6px; overflow: hidden;"></div>
        <div id="${BATCH_UPLOAD_URL_CONFIG.progressId}" style="display: none; height: 4px; background: #374151; margin: 12px 0; border-radius: 2px; overflow: hidden;">
          <div class="progress-fill"></div>
        </div>
        <div id="${BATCH_UPLOAD_URL_CONFIG.statusId}" style="margin: 8px 0; font-size: 11px; color: #9ca3af; font-weight: 500; letter-spacing: 0.3px;"></div>
        <div class="ext-modal-buttons">
          <button class="ext-btn ext-btn-secondary" id="ext-cancel-btn">Tutup</button>
          <button class="ext-btn ext-btn-danger" id="ext-cancel-batch-btn" style="display:none;" title="Batalkan proses upload yang sedang berjalan">${Icons.xClose} Batalkan Upload</button>
          <button id="ext-test-single-btn" class="ext-btn ext-btn-secondary" style="background: #fef3c7; color: #92400e; border-color: #fde68a;">Test 1 Dokumen</button>
          <button id="ext-start-upload-btn" class="ext-btn ext-btn-primary" disabled>${Icons.upload} Mulai Upload</button>
        </div>
      </div>
    `;

    setTimeout(() => {
      document
        .getElementById('ext-modal-close-btn')
        ?.addEventListener('click', () => modal?.classList.remove('show'));
      document.getElementById('ext-file-input')?.addEventListener('change', () => {
        analyzeFiles();
      });

      // Dropzone: klik + drag & drop
      const dropzone = document.getElementById('ext-dropzone') as HTMLElement | null;
      const fileInput = document.getElementById('ext-file-input') as HTMLInputElement | null;
      if (dropzone && fileInput) {
        dropzone.addEventListener('click', () => fileInput.click());
        dropzone.addEventListener('dragover', (e) => {
          e.preventDefault();
          dropzone.style.background = '#e0e7ff';
          dropzone.style.borderColor = '#6366f1';
        });
        dropzone.addEventListener('dragleave', () => {
          dropzone.style.background = '#f8fafc';
          dropzone.style.borderColor = '#cbd5e1';
        });
        dropzone.addEventListener('drop', (e) => {
          e.preventDefault();
          dropzone.style.background = '#f8fafc';
          dropzone.style.borderColor = '#cbd5e1';
          if (e.dataTransfer?.files && e.dataTransfer.files.length > 0) {
            // Transfer dropped files into the input element
            const dt = new DataTransfer();
            for (let i = 0; i < e.dataTransfer.files.length; i++)
              dt.items.add(e.dataTransfer.files[i]);
            fileInput.files = dt.files;
            analyzeFiles();
          }
        });
      }
      bindOnce(document.getElementById('ext-move-load-btn'), 'click', () => {
        void loadMoveDocs();
      });
      bindOnce(document.getElementById('ext-move-search'), 'input', renderMoveList);
      bindOnce(document.getElementById('ext-move-select-all'), 'change', (e) => {
        const on = (e.target as HTMLInputElement).checked;
        document
          .querySelectorAll<HTMLInputElement>('#ext-move-list input[data-doc-id]')
          .forEach((cb) => {
            cb.checked = on;
          });
        updateMoveStartState();
      });
      bindOnce(document.getElementById('ext-move-list'), 'change', () => {
        updateMoveStartState();
      });
      const moveListEl = document.getElementById('ext-move-list');
      if (moveListEl && !moveListEl.dataset.previewBound) {
        moveListEl.dataset.previewBound = '1';
        moveListEl.addEventListener('click', (e) => {
          const btn = (e.target as HTMLElement | null)?.closest<HTMLButtonElement>(
            '[data-preview-action]',
          );
          if (!btn) return;
          e.preventDefault();
          e.stopPropagation();
          const href = btn.getAttribute('data-preview-href');
          if (href) window.open(href, '_blank', 'noopener,noreferrer');
        });
      }
      bindOnce(document.getElementById('ext-move-start-btn'), 'click', () => {
        void moveSelectedDocs();
      });
      document.getElementById('ext-cancel-btn')?.addEventListener('click', closeBatchModal);
      document.getElementById('ext-cancel-batch-btn')?.addEventListener('click', cancelBatchUpload);
      document.getElementById('ext-test-single-btn')?.addEventListener('click', testSingleUpload);
      document.getElementById('ext-start-upload-btn')?.addEventListener('click', startBatchUpload);

      document.querySelectorAll('input[name="ext-upload-mode"]').forEach((radio) => {
        radio.addEventListener('change', (e) => {
          const target = e.target as HTMLInputElement;
          const auto = document.getElementById('ext-auto-section') as HTMLElement | null;
          const fileSec = document.getElementById('ext-file-section') as HTMLElement | null;
          const moveSec = document.getElementById('ext-move-section') as HTMLElement | null;
          if (auto) auto.style.display = target.value === 'auto' ? 'block' : 'none';
          if (fileSec) fileSec.style.display = target.value === 'file' ? 'block' : 'none';
          if (moveSec) moveSec.style.display = target.value === 'move' ? 'block' : 'none';
          batchQueue = [];
          updatePreview([]);
          updateStatus('');
        });
      });

      document.getElementById('ext-crawl-btn')?.addEventListener('click', crawlDokumenPasien);
      document
        .getElementById('ext-upload-search-input')
        ?.addEventListener('input', () => updatePreview(batchQueue));

      modal?.addEventListener('click', function (e: Event) {
        if (e.target === modal) closeBatchModal();
      });
    }, 0);

    document.body.appendChild(modal);
  }

  // One batch modal at a time: hide the other (shared class) or its invisible
  // overlay blocks clicks on the page / the freshly opened modal.
  document.querySelectorAll('.ext-batch-delete-modal.show').forEach((m) => {
    if (m !== modal) m.classList.remove('show');
  });
  modal.classList.add('show');
  const dropzone = document.getElementById('ext-dropzone');
  dropzone?.focus();
}

function closeBatchModal(): void {
  cancelBatchUpload();
  // Run lama masih bisa menyelesaikan iterasi terakhirnya: cegah menimpa UI
  // batch berikutnya dan pulihkan kontrol yang dinonaktifkan saat upload.
  batchRunSeq++;
  toggleUIProcessingState(false);
  const modal = document.getElementById(BATCH_UPLOAD_URL_CONFIG.modalId);
  if (modal) {
    modal.classList.remove('show');
    batchQueue = [];
    isProcessing = false;
    updatePreview([]);
    updateProgress(0);
    updateStatus('');
    const searchInput = document.getElementById(
      'ext-upload-search-input',
    ) as HTMLInputElement | null;
    if (searchInput) searchInput.value = '';
    const searchWrap = document.getElementById('ext-upload-search-wrap');
    if (searchWrap) searchWrap.style.display = 'none';
    const buttonsContainer = document.querySelector(
      '#' + BATCH_UPLOAD_URL_CONFIG.modalId + ' .ext-modal-buttons',
    );
    if (buttonsContainer) {
      buttonsContainer.innerHTML =
        '<button class="ext-btn ext-btn-secondary" id="ext-cancel-btn">Tutup</button><button class="ext-btn ext-btn-danger" id="ext-cancel-batch-btn" style="display:none;" title="Batalkan proses upload yang sedang berjalan">' +
        Icons.xClose +
        ' Batalkan Upload</button><button id="ext-test-single-btn" class="ext-btn ext-btn-secondary" style="background: #fef3c7; color: #92400e; border-color: #fde68a;">Test 1 Dokumen</button><button id="ext-start-upload-btn" class="ext-btn ext-btn-primary" disabled>' +
        Icons.upload +
        ' Mulai Upload</button>';
      bindOnce(document.getElementById('ext-move-load-btn'), 'click', () => {
        void loadMoveDocs();
      });
      bindOnce(document.getElementById('ext-move-search'), 'input', renderMoveList);
      bindOnce(document.getElementById('ext-move-select-all'), 'change', (e) => {
        const on = (e.target as HTMLInputElement).checked;
        document
          .querySelectorAll<HTMLInputElement>('#ext-move-list input[data-doc-id]')
          .forEach((cb) => {
            cb.checked = on;
          });
        updateMoveStartState();
      });
      bindOnce(document.getElementById('ext-move-list'), 'change', () => {
        updateMoveStartState();
      });
      const moveListEl = document.getElementById('ext-move-list');
      if (moveListEl && !moveListEl.dataset.previewBound) {
        moveListEl.dataset.previewBound = '1';
        moveListEl.addEventListener('click', (e) => {
          const btn = (e.target as HTMLElement | null)?.closest<HTMLButtonElement>(
            '[data-preview-action]',
          );
          if (!btn) return;
          e.preventDefault();
          e.stopPropagation();
          const href = btn.getAttribute('data-preview-href');
          if (href) window.open(href, '_blank', 'noopener,noreferrer');
        });
      }
      bindOnce(document.getElementById('ext-move-start-btn'), 'click', () => {
        void moveSelectedDocs();
      });
      document.getElementById('ext-cancel-btn')?.addEventListener('click', closeBatchModal);
      document.getElementById('ext-cancel-batch-btn')?.addEventListener('click', cancelBatchUpload);
      document.getElementById('ext-test-single-btn')?.addEventListener('click', testSingleUpload);
      document.getElementById('ext-start-upload-btn')?.addEventListener('click', startBatchUpload);
    }
  }
}

/** Badge status item di modal: sukses / belum pasti (⚠️) / gagal / memproses. */
function renderItemBadge(item: BatchItem): string {
  const known: Record<string, { status: string; label: string }> = {
    success: { status: 'success', label: 'Sukses' },
    warning: { status: 'warning', label: 'Belum pasti' },
    error: { status: 'error', label: 'Gagal' },
  };
  const info = known[item.status] ?? { status: 'deleting', label: 'Memproses' };
  return `<span class="ext-status-badge" data-status="${info.status}">${info.label}</span>`;
}

function updatePreview(items: BatchItem[]): void {
  const previewEl = document.getElementById(
    BATCH_UPLOAD_URL_CONFIG.previewId,
  ) as HTMLElement | null;
  const startBtn = document.getElementById('ext-start-upload-btn') as HTMLButtonElement | null;
  const searchWrap = document.getElementById('ext-upload-search-wrap');
  const searchInput = document.getElementById('ext-upload-search-input') as HTMLInputElement | null;
  const isAutoMode =
    (document.getElementById('ext-auto-section') as HTMLElement)?.style.display !== 'none';
  const query = (searchInput?.value || '').toLowerCase();

  if (!items || items.length === 0) {
    if (previewEl) previewEl.style.display = 'none';
    if (startBtn) startBtn.disabled = true;
    if (searchWrap) searchWrap.style.display = 'none';
    if (searchInput) searchInput.value = '';
    return;
  }

  if (searchWrap && isAutoMode) searchWrap.style.display = 'block';

  const filtered = items
    .map((item, i) => ({ item, i }))
    .filter(
      ({ item }) =>
        !query ||
        item.filename.toLowerCase().includes(query) ||
        item.keterangan.toLowerCase().includes(query) ||
        item.norm.toLowerCase().includes(query),
    );

  if (previewEl) previewEl.style.display = 'block';

  const headerDiv = document.createElement('div');
  headerDiv.style.marginBottom = '10px';
  headerDiv.innerHTML = `<strong class="preview-header-text">Preview (${filtered.length} dari ${items.length} dokumen, ${items.filter((i) => i.selected !== false).length} dipilih):</strong>`;
  if (previewEl) {
    previewEl.innerHTML = '';
    previewEl.appendChild(headerDiv);
  }

  if (filtered.length === 0) {
    const empty = document.createElement('div');
    empty.style.cssText = 'padding:24px;text-align:center;font-size:13px;color:#9ca3af;';
    empty.textContent = 'Tidak ada dokumen yang cocok dengan pencarian.';
    previewEl?.appendChild(empty);
  }

  filtered.forEach(({ item, i }) => {
    let modeText: string;
    if (item.tglFileTabel) {
      modeText = `<div style="font-size:11px;color:#4b5563;margin-top:6px;display:flex;gap:8px;flex-wrap:wrap;">
        <span>Dibuat: <strong style="color:#111827;">${escHtml(item.tglFileTabel || '')}</strong></span>
        <span style="color:#d1d5db;">|</span>
        <span>Diunggah: <strong style="color:#111827;">${escHtml(item.tglUploadTabel || '')}</strong></span>
      </div>`;
    } else {
      modeText = `<div style="font-size:11px;color:#4b5563;margin-top:6px;display:flex;gap:8px;flex-wrap:wrap;">
        <span>NORM: <strong style="color:#111827;">${escHtml(item.norm || '-')}</strong></span>
        <span style="color:#d1d5db;">|</span>
        <span>Tgl Klaim: <strong style="color:#111827;">${escHtml(item.tanggal)}</strong></span>
      </div>`;
    }

    // Extension badge — ponytail: shows file type at a glance
    const ext = (item.filename.split('.').pop() || '').toLowerCase();
    const extColors: Record<string, string> = {
      pdf: 'bg-red-100 text-red-700',
      jpg: 'bg-blue-100 text-blue-700',
      jpeg: 'bg-blue-100 text-blue-700',
      png: 'bg-green-100 text-green-700',
    };
    const extClass = extColors[ext] || 'bg-gray-100 text-gray-700';
    const extBadge = ext
      ? `<span class="${extClass}" style="font-size:10px;padding:1px 5px;border-radius:4px;font-weight:600;text-transform:uppercase;margin-left:6px;">${ext}</span>`
      : '';

    const itemEl = document.createElement('div');
    itemEl.className = 'ext-delete-preview-item';
    if (item.selected) itemEl.classList.add('selected');

    itemEl.innerHTML = `
      <label class="ext-checkbox-label" style="flex:1;min-width:0;">
        <input type="checkbox" class="ext-checkbox" data-index="${i}" ${item.selected !== false ? 'checked' : ''} ${isProcessing ? 'disabled' : ''}>
        <div style="flex: 1; min-width: 0;">
          <div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 8px;">
            <strong style="font-size: 13px; color: #000000; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${i + 1}. ${escHtml(item.filename)}${extBadge}</strong>
            ${item.status !== 'pending' ? renderItemBadge(item) : ''}
          </div>
          ${modeText}
          ${item.info ? `<div style="font-size:11px;color:#065f46;margin-top:4px;">ℹ️ ${escHtml(item.info)}</div>` : ''}
          <input type="text" class="ext-keterangan-input" data-index="${i}" value="${escHtml(item.keterangan || '')}" placeholder="Keterangan dokumen..." ${isProcessing ? 'disabled' : ''}>
          ${item.error ? `<div style="font-size: 11px; color: ${item.status === 'warning' ? '#92400e' : '#dc2626'}; margin-top: 4px;"><strong>${item.status === 'warning' ? 'Perhatian' : 'Error'}:</strong> ${escHtml(item.error)}</div>` : ''}
        </div>
      </label>
      <button data-index="${i}" class="ext-delete-preview-btn" ${isProcessing ? 'disabled' : ''}>${Icons.eye} Preview</button>
      <button data-index="${i}" class="ext-delete-single-btn" title="Buang dari Antrian" ${isProcessing ? 'disabled' : ''}>${Icons.xClose}</button>
    `;

    const checkbox = itemEl.querySelector('.ext-checkbox') as HTMLInputElement | null;
    const previewBtn = itemEl.querySelector('.ext-delete-preview-btn') as HTMLButtonElement | null;
    const buangBtn = itemEl.querySelector('.ext-delete-single-btn') as HTMLButtonElement | null;

    const updateSelection = (isSelected: boolean) => {
      if (isProcessing) return;
      item.selected = isSelected;
      if (checkbox) checkbox.checked = isSelected;
      if (isSelected) {
        itemEl.classList.add('selected');
      } else {
        itemEl.classList.remove('selected');
      }

      const currentSelected = items.filter((i) => i.selected !== false).length;
      headerDiv.innerHTML = `<strong class="preview-header-text">Preview (${currentSelected} Dokumen Dipilih):</strong>`;
      if (startBtn) startBtn.disabled = currentSelected === 0;
    };

    checkbox?.addEventListener('change', (e) =>
      updateSelection((e.target as HTMLInputElement).checked),
    );
    buangBtn?.addEventListener('click', () => updateSelection(false));

    const ketInput = itemEl.querySelector('.ext-keterangan-input') as HTMLInputElement | null;
    ketInput?.addEventListener('input', function () {
      batchQueue[i].keterangan = ketInput.value;
    });

    if (previewBtn) {
      previewBtn.addEventListener('click', async () => {
        try {
          await showInlinePreviewSafe(batchQueue[i].url, batchQueue[i].filename);
        } catch {
          window.open(batchQueue[i].url, '_blank');
        }
      });
      if (isProcessing) previewBtn.disabled = true;
    }

    previewEl?.appendChild(itemEl);
  });

  if (startBtn) {
    startBtn.disabled = items.filter((i) => i.selected !== false).length === 0;
  }
}

function updateProgress(percent: number): void {
  const progressEl = document.getElementById(
    BATCH_UPLOAD_URL_CONFIG.progressId,
  ) as HTMLElement | null;
  if (!progressEl) return;
  const fillEl = progressEl.querySelector('.progress-fill') as HTMLElement | null;

  if (percent > 0) {
    progressEl.style.display = 'block';
    if (fillEl) fillEl.style.width = `${percent}%`;
  } else {
    progressEl.style.display = 'none';
  }
}

function updateStatus(text: string): void {
  const statusEl = document.getElementById(BATCH_UPLOAD_URL_CONFIG.statusId);
  if (statusEl) statusEl.textContent = text;
}

function toggleUIProcessingState(isUploading: boolean): void {
  const elementsToToggle = [
    'ext-cancel-btn',
    'ext-test-single-btn',
    'ext-start-upload-btn',
    'ext-modal-close-btn',
    'ext-crawl-btn',
    'ext-file-input',
  ];

  document.querySelectorAll<HTMLInputElement>('input[name="ext-upload-mode"]').forEach((radio) => {
    radio.disabled = isUploading;
  });

  // Show cancel batch button during upload, hide otherwise
  const cancelBatchBtn = document.getElementById(
    'ext-cancel-batch-btn',
  ) as HTMLButtonElement | null;
  if (cancelBatchBtn) {
    cancelBatchBtn.style.display = isUploading ? 'inline-flex' : 'none';
  }

  elementsToToggle.forEach((id) => {
    const el = document.getElementById(id) as HTMLButtonElement | HTMLTextAreaElement | null;
    if (el) {
      el.disabled = isUploading;
      if (id === 'ext-modal-close-btn') {
        el.style.opacity = isUploading ? '0.5' : '1';
        el.style.cursor = isUploading ? 'not-allowed' : 'pointer';
      }
    }
  });
}

/**
 * NORM pasien dari halaman detail M-KLAIM (input `#norm`, mis. `00004779`).
 *
 * Ini sumber resmi. Sebelumnya NORM hanya ditebak dari nama file: nama tanpa
 * token angka ≥6 digit menghasilkan norm kosong → server menyimpannya sebagai
 * ID_PASIEN `"-"` → `ORA-01722: invalid number` → insert GAGAL (2026-11-04).
 */
function getPatientNormFromPage(): string {
  const el = document.querySelector<HTMLInputElement>('#norm, input[name="norm"]');
  return (el?.value || '').trim();
}

/**
 * NORM yang aman dikirim: wajib angka (ID_PASIEN bertipe NUMBER di Oracle).
 *
 * Prioritas: NORM halaman (#norm) dulu. Nama file hasil Auto-Crawl bisa diawali
 * token 6 digit acuan (mis. `260681-1795408332-upload-ulang-...pdf`) yang BUKAN
 * NORM pasien — kalau dikirim, ID_PASIEN salah → ORA-02291 FK2 (2026-11-23).
 * `pageNorm` bisa disuntik untuk test; defaultnya baca dari halaman.
 */
export function resolveNorm(
  metadata: BatchItem,
  pageNorm: string = getPatientNormFromPage(),
): string {
  const candidates = [pageNorm, metadata.norm];
  for (const candidate of candidates) {
    const value = String(candidate ?? '').trim();
    // Page NORM menang; fallback filename hanya bila panjang 6-12 digit.
    // Prioritas halaman sudah mencegah token Auto-Crawl dipakai saat #norm ada.
    if (/^\d{1,12}$/.test(value)) return value;
  }
  return '';
}

function extractNormFromName(name: string): string {
  const nameWithoutExt = name.replace(/\.[^/.]+$/, '');
  const parts = nameWithoutExt.split(/[-_\s]+/);
  const candidates = parts.filter((p) => {
    const isNumeric = /^\d+$/.test(p);
    const len = p.length;
    return isNumeric && len >= 6 && len <= 12 && len !== 10 && len !== 13;
  });
  if (candidates.length > 0) return candidates[0];
  return '';
}

function analyzeFiles(): void {
  const input = document.getElementById('ext-file-input') as HTMLInputElement | null;
  const files = input?.files;
  if (!files || files.length === 0) {
    void confirmLegacy({
      title: 'Tidak ada file',
      message: 'Pilih file terlebih dahulu.',
      variant: 'warning',
      okLabel: 'OK',
      hideCancel: true,
    });
    return;
  }

  const supported = BATCH_UPLOAD_URL_CONFIG.supportedExtensions;
  const validFiles: File[] = [];
  for (let i = 0; i < files.length; i++) {
    const f = files[i];
    const lower = f.name.toLowerCase();
    if (!supported.some((ext) => lower.endsWith(ext))) continue;
    if (f.size === 0) continue;
    validFiles.push(f);
  }

  if (validFiles.length === 0) {
    void confirmLegacy({
      title: 'Tidak ada file valid',
      message: 'Pastikan file berupa PDF/JPG/PNG/GIF dan tidak kosong.',
      variant: 'warning',
      okLabel: 'OK',
      hideCancel: true,
    });
    return;
  }

  if (validFiles.length > BATCH_UPLOAD_URL_CONFIG.maxBatchSize) {
    void confirmLegacy({
      title: 'Terlalu banyak file',
      message: `Maksimal ${BATCH_UPLOAD_URL_CONFIG.maxBatchSize} file per batch.`,
      variant: 'warning',
      okLabel: 'OK',
      hideCancel: true,
    });
    return;
  }

  const tanggal = getTanggalMasukFromPage();
  batchQueue = validFiles.map((file) => {
    const filename = file.name;
    const nameWithoutExt = filename.replace(/\.[^/.]+$/, '');
    const norm = getPatientNormFromPage() || extractNormFromName(filename);
    const keteranganParts = nameWithoutExt
      .split(/[-_\s]+/)
      .filter((p) => !/^\d{10}$/.test(p) && p !== norm);
    const keterangan = keteranganParts.join(' ').trim() || nameWithoutExt.replace(/[-_]+/g, ' ');
    return {
      filename,
      norm,
      tanggal,
      jenis_dokumen: 'Lain-lain',
      keterangan,
      url: '',
      file,
      status: 'pending',
    };
  });

  updatePreview(batchQueue);
  updateStatus(`${validFiles.length} file siap diproses`);
}

async function crawlDokumenPasien(): Promise<void> {
  const urlParams = new URLSearchParams(window.location.search);
  const idVisit = urlParams.get('id_visit');
  if (!idVisit) {
    void confirmLegacy({
      title: 'Parameter id_visit tidak ditemukan',
      message: 'Pastikan buka dari halaman detail pasien.',
      variant: 'warning',
      okLabel: 'OK',
      hideCancel: true,
    });
    return;
  }

  updateStatus('Sedang mencari dokumen di rekam medis...');
  resetBatchAbort();
  const crawlBtn = document.getElementById('ext-crawl-btn') as HTMLButtonElement | null;
  if (crawlBtn) {
    crawlBtn.disabled = true;
    crawlBtn.textContent = 'Mencari...';
  }

  try {
    // FIX: Hardcoded page=85 removed — halaman dokumen-pasien default sudah load semua
    // atau pakai pagination yang benar. Jika perlu, bisa ditambahkan param nanti.
    const targetUrl = `${window.location.origin}/admisi/pelaksanaan_pelayanan/dokumen-pasien?id_visit=${idVisit}&id_kunjungan=`;
    const response = await fetch(targetUrl, { signal: _getBatchAbortSignal() });

    if (!response.ok) throw new Error('Gagal memuat halaman dokumen pasien');
    const html = await response.text();
    const doc = new DOMParser().parseFromString(html, 'text/html');

    // FIX: Hardcoded table selectors — gunakan selector lebih fleksibel
    // Coba beberapa selector umum MORBIS untuk tabel dokumen
    let rows = doc.querySelectorAll('table.data-list.tabel tr');
    if (rows.length <= 1) {
      rows = doc.querySelectorAll('table.tabel tr');
    }
    if (rows.length <= 1) {
      rows = doc.querySelectorAll('table[id*="dokumen"] tr, table[class*="dokumen"] tr');
    }
    if (rows.length <= 1) {
      rows = doc.querySelectorAll('tbody tr');
    }
    const urls: Array<{
      url: string;
      filenameTabel: string;
      tglFile: string;
      tglUpload: string;
      keteranganTabel: string;
    }> = [];

    for (let i = 1; i < rows.length; i++) {
      const tr = rows[i] as HTMLTableRowElement;
      // FIX: Fleksibel — link bisa di kolom ke-1, ke-2, atau ke-3
      let linkEl = tr.querySelector('td a[href*="/assets/dokumen-pasien/"]');
      if (!linkEl) linkEl = tr.querySelector('td a[href*="dokumen-pasien"]');
      if (!linkEl) linkEl = tr.querySelector('a[href]');
      if (!linkEl) continue;

      const urlPath = linkEl.getAttribute('href');
      if (!urlPath?.includes('/assets/dokumen-pasien/')) continue;

      const fullUrl = urlPath.startsWith('http') ? urlPath : `${window.location.origin}${urlPath}`;
      // Ambil data dari sel-sel yang tersedia (kolom bisa beda)
      const cells = Array.from(tr.querySelectorAll('td'));
      const filenameTabel = cells[1]?.textContent?.trim() || cells[0]?.textContent?.trim() || '';
      const keteranganTd = cells[2]?.textContent?.trim() || cells[1]?.textContent?.trim() || '';
      const tglFile = cells[3]?.textContent?.trim() || cells[2]?.textContent?.trim() || '';
      const tglUpload = cells[4]?.textContent?.trim() || cells[3]?.textContent?.trim() || '';

      urls.push({ url: fullUrl, filenameTabel, tglFile, tglUpload, keteranganTabel: keteranganTd });
    }

    if (urls.length === 0) {
      updateStatus('Tidak ada dokumen ditemukan di rekam medis.');
      if (crawlBtn) {
        crawlBtn.disabled = false;
        crawlBtn.textContent = 'Cari Dokumen Pasien Otomatis';
      }
      return;
    }

    batchQueue = urls.map((item) => {
      const metadata = parseMetadataFromUrl(item.url);
      metadata.tglFileTabel = item.tglFile;
      metadata.tglUploadTabel = item.tglUpload;
      metadata.filename = item.filenameTabel || metadata.filename;
      metadata.keterangan = item.keteranganTabel || metadata.filename || '-';
      metadata.selected = false;
      return metadata;
    });

    updatePreview(batchQueue);
    updateStatus(`${batchQueue.length} dokumen berhasil ditemukan!`);
  } catch (err) {
    // Cancel bukan error — loop/aksi baru yang memanggil resetBatchAbort()
    // akan membuat signal segar, jadi cukup beri tahu pengguna.
    if ((err as Error)?.name === 'AbortError') updateStatus('Dibatalkan.');
    else updateStatus('Error: ' + (err as Error).message);
  } finally {
    if (crawlBtn) {
      crawlBtn.disabled = false;
      crawlBtn.textContent = 'Cari Dokumen Pasien Otomatis';
    }
  }
}

async function fetchFileFromUrl(url: string, filename: string): Promise<File> {
  updateStatus(`Mengunduh: ${escHtml(filename)}...`);
  console.log('[Batch Upload] Fetching URL:', url);

  // Try same-origin first (credentials: same-origin), then fallback to CORS-less
  let response: Response;
  const signal = _getBatchAbortSignal();
  try {
    response = await fetchWithRetry(url, { method: 'GET', credentials: 'same-origin', signal }, 2);
  } catch {
    // ponytail: CORS fallback — try without credentials (may fail on auth-gated URLs)
    response = await fetchWithRetry(
      url,
      { method: 'GET', mode: 'cors', credentials: 'omit', signal },
      1,
    );
  }

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`HTTP ${response.status} — ${response.statusText || errText.slice(0, 120)}`);
  }

  const blob = await response.blob();
  if (blob.size === 0) throw new Error('File kosong (0 bytes) dari server');

  // Guard: respon HTML = halaman login/error (sesi kadaluarsa), bukan file.
  // Jangan upload halaman HTML sebagai dokumen.
  const sniff = await blob
    .slice(0, 512)
    .text()
    .catch(() => '');
  if (/^\s*<!doctype html|<html[\s>]/i.test(sniff)) {
    throw new Error(
      'Server mengembalikan halaman HTML (sesi login kadaluarsa?) — bukan file dokumen',
    );
  }

  // Nama final dihasilkan rewriteUploadFilename (selalu .pdf); tidak perlu
  // koreksi ekstensi di sini — konversi ke PDF terjadi setelah fetch.
  const ext = filename.includes('.') ? '.' + filename.split('.').pop() : '';
  const safeName = filename.replace(/[<>:"/\\|?*]/g, '_'); // ponytail: sanitize filename

  return new File([blob], safeName, {
    type: blob.type || `application/${ext.slice(1) || 'octet-stream'}`,
  });
}

/**
 * Dapatkan dimensi gambar (tanpa decode penuh). JPEG yang di-embed langsung
 * tetap butuh /Width /Height untuk XObject-nya.
 */
async function getImageDimensions(blob: Blob): Promise<{ width: number; height: number }> {
  if (typeof createImageBitmap === 'function') {
    const bmp = await createImageBitmap(blob);
    try {
      return { width: bmp.width, height: bmp.height };
    } finally {
      bmp.close?.();
    }
  }
  // Fallback untuk browser tanpa createImageBitmap
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(blob);
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve({ width: img.naturalWidth, height: img.naturalHeight });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Tidak bisa membaca dimensi gambar'));
    };
    img.src = url;
  });
}

/**
 * Rasterisasi PNG/GIF/WebP → JPEG (latar putih: PNG transparan jadi putih,
 * bukan hitam — cocok untuk scan dokumen).
 */
async function rasterizeToJpeg(
  file: File,
): Promise<{ bytes: Uint8Array; width: number; height: number }> {
  const canvas = document.createElement('canvas');
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Gagal memuat gambar untuk konversi ke PDF'));
      el.src = url;
    });
    const width = Math.max(1, img.naturalWidth);
    const height = Math.max(1, img.naturalHeight);
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D tidak tersedia');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0);
    const jpegBlob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', 0.92),
    );
    if (!jpegBlob) throw new Error('Gagal rasterisasi gambar ke JPEG');
    return {
      bytes: new Uint8Array(await jpegBlob.arrayBuffer()),
      width,
      height,
    };
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * Konversi "apapun file-nya → PDF" (permintaan user).
 * - PDF asli → dipakai apa adanya (TANPA parse via pdf.js halaman yang rapuh;
 *   dulu gagal "Invalid PDF structure" → fallback placeholder teks ikut
 *   ter-upload sebagai dokumen palsu)
 * - JPEG → di-embed langsung (DCTDecode, tanpa re-encode → kualitas asli)
 * - PNG/GIF/WebP → rasterisasi ke JPEG lalu embed
 * - format lain → GAGAL dengan pesan jelas (jangan upload placeholder)
 * Sniffing magic bytes: tidak bergantung Content-Type server yang sering keliru.
 */
async function convertFileToPdf(file: File): Promise<File> {
  const head = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  const kind = sniffFileKind(head);
  const name = file.name.replace(/\.[a-z0-9]+$/i, '.pdf');

  if (kind === 'pdf') {
    // Sudah PDF: upload apa adanya (nama .pdf, tipe application/pdf).
    return new File([file], name, { type: 'application/pdf' });
  }
  if (kind === 'jpeg') {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const { width, height } = await getImageDimensions(file);
    return new File([buildSingleJpegPdf(bytes, width, height)], name, {
      type: 'application/pdf',
    });
  }
  if (kind === 'png' || kind === 'gif' || kind === 'webp') {
    const { bytes, width, height } = await rasterizeToJpeg(file);
    return new File([buildSingleJpegPdf(bytes, width, height)], name, {
      type: 'application/pdf',
    });
  }
  throw new Error(
    `File bukan PDF/gambar yang bisa dikonversi (${file.type || 'tipe tidak diketahui'}) — upload dibatalkan`,
  );
}

/**
 * Rewrite nama file sebelum upload (lihat shared/uploadName.ts).
 *
 * Jangan pernah upload nama asli mentah: nama ber-spasi/karakter khusus bisa
 * membuat penyimpanan file di server gagal, atau baris dokumen tidak tampil di
 * halaman dokumen-pasien (row di-render server-side dari record file).
 * Prefix timestamp+random juga mencegah tabrakan nama file (file kedua
 * menimpa yang pertama → yang lama jadi "gak tampil").
 */

/**
 * Generate timestamp-only keterangan.
 * Format: YYYY-MM-DD HH:mm:ss
 */
function generateTimestampKeterangan(): string {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const hh = String(now.getHours()).padStart(2, '0');
  const mi = String(now.getMinutes()).padStart(2, '0');
  const ss = String(now.getSeconds()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd} ${hh}:${mi}:${ss}`;
}

/** Jeda sederhana (ms). */
function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** State verifikasi daftar dokumen — di-reset setiap batch baru. */
let _docRowsCache: { idVisit: string; rows: string[] | null; at: number } | null = null;
let _docRowsLookupFailures = 0;
/** Umur snapshot baseline: cukup pendek agar tidak basi, cukup lama agar hemat. */
const DOC_ROWS_CACHE_TTL_MS = 60_000;
/** Daftar dokumen tidak terbaca berulang → berhenti mencoba sepanjang batch. */
const MAX_DOC_ROWS_LOOKUP_FAILURES = 2;

function resetDocRowsCache(): void {
  _docRowsCache = null;
  _docRowsLookupFailures = 0;
}

/** Tabel daftar dokumen — selector cascade yang sama dengan crawlDokumenPasien. */
function findDocumentTable(doc: Document): HTMLTableElement | null {
  const selectors = [
    'table.data-list.tabel',
    'table.tabel',
    'table[id*="dokumen"]',
    'table[class*="dokumen"]',
  ];
  for (const selector of selectors) {
    const table = doc.querySelector<HTMLTableElement>(selector);
    if (table && table.querySelectorAll('tr').length > 1) return table;
  }
  const fallback = doc.querySelector<HTMLTableElement>('table');
  return fallback && fallback.querySelectorAll('tr').length > 1 ? fallback : null;
}

/**
 * Baris tabel dokumen-pasien sebagai teks (lowercase). `null` = tidak terbaca
 * (halaman gagal dimuat / tabel tidak ditemukan) — pemanggil WAJIB
 * memperlakukannya sebagai "tidak bisa diverifikasi", bukan "gagal".
 */
async function fetchVisitDocumentRows(idVisit: string): Promise<string[] | null> {
  const targetUrl = `${window.location.origin}/admisi/pelaksanaan_pelayanan/dokumen-pasien?id_visit=${encodeURIComponent(idVisit)}&id_kunjungan=`;
  // Satu kali ulang: halaman daftar kadang lambat/putus sesaat, dan
  // "tidak terbaca" membuat status upload jadi belum terverifikasi.
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const response = await fetch(targetUrl, {
        credentials: 'same-origin',
        cache: 'no-store',
        signal: _getBatchAbortSignal(),
      });
      if (!response.ok) {
        console.warn(
          `[Batch Upload] Daftar dokumen tidak terbaca: HTTP ${response.status} (percobaan ${attempt}/2)`,
        );
        if (attempt < 2) {
          await sleep(800);
          continue;
        }
        return null;
      }
      const doc = new DOMParser().parseFromString(await response.text(), 'text/html');
      const table = findDocumentTable(doc);
      if (!table) {
        console.warn(
          `[Batch Upload] Daftar dokumen tidak terbaca: tabel dokumen tidak ditemukan (percobaan ${attempt}/2)`,
        );
        if (attempt < 2) {
          await sleep(800);
          continue;
        }
        return null;
      }
      return Array.from(table.querySelectorAll('tr'))
        .map((tr) => (tr.textContent || '').replace(/\s+/g, ' ').trim().toLowerCase())
        .filter((row) => row.length > 0);
    } catch (e) {
      console.warn(
        `[Batch Upload] Daftar dokumen tidak terbaca: ${(e as Error).message} (percobaan ${attempt}/2)`,
      );
      if (_getBatchAbortSignal().aborted) return null;
      if (attempt < 2) {
        await sleep(800);
        continue;
      }
      return null;
    }
  }
  return null;
}

/**
 * Bukti cadangan saat daftar dokumen tidak terbaca: nama upload terlihat di
 * halaman klaim yang sedang dibuka (preview / URL /assets/dokumen-pasien/).
 * Modal extension sendiri dikecualikan agar nama di preview tidak dihitung.
 */
function claimPageShowsDocument(fileName: string, extraNeedles: readonly string[] = []): boolean {
  const needles = usableNeedles([documentMatchNeedle(fileName), ...extraNeedles]).filter(
    (n) => n.length >= 12,
  );
  if (!needles.length) return false;
  const modalId = BATCH_UPLOAD_URL_CONFIG.modalId;
  const modal = document.getElementById(modalId);
  const modalText = modal ? modal.textContent || '' : '';
  const pageText = (document.body?.innerText || '').split(modalText).join(' ');
  const attrHay = Array.from(document.querySelectorAll<HTMLElement>('[src], [href], [data]'))
    .filter((el) => !el.closest('#' + modalId))
    .map(
      (el) =>
        `${el.getAttribute('src') || ''} ${el.getAttribute('href') || ''} ${el.getAttribute('data') || ''}`,
    )
    .join(' ');
  const scriptHay = Array.from(document.scripts)
    .map((sc) => sc.textContent || '')
    .join(' ');
  const hay = normalizeForMatch(`${pageText} ${attrHay} ${scriptHay}`);
  return needles.some((n) => hay.includes(n));
}

/* ── Dedupe: dokumen sudah ada → pindahkan kunjungan, bukan upload ulang ──
 * Mengikuti mekanisme edit native MORBIS:
 * GET  /admisi/pelaksanaan_pelayanan/dokumen-pasien/form-edit-tanggal-dokumen
 *      ?id-pasien=<norm>&id-dokumen=<id>
 * POST /admisi/pelaksanaan_pelayanan/dokumen-pasien/control?sub=edit-tanggal-file
 *      (data form #data-form; id-visit diganti kunjungan yang dibuka). */

/** Satu baris tabel dokumen-pasien (kolom + id dokumen dari tombol Edit). */
export interface ExistingDocument {
  idDokumen: string;
  namaFile: string;
  href: string;
  jenis: string;
  keterangan: string;
  tglFile: string;
  tglUpload: string;
}

/** Parse baris dokumen (ber-id) dari HTML halaman dokumen-pasien. */
export function parseDocumentRowsFromHtml(html: string): ExistingDocument[] {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const table = findDocumentTable(doc);
  if (!table) return [];
  const out: ExistingDocument[] = [];
  table.querySelectorAll('tr').forEach((tr) => {
    const idDokumen = tr.querySelector('[id-dokumen]')?.getAttribute('id-dokumen') || '';
    if (!idDokumen) return;
    const link = tr.querySelector('a[href*="/assets/dokumen-pasien/"]');
    const cells = Array.from(tr.querySelectorAll('td')).map((td) => (td.textContent || '').trim());
    out.push({
      idDokumen,
      namaFile: cells[1] || '',
      href: link?.getAttribute('href') || '',
      jenis: cells[2] || '',
      keterangan: cells[3] || '',
      tglFile: cells[4] || '',
      tglUpload: cells[5] || '',
    });
  });
  return out;
}

/** Nama file dokumen dinormalisasi (basename, lowercase, trim). */
export function normalizeDocName(name: string): string {
  const base =
    String(name ?? '')
      .split(/[\\/]/)
      .pop() || '';
  return base.trim().toLowerCase();
}

/** Cari dokumen yang nama filenya sama (dua kandidat nama sekaligus). */
export function findDuplicateByName(
  docs: readonly ExistingDocument[],
  names: readonly string[],
): ExistingDocument | null {
  const wanted = new Set(names.map(normalizeDocName).filter(Boolean));
  if (!wanted.size) return null;
  for (const doc of docs) {
    if (wanted.has(normalizeDocName(doc.namaFile))) return doc;
  }
  return null;
}

/** Perbandingan byte persis (tanpa Web Crypto: MORBIS berjalan di HTTP biasa). */
export function bytesEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

/**
 * Serialisasi form edit native (#data-form) untuk submit:
 * semua field dipertahankan, id-visit diganti kunjungan yang dibuka.
 */
export function serializeEditDocumentForm(doc: Document, idVisit: string): URLSearchParams {
  const form = doc.getElementById('data-form') as HTMLFormElement | null;
  const body = new URLSearchParams();
  if (!form) return body;
  new FormData(form).forEach((v, k) => {
    if (typeof v === 'string') body.append(k, v);
  });
  body.set('id-visit', idVisit);
  return body;
}

/** Kunjungan yang saat ini tercatat pada dokumen (select #id-visit di form edit). */
export function currentDocumentVisit(doc: Document): string {
  const sel = doc.querySelector<HTMLSelectElement>('#id-visit');
  return (sel?.value || '').trim();
}

/** Cache daftar dokumen & ukuran file per kunjungan selama satu batch. */
let _existingDocsCache: { idVisit: string; docs: ExistingDocument[] } | null = null;
const _existingDocSizeCache = new Map<string, number | null>();

/** Reset cache dedupe di setiap batch baru. */
function resetDedupeCache(): void {
  _existingDocsCache = null;
  _existingDocSizeCache.clear();
}

/** Daftar dokumen pasien (sekali per kunjungan per batch). null = tak terbaca. */
async function getExistingDocuments(idVisit: string): Promise<ExistingDocument[] | null> {
  if (_existingDocsCache && _existingDocsCache.idVisit === idVisit) {
    return _existingDocsCache.docs;
  }
  try {
    const targetUrl = `${window.location.origin}/admisi/pelaksanaan_pelayanan/dokumen-pasien?id_visit=${encodeURIComponent(idVisit)}&id_kunjungan=`;
    const response = await fetch(targetUrl, {
      credentials: 'same-origin',
      cache: 'no-store',
      signal: _getBatchAbortSignal(),
    });
    if (!response.ok) {
      console.warn(
        '[Batch Upload] Daftar dokumen tidak terbaca (HTTP ' +
          response.status +
          ') — dedupe tidak aktif untuk batch ini',
      );
      return null;
    }
    const docs = parseDocumentRowsFromHtml(await response.text());
    _existingDocsCache = { idVisit, docs };
    return docs;
  } catch (e) {
    console.warn(
      '[Batch Upload] Daftar dokumen gagal dimuat — dedupe tidak aktif:',
      (e as Error).message,
    );
    return null;
  }
}

/** Ukuran file dokumen di server (HEAD; cache per id). null = tak diketahui. */
async function getExistingDocSize(doc: ExistingDocument): Promise<number | null> {
  if (!doc.href) return null;
  const cached = _existingDocSizeCache.get(doc.idDokumen);
  if (cached !== undefined) return cached;
  let size: number | null = null;
  try {
    const res = await fetch(doc.href, {
      method: 'HEAD',
      credentials: 'same-origin',
      cache: 'no-store',
      signal: _getBatchAbortSignal(),
    });
    const len = res.headers.get('content-length');
    // 0 tetap 0 (file kosong), hanya header yang TIDAK ADA yang dianggap unknown.
    if (res.ok && len !== null && Number.isFinite(Number(len))) size = Number(len);
  } catch {
    size = null;
  }
  _existingDocSizeCache.set(doc.idDokumen, size);
  return size;
}

/** Unduh isi dokumen server sebagai byte (null bila gagal / bukan file). */
async function fetchExistingDocBytes(doc: ExistingDocument): Promise<Uint8Array | null> {
  if (!doc.href) return null;
  try {
    const res = await fetch(doc.href, {
      credentials: 'same-origin',
      cache: 'no-store',
      signal: _getBatchAbortSignal(),
    });
    if (!res.ok) return null;
    const buf = new Uint8Array(await res.arrayBuffer());
    return buf.length ? buf : null;
  } catch {
    return null;
  }
}

/** Hasil pencocokan duplikat: `verified` = isi byte terbukti sama. */
export interface DuplicateMatch {
  doc: ExistingDocument;
  verified: boolean;
}

/** Bandingkan isi dokumen server dengan kandidat: same / different / unknown. */
async function compareDocBytes(
  doc: ExistingDocument,
  buffers: readonly Uint8Array[],
  sizes: ReadonlySet<number>,
): Promise<'same' | 'different' | 'unknown'> {
  const size = await getExistingDocSize(doc);
  if (size !== null && !sizes.has(size)) return 'different';
  const bytes = await fetchExistingDocBytes(doc);
  if (!bytes) return 'unknown';
  return buffers.some((b) => bytesEqual(b, bytes)) ? 'same' : 'different';
}

/**
 * Cari dokumen existing yang isinya SAMA dengan kandidat upload.
 * Kandidat: file final yang akan di-upload plus file sumbernya.
 *
 * Nama file yang sama HANYA kandidat, bukan bukti: isinya dibandingkan
 * (ukuran + byte persis). Nama sama tapi isi beda → bukan duplikat (jangan
 * sampai memindah dokumen yang salah). Bila isi tidak bisa diverifikasi,
 * hasil `verified:false` dikembalikan agar pemanggil TIDAK memindah dan
 * TIDAK upload diam-diam (perlu perhatian operator).
 */
export async function findExistingDuplicate(
  idVisit: string,
  candidates: readonly File[],
): Promise<DuplicateMatch | null> {
  const docs = await getExistingDocuments(idVisit);
  if (!docs || !docs.length) return null;

  const buffers: Uint8Array[] = [];
  for (const c of candidates) {
    try {
      buffers.push(new Uint8Array(await c.arrayBuffer()));
    } catch {
      /* file tak terbaca — lewati kandidat ini */
    }
  }
  if (!buffers.length) return null;
  const sizes = new Set(buffers.map((b) => b.length));

  // 1) Nama sama → verifikasi isi dulu.
  const wanted = new Set(candidates.map((c) => normalizeDocName(c.name)).filter(Boolean));
  for (const doc of docs) {
    if (!wanted.has(normalizeDocName(doc.namaFile))) continue;
    const cmp = await compareDocBytes(doc, buffers, sizes);
    if (cmp === 'same') return { doc, verified: true };
    if (cmp === 'unknown') return { doc, verified: false };
    // 'different' → bukan dokumen yang sama, lanjut.
  }

  // 2) Nama beda tapi isi sama (mis. nama file sudah di-rewrite server).
  for (const doc of docs) {
    const cmp = await compareDocBytes(doc, buffers, sizes);
    if (cmp === 'same') return { doc, verified: true };
  }
  return null;
}

/**
 * Pindahkan dokumen existing ke kunjungan `idVisit` lewat form edit native
 * (tanggal file dipertahankan). Sukses hanya bila form edit berikutnya
 * benar-benar menunjukkan id-visit yang baru.
 */
export async function moveDocumentToVisit(
  norm: string,
  idDokumen: string,
  idVisit: string,
): Promise<{ ok: boolean; message: string }> {
  const formUrl =
    `${window.location.origin}/admisi/pelaksanaan_pelayanan/dokumen-pasien/form-edit-tanggal-dokumen` +
    `?id-pasien=${encodeURIComponent(norm)}&id-dokumen=${encodeURIComponent(idDokumen)}`;
  const loadForm = async (): Promise<Document | null> => {
    try {
      const r = await fetch(formUrl, {
        credentials: 'same-origin',
        cache: 'no-store',
        signal: _getBatchAbortSignal(),
      });
      if (!r.ok) return null;
      return new DOMParser().parseFromString(await r.text(), 'text/html');
    } catch {
      return null;
    }
  };

  const doc = await loadForm();
  if (!doc || !doc.getElementById('data-form')) {
    return { ok: false, message: 'form edit dokumen tidak tersedia' };
  }
  const before = currentDocumentVisit(doc);
  if (before === idVisit) {
    return { ok: true, message: 'sudah di kunjungan ini (dilewati)' };
  }

  const body = serializeEditDocumentForm(doc, idVisit);
  try {
    const res = await fetchWithRetry(
      '/admisi/pelaksanaan_pelayanan/dokumen-pasien/control?sub=edit-tanggal-file',
      {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: body.toString(),
        signal: _getBatchAbortSignal(),
      },
      1,
    );
    const text = await res.text().catch(() => '');
    let status = '';
    let message = '';
    try {
      const j = JSON.parse(text) as { status?: string; message?: string };
      status = String(j.status ?? '');
      message = String(j.message ?? '');
    } catch {
      /* respons bukan JSON */
    }
    if (!res.ok || status !== 'success') {
      return {
        ok: false,
        message: message || `server menolak (${res.status}) ${text.slice(0, 120)}`,
      };
    }
    // Verifikasi: form edit harus kini menunjuk kunjungan baru.
    const afterDoc = await loadForm();
    const after = afterDoc ? currentDocumentVisit(afterDoc) : '';
    if (after !== idVisit) {
      return {
        ok: false,
        message: `tersimpan tapi kunjungan belum berubah (${after || 'tidak terbaca'})`,
      };
    }
    _existingDocsCache = null; // daftar dokumen berubah
    _existingDocSizeCache.clear();
    return { ok: true, message: message || `dipindah dari kunjungan ${before || '-'}` };
  } catch (e) {
    return { ok: false, message: (e as Error).message };
  }
}

/** Kunjungan yang sedang dibuka di detail klaim. */
function currentVisitId(): string {
  return new URLSearchParams(window.location.search).get('id_visit') || '';
}

/** Saring daftar dokumen tab "Pindah Dokumen" (murni, unit-tested). */
export function filterMoveDocuments(
  docs: readonly ExistingDocument[],
  query: string,
): ExistingDocument[] {
  const q = (query || '').trim().toLowerCase();
  if (!q) return [...docs];
  return docs.filter((d) =>
    [d.namaFile, d.jenis, d.keterangan, d.tglFile, d.tglUpload].some((v) =>
      String(v || '')
        .toLowerCase()
        .includes(q),
    ),
  );
}

let _moveDocs: ExistingDocument[] = [];

function setMoveInfo(text: string): void {
  const info = document.getElementById('ext-move-info');
  if (info) info.textContent = text;
}

function updateMoveStartState(): void {
  const checked = document.querySelectorAll('#ext-move-list input[data-doc-id]:checked').length;
  const btn = document.getElementById('ext-move-start-btn') as HTMLButtonElement | null;
  if (!btn) return;
  btn.disabled = checked === 0;
  btn.textContent = checked
    ? `Pindahkan ke Kunjungan Ini (${checked})`
    : 'Pindahkan ke Kunjungan Ini';
}

function renderMoveList(): void {
  const listEl = document.getElementById('ext-move-list');
  if (!listEl) return;
  if (!_moveDocs.length) {
    listEl.style.display = 'none';
    return;
  }
  const searchEl = document.getElementById('ext-move-search') as HTMLInputElement | null;
  const docs = filterMoveDocuments(_moveDocs, searchEl?.value || '');
  listEl.style.display = 'block';
  listEl.innerHTML = docs.length
    ? docs
        .map((d) => {
          let href = '';
          if (d.href) {
            try {
              const u = new URL(d.href, window.location.origin);
              if (u.protocol === 'http:' || u.protocol === 'https:') href = u.href;
            } catch {
              href = '';
            }
          }
          const previewBtn = href
            ? `<button type="button" data-preview-action="1" data-preview-href="${escHtml(href)}" class="ext-btn ext-btn-secondary ext-move-preview-btn" style="padding:4px 8px;font-size:11px;line-height:1;flex:0 0 auto;">Preview</button>`
            : `<button type="button" data-preview-action="1" aria-disabled="true" tabindex="-1" class="ext-btn ext-btn-secondary ext-move-preview-btn" style="padding:4px 8px;font-size:11px;line-height:1;flex:0 0 auto;opacity:.5;cursor:not-allowed;">Preview</button>`;
          return `
      <label style="display:flex;gap:8px;align-items:flex-start;padding:8px 10px;border-bottom:1px solid #f1f5f9;cursor:pointer;">
        <input type="checkbox" data-doc-id="${escHtml(d.idDokumen)}" style="margin-top:3px;">
        <span style="min-width:0;flex:1;">
          <span style="display:block;font-size:12px;font-weight:600;color:#0f172a;word-break:break-all;">${escHtml(d.namaFile || d.href || '(tanpa nama)')}</span>
          <span style="display:block;font-size:11px;color:#64748b;">${escHtml([d.jenis, d.keterangan].filter(Boolean).join(' • ') || '-')}</span>
          <span style="display:block;font-size:11px;color:#94a3b8;">File: ${escHtml(d.tglFile || '-')} • Upload: ${escHtml(d.tglUpload || '-')}</span>
          <span data-status-for="${escHtml(d.idDokumen)}" style="display:block;font-size:11px;margin-top:2px;"></span>
        </span>
        ${previewBtn}
      </label>`;
        })
        .join('')
    : '<div style="padding:10px;font-size:12px;color:#64748b;">Tidak ada dokumen yang cocok.</div>';
  updateMoveStartState();
}

async function loadMoveDocs(): Promise<void> {
  const idVisit = currentVisitId();
  if (!idVisit) {
    setMoveInfo('Parameter id_visit tidak ditemukan di URL.');
    return;
  }
  setMoveInfo('Memuat daftar dokumen...');
  resetDedupeCache();
  const docs = await getExistingDocuments(idVisit);
  if (!docs) {
    setMoveInfo('Daftar dokumen tidak terbaca (sesi/login?). Muat ulang halaman lalu coba lagi.');
    return;
  }
  _moveDocs = docs;
  const searchEl = document.getElementById('ext-move-search') as HTMLInputElement | null;
  if (searchEl) searchEl.style.display = docs.length ? 'block' : 'none';
  setMoveInfo(
    `${docs.length} dokumen ditemukan. Pilih satu atau beberapa lalu pindahkan ke kunjungan ini.`,
  );
  renderMoveList();
}

async function moveSelectedDocs(): Promise<void> {
  const idVisit = currentVisitId();
  const norm = getPatientNormFromPage();
  if (!idVisit) {
    setMoveInfo('Parameter id_visit tidak ditemukan di URL.');
    return;
  }
  if (!norm) {
    setMoveInfo('NORM pasien tidak terbaca dari halaman.');
    return;
  }
  const ids = Array.from(
    document.querySelectorAll<HTMLInputElement>('#ext-move-list input[data-doc-id]:checked'),
  )
    .map((cb) => cb.dataset.docId || '')
    .filter(Boolean);
  if (!ids.length) return;
  const btn = document.getElementById('ext-move-start-btn') as HTMLButtonElement | null;
  if (btn) btn.disabled = true;
  let moved = 0;
  let skipped = 0;
  let failed = 0;
  for (let i = 0; i < ids.length; i++) {
    const id = ids[i];
    const esc = typeof CSS !== 'undefined' && CSS.escape ? CSS.escape(id) : id;
    const st = document.querySelector<HTMLElement>(`[data-status-for="${esc}"]`);
    if (st) {
      st.textContent = `Memproses ${i + 1}/${ids.length}...`;
      st.style.color = '#2563eb';
    }
    const res = await moveDocumentToVisit(norm, id, idVisit);
    const isSkip = res.ok && /dilewati/.test(res.message);
    if (res.ok) {
      if (isSkip) skipped++;
      else moved++;
      if (st) {
        st.textContent = (isSkip ? 'ℹ️ ' : '✅ ') + res.message;
        st.style.color = isSkip ? '#64748b' : '#059669';
      }
    } else {
      failed++;
      if (st) {
        st.textContent = '❌ ' + res.message;
        st.style.color = '#dc2626';
      }
    }
  }
  setMoveInfo(`Selesai: ${moved} dipindah, ${skipped} sudah di kunjungan ini, ${failed} gagal.`);
  resetDedupeCache();
  if (btn) btn.disabled = false;
}

/**
 * Snapshot baris daftar dokumen. Hasil "sesudah" upload item sebelumnya dipakai
 * ulang sebagai baseline item berikutnya (TTL 1 menit) → satu request per item,
 * bukan dua.
 */
async function getDocRowsSnapshot(
  idVisit: string,
  options: { fresh?: boolean } = {},
): Promise<string[] | null> {
  if (_getBatchAbortSignal().aborted) return null;

  const cached = _docRowsCache;
  if (
    !options.fresh &&
    cached &&
    cached.idVisit === idVisit &&
    Date.now() - cached.at < DOC_ROWS_CACHE_TTL_MS
  ) {
    return cached.rows;
  }
  if (_docRowsLookupFailures >= MAX_DOC_ROWS_LOOKUP_FAILURES) return null;

  const rows = await fetchVisitDocumentRows(idVisit);
  _docRowsCache = { idVisit, rows, at: Date.now() };
  if (rows) _docRowsLookupFailures = 0;
  else _docRowsLookupFailures += 1;
  return rows;
}

interface UploadVerificationOutcome {
  status: SaveVerification;
  /** Ringkasan bukti/diagnosa untuk pesan UI & console. */
  detail: string;
  /** Dari mana bukti tersimpan diperoleh (hanya daftar dokumen server). */
  source?: 'rows';
}

/** Ringkasan angka + baris baru untuk pesan diagnosa. */
function describeVerification(result: ReturnType<typeof verifyDocumentSaved>): string {
  const parts: string[] = [];
  parts.push(
    result.rowsBeforeCount === null || result.rowsAfterCount === null
      ? 'daftar dokumen tidak terbaca'
      : `daftar dokumen ${result.rowsBeforeCount} → ${result.rowsAfterCount} baris`,
  );
  if (result.status === 'mismatch' && result.addedRows.length > 0) {
    parts.push(`baris baru: ${result.addedRows.map((row) => `"${row}"`).join(' | ')}`);
  } else if (result.status === 'missing') {
    parts.push('tidak ada baris baru');
  }
  return parts.join(', ');
}

/**
 * Buktikan dokumen benar-benar tersimpan (aturan di shared/uploadVerification.ts).
 *
 * Bukti sah HANYA daftar dokumen pasien (baris yang benar-benar dilihat
 * pengguna). Body respons TIDAK boleh dipakai: halaman "Error - Aplikasi"
 * MORBIS memantulkan nama file yang kita kirim, sehingga dulu setiap upload
 * GAGAL tampil "Sukses" (2026-11-04).
 */
async function verifyDocumentUpload(
  idVisit: string,
  fileName: string,
  extraNeedles: readonly string[],
  rowsBefore: readonly string[] | null,
): Promise<UploadVerificationOutcome> {
  const snapshot = async (): Promise<ReturnType<typeof verifyDocumentSaved>> =>
    verifyDocumentSaved({
      responseBody: '',
      fileName,
      extraNeedles,
      rowsBefore,
      rowsAfter: await getDocRowsSnapshot(idVisit, { fresh: true }),
    });

  let result = await snapshot();
  if (result.status === 'saved') {
    return { status: 'saved', detail: describeVerification(result), source: 'rows' };
  }

  // Baris dokumen kadang baru muncul beberapa saat setelah insert — beri jeda.
  if (result.status === 'missing') {
    await sleep(1500);
    result = await snapshot();
    if (result.status === 'saved') {
      return { status: 'saved', detail: describeVerification(result), source: 'rows' };
    }
  }

  if (result.status === 'unknown' && claimPageShowsDocument(fileName, extraNeedles)) {
    return {
      status: 'saved',
      detail: 'terlihat di halaman klaim (daftar dokumen tidak terbaca)',
      source: 'claim',
    };
  }
  return { status: result.status, detail: describeVerification(result) };
}

interface UploadResponseVerdict {
  /** `false` hanya bila ada pesan gagal yang benar-benar terbaca. */
  ok: boolean;
  message?: string;
  /** Pesan server apa adanya (termasuk pesan sukses JSON) untuk diagnosa. */
  serverMessage?: string;
  /** Ada kandidat marker error tanpa pesan terbaca (mis. "Error - Aplikasi"). */
  rejectedMarker?: boolean;
}

/** Nilai body respons upload dari endpoint `control?sub=simpan`. */
function evaluateUploadResponse(body: string, contentType: string): UploadResponseVerdict {
  // MORBIS sering mengirim JSON dengan content-type text/html → pesan diambil
  // lebih dulu supaya UI menampilkan kata server (mis. "Dokumen Berhasil Diupload").
  const serverMessage = extractJsonServerMessage(body) ?? undefined;
  const withMessage = (verdict: UploadResponseVerdict): UploadResponseVerdict =>
    serverMessage && !verdict.serverMessage ? { ...verdict, serverMessage } : verdict;

  if (/application\/json/i.test(contentType)) {
    const json = evaluateJsonPayload(body);
    return withMessage(
      json.ok ? { ok: true } : { ok: false, message: json.message || 'Server rejected' },
    );
  }

  // Body HTML kadang dikirim dengan content-type teks biasa → isinya ikut dicek.
  const looksHtml =
    /text\/html/i.test(contentType) || /^\s*(?:<!doctype\s+html|<html[\s>])/i.test(body);
  if (looksHtml) {
    const verdict = parseMorbisHtmlResponse(body);
    if (verdict.loginExpired) {
      return withMessage({
        ok: false,
        message: verdict.message || 'Sesi login kadaluarsa — login ulang lalu coba lagi',
      });
    }
    if (!verdict.ok) {
      return withMessage({ ok: false, message: verdict.message || 'Server menolak upload' });
    }
    return withMessage({ ok: true, rejectedMarker: verdict.rejectedMarker });
  }

  const trimmed = body.trim();
  const plainMessage = cleanServerMessage(trimmed, 200) || undefined;
  if (isMorbisApplicationErrorMessage(trimmed)) {
    return withMessage({ ok: true, rejectedMarker: true, serverMessage: plainMessage });
  }
  if (/^(error|gagal|failed)/i.test(trimmed)) {
    return withMessage({ ok: false, message: `Server: ${plainMessage}` });
  }
  return withMessage({ ok: true, serverMessage: plainMessage });
}

/** Pesan server untuk respons gagal (4xx/5xx) — tanpa isi script/CSS. */
function describeServerFailure(body: string, statusText: string): string {
  return (
    extractServerErrorMessage(body) ||
    cleanServerMessage(htmlToVisibleText(body), 200) ||
    statusText ||
    'tanpa keterangan'
  );
}

async function processAndUploadSingleUrl(
  metadata: BatchItem,
  idVisitStr: string,
): Promise<{
  success: boolean;
  unverified?: boolean;
  result?: string;
  error?: string;
  moved?: boolean;
  info?: string;
}> {
  try {
    const uploadName = rewriteUploadFilename(metadata, metadata.keterangan);
    updateStatus(`Download: ${escHtml(metadata.filename)}...`);
    // Semua dokumen dikonversi ke PDF (permintaan user). Konversi internal
    // (bukan pdf.js halaman yang rapuh — dulu error 'Invalid PDF structure'
    // dan fallback-nya meng-upload placeholder teks sebagai dokumen palsu).
    let file: File;
    let sourceFile: File | null = null;
    if (metadata.file) {
      // Upload langsung dari file lokal (tanpa fetch URL).
      // Pakai nama hasil rewrite (sama seperti cabang URL) agar verifikasi &
      // penyimpanan server memakai nama yang sama; nama asli bisa memuat
      // spasi/karakter aneh dan dua file kembar menimpa satu sama lain.
      file = new File([metadata.file], uploadName, { type: metadata.file.type });
      sourceFile = metadata.file;
      updateStatus(`Konversi ke PDF: ${escHtml(metadata.filename)}...`);
    } else {
      file = await fetchFileFromUrl(metadata.url, uploadName);
      sourceFile = new File([file], metadata.filename, { type: file.type });
      updateStatus(`Konversi ke PDF: ${escHtml(metadata.filename)}...`);
    }
    file = await convertFileToPdf(file);

    // ID_PASIEN di Oracle bertipe NUMBER — norm kosong/"-" membuat insert gagal
    // (ORA-01722) sementara server tetap membalas 200. Tolak lebih awal.
    const norm = resolveNorm(metadata);
    if (!norm) {
      return {
        success: false,
        error: 'NORM pasien tidak terbaca dari halaman — upload dibatalkan (bukan sukses)',
      };
    }
    metadata.norm = norm;

    // Dokumen sudah ada (nama/isi sama) → jangan tambah baris duplikat:
    // pindahkan dokumen lama ke kunjungan yang sedang dibuka (mekanisme
    // edit native MORBIS).
    {
      const candidates = sourceFile ? [file, sourceFile] : [file];
      const dup = await findExistingDuplicate(idVisitStr, candidates);
      if (dup && !dup.verified) {
        // Nama sama tapi isi tidak bisa dibuktikan: jangan pindah (bisa salah
        // dokumen) dan jangan upload (bisa menumpuk) — beri tahu operator.
        return {
          success: false,
          unverified: true,
          error:
            `Nama dokumen sama (${dup.doc.namaFile}) tapi isinya tidak bisa diverifikasi ` +
            '— tidak dipindah & tidak di-upload. Cek manual halaman dokumen pasien.',
        };
      }
      if (dup) {
        updateStatus(`Dokumen sudah ada (${dup.doc.namaFile}) — pindahkan kunjungan...`);
        const moved = await moveDocumentToVisit(norm, dup.doc.idDokumen, idVisitStr);
        if (moved.ok) {
          return {
            success: true,
            moved: true,
            info: `Sudah ada: ${dup.doc.namaFile} → ${moved.message} (tidak di-upload ulang)`,
          };
        }
        return {
          success: false,
          error: `Dokumen sudah ada (${dup.doc.namaFile}) tapi gagal dipindah: ${moved.message}`,
        };
      }
    }

    const formData = new FormData();
    formData.append('id_visit', idVisitStr);
    formData.append('norm', norm);
    formData.append('tgl_file', metadata.tanggal);
    formData.append('jenis_dokumen', metadata.jenis_dokumen || 'Lain-lain');
    formData.append('dok', file);
    // Keterangan: timestamp only (YYYY-MM-DD HH:mm:ss)
    const keterangan = generateTimestampKeterangan();
    formData.append('keterangan', keterangan);

    // Snapshot daftar dokumen SEBELUM upload → dasar verifikasi "benar tersimpan".
    const rowsBefore = await getDocRowsSnapshot(idVisitStr);

    updateStatus(`Upload: ${escHtml(file.name)} (${(file.size / 1024).toFixed(0)} KB)...`);

    const uploadResponse = await fetchWithRetry(
      BATCH_UPLOAD_URL_CONFIG.uploadEndpoint,
      {
        method: 'POST',
        body: formData,
        credentials: 'same-origin',
        signal: _getBatchAbortSignal(),
      },
      2,
    );

    if (!uploadResponse.ok && uploadResponse.redirected) {
      // Deteksi redirect ke halaman login (sesi kadaluarsa)
      throw new Error('Sesi login kadaluarsa — login ulang di tab ini lalu coba lagi');
    }

    const result = await uploadResponse.text().catch(() => '');
    const responseType = uploadResponse.headers.get('content-type') || '';

    // Nilai pesan respons. Isi <script> (New Relic) tidak boleh ikut jadi "pesan
    // error" — aturan lengkap ada di shared/morbisResponse.ts.
    const verdict: UploadResponseVerdict = uploadResponse.ok
      ? evaluateUploadResponse(result, responseType)
      : {
          ok: false,
          message: `Server ${uploadResponse.status}: ${describeServerFailure(result, uploadResponse.statusText)}`,
        };

    // Sukses HARUS dibuktikan, tidak boleh diasumsikan: MORBIS membalas 200
    // dengan halaman "Error - Aplikasi" walau insert dokumen gagal (gejala lama:
    // status ✅ tapi dokumen tidak pernah muncul di daftar). Buktinya = dokumen
    // muncul sebagai baris baru di daftar dokumen pasien.
    const verification = _getBatchAbortSignal().aborted
      ? { status: 'unknown' as SaveVerification, detail: 'batch dibatalkan' }
      : await verifyDocumentUpload(idVisitStr, file.name, [keterangan], rowsBefore);

    if (verification.status === 'saved') {
      // Baris baru ada di server → snapshot dedupe item berikutnya harus segar.
      resetDedupeCache();
      if (!verdict.ok) {
        console.warn(
          '[Batch Upload] Respons server terlihat gagal, tapi dokumen ADA di daftar dokumen — dianggap sukses.',
          verdict.message,
        );
      }
      return { success: true, result };
    }

    const serverSaid = verdict.serverMessage || verdict.message || summarizeMorbisResponse(result);
    const httpInfo = `${uploadResponse.status} ${responseType || 'tanpa content-type'}`;

    if (verification.status === 'mismatch') {
      console.warn(
        '[Batch Upload] Ada baris baru di daftar tapi nama tidak cocok:',
        file.name,
        '|',
        serverSaid,
        '|',
        verification.detail,
      );
      return {
        success: false,
        unverified: true,
        error: `Server: ${serverSaid} — tapi baris baru di daftar tidak memuat nama upload kita (${verification.detail}). Cek manual.`,
      };
    }

    if (verification.status === 'missing') {
      console.warn(
        '[Batch Upload] Dokumen TIDAK tersimpan:',
        file.name,
        '|',
        serverSaid,
        '|',
        verification.detail,
        `| ${httpInfo}`,
      );
      return {
        success: false,
        error: `Dokumen tidak tersimpan — ${verification.detail}. Server: ${serverSaid}. Respons ${httpInfo}.`,
      };
    }

    // verification.status === 'unknown' → tidak bisa dibuktikan sukses maupun gagal.
    if (!verdict.ok) return { success: false, error: verdict.message || 'Server menolak upload' };
    if (verdict.rejectedMarker) {
      console.debug(
        '[Batch Upload] Respons HTML berisi marker error tanpa pesan terbaca — terkirim, tapi belum terverifikasi.',
        summarizeMorbisResponse(result),
      );
    }
    return {
      success: false,
      unverified: true,
      error: `Terkirim (server: ${serverSaid || 'tanpa pesan'}), tapi belum bisa dipastikan tersimpan — ${verification.detail}.`,
    };
  } catch (error) {
    const msg = (error as Error).message;
    // Batch cancellation must propagate to the caller so the outer loop can
    // stop the batch — do not map it to a generic per-item failure.
    if (msg === 'Batch cancelled') throw error;
    // ponytail: friendly error for common failure modes
    let friendly = msg;
    if (msg.includes('Failed to fetch') || msg.includes('NetworkError')) {
      friendly = 'Network error — cek koneksi atau CORS';
    } else if (msg.includes('timeout') || msg.includes('AbortError')) {
      friendly = 'Timeout — server tidak merespon dalam 30 detik';
    } else if (/abort/i.test(msg)) {
      friendly =
        'Permintaan dihentikan sebelum server menjawab (timeout halaman/cancel) — coba lagi';
    } else if (msg.includes('0 bytes')) {
      friendly = 'File kosong dari server';
    }
    return { success: false, error: friendly };
  }
}

async function runBatchQueue(): Promise<void> {
  if (isProcessing) return;

  // New batch run — reset the shared cancellation signal so a batch started
  // after a cancel does not begin already-aborted.
  resetBatchAbort();
  resetDocRowsCache();
  resetDedupeCache();

  isProcessing = true;
  const runSeq = ++batchRunSeq;
  toggleUIProcessingState(true);

  const startBtn = document.getElementById('ext-start-upload-btn') as HTMLButtonElement | null;
  if (startBtn) startBtn.textContent = 'Memproses...';

  const urlParams = new URLSearchParams(window.location.search);
  const idVisitStr = urlParams.get('id_visit') || '';

  if (!idVisitStr) {
    void confirmLegacy({
      title: 'ID Visit tidak ditemukan',
      message: 'Pastikan buka dari halaman detail pasien.',
      variant: 'warning',
      okLabel: 'OK',
      hideCancel: true,
    });
    toggleUIProcessingState(false);
    isProcessing = false;
    if (startBtn) startBtn.textContent = 'Mulai Upload';
    return;
  }

  let successCount = 0;
  let errorCount = 0;
  let unverifiedCount = 0;
  let cancelled = false;
  const itemsToUpload = batchQueue.filter(isUploadCandidate);
  const total = itemsToUpload.length;

  if (total === 0) {
    void confirmLegacy({
      title: 'Tidak ada dokumen dipilih',
      message: 'Tidak ada dokumen yang dipilih untuk diupload.',
      variant: 'warning',
      okLabel: 'OK',
      hideCancel: true,
    });
    toggleUIProcessingState(false);
    isProcessing = false;
    updateStatus('');
    if (startBtn) startBtn.textContent = 'Mulai Upload';
    return;
  }

  for (let i = 0; i < total; i++) {
    // FIX: Check for batch cancellation at start of each iteration
    if (_getBatchAbortSignal().aborted) {
      cancelled = true;
      updateStatus('Batch dibatalkan oleh user');
      break;
    }

    // FIX: Re-validate id_visit on each iteration (SPA navigation might change it)
    const currentIdVisit = new URLSearchParams(window.location.search).get('id_visit') || '';
    if (!currentIdVisit) {
      updateStatus('ID Visit hilang dari URL — batch dihentikan');
      break;
    }
    if (currentIdVisit !== idVisitStr) {
      console.warn('[Batch Upload] ID Visit berubah mid-batch:', idVisitStr, '->', currentIdVisit);
      // Update for remaining items
    }

    const metadata = itemsToUpload[i];

    updateStatus(`[${i + 1}/${total}] ${escHtml(metadata.filename)}...`);

    try {
      const currentIdVisit =
        new URLSearchParams(window.location.search).get('id_visit') || idVisitStr;
      const result = await processAndUploadSingleUrl(metadata, currentIdVisit);
      if (result.success) {
        metadata.status = 'success';
        metadata.info = result.moved ? result.info : undefined;
        successCount++;
      } else if (result.unverified) {
        // Terkirim, tapi tidak bisa dibuktikan tersimpan (daftar dokumen tidak
        // terbaca). Jangan lapor sukses, tapi juga jangan tuduh gagal.
        metadata.status = 'warning';
        metadata.error = result.error;
        unverifiedCount++;
      } else {
        metadata.status = 'error';
        metadata.error = result.error;
        errorCount++;
      }
    } catch (error) {
      // Handle batch cancellation gracefully. LIVE branch: cancelBatchUpload()
      // aborts the shared controller and processAndUploadSingleUrl rethrows
      // 'Batch cancelled', so reaching here stops the whole batch.
      if (error instanceof Error && error.message === 'Batch cancelled') {
        cancelled = true;
        updateStatus('Batch dibatalkan');
        break;
      }
      metadata.status = 'error';
      metadata.error = (error as Error).message;
      errorCount++;
    }

    const progress = ((i + 1) / total) * 100;
    updateProgress(progress);
    updatePreview(batchQueue);
  }

  // Final status with summary
  const summaryParts = cancelled
    ? ['Batch dibatalkan:', `${successCount} sukses`]
    : [`Selesai ${total} dokumen:`, `${successCount} sukses`];
  if (unverifiedCount > 0) summaryParts.push(`${unverifiedCount} belum terverifikasi`);
  if (errorCount > 0) summaryParts.push(`${errorCount} gagal`);
  updateStatus(summaryParts.join(' '));

  if (errorCount > 0) {
    console.warn(
      '[Batch Upload] Failed:',
      batchQueue
        .filter((item) => item.status === 'error')
        .map((item) => `${item.filename}: ${item.error}`),
    );
  }
  if (unverifiedCount > 0) {
    console.warn(
      '[Batch Upload] Belum terverifikasi (dokumen tidak terlihat di daftar):',
      batchQueue
        .filter((item) => item.status === 'warning')
        .map((item) => `${item.filename}: ${item.error}`),
    );
  }

  // Replace buttons: Reload + Retry Failed (if any)
  const buttonsContainer = document.querySelector(
    '#' + BATCH_UPLOAD_URL_CONFIG.modalId + ' .ext-modal-buttons',
  );
  // Item "belum terverifikasi" ikut bisa diulang — statusnya belum jelas.
  const retryableCount = errorCount + unverifiedCount;
  if (buttonsContainer) {
    const reloadBtn = `<button class="ext-btn ext-btn-purple" id="ext-reload-btn"><span style="display:inline-flex;align-items:center;gap:7px;">${Icons.refresh} Reload Halaman</span></button>`;
    const retryBtn =
      retryableCount > 0
        ? `<button class="ext-btn ext-btn-secondary" id="ext-retry-failed-btn" style="border-color:#fbbf24;color:#92400e;">${unverifiedCount > 0 ? 'Ulangi Gagal/Belum Pasti' : 'Ulangi yang Gagal'}</button>`
        : '';
    buttonsContainer.innerHTML = `<div style="display:flex;gap:8px;justify-content:flex-end;">${retryBtn}${reloadBtn}</div>`;
    document
      .getElementById('ext-reload-btn')
      ?.addEventListener('click', () => window.location.reload());
    if (retryableCount > 0) {
      document.getElementById('ext-retry-failed-btn')?.addEventListener('click', () => {
        // Reset failed/unverified items to pending, re-run
        batchQueue.forEach((item) => {
          if (item.status === 'error' || item.status === 'warning') {
            item.status = 'pending';
            item.error = undefined;
            item.info = undefined;
          }
        });
        updatePreview(batchQueue);
        void runBatchQueue();
      });
    }
  }

  if (runSeq === batchRunSeq) {
    isProcessing = false;
    toggleUIProcessingState(false);
  }
}

async function testSingleUpload(): Promise<void> {
  if (batchQueue.length === 0) {
    void confirmLegacy({
      title: 'Tidak ada dokumen',
      message: 'Tidak ada dokumen untuk ditest.',
      variant: 'warning',
      okLabel: 'OK',
      hideCancel: true,
    });
    return;
  }
  if (isProcessing) return;
  isProcessing = true;
  resetBatchAbort();
  resetDocRowsCache();
  resetDedupeCache();
  toggleUIProcessingState(true);

  const firstItem = batchQueue[0];
  updateStatus('Testing single upload...');

  const urlParams = new URLSearchParams(window.location.search);
  const idVisitStr = urlParams.get('id_visit') || '';

  try {
    const result = await processAndUploadSingleUrl(firstItem, idVisitStr);
    if (result.success) {
      firstItem.status = 'success';
      firstItem.info = result.moved ? result.info : undefined;
      updateStatus(
        result.moved
          ? 'Test sukses: dokumen sudah ada → kunjungan dipindah.'
          : 'Test sukses! Detail di console.',
      );
    } else if (result.unverified) {
      firstItem.status = 'warning';
      firstItem.error = result.error;
      updateStatus('Terkirim, tapi belum terverifikasi (lihat console).');
    } else {
      firstItem.status = 'error';
      firstItem.error = result.error;
      updateStatus('Test gagal! Detail di console.');
    }
  } catch (error) {
    firstItem.status = 'error';
    firstItem.error = (error as Error).message;
    updateStatus('Test error! Detail di console.');
  }

  updatePreview(batchQueue);
  toggleUIProcessingState(false);
  isProcessing = false;
}

function startBatchUpload(): void {
  if (batchQueue.length === 0) {
    void confirmLegacy({
      title: 'Tidak ada dokumen',
      message: 'Tidak ada dokumen untuk diproses.',
      variant: 'warning',
      okLabel: 'OK',
      hideCancel: true,
    });
    return;
  }
  const selectedCount = batchQueue.filter((i) => i.selected !== false).length;
  if (selectedCount === 0) {
    void confirmLegacy({
      title: 'Tidak ada dokumen dipilih',
      message: 'Centang dokumen yang ingin diupload.',
      variant: 'warning',
      okLabel: 'OK',
      hideCancel: true,
    });
    return;
  }
  void (async () => {
    const yes = await confirmLegacy({
      title: `Upload ${selectedCount} dokumen?`,
      message: 'Proses ini tidak dapat dibatalkan.',
      variant: 'warning',
      okLabel: 'Ya, Upload',
    });
    if (yes) runBatchQueue();
  })();
}

function hasIdVisitParam(): boolean {
  return !!new URLSearchParams(window.location.search).get('id_visit');
}

// --- Sidepanel specific wrappers ---

async function crawlDokumenPasienToSidepanel(): Promise<void> {
  const urlParams = new URLSearchParams(window.location.search);
  const idVisit = urlParams.get('id_visit');
  if (!idVisit) {
    chrome.runtime
      .sendMessage({
        type: 'TAB_ACTION_RESULT',
        action: 'BATCH_UPLOAD_ERROR',
        data: { error: 'Parameter id_visit tidak ditemukan di URL.' },
      })
      .catch(console.error);
    return;
  }

  try {
    resetBatchAbort();
    const targetUrl = `${window.location.origin}/admisi/pelaksanaan_pelayanan/dokumen-pasien?id_visit=${idVisit}&page=85&id_kunjungan=`;
    const response = await fetch(targetUrl);

    if (!response.ok) throw new Error('Gagal memuat halaman dokumen pasien');
    const html = await response.text();
    const doc = new DOMParser().parseFromString(html, 'text/html');

    const rows = doc.querySelectorAll('table.data-list.tabel tr');
    const urls: Array<{
      url: string;
      filenameTabel: string;
      tglFile: string;
      tglUpload: string;
      keteranganTabel: string;
    }> = [];

    for (let i = 1; i < rows.length; i++) {
      const tr = rows[i] as HTMLTableRowElement;
      const linkEl = tr.querySelector('td:nth-child(2) a');
      if (!linkEl) continue;

      const urlPath = linkEl.getAttribute('href');
      if (!urlPath?.includes('/assets/dokumen-pasien/')) continue;

      const fullUrl = urlPath.startsWith('http') ? urlPath : `${window.location.origin}${urlPath}`;
      const filenameTabel = tr.cells[1]?.textContent?.trim() || '';
      const keteranganTd = tr.cells[2]?.textContent?.trim() || '';
      const tglFile = tr.cells[3]?.textContent?.trim() || '';
      const tglUpload = tr.cells[4]?.textContent?.trim() || '';

      urls.push({ url: fullUrl, filenameTabel, tglFile, tglUpload, keteranganTabel: keteranganTd });
    }

    if (urls.length === 0) {
      chrome.runtime
        .sendMessage({
          type: 'TAB_ACTION_RESULT',
          action: 'BATCH_UPLOAD_CRAWL_RESULT',
          data: { items: [] },
        })
        .catch(console.error);
      return;
    }

    batchQueue = urls.map((item) => {
      const metadata = parseMetadataFromUrl(item.url);
      metadata.tglFileTabel = item.tglFile;
      metadata.tglUploadTabel = item.tglUpload;
      metadata.filename = item.filenameTabel || metadata.filename;
      metadata.keterangan = item.keteranganTabel || metadata.filename || '-';
      metadata.selected = false;
      return metadata;
    });

    chrome.runtime
      .sendMessage({
        type: 'TAB_ACTION_RESULT',
        action: 'BATCH_UPLOAD_CRAWL_RESULT',
        data: { items: batchQueue },
      })
      .catch(console.error);
  } catch (err) {
    chrome.runtime
      .sendMessage({
        type: 'TAB_ACTION_RESULT',
        action: 'BATCH_UPLOAD_ERROR',
        data: { error: (err as Error).message },
      })
      .catch(console.error);
  }
}

async function runBatchQueueToSidepanel(): Promise<void> {
  // New batch run — reset the shared cancellation signal (mirrors runBatchQueue)
  // so a sidepanel batch never inherits a stale aborted controller.
  resetBatchAbort();
  resetDocRowsCache();
  try {
    const urlParams = new URLSearchParams(window.location.search);
    const idVisitStr = urlParams.get('id_visit') || '';

    if (!idVisitStr) {
      chrome.runtime
        .sendMessage({
          type: 'TAB_ACTION_RESULT',
          action: 'BATCH_UPLOAD_ERROR',
          data: { error: 'ID Visit tidak ditemukan di URL' },
        })
        .catch(console.error);
      return;
    }

    let successCount = 0;
    let errorCount = 0;
    let unverifiedCount = 0;
    const itemsToUpload = batchQueue.filter(isUploadCandidate);
    const total = itemsToUpload.length;

    if (total === 0) {
      chrome.runtime
        .sendMessage({
          type: 'TAB_ACTION_RESULT',
          action: 'BATCH_UPLOAD_ERROR',
          data: { error: 'Tidak ada dokumen yang dipilih.' },
        })
        .catch(console.error);
      return;
    }

    for (let i = 0; i < total; i++) {
      const metadata = itemsToUpload[i];
      metadata.status = 'uploading';

      sendProgress(i, total, successCount, errorCount, unverifiedCount, batchQueue);

      try {
        const result = await processAndUploadSingleUrl(metadata, idVisitStr);
        if (result.success) {
          metadata.status = 'success';
          successCount++;
        } else if (result.unverified) {
          metadata.status = 'warning';
          metadata.error = result.error;
          unverifiedCount++;
        } else {
          metadata.status = 'error';
          metadata.error = result.error;
          errorCount++;
        }
      } catch (error) {
        metadata.status = 'error';
        metadata.error = (error as Error).message;
        errorCount++;
      }

      sendProgress(i + 1, total, successCount, errorCount, unverifiedCount, batchQueue);
    }
  } catch (err) {
    chrome.runtime
      .sendMessage({
        type: 'TAB_ACTION_RESULT',
        action: 'BATCH_UPLOAD_ERROR',
        data: { error: (err as Error).message },
      })
      .catch(console.error);
  }
}

function sendProgress(
  current: number,
  total: number,
  success: number,
  fail: number,
  unverified: number,
  items: BatchItem[],
): void {
  const parts = [`Sukses: ${success}`];
  if (unverified > 0) parts.push(`Belum pasti: ${unverified}`);
  parts.push(`Gagal: ${fail}`);
  chrome.runtime
    .sendMessage({
      type: 'TAB_ACTION_RESULT',
      action: 'BATCH_UPLOAD_PROGRESS',
      data: {
        percent: (current / total) * 100,
        status: `Diproses: ${current}/${total} - ${parts.join(', ')}`,
        items,
        finished: current >= total,
      },
    })
    .catch(console.error);
}

async function testSingleUploadToSidepanel(): Promise<void> {
  if (batchQueue.length === 0) return;
  resetBatchAbort();
  const firstItem = batchQueue[0];
  const urlParams = new URLSearchParams(window.location.search);
  const idVisitStr = urlParams.get('id_visit') || '';

  firstItem.status = 'uploading';
  chrome.runtime
    .sendMessage({
      type: 'TAB_ACTION_RESULT',
      action: 'BATCH_UPLOAD_PROGRESS',
      data: {
        percent: 50,
        status: `Testing single upload: ${firstItem.filename}...`,
        items: batchQueue,
        finished: false,
      },
    })
    .catch(console.error);

  try {
    const result = await processAndUploadSingleUrl(firstItem, idVisitStr);
    if (result.success) {
      firstItem.status = 'success';
    } else if (result.unverified) {
      firstItem.status = 'warning';
      firstItem.error = result.error;
    } else {
      firstItem.status = 'error';
      firstItem.error = result.error;
    }
  } catch (error) {
    firstItem.status = 'error';
    firstItem.error = (error as Error).message;
  }

  chrome.runtime
    .sendMessage({
      type: 'TAB_ACTION_RESULT',
      action: 'BATCH_UPLOAD_PROGRESS',
      data: {
        percent: 100,
        status:
          firstItem.status === 'success'
            ? 'Test upload sukses!'
            : firstItem.status === 'warning'
              ? 'Terkirim, belum terverifikasi — cek daftar dokumen!'
              : 'Test upload gagal!',
        items: batchQueue,
        finished: true,
      },
    })
    .catch(console.error);
}

function injectBatchUploadCSS(): void {
  if (document.getElementById('ext-batch-url-style')) return;
  const style = document.createElement('style');
  style.id = 'ext-batch-url-style';
  style.textContent = `
    #${BATCH_UPLOAD_URL_CONFIG.textareaId} {
      width:100%;height:150px;padding:12px;border:1px solid #e2e8f0;
      border-radius:10px;font-size:12px;resize:vertical;
      background:#f8fafc;color:#1e293b;
      transition:border-color .15s ease;box-sizing:border-box;
    }
    #${BATCH_UPLOAD_URL_CONFIG.textareaId}:focus {
      border-color:#94a3b8;box-shadow:0 0 0 3px rgba(148,163,184,.1);
      background:#fff;outline:none;
    }
    #${BATCH_UPLOAD_URL_CONFIG.previewId} {
      margin-top:15px;max-height:none;overflow-y:visible;
      border:1px solid #f1f5f9;border-radius:10px;padding:12px;
    }
    #${BATCH_UPLOAD_URL_CONFIG.progressId} .progress-fill {
      height:100%;background:#2563eb;border-radius:3px;
      width:0%;transition:width .3s cubic-bezier(.16,1,.3,1);
    }
    .ext-input-label{display:block;margin-bottom:6px;font-weight:600;font-size:13px;color:#334155}
    .ext-mode-radio.ext-tabs{display:flex;gap:4px;flex-wrap:wrap;align-items:flex-end;margin:0 0 16px;padding:0;border-bottom:2px solid #e2e8f0}
    .ext-tab{position:relative;display:flex;flex-direction:column;gap:1px;padding:9px 16px;margin-bottom:-2px;border:1px solid transparent;border-bottom:2px solid transparent;border-radius:8px 8px 0 0;background:transparent;cursor:pointer;color:#64748b;font-weight:600;line-height:1.2;transition:background .15s,color .15s,border-color .15s;user-select:none}
    .ext-tab:hover{color:#1e293b;background:#f1f5f9}
    .ext-tab:has(input:checked){color:#1d4ed8;background:#fff;border-color:#e2e8f0 #e2e8f0 #2563eb}
    .ext-tab input[type="radio"]{position:absolute;opacity:0;width:1px;height:1px;margin:0;pointer-events:none}
    .ext-tab:has(input:focus-visible){outline:2px solid #93c5fd;outline-offset:2px}
    .ext-tab-title{font-size:13px}
    .ext-tab-sub{font-size:11px;font-weight:400;color:#94a3b8}
    .ext-tab:has(input:checked) .ext-tab-sub{color:#3b82f6}
    .ext-upload-search-wrap{display:none;margin-bottom:10px}
    .ext-keterangan-input{
      width:100%;padding:6px 10px;font-size:11px;border:1px solid #e2e8f0;border-radius:6px;
      outline:none;color:#475569;background:#f8fafc;box-sizing:border-box;margin-top:5px;
    }
    .ext-keterangan-input:focus{border-color:#94a3b8;background:#fff}
    .ext-keterangan-input::placeholder{color:#94a3b8}
    .ext-inline-preview-spinner{
      width:40px;height:40px;border:4px solid rgba(255,255,255,.15);
      border-top:4px solid #fff;border-radius:50%;animation:ext-spin .8s linear infinite
    }
    @keyframes ext-spin{0%{transform:rotate(0deg)}100%{transform:rotate(360deg)}}
  `;
  document.head.appendChild(style);
  injectSharedCSS();
}

function initBatchUploadUrlFeature(): void {
  if (
    !g.currentConfig?.features?.batchUpload?.enabled ||
    !g.ExtensionCore.isFeatureAllowed('batchUpload')
  )
    return;
  if (!hasIdVisitParam()) return;

  injectBatchUploadCSS();

  // Report page context on load
  chrome.runtime
    .sendMessage({
      type: 'PAGE_CONTEXT',
      feature: 'mKlaimDetail',
      data: {
        idVisit: new URLSearchParams(window.location.search).get('id_visit'),
        tanggalMasuk: getTanggalMasukFromPage(),
      },
    })
    .catch(console.error);

  // Set up tab action receiver (guard: only once)
  if ((window as unknown as { __extBatchUploadRegistered?: boolean }).__extBatchUploadRegistered)
    return;
  (window as unknown as { __extBatchUploadRegistered?: boolean }).__extBatchUploadRegistered = true;
  // PAGE_CONTEXT_REQUEST didaftarkan sekali, tidak di dalam Analyze (yang bisa
  // diklik berulang → listener menumpuk & duplikat sendResponse).
  if (!(window as any).__extPageContextRegistered) {
    (window as any).__extPageContextRegistered = true;
    chrome.runtime.onMessage.addListener((msg: { type?: string }, _sender, sendResponse) => {
      if (msg?.type !== 'PAGE_CONTEXT_REQUEST') return;
      sendResponse({
        feature: 'mKlaimDetail',
        data: { idVisit: new URLSearchParams(window.location.search).get('id_visit') },
      });
    });
  }
  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message.type === 'TAB_ACTION') {
      const { action, payload } = message;
      if (action === 'BATCH_UPLOAD_ANALYZE') {
        const urls = extractUrls(payload.inputText);
        batchQueue = urls.map((url) => parseMetadataFromUrl(url));
        chrome.runtime
          .sendMessage({
            type: 'TAB_ACTION_RESULT',
            action: 'BATCH_UPLOAD_ANALYZE_RESULT',
            data: { items: batchQueue },
          })
          .catch(console.error);
      } else if (action === 'BATCH_UPLOAD_CRAWL') {
        crawlDokumenPasienToSidepanel();
      } else if (action === 'BATCH_UPLOAD_UPDATE_ITEMS') {
        batchQueue = payload.items;
      } else if (action === 'BATCH_UPLOAD_PREVIEW') {
        showInlinePreviewSafe(payload.url, payload.filename).catch(() => {
          window.open(payload.url, '_blank');
        });
      } else if (action === 'BATCH_UPLOAD_START') {
        runBatchQueueToSidepanel();
      } else if (action === 'BATCH_UPLOAD_TEST_SINGLE') {
        testSingleUploadToSidepanel();
      }
      sendResponse({ success: true });
    } else if (message.type === 'BATCH_UPLOAD_ACTION') {
      // Handle specific BATCH_UPLOAD_ACTION if needed, or alias to TAB_ACTION
      // Based on current implementation, TAB_ACTION covers it.
      // Leaving it here as a placeholder or to handle explicitly if design evolves.
      sendResponse({ success: true });
      return true;
    }
    return undefined;
  });
}

(window as unknown as { batchUploadShowModal?: () => void }).batchUploadShowModal =
  showBatchUploadModal;

if (typeof g.featureModules !== 'undefined' && g.featureModules !== null) {
  (g.featureModules as Record<string, unknown>).batchUpload = {
    id: 'batchUpload',
    name: 'Upload Dokumen Ulang',
    description: 'Upload Dokumen Ulang via paste URL dengan metadata extraction otomatis',
    match: { regex: /^\/v2\/m-klaim\/detail-v2-refaktor\/?$/ },
    run: initBatchUploadUrlFeature,
  };
} else {
  console.warn('[Batch Upload] featureModules not defined, module registration skipped');
}
