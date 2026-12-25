-- VereinsDart Pro 0.61 – Bermuda-Turnier für den Dartabend.
-- Ein Spiel hat Teilnehmer (je einem Board zugeteilt) und Aufnahmen (eine pro Spieler und Runde).
-- Lesen dürfen alle (wie der Turnierplan, für den TV ohne Anmeldung).
-- Schreiben nur über die Funktion dart_bermuda, nur angemeldete Mitglieder/Admins.
-- Der Server rechnet jede Aufnahme selbst nach (Regeln wie bermuda-core.js).

create table if not exists public.dart_bermuda_games (
  id          uuid primary key default gen_random_uuid(),
  title       text not null check (char_length(title) between 2 and 80),
  state       text not null default 'running' check (state in ('running', 'finished')),
  boards      integer not null check (boards between 1 and 8),
  players     jsonb not null,  -- [{key, name, board}] in Wurfreihenfolge je Board
  created_by  uuid default auth.uid() references auth.users(id) on delete set null,
  created_at  timestamptz not null default now(),
  finished_at timestamptz
);

create table if not exists public.dart_bermuda_visits (
  id          bigint generated always as identity primary key,
  game_id     uuid not null references public.dart_bermuda_games(id) on delete cascade,
  player      text not null,
  round       integer not null check (round between 1 and 13),
  hits        jsonb not null,   -- [[base, mult], …] genau 3
  gained      integer not null,
  halved      boolean not null,
  score_after integer not null,
  created_by  uuid references auth.users(id) on delete set null,
  created_at  timestamptz not null default now(),
  unique (game_id, player, round)
);
create index if not exists dart_bermuda_visits_game on public.dart_bermuda_visits (game_id, id);

alter table public.dart_bermuda_games enable row level security;
alter table public.dart_bermuda_visits enable row level security;
revoke all on public.dart_bermuda_games, public.dart_bermuda_visits from anon, authenticated;
grant select on public.dart_bermuda_games, public.dart_bermuda_visits to anon, authenticated;
drop policy if exists "bermuda games readable" on public.dart_bermuda_games;
create policy "bermuda games readable" on public.dart_bermuda_games for select to anon, authenticated using (true);
drop policy if exists "bermuda visits readable" on public.dart_bermuda_visits;
create policy "bermuda visits readable" on public.dart_bermuda_visits for select to anon, authenticated using (true);

-- Punkte eines Darts in Runde r (1..13). Ziele: 12,13,14,D,15,16,17,T,18,19,20,Bull,Bullseye.
create or replace function public.dart_bermuda_points(r integer, base integer, mult integer)
returns integer language sql immutable set search_path = pg_temp as $$
  select case
    when base = 0 then 0
    when r in (1,2,3)  then case when base = r + 11 then base * mult else 0 end
    when r = 4         then case when mult = 2 and base between 1 and 20 then base * 2 else 0 end
    when r in (5,6,7)  then case when base = r + 10 then base * mult else 0 end
    when r = 8         then case when mult = 3 then base * 3 else 0 end
    when r in (9,10,11) then case when base = r + 9 then base * mult else 0 end
    when r = 12        then case when base = 25 then 25 else 0 end
    when r = 13        then case when base = 25 and mult = 2 then 50 else 0 end
    else 0 end;
$$;

create or replace function public.dart_bermuda(action text, p jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  uid uuid := auth.uid();
  is_admin boolean;
  g public.dart_bermuda_games;
  pl jsonb; h jsonb;
  board integer; r integer; prev integer; gained integer := 0; valid boolean := false;
  b integer; m integer; new_id uuid; last_visit public.dart_bermuda_visits;
begin
  if uid is null or not (exists (select 1 from dartpro_members where user_id = uid)
                          or exists (select 1 from dartpro_admins where user_id = uid)) then
    return jsonb_build_object('error', 'Nur für angemeldete Mitglieder');
  end if;
  is_admin := exists (select 1 from dartpro_admins where user_id = uid);

  if action = 'create' then
    if jsonb_typeof(p->'players') <> 'array' or jsonb_array_length(p->'players') not between 1 and 40
       or (p->>'boards')::int not between 1 and 8 then
      return jsonb_build_object('error', '1 bis 40 Spieler und 1 bis 8 Boards');
    end if;
    for pl in select * from jsonb_array_elements(p->'players') loop
      if coalesce(pl->>'key','') !~ '^[A-Za-z0-9:_-]{1,64}$' or char_length(coalesce(pl->>'name','')) not between 1 and 80
         or (pl->>'board')::int not between 1 and (p->>'boards')::int then
        return jsonb_build_object('error', 'Ungültiger Spieler');
      end if;
    end loop;
    if (select count(distinct x->>'key') from jsonb_array_elements(p->'players') x) <> jsonb_array_length(p->'players') then
      return jsonb_build_object('error', 'Spieler doppelt');
    end if;
    insert into dart_bermuda_games (title, boards, players)
    values (left(coalesce(nullif(trim(p->>'title'), ''), 'Bermuda-Turnier'), 80), (p->>'boards')::int,
            (select jsonb_agg(jsonb_build_object('key', x->>'key', 'name', x->>'name', 'board', (x->>'board')::int) order by n) from jsonb_array_elements(p->'players') with ordinality t(x, n)))
    returning id into new_id;
    return jsonb_build_object('ok', true, 'id', new_id);
  end if;

  select * into g from dart_bermuda_games where id = (p->>'game')::uuid;
  if g.id is null then return jsonb_build_object('error', 'Spiel nicht gefunden'); end if;

  if action = 'visit' then
    if g.state <> 'running' then return jsonb_build_object('error', 'Spiel ist beendet'); end if;
    select x into pl from jsonb_array_elements(g.players) x where x->>'key' = p->>'player';
    if pl is null then return jsonb_build_object('error', 'Spieler gehört nicht zum Spiel'); end if;
    board := (pl->>'board')::int;
    r := (p->>'round')::int;
    -- Reihenfolge am Board: Runde für Runde, Spieler in ihrer Reihenfolge.
    if r is distinct from (
      select min(coalesce((select max(v.round) from dart_bermuda_visits v where v.game_id = g.id and v.player = x->>'key'), 0)) + 1
        from jsonb_array_elements(g.players) x where (x->>'board')::int = board) then
      return jsonb_build_object('error', 'Falsche Runde – Stand neu laden', 'conflict', true);
    end if;
    if exists (select 1 from dart_bermuda_visits v where v.game_id = g.id and v.player = p->>'player' and v.round = r) then
      return jsonb_build_object('error', 'Aufnahme schon erfasst', 'conflict', true);
    end if;
    if (select x->>'key' from jsonb_array_elements(g.players) with ordinality t(x, n)
         where (x->>'board')::int = board
           and coalesce((select max(v.round) from dart_bermuda_visits v where v.game_id = g.id and v.player = x->>'key'), 0) < r
         order by n limit 1) is distinct from p->>'player' then
      return jsonb_build_object('error', 'Ein anderer Spieler ist am Wurf', 'conflict', true);
    end if;
    if jsonb_typeof(p->'hits') <> 'array' or jsonb_array_length(p->'hits') <> 3 then
      return jsonb_build_object('error', 'Genau drei Darts');
    end if;
    for h in select * from jsonb_array_elements(p->'hits') loop
      b := (h->>0)::int; m := (h->>1)::int;
      if b is null or m is null or not ((b between 0 and 20) or b = 25) or m not between 1 and 3
         or (b = 25 and m = 3) or (b = 0 and m <> 1) then
        return jsonb_build_object('error', 'Ungültiger Dart');
      end if;
      if dart_bermuda_points(r, b, m) > 0 then valid := true; gained := gained + dart_bermuda_points(r, b, m); end if;
    end loop;
    prev := coalesce((select v.score_after from dart_bermuda_visits v where v.game_id = g.id and v.player = p->>'player' and v.round = r - 1), 0);
    insert into dart_bermuda_visits (game_id, player, round, hits, gained, halved, score_after, created_by)
    values (g.id, p->>'player', r, p->'hits', case when valid then gained else 0 end, not valid and prev > 0,
            case when valid then prev + gained else prev / 2 end, uid);
    return jsonb_build_object('ok', true, 'score', case when valid then prev + gained else prev / 2 end);
  end if;

  if action = 'undo' then
    -- Letzte Aufnahme an dem Board zurücknehmen.
    select v.* into last_visit from dart_bermuda_visits v
      where v.game_id = g.id and v.player in (select x->>'key' from jsonb_array_elements(g.players) x where (x->>'board')::int = (p->>'board')::int)
      order by v.id desc limit 1;
    if last_visit.id is null then return jsonb_build_object('error', 'Nichts zurückzunehmen'); end if;
    if g.state <> 'running' and not is_admin then return jsonb_build_object('error', 'Spiel ist beendet'); end if;
    delete from dart_bermuda_visits where id = last_visit.id;
    return jsonb_build_object('ok', true);
  end if;

  if action in ('finish', 'reopen', 'delete') then
    if not is_admin and g.created_by is distinct from uid then
      return jsonb_build_object('error', 'Nur Ersteller oder Admin');
    end if;
    if action = 'finish' then update dart_bermuda_games set state = 'finished', finished_at = now() where id = g.id;
    elsif action = 'reopen' then update dart_bermuda_games set state = 'running', finished_at = null where id = g.id;
    else delete from dart_bermuda_games where id = g.id; end if;
    return jsonb_build_object('ok', true);
  end if;

  return jsonb_build_object('error', 'Unbekannte Aktion');
end;
$$;
revoke all on function public.dart_bermuda(text, jsonb) from public, anon;
grant execute on function public.dart_bermuda(text, jsonb) to authenticated;
revoke all on function public.dart_bermuda_points(integer, integer, integer) from public, anon;

-- Live-Anzeige: Änderungen an Spielen und Aufnahmen an alle Geräte senden.
do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'dart_bermuda_games') then
    alter publication supabase_realtime add table public.dart_bermuda_games;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'dart_bermuda_visits') then
    alter publication supabase_realtime add table public.dart_bermuda_visits;
  end if;
end $$;
