-- 0.67 TV-Caller: öffentlicher Speicher für das Sprachpaket (nur MP3 und das Inhaltsverzeichnis).
-- Lesen: jeder (öffentlicher Bucket, nur Ansagen, keine persönlichen Daten außer gesprochenen Spielernamen).
-- Schreiben/Ändern/Löschen: nur Admins aus dartpro_admins.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('dart-caller', 'dart-caller', true, 2097152, array['audio/mpeg','application/json'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "dart caller: admin read" on storage.objects;
drop policy if exists "dart caller: admin insert" on storage.objects;
drop policy if exists "dart caller: admin update" on storage.objects;
drop policy if exists "dart caller: admin delete" on storage.objects;

create policy "dart caller: admin read" on storage.objects for select to authenticated
  using (bucket_id = 'dart-caller' and exists (select 1 from public.dartpro_admins a where a.user_id = (select auth.uid())));
create policy "dart caller: admin insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'dart-caller' and exists (select 1 from public.dartpro_admins a where a.user_id = (select auth.uid())));
create policy "dart caller: admin update" on storage.objects for update to authenticated
  using (bucket_id = 'dart-caller' and exists (select 1 from public.dartpro_admins a where a.user_id = (select auth.uid())))
  with check (bucket_id = 'dart-caller' and exists (select 1 from public.dartpro_admins a where a.user_id = (select auth.uid())));
create policy "dart caller: admin delete" on storage.objects for delete to authenticated
  using (bucket_id = 'dart-caller' and exists (select 1 from public.dartpro_admins a where a.user_id = (select auth.uid())));
