"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import Notice from "@/components/ui/Notice";
import Progress from "@/components/ui/Progress";
import { card } from "@/components/ui/styles";
import { createApiClient } from "@/core/api";
import { findDrugRows, tierFromNumber, tierLegend, type DrugListRow } from "@/core/formulary";
import { emptyPlan, TIER_LABEL, TIERS, withCoverage, type DrugCoverage, type PlanType, type Tier } from "@/core/plan";
import { readPdfRows } from "@/lib/web/ocr";

const api = createApiClient();

type Props = {
  generic: string; // RxNorm generic name, the key the coverage is saved under
  isBrand: boolean;
  name: string; // what the user sees, e.g. "Eliquis" or "atorvastatin"
  include: string[]; // names to look for in the drug list
  exclude: string[]; // names that mean a different product (the brands, when this is the generic)
  strength: string; // the product, e.g. "ELIQUIS 5 MG TABLET": rows with this strength come first
  planType: PlanType | null;
  assumed: Tier; // the engine's guess without a drug list
  current: DrugCoverage | null;
};

type Draft = { tier: Tier | null; priorAuth: boolean; stepTherapy: boolean };

// "Which tier is this drug on your plan?" The plan's drug list (formulary) is read on this device: the PDF is never
// uploaded, and it holds no personal details anyway. The user picks the matching row (or the tier by hand) and saves;
// the engine then uses that tier instead of its guess, and the list's PA / ST codes as evidence.
export default function DrugListCheck({ generic, isBrand, name, include, exclude, strength, planType, assumed, current }: Props) {
  const router = useRouter();
  const picker = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [rows, setRows] = useState<(DrugListRow & { tier: Tier | null })[] | null>(null);
  const [note, setNote] = useState<string>();
  const [draft, setDraft] = useState<Draft>({ tier: current?.tier ?? null, priorAuth: !!current?.priorAuth, stepTherapy: !!current?.stepTherapy });
  const [fromList, setFromList] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string>();

  async function read(file: File | undefined) {
    if (!file) return;
    setNote(undefined);
    setRows(null);
    setProgress(0);
    try {
      const lines = await readPdfRows(file, setProgress);
      if (!lines) return setNote("This PDF is a scanned image, so it can't be read. Pick the tier below from what the list says.");
      const legend = tierLegend(lines);
      const found = findDrugRows(lines, include, exclude, strength).map((r) => ({ ...r, tier: tierFromNumber(r.tierNumber, legend, planType) }));
      setRows(found);
      if (!found.length) setNote(`${name} isn't in this drug list. Check that it's your plan's list for this year, or pick the tier below.`);
    } catch {
      setNote("That file couldn't be read. Try the PDF from your insurer's website, or pick the tier below.");
    } finally {
      setProgress(null);
    }
  }

  async function save(coverage: DrugCoverage | null) {
    setSaving(true);
    setError(undefined);
    try {
      const { card: saved } = await api.getPlan();
      const base = saved ?? { ...emptyPlan("manual"), planType };
      const next = coverage
        ? withCoverage(base, coverage)
        : { ...base, drugs: (base.drugs ?? []).filter((d) => !(d.generic === generic && d.brand === isBrand)) };
      await api.savePlan(next);
      setOpen(false);
      router.refresh();
    } catch {
      setError("We couldn't save that. Try again.");
    } finally {
      setSaving(false);
    }
  }

  const pick = (r: DrugListRow & { tier: Tier | null }) => {
    setDraft({ tier: r.tier, priorAuth: r.priorAuth, stepTherapy: r.stepTherapy });
    setFromList(true);
  };

  return (
    <div className={`${card} space-y-3 p-4`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <p className="min-w-0 flex-1 text-[15px] leading-6 text-ink">
          {current ? (
            <>
              From your plan&apos;s drug list: {name} is <strong>{TIER_LABEL[current.tier].toLowerCase()}</strong>
              {current.priorAuth ? ", needs prior authorization" : ""}
              {current.stepTherapy ? ", has step therapy" : ""}.
            </>
          ) : (
            <>
              We assumed {name} is on your plan&apos;s <strong>{TIER_LABEL[assumed].toLowerCase()}</strong> tier. Your plan&apos;s drug list says for sure.
            </>
          )}
        </p>
        {!open && (
          <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>
            {current ? "Change" : "Check my drug list"}
          </Button>
        )}
      </div>

      {open && (
        <div className="space-y-4 border-t border-line pt-4">
          <p className="text-sm text-muted">
            Search your insurer&apos;s website for &quot;drug list&quot; or &quot;formulary&quot; and download the PDF for your plan. It&apos;s the same for
            everyone on the plan, so it has no personal details. It&apos;s read on this device and never uploaded.
          </p>
          <input ref={picker} type="file" accept="application/pdf" className="sr-only" tabIndex={-1} aria-label="Choose your plan's drug list (PDF)" onChange={(e) => read(e.target.files?.[0])} />
          <Button variant="secondary" size="sm" onClick={() => picker.current?.click()} loading={progress !== null}>
            Choose the drug list PDF
          </Button>
          {progress !== null && <Progress value={progress} label="Reading the drug list on this device" />}
          {note && <Notice tone="info">{note}</Notice>}

          {rows && rows.length > 0 && (
            <fieldset className="space-y-2">
              <legend className="mb-2 text-[15px] font-semibold text-ink">Which line is yours?</legend>
              {rows.map((r) => (
                <label key={r.line} className="flex min-h-11 cursor-pointer items-start gap-3 rounded-control border border-line px-3 py-2 has-checked:border-brand">
                  <input type="radio" name="drug-list-row" className="mt-1.5" onChange={() => pick(r)} />
                  <span className="min-w-0 text-[15px] leading-6">
                    <span className="block wrap-break-word text-ink">{r.line}</span>
                    <span className="text-sm text-muted">
                      Tier {r.tierNumber}
                      {r.tier ? `: ${TIER_LABEL[r.tier].toLowerCase()}` : ""}
                      {r.priorAuth ? ", PA (prior authorization)" : ""}
                      {r.stepTherapy ? ", ST (step therapy)" : ""}
                    </span>
                  </span>
                </label>
              ))}
              <p className="text-sm text-muted">
                Tier numbers mean different things on different plans. If the first pages of your list name each tier, check the tier below
                matches.
              </p>
            </fieldset>
          )}

          <fieldset className="space-y-3">
            <legend className="mb-1 text-[15px] font-semibold text-ink">{fromList ? "Check it, then save" : "Or set it yourself"}</legend>
            <label className="block space-y-1.5">
              <span className="text-sm font-medium text-ink">Tier on your plan</span>
              <select
                className="h-12 w-full rounded-control border border-line-strong bg-surface-2 px-3 text-base text-ink"
                value={draft.tier ?? ""}
                onChange={(e) => setDraft((d) => ({ ...d, tier: (e.target.value || null) as Tier | null }))}
              >
                <option value="">Choose…</option>
                {TIERS.map((t) => (
                  <option key={t} value={t}>
                    {TIER_LABEL[t]}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex min-h-11 items-center gap-3 text-[15px] text-ink">
              <input type="checkbox" checked={draft.priorAuth} onChange={(e) => setDraft((d) => ({ ...d, priorAuth: e.target.checked }))} />
              Needs prior authorization (PA)
            </label>
            <label className="flex min-h-11 items-center gap-3 text-[15px] text-ink">
              <input type="checkbox" checked={draft.stepTherapy} onChange={(e) => setDraft((d) => ({ ...d, stepTherapy: e.target.checked }))} />
              Step therapy (ST)
            </label>
          </fieldset>

          {error && <Notice tone="danger">{error}</Notice>}
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              disabled={!draft.tier}
              loading={saving}
              // A row from the list without PA means "no PA". Set by hand, unchecked only means "not known".
              onClick={() =>
                draft.tier &&
                save({ generic, brand: isBrand, tier: draft.tier, priorAuth: draft.priorAuth || (fromList ? false : null), stepTherapy: draft.stepTherapy || (fromList ? false : null) })
              }
            >
              Save and recheck
            </Button>
            {current && (
              <Button variant="ghost" size="sm" disabled={saving} onClick={() => save(null)}>
                Remove
              </Button>
            )}
            <Button variant="ghost" size="sm" disabled={saving} onClick={() => setOpen(false)}>
              Cancel
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
