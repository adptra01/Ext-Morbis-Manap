import { describe, it, expect } from 'vitest';
import { DEFAULT_FARMASI_BASE, resolveMirrorBase } from '../../src/popup/diagnosticsBase.js';

describe('resolveMirrorBase — base yang ditampilkan panel diagnostik', () => {
  it('kosong / bukan string → base default', () => {
    expect(resolveMirrorBase(undefined)).toBe(DEFAULT_FARMASI_BASE);
    expect(resolveMirrorBase(null)).toBe(DEFAULT_FARMASI_BASE);
    expect(resolveMirrorBase('')).toBe(DEFAULT_FARMASI_BASE);
    expect(resolveMirrorBase('   ')).toBe(DEFAULT_FARMASI_BASE);
    expect(resolveMirrorBase(123)).toBe(DEFAULT_FARMASI_BASE);
  });

  it('string di-trim dan trailing slash dibuang (sama dengan pemakaian SW)', () => {
    expect(resolveMirrorBase(' http://192.168.8.4/rs/ ')).toBe('http://192.168.8.4/rs');
    expect(resolveMirrorBase('https://prod.rsudkotajambi.id/rs///')).toBe(
      'https://prod.rsudkotajambi.id/rs',
    );
  });
});
