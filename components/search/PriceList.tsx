import { strengthOf } from "@/lib/drugs";
import type { DrugLookup, DrugProduct } from "@/lib/services/DrugPricingService";

const money = (n: number) => n.toLocaleString("en-US", { style: "currency", currency: "USD" });

// Estimated cash price for every strength of a drug, brand and generic. Shown in the chat when it looks up a drug.
export default function PriceList({ result }: { result: DrugLookup }) {
  const genericFor = (brand: DrugProduct) =>
    result.products.find((p) => !p.isBrand && strengthOf(p.description) === strengthOf(brand.description));

  return (
    <div className="space-y-3">
      <div>
        <h3 className="font-medium capitalize">{result.genericName}</h3>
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
            <li key={p.description} className="rounded-xl border-[0.5px] border-gray-300 bg-white p-3">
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
                  <p className="font-medium">{money(p.estimatedCashPrice)}</p>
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
        Estimated cash price = what pharmacies pay (CMS NADAC, week of {result.asOf}) + a typical {money(result.dispensingFee)} dispensing
        fee. Real prices vary by pharmacy.
      </p>
    </div>
  );
}
