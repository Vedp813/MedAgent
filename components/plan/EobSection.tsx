"use client";

import { Keyboard, ScanLine, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { createApiClient } from "@/core/api";
import type { Extraction } from "@/core/fields";
import { EobStatement, emptyEob, latestEob, type StoredEob } from "@/core/plan";
import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import Notice from "@/components/ui/Notice";
import { card } from "@/components/ui/styles";
import { input, Row, str, type Confidences } from "./PlanForm";
import ScanPlan from "./ScanPlan";

const api = createApiClient();
const money = (n: number | null) => (n === null ? "?" : `$${n.toLocaleString("en-US", { maximumFractionDigits: 2 })}`);
const dateLabel = (d: string | null) => (d ? new Date(`${d}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "No date");

const FIELDS = [
  ["deductibleMet", "Deductible met so far"],
  ["deductibleTotal", "Deductible (per year)"],
  ["oopMet", "Out-of-pocket met so far"],
  ["oopMax", "Out-of-pocket maximum"],
] as const;

// One EOB statement: its date and the year-to-date numbers. Saved as its own document; nothing else from the EOB.
export function EobForm({ initial, confidences, onSaved }: { initial: EobStatement; confidences: Confidences; onSaved: () => void }) {
  const router = useRouter();
  const [e, setE] = useState<EobStatement>(initial);
  const [unknown, setUnknown] = useState<Record<string, boolean>>({});
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);
  const set = <K extends keyof EobStatement>(k: K, v: EobStatement[K]) => setE((x) => ({ ...x, [k]: v }));

  async function save(ev: React.FormEvent) {
    ev.preventDefault();
    const parsed = EobStatement.safeParse(e);
    if (!parsed.success) return setError("Some details don't look right.");
    if ((e.deductibleTotal !== null && e.deductibleMet !== null && e.deductibleMet > e.deductibleTotal) || (e.oopMax !== null && e.oopMet !== null && e.oopMet > e.oopMax))
      return setError("An amount met can't be more than its total.");
    if (e.deductibleMet === null && e.oopMet === null) return setError("Add at least how much of your deductible or out-of-pocket you've met.");
    setSaving(true);
    try {
      await api.saveEob(parsed.data);
      router.refresh();
      onSaved();
    } catch {
      setError("We couldn't save this EOB. Try again.");
      setSaving(false);
    }
  }

  const filled = (k: (typeof FIELDS)[number][0]) => !!confidences?.[k] && confidences[k]!.value !== null;
  return (
    <form onSubmit={save} className={`${card} space-y-5 p-5 sm:p-6`}>
      <label className="block space-y-1.5">
        <span className="text-sm font-medium text-ink">Statement date</span>
        <input className={`${input} border-line-strong`} type="date" value={e.statementDate ?? ""} onChange={(x) => set("statementDate", x.target.value || null)} />
      </label>
      <div className="grid gap-5 sm:grid-cols-2">
        {FIELDS.map(([k, label]) => (
          <Row
            key={k}
            label={label}
            k={k}
            conf={confidences}
            filled={filled(k)}
            unknown={!!unknown[k]}
            onUnknown={(v) => {
              setUnknown((u) => ({ ...u, [k]: v }));
              if (v) set(k, null);
            }}
          >
            <div className="relative">
              <span className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-muted">$</span>
              <input
                className={`${input} border-line-strong pl-8`}
                type="number"
                inputMode="decimal"
                min={0}
                step={0.01}
                disabled={!!unknown[k]}
                value={str(e[k])}
                onChange={(x) => set(k, x.target.value === "" ? null : Number(x.target.value))}
                placeholder="Leave blank if unsure"
              />
            </div>
          </Row>
        ))}
      </div>
      {error && <Notice tone="danger">{error}</Notice>}
      <Button type="submit" full loading={saving} className="sm:w-full">
        Save this EOB
      </Button>
    </form>
  );
}

// "Your EOBs": every statement the user saved, newest first. The newest one's numbers are used for price checks.
export default function EobSection({ eobs, signedIn }: { eobs: StoredEob[]; signedIn: boolean }) {
  const router = useRouter();
  const [mode, setMode] = useState<"list" | "scan" | "review" | "manual">("list");
  const [extraction, setExtraction] = useState<Extraction | null>(null);
  const [error, setError] = useState<string>();
  const newest = latestEob(eobs);

  async function remove(id: string) {
    try {
      await api.deleteEob(id);
      router.refresh();
    } catch {
      setError("We couldn't delete that. Try again.");
    }
  }

  const done = () => setMode("list");
  const cancel = (
    <button type="button" onClick={done} className="inline-flex h-11 items-center text-sm font-medium text-brand-ink">
      Cancel
    </button>
  );

  if (mode === "scan")
    return (
      <div className="space-y-3">
        {cancel}
        <ScanPlan
          what="An Explanation of Benefits (EOB) from your insurer"
          onDone={(x) => {
            setExtraction(x);
            setMode("review");
          }}
        />
      </div>
    );
  if (mode === "review" && extraction)
    return (
      <div className="space-y-3">
        {cancel}
        {extraction.docType === "card" && <Notice tone="warning">This looks like an insurance card, not an EOB. Save it above under Your insurance, or fill in the EOB numbers here.</Notice>}
        <EobForm initial={extraction.eob} confidences={extraction.fields} onSaved={done} />
      </div>
    );
  if (mode === "manual")
    return (
      <div className="space-y-3">
        {cancel}
        <EobForm initial={emptyEob()} confidences={null} onSaved={done} />
      </div>
    );

  return (
    <div className="space-y-3">
      {eobs.length > 0 ? (
        <ul className={`${card} divide-y divide-line`}>
          {eobs.map((s) => (
            <li key={s.id} className="flex items-center gap-3 p-4">
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium text-ink">{dateLabel(s.eob.statementDate)}</span>
                  {s.eob === newest && <Chip tone="brand">Used for checks</Chip>}
                  {s.id === "session" && <Chip>This session only</Chip>}
                </div>
                <p className="num text-sm text-muted">
                  Deductible {money(s.eob.deductibleMet)} of {money(s.eob.deductibleTotal)} · Out-of-pocket {money(s.eob.oopMet)} of {money(s.eob.oopMax)}
                </p>
              </div>
              <button type="button" onClick={() => remove(s.id)} aria-label={`Delete the EOB from ${dateLabel(s.eob.statementDate)}`} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted hover:bg-surface-2 hover:text-coral">
                <Trash2 size={18} aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-[15px] text-muted">No EOBs yet. Add your latest one so checks know how much of your deductible is left.</p>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <Button type="button" variant="secondary" onClick={() => setMode("scan")}>
          <ScanLine size={18} aria-hidden /> Scan an EOB
        </Button>
        <Button type="button" variant="secondary" onClick={() => setMode("manual")}>
          <Keyboard size={18} aria-hidden /> Enter the numbers
        </Button>
      </div>
      {!signedIn && <p className="text-sm text-muted">Signed out, only your latest EOB is kept, for this session. Log in to keep a history.</p>}
      {error && <Notice tone="danger">{error}</Notice>}
    </div>
  );
}
