// Self-check: penerimaanAntrolCetak — wrap no_antrian, resolve ID antrian, extractShift.
// Jalankan: node tests/unit/penerimaan-antrol-cetak.selfcheck.mjs
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const calls = { fetched: [], opened: [], alerts: [], issue: [], codes: [], enqueues: [] };

function makeCell(html) {
  const btn = {
    outerHTML: '<button class="btn btn-warning">No. Antrian</button>',
    attrs: {},
    getAttribute: (a) => (a in btn.attrs ? btn.attrs[a] : null),
    setAttribute: (a, v) => {
      btn.attrs[a] = v;
    },
    hasAttribute: (a) => a in btn.attrs,
  };
  const el = { innerHTML: html, attrs: {}, textContent: html.replace(/<[^>]+>/g, ' ') };
  el.hasAttribute = (a) => a in el.attrs;
  el.querySelector = () => btn;
  el.setAttribute = (a, v) => {
    el.attrs[a] = v;
  };
  el.appendChild = (child) => {
    el.innerHTML = '';
    el.children = [child];
    return child;
  };
  el.children = [];
  return el;
}
const antrianCell = makeCell(
  'UT-001<br> Shift : ML <button class="btn btn-warning">No. Antrian</button>',
);
const tr = { id: '206825', querySelectorAll: () => [null, null, antrianCell] };

const sandbox = {
  console,
  window: {},
  setTimeout: () => {},
  clearTimeout: () => {},
  setInterval: () => 0,
  clearInterval: () => {},
  AbortController,
  chrome: {
    storage: { local: { get: async () => ({}), set: async () => {} } },
    runtime: {
      lastError: undefined,
      sendMessage: (_msg, cb) => {
        if (cb) cb({ ok: true, status: 422, contentType: 'application/json', data: {} });
      },
    },
  },
  MutationObserver: class {
    observe() {}
    disconnect() {}
  },
  document: {
    readyState: 'complete',
    querySelector: (sel) => (sel === 'tr[id="206825"]' ? tr : null),
    querySelectorAll: (sel) => (sel === 'tr[id]' ? [tr] : []),
    body: {},
    addEventListener() {},
  },
  alert: (m) => calls.alerts.push(m),
  fetch: async (url, init) => {
    calls.fetched.push({ url: String(url), init });
    const u = String(url);
    if (u.includes('data-resep-new')) {
      return new sandbox.Response(
        JSON.stringify({
          ID_VISIT: '190919',
          ID_PASIEN: '49713',
          NAMA_PAS: 'ALZIO',
          WAKTU_PENGAJUAN: '2026-08-10 09:36:34',
          DOKTER: 'dr. X',
          UNIT_TUJUAN_DEPO: 'DEPO RAJAL',
        }),
        { status: 200 },
      );
    }
    if (u.includes('list-antrian-v2')) {
      return new sandbox.Response(
        JSON.stringify([
          {
            ID: '190919',
            ID_PASIEN: '49713',
            WAKTU: '2026-08-10 09:36:34',
            JENIS: 'racik',
            KODE: 'UT',
            NOMOR: '1',
            NAMA_PASIEN: 'ALZIO',
          },
        ]),
        { status: 200 },
      );
    }
    if (u.includes('/api/queue/events')) {
      try {
        calls.enqueues.push(JSON.parse(String(init?.body ?? '{}')));
      } catch {
        calls.enqueues.push({});
      }
      return new sandbox.Response(
        JSON.stringify({ ok: true, created: true, queue: { queue_number: 'T-01' } }),
        { status: 200 },
      );
    }
    if (u.includes('antrol/search')) return new sandbox.Response('ok', { status: 200 });
    return new sandbox.Response('notfound', { status: 404 });
  },
  Response: class {
    constructor(body, init) {
      this.body = body;
      this.ok = (init?.status ?? 200) < 400;
      this.status = init?.status ?? 200;
    }
    async json() {
      return JSON.parse(this.body);
    }
  },
};
sandbox.window.open = (u) => {
  calls.opened.push(String(u));
  return {
    document: { write: () => {}, close: () => {} },
    focus: () => {},
    print: () => {},
    close: () => {},
  };
};
sandbox.window.setTimeout = () => {};
sandbox.window.setInterval = () => 0;
sandbox.window.clearInterval = () => {};
sandbox.window.no_antrian = (id) => {
  calls.opened.push('orig:' + id);
};
sandbox.window.postMessage = (msg) => {
  if (msg.type === 'QUEUE_ASSIGN_ONE') calls.issue.push([{ id: msg.id, jenis: msg.jenis }]);
  if (msg.type === 'QUEUE_GET_CODE') calls.codes.push(msg.id);
};
sandbox.window.addEventListener = () => {};

const msgListeners = [];
sandbox.window.addEventListener = (type, fn) => {
  if (type === 'message') msgListeners.push(fn);
};
sandbox.window.removeEventListener = (type, fn) => {
  const i = msgListeners.indexOf(fn);
  if (i >= 0) msgListeners.splice(i, 1);
};

const code = readFileSync(
  new URL('../../dist/features/penerimaanAntrolCetak.js', import.meta.url),
  'utf8',
);
vm.runInNewContext(code, sandbox, { filename: 'penerimaanAntrolCetak.js' });

// 1. wrap no_antrian terpasang
{
  const g = sandbox.window.no_antrian;
  assert.equal(typeof g, 'function', 'no_antrian harus ter-wrap');
  assert.equal(g.__ext, true, 'tanda __ext ada');
}

// 1b. load: TIDAK ada konversi tombol jadi Cetak Kembali / sanitize — sel & tombol asli utuh
{
  assert.equal(antrianCell.innerHTML.includes('UT-001'), true, 'nomor native tetap tampil (Model A)');
  assert.equal(antrianCell.innerHTML.includes('No. Antrian'), true, 'tombol asli tetap "No. Antrian"');
  assert.equal(
    antrianCell.innerHTML.includes('Cetak Kembali'),
    false,
    'tombol TIDAK diubah jadi Cetak Kembali saat load',
  );
}

// 2. handler: fetch data → antrol → check_antrian → ENQUEUE app → kartu
{
  // ENQUEUE ke app kini via fetch POST /api/queue/events — distub di fetch
  // sandbox di atas (calls.enqueues, balas queue_number T-01).

  const waitFor = async (fn, label, ms = 3000) => {
    const t0 = Date.now();
    while (Date.now() - t0 < ms) {
      if (fn()) return;
      await new Promise((r) => setTimeout(r, 10));
    }
    assert.fail('timeout menunggu ' + label);
  };

  sandbox.window.no_antrian('206825');
  await waitFor(() => calls.fetched.some((f) => f.url.includes('antrol/search')), 'POST antrol');
  await waitFor(() => calls.opened.length > 0, 'kartu dibuka');

  assert.ok(
    calls.fetched.some((f) => f.url.includes('data-resep-new')),
    'fetch data-resep-new',
  );
  assert.ok(
    calls.fetched.some((f) => f.url.includes('antrol/search')),
    'POST antrol',
  );
  assert.ok(
    calls.fetched.some((f) => f.url.includes('list-antrian-v2')),
    'fetch check_antrian',
  );
  assert.equal(calls.enqueues.length, 1, 'ENQUEUE ke app dipanggil sekali');
  assert.equal(calls.enqueues[0].event, 'ENQUEUE', 'event ENQUEUE');
  assert.equal(calls.enqueues[0].payload.idVisit, '190919', 'idVisit dari data-resep-new');
  assert.equal(calls.enqueues[0].resep_id, '206825', 'resep_id benar');
  assert.equal('queue_number' in calls.enqueues[0], false, 'queue_number tidak dikirim (app assign)');
  assert.equal(calls.opened.length, 1, 'kartu dibuka');
  assert.equal(antrianCell.innerHTML.includes('T-01'), true, 'kolom No Antrian = T-01');
  assert.equal(antrianCell.innerHTML.includes('Shift : ML'), true, 'shift dipertahankan');
  assert.equal(antrianCell.hasAttribute('data-ext-code'), true, 'data-ext-code ditandai');
  assert.equal(
    antrianCell.innerHTML.includes('Cetak Kembali'),
    false,
    'tombol di sel TIDAK diubah jadi Cetak Kembali',
  );
  assert.equal(
    antrianCell.innerHTML.includes('No. Antrian'),
    true,
    'tombol asli "No. Antrian" dipertahankan di sel',
  );
}

console.log('PASS: penerimaan-antrol-cetak OK (2 skenario)');
