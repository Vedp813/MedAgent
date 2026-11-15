# MedAgent

**Find out why your prescription costs more than your copay, what you should pay, and where it's cheaper.**

Live: **https://med-agent-21.vercel.app/**

![MedAgent home](docs/screenshots/home.png)

## The problem

Your insurance card says $10. The pharmacist says $250. Nobody tells you why: the deductible, the pharmacy network,
brand vs generic, a missing prior authorization or a copay card nobody mentioned. MedAgent explains it in plain
English, tells you what you should actually pay, and what to say at the counter.

It's not a coupon site. It's an insurance explainer, and the pharmacy counter is just where the confusion shows up.

## What it does

- **Add your plan.** Scan your insurance card or an EOB (Explanation of Benefits) on your phone, or type the numbers
  in. "I don't know" is fine for any field.
- **Enter the drug**, the price you were charged and, optionally, the pharmacy you used.
- **Get a verdict:** what you should pay, where that number comes from, and how much you'd save.
- **Check the drug against your plan's drug list** (formulary PDF, read on your device) so the tier and any prior
  authorization or step therapy come from your plan instead of a guess.
- **See the 8 reasons** your price can be wrong, each marked **Likely**, **Possible** or **Ruled out**, explained with
  your own numbers.
- **Get the sentence to say** at the counter (one tap to copy).
- **See nearby pharmacies** on a map, nearest first, with directions.
- **Ask questions** in a chat (drug prices, your plan, insurance terms), with sources.

![Results](docs/screenshots/results.png)

## How it works

Read → understand → solve. The first two steps run on your device; the answer comes from fixed rules.

1. **Read (on your device).** Photos are read in the browser with **Tesseract.js**; PDFs use their text layer
   (**pdf.js**) and are OCR'd only when they're scans. Known EOB layouts are read by exact rules first.
2. **Understand (on your device).** Each line is matched to a plan field (deductible, copays, Rx IDs…) with
   **Transformers.js** running **all-MiniLM-L6-v2** locally, plus label rules. Every field gets a confidence; unsure
   fields are left blank and highlighted. Never guessed. The same local model searches the knowledge base
   (`core/knowledge/knowledge.vectors.json`) in memory: only the question's numbers go to the server, not its text.
3. **Solve (rules).** `diagnose(plan, drug, quote, prices)` in `core/diagnose.ts` is a deterministic rules engine.
   It returns one verdict (headline, "should pay" and action from the same object, so they can't disagree) and the 8
   reasons. The same inputs always give the same answer.

**No AI decides what you owe, and no paid AI services are used.** The optional Ask chat uses Gemini's free tier
(Groq as a fallback) to *explain* results; its numbers come from the same rules engine.

## The 8 reasons

| Reason | What it means |
|---|---|
| Deductible not met yet | You pay the plan's full price until the deductible is used up. |
| Non-preferred or out-of-network pharmacy | The plan pays less, or nothing, at this pharmacy. |
| Brand instead of generic | A same-strength generic exists and costs much less. |
| Needs prior authorization | The plan wants approval first; until then the claim is rejected. |
| Step therapy required | The plan wants you to try a cheaper drug first. |
| Copay card or lower price not used | A drug maker's copay card or a lower price would cost less. |
| Specialty drug | Specialty tiers often charge a percentage, not a flat copay. |
| Copay card not counting | An "accumulator" plan doesn't count copay-card money toward your deductible. |

Unknown numbers make a reason **Possible**, never assumed. A missing deductible is never treated as met.

## Data sources

| Source | Used for | Limits |
|---|---|---|
| **NLM RxNorm** | Turning any brand, generic or typo into the right drug and its brand names | Single-ingredient drugs only for now |
| **CMS NADAC** | A **fair-price reference** (what pharmacies pay, plus a dispensing fee) | Not a cash price; shown only with that label; updated weekly |
| **Copay card table** (`core/knowledge/copay-cards.json`) | Drug maker copay programs: Eliquis, Xarelto (verified 2026-10-22), Jardiance (unverified, no amount) | Commercial plans only; Medicare/Medicaid can't use them; only verified amounts are used |
| **OpenStreetMap** (Nominatim → Photon → Overpass) + **Zippopotam.us** | Nearby pharmacies and ZIP → location | Can be out of date; no prices or network status |
| **CMS / Medicare guides** | The chat's knowledge base (glossary, Part D drug coverage) | General information, not your plan's rules |
| Cost Plus Drugs | Not used yet (see Roadmap) | |
| Medicare Part D plan files | Not used yet (see Roadmap) | |

**All prices are estimates.** There are no live pharmacy prices yet.

## Privacy

- **Photos and PDFs you scan never leave your device.** Only the fields you confirm are saved.
- **Your plan and EOBs are encrypted** with AES-256-GCM before they reach the database. Each row is tied to your
  account, and database rules (row-level security) let you read only your own rows.
- **Signed out, nothing is stored on our side:** your plan lives in an encrypted cookie for that browser session only.
- **Logs never contain plan fields;** errors are logged without them. The chat removes things that look like SSNs,
  emails, phone numbers and member IDs before a message is saved or sent to the AI.
- **No ads, no trackers, no data sales.** You can download or delete everything from **Account**.
- **Not yet done:** a price check's details (drug, price, quantity, copay, ZIP, pharmacy) are still in the results page URL.
- MedAgent is a free beta and **not HIPAA-covered**: please use sample documents, not your real EOB.

Full details: [/privacy](https://med-agent-21.vercel.app/privacy).

## Tech stack

- **Next.js 16** (App Router, React 19, TypeScript strict) on **Vercel**
- **Tailwind CSS 4**
- **Supabase**: Postgres with row-level security, Auth (email + Google), Storage, pgvector
- **On device:** Tesseract.js 7, pdf.js, Transformers.js 4 (all-MiniLM-L6-v2, quantized), self-hosted from `/public/vendor`
- **Maps:** Leaflet + react-leaflet with OpenStreetMap tiles
- **Validation:** Zod · **Tests:** Vitest · **PDF text on the server:** unpdf
- **Chat (optional):** `@google/genai` (Gemini), `groq-sdk`
- Installable as a PWA on phones

## Project structure

```
app/                Next.js routes: / (check), /results, /plan, /pharmacies, /ask, /account, /login, /terms, /privacy, /api/*
core/               Platform-independent logic, no Next/React/browser imports (shared with a future mobile app)
  diagnose.ts       The rules engine (+ diagnose.test.ts)
  fields.ts         OCR lines → plan fields with confidence (+ eobRules.ts for known EOB layouts)
  knowledge/        Reasons, terms, counter scripts, copay cards, verdict templates + knowledge.vectors.json
  adapters.ts       OcrEngine / Embedder interfaces;  embedding.ts = the pinned model config
lib/web/            Browser adapters: OCR (Tesseract.js + pdf.js), embedder (Transformers.js)
lib/node/           Node embedder (scripts and tests only)
lib/services/       Server: drug pricing (RxNorm + NADAC), pharmacies (OSM), PDF EOB parser, price-check glue
lib/plan/           Encrypted plan + EOB storage
components/         UI (home, results, plan, chat, map, pharmacy, ui)
scripts/            build-kb.ts, ingest.ts (chat knowledge), plan.ts (admin), vendor-assets.mjs (postinstall)
supabase/migrations SQL migrations, run in order
```

## Getting started

**Prerequisites:** Node.js **22.6 or newer** (scripts use `--experimental-strip-types` and `--env-file`), a free
[Supabase](https://supabase.com) project, and a free [Gemini API key](https://aistudio.google.com/apikey) if you want
the chat.

```bash
npm install            # also copies the OCR/model assets into public/vendor (downloads the model once, ~23 MB)
cp .env.example .env   # then fill it in (table below)
```

| Variable | What it's for | How to get it |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Your Supabase project | Supabase → Project Settings → API |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Browser + server access as the signed-in user | Same page (`sb_publishable_…`) |
| `SUPABASE_SECRET_KEY` | Server-only: shared cache, knowledge table, admin scripts | Same page (`sb_secret_…`). Never expose it |
| `PLAN_ENCRYPTION_KEY` | Encrypts saved plans and EOBs | `openssl rand -base64 32` |
| `GEMINI_API_KEY` | The Ask chat and its knowledge base | Google AI Studio (free) |
| `GROQ_API_KEY` | Optional chat fallback | console.groq.com (free) |
| `GEMINI_CHAT_MODEL`, `GEMINI_CHAT_FALLBACK_MODEL` | Optional model overrides | |
| `NEXT_PUBLIC_CONTACT_EMAIL` | Optional contact on /terms and /privacy | |

**Database:** in the Supabase SQL Editor, run every file in `supabase/migrations/` in name order.

**Knowledge base:** `core/knowledge/knowledge.vectors.json` is committed. Rebuild it after editing any file in
`core/knowledge/`:

```bash
npm run build:kb       # embeds the knowledge entries locally with the pinned model
npm run ingest         # optional: loads the CMS/Medicare guides for the chat (needs GEMINI_API_KEY)
```

**Run:**

```bash
npm run dev            # http://localhost:3000
npm test               # all tests
npm run lint
```

![Your plan](docs/screenshots/plan.png)

## Testing

`npm test` runs **103 tests** in 14 files with Vitest. The embedding tests use the real model, which downloads once
(~23 MB) on the first run.

- **Rules engine** (`core/diagnose.test.ts`): deductible not met, non-preferred pharmacy, copay card, cash cheaper,
  Medicare Part D, unknown deductible, no insurance, out-of-pocket met, mock prices never recommended,
  tolerance, determinism. Each checks that the headline, "should pay" and action agree.
- **Field matching** (`core/fields.test.ts`): fake cards and EOBs (UHC-, BCBS-, Aetna-style, commercial EOB,
  Part D EOB, sentence and table layouts, blurry OCR stays blank), card vs EOB detection.
- **Knowledge retrieval** (`core/knowledge.test.ts`): each reason's question finds its own entry; the vectors file
  matches the pinned model.
- **Plans** (`core/plan.test.ts`): combining the card with the newest EOB.
- **Server pieces** (`lib/**`): PDF EOB parser, drug pricing, pharmacy search, chat tools, RAG chunking,
  PII redaction, opening hours, safe redirects.

## Deployment

Deployed on **Vercel** (Hobby). Push to the connected GitHub repo, or run `vercel`. `npm install` runs the postinstall
step, so the on-device assets are built into `public/vendor` on every deploy.

Set these in Vercel → Settings → Environment Variables: `NEXT_PUBLIC_SUPABASE_URL`,
`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `PLAN_ENCRYPTION_KEY` (the **same** value as locally,
since both use one database), `GEMINI_API_KEY`, and optionally `GROQ_API_KEY` and `NEXT_PUBLIC_CONTACT_EMAIL`.

In Supabase → Authentication → URL Configuration, allow `https://<your-domain>/auth/callback` (and the localhost one).

## Roadmap

| Item | Status |
|---|---|
| Plan step: on-device scan, encrypted storage, separate EOB statements | Done |
| Deterministic rules engine with Likely / Possible / Ruled out | Done |
| AI chat (optional; explains results, cites sources; free-tier Gemini) | Done |
| Per-pharmacy prices behind one provider interface (Cost Plus Drugs + copay card table) | Planned |
| Discount card provider (GoodRx API applied for, pending) | Planned |
| Medicare Part D plan pricing (formulary tiers from CMS files) | Planned |
| Drug-name autocomplete, starter-pack quantities, check details out of the URL | Planned |
| React Native app (ML Kit OCR + onnxruntime-react-native, sharing `core/`) | Planned |

## Disclaimer

MedAgent gives **suggestions, not quotes**. Prices and reasons are estimates from your numbers and public data.
It is **not medical, insurance or financial advice**. Your insurer and pharmacy decide what you pay, so confirm with
them, and never change or stop a medication without talking to your doctor or pharmacist.

## License

No license has been chosen yet. Until one is added, all rights are reserved.
