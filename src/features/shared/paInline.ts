export function applyInlineMarkdown(escapedHtml: string): string {
  // Marker yang di-escape (\\*, \\_) adalah teks literal, bukan format.
  const guarded = escapedHtml
    .replace(/[\uE000\uE001]/g, '')
    .replace(/\\\*/g, '\uE000')
    .replace(/\\_/g, '\uE001');
  return (
    guarded
      .replace(/\*\*\*(.+?)\*\*\*/g, '<strong><em>$1</em></strong>')
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/(?<!\*)\*(?!\s)([^*\n]+?)(?<!\s)\*(?!\*)/g, '<strong>$1</strong>')
      .replace(/__(.+?)__/g, '<u>$1</u>')
      .replace(/(?<!_)_(?!\s)([^_\n]+?)(?<!\s)_(?!_)/g, '<em>$1</em>')
      // Buang sisa marker yang tidak berpasangan agar tidak tercetak mentah.
      .replace(/\*\*/g, '')
      .replace(/__/g, '')
      .replace(/\uE000/g, '*')
      .replace(/\uE001/g, '_')
  );
}
