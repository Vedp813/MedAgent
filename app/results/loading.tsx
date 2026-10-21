import { LoadingCard } from "@/components/ui/Spinner";

// Shown the moment "Explain my price" is pressed (prefetched by next/form), until the page's own streams start.
export default function Loading() {
  return (
    <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6">
      <LoadingCard label="Checking your price…" hint="Looking up government drug prices and your plan." className="h-64" />
    </main>
  );
}
