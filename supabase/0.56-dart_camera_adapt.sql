-- VereinsDart Pro 0.56 – gemeinsamer Startwert für die Kamera-Feinjustierung.
-- Jedes Gerät meldet nur drei Zahlen (Spitzenversatz entlang/quer, Anzahl Korrekturen),
-- keine Bilder. Der Server bildet den Median über alle Mitglieder.
-- Ohne diese Migration lernt jedes Gerät weiter für sich allein.
-- Eingespielt am 30.11.2026 als Migration dart_camera_adapt_056.

create table if not exists public.dart_camera_adapt (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  along      real    not null check (along between -30 and 30),
  perp       real    not null check (perp  between -12 and 12),
  samples    integer not null check (samples between 3 and 40),
  updated_at timestamptz not null default now()
);

alter table public.dart_camera_adapt enable row level security;
-- Keine Policies: direkter Zugriff ist gesperrt, nur die Funktion unten liest und schreibt.
revoke all on public.dart_camera_adapt from anon, authenticated;

create or replace function public.dart_camera_adapt(
  action  text,
  along   real    default null,
  perp    real    default null,
  samples integer default null
) returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  uid uuid := auth.uid();
  result jsonb;
begin
  if uid is null then
    return jsonb_build_object('error', 'Nicht angemeldet');
  end if;

  if action = 'push' then
    if along is null or perp is null or samples is null
       or along not between -30 and 30 or perp not between -12 and 12
       or samples not between 3 and 40 then
      return jsonb_build_object('error', 'Ungültige Werte');
    end if;
    insert into public.dart_camera_adapt as t (user_id, along, perp, samples, updated_at)
    values (uid, along, perp, samples, now())
    on conflict (user_id) do update
      set along = excluded.along, perp = excluded.perp,
          samples = excluded.samples, updated_at = now()
      -- höchstens eine Änderung pro Minute und Mitglied
      where t.updated_at < now() - interval '1 minute';
    return jsonb_build_object('ok', true);
  end if;

  if action = 'get' then
    select jsonb_build_object(
      'along', coalesce(percentile_cont(0.5) within group (order by t.along), 0),
      'perp',  coalesce(percentile_cont(0.5) within group (order by t.perp), 0),
      'users', count(*)::int)
      into result
      from public.dart_camera_adapt t
     where t.updated_at > now() - interval '180 days';
    return result;
  end if;

  return jsonb_build_object('error', 'Unbekannte Aktion');
end;
$$;

revoke all on function public.dart_camera_adapt(text, real, real, integer) from public, anon;
grant execute on function public.dart_camera_adapt(text, real, real, integer) to authenticated;
