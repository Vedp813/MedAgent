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
        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-success-bg text-sm font-medium text-success uppercase">
          {email[0] ?? "?"}
        </span>
      </summary>
      <div className="absolute right-0 z-1200 mt-2 w-64 rounded-xl border-[0.5px] border-gray-300 bg-white p-2 shadow-sm">
        <p className="truncate px-3 py-2 text-xs text-gray-500">{email}</p>
        <Link href="/dashboard/plan" onClick={shut} className="flex h-11 items-center rounded-lg px-3 text-sm hover:bg-gray-50">
          Your plan
        </Link>
        <Link href="/dashboard/account" onClick={shut} className="flex h-11 items-center rounded-lg px-3 text-sm hover:bg-gray-50">
          Your data
        </Link>
        <form action={signout} className="mt-1 border-t-[0.5px] border-gray-200 pt-1">
          <SubmitButton pendingText="Signing out…" className="h-11 w-full justify-start! rounded-lg px-3 text-sm text-danger hover:bg-gray-50">
            Sign out
          </SubmitButton>
        </form>
      </div>
    </details>
  );
}
