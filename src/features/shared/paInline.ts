export function applyInlineMarkdown(escapedHtml: string): string {
  return (
    escapedHtml
      .replace(/\*\*\*(.+?)\*\*\*/g, '<strong><em>$1</em></strong>')
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/(?<!\*)\*(?!\s)([^*\n]+?)(?<!\s)\*(?!\*)/g, '<strong>$1</strong>')
      .replace(/__(.+?)__/g, '<u>$1</u>')
      .replace(/(?<!_)_(?!\s)([^_\n]+?)(?<!\s)_(?!_)/g, '<em>$1</em>')
      // Buang sisa marker yang tidak berpasangan agar tidak tercetak mentah.
      .replace(/\*\*/g, '')
      .replace(/__/g, '')
  );
}
