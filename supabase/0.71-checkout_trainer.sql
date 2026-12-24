-- VereinsDart Pro 0.71 – Checkout-Trainer in der Trainingsstatistik.
-- Erlaubt den Modus 'checkout' (Wert = Checkout-Quote in %, 0–100) in dart_stats_training / dart_stats('add').
-- Die bestehende Funktion wird nur an der Stelle der Wertebereiche ergänzt (alles andere bleibt unverändert).

alter table public.dart_stats_training drop constraint if exists dart_stats_training_mode_check;
alter table public.dart_stats_training add constraint dart_stats_training_mode_check
  check (mode in ('x01','clock','doubles','bobs','cricket','shanghai','high','bermuda','balloons','checkout'));

do $mig$
declare def text;
begin
  def := pg_get_functiondef('public.dart_stats(text,jsonb)'::regprocedure);
  if position('m = ''checkout''' in def) = 0 then
    if position('(m = ''balloons'' and v between 0 and 90))' in def) = 0 then
      raise exception 'dart_stats: erwartete Stelle nicht gefunden – bitte Funktion prüfen';
    end if;
    def := replace(def, '(m = ''balloons'' and v between 0 and 90))',
                        '(m = ''balloons'' and v between 0 and 90)' || chr(10) || '      or (m = ''checkout'' and v between 0 and 100))');
    execute def;
  end if;
end
$mig$;
