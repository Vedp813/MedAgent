import Link from "next/link";
import GoogleLogo from "@/components/ui/GoogleLogo";
import Logo from "@/components/ui/Logo";
import SubmitButton from "@/components/ui/SubmitButton";
import { buttonClass } from "@/components/ui/styles";
import { safeNext } from "@/lib/safeNext";
import { login, loginWithGoogle, signup } from "./actions";

const input =
  "h-12 w-full rounded-control border border-line-strong bg-surface-2 px-4 text-base text-ink placeholder:text-faint focus-visible:-outline-offset-2";

// Split screen in the container: the form on five columns; on wide screens the product's question on a tinted panel
// beside it. No navbar here (Navbar hides itself on /login).
export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { error, message, next } = await searchParams;

  return (
    <main className="container grid flex-1 gap-(--space-2xl) pt-(--space-lg) pb-(--space-2xl) lg:grid-cols-12 lg:gap-x-(--gap-columns)">
      <div className="flex flex-col lg:col-span-5">
        <Logo />
        <form className="mt-(--space-2xl) w-full max-w-sm space-y-(--space-lg) lg:mt-(--space-3xl)">
          <div className="space-y-3">
            <h1 className="text-(length:--text-display-s) text-ink">Sign in</h1>
            <p className="prose-serif lead text-ink">Your plan stays private to your account, encrypted.</p>
          </div>
          <input type="hidden" name="next" value={safeNext(next)} />

          {error && <p className="rounded-control bg-coral-soft px-4 py-3 text-base text-ink">{error}</p>}
          {message && <p className="rounded-control bg-brand-soft px-4 py-3 text-base text-ink">{message}</p>}

          <label className="block space-y-1.5">
            <span className="text-sm font-semibold text-ink">Email</span>
            <input name="email" type="email" autoComplete="email" required className={input} />
          </label>
          <label className="block space-y-1.5">
            <span className="text-sm font-semibold text-ink">Password</span>
            <input name="password" type="password" autoComplete="current-password" minLength={8} required aria-describedby="pw-rule" className={input} />
            <span id="pw-rule" className="block text-sm text-muted">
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

          <p className="text-sm leading-5 text-muted">
            By continuing you agree to the{" "}
            <Link href="/terms" className="font-semibold text-brand-ink underline">
              Terms
            </Link>{" "}
            and{" "}
            <Link href="/privacy" className="font-semibold text-brand-ink underline">
              Privacy Policy
            </Link>
            . MedAgent gives suggestions, not fixed answers.
          </p>
        </form>
      </div>

      <div className="hidden flex-col justify-end rounded-card bg-surface-2 p-(--space-2xl) lg:col-span-6 lg:col-start-7 lg:mt-(--space-3xl) lg:flex">
        <p className="font-display text-(length:--text-display) leading-none font-extrabold tracking-(--tracking-display) text-ink">
          Why $250,
          <br />
          not $10?
        </p>
        <p className="prose-serif lead mt-(--space-lg) text-ink">
          Sign in to see the answer for your prescription: what you should pay, why, and where to pay less.
        </p>
      </div>
    </main>
  );
}
