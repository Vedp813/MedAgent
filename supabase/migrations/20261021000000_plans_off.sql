-- Plans are switched off for now (lib/tiers.ts PLANS_ENABLED = false): every signed-in user may upload an EOB.
-- Replaces the Plus-only insert rule from 20261011000000_hardening.sql. Users still upload only into their own folder.
-- To bring Plus back, recreate eobs_insert_plus from the hardening migration.
drop policy if exists eobs_insert_plus on storage.objects;

create policy eobs_insert_own on storage.objects for insert to authenticated
  with check (bucket_id = 'eobs' and (storage.foldername(name))[1] = (select auth.uid())::text);
