import { describe, expect, it } from "vitest";
import { safeNext } from "./safeNext";

describe("safeNext", () => {
  it("allows same-site paths with query strings", () => {
    expect(safeNext("/results?drug=lipitor&quoted=250")).toBe("/results?drug=lipitor&quoted=250");
  });

  it.each(["//evil.com", "/\\evil.com", "https://evil.com", "evil", "", null, undefined, ["/x"]])("rejects %j", (bad) => {
    expect(safeNext(bad)).toBe("/dashboard");
  });
});
