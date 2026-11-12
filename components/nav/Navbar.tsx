"use client";

import { MapPin, MessageCircle, Receipt, type LucideIcon } from "lucide-react";
import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import Logo from "@/components/ui/Logo";
import Spinner from "@/components/ui/Spinner";
import { buttonClass } from "@/components/ui/styles";
import LoginLink from "./LoginLink";
import ThemeToggle from "./ThemeToggle";
import UserMenu from "./UserMenu";

// Check = "why was I charged this?" (the price-check form on /). Ask = the chat, which also does drug prices
// and pharmacy maps. Pharmacies = search the map directly. Plan and Account live in the avatar menu.
const TABS: { href: string; label: string; icon: LucideIcon }[] = [
  { href: "/", label: "Check", icon: Receipt },
  { href: "/ask", label: "Ask", icon: MessageCircle },
  { href: "/pharmacies", label: "Pharmacies", icon: MapPin },
];

// Swaps the icon for a spinner while that tab's page is loading — same size, so nothing shifts.
function TabIcon({ icon: Icon }: { icon: LucideIcon }) {
  const { pending } = useLinkStatus();
  if (pending) return <Spinner className="h-5 w-5" />;
  return <Icon size={20} aria-hidden />;
}

function Tabs({ className, item, icons = false }: { className: string; item: (active: boolean) => string; icons?: boolean }) {
  const path = usePathname();
  return (
    <ul className={className}>
      {TABS.map((t) => {
        const active = path === t.href || (t.href === "/" && path.startsWith("/results")); // results belong to Check
        return (
          <li key={t.href} className="flex-1 sm:flex-none">
            <Link href={t.href} aria-current={active ? "page" : undefined} className={item(active)}>
              {icons ? <TabIcon icon={t.icon} /> : <PendingMark />}
              {t.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

// Desktop tabs are text only; while a tab's page loads, a small spinner sits beside its name (fixed width, no shift).
function PendingMark() {
  const { pending } = useLinkStatus();
  return <span aria-hidden className="w-4">{pending && <Spinner className="h-4 w-4" />}</span>;
}

// Top bar on every page: the wordmark, three tabs, then theme and account (or "Log in"). A hairline appears once
// scrolled. Phones: tabs move to a bottom bar (thumb reach); pages under it add bottom padding (pb-24+).
export default function Navbar({ email }: { email?: string }) {
  const path = usePathname();
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(scrollY > 8);
    onScroll();
    addEventListener("scroll", onScroll, { passive: true });
    return () => removeEventListener("scroll", onScroll);
  }, []);
  if (path === "/login") return null;

  return (
    <>
      <header
        className={`sticky top-0 z-(--z-sticky-nav) border-b bg-page transition-colors duration-(--dur-short) ${scrolled ? "border-line" : "border-transparent"}`}
      >
        {/* Edge-aligned bar: the wordmark and the three tabs on the left, theme and account on the right. */}
        <nav aria-label="Main" className="container flex h-16 items-center gap-(--space-xl)">
          <Logo />
          <Tabs
            className="hidden h-full flex-1 gap-(--space-lg) sm:flex"
            item={(active) =>
              `flex h-full items-center gap-1 border-b-2 text-base transition-colors ${
                active ? "border-brand font-semibold text-ink" : "border-transparent text-muted hover:text-ink"
              }`
            }
          />
          <div className="ml-auto flex items-center gap-(--space-2xs)">
            <ThemeToggle />
            {email !== undefined ? <UserMenu email={email} /> : <LoginLink className={buttonClass("secondary", { size: "sm" })} />}
          </div>
        </nav>
      </header>

      <nav aria-label="Sections" className="fixed inset-x-0 bottom-0 z-(--z-sticky-nav) border-t border-line bg-page pb-[env(safe-area-inset-bottom)] sm:hidden">
        <Tabs
          icons
          className="flex"
          item={(active) => `flex h-16 flex-col items-center justify-center gap-1 text-sm ${active ? "font-semibold text-ink" : "text-muted"}`}
        />
      </nav>
    </>
  );
}
