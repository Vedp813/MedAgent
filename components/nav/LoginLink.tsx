"use client";

// "Log in" that comes back to this exact page (path + query, e.g. a filled-in /results check) after login.
// The href is filled in on click so it works on static pages too (no useSearchParams); without JS it's plain /login.
export default function LoginLink({ className, children = "Log in" }: { className: string; children?: React.ReactNode }) {
  return (
    <a
      href="/login"
      onClick={(e) => {
        e.currentTarget.href = `/login?next=${encodeURIComponent(location.pathname + location.search)}`;
      }}
      className={className}
    >
      {children}
    </a>
  );
}
