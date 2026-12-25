-- VereinsDart Pro 0.63 – Avatar: Figur mit Taille, Kleider, Röcke, Tops, Jeans, Frisuren und Haarfarben.
-- Neuer Bereich „body“ (Figur). Neue Katalog-Einträge; bestehende Artikel, Käufe und Outfits bleiben unverändert.
-- Eingespielt am 18.12.2026 als Migration avatar_mode_063.

alter table dart_rewards.catalog drop constraint if exists catalog_slot_check;
alter table dart_rewards.catalog add constraint catalog_slot_check check (slot = any (array[
  'frame','skin','body','hair','hat','face','top','pants','shoes','extra','pet','bg','title','namecolor','sound','cheer','fx180']));
alter table dart_rewards.avatar drop constraint if exists avatar_slot_check;
alter table dart_rewards.avatar add constraint avatar_slot_check check (slot = any (array[
  'skin','body','hair','hat','face','top','pants','shoes','extra','pet','bg','title','namecolor','sound','cheer','fx180']));

insert into dart_rewards.catalog (item, slot, label, price, min_level, sort, base, color, added) values
  -- Figur (kostenlos)
  ('body_classic',  'body', 'Klassisch',   0, 1, 1, null, null, current_date),
  ('body_waist',    'body', 'Mit Taille',  0, 1, 2, null, null, current_date),
  -- Frisuren (kostenlos, wie die übrigen Grundfrisuren)
  ('hair_waves',    'hair', 'Lange Wellen',   0, 1, 20, null, null, current_date),
  ('hair_ponytail', 'hair', 'Pferdeschwanz',  0, 1, 21, null, null, current_date),
  ('hair_bob',      'hair', 'Bob',            0, 1, 22, null, null, current_date),
  ('hair_bun',      'hair', 'Dutt',           0, 1, 23, null, null, current_date),
  -- Haarfarben (kostenlos)
  ('hair_long_v_e8c15a',     'hair', 'Lange Mähne Blond',      0, 1, 30, 'hair_long', '#e8c15a', current_date),
  ('hair_long_v_b4432a',     'hair', 'Lange Mähne Rot',        0, 1, 31, 'hair_long', '#b4432a', current_date),
  ('hair_long_v_8a5a33',     'hair', 'Lange Mähne Hellbraun',  0, 1, 32, 'hair_long', '#8a5a33', current_date),
  ('hair_long_v_1c1c22',     'hair', 'Lange Mähne Schwarz',    0, 1, 33, 'hair_long', '#1c1c22', current_date),
  ('hair_waves_v_e8c15a',    'hair', 'Lange Wellen Blond',     0, 1, 34, 'hair_waves', '#e8c15a', current_date),
  ('hair_waves_v_b4432a',    'hair', 'Lange Wellen Rot',       0, 1, 35, 'hair_waves', '#b4432a', current_date),
  ('hair_waves_v_8a5a33',    'hair', 'Lange Wellen Hellbraun', 0, 1, 36, 'hair_waves', '#8a5a33', current_date),
  ('hair_waves_v_1c1c22',    'hair', 'Lange Wellen Schwarz',   0, 1, 37, 'hair_waves', '#1c1c22', current_date),
  ('hair_ponytail_v_e8c15a', 'hair', 'Pferdeschwanz Blond',    0, 1, 38, 'hair_ponytail', '#e8c15a', current_date),
  ('hair_ponytail_v_b4432a', 'hair', 'Pferdeschwanz Rot',      0, 1, 39, 'hair_ponytail', '#b4432a', current_date),
  ('hair_ponytail_v_1c1c22', 'hair', 'Pferdeschwanz Schwarz',  0, 1, 40, 'hair_ponytail', '#1c1c22', current_date),
  ('hair_bob_v_e8c15a',      'hair', 'Bob Blond',              0, 1, 41, 'hair_bob', '#e8c15a', current_date),
  ('hair_bob_v_b4432a',      'hair', 'Bob Rot',                0, 1, 42, 'hair_bob', '#b4432a', current_date),
  ('hair_bob_v_1c1c22',      'hair', 'Bob Schwarz',            0, 1, 43, 'hair_bob', '#1c1c22', current_date),
  ('hair_bun_v_e8c15a',      'hair', 'Dutt Blond',             0, 1, 44, 'hair_bun', '#e8c15a', current_date),
  -- Oberteile und Kleider
  ('top_dress',      'top', 'Kleid',          60, 1, 1000, null, null, current_date),
  ('top_dress_v_1c1c22', 'top', 'Das kleine Schwarze', 70, 1, 1001, 'top_dress', '#1c1c22', current_date),
  ('top_dress_v_2a5bd7', 'top', 'Kleid Royalblau',     65, 1, 1002, 'top_dress', '#2a5bd7', current_date),
  ('top_sundress',   'top', 'Sommerkleid',    55, 1, 1003, null, null, current_date),
  ('top_tank',       'top', 'Trägertop',      30, 1, 1004, null, null, current_date),
  ('top_tank_v_f4f4f4', 'top', 'Trägertop Weiß',  30, 1, 1005, 'top_tank', '#f4f4f4', current_date),
  ('top_tank_v_43d9ad', 'top', 'Trägertop Mint',  30, 1, 1006, 'top_tank', '#43d9ad', current_date),
  ('top_crop',       'top', 'Crop-Top',       35, 1, 1007, null, null, current_date),
  ('top_blouse',     'top', 'Bluse',          40, 1, 1008, null, null, current_date),
  -- Hosen und Röcke
  ('pants_skinny',   'pants', 'Schwarze Röhrenjeans', 45, 1, 1000, null, null, current_date),
  ('pants_mom',      'pants', 'Helle Mom-Jeans',      45, 1, 1001, null, null, current_date),
  ('pants_skirt',    'pants', 'Faltenrock',           40, 1, 1002, null, null, current_date),
  ('pants_skirt_v_c62828', 'pants', 'Faltenrock Rot', 45, 1, 1003, 'pants_skirt', '#c62828', current_date),
  ('pants_mini',     'pants', 'Jeans-Minirock',       35, 1, 1004, null, null, current_date),
  ('pants_leggings', 'pants', 'Leggings',             30, 1, 1005, null, null, current_date),
  -- Weitere Kleider und Oberteile
  ('top_dirndl',     'top', 'Dirndl',               80, 1, 1009, null, null, current_date),
  ('top_sequin',     'top', 'Glitzerkleid',        120, 3, 1010, null, null, current_date),
  ('top_leather',    'top', 'Lederjacke',           70, 1, 1011, null, null, current_date),
  ('top_knit',       'top', 'Strickpulli',          45, 1, 1012, null, null, current_date),
  ('top_knit_v_8fb3dc', 'top', 'Strickpulli Hellblau', 45, 1, 1013, 'top_knit', '#8fb3dc', current_date),
  -- Frisuren (kostenlos)
  ('hair_braids',    'hair', 'Zöpfe',               0, 1, 24, null, null, current_date),
  ('hair_curls',     'hair', 'Lange Locken',        0, 1, 25, null, null, current_date),
  ('hair_braids_v_e8c15a', 'hair', 'Zöpfe Blond',   0, 1, 45, 'hair_braids', '#e8c15a', current_date),
  ('hair_braids_v_b4432a', 'hair', 'Zöpfe Rot',     0, 1, 46, 'hair_braids', '#b4432a', current_date),
  ('hair_curls_v_e8c15a',  'hair', 'Lange Locken Blond', 0, 1, 47, 'hair_curls', '#e8c15a', current_date),
  ('hair_curls_v_b4432a',  'hair', 'Lange Locken Rot',   0, 1, 48, 'hair_curls', '#b4432a', current_date),
  ('hair_curls_v_1c1c22',  'hair', 'Lange Locken Schwarz', 0, 1, 49, 'hair_curls', '#1c1c22', current_date),
  -- Schuhe
  ('shoes_heels',    'shoes', 'High Heels',         50, 1, 1000, null, null, current_date),
  ('shoes_heels_v_1c1c22', 'shoes', 'High Heels Schwarz', 50, 1, 1001, 'shoes_heels', '#1c1c22', current_date),
  ('shoes_boots',    'shoes', 'Stiefel',            55, 1, 1002, null, null, current_date),
  ('shoes_ballet',   'shoes', 'Ballerinas',         30, 1, 1003, null, null, current_date),
  -- Kopf und Gesicht
  ('hat_headband',   'hat',  'Haarreif mit Schleife', 20, 1, 1000, null, null, current_date),
  ('hat_sunhat',     'hat',  'Sonnenhut',            45, 1, 1001, null, null, current_date),
  ('face_lashes',    'face', 'Wimpern & Lippenstift', 20, 1, 1000, null, null, current_date),
  ('face_earrings',  'face', 'Goldene Creolen',       25, 1, 1001, null, null, current_date),
  -- In der Hand
  ('extra_handbag',  'extra', 'Handtasche',           40, 1, 1000, null, null, current_date),
  ('extra_handbag_v_1c1c22', 'extra', 'Handtasche Schwarz', 40, 1, 1001, 'extra_handbag', '#1c1c22', current_date),
  ('extra_cocktail', 'extra', 'Cocktail',             35, 1, 1002, null, null, current_date)
on conflict (item) do nothing;
