// @vitest-environment happy-dom
import { afterEach, describe, it, expect, vi } from 'vitest';
import {
  bytesEqual,
  currentDocumentVisit,
  filterMoveDocuments,
  findDuplicateByName,
  findExistingDuplicate,
  moveDocumentToVisit,
  normalizeDocName,
  parseDocumentRowsFromHtml,
  serializeEditDocumentForm,
} from '../../src/features/batchUploadUrl.js';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/** Fixture daftar dokumen satu baris (id + link file). */
const listHtml = (idDok: string, namaFile: string): string =>
  `<table class="data-list tabel"><tr><th>NO</th><th>NAMA FILE</th></tr><tr>` +
  `<td>1</td><td><a href="/assets/dokumen-pasien/${namaFile}">${namaFile}</a></td>` +
  `<td>Lain-lain</td><td>-</td><td>01-01-2026</td><td>01-01-2026 10:00:00</td>` +
  `<td><button id-dokumen="${idDok}">Edit</button></td></tr></table>`;

/** Form edit native dengan kunjungan terpilih. */
const formEditHtml = (idVisit: string): string =>
  `<form id="data-form">` +
  `<input type="hidden" name="id-pasien" value="00024255">` +
  `<input type="hidden" name="id-dokumen" value="151036">` +
  `<input type="text" name="tanggal-file" value="12-12-2026">` +
  `<select name="id-visit" id="id-visit"><option value="111">lama</option>` +
  `<option value="${idVisit}" selected>baru</option></select></form>`;

/** Fetch palsu: daftar dokumen, HEAD ukuran, GET byte, form edit, POST simpan. */
function stubFetch(opts: {
  list: string;
  fileBytes: Uint8Array;
  headLength?: string | null;
  fileGetFails?: boolean;
  forms?: string[];
  postJson?: string;
}): ReturnType<typeof vi.fn> {
  let formCall = 0;
  const fn = vi.fn(async (url: unknown, init?: RequestInit) => {
    const u = String(url);
    if (u.includes('/dokumen-pasien?id_visit=')) {
      return { ok: true, status: 200, text: async () => opts.list };
    }
    if (u.includes('form-edit-tanggal-dokumen')) {
      const html = opts.forms?.[Math.min(formCall, (opts.forms?.length ?? 1) - 1)] ?? '';
      formCall++;
      return { ok: true, status: 200, text: async () => html };
    }
    if (u.includes('/control?sub=edit-tanggal-file')) {
      return {
        ok: true,
        status: 200,
        text: async () => opts.postJson ?? JSON.stringify({ status: 'success', message: 'ok' }),
      };
    }
    if (init?.method === 'HEAD') {
      const headers = new Headers();
      if (opts.headLength !== null)
        headers.set('content-length', opts.headLength ?? String(opts.fileBytes.length));
      return { ok: true, status: 200, headers };
    }
    if (opts.fileGetFails) return { ok: false, status: 500 };
    return {
      ok: true,
      status: 200,
      arrayBuffer: async () => opts.fileBytes.buffer.slice(0),
    };
  });
  vi.stubGlobal('fetch', fn);
  return fn;
}

describe('findExistingDuplicate', () => {
  const bytes = new Uint8Array([37, 80, 68, 70, 1, 2, 3]);
  const file = (name: string) => new File([bytes], name, { type: 'application/pdf' });

  it('nama sama + isi sama → duplikat terverifikasi', async () => {
    stubFetch({ list: listHtml('9001', 'a.pdf'), fileBytes: bytes });
    const dup = await findExistingDuplicate('V9001', [file('a.pdf')]);
    expect(dup?.doc.idDokumen).toBe('9001');
    expect(dup?.verified).toBe(true);
  });

  it('nama sama tapi isi BEDA → bukan duplikat (tidak memindah dokumen salah)', async () => {
    stubFetch({
      list: listHtml('9002', 'a.pdf'),
      fileBytes: new Uint8Array([9, 9, 9, 9, 9, 9, 9]),
    });
    expect(await findExistingDuplicate('V9002', [file('a.pdf')])).toBeNull();
  });

  it('nama beda tapi isi sama → duplikat terverifikasi', async () => {
    stubFetch({ list: listHtml('9003', 'server-renamed.pdf'), fileBytes: bytes });
    const dup = await findExistingDuplicate('V9003', [file('a.pdf')]);
    expect(dup?.doc.idDokumen).toBe('9003');
    expect(dup?.verified).toBe(true);
  });

  it('nama sama tapi isi tidak bisa diambil → verified:false (jangan pindah/upload diam-diam)', async () => {
    stubFetch({
      list: listHtml('9004', 'a.pdf'),
      fileBytes: bytes,
      headLength: null,
      fileGetFails: true,
    });
    const dup = await findExistingDuplicate('V9004', [file('a.pdf')]);
    expect(dup?.doc.idDokumen).toBe('9004');
    expect(dup?.verified).toBe(false);
  });

  it('tanpa content-length tapi isi bisa diambil → tetap terverifikasi', async () => {
    stubFetch({ list: listHtml('9005', 'a.pdf'), fileBytes: bytes, headLength: null });
    const dup = await findExistingDuplicate('V9005', [file('a.pdf')]);
    expect(dup?.verified).toBe(true);
  });
});

describe('moveDocumentToVisit', () => {
  it('POST form edit lalu verifikasi kunjungan baru → ok', async () => {
    const fn = stubFetch({
      list: '',
      fileBytes: new Uint8Array([1]),
      forms: [formEditHtml('111'), formEditHtml('222')],
    });
    const res = await moveDocumentToVisit('00024255', '151036', '222');
    expect(res.ok).toBe(true);
    const post = fn.mock.calls.find(([u]) => String(u).includes('sub=edit-tanggal-file'));
    expect(post).toBeTruthy();
    expect(String((post?.[1] as RequestInit)?.body)).toContain('id-visit=222');
  });

  it('kunjungan sudah sama → sukses tanpa POST', async () => {
    const fn = stubFetch({
      list: '',
      fileBytes: new Uint8Array([1]),
      forms: [formEditHtml('222')],
    });
    const res = await moveDocumentToVisit('00024255', '151036', '222');
    expect(res.ok).toBe(true);
    expect(res.message).toContain('sudah di kunjungan ini');
    expect(fn.mock.calls.some(([u]) => String(u).includes('sub=edit-tanggal-file'))).toBe(false);
  });

  it('verifikasi gagal (form tetap kunjungan lama) → ok:false', async () => {
    stubFetch({
      list: '',
      fileBytes: new Uint8Array([1]),
      forms: [formEditHtml('111'), formEditHtml('111')],
    });
    const res = await moveDocumentToVisit('00024255', '151036', '222');
    expect(res.ok).toBe(false);
    expect(res.message).toContain('belum berubah');
  });

  it('server menolak (status bukan success) → ok:false', async () => {
    stubFetch({
      list: '',
      fileBytes: new Uint8Array([1]),
      forms: [formEditHtml('111'), formEditHtml('222')],
      postJson: JSON.stringify({ status: 'error', message: 'ditolak' }),
    });
    const res = await moveDocumentToVisit('00024255', '151036', '222');
    expect(res.ok).toBe(false);
    expect(res.message).toContain('ditolak');
  });
});

/** Fixture tabel dokumen-pasien native (kolom + id-dokumen tombol Edit). */
const DOKUMEN_HTML = `
<table class="data-list tabel">
  <thead><tr><th>NO</th><th>NAMA FILE</th><th>JENIS DOKUMEN</th><th>KETERANGAN</th><th>TANGGAL FILE</th><th>TANGGAL UPLOAD</th><th>AKSI</th></tr></thead>
  <tbody>
    <tr>
      <td>1</td>
      <td><a href="/assets/dokumen-pasien/00024255-1797234824-upload-ulang.pdf" target="_blank">00024255-1797234824-upload-ulang.pdf</a></td>
      <td>Lain-lain</td><td>2026-12-14 14:53:39</td><td>12-12-2026</td><td>14-12-2026 14:53:44</td>
      <td>
        <button class="btn btn-xs btn-warning btnEditDokumen" id-dokumen="151036"><i class="fa fa-edit"></i> Edit</button>
        <button class="btn btn-xs btn-danger" onclick="hapus(151036)"><i class="fa fa-trash"></i> Hapus</button>
      </td>
    </tr>
    <tr>
      <td>2</td>
      <td><a href="/assets/dokumen-pasien/24255-1797045175-lab.pdf" target="_blank">24255-1797045175-lab.pdf</a></td>
      <td>hasil_lab</td><td>dr</td><td>12-12-2026</td><td>12-12-2026 10:12:55</td>
      <td><button class="btnEditDokumen" id-dokumen="150151">Edit</button></td>
    </tr>
    <tr><td colspan="7">baris tanpa id dokumen (diabaikan)</td></tr>
  </tbody>
</table>`;

/** Fixture form edit native (#data-form) dari form-edit-tanggal-dokumen. */
const FORM_EDIT_HTML = `
<form id="data-form">
  <input type="hidden" name="id-pasien" value="00024255">
  <input type="hidden" name="id-dokumen" value="151036">
  <input type="text" name="tanggal-file" value="12-12-2026">
  <select name="id-visit" id="id-visit">
    <option value="161640">27/03/2026 09:15:14 - KLINIK ANAK</option>
    <option value="227488" selected>16/12/2026 09:24:35 - KLINIK JANTUNG</option>
    <option value="218618">12/12/2026 10:12:55 - KLINIK JANTUNG</option>
  </select>
</form>`;

describe('parseDocumentRowsFromHtml', () => {
  it('mengambil baris ber-id-dokumen lengkap dengan nama file, href, dan kolom', () => {
    const docs = parseDocumentRowsFromHtml(DOKUMEN_HTML);
    expect(docs).toHaveLength(2);
    expect(docs[0]).toEqual({
      idDokumen: '151036',
      namaFile: '00024255-1797234824-upload-ulang.pdf',
      href: '/assets/dokumen-pasien/00024255-1797234824-upload-ulang.pdf',
      jenis: 'Lain-lain',
      keterangan: '2026-12-14 14:53:39',
      tglFile: '12-12-2026',
      tglUpload: '14-12-2026 14:53:44',
    });
    expect(docs[1].idDokumen).toBe('150151');
    expect(docs[1].href).toContain('24255-1797045175-lab.pdf');
  });

  it('HTML tanpa tabel dokumen → daftar kosong', () => {
    expect(parseDocumentRowsFromHtml('<div>halaman lain</div>')).toEqual([]);
  });
});

describe('normalizeDocName & findDuplicateByName', () => {
  const docs = parseDocumentRowsFromHtml(DOKUMEN_HTML);

  it('nama dinormalisasi: basename, lowercase, trim', () => {
    expect(normalizeDocName('/a/b/00024255-1797234824-upload-ulang.PDF')).toBe(
      '00024255-1797234824-upload-ulang.pdf',
    );
    expect(normalizeDocName('  24255-1797045175-lab.pdf  ')).toBe('24255-1797045175-lab.pdf');
    expect(normalizeDocName('')).toBe('');
  });

  it('cocok bila salah satu kandidat nama sama (case-insensitive)', () => {
    expect(findDuplicateByName(docs, ['X-1000-Y.PDF', '24255-1797045175-lab.pdf'])?.idDokumen).toBe(
      '150151',
    );
    expect(findDuplicateByName(docs, ['tidak-ada.pdf'])).toBeNull();
    expect(findDuplicateByName(docs, [])).toBeNull();
  });
});

describe('bytesEqual', () => {
  it('true hanya bila panjang dan isi sama', () => {
    expect(bytesEqual(new Uint8Array([1, 2, 3]), new Uint8Array([1, 2, 3]))).toBe(true);
    expect(bytesEqual(new Uint8Array([1, 2, 3]), new Uint8Array([1, 2, 4]))).toBe(false);
    expect(bytesEqual(new Uint8Array([1, 2]), new Uint8Array([1, 2, 3]))).toBe(false);
    expect(bytesEqual(new Uint8Array([]), new Uint8Array([]))).toBe(true);
  });
});

describe('serializeEditDocumentForm & currentDocumentVisit', () => {
  const doc = () => new DOMParser().parseFromString(FORM_EDIT_HTML, 'text/html');

  it('kunjungan saat ini dibaca dari select #id-visit', () => {
    expect(currentDocumentVisit(doc())).toBe('227488');
  });

  it('serialisasi mempertahankan field lain dan mengganti id-visit', () => {
    const body = serializeEditDocumentForm(doc(), '218618');
    expect(body.get('id-visit')).toBe('218618');
    expect(body.get('id-pasien')).toBe('00024255');
    expect(body.get('id-dokumen')).toBe('151036');
    expect(body.get('tanggal-file')).toBe('12-12-2026');
  });

  it('tanpa form #data-form → body kosong (pemanggil wajib berhenti)', () => {
    const empty = new DOMParser().parseFromString('<div>tidak ada form</div>', 'text/html');
    expect(serializeEditDocumentForm(empty, '218618').toString()).toBe('');
    expect(currentDocumentVisit(empty)).toBe('');
  });
});

describe('filterMoveDocuments (tab Pindah Dokumen)', () => {
  const docs = [
    {
      idDokumen: '1',
      namaFile: 'hasil-pa.pdf',
      href: '',
      jenis: 'Lain-lain',
      keterangan: 'ovarium',
      tglFile: '01-12-2026',
      tglUpload: '02-12-2026',
    },
    {
      idDokumen: '2',
      namaFile: 'rontgen.jpg',
      href: '',
      jenis: 'hasil_lab',
      keterangan: 'thorax',
      tglFile: '03-12-2026',
      tglUpload: '04-12-2026',
    },
  ];

  it('tanpa kata kunci mengembalikan semua', () => {
    expect(filterMoveDocuments(docs, '')).toHaveLength(2);
    expect(filterMoveDocuments(docs, '   ')).toHaveLength(2);
  });

  it('mencari di nama, jenis, keterangan, dan tanggal', () => {
    expect(filterMoveDocuments(docs, 'ovarium').map((d) => d.idDokumen)).toEqual(['1']);
    expect(filterMoveDocuments(docs, 'hasil_lab').map((d) => d.idDokumen)).toEqual(['2']);
    expect(filterMoveDocuments(docs, '04-12').map((d) => d.idDokumen)).toEqual(['2']);
    expect(filterMoveDocuments(docs, 'tidak-ada')).toHaveLength(0);
  });

  it('tidak mengubah daftar asli', () => {
    const copy = [...docs];
    filterMoveDocuments(docs, 'ovarium');
    expect(docs).toEqual(copy);
  });
});
