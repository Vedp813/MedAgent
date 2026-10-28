"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogoMark } from "@/components/ui/Logo";

// On every page (root layout) except the Ask chat, which fills the screen and has its own disclaimer.
// Phones: padded above the fixed bottom tab bar.
export default function SiteFooter() {
  if (usePathname() === "/ask") return null;
  return (
    <footer className="mt-auto px-4 pt-8 pb-[calc(env(safe-area-inset-bottom)+5.5rem)] text-sm text-muted sm:px-6 sm:pb-8 lg:px-10">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="flex max-w-2xl items-start gap-3">
          <LogoMark className="mt-0.5 h-6 w-6 shrink-0" />
          <span>
          MedAgent gives suggestions, not fixed answers. Prices and reasons are estimates. Your insurer and pharmacy decide
          what you pay, so confirm with them. Not medical advice. © 2026 MedAgent
          </span>
        </p>
        <nav aria-label="Legal" className="flex shrink-0 gap-1">
          <Link href="/terms" className="inline-flex h-11 items-center px-2 font-medium text-ink hover:text-brand-ink">
            Terms
          </Link>
          <Link href="/privacy" className="inline-flex h-11 items-center px-2 font-medium text-ink hover:text-brand-ink">
            Privacy
          </Link>
        </nav>
      </div>
    </footer>
  );
}
