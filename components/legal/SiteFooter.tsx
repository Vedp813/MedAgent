"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogoMark } from "@/components/ui/Logo";

// On every page (root layout) except the Ask chat, which fills the screen and has its own disclaimer.
// Phones: padded above the fixed bottom tab bar.
export default function SiteFooter() {
  if (usePathname() === "/ask") return null;
  return (
    <footer className="mt-auto border-t border-line pt-(--space-2xl) pb-[calc(env(safe-area-inset-bottom)+6rem)] text-sm text-muted sm:pb-(--space-2xl)">
      <div className="container grid gap-(--space-lg) lg:grid-cols-12 lg:gap-x-(--gap-columns)">
        <p className="flex items-center gap-(--space-sm) text-lg font-extrabold text-ink lg:col-span-3">
          <LogoMark className="h-7 w-7 shrink-0" />
          MedAgent
        </p>
        <p className="max-w-[60ch] leading-6 lg:col-span-6">
          MedAgent gives suggestions, not fixed answers. Prices and reasons are estimates. Your insurer and pharmacy decide
          what you pay, so confirm with them. Not medical advice. © 2026 MedAgent
        </p>
        <nav aria-label="Legal" className="flex gap-(--space-lg) lg:col-span-3 lg:justify-end">
          <Link href="/terms" className="inline-flex h-11 items-center font-semibold text-ink hover:text-brand-ink">
            Terms
          </Link>
          <Link href="/privacy" className="inline-flex h-11 items-center font-semibold text-ink hover:text-brand-ink">
            Privacy
          </Link>
        </nav>
      </div>
    </footer>
  );
}
