// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from 'vitest';
import { applyPaInputRedesign } from '../../src/features/shared/paInputRedesign.js';

const FORM_HTML = `
  <form id="form_pemeriksaan" method="post">
    <div class="data-input" style="width:90%">
      <fieldset>
        <legend>Data Pasien</legend>
        <label for="waktu">Tanggal</label><span>19-12-2026</span><span id="jam">09:30</span>
        <label for="nolab">No. Lab</label><span id="nolab_show">181375</span>
        <label for="norm">No. RM</label><span>00056683</span>
        <label for="norm">Nama Pasien</label><span>JURAIDAH</span>
        <input type="hidden" name="id_lab" value="181375">
        <input type="hidden" name="id_visit" id="id_visit" value="225243">
        <div style="display:none">
          <label>No Anggota TNI</label><input type="text" id="id_anggota_tni" value="">
        </div>
        <label><b>Data Keluarga</b></label><br>
        <label for="nama">Nama Keluarga</label><input type="text" value="JURAIDAH" readonly>
        <label for="nama">Alamat Keluarga</label><input type="text" value="JL. LINTAS TUNGKAL">
        <label for="nama">Nama Istri</label><input type="text" value="">
        <label for="diterima_tanggal">Diterima Tanggal</label>
        <input type="text" name="diterima_tanggal" id="diterima_tanggal" value="05-12-2026" style="min-width: 120px;">
        <label for="lokasi">Lokasi</label>
        <textarea name="lokasi" id="lokasi" rows="2" style="min-width: 300px;">Abdomen</textarea>
        <label for="lokasi">Cara Peroleh</label>
        <textarea name="cara_peroleh" id="cara_peroleh" rows="2" style="min-width: 300px;">Operasi</textarea>
        <label for="keterangan_klinis">Keterangan Klinis</label>
        <textarea name="keterangan_klinis" id="keterangan_klinis" rows="2" style="min-width: 300px;">Kista endometriosis bilateral</textarea>
        <label for="saran">Saran</label>
        <textarea name="saran" id="saran"></textarea>
        <label for="keterangan_icd_o">ICD-O</label>
        <textarea name="keterangan_icd_o" id="keterangan_icd_o"></textarea>
        <label for="catatan">Catatan</label>
        <textarea name="catatan" id="catatan"></textarea>
        <label for="nama_rs">Nama RS</label>
        <input type="text" name="nama_rs" id="nama_rs" value="RSUD K.H. Daud Arif">
        <label for="dok_luar">Dokter Pengirim Luar RS</label>
        <input type="text" name="dok_luar" id="dok_luar" value="dr. H. Abdul Bari, Sp.OG">
        <label for="no_pa">No PA</label>
        <input type="text" name="no_pa" id="no_pa" value="260767/1/H">
        <label for="tanggal_hasil">Tanggal Hasil</label>
        <input type="text" name="tanggal_hasil" id="tanggal_hasil" value="09-12-2026">
      </fieldset>
    </div>
    <div class="data-list tabelflexibel">
      <div class="w-full flex flex-wrap justify-center data-input form-control">
        <div style="overflow: auto;">
          <table id="tblDistribusi" class="table-colour" style="width: 90%;">
            <thead>
              <tr class="uppercase"><th>No</th><th>Nama Pemeriksaan</th><th>Samakan Dengan</th><th>Dokter Tujuan</th><th>Dokter Konsul</th><th>Lokasi Jaringan</th><th>Makroskopis</th></tr>
            </thead>
            <tbody>
              <tr class="bold text-center">
                <td>1. </td>
                <td><p class="text-pretty m-0">Jaringan besar &gt; 10 cm</p></td>
                <td><div class="flex justify-center"><select name="hasil[1][id_parent_hasil_pa]"><option value="">Ketik sendiri</option></select></div></td>
                <td><div class="flex justify-center"><input type="text" name="hasil[1][dokter_tujuan]" id="dokter1_1" value="dr. Erisca Ayu Utami, Sp.PA" /></div></td>
                <td><div class="flex justify-center"><input type="text" name="hasil[1][dokter_konsul]" id="dokter21" value="" /></div></td>
                <td><div class="flex justify-center"><input type="text" name="hasil[1][lokasi_jaringan]" id="lokasi_jaringan1" value="Abdomen" /></div></td>
                <td><div class="flex justify-center"><textarea class="not-resize textarea-default-size" name="hasil[1][makroskopis]" id="makroskopis_1">I. Kanan</textarea></div></td>
              </tr>
              <tr>
                <td colspan="7"><div class="w-full"><table class="table-no-colour"><tbody><tr>
                  <td class="w-245px">Mikroskopis</td>
                  <td><textarea class="not-resize textarea-default-size onChangesMikroskopis" name="hasil[1][mikroskopis]" id="mikroskopis_1" dhplMikorsId="499902">I. - Ovarium</textarea></td>
                </tr></tbody></table></div></td>
              </tr>
              <tr>
                <td colspan="7"><div class="w-full"><table class="table-no-colour"><tbody><tr>
                  <td class="w-245px">Kesimpulan</td>
                  <td><textarea class="not-resize textarea-default-size onChangesKesimpulan" name="hasil[1][kesimpulan]" id="kesimpulan_1" dhplKesimpulanId="499902">I. - Endometriosis</textarea></td>
                </tr></tbody></table></div></td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
    <div class="data-input"></div>
  </form>
  <div class="field-group" style="clear: left">
    <input type="submit" id="simpan" value="Simpan" name="save" class="tombol" />
    <input type="button" value="Batal" class="tombol" />
    <input type="button" id="cetak" name="cetak_kitir" value="Cetak Hasil" />
  </div>
`;

beforeEach(() => {
  document.documentElement.setAttribute('data-ext-lab-history', '1');
  document.body.innerHTML = FORM_HTML;
});

describe('paInputRedesign', () => {
  it('membuat kartu data pasien dengan ringkasan dan grid 3 kolom', () => {
    applyPaInputRedesign();
    const fieldset = document.querySelector('fieldset')!;
    expect(fieldset.classList.contains('pa-ext-card')).toBe(true);

    const summary = fieldset.querySelector('.pa-ext-summary')!;
    expect(summary.textContent).toContain('JURAIDAH');
    expect(summary.textContent).toContain('181375');
    expect(summary.textContent).toContain('00056683');
    expect(summary.querySelector('#nolab_show')).not.toBeNull();
    expect(summary.querySelector('#jam')).not.toBeNull();

    const titles = Array.from(fieldset.querySelectorAll('.pa-ext-col-title')).map(
      (t) => t.textContent,
    );
    expect(titles).toEqual(['Data Keluarga', 'Asal Rujukan & Nomor PA', 'Info Klinis Spesimen']);

    const cols = Array.from(fieldset.querySelectorAll('.pa-ext-col'));
    expect(cols[0].querySelector('input[value="JURAIDAH"]')).not.toBeNull();
    expect(cols[1].querySelector('#nama_rs')).not.toBeNull();
    expect(cols[1].querySelector('#no_pa')).not.toBeNull();
    expect(cols[1].querySelector('#tanggal_hasil')).not.toBeNull();
    expect(cols[2].querySelector('#lokasi')).not.toBeNull();
    expect(cols[2].querySelector('#cara_peroleh')).not.toBeNull();
    expect(cols[2].querySelector('#keterangan_klinis')).not.toBeNull();
  });

  it('memindah ICD-O, Saran & Catatan ke kartu terpisah di bawah tabel', () => {
    applyPaInputRedesign();
    const card = document.getElementById('pa-ext-section-tambahan')!;
    expect(card).not.toBeNull();
    expect(card.querySelector('#keterangan_icd_o')).not.toBeNull();
    expect(card.querySelector('#saran')).not.toBeNull();
    expect(card.querySelector('#catatan')).not.toBeNull();
    const dataList = document.querySelector('.data-list')!;
    expect(dataList.compareDocumentPosition(card) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('tidak menghilangkan input tersembunyi dan kontrol form asli', () => {
    applyPaInputRedesign();
    const form = document.getElementById('form_pemeriksaan') as HTMLFormElement;
    expect(form.querySelector('input[name="id_lab"]')).not.toBeNull();
    expect(form.querySelector('#id_visit')).not.toBeNull();
    expect(form.querySelector('#id_anggota_tni')).not.toBeNull();
    expect(form.querySelector('#makroskopis_1')).not.toBeNull();
    expect(form.querySelector('#mikroskopis_1')).not.toBeNull();
    expect(form.querySelector('#kesimpulan_1')).not.toBeNull();
    expect(form.querySelector('#diterima_tanggal')).not.toBeNull();
    // Kontrol yang dipindah tetap di dalam form (payload POST utuh).
    expect(form.contains(document.getElementById('saran'))).toBe(true);
    expect(form.contains(document.getElementById('catatan'))).toBe(true);
  });

  it('menambah header hasil dan menghitung pemeriksaan', () => {
    applyPaInputRedesign();
    const head = document.querySelector('.pa-ext-section-head')!;
    expect(head).not.toBeNull();
    expect(head.textContent).toContain('Hasil Pemeriksaan Patologi Anatomi');
    expect(head.querySelector('.pa-ext-count')!.textContent).toBe('1 Pemeriksaan');
    const table = document.getElementById('tblDistribusi')!;
    expect(head.compareDocumentPosition(table) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('menandai baris utama dan baris lanjutan kartu hasil', () => {
    applyPaInputRedesign();
    const rows = Array.from(document.querySelectorAll<HTMLElement>('#tblDistribusi > tbody > tr'));
    expect(rows.filter((r) => r.classList.contains('pa-ext-exam-main')).length).toBe(1);
    expect(rows.filter((r) => r.classList.contains('pa-ext-exam-sub')).length).toBe(2);
    expect(rows[rows.length - 1].classList.contains('pa-ext-exam-sub-last')).toBe(true);
    expect(rows[0].classList.contains('pa-ext-exam-standalone')).toBe(false);
  });

  it('baris utama tanpa baris lanjutan berdiri sendiri', () => {
    document
      .querySelectorAll('#tblDistribusi > tbody > tr:has(> td[colspan])')
      .forEach((tr) => tr.remove());
    applyPaInputRedesign();
    const main = document.querySelector('#tblDistribusi > tbody > tr')!;
    expect(main.classList.contains('pa-ext-exam-main')).toBe(true);
    expect(main.classList.contains('pa-ext-exam-standalone')).toBe(true);
  });

  it('idempoten: dipanggil berulang tidak menggandakan elemen', () => {
    applyPaInputRedesign();
    applyPaInputRedesign();
    applyPaInputRedesign();
    expect(document.querySelectorAll('.pa-ext-summary').length).toBe(1);
    expect(document.querySelectorAll('.pa-ext-grid').length).toBe(2);
    expect(document.querySelectorAll('#pa-ext-section-tambahan').length).toBe(1);
    expect(document.querySelectorAll('.pa-ext-section-head').length).toBe(1);
  });

  it('membawa wrapper editor yang sudah ter-mount bersama textarea-nya', () => {
    // Simulasi paRichEditor sudah mount sebelum redesign.
    const saran = document.getElementById('saran')!;
    const wrap = document.createElement('div');
    wrap.className = 'pa-rte-wrap';
    wrap.innerHTML = '<div class="pa-rte-toolbar"></div><div class="pa-rte-content"></div>';
    saran.before(wrap);

    applyPaInputRedesign();
    const card = document.getElementById('pa-ext-section-tambahan')!;
    expect(card.querySelector('.pa-rte-wrap')).not.toBeNull();
    expect(card.querySelector('#saran')).not.toBeNull();
    expect(wrap.parentElement?.closest('#pa-ext-section-tambahan')).not.toBeNull();
  });

  it('textarea yang disembunyikan editor tetap satu grup dengan wrapper-nya', () => {
    const ta = document.getElementById('saran')!;
    const wrap = document.createElement('div');
    wrap.className = 'pa-rte-wrap';
    wrap.innerHTML = '<div class="pa-rte-toolbar"></div><div class="pa-rte-content"></div>';
    ta.before(wrap);
    ta.style.display = 'none';
    ta.dataset.extRteMounted = '1';

    applyPaInputRedesign();
    const card = document.getElementById('pa-ext-section-tambahan')!;
    expect(card.querySelector('.pa-rte-wrap')).not.toBeNull();
    expect(card.querySelector('#saran')).not.toBeNull();
    expect(document.querySelector('.pa-ext-stash #saran')).toBeNull();
    expect(wrap.previousElementSibling?.tagName).not.toBe('TEXTAREA');
    expect(wrap.nextElementSibling).toBe(ta);
  });

  it('td colspan=1 tidak dianggap baris lanjutan', () => {
    const subCell = document.querySelector('#tblDistribusi > tbody > tr:nth-child(2) td[colspan]')!;
    subCell.setAttribute('colspan', '1');
    applyPaInputRedesign();
    const rows = Array.from(document.querySelectorAll('#tblDistribusi > tbody > tr'));
    expect(rows[1].classList.contains('pa-ext-exam-sub')).toBe(false);
    expect(rows[1].classList.contains('pa-ext-exam-main')).toBe(true);
    expect(document.querySelector('.pa-ext-count')!.textContent).toBe('2 Pemeriksaan');
  });

  it('tidak berjalan di luar halaman PA', () => {
    document.documentElement.removeAttribute('data-ext-lab-history');
    applyPaInputRedesign();
    expect(document.querySelector('.pa-ext-summary')).toBeNull();
    expect(document.querySelector('fieldset')!.classList.contains('pa-ext-card')).toBe(false);
  });
});
