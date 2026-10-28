import Link from "next/link";
import GoogleLogo from "@/components/ui/GoogleLogo";
import Logo from "@/components/ui/Logo";
import SubmitButton from "@/components/ui/SubmitButton";
import { buttonClass } from "@/components/ui/styles";
import { safeNext } from "@/lib/safeNext";
import { login, loginWithGoogle, signup } from "./actions";

const input =
  "h-12 w-full rounded-full border border-transparent bg-surface-2 px-5 text-base text-ink outline-none transition-[border-color] duration-200 placeholder:text-faint focus:border-brand";

// Split screen: the form on the page ground; on wide screens an orange stage cut by the capsule's round end carries
// the product's question (same motif as the home hero). No navbar here (Navbar hides itself on /login).
export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { error, message, next } = await searchParams;

  return (
    <main className="grid flex-1 lg:grid-cols-2">
      <div className="flex flex-col px-4 pt-6 pb-16 sm:px-6 lg:px-10">
        <Logo />
        <div aria-hidden className="mt-8 h-20 rounded-tl-[72px] bg-brand lg:hidden" />
        <form className="mx-auto mt-10 w-full max-w-sm space-y-5 lg:my-auto">
          <div className="space-y-3">
            <h1 className="font-display text-[clamp(2.25rem,1.6rem+2.6vw,3.25rem)] leading-[0.95] font-extrabold tracking-[-0.035em] text-ink">
              Sign in
            </h1>
            <p className="prose-serif text-lg leading-7 text-ink">Your plan stays private to your account, encrypted.</p>
          </div>
          <input type="hidden" name="next" value={safeNext(next)} />

          {error && <p className="rounded-[16px] bg-coral-soft px-4 py-3 text-[15px] text-ink">{error}</p>}
          {message && <p className="rounded-[16px] bg-brand-soft px-4 py-3 text-[15px] text-ink">{message}</p>}

          <label className="block space-y-1.5">
            <span className="text-[15px] font-medium text-ink">Email</span>
            <input name="email" type="email" autoComplete="email" required className={input} />
          </label>
          <label className="block space-y-1.5">
            <span className="text-[15px] font-medium text-ink">Password</span>
            <input name="password" type="password" autoComplete="current-password" minLength={8} required aria-describedby="pw-rule" className={input} />
            <span id="pw-rule" className="block text-[13px] text-muted">
              At least 8 characters.
            </span>
          </label>

          <div className="flex gap-3">
            <SubmitButton formAction={login} pendingText="Logging in…" className={`${buttonClass("primary")} flex-1`}>
              Log in
            </SubmitButton>
            <SubmitButton formAction={signup} pendingText="Signing up…" className={`${buttonClass("secondary")} flex-1`}>
              Sign up
            </SubmitButton>
          </div>

          <SubmitButton formAction={loginWithGoogle} formNoValidate pendingText="Opening Google…" className={`${buttonClass("secondary")} w-full gap-3`}>
            <GoogleLogo /> Continue with Google
          </SubmitButton>

          <p className="text-[13px] leading-5 text-muted">
            By continuing you agree to the{" "}
            <Link href="/terms" className="font-medium text-brand-ink underline">
              Terms
            </Link>{" "}
            and{" "}
            <Link href="/privacy" className="font-medium text-brand-ink underline">
              Privacy Policy
            </Link>
            . MedAgent gives suggestions, not fixed answers.
          </p>
        </form>
      </div>

      <div className="shutter relative hidden overflow-hidden bg-brand p-14 text-on-brand rounded-tl-[240px] lg:mt-24 lg:flex lg:flex-col lg:justify-end">
        <div>
          <p className="font-display text-[clamp(52px,5.2vw,80px)] leading-[0.95] font-extrabold tracking-[-0.035em]">
            <span className="block">Why $250,</span>
            <span className="block">not $10?</span>
          </p>
          <p className="prose-serif mt-6 max-w-[36ch] text-lg leading-7">
            Sign in to see the answer for your prescription: what you should pay, why, and where to pay less.
          </p>
        </div>
      </div>
    </main>
  );
}
