import Link from "next/link";
import FaqSearch from "@/components/results/FaqSearch";
import ReasonCard from "@/components/results/ReasonCard";
import { REASONS } from "@/components/results/reasons";
import VerdictCard from "@/components/results/VerdictCard";
import { ButtonLink } from "@/components/ui/Button";
import { PriceChip, StatusChip } from "@/components/ui/Chip";
import CopyButton from "@/components/ui/CopyButton";
import Notice from "@/components/ui/Notice";
import { card } from "@/components/ui/styles";
import DrugListCheck from "@/components/results/DrugListCheck";
import { coverageFor, PLAN_TYPE_LABEL, type Plan, type Tier } from "@/core/plan";
import type { DrugLookup, DrugProduct } from "@/lib/services/DrugPricingService";
import { getCheckResult } from "./data";
import { checkHref, type CheckParams } from "./params";

const usd = (n: number) => n.toLocaleString("en-US", { style: "currency", currency: "USD" });

// The answer: VerdictCard (or the strength picker / an error), plus the reasons as chips on phones.
export async function Verdict({ check }: { check: CheckParams }) {
  const r = await getCheckResult(check);
  const edit = checkHref("/", check);

  if (r.kind === "unavailable")
    return (
      <Notice tone="danger" action={<ButtonLink href={checkHref("/results", check)} variant="secondary" size="sm">Try again</ButtonLink>}>
        The drug price service isn&apos;t answering right now.
      </Notice>
    );
  if (r.kind === "notfound")
    return (
      <Notice tone="warning" action={<ButtonLink href={edit} variant="secondary" size="sm">Edit the drug name</ButtonLink>}>
        We couldn&apos;t find &quot;{check.drug}&quot;. Check the spelling on your label. Brand or generic both work.
      </Notice>
    );
  if (r.kind === "nodata") return <Notice tone="info">There&apos;s no government price data for {r.lookup.genericName} yet, so we can&apos;t check this price.</Notice>;
  if (r.kind === "pick") return <StrengthPicker lookup={r.lookup} check={check} />;

  const { d, product, plan, savedPlan } = r;
  const needsPlan = d.verdict.kind === "need_plan" || d.verdict.kind === "depends_on_deductible";
  const planHref = `/plan?next=${encodeURIComponent(checkHref("/results", check))}`;
  const open = d.reasons.filter((x) => x.status !== "Ruled out");
  return (
    <div className="space-y-4">
      <VerdictCard
        verdict={d.verdict}
        paid={check.quoted}
        fairPrice={product.estimatedCashPrice}
        label={`${product.description}, ${check.qty}`}
        cta={needsPlan ? { href: planHref, label: savedPlan ? "Update your plan" : "Add your plan" } : check.zip ? { href: "#pharmacies", label: "See pharmacies near you" } : { href: "#reasons", label: "See why" }}
      />
      <p className="flex flex-wrap items-center gap-x-3 text-sm text-muted">
        <span>{plan?.planType ? `Using your plan: ${PLAN_TYPE_LABEL[plan.planType]}.` : savedPlan ? "Using your plan (type not set)." : "No plan saved."}</span>
        <Link href={planHref} className="inline-flex h-11 items-center font-semibold text-brand-ink underline">
          {savedPlan ? "Edit plan" : "Add plan"}
        </Link>
      </p>
      {plan?.planType !== "none" && <DrugListCheck {...drugListProps(r.lookup, product, plan)} />}
      {/* Phones: a quick summary of what's Likely / Possible; the full cards come after the pharmacies. */}
      {open.length > 0 && (
        <nav aria-label="Why" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 lg:hidden">
          {open.map((f) => {
            const { title, icon: Icon } = REASONS[f.id];
            return (
              <a
                key={f.id}
                href={`#reason-${f.id}`}
                className={`inline-flex h-11 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-medium ${f.status === "Likely" ? "bg-coral-soft text-coral" : "bg-amber-soft text-amber"}`}
              >
                <Icon size={16} aria-hidden /> {title}
              </a>
            );
          })}
        </nav>
      )}
    </div>
  );
}

// Why: Likely and Possible reasons as cards, Ruled out ones with their one-line reason, then the matched
// explanations and scripts from the knowledge base, the FAQ, and the data sources.
export async function Reasons({ check }: { check: CheckParams }) {
  const r = await getCheckResult(check);
  if (r.kind !== "ok") return null;
  const { d, product, lookup, explain } = r;
  const open = d.reasons.filter((x) => x.status !== "Ruled out");
  const ruledOut = d.reasons.filter((x) => x.status === "Ruled out");

  return (
    <section id="reasons" aria-labelledby="reasons-title" className="scroll-mt-24 space-y-3">
      <h2 id="reasons-title" className="font-display text-2xl font-bold text-ink">
        Why your price is what it is
      </h2>
      {open.length === 0 && <Notice tone="success">None of the 8 common reasons for a high price showed up in your numbers.</Notice>}
      {open.map((f, i) => (
        <ReasonCard key={f.id} reason={f.id} status={f.status} detail={f.text} script={f.script} i={i} />
      ))}

      {ruledOut.length > 0 && (
        <details className={`${card} group px-(--space-md) pb-(--space-2xs) open:pb-(--space-md)`}>
          <summary className="flex h-12 cursor-pointer list-none items-center justify-between text-[15px] font-medium text-ink [&::-webkit-details-marker]:hidden">
            Ruled out ({ruledOut.length})
            <span className="text-sm text-muted group-open:hidden">Show</span>
          </summary>
          <ul className="space-y-3 pb-4">
            {ruledOut.map((x) => {
              const { title, icon: Icon } = REASONS[x.id];
              return (
                <li key={x.id} className="space-y-1">
                  <div className="flex items-center justify-between gap-3 text-[15px] text-ink">
                    <span className="flex items-center gap-2">
                      <Icon size={20} aria-hidden /> {title}
                    </span>
                    <StatusChip status="Ruled out" />
                  </div>
                  <p className="pl-7 text-sm text-muted">{x.text}</p>
                </li>
              );
            })}
          </ul>
        </details>
      )}

      {explain.terms.length > 0 && (
        <div className={`${card} space-y-3 p-4`}>
          <h3 className="font-semibold text-ink">What these terms mean</h3>
          <dl className="space-y-3">
            {explain.terms.map((t) => (
              <div key={t.id}>
                <dt className="text-[15px] font-medium text-ink">{t.title}</dt>
                <dd className="text-[15px] leading-6 text-muted">{t.body}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}

      {explain.scripts.length > 0 && (
        <div className={`${card} space-y-3 p-4`}>
          <h3 className="font-semibold text-ink">What to say</h3>
          <ul className="space-y-3">
            {explain.scripts.map((s) => (
              <li key={s.id} className="space-y-1.5 rounded-control bg-surface-2 p-3">
                <p className="text-[13px] font-medium text-faint">{s.title}</p>
                <p className="text-[15px] leading-6 text-ink">“{s.body}”</p>
                <CopyButton text={s.body} label="Copy" />
              </li>
            ))}
          </ul>
        </div>
      )}

      <FaqSearch />

      <div className="space-y-2 text-sm text-muted">
        <p className="flex flex-wrap items-center gap-2">
          <span>
            {product.description} · fair-price reference <span className="num">{usd(product.estimatedCashPrice)}</span> for {check.qty}
          </span>
          <PriceChip source="Fair-price reference" />
          <Link href={checkHref("/results", { ...check, product: undefined })} className="font-medium text-brand-ink underline">
            Change strength
          </Link>
        </p>
        <p>
          The fair-price reference is what pharmacies pay to buy the drug (CMS NADAC, week of {lookup.asOf}) plus a typical dispensing fee. It is not what
          you pay at the counter. Explanations are fixed text from MedAgent&apos;s knowledge base, filled with your numbers.
        </p>
      </div>
    </section>
  );
}

// What the drug-list panel needs: which names to look for, and the engine's tier guess it replaces.
function drugListProps(lookup: DrugLookup, product: DrugProduct, plan: Plan | null) {
  const brand = product.isBrand ? (lookup.brandNames.find((b) => product.description.toUpperCase().startsWith(b.toUpperCase())) ?? lookup.brandNames[0] ?? null) : null;
  return {
    generic: lookup.genericName,
    isBrand: product.isBrand,
    name: brand ?? lookup.genericName,
    include: brand ? [brand] : [lookup.genericName],
    exclude: brand ? [] : lookup.brandNames,
    strength: product.description,
    planType: plan?.planType ?? null,
    assumed: (product.isSpecialty ? "specialty" : product.isBrand ? "preferredBrand" : "generic") as Tier,
    current: coverageFor(plan, lookup.genericName, product.isBrand),
  };
}

function StrengthPicker({ lookup, check }: { lookup: DrugLookup; check: CheckParams }) {
  return (
    <section aria-labelledby="pick-title" className="rise space-y-3">
      <div>
        <h2 id="pick-title" className="font-display text-2xl font-bold text-ink">
          Which one did you get?
        </h2>
        <p className="text-[15px] text-muted">It&apos;s on your prescription label.</p>
      </div>
      <ul className="space-y-2">
        {lookup.products.map((p, i) => (
          <li key={p.description} className="rise" style={{ "--i": i } as React.CSSProperties}>
            <Link
              href={checkHref("/results", { ...check, product: p.description })}
              className={`${card} flex min-h-14 items-center justify-between gap-3 px-4 py-3 hover:border-brand hover:bg-surface-2`}
            >
              <span className="min-w-0">
                <span className="block font-semibold wrap-break-word text-ink">{p.description}</span>
                <span className={`text-sm ${p.isBrand ? "text-muted" : "text-brand-ink"}`}>{p.isBrand ? "Brand" : "Generic"}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
