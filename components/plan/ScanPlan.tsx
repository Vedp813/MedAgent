"use client";

import { Camera, FileUp } from "lucide-react";
import { useRef, useState } from "react";
import { extractPlanFields, type Extraction } from "@/core/fields";
import Notice from "@/components/ui/Notice";
import Progress from "@/components/ui/Progress";
import { card } from "@/components/ui/styles";
import { loadWebEmbedder } from "@/lib/web/embedder";
import { createWebOcr } from "@/lib/web/ocr";

type Stage = { label: string; value: number } | null;

// Scan an insurance card, EOB or Summary of Benefits. Everything runs in this browser tab: the image is read into
// memory, OCR'd and matched, then dropped — never uploaded, never stored.
export default function ScanPlan({ onDone, what = "Your insurance card (front and back) or a Summary of Benefits" }: { onDone: (x: Extraction) => void; what?: string }) {
  const [stage, setStage] = useState<Stage>(null);
  const [error, setError] = useState<string>();
  const camera = useRef<HTMLInputElement>(null);
  const picker = useRef<HTMLInputElement>(null);

  async function scan(file: File | undefined) {
    if (!file) return;
    if (!/^image\/|^application\/pdf$/.test(file.type)) return setError("Choose a photo or a PDF.");
    if (file.size > 25 * 1024 * 1024) return setError("That file is too big (25 MB max).");
    setError(undefined);
    const ocr = createWebOcr();
    try {
      // 0–60%: read the text. 60–90%: load the matching model (first time only). 90–100%: match fields.
      setStage({ label: "Reading your document", value: 0 });
      const { lines, text } = await ocr.recognize(file, (f) => setStage({ label: "Reading your document", value: f * 0.6 }));
      if (!lines.length) throw new Error("no text");
      setStage({ label: "Loading the on-device matcher (first time only, ~23 MB)", value: 0.6 });
      const embedder = await loadWebEmbedder(({ loaded, total }) => total && setStage({ label: "Loading the on-device matcher (first time only, ~23 MB)", value: 0.6 + 0.3 * (loaded / total) }));
      setStage({ label: "Finding your plan details", value: 0.9 });
      const extraction = await extractPlanFields(lines, embedder, text);
      setStage({ label: "Done", value: 1 });
      onDone(extraction);
    } catch (e) {
      setError(
        (e as Error).message === "no text"
          ? "We couldn't read any text. Try a sharper photo in good light, flat and filling the frame."
          : "Scanning didn't work on this device. You can enter your plan by hand instead.",
      );
    } finally {
      setStage(null);
      await ocr.dispose();
      if (camera.current) camera.current.value = "";
      if (picker.current) picker.current.value = "";
    }
  }

  return (
    <div className={`${card} space-y-4 p-5`}>
      <p className="text-[15px] text-muted">{what}. It never leaves this device.</p>
      {stage ? (
        <Progress value={stage.value} label={stage.label} />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          <button type="button" onClick={() => camera.current?.click()} className="inline-flex h-14 items-center justify-center gap-2 rounded-control bg-brand font-semibold text-on-brand">
            <Camera size={20} aria-hidden /> Take a photo
          </button>
          <button type="button" onClick={() => picker.current?.click()} className="inline-flex h-14 items-center justify-center gap-2 rounded-control border border-line-strong font-semibold text-ink hover:bg-surface-2">
            <FileUp size={20} aria-hidden /> Choose a photo or PDF
          </button>
        </div>
      )}
      <input ref={camera} type="file" accept="image/*" capture="environment" className="sr-only" tabIndex={-1} aria-hidden onChange={(e) => scan(e.target.files?.[0])} />
      <input ref={picker} type="file" accept="image/*,application/pdf" className="sr-only" tabIndex={-1} aria-label="Choose a photo or PDF of your insurance card or EOB" onChange={(e) => scan(e.target.files?.[0])} />
      {error && <Notice tone="warning">{error}</Notice>}
    </div>
  );
}
