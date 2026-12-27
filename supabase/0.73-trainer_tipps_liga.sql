-- DartPro 0.73: Profi-Trainer, Trainingsplan-Log mit XP, Tippspiel und Coin-Wetten, Kopfgeld,
-- TV-Abendauswertung (Highlights + Bestmarken) und Montags-Wochenreport per Push.
-- Alle neuen Tabellen sind nur über SECURITY-DEFINER-Funktionen erreichbar (RLS an, keine Policies).

-- Startdatum für Belohnungen aus 0.73 (nichts rückwirkend)
create table if not exists dart_rewards.launch073(day date primary key);
insert into dart_rewards.launch073 select (now() at time zone 'Europe/Berlin')::date where not exists(select 1 from dart_rewards.launch073);

-- ---------- Trainingsplan-Log ----------
create table if not exists dart_rewards.trainer_log(
 id bigserial primary key,
 player bigint not null,
 week date not null,
 drill text not null check (drill ~ '^[a-z0-9_:-]{2,40}$'),
 darts integer check (darts between 0 and 2000),
 hits integer check (hits between 0 and 2000),
 value numeric check (value between -1000 and 100000),
 target numeric check (target between -1000 and 100000),
 passed boolean not null default false,
 at timestamptz not null default now());
create index if not exists trainer_log_player on dart_rewards.trainer_log(player, at);
alter table dart_rewards.trainer_log enable row level security;

-- ---------- Tippspiel / Wetten ----------
create table if not exists public.dart_tips(
 match_id text not null,
 player bigint not null,
 pick bigint not null,
 stake integer not null default 0 check (stake between 0 and 100),
 at timestamptz not null default now(),
 primary key(match_id, player));
alter table public.dart_tips enable row level security;
revoke all on public.dart_tips from anon, authenticated;

-- ---------- Aufnahme-Statistik je Spieler (Basis der Schwächenanalyse) ----------
create or replace function dart_rewards.visit_stats(since timestamptz)
returns table(player bigint, visits bigint, scoring numeric, first9 numeric, ton numeric, ton140 numeric, low numeric,
 co40 numeric, n40 bigint, co80 numeric, n80 bigint, co120 numeric, n120 bigint, co170 numeric, n170 bigint,
 setup numeric, nsetup bigint, odd40 numeric, m180 bigint, visits_on_double numeric)
language sql stable set search_path to '' as $$
 with g as (
  select v.*, case when v.checkout>0 then 0 when v.score<=v.rest-2 then v.rest-v.score else v.rest end aft,
   lag(v.rest) over w prev
  from dartpro_pin.growth_visits v where v.created_at>=since and v.player_id is not null
  window w as (partition by v.match_id, v.player_id order by v.created_at)),
 l as (select *, sum(case when prev is null or rest>prev then 1 else 0 end) over (partition by match_id, player_id order by created_at) leg from g),
 n as (select *, row_number() over (partition by match_id, player_id, leg order by created_at) vn from l),
 dleg as (select player_id, match_id, leg, count(*) filter (where rest<=40) dv, bool_or(checkout>0) won from n group by 1,2,3)
 select n.player_id, count(*),
  round(avg(score) filter (where rest>170),2),
  round(avg(score) filter (where vn<=3),2),
  round(100.0*avg((score>=100)::int) filter (where rest>170),2),
  round(100.0*avg((score>=140)::int) filter (where rest>170),2),
  round(100.0*avg((score<26)::int) filter (where rest>170),2),
  round(100.0*avg((checkout>0)::int) filter (where rest between 2 and 40),2), count(*) filter (where rest between 2 and 40),
  round(100.0*avg((checkout>0)::int) filter (where rest between 41 and 80),2), count(*) filter (where rest between 41 and 80),
  round(100.0*avg((checkout>0)::int) filter (where rest between 81 and 120),2), count(*) filter (where rest between 81 and 120),
  round(100.0*avg((checkout>0)::int) filter (where rest between 121 and 170 and rest not in (159,162,163,165,166,168,169)),2),
  count(*) filter (where rest between 121 and 170 and rest not in (159,162,163,165,166,168,169)),
  round(100.0*avg((aft between 2 and 170 and aft not in (159,162,163,165,166,168,169))::int) filter (where rest between 171 and 260),2),
  count(*) filter (where rest between 171 and 260),
  round(100.0*avg((rest%2=1)::int) filter (where rest<=40),2),
  count(*) filter (where score=180),
  (select round(avg(d.dv),2) from dleg d where d.player_id=n.player_id and d.won and d.dv>0)
 from n group by n.player_id
$$;

create or replace function dart_rewards.double_stats(since timestamptz)
returns table(player bigint, rest integer, n bigint, hits bigint)
language sql stable set search_path to '' as $$
 select v.player_id, v.rest, count(*), count(*) filter (where v.checkout>0)
 from dartpro_pin.growth_visits v
 where v.created_at>=since and v.player_id is not null and ((v.rest between 2 and 40 and v.rest%2=0) or v.rest=50)
 group by 1,2
$$;

-- Treffer-Verteilung im Scoring (Einzeldarts aus dem Live-Protokoll, nur wo erfasst)
create or replace function dart_rewards.segment_stats(p bigint, since timestamptz)
returns jsonb language sql stable set search_path to '' as $$
 with v as (
  select distinct on (a.match_id, lv->>'turn', lv->>'baseDarts', lv->>'baseScore', a.after_state->>'p1Legs', a.after_state->>'p2Legs')
   (a.after_state->>('p'||(lv->>'turn')||'_id'))::bigint pl, (lv->>'baseScore')::int base, lv->'hits' hits
  from public.dart_club_audit a cross join lateral (select a.after_state->'live_visit' lv) x
  where a.created_at>=since and not coalesce(a.reverted,false) and a.kind='score'
   and jsonb_typeof(lv->'hits')='array' and jsonb_array_length(lv->'hits')>0 and (lv->>'baseScore')::int>170
  order by a.match_id, lv->>'turn', lv->>'baseDarts', lv->>'baseScore', a.after_state->>'p1Legs', a.after_state->>'p2Legs', jsonb_array_length(lv->'hits') desc, a.id desc),
 d as (select v.pl, (h->>'base')::int b, (h->>'mult')::int m from v cross join lateral jsonb_array_elements(v.hits) h where p is null or v.pl=p),
 t as (select coalesce((select b from d where b in (20,19,18) group by b order by count(*) desc limit 1),20) main)
 select jsonb_build_object('darts',count(*),'main',t.main,
  'on',round(100.0*avg((b=t.main)::int),1),
  'triple',round(100.0*avg((b=t.main and m=3)::int),1),
  'neighbour',round(100.0*avg((b = any(case t.main when 20 then array[1,5] when 19 then array[7,3] else array[4,1] end))::int),1),
  'miss',round(100.0*avg((b=0)::int),1),
  'anytriple',round(100.0*avg((m=3)::int),1))
 from d, t group by t.main
$$;

-- ---------- Kopfgeld: Tabellenführer der letzten 30 Tage ----------
create or replace function dart_rewards.bounty(d date)
returns table(player bigint, coins integer, wins bigint, games bigint, streak integer)
language sql stable set search_path to '' as $$
 with r as (select r.player_id, r.legs_won>r.legs_lost win, r.legs_won-r.legs_lost diff, r.finished_at
  from public.dart_club_results r
  where (r.finished_at at time zone 'Europe/Berlin')::date < d and (r.finished_at at time zone 'Europe/Berlin')::date >= d-30),
 top as (select player_id, count(*) filter (where win) w, count(*) g, sum(diff) dsum from r group by 1 having count(*)>=3
  order by 2 desc, (count(*) filter (where win))::numeric/count(*) desc, 4 desc, 1 limit 1),
 seq as (select r.win, row_number() over (order by r.finished_at desc) rn from r join top using(player_id)),
 st as (select coalesce(min(rn) filter (where not win),(select count(*)+1 from seq))-1 s from seq)
 select top.player_id, least(100, 30+10*st.s)::integer, top.w, top.g, st.s::integer from top, st
$$;

-- ---------- Guthaben: neue Quellen anhängen ----------
do $do$
declare d text; n text;
begin
 d:=pg_get_functiondef('dart_rewards.balance(bigint)'::regprocedure);
 n:=replace(d, E' union all select 0,-cost from dart_rewards.items where player=p)',
 E' -- 0.73 Trainingsplan: je Übung 20 XP/6 Coins (max. 6 pro Tag), Wochenbonus ab 6 Übungen an 3 Tagen\n'
 ||E' union all select 20,6 from (select row_number() over (partition by (tl.at at time zone ''Europe/Berlin'')::date order by tl.id) rn from dart_rewards.trainer_log tl where tl.player=p) t6 where t6.rn<=6\n'
 ||E' union all select 100,40 from dart_rewards.trainer_log tl where tl.player=p group by tl.week having count(*)>=6 and count(distinct (tl.at at time zone ''Europe/Berlin'')::date)>=3\n'
 ||E' -- 0.73 Tippspiel: richtiger Tipp 10 XP/10 Coins; Wette: Sieger bekommt den gedeckten Einsatz des Gegners\n'
 ||E' union all select 10,10 from public.dart_tips t where t.player=p and t.stake=0 and exists(select 1 from public.dart_club_results r where r.match_id=t.match_id and r.player_id=t.pick and r.legs_won>r.legs_lost)\n'
 ||E' union all select case when me.legs_won>me.legs_lost then 15 else 0 end, case when me.legs_won>me.legs_lost then least(t.stake,o.stake) when me.legs_won<me.legs_lost then -least(t.stake,o.stake) else 0 end\n'
 ||E'   from public.dart_tips t join public.dart_tips o on o.match_id=t.match_id and o.player<>t.player and o.stake>0 join public.dart_club_results me on me.match_id=t.match_id and me.player_id=p where t.player=p and t.stake>0\n'
 ||E' -- 0.73 Kopfgeld: Sieg gegen den Gejagten (einmal pro Tag)\n'
 ||E' union all select 60, kb.coins from (select distinct on (w.d) w.d, b.coins from (select r.match_id, (r.finished_at at time zone ''Europe/Berlin'')::date d from public.dart_club_results r where r.player_id=p and r.legs_won>r.legs_lost) w\n'
 ||E'   join lateral dart_rewards.bounty(w.d) b on true join public.dart_club_results o on o.match_id=w.match_id and o.player_id=b.player and o.player_id<>p where w.d>=(select day from dart_rewards.launch073) order by w.d) kb\n'
 ||E' union all select 0,-cost from dart_rewards.items where player=p)');
 if n=d then raise exception 'balance-Patch: Ankerzeile nicht gefunden'; end if;
 execute n;
end $do$;

-- ---------- Trainer-RPC ----------
create or replace function public.dart_trainer(action text default 'analyse', payload jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare
 me bigint; p bigint; adm boolean; since timestamptz:=now()-interval '180 days'; wk date:=date_trunc('week',(now() at time zone 'Europe/Berlin'))::date;
 res jsonb; st jsonb; club jsonb; dbl jsonb; cdbl jsonb; best jsonb; bleg jsonb; n integer;
begin
 select player_id into me from public.dartpro_members where user_id=auth.uid();
 if me is null then raise exception 'Bitte ein Mitgliedskonto mit Spielerprofil verwenden.'; end if;
 if action='log' then
  if coalesce(payload->>'drill','') !~ '^[a-z0-9_:-]{2,40}$' then raise exception 'Ungültige Übung.'; end if;
  select count(*) into n from dart_rewards.trainer_log where player=me and at>now()-interval '1 day';
  if n>=40 then raise exception 'Für heute sind genug Übungen eingetragen.'; end if;
  insert into dart_rewards.trainer_log(player,week,drill,darts,hits,value,target,passed)
  values(me,wk,payload->>'drill',nullif(payload->>'darts','')::int,nullif(payload->>'hits','')::int,nullif(payload->>'value','')::numeric,nullif(payload->>'target','')::numeric,coalesce((payload->>'passed')::boolean,false));
  action:='analyse'; payload:='{}'::jsonb;
 end if;
 if action<>'analyse' then raise exception 'Unbekannte Aktion.'; end if;
 p:=coalesce(nullif(payload->>'player','')::bigint, me);
 if p<>me then
  select exists(select 1 from public.dartpro_admins where user_id=auth.uid()) into adm;
  if not adm then raise exception 'Nur Admins können Pläne anderer Spieler sehen.'; end if;
 end if;
 select to_jsonb(s) into st from dart_rewards.visit_stats(since) s where s.player=p;
 select jsonb_build_object('players',count(*),
   'scoring',round(avg(s.scoring),2),'first9',round(avg(s.first9),2),'ton',round(avg(s.ton),2),'ton140',round(avg(s.ton140),2),'low',round(avg(s.low),2),
   'co40',round(avg(s.co40),2),'co80',round(avg(s.co80),2),'co120',round(avg(s.co120),2),'co170',round(avg(s.co170),2),
   'setup',round(avg(s.setup),2),'odd40',round(avg(s.odd40),2),'visits_on_double',round(avg(s.visits_on_double),2),
   'top_scoring',round(percentile_cont(.8) within group (order by s.scoring)::numeric,2),
   'top_co40',round(percentile_cont(.8) within group (order by s.co40)::numeric,2))
  into club from dart_rewards.visit_stats(since) s where s.visits>=150;
 select coalesce(jsonb_agg(jsonb_build_object('rest',d.rest,'n',d.n,'hits',d.hits) order by d.rest),'[]') into dbl from dart_rewards.double_stats(since) d where d.player=p;
 select coalesce(jsonb_agg(jsonb_build_object('rest',x.rest,'n',x.n,'hits',x.h) order by x.rest),'[]') into cdbl from (select d.rest, sum(d.n) n, sum(d.hits) h from dart_rewards.double_stats(since) d group by d.rest) x;
 -- Bestleistungen
 select jsonb_build_object(
   'avg',(select round(3.0*r.score/r.darts,2) from public.dart_club_results r where r.player_id=p and r.darts>=15 order by 3.0*r.score/r.darts desc limit 1),
   'avg_at',(select r.finished_at from public.dart_club_results r where r.player_id=p and r.darts>=15 order by 3.0*r.score/r.darts desc limit 1),
   'checkout',(select max(r.checkout) from public.dart_club_results r where r.player_id=p),
   'games',(select count(*) from public.dart_club_results r where r.player_id=p),
   'avg_all',(select round(3.0*sum(r.score)/nullif(sum(r.darts),0),2) from public.dart_club_results r where r.player_id=p),
   'avg_30',(select round(3.0*sum(r.score)/nullif(sum(r.darts),0),2) from public.dart_club_results r where r.player_id=p and r.finished_at>now()-interval '30 days'))
  into best;
 -- bestes vollständiges 501-Leg (für das Geister-Duell): Reste nach jeder Aufnahme
 with g as (select v.*, case when v.checkout>0 then 0 when v.score<=v.rest-2 then v.rest-v.score else v.rest end aft, lag(v.rest) over w prev
   from dartpro_pin.growth_visits v where v.player_id=p window w as (partition by v.match_id order by v.created_at)),
  l as (select *, sum(case when prev is null or rest>prev then 1 else 0 end) over (partition by match_id order by created_at) leg from g),
  legs as (select match_id, leg, count(*) visits, max(rest) start, bool_or(checkout>0) won, jsonb_agg(aft order by created_at) rests, min(created_at) at from l group by 1,2)
 select jsonb_build_object('visits',visits,'darts',visits*3,'rests',rests,'at',at) into bleg from legs where won and start=501 order by visits, at desc limit 1;
 res:=jsonb_build_object('player',p,'stats',st,'club',club,'doubles',dbl,'club_doubles',cdbl,
  'segments',dart_rewards.segment_stats(p,since),'club_segments',dart_rewards.segment_stats(null,since),
  'best',best,'best_leg',bleg,'week',wk,
  'weeks',(select coalesce(jsonb_agg(w order by w->>'week' desc),'[]') from (
    select jsonb_build_object('week',k.wk,
     'games',(select count(*) from public.dart_club_results r where r.player_id=p and date_trunc('week',(r.finished_at at time zone 'Europe/Berlin'))::date=k.wk),
     'wins',(select count(*) from public.dart_club_results r where r.player_id=p and r.legs_won>r.legs_lost and date_trunc('week',(r.finished_at at time zone 'Europe/Berlin'))::date=k.wk),
     'avg',(select round(3.0*sum(r.score)/nullif(sum(r.darts),0),2) from public.dart_club_results r where r.player_id=p and date_trunc('week',(r.finished_at at time zone 'Europe/Berlin'))::date=k.wk),
     'checkout',(select max(r.checkout) from public.dart_club_results r where r.player_id=p and date_trunc('week',(r.finished_at at time zone 'Europe/Berlin'))::date=k.wk),
     'm180',(select count(*) from dartpro_pin.growth_visits v where v.player_id=p and v.score=180 and date_trunc('week',(v.created_at at time zone 'Europe/Berlin'))::date=k.wk),
     'trainings',(select count(distinct x.d) from (
        select (t.played_at at time zone 'Europe/Berlin')::date d from public.dart_stats_training t where t.player=p
        union all select (s.at at time zone 'Europe/Berlin')::date from dart_rewards.sessions s where s.player=p
        union all select (tl.at at time zone 'Europe/Berlin')::date from dart_rewards.trainer_log tl where tl.player=p) x
       where date_trunc('week',x.d)::date=k.wk),
     'drills',(select count(*) from dart_rewards.trainer_log tl where tl.player=p and tl.week=k.wk)) w
    from (select (wk - 7*i) wk from generate_series(0,4) i) k) z),
  'log',(select coalesce(jsonb_agg(jsonb_build_object('drill',tl.drill,'week',tl.week,'darts',tl.darts,'hits',tl.hits,'value',tl.value,'target',tl.target,'passed',tl.passed,'at',tl.at) order by tl.at desc),'[]')
         from (select * from dart_rewards.trainer_log where player=p order by at desc limit 120) tl),
  'training',(select coalesce(jsonb_agg(jsonb_build_object('mode',t.mode,'value',t.value,'darts',t.darts,'at',t.played_at) order by t.played_at desc),'[]')
         from (select * from public.dart_stats_training where player=p order by played_at desc limit 40) t));
 return res;
end $$;
revoke all on function public.dart_trainer(text,jsonb) from public, anon;
grant execute on function public.dart_trainer(text,jsonb) to authenticated;

-- ---------- Tippspiel-RPC ----------
create or replace function public.dart_tip(action text default 'counts', payload jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare me bigint; m record; pk bigint; st integer; bal record; pend integer; ids text[];
begin
 if action='counts' then
  select array(select jsonb_array_elements_text(coalesce(payload->'ids','[]')) limit 40) into ids;
  return (select coalesce(jsonb_agg(jsonb_build_object('id',x.id,'p1',x.p1_id,'p2',x.p2_id,
    'n1',(select count(*) from public.dart_tips t where t.match_id=x.id and t.stake=0 and t.pick=x.p1_id),
    'n2',(select count(*) from public.dart_tips t where t.match_id=x.id and t.stake=0 and t.pick=x.p2_id),
    'bet1',(select coalesce(max(t.stake),0) from public.dart_tips t where t.match_id=x.id and t.stake>0 and t.player=x.p1_id),
    'bet2',(select coalesce(max(t.stake),0) from public.dart_tips t where t.match_id=x.id and t.stake>0 and t.player=x.p2_id))),'[]')
   from public.matches x where x.id = any(ids));
 end if;
 select player_id into me from public.dartpro_members where user_id=auth.uid();
 if me is null then raise exception 'Zum Tippen bitte mit Mitgliedskonto anmelden.'; end if;
 if action='mine' then
  return (select coalesce(jsonb_agg(jsonb_build_object('id',t.match_id,'pick',t.pick,'stake',t.stake)),'[]') from public.dart_tips t where t.player=me and t.at>now()-interval '2 days');
 end if;
 if action<>'place' then raise exception 'Unbekannte Aktion.'; end if;
 perform pg_advisory_xact_lock(hashtextextended('rewards:'||me,0));
 select * into m from public.matches x where x.id=payload->>'match_id';
 if m.id is null or m.p1_id is null or m.p2_id is null then raise exception 'Spiel nicht gefunden.'; end if;
 if m."isFinished" or coalesce(m.board_started,false) or coalesce(m."p1Darts",0)+coalesce(m."p2Darts",0)+coalesce(m."p1Legs",0)+coalesce(m."p2Legs",0)>0 then
  raise exception 'Das Spiel läuft schon – Tipps sind nur vor dem ersten Dart möglich.'; end if;
 pk:=nullif(payload->>'pick','')::bigint; st:=coalesce(nullif(payload->>'stake','')::int,0);
 if pk is null or pk not in (m.p1_id,m.p2_id) then raise exception 'Bitte einen der beiden Spieler wählen.'; end if;
 if me in (m.p1_id,m.p2_id) then
  if pk<>me then raise exception 'In deinem eigenen Spiel kannst du nur auf dich selbst setzen.'; end if;
  if st not between 10 and 100 then raise exception 'Einsatz: 10 bis 100 Coins.'; end if;
  select * into bal from dart_rewards.balance(me);
  select coalesce(sum(t.stake),0) into pend from public.dart_tips t where t.player=me and t.stake>0 and t.match_id<>m.id
   and not exists(select 1 from public.dart_club_results r where r.match_id=t.match_id);
  if bal.coins-pend<st then raise exception 'Zu wenige freie Dart-Coins für diesen Einsatz.'; end if;
 else
  st:=0;
 end if;
 insert into public.dart_tips(match_id,player,pick,stake) values(m.id,me,pk,st)
  on conflict(match_id,player) do update set pick=excluded.pick, stake=excluded.stake, at=now();
 return jsonb_build_object('ok',true,'id',m.id,'pick',pk,'stake',st);
end $$;
revoke all on function public.dart_tip(text,jsonb) from public;
grant execute on function public.dart_tip(text,jsonb) to anon, authenticated;

-- ---------- Kopfgeld (öffentlich: nur Gejagter, Prämie, letzte Jäger) ----------
create or replace function public.dart_bounty()
returns jsonb language sql stable security definer set search_path to '' as $$
 select jsonb_build_object(
  'player',b.player,'name',(select pl.name from public.players pl where pl.id=b.player),'coins',b.coins,'wins',b.wins,'games',b.games,'streak',b.streak,
  'hunters',(select coalesce(jsonb_agg(h order by h->>'day' desc),'[]') from (
    select jsonb_build_object('player',w.player_id,'name',(select pl.name from public.players pl where pl.id=w.player_id),'day',w.d,'target',(select pl.name from public.players pl where pl.id=kb.player),'coins',kb.coins) h
    from (select distinct on (r.player_id, (r.finished_at at time zone 'Europe/Berlin')::date) r.player_id, r.match_id, (r.finished_at at time zone 'Europe/Berlin')::date d
          from public.dart_club_results r where r.legs_won>r.legs_lost and r.finished_at>now()-interval '21 days'
           and (r.finished_at at time zone 'Europe/Berlin')::date>=(select day from dart_rewards.launch073)) w
    join lateral dart_rewards.bounty(w.d) kb on true
    join public.dart_club_results o on o.match_id=w.match_id and o.player_id=kb.player and o.player_id<>w.player_id
    limit 10) z))
 from dart_rewards.bounty(((now() at time zone 'Europe/Berlin')::date)+1) b
$$;
revoke all on function public.dart_bounty() from public;
grant execute on function public.dart_bounty() to anon, authenticated;

-- ---------- TV-Abendauswertung: Highlights und neue Bestmarken des heutigen Abends ----------
create or replace function public.dart_tv_evening()
returns jsonb language sql stable security definer set search_path to '' as $$
 with w as (select (date_trunc('day', (now() at time zone 'Europe/Berlin') - interval '6 hours') + interval '6 hours') at time zone 'Europe/Berlin' t0),
 r as (select r.*, 3.0*r.score/nullif(r.darts,0) av from public.dart_club_results r, w where r.finished_at>=w.t0),
 v as (select g.* from dartpro_pin.growth_visits g, w where g.created_at>=w.t0),
 nm as (select id, name from public.players),
 pairs as (select a.match_id, a.player_id pa, b.player_id pb, a.legs_won la, b.legs_won lb, a.finished_at from r a join r b on a.match_id=b.match_id and a.player_id<b.player_id),
 prev as (select h.player_id, max(3.0*h.score/h.darts) filter (where h.darts>=15) pav, max(h.checkout) pco, count(*) g
   from public.dart_club_results h, w where h.finished_at<w.t0 group by 1)
 select jsonb_build_object(
  'since',(select t0 from w),
  'games',(select count(distinct match_id) from r),
  'tons',(select count(*) from v where score>=100),
  'm180',(select coalesce(jsonb_agg(jsonb_build_object('player',x.player_id,'name',(select name from nm where id=x.player_id),'n',x.n) order by x.n desc),'[]') from (select player_id, count(*) n from v where score=180 group by 1) x),
  'top_checkout',(select jsonb_build_object('player',r.player_id,'name',(select name from nm where id=r.player_id),'value',r.checkout) from r where r.checkout>0 order by r.checkout desc, r.finished_at limit 1),
  'top_visit_checkout',(select jsonb_build_object('player',v.player_id,'name',(select name from nm where id=v.player_id),'value',v.checkout) from v where v.checkout>0 order by v.checkout desc, v.created_at limit 1),
  'best_avg',(select jsonb_build_object('player',r.player_id,'name',(select name from nm where id=r.player_id),'value',round(r.av,2)) from r where r.darts>=15 order by r.av desc limit 1),
  'closest',(select jsonb_build_object('a',(select name from nm where id=pa),'b',(select name from nm where id=pb),'la',la,'lb',lb) from pairs where abs(la-lb)=1 order by la+lb desc, finished_at desc limit 1),
  'potn',(select jsonb_build_object('player',x.player_id,'name',(select name from nm where id=x.player_id),'wins',x.w,'games',x.g,'avg',round(x.av,2)) from (
      select player_id, count(*) filter (where legs_won>legs_lost) w, count(*) g, 3.0*sum(score)/nullif(sum(darts),0) av from r group by 1) x
     order by x.w desc, x.av desc nulls last limit 1),
  'marks',(select coalesce(jsonb_agg(m order by m->>'at'),'[]') from (
      select jsonb_build_object('player',r.player_id,'name',(select name from nm where id=r.player_id),'kind','avg','value',round(r.av,2),'prev',round(p.pav,2),'at',r.finished_at,'match',r.match_id) m
       from r join prev p using(player_id) where p.g>=5 and r.darts>=15 and r.av>p.pav
      union all
      select jsonb_build_object('player',r.player_id,'name',(select name from nm where id=r.player_id),'kind','checkout','value',r.checkout,'prev',p.pco,'at',r.finished_at,'match',r.match_id)
       from r join prev p using(player_id) where p.g>=5 and r.checkout>coalesce(p.pco,0)) z),
  'bounty',(select coalesce(jsonb_agg(jsonb_build_object('hunter',(select name from nm where id=x.player_id),'target',(select name from nm where id=kb.player),'coins',kb.coins,'at',x.finished_at)),'[]')
     from r x join lateral dart_rewards.bounty((x.finished_at at time zone 'Europe/Berlin')::date) kb on true
     join r o on o.match_id=x.match_id and o.player_id=kb.player and o.player_id<>x.player_id
     where x.legs_won>x.legs_lost))
$$;
revoke all on function public.dart_tv_evening() from public;
grant execute on function public.dart_tv_evening() to anon, authenticated;

-- ---------- Wochen-Report für den Montags-Push (nur Service-Rolle) ----------
create or replace function public.dartpro_push_weekly()
returns table(user_id uuid, player_id bigint, title text, body text)
language sql stable security definer set search_path to '' as $$
 with k as (select date_trunc('week',(now() at time zone 'Europe/Berlin'))::date - 7 lw),
 m as (select dm.user_id, dm.player_id from public.dartpro_members dm where dm.player_id is not null),
 s as (select m.user_id, m.player_id,
   (select count(*) from public.dart_club_results r, k where r.player_id=m.player_id and date_trunc('week',(r.finished_at at time zone 'Europe/Berlin'))::date=k.lw) g,
   (select count(*) from public.dart_club_results r, k where r.player_id=m.player_id and r.legs_won>r.legs_lost and date_trunc('week',(r.finished_at at time zone 'Europe/Berlin'))::date=k.lw) w,
   (select 3.0*sum(r.score)/nullif(sum(r.darts),0) from public.dart_club_results r, k where r.player_id=m.player_id and date_trunc('week',(r.finished_at at time zone 'Europe/Berlin'))::date=k.lw) av,
   (select 3.0*sum(r.score)/nullif(sum(r.darts),0) from public.dart_club_results r, k where r.player_id=m.player_id and date_trunc('week',(r.finished_at at time zone 'Europe/Berlin'))::date between k.lw-28 and k.lw-1) av4,
   (select count(distinct x.d) from (select (t.played_at at time zone 'Europe/Berlin')::date d from public.dart_stats_training t where t.player=m.player_id
      union all select (ss.at at time zone 'Europe/Berlin')::date from dart_rewards.sessions ss where ss.player=m.player_id
      union all select (tl.at at time zone 'Europe/Berlin')::date from dart_rewards.trainer_log tl where tl.player=m.player_id) x, k where date_trunc('week',x.d)::date=k.lw) tr,
   (select max(r.checkout) from public.dart_club_results r, k where r.player_id=m.player_id and date_trunc('week',(r.finished_at at time zone 'Europe/Berlin'))::date=k.lw) co
  from m)
 select s.user_id, s.player_id,
  case when s.g>0 then '📊 Deine Dart-Woche: Ø '||replace(to_char(s.av,'FM990.0'),'.',',') else '📊 Deine Dart-Woche' end,
  case when s.g>0 then s.g||' Spiel'||case when s.g=1 then '' else 'e' end||' ('||s.w||' Sieg'||case when s.w=1 then '' else 'e' end||')'
     ||case when s.av4 is not null and s.av is not null then ', '||case when s.av>=s.av4 then '▲ +' else '▼ ' end||replace(to_char(s.av-s.av4,'FM990.0'),'.',',')||' zum Monatsschnitt' else '' end
     ||case when coalesce(s.co,0)>0 then ', bestes Finish '||s.co else '' end
     ||'. '||s.tr||' Trainingstag'||case when s.tr=1 then '' else 'e' end||'. Dein neuer Trainingsplan ist da.'
   else 'Keine Spiele letzte Woche – '||s.tr||' Trainingstag'||case when s.tr=1 then '' else 'e' end||'. Dein Trainingsplan für diese Woche wartet.' end
 from s where s.g>0 or s.tr>0
$$;
revoke all on function public.dartpro_push_weekly() from public, anon, authenticated;
grant execute on function public.dartpro_push_weekly() to service_role;

-- Montags 9 Uhr (Winterzeit; 10 Uhr Sommerzeit) Wochen-Report per Push
select cron.schedule('dartpro-weekly-report', '0 8 * * 1', $c$
  select net.http_post(url := 'https://lhqvvajuzzbtepfzwsqm.supabase.co/functions/v1/dartpro-push',
    headers := jsonb_build_object('Content-Type','application/json','x-dartpro-push-secret',(select decrypted_secret from vault.decrypted_secrets where name = 'dartpro_push_secret')),
    body := '{"kind":"weekly"}'::jsonb, timeout_milliseconds := 60000) $c$);
