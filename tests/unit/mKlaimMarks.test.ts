import { describe, it, expect } from 'vitest';
import { extractId, extractIdFromAttributeValues } from '../../src/features/mKlaimMarks.js';

describe('extractIdFromAttributeValues — paritas pola lama (detail/id_visit)', () => {
  it('onclick detail(123) tertangkap', () => {
    expect(extractIdFromAttributeValues(['detail(12345)'])).toBe('12345');
    expect(extractIdFromAttributeValues(["detail('987')"])).toBe('987');
    expect(extractIdFromAttributeValues(['javascript:detail( 42 )'])).toBe('42');
  });

  it('href id_visit= tertangkap bila tidak ada pola detail', () => {
    expect(extractIdFromAttributeValues(['/v2/m-klaim/detail?id_visit=777&x=1'])).toBe('777');
    expect(extractIdFromAttributeValues(['https://x/y?id_visit=31337'])).toBe('31337');
  });

  it('detail(...) menang atas id_visit= (urutan lama)', () => {
    expect(extractIdFromAttributeValues(['x?id_visit=111', 'detail(222)'])).toBe('222');
  });

  it('nilai kosong/null/tanpa pola → null (pemanggil fallback ke data/innerHTML)', () => {
    expect(extractIdFromAttributeValues([])).toBeNull();
    expect(extractIdFromAttributeValues([null, undefined, ''])).toBeNull();
    expect(extractIdFromAttributeValues(['halaman/2', 'cari pasien'])).toBeNull();
  });
});

/** Stub baris: query aksi selalu kosong; [data-id-visit] sesuai argumen. */
function rowStub(opts: {
  html: string;
  data?: string | null;
  rowData?: string | null;
}): HTMLTableRowElement {
  return {
    innerHTML: opts.html,
    querySelectorAll(selector: string) {
      if (selector.includes('[data-id-visit]') && opts.data) {
        return [{ getAttribute: () => opts.data }];
      }
      return [];
    },
    getAttribute: (name: string) => (name === 'data-id-visit' ? (opts.rowData ?? null) : null),
  } as unknown as HTMLTableRowElement;
}

describe('extractId — preseden konflik data-id-visit vs innerHTML (RA temuan 1)', () => {
  it('innerHTML id_visit=999 menang atas data-id-visit descendant 111', () => {
    const row = rowStub({
      html: '<td><a href="/v2/m-klaim/detail?id_visit=999">Detail</a></td>',
      data: '111',
    });
    expect(extractId(row)).toBe('999');
  });

  it('innerHTML detail(555) menang atas data-id-visit 111', () => {
    const row = rowStub({
      html: '<td><button onclick="detail(555)">Detail</button></td>',
      data: '111',
      rowData: '111',
    });
    expect(extractId(row)).toBe('555');
  });

  it('innerHTML tanpa pola → data-id-visit descendant dipakai, lalu atribut baris', () => {
    expect(extractId(rowStub({ html: '<td>pasien</td>', data: '111' }))).toBe('111');
    expect(extractId(rowStub({ html: '<td>pasien</td>', rowData: '222' }))).toBe('222');
  });
});
