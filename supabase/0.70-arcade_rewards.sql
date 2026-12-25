-- VereinsDart Pro 0.70 – XP und Dart-Coins für die Arcade-Wochen-Challenge.
-- Der Kontostand wird wie bisher in dart_rewards.balance() aus Fakten berechnet (nichts wird doppelt gutgeschrieben):
--   • Teilnahme: erster gewerteter Challenge-Versuch einer Woche   +30 XP, +10 Coins
--   • Wochenfinale (nach Wochenende, Mo 0 Uhr Berliner Zeit):
--       Platz 1 +150 XP, +60 Coins · Platz 2 +100 XP, +40 Coins · Platz 3 +60 XP, +25 Coins
-- Benötigt 0.69-dart_arcade.sql.

-- Platzierungen in abgeschlossenen Challenge-Wochen (gleiche Reihenfolge wie die Bestenliste)
create or replace function dart_rewards.arcade_podium()
returns table(week text, player bigint, rk integer)
language sql stable set search_path to ''
as $$
  select x.week, x.player,
         row_number() over (partition by x.week order by case when x.game = 'race' then x.darts else -x.score end,
                                                         case when x.game = 'race' then -x.score else x.darts end, x.played_at)::integer
  from (select distinct on (s.week, s.player) s.week, s.player, s.game, s.score, s.darts, s.played_at
        from public.dart_arcade_scores s
        where s.week is not null and s.week < to_char(now() at time zone 'Europe/Berlin', 'IYYY-"W"IW')
        order by s.week, s.player, case when s.game = 'race' then s.darts else -s.score end,
                 case when s.game = 'race' then -s.score else s.darts end, s.played_at) x
$$;
revoke all on function dart_rewards.arcade_podium() from public, anon, authenticated;

create or replace function dart_rewards.balance(p bigint)
returns table(xp bigint, coins bigint)
language sql stable set search_path to ''
as $function$
 with t as (select * from dart_rewards.training_days where player=p),
 games as (select distinct match_id,(finished_at at time zone 'Europe/Berlin')::date as day from public.dart_club_results where player_id=p and finished_at>=(select at from dart_rewards.launch)),
 credits as (
 select sessions*25+15+case when improved then 20 else 0 end x,sessions*10+5+case when improved then 10 else 0 end c from t
 union all select 80,30 from t group by date_trunc('week',day::timestamp) having count(*)>=3
 union all select 40,15 from games
 union all select 0,15 from (select distinct day from games) g join dart_rewards.mission_days m using(day) where m.n>=20
 union all select q.xp, q.coins from (select distinct (s.at at time zone 'Europe/Berlin')::date d from dart_rewards.sessions s where s.player=p) sd
   join lateral dart_rewards.quest_dailies(sd.d) q on true
   where sd.d >= (select day from dart_rewards.quest_launch) and dart_rewards.quest_done(p, sd.d, q.kind, q.target)
 union all select q.xp, q.coins from (select distinct (r.finished_at at time zone 'Europe/Berlin')::date d from public.dart_club_results r where r.player_id=p) td
   join lateral dart_rewards.quest_thursday(td.d) q on true
   where extract(isodow from td.d)=4 and td.d >= (select day from dart_rewards.quest_launch)
     and dart_rewards.thursday_progress(p, td.d, q.metric) >= q.target
     and (q.metric <> 'teamgames' or dart_rewards.thursday_progress(p, td.d, 'games') >= 1)
 -- 0.70 Arcade-Wochen-Challenge: Teilnahme und Podium
 union all select 30,10 from (select distinct a.week from public.dart_arcade_scores a where a.player=p and a.week is not null) aw
 union all select case ap.rk when 1 then 150 when 2 then 100 else 60 end, case ap.rk when 1 then 60 when 2 then 40 else 25 end
   from dart_rewards.arcade_podium() ap where ap.player=p and ap.rk<=3
 union all select 0,-cost from dart_rewards.items where player=p)
 select coalesce(sum(x),0),coalesce(sum(c),0) from credits
$function$;

-- dart_arcade: meldet die Teilnahme-Belohnung und zeigt Preise und Sieger-IDs
create or replace function public.dart_arcade(action text, p jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  uid uuid := auth.uid();
  me bigint;
  is_admin boolean;
  local_now timestamp := now() at time zone 'Europe/Berlin';
  wk text := to_char(local_now, 'IYYY-"W"IW');
  prev text := to_char(local_now - interval '7 days', 'IYYY-"W"IW');
  cur jsonb := dart_arcade_week(wk);
  prizes jsonb := '{"join":[30,10],"podium":[[150,60],[100,40],[60,25]]}'::jsonb;
  g text; d integer; sc integer; sd bigint; inp jsonb; w text;
  attempts integer; inserted integer;
begin
  select player_id into me from dartpro_members where user_id = uid;
  is_admin := exists (select 1 from dartpro_admins where user_id = uid);
  if uid is null or (me is null and not is_admin) then
    return jsonb_build_object('error', 'Nur für angemeldete Mitglieder');
  end if;

  if action = 'add' then
    if me is null then return jsonb_build_object('error', 'Kein Spielerprofil'); end if;
    g := p->>'game'; sc := (p->>'score')::int; sd := (p->>'seed')::bigint; inp := p->'inputs';
    if (p->>'id') is null or g is null or sc is null or sd is null or inp is null or jsonb_typeof(inp) <> 'array' then
      return jsonb_build_object('error', 'Ungültiges Spiel');
    end if;
    d := jsonb_array_length(inp);
    if d < 1 or d > 300 or octet_length(inp::text) > 4000 or sc < 0 or sc > 100000 then
      return jsonb_build_object('error', 'Ungültiges Spiel');
    end if;
    if (select count(*) from dart_arcade_scores s where s.player = me and s.played_at > now() - interval '1 day') >= 300 then
      return jsonb_build_object('error', 'Tageslimit erreicht');
    end if;
    w := null; attempts := 0;
    if coalesce((p->>'challenge')::boolean, false) then
      if g <> cur->>'game' or sd <> (cur->>'seed')::bigint then
        return jsonb_build_object('error', 'Die Wochen-Challenge hat gewechselt');
      end if;
      select count(*) into attempts from dart_arcade_scores s where s.player = me and s.week = wk;
      if attempts >= 5 then return jsonb_build_object('error', 'Alle 5 Versuche dieser Woche sind verbraucht'); end if;
      w := wk;
    end if;
    insert into dart_arcade_scores (id, player, game, seed, inputs, score, darts, week)
    values ((p->>'id')::uuid, me, g, sd, inp, sc, d, w)
    on conflict (id) do nothing;
    get diagnostics inserted = row_count;
    return jsonb_build_object('ok', true, 'challenge', w is not null,
      'reward', case when w is not null and attempts = 0 and inserted = 1 then prizes->'join' end);
  end if;

  if action = 'board' then
    return jsonb_build_object(
      'me', me,
      'prizes', prizes,
      'week', cur || jsonb_build_object('ends', ((date_trunc('week', local_now) + interval '7 days') at time zone 'Europe/Berlin')),
      'attempts', (select count(*) from dart_arcade_scores s where s.player = me and s.week = wk),
      'challenge', coalesce((select jsonb_agg(jsonb_build_array(b.player, b.name, b.score, b.darts, b.inputs, b.tries) order by b.rk)
        from (select x.*, row_number() over (order by case when x.game = 'race' then x.darts else -x.score end,
                                                       case when x.game = 'race' then -x.score else x.darts end, x.played_at) rk
              from (select distinct on (s.player) s.player, pl.name, s.game, s.score, s.darts, s.inputs, s.played_at,
                           count(*) over (partition by s.player) tries
                    from dart_arcade_scores s join players pl on pl.id = s.player
                    where s.week = wk
                    order by s.player, case when s.game = 'race' then s.darts else -s.score end,
                             case when s.game = 'race' then -s.score else s.darts end, s.played_at) x) b
        where b.rk <= 30), '[]'::jsonb),
      'last', dart_arcade_week(prev) || jsonb_build_object('top', coalesce((select jsonb_agg(jsonb_build_array(b.name, b.score, b.darts, b.player) order by b.rk)
        from (select x.*, row_number() over (order by case when x.game = 'race' then x.darts else -x.score end,
                                                       case when x.game = 'race' then -x.score else x.darts end, x.played_at) rk
              from (select distinct on (s.player) s.player, pl.name, s.game, s.score, s.darts, s.played_at
                    from dart_arcade_scores s join players pl on pl.id = s.player
                    where s.week = prev
                    order by s.player, case when s.game = 'race' then s.darts else -s.score end,
                             case when s.game = 'race' then -s.score else s.darts end, s.played_at) x) b
        where b.rk <= 3), '[]'::jsonb)),
      'games', coalesce((select jsonb_object_agg(t.game, t.rows) from (
        select b.game, jsonb_agg(jsonb_build_array(b.player, b.name, b.score, b.darts, b.seed, b.inputs) order by b.rk) rows
        from (select x.*, row_number() over (partition by x.game order by case when x.game = 'race' then x.darts else -x.score end,
                                                       case when x.game = 'race' then -x.score else x.darts end, x.played_at) rk
              from (select distinct on (s.game, s.player) s.game, s.player, pl.name, s.score, s.darts, s.seed, s.inputs, s.played_at
                    from dart_arcade_scores s join players pl on pl.id = s.player
                    order by s.game, s.player, case when s.game = 'race' then s.darts else -s.score end,
                             case when s.game = 'race' then -s.score else s.darts end, s.played_at) x) b
        where b.rk <= 10 group by b.game) t), '{}'::jsonb));
  end if;

  return jsonb_build_object('error', 'Unbekannte Aktion');
end;
$$;
revoke all on function public.dart_arcade(text, jsonb) from public, anon;
grant execute on function public.dart_arcade(text, jsonb) to authenticated;
