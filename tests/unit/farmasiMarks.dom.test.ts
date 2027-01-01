// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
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
const SLUGS = [
  'farmasi-prb',
  'farmasi-iter1',
  'farmasi-iter2',
  'farmasi-umum',
  'farmasi-preop',
  'farmasi-postop',
  'farmasi-test',
] as const;
const DETAIL_URL = 'http://localhost/inventory/resep/penerimaan/detail';

/** happy-dom: ganti URL agar cabang copy-resep / query id teruji tanpa reload. */
function setUrl(url: string): void {
  (window as unknown as { happyDOM: { setURL: (u: string) => void } }).happyDOM.setURL(url);
}

/** Mock fetch offline default; test bisa mengganti via vi.stubGlobal. */
let offlineFetch: ReturnType<typeof vi.fn>;
/** Pemulih chrome palsu (ACK test) agar tidak bocor ke test berikutnya. */
let restoreChrome: (() => void) | null = null;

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

type StorageChangeLike = { oldValue?: unknown; newValue?: unknown };
type ChangeListener = (changes: Record<string, StorageChangeLike>, area: string) => void;

/**
 * Ganti chrome.storage dengan area lokal in-memory + event onChanged yang bisa
 * di-dispatch manual — meniru SW meng-ACK entry outbox dari konteks lain.
 */
function installFakeChromeStorage(): {
  store: Map<string, unknown>;
  emit: (changes: Record<string, StorageChangeLike>) => void;
  restore: () => void;
} {
  const originalChrome = globalThis.chrome;
  const store = new Map<string, unknown>();
  const listeners = new Set<ChangeListener>();
  const original = originalChrome as unknown as Record<string, unknown>;
  const originalStorage = (original?.storage ?? {}) as Record<string, unknown>;
  const local = {
    get: async (keys: string | string[] | Record<string, unknown> | null) => {
      const out: Record<string, unknown> = {};
      if (keys === null) {
        for (const [k, v] of store) out[k] = v;
      } else if (typeof keys === 'string') {
        if (store.has(keys)) out[keys] = store.get(keys);
      } else if (Array.isArray(keys)) {
        for (const k of keys) if (store.has(k)) out[k] = store.get(k);
      } else {
        for (const [k, v] of Object.entries(keys)) out[k] = store.has(k) ? store.get(k) : v;
      }
      return out;
    },
    set: async (items: Record<string, unknown>) => {
      for (const [k, v] of Object.entries(items)) store.set(k, v);
    },
    remove: async (keys: string | string[]) => {
      for (const k of Array.isArray(keys) ? keys : [keys]) store.delete(k);
    },
  };
  globalThis.chrome = {
    ...original,
    storage: {
      ...originalStorage,
      local,
      onChanged: {
        addListener: (fn: ChangeListener) => listeners.add(fn),
        removeListener: (fn: ChangeListener) => listeners.delete(fn),
      },
    },
  } as unknown as typeof chrome;
  return {
    store,
    emit: (changes) => {
      for (const fn of [...listeners]) {
        try {
          fn(changes, 'local');
        } catch {
          /* listener modul lama dari test sebelumnya — abaikan */
        }
      }
    },
    restore: () => {
      globalThis.chrome = originalChrome;
    },
  };
}

beforeEach(() => {
  vi.resetModules();
  setUrl(DETAIL_URL);
  window.localStorage.clear();
  api.fetchFarmasiMarkBatch.mockReset();
  api.fetchFarmasiMarkBatch.mockResolvedValue(null);
  // Info pasien best-effort memakai fetch halaman; offline = payload kosong.
  offlineFetch = vi.fn(async () => {
    throw new Error('offline');
  });
  vi.stubGlobal('fetch', offlineFetch);
  document.body.innerHTML =
    `<input id="id_resep" value="${RESEP}">` +
    '<fieldset id="ext-antrian-fieldset"></fieldset>' +
    '<div id="ext-antrian-bar"></div>';
  (window as unknown as { featureModules: Record<string, unknown> }).featureModules = {};
});

afterEach(() => {
  // JANGAN unstub semua global: alur async modul lama (refresh status, fetch
  // info pasien) bisa selesai SETELAH test berakhir. Mengembalikan fetch asli
  // membuat happy-dom mencoba koneksi jaringan nyata → noise ECONNREFUSED.
  // Offline stub dipasang ulang supaya sisa alur tetap gagal dengan tenang.
  vi.stubGlobal('fetch', offlineFetch);
  restoreChrome?.();
  restoreChrome = null;
});

describe('farmasiMarks DOM — mount & dropdown', () => {
  it('mount ke fieldset antrian: tombol dropdown tampil di row fitur', async () => {
    const btn = await bootFeature();
    expect(document.getElementById('ext-antrian-fieldset')?.contains(btn)).toBe(true);
    expect(btn.textContent).toContain('Tandai Farmasi');
    expect(btn.getAttribute('aria-haspopup')).toBe('menu');
  });

  it('CSS fitur tersuntik (popover fixed + badge merah)', async () => {
    await bootFeature();
    const style = document.getElementById('ext-farmasi-mark-styles');
    expect(style).toBeTruthy();
    const css = style?.textContent ?? '';
    expect(css).toContain('.ext-farmasi-badge');
    expect(css).toContain('position:fixed');
  });

  it('klik tombol membuka popover berisi 7 opsi', async () => {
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
    for (const slug of SLUGS) {
      if (slug !== 'farmasi-prb') expect(loadMarkMap(slug)[RESEP]).toBeUndefined();
    }

    const bar = document.getElementById('ext-antrian-bar') as HTMLElement;
    const badge = document.getElementById('ext-farmasi-mark-badge');
    expect(badge).toBeTruthy();
    expect(badge?.parentElement).toBe(bar);
    expect(bar.firstChild).toBe(badge);
    expect(badge?.textContent).toBe('PRB');
    expect(badge?.getAttribute('data-ext-farmasi-slug')).toBe('farmasi-prb');
  });

  it('pilih POST OP: badge & outbox memakai slug farmasi-postop', async () => {
    const btn = await bootFeature();
    btn.click();
    popoverItems()[5].click();

    expect(loadMarkMap('farmasi-postop')[RESEP]).toBeTruthy();
    const badge = document.getElementById('ext-farmasi-mark-badge');
    expect(badge?.textContent).toBe('POST OP');
    expect(badge?.getAttribute('data-ext-farmasi-slug')).toBe('farmasi-postop');
    expect(btn.textContent).toContain('POST OP');

    const outbox = await import('../../src/features/shared/markOutbox.js');
    await vi.waitFor(async () => {
      expect((await outbox.readEntry('farmasi-postop', RESEP))?.marked).toBe(true);
    });
  });

  it('pilih TEST: badge & outbox memakai slug farmasi-test', async () => {
    const btn = await bootFeature();
    btn.click();
    popoverItems()[6].click();

    expect(loadMarkMap('farmasi-test')[RESEP]).toBeTruthy();
    const badge = document.getElementById('ext-farmasi-mark-badge');
    expect(badge?.textContent).toBe('TEST');
    expect(badge?.getAttribute('data-ext-farmasi-slug')).toBe('farmasi-test');
    expect(btn.textContent).toContain('TEST');

    const outbox = await import('../../src/features/shared/markOutbox.js');
    await vi.waitFor(async () => {
      expect((await outbox.readEntry('farmasi-test', RESEP))?.marked).toBe(true);
    });
  });

  it('pilih PRB: entry outbox masih ada → tombol & badge pending, aria-busy true', async () => {
    const btn = await bootFeature();
    btn.click();
    popoverItems()[0].click();

    // Instance markOutbox yang sama dengan yang dipakai fitur (modul di-reset
    // di bootFeature): entry harus benar-benar tersimpan di antrean.
    const outbox = await import('../../src/features/shared/markOutbox.js');
    await vi.waitFor(async () => {
      expect(await outbox.readEntry('farmasi-prb', RESEP)).toBeTruthy();
    });
    await vi.waitFor(() => {
      expect(btn.getAttribute('data-ext-farmasi-outbox')).toBe('pending');
      expect(btn.getAttribute('aria-busy')).toBe('true');
    });

    const badge = document.getElementById('ext-farmasi-mark-badge');
    expect(badge).toBeTruthy();
    expect(badge?.getAttribute('data-ext-farmasi-outbox')).toBe('pending');
    expect(badge?.getAttribute('aria-busy')).toBe('true');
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

  it('enqueue SEGERA walau fetch info pasien menggantung (DOM tanpa norm/nama)', async () => {
    // fetch yang tak pernah selesai: jalur kritis tidak boleh menunggunya.
    const hangingFetch = vi.fn(
      () =>
        new Promise<Response>(() => {
          /* selamanya pending */
        }),
    );
    vi.stubGlobal('fetch', hangingFetch);

    const btn = await bootFeature();
    btn.click();
    popoverItems()[0].click();

    const outbox = await import('../../src/features/shared/markOutbox.js');
    await vi.waitFor(async () => {
      expect(await outbox.readEntry('farmasi-prb', RESEP)).toBeTruthy();
    });
    await vi.waitFor(() => {
      expect(btn.getAttribute('data-ext-farmasi-outbox')).toBe('pending');
      expect(btn.getAttribute('aria-busy')).toBe('true');
    });
    // fetch pasien memang sudah dimulai di latar, tetapi tidak ditunggu enqueue.
    expect(hangingFetch).toHaveBeenCalled();
  });

  it('toggle off meng-enqueue entry marked=false untuk slug yang sebelumnya aktif', async () => {
    const btn = await bootFeature();
    btn.click();
    popoverItems()[0].click();

    const outbox = await import('../../src/features/shared/markOutbox.js');
    await vi.waitFor(async () => {
      expect((await outbox.readEntry('farmasi-prb', RESEP))?.marked).toBe(true);
    });

    btn.click(); // buka lagi
    popoverItems()[0].click(); // klik opsi aktif yang sama = batal

    await vi.waitFor(async () => {
      const entry = await outbox.readEntry('farmasi-prb', RESEP);
      expect(entry).toBeTruthy();
      expect(entry?.marked).toBe(false);
    });
  });

  it('resep berganti (SPA) tidak mewarisi status pending resep lama', async () => {
    const btn = await bootFeature();
    btn.click();
    popoverItems()[0].click();
    await vi.waitFor(() => {
      expect(btn.getAttribute('data-ext-farmasi-outbox')).toBe('pending');
    });

    // Navigasi SPA: ID resep berubah tanpa reload. Mutasi fieldset memicu
    // observer → paintAll → status resep lama harus di-reset & di-refresh.
    (document.getElementById('id_resep') as HTMLInputElement).value = '999888';
    document.getElementById('ext-antrian-fieldset')?.appendChild(document.createElement('span'));

    await vi.waitFor(
      () => {
        expect(btn.getAttribute('data-ext-farmasi-outbox')).toBeNull();
        expect(btn.getAttribute('aria-busy')).toBeNull();
      },
      { timeout: 2500 },
    );
  });
});

describe('farmasiMarks DOM — ACK dari service worker', () => {
  it('entry outbox dihapus + storage change → pending/aria-busy hilang dari tombol & badge', async () => {
    const fake = installFakeChromeStorage();
    restoreChrome = fake.restore;
    const btn = await bootFeature();
    btn.click();
    popoverItems()[0].click();

    const outbox = await import('../../src/features/shared/markOutbox.js');
    await vi.waitFor(async () => {
      expect(await outbox.readEntry('farmasi-prb', RESEP)).toBeTruthy();
    });
    await vi.waitFor(() => {
      expect(btn.getAttribute('data-ext-farmasi-outbox')).toBe('pending');
      expect(btn.getAttribute('aria-busy')).toBe('true');
    });
    const badge = document.getElementById('ext-farmasi-mark-badge');
    expect(badge?.getAttribute('data-ext-farmasi-outbox')).toBe('pending');

    // SW meng-ACK: entry hilang + onChanged local (seperti chrome.storage).
    const key = outbox.outboxKey('farmasi-prb', RESEP);
    expect(fake.store.has(key)).toBe(true);
    fake.store.delete(key);
    fake.emit({ [key]: { oldValue: { mark: 'farmasi-prb', idVisit: RESEP } } });

    await vi.waitFor(
      () => {
        expect(btn.getAttribute('data-ext-farmasi-outbox')).toBeNull();
        expect(btn.getAttribute('aria-busy')).toBeNull();
        expect(badge?.getAttribute('data-ext-farmasi-outbox')).toBeNull();
        expect(badge?.getAttribute('aria-busy')).toBeNull();
      },
      { timeout: 2500 },
    );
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

  it('navigasi SPA ke resep lain: cache pusat resep lama tidak mewarnai resep baru', async () => {
    api.fetchFarmasiMarkBatch.mockImplementation(async (id: string) => {
      if (id === RESEP) return { 'farmasi-prb': true };
      // Resep baru: pusat menggantung — paint tidak boleh memakai cache lama.
      return new Promise<Record<string, boolean> | null>(() => undefined);
    });

    const btn = await bootFeature();
    await vi.waitFor(() => expect(btn.textContent).toContain('PRB'));

    const input = document.getElementById('id_resep') as HTMLInputElement;
    input.value = '999999';
    btn.click();
    const pop = document.getElementById('ext-farmasi-mark-popover') as HTMLElement;
    expect(pop.style.display).toBe('block');
    expect(popoverItems()[0].getAttribute('aria-checked')).toBe('false');
    expect(btn.textContent).toContain('Tandai Farmasi');
  });
});

describe('farmasiMarks DOM — Copy Resep', () => {
  const COPY = '777001';

  /** Stempel pusat "Y-m-d H:i:s" recent — TTL loadMarkMap hanya 30 hari. */
  function recentCentralStamp(msAgo = 60_000): string {
    const d = new Date(Date.now() - msAgo);
    const p = (n: number): string => String(n).padStart(2, '0');
    return (
      `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ` +
      `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`
    );
  }

  function copyBadgeText(): string {
    return document.querySelector('.halaman > .ext-farmasi-mark-wrap')?.textContent?.trim() ?? '';
  }

  async function bootCopyPrint(): Promise<void> {
    setUrl(`http://localhost/all-cetak/resep/cetak-copy-resep?id=${COPY}`);
    vi.resetModules();
    await import('../../src/features/farmasiMarks.js');
  }

  beforeEach(() => {
    document.body.innerHTML = '<div class="halaman"><h1>Salinan Resep</h1></div>';
  });

  it('mark lokal → badge langsung dipasang di .halaman', async () => {
    setMark('farmasi-prb', COPY, window.localStorage, Date.now(), false);
    await bootCopyPrint();

    await vi.waitFor(() => expect(copyBadgeText()).toBe('PRB'));
    const host = document.querySelector('.halaman');
    expect(host?.firstElementChild?.classList.contains('ext-farmasi-mark-wrap')).toBe(true);
  });

  it('tanpa mark lokal → label pusat (mark PC lain) dipasang + dicerminkan lokal', async () => {
    const centralFetch = vi.fn(async (url: unknown) => {
      const u = String(url);
      const marks = u.includes('/farmasi-prb/')
        ? { [COPY]: { marked_at: recentCentralStamp() } }
        : {};
      return { ok: true, status: 200, json: async () => ({ ok: true, marks }) };
    });
    vi.stubGlobal('fetch', centralFetch);

    await bootCopyPrint();
    await vi.waitFor(() => expect(copyBadgeText()).toBe('PRB'));
    expect(
      centralFetch.mock.calls.some(([u]) =>
        String(u).includes('/api/farmasi/mark/farmasi-prb/list'),
      ),
    ).toBe(true);
    expect(loadMarkMap('farmasi-prb')[COPY]?.fromCentral).toBe(true);
  });

  it('cermin basi: pusat menyatakan mark tidak ada → badge cermin lokal dilepas', async () => {
    // Cermin lokal (sisa fetch pusat sebelumnya) sudah terpasang di halaman.
    setMark('farmasi-prb', COPY, window.localStorage, Date.now(), true);
    // Tahan respons pusat agar urutan "badge ada dulu → pusat menjawab kosong"
    // deterministik (bukan balapan microtask saat import).
    let releaseCentral!: () => void;
    const gate = new Promise<void>((resolve) => {
      releaseCentral = resolve;
    });
    // Mock fetch untuk path multi-id: semua slug → fetchFarmasiMarkMapForIds.
    // Mulai "pending" sampai gate dilepas, lalu respons { marks: {} } agar badge hilang.
    const centralFetch = vi.fn(async (url: unknown) => {
      const u = String(url);
      // Bila url path multi-id → tunggu gate, lalu return marks kosong.
      if (u.includes('/farmasi/mark/') && u.includes('/list')) {
        await gate;
        return { ok: true, status: 200, json: async () => ({ ok: true, marks: {} }) };
      }
      // Fallback: respons biasa untuk path lain (bisa dipanggil mockFarmasiMarkBatch).
      return { ok: true, status: 200, json: async () => ({ ok: true }) };
    });
    vi.stubGlobal('fetch', centralFetch);

    await bootCopyPrint();
    await vi.waitFor(() => expect(copyBadgeText()).toBe('PRB'));

    // Pusat otoritatif: ketujuh slug sukses tanpa mark → cermin basi harus hilang.
    releaseCentral();
    await vi.waitFor(() => expect(document.querySelector('.ext-farmasi-mark-wrap')).toBeNull());
    // 7 kali: satu per slug pada resolusi pusat setelah releaseCentral.
    expect(centralFetch).toHaveBeenCalledTimes(7);
  });

  it('beforeprint memasang mark lokal yang baru ditambahkan', async () => {
    await bootCopyPrint();
    // Resolver pusat (offline) selesai = modul benar-benar sudah start.
    await vi.waitFor(() => expect(offlineFetch.mock.calls.length).toBeGreaterThanOrEqual(7));
    expect(copyBadgeText()).toBe('');

    setMark('farmasi-iter1', COPY, window.localStorage, Date.now(), false);
    window.dispatchEvent(new Event('beforeprint'));

    await vi.waitFor(() => expect(copyBadgeText()).toBe('ITER 1X'));
  });

  it('tanpa mark lokal maupun pusat → tidak ada badge (halaman identik)', async () => {
    await bootCopyPrint();
    await vi.waitFor(() => expect(offlineFetch.mock.calls.length).toBeGreaterThanOrEqual(7));
    await new Promise((r) => setTimeout(r, 0));
    expect(document.querySelector('.ext-farmasi-mark-wrap')).toBeNull();
  });

  it('copy resep tanpa root .halaman: blok tabel terluar jadi ext-print-root', async () => {
    document.querySelectorAll('style').forEach((st) => st.remove());
    document.body.innerHTML =
      '<div id="wrap"><table>' +
      '<tr><td>Nama Pasien</td><td>: PASIEN UJI</td></tr>' +
      '</table></div>';
    await bootCopyPrint();
    await vi.waitFor(() => {
      expect(document.querySelector('#wrap')?.classList.contains('ext-print-root')).toBe(true);
    });
    const css = document.getElementById('ext-resep-print-shell')?.textContent ?? '';
    expect(css).toContain('.ext-print-root');
  });

  it('copy resep: daftar obat markup .rx ikut di-rebuild', async () => {
    document.body.innerHTML =
      '<div class="halaman">' +
      '<div class="head-nota"><table>' +
      '<tr><td>Nama Pasien</td><td>: PASIEN UJI</td></tr>' +
      '</table></div>' +
      '<div class="rx"><span class="no">R/1</span>' +
      '<div class="isi">Obat A<div class="sig">1x1</div></div>' +
      '<span class="jml">Jml: 5</span></div>' +
      '</div>';
    await bootCopyPrint();
    await vi.waitFor(
      () => {
        expect(document.querySelector('.t-meds .med')?.textContent).toContain('Obat A');
      },
      { timeout: 3000, interval: 50 },
    );
    expect(document.querySelector('.t-title')?.textContent).toBe('Copy Resep');
  });

  it('copy resep tanpa daftar obat: shell A4 tetap dipasang', async () => {
    document.querySelectorAll('style').forEach((st) => st.remove());
    await bootCopyPrint();
    await vi.waitFor(() => {
      expect(document.getElementById('ext-resep-print-shell')).not.toBeNull();
    });
    const css = document.getElementById('ext-resep-print-shell')?.textContent ?? '';
    expect(css).toContain('@page{size:A4 portrait;margin:8mm}');
    expect(css).toContain('Times New Roman');
  });

  it('salinan resep: rebuild format global tanpa kotak tabel kosong', async () => {
    document.body.innerHTML =
      '<div class="halaman">' +
      '<center>SALINAN RESEP</center>' +
      '<div class="head-nota"><table>' +
      '<tr><td>No. Resep</td><td>: R2612-0096</td></tr>' +
      '<tr><td>No. RM</td><td>: 00006616</td></tr>' +
      '<tr><td>Unit Asal</td><td>: KLINIK JANTUNG</td></tr>' +
      '<tr><td>Nama Pasien</td><td>: PASIEN UJI</td></tr>' +
      '<tr><td>Jenis Kelamin</td><td>: Perempuan</td></tr>' +
      '<tr><td>Nama Dokter</td><td>: dr. Uji</td></tr>' +
      '<tr><td>SIP</td><td>: SIP1</td></tr>' +
      '<tr><td>Penjamin</td><td>: BPJS Kesehatan</td></tr>' +
      '<tr><td>Diagnosa</td><td>: Rheumatic heart disease</td></tr>' +
      '<tr><td>No.SEP</td><td>: 0082R0031</td></tr>' +
      '<tr><td>No.Kartu</td><td>: 0000160339893</td></tr>' +
      '<tr><td>Tanggal lahir</td><td>: 15/05/1974</td></tr>' +
      '</table></div>' +
      '<div class="head-nota"><table>' +
      '<tr><td>R/1</td><td>Lansoprazol Kapsul 30 mg Kapsul Jml. 7</td><td></td></tr>' +
      '<tr><td></td><td></td><td></td></tr>' +
      '<tr><td></td><td>1x1 pagi AC</td><td></td></tr>' +
      '<tr><td></td><td></td><td></td></tr>' +
      '<tr><td>R/2</td><td>Furosemid Tablet 40 mg Tablet Jml. 7</td><td></td></tr>' +
      '<tr><td></td><td>jika sesak AC pagi</td><td></td></tr>' +
      '</table></div>' +
      '<div class="display-blok footer">Pcc</div>' +
      '</div>';
    vi.stubGlobal('fetch', async () => ({ ok: false, status: 404, json: async () => ({}) }));
    setUrl('http://localhost/inventory/print/cetak-resep?id_resep=244889');
    vi.resetModules();
    await import('../../src/features/farmasiMarks.js');

    await vi.waitFor(
      () => {
        expect(document.querySelector('.halaman .t-head')).not.toBeNull();
      },
      { timeout: 3000, interval: 50 },
    );
    const host = document.querySelector('.halaman');
    expect(host?.firstElementChild?.classList.contains('t-head')).toBe(true);
    expect(document.querySelector('.t-antrian')).not.toBeNull();
    expect(host?.getAttribute('ext-salinan-proc')).toBe('1');
    // Rebuild kerangka telaah: daftar resep + kanan, tanpa tabel kosong copy.
    expect(document.querySelectorAll('.t-check')).toHaveLength(0);
    // Kotak PELAYANAN/HARGA/KETERANGAN telah dihapus dari salinan.
    expect(document.querySelectorAll('table.kotak')).toHaveLength(0);
    // Daftar obat hasil rebuild WAJIB ada (meds fixture terparse dari tabel).
    expect(document.querySelectorAll('.rx')).toHaveLength(2);
    expect(document.querySelector('.rx-judul')?.textContent).toBe('Daftar Resep');
    expect(host?.textContent).toContain('Lansoprazol');
    expect(host?.textContent).toContain('1x1 pagi AC');
    expect(document.querySelector('.t-admin')).toBeNull();
    expect(document.querySelector('.t-check')).toBeNull();
    // Kanan tidak ada karena kotak dihapus.
    expect(document.querySelector('.t-right')).toBeNull();
    // Bio data pasien | dokter: 1 container, 2 kartu kiri-kanan (pola copy).
    expect(document.querySelectorAll('.tm-meta-grid > .tm-card')).toHaveLength(2);
    expect(document.querySelectorAll('.tm-meta-grid .tm-row').length).toBeGreaterThan(4);
    // Judul native diganti judul global (posisi: di bawah mark).
    expect(document.querySelector('center')).toBeNull();
    const judulElement = document.querySelector('.judul');
    expect(judulElement?.textContent).toBe('Salinan Resep');
    // Kotak HTS (Paraf 1-4) & tanda tangan dokter dihapus dari salinan.
    expect(document.querySelector('.hts')).toBeNull();
    expect(document.querySelector('.dokter')).toBeNull();
    expect(document.querySelector('.bawah-kiri')).toBeNull();
    // Nilai info pasien & dokter tetap ada setelah rebuild.
    const native = host?.textContent ?? '';
    expect(native).toContain('PASIEN UJI');
    expect(native).toContain('dr. Uji');
    // Ukuran salinan mengikuti halaman telaah (A4, Times 9pt, margin 8mm).
    const css = document.getElementById('ext-resep-salinan-telaah')?.textContent ?? '';
    expect(css).toContain('@page{size:A4 portrait;margin:8mm}');
    expect(css).toContain('font-size:9pt');
    expect(css).toContain('Times New Roman');
  });

  it('salinan resep: data obat asli dipertahankan (tanpa dedupe) & kotak kosong hidden', async () => {
    document.body.innerHTML =
      '<div class="halaman">' +
      '<div class="head-nota"><table>' +
      '<tr><td>Nama Pasien</td><td>: PASIEN UJI</td></tr>' +
      '</table></div>' +
      '<div class="head-nota"><table>' +
      '<tr><td>R/1</td><td>Obat A</td><td>5</td><td></td></tr>' +
      '<tr><td>R/1</td><td>Obat A</td><td>5</td><td></td></tr>' +
      '<tr><td>R/2</td><td>Obat B</td><td>3</td><td></td></tr>' +
      '</table></div>' +
      '</div>';
    vi.stubGlobal('fetch', async () => ({ ok: false, status: 404, json: async () => ({}) }));
    setUrl('http://localhost/inventory/print/cetak-resep?id_resep=244889');
    vi.resetModules();
    await import('../../src/features/farmasiMarks.js');

    await vi.waitFor(
      () => {
        expect(document.querySelector('.halaman .t-head')).not.toBeNull();
      },
      { timeout: 3000, interval: 50 },
    );
    // Dua kemunculan R/1 yang sama tetap dicetak (data asli salinan).
    const rx = Array.from(document.querySelectorAll('.rx .no')).map((el) => el.textContent);
    expect(rx).toEqual(['R/1', 'R/1', 'R/2']);
    // Varian tabel 3 kolom (R/n | nama | jml): Jml sel ke-3 ikut terbaca.
    expect(document.querySelectorAll('.rx .jml')).toHaveLength(3);
    // Catakan: kotak PELAYANAN/HARGA/KETERANGAN telah dihapus, jadi tidak ada pengecekan hidden.
    expect(document.querySelectorAll('table.kotak')).toHaveLength(0);
  });

  it('salinan resep: seluruh biodata diambil dari telaah', async () => {
    document.body.innerHTML =
      '<div class="halaman">' +
      '<div class="head-nota"><table>' +
      '<tr><td>No. Resep</td><td>: R2612-0096</td></tr>' +
      '<tr><td>No. RM</td><td>: 00006616</td></tr>' +
      '<tr><td>Nama Pasien</td><td>: PASIEN UJI</td></tr>' +
      '<tr><td>Nama Dokter</td><td>: dr. Uji</td></tr>' +
      '<tr><td>No.SEP</td><td>: 0082R0031</td></tr>' +
      '<tr><td>No.Kartu</td><td>: 0000160339893</td></tr>' +
      '<tr><td>Alamat</td><td>: Jl. Uji 1</td></tr>' +
      '</table></div>' +
      '<div class="head-nota"><table>' +
      '<tr><td>R/1</td><td>Obat A</td><td>5</td><td></td></tr>' +
      '</table></div>' +
      '</div>';
    const telaahHtml =
      '<html><body><div class="pasien"><div>' +
      '<div class="row"><b>Tanggal Resep</b><span>:</span><span>22/12/2026</span></div>' +
      '<div class="row"><b>No. RM</b><span>:</span><span>0000999</span></div>' +
      '<div class="row"><b>Unit Asal</b><span>:</span><span>POLI ANAK</span></div>' +
      '<div class="row"><b>Nama Pasien</b><span>:</span><span>PASIEN TELAAH</span></div>' +
      '<div class="row"><b>Tanggal Lahir</b><span>:</span><span>01/02/2000</span></div>' +
      '<div class="row"><b>Berat Badan</b><span>:</span><span>70 Kg</span></div>' +
      '</div><div>' +
      '<div class="row"><b>Nama Dokter</b><span>:</span><span>dr. Telaah</span></div>' +
      '<div class="row"><b>SIP</b><span>:</span><span>SIP-T</span></div>' +
      '<div class="row"><b>Penjamin</b><span>:</span><span>UMUM</span></div>' +
      '<div class="row"><b>Diagnosa</b><span>:</span><span>D1</span></div>' +
      '<div class="row"><b>Riwayat Alergi</b><span>:</span><span>-</span></div>' +
      '<div class="row"><b>Iter</b><span>:</span><span></span></div>' +
      '</div></div></body></html>';
    vi.stubGlobal('fetch', async (url: unknown) => {
      const u = String(url);
      if (u.includes('telaah-resep-manap-new')) {
        return { ok: true, status: 200, text: async () => telaahHtml, json: async () => ({}) };
      }
      return { ok: false, status: 404, text: async () => '', json: async () => ({}) };
    });
    setUrl('http://localhost/inventory/print/cetak-resep?id_resep=244889');
    vi.resetModules();
    await import('../../src/features/farmasiMarks.js');

    // Grid awal = biodata kita, lalu diganti seluruhnya dengan biodata telaah.
    await vi.waitFor(
      () => {
        expect(document.querySelector('.tm-meta-grid')?.textContent).toContain('PASIEN TELAAH');
      },
      { timeout: 3000, interval: 50 },
    );
    const text = document.querySelector('.tm-meta-grid')?.textContent ?? '';
    expect(text).toContain('dr. Telaah');
    expect(text).toContain('POLI ANAK');
    expect(text).toContain('70 Kg');
    expect(text).toContain('22/12/2026');
    // Semua dari telaah: field pelengkap milik kita tidak ditambahkan.
    expect(text).not.toContain('No. SEP');
    expect(text).not.toContain('0082R0031');
    expect(text).not.toContain('No. Kartu');
    expect(text).not.toContain('Alamat');
    expect(text).not.toContain('No Resep');
    // Dua kolom: kiri pasien, kanan dokter.
    expect(document.querySelectorAll('.tm-meta-grid > .tm-card')).toHaveLength(2);
  });

  it('salinan resep: Diagnosa & SIP diisi dari data salinan bila telaah kosong', async () => {
    document.body.innerHTML =
      '<div class="halaman">' +
      '<div class="head-nota"><table>' +
      '<tr><td>Nama Pasien</td><td>: PASIEN UJI</td></tr>' +
      '<tr><td>SIP</td><td>: SIP-9</td></tr>' +
      '<tr><td>Diagnosa</td><td>: D-9</td></tr>' +
      '</table></div>' +
      '<div class="head-nota"><table>' +
      '<tr><td>R/1</td><td>Obat A</td><td>5</td><td></td></tr>' +
      '</table></div>' +
      '</div>';
    // Telaah tanpa baris Diagnosa/SIP.
    const telaahHtml =
      '<html><body><div class="pasien"><div>' +
      '<div class="row"><span>Nama Pasien</span><b>:</b><span>PASIEN TELAAH</span></div>' +
      '</div><div>' +
      '<div class="row"><span>Nama Dokter</span><b>:</b><span>dr. Telaah</span></div>' +
      '</div></div></body></html>';
    vi.stubGlobal('fetch', async (url: unknown) => {
      const u = String(url);
      if (u.includes('telaah-resep-manap-new')) {
        return { ok: true, status: 200, text: async () => telaahHtml, json: async () => ({}) };
      }
      return { ok: false, status: 404, text: async () => '', json: async () => ({}) };
    });
    setUrl('http://localhost/inventory/print/cetak-resep?id_resep=244889');
    vi.resetModules();
    await import('../../src/features/farmasiMarks.js');

    await vi.waitFor(
      () => {
        expect(document.querySelector('.tm-meta-grid')?.textContent).toContain('PASIEN TELAAH');
      },
      { timeout: 3000, interval: 50 },
    );
    const text = document.querySelector('.tm-meta-grid')?.textContent ?? '';
    // Nilai telaah tetap dipakai...
    expect(text).toContain('dr. Telaah');
    // ...dan Diagnosa/SIP yang tidak ada di telaah diisi dari data salinan.
    expect(text).toContain('Diagnosa');
    expect(text).toContain('D-9');
    expect(text).toContain('SIP');
    expect(text).toContain('SIP-9');
  });

  it('salinan resep: biodata .pasien native (span label) terbaca', async () => {
    // Struktur native cetak MORBIS: <span>Label</span><b>:</b><span>Nilai</span>.
    document.body.innerHTML =
      '<div class="halaman">' +
      '<div class="pasien"><div>' +
      '<div class="row"><span>Tanggal Resep</span><b>:</b><span>22/12/2026 00:02:09</span></div>' +
      '<div class="row"><span>No. RM</span><b>:</b><span>00057621</span></div>' +
      '<div class="row"><span>Penjamin</span><b>:</b><span>BPJS Kesehatan</span></div>' +
      '</div><div>' +
      '<div class="row"><span>Nama Pasien</span><b>:</b><span>AMILUDDIN</span></div>' +
      '<div class="row"><span>Nama Dokter</span><b>:</b><span>Dr. Karina</span></div>' +
      '</div></div>' +
      '<div class="head-nota"><table>' +
      '<tr><td>R/1</td><td>Obat A</td><td>5</td><td></td></tr>' +
      '</table></div>' +
      '</div>';
    vi.stubGlobal('fetch', async () => ({ ok: false, status: 404, json: async () => ({}) }));
    setUrl('http://localhost/inventory/print/cetak-resep?id_resep=244889');
    vi.resetModules();
    await import('../../src/features/farmasiMarks.js');

    await vi.waitFor(
      () => {
        expect(document.querySelector('.halaman .t-head')).not.toBeNull();
      },
      { timeout: 3000, interval: 50 },
    );
    const text = document.querySelector('.tm-meta-grid')?.textContent ?? '';
    expect(text).toContain('AMILUDDIN');
    expect(text).toContain('00057621');
    expect(text).toContain('Dr. Karina');
    expect(text).toContain('BPJS Kesehatan');
  });

  it('copy resep: biodata juga disinkronkan dari telaah', async () => {
    document.body.innerHTML =
      '<div class="halaman">' +
      '<div class="head-nota"><table>' +
      '<tr><td>Nama Pasien</td><td>: PASIEN UJI</td></tr>' +
      '</table></div>' +
      '<div class="head-nota"><table>' +
      '<tr><td>R/1</td><td>Obat A</td><td>5</td><td></td></tr>' +
      '</table></div>' +
      '</div>';
    const telaahHtml =
      '<html><body><div class="pasien"><div>' +
      '<div class="row"><span>Nama Pasien</span><b>:</b><span>PASIEN TELAAH</span></div>' +
      '</div><div>' +
      '<div class="row"><span>Nama Dokter</span><b>:</b><span>dr. Telaah</span></div>' +
      '</div></div></body></html>';
    vi.stubGlobal('fetch', async (url: unknown) => {
      const u = String(url);
      if (u.includes('telaah-resep-manap-new')) {
        return { ok: true, status: 200, text: async () => telaahHtml, json: async () => ({}) };
      }
      return { ok: false, status: 404, text: async () => '', json: async () => ({}) };
    });
    setUrl('http://localhost/all-cetak/resep/cetak-copy-resep?id=244889');
    vi.resetModules();
    await import('../../src/features/farmasiMarks.js');

    await vi.waitFor(
      () => {
        expect(document.querySelector('.tm-meta-grid')?.textContent).toContain('PASIEN TELAAH');
      },
      { timeout: 3000, interval: 50 },
    );
    expect(document.querySelector('.tm-meta-grid')?.textContent).toContain('dr. Telaah');
  });

  it('salinan resep: mark farmasi tampil di ATAS judul lembar', async () => {
    document.body.innerHTML =
      '<div class="halaman">' +
      '<div class="head-nota"><table>' +
      '<tr><td>Nama Pasien</td><td>: PASIEN UJI</td></tr>' +
      '</table></div>' +
      '</div>';
    setMark('farmasi-prb', '244889', window.localStorage, Date.now(), false);
    vi.stubGlobal('fetch', async () => ({ ok: false, status: 404, json: async () => ({}) }));
    setUrl('http://localhost/inventory/print/cetak-resep?id_resep=244889');
    vi.resetModules();
    await import('../../src/features/farmasiMarks.js');

    const host = document.querySelector('.halaman');
    await vi.waitFor(
      () => {
        expect(host?.querySelector('.ext-farmasi-mark-wrap')).not.toBeNull();
      },
      { timeout: 3000, interval: 50 },
    );
    const order = Array.from(host?.children ?? []).map((el) =>
      el.classList.contains('t-head')
        ? 'head'
        : el.classList.contains('ext-farmasi-mark-wrap')
          ? 'mark'
          : el.classList.contains('t-title')
            ? 'title'
            : 'other',
    );
    expect(order.indexOf('mark')).toBeGreaterThan(order.indexOf('head'));
    expect(order.indexOf('mark')).toBeLessThan(order.indexOf('title'));
  });

  it('salinan resep tanpa obat terpars → header + metadata global, tanpa daftar obat', async () => {
    document.body.innerHTML =
      '<div class="halaman">' +
      '<center>SALINAN RESEP</center>' +
      '<div class="head-nota"><table>' +
      '<tr><td>Nama Pasien</td><td>: PASIEN UJI</td></tr>' +
      '</table></div>' +
      '</div>';
    vi.stubGlobal('fetch', async () => ({ ok: false, status: 404, json: async () => ({}) }));
    setUrl('http://localhost/inventory/print/cetak-resep?id_resep=244889');
    vi.resetModules();
    await import('../../src/features/farmasiMarks.js');

    await vi.waitFor(
      () => {
        expect(document.querySelector('.halaman .t-head')).not.toBeNull();
      },
      { timeout: 3000, interval: 50 },
    );
    expect(document.querySelector('center')).toBeNull();
    expect(document.querySelector('.t-title')?.textContent).toBe('Salinan Resep');
    expect(document.querySelector('.tm-meta-grid')?.textContent).toContain('PASIEN UJI');
    expect(document.querySelector('.t-meds')).toBeNull();
  });

  it('salinan resep tanpa root cetak (body-only) → header TIDAK disuntik, konten native utuh, mark fallback tetap dicoba', async () => {
    document.body.innerHTML =
      '<center>SALINAN RESEP</center>' +
      '<div class="head-nota"><table>' +
      '<tr><td>Nama Pasien</td><td>: PASIEN UJI</td></tr>' +
      '</table></div>';
    vi.stubGlobal('fetch', async () => ({ ok: false, status: 404, json: async () => ({}) }));
    setUrl('http://localhost/inventory/print/cetak-resep?id_resep=244889');
    vi.resetModules();
    await import('../../src/features/farmasiMarks.js');

    // Beri kesempatan alur async (resolusi label mark) berjalan sebelum menegaskan.
    await new Promise((r) => setTimeout(r, 0));
    // Tidak ada rebuild header/layout.
    expect(document.querySelector('.t-head')).toBeNull();
    // Tanpa mark tersimpan, badge tidak boleh muncul.
    expect(document.querySelector('.ext-farmasi-mark-wrap')).toBeNull();
    // Fallback mark diproses (marker boleh ada), tapi konten native tetap utuh.
    expect(document.querySelector('center')?.textContent).toBe('SALINAN RESEP');
    expect(document.querySelector('.head-nota')?.textContent).toContain('PASIEN UJI');
  });

  it('struktur native dikenali → rebuild format global (header + obat dedupe)', async () => {
    document.body.innerHTML =
      '<div class="halaman">' +
      '<table>' +
      '<tr><td>Tanggal Resep</td><td>: 15/12/2026</td></tr>' +
      '<tr><td>No. RM</td><td>: 0001</td></tr>' +
      '<tr><td>Nama Pasien</td><td>: PASIEN UJI</td></tr>' +
      '<tr><td>Nama Dokter</td><td>: dr. Uji</td></tr>' +
      '<tr><td>Unit Asal</td><td>: POLI UJI</td></tr>' +
      '<tr><td>SIP</td><td>: SIP1</td></tr>' +
      '<tr><td>Penjamin</td><td>: BPJS</td></tr>' +
      '<tr><td>Diagnosa</td><td>: Hipertensi</td></tr>' +
      '</table>' +
      '<table>' +
      '<tr><td>R/1</td><td></td><td></td></tr>' +
      '<tr><td></td><td>Amlodipin Tablet 10 Mg Dosis: 1/1 Jml: 30</td><td></td></tr>' +
      '<tr><td></td><td>1x10 mg malam</td><td></td></tr>' +
      '<tr><td>R/1</td><td></td><td></td></tr>' +
      '<tr><td></td><td>Amlodipin Tablet 10 Mg Dosis: 1/1 Jml: 30</td><td></td></tr>' +
      '<tr><td></td><td>1x10 mg malam</td><td></td></tr>' +
      '<tr><td>R/2</td><td></td><td></td></tr>' +
      '<tr><td></td><td>Candesartan Tablet 16 mg Dosis: 1/1 Jml: 30</td><td></td></tr>' +
      '<tr><td></td><td>1x16 mg malam</td><td></td></tr>' +
      '</tbody></table>' +
      '</div>';
    vi.stubGlobal('fetch', async () => ({ ok: false, status: 404, json: async () => ({}) }));

    await bootCopyPrint();

    await vi.waitFor(() => expect(document.querySelector('.halaman .t-head')).not.toBeNull());
    expect(document.querySelector('.t-antrian')).not.toBeNull();
    const medsText = document.querySelector('.t-meds')?.textContent ?? '';
    expect(document.querySelectorAll('.t-meds .med')).toHaveLength(2);
    expect(medsText.match(/R\/1/g)).toHaveLength(1);
    // Jml kini span terpisah (pojok kanan), bukan teks ", Jml: …" di baris nama.
    expect(medsText).toContain('Amlodipin Tablet 10 Mg Dosis: 1/1');
    expect(medsText).toContain('Candesartan Tablet 16 mg Dosis: 1/1');
    expect(document.querySelectorAll('.t-meds .med-jml')).toHaveLength(2);
    expect(document.body.textContent).toContain('dr. Uji');
    expect(document.body.textContent).toContain('Hipertensi');
  });

  it('rebuild: dedupe key non-berurutan & baris "Jml: 30" tidak mengosongkan nama', async () => {
    document.body.innerHTML =
      '<div class="halaman">' +
      '<table>' +
      '<tr><td>Nama Pasien</td><td>: PASIEN UJI</td></tr>' +
      '</table>' +
      '<table>' +
      '<tr><td>R/1</td><td></td></tr>' +
      '<tr><td></td><td>Amlodipin Tablet 10 mg</td></tr>' +
      '<tr><td></td><td>Jml: 30</td></tr>' +
      '<tr><td></td><td>1x1 pagi</td></tr>' +
      '<tr><td>R/2</td><td></td></tr>' +
      '<tr><td></td><td>Candesartan Tablet 16 mg</td></tr>' +
      '<tr><td></td><td>1x1 malam</td></tr>' +
      '<tr><td>R/1</td><td></td></tr>' +
      '<tr><td></td><td>Amlodipin Tablet 10 mg</td></tr>' +
      '<tr><td></td><td>Jml: 30</td></tr>' +
      '<tr><td></td><td>1x1 pagi</td></tr>' +
      '</table>' +
      '</div>';
    vi.stubGlobal('fetch', async () => ({ ok: false, status: 404, json: async () => ({}) }));
    await bootCopyPrint();

    await vi.waitFor(() => expect(document.querySelector('.halaman .t-head')).not.toBeNull());
    const meds = Array.from(document.querySelectorAll('.t-meds .med'));
    // R/1 muncul lagi TIDAK berurutan dengan R/2 di tengah → tetap satu.
    expect(meds).toHaveLength(2);
    expect(meds[0].textContent).toContain('Amlodipin Tablet 10 mg');
    expect(meds[0].textContent).toContain('Jml: 30');
    expect(meds[0].textContent).toContain('1x1 pagi');
    expect(meds[1].textContent).toContain('Candesartan Tablet 16 mg');
    // Body tetap sebelum format global agar cascade header benar.
    const ids = Array.from(document.head.querySelectorAll('style')).map((s) => s.id);
    expect(ids.indexOf('ext-resep-print-body-style')).toBeLessThan(
      ids.indexOf('ext-resep-print-format-style'),
    );
  });

  it('rebuild: kepala tabel admin diambil dari tabel resep-item kedua di host', async () => {
    document.body.innerHTML =
      '<div class="halaman">' +
      '<table><tr><td>Nama Pasien</td><td>: PASIEN UJI</td></tr></table>' +
      '<table class="resep-item"><tr><td>R/1</td><td>Obat A</td><td>1</td><td></td></tr></table>' +
      '<table class="resep-item"><tr><td>Hitung</td><td>Timbang</td><td>Kemas</td></tr></table>' +
      '</div>';
    vi.stubGlobal('fetch', async () => ({ ok: false, status: 404, json: async () => ({}) }));
    await bootCopyPrint();

    await vi.waitFor(() => expect(document.querySelector('.halaman .t-head')).not.toBeNull());
    const heads = Array.from(
      document.querySelectorAll('table.t-admin:not(.t-lampiran) thead th'),
    ).map((th) => th.textContent);
    expect(heads).toEqual(['Hitung', 'Timbang', 'Kemas', 'Paraf']);
  });

  it('salinan resep berakar .page: di-rebuild dengan format global', async () => {
    document.body.innerHTML =
      '<div class="page">' +
      '<table><tr><td>Nama Pasien</td><td>: PASIEN UJI</td></tr></table>' +
      '<table>' +
      '<tr><td>R/1</td><td>Obat A</td><td>5</td><td></td></tr>' +
      '</table>' +
      '</div>';
    vi.stubGlobal('fetch', async () => ({ ok: false, status: 404, json: async () => ({}) }));
    setUrl('http://localhost/inventory/print/cetak-resep?id_resep=244889');
    vi.resetModules();
    await import('../../src/features/farmasiMarks.js');

    await vi.waitFor(
      () => {
        expect(document.querySelector('.page .t-head')).not.toBeNull();
      },
      { timeout: 3000, interval: 50 },
    );
    // Rebuild penuh dengan kerangka telaah.
    // Catatan: kotak PELAYANAN/HARGA/KETERANGAN telah dihapus dari salinan .page.
    expect(document.querySelectorAll('.page table.kotak')).toHaveLength(0);
    expect(document.querySelector('.rx-judul')?.textContent).toBe('Daftar Resep');
    expect(document.querySelector('.tm-meta-grid')?.textContent).toContain('PASIEN UJI');
    expect(document.querySelector('.page')?.getAttribute('ext-salinan-proc')).toBe('1');
    expect(document.querySelector('.judul')?.textContent).toBe('Salinan Resep');
  });

  it('salinan markup .rx racikan: bahan & Jml total ter-parse benar', async () => {
    document.body.innerHTML =
      '<div class="halaman">' +
      '<div class="head-nota"><table><tr><td>Nama Pasien</td><td>: PASIEN UJI</td></tr></table></div>' +
      '<div class="rx"><span class="no">R/1</span><div class="isi">' +
      '<div class="racik-meta"><div class="racik-item"><span>Obat Racik A</span><span class="jml">Jml: 2</span></div>' +
      '<div class="racik-item"><span>Obat Racik B</span><span class="jml">Jml: 3</span></div></div>' +
      '<div class="sig">3x1</div></div><span class="jml">Jml: 1</span></div>' +
      '</div>';
    vi.stubGlobal('fetch', async () => ({ ok: false, status: 404, json: async () => ({}) }));
    setUrl('http://localhost/inventory/print/cetak-resep?id_resep=244889');
    vi.resetModules();
    await import('../../src/features/farmasiMarks.js');

    await vi.waitFor(() => expect(document.querySelector('.halaman .t-head')).not.toBeNull(), {
      timeout: 3000,
      interval: 50,
    });
    const items = Array.from(document.querySelectorAll('.rx .racik-item'));
    expect(items).toHaveLength(2);
    expect(items[0].textContent).toContain('Obat Racik A');
    expect(items[0].querySelector('.jml')?.textContent).toContain('2');
    expect(items[1].textContent).toContain('Obat Racik B');
    // Jml total (.jml anak langsung .rx) adalah "1" — bukan Jml bahan pertama.
    expect(document.querySelector('.rx > .jml')?.textContent).toContain('1');
    expect(document.querySelector('.rx .sig')?.textContent).toContain('3x1');
  });

  it('copy tanpa root .halaman/.page: badge dipasang di dalam blok tabel ext-print-root', async () => {
    document.querySelectorAll('style').forEach((st) => st.remove());
    document.body.innerHTML =
      '<div id="wrap"><table>' +
      '<tr><td>Nama Pasien</td><td>: PASIEN UJI</td></tr>' +
      '</table></div>';
    setMark('farmasi-prb', COPY, window.localStorage, Date.now(), false);
    await bootCopyPrint();

    await vi.waitFor(() => {
      expect(document.querySelector('#wrap .ext-farmasi-mark')?.textContent).toBe('PRB');
    });
    expect(document.getElementById('wrap')?.classList.contains('ext-print-root')).toBe(true);
  });
});
