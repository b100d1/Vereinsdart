-- VereinsDart Pro 0.64 – Statistik & Entwicklung.
-- Eingespielt am 19.12.2026 als Migration dart_stats_064.
-- Trainingsergebnisse je Einheit (nur der angemeldete Spieler selbst trägt ein) und eine
-- Sichtbarkeits-Einstellung. Lesen nur für Mitglieder/Admins über dart_stats('read').
-- Turnierergebnisse kommen weiter aus dart_club_results; Trainingsmengen vor dem Start
-- dieser Statistik aus dart_rewards.sessions.

create table if not exists public.dart_stats_training (
  id        uuid primary key,
  player    bigint not null references public.players(id) on delete cascade,
  mode      text not null check (mode in ('x01','clock','doubles','bobs','cricket','shanghai','high','bermuda','balloons')),
  darts     integer not null check (darts between 3 and 20000),
  value     numeric(8,2) not null,
  extra     jsonb not null default '{}'::jsonb check (octet_length(extra::text) <= 600),
  played_at timestamptz not null default now()
);
create index if not exists dart_stats_training_player_time on public.dart_stats_training (player, played_at desc);
create index if not exists dart_stats_training_time on public.dart_stats_training (played_at desc);

create table if not exists public.dart_stats_settings (
  player        bigint primary key references public.players(id) on delete cascade,
  hide_training boolean not null default false
);

alter table public.dart_stats_training enable row level security;
alter table public.dart_stats_settings enable row level security;
revoke all on public.dart_stats_training, public.dart_stats_settings from anon, authenticated;

create or replace function public.dart_stats(action text, p jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  uid uuid := auth.uid();
  me bigint;
  is_admin boolean;
  m text; d integer; v numeric;
begin
  select player_id into me from dartpro_members where user_id = uid;
  is_admin := exists (select 1 from dartpro_admins where user_id = uid);
  if uid is null or (me is null and not is_admin) then
    return jsonb_build_object('error', 'Nur für angemeldete Mitglieder');
  end if;

  if action = 'add' then
    if me is null then return jsonb_build_object('error', 'Kein Spielerprofil'); end if;
    m := p->>'mode'; d := (p->>'darts')::int; v := (p->>'value')::numeric;
    if (p->>'id') is null or m is null or d is null or v is null or d not between 3 and 20000 then
      return jsonb_build_object('error', 'Ungültige Einheit');
    end if;
    -- Plausible Wertebereiche je Modus
    if not (
         (m in ('x01','high') and v between 0 and 180)
      or (m = 'bermuda'  and v between 0 and 1821)
      or (m in ('clock','doubles') and v between 0 and 100)
      or (m = 'bobs'     and v between -2000 and 1600)
      or (m = 'cricket'  and v between 0 and 9)
      or (m = 'shanghai' and v between 0 and 300)
      or (m = 'balloons' and v between 0 and 90)) then
      return jsonb_build_object('error', 'Wert außerhalb des Bereichs');
    end if;
    if (select count(*) from dart_stats_training t where t.player = me and t.played_at > now() - interval '1 day') >= 200 then
      return jsonb_build_object('error', 'Tageslimit erreicht');
    end if;
    insert into dart_stats_training (id, player, mode, darts, value, extra)
    values ((p->>'id')::uuid, me, m, d, round(v, 2), coalesce(p->'extra', '{}'::jsonb))
    on conflict (id) do nothing;
    return jsonb_build_object('ok', true);
  end if;

  if action = 'privacy' then
    if me is null then return jsonb_build_object('error', 'Kein Spielerprofil'); end if;
    insert into dart_stats_settings (player, hide_training) values (me, coalesce((p->>'hide')::boolean, false))
    on conflict (player) do update set hide_training = excluded.hide_training;
    return jsonb_build_object('ok', true);
  end if;

  if action = 'read' then
    return jsonb_build_object(
      'me', me,
      'hide', coalesce((select s.hide_training from dart_stats_settings s where s.player = me), false),
      'since', (select min(t.played_at) from dart_stats_training t),
      -- Trainingseinheiten der letzten 400 Tage; ausgeblendet nur für andere, nie für einen selbst
      'training', coalesce((select jsonb_agg(jsonb_build_array(t.player, t.mode, t.darts, t.value, t.extra, t.played_at) order by t.played_at)
         from dart_stats_training t
         where t.played_at > now() - interval '400 days'
           and (t.player = me or not exists (select 1 from dart_stats_settings s where s.player = t.player and s.hide_training))), '[]'::jsonb),
      -- Trainingsmengen aus den Gutschriften (vor dem Start der Statistik)
      'volume', coalesce((select jsonb_agg(jsonb_build_array(r.player, r.darts, r.at) order by r.at)
         from dart_rewards.sessions r
         where r.at > now() - interval '400 days'
           and (r.player = me or not exists (select 1 from dart_stats_settings s where s.player = r.player and s.hide_training))), '[]'::jsonb));
  end if;

  return jsonb_build_object('error', 'Unbekannte Aktion');
end;
$$;
revoke all on function public.dart_stats(text, jsonb) from public, anon;
grant execute on function public.dart_stats(text, jsonb) to authenticated;
