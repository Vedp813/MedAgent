# MedAgent: board summary

**Vote: 2 fund if, 1 pass. Average score 4.3 / 10.**

| Lens | Score | Vote |
|---|---|---|
| Product | 6 | FUND IF |
| Offers | 4 | FUND IF |
| Monopoly | 3 | PASS |

Memos: [offers](board/offers.md) · [monopoly](board/monopoly.md) · [product](board/product.md) · [brief](board/brief.md)

## Risks raised by more than one member (all three raised each of these)

1. **The app lacks the data that decides the bill.** It has no per-pharmacy retail price (GoodRx is pending and is also a competitor), no plan formulary and no network status. So many answers will be "it depends" or "possible", and "find cheaper pharmacies" is really "nearest pharmacies". Nobody knows yet what share of real checks end in a definite dollar figure. That is the most important unknown number.
2. **It can't legally be a paid business on the current setup.** The paid tier rests on EOB reading, which may only use synthetic documents until BAA-covered hosting and AI exist. Vercel Hobby forbids commercial use. The free Gemini tier may train on inputs.
3. **No way to reach the patient at the moment of pain.** The shock happens at the counter, a few times a year at most, and no acquisition channel or acquisition cost exists.
4. **The price can't be collected.** "15% of self-reported savings, capped at $50/yr" can't be verified or billed, and the free tier already gives the core answer. *(Offers and Monopoly as a risk; Product as an open question.)*

## Where they disagree

- **Product vs Monopoly on the engine.** Product scores the deterministic engine, honest labels and pharmacist scripts as real craft (6/10). Monopoly says that know-how is not 10x better while the inputs are typed in by the user, and anyone holding claims data could give the exact answer (3/10).
- **Cut vs build.** Product wants scope *cut*: hide the map and stop work on the $99 and employer tiers. Monopoly wants something *added*: an outcome dataset that grows with every check. These fit together if the data loop is the only thing added.
- **Who pays.** Offers asks whether the payer should be an employer, broker or advocacy group instead of the patient. Product and Monopoly stay with the patient.

## Conditions checklist (merged)

Product
- [ ] Measure the **definite-answer rate**: on ~20 realistic bills, how many end in a dollar figure versus "it depends". Set the bar before testing.
- [ ] **Answer first, account later.** Show the verdict without login and ask for sign-up only to save it.
- [ ] Get a first answer from drug + quoted price + card photo **in under a minute** on a phone over cellular, with no EOB needed.
- [ ] When the answer is uncertain, give **the one question to ask the pharmacist** that settles it.
- [ ] **Cut to the core:** counter bill explanation + script. Relabel or hide the map until per-pharmacy prices exist, keep chat as a follow-up, and stop Tier 3/4 work.

Proof and data
- [ ] Run a real beta that measures **dollars saved per check** (price paid before vs after) on a few dozen real cases.
- [ ] Start a consented, no-PHI **outcome log** (quoted price, reason, what fixed it) as the start of proprietary data.
- [ ] Have a **plan B if GoodRx says no** for pharmacy-level or plan-specific prices.

Money and market
- [ ] Replace 15%-of-self-reported-savings with a **collectable price** (flat fee, one-time "fix my bill", or a B2B price) plus a guarantee the numbers can afford → /founder-pricing, /founder-cfo.
- [ ] Name **one beachhead segment** (e.g. Part D members on a brand drug in the January deductible stage) and size it from public sources → /founder-competitors.
- [ ] Find **one repeatable channel**: 100 real users with a known cost each and a measured repeat rate → /founder-marketing, /founder-launch.

Legal and launch
- [ ] Either build Plus on typed-in numbers only (no uploads), or budget **BAA-covered hosting and AI** before charging → /founder-ops, /founder-cfo.
- [ ] Move hosting off the **non-commercial** Vercel plan before taking money.
- [ ] Switch **Google sign-in to production**.

## The strongest version the board can see

This is narrower than what was pitched. MedAgent becomes a **free, no-login "pharmacy counter explainer"**: you enter the drug, the price you were quoted and your copay, and within a minute you get the most likely reason and the exact sentence to say to the pharmacist. If the app can't tell, it gives the one question that settles it. The map, chat, EOB upload and future tiers step back. Every check (with consent and no PHI) records what people were charged and what fixed it, which over time becomes a dataset of real counter outcomes that coupon sites and insurer apps don't publish. Money comes later and probably not from 15% of patient savings: more likely a flat fee for a "fix my bill" follow-up, or a B2B price for groups that see this pain across many people (patient advocates, benefits brokers, employers). The board would back that version once a measured definite-answer rate and real dollars-saved numbers exist.
