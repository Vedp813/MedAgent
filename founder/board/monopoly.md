# Monopoly lens
Score: 3/10 | Vote: PASS

## What is strong
- **A real, specific moment of pain.** "Card says $10, counter says $250" is a clear question that the coupon sites in the brief do not try to answer. Comprehension, not a coupon, is a different position, and that matters under this lens.
- **Know-how in a form that can be tested.** The 8-reason engine, the Likely / Possible / Ruled out grading and the scripts to read to the pharmacist are deterministic rules covered by 96 tests. That is the start of proprietary know-how: knowing *why* a bill is high, not just *what* a drug costs.
- **There is a small market to start in.** The deductible stage (Medicare Part D or a high-deductible commercial plan early in the plan year) is a narrow, repeatable cause of bill shock, and the engine already models it. A beachhead could fit there.
- **Low cost to keep going.** $0 to run, so the founder can keep looking for the secret without burning cash.

## What would kill it (the top 3, most dangerous first)
1. **No proprietary data, so not 10x better.** The three inputs that decide what a patient should pay are retail price per pharmacy, the plan's formulary and the pharmacy network, and the app has none of them. NADAC is public, and GoodRx (named as a competitor) holds the price access the app is waiting on. The engine explains from numbers the user types in. Anyone who holds the real claims and benefit data (the plan, its pharmacy-benefit manager, GoodRx) can give the exact answer instead of a likely one. On the inputs that matter, this is an incremental improvement, not a breakthrough.
2. **No distribution, and a pain that comes rarely.** The pain hits at the counter, a few times a year at most, and the product has no channel, no budget and one founder. Nothing pulls a patient back between bills, so there are no network effects and no brand. Revenue is 15% of self-reported savings, capped at $50/year, and it cannot be measured. How the first 100 users arrive and what each one costs is unknown.
3. **It cannot run as a business on its current footing.** Real EOBs are blocked until there is a HIPAA BAA, Vercel Hobby forbids commercial use, and the free Gemini tier may train on inputs. Plus, the paid tier (EOB reading, deductible-aware diagnosis) is exactly the part that needs real patient data. So the moat-building feature is the one it legally cannot ship at $0, and a funded copycat would not have that limit in month six.

## The questions I would ask the founder
- What is the secret? What do you know about why pharmacy bills surprise people that GoodRx, PBM apps and insurers' own apps do not, and why haven't they built it?
- Which small market do you own first? Name one segment (for example Part D members on a brand drug in January) and say why you would hold a large share of it. How big is it? Open: /founder-competitors.
- How do the first 100 users find you at the moment of the bill, and what does each cost? Open: /founder-marketing for channels, /founder-cfo for acquisition cost.
- Will patients actually come back, and would they pay 15% of savings they report themselves? Open: /founder-consumer for buy rate.
- What gets stronger with every user? Do outcomes (what users were actually charged, what fixed it) feed a dataset no one else has?
- What happens if GoodRx says no? Is there any path to per-pharmacy or plan-specific prices without the competitor's permission?
- Why now? What has changed (in Part D redesign, price-transparency rules or anything else) that opens this window today and didn't five years ago? State it with a source, not from memory.

## If FUND IF: the conditions
The vote is PASS. These would move it to FUND IF:
1. **A named beachhead with numbers.** One segment, sized from public sources, plus evidence that the app answers it better than the plan's own tools (/founder-competitors).
2. **A proprietary data loop.** Each check records, with consent and no PHI, the quoted price, the reason and the outcome, so the dataset grows into something a copycat cannot download. Show the first few hundred real outcomes.
3. **A distribution channel you can measure.** 100 real users from one repeatable channel, with a known cost each and a measured repeat rate (/founder-launch, then /founder-cfo).
4. **A compliant path to a price.** A budgeted plan for BAA-covered hosting and AI, and commercial hosting, before any real EOB or any charge (/founder-ops, /founder-cfo).
