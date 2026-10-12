import { describe, expect, it } from "vitest";
import { chunkText } from "./chunk";

const sentence = (i: number) => `Sentence number ${i} explains a health insurance term in plain words. `;
const doc = Array.from({ length: 200 }, (_, i) => sentence(i)).join("");

describe("chunkText", () => {
  it("keeps chunks at or under the size and covers the whole text", () => {
    const chunks = chunkText(doc);
    expect(chunks.length).toBeGreaterThan(5);
    expect(chunks.every((c) => c.length <= 2000)).toBe(true);
    expect(chunks[0].startsWith("Sentence number 0 ")).toBe(true);
    expect(chunks.at(-1)!.endsWith("Sentence number 199 explains a health insurance term in plain words.")).toBe(true);
  });

  it("cuts at sentence ends, not mid-sentence", () => {
    for (const c of chunkText(doc).slice(0, -1)) expect(c.endsWith(".")).toBe(true);
  });

  it("overlaps neighbouring chunks so a definition split across a boundary is still found", () => {
    const [a, b] = chunkText(doc);
    expect(a.slice(-250)).toContain(b.slice(0, 40)); // chunk 2 starts inside the last ~200 chars of chunk 1
  });

  it("returns one chunk for short text and none for empty text", () => {
    expect(chunkText("Deductible: the amount you pay first.")).toEqual(["Deductible: the amount you pay first."]);
    expect(chunkText("   \n  ")).toEqual([]);
  });
});
