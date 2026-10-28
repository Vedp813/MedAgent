import { PharmacyRowsSkeleton } from "@/components/pharmacy/PharmacyRow";
import { ReasonsSkeleton } from "@/components/results/ReasonCard";
import { VerdictSkeleton } from "@/components/results/VerdictCard";

// Shown the moment "Check my price" is pressed (prefetched by next/form): the page's shape, never a blank screen.
export default function Loading() {
  return (
    <main className="mx-auto w-full max-w-7xl px-4 pt-20 sm:px-6 lg:pt-28">
      <div className="flex flex-col gap-6 lg:grid lg:grid-cols-[420px_1fr] lg:gap-8">
        <div className="space-y-6">
          <VerdictSkeleton />
          <ReasonsSkeleton />
        </div>
        <PharmacyRowsSkeleton />
      </div>
    </main>
  );
}
