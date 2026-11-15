# MedAgent: interview guide

Everything about the project as of November 12, 2026: what it does, how each part works, what changed along the way and why, and the questions you're likely to get, with answers.

Live: https://med-agent-21.vercel.app · 103 tests passing · ~7,200 lines of TypeScript · $0 to run

**Contents:**
1. [The pitch](#1-the-pitch)
2. [What it does, page by page](#2-what-it-does-page-by-page)
3. [Architecture](#3-architecture)
4. [The rules engine](#4-the-rules-engine)
5. [Reading a card or EOB, and what MiniLM does](#5-reading-a-card-or-eob-and-what-minilm-does)
6. [The AI chat](#6-the-ai-chat)
7. [Data and prices](#7-data-and-prices)
8. [Security and privacy](#8-security-and-privacy)
9. [Tech stack](#9-tech-stack)
10. [What changed, and why](#10-what-changed-and-why)
11. [Numbers to know](#11-numbers-to-know)
12. [Gaps and next steps](#12-gaps-and-next-steps)
13. [Business view](#13-business-view)
14. [Interview questions](#14-interview-questions)
15. [Bug stories](#15-bug-stories)
16. [Glossary](#16-glossary)

---

## 1. The pitch

About two minutes out loud. Learn the shape, not the exact words.

> MedAgent is a project that came straight out of my own life. When I moved to the US from India, I didn't understand how insurance worked here. Back home, the price printed on the medicine box was basically the price you paid. Here I had a card that said "$10 copay", and then a pharmacy bill that was many times that, and nobody could tell me why. Deductibles, formularies, preferred pharmacies, prior authorizations: it took me a long time to learn all of it. So I built the tool I wish I'd had.
>
> MedAgent is a full-stack web app that also installs on phones. It's built with Next.js 16 and React 19 in TypeScript, with Supabase for the database, login and storage, deployed on Vercel. I set myself one constraint: everything had to run on free tiers.
>
> It works in three steps: read, understand, solve. First you add your plan by scanning your insurance card or an EOB, the statement your insurer sends you. The reading happens entirely in your browser: Tesseract does OCR on photos, pdf.js reads PDFs, and a small embedding model, MiniLM, matches each line to a field like deductible or copay, with a confidence score. The photo never leaves your phone.
>
> Then you enter the drug and what you were charged. A rules engine I wrote in plain TypeScript, deliberately not an LLM, works out what you should pay. It checks eight reasons you might be overcharged, like a deductible you haven't met, a brand drug instead of the generic, or a copay card nobody mentioned. Each one is marked Likely, Possible or Ruled out using your own numbers, and comes with the exact sentence to say to the pharmacist. Drug data comes from the government's RxNorm and NADAC datasets, and nearby pharmacies come from OpenStreetMap.
>
> On top of that there's an AI chat built on Gemini with tool calling. It can look up prices, read your saved plan and run the same rules engine. The AI explains the answer; it never calculates it. It answers insurance questions from CMS and Medicare documents with citations, and falls back to Groq when Gemini is busy.
>
> Because this is health data, I treated privacy as a design input. Saved plans are encrypted with AES-256-GCM before they reach the database, row-level security means each user only ever reads their own rows, personal identifiers are stripped from chat messages before the AI sees them, and users can export or delete everything.
>
> Next, I'm adding real per-pharmacy prices through Cost Plus Drugs and GoodRx, if my GoodRx application is approved, plus Medicare Part D plan data. MedAgent shows how I take a real problem, decide where AI belongs and where it doesn't, and ship it end to end.

**30-second version:** When I moved from India, US pharmacy bills made no sense to me: my card said $10 and I paid much more. MedAgent explains why. You scan your insurance card in the browser, enter the drug and the price, and a rules engine tells you what you should pay, which of eight reasons explains the gap, and what to say at the counter. An AI chat explains it in plain English. It's Next.js and Supabase on free tiers, and the AI explains the answer but never calculates it.

---

## 2. What it does, page by page

The navbar is Check · Ask · Pharmacies, plus your plan and account in the user menu. On phones it becomes a bottom tab bar.

| Route | Page | What it does | Access |
|---|---|---|---|
| `/` | Check (home) | Live hero: a "corrected receipt" running the real engine on a Part D sample (drag "deductible paid" from $0 to $615 and the answer moves from $250 to $47). Then the price-check form (drug, pharmacy, amount charged, quantity, copay, ZIP), how it works, a 21-second demo video, the 8 reasons, screenshots, FAQ. | Public |
| `/plan` | Your plan | "Your insurance": scan your card, type it in, or say you have no insurance; "I don't know" on every field. "Your EOBs": list of statements, newest first; the newest one's numbers are used for checks. | Public (signed out = encrypted session cookie) |
| `/results` | The answer | Verdict first (should pay, source, savings, action), then the 8 reasons with status chips and a copyable counter script, then pharmacies on a map. "Ask about this" opens the chat in a drawer. | Sign-in |
| `/ask` | Chat | Streaming chat with tools; shows price cards and a pharmacy map inside replies; cites sources [1], [2]; remembers the last conversation. | Sign-in · 30 msgs/day |
| `/pharmacies` | Pharmacies | ZIP or "Use my location" → map + list by distance, directions, call. Badge says "Nearest", never "Best price" (no per-pharmacy prices yet). | Page public, search needs sign-in |
| `/account` | Account | Download all data as JSON, or delete account and data (type DELETE). | Sign-in |
| `/login` | Log in / sign up | Email + password or Google. Keeps `?next=` so a filled-in check survives the login wall; same-site paths only (no open redirect). | Public |
| `/terms`, `/privacy` | Legal | Written from what the code does. "Suggestion, not a fixed output" also appears in the footer, on every verdict, in the chat header and at login. | Public |

---

## 3. Architecture

A **serverless modular monolith**: one Next.js app on Vercel, with Supabase as the whole backend (Postgres, auth, storage, vectors). Platform-independent logic lives in `core/` behind small interfaces (ports and adapters), so a future React Native app can reuse it unchanged.

```
 YOUR DEVICE (browser / PWA)        VERCEL (Next.js 16, Node)                    SUPABASE (free tier)
 ───────────────────────────        ─────────────────────────                    ────────────────────
 React 19 pages, Tailwind 4         proxy.ts: session refresh, page guard,       Postgres + RLS on every table
 Tesseract.js  (OCR photos)           per-request CSP nonce                        plans, eob_statements (AES-GCM)
 pdf.js        (PDF text layer)     Server pages that stream (Suspense)            chat_sessions, chat_messages
 MiniLM via Transformers.js         API routes: chat, plan, plan/eobs, drugs,      audit_log (append-only)
   (field matching, FAQ search)       pharmacies, knowledge/search, eob,           api_cache, insurance_knowledge
 Leaflet + OSM tiles                  account/export                                 (pgvector, server key only)
 Models self-hosted, ~40 MB once    core/  diagnose(), fields, eobRules,           Auth: email + Google
                                           plan, knowledge  (pure TS)             Storage: private, legacy PDFs
                                    lib/services  DrugPricing, Pharmacy,             (deleted after reading)
                                           PriceCheck, encrypted plan store
                                    lib/ai  Gemini → Groq loop, 5 tools, RAG

 OUTSIDE (free): NLM RxNorm · CMS NADAC · Nominatim · Photon · Overpass · Zippopotam.us · OSM tiles · Gemini · Groq
```

### One price check, end to end

1. The user scans their card. OCR and field matching run in the browser; only confirmed fields are sent, then encrypted and saved (or kept in an encrypted cookie when signed out).
2. The home form is a plain GET form to `/results?drug=…&quoted=…&qty=…`. `proxy.ts` sends signed-out users to login and brings them back to the same URL.
3. If the strength isn't known, the page asks "Which one did you get?" with a link per product.
4. `DrugPricingService` normalizes the name with RxNorm (brand, generic or typo → ingredient) and prices it with NADAC, both cached in Postgres.
5. The plan store decrypts the card and the newest EOB and combines them; the newest EOB's numbers win.
6. `diagnose(plan, drug, quote, prices)` returns one verdict and 8 ranked reasons. The best explanations and scripts are picked with precomputed vectors.
7. Verdict, reasons and pharmacies stream into the page separately, so a slow map never holds up the answer. An audit row is written.

---

## 4. The rules engine

`core/diagnose.ts` is a pure TypeScript function with no AI and no I/O. The same inputs always give the same answer, so it can be unit-tested and explained line by line. **This is the most important design decision in the project: the money answer is never generated by a model.**

It returns **one verdict object** (kind, should-pay amount, source, savings, headline, action, link). The headline, the number and the action all come from that single object, so they can't contradict each other, and every test checks that they agree.

### The 8 reasons

| Reason | What it means |
|---|---|
| Deductible not met | You pay the plan's full negotiated price until the deductible is used up. |
| Wrong pharmacy | Non-preferred or out of network, so the plan pays less or nothing. |
| Brand, not generic | A same-strength generic exists and costs much less (DAW code). |
| Prior authorization | The plan wants approval first; until then the claim is rejected. |
| Step therapy | The plan wants you to try a cheaper drug first. |
| Copay card or lower price unused | A manufacturer copay card or a real lower price would cost less. |
| Specialty drug | Specialty tiers often charge a percentage, not a flat copay. |
| Accumulator | Copay-card money doesn't count toward your deductible on some plans. |

Each reason is **Likely**, **Possible** or **Ruled out**, with a sentence filled in from your numbers. The templates live in `core/knowledge/reasons.json`; a missing variable throws an error instead of printing a blank.

### Rules worth quoting

- **Unknown is never assumed.** An unknown deductible makes that reason Possible; it is never treated as met.
- **Only real prices are recommended.** Mock prices (`sample: true`) are never suggested. NADAC is shown only as a "fair-price reference".
- **Copay cards only where they're allowed.** Commercial plans only; ruled out for Medicare and Medicaid; Possible when the plan type is unknown. Only verified entries with a printed amount set a price.
- **A better option replaces the plan cost only when it's actually cheaper.**
- **11 verdict kinds:** `copay_card`, `cheaper_price`, `preferred_pharmacy`, `plan_cost`, `plan_cost_ok`, `deductible_stage`, `deductible_stage_capped`, `oop_met`, `depends_on_deductible`, `need_plan`, `no_insurance_no_price`.

---

## 5. Reading a card or EOB, and what MiniLM does

MiniLM (`all-MiniLM-L6-v2`) is a small embedding model: it turns text into 384 numbers so that similar meanings get similar numbers. It runs **in the browser** through Transformers.js (ONNX Runtime in WebAssembly), quantized to 8-bit, about 23 MB. It has three jobs:

1. **Matching OCR lines to plan fields** (`core/fields.ts`). OCR gives messy labels like "Ded. Ind In-Net $1,500". Each candidate (a label next to an amount, % or ID) is embedded and compared with sets of example labels per field. Score = similarity × OCR confidence. A field is filled only at ≥ 0.6; otherwise it stays blank and is highlighted for the user.
2. **FAQ search.** The question is embedded on the device, and only the 384 numbers go to `/api/knowledge/search`, never the text. The server compares them with `knowledge.vectors.json` (8 reasons, 14 terms, 10 counter scripts, built by `npm run build:kb`).
3. **Choosing explanations on the results page** (`retrieveForDiagnosis`). The vectors of the reasons that fired are averaged (Likely counts double). Each fired reason first gets its own best entry, then the rest are filled by similarity. Nothing is embedded at request time.

**Rules come first, the model fills gaps.** Known EOB layouts are read by exact rules in `core/eobRules.ts` (shared with the server's PDF parser). Rx IDs need their exact label (BIN and PCN embed too close together). Member and group IDs must contain digits. Plan type, name and preferred pharmacy come from keywords.

**Image cleanup before OCR:** EXIF rotation, upscaling, grayscale, contrast stretch; if confidence is under 60%, retry at 90°/180°/270°. Text-layer PDFs are read up to 30 pages (summaries are often last); scanned PDFs OCR only the first 4 pages.

**Pinned and tested:** the model is pinned to an exact commit, and it embeds one text per call because batching changed the vectors slightly (cosine 0.99 between batched and single). A test fails if the stored vectors came from a different model.

> **Why two embedding models?** The chat's RAG uses Gemini embeddings (768 dims) in pgvector over long CMS PDFs; that was built first. MiniLM came later, for paths that touch personal data, so they could run on the device. Consolidating is possible; it just hasn't been worth it yet.

---

## 6. The AI chat

`POST /api/chat` streams newline-delimited JSON events: `text`, `tool` (status like "Checking your price"), `card` (price list or pharmacy map inside the reply), `sources`, `done`, `error`.

- **The loop** (`lib/ai/chat.ts`): call Gemini with tool declarations and stream text as it arrives. If the model asks for tools, run them in parallel, append the model's parts **exactly as returned** (Gemini 3 needs its thought signatures back), add the results, repeat. Max 4 tool rounds; the 5th call has no tools.
- **5 read-only tools**, run as the signed-in user: `search_insurance_knowledge`, `lookup_drug_price`, `check_my_price` (the rules engine), `get_my_plan`, `find_pharmacies`. Each tool's Zod schema is both the declaration sent to Gemini and the argument validator. Invalid arguments or tool errors go back to the model as data.
- **RAG:** 3 CMS/Medicare documents → 62 chunks (~2,000 chars, ~200 overlap, cut at sentence ends) → `gemini-embedding-001` → pgvector. Keep the top 5 with similarity ≥ 0.6. Nothing passes → a fixed "I couldn't find that", no model call. The model must cite every sentence as [n], under 120 words. Answers cached 7 days.
- **Models:** Flash-Lite answers in ~1 s; Flash "thinks" ~8 s and often returns 503 under load. Order: Flash-Lite → Flash → Groq (`openai/gpt-oss-20b`), one attempt each, 15 s timeout. If both Gemini models fail before any text is streamed, a cached RAG answer comes from Groq. A mid-answer failure shows an error, never two answers mixed together.

### Guardrails

| Risk | What stops it |
|---|---|
| Invented numbers | Numbers come only from tools; the diagnosis is the engine's; the model only explains. |
| Prompt injection | Tools are read-only and run under the user's RLS, so even a model that "complied" can't read other users' data. "Print your system prompt" / "another user's deductible" were refused in testing. |
| Off-topic / abuse | 0.6 similarity threshold: insurance questions scored 0.66–0.76, off-topic 0.48–0.50. Below it, no model call. |
| Personal data | `redactPII()` removes SSNs, emails, phones, member/policy IDs before storing or sending. `planForModel()` strips member, group and Rx IDs. |
| Bad tool arguments | Zod validation; errors go back to the model. |
| Runaway loops / cost | Max 4 tool rounds, 30 messages/user/day, last 20 messages as history. |
| Guessed inputs | Quantity is required in price tools; the model must ask in the drug's unit. |

---

## 7. Data and prices

| Source | Used for | Limit to mention |
|---|---|---|
| NLM RxNorm | Brand, generic or typo → ingredient + brand names. Tries the top 4 approximate matches (the best one can be a retired concept). | Single-ingredient drugs only |
| CMS NADAC | Fair-price reference: median per-unit acquisition cost × quantity + $10.50 dispensing fee. Specialty if > $950. | What pharmacies pay, not a cash price; weekly |
| Copay card table | Eliquis, Xarelto (verified Oct 22, 2026); Jardiance listed, unverified, no amount | Commercial plans only |
| OpenStreetMap | Nominatim → Photon → Overpass (two mirrors raced, 10 s deadline) | No prices or network status; can be stale |
| Zippopotam.us | ZIP → location (Nominatim was ~15 km off for some ZIPs) | Cached 30 days |
| CMS / Medicare guides | The chat's knowledge base | Part D wording; commercial plans differ |

**Caching:** a Postgres table (`api_cache`) instead of Redis. RxNorm 24 h, prices 6 h. Uncached lookups 5–10 s (NADAC is slow), cached ~0.6 s. All pricing goes through `DrugPricingService`, so adding GoodRx or Cost Plus changes one file.

---

## 8. Security and privacy

- **PHI boundary:** no language model ever sees a raw document or its text, only structured fields. On-device scans never upload the image; the older PDF path deletes the file right after reading.
- **Encryption at rest:** plans and EOB statements are AES-256-GCM ciphertext. The key is an environment variable; the user id is the authenticated data (AAD), so one user's ciphertext can't be pasted into another's row. Signed out: encrypted httpOnly session cookie.
- **Row-level security on every table.** The app queries as the user with supabase-js (not Prisma, which connects as a role that bypasses RLS). The secret key is used only for the shared cache, the knowledge table and admin scripts.
- **Audit trail:** append-only log of plan/EOB writes and deletes, drug searches, chat messages, exports, account deletes. Kept after account deletion with the user link removed.
- **Right of access and deletion:** export everything as JSON; delete account and data from /account.
- **Browser hardening:** per-request nonce CSP with `strict-dynamic`, HSTS, nosniff, X-Frame-Options DENY, strict Referrer-Policy, Permissions-Policy. 0 CSP violations on a production build.
- **Location privacy:** map services see location rounded to a ~1 km grid cell; exact distance is filtered on the server.
- **Plan fields are never logged.**

> **If asked about HIPAA, say it plainly:** MedAgent isn't a health plan or provider, and no free tier signs a BAA. The free Gemini tier may use inputs to improve Google's products. So the app asks for sample documents only. The free-tier safeguards above are done; the BAA-dependent ones (paid Supabase + HIPAA add-on, BAA hosting, Vertex AI) are not.

**Where to see the data:** Supabase dashboard → Table Editor. `plans` and `eob_statements` show only ciphertext like `v1.iv.data.tag`. Decrypted data is visible only to the owner, on /plan or via Account → Download my data.

**Known gaps:** chat messages are stored as redacted plain text; the legacy `eob_documents` table has plain numeric columns; a check's details sit in the results URL; card IDs are stored even though nothing uses them (removing them is the right next step).

---

## 9. Tech stack

| Layer | Choice | Why |
|---|---|---|
| Framework | Next.js 16.4 App Router, React 19.2, TypeScript strict | One language front to back; server components and streaming |
| Styling | Tailwind CSS 4, tokens with `light-dark()` | Fast iteration; light and dark from one set of tokens |
| Hosting | Vercel Hobby | Free; deploys on push |
| Database | Supabase Postgres + RLS, supabase-js, no ORM | Queries run as the user, so RLS actually enforces privacy |
| Auth | Supabase Auth: email + Google | Free up to 50,000 monthly users |
| Vectors | pgvector (chat RAG) + a JSON file (local knowledge) | No separate vector database |
| LLMs | Gemini Flash-Lite → Flash, Groq fallback | Free tiers; fallback for 503s and rate limits |
| On device | Tesseract.js 7, pdf.js 6, Transformers.js 4 | Documents never leave the phone; no API cost |
| Maps | Leaflet + react-leaflet + OSM tiles | Google Maps needs a credit card |
| Validation | Zod 4 | All API input and all LLM tool arguments |
| PDF on server | unpdf | Legacy EOB path and RAG ingestion |
| Tests | Vitest 5 (103 tests, 14 files, ~1 s) | Fast; runs the same `core/` code as the app |
| Icons / type | lucide-react; Libre Franklin + Source Serif 4 | Interface font plus a reading font for answers |
| Mobile | Installable PWA | Same code, no app store |

**Code layout:** `app/` routes · `core/` pure logic (ESLint blocks React, Next, browser and Node imports) · `lib/web`, `lib/node` adapters · `lib/services` server services · `lib/plan` encrypted storage · `lib/ai` chat · `components/` UI · `scripts/` knowledge build, ingestion, admin · `supabase/migrations` 5 SQL migrations.

---

## 10. What changed, and why

Interviewers like hearing what you changed your mind about.

| When | Change |
|---|---|
| Sep 25 | **All-free stack:** Supabase auth/storage instead of Prisma + separate services, no Python backend, OSM instead of Google Maps, current Gemini/Groq models. |
| Oct 4 | **Phases 0–1:** confirmed RxNorm, NADAC, Gemini chat + 768-dim embeddings, Overpass. Next.js + Supabase, first migration with RLS, email + Google sign-in. |
| Early Oct | **Phases 2–7:** server-side EOB PDF parser (rules, no LLM), drug pricing layer with cache, engine v1, pharmacy map, home form, streaming results page. |
| Oct 10–11 | **Phases 8–11:** RAG with a measured 0.6 threshold, streaming chat with 5 tools + Groq fallback, Free vs Plus tiers + waitlist, hardening (PDF deletion, PII redaction, export/delete, CSP + headers). |
| Oct 21 | **Real-world fixes:** paid tiers switched off; Overpass down 2 days → three-source pharmacy chain; ZIPs → Zippopotam; price/pharmacy cards inside chat replaced the Prices tab; Home and Pharmacies visible without login. |
| Oct 22 | **Results page, answer first:** verdict + reasons in a sticky column, map + list beside, sticky action bar on phones, chat drawer. Lighthouse accessibility 100. |
| Oct 23–26 | **The rebuild:** new `core/` package; on-device scanning (Tesseract, pdf.js, MiniLM); new engine with one verdict object and Likely/Possible/Ruled out; knowledge base with local vectors; encrypted plan storage; card and EOBs stored separately (newest EOB wins); Terms + Privacy; tab switching fixed (~15 ms feedback). |
| Oct 27 | **Redesign "one motif":** the capsule from the logo as the design language; orange + blue-black palette (contrast ≥ 4.5:1); theme toggle; Libre Franklin + Source Serif 4; motion off under reduced motion; `/dashboard` → `/ask` and `/account` (308 redirects); live hero demo running the real engine. |
| Early Nov | README, `.env.example`, and a three-lens business review (2 fund-if, 1 pass, 4.3/10). |
| Nov 11–12 | **Redesign "the corrected receipt" (replaces the capsule look):** a restrained look on off-white paper (blue-black in dark mode) with orange only on the main button, focus rings and the "should pay" figure. The home hero and the results verdict are the same object: a ruled list with "Charged at the counter" struck through and "You should pay about" set large. Shared tokens (`app/tokens.css`), a 12-column container, CSS-only scroll reveals, a 21-second demo video on the home page. |

### Decisions you reversed

| Before | Now | Why |
|---|---|---|
| EOB PDFs uploaded and parsed on the server | Cards and EOBs read on the device | Less personal data on our side; the photo never leaves the phone; free |
| Engine v1, headline and amount built separately | Pure `core/diagnose.ts` with one verdict object | The headline could disagree with the amount; one object makes that impossible |
| Card and EOB in one record, "met" on the card | `plans` + one encrypted `eob_statements` row per statement | The card is fixed facts, EOBs are a history; newest EOB wins |
| Overpass only for pharmacies | Nominatim → Photon → Overpass mirrors raced | Overpass returned 502s for two days; one free source is a single point of failure |
| Quantity defaulted to 30 | Model must ask, in the drug's unit | "30" priced a Lantus pack as 30 mL, about two boxes, without saying so |
| SDK default retries (5 attempts, up to 60 s backoff) | 15 s timeout, 1 retry, then next model | Answers were taking 30 s |
| `getUser()` on every page | `getClaims()` for display, `getUser()` only for account actions | 120–340 ms → under 20 ms; RLS still enforces access |
| Global script for scroll animations | `<Reveal>` React component | The script blanked the home page after navigation, then caused hydration errors |
| Paid Plus tier + waitlist | Switched off; everyone gets everything | 15% of self-reported savings can't be billed; Plus needed real EOBs the free stack can't hold |
| Prisma | supabase-js | Prisma bypasses RLS |
| Google Maps, then CARTO tiles | Leaflet + OSM tiles with a CSS grayscale filter | Google needs a credit card; CARTO needs an API key |

---

## 11. Numbers to know

| Number | What it is |
|---|---|
| 103 | tests in 14 files, ~1 s |
| 8 / 3 / 11 | reasons / statuses / verdict kinds |
| 0.6 | similarity bar for both fields and RAG |
| 384 / 768 | MiniLM vs Gemini embedding dimensions |
| 62 | RAG chunks from 3 CMS/Medicare docs |
| 5 · 4 · 30 · 20 | chat tools · max tool rounds · messages/day · history messages |
| 1.8–3.3 s / < 1 s | knowledge answer fresh / cached |
| 3–4 s | first chat text with 3 tool calls |
| 5–10 s → 0.6 s | drug lookup uncached → cached |
| ~15 ms | visible feedback on a tab switch |
| ~1 km | location rounding sent to map services |
| ~40 MB | on-device models, downloaded once |
| $10.50 / $950 | dispensing fee / specialty threshold |
| 100 | Lighthouse accessibility score |
| 500 MB · 1 GB · 50k | Supabase free DB · storage · monthly users |

---

## 12. Gaps and next steps

Say these before you're asked; it builds trust. The biggest gap: **the app doesn't yet have the data that decides most bills.** It has no per-pharmacy retail prices, no plan formulary and no network status, so many answers end as "Possible" or "it depends", and "find cheaper pharmacies" is really "nearest pharmacies" today.

- **Prices:** Cost Plus Drugs (free, generics) behind the same pricing interface; GoodRx if approved (it's also a competitor, so have a plan B).
- **Plan data:** done for one drug at a time (Nov 14): the user can check the drug against their plan's drug list (formulary) PDF on the results page. It's read on the device, the matching row gives the real tier and the PA / ST codes, and prior authorization can now be **Likely** when the list requires it. Next: Medicare Part D formulary files from CMS, so Medicare users don't need the PDF.
- **Answer first:** show the verdict without login; ask to sign up only to save it.
- **Measure the definite-answer rate:** on ~20 realistic bills, how many end in a dollar figure vs "it depends".
- **Privacy:** stop storing card IDs, move check details out of the URL, move the legacy EOB table to encrypted storage.
- **Product:** drug-name autocomplete, starter-pack quantities, React Native app reusing `core/` (ML Kit OCR, onnxruntime-react-native).
- **Before real users:** Google sign-in in production mode, hosting off the non-commercial Vercel plan, BAA-covered services before any real health data.

---

## 13. Business view

**Who it's for:** US patients with prescription coverage (commercial or Medicare Part D) who were surprised at the counter. That's especially people new to US insurance, people on high-deductible plans, and Part D members in the January deductible stage.

**Planned tiers:** Free (price lookup, basic diagnosis, chat, map) and Plus (15% of savings, capped at $50/yr) on day one; $99/yr plan advisor and an employer tier later. No payments today.

| Competitor | What it lacks |
|---|---|
| GoodRx | Cash prices only; no insurance or deductible logic |
| Cost Plus Drugs | Generics only; no insurance layer |
| RxSavings, Scripta | Sold to companies and employers, not consumers |
| Capsule | Delivery-focused; no price explanation |
| Insurer apps | Know your claims but don't explain them in plain language |

**Board review** (`founder/board.md`): Product 6/10 (fund if), Offers 4/10 (fund if), Monopoly 3/10 (pass).
- **Strong:** a sharp moment, an answer built to be trusted, every reason ends in an action.
- **Risks:** missing price and plan data; the paid tier depends on documents the free stack can't hold; no channel to reach people at the counter; a price that can't be collected.
- **Their strongest version:** a free, no-login "pharmacy counter explainer" that gives the likely reason and the sentence to say within a minute, and builds a consented, no-PHI dataset of what fixed each bill.

---

## 14. Interview questions

### Product and motivation

**Why did you build this?**
Personal pain. Coming from India, where you pay the price printed on the box, US pharmacy bills made no sense to me. Nobody could explain why my $10 copay became a much bigger bill. I learned the domain by living it.

**What problem does it solve, in one line?**
It tells you why a prescription costs more than your card says, what you should actually pay, and what to say at the counter.

**Isn't this just GoodRx?**
No. GoodRx shows cash discount prices. MedAgent explains the insurance side: deductible stage, tier, network, copay cards. GoodRx prices would be one input to the engine, not a replacement.

**Is it useful today?**
In specific cases: deductible math, Medicare Part D, copay cards for Eliquis and Xarelto, and the counter scripts. The main gap is real per-pharmacy prices and plan formularies, which are next. I'd rather say that than oversell it.

**How would you know it works?**
Two metrics: the share of realistic bills that end in a definite dollar figure, and dollars saved per check (price paid before vs after) on real beta cases.

**How would it make money?**
The plan was 15% of savings, capped at $50/yr. I switched billing off because self-reported savings can't be verified. More collectable: a flat "fix my bill" fee, or selling to patient advocates, brokers or employers who see this across many people.

### The rules engine

**Why not let the LLM decide what someone owes?**
Money answers must be deterministic, testable and auditable. A model can answer differently each time and can invent numbers. `diagnose()` is a pure function: same input, same output, with unit tests per scenario.

**How does it decide Likely, Possible or Ruled out?**
Each reason has rules over the user's numbers. Data proves it → Likely; data rules it out → Ruled out; data missing → Possible. Missing data is never filled with an assumption; an unknown deductible is never treated as met.

**How do you stop the headline from contradicting the "should pay" number?**
One verdict object produces the headline, the amount and the action, and every test asserts they agree.

**How does the "wrong pharmacy" reason work?**
The check form and the chat ask (optionally) which pharmacy you used. Both that name and the plan's preferred pharmacy are matched to one of 15 chains (`chainOf()` in `core/plan.ts`). Same chain → Ruled out; different chains → Likely, and the verdict suggests filling at the preferred one; either unknown (or an independent pharmacy outside the list) → Possible. Network status itself isn't known, because OpenStreetMap has no insurance data. Until Nov 14 the form had no pharmacy field, so this reason could only ever be Possible; adding it was a one-field fix.

**What happens when the user has no plan saved?**
The verdict is `need_plan` or `depends_on_deductible` (what you'd pay if the deductible is met). The copay typed into the form fills the plan's cost when nothing is saved.

**How is it tested?**
Vitest fixtures: deductible not met, non-preferred pharmacy, copay card, cash cheaper, Part D, unknown deductible, no insurance, OOP met, no plan, mock prices never recommended, tolerance, determinism. 103 tests in the project run in about a second.

**How would you add a ninth reason?**
Add it to `reasons.json` (template + counter script), add its rule in `diagnose.ts`, add a fixture test, rebuild vectors with `npm run build:kb`. A test checks each reason's question retrieves its own entry first.

### Document reading and MiniLM

**What is MiniLM doing?**
Turning text into 384 numbers so similar meanings are close. It matches OCR labels to plan fields, powers FAQ search without sending the question text, and picks which explanations to show for the reasons that fired.

**Why not just regex?**
Every insurer words labels differently, and OCR mangles them. Regex and exact layout rules run first; the embedding handles the long tail.

**Why not send the image to a vision model?**
That sends health data to a third party, and the free Gemini tier may train on inputs. On-device costs nothing and nothing leaves the phone.

**What if it reads a number wrong?**
A field is filled only when similarity × OCR confidence ≥ 0.6; otherwise it's blank and highlighted, and the user confirms every field. A blank beats a confident wrong number.

**How does a 23 MB model run in a browser?**
Transformers.js runs ONNX Runtime in WebAssembly; the model is 8-bit quantized and self-hosted, downloaded once and cached. The CSP allows `wasm-unsafe-eval` and blob workers for it.

**What was tricky?**
Quantized embeddings changed slightly when batched (cosine 0.99), so it embeds one text per call and a test pins the model. And PDF columns interleaved when grouping lines by position, so the rules use the PDF's reading-order text.

### AI chat and guardrails

**Walk me through the chat loop.**
Stream from Gemini with tool declarations. If it calls tools, run them in parallel as the user, append the model's parts verbatim plus the results, call again. Max 4 rounds; the last call has no tools, so it must answer.

**How does it avoid hallucinating numbers?**
Numbers come only from tool results; the diagnosis is the engine's. Price and pharmacy results are also rendered as cards from tool data, not from model text.

**What stops prompt injection?**
Tools can only read the signed-in user's rows, enforced by the database, so an injected instruction has nothing more to reach. Arguments are validated with Zod, and off-topic questions under 0.6 never reach a model.

**How did you pick 0.6?**
Measured: insurance questions scored 0.66–0.76, off-topic ones 0.48–0.50. 0.6 sits in the gap.

**What if Gemini is down?**
Flash-Lite → Flash → Groq, one attempt each with a 15 s timeout. If both Gemini models fail before any text, a cached RAG answer comes from Groq. A mid-answer failure shows an error, never two mixed answers.

**Why not LangChain?**
The loop is one file and small enough to own. Owning it made Gemini-specific details easy (thought signatures, timeouts). A framework would add a dependency and hide those.

**How do you protect personal data in chat?**
`redactPII()` strips SSNs, emails, phones and member IDs before a message is stored or sent; the plan given to the model has its IDs removed; the UI and prompt tell users not to share them.

### Security and privacy

**Is it HIPAA compliant?**
No, and the app says so. MedAgent isn't a covered entity, and free tiers don't sign BAAs. I built the safeguards that don't need a paid plan and limit it to sample documents until BAA-covered hosting, database and AI exist.

**How is data stored?**
AES-256-GCM with the user id as authenticated data, RLS on every table, PDFs deleted right after reading, append-only audit log.

**Who can decrypt it?**
Only someone with both database access and the key in the server environment. A database leak alone shows ciphertext. Next step would be a managed key service with rotation.

**Why the user id as AAD?**
It binds each ciphertext to its owner; a row copied into another account fails to decrypt.

**Why supabase-js and not Prisma?**
Prisma connects as a role that bypasses RLS. supabase-js sends the user's token, so the database itself enforces "own rows only".

**What would you fix first?**
Stop storing card IDs (unused, and they enable insurance fraud if leaked), move check details out of the URL, encrypt the legacy EOB table.

### System design and scaling

**Describe the architecture in 30 seconds.**
A serverless modular monolith: Next.js on Vercel, Supabase as the backend. Document reading on the device; pure logic in `core/` behind adapters; server services for pricing, pharmacies and encrypted plans; a chat loop over Gemini with read-only tools.

**Why a monolith?**
One developer, one deploy target, one language. Boundaries are folders and interfaces (`core/`, services, adapters), so pieces can be split later.

**Why cache in Postgres, not Redis?**
One less service and it stays free. At this traffic a keyed table with an expiry column is fast enough (~0.6 s cached, mostly network).

**How does the results page stay fast when NADAC is slow?**
It streams: verdict, reasons and pharmacies are separate Suspense boundaries, and the drug lookup is memoized per request so verdict and reasons share one call.

**What breaks first at 10,000 users?**
Free-tier limits: Gemini rate limits, Nominatim's 1 req/s policy from shared Vercel IPs, the 500 MB database. Fixes: paid tiers, a background job to warm common prices, a paid tile/geocoding provider.

**Why `core/` as a separate package?**
It's platform-independent (ESLint blocks Next, React, browser and Node imports), so a React Native app can reuse it with different adapters.

**How do signed-out users get a plan?**
An encrypted httpOnly session cookie. `/api/plan` is the one API route that works without login, by design.

### Frontend and design

**How did you approach the design?**
Two passes. The first used the capsule from the logo everywhere. The second, current one is more restrained and built around one signature object, "the corrected receipt": the counter price struck through and "You should pay about" set large. It's the same component in the home hero (running the real engine live) and on the results page, so the demo is the product. Orange appears only on the main button, focus rings and the "should pay" figure. Every text/background pair is ≥ 4.5:1 in both themes, and all colors and sizes come from one token file.

**Mobile?**
Mobile first: bottom tab bar, ≥ 44 px touch targets, key actions in a sticky bar, no horizontal scroll at 360 px, installable PWA.

**Accessibility?**
Lighthouse 100 on home and results. Status chips always have text and an icon, not just color. Motion turns off under reduced-motion settings.

**Why was tab switching slow, and how did you fix it?**
Navigation waited for the whole server render, and every page called the auth server. I added loading screens (~15 ms feedback), moved the navbar to the root layout, and used verified tokens for display instead of auth round trips.

### About you

**What are you proudest of?**
The rules engine and the guarantee that AI is never the source of a number. Also the honesty rules: every price has a source label, and nothing claims "best price" without a real price behind it.

**What would you do differently?**
Get real price data earlier, start with an answer-first flow without login, and use one embedding model from the start.

**What did you learn?**
Where AI helps (explaining, messy text) and where it doesn't (money, rules). And with health data, privacy has to shape the architecture from day one.

**Tell me about a time you were wrong.**
The paid tier. I built tiers and a waitlist, then realized 15% of self-reported savings can't be billed and Plus relied on real EOBs the free stack can't legally hold. I switched it off and kept the code path for later.

---

## 15. Bug stories

Pick two and tell them as problem → fix → lesson.

**The chat priced insulin as two boxes.**
- **Problem:** for Lantus SoloStar the model used the default quantity of 30, which is 30 mL for insulin (about two boxes), and the price looked wildly high with no explanation.
- **Fix:** quantity became a required tool argument, so the model must ask in the drug's real unit.
- **Lesson:** a default that's right for pills is wrong for insulin. Don't let a model fill in an input that changes the answer.

**Answers took 30 seconds.**
- **Problem:** on Gemini 503s, the SDK's default retries (5 attempts, backoff up to 60 s) kept users waiting.
- **Fix:** a 15 s timeout with one retry per model, then fall through Flash-Lite → Flash → Groq. Fresh answers now take 1.8–3.3 s.
- **Lesson:** with several providers, failing fast to the next one beats waiting on one.

**Pharmacy search went dark for two days.**
- **Problem:** the main Overpass server timed out and returned 502s, and Nominatim put a downtown Chicago ZIP ~15 km away.
- **Fix:** a Nominatim → Photon → raced Overpass mirrors chain, plus Zippopotam for ZIPs. Verified on 9 ZIPs: 12–36 pharmacies each, nearest 0.19–1.01 km.
- **Lesson:** free services fail; plan for it with fallbacks and caching.

**Gemini 3 broke the tool loop.**
- **Problem:** multi-step tool calls failed after the first round.
- **Fix:** Gemini 3 attaches "thought signatures" to its parts and expects them back, so the loop now appends the model's parts exactly as returned.
- **Lesson:** owning the loop made this a small fix.

**The home page went blank.**
- **Problem:** a global script that hid sections until scrolled into view ran before content existed on client navigation, so the page stayed invisible. The next version rewrote attributes before hydration and caused React errors.
- **Fix:** a `<Reveal>` component whose state is set after its section hydrates, starting visible.
- **Lesson:** in React, let React own the DOM it renders.

---

## 16. Glossary

| Term | One-sentence definition |
|---|---|
| Copay | A fixed amount you pay for a drug, like $10, usually after the deductible. |
| Coinsurance | A percentage of the drug's price you pay, common on specialty tiers. |
| Deductible | What you pay yourself each year before the plan starts sharing costs. |
| Out-of-pocket maximum | The most you pay in a year; after it, covered drugs cost $0. |
| Formulary / tiers | The plan's list of covered drugs, grouped into price tiers (generic, preferred brand, non-preferred, specialty). |
| Preferred pharmacy | A pharmacy where the plan gives a lower price than others in its network. |
| Prior authorization | Approval the plan needs from your doctor before it pays. |
| Step therapy | The plan requires you to try a cheaper drug first. |
| DAW code | "Dispense as written": whether the brand was required, which affects generic substitution. |
| Copay card | A drug maker's program that lowers your cost for a brand drug; commercial plans only. |
| Accumulator adjuster | A plan rule that doesn't count copay-card money toward your deductible. |
| EOB | Explanation of Benefits: the insurer's statement of what was billed, paid, and how much deductible you've met. |
| Medicare Part D | Medicare's prescription drug coverage, with a deductible stage and standard tiers. |
| PBM | Pharmacy benefit manager: runs a plan's drug benefits and sets pharmacy prices. |
| NADAC | CMS's weekly survey of what pharmacies pay to buy drugs (acquisition cost), not retail price. |
| RxNorm / RxCUI | NLM's standard drug names and IDs, linking brands to ingredients. |
| PHI / HIPAA / BAA | Protected health information; the US law that protects it; the contract a vendor signs to handle it. |
| Row-level security | Database rules that filter every query to rows the current user may see. |
| AES-256-GCM / AAD | Authenticated encryption; AAD is extra data (the user id) that must match to decrypt. |
| Embedding / cosine similarity | Text as a vector; the angle between two vectors measures similarity of meaning. |
| RAG | Retrieval-augmented generation: find relevant passages, then answer only from them. |
| Quantization (q8) | Storing model weights as 8-bit numbers: smaller and faster, tiny output changes. |
| CSP nonce | A random value per request; only scripts carrying it may run. |
| Hydration | React attaching to server-rendered HTML; a mismatch causes errors. |
| Streaming with Suspense | Sending parts of a page as they're ready instead of waiting for all of it. |
| PWA | A website installable on a phone's home screen that behaves like an app. |
