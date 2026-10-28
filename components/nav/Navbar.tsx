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

function Tabs({ className, item }: { className: string; item: (active: boolean) => string }) {
  const path = usePathname();
  return (
    <ul className={className}>
      {TABS.map((t) => {
        const active = path === t.href || (t.href === "/" && path.startsWith("/results")); // results belong to Check
        return (
          <li key={t.href} className="flex-1 sm:flex-none">
            <Link href={t.href} aria-current={active ? "page" : undefined} className={item(active)}>
              <TabIcon icon={t.icon} />
              {t.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

// Top bar on every page: logo · tabs · avatar (or "Log in"). Transparent over the page at the top, solid once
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
        className={`sticky top-0 z-1100 border-b transition-colors duration-200 ${
          scrolled ? "border-line bg-surface/90 backdrop-blur" : "border-transparent bg-transparent"
        }`}
      >
        <nav aria-label="Main" className="flex h-16 w-full items-center gap-6 px-4 sm:px-6 lg:px-10">
          <Logo />
          <Tabs
            className="hidden h-full flex-1 gap-1 sm:flex"
            item={(active) =>
              `flex h-full items-center gap-2 border-b-2 px-3 text-[15px] font-medium transition ${
                active ? "border-brand text-ink" : "border-transparent text-muted hover:text-ink"
              }`
            }
          />
          <div className="ml-auto flex items-center gap-1">
            <ThemeToggle />
            {email !== undefined ? <UserMenu email={email} /> : <LoginLink className={buttonClass("secondary", { size: "sm" })} />}
          </div>
        </nav>
      </header>

      <nav aria-label="Sections" className="fixed inset-x-0 bottom-0 z-1100 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur sm:hidden">
        <Tabs
          className="flex"
          item={(active) => `flex h-16 flex-col items-center justify-center gap-1 text-[13px] font-medium ${active ? "text-brand-ink" : "text-muted"}`}
        />
      </nav>
    </>
  );
}
