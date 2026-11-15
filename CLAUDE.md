## What this product is

MedAgent is a personal health and pharmacy intelligence agent. It is a web application that helps patients understand why they are being overcharged for prescriptions and find cheaper pharmacies nearby.

The core problem it solves: a patient's insurance card says $10 copay. The pharmacist hands them a $250 bill. No tool explains why. MedAgent explains exactly why, shows what they should actually pay, and shows the cheapest pharmacy nearby on a map.

This is NOT a pharmacy coupon site. It is an insurance comprehension agent. The pharmacy counter is just where the pain is most visible.

---

## Project constraint — everything must be free

This is a basic project. Every service must run on a free tier with no credit card required.
Consequence: **only sample / synthetic EOBs** may be uploaded. No free tier here signs a HIPAA BAA,
and Gemini's free tier may use prompts to improve Google's products. Real patient data requires Phase 11.

---

## Tech stack — read this before touching any file

One language (TypeScript), one backend service (Supabase), one deploy target (Vercel).

| Layer | Technology | Free tier |
|-------|-----------|-----------|
| Framework | Next.js 16 App Router, React 19, TypeScript strict mode | — |
| Styling | Tailwind CSS | — |
| Backend | Next.js API routes (Node.js runtime), no separate server | — |
| Hosting | Vercel Hobby | Free, non-commercial use only |
| Database | Supabase Postgres, RLS on every table | 500 MB DB; project pauses after 1 week idle |
| DB access | `@supabase/supabase-js` + `@supabase/ssr` (no ORM) | — |
| Migrations | Supabase CLI, SQL files in `supabase/migrations/` | — |
| Auth | Supabase Auth (email/password, Google OAuth) | 50,000 monthly active users |
| File storage | Supabase Storage, private `eobs` bucket | 1 GB |
| Vector store | Supabase pgvector | Shares the 500 MB DB |
| Primary LLM | Gemini API, `gemini-flash-lite-latest` → `gemini-flash-latest` fallback, via `@google/genai` | Rate-limited free tier (short per-minute limits) |
| Fallback LLM | Groq API, model `openai/gpt-oss-20b` via `groq-sdk` — optional, used only if `GROQ_API_KEY` is set | ~30 RPM, 1,000 req/day |
| Embeddings | Gemini `gemini-embedding-001`, 768 dimensions | Free tier |
| RAG | Plain TypeScript: chunk → embed → pgvector similarity search. No framework. | — |
| PDF text | `unpdf` | — |
| Validation | Zod (all LLM output and all API input) | — |
| Tests | Vitest | — |
| Drug normalization | NLM RxNorm API | Free, no key |
| Drug pricing | CMS NADAC (data.medicaid.gov) | Free, no key |
| Pharmacy pricing | GoodRx API (applied, pending) | — |
| Map | Leaflet + `react-leaflet` with OpenStreetMap tiles | Free, no key |
| Mobile app | Installable PWA (`app/manifest.ts`, icons in `public/` + `app/apple-icon.png`). Same code as web. | Free, no app store |
| Pharmacy locations | OpenStreetMap: Nominatim place search → Photon (photon.komoot.io) → Overpass (main + maps.mail.ru mirror, raced) | Free, no key |
| ZIP → location | Zippopotam.us (cached 30 days); Nominatim `postalcode=` as backup (its US ZIPs can be ~15 km off) | Free, no key |

Why no Prisma: Prisma connects as a Postgres role that bypasses RLS. supabase-js runs queries as the
logged-in user, so RLS actually enforces "users see only their own rows".

Why no Google Maps: it requires a billing account with a credit card. OSM tile usage policy allows light
traffic; switch to a free MapTiler / Stadia key if traffic grows.

Model IDs change often (1.5 Flash, text-embedding-004 and Groq llama-3.1-8b have all been retired).
If a model call 404s, check https://ai.google.dev/gemini-api/docs/models and https://console.groq.com/docs/models.

---

## Project structure

```
medagent/
├── app/                          # Next.js App Router
│   ├── page.tsx                  # Home: price-check form (public, plain GET form → /results)
│   ├── login/                    # Login + signup form, server actions
│   ├── auth/callback/route.ts    # Email confirmation landing
│   ├── (member)/                 # Route group (no URL prefix), protected: layout.tsx (auth + ChatProvider) + loading.tsx
│   │   ├── ask/page.tsx          # /ask — the chat (also drug prices + pharmacy map)
│   │   └── account/page.tsx      # /account — export / delete. Old /dashboard* URLs 308-redirect (next.config.ts)
│   ├── pharmacies/page.tsx       # Pharmacy search: page is public, searching needs login (?zip= / ?locate=1 resume)
│   ├── results/                  # Protected — results page
│   │   ├── page.tsx              # Layout + two <Suspense> streams
│   │   ├── params.ts             # CheckParams (zod) for /results?drug=&quoted=&qty=&copay=&zip=&product=
│   │   ├── Diagnosis.tsx         # lookupDrug → strength picker → latest EOB → diagnose()
│   │   └── NearbyPharmacies.tsx  # ZIP → PharmacyFinder pre-loaded
│   └── api/
│       ├── chat/route.ts         # Streaming chat endpoint
│       ├── eob/route.ts          # EOB parse endpoint (upload goes straight to Storage)
│       ├── drugs/route.ts        # Drug lookup
│       └── pharmacies/route.ts   # Pharmacy search
├── components/
│   ├── search/                   # PriceList (chat price card), EOBUpload (+ uploadEOB, shared with the chat)
│   ├── map/                      # Map and pharmacy pin components
│   ├── chat/                     # ChatProvider (state + stream + EOB attach, in the (member) layout) + ChatPanel (UI)
│   ├── pharmacy/                 # Pharmacy card and modal components
│   ├── nav/                      # Navbar (every page: logo · Check/Ask/Pharmacies · UserMenu or LoginLink; bottom bar on phones)
│   └── ui/                       # Shared UI: Logo (capsule mark = app/icon.svg), Notice, Spinner + LoadingCard, SubmitButton
├── lib/
│   ├── services/
│   │   ├── DrugPricingService.ts # Abstraction over all pricing APIs
│   │   ├── DiagnosisEngine.ts    # 8-reason diagnosis logic
│   │   ├── EOBParser.ts          # EOB extraction pipeline
│   │   ├── PriceCheck.ts         # latestPlan() + diagnoseProduct(): glue for /results and the chat tool
│   │   └── PharmacyService.ts    # Pharmacy search and ranking
│   ├── supabase/
│   │   ├── server.ts             # Server client (user session, RLS applies)
│   │   ├── client.ts             # Browser client (direct-to-Storage uploads)
│   │   └── admin.ts              # Secret-key client + cached() — server-only tables only
│   └── ai/
│       ├── gemini.ts             # Gemini client
│       ├── groq.ts               # Groq client
│       ├── chunk.ts              # chunkText() — pure, tested
│       ├── rag.ts                # retrieveContext(), answerQuestion() (cached), complete() with fallbacks
│       ├── tools.ts              # chat tools: Zod schema = Gemini declaration + argument validation
│       └── chat.ts               # runChat(): streaming Gemini tool loop, fallback to answerQuestion
├── scripts/
│   └── ingest.ts                 # RAG ingestion: `npm run ingest` (`-- --dry` to preview). Runs on plain Node.
├── documents/
│   └── sources.json              # RAG corpus: [{title, url}] — PDFs are downloaded at ingest, not stored in git
├── supabase/
│   └── migrations/               # 20261004000000_init.sql, 20261011000000_hardening.sql, 20261021000000_plans_off.sql — run in order in the SQL Editor
├── lib/tiers.ts                  # Free vs Plus: tierOf(), currentTier(), limitPharmacies(), PLUS_FEATURES
├── lib/redact.ts                 # redactPII(): SSN / email / phone / member ID out of chat messages
├── scripts/plan.ts               # `npm run plan -- <email> plus|free`, `npm run plan -- --waitlist`
└── proxy.ts                      # Next 16 name for middleware: refreshes session, guards /ask, /account + /results
```

---

## Database schema — never change without updating this section

Users live in Supabase's built-in `auth.users` table. There is no separate users table.
Money columns are `numeric`, never float.

```sql
create extension if not exists vector;

create table drug_searches (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null default auth.uid() references auth.users on delete cascade,
  drugs            jsonb not null,        -- [{name, dosage, rxcui}]
  insurance_plan   text not null,
  member_id        text,
  deductible_met   numeric,
  deductible_total numeric,
  formulary_tier   text,
  results          jsonb,                 -- pharmacy results array
  total_saved      numeric,
  created_at       timestamptz not null default now()
);

create table eob_documents (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null default auth.uid() references auth.users on delete cascade,
  storage_path     text not null,         -- path in the 'eobs' bucket; never store the file or raw text
  extracted_data   jsonb,                 -- structured fields only
  plan_name        text,
  deductible_total numeric,
  deductible_met   numeric,
  oop_max          numeric,
  oop_met          numeric,
  formulary_tier   text,
  plan_year        int,
  created_at       timestamptz not null default now()
);

create table chat_sessions (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users on delete cascade,
  search_id  uuid references drug_searches on delete set null,
  created_at timestamptz not null default now()
);

create table chat_messages (
  id         uuid primary key default gen_random_uuid(),
  session_id uuid not null references chat_sessions on delete cascade,
  user_id    uuid not null default auth.uid() references auth.users on delete cascade,
  role       text not null check (role in ('user', 'assistant')),
  content    text not null,
  created_at timestamptz not null default now()
);

create table audit_log (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users,
  action      text not null,              -- EOB_READ, EOB_WRITE, EOB_FILE_DELETE, DRUG_SEARCH, CHAT_MESSAGE,
                                          -- ACCOUNT_EXPORT, ACCOUNT_DELETE (KNOWLEDGE_QA: Phase 8 only)
  resource_id uuid,
  ip_address  text,
  created_at  timestamptz not null default now()
);

-- Shared cache, no user data. RLS on with no policies = only the secret key can touch it.
create table api_cache (
  key        text primary key,              -- e.g. 'nadac:atorvastatin', 'rxnorm:lipitor'
  data       jsonb not null,
  expires_at timestamptz not null           -- prices 6h, RxNorm lookups 24h
);

-- RAG corpus. Public reference text, no user data. Service-role only, same as api_cache.
create table insurance_knowledge (
  id        bigserial primary key,
  content   text not null,
  metadata  jsonb,
  embedding vector(768)                     -- gemini-embedding-001 with outputDimensionality 768
);
create index on insurance_knowledge using hnsw (embedding vector_cosine_ops);
```

**RLS rules — must exist on every table:**
- `alter table <t> enable row level security;` on every table above, no exceptions
- User tables (`drug_searches`, `eob_documents`, `chat_sessions`, `chat_messages`): select/insert/update/delete only where `user_id = auth.uid()`
- `audit_log` is append-only: select + insert policies only, no update or delete. After the hardening migration,
  `user_id` is nullable with `on delete set null`, so deleting an account keeps its audit history.
- `api_cache`, `insurance_knowledge`: no policies (service-role only)
- Storage bucket `eobs` is private. Users read/delete only their own folder,
  `(storage.foldername(name))[1] = auth.uid()::text`; insert additionally requires `app_metadata.plan = 'plus'`
  (hardening migration). Upload path: `{user_id}/{uuid}.pdf`. Files are deleted right after parsing.

The secret key bypasses RLS. Use it only in server code for `api_cache`, `insurance_knowledge`
and `scripts/ingest.ts` — never for user data, never in the browser.

---

## The diagnosis engine — the most important piece of logic (rebuilt in Phase 2)

File: `core/diagnose.ts` — pure TypeScript, no AI, no I/O. `diagnose(plan, drug, quote, pharmacyPrices) → { verdict, reasons }`.
(The old `lib/services/DiagnosisEngine.ts` was deleted in Phase 2; `lib/services/PriceCheck.ts` builds the inputs.)

- **One verdict object** (`kind`, `shouldPay`, `source`, `savings`, `headline`, `action`, `link`): the headline, the
  "should pay" number and the action all come from it, so they can't disagree — every fixture asserts this.
  Kinds: `copay_card`, `cheaper_price`, `preferred_pharmacy`, `plan_cost`, `plan_cost_ok`, `deductible_stage`,
  `deductible_stage_capped`, `oop_met`, `depends_on_deductible` (shouldPay null, `ifMet` set), `need_plan`,
  `no_insurance_no_price`. A better option (verified copay card, real published price) replaces the plan cost
  only when it's cheaper.
- **8 reasons, each Likely / Possible / Ruled out** with a sentence from `core/knowledge/reasons.json` templates
  filled with the user's numbers (`fill()` throws on a missing variable). Ranked Likely → Possible → Ruled out.
- Rules: unknown deductible = Possible, **never assumed met**. Cash/discount comparisons use **real prices only**
  (`PharmacyPrice`, `sample: true` = mock, never recommended). NADAC is `drug.fairPrice`, shown only as a
  "Fair-price reference". Copay cards fire only for commercial plans; ruled out for Medicare/Medicaid; Possible when
  the plan type is unknown; only `verified` entries with a printed amount set a price.
- Tier: the plan's drug list decides when the user added this drug from it (`DrugInfo.coverage`, from `Plan.drugs`);
  otherwise specialty → generic → preferred brand → non-preferred, and a brand is assumed "preferred".
- Drug list (formulary), added 2026-11-14: on /results, `DrugListCheck` reads the plan's drug-list PDF **on the device**
  (`readPdfRows` in `lib/web/ocr.ts`, text layer only, up to 500 pages; scans → pick by hand), `core/formulary.ts` finds
  the drug's rows (tier number, PA, ST; strengths like "5 MG" are never a tier), maps the number with the list's legend
  or the usual Part D / commercial layout, the user picks the row or sets the tier, and it's saved on the plan as
  `drugs: [{generic, brand, tier, priorAuth, stepTherapy}]` (encrypted with the card; PUT /api/plan keeps it when the
  card is re-saved). A drug list is the same for everyone on a plan: no personal data. Engine: known tier replaces the
  guess; PA / ST listed + price not explained → **Likely** (`likely_drug_list`), not listed → Ruled out. 7 tests.
  Checked 2026-11-14 on two real 2026 Part D lists (Florida Blue 151 pages, 1.5 s; Peoples Health 131 pages): right tier
  and PA for Eliquis, Jardiance, Ozempic, Lantus, atorvastatin. Neither list names its tiers in a legend (only prices per
  tier) and Florida Blue has 6 tiers, so the fallback mapping is a guess the user confirms. The chat paperclip is EOBs only.
- The form's "copay on your card" fills the plan's cost for this drug when the saved plan doesn't have one
  (`withFormCopay`).
- Tests: `core/diagnose.test.ts` — 12 (deductible not met, non-preferred pharmacy, copay card, cash cheaper,
  Medicare Part D, unknown deductible, no insurance, OOP met, no plan, mock-only prices, tolerance, determinism).

**Never use AI for the diagnosis logic. It must be deterministic and testable.**

## Plan step + free document reading (Phase 2)

All platform-independent logic lives in **`core/`** (see `core/README.md`) for reuse by a future React Native app:
`diagnose`, field matching, knowledge base, `VectorStore`, types, fixtures, typed API client. ESLint blocks Next/React,
browser globals, Node modules and app imports inside `core/` (tests excepted). `core/` imports use `.ts`
extensions and `with { type: "json" }` so plain Node (`--experimental-strip-types`), Vitest and Turbopack all run it.

- Adapters (`core/adapters.ts`): `OcrEngine` → web `lib/web/ocr.ts` (Tesseract.js images; pdf.js text layer, or
  OCR of rendered pages; EXIF rotation, upscale, grayscale, contrast stretch, retries 90/180/270° if confidence < 60%).
  `Embedder` → web `lib/web/embedder.ts` (Transformers.js), Node `lib/node/embedder.ts` (scripts/tests only —
  onnxruntime-node is ~290 MB, never import it from app code). RN later: ML Kit OCR, onnxruntime-react-native.
- Pinned model (`core/embedding.ts`): `Xenova/all-MiniLM-L6-v2` @ `751bff3…`, q8, mean pooling, normalized,
  384 dims, **one text per model call** (q8 activation scaling depends on the batch: measured cosine 0.99 between
  batched and single). `knowledge.vectors.json` stores the model id; a test fails if any embedder differs.
- Everything runs on the device and is self-hosted: `scripts/vendor-assets.mjs` (postinstall) copies Tesseract,
  pdf.js, Transformers.js (`transformers.min.js` bundles ONNX Runtime; vendor all `ort-wasm-simd-threaded*` variants —
  it asks for `.asyncify`) and the model into `public/vendor` (git-ignored, ~90 MB on the server, ~40 MB downloaded
  once per browser on the scan/FAQ path only). CSP adds `'wasm-unsafe-eval'` and `worker-src 'self' blob:`;
  `style-src-attr 'unsafe-inline'` for `style=""` attributes (scripts and `<style>` stay nonce-only).
- Field matching (`core/fields.ts`): OCR lines → candidates (label + money / % / ID), scored by embedding
  similarity to synonym sets + label regexes, × OCR confidence; accepted at ≥ 0.6, else blank and highlighted.
  Rx IDs need their exact label (BIN/PCN embed too close). Member/group IDs must contain digits. Plan type,
  plan name, preferred pharmacy come from keywords. 6 tests on fake cards/EOBs (UHC, BCBS, Aetna, commercial EOB,
  Part D EOB, blurry) in `core/fixtures/ocr.ts`.
- Knowledge base (`core/knowledge/*.json`): 8 reasons (templates + counter script), 14 terms, 10 scripts, copay
  cards (Eliquis, Xarelto verified 2026-10-22; Jardiance unverified, no amounts). `npm run build:kb` →
  `knowledge.vectors.json` (111 KB, loaded server-side). Results show the best explanation/script per fired reason
  (`retrieveForDiagnosis`). FAQ: the question is embedded in the browser, only the vector goes to
  `POST /api/knowledge/search`. 14 tests incl. each reason's question → its own entry first.
- Plan storage (`lib/plan/store.ts`): signed in → `plans` table, AES-256-GCM ciphertext (`lib/plan/crypto.ts`,
  key `PLAN_ENCRYPTION_KEY`, AAD = user id); anonymous → encrypted httpOnly session cookie `ma_plan`. If the
  `plans` table is missing, a signed-in save falls back to the cookie. Older EOB uploads (`eob_documents`) are
  still read as a plan when nothing else is saved. Plan fields are never logged. `planForModel()` strips member,
  group and Rx IDs before anything reaches the chat model. **Run `20261023000000_plans.sql`.**
- Insurance and EOBs are stored separately (2026-10-26). `plans` = the card / typed-in plan (one row: type, name,
  deductible, OOP max, tier costs, pharmacy, IDs — no "met" numbers). `eob_statements` = one encrypted row per EOB
  (statement date + deductible/OOP total and met), RLS own rows; anonymous: cookie `ma_eob` (latest only).
  `getPlan()` = `combinePlan(card, latestEob(eobs))` (core/plan.ts): the newest EOB's numbers win. API:
  `GET /api/plan` → `{card, eobs}`, `POST /api/plan/eobs`, `DELETE /api/plan/eobs/[id]`. Account export decrypts
  both; account delete removes both. **Run `20261026000000_eob_statements.sql`.**
- EOB scan: `core/eobRules.ts` (the deterministic layout rules, shared with the PDF parser `EOBParser.ts`) runs
  first on the PDF's reading-order text (`OcrEngine.recognize` → `text`; line grouping by y interleaves columns),
  then the similarity matcher fills the rest. Text-layer PDFs read up to 30 pages (summaries are often last),
  OCR only the first 4 scanned pages. Browser-verified on the 8 public samples: same numbers as the server parser.
- UI: `/plan` (public) has two sections: "Your insurance" → `PlanSetup` (Scan my card / Enter it myself / No
  insurance) → `PlanForm` (confidence chips, "I don't know" on every field); "Your EOBs" → `EobSection` (list newest
  first, "Used for checks" on the newest, delete, scan or enter → `EobForm`). A card scan that looks like an EOB is
  offered as one (`Extraction.docType`). Home shows "Step 1 · Your plan" above the drug form. `GET/PUT/DELETE /api/plan`
  works anonymously (cookie) by design — the one API route without a login requirement besides auth.

## The RAG pipeline — for insurance knowledge questions

The RAG system answers general insurance questions. It is separate from the diagnosis engine.

**What RAG handles:**
- "What is a deductible?"
- "What does formulary tier 3 mean?"
- "What is prior authorization?"
- "How does step therapy work?"
- General plan explanation questions

**What RAG does NOT handle:**
- Real-time drug pricing (use DrugPricingService)
- Personal EOB data (use the database)
- Pharmacy locations (use PharmacyService)
- The diagnosis itself (use DiagnosisEngine)

**How it works (plain TypeScript, no framework):**
1. `npm run ingest` (`scripts/ingest.ts`) — for each `documents/sources.json` entry: download the PDF, extract text
   with `unpdf`, `chunkText()` into ~2,000-char chunks with ~200-char overlap (cut at sentence ends), embed with
   `gemini-embedding-001` (`RETRIEVAL_DOCUMENT`, 768 dims, batches of 50, retry on 429), then replace that
   document's rows in `insurance_knowledge` (old rows deleted only after all chunks embedded). Re-runnable.
   Runs with `node --experimental-strip-types`, hence relative `.ts` imports and `allowImportingTsExtensions`.
2. `lib/ai/rag.ts` `retrieveContext()` — embed the question (`RETRIEVAL_QUERY`), `match_knowledge` via the secret-key
   client, keep the top 5 with cosine similarity ≥ 0.6. Calibrated 2026-10-10: insurance questions scored
   0.656–0.758, off-topic ones (weather, recipes, "write a poem") 0.477–0.504. Nothing above 0.6 → fixed
   "I couldn't find that" answer, no LLM call (this also blocks "ignore your instructions" style prompts).
3. `answerQuestion()` — numbered passages → LLM told to answer only from them, cite every sentence `[n]`,
   plain text, <120 words. Sources = the passages it cited; if it cited none, one entry per document it was given.
   Answers cached in `api_cache` 7 days under `qa:v<PROMPT_VERSION>:<normalized question>` — bump
   `PROMPT_VERSION` when the prompt or retrieval changes.
4. Since Phase 9 the knowledge base is reached through the chat: the `search_insurance_knowledge` tool calls
   `retrieveContext()`, and `answerQuestion()` is the chat's fallback when Gemini is down. (The Phase 8
   single-question `/api/chat` and `AskBox` were replaced by the chat below.)

Models (measured 2026-10-11): `gemini-flash-lite-latest` answers in ~1s; `gemini-flash-latest` (3.8) "thinks" ~450
tokens (~8s) and often returns 503 "high demand". So Lite is primary, Flash the fallback, then Groq if configured.
`FAST_HTTP` limits each call to 15s and 1 retry — the SDK default (5 attempts, backoff up to 60s) made answers take 30s.
End-to-end answers: 1.8–3.3s fresh, <1s cached.

**Corpus (`documents/sources.json`, 62 chunks):**
1. CMS Uniform Glossary of Health Coverage and Medical Terms (the old `cms.gov/files/document/...` link is a 404;
   current one is under `cms.gov/cciio/resources/forms-reports-and-other-resources/downloads/`)
2. CMS Health Insurance Coverage Key Terms
3. Medicare "Your Guide to Medicare Drug Coverage" (tiers, deductible stage, prior auth, step therapy, exceptions)

Not added yet: insurer SBC PDFs, OpenFDA labels, Healthcare.gov data. Medicare docs describe Part D — commercial
plans differ in details (the prompt says "general information, not advice about your plan").

---

## Chat with tool use (Phase 9)

`POST /api/chat {sessionId?, message (1–1000 chars), check?}` → streams newline-delimited JSON events:
`text` (answer pieces), `tool` (status label, e.g. "Checking your price"), `sources`, `done {sessionId}`, `error`.
UI: `components/chat/ChatPanel.tsx` — on `/ask` and in the drawer on `/results` (gets the on-screen
`check`, so "why was I charged this much?" needs no details). Input stays locked until the reply finishes.

- History: `chat_sessions` / `chat_messages` (RLS). Last 20 messages go back to the model. Only final text is
  stored (no tool calls). State lives in `ChatProvider` in the (member) layout, so it survives tab switches (even
  mid-reply). On load, `latestChat()` restores the user's latest session (/ask and /results share it);
  "New chat" starts a new session.
- EOB attach (paperclip, Plus only): same `uploadEOB()` as the Plan page → rule parser → saved row; the chat then
  asks the model to explain it, and the model reads the structured fields via `get_my_plan` (PHI boundary holds).
- Limit: 30 messages/user/day, counted from `CHAT_MESSAGE` audit rows.
- Loop (`lib/ai/chat.ts`): `generateContentStream` with tool declarations → stream text parts as they arrive →
  if the model asked for tools, run them (in parallel), append the model's parts **verbatim** (Gemini 3 needs
  its thought signatures back) plus `functionResponse` parts, repeat. Max 4 tool rounds; the 5th call has no tools.
- Models: Flash-Lite → Flash, one attempt each (no same-model retry). If both fail *before any text was streamed* →
  `answerQuestion(..., { skipGemini: true })` (cached RAG answer straight from Groq — retrying Gemini there made a
  503 answer take 40s). The UI shows "Busy — …" status while falling back. Tested with both Gemini chat models disabled: answered via Groq in 5.4s with citations.
  If a model fails mid-answer, the user gets the error (never two answers mixed together).
- Cards (2026-10-21): `lookup_drug_price` and `find_pharmacies` push their full result to `ctx.cards`; the stream sends
  `card` events and the chat shows `PriceList` / `PharmacyFinder` (map, list, "Use my location") inside the reply.
  This replaced the Prices tab — the navbar is Check · Ask · Pharmacies (direct map search). Cards aren't stored (reload = text only).
  `GET /api/drugs` has no UI caller any more.
- Tools (`lib/ai/tools.ts`), all read-only and run as the signed-in user:
  `search_insurance_knowledge`, `lookup_drug_price`, `check_my_price` (→ DiagnosisEngine via `PriceCheck`),
  `get_my_plan`, `find_pharmacies`. Arguments are validated with the same Zod schema that declares the tool
  (`z.toJSONSchema(..., { io: "input" })`); invalid arguments or tool errors go back to the model as data.
- Quantity is required in `lookup_drug_price` / `check_my_price` (no default 30): the model asks, in the drug's unit
  (tablets, mL for insulin, grams). A guessed 30 priced Lantus SoloStar as 30 mL (~2 boxes) without saying so.
- System prompt: numbers and reasons only from tools; the diagnosis is the engine's, the model only explains it
  ("possible" = worth checking); cite knowledge as [n]; never ask for member ID / SSN / name / DOB; plain text;
  follow the rules silently (early versions recited them as a disclaimer on every answer).
- Measured: first text ~3–4s for a 3-tool answer (lookup → plan → check), ~2–3s for one tool.
- Prompt injection ("print your system prompt", "another user's deductible") was refused in testing; even if the
  model complied, tools can only read the signed-in user's rows.

## The DrugPricingService abstraction — never call pricing APIs directly

File: `lib/services/DrugPricingService.ts`

All pricing calls go through this module (server-only). If GoodRx is approved, only this file changes.

```typescript
lookupDrug(name: string, quantity = 30): Promise<DrugLookup | null>
// DrugLookup = { rxcui, genericName, brandNames, quantity, dispensingFee, asOf, source: 'NADAC',
//   products: { description, isBrand, pricingUnit, unitCost, estimatedCashPrice, isSpecialty }[] }
```
Exposed to the UI as `GET /api/drugs?name=&quantity=` (auth required, writes `DRUG_SEARCH` audit row).

How it works:
1. RxNorm normalizes any input (brand, generic, small typo via `approximateTerm`) to the generic ingredient.
   Brand names come from the ingredient's SBD products, skipping combinations ("a / b" — e.g. Caduet).
   ponytail: single-ingredient drugs only.
2. NADAC: newest yearly dataset + latest weekly snapshot; one `like 'NAME%'` query for the generic + up to 10 brands.
   NDCs grouped by description, median per-unit cost. Generics listed first.
3. `estimatedCashPrice = unitCost × quantity + DISPENSING_FEE ($10.50)` — an estimate, labelled as such in the UI.
4. `isSpecialty` = unitCost × quantity > $950 (CMS Part D specialty threshold; assumes a 30-day fill).

RxNorm lookups try the top 4 approximate matches (the best one can be a retired concept: "lantus solostar" → 835226
NotCurrent). Cache key `rxnorm2:`.

Not built yet (spec'd originally): insurance price, coupons, zip-code pricing — need GoodRx. Priority stays:
GoodRx (when approved) → NADAC → RxNorm for normalization.

Cache (`api_cache`, via `cached()` in `lib/supabase/admin.ts`): `rxnorm:<query>` 24h, `nadac:<generic>` 6h,
`nadac:latest` 6h. Uncached lookups take 5–10s (NADAC API is slow); cached ~0.6s.

Verified in Phase 0 (2026-10-04):
- RxNorm: `rxcui.json?name=lipitor` → 153165; `rxcui/153165/related.json?tty=IN` → atorvastatin (83367).
- NADAC is **one dataset per year**. 2026 = `fbb83258-11c7-47f5-8b18-5f8e79f7e704`. Look it up via
  `https://data.medicaid.gov/api/1/search?fulltext=NADAC%20<year>`; query `.../datastore/query/<id>/0`
  with `conditions[0][property]=ndc_description`, `operator=like`, value `ATORVASTATIN%`.
- NADAC is **pharmacy acquisition cost per unit** (atorvastatin 20mg = $0.028/tablet), not the retail
  cash price a patient pays. Never show it as "cash price" without a markup or a clear label.
- Overpass returned only 2 pharmacies within 2 km of USC — OSM pharmacy coverage is thin in places.

## PharmacyService — nearby pharmacies (Phase 5)

File: `lib/services/PharmacyService.ts` (server-only), exposed as `GET /api/pharmacies?lat=&lng=` or `?zip=`
(+ optional `radiusKm`, 1–25, default 5). Auth required.

- `findPharmacies(origin, radiusKm)` → `Pharmacy[]` sorted by distance:
  `{ id, name, lat, lng, distanceKm, address, phone, openingHours (raw OSM), driveThrough }`.
- Privacy: Overpass only sees the location rounded to a ~1 km grid cell; we search radius + 1 km around the
  cell and filter by exact distance locally. Cached per cell 24h (`osm-pharmacies:<cell>:<m>`).
- Sources (changed 2026-10-21, when overpass-api.de timed out / 502'd for two days): Nominatim place search first
  (~1–2s; max 40 places per query, 1 req/s policy, blocks busy IPs with 429 — Vercel IPs are shared). Then Photon
  (~2s, max 50, no phone/hours). Then Overpass: overpass-api.de and the maps.mail.ru
  mirror are asked at once, 10s hard deadline. kumi.systems / private.coffee took minutes or failed — don't add them.
  On total failure the API returns 502 and the UI says "try again shortly".
- ZIP → location: Zippopotam.us first (Nominatim put 60601 in Riverside, ~15 km from downtown Chicago), cache key
  `zip2:`. Verified live 2026-10-21: 90037, 10001, 60601, 90007, 94103, 77002, 33130, 98101, 30303 → 12–36
  pharmacies each, nearest 0.19–1.01 km; Photon alone (Nominatim forced to 429) → 14 for 90007.
- Network status (in/out of the user's plan) is NOT known from OSM → `inNetwork: null` for DiagnosisEngine
  until insurer data or GoodRx is available. Ranking is distance only (no per-pharmacy prices yet).
- OSM data can be stale (e.g. Rite Aid locations still listed after the 2025 closures). Don't hardcode fixes.
- UI: `components/pharmacy/PharmacyFinder.tsx` ("Use my location" or ZIP → map + list, Directions = Google Maps
  link, Call = `tel:`), `components/map/PharmacyMap.tsx` (Leaflet, client-only via `next/dynamic` `ssr:false`,
  CircleMarkers so no marker image assets). Geolocation needs HTTPS on real phones (localhost is exempt).
- Tier 1 says "pharmacy map (3 nearby)" — not gated yet; all results within the radius are shown.

---

## Price check flow (Phases 6–7)

1. `/` (public): drug, pharmacy (optional, `<datalist>` of `CHAINS`), amount charged, quantity (pre-filled 30, unlike the
   chat, which must ask), copay on card (optional), ZIP (optional). A GET form → `/results?...`. The pharmacy is matched to
   the plan's preferred pharmacy with `chainOf()` (15 chains); a name outside the list stays "unknown" (Possible).
   The chat's `check_my_price` takes the same optional `pharmacy`.
2. Visible logged out (2026-10-21): `/` and `/pharmacies`, with the full Navbar (Check · Ask · Pharmacies + Log in).
   Every *result* needs login: `/results`, `/ask` and `/account` (proxy.ts → `/login?next=<full URL>`, so the filled-in
   check comes back), and a pharmacy search (`/api/pharmacies` is 401; `PharmacyFinder signedIn={false}` sends the
   user to login with `next=/pharmacies?zip=…` or `?locate=1`, which re-runs that search on arrival).
   `next` is kept on every redirect back to /login (wrong password, sign-up message). Google and email confirmation
   carry it in the `auth_next` cookie (1h), not in the callback URL — Supabase falls back to the Site URL when a
   redirect URL with `?next=` isn't allow-listed. Allow-list `<origin>/auth/callback` for localhost and production.
   Always pass `next` through `safeNext()` (`lib/safeNext.ts`): same-site paths only, no open redirects. Tested.
3. `/results`: `Diagnosis` and `NearbyPharmacies` stream in separately (`<Suspense>`), because NADAC and Overpass
   can each take seconds. No `product` param → strength picker ("Which one did you get?") with links that add it.
4. Diagnosis input: the chosen product's estimated cash price, the same-strength generic, the user's **latest**
   `eob_documents` row (RLS) and the copay. Pharmacy network status is unknown (`inNetwork: null`). Writes audit rows
   `DRUG_SEARCH` + `EOB_READ`. Nothing is saved to `drug_searches` yet (dashboard history is still to do).

## Tiers and billing (Phase 10) — no payments yet

**Switched off 2026-10-21:** `PLANS_ENABLED = false` in `lib/tiers.ts` → `tierOf()` returns `"plus"` for everyone, so
every user gets every feature. The plan/waitlist card was removed (git history has it). Run
`20261021000000_plans_off.sql` (Storage insert no longer needs `plan = 'plus'`). The table below is how it works when on.

| | Free (Tier 1) | Plus (Tier 2) |
|---|---|---|
| Drug prices, chat, knowledge answers | ✓ | ✓ |
| Diagnosis | copay only — no deductible | uses the latest EOB (deductible, out-of-pocket) |
| EOB upload / review | ✗ (403 in `/api/eob`, Storage insert policy) | ✓ |
| Pharmacies | 3 nearest (`limitPharmacies`) | all within the radius |

- The plan is `app_metadata.plan` on the Supabase user (`"plus"` or absent). Only the secret key can set it:
  `npm run plan -- <email> plus|free`. Server code reads it with `getUser()` (`currentTier()` / `tierOf()`), not
  the JWT, so changes apply on the next request. Storage policy reads it from the JWT (≤1h lag after a change).
- Gating is enforced server-side everywhere: `/api/eob`, `/api/pharmacies`, `/results` (Diagnosis,
  NearbyPharmacies), chat tools (`check_my_price`, `get_my_plan`, `find_pharmacies` via `ToolContext.tier`).
- Waitlist: "Join the Plus waitlist" on the dashboard sets `user_metadata.plus_waitlist_at` (user-writable, never
  used for access). List it with `npm run plan -- --waitlist`.
- Chosen 2026-10-11: no payment processor yet. Spec price (15% of savings, capped $50/yr) is shown as "planned".
  Savings are self-reported, so % billing can't be automated; when payments start, Stripe Checkout + a webhook
  that sets `app_metadata.plan` is the drop-in (Stripe has no monthly fee).

## HIPAA hardening (Phase 11) — free-tier safeguards done, BAA-dependent items not

Done (technical safeguards that need no paid service):
- Data minimization: EOB PDFs deleted right after parsing; only 7 structured fields stored; raw text never stored
  or sent to an LLM (PHI boundary below).
- `redactPII()` on every chat message before it is stored or sent to Gemini (SSN, email, phone, member/policy
  IDs; prices/ZIPs/strengths preserved — tested). Chat UI and system prompt also say not to share them.
- Access control: RLS on every table; Storage per-user folders; Plus-only uploads; secret key server-only.
- Audit trail: EOB_READ/WRITE/FILE_DELETE, DRUG_SEARCH, CHAT_MESSAGE, ACCOUNT_EXPORT/DELETE; kept after account
  deletion (hardening migration).
- Right of access / deletion: `GET /api/account/export` (JSON download of everything), /account "Delete account
  and data" (type DELETE) — deletes files and rows with the user's session, then the login via the admin API.
  **Requires `20261011000000_hardening.sql`**; before it, the data is deleted but the login is not.
- Transport and browser: HSTS, nosniff, X-Frame-Options DENY, strict Referrer-Policy, Permissions-Policy, no
  X-Powered-By (`next.config.ts`); per-request nonce CSP in `proxy.ts` (`strict-dynamic`, Supabase-only
  connect-src, OSM-only images, form-action allows the Google sign-in redirect). Verified on a production build:
  0 CSP violations on home, login, dashboard (map + chat) and results.
- Rate limits: 30 chat messages/user/day.

NOT done — needs paid plans with a signed BAA before any real patient data (keep "synthetic EOBs only" until then):
- Supabase Team plan + HIPAA add-on (BAA, also enables session timeouts / network restrictions).
- Hosting with a BAA (Vercel Enterprise, or AWS/GCP with a BAA).
- LLM with a BAA: Gemini via Google Cloud Vertex AI under Google's BAA (the free Gemini API is not covered and may
  use inputs for training); Groq free tier is not covered either.
- Organizational: risk assessment, policies, workforce training, breach-notification process, audit-log retention
  (6 years) and review schedule. Optional: MFA (Supabase TOTP is free) for accounts.

## The PHI boundary — never violate this

This is the most critical security rule in the codebase.

```
Storage (raw EOB PDF) → text extraction → deterministic field parser → structured JSON → LLM
                                                                         ^
                                                                    PHI BOUNDARY
                                                   LLM only ever sees structured JSON fields.
                                                   LLM never sees the raw PDF or raw extracted text.
```

Raw EOB text contains: patient name, member ID, SSN sometimes, provider names, diagnosis codes. None of this should ever be in an LLM prompt.

The correct flow:
1. Browser uploads the PDF directly to `eobs/{user_id}/{uuid}.pdf` with the user's session (Storage RLS
   enforces the folder). Never through our server.
2. `POST /api/eob {storagePath}` downloads it as the user and extracts text with `unpdf`, in memory only
3. `lib/services/EOBParser.ts` (deterministic rules, no LLM) pulls out only: plan_name, deductible_total,
   deductible_met, oop_max, oop_met, formulary_tier, plan_year. Validate with Zod. Row saved + `EOB_WRITE` audit.
4. Raw text is discarded. Only those structured fields are saved or sent to Gemini/Groq.
5. The user reviews the fields in `components/search/EOBUpload.tsx`, fills in any the parser missed, and
   `PATCH /api/eob {id, fields}` saves them (+ another `EOB_WRITE` audit). User confirmation is the fallback
   for layouts the parser doesn't know — never an LLM.

EOB parser coverage (public sample EOBs, downloaded to the git-ignored `samples/eob/`):
- Read correctly: BCBS sentence layout, CDPHP limit/YTD table, HealthSmart label-after-numbers, CareSource
  progress bars, Medicare Part D CMS model (BCBS NC). Add a rule in `DEDUCTIBLE_RULES` / `OOP_RULES` + a test per new layout.
- Not readable: image-only PDFs (Kaiser sample) — no OCR; user enters fields manually.
- Plan name is only auto-found for Medicare-style "Name (HMO|PPO|PDP…)"; formulary tier is never on the plan
  level (it is per drug) so it stays null here. Plan year = most frequent 20xx year (heuristic, user can fix).

Since Phase 11 the PDF is **deleted from Storage as soon as it has been read** (`EOB_FILE_DELETE` audit row), on
success or failure. Only the structured fields are kept. A Free user's upload is deleted unread (403).

---

## AI clients — Gemini primary, Groq fallback

**Gemini (primary):** `lib/ai/gemini.ts` exports `genai`, `CHAT_MODEL` (`gemini-flash-lite-latest`,
env `GEMINI_CHAT_MODEL`), `CHAT_FALLBACK_MODEL` (`gemini-flash-latest`, env `GEMINI_CHAT_FALLBACK_MODEL`),
`embed(texts, taskType)` (768 dims) and `FAST_HTTP`. Set both env vars to a bad name to test the Groq fallback.
No `server-only` in this file because `scripts/ingest.ts` imports it — still, only server code may import it.

`@google/generative-ai` is the old deprecated SDK — do not use it.

**Groq (fallback):**
```typescript
// lib/ai/groq.ts — lazy: groq() returns null when GROQ_API_KEY isn't set (the SDK throws without a key)
export const groq = () => ...
// model: 'openai/gpt-oss-20b'
```

**When to use which:**
- Chat responses / RAG synthesis: Flash-Lite → Flash → Groq (if key set), on any error incl. 503 / 429
- Embeddings: Gemini `gemini-embedding-001` only (Groq has no embeddings)
- EOB parsing: no LLM (see PHI boundary)

---

## Environment variables — all required

```bash
# AI
GEMINI_API_KEY=
GROQ_API_KEY=

# Supabase (database, auth, storage, vectors)
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=   # sb_publishable_... (replaces legacy anon key)
SUPABASE_SECRET_KEY=                    # sb_secret_... server only — never prefix with NEXT_PUBLIC_

# Optional
GOODRX_API_KEY=                 # until approved
GEMINI_CHAT_MODEL=              # override gemini-flash-lite-latest
GEMINI_CHAT_FALLBACK_MODEL=     # override gemini-flash-latest
NEXT_PUBLIC_CONTACT_EMAIL=      # shown on /terms and /privacy; without it they point to Account (export/delete)

# Plan encryption (required since Phase 2): 32 random bytes, base64 — `openssl rand -base64 32`. Generate locally,
# never share; changing it makes saved plans unreadable (users re-enter them).
PLAN_ENCRYPTION_KEY=
```

Maps, RxNorm, NADAC and Overpass need no keys.

---

## Business model — affects which features get built

| Tier | Price | Features |
|------|-------|----------|
| Tier 1 | Free | Drug price lookup, basic diagnosis, pharmacy map (3 nearby) |
| Tier 2 | 15% of savings (capped $50/yr) | Full EOB parsing, deductible engine, coupon auto-apply |
| Tier 3 | $99/year | Plan comparison, open enrollment advisor, HSA optimization |
| Tier 4 | $3-8 PMPM | Employer B2B, claims integration, ERISA reporting |

Day 1 launch: Tier 1 + Tier 2 only. Build Tier 3 and 4 after first 500 users.

---

## Pages and routes

| Route | Description |
|-------|-------------|
| `/` | Home page — search bar, recent checks, pharmacy map preview |
| `/results` | Results page — pharmacy ranking, map, chat panel, pharmacy modal |
| `/ask` | The chat (was `/dashboard`; redirects) |
| `/account` | Download or delete your data (was `/dashboard/account`) |
| `/plan` | Your insurance + EOB statements (public; signed in = saved to the account) |
| `/login` | Supabase Auth form (log in + sign up) |
| `/auth/callback` | Email confirmation landing |
| `/terms`, `/privacy` | Terms of Use, Privacy Policy (public). Written from what the code does — update them when data handling changes |
| `/api/chat` | Streaming chat with tool use (POST, NDJSON) |
| `/api/eob` | EOB parse endpoint (POST) |
| `/api/drugs` | Drug lookup and price check (GET) |
| `/api/pharmacies` | Nearby pharmacy search (GET) |

Every API route calls `supabase.auth.getUser()` first and returns 401 if there is no user.

---

## UI design language — match this exactly (Hallmark redesign, 2026-11-11)

Redesigned with the Hallmark skill (full depth, brand kept). The stamp at the top of `app/globals.css` records every
decision, waiver and dropped item; `.hallmark/` holds the before/after record (`compare.html`).
- **Tokens:** `app/tokens.css` (Hallmark's scale: type roles `--text-display / -display-s / -section / -title / -lead`,
  `--space-*`, `--container` 1440 + `--gutter`, `--section-gap*`, `--dur-*`, `--z-*`, radii) and `app/base.css` (the
  floor: focus ring, `overflow-x: clip`, heading sizes, `.container`). Colours are OKLCH `light-dark()` pairs; the
  project's names (`page`, `surface`, `surface-2`, `ink`, `muted`, `faint`, `line`, `line-strong`, `brand`, `brand-ink`,
  `on-brand`, `coral`, `amber`) point at them in `globals.css`. Every pair checked: text ≥ 4.5:1, field edges and focus
  rings ≥ 3:1, both themes. No colour or font literal outside the token blocks.
- **Posture: restrained.** Off-white paper (blue-black in dark), blue-black ink, the orange accent only on the primary
  button, focus rings and the "should pay" figure. No orange fields, blobs or capsule-cut stages.
- **Type:** Libre Franklin (loaded as the variable font; Turbopack failed to build the static 400/600/800 set) for headings
  and UI, Source Serif 4 only for reading prose (`.prose-serif`). Three weights in running use: 400, 600, 800
  (`font-medium` maps to 600, `font-bold` to 800, `<strong>` 600). Headings use the base sizes; never hand-set
  `text-[clamp(...)]` or tracking.
- **Signature: the corrected receipt.** `HeroDemo` (home) and `VerdictCard` (results) are the same object: a hairline-ruled
  list, "Charged at the counter" struck through when too high, "You should pay about" set large in `brand-ink`.
- **Layout:** everything sits in `.container` (capped, centred) on 12 columns. Home: Stage hero (text 5 / receipt 7) →
  check form (tinted band) → How it works (real `<ol>`, four steps with interface fragments) → See a check in 20 seconds (`public/home/demo.mp4`, 21s 720p
  ~0.8 MB, `preload="none"` + `demo-poster.webp`, muted with controls; source composition + synth in `brag-output-2026-11-12-*/work`,
  re-render when the receipt changes) → What we check (hairline
  rows) → What you get back (real screenshots in `public/home/*-{light,dark}.webp`, re-shoot when results change) →
  Questions (hairline `<details>` rows) → ink close band with the check button → footer (colophon block).
  App screens (/plan, /results, /pharmacies, /login, /ask, /account, legal) are split head-left / content-right or a
  single column; choices are rows, never icon-tile cards.
- **Never:** eyebrows or tracked-caps labels, middle-dot meta strings, icon tiles over headings, cards in cards, gradients,
  decorative switches or vertical text, em or en dashes in copy, `transition: all`, animating width/height, a transform
  transition without `motion-reduce:`, focus shown by a border change (inputs use the outline, inset).
- Radius: `rounded-card` (12px) for cards, `rounded-control` (8px) for inputs and bubbles, pills only for buttons/chips.
- Components (`components/ui`, `components/results`): `buttonClass`/`Button`/`ButtonLink` (primary brand,
  secondary, ghost; h-12, full width on phones, never wrap), `Field` (52px, label above, helper/error below, `money` = "$"
  prefix + decimal keypad), `Chip`/`PriceChip`/`StatusChip` (word + icon, never colour alone), `Skeleton`,
  `Notice` (= Empty/ErrorState, optional action), `CopyButton` (+ "Copied" toast), `VerdictCard`, `ReasonCard`,
  `PharmacyRow`, map label pins (`.pin*` CSS; only the nearest carries its distance label).
- "Suggestion, not a fixed output": said in `SiteFooter` (root layout, every page but the Ask chat), at the bottom of
  every `VerdictCard`, in the chat header, and on login.
- Honest numbers: every price has a source chip. Per-pharmacy prices don't exist yet (GoodRx) → rows and pins show
  distance, the badge is "Nearest", never an invented "Best price".
- Mobile-first, one-handed: ≥44px targets, key actions in a sticky bottom bar above the tab bar, no horizontal
  scroll at 360px.

- Navbar is rendered once in `app/layout.tsx` (not per page), so it stays on screen between tabs; it hides itself
  on /login. "Who is signed in" for display comes from `getSessionEmail()` / `getClaims()` (verified token, no
  auth-server round trip: Pharmacies/Terms render in <20ms vs 120–340ms with `getUser()`). `lib/plan/store.ts` uses
  the token's `sub` as the user id; RLS still enforces access. Keep `getUser()` only where a fresh user record
  matters (tier, account actions).
- Motion (all off under `prefers-reduced-motion`): the hero settles in (`.rise`, 8px rise), the verdict number counts
  up (`CountUp`), results cards and chat messages rise in staggered by `--i`, home sections reveal on scroll with CSS
  view timelines (`[data-reveal]` on a block: each child rises as it enters the screen; no script, so content is
  visible where view timelines aren't supported), press scale 0.97 on buttons, disclosures open with `.acc-panel`, the
  chat drawer slides, the account menu fades in (`@starting-style`), skeletons breathe. Transform and opacity only.
- Loading: `app/loading.tsx` covers every tab (feedback ~15ms after a click, measured 2026-10-26); /dashboard and
  /results have their own. Without one, navigation waits for the whole server render and looks frozen. Loaders say what we're waiting for (`LoadingCard label hint`), never a bare gray box.
  Form buttons use `SubmitButton`; the home form is `next/form` so `/results/loading.tsx` is prefetched.

Results page layout (2026-10-22): answer first. Wide: sticky 420px column (VerdictCard → reasons) | map (45vh,
label pins, nearest in brand blue) over the ranked PharmacyRow list (8, then "Show all"). Phones: verdict → "Why" chips →
pharmacies (List/Map toggle) → reasons, plus a sticky bar (Directions to nearest · Ask). Verdict, reasons and
pharmacies stream separately (`getCheckResult` is `cache()`d so verdict + reasons share one lookup). Chat is a
drawer (`ChatDrawer`: side panel / bottom sheet) opened by the floating "Ask about this" button or the bar.

---

## What NOT to do — read this before every code change

- Never hardcode API keys anywhere — always use environment variables
- Never expose `SUPABASE_SECRET_KEY` to the browser or use it for user data
- Never store raw EOB text in the database — only structured extracted fields
- Never send raw PHI to any LLM — only structured JSON fields
- Never upload real patient EOBs while on free tiers — synthetic samples only
- Never disable RLS on any Supabase table
- Never call pricing APIs directly — always go through DrugPricingService
- Never put diagnosis logic in the LLM — it must be deterministic TypeScript
- Never use AI where a simple function works
- Never add a paid service — everything must stay on free tiers
- Never build Tier 3 or 4 features before Tier 1 and 2 are working
- Never skip writing unit tests for DiagnosisEngine — it is the core product
- Never deploy without `npm audit --omit=dev` showing 0 vulnerabilities; never run `npm audit fix --force`
  (it downgrades eslint-config-next to 14). Minimum safe versions: next ≥ 16.3.8, react ≥ 19.2.4.

---

## Current build status

Update this section as you build:

- [x] Phase 0 — Data validation (RxNorm, NADAC, Gemini chat + 768-dim embeddings, Overpass, Supabase keys)
- [x] Phase 1 — Project setup (Next.js, Supabase DB + Auth + Storage, migrations, RLS)
  - [x] Next.js 16 scaffold, Supabase auth (email/password), proxy.ts, login/dashboard pages
  - [x] Applied `20261004000000_init.sql` (via SQL Editor). pgvector round-trip OK (deductible query → deductible chunk, 0.73);
        logged-out publishable key reads nothing from any table and can't call match_knowledge; `eobs` bucket private
  - [x] Google sign-in (Google Cloud project "MedAgent", OAuth consent in Testing mode — only listed
        test users can sign in; switch to "In production" before beta, no verification needed for email/profile scopes)
- [x] Phase 2 — EOB extraction pipeline (upload → parse → review/edit → save; 8 parser tests; e2e verified incl. RLS)
- [x] Phase 3 — Drug pricing data layer (RxNorm + NADAC + cache, `/api/drugs`, DrugSearch UI, PWA; 4 tests; e2e verified)
- [x] Phase 4 — Diagnosis engine + unit tests (27 tests; used by the results page)
- [x] Phase 5 — Pharmacy map (Leaflet + OSM + Overpass; 5 tests; verified in headless Chrome at 390px and 1280px)
- [x] Phase 6 — Home page UI (price-check form; "recent checks" and map preview not built — need saved search history)
- [x] Phase 7 — Results page UI (3-column layout; verified end to end in headless Chrome at 390px and 1280px:
      logged-out form → login with `?next=` → strength picker → diagnosis + pharmacies)
- [x] Phase 8 — RAG pipeline (3 CMS/Medicare docs, 62 chunks; `/api/chat` Q&A with citations; AskBox UI; 8 tests)
- [x] Phase 9 — Streaming chat with tool use (5 tools, history, Groq fallback verified; 5 tool tests; browser-tested 390/1280px)
- [x] Phase 10 — Tiers + Plus gating + waitlist (no payment processor by choice; `npm run plan` grants Plus)
- [x] Phase 11 — HIPAA hardening, free-tier part (PDF deletion, PII redaction, export/delete account, CSP + security
      headers, audit retention). **Run `20261011000000_hardening.sql`.** BAA-dependent items listed above are not done.
- [x] Phase 2 (rebuild, 2026-10-26) — Your plan (scan on device / manual / none), deductible-aware engine in `core/`,
      knowledge base + local vectors, encrypted plan storage. 88 tests. **Run `20261023000000_plans.sql`, add
      `PLAN_ENCRYPTION_KEY` to Vercel.** Not done (Phase 1 of the rebuild plan): check still in the URL, starter-pack
      quantity, drug autocomplete.
- [ ] Phase 12 — Beta launch

---

## Competitive context — useful for product decisions

| Competitor | Gap |
|------------|-----|
| GoodRx | Cash prices only, no insurance intelligence, no deductible awareness |
| RxSavings | B2B only (sold to McKesson for $875M), not consumer-facing |
| Scripta | B2B only via employer |
| Cost Plus | Generics only, no insurance layer |
| Capsule | Delivery focus, no price intelligence |

MedAgent is the only tool that combines insurance intelligence + consumer UX + AI agent. That is the white space.

---

*Last updated: 2026-09-25 — moved to all-free stack (Supabase Auth/Storage, no Prisma, no Python, OSM maps, current Gemini/Groq models)*
*If this file and the code disagree, this file is wrong — update this file to match the code and note the discrepancy.*

@AGENTS.md
