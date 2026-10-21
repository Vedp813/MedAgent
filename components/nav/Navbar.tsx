"use client";

import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import Logo from "@/components/ui/Logo";
import Spinner from "@/components/ui/Spinner";
import LoginLink from "./LoginLink";
import UserMenu from "./UserMenu";

// Check = "why was I charged this?" (the price-check form on /). Ask = the chat, which also does drug prices
// and pharmacy maps. Pharmacies = search the map directly.
// Plan and Account live in the avatar menu. Icon paths (24×24, stroked) — inline so there's no icon dependency.
const TABS = [
  { href: "/", label: "Check", icon: ["M5 2h14v20l-3-2-2 2-2-2-2 2-2-2-3 2z", "M9 7h6", "M9 11h6", "M9 15h4"] },
  { href: "/dashboard", label: "Ask", icon: ["M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"] },
  { href: "/pharmacies", label: "Pharmacies", icon: ["M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0z", "M12 7a3 3 0 1 0 0 6 3 3 0 1 0 0-6z"] },
];

// Swaps the icon for a spinner while that tab's page is loading — same size, so nothing shifts.
function TabIcon({ paths }: { paths: string[] }) {
  const { pending } = useLinkStatus();
  if (pending) return <Spinner className="h-5 w-5 border-[1.5px] sm:h-4 sm:w-4" />;
  return (
    <svg viewBox="0 0 24 24" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5 sm:h-4 sm:w-4">
      {paths.map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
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
              <TabIcon paths={t.icon} />
              {t.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

// Top bar on every page. Wide screens: logo · tabs · avatar (or "Log in" when signed out).
// Phones: logo · avatar on top, tabs in a bottom bar (thumb reach, like a native app) —
// pages under it add bottom padding (pb-24). Check and Pharmacies are public; Ask needs login (proxy.ts).
export default function Navbar({ email }: { email?: string }) {
  return (
    <>
      <header className="sticky top-0 z-1100 border-b-[0.5px] border-gray-300 bg-white/95 backdrop-blur">
        {/* Full width: logo at the far left, avatar at the far right. */}
        <nav aria-label="Main" className="flex h-16 w-full items-center gap-6 px-4 sm:px-6">
          <Logo />
          <Tabs
            className="hidden h-full flex-1 sm:flex"
            item={(active) =>
              `flex h-full items-center gap-2 border-b-2 px-3 text-sm ${
                active ? "border-teal text-gray-900" : "border-transparent text-gray-500 hover:text-gray-900"
              }`
            }
          />
          <div className="ml-auto">
            {email !== undefined ? (
              <UserMenu email={email} />
            ) : (
              <LoginLink className="flex h-10 items-center rounded-lg border-[0.5px] border-gray-300 bg-white px-4 text-sm hover:border-teal" />
            )}
          </div>
        </nav>
      </header>

      <nav aria-label="Sections" className="fixed inset-x-0 bottom-0 z-1100 border-t-[0.5px] border-gray-300 bg-white pb-[env(safe-area-inset-bottom)] sm:hidden">
        <Tabs
          className="flex"
          item={(active) => `flex h-16 flex-col items-center justify-center gap-1 text-[11px] ${active ? "text-teal" : "text-gray-500"}`}
        />
      </nav>
    </>
  );
}
