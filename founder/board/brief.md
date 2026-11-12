# Board brief: MedAgent

## The idea (from founder/idea.md)

- **What it is:** a web app (installable PWA) that explains why a patient was charged more at the pharmacy than the copay on their insurance card, tells them what they should actually pay, and shows nearby pharmacies.
- **Who it is for:** US patients with prescription insurance (commercial or Medicare Part D) who were surprised by a pharmacy bill. Example: the card says $10 copay, the pharmacist asks for $250.
- **What it sells, at what price:**
  - Free tier: drug price lookup, basic diagnosis, chat assistant, pharmacy map.
  - Planned "Plus" tier: 15% of the savings it finds, capped at $50/year. Adds explanation-of-benefits (EOB) reading, deductible-aware diagnosis, copay-card matching.
  - No payment processor yet. A switch currently gives every user Plus for free. Savings would be self-reported by users, so the 15% fee cannot be measured automatically.
  - Planned later (not built): $99/year plan comparison, open-enrollment and HSA advice; $3–8 per member per month sold to employers.
- **Where and how:** online, US-wide, live at med-agent-8pp8.vercel.app. How customers will find it is not decided.
- **Budget and constraints:** $0 budget; every service must run on a free tier with no credit card. Solo founder who also built it.

## What exists today (the founder's own project notes)

- Built and working: home-page price check (drug, amount charged, quantity, copay, ZIP) → results page with a verdict ("you should pay about $X"), 8 possible reasons why the bill is high (each marked Likely / Possible / Ruled out, with a script to read to the pharmacist), and a map of nearby pharmacies.
- The "should pay" answer comes from fixed, deterministic rules applied to the user's plan numbers (deductible, out-of-pocket max, tier copays), not from an AI model. 96 automated tests.
- Users can scan their insurance card or EOB on their phone (text recognition runs on the device) or type the numbers in. Plan data is encrypted at rest.
- A chat assistant answers insurance questions from 3 government documents (CMS glossary, Medicare drug coverage guide) and can call the price/diagnosis tools.
- Account export and delete, audit log, security headers.

## Known limits (stated by the founder)

- **Prices:** the only free drug-price data is the government's NADAC dataset, which is what pharmacies pay wholesale, not what a patient pays at the counter. The app shows it only as a "fair-price reference". Real retail cash prices per pharmacy need the GoodRx API, applied for and still pending. So pharmacies are ranked by distance only; no per-pharmacy prices.
- **Insurance network:** whether a pharmacy is in the user's insurance network is unknown (shown as unknown).
- **Formulary:** the app does not know the user's plan's drug list; it assumes a brand drug is "preferred" unless told otherwise.
- **Health-data law:** no free service signs a HIPAA business associate agreement, so the founder's rule is that only sample/synthetic documents may be uploaded until paid, compliant hosting exists (Supabase Team + HIPAA add-on, a BAA-covered host, a BAA-covered AI model). The free Gemini AI tier may use inputs to improve Google's products.
- **Hosting:** Vercel Hobby (free) is for non-commercial use only.
- **Sign-in:** Google sign-in is in "testing" mode (only listed test users can use it) until switched to production.
- **Copay cards:** only 2 manufacturer copay cards are verified in the knowledge base (Eliquis, Xarelto).
- **Users:** beta launch has not happened. No user, traffic or revenue numbers exist.

## Competitors the founder lists

| Competitor | Gap the founder sees |
|---|---|
| GoodRx | Cash/coupon prices only, no insurance or deductible awareness |
| RxSavings | Business-to-business only (sold to McKesson) |
| Scripta | Business-to-business only, through employers |
| Mark Cuban Cost Plus Drugs | Generics only, no insurance layer |
| Capsule | Delivery focus, no price intelligence |

The founder's claim: MedAgent is the only tool combining insurance comprehension, consumer UX and an AI agent.

## What the founder wants from the board

An honest read on how the project stands as a business and what they most need to look at next.
