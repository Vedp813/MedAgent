-- MedAgent initial schema. Mirrors the "Database schema" section of CLAUDE.md.

create extension if not exists vector with schema extensions;

-- ── User-owned tables ──────────────────────────────────────────────

create table drug_searches (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null default auth.uid() references auth.users on delete cascade,
  drugs            jsonb not null,        -- [{name, dosage, rxcui}]
  insurance_plan   text not null,
  member_id        text,
  deductible_met   numeric,
  deductible_total numeric,
  formulary_tier   text,
  results          jsonb,
  total_saved      numeric,
  created_at       timestamptz not null default now()
);

create table eob_documents (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null default auth.uid() references auth.users on delete cascade,
  storage_path     text not null,         -- path in the 'eobs' bucket; never the file or raw text
  extracted_data   jsonb,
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
  action      text not null,
  resource_id uuid,
  ip_address  text,
  created_at  timestamptz not null default now()
);

alter table drug_searches enable row level security;
alter table eob_documents enable row level security;
alter table chat_sessions enable row level security;
alter table chat_messages enable row level security;
alter table audit_log     enable row level security;

create policy own_rows on drug_searches for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy own_rows on eob_documents for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy own_rows on chat_sessions for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy own_rows on chat_messages for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Append-only: no update / delete policy.
create policy own_select on audit_log for select to authenticated using (user_id = (select auth.uid()));
create policy own_insert on audit_log for insert to authenticated with check (user_id = (select auth.uid()));

grant select, insert, update, delete on drug_searches, eob_documents, chat_sessions, chat_messages to authenticated;
grant select, insert on audit_log to authenticated;

-- ── Server-only tables (RLS on, no policies → secret key only) ─────

create table api_cache (
  key        text primary key,              -- e.g. 'nadac:atorvastatin', 'rxnorm:lipitor'
  data       jsonb not null,
  expires_at timestamptz not null
);

create table insurance_knowledge (
  id        bigserial primary key,
  content   text not null,
  metadata  jsonb,
  embedding extensions.vector(768)          -- gemini-embedding-001, outputDimensionality 768
);
create index on insurance_knowledge using hnsw (embedding extensions.vector_cosine_ops);

alter table api_cache           enable row level security;
alter table insurance_knowledge enable row level security;

grant all on api_cache, insurance_knowledge to service_role;
grant usage on sequence insurance_knowledge_id_seq to service_role;

create function match_knowledge(query_embedding extensions.vector(768), match_count int default 5)
returns table (id bigint, content text, metadata jsonb, similarity float)
language sql stable
set search_path = public, extensions
as $$
  select id, content, metadata, 1 - (embedding <=> query_embedding)
  from insurance_knowledge
  order by embedding <=> query_embedding
  limit match_count;
$$;
revoke execute on function match_knowledge from public, anon, authenticated;
grant execute on function match_knowledge to service_role;

-- ── EOB storage: private bucket, users only touch {their user id}/... ─

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('eobs', 'eobs', false, 10485760, array['application/pdf']);

create policy eobs_own_files on storage.objects for all to authenticated
  using (bucket_id = 'eobs' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'eobs' and (storage.foldername(name))[1] = (select auth.uid())::text);
