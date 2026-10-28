import { LoadingCard } from "@/components/ui/Spinner";

// Shown the moment a tab is clicked (the navbar stays, it's in the layout) until the page is ready.
// /ask, /account and /results have their own, more specific loaders.
export default function Loading() {
  return (
    <main className="mx-auto w-full max-w-5xl px-4 pt-6 pb-28 sm:px-6">
      <LoadingCard label="Loading…" className="h-64" />
    </main>
  );
}
