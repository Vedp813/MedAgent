"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { signout } from "@/app/login/actions";
import SubmitButton from "@/components/ui/SubmitButton";

// Avatar button with a small dropdown. <details> does open/close and keyboard; we only add outside-click + Escape.
export default function UserMenu({ email }: { email: string }) {
  const ref = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    const close = (e: Event) => {
      if (ref.current?.open && (e instanceof KeyboardEvent ? e.key === "Escape" : !ref.current.contains(e.target as Node))) ref.current.open = false;
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, []);

  const shut = () => ref.current && (ref.current.open = false);

  return (
    <details ref={ref} className="relative">
      <summary
        aria-label="Account menu"
        className="flex h-11 w-11 cursor-pointer list-none items-center justify-center rounded-full [&::-webkit-details-marker]:hidden"
      >
        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand text-sm font-bold text-on-brand">
          {(email[0] ?? "?").toUpperCase()}
        </span>
      </summary>
      <div className="absolute right-0 z-1200 mt-2 w-64 origin-top-right rounded-card border border-line bg-surface p-2 shadow-float transition-[opacity,transform] duration-(--dur-short) ease-out motion-reduce:transition-none [@starting-style]:scale-95 [@starting-style]:opacity-0">
        <p className="truncate px-3 py-2 text-[13px] text-muted">{email}</p>
        <Link href="/plan" onClick={shut} className="flex h-11 items-center rounded-full px-3 text-[15px] text-ink hover:bg-surface-2">
          Your plan
        </Link>
        <Link href="/account" onClick={shut} className="flex h-11 items-center rounded-full px-3 text-[15px] text-ink hover:bg-surface-2">
          Your data
        </Link>
        <form action={signout} className="mt-1 pt-1">
          <SubmitButton pendingText="Signing out…" className="h-11 w-full justify-start! rounded-full px-3 text-[15px] text-coral hover:bg-surface-2">
            Sign out
          </SubmitButton>
        </form>
      </div>
    </details>
  );
}
