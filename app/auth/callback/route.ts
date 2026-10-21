import { NextResponse, type NextRequest } from "next/server";
import { NEXT_COOKIE, safeNext } from "@/lib/safeNext";
import { createClient } from "@/lib/supabase/server";

// Google sign-in and email confirmation links land here with ?code=... to finish signing in.
// Then back to where the user was (a ?next= param from older links, else the cookie set by app/login/actions.ts).
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      const next = safeNext(request.nextUrl.searchParams.get("next") ?? request.cookies.get(NEXT_COOKIE)?.value);
      const res = NextResponse.redirect(new URL(next, request.url));
      res.cookies.delete(NEXT_COOKIE);
      return res;
    }
  }
  return NextResponse.redirect(new URL("/login?error=Confirmation link is invalid or expired", request.url));
}
