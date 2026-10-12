// Split document text into ~500-token chunks (~2,000 chars) with ~50-token (~200 char) overlap,
// cutting at a paragraph or sentence end where possible so chunks don't stop mid-sentence.
export function chunkText(raw: string, size = 2000, overlap = 200): string[] {
  const text = raw.replace(/[ \t]+/g, " ").replace(/\s*\n\s*/g, "\n").trim();
  const chunks: string[] = [];
  let start = 0;
  while (start < text.length) {
    let end = Math.min(start + size, text.length);
    if (end < text.length) {
      const window = text.slice(start + size / 2, end);
      const cut = Math.max(window.lastIndexOf("\n"), window.lastIndexOf(". "));
      if (cut !== -1) end = start + size / 2 + cut + 1;
    }
    const chunk = text.slice(start, end).trim();
    if (chunk) chunks.push(chunk);
    if (end >= text.length) break;
    start = end - overlap;
  }
  return chunks;
}
