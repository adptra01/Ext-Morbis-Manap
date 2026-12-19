import { describe, expect, it } from 'vitest';
import { applyInlineMarkdown } from '../../src/features/shared/paInline.js';

describe('paInline — Markdown ringan PA', () => {
  it('mengubah bold, italic, underline, dan kombinasi', () => {
    expect(applyInlineMarkdown('**tebal**')).toBe('<strong>tebal</strong>');
    expect(applyInlineMarkdown('*tebal*')).toBe('<strong>tebal</strong>');
    expect(applyInlineMarkdown('_miring_')).toBe('<em>miring</em>');
    expect(applyInlineMarkdown('__garis bawah__')).toBe('<u>garis bawah</u>');
    expect(applyInlineMarkdown('***tebal miring***')).toBe(
      '<strong><em>tebal miring</em></strong>',
    );
  });

  it('tidak mengubah teks lama tanpa marker', () => {
    expect(applyInlineMarkdown('Diagnosis adenokarsinoma')).toBe('Diagnosis adenokarsinoma');
  });

  it('tetap aman setelah HTML di-escape', () => {
    expect(applyInlineMarkdown('Tak ada &lt;tag&gt; dan *tebal*')).toBe(
      'Tak ada &lt;tag&gt; dan <strong>tebal</strong>',
    );
  });

  it('marker yang di-escape tetap teks literal', () => {
    expect(applyInlineMarkdown('2\\*3')).toBe('2*3');
    expect(applyInlineMarkdown('p\\_value')).toBe('p_value');
    expect(applyInlineMarkdown('*tebal 2\\*3*')).toBe('<strong>tebal 2*3</strong>');
    expect(applyInlineMarkdown('\\*bukan tebal\\*')).toBe('*bukan tebal*');
  });
});
