# Product lens
Score: 6/10 | Vote: FUND IF

## What is strong

- **The moment is sharp and real.** "My card says $10, the pharmacist wants $250." One sentence, one scene, no paragraph needed. The pitch passes the simplicity test: *your card says $10, the counter says $250, MedAgent tells you why and what to say.*
- **The answer is built to be trusted.** The verdict comes from deterministic rules, not a model. One verdict object drives the headline, the "should pay" number and the action, so they cannot contradict each other. 96 tests back it up. This is craft in the parts nobody sees.
- **Honest numbers are a design rule.** NADAC is labelled "fair-price reference", pharmacies say "Nearest" and never an invented "Best price", every price carries a source chip, and the deductible is never assumed met. Most products in this space cut that corner.
- **The output ends in an action.** Each likely reason comes with a script to read to the pharmacist. That carries the user from "why" to doing something about it, which is where the experience has to land.

## What would kill it (the top 3, most dangerous first)

1. **At the counter, the answer is often "it depends."** The facts that settle the bill are the deductible paid so far, the formulary tier, network status and the real cash price. The app has none of them by default. It does not know the plan's drug list, network status is "unknown", and there are no per-pharmacy prices. A patient standing in line rarely knows how much of their deductible they have paid. If most first checks end in `need_plan` or `depends_on_deductible`, the core promise is not kept, however well the rest is built. Nobody knows that share yet, and it is the most important number for this product.
2. **The first five minutes have seams in the worst place.** Per the project notes, the path at the counter is: form → login wall (`/results` needs an account) → "which strength did you get?" → plan setup (card scan downloads about 40 MB of on-device models the first time, on cellular) → verdict. Every step comes before the answer and costs a user who is stressed and has a pharmacist waiting. The product starts from the engine and works forward. It needs to start from the 60 seconds at the counter and work back.
3. **The product promises things it cannot deliver yet, and the paid tier depends on one of them.** The tagline says "find cheaper pharmacies", but the map ranks by distance only. The Plus tier's headline feature is EOB reading, yet the founder's own rule says only synthetic EOBs may be uploaded until a BAA-covered stack exists. So the paid product cannot be used on real data today. Add the chat, the RAG corpus, the card and EOB scanners and the planned $99 and employer tiers, and that is a lot of surface for a product whose one thing still is not reliable.

## The questions I would ask the founder

- On a real phone over cellular, how long does it take to go from opening the app to having a sentence to say to the pharmacist? Have you timed it?
- Out of 20 realistic bills, how many end in a specific dollar figure and how many end in "it depends"? Write down the bar you need before you run them.
- If only one screen could stay, which one? What is the case for keeping the map before per-pharmacy prices exist?
- Has anyone read one of the scripts to a real pharmacist? What came back? The pharmacist's screen shows the claim result (deductible, tier, rejection code). Can the product's first move be to tell the user exactly what to ask for?
- Why does the answer need an account at all? What breaks if the verdict is shown first and sign-up only saves it?
- Would people pay 15% of savings they report themselves, and would they report them? Open question for /founder-consumer (buy rate) and /founder-cfo (whether self-reported savings can support the fee).
- Most people meet this product after the bad moment, not during it. How do they find it in time? Open question: /founder-competitors (which other tools already sit at that moment, such as the insurer apps, GoodRx and pharmacy apps).

## If FUND IF: the conditions

1. **Cut to the one thing:** explain the counter bill and give the script. Hide the map until per-pharmacy prices exist, or relabel it as a directions helper. Move chat behind the verdict as "ask a follow-up". Stop work on the $99 and employer tiers.
2. **Answer first, account later.** Show the verdict without login, then ask for sign-up only to save the plan or the check.
3. **Make "it depends" rare or useful.** Ask one question the user can answer at the counter, such as "has the pharmacy said you are in the deductible? yes / no / not sure". When the answer is still uncertain, give the exact question to ask the pharmacist that settles it. Measure the definite-answer rate on realistic bills and hit the bar you set before testing.
4. **Do not charge for something that cannot be used legally.** Either build Plus on numbers the user types in (no document upload), or put the BAA-covered stack in place before Plus launches. Fix the obvious launch seams too: switch Google sign-in to production and move hosting off the non-commercial plan before taking money.
