-- Phase 10–11: tiers + HIPAA-style hardening. Run once in the Supabase SQL Editor after 20261004000000_init.sql.

-- 1. Keep audit history when an account is deleted (HIPAA expects audit logs to be retained),
--    instead of blocking the delete. The row stays; it just no longer points at a user.
alter table audit_log alter column user_id drop not null;
alter table audit_log drop constraint audit_log_user_id_fkey;
alter table audit_log add constraint audit_log_user_id_fkey foreign key (user_id) references auth.users on delete set null;

-- 2. EOB uploads are a Plus feature: enforce it in Storage too, not only in /api/eob.
--    The plan lives in app_metadata, which only the secret key can change, and is in the user's JWT.
--    Users can still read and delete their own files at any tier.
drop policy eobs_own_files on storage.objects;

create policy eobs_read_own on storage.objects for select to authenticated
  using (bucket_id = 'eobs' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy eobs_delete_own on storage.objects for delete to authenticated
  using (bucket_id = 'eobs' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy eobs_insert_plus on storage.objects for insert to authenticated
  with check (
    bucket_id = 'eobs'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select auth.jwt() -> 'app_metadata' ->> 'plan') = 'plus'
  );
