"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";

// Copies `text` and shows a "Copied" toast for 2s (announced to screen readers).
export default function CopyButton({ text, label = "Copy" }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked (insecure context / permissions): the text is still on screen to copy by hand.
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={copy}
        className="inline-flex h-11 items-center gap-2 rounded-control border border-line-strong px-4 text-sm font-medium text-ink transition-colors hover:bg-surface-2"
      >
        {copied ? <Check size={16} aria-hidden /> : <Copy size={16} aria-hidden />}
        {label}
      </button>
      <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-24 z-1300 flex justify-center lg:bottom-8">
        {copied && (
          <span className="rise inline-flex items-center gap-2 rounded-full bg-ink px-4 py-2 text-sm font-medium text-page shadow-glow">
            <Check size={16} aria-hidden /> Copied
          </span>
        )}
      </div>
    </>
  );
}
