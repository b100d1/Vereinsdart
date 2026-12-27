-- DartPro 0.72: Coin-Shop-Erweiterung + Einlaufmusik
-- Neue Slots: callerline (Caller-Einlaufspruch) und dart (Pfeil-Design).
-- Neue Artikel: 8 Einlauf-Songs (sound, wo_*), 8 Caller-Sprüche, 8 Pfeil-Designs,
-- 4 Siegerjubel, 3 180-Effekte, 4 Namensfarben.
alter table dart_rewards.catalog drop constraint catalog_slot_check;
alter table dart_rewards.catalog add constraint catalog_slot_check check (slot = any (array['frame','skin','body','hair','hat','face','top','pants','shoes','extra','pet','bg','title','namecolor','sound','cheer','fx180','callerline','dart']));
alter table dart_rewards.avatar drop constraint avatar_slot_check;
alter table dart_rewards.avatar add constraint avatar_slot_check check (slot = any (array['skin','body','hair','hat','face','top','pants','shoes','extra','pet','bg','title','namecolor','sound','cheer','fx180','callerline','dart']));

-- Ablegen auch für die neuen Slots erlauben
do $$
declare d text; n text;
begin
  d := pg_get_functiondef('public.dart_rewards_account(text,jsonb)'::regprocedure);
  n := replace(d, $q$'namecolor','sound','cheer','fx180') then raise exception 'Dieses Teil kann nicht abgelegt werden.'$q$,
                  $q$'namecolor','sound','cheer','fx180','callerline','dart') then raise exception 'Dieses Teil kann nicht abgelegt werden.'$q$);
  if n = d then raise exception 'Unequip-Liste nicht gefunden – Funktion unverändert.'; end if;
  execute n;
end $$;

insert into dart_rewards.catalog(item,slot,label,price,min_level,sort) values
 ('wo_rock','sound','Einlauf: Stadion-Rock',200,1,20),
 ('wo_edm','sound','Einlauf: Festival-Drop',200,1,21),
 ('wo_hiphop','sound','Einlauf: Boom-Bap',200,1,22),
 ('wo_party','sound','Einlauf: Bierzelt-Party',180,1,23),
 ('wo_synth','sound','Einlauf: 80er Neon',200,1,24),
 ('wo_western','sound','Einlauf: Showdown',220,2,25),
 ('wo_metal','sound','Einlauf: Heavy Metal',240,2,26),
 ('wo_epic','sound','Einlauf: Kolosseum',260,3,27),
 ('cl_letsplay','callerline','„Let''s play darts!“',90,1,1),
 ('cl_gameon','callerline','„Are you ready? Game on!“',90,1,2),
 ('cl_machine','callerline','„Here comes the machine!“',120,1,3),
 ('cl_champion','callerline','„The people''s champion!“',120,1,4),
 ('cl_sniper','callerline','„The sniper is on the oche!“',130,2,5),
 ('cl_ice','callerline','„Cool, calm … and deadly!“',130,2,6),
 ('cl_bites','callerline','„Watch out … this one bites!“',130,2,7),
 ('cl_legend','callerline','„A legend walks among us!“',160,3,8),
 ('dart_classic','dart','Pfeil: Klassik Rot',40,1,1),
 ('dart_ice','dart','Pfeil: Eisblau',60,1,2),
 ('dart_toxic','dart','Pfeil: Toxic Grün',60,1,3),
 ('dart_stealth','dart','Pfeil: Stealth Schwarz',80,1,4),
 ('dart_flag','dart','Pfeil: Schwarz-Rot-Gold',80,1,5),
 ('dart_flame','dart','Pfeil: Flammen',100,2,6),
 ('dart_gold','dart','Pfeil: Goldbarren',150,3,7),
 ('dart_rainbow','dart','Pfeil: Regenbogen',150,3,8),
 ('cheer_gold','cheer','Goldregen',120,1,10),
 ('cheer_balloons','cheer','Luftballons',90,1,11),
 ('cheer_hearts','cheer','Herzchen',80,1,12),
 ('cheer_laser','cheer','Lasershow',150,2,13),
 ('fx_neon','fx180','Neon-Schriftzug',110,1,10),
 ('fx_shockwave','fx180','Schockwelle',130,2,11),
 ('fx_meteor','fx180','Meteoritenhagel',160,3,12),
 ('nc_mint','namecolor','Mint',50,1,10),
 ('nc_pink','namecolor','Pink',50,1,11),
 ('nc_chrome','namecolor','Chrom',80,2,12),
 ('nc_galaxy','namecolor','Galaxie',120,3,13)
on conflict (item) do nothing;
