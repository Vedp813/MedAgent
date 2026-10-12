import { describe, expect, it } from "vitest";
import { citedNumbers, questionKey } from "./rag";

describe("citedNumbers", () => {
  it("reads single, grouped and back-to-back citations", () => {
    expect([...citedNumbers("Tiers cost different amounts [1]. Step therapy [1, 2] applies [3][5].")].sort()).toEqual([1, 2, 3, 5]);
  });

  it("ignores non-citation brackets and returns nothing when uncited", () => {
    expect(citedNumbers("Pay [about] $10 or [n/a].").size).toBe(0);
  });
});

describe("questionKey", () => {
  it("treats case, spacing and trailing punctuation as the same question", () => {
    expect(questionKey("  What is a  Deductible?? ")).toBe(questionKey("what is a deductible"));
  });

  it("keeps different questions apart", () => {
    expect(questionKey("What is a copay?")).not.toBe(questionKey("What is coinsurance?"));
  });
});
