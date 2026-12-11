// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { loadMarkMap, setMark } from '../../src/features/shared/markStorage.js';

/**
 * DOM integration farmasiMarks: mount sungguhan di happy-dom (bukan mock
 * modul fitur) dengan section antrian + bar yang sudah ada. Satu-satunya
 * batas jaringan yang diganti adalah API pusat (fetchFarmasiMarkBatch),
 * supaya kontrak offline `null` bisa diuji jujur tanpa server.
 */
const api = vi.hoisted(() => ({
  fetchFarmasiMarkBatch: vi.fn(
    async (_resepId: string): Promise<Record<string, boolean> | null> => null,
  ),
}));

vi.mock('../../src/features/shared/farmasiMarkApi.js', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('../../src/features/shared/farmasiMarkApi.js')>();
  return { ...actual, fetchFarmasiMarkBatch: api.fetchFarmasiMarkBatch };
});

const RESEP = '242941';
const SLUGS = ['farmasi-prb', 'farmasi-iter1', 'farmasi-iter2'] as const;

/** Muat modul segar (state `started` per instance) lalu tunggu mount-nya. */
async function bootFeature(): Promise<HTMLButtonElement> {
  vi.resetModules();
  await import('../../src/features/farmasiMarks.js');
  await vi.waitFor(() => {
    expect(document.getElementById('ext-farmasi-mark-btn')).toBeTruthy();
  });
  return document.getElementById('ext-farmasi-mark-btn') as HTMLButtonElement;
}

function popoverItems(): HTMLButtonElement[] {
  return Array.from(
    document.querySelectorAll<HTMLButtonElement>('#ext-farmasi-mark-popover .ext-farmasi-pop-item'),
  );
}

beforeEach(() => {
  vi.resetModules();
  window.localStorage.clear();
  api.fetchFarmasiMarkBatch.mockReset();
  api.fetchFarmasiMarkBatch.mockResolvedValue(null);
  // Info pasien best-effort memakai fetch halaman; offline = payload kosong.
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => {
      throw new Error('offline');
    }),
  );
  document.body.innerHTML =
    `<input id="id_resep" value="${RESEP}">` +
    '<fieldset id="ext-antrian-fieldset"></fieldset>' +
    '<div id="ext-antrian-bar"></div>';
  (window as unknown as { featureModules: Record<string, unknown> }).featureModules = {};
});

describe('farmasiMarks DOM — mount & dropdown', () => {
  it('mount ke fieldset antrian: tombol dropdown tampil di row fitur', async () => {
    const btn = await bootFeature();
    expect(document.getElementById('ext-antrian-fieldset')?.contains(btn)).toBe(true);
    expect(btn.textContent).toContain('Tandai Farmasi');
    expect(btn.getAttribute('aria-haspopup')).toBe('menu');
  });

  it('klik tombol membuka popover berisi 3 opsi', async () => {
    const btn = await bootFeature();
    btn.click();
    const pop = document.getElementById('ext-farmasi-mark-popover') as HTMLElement;
    expect(pop.style.display).toBe('block');
    expect(popoverItems().map((i) => i.getAttribute('data-ext-farmasi-slug'))).toEqual([...SLUGS]);
  });
});

describe('farmasiMarks DOM — tandai eksklusif & toggle off', () => {
  it('pilih PRB: hanya farmasi-prb di storage + badge merah anak pertama bar antrian', async () => {
    const btn = await bootFeature();
    btn.click();
    popoverItems()[0].click();

    expect(loadMarkMap('farmasi-prb')[RESEP]).toBeTruthy();
    expect(loadMarkMap('farmasi-iter1')[RESEP]).toBeUndefined();
    expect(loadMarkMap('farmasi-iter2')[RESEP]).toBeUndefined();

    const bar = document.getElementById('ext-antrian-bar') as HTMLElement;
    const badge = document.getElementById('ext-farmasi-mark-badge');
    expect(badge).toBeTruthy();
    expect(badge?.parentElement).toBe(bar);
    expect(bar.firstChild).toBe(badge);
    expect(badge?.textContent).toBe('PRB');
    expect(badge?.getAttribute('data-ext-farmasi-slug')).toBe('farmasi-prb');
  });

  it('klik opsi aktif yang sama = toggle off: storage bersih & badge hilang', async () => {
    const btn = await bootFeature();
    btn.click();
    popoverItems()[0].click();
    expect(loadMarkMap('farmasi-prb')[RESEP]).toBeTruthy();

    btn.click(); // buka lagi
    popoverItems()[0].click(); // klik opsi aktif yang sama

    for (const slug of SLUGS) expect(loadMarkMap(slug)[RESEP]).toBeUndefined();
    expect(document.getElementById('ext-farmasi-mark-badge')).toBeNull();
  });
});

describe('farmasiMarks DOM — pusat offline', () => {
  it('fetch pusat null: mark lokal fromCentral TIDAK dihapus', async () => {
    setMark('farmasi-prb', RESEP, window.localStorage, Date.now(), true);
    api.fetchFarmasiMarkBatch.mockResolvedValue(null);

    await bootFeature();
    await vi.waitFor(() => {
      expect(api.fetchFarmasiMarkBatch).toHaveBeenCalledWith(RESEP);
    });

    const item = loadMarkMap('farmasi-prb')[RESEP];
    expect(item).toBeTruthy();
    expect(item?.fromCentral).toBe(true);
  });
});
