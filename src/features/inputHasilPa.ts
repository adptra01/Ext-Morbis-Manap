import '../ui/web/ext-btn';
import { whenFeatureEnabled } from './shared/featureGate.js';
import { injectGlobalTokens } from '../ui/web/tokens';

whenFeatureEnabled('labHistory', function () {
  /**
   * inputHasilPa.ts — Replikasi langsung tombol aksi lab di halaman
   * input-hasil-pa. Tidak fetch halaman daftar & tidak butuh bridge:
   * semua id dibaca dari DOM halaman ini, dan URL/fungsi asli dijalankan
   * persis (window.open / POST) seperti tombol di halaman asli.
   *
   * Fungsi asli (diverifikasi live di laboratorium-data page 5, id_visit=203241):
   *   cetak (class .cetak_hasil, attr nolab=id_lab)
   *       → window.open('/laboratorium/print/hasil-lab?id=..&nolab=..')
   *   cetakFormPermintaanLab(idHasilLab, idVisit)
   *       → window.open('/admisi/formulir-permintaan-labor/cetak?id=..&id_visit=..&jenis=cetak')
   *   editFormPermintaanLab(idHasilLab)   // tombol asli hanya 1 arg → id_visit=undefined
   *       → window.open('/admisi/formulir-permintaan-labor/form?id=..&id_visit=undefined&jenis=edit')
   *     (CATATAN: /laboratorium/formulir-permintaan-labor/* → 404; path asli /admisi/*.)
   *   edit_tanggal(lab, visit, tgl, tgl_periksa)
   *       → modal + POST /laboratorium/control/edit_tanggal
   *         data: lab, id_visit, date, action=edit
   *
   * Sumber id di halaman ini:
   *   id_lab      → query ?id_lab= atau input[name="id_lab"]
   *   id_visit    → input[name="id_visit"]
   *   idHasilLab  → PERMINTAAN id (arg #1 cetakFormPermintaanLab/editFormPermintaanLab).
   *     Tidak ada di DOM halaman ini → diambil live dari laboratorium-data?id_visit=..
   *     baris yang nolab == id_lab. Cadangan: input[name="hasil[1][id]"].
   */

  const $ = (sel: string): HTMLElement | null => document.querySelector(sel);
  const val = (sel: string): string => ($(sel) as HTMLInputElement | null)?.value?.trim() || '';

  /** Tanggal pengajuan asli (dari halaman daftar) untuk isi awal modal edit tanggal. */
  let tanggalPengajuan: string | null = null;

  function readIds(): { idLab: string; idVisit: string; idHasilLab: string } {
    return {
      idLab:
        new URLSearchParams(window.location.search).get('id_lab') || val('input[name="id_lab"]'),
      idVisit: val('input[name="id_visit"]'),
      idHasilLab: val('input[name="hasil[1][id]"]'),
    };
  }

  /** Cari data baris lab dari halaman daftar (id permintaan + tanggal pengajuan). */
  async function fetchPermintaanData(
    idLab: string,
    idVisit: string,
  ): Promise<{ id: string; tgl: string | null } | null> {
    try {
      const res = await fetch(
        `/admisi/pelaksanaan_pelayanan/laboratorium-data?id_visit=${idVisit}`,
        {
          credentials: 'same-origin',
        },
      );
      const html = await res.text();
      const rows = html.match(/<tr[^>]*>[\s\S]*?<\/tr>/gi) || [];
      const row = rows.find((r) => new RegExp(`nolab\\s*=\\s*['"]?${idLab}['"]?`, 'i').test(r));
      if (!row) return null;
      const id = row.match(/cetakFormPermintaanLab\(\s*(\d+)/)?.[1] || null;
      const tgl = row.match(/edit_tanggal\(\s*\d+\s*,\s*\d+\s*,\s*"([^"]+)"/)?.[1] || null;
      return id ? { id, tgl } : null;
    } catch {
      return null;
    }
  }

  function openUrl(path: string): void {
    window.open(path, '_blank');
  }

  /** Keep-case Dokter Luar + RS (PA): handler form memaksa camelcase
   *  ala ucwords(strtolower) ("dr. Suhair,Sp.OG(K)-Urogin" →
   *  "Dr. Suhair,sp.og(k)-urogin") pada POST control/pemeriksaan-pa.
   *  Model mangler diketahui persis sehingga tulisan user vs rewrite
   *  mangler bisa dibedakan: baseline (keepBest) hanya maju bila isi
   *  berubah isi (lower beda) atau vBaru BUKAN camel(baseline) [= edit
   *  user, dipercaya]; bila vBaru === camel(baseline) berarti rewrite
   *  mangler → baseline dipertahankan, field dikembalikan poller, dan
   *  payload XHR diganti baseline. Tak menyentuh request lain; gagal →
   *  kirim apa adanya.
   */
  const KEEP_FIELDS = ['dok_luar', 'nama_rs'];
  const keepBest: Record<string, string> = {};
  /** FIX: ID interval poller keep-case — di-clear saat pagehide. */
  let _keepCaseIntervalId: number | null = null;

  function camelWords(s: string): string {
    return s
      .toLowerCase()
      .split(' ')
      .map((w) => (w ? w.charAt(0).toUpperCase() + w.slice(1) : w))
      .join(' ');
  }

  function readKeepField(
    name: string,
  ): HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement | null {
    return document.querySelector(`[name="${name}"]`);
  }

  // Catat nilai field; kembalikan true bila field harus di-restore ke baseline.
  function noteValue(name: string, v: string): boolean {
    const cur = keepBest[name];
    if (cur === undefined) {
      if (v) keepBest[name] = v;
      return false;
    }
    if (v === cur) return false;
    if (v.toLowerCase() !== cur.toLowerCase()) {
      keepBest[name] = v; // genuine content change → trust
      return false;
    }
    if (v === camelWords(cur)) return true; // mangler signature → restore
    keepBest[name] = v; // user case-edit → trust
    return false;
  }

  function snapEvent(): void {
    try {
      for (const name of KEEP_FIELDS) {
        const el = readKeepField(name);
        if (el) noteValue(name, (el.value ?? '').trim());
      }
    } catch {
      // abaikan
    }
  }

  // Poller: kembalikan field yang di-rewrite mangler (tak peduli urutan
  // listener — deteksi berbasis isi, bukan event). Set programmatic
  // tidak memicu event → tidak ada loop.
  function pollKeep(): void {
    try {
      for (const name of KEEP_FIELDS) {
        const el = readKeepField(name);
        if (!el) continue;
        if (noteValue(name, (el.value ?? '').trim())) {
          el.value = keepBest[name];
          window.console.info('[paKeepCase] ' + name + ' dikembalikan ke ejaan asli');
        }
      }
    } catch {
      // abaikan
    }
  }

  function patchXhrKeepCase(): void {
    const proto = window.XMLHttpRequest.prototype as unknown as Record<string, unknown> & {
      __extKeepPatched?: boolean;
    };
    if (proto.__extKeepPatched) return;
    proto.__extKeepPatched = true;
    type AnyFn = (...args: never[]) => unknown;
    const origOpen = proto.open as AnyFn;
    const origSend = proto.send as AnyFn;
    proto.open = function (this: unknown, ...args: never[]): unknown {
      try {
        const u = args[1];
        (this as Record<string, unknown>).__extUrl = typeof u === 'string' ? u : String(u);
      } catch {
        // abaikan
      }
      return (origOpen as (...a: never[]) => unknown).apply(this, args);
    };
    proto.send = function (this: unknown, ...args: never[]): unknown {
      try {
        const self = this as Record<string, unknown>;
        const body = args[0];
        const url = self.__extUrl;
        if (
          Object.keys(keepBest).length &&
          typeof url === 'string' &&
          url.includes('pemeriksaan-pa') &&
          typeof body === 'string' &&
          body.includes('dok_luar=')
        ) {
          const params = new URLSearchParams(body);
          let changed = false;
          for (const name of KEEP_FIELDS) {
            const base = keepBest[name];
            const curP = params.get(name);
            if (base && curP !== null && curP !== base && curP === camelWords(base)) {
              params.set(name, base);
              changed = true;
            }
          }
          if (changed) {
            window.console.info('[paKeepCase] payload dok_luar/nama_rs dikembalikan ke ejaan asli');
            return (origSend as (...a: never[]) => unknown).call(this, params.toString());
          }
        } else if (
          Object.keys(keepBest).length &&
          typeof url === 'string' &&
          url.includes('pemeriksaan-pa') &&
          typeof FormData !== 'undefined' &&
          body instanceof FormData &&
          (body.has('dok_luar') || body.has('nama_rs'))
        ) {
          for (const name of KEEP_FIELDS) {
            const base = keepBest[name];
            const cur = body.get(name);
            if (base && typeof cur === 'string' && cur !== base && cur === camelWords(base)) {
              window.console.info('[paKeepCase] payload FormData ' + name + ' dikembalikan');
              body.set(name, base);
            }
          }
        }
      } catch {
        // fallback: kirim apa adanya
      }
      return (origSend as (...a: never[]) => unknown).apply(this, args);
    };
  }

  function startKeepCase(): void {
    const w = window as unknown as Record<string, unknown>;
    if (w.__paKeepCase) return;
    w.__paKeepCase = true;
    snapEvent();
    document.addEventListener(
      'input',
      (e) => {
        const t = e.target as HTMLElement | null;
        if (t && typeof t.matches === 'function' && t.matches('input, textarea, select')) {
          snapEvent();
        }
      },
      true,
    );
    document.addEventListener('focusout', () => snapEvent(), true);
    document.addEventListener('submit', () => snapEvent(), true);
    patchXhrKeepCase();
    // FIX: simpan ID interval agar bisa di-clear saat pagehide
    _keepCaseIntervalId = window.setInterval(pollKeep, 300);
    window.console.info('[paKeepCase] aktif di input-hasil-pa');
  }

  /** Modal Edit Tanggal Pengajuan — modal manual (overlay) sederhana. */
  function showEditTanggalModal(idLab: string, idVisit: string): void {
    const overlay = document.createElement('div');
    overlay.style.cssText =
      'position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:999999;display:flex;align-items:center;justify-content:center;';
    const box = document.createElement('div');
    box.style.cssText =
      'background:#fff;border-radius:8px;padding:16px 18px;min-width:340px;box-shadow:0 8px 30px rgba(0,0,0,.25);font-family:Arial,sans-serif;';

    const title = document.createElement('div');
    title.textContent = 'Edit Tanggal Pengajuan';
    title.style.cssText = 'font-weight:700;font-size:14px;margin-bottom:10px;color:#1e293b;';

    const dateInput = document.createElement('input');
    dateInput.type = 'date';
    dateInput.style.cssText =
      'width:100%;box-sizing:border-box;border:1px solid #cbd5e1;border-radius:6px;font-size:13px;padding:10px;';
    const m = tanggalPengajuan?.match(/^(\d{2})\/(\d{2})\/(\d{4})/);
    if (m) dateInput.value = `${m[3]}-${m[2]}-${m[1]}`;
    const hint = document.createElement('div');
    hint.textContent = 'Server menerima dd/mm/yyyy hh:mm:ss — waktu diset otomatis ke 00:00:00.';
    hint.style.cssText = 'font-size:11px;color:#64748b;margin:4px 0 12px;';

    const btnRow = document.createElement('div');
    btnRow.style.cssText = 'display:flex;justify-content:flex-end;';
    const save = document.createElement('button');
    save.type = 'button';
    save.textContent = 'Edit Tanggal';
    save.style.cssText =
      'margin:18px;padding:15px;border:none;border-radius:6px;font-size:12px;font-weight:600;color:#fff;background:#2563eb;cursor:pointer;';
    const cancel = document.createElement('button');
    cancel.type = 'button';
    cancel.textContent = 'Batal';
    cancel.style.cssText =
      'margin:18px;padding:15px;border:none;border-radius:6px;font-size:12px;font-weight:600;color:#fff;background:#dc2626;cursor:pointer;';

    save.addEventListener('click', async () => {
      const raw = dateInput.value.trim();
      if (!raw) {
        alert('Isi tanggal pengajuan baru dulu.');
        return;
      }
      const [y, mo, da] = raw.split('-');
      const date = `${da}/${mo}/${y} 00:00:00`;
      save.disabled = true;
      save.textContent = 'Menyimpan…';
      let ok: boolean;
      try {
        const res = await fetch('/laboratorium/control/edit_tanggal', {
          method: 'POST',
          credentials: 'same-origin',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
            'X-Requested-With': 'XMLHttpRequest',
          },
          body: new URLSearchParams({
            lab: idLab,
            id_visit: idVisit,
            date,
            action: 'edit',
          }).toString(),
        });
        ok = (await res.json()).status == 1;
      } catch {
        ok = false;
      }
      overlay.remove();
      alert(ok ? 'Edit Tanggal Pengajuan berhasil diubah.' : 'Gagal menyimpan tanggal baru.');
      if (ok) window.location.reload();
    });
    cancel.addEventListener('click', () => overlay.remove());
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) overlay.remove();
    });

    btnRow.append(save, cancel);
    box.append(title, dateInput, hint, btnRow);
    overlay.appendChild(box);
    document.body.appendChild(overlay);
    dateInput.focus();
  }

  /** Render 4 tombol aksi (persis aksi halaman asli) di bawah form. */
  function renderActions(): void {
    const fieldset = Array.from(document.querySelectorAll('fieldset')).find((fs) =>
      fs.textContent?.includes('Data Pasien'),
    );
    if (!fieldset) return;

    const old = document.querySelector('[data-ext-lab-actions]');
    if (old) old.remove();

    const { idLab, idVisit, idHasilLab } = readIds();
    if (!idLab || !idVisit || !idHasilLab) {
      console.warn('[inputHasilPa] Missing ids', { idLab, idVisit, idHasilLab });
      return;
    }

    const container = document.createElement('div');
    container.setAttribute('data-ext-lab-actions', 'true');
    container.style.cssText = 'display:flex;flex-wrap:wrap;gap:8px;margin:10px 0;';
    const mk = (label: string, variant: string, onClick: () => void): HTMLElement => {
      const b = document.createElement('ext-btn');
      b.setAttribute('variant', variant);
      b.setAttribute('size', 'sm');
      b.textContent = label;
      b.addEventListener('click', onClick);
      return b;
    };

    // id permintaan + tanggal pengajuan belum tentu ada di halaman ini;
    // ambil dari halaman daftar (baris nolab == id_lab)
    let permintaanId = idHasilLab;
    fetchPermintaanData(idLab, idVisit).then((got) => {
      if (got) {
        permintaanId = got.id;
        tanggalPengajuan = got.tgl;
        console.log('[inputHasilPa] permintaan data', { idLab, idVisit, id: got.id, tgl: got.tgl });
      } else {
        // Fallback normal: halaman daftar bisa tidak memuat baris ini
        // (DataTables/paginasi). ID permintaan sudah diambil dari
        // input hasil[1][id] di halaman ini — tidak ada yang gagal.
        console.info(
          `[inputHasilPa] Baris lab ${idLab} tidak ada di daftar; pakai id hasil[1][id]=${permintaanId}.`,
        );
      }
    });

    container.append(
      mk('Edit Tanggal Pengajuan', 'primary', () => showEditTanggalModal(idLab, idVisit)),
      mk('Cetak', 'info', () =>
        openUrl(`/laboratorium/print/hasil-lab?id=${idLab}&nolab=${idLab}`),
      ),
      mk('Cetak Form Permintaan Lab', 'secondary', () =>
        openUrl(
          `/admisi/formulir-permintaan-labor/cetak?id=${permintaanId}&id_visit=${idVisit}&jenis=cetak`,
        ),
      ),
      // tombol asli panggil editFormPermintaanLab(idHasilLab) — 1 arg → id_visit=undefined
      mk('Edit Form Permintaan Lab', 'secondary', () =>
        openUrl(
          `/admisi/formulir-permintaan-labor/form?id=${permintaanId}&id_visit=undefined&jenis=edit`,
        ),
      ),
      mk('Halaman Asli Pengajuan Lab', 'ghost', () =>
        openUrl(`/admisi/pelaksanaan_pelayanan/laboratorium-data?id_visit=${idVisit}`),
      ),
    );
    const target = Array.from(document.querySelectorAll('fieldset')).find((fs) =>
      fs.textContent?.includes('Tanggal Hasil'),
    );
    if (target) {
      target.after(container);
    } else {
      const form = document.querySelector('form');
      if (form) form.appendChild(container);
      else fieldset.after(container);
    }
  }

  /** Ganti label form "Cara Peroleh" → "Cara Perolehan" (user 2026-11-08).
   *  Hanya teks labelnya; name/id textarea cara_peroleh tetap. Noting `for`
   *  server sempat salah arah (ke `lokasi`) jadi cocokkan juga teksnya. */
  function renameCaraPerolehanLabel(): void {
    try {
      const labels = Array.from(document.querySelectorAll('label'));
      for (const l of labels) {
        const t = (l.textContent || '').trim();
        if (/^(cara|care)\s+peroleh(an)?$/i.test(t)) l.textContent = 'Cara Perolehan';
      }
      // Cadangan: bila label tidak ada (mis. span/div), cari elemen whose
      // teks persis "Cara Peroleh" yang berdiri sebagai label field.
      if (!labels.some((l) => (l.textContent || '').trim() === 'Cara Perolehan')) {
        const ta = document.querySelector<HTMLElement>(
          '#cara_peroleh, textarea[name="cara_peroleh"]',
        );
        if (ta) {
          const parent = ta.parentElement as HTMLElement | null;
          const cand = parent?.querySelectorAll('span, div');
          if (cand) {
            for (const el of Array.from(cand)) {
              if (/^(cara|care)\s+peroleh(an)?$/i.test((el.textContent || '').trim())) {
                el.textContent = 'Cara Perolehan';
                break;
              }
            }
          }
        }
      }
    } catch {
      /* abaikan */
    }
  }

  function addInputHints(): void {
    const hints: Array<[string, string]> = [
      [
        '#tblDistribusi textarea[name$="[makroskopis]"], textarea[name*="makroskopis"], textarea#makroskopis',
        'Contoh:\nDiterima ...\nI. ...\n- ...\n\n2x Enter = baris kosong',
      ],
      [
        '#tblDistribusi textarea[name$="[mikroskopis]"], textarea[name*="mikroskopis"], textarea#mikroskopis',
        'Contoh:\nI. Sediaan berasal dari ...\n- *Papilla mamma:* ...\n-- Sub-poin ...\n\nII. ...',
      ],
      [
        '#tblDistribusi textarea[name$="[kesimpulan]"], textarea[name*="kesimpulan"], textarea#kesimpulan',
        'Contoh:\nI. ...\nII. ...\n\nGunakan *teks* untuk tebal, _teks_ untuk miring',
      ],
      [
        '#tblDistribusi textarea[name$="[catatan]"], textarea[name="catatan"], textarea#catatan',
        'Contoh:\n- Catatan penting...\n- ...',
      ],
      [
        '#tblDistribusi textarea[name$="[saran]"], textarea[name="saran"], textarea#saran',
        'Contoh:\n- Saran pemeriksaan lanjutan...\n- ...',
      ],
    ];

    for (const [selector, hint] of hints) {
      document.querySelectorAll<HTMLTextAreaElement>(selector).forEach((ta) => {
        if (ta.dataset.extPaHint === '1') return;
        if (!ta.placeholder?.trim()) ta.placeholder = hint;
        ta.dataset.extPaHint = '1';
      });
    }

    // Fallback label-based untuk catatan/saran form atas
    document.querySelectorAll<HTMLTextAreaElement>('textarea').forEach((ta) => {
      if (ta.dataset.extPaHint === '1' || ta.closest('#tblDistribusi')) return;
      const idEsc = typeof CSS !== 'undefined' && CSS.escape ? CSS.escape(ta.id) : ta.id;
      const labelText = (
        ta.id ? document.querySelector(`label[for="${idEsc}"]`)?.textContent || '' : ''
      )
        .trim()
        .toLowerCase();
      const cellLabel = (ta.closest('tr')?.querySelector('td,th')?.textContent || '')
        .trim()
        .toLowerCase();
      if (/^catatan\b/.test(labelText) || /^catatan\b/.test(cellLabel)) {
        if (!ta.placeholder?.trim()) ta.placeholder = 'Contoh:\n- Catatan penting...\n- ...';
        ta.dataset.extPaHint = '1';
      } else if (/^saran\b/.test(labelText) || /^saran\b/.test(cellLabel)) {
        if (!ta.placeholder?.trim())
          ta.placeholder = 'Contoh:\n- Saran pemeriksaan lanjutan...\n- ...';
        ta.dataset.extPaHint = '1';
      }
    });
  }

  let hintObserver: MutationObserver | null = null;

  function ensurePaGuideStyle(): void {
    if (document.getElementById('ext-pa-input-guide-style')) return;
    injectGlobalTokens();
    const style = document.createElement('style');
    style.id = 'ext-pa-input-guide-style';
    style.textContent = `
      #ext-pa-input-guide {
        --pa-guide-ink: var(--ext-text, #1c2530);
        --pa-guide-muted: var(--ext-text-muted, #667085);
        --pa-guide-line: var(--ext-border, #d0d5dd);
        --pa-guide-accent: var(--ext-primary, #00875a);
        --pa-guide-soft: var(--ext-primary-soft, #e6f4ef);
        --pa-guide-surface: var(--ext-surface, #ffffff);
        box-sizing: border-box;
        margin: 10px 0 14px;
        border: 1px solid var(--pa-guide-line);
        border-radius: var(--ext-radius-md, 10px);
        background: var(--pa-guide-surface);
        color: var(--pa-guide-ink);
        font-family: var(--ext-font-family, "Plus Jakarta Sans", -apple-system, "Segoe UI", Arial, sans-serif);
        font-size: 12px;
        line-height: 1.45;
        box-shadow: var(--ext-shadow-sm, 0 1px 2px rgba(16, 24, 40, 0.06));
        overflow: hidden;
      }
      #ext-pa-input-guide *,
      #ext-pa-input-guide *::before,
      #ext-pa-input-guide *::after { box-sizing: border-box; }
      #ext-pa-input-guide .pa-guide-head {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 12px;
        padding: 12px 14px;
        background: var(--ext-surface-2, #f8fafc);
        border-bottom: 1px solid var(--pa-guide-line);
      }
      #ext-pa-input-guide[data-collapsed="1"] .pa-guide-head { border-bottom: none; }
      #ext-pa-input-guide[data-collapsed="1"] .pa-guide-body { display: none; }
      #ext-pa-input-guide .pa-guide-eyebrow {
        margin: 0 0 2px;
        color: var(--pa-guide-accent);
        font-size: 10px;
        font-weight: 700;
        letter-spacing: 0.08em;
        text-transform: uppercase;
      }
      #ext-pa-input-guide .pa-guide-title {
        margin: 0 0 2px;
        color: var(--pa-guide-ink);
        font-size: 14px;
        font-weight: 700;
        line-height: 1.25;
      }
      #ext-pa-input-guide .pa-guide-sub {
        color: var(--pa-guide-muted);
        font-size: 11px;
      }
      #ext-pa-input-guide .pa-guide-toggle {
        flex: 0 0 auto;
        margin: 1px 0 0;
        padding: 5px 10px;
        border: 1px solid var(--pa-guide-line);
        border-radius: 999px;
        background: var(--pa-guide-surface);
        color: var(--pa-guide-accent);
        font: 600 11px/1.2 var(--ext-font-family, "Plus Jakarta Sans", -apple-system, "Segoe UI", Arial, sans-serif);
        cursor: pointer;
      }
      #ext-pa-input-guide .pa-guide-toggle:hover { background: var(--pa-guide-soft); }
      #ext-pa-input-guide .pa-guide-toggle:focus-visible {
        outline: none;
        box-shadow: var(--ext-ring, 0 0 0 3px rgba(0, 135, 90, 0.35));
      }
      #ext-pa-input-guide .pa-guide-body { padding: 12px 14px 14px; }
      #ext-pa-input-guide .pa-guide-cols {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 16px 22px;
      }
      #ext-pa-input-guide .pa-guide-group h4 {
        margin: 0 0 7px;
        color: var(--pa-guide-accent);
        font-size: 10px;
        font-weight: 700;
        letter-spacing: 0.07em;
        text-transform: uppercase;
      }
      #ext-pa-input-guide .pa-guide-list { display: grid; gap: 5px; }
      #ext-pa-input-guide .pa-guide-item {
        display: grid;
        grid-template-columns: minmax(70px, max-content) minmax(0, 1fr);
        gap: 8px;
        align-items: baseline;
      }
      #ext-pa-input-guide .pa-guide-item code {
        display: inline-block;
        width: max-content;
        max-width: 100%;
        padding: 1px 5px;
        border: 1px solid var(--pa-guide-line);
        border-radius: 4px;
        background: var(--ext-surface-2, #f8fafc);
        color: var(--pa-guide-accent);
        font-family: ui-monospace, Consolas, "Courier New", monospace;
        font-size: 11px;
        line-height: 1.4;
        white-space: nowrap;
      }
      #ext-pa-input-guide .pa-guide-ex {
        color: var(--pa-guide-muted);
        font-size: 11px;
      }
      #ext-pa-input-guide .pa-guide-notes {
        display: flex;
        flex-wrap: wrap;
        gap: 6px 14px;
        margin-top: 11px;
        padding-top: 9px;
        border-top: 1px dashed var(--pa-guide-line);
        color: var(--pa-guide-muted);
        font-size: 11px;
      }
      #ext-pa-input-guide .pa-guide-notes b { color: var(--pa-guide-ink); font-weight: 600; }
      #ext-pa-input-guide .pa-guide-foot {
        margin-top: 7px;
        color: var(--pa-guide-muted);
        font-size: 11px;
      }
      @media (max-width: 720px) {
        #ext-pa-input-guide .pa-guide-cols { grid-template-columns: 1fr; }
      }
      @media print {
        #ext-pa-input-guide { display: none !important; }
      }
    `;
    document.head.appendChild(style);
  }

  function addPaInputGuide(): void {
    if (document.getElementById('ext-pa-input-guide')) return;
    const makroTextarea = document.querySelector<HTMLTextAreaElement>(
      '#tblDistribusi textarea[name$="[makroskopis]"], textarea[name*="makroskopis"]',
    );
    const host =
      document.querySelector('#tblDistribusi') ||
      Array.from(document.querySelectorAll('table')).find((t) =>
        /makroskopis/i.test(t.textContent || ''),
      ) ||
      makroTextarea?.closest('table') ||
      makroTextarea?.closest('fieldset');
    if (!host?.parentElement) return;

    ensurePaGuideStyle();
    const box = document.createElement('section');
    box.id = 'ext-pa-input-guide';
    box.setAttribute('data-collapsed', '0');
    box.innerHTML =
      '<div class="pa-guide-head">' +
      '<div>' +
      '<div class="pa-guide-eyebrow">Input hasil PA</div>' +
      '<div class="pa-guide-title">Panduan simbol input</div>' +
      '<div class="pa-guide-sub">Simbol di bawah otomatis diubah saat hasil dicetak.</div>' +
      '</div>' +
      '<button type="button" class="pa-guide-toggle" data-act="toggle" aria-expanded="true">Sembunyikan</button>' +
      '</div>' +
      '<div class="pa-guide-body">' +
      '<div class="pa-guide-cols">' +
      '<div class="pa-guide-group">' +
      '<h4>Penomoran &amp; poin</h4>' +
      '<div class="pa-guide-list">' +
      '<div class="pa-guide-item"><code>I. II. III.</code><span>Nomor utama <span class="pa-guide-ex">· I. Sediaan …</span></span></div>' +
      '<div class="pa-guide-item"><code>1. 2. 3.</code><span>Nomor angka <span class="pa-guide-ex">· 1. Deskripsi …</span></span></div>' +
      '<div class="pa-guide-item"><code>a. b. c.</code><span>Sub-huruf <span class="pa-guide-ex">· a. Rincian …</span></span></div>' +
      '<div class="pa-guide-item"><code>-</code><span>Poin <span class="pa-guide-ex">· - Negative for malignancy</span></span></div>' +
      '<div class="pa-guide-item"><code>--</code><span>Sub-poin <span class="pa-guide-ex">· -- Sub-detail …</span></span></div>' +
      '<div class="pa-guide-item"><code>---</code><span>Sub-sub-poin <span class="pa-guide-ex">· --- Rincian …</span></span></div>' +
      '<div class="pa-guide-item"><code>&gt;</code><span>Geser kanan tanpa nomor/poin <span class="pa-guide-ex">&rarr; &gt; Teks menjorok</span></span></div>' +
      '</div>' +
      '</div>' +
      '<div class="pa-guide-group">' +
      '<h4>Gaya teks</h4>' +
      '<div class="pa-guide-list">' +
      '<div class="pa-guide-item"><code>*teks*</code><span>Tebal <span class="pa-guide-ex">· <strong>teks</strong></span></span></div>' +
      '<div class="pa-guide-item"><code>_teks_</code><span>Miring <span class="pa-guide-ex">· <em>teks</em></span></span></div>' +
      '<div class="pa-guide-item"><code>__teks__</code><span>Garis bawah <span class="pa-guide-ex">· <u>teks</u></span></span></div>' +
      '<div class="pa-guide-item"><code>*_teks_*</code><span>Tebal + miring <span class="pa-guide-ex">· <strong><em>teks</em></strong></span></span></div>' +
      '</div>' +
      '</div>' +
      '</div>' +
      '<div class="pa-guide-notes">' +
      '<span><b>1x Enter</b> baris baru</span>' +
      '<span><b>2x Enter</b> baris kosong / jeda paragraf</span>' +
      '<span><b>DD:</b> setelah baris kosong jadi rata kiri</span>' +
      '<span><b>ICD-O : 8070/3</b> otomatis rata kiri &amp; tebal</span>' +
      '</div>' +
      '<div class="pa-guide-foot">Kesimpulan, Catatan, Saran, dan ICD-O otomatis dicetak tebal. Tulis marker tanpa spasi di dalamnya.</div>' +
      '</div>';

    const toggle = box.querySelector<HTMLButtonElement>('[data-act="toggle"]');
    toggle?.addEventListener('click', () => {
      const collapsed = box.getAttribute('data-collapsed') === '1';
      box.setAttribute('data-collapsed', collapsed ? '0' : '1');
      toggle.setAttribute('aria-expanded', collapsed ? 'true' : 'false');
      toggle.textContent = collapsed ? 'Sembunyikan' : 'Tampilkan';
    });

    host.parentElement.insertBefore(box, host);
  }

  function injectUi(): void {
    if (!document.documentElement.getAttribute('data-ext-lab-history')) return;
    startKeepCase();
    renameCaraPerolehanLabel();
    addInputHints();
    addPaInputGuide();
    if (!hintObserver && document.body) {
      hintObserver = new MutationObserver(() => {
        addInputHints();
        addPaInputGuide();
      });
      hintObserver.observe(document.body, { childList: true, subtree: true });
    }
    renderActions();
  }

  const start = performance.now();
  (function poll() {
    if (document.documentElement.getAttribute('data-ext-lab-history')) {
      injectUi();
    } else if (performance.now() - start < 5000) {
      setTimeout(poll, 200);
    }
  })();

  // Handle PJAX navigation
  const origPushState = history.pushState;
  history.pushState = function (...args) {
    origPushState.apply(this, args);
    setTimeout(injectUi, 100);
  };
  window.addEventListener('popstate', () => setTimeout(injectUi, 100));

  // FIX: hentikan interval poller keep-case saat halaman benar-benar
  // ditinggalkan (pagehide) agar tidak menggantung di tab/background.
  window.addEventListener('pagehide', () => {
    if (_keepCaseIntervalId !== null) {
      clearInterval(_keepCaseIntervalId);
      _keepCaseIntervalId = null;
    }
    if (hintObserver) {
      hintObserver.disconnect();
      hintObserver = null;
    }
  });
});
