"use client";

import { useState } from "react";
import type { DrugLookup, DrugProduct } from "@/lib/services/DrugPricingService";

const money = (n: number) => n.toLocaleString("en-US", { style: "currency", currency: "USD" });
// "LIPITOR 20 MG TABLET" and "ATORVASTATIN 20 MG TABLET" → both "20 MG TABLET"
const strength = (description: string) => description.match(/\d.*$/)?.[0] ?? description;

export default function DrugSearch() {
  const [result, setResult] = useState<DrugLookup | null>(null);
  const [error, setError] = useState<string>();
  const [loading, setLoading] = useState(false);

  async function search(form: FormData) {
    setLoading(true);
    setError(undefined);
    const params = new URLSearchParams({ name: String(form.get("name")), quantity: String(form.get("quantity") || 30) });
    const res = await fetch(`/api/drugs?${params}`);
    const json = await res.json();
    setLoading(false);
    if (!res.ok) {
      setResult(null);
      setError(json.error);
    } else setResult(json);
  }

  const genericFor = (brand: DrugProduct) =>
    result?.products.find((p) => !p.isBrand && strength(p.description) === strength(brand.description));

  return (
    <section className="space-y-4">
      <form action={search} className="flex flex-col gap-2 sm:flex-row">
        <label className="flex-1">
          <span className="sr-only">Drug name</span>
          <input
            name="name"
            required
            minLength={2}
            maxLength={60}
            placeholder="Drug name, e.g. Lipitor"
            autoComplete="off"
            autoCapitalize="none"
            enterKeyHint="search"
            className="h-12 w-full rounded-lg border-[0.5px] border-gray-300 bg-white px-3 text-base outline-none focus:border-teal"
          />
        </label>
        <div className="flex gap-2">
          <label className="flex h-12 items-center gap-2 rounded-lg border-[0.5px] border-gray-300 bg-white px-3 text-sm text-gray-600">
            Qty
            <input name="quantity" type="number" inputMode="numeric" min={1} max={1000} defaultValue={30} className="w-14 text-base text-gray-900 outline-none" />
          </label>
          <button disabled={loading} className="h-12 flex-1 rounded-lg bg-teal px-5 font-medium text-white disabled:opacity-60 sm:flex-none">
            {loading ? "Checking…" : "Check price"}
          </button>
        </div>
      </form>

      {error && <p className="rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger">{error}</p>}

      {result && (
        <div className="space-y-3">
          <div>
            <h2 className="text-lg font-medium capitalize">{result.genericName}</h2>
            {result.brandNames.length > 0 && <p className="text-sm text-gray-600">Brand names: {result.brandNames.join(", ")}</p>}
          </div>

          {result.products.length === 0 && (
            <p className="rounded-lg border-[0.5px] border-warning-border bg-warning-bg px-3 py-2 text-sm text-warning">
              No government price data for this drug yet.
            </p>
          )}

          <ul className="space-y-2">
            {result.products.map((p) => {
              const generic = p.isBrand ? genericFor(p) : undefined;
              return (
                <li key={p.description} className="rounded-xl border-[0.5px] border-gray-300 bg-white p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <p className="font-medium wrap-break-word">{p.description}</p>
                      <div className="flex flex-wrap gap-1 text-xs">
                        <span className={`rounded-full px-2 py-0.5 ${p.isBrand ? "bg-gray-100 text-gray-700" : "bg-success-bg text-success"}`}>
                          {p.isBrand ? "Brand" : "Generic"}
                        </span>
                        {p.isSpecialty && <span className="rounded-full bg-warning-bg px-2 py-0.5 text-warning">Specialty</span>}
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-lg font-medium">{money(p.estimatedCashPrice)}</p>
                      <p className="text-xs text-gray-500">for {result.quantity}</p>
                    </div>
                  </div>
                  <p className="mt-2 text-xs text-gray-500">
                    Pharmacy pays {money(p.unitCost)} per {p.pricingUnit === "EA" ? "unit" : p.pricingUnit.toLowerCase()}
                  </p>
                  {generic && generic.estimatedCashPrice < p.estimatedCashPrice && (
                    <p className="mt-2 rounded-lg bg-success-bg px-3 py-2 text-sm text-success">
                      Generic is about {money(generic.estimatedCashPrice)} — save {money(p.estimatedCashPrice - generic.estimatedCashPrice)}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>

          <p className="text-xs text-gray-500">
            Estimated cash price = what pharmacies pay (CMS NADAC, week of {result.asOf}) + a typical {money(result.dispensingFee)} dispensing fee.
            Real prices vary by pharmacy.
          </p>
        </div>
      )}
    </section>
  );
}
