import Link from "next/link";

// ponytail: placeholder home; the real search page is Phase 6.
export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center gap-4 p-6">
      <h1 className="text-3xl font-medium">MedAgent</h1>
      <p className="text-gray-600">
        Your card says $10 copay. The pharmacy says $250. Find out why — and where it&apos;s cheaper.
      </p>
      <Link href="/dashboard" className="w-fit rounded-lg bg-teal px-4 py-2 font-medium text-white">
        Go to dashboard
      </Link>
    </main>
  );
}
