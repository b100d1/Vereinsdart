-- VereinsDart Pro 0.69 – Arcade-Bestenliste und Wochen-Challenge.
-- Solo-Arcade-Spiele angemeldeter Mitglieder werden gespeichert (Startwert + alle Würfe),
-- damit jede App den Punktestand selbst nachrechnen kann. Lesen/Schreiben nur über dart_arcade().
-- Wochen-Challenge: jede Kalenderwoche (Mo–So, Berliner Zeit) ein Spiel mit festem Startwert
-- für alle, 5 Wertungsversuche pro Spieler, der beste zählt.

create table if not exists public.dart_arcade_scores (
  id        uuid primary key,
  player    bigint not null references public.players(id) on delete cascade,
  game      text not null check (game in ('meteor','race','safe','invasion','fireworks','dragon','fishing','bomb','tower')),
  seed      bigint not null check (seed between 0 and 4294967295),
  inputs    jsonb not null check (jsonb_typeof(inputs) = 'array' and octet_length(inputs::text) <= 4000),
  score     integer not null check (score between 0 and 100000),
  darts     integer not null check (darts between 1 and 300),
  week      text check (week ~ '^[0-9]{4}-W[0-9]{2}$'),
  played_at timestamptz not null default now()
);
create index if not exists dart_arcade_scores_game on public.dart_arcade_scores (game, score desc);
create index if not exists dart_arcade_scores_week on public.dart_arcade_scores (week) where week is not null;
create index if not exists dart_arcade_scores_player on public.dart_arcade_scores (player, played_at desc);

alter table public.dart_arcade_scores enable row level security;
revoke all on public.dart_arcade_scores from anon, authenticated;

-- Spiel und Startwert der Woche (für alle gleich, aus dem Wochennamen abgeleitet)
create or replace function public.dart_arcade_week(wk text)
returns jsonb language sql immutable set search_path = public, pg_temp
as $$
  select jsonb_build_object(
    'week', wk,
    'seed', ('x' || substr(md5('dartpro-arcade-' || wk), 1, 8))::bit(32)::bigint,
    'game', (array['meteor','safe','invasion','fireworks','fishing','bomb','tower','dragon','race'])
            [1 + (('x' || substr(md5('dartpro-game-' || wk), 1, 8))::bit(32)::bigint % 9)::int]);
$$;
revoke all on function public.dart_arcade_week(text) from public, anon, authenticated;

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
  g text; d integer; sc integer; sd bigint; inp jsonb; w text;
  attempts integer;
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
    w := null;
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
    return jsonb_build_object('ok', true, 'challenge', w is not null);
  end if;

  if action = 'board' then
    return jsonb_build_object(
      'me', me,
      'week', cur || jsonb_build_object('ends', ((date_trunc('week', local_now) + interval '7 days') at time zone 'Europe/Berlin')),
      'attempts', (select count(*) from dart_arcade_scores s where s.player = me and s.week = wk),
      -- Wochen-Challenge: bester Versuch je Spieler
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
      -- Sieger der Vorwoche
      'last', dart_arcade_week(prev) || jsonb_build_object('top', coalesce((select jsonb_agg(jsonb_build_array(b.name, b.score, b.darts) order by b.rk)
        from (select x.*, row_number() over (order by case when x.game = 'race' then x.darts else -x.score end,
                                                       case when x.game = 'race' then -x.score else x.darts end, x.played_at) rk
              from (select distinct on (s.player) s.player, pl.name, s.game, s.score, s.darts, s.played_at
                    from dart_arcade_scores s join players pl on pl.id = s.player
                    where s.week = prev
                    order by s.player, case when s.game = 'race' then s.darts else -s.score end,
                             case when s.game = 'race' then -s.score else s.darts end, s.played_at) x) b
        where b.rk <= 3), '[]'::jsonb)),
      -- Ewige Bestenliste je Spiel: bester Lauf je Spieler, Top 10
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
