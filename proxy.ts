import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

// Visible to everyone: Check (/) and Pharmacies (/pharmacies). Anything that shows results needs login: /results,
// the chat (/ask) and account (/account), and a pharmacy search (/api/pharmacies, 401). The login returns to `next`.
const PROTECTED = ["/ask", "/account", "/results"];

// Content-Security-Policy with a fresh nonce per request (Next.js 16 guide): only our own scripts can run,
// so injected <script> tags are blocked. Next applies the nonce to its scripts automatically.
function contentSecurityPolicy(nonce: string) {
  const dev = process.env.NODE_ENV === "development";
  const supabase = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  return [
    "default-src 'self'",
    // 'wasm-unsafe-eval': on-device OCR (Tesseract) and embeddings (ONNX Runtime) compile WebAssembly. It allows
    // WASM only — not eval() of JavaScript. Their scripts load from /vendor via import() from our nonced bundle.
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic' 'wasm-unsafe-eval'${dev ? " 'unsafe-eval'" : ""}`,
    // OCR, pdf.js and ONNX Runtime run in workers from /vendor (same origin); ONNX Runtime may also spawn a blob: worker.
    "worker-src 'self' blob:",
    // Dev injects <style> tags without a nonce; a nonce would make browsers ignore 'unsafe-inline'.
    dev ? "style-src 'self' 'unsafe-inline'" : `style-src 'self' 'nonce-${nonce}'`,
    // style="…" attributes (animation stagger, progress width). Attributes can't run code; <style> blocks stay nonce-only.
    "style-src-attr 'unsafe-inline'",
    "img-src 'self' blob: data: https://tile.openstreetmap.org",
    "font-src 'self'",
    `connect-src 'self' ${supabase}${dev ? " ws:" : ""}`, // browser → Supabase Storage (EOB upload)
    "object-src 'none'",
    "base-uri 'self'",
    // Google sign-in posts to our server action, which redirects to Supabase, which redirects to Google.
    `form-action 'self' ${supabase} https://accounts.google.com`,
    "frame-ancestors 'none'",
    ...(dev ? [] : ["upgrade-insecure-requests"]),
  ].join("; ");
}

// Refreshes the Supabase session cookie on every request and bounces logged-out users
// away from protected pages. This is an optimistic check only: pages and API routes
// still verify the user themselves, and RLS is the real enforcement.
export async function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const csp = contentSecurityPolicy(nonce);

  // Rebuilt after any cookie refresh, so the page always sees the latest cookies plus the CSP/nonce.
  const next = () => {
    const headers = new Headers(request.headers);
    headers.set("x-nonce", nonce);
    headers.set("Content-Security-Policy", csp);
    const res = NextResponse.next({ request: { headers } });
    res.headers.set("Content-Security-Policy", csp);
    return res;
  };
  let response = next();

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = next();
          cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
          Object.entries(headers).forEach(([key, value]) => response.headers.set(key, value));
        },
      },
    },
  );

  const { data } = await supabase.auth.getClaims();

  if (!data?.claims && PROTECTED.some((p) => request.nextUrl.pathname.startsWith(p))) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = new URLSearchParams({ next: request.nextUrl.pathname + request.nextUrl.search }).toString();
    return NextResponse.redirect(url);
  }

  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
