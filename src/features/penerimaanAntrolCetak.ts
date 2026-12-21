/**
 * penerimaanAntrolCetak — tombol "No. Antrian" di halaman /inventory/resep/penerimaan
 * diubah: klik → (1) antrikan resep (POST antrol update_v2 taskid=6), (2) kirim
 * ENQUEUE ke App Antrian (Reports SIMRS — source of truth nomor/status), (3) cetak
 * kartu antrian dengan NOMOR DARI APP (T-XX/R-XX — app assign per jenis), (4)
 * perbarui kolom "No Antrian" tabel dengan nomor app.
 *
 * Model B (keputusan 2026-08-19): nomor publik = T-XX (non-racikan) / R-XX
 * (racikan), DIASSIGN OLEH APP saat ENQUEUE. Extension TIDAK mengirim
 * queue_number (app yang menentukan dari field jenis); nomor hasil diambil dari
 * response pushQueueEvent dan dipakai utk cetak kartu + kolom tabel.
 *
 * Alur lapangan: pasien datang → petugas klik "No. Antrian" → resep masuk antrian
 * + kartu kertas langsung tercetak (dengan nomor app) → petugas siapkan resep →
 * Simpan → panggil (nomor yang sama ada di app, bukan native).
 *
 * Jalan di world MAIN (fetch ke MORBIS butuh sesi + fetch ke app via CORS).
 *
 * ponytail: resolve ID antrian via check_antrian (ID_PASIEN + WAKTU_PENGAJUAN);
 * jika MORBIS mengubah format endpoint antrol/check_antrian, fitur ini perlu update.
 */
import { printKartuAntrian } from './shared/printKartu';
import { pushQueueEvent, queueEventId } from './shared/farmasiQueueSync';

const ANTRL_URL = '/v2/antrol/search';
const ANTRL_SUB = 'sub=update_v2';
const LIST_URL = '/public/antrian-farmasi-v2/list-antrian-v2';

// Guard anti double-inject (SPA/navigasi parsial MORBIS bisa inject 2x).

if ((window as unknown as { __extPenerimaanAntrol?: boolean }).__extPenerimaanAntrol) {
  throw new Error('skip double inject penerimaanAntrolCetak');
}
(window as unknown as { __extPenerimaanAntrol?: boolean }).__extPenerimaanAntrol = true;

function log(...args: unknown[]): void {
  console.log('[MORBIS Ext] penerimaanAntrolCetak:', ...args);
}

/** Escape HTML special chars utk interpolasi aman ke innerHTML (server data). */
function esc(s: unknown): string {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** Fetch data resep → ID_VISIT, ID_PASIEN, WAKTU_PENGAJUAN (butuh sesi MORBIS). */
async function fetchDataResep(nomorResep: string): Promise<Record<string, unknown>> {
  const res = await fetch(
    `/inventory/resep/akses/penerimaan?type=ajax&opsi=data-resep-new&q=1&id=${encodeURIComponent(nomorResep)}`,
    { credentials: 'include', cache: 'no-store' },
  );
  if (!res.ok) throw new Error('data-resep-new HTTP ' + res.status);
  return (await res.json()) as Record<string, unknown>;
}

/** POST antrol — fungsi antrikan (resep masuk antrian MORBIS). */
async function registerAntrian(idVisit: string): Promise<boolean> {
  const res = await fetch(`${ANTRL_URL}?${ANTRL_SUB}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: `id=${encodeURIComponent(idVisit)}&taskid=6`,
    credentials: 'include',
  });
  return res.ok;
}

/** Baris check_antrian (POST) — sumber tabel antrian native (butuh sesi). */
async function fetchCheckAntrian(): Promise<Array<Record<string, unknown>>> {
  const res = await fetch(LIST_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
    body: 'type=check_antrian',
    cache: 'no-store',
    credentials: 'include',
  });
  if (!res.ok) throw new Error('check_antrian HTTP ' + res.status);
  const j = (await res.json()) as Array<Record<string, unknown>>;
  if (!Array.isArray(j)) throw new Error('bukan array');
  return j;
}

/** Cari baris antrian utk resep (ID_PASIEN + WAKTU_PENGAJUAN cocok). */
function findRow(
  rows: Array<Record<string, unknown>>,
  idPasien: string,
  waktuPengajuan: string,
): Record<string, unknown> | undefined {
  const w = String(waktuPengajuan ?? '');
  return rows.find((r) => {
    if (String(r.ID_PASIEN ?? '') !== String(idPasien)) return false;
    if (!w) return true; // tanpa waktu → cocok by ID_PASIEN saja
    return String(r.WAKTU ?? '').slice(0, 16) === w.slice(0, 16);
  });
}

/** Ambil teks Shift dari sel kolom "No Antrian" baris (mis. "Shift : ML"). */
function extractShift(cell: HTMLElement | null): string {
  if (!cell) return '';
  const m = (cell.textContent || '').match(/Shift\s*:\s*([A-Za-z0-9]+)/i);
  return m ? m[1] : '';
}

/** Ambil nomor native MORBIS (UT-xxx) dari sel kolom "No Antrian" baris.
 *  Model A: nomor ini = nomor publik — TIDAK disembunyikan lagi. */
function extractNativeNumber(cell: HTMLElement | null): string {
  if (!cell) return '';
  const m = (cell.textContent || '').match(/\b[A-Z]{2,3}-\d+\b/);
  return m ? m[0] : '';
}

/** Ambil nomor app (T-XX/R-XX, 1 huruf) dari sel — nomor hasil ENQUEUE extension
 *  sesi ini/sebelumnya. Sengaja TIDAK match nomor native UT-xxx (2-3 huruf):
 *  format itu masih alur klik pertama yang normal. */
function extractAppNumber(cell: HTMLElement | null): string {
  if (!cell) return '';
  const m = (cell.textContent || '').match(/\b[TR]-\d+\b/);
  return m ? m[0] : '';
}

// Model A (2026-08-19): nomor native UT-xxx = nomor publik, sel tabel TIDAK
// disanitasi (tampil apa adanya) — sanitizeAntrianCells/watchSanitize dihapus.

/** Ambil nama pasien dari baris tabel (kolom Nama Pasien) — fallback ketika
 *  data-resep-new tidak mengembalikan NAMA_PAS (kadang hilang). */
function extractNamaPasienFromRow(tr: HTMLTableRowElement | null): string {
  if (!tr) return '';
  const tds = tr.querySelectorAll('td');
  // Header penerimaan: No | No Resep | No Antrian | Nama Pasien | ...
  // sel[3] = nama pasien (lihat thead); aman dgn cari sel berisi teks panjang.
  let best = '';
  for (const td of Array.from(tds).slice(3, 5)) {
    const t = (td.textContent || '').trim();
    if (t.length > best.length && !/^[0-9\s.:-]+$/.test(t)) best = t;
  }
  return best;
}

/** Nama pasien lengkap (huruf besar) dari API atau baris tabel. */
function resolveNamaPasien(data: Record<string, unknown>, tr: HTMLTableRowElement | null): string {
  const fromApi = String(data.NAMA_PAS ?? data.NAMA_PASIEN ?? '').trim();
  return (fromApi || extractNamaPasienFromRow(tr)).toUpperCase();
}

/** Lock per resep: klik ganda cepat tidak boleh POST/ENQUEUE dua kali. */
const antrianInFlight = new Set<string>();

/** Handler baru utk tombol no_antrian(idResep). */
async function handleNoAntrian(idResep: string): Promise<void> {
  if (antrianInFlight.has(idResep)) return;
  antrianInFlight.add(idResep);
  // Dipilih catch utk pesan error: jalur cetak ulang vs alur antrikan.
  let jalurCetakUlang = false;
  try {
    // Deteksi sudah-terantri dari DOM SEBELUM validasi ID_VISIT melempar:
    // sel punya data-ext-code (di-set handler ini, sesi berjalan) ATAU teks sel
    // sudah nomor app T/R-xx. Nomor native UT-xxx tanpa data-ext-code BUKAN
    // kasus ini — tetap alur klik pertama.
    const tr = document.querySelector<HTMLTableRowElement>(`tr[id="${idResep}"]`);
    const cells = tr ? Array.from(tr.querySelectorAll('td')) : [];
    const antrianCell = cells[2]; // kolom No Antrian
    const codeAttr = antrianCell ? antrianCell.getAttribute('data-ext-code') || '' : '';
    const appNumberInCell = antrianCell ? extractAppNumber(antrianCell) : '';
    const sudahTerantri =
      !!antrianCell && (antrianCell.hasAttribute('data-ext-code') || !!appNumberInCell);
    jalurCetakUlang = sudahTerantri;

    const data = await fetchDataResep(idResep);
    const idVisit = String(data.ID_VISIT ?? '');
    if (!idVisit && !sudahTerantri) throw new Error('ID_VISIT kosong');
    log('antrikan idVisit=' + idVisit, 'resep', idResep);

    // Jalur cetak ulang: tidak POST antrol dan tidak ENQUEUE lagi. ID_VISIT
    // kosong tidak menggugurkan jalur ini — data cetak seadanya dari fetch.
    if (sudahTerantri) {
      const code = codeAttr || appNumberInCell;
      if (!code) {
        alert('[MORBIS Ext] Resep sudah diantrikan. Cetak ulang tidak tersedia.');
        return;
      }
      log('sudah terantri, cetak ulang kartu', code);
      const d = data || {};
      printKartuAntrian({
        nomorResep: idResep,
        nama: resolveNamaPasien(d, tr),
        jenis: '',
        unit: String(d.UNIT_TUJUAN_DEPO ?? ''),
        tanggal: String(d.WAKTU_PENGAJUAN ?? '').slice(0, 10),
        code,
      });
      return;
    }

    const okAntrol = await registerAntrian(idVisit);
    log('antrol', okAntrol ? 'OK' : 'gagal');

    const nomorFromDom = extractNativeNumber(antrianCell) || '';
    if (!nomorFromDom) {
      log('nomor native belum ada utk', idVisit);
      alert('[MORBIS Ext] Nomor antrian belum terbit. Coba lagi.');
      return;
    }
    log('nomor publik', nomorFromDom);

    // Parallel: resolve row (retry 3×200ms) + pushQueueEvent ENQUEUE.
    // pushQueueEvent pakai idVisit + nomorFromDom — event_id tetap unik
    // (Date.now() suffix) & backend pakai resolveEnqueue utk dedup.
    const nama = resolveNamaPasien(data, tr);
    const rowPromise = (async (): Promise<Record<string, unknown> | undefined> => {
      for (let i = 0; i < 3; i++) {
        try {
          const rows = await fetchCheckAntrian();
          const found =
            findRow(rows, String(data.ID_PASIEN ?? ''), String(data.WAKTU_PENGAJUAN ?? '')) ??
            rows.find((r) => String(r.ID ?? '') === idVisit);
          if (found) return found;
        } catch {
          /* coba lagi */
        }
        await new Promise((r) => setTimeout(r, 200));
      }
      return undefined;
    })();

    const syncPromise = pushQueueEvent({
      event_id: queueEventId('enq', idVisit, nomorFromDom) + '-' + Date.now().toString(36),
      event: 'ENQUEUE',
      resep_id: idResep,
      nama_pasien: nama,
      norm: String(data.ID_PASIEN ?? ''),
      shift: '',
      jenis: '',
      counter: '',
      payload: {
        idVisit,
        unit: String(data.UNIT_TUJUAN_DEPO ?? ''),
        waktu: String(data.WAKTU_PENGAJUAN ?? ''),
      },
    });

    const [row, sync] = await Promise.all([rowPromise, syncPromise]);

    if (!sync.ok) log('ENQUEUE app gagal (app tidak terjangkau?) — antrian tetap jalan di MORBIS');

    // Nomor publik = nomor hasil ASSIGN APP (T-XX/R-XX). Sumber resmi.
    const publicNumber = sync.queue_number || nomorFromDom;
    log('nomor publik', publicNumber);

    // Tampilkan nomor app di kolom (nomor publik + Shift + tombol asli).
    const shift =
      (row?.SHIFT as string | null) || (antrianCell ? extractShift(antrianCell) : '') || '';
    if (antrianCell && !antrianCell.hasAttribute('data-ext-code')) {
      const btnInCell = antrianCell.querySelector('button');
      const btnHtml = btnInCell ? btnInCell.outerHTML : '';
      antrianCell.innerHTML =
        `${esc(publicNumber)}<br>Shift : ${esc(shift || '-')}` + (btnHtml ? '<br>' + btnHtml : '');
      antrianCell.setAttribute('data-ext-code', publicNumber);
      antrianCell.setAttribute('data-ext-resep', idResep);
    }

    printKartuAntrian({
      nomorResep: idResep,
      nama,
      jenis: (row?.JENIS as string | null) ?? '',
      unit: String(row?.NAMA_UNIT ?? data.UNIT_TUJUAN_DEPO ?? ''),
      tanggal: String(data.WAKTU_PENGAJUAN ?? '').slice(0, 10),
      code: publicNumber,
    });
  } catch (e) {
    log('gagal', e);
    const msg = String((e as Error).message ?? e);
    alert(
      '[MORBIS Ext] ' +
        (jalurCetakUlang ? 'Gagal cetak ulang: ' : 'Gagal mengantrikan resep: ') +
        msg,
    );
  } finally {
    antrianInFlight.delete(idResep);
  }
}

/** Bungkus fungsi global no_antrian MORBIS — hanya sekali. */
function wrapNoAntrian(): void {
  const g = window as unknown as { no_antrian?: (id: string) => void };
  if (!g.no_antrian || (g.no_antrian as { __ext?: boolean } as { __ext?: boolean }).__ext) return;
  const orig = g.no_antrian;
  const wrapped = (id: string): void => {
    void handleNoAntrian(String(id));
  };
  (wrapped as { __ext?: boolean }).__ext = true;
  g.no_antrian = wrapped;
  void orig; // tombol native lama tidak dipakai lagi — perilaku diganti penuh
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', wrapNoAntrian, { once: true });
} else {
  wrapNoAntrian();
}
// MORBIS bisa render ulang tabel setelah AJAX; pastikan wrap tetap aktif.
window.setTimeout(wrapNoAntrian, 1000);
window.setTimeout(wrapNoAntrian, 3000);
