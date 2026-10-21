import { describe, expect, it } from "vitest";
import { redactPII } from "./redact";
import { limitPharmacies, PLANS_ENABLED, tierOf } from "./tiers";

describe("redactPII", () => {
  it.each([
    ["My SSN is 123-45-6789", "My SSN is [SSN removed]"],
    ["social security number 123456789", "social security number [removed]"],
    ["email me at jane.doe+rx@gmail.com", "email me at [email removed]"],
    ["call (213) 555-0142 or 213-555-0142", "call [phone removed] or [phone removed]"],
    ["my member ID: XGH48210992 says $10", "my member ID [removed] says $10"],
    ["Medicare number 1EG4-TE5-MK73", "Medicare number [removed]"],
  ])("removes %j", (input, output) => {
    expect(redactPII(input)).toBe(output);
  });

  it("keeps prices, ZIP codes, quantities and strengths", () => {
    const text = "I paid $250.00 for 30 tablets of Lipitor 20 mg near 90007, copay $10, deductible $1,000";
    expect(redactPII(text)).toBe(text);
  });
});

describe("tiers", () => {
  it("is Plus only when app_metadata says so (everyone while plans are off)", () => {
    expect(tierOf({ app_metadata: { plan: "plus" } })).toBe("plus");
    expect(tierOf({ app_metadata: {} })).toBe(PLANS_ENABLED ? "free" : "plus");
    expect(tierOf(null)).toBe(PLANS_ENABLED ? "free" : "plus");
  });

  it("limits Free to the 3 nearest pharmacies", () => {
    expect(limitPharmacies([1, 2, 3, 4, 5], "free")).toEqual([1, 2, 3]);
    expect(limitPharmacies([1, 2, 3, 4, 5], "plus")).toHaveLength(5);
  });
});
