"use client";

import { MessageCircle, X } from "lucide-react";
import { useEffect, useState } from "react";
import { ASK_EVENT } from "@/components/pharmacy/PharmacyFinder";

// Chat on /results: the header's "Ask about this" (AskButton, wider screens) or the Ask button in the phone action bar
// opens a side drawer / bottom sheet. It stays mounted while closed (hidden + inert), so the conversation and a
// reply that's still streaming survive closing it.
export default function ChatDrawer({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const show = () => setOpen(true);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    addEventListener(ASK_EVENT, show);
    addEventListener("keydown", esc);
    return () => {
      removeEventListener(ASK_EVENT, show);
      removeEventListener("keydown", esc);
    };
  }, []);

  return (
    <>
      <div aria-hidden onClick={() => setOpen(false)} className={`fixed inset-0 z-1200 bg-page/60 transition-opacity duration-(--dur-short) motion-reduce:transition-none ${open ? "opacity-100" : "pointer-events-none opacity-0"}`} />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Ask about this price"
        inert={!open}
        className={`fixed inset-x-0 bottom-0 z-1300 flex h-[88dvh] flex-col gap-2 rounded-t-[16px] bg-page p-3 shadow-glow transition-[transform,visibility] duration-(--dur-long) ease-out motion-reduce:transition-none sm:inset-x-auto sm:inset-y-0 sm:right-0 sm:h-auto sm:w-[440px] sm:rounded-none sm:rounded-l-[16px] ${
          open ? "visible translate-0" : "invisible translate-y-full sm:translate-x-full sm:translate-y-0"
        }`}
      >
        <div className="flex shrink-0 items-center justify-between px-1">
          <span aria-hidden className="mx-auto h-1.5 w-10 rounded-full bg-line-strong sm:hidden" />
          <button type="button" onClick={() => setOpen(false)} aria-label="Close chat" className="ml-auto flex h-11 w-11 items-center justify-center rounded-full text-muted hover:bg-surface-2">
            <X size={20} aria-hidden />
          </button>
        </div>
        <div className="min-h-0 flex-1">{children}</div>
      </div>
    </>
  );
}

// Opens the drawer from the results header on wider screens (phones use the Ask button in the bottom action bar).
// In the header, not floating, so it never covers the pharmacy list.
export function AskButton() {
  return (
    <button
      type="button"
      onClick={() => dispatchEvent(new Event(ASK_EVENT))}
      className="press hidden h-11 items-center gap-2 whitespace-nowrap rounded-full border border-line-strong px-4 text-sm font-semibold text-ink hover:bg-surface-2 sm:inline-flex"
    >
      <MessageCircle size={18} aria-hidden /> Ask about this
    </button>
  );
}
