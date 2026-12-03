export function applyInlineMarkdown(escapedHtml: string): string {
  return escapedHtml
    .replace(/\*\*\*(.+?)\*\*\*/g, '<strong><em>$1</em></strong>')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/(?<!\*)\*(?!\s)([^*\n]+?)(?<!\s)\*(?!\*)/g, '<em>$1</em>')
    .replace(/__(.+?)__/g, '<u>$1</u>');
}
