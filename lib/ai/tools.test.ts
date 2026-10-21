import { describe, expect, it } from "vitest";
import { declarations, runTool, type ToolContext } from "./tools";

// No network: these only exercise declarations and argument validation, which happen before any tool runs.
const ctx: ToolContext = { supabase: {} as ToolContext["supabase"], sources: [], cards: [], tier: "free" };

describe("tool declarations", () => {
  it("declares every tool with a JSON-schema object Gemini accepts", () => {
    expect(declarations.map((d) => d.name).sort()).toEqual([
      "check_my_price",
      "find_pharmacies",
      "get_my_plan",
      "lookup_drug_price",
      "search_insurance_knowledge",
    ]);
    for (const d of declarations) {
      expect(d.parametersJsonSchema).toMatchObject({ type: "object" });
      expect(d.parametersJsonSchema).not.toHaveProperty("$schema");
    }
  });

  it("marks fields with defaults or .optional() as not required", () => {
    const check = declarations.find((d) => d.name === "check_my_price")!.parametersJsonSchema as { required: string[] };
    expect(check.required.sort()).toEqual(["drug_name", "product_description", "quantity", "quoted_price"]); // quantity: never guessed
    const lookup = declarations.find((d) => d.name === "lookup_drug_price")!.parametersJsonSchema as { required: string[] };
    expect(lookup.required.sort()).toEqual(["drug_name", "quantity"]);
  });
});

describe("runTool validation", () => {
  it("rejects an unknown tool", async () => {
    expect(await runTool("delete_everything", {}, ctx)).toEqual({ error: "Unknown tool delete_everything" });
  });

  it("returns validation issues to the model instead of running the tool", async () => {
    const r = await runTool("find_pharmacies", { zip: "9000" }, ctx);
    expect(r.error).toBe("Invalid arguments");
    expect(r.issues).toEqual([expect.stringContaining("zip")]);
  });

  it("rejects negative prices and injected drug names", async () => {
    expect((await runTool("check_my_price", { drug_name: "lipitor", product_description: "X", quoted_price: -5 }, ctx)).error).toBe("Invalid arguments");
    expect((await runTool("lookup_drug_price", { drug_name: "<script>alert(1)</script>" }, ctx)).error).toBe("Invalid arguments");
  });
});
