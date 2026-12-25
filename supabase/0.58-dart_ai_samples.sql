-- VereinsDart Pro 0.58 – Trainingsbeispiele für die Vereins-KI (Spitzenerkennung).
-- Nur mit Einwilligung. Bilder liegen in einem privaten Bucket; jedes Mitglied sieht
-- und löscht nur seinen eigenen Ordner. Auswertung nur durch Admins (Dashboard/Service-Key).
-- Eingespielt am 30.11.2026 als Migration dart_ai_samples_058.

-- Einwilligung (eine Zeile pro Mitglied; Widerruf setzt withdrawn_at)
create table if not exists public.dart_ai_consent (
  user_id      uuid primary key references auth.users(id) on delete cascade,
  version      integer not null,
  consented_at timestamptz not null default now(),
  withdrawn_at timestamptz
);
alter table public.dart_ai_consent enable row level security;
revoke all on public.dart_ai_consent from anon, authenticated;

-- Beschriftung je Bildausschnitt
create table if not exists public.dart_tip_samples (
  id         bigint generated always as identity primary key,
  user_id    uuid not null references auth.users(id) on delete cascade,
  path       text not null unique,
  meta       jsonb not null,
  created_at timestamptz not null default now()
);
create index if not exists dart_tip_samples_user_day on public.dart_tip_samples (user_id, created_at);
alter table public.dart_tip_samples enable row level security;
revoke all on public.dart_tip_samples from anon, authenticated;

create or replace function public.dart_ai_has_consent(uid uuid)
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select exists (select 1 from public.dart_ai_consent c where c.user_id = uid and c.withdrawn_at is null);
$$;
revoke all on function public.dart_ai_has_consent(uuid) from public, anon;
grant execute on function public.dart_ai_has_consent(uuid) to authenticated;

-- Privater Bucket: nur JPEG, höchstens 100 KB pro Datei
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('dart-tip-samples', 'dart-tip-samples', false, 102400, array['image/jpeg'])
on conflict (id) do update set public = false, file_size_limit = 102400, allowed_mime_types = array['image/jpeg'];

drop policy if exists "dart tip samples: upload own with consent" on storage.objects;
create policy "dart tip samples: upload own with consent" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'dart-tip-samples'
              and (storage.foldername(name))[1] = auth.uid()::text
              and public.dart_ai_has_consent(auth.uid()));

drop policy if exists "dart tip samples: list own" on storage.objects;
create policy "dart tip samples: list own" on storage.objects
  for select to authenticated
  using (bucket_id = 'dart-tip-samples' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "dart tip samples: delete own" on storage.objects;
create policy "dart tip samples: delete own" on storage.objects
  for delete to authenticated
  using (bucket_id = 'dart-tip-samples' and (storage.foldername(name))[1] = auth.uid()::text);

-- status | consent | withdraw | add
create or replace function public.dart_ai_samples(
  action  text,
  version integer default null,
  path    text    default null,
  meta    jsonb   default null
) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then return jsonb_build_object('error', 'Nicht angemeldet'); end if;

  if action = 'status' then
    return jsonb_build_object(
      'consent', public.dart_ai_has_consent(uid),
      'samples', (select count(*) from public.dart_tip_samples s where s.user_id = uid),
      'total',   (select count(*) from public.dart_tip_samples));
  end if;

  if action = 'consent' then
    if version is null or version < 1 then return jsonb_build_object('error', 'Version fehlt'); end if;
    insert into public.dart_ai_consent as c (user_id, version, consented_at, withdrawn_at)
    values (uid, version, now(), null)
    on conflict (user_id) do update set version = excluded.version, consented_at = now(), withdrawn_at = null;
    return jsonb_build_object('ok', true);
  end if;

  if action = 'withdraw' then
    -- Die Bilder löscht die App vorher aus dem eigenen Ordner (Storage-API).
    update public.dart_ai_consent c set withdrawn_at = now() where c.user_id = uid;
    delete from public.dart_tip_samples s where s.user_id = uid;
    return jsonb_build_object('ok', true);
  end if;

  if action = 'add' then
    if not public.dart_ai_has_consent(uid) then return jsonb_build_object('error', 'Keine Einwilligung'); end if;
    if path is null or split_part(path, '/', 1) <> uid::text or path !~ '^[0-9a-f-]{36}/[0-9]+-[a-z0-9]{1,8}\.jpg$' then
      return jsonb_build_object('error', 'Ungültiger Pfad');
    end if;
    if not exists (select 1 from storage.objects o where o.bucket_id = 'dart-tip-samples' and o.name = path) then
      return jsonb_build_object('error', 'Bild fehlt');
    end if;
    if meta is null or meta->>'kind' not in ('tap', 'confirmed') or jsonb_typeof(meta->'tip') <> 'array'
       or octet_length(meta::text) > 2000 then
      return jsonb_build_object('error', 'Ungültige Beschriftung');
    end if;
    if (select count(*) from public.dart_tip_samples s
         where s.user_id = uid and s.created_at > now() - interval '1 day') >= 300 then
      return jsonb_build_object('error', 'Tageslimit erreicht');
    end if;
    insert into public.dart_tip_samples (user_id, path, meta) values (uid, path, meta);
    return jsonb_build_object('ok', true);
  end if;

  return jsonb_build_object('error', 'Unbekannte Aktion');
end;
$$;
revoke all on function public.dart_ai_samples(text, integer, text, jsonb) from public, anon;
grant execute on function public.dart_ai_samples(text, integer, text, jsonb) to authenticated;
