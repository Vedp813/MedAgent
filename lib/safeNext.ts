// Cookie that carries `next` through Google sign-in / email confirmation (see app/login/actions.ts).
export const NEXT_COOKIE = "auth_next";

// Where to send the user after login. Only same-site paths — never "//evil.com" or "/\evil.com" (open redirect).
export function safeNext(next: unknown, fallback = "/dashboard"): string {
  return typeof next === "string" && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") ? next : fallback;
}
