-- 0.76i: Push "Vom Thron gestoßen", wenn ein neues Arcade-Ergebnis jemanden vom 1. Platz verdrängt
-- (ewige Bestenliste je Spiel und Wochen-Challenge). Ruft die Push-Funktion wie bei Getränken über pg_net auf.
create or replace function public.dartpro_push_arcade()
returns trigger language plpgsql security definer
set search_path to 'public', 'extensions', 'vault'
as $$
declare s text; prev_top bigint; new_top bigint; prev_week bigint; new_week bigint;
begin
  -- Bisheriger Erster (ohne das neue Ergebnis) und jetziger Erster, beste Wertung je Spieler
  select x.player into prev_top from dart_arcade_scores x
   where x.game = new.game and x.id <> new.id
   order by case when x.game = 'race' then x.darts else -x.score end,
            case when x.game = 'race' then -x.score else x.darts end, x.played_at limit 1;
  select x.player into new_top from dart_arcade_scores x
   where x.game = new.game
   order by case when x.game = 'race' then x.darts else -x.score end,
            case when x.game = 'race' then -x.score else x.darts end, x.played_at limit 1;
  if new.week is not null then
    select x.player into prev_week from dart_arcade_scores x
     where x.week = new.week and x.id <> new.id
     order by case when x.game = 'race' then x.darts else -x.score end,
              case when x.game = 'race' then -x.score else x.darts end, x.played_at limit 1;
    select x.player into new_week from dart_arcade_scores x
     where x.week = new.week
     order by case when x.game = 'race' then x.darts else -x.score end,
              case when x.game = 'race' then -x.score else x.darts end, x.played_at limit 1;
  end if;
  if (new_top = new.player and prev_top is not null and prev_top <> new.player)
     or (new_week = new.player and prev_week is not null and prev_week <> new.player) then
    select decrypted_secret into s from vault.decrypted_secrets where name = 'dartpro_push_secret';
    if s is not null then
      if new_top = new.player and prev_top is not null and prev_top <> new.player then
        perform net.http_post(
          url := 'https://lhqvvajuzzbtepfzwsqm.supabase.co/functions/v1/dartpro-push',
          headers := jsonb_build_object('Content-Type','application/json','x-dartpro-push-secret', s),
          body := jsonb_build_object('kind','arcade','score_id', new.id, 'scope','game', 'loser', prev_top),
          timeout_milliseconds := 3000);
      end if;
      if new_week = new.player and prev_week is not null and prev_week <> new.player then
        perform net.http_post(
          url := 'https://lhqvvajuzzbtepfzwsqm.supabase.co/functions/v1/dartpro-push',
          headers := jsonb_build_object('Content-Type','application/json','x-dartpro-push-secret', s),
          body := jsonb_build_object('kind','arcade','score_id', new.id, 'scope','week', 'loser', prev_week),
          timeout_milliseconds := 3000);
      end if;
    end if;
  end if;
  return new;
exception when others then
  return new;
end $$;
revoke all on function public.dartpro_push_arcade() from public, anon, authenticated;
drop trigger if exists dartpro_push_arcade on public.dart_arcade_scores;
create trigger dartpro_push_arcade after insert on public.dart_arcade_scores
  for each row execute function public.dartpro_push_arcade();
