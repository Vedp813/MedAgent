import Link from "next/link";
import Notice from "@/components/ui/Notice";
import type { Finding } from "@/lib/services/DiagnosisEngine";
import { lookupDrug, type DrugLookup } from "@/lib/services/DrugPricingService";
import { diagnoseProduct, latestPlan } from "@/lib/services/PriceCheck";
import { currentTier } from "@/lib/tiers";
import { createClient, getUser } from "@/lib/supabase/server";
import { checkHref, type CheckParams } from "./params";

const usd = (n: number) => n.toLocaleString("en-US", { style: "currency", currency: "USD" });
const card = "rounded-xl border-[0.5px] border-gray-300 bg-white p-4";

export default async function Diagnosis({ check }: { check: CheckParams }) {
  let lookup: DrugLookup | null;
  try {
    lookup = await lookupDrug(check.drug, check.qty);
  } catch {
    return <Notice tone="danger">The drug price service is unavailable right now. Refresh to try again.</Notice>;
  }
  if (!lookup) {
    return (
      <Notice tone="danger">
        We couldn&apos;t find &quot;{check.drug}&quot;. <Link href={checkHref("/", check)} className="underline">Check the spelling</Link>.
      </Notice>
    );
  }
  if (!lookup.products.length) return <Notice tone="warning">There&apos;s no government price data for {lookup.genericName} yet.</Notice>;

  const product = lookup.products.find((p) => p.description === check.product);
  if (!product) return <StrengthPicker lookup={lookup} check={check} />;

  // Public page: logged out = no saved plan (copay-only diagnosis) and no audit row (audit_log needs a user).
  const supabase = await createClient();
  const user = await getUser();
  const tier = user ? await currentTier(supabase) : "free";
  const plan = user && tier === "plus" ? await latestPlan(supabase) : null; // the deductible engine is a Plus feature
  if (user) await supabase.from("audit_log").insert({ action: "DRUG_SEARCH" });
  const d = diagnoseProduct(lookup, product, plan, check);

  const overcharged = d.overcharge !== null && d.overcharge > 0;
  // Our estimate can be above a plan's negotiated price; then it's an estimate, not what they "should" pay.
  const belowEstimate = d.expectedPrice !== null && d.actualPrice < d.expectedPrice;

  return (
    <div className="space-y-4">
      <div className={`${card} space-y-3`}>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <p className="text-xs text-gray-500">You were charged</p>
            <p className="text-2xl font-medium">{usd(d.actualPrice)}</p>
          </div>
          <div>
            <p className="text-xs text-gray-500">{belowEstimate ? "Our estimate" : "You should pay about"}</p>
            <p className="text-2xl font-medium">{d.expectedPrice === null ? "—" : usd(d.expectedPrice)}</p>
          </div>
        </div>
        {overcharged && <Notice tone="danger">That&apos;s about {usd(d.overcharge!)} more than expected.</Notice>}
        {d.overcharge === 0 && <Notice tone="success">You don&apos;t appear to be overcharged.</Notice>}
        <p>{d.diagnosis}</p>
      </div>

      {d.findings.length > 0 && (
        <div className="space-y-2">
          <h2 className="font-medium">Why</h2>
          {d.findings.map((f) => (
            <FindingCard key={f.reason} finding={f} />
          ))}
        </div>
      )}

      {d.actionItems.length > 0 && (
        <div className={`${card} space-y-2`}>
          <h2 className="font-medium">What to do</h2>
          <ol className="list-decimal space-y-1 pl-5 text-sm">
            {d.actionItems.map((a) => (
              <li key={a}>{a}</li>
            ))}
          </ol>
        </div>
      )}

      {!user && (
        <Notice tone="warning">
          This check doesn&apos;t know your deductible.{" "}
          <Link href="/login?next=/dashboard/plan" className="underline">
            Log in and add your plan
          </Link>{" "}
          for an answer that uses your deductible and out-of-pocket numbers.
        </Notice>
      )}
      {user && tier === "free" && (
        <Notice tone="warning">
          This check doesn&apos;t know your deductible. With <Link href="/dashboard/plan" className="underline">MedAgent Plus</Link> it
          uses your EOB&apos;s deductible and out-of-pocket numbers.
        </Notice>
      )}
      {user && tier === "plus" && !plan && (
        <Notice tone="warning">
          Add your plan details for a better answer — <Link href="/dashboard/plan" className="underline">upload your EOB</Link> so we know
          your deductible.
        </Notice>
      )}
      {check.copay === undefined && (
        <Notice tone="warning">
          <Link href={checkHref("/", check)} className="underline">Add the copay from your insurance card</Link> to see what you
          should pay.
        </Notice>
      )}

      <div className="space-y-1 text-xs text-gray-500">
        <p>
          {product.description} · estimated cash price {usd(product.estimatedCashPrice)} for {check.qty} ·{" "}
          <Link href={checkHref("/results", { ...check, product: undefined })} className="underline">
            change
          </Link>
        </p>
        <p>
          Estimates use government drug cost data (CMS NADAC, week of {lookup.asOf}) plus a typical dispensing fee. Your plan&apos;s
          negotiated price may differ.
        </p>
      </div>
    </div>
  );
}

function FindingCard({ finding: f }: { finding: Finding }) {
  return (
    <div className={`${card} space-y-2`}>
      <span className={`inline-block rounded-full px-2 py-0.5 text-xs ${f.certainty === "confirmed" ? "bg-danger-bg text-danger" : "bg-warning-bg text-warning"}`}>
        {f.certainty === "confirmed" ? "Found" : "Worth checking"}
      </span>
      <p className="text-sm">{f.detail}</p>
    </div>
  );
}

function StrengthPicker({ lookup, check }: { lookup: DrugLookup; check: CheckParams }) {
  return (
    <div className="space-y-3">
      <div>
        <h2 className="font-medium">Which one did you get?</h2>
        <p className="text-sm text-gray-600">It&apos;s on your prescription label. Prices are estimates for {check.qty}.</p>
      </div>
      <ul className="space-y-2">
        {lookup.products.map((p) => (
          <li key={p.description}>
            <Link
              href={checkHref("/results", { ...check, product: p.description })}
              className={`${card} flex min-h-11 items-center justify-between gap-3 hover:border-teal`}
            >
              <span className="min-w-0">
                <span className="block font-medium wrap-break-word">{p.description}</span>
                <span className={`text-xs ${p.isBrand ? "text-gray-600" : "text-success"}`}>{p.isBrand ? "Brand" : "Generic"}</span>
              </span>
              <span className="shrink-0 text-sm text-gray-600">~{usd(p.estimatedCashPrice)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
