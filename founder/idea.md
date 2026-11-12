# MedAgent

- What it is: a web app (installable PWA) that explains why a patient was charged more at the pharmacy than the copay on their insurance card, tells them what they should actually pay, and shows nearby pharmacies.
- Who it is for: US patients with prescription insurance (commercial or Medicare Part D) who were surprised by a pharmacy bill, e.g. a card says $10 copay and the counter says $250.
- What it sells, at what price: Free tier (drug price lookup, basic diagnosis, chat, pharmacy map). Planned "Plus" tier: 15% of the savings it finds, capped at $50/year (EOB parsing, deductible-aware diagnosis, coupon/copay-card matching). No payments are taken today; every user currently gets Plus for free. Later tiers (not built): $99/year plan comparison / HSA advice; $3–8 per member per month for employers.
- Where and how: online, US-wide, deployed at med-agent-8pp8.vercel.app. Customer acquisition channel not decided.
- Budget and constraints: $0. Every service must be on a free tier with no credit card. Solo founder-builder. Product is built (Phases 0–11 done, 96 automated tests); beta launch not done.
