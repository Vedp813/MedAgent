import Form from "next/form";
import Link from "next/link";
import Navbar from "@/components/nav/Navbar";
import Logo from "@/components/ui/Logo";
import Notice from "@/components/ui/Notice";
import SubmitButton from "@/components/ui/SubmitButton";
import { createClient } from "@/lib/supabase/server";

const input = "h-12 w-full rounded-lg border-[0.5px] border-gray-300 bg-white px-3 text-base outline-none focus:border-teal";
const STEPS = [
  ["Tell us what you were charged", "The drug, the price at the counter, and the copay on your card."],
  ["See why", "Deductible, wrong pharmacy, brand vs generic, prior authorization — in plain English."],
  ["Pay less", "What you should pay, what to ask, and cheaper pharmacies nearby."],
];

export default async function Home({ searchParams }: PageProps<"/">) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const prefill = await searchParams; // "Edit check" from /results sends the previous values back
  const value = (key: string) => (typeof prefill[key] === "string" ? prefill[key] : undefined);

  const email = data?.claims?.email;

  return (
    <>
      {data?.claims ? (
        <Navbar email={typeof email === "string" ? email : ""} />
      ) : (
        <header className="border-b-[0.5px] border-gray-300 bg-white">
          <div className="flex h-16 items-center justify-between px-4 sm:px-6">
            <Logo />
            <Link href="/login" className="flex h-10 items-center rounded-lg border-[0.5px] border-gray-300 bg-white px-4 text-sm">
              Log in
            </Link>
          </div>
        </header>
      )}
      <main className="mx-auto w-full max-w-xl space-y-8 px-4 pt-6 pb-24 sm:pt-12">
        <section className="space-y-2">
          <h1 className="text-3xl font-medium sm:text-4xl">Your card says $10. The pharmacy says $250.</h1>
          <p className="text-gray-600">
            MedAgent explains why, tells you what you should actually pay, and finds cheaper pharmacies nearby.
          </p>
        </section>

        {/* GET form: works before JavaScript loads, and /results is a shareable URL. next/form prefetches
          /results/loading.tsx, so pressing the button switches to the loading screen instantly. */}
        <Form action="/results" className="space-y-4 rounded-xl border-[0.5px] border-gray-300 bg-white p-4 sm:p-6">
          {value("error") && <Notice tone="danger">Please check the drug name and prices and try again.</Notice>}
          {value("message") && <Notice tone="success">{value("message")}</Notice>}

          <label className="block space-y-1 text-sm">
            <span>Prescription</span>
            <input
              name="drug"
              required
              minLength={2}
              maxLength={60}
              placeholder="e.g. Lipitor"
              autoCapitalize="none"
              defaultValue={value("drug")}
              className={input}
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1 text-sm">
              <span>What you were charged</span>
              <input
                name="quoted"
                required
                type="number"
                inputMode="decimal"
                min={0}
                max={100000}
                step={0.01}
                placeholder="$250"
                defaultValue={value("quoted")}
                className={input}
              />
            </label>
            <label className="block space-y-1 text-sm">
              <span>Quantity</span>
              <input name="qty" type="number" inputMode="numeric" min={1} max={1000} defaultValue={value("qty") ?? 30} className={input} />
            </label>
            <label className="block space-y-1 text-sm">
              <span>
                Copay on your card <span className="text-gray-500">(optional)</span>
              </span>
              <input
                name="copay"
                type="number"
                inputMode="decimal"
                min={0}
                max={100000}
                step={0.01}
                placeholder="$10"
                defaultValue={value("copay")}
                className={input}
              />
            </label>
            <label className="block space-y-1 text-sm">
              <span>
                ZIP code <span className="text-gray-500">(optional)</span>
              </span>
              <input
                name="zip"
                inputMode="numeric"
                pattern="\d{5}"
                maxLength={5}
                autoComplete="postal-code"
                placeholder="90007"
                defaultValue={value("zip")}
                className={input}
              />
            </label>
          </div>

          <SubmitButton pendingText="Checking…" className="h-12 w-full rounded-lg bg-teal font-medium text-white">
            Explain my price
          </SubmitButton>
          {!data?.claims && <p className="text-center text-xs text-gray-500">Free. You&apos;ll be asked to log in to see your results.</p>}
        </Form>

        <ol className="space-y-3">
          {STEPS.map(([title, body], i) => (
            <li key={title} className="flex gap-3">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-success-bg text-sm text-success">
                {i + 1}
              </span>
              <span>
                <span className="block font-medium">{title}</span>
                <span className="text-sm text-gray-600">{body}</span>
              </span>
            </li>
          ))}
        </ol>
      </main>
    </>
  );
}
