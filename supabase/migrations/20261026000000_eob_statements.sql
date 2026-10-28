-- EOB statements, stored separately from the insurance card (plans table): one row per statement, encrypted by the
-- app (AES-256-GCM, PLAN_ENCRYPTION_KEY). The database only sees ciphertext plus the statement date for sorting.
-- No document image or text is stored — only the structured numbers the user confirmed. Run once in the SQL Editor.

create table eob_statements (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null default auth.uid() references auth.users on delete cascade,
  statement_date date,
  ciphertext     text not null,
  created_at     timestamptz not null default now()
);

create index eob_statements_user on eob_statements (user_id, statement_date desc, created_at desc);

alter table eob_statements enable row level security;

create policy own_rows on eob_statements for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

grant select, insert, delete on eob_statements to authenticated;
