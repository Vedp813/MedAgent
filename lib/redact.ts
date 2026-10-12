// Strip personal identifiers from free text before it is stored or sent to an LLM (chat messages).
// Defense in depth: the UI and system prompt already say not to share them. Prices, ZIP codes and
// drug strengths must survive, so patterns are deliberately narrow.

const RULES: [RegExp, string][] = [
  [/\b(member|subscriber|policy|group|insurance|medicare|medicaid)(\s+(?:id|number|no\.?|#))\s*[:#]?\s*[A-Z0-9-]{5,}\b/gi, "$1$2 [removed]"],
  [/\b\d{3}-\d{2}-\d{4}\b/g, "[SSN removed]"],
  [/\b(ssn|social security(?: number)?)\s*[:#]?\s*\d{9}\b/gi, "$1 [removed]"],
  [/\b[\w.+-]+@[\w-]+\.[\w.-]+\b/g, "[email removed]"],
  [/(?<!\d)(?:\+?1[-.\s]?)?\(?\d{3}\)?[-.\s]\d{3}[-.\s]\d{4}(?!\d)/g, "[phone removed]"],
];

export function redactPII(text: string): string {
  return RULES.reduce((t, [re, replacement]) => t.replace(re, replacement), text);
}
