-- Phase 2: the user's insurance plan. One row per user, encrypted by the app (AES-256-GCM, key PLAN_ENCRYPTION_KEY);
-- the database only ever sees ciphertext. Run once in the Supabase SQL Editor.

create table plans (
  user_id    uuid primary key default auth.uid() references auth.users on delete cascade,
  ciphertext text not null,
  updated_at timestamptz not null default now()
);

alter table plans enable row level security;

create policy own_row on plans for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

grant select, insert, update, delete on plans to authenticated;
