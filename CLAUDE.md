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
| Primary LLM | Gemini API, model `gemini-flash-latest` via `@google/genai` | Rate-limited free tier |
| Fallback LLM | Groq API, model `openai/gpt-oss-20b` via `groq-sdk` | ~30 RPM, 1,000 req/day |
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
| Pharmacy locations | OpenStreetMap Overpass API (`amenity=pharmacy` + `healthcare=pharmacy`) | Free, no key |
| ZIP → location | OpenStreetMap Nominatim (`postalcode=`, 1 req/s policy, cached 30 days) | Free, no key |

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
│   ├── page.tsx                  # Home / search page (public)
│   ├── login/                    # Login + signup form, server actions
│   ├── auth/callback/route.ts    # Email confirmation landing
│   ├── dashboard/page.tsx        # Protected
│   ├── results/page.tsx          # Protected — results page
│   └── api/
│       ├── chat/route.ts         # Streaming chat endpoint
│       ├── eob/route.ts          # EOB parse endpoint (upload goes straight to Storage)
│       ├── drugs/route.ts        # Drug lookup
│       └── pharmacies/route.ts   # Pharmacy search
├── components/
│   ├── search/                   # Home page search bar components
│   ├── map/                      # Map and pharmacy pin components
│   ├── chat/                     # Chat panel components
│   ├── pharmacy/                 # Pharmacy card and modal components
│   └── ui/                       # Shared UI components
├── lib/
│   ├── services/
│   │   ├── DrugPricingService.ts # Abstraction over all pricing APIs
│   │   ├── DiagnosisEngine.ts    # 8-reason diagnosis logic
│   │   ├── EOBParser.ts          # EOB extraction pipeline
│   │   └── PharmacyService.ts    # Pharmacy search and ranking
│   ├── supabase/
│   │   ├── server.ts             # Server client (user session, RLS applies)
│   │   ├── client.ts             # Browser client (direct-to-Storage uploads)
│   │   └── admin.ts              # Secret-key client + cached() — server-only tables only
│   └── ai/
│       ├── gemini.ts             # Gemini client
│       ├── groq.ts               # Groq client
│       └── rag.ts                # RAG retrieval
├── scripts/
│   └── ingest.ts                 # RAG document ingestion (run manually)
├── documents/                    # Source documents for RAG
│   ├── cms/                      # CMS glossary, SBC template
│   ├── fda/                      # OpenFDA drug labels
│   └── insurance/                # Insurer SBC PDFs
├── supabase/
│   └── migrations/               # SQL schema + RLS policies
├── types/
│   └── index.ts                  # All shared TypeScript types
└── proxy.ts                      # Next 16 name for middleware: refreshes session, guards /dashboard + /results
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
  action      text not null,              -- 'EOB_READ', 'EOB_WRITE', 'DRUG_SEARCH' etc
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
- `audit_log` is append-only: select + insert policies only, no update or delete
- `api_cache`, `insurance_knowledge`: no policies (service-role only)
- Storage bucket `eobs` is private. Policy: users can read/write only objects under their own folder,
  `(storage.foldername(name))[1] = auth.uid()::text`. Upload path: `{user_id}/{uuid}.pdf`

The secret key bypasses RLS. Use it only in server code for `api_cache`, `insurance_knowledge`
and `scripts/ingest.ts` — never for user data, never in the browser.

---

## The diagnosis engine — the most important piece of logic

File: `lib/services/DiagnosisEngine.ts`

This is pure TypeScript business logic. No AI, no API calls. Just rules.

API: `diagnose(input): Diagnosis` and `expectedPrice(input): number | null`.

```typescript
DiagnosisInput = {
  eob: { deductibleTotal, deductibleMet, oopMax, oopMet, formularyTier, planName }   // all nullable (from EOB)
  drug: { name, rxcui, cashPrice, isBrand, genericCashPrice: number | null, isSpecialty }  // from DrugPricingService
  pharmacy: { name, inNetwork: boolean | null }    // null = unknown
  copay: number | null                              // flat copay on the insurance card (user enters)
  quotedPrice: number                               // what the pharmacy asked for
  copayAssistance?: { used, deductibleMetBefore }   // for the accumulator rule
}
Diagnosis = { reasons, findings: { reason, certainty: 'confirmed'|'possible', detail, action }[],
              expectedPrice: number | null, actualPrice, overcharge: number | null, diagnosis: string, actionItems: string[] }
```

`DiagnosisReason` is a const object (same names/values as an enum), always reported in this order:

| # | Reason | Rule | Certainty |
|---|--------|------|-----------|
| 1 | DEDUCTIBLE_NOT_MET | deductibleMet < deductibleTotal | confirmed |
| 2 | WRONG_NETWORK | pharmacy.inNetwork === false | confirmed |
| 3 | DAW_CODE | brand with a cheaper generic, and quote is closer to the brand price | possible |
| 4 | PRIOR_AUTH | quote ≥ 90% of cash price, deductible not the cause, in network, above expected → claim likely rejected | possible |
| 5 | STEP_THERAPY | same as 4, and the drug is brand or specialty | possible |
| 6 | NO_COUPON | quote > cash price (+ tolerance) → paying cash is cheaper | confirmed |
| 7 | SPECIALTY_RX | drug.isSpecialty | confirmed |
| 8 | ACCUMULATOR_ADJUSTER | copay assistance used, but deductibleMet didn't increase since the earlier EOB | possible |

Expected price (what the patient should pay if the plan works correctly):
- Deductible not met: full price if it fits in the remaining deductible, else remaining deductible + copay
  (the spec's `Math.min(cashPrice, remaining)`, plus the copay on the part above the deductible).
- Deductible met: `min(copay, price)`. Unknown copay and deductible → `null` (UI asks for them).
- Always capped by what's left of the out-of-pocket max (so $0 once it's reached).
- "Above" means more than `max($1, 5%)` over, so rounding never triggers a finding.

Tests: `DiagnosisEngine.test.ts` — 26 tests (each reason alone, expected price, combinations, determinism).
Mutation-checked: breaking any rule fails at least one test.

**Never use AI for the diagnosis logic. It must be deterministic and testable.**

---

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
1. `scripts/ingest.ts` — read files in `documents/`, extract text with `unpdf`, split into ~500-token
   chunks (~2,000 chars) with ~50-token (~200 char) overlap, embed with `gemini-embedding-001`
   (`taskType: RETRIEVAL_DOCUMENT`, 768 dims), insert into `insurance_knowledge`.
2. `lib/ai/rag.ts` — embed the question (`taskType: RETRIEVAL_QUERY`), call a `match_knowledge`
   Postgres function via `supabase.rpc`, return the top 5 chunks.

**Source documents for RAG corpus:**
1. CMS uniform glossary — https://www.cms.gov/files/document/uniform-glossary-final.pdf
2. CMS Summary of Benefits and Coverage template
3. OpenFDA drug label API (free)
4. Insurer SBC PDFs — Aetna, BlueCross, UHC, Cigna, Humana (publicly available)
5. Healthcare.gov plan data JSON (free, public)

---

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
- overpass-api.de sometimes returns 504 when busy: 3 attempts, 12s timeout each, 1.5s/3s backoff. Public mirrors
  (kumi.systems, private.coffee) were tested and took minutes or failed — don't add them back. On total failure
  the API returns 502 and the UI says "try again shortly".
- Network status (in/out of the user's plan) is NOT known from OSM → `inNetwork: null` for DiagnosisEngine
  until insurer data or GoodRx is available. Ranking is distance only (no per-pharmacy prices yet).
- OSM data can be stale (e.g. Rite Aid locations still listed after the 2025 closures). Don't hardcode fixes.
- UI: `components/pharmacy/PharmacyFinder.tsx` ("Use my location" or ZIP → map + list, Directions = Google Maps
  link, Call = `tel:`), `components/map/PharmacyMap.tsx` (Leaflet, client-only via `next/dynamic` `ssr:false`,
  CircleMarkers so no marker image assets). Geolocation needs HTTPS on real phones (localhost is exempt).
- Tier 1 says "pharmacy map (3 nearby)" — not gated yet; all results within the radius are shown.

---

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

`audit_log.user_id` has no ON DELETE CASCADE, so deleting a user requires deleting their audit rows first
(secret key) — decide retention policy before Phase 11.

---

## AI clients — Gemini primary, Groq fallback

**Gemini (primary):**
```typescript
// lib/ai/gemini.ts
import { GoogleGenAI } from '@google/genai'
export const genai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY })
// chat:  genai.models.generateContent({ model: 'gemini-flash-latest', contents })
// embed: genai.models.embedContent({ model: 'gemini-embedding-001', contents,
//          config: { outputDimensionality: 768, taskType: 'RETRIEVAL_QUERY' } })
```

`@google/generative-ai` is the old deprecated SDK — do not use it.

**Groq (fallback):**
```typescript
// lib/ai/groq.ts
import Groq from 'groq-sdk'
export const groq = new Groq({ apiKey: process.env.GROQ_API_KEY })
// model: 'openai/gpt-oss-20b'
```

**When to use which:**
- Chat responses: Gemini primary, Groq fallback on 429 / rate limit
- RAG synthesis: Gemini primary, Groq fallback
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

# Drug pricing
GOODRX_API_KEY=                 # optional until approved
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
| `/dashboard` | User dashboard — search history, saved EOBs, total savings |
| `/login` | Supabase Auth form (log in + sign up) |
| `/auth/callback` | Email confirmation landing |
| `/api/chat` | Streaming chat endpoint (POST) |
| `/api/eob` | EOB parse endpoint (POST) |
| `/api/drugs` | Drug lookup and price check (GET) |
| `/api/pharmacies` | Nearby pharmacy search (GET) |

Every API route calls `supabase.auth.getUser()` first and returns 401 if there is no user.

---

## UI design language — match this exactly

- Light gray page background (`#F9FAFB`)
- White card backgrounds with 0.5px gray borders
- Teal primary accent (`#1D9E75`)
- Border radius: 8px controls, 12px cards, 20px pills
- Font: Inter or DM Sans, weights 400 and 500 only — never 600 or 700
- Success: `#D1FAE5` background, `#065F46` text
- Warning: `#FFFBEB` background, `#FDE68A` border, `#92400E` text
- Danger: `#FEE2E2` background, `#991B1B` text
- No dark backgrounds, no gradients, no heavy shadows
- Mobile-first (the app is also installed on phones as a PWA): design at 375px wide first, `sm:` for wider;
  inputs `text-base` (≥16px, or iOS zooms in); buttons/inputs at least `h-11` (44px tap target);
  stack controls vertically on mobile; no horizontal scrolling

Results page layout: three columns — pharmacy ranking list (280px) | map (fills remaining) | chat panel (340px)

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
- [x] Phase 4 — Diagnosis engine + unit tests (26 tests; not wired to UI yet — Phase 7 results page uses it)
- [x] Phase 5 — Pharmacy map (Leaflet + OSM + Overpass; 5 tests; verified in headless Chrome at 390px and 1280px)
- [ ] Phase 6 — Home page UI
- [ ] Phase 7 — Results page UI (3-column layout)
- [ ] Phase 8 — RAG pipeline (pgvector + Gemini embeddings)
- [ ] Phase 9 — Streaming chat with tool use
- [ ] Phase 10 — Billing
- [ ] Phase 11 — HIPAA compliance hardening (requires leaving free tiers: BAA-covered storage, DB and LLM)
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
