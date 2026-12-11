// Self-check: penerimaanAntrolCetak — wrap no_antrian, resolve ID antrian, extractShift.
// Jalankan: node tests/unit/penerimaan-antrol-cetak.selfcheck.mjs
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const calls = { fetched: [], opened: [], alerts: [], issue: [], codes: [], enqueues: [], cards: [] };
// Kontrol stub data-resep-new utk skenario kegagalan/kosong (di-reset tiap skenario pakai).
let failDataResep = false;
let emptyDataResep = false;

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
  el.getAttribute = (a) => (a in el.attrs ? el.attrs[a] : null);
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
      if (failDataResep) return new sandbox.Response('err', { status: 500 });
      if (emptyDataResep) return new sandbox.Response(JSON.stringify({}), { status: 200 });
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
    document: { write: (h) => calls.cards.push(String(h)), close: () => {} },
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

const waitFor = async (fn, label, ms = 3000) => {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    if (fn()) return;
    await new Promise((r) => setTimeout(r, 10));
  }
  assert.fail('timeout menunggu ' + label);
};
const countFetched = (substr) => calls.fetched.filter((f) => f.url.includes(substr)).length;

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

// 3. klik ulang setelah sukses: sel sudah T-01 + data-ext-code → cetak ulang kartu,
//    TANPA POST antrol tambahan, TANPA ENQUEUE tambahan, tanpa alert "belum terbit"
{
  // simulasi teks sel persis seperti browser setelah handler klik pertama memperbaruinya
  antrianCell.textContent = 'T-01 Shift : ML No. Antrian';
  assert.equal(antrianCell.getAttribute('data-ext-code'), 'T-01', 'data-ext-code dari klik pertama');
  const snap = {
    antrol: countFetched('antrol/search'),
    enq: calls.enqueues.length,
    opened: calls.opened.length,
    alerts: calls.alerts.length,
    cards: calls.cards.length,
  };
  sandbox.window.no_antrian('206825');
  await waitFor(() => calls.opened.length > snap.opened, 'kartu cetak ulang dibuka');
  assert.equal(countFetched('antrol/search'), snap.antrol, 'klik ulang: TIDAK ada POST antrol tambahan');
  assert.equal(calls.enqueues.length, snap.enq, 'klik ulang: TIDAK ada ENQUEUE tambahan');
  assert.equal(calls.alerts.length, snap.alerts, 'klik ulang: tidak ada alert (termasuk "belum terbit")');
  assert.equal(calls.cards.length, snap.cards + 1, 'klik ulang: kartu terbit lagi');
  assert.equal(
    calls.cards[calls.cards.length - 1].includes('T-01'),
    true,
    'kartu cetak ulang berisi code T-01',
  );
  assert.equal(antrianCell.innerHTML.includes('Cetak Kembali'), false, 'tombol tetap bukan Cetak Kembali');
}

// 4. deteksi via TEKS sel saja: sel berisi nomor app R-xx TANPA data-ext-code →
//    cetak ulang kartu, tanpa POST antrol. BUKAN simulasi reload — reload sungguhan
//    me-render ulang HTML server (UT-xxx, tanpa atribut); lihat skenario 5.
{
  delete antrianCell.attrs['data-ext-code'];
  delete antrianCell.attrs['data-ext-resep'];
  antrianCell.textContent = 'R-07 Shift : AB No. Antrian';
  antrianCell.innerHTML = 'R-07<br>Shift : AB<br><button class="btn btn-warning">No. Antrian</button>';
  assert.equal(antrianCell.hasAttribute('data-ext-code'), false, 'tanpa data-ext-code (cabang teks)');
  const snap = {
    antrol: countFetched('antrol/search'),
    enq: calls.enqueues.length,
    opened: calls.opened.length,
    alerts: calls.alerts.length,
    cards: calls.cards.length,
  };
  sandbox.window.no_antrian('206825');
  await waitFor(() => calls.opened.length > snap.opened, 'kartu R-07 dibuka');
  assert.equal(countFetched('antrol/search'), snap.antrol, 'tanpa data-ext-code: TIDAK ada POST antrol tambahan');
  assert.equal(calls.enqueues.length, snap.enq, 'tanpa data-ext-code: TIDAK ada ENQUEUE tambahan');
  assert.equal(calls.alerts.length, snap.alerts, 'tanpa data-ext-code: tidak ada alert "belum terbit"');
  assert.equal(calls.cards.length, snap.cards + 1, 'tanpa data-ext-code: kartu terbit');
  assert.equal(
    calls.cards[calls.cards.length - 1].includes('R-07'),
    true,
    'kartu berisi code R-07 dari teks sel',
  );
}

// 5. reload sungguhan: sel di-reset ke HTML server (teks UT-xxx native, TANPA
//    data-ext-code, tanpa teks T/R — atribut extension hanya in-memory di DOM,
//    tidak persist) → alur penuh terjadi lagi: POST antrol + ENQUEUE tercatat
//    (ter-dedup backend). Ini perilaku reload yang sebenarnya.
{
  delete antrianCell.attrs['data-ext-code'];
  delete antrianCell.attrs['data-ext-resep'];
  antrianCell.textContent = 'UT-001 Shift : ML No. Antrian';
  antrianCell.innerHTML =
    'UT-001<br> Shift : ML <button class="btn btn-warning">No. Antrian</button>';
  assert.equal(antrianCell.hasAttribute('data-ext-code'), false, 'reload: data-ext-code hilang');
  assert.equal(/\b[TR]-\d+\b/.test(antrianCell.textContent), false, 'reload: teks tanpa pola T/R-xx');
  const snap = {
    antrol: countFetched('antrol/search'),
    enq: calls.enqueues.length,
    alerts: calls.alerts.length,
  };
  sandbox.window.no_antrian('206825');
  await waitFor(() => calls.enqueues.length > snap.enq, 'ENQUEUE pasca-reload');
  assert.equal(countFetched('antrol/search'), snap.antrol + 1, 'reload: POST antrol terjadi lagi');
  assert.equal(calls.enqueues.length, snap.enq + 1, 'reload: ENQUEUE terjadi lagi');
  assert.equal(calls.alerts.length, snap.alerts, 'reload: tidak ada alert');
}

// 6. cabang atribut MANDIRI: data-ext-code='T-09' tetapi teks sel TIDAK berpola
//    nomor app → tetap jalur cetak ulang (tanpa POST/ENQUEUE), kartu berisi T-09.
//    Mutasi "hapus cek hasAttribute('data-ext-code')" WAJIB membuat skenario ini FAIL
//    (alur penuh akan POST+ENQUEUE dan kartu berisi T-01 dari stub, bukan T-09).
{
  antrianCell.setAttribute('data-ext-code', 'T-09');
  antrianCell.textContent = 'No. Antrian';
  antrianCell.innerHTML = '<button class="btn btn-warning">No. Antrian</button>';
  assert.equal(
    /\b[TR]-\d+\b/.test(antrianCell.textContent),
    false,
    'prasyarat: teks sel tanpa pola nomor app (cabang teks tak bisa menopang)',
  );
  const snap = {
    antrol: countFetched('antrol/search'),
    enq: calls.enqueues.length,
    opened: calls.opened.length,
    alerts: calls.alerts.length,
    cards: calls.cards.length,
  };
  sandbox.window.no_antrian('206825');
  await waitFor(() => calls.opened.length > snap.opened, 'kartu T-09 dibuka');
  assert.equal(countFetched('antrol/search'), snap.antrol, 'cabang atribut: TIDAK ada POST antrol tambahan');
  assert.equal(calls.enqueues.length, snap.enq, 'cabang atribut: TIDAK ada ENQUEUE tambahan');
  assert.equal(calls.alerts.length, snap.alerts, 'cabang atribut: tidak ada alert');
  assert.equal(calls.cards.length, snap.cards + 1, 'cabang atribut: kartu terbit');
  assert.equal(
    calls.cards[calls.cards.length - 1].includes('T-09'),
    true,
    'cabang atribut: kartu berisi code T-09 dari data-ext-code',
  );
}

// 7. fetch gagal pada jalur cetak ulang → ISI alert persis pesan cetak ulang
//    (bukan "Gagal mengantrikan")
{
  antrianCell.setAttribute('data-ext-code', 'T-09');
  antrianCell.textContent = 'No. Antrian';
  failDataResep = true;
  const snap = {
    antrol: countFetched('antrol/search'),
    alerts: calls.alerts.length,
    opened: calls.opened.length,
  };
  sandbox.window.no_antrian('206825');
  await waitFor(() => calls.alerts.length > snap.alerts, 'alert gagal cetak ulang');
  failDataResep = false;
  assert.equal(
    calls.alerts[calls.alerts.length - 1],
    '[MORBIS Ext] Gagal cetak ulang: data-resep-new HTTP 500',
    'isi alert cetak-ulang-gagal (prefix + frasa)',
  );
  assert.equal(countFetched('antrol/search'), snap.antrol, 'gagal cetak ulang: tidak ada POST antrol');
  assert.equal(calls.opened.length, snap.opened, 'gagal cetak ulang: kartu tidak dibuka');
}

// 8. cabang pesan sudah-diantrikan: atribut ada tapi kosong & teks tanpa pola
//    nomor app → ISI alert persis, tanpa POST/kartu
{
  antrianCell.setAttribute('data-ext-code', '');
  antrianCell.textContent = 'No. Antrian';
  const snap = {
    antrol: countFetched('antrol/search'),
    enq: calls.enqueues.length,
    opened: calls.opened.length,
    alerts: calls.alerts.length,
  };
  sandbox.window.no_antrian('206825');
  await waitFor(() => calls.alerts.length > snap.alerts, 'alert sudah diantrikan');
  assert.equal(
    calls.alerts[calls.alerts.length - 1],
    '[MORBIS Ext] Resep sudah diantrikan. Cetak ulang tidak tersedia.',
    'isi alert sudah-diantrikan (prefix + frasa)',
  );
  assert.equal(countFetched('antrol/search'), snap.antrol, 'sudah diantrikan: tidak ada POST antrol');
  assert.equal(calls.enqueues.length, snap.enq, 'sudah diantrikan: tidak ada ENQUEUE');
  assert.equal(calls.opened.length, snap.opened, 'sudah diantrikan: kartu tidak dibuka');
}

// 9. ID_VISIT kosong TAPI sudah terantri (teks T-05) → jalur cetak ulang tetap
//    jalan (tidak throw), kartu terbit dengan data seadanya, tanpa POST/ENQUEUE
{
  delete antrianCell.attrs['data-ext-code'];
  delete antrianCell.attrs['data-ext-resep'];
  antrianCell.textContent = 'T-05 Shift : ML No. Antrian';
  emptyDataResep = true; // data-resep-new balas {} → ID_VISIT kosong
  const snap = {
    antrol: countFetched('antrol/search'),
    enq: calls.enqueues.length,
    opened: calls.opened.length,
    alerts: calls.alerts.length,
    cards: calls.cards.length,
  };
  sandbox.window.no_antrian('206825');
  await waitFor(() => calls.opened.length > snap.opened, 'kartu T-05 dibuka');
  emptyDataResep = false;
  assert.equal(countFetched('antrol/search'), snap.antrol, 'ID_VISIT kosong+terantri: tidak ada POST antrol');
  assert.equal(calls.enqueues.length, snap.enq, 'ID_VISIT kosong+terantri: tidak ada ENQUEUE');
  assert.equal(calls.alerts.length, snap.alerts, 'ID_VISIT kosong+terantri: tidak ada alert throw');
  assert.equal(calls.cards.length, snap.cards + 1, 'ID_VISIT kosong+terantri: kartu terbit');
  assert.equal(
    calls.cards[calls.cards.length - 1].includes('T-05'),
    true,
    'ID_VISIT kosong+terantri: kartu berisi code T-05',
  );
}

// 10. ID_VISIT kosong dan TIDAK terdeteksi sudah terantri (teks UT native) →
//     throw lama dipertahankan: alert "Gagal mengantrikan resep: ID_VISIT kosong"
{
  delete antrianCell.attrs['data-ext-code'];
  delete antrianCell.attrs['data-ext-resep'];
  antrianCell.textContent = 'UT-002 Shift : ML No. Antrian';
  emptyDataResep = true;
  const snap = {
    antrol: countFetched('antrol/search'),
    enq: calls.enqueues.length,
    alerts: calls.alerts.length,
  };
  sandbox.window.no_antrian('206825');
  await waitFor(() => calls.alerts.length > snap.alerts, 'alert ID_VISIT kosong');
  emptyDataResep = false;
  assert.equal(
    calls.alerts[calls.alerts.length - 1],
    '[MORBIS Ext] Gagal mengantrikan resep: ID_VISIT kosong',
    'isi alert ID_VISIT-kosong (jalur antrikan, prefix + frasa)',
  );
  assert.equal(countFetched('antrol/search'), snap.antrol, 'ID_VISIT kosong tak terantri: tidak ada POST antrol');
  assert.equal(calls.enqueues.length, snap.enq, 'ID_VISIT kosong tak terantri: tidak ada ENQUEUE');
}

console.log('PASS: penerimaan-antrol-cetak OK (10 skenario)');
