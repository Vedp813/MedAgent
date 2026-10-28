"use client";

import { useState } from "react";
import Spinner from "@/components/ui/Spinner";
import SubmitButton from "@/components/ui/SubmitButton";
import { createClient } from "@/lib/supabase/client";
import type { EOBFields } from "@/lib/services/EOBParser";

export const LABELS: Record<keyof EOBFields, string> = {
  planName: "Plan name",
  planYear: "Plan year",
  deductibleTotal: "Deductible ($)",
  deductibleMet: "Deductible met so far ($)",
  oopMax: "Out-of-pocket max ($)",
  oopMet: "Out-of-pocket met so far ($)",
  formularyTier: "Formulary tier",
};
const TEXT_FIELDS: (keyof EOBFields)[] = ["planName", "formularyTier"];

// Shared with the chat's attach button. The PDF goes straight from the browser to the private bucket — never
// through our server — then /api/eob parses it with rules (no LLM) and deletes it.
export async function uploadEOB(file: File, userId: string): Promise<{ id: string; fields: EOBFields } | { error: string }> {
  if (file.type !== "application/pdf") return { error: "Please choose a PDF file." };
  if (file.size > 10 * 1024 * 1024) return { error: "PDF must be under 10 MB." };
  try {
    const storagePath = `${userId}/${crypto.randomUUID()}.pdf`;
    const { error } = await createClient().storage.from("eobs").upload(storagePath, file, { contentType: "application/pdf" });
    if (error) return { error: "Upload failed. Please try again." };
    const res = await fetch("/api/eob", { method: "POST", body: JSON.stringify({ storagePath }) });
    const json = await res.json();
    return res.ok ? json : { error: json.error };
  } catch {
    return { error: "Couldn't reach MedAgent. Check your connection and try again." };
  }
}

type State =
  | { step: "idle" | "working"; error?: string }
  | { step: "review"; id: string; fields: EOBFields; saved: boolean; error?: string };

export default function EOBUpload({ userId }: { userId: string }) {
  const [state, setState] = useState<State>({ step: "idle" });
  const [dragging, setDragging] = useState(false);

  async function upload(file: File | undefined) {
    if (!file) return;
    setState({ step: "working" });
    const result = await uploadEOB(file, userId);
    if ("error" in result) return setState({ step: "idle", error: result.error });
    setState({ step: "review", id: result.id, fields: result.fields, saved: false });
  }

  async function save(form: FormData) {
    if (state.step !== "review") return;
    const fields = Object.fromEntries(
      (Object.keys(LABELS) as (keyof EOBFields)[]).map((key) => {
        const v = String(form.get(key) ?? "").trim();
        return [key, v === "" ? null : TEXT_FIELDS.includes(key) ? v : Number(v)];
      }),
    );
    const res = await fetch("/api/eob", { method: "PATCH", body: JSON.stringify({ id: state.id, fields }) });
    const json = await res.json();
    setState(res.ok ? { ...state, fields: json.fields, saved: true, error: undefined } : { ...state, error: json.error });
  }

  if (state.step === "review") {
    const missing = Object.values(state.fields).filter((v) => v === null).length;
    return (
      <form action={save} className="space-y-4 rounded-xl border-[0.5px] border-gray-300 bg-white p-6">
        <div>
          <h2 className="font-medium">Check your plan details</h2>
          <p className="text-sm text-gray-600">
            {missing ? `We couldn't find ${missing} field${missing > 1 ? "s" : ""} — fill in what you know.` : "Everything was found. Correct anything that looks wrong."}
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {(Object.keys(LABELS) as (keyof EOBFields)[]).map((key) => (
            <label key={key} className="space-y-1 text-sm">
              <span className="text-gray-600">{LABELS[key]}</span>
              <input
                name={key}
                type={TEXT_FIELDS.includes(key) ? "text" : "number"}
                step={key === "planYear" ? 1 : 0.01}
                min={0}
                defaultValue={state.fields[key] ?? ""}
                placeholder="Not found"
                className="h-11 w-full rounded-lg border-[0.5px] border-gray-300 px-3 text-base outline-none focus:border-brand"
              />
            </label>
          ))}
        </div>
        {state.error && <p className="rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger">{state.error}</p>}
        {state.saved && <p className="rounded-lg bg-success-bg px-3 py-2 text-sm text-success">Saved.</p>}
        <div className="flex gap-2">
          <SubmitButton pendingText="Saving…" className="h-11 rounded-lg bg-brand px-4 font-medium text-on-brand">
            Save details
          </SubmitButton>
          <button type="button" onClick={() => setState({ step: "idle" })} className="h-11 rounded-lg border-[0.5px] border-gray-300 px-4 font-medium">
            Upload another
          </button>
        </div>
      </form>
    );
  }

  return (
    <div className="space-y-2">
      <label
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => { e.preventDefault(); setDragging(false); upload(e.dataTransfer.files[0]); }}
        className={`flex cursor-pointer flex-col items-center gap-1 rounded-xl border-[0.5px] border-dashed bg-white p-8 text-center ${dragging ? "border-brand" : "border-gray-300"}`}
      >
        <span className="flex items-center gap-2 font-medium">
          {state.step === "working" && <Spinner className="text-brand-ink" />}
          {state.step === "working" ? "Uploading and reading your EOB…" : "Upload your EOB (PDF)"}
        </span>
        <span className="text-sm text-gray-600">Drag and drop, or click to choose. Use a sample EOB — not a real one yet.</span>
        <input type="file" accept="application/pdf" className="sr-only" disabled={state.step === "working"} onChange={(e) => upload(e.target.files?.[0])} />
      </label>
      {state.error && <p className="rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger">{state.error}</p>}
    </div>
  );
}
