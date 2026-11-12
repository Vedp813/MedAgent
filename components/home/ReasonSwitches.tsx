// What we check, as rows: each reason the price can be wrong in one plain sentence, its consequence beside it.
// Figures come from the sample on this page (Part D, $615 deductible, $47 copay) and the verified Eliquis co-pay
// card; nothing invented.
const REASONS = [
  { says: "Your deductible isn't met yet.", then: "Until it is, you pay the plan's full price. In the sample above: $250 now, $47 once the $615 is used." },
  { says: "The pharmacy is out of network.", then: "Your plan may pay little or nothing there. The same drug in network can cost just your copay." },
  { says: "You got the brand; a generic exists.", then: "Same medicine, same strength. The generic usually costs a fraction, and you can ask for it." },
  { says: "Paying cash would cost less.", then: "When the cash price is below your copay, we tell you. You can skip insurance for that fill." },
  { says: "The drug maker has a copay card.", then: "With its co-pay card, Eliquis is about $10 instead of $250 on commercial plans. Medicare can't use them." },
];

export default function ReasonSwitches() {
  return (
    <ul data-reveal className="divide-y divide-line border-y border-line">
      {REASONS.map((r) => (
        <li key={r.says} className="grid gap-(--space-xs) py-(--space-lg) lg:grid-cols-12 lg:gap-x-(--gap-columns)">
          <h3 className="text-ink lg:col-span-5">{r.says}</h3>
          <p className="prose-serif text-base leading-7 text-ink lg:col-span-6 lg:col-start-7">{r.then}</p>
        </li>
      ))}
    </ul>
  );
}
