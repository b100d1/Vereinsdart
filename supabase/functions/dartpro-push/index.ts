// DartPro Push: Web-Push-Meldungen (Wochen-Report, Getränke, Spielaufrufe, Zahlungsmeldungen, Schulden-Erinnerung, Vereinsabende, Geburtstage, Arcade-Thron, Trainings-Serie, Vereinsrekorde, Fernduell-Einladung, Admin-Test) und nächtliches Backup.
// Schlüssel und Geheimnis liegen im Supabase-Vault; die VAPID-Schlüssel erzeugt die Funktion beim ersten Start selbst.
import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
let cfg: { secret: string; pub: string } | null = null;

async function config() {
  if (cfg) return cfg;
  let { data } = await db.rpc('dartpro_push_config');
  if (!data?.dartpro_vapid_private) {
    const keys = webpush.generateVAPIDKeys();
    await db.rpc('dartpro_push_store_vapid', { pub: keys.publicKey, priv: keys.privateKey });
    ({ data } = await db.rpc('dartpro_push_config'));
  }
  if (!data?.dartpro_push_secret || !data?.dartpro_vapid_private) throw new Error('Push-Konfiguration unvollständig');
  webpush.setVapidDetails('https://lhqvvajuzzbtepfzwsqm.supabase.co', data.dartpro_vapid_public, data.dartpro_vapid_private);
  cfg = { secret: data.dartpro_push_secret, pub: data.dartpro_vapid_public };
  return cfg;
}

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, content-type, apikey, x-client-info', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...cors } });
const euro = (n: unknown) => Number(n || 0).toLocaleString('de-DE', { style: 'currency', currency: 'EUR' });
const berlinDay = (d: Date) => d.toLocaleDateString('sv-SE', { timeZone: 'Europe/Berlin' });
const berlinTime = (iso: string) => new Date(iso).toLocaleTimeString('de-DE', { timeZone: 'Europe/Berlin', hour: '2-digit', minute: '2-digit' });
const berlinDateTime = (iso: string) => new Date(iso).toLocaleString('de-DE', { timeZone: 'Europe/Berlin', weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

async function caller(req: Request): Promise<string | null> {
  const token = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
  if (!token) return null;
  const { data, error } = await db.auth.getUser(token);
  if (error || !data.user || data.user.is_anonymous) return null;
  return data.user.id;
}

async function isMember(req: Request): Promise<boolean> {
  const id = await caller(req);
  if (!id) return false;
  const { data: m } = await db.from('dartpro_members').select('user_id').eq('user_id', id).maybeSingle();
  return !!m;
}

async function adminId(req: Request): Promise<string | null> {
  const id = await caller(req);
  if (!id) return null;
  const { data: a } = await db.from('dartpro_admins').select('user_id').eq('user_id', id).maybeSingle();
  return a ? id : null;
}

async function claim(key: string): Promise<boolean> {
  const { error } = await db.from('dartpro_push_sent').insert({ key });
  return !error; // Schlüssel existiert schon => bereits gesendet
}

type Sub = { endpoint: string; p256dh: string; auth: string; user_id?: string };
type Pref = 'games' | 'drinks' | 'events';

async function deliver(subs: Sub[], payload: Record<string, string>, ttl = 3600) {
  let sent = 0;
  for (const s of subs) {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(payload), { TTL: ttl, urgency: 'high' });
      sent++;
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) await db.from('dartpro_push_subscriptions').delete().eq('endpoint', s.endpoint);
    }
  }
  return sent;
}

async function subsForUsers(users: string[], pref: Pref): Promise<Sub[]> {
  if (!users.length) return [];
  const { data } = await db.from('dartpro_push_subscriptions').select('endpoint,p256dh,auth,user_id').in('user_id', users).eq(pref, true);
  return data || [];
}

async function send(playerIds: number[], pref: Pref, payload: Record<string, string>) {
  const { data: members } = await db.from('dartpro_members').select('user_id').in('player_id', playerIds);
  return deliver(await subsForUsers((members || []).map((m) => m.user_id), pref), payload);
}

async function eventData(eventId: string | null) {
  const { data } = await db.rpc('dartpro_push_event_data', { p_event: eventId });
  return { events: (data?.events || []) as Array<{ id: string; owner_id: string; title: string; venue: string; starts_at: string; cancelled: boolean }>, attendance: (data?.attendance || []) as Array<{ event_id: string; user_id: string; response: string }> };
}

const BACKUP_TABLES = ['players', 'bar_log', 'dartpro_payment_reports', 'dart_club_results', 'dart_tournament_archives', 'dart_club_seasons', 'dart_club_drinks', 'dart_club_lobbies', 'dart_club_entries', 'dartpro_members', 'matches', 'dart_board_history', 'dart_tournament_boards', 'dartpro_payment_settings', 'dartpro_push_settings', 'dartpro_kasse', 'dartpro_birthdays'];

const ARCADE_TITLES: Record<string, string> = { meteor: '☄️ Meteorhagel', race: '🏁 Dart-Rallye', safe: '🔐 Tresorknacker', invasion: '🐙 Scheiben-Invasion', fireworks: '🎆 Silvester-Feuerwerk', dragon: '🐉 Drachenkampf', fishing: '🎣 Tiefsee-Angeln', bomb: '💣 Bombenentschärfer', tower: '🗼 Turmbau' };

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  if (req.method !== 'POST') return json(405, { error: 'POST erforderlich' });
  let c;
  try { c = await config(); } catch { return json(500, { error: 'Push nicht konfiguriert' }); }
  const fromDb = req.headers.get('x-dartpro-push-secret') === c.secret;
  // deno-lint-ignore no-explicit-any
  let body: any;
  try { body = await req.json(); } catch { return json(400, { error: 'Ungültige Anfrage' }); }

  if (body.kind === 'init') {
    if (!fromDb) return json(403, { error: 'Nicht erlaubt' });
    return json(200, { ok: true });
  }

  if (body.kind === 'test') {
    if (!fromDb) return json(403, { error: 'Nicht erlaubt' });
    const { data: subs } = await db.from('dartpro_push_subscriptions').select('endpoint,p256dh,auth');
    const sent = await deliver(subs || [], { title: '🎯 DartPro Push-Test', body: 'Push funktioniert – diese Meldung kam bei geschlossener App an.', tag: 'test:' + Date.now() }, 600);
    return json(200, { geraete: (subs || []).length, gesendet: sent });
  }

  if (body.kind === 'admin_test') {
    const admin = await adminId(req);
    if (!admin) return json(403, { error: 'Nur für Admins' });
    const all = body.scope === 'all';
    let q = db.from('dartpro_push_subscriptions').select('endpoint,p256dh,auth');
    if (!all) q = q.eq('user_id', admin);
    const { data: subs } = await q;
    if (!subs?.length) return json(200, { geraete: 0, gesendet: 0 });
    const sent = await deliver(subs, { title: '🎯 DartPro Push-Test', body: all ? 'Test-Meldung vom Admin an alle Geräte.' : 'Push funktioniert – diese Meldung kam bei geschlossener App an.', tag: 'test:' + Date.now() }, 600);
    return json(200, { geraete: subs.length, gesendet: sent });
  }

  if (body.kind === 'birthday') {
    if (!fromDb) return json(403, { error: 'Nicht erlaubt' });
    const [y, m, d] = berlinDay(new Date()).split('-').map(Number);
    const { data } = await db.rpc('dartpro_push_birthdays', { p_month: m, p_day: d });
    const people = (data || []) as Array<{ player_id: number; name: string; user_id: string | null }>;
    if (body.dry) return json(200, { heute: people.map((p) => p.name) });
    const { data: members } = await db.from('dartpro_members').select('user_id');
    let sent = 0;
    for (const p of people) {
      if (!(await claim(`bday:${y}-${m}-${d}:${p.player_id}`))) continue;
      const users = (members || []).map((x) => x.user_id).filter((u) => u !== p.user_id);
      sent += await deliver(await subsForUsers(users, 'events'), { title: '🎂 Geburtstag im Verein', body: `${p.name} hat heute Geburtstag. Gratuliere!`, tag: 'bday:' + p.player_id }, 12 * 3600);
    }
    return json(200, { gesendet: sent });
  }

  if (body.kind === 'drink') {
    if (!fromDb) return json(403, { error: 'Nicht erlaubt' });
    const { data: row } = await db.from('bar_log').select('id,player_id,type,amount,status,drink_label').eq('id', body.booking_id).maybeSingle();
    if (!row || row.status !== 'open' || !row.player_id) return json(404, { error: 'Keine Buchung' });
    if (!(await claim('drink:' + row.id))) return json(409, { error: 'Bereits gesendet' });
    const label = row.drink_label || (row.type === 'bier' ? 'Bier' : 'Alkoholfrei');
    const sent = await send([row.player_id], 'drinks', { title: '🍺 Getränk für dich gebucht', body: `${label} · ${euro(row.amount)}`, tag: 'drink:' + row.id });
    return json(200, { sent });
  }

  if (body.kind === 'report') {
    if (!fromDb) return json(403, { error: 'Nicht erlaubt' });
    const ids: number[] = (Array.isArray(body.booking_ids) ? body.booking_ids : []).map(Number).filter((n: number) => Number.isFinite(n)).slice(0, 200);
    if (!ids.length) return json(400, { error: 'Keine Buchungen' });
    const { data: rows } = await db.from('bar_log').select('id,player_name,amount').in('id', ids);
    if (!rows?.length) return json(404, { error: 'Keine Buchungen gefunden' });
    if (!(await claim('report:' + ids.slice().sort((a, b) => a - b).join(',')))) return json(409, { error: 'Bereits gesendet' });
    const total = rows.reduce((n, r) => n + Number(r.amount || 0), 0);
    const { data: admins } = await db.from('dartpro_admins').select('user_id');
    const subs = await subsForUsers((admins || []).map((a) => a.user_id), 'drinks');
    const sent = await deliver(subs, { title: '💶 Zahlung gemeldet', body: `${rows[0].player_name || 'Ein Spieler'}: ${euro(total)} per PayPal gemeldet. Bitte Eingang prüfen.`, tag: 'report:' + ids[0] });
    return json(200, { sent });
  }

  if (body.kind === 'event_new' || body.kind === 'event_cancel') {
    if (!fromDb) return json(403, { error: 'Nicht erlaubt' });
    const { events, attendance } = await eventData(String(body.event_id || ''));
    const ev = events[0];
    if (!ev) return json(404, { error: 'Kein Vereinsabend' });
    const when = `${berlinDateTime(ev.starts_at)}${ev.venue ? ' · ' + ev.venue : ''}`;
    if (body.kind === 'event_new') {
      if (ev.cancelled || new Date(ev.starts_at).getTime() <= Date.now()) return json(404, { error: 'Nicht mehr aktuell' });
      if (!(await claim('event_new:' + ev.id))) return json(409, { error: 'Bereits gesendet' });
      const { data: members } = await db.from('dartpro_members').select('user_id');
      const users = (members || []).map((m) => m.user_id).filter((u) => u !== ev.owner_id);
      const sent = await deliver(await subsForUsers(users, 'events'), { title: '📅 Neuer Vereinsabend', body: `${ev.title} · ${when}. Sag in der App zu oder ab.`, tag: 'event:' + ev.id });
      return json(200, { sent });
    }
    if (!ev.cancelled) return json(404, { error: 'Nicht abgesagt' });
    if (!(await claim('event_cancel:' + ev.id))) return json(409, { error: 'Bereits gesendet' });
    const users = attendance.filter((a) => a.event_id === ev.id && (a.response === 'yes' || a.response === 'maybe')).map((a) => a.user_id);
    const sent = await deliver(await subsForUsers(users, 'events'), { title: '❌ Vereinsabend abgesagt', body: `${ev.title} am ${when} wurde abgesagt.`, tag: 'event:' + ev.id });
    return json(200, { sent });
  }

  if (body.kind === 'event_reminder') {
    if (!fromDb) return json(403, { error: 'Nicht erlaubt' });
    const { events, attendance } = await eventData(null);
    const today = berlinDay(new Date());
    const todays = events.filter((e) => !e.cancelled && new Date(e.starts_at).getTime() > Date.now() && berlinDay(new Date(e.starts_at)) === today);
    const { data: members } = await db.from('dartpro_members').select('user_id');
    const users = (members || []).map((m) => m.user_id);
    const subs = await subsForUsers(users, 'events');
    const plan: Array<{ ev: typeof todays[number]; user: string; kind: 'zugesagt' | 'offen' }> = [];
    for (const ev of todays) {
      for (const user of new Set(subs.map((s) => s.user_id as string))) {
        const answer = attendance.find((a) => a.event_id === ev.id && a.user_id === user)?.response;
        if (answer === 'no') continue;
        plan.push({ ev, user, kind: answer === 'yes' ? 'zugesagt' : 'offen' });
      }
    }
    if (body.dry) return json(200, { heute: todays.map((e) => ({ titel: e.title, uhrzeit: berlinTime(e.starts_at) })), empfaenger: plan.map((p) => p.kind) });
    let sent = 0;
    for (const p of plan) {
      if (!(await claim(`event_rem:${p.ev.id}:${p.user}`))) continue;
      const payload = p.kind === 'zugesagt'
        ? { title: '🎯 Heute Vereinsabend', body: `${p.ev.title} um ${berlinTime(p.ev.starts_at)}${p.ev.venue ? ' · ' + p.ev.venue : ''}. Du bist angemeldet – bis gleich!`, tag: 'event:' + p.ev.id }
        : { title: '📅 Heute Vereinsabend – bist du dabei?', body: `${p.ev.title} um ${berlinTime(p.ev.starts_at)}${p.ev.venue ? ' · ' + p.ev.venue : ''}. Bitte in der App zu- oder absagen.`, tag: 'event:' + p.ev.id };
      sent += await deliver(subs.filter((s) => s.user_id === p.user), payload, 6 * 3600);
    }
    return json(200, { gesendet: sent });
  }

  if (body.kind === 'debt_reminder') {
    if (!fromDb) return json(403, { error: 'Nicht erlaubt' });
    const { data: settings } = await db.from('dartpro_push_settings').select('debt_reminders,debt_threshold_cents').eq('id', 1).maybeSingle();
    if (settings && settings.debt_reminders === false && !body.dry) return json(200, { uebersprungen: 'Erinnerungen ausgeschaltet' });
    const threshold = settings?.debt_threshold_cents ?? 500;
    const open: Array<{ id: number; player_id: number | null; amount: number }> = [];
    for (let offset = 0; ; offset += 1000) {
      const { data } = await db.from('bar_log').select('id,player_id,amount').eq('status', 'open').range(offset, offset + 999);
      open.push(...(data || []));
      if ((data || []).length < 1000) break;
    }
    const { data: reported } = await db.from('dartpro_payment_reports').select('booking_id');
    const reportedIds = new Set((reported || []).map((r) => r.booking_id));
    const perPlayer = new Map<number, number>();
    for (const r of open) {
      if (r.player_id == null || reportedIds.has(r.id)) continue;
      perPlayer.set(r.player_id, (perPlayer.get(r.player_id) || 0) + Math.round(Number(r.amount || 0) * 100));
    }
    const due = [...perPlayer.entries()].filter(([, cents]) => cents >= threshold);
    if (body.dry) {
      const { data: ps } = await db.from('players').select('id,name').in('id', due.map(([id]) => id));
      return json(200, { schwelle: threshold, faellig: due.map(([id, cents]) => ({ id, name: (ps || []).find((p) => p.id === id)?.name, cents })) });
    }
    const day = new Date().toISOString().slice(0, 10);
    let players = 0, sent = 0;
    for (const [pid, cents] of due) {
      if (!(await claim(`debt:${day}:${pid}`))) continue;
      const n = await send([pid], 'drinks', { title: '🍺 Offener Betrag', body: `Du hast ${euro(cents / 100)} offen. Du kannst direkt in der App per PayPal bezahlen.`, tag: 'debt:' + pid });
      if (n > 0) players++;
      sent += n;
    }
    return json(200, { spieler: players, gesendet: sent });
  }

  if (body.kind === 'backup') {
    if (!fromDb) return json(403, { error: 'Nicht erlaubt' });
    const out: Record<string, unknown[]> = {};
    const errors: string[] = [];
    for (const table of BACKUP_TABLES) {
      const rows: unknown[] = [];
      for (let offset = 0; ; offset += 1000) {
        const { data, error } = await db.from(table).select('*').range(offset, offset + 999);
        if (error) { errors.push(`${table}: ${error.message}`); break; }
        rows.push(...(data || []));
        if ((data || []).length < 1000) break;
      }
      out[table] = rows;
    }
    const file = `backup-${new Date().toISOString().slice(0, 10)}.json`;
    const blob = new Blob([JSON.stringify({ erstellt: new Date().toISOString(), tabellen: out })], { type: 'application/json' });
    const { error: upErr } = await db.storage.from('dartpro-backups').upload(file, blob, { upsert: true, contentType: 'application/json' });
    if (upErr) return json(500, { error: upErr.message });
    const { data: files } = await db.storage.from('dartpro-backups').list('', { limit: 200, sortBy: { column: 'name', order: 'desc' } });
    const old = (files || []).map((f) => f.name).filter((n) => /^backup-\d{4}-\d{2}-\d{2}\.json$/.test(n)).sort().reverse().slice(14);
    if (old.length) await db.storage.from('dartpro-backups').remove(old);
    return json(200, { datei: file, zeilen: Object.fromEntries(Object.entries(out).map(([k, v]) => [k, v.length])), fehler: errors });
  }

  if (body.kind === 'weekly') {
    if (!fromDb) return json(403, { error: 'Nicht erlaubt' });
    const { data, error } = await db.rpc('dartpro_push_weekly');
    if (error) return json(500, { error: error.message });
    const rows = (data || []) as Array<{ user_id: string; player_id: number; title: string; body: string }>;
    if (body.dry) return json(200, { empfaenger: rows.length, beispiel: rows.slice(0, 3).map((r) => r.body) });
    const day = berlinDay(new Date());
    let sent = 0;
    for (const r of rows) {
      if (!(await claim(`weekly:${day}:${r.user_id}`))) continue;
      sent += await deliver(await subsForUsers([r.user_id], 'events'), { title: r.title, body: r.body, tag: 'weekly:' + day, url: '/#trainer' }, 12 * 3600);
    }
    return json(200, { gesendet: sent });
  }

  // 0.76i: "Vom Thron gestoßen" – vom Datenbank-Trigger dartpro_push_arcade nach einem neuen Arcade-Ergebnis
  if (body.kind === 'arcade') {
    if (!fromDb) return json(403, { error: 'Nicht erlaubt' });
    const scope = body.scope === 'week' ? 'week' : 'game';
    const loser = Number(body.loser);
    const { data: row } = await db.from('dart_arcade_scores').select('id,player,game,score,darts,week').eq('id', body.score_id).maybeSingle();
    if (!row || !Number.isFinite(loser) || loser === Number(row.player)) return json(404, { error: 'Kein Ergebnis' });
    if (!(await claim(`arcade:${row.id}:${scope}`))) return json(409, { error: 'Bereits gesendet' });
    // höchstens eine Thron-Meldung pro Spieler, Spiel und Stunde (bei mehreren Überholungen hintereinander)
    const hour = new Date().toISOString().slice(0, 13);
    if (!(await claim(`arcade_h:${hour}:${loser}:${scope}:${row.game}`))) return json(200, { sent: 0, gedrosselt: true });
    const { data: ps } = await db.from('players').select('id,name').eq('id', row.player).maybeSingle();
    const who = ps?.name || 'Jemand';
    const title = ARCADE_TITLES[row.game] || 'Arcade';
    const result = row.game === 'race' ? `${row.darts} Darts` : `${Number(row.score).toLocaleString('de-DE')} Punkte`;
    const text = scope === 'week'
      ? `${who} hat dich in der Wochen-Challenge (${title}) vom 1. Platz gestoßen – ${result}. Revanche?`
      : `${who} hat dich bei ${title} vom 1. Platz gestoßen – ${result}. Holst du dir den Thron zurück?`;
    const sent = await send([loser], 'games', { title: '👑 Vom Thron gestoßen!', body: text, tag: `arcade:${scope}:${row.game}`, url: scope === 'week' ? '/#arcade-revanche=week' : '/#arcade-revanche=' + row.game });
    return json(200, { sent });
  }

  // Probe der Thron-Meldung an genau ein Konto (nur aus der Datenbank auslösbar)
  if (body.kind === 'arcade_probe') {
    if (!fromDb) return json(403, { error: 'Nicht erlaubt' });
    const user = String(body.user_id || '');
    if (!user) return json(400, { error: 'Kein Konto' });
    const { data: subs } = await db.from('dartpro_push_subscriptions').select('endpoint,p256dh,auth,user_id').eq('user_id', user);
    const sent = await deliver(subs || [], { title: '👑 Vom Thron gestoßen! (Probe)', body: 'So sieht es aus, wenn dich jemand bei ☄️ Meteorhagel vom 1. Platz stößt. Antippen öffnet die Revanche.', tag: 'arcade:probe:' + Date.now(), url: '/#arcade-revanche=meteor' }, 3600);
    return json(200, { geraete: (subs || []).length, gesendet: sent });
  }

  // 0.77: Trainings-Serie in Gefahr (täglich per Zeitplan, an Spieler mit ihrem letzten Ruhetag)
  if (body.kind === 'streak') {
    if (!fromDb) return json(403, { error: 'Nicht erlaubt' });
    const { data, error } = await db.rpc('dartpro_push_streak');
    if (error) return json(500, { error: error.message });
    const rows = (data || []) as Array<{ user_id: string; player_id: number; days: number }>;
    if (body.dry) return json(200, { empfaenger: rows.length, tage: rows.map((r) => r.days) });
    const day = berlinDay(new Date());
    let sent = 0;
    for (const r of rows) {
      if (!(await claim(`streak:${day}:${r.user_id}`))) continue;
      sent += await deliver(await subsForUsers([r.user_id], 'games'), { title: '🔥 Deine Serie ist in Gefahr!', body: `${r.days} Trainingstage in Serie – heute ist der letzte Tag: Wirf ein paar Darts (Training, Turnier oder Arcade), sonst ist die Serie weg.`, tag: 'streak', url: '/#serie' }, 6 * 3600);
    }
    return json(200, { gesendet: sent });
  }

  // 0.77: Rekord-Jagd – vom Datenbank-Trigger, wenn jemand einen Vereinsrekord bricht
  if (body.kind === 'record') {
    if (!fromDb) return json(403, { error: 'Nicht erlaubt' });
    const cats: Record<string, string> = { visit: 'höchste Aufnahme', checkout: 'höchstes Finish', avg: 'bester Average' };
    const cat = String(body.cat || '');
    const value = Number(body.value), player = Number(body.player), loser = Number(body.loser);
    if (!cats[cat] || !Number.isFinite(value) || !Number.isFinite(player) || !Number.isFinite(loser) || player === loser) return json(400, { error: 'Ungültig' });
    if (!(await claim(`record:${cat}:${value}:${player}:${loser}`))) return json(409, { error: 'Bereits gesendet' });
    const { data: ps } = await db.from('players').select('id,name').eq('id', player).maybeSingle();
    const who = ps?.name || 'Jemand';
    const shown = cat === 'avg' ? value.toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) : String(value);
    const sent = await send([loser], 'games', { title: '🏆 Vereinsrekord geknackt!', body: `${who} hat deinen Vereinsrekord geknackt: ${cats[cat]} ${shown}. Holst du ihn dir zurück?`, tag: 'record:' + cat, url: '/#rekorde' });
    return json(200, { sent });
  }

  // 0.77: Fernduell-Einladung – ein Mitglied lädt ein anderes ein (höchstens 1× pro Code und 6× pro Stunde)
  if (body.kind === 'duel_invite') {
    const uid = await caller(req);
    if (!uid) return json(403, { error: 'Bitte anmelden' });
    const { data: me } = await db.from('dartpro_members').select('player_id').eq('user_id', uid).maybeSingle();
    if (!me?.player_id) return json(403, { error: 'Nur für Mitglieder' });
    const to = Number(body.to), code = String(body.code || '');
    const start = [301, 501, 701].includes(Number(body.start)) ? Number(body.start) : 501;
    const bo = [1, 3, 5, 7].includes(Number(body.bo)) ? Number(body.bo) : 3;
    if (!Number.isFinite(to) || to === Number(me.player_id) || !/^\d{4}$/.test(code)) return json(400, { error: 'Ungültig' });
    if (!(await claim(`duel:${berlinDay(new Date())}:${code}:${to}`))) return json(409, { error: 'Schon eingeladen' });
    const hour = new Date().toISOString().slice(0, 13);
    let ok = false;
    for (let i = 1; i <= 6 && !ok; i++) ok = await claim(`duel_h:${hour}:${uid}:${i}`);
    if (!ok) return json(429, { error: 'Zu viele Einladungen – bitte später nochmal' });
    const { data: ps } = await db.from('players').select('id,name').eq('id', me.player_id).maybeSingle();
    const sent = await send([to], 'games', { title: '⚔️ Fernduell-Einladung', body: `${ps?.name || 'Ein Vereinsmitglied'} fordert dich heraus: ${start}, Best of ${bo}. Antippen zum Beitreten (Code ${code}).`, tag: 'duel:' + code, url: '/#fernduell=' + code });
    return json(200, { sent });
  }

  if (body.kind === 'game') {
    if (!(await isMember(req))) return json(403, { error: 'Nicht erlaubt' });
    const { data: m } = await db.from('matches').select('id,board,isFinished,p1_id,p2_id,p1Darts,p2Darts,p1Legs,p2Legs,board_started').eq('id', body.match_id).maybeSingle();
    if (!m || m.isFinished || !m.p1_id || !m.p2_id) return json(404, { error: 'Keine offene Partie' });
    if (m.board_started || [m.p1Darts, m.p2Darts, m.p1Legs, m.p2Legs].some((n) => Number(n) > 0)) return json(404, { error: 'Partie läuft schon' });
    if (!(await claim('match:' + m.id))) return json(409, { error: 'Bereits gesendet' });
    const { data: ps } = await db.from('players').select('id,name').in('id', [m.p1_id, m.p2_id]);
    const name = (id: number) => (ps || []).find((p) => p.id === id)?.name || 'Spieler';
    const sent = await send([m.p1_id, m.p2_id], 'games', { title: '🎯 Dein Spiel beginnt', body: `Board ${m.board}: ${name(m.p1_id)} gegen ${name(m.p2_id)}`, tag: 'match:' + m.id });
    return json(200, { sent });
  }
  return json(400, { error: 'Unbekannte Art' });
});
