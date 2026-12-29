  // 0.76i: "Vom Thron gestoßen" – vom Datenbank-Trigger dartpro_push_arcade nach einem neuen Arcade-Ergebnis
  if (body.kind === 'arcade') {
    if (!fromDb) return json(403, { error: 'Nicht erlaubt' });
    const TITLES: Record<string, string> = { meteor: '☄️ Meteorhagel', race: '🏁 Dart-Rallye', safe: '🔐 Tresorknacker', invasion: '🐙 Scheiben-Invasion', fireworks: '🎆 Silvester-Feuerwerk', dragon: '🐉 Drachenkampf', fishing: '🎣 Tiefsee-Angeln', bomb: '💣 Bombenentschärfer', tower: '🗼 Turmbau' };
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
    const title = TITLES[row.game] || 'Arcade';
    const result = row.game === 'race' ? `${row.darts} Darts` : `${Number(row.score).toLocaleString('de-DE')} Punkte`;
    const text = scope === 'week'
      ? `${who} hat dich in der Wochen-Challenge (${title}) vom 1. Platz gestoßen – ${result}. Revanche?`
      : `${who} hat dich bei ${title} vom 1. Platz gestoßen – ${result}. Holst du dir den Thron zurück?`;
    const sent = await send([loser], 'games', { title: '👑 Vom Thron gestoßen!', body: text, tag: `arcade:${scope}:${row.game}`, url: scope === 'week' ? '/#arcade-revanche=week' : '/#arcade-revanche=' + row.game });
    return json(200, { sent });
  }

