import { beforeAll, describe, expect, it } from "vitest";
import { createNodeEmbedder } from "../lib/node/embedder.ts";
import { WEB_EMBEDDER_MODEL_ID } from "../lib/web/embedder.ts";
import type { Embedder } from "./adapters.ts";
import { EMBEDDING } from "./embedding.ts";
import { createKnowledgeStore, embedText, ENTRIES, fill, REASON_IDS, REASONS, retrieveForDiagnosis, type KnowledgeVectors } from "./knowledge.ts";
import vectors from "./knowledge/knowledge.vectors.json" with { type: "json" };

const kv = vectors as KnowledgeVectors;
const store = createKnowledgeStore(kv);
let embedder: Embedder;
beforeAll(async () => {
  embedder = await createNodeEmbedder();
}, 120_000);

describe("knowledge.vectors.json", () => {
  it("was built with the pinned model, and every runtime embedder uses the same one", () => {
    expect(kv.modelId).toBe(EMBEDDING.modelId);
    expect(kv.revision).toBe(EMBEDDING.revision);
    expect(kv.dims).toBe(EMBEDDING.dims);
    expect(WEB_EMBEDDER_MODEL_ID).toBe(kv.modelId);
    expect(embedder.modelId).toBe(kv.modelId);
  });

  it("is up to date with the entries (re-run `npm run build:kb` after editing core/knowledge/*.json)", async () => {
    expect(kv.entries.map((e) => e.id)).toEqual(ENTRIES.map((e) => e.id));
    const [fresh] = await embedder.embed([embedText(ENTRIES[0])]);
    const stored = kv.entries[0].vector;
    expect(stored).toHaveLength(EMBEDDING.dims);
    expect(Array.from(fresh).every((x, i) => Math.abs(x - stored[i]) < 1e-3)).toBe(true);
  });

  it("stays small", () => {
    expect(JSON.stringify(kv).length).toBeLessThan(1_000_000);
  });
});

describe("retrieval", () => {
  // A patient-style question per reason; its own explanation must come back first out of all 35 entries.
  const QUESTIONS: Record<(typeof REASON_IDS)[number], string> = {
    DEDUCTIBLE_NOT_MET: "Why am I paying full price when I have insurance? I haven't met my deductible",
    WRONG_NETWORK: "Is this pharmacy in my plan's network or should I go to a preferred pharmacy?",
    DAW_CODE: "Why did they give me the brand name instead of the generic?",
    PRIOR_AUTH: "My claim was rejected because it needs approval from my doctor first",
    STEP_THERAPY: "Do I have to try a different cheaper drug before my plan will pay for this one?",
    NO_COUPON: "Is there a coupon or savings card from the drug maker for this medicine?",
    SPECIALTY_RX: "Why is my specialty drug so expensive and only at a specialty pharmacy?",
    ACCUMULATOR_ADJUSTER: "Does my manufacturer copay card count toward my deductible?",
  };

  for (const id of REASON_IDS) {
    it(`${id}: its own explanation is the top result`, async () => {
      const [q] = await embedder.embed([QUESTIONS[id]]);
      const [top] = await store.search(q, { k: 1, filter: (e) => e.kind === "reason" || e.kind === "term" });
      // The reason itself, or the glossary term written for exactly that reason, may win; anything else is a miss.
      const own = top.id === id || (top.metadata.kind === "term" && top.metadata.applies_when?.reasons?.[0] === id);
      expect({ question: QUESTIONS[id], top: top.id, own }).toMatchObject({ own: true });
    });
  }

  it("retrieveForDiagnosis returns explanations and scripts that apply to the situation", async () => {
    const r = await retrieveForDiagnosis(store, { likely: ["DEDUCTIBLE_NOT_MET", "NO_COUPON"], possible: [], planType: "commercial", brand: true });
    expect(r.terms.map((t) => t.id)).toContain("term:deductible");
    expect(r.scripts.map((s) => s.id)).toEqual(expect.arrayContaining(["script:90-day"]));
    expect(r.scripts.every((s) => !s.applies_when?.reasons || s.applies_when.reasons.some((x) => ["DEDUCTIBLE_NOT_MET", "NO_COUPON"].includes(x)))).toBe(true);
  });

  it("Medicare users never get the copay-card counter script", async () => {
    const r = await retrieveForDiagnosis(store, { likely: [], possible: ["NO_COUPON"], planType: "medicare_d", brand: true });
    expect(r.scripts.map((s) => s.id)).not.toContain("script:copay-card-counter");
  });
});

describe("templates", () => {
  it("fill() replaces every variable and refuses to leave one blank", () => {
    expect(fill(REASONS.DEDUCTIBLE_NOT_MET.templates.likely, { deductibleTotal: "$1,500", deductibleRemaining: "$1,180" })).toBe(
      "Your $1,500 deductible has $1,180 left, so you pay the full negotiated price until it's met.",
    );
    expect(() => fill("Pay {shouldPay}", {})).toThrow("{shouldPay}");
  });
});
