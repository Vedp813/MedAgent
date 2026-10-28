"use client";

import { CircleHelp } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { createApiClient } from "@/core/api";
import { MIN_CONFIDENCE, type Extraction, type FieldKey } from "@/core/fields";
import { CHAINS, Plan, PLAN_TYPE_LABEL, PlanType, TIER_LABEL, TIERS, type Tier, type TierCost } from "@/core/plan";
import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import Notice from "@/components/ui/Notice";
import { card } from "@/components/ui/styles";

const api = createApiClient();
export const input =
  "num h-12 w-full rounded-[12px] border bg-surface-2 px-4 text-base text-ink placeholder:text-faint outline-none transition focus:border-brand disabled:opacity-50";

const inline = input.replace("w-full ", ""); // for controls sharing a row (tier select + amount)

export type Confidences = Extraction["fields"] | null;

// Confidence from the scan: a percentage when we filled it, "Check this" when we weren't sure enough to fill it.
function Confidence({ k, conf, filled }: { k: FieldKey; conf: Confidences; filled: boolean }) {
  const f = conf?.[k];
  if (!conf || !f) return null;
  if (filled && f.value !== null) return <Chip tone="brand">{Math.round(f.confidence * 100)}% sure</Chip>;
  if (f.confidence > 0) return <Chip tone="amber">Check this</Chip>;
  return <Chip>Not found</Chip>;
}

// One labeled field with its "I don't know" switch. Blank never means 0.
export function Row({ label, k, conf, unknown, onUnknown, children, filled }: { label: string; k?: FieldKey; conf: Confidences; unknown: boolean; onUnknown: (v: boolean) => void; children: React.ReactNode; filled: boolean }) {
  const lowConfidence = k && conf?.[k] && conf[k]!.value === null && conf[k]!.confidence > 0;
  return (
    <div className={`space-y-1.5 rounded-[12px] ${lowConfidence ? "bg-amber-soft p-2 -m-2" : ""}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm font-medium text-ink">{label}</span>
        <span className="flex items-center gap-2">
          {k && <Confidence k={k} conf={conf} filled={filled} />}
          <button type="button" onClick={() => onUnknown(!unknown)} aria-pressed={unknown} className={`inline-flex h-9 items-center gap-1 rounded-full px-3 text-[13px] font-medium ${unknown ? "bg-surface-2 text-ink" : "text-muted hover:bg-surface-2"}`}>
            <CircleHelp size={14} aria-hidden /> I don&apos;t know
          </button>
        </span>
      </div>
      {children}
    </div>
  );
}

// What the plan *is*. How much of it you've used this year comes from EOBs (EobSection), saved separately.
const MONEY_FIELDS = [
  ["deductibleTotal", "Deductible (per year)"],
  ["oopMax", "Out-of-pocket maximum"],
] as const;
const ID_FIELDS = [
  ["memberId", "Member ID"],
  ["groupNumber", "Group number"],
  ["rxBin", "RxBIN"],
  ["rxPcn", "RxPCN"],
  ["rxGroup", "RxGroup"],
] as const;

export const str = (v: number | string | null) => (v === null ? "" : String(v));

export default function PlanForm({ initial, confidences, next }: { initial: Plan; confidences: Confidences; next: string }) {
  const router = useRouter();
  const [p, setP] = useState<Plan>(initial);
  const [unknown, setUnknown] = useState<Record<string, boolean>>({});
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);

  const set = <K extends keyof Plan>(k: K, v: Plan[K]) => setP((x) => ({ ...x, [k]: v }));
  const setTier = (t: Tier, v: TierCost | null) => setP((x) => ({ ...x, tiers: { ...x.tiers, [t]: v } }));
  const toggle = (key: string, apply: () => void) => (v: boolean) => {
    setUnknown((u) => ({ ...u, [key]: v }));
    if (v) apply();
  };
  const filled = (k: FieldKey) => {
    const f = confidences?.[k];
    return !!f && f.value !== null && f.confidence >= MIN_CONFIDENCE;
  };

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const parsed = Plan.safeParse(p);
    if (!parsed.success) return setError("Some details don't look right — check the highlighted fields.");
    setSaving(true);
    try {
      await api.savePlan({ ...parsed.data, deductibleMet: null, oopMet: null }); // progress lives in EOBs

      router.push(next);
      router.refresh();
    } catch {
      setError("We couldn't save your plan. Try again.");
      setSaving(false);
    }
  }

  return (
    <form onSubmit={save} className={`${card} space-y-6 p-5 sm:p-6`}>
      <fieldset className="min-w-0 space-y-2">
        <legend className="text-sm font-medium text-ink">Type of coverage</legend>
        <div className="flex flex-wrap gap-2">
          {([...PlanType.options, null] as (PlanType | null)[]).map((t) => (
            <button
              key={t ?? "unknown"}
              type="button"
              onClick={() => set("planType", t)}
              aria-pressed={p.planType === t}
              className={`h-11 rounded-full border px-4 text-sm font-medium ${p.planType === t ? "border-brand bg-brand-soft text-ink" : "border-line-strong text-muted hover:bg-surface-2"}`}
            >
              {t ? PLAN_TYPE_LABEL[t] : "I don't know"}
            </button>
          ))}
          {confidences && <Confidence k="planType" conf={confidences} filled={filled("planType")} />}
        </div>
      </fieldset>

      {p.planType !== "none" && (
        <>
          <Row label="Plan name" k="planName" conf={confidences} filled={filled("planName")} unknown={!!unknown.planName} onUnknown={toggle("planName", () => set("planName", null))}>
            <input className={`${input} border-line-strong`} disabled={!!unknown.planName} value={str(p.planName)} onChange={(e) => set("planName", e.target.value || null)} placeholder="e.g. Choice Plus PPO" maxLength={120} />
          </Row>

          <div className="grid gap-5 sm:grid-cols-2">
            {MONEY_FIELDS.map(([k, label]) => (
              <Row key={k} label={label} k={k} conf={confidences} filled={filled(k)} unknown={!!unknown[k]} onUnknown={toggle(k, () => set(k, null))}>
                <div className="relative">
                  <span className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-muted">$</span>
                  <input
                    className={`${input} border-line-strong pl-8`}
                    type="number"
                    inputMode="decimal"
                    min={0}
                    step={0.01}
                    disabled={!!unknown[k]}
                    value={str(p[k])}
                    onChange={(e) => set(k, e.target.value === "" ? null : Number(e.target.value))}
                    placeholder="Leave blank if unsure"
                  />
                </div>
              </Row>
            ))}
          </div>

          <fieldset className="min-w-0 space-y-3">
            <legend className="text-sm font-medium text-ink">What you pay per prescription</legend>
            {TIERS.map((t) => {
              const c = p.tiers[t];
              const key = `tier.${t}` as FieldKey;
              return (
                <Row key={t} label={TIER_LABEL[t]} k={key} conf={confidences} filled={filled(key)} unknown={!!unknown[key]} onUnknown={toggle(key, () => setTier(t, null))}>
                  <div className="flex gap-2">
                    <select
                      aria-label={`${TIER_LABEL[t]}: copay or coinsurance`}
                      className={`${inline} w-34 shrink-0 border-line-strong px-3 sm:w-40`}
                      disabled={!!unknown[key]}
                      value={c?.kind ?? "copay"}
                      onChange={(e) => setTier(t, { kind: e.target.value as TierCost["kind"], amount: c?.amount ?? 0 })}
                    >
                      <option value="copay">Copay $</option>
                      <option value="coinsurance">Coins. %</option>
                    </select>
                    <input
                      aria-label={`${TIER_LABEL[t]} amount`}
                      className={`${inline} min-w-0 flex-1 border-line-strong`}
                      type="number"
                      inputMode="decimal"
                      min={0}
                      step={0.01}
                      disabled={!!unknown[key]}
                      value={c ? String(c.amount) : ""}
                      onChange={(e) => setTier(t, e.target.value === "" ? null : { kind: c?.kind ?? "copay", amount: Number(e.target.value) })}
                      placeholder={c?.kind === "coinsurance" ? "e.g. 20" : "e.g. 10"}
                    />
                  </div>
                </Row>
              );
            })}
          </fieldset>

          <Row label="Preferred pharmacy" k="preferredPharmacy" conf={confidences} filled={filled("preferredPharmacy")} unknown={!!unknown.preferredPharmacy} onUnknown={toggle("preferredPharmacy", () => set("preferredPharmacy", null))}>
            <select className={`${input} border-line-strong`} disabled={!!unknown.preferredPharmacy} value={p.preferredPharmacy ?? ""} onChange={(e) => set("preferredPharmacy", e.target.value || null)}>
              <option value="">Not sure / none</option>
              {CHAINS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </Row>

          <details className="group" open={ID_FIELDS.some(([k]) => p[k] !== null)}>
            <summary className="flex h-11 cursor-pointer list-none items-center text-sm font-semibold text-brand-ink [&::-webkit-details-marker]:hidden">Card details (optional)</summary>
            <p className="mb-3 text-sm text-muted">Stored encrypted and only shown to you. Never sent to the assistant.</p>
            <div className="grid gap-5 sm:grid-cols-2">
              {ID_FIELDS.map(([k, label]) => (
                <Row key={k} label={label} k={k} conf={confidences} filled={filled(k)} unknown={!!unknown[k]} onUnknown={toggle(k, () => set(k, null))}>
                  <input className={`${input} border-line-strong`} disabled={!!unknown[k]} value={str(p[k])} onChange={(e) => set(k, e.target.value.trim() || null)} maxLength={40} autoComplete="off" />
                </Row>
              ))}
            </div>
          </details>
        </>
      )}

      {error && <Notice tone="danger">{error}</Notice>}
      <Button type="submit" full loading={saving} className="sm:w-full">
        Save my insurance
      </Button>
    </form>
  );
}
