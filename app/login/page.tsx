import { safeNext } from "@/lib/safeNext";
import { login, loginWithGoogle, signup } from "./actions";

const input = "h-11 w-full rounded-lg border-[0.5px] border-gray-300 bg-white px-3 text-base outline-none focus:border-teal";

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { error, message, next } = await searchParams;

  return (
    <main className="flex flex-1 items-center justify-center p-4">
      <form className="w-full max-w-sm space-y-4 rounded-xl border-[0.5px] border-gray-300 bg-white p-6">
        <h1 className="text-xl font-medium">Sign in to MedAgent</h1>
        <input type="hidden" name="next" value={safeNext(next)} />

        {error && <p className="rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger">{error}</p>}
        {message && <p className="rounded-lg bg-success-bg px-3 py-2 text-sm text-success">{message}</p>}

        <label className="block space-y-1 text-sm">
          <span>Email</span>
          <input name="email" type="email" autoComplete="email" required className={input} />
        </label>
        <label className="block space-y-1 text-sm">
          <span>Password</span>
          <input name="password" type="password" autoComplete="current-password" minLength={8} required className={input} />
        </label>

        <div className="flex gap-2">
          <button formAction={login} className="flex-1 h-11 rounded-lg bg-teal px-4 font-medium text-white">
            Log in
          </button>
          <button formAction={signup} className="flex-1 h-11 rounded-lg border-[0.5px] border-gray-300 px-4 font-medium">
            Sign up
          </button>
        </div>

        <button
          formAction={loginWithGoogle}
          formNoValidate
          className="w-full h-11 rounded-lg border-[0.5px] border-gray-300 px-4 font-medium"
        >
          Continue with Google
        </button>
      </form>
    </main>
  );
}
