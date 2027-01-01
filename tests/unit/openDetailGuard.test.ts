// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  EXTENSION_UI_SELECTOR,
  handleDetailClick,
  isExtensionUiElement,
} from '../../src/features/openDetail.js';

/**
 * Regresi bug: panel monitoring SATUSEHAT (#ext-satusehat-monitor) membawa
 * data-id-visit. openDetail dulu mengira panel itu tombol detail native,
 * memasang listener navigasi same-tab, dan me-reload halaman setiap panel
 * diklik. Guard ini memastikan UI ekstensi tidak pernah dicegat.
 */

function activateFeature(mode: 'same-tab' | 'new-tab' = 'new-tab'): void {
  const w = window as unknown as {
    currentConfig?: unknown;
    ExtensionCore?: unknown;
  };
  w.currentConfig = { features: { openDetailInNewTab: { enabled: true, mode } } };
  w.ExtensionCore = { isFeatureAllowed: () => true };
}

function clickOn(selector: string): { event: MouseEvent; el: HTMLElement } {
  const el = document.querySelector<HTMLElement>(selector)!;
  const event = new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 });
  el.dispatchEvent(event);
  return { event, el };
}

function stubWindowOpen(): ReturnType<typeof vi.spyOn> {
  return vi.spyOn(window, 'open').mockImplementation(() => null);
}

beforeEach(() => {
  document.body.innerHTML = '';
  activateFeature();
});

describe('EXTENSION_UI_SELECTOR', () => {
  it('mencakup penanda root ekstensi yang dipakai fitur', () => {
    expect(EXTENSION_UI_SELECTOR).toContain('[data-ext-ui]');
    expect(EXTENSION_UI_SELECTOR).toContain('[id^="ext-"]');
    expect(EXTENSION_UI_SELECTOR).toContain('#morbis-manap-root');
    expect(EXTENSION_UI_SELECTOR).toContain('.ssm-wrap');
  });
});

describe('isExtensionUiElement', () => {
  it('true untuk panel monitoring dan kontrol di dalamnya', () => {
    document.body.innerHTML = `
      <div id="ext-satusehat-monitor-container" data-ext-ui="satusehat-monitor-root">
        <div class="ssm-wrap card" id="ext-satusehat-monitor" data-ext-ui="satusehat-monitor" data-id-visit="232709">
          <button id="ssm-refresh" type="button">Bandingkan Ulang</button>
        </div>
      </div>`;
    expect(isExtensionUiElement(document.getElementById('ssm-refresh'))).toBe(true);
    expect(isExtensionUiElement(document.getElementById('ext-satusehat-monitor'))).toBe(true);
    expect(isExtensionUiElement(document.getElementById('ext-satusehat-monitor-container'))).toBe(
      true,
    );
  });

  it('true untuk root React morbis-manap-root', () => {
    document.body.innerHTML = `<div id="morbis-manap-root"><button>x</button></div>`;
    expect(isExtensionUiElement(document.querySelector('button'))).toBe(true);
  });

  it('false untuk tombol detail native MORBIS di luar root ekstensi', () => {
    document.body.innerHTML = `
      <div class="container-fluid">
        <button data-id-visit="232709" type="button">Detail</button>
      </div>`;
    expect(isExtensionUiElement(document.querySelector('button'))).toBe(false);
  });

  it('false untuk node tanpa closest / null', () => {
    expect(isExtensionUiElement(null)).toBe(false);
    expect(isExtensionUiElement({})).toBe(false);
  });
});

describe('handleDetailClick — tidak boleh membajak klik UI ekstensi', () => {
  it('klik tombol refresh di panel: tidak preventDefault dan tidak buka detail', () => {
    const openSpy = stubWindowOpen();

    document.body.innerHTML = `
      <div class="container-fluid">
        <div id="ext-satusehat-monitor" data-ext-ui="satusehat-monitor" data-id-visit="232709">
          <button id="ssm-refresh" type="button">Bandingkan Ulang</button>
        </div>
      </div>`;

    const { event } = clickOn('#ssm-refresh');
    // Handler global openDetail normally terpasang di window capture; panggil
    // langsung dengan event yang sama untuk menguji keputusan intersepsi.
    handleDetailClick(event);

    expect(event.defaultPrevented).toBe(false);
    expect(openSpy).not.toHaveBeenCalled();
  });

  it('klik area kosong panel (bukan tombol): tetap tidak dinavigasikan', () => {
    const openSpy = stubWindowOpen();

    document.body.innerHTML = `
      <div id="ext-satusehat-monitor" data-ext-ui="satusehat-monitor" data-id-visit="232709">
        <table><tbody><tr><td>Diagnosis</td></tr></tbody></table>
      </div>`;

    const { event } = clickOn('td');
    handleDetailClick(event);

    expect(event.defaultPrevented).toBe(false);
    expect(openSpy).not.toHaveBeenCalled();
  });

  it('klik tombol detail native tetap dicegat dan membuka URL detail', () => {
    const openSpy = stubWindowOpen();

    document.body.innerHTML = `
      <div class="container-fluid">
        <button id="native-detail" data-id-visit="232709" type="button">Detail</button>
      </div>`;

    const { event } = clickOn('#native-detail');
    handleDetailClick(event);

    expect(event.defaultPrevented).toBe(true);
    expect(openSpy).toHaveBeenCalledTimes(1);
    const url = String(openSpy.mock.calls[0]?.[0] ?? '');
    expect(url).toContain('detail-v2-refaktor');
    expect(url).toContain('id_visit=232709');
  });
});
