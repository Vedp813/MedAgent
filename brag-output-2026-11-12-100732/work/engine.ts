import { diagnose } from "../../core/diagnose.ts";
import { ELIQUIS, plan } from "../../core/fixtures/diagnosis.ts";
const DED = 615;
const sample = (met: number) => plan({ planType: "medicare_d", deductibleTotal: DED, deductibleMet: met, oopMax: 2100, oopMet: met, tiers: { generic: null, preferredBrand: { kind: "copay", amount: 47 }, nonPreferredBrand: null, specialty: null } });
const out: Record<string, unknown> = {};
for (const met of [0, 300, 450, 560, 600, 615]) {
  const d = diagnose(sample(met), ELIQUIS, { amount: 250 }, []);
  out[met] = { shouldPay: d.verdict.shouldPay, headline: d.verdict.headline, action: d.verdict.action, reasons: d.reasons.map((r) => [r.id, r.status, r.title ?? ""]) };
}
console.log(JSON.stringify(out, null, 1));
