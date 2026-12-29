-- 0.77: Trainings-Serie (mit Push "Serie in Gefahr") und Rekord-Jagd-Push für Vereinsrekorde.
-- Serie: Tage mit Darts in der App (Training, Turnier-Aufnahmen, Arcade). Bis zu 3 Ruhetage hintereinander
-- unterbrechen die Serie nicht; am 3. Ruhetag kommt die Push-Meldung, ab dem 4. ist die Serie weg.

create or replace function public.dartpro_streak_calc(pid bigint)
returns jsonb language plpgsql stable security definer
set search_path to 'public', 'dartpro_pin'
as $f$
declare d date; prev date; chain int := 0; best int := 0; today date := (now() at time zone 'Europe/Berlin')::date;
        rest int; alive boolean; total int := 0;
begin
  for d in
    select x.day from (
      select (t.played_at at time zone 'Europe/Berlin')::date as day from public.dart_stats_training t where t.player = pid
      union select (v.created_at at time zone 'Europe/Berlin')::date from dartpro_pin.growth_visits v where v.player_id = pid
      union select (a.played_at at time zone 'Europe/Berlin')::date from public.dart_arcade_scores a where a.player = pid
    ) x where x.day <= today order by x.day
  loop
    if prev is null or d - prev > 4 then chain := 1; else chain := chain + 1; end if;
    best := greatest(best, chain); prev := d; total := total + 1;
  end loop;
  rest := case when prev is null then null else today - prev end;
  alive := prev is not null and rest <= 3;
  return jsonb_build_object('days', case when alive then chain else 0 end, 'best', best, 'last', prev,
    'rest', rest, 'left', case when alive then 3 - rest else 0 end, 'today', rest = 0, 'total', total);
end $f$;
revoke all on function public.dartpro_streak_calc(bigint) from public, anon, authenticated;

-- Für die App (nur angemeldete Mitglieder): eigene Serie + die längsten laufenden Serien im Verein
create or replace function public.dartpro_streak()
returns jsonb language plpgsql stable security definer
set search_path to 'public'
as $f$
declare uid uuid := auth.uid(); me bigint; res jsonb;
begin
  if uid is null or coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then raise exception 'Bitte anmelden'; end if;
  select m.player_id into me from public.dartpro_members m where m.user_id = uid;
  if me is null then raise exception 'Nur für Mitglieder'; end if;
  select jsonb_build_object('me', public.dartpro_streak_calc(me), 'top', coalesce((
    select jsonb_agg(x order by (x->>'days')::int desc, x->>'name') from (
      select jsonb_build_object('name', p.name, 'days', (public.dartpro_streak_calc(m.player_id)->>'days')::int) x
      from public.dartpro_members m join public.players p on p.id = m.player_id
      where m.player_id is not null and p.name !~* '^test\M'
    ) s where (x->>'days')::int >= 2 limit 5), '[]'::jsonb)) into res;
  return res;
end $f$;
revoke all on function public.dartpro_streak() from public, anon;
grant execute on function public.dartpro_streak() to authenticated;

-- Für die Push-Funktion: wer heute seinen letzten Ruhetag hat (Serie ab 3 Tagen)
create or replace function public.dartpro_push_streak()
returns table(user_id uuid, player_id bigint, days int) language sql stable security definer
set search_path to 'public'
as $f$
  select m.user_id, m.player_id, (c->>'days')::int
  from public.dartpro_members m
  cross join lateral (select public.dartpro_streak_calc(m.player_id) c) s
  where m.player_id is not null and (c->>'days')::int >= 3 and (c->>'rest')::int = 3
$f$;
revoke all on function public.dartpro_push_streak() from public, anon, authenticated;
grant execute on function public.dartpro_push_streak() to service_role;

-- Rekord-Jagd: neue Höchstaufnahme / neues Höchstfinish. Die Aufnahmen stehen in public.dart_club_audit
-- (die Ansicht dartpro_pin.growth_visits liest daraus); der Trigger rechnet Spieler und Punkte genauso aus.
create or replace function public.dartpro_push_record_visit()
returns trigger language plpgsql security definer
set search_path to 'public', 'dartpro_pin', 'extensions', 'vault'
as $f$
declare s text; holder bigint; c text; v int; pl bigint; sc int; side text; prevmax int;
begin
  if new.kind <> 'score' or coalesce(new.reverted, false) then return new; end if;
  if coalesce((new.after_state->>'p1Darts')::bigint + (new.after_state->>'p2Darts')::bigint, 0)
     <= coalesce((new.before_state->>'p1Darts')::bigint + (new.before_state->>'p2Darts')::bigint, 0) then return new; end if;
  side := case when new.before_state->>'turn' = '1' then 'p1' else 'p2' end;
  pl := (new.before_state->>(side||'_id'))::bigint;
  sc := ((new.after_state->>(side||'TotalScore'))::bigint - (new.before_state->>(side||'TotalScore'))::bigint)::int;
  if pl is null then return new; end if;
  foreach c in array array['visit','checkout'] loop
    v := case when c = 'visit' then sc else coalesce(new.checkout, 0) end;
    if v is null or v < (case when c = 'visit' then 100 else 60 end) then continue; end if;
    -- nur echter neuer Rekord: mehr als jede bisherige Aufnahme im Verein, bisheriger Rekordhalter ist jemand anderes
    select x.player_id, (case when c = 'visit' then x.score::int else coalesce(x.checkout, 0) end) into holder, prevmax
      from dartpro_pin.growth_visits x
      where not (x.match_id = new.match_id and x.created_at = new.created_at and x.player_id = pl)
      order by (case when c = 'visit' then x.score::int else coalesce(x.checkout, 0) end) desc, x.created_at limit 1;
    if holder is null or holder = pl or prevmax >= v then continue; end if;
    select decrypted_secret into s from vault.decrypted_secrets where name = 'dartpro_push_secret';
    if s is null then return new; end if;
    perform net.http_post(
      url := 'https://lhqvvajuzzbtepfzwsqm.supabase.co/functions/v1/dartpro-push',
      headers := jsonb_build_object('Content-Type','application/json','x-dartpro-push-secret', s),
      body := jsonb_build_object('kind','record','cat', c, 'value', v, 'player', pl, 'loser', holder),
      timeout_milliseconds := 3000);
  end loop;
  return new;
exception when others then
  return new;
end $f$;
revoke all on function public.dartpro_push_record_visit() from public, anon, authenticated;
drop trigger if exists dartpro_push_record_visit on public.dart_club_audit;
create trigger dartpro_push_record_visit after insert on public.dart_club_audit
  for each row execute function public.dartpro_push_record_visit();

-- Rekord-Jagd: neuer bester Average (Turnierspiel ab 18 Darts)
create or replace function public.dartpro_push_record_avg()
returns trigger language plpgsql security definer
set search_path to 'public', 'extensions', 'vault'
as $f$
declare s text; holder bigint; best numeric; v numeric;
begin
  if coalesce(new.darts, 0) < 18 or new.player_id is null then return new; end if;
  v := round(3.0 * new.score / new.darts, 1);
  select x.player_id, round(3.0 * x.score / x.darts, 1) into holder, best from public.dart_club_results x
    where x.darts >= 18 and not (x.match_id = new.match_id and x.player_id = new.player_id)
    order by (3.0 * x.score / x.darts) desc, x.finished_at limit 1;
  if holder is null or holder = new.player_id or v <= best then return new; end if;
  select decrypted_secret into s from vault.decrypted_secrets where name = 'dartpro_push_secret';
  if s is null then return new; end if;
  perform net.http_post(
    url := 'https://lhqvvajuzzbtepfzwsqm.supabase.co/functions/v1/dartpro-push',
    headers := jsonb_build_object('Content-Type','application/json','x-dartpro-push-secret', s),
    body := jsonb_build_object('kind','record','cat','avg','value', v, 'player', new.player_id, 'loser', holder),
    timeout_milliseconds := 3000);
  return new;
exception when others then
  return new;
end $f$;
revoke all on function public.dartpro_push_record_avg() from public, anon, authenticated;
drop trigger if exists dartpro_push_record_avg on public.dart_club_results;
create trigger dartpro_push_record_avg after insert on public.dart_club_results
  for each row execute function public.dartpro_push_record_avg();

-- Täglich 18:07 Uhr (Winterzeit) die Serien-Erinnerung
select cron.unschedule('dartpro-streak-reminder') where exists (select 1 from cron.job where jobname = 'dartpro-streak-reminder');
select cron.schedule('dartpro-streak-reminder', '7 17 * * *', $c$
  select net.http_post(url := 'https://lhqvvajuzzbtepfzwsqm.supabase.co/functions/v1/dartpro-push',
    headers := jsonb_build_object('Content-Type','application/json','x-dartpro-push-secret',(select decrypted_secret from vault.decrypted_secrets where name = 'dartpro_push_secret')),
    body := '{"kind":"streak"}'::jsonb, timeout_milliseconds := 10000)
$c$);
