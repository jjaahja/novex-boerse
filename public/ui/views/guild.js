// Gilden: Gründung, Einladungen, gemeinsame Kasse, Mitglieder mit Rollen, Wochenziele, Gilden-Rangliste (Logik: public/guild.js).
import { S, E, esc, parseNum, act, actions, $ } from '../store.js';
import { openReview } from './order.js';
const { fmt, fmtE, fmtBig, GUILD, ROLE, GOAL_TXT } = E;

const big = v => Math.abs(v) >= 1e6 ? fmtBig(v) + ' €' : fmtE(v, 0);
const last = {};
const put = (id, h) => {
  const el = $('#' + id); if (!el || last[id] === h) return; const a = document.activeElement;
  if (a && el.contains(a) && /INPUT|SELECT|TEXTAREA/.test(a.tagName)) return;
  const keep = {}; for (const f of el.querySelectorAll('input[id]')) keep[f.id] = f.value;
  el.innerHTML = h; last[id] = h; for (const k in keep) { const f = document.getElementById(k); if (f) f.value = keep[k]; }
};
const gOf = () => S.A && S.A.gd ? E.guildById(S.A.gd) : null;
const invs = () => (S.A && S.A.ginv || []).filter(i => E.M.t - i.t < GUILD.inviteTtl);

export function render() {
  for (const k in last) delete last[k];
  return `<div class="grid2"><div class="stack" style="gap:20px">
    <div><h1 class="h1">Gilden</h1><p class="lead" style="margin:6px 0 0">Schließe dich mit Mitspielern zusammen: gemeinsame Kasse, Wochenziele und Gilden-Punkte neben den Saisonpunkten.</p></div>
    <div id="gl-inv"></div><div id="gl-main"></div></div>
  <aside class="stack"><section class="sec" style="border-top:0;padding-top:0"><h2>Gilden-Rangliste</h2><div id="gl-rank"></div></section>
    <section class="sec"><h2>Regeln</h2><div class="lines">
      <div><span>Mitglieder</span><b>bis ${GUILD.max}</b></div><div><span>Gründung</span><b>ab ${big(GUILD.found)}</b></div>
      <div><span>Gilden-Punkte</span><b>Saisonpunkte der Mitglieder + Wochenziele</b></div>
      <div><span>Wochenziel</span><b>+${GUILD.goalGP} Punkte, alle drei +${GUILD.allGP}</b></div>
      <div><span>Einzahlen</span><b>jeder, neutral für Rendite und Liga</b></div>
      <div><span>Entnehmen</span><b>Mitglied: eigenes Guthaben · Offizier: +10 % der Kasse/Tag · Leiter: alles</b></div></div>
      <p class="note">Fremdgeld aus der Kasse zählt zum Überweisungslimit des Empfängers (5 % des Vermögens je Tag, 1 % Gebühr). Die Kasse gehört nicht zum persönlichen Vermögen.</p></section></aside></div>`;
}
export function update() {
  const A = S.A; if (!A) return; const g = gOf();
  put('gl-inv', invs().map(i => `<div class="alert"><div class="t"><b>Einladung: ${esc(i.nm)} [${esc(i.tg)}]</b>von ${esc(i.by)} – gültig bis ${E.fDate(i.t + GUILD.inviteTtl)}</div><div class="btns"><button class="btn sm" data-a="gljoin" data-g="${i.g}">Beitreten</button><button class="btn sm ghost" data-a="gldecl" data-g="${i.g}">Ablehnen</button></div></div>`).join(''));
  put('gl-main', g ? guildHTML(A, g) : foundHTML());
  const R = E.guildRank();
  put('gl-rank', R.length ? `<div class="lines">${R.map((x, i) => `<div><span>${i + 1}. <b>${esc(x.nm)}</b> <span class="small fg2">[${esc(x.tg)}] · ${x.mem.length} Mitgl.</span></span><b>${fmt(x.pts, 0)} P.</b></div>`).join('')}</div>` : '<p class="note">Noch keine Gilde gegründet.</p>');
}
function foundHTML() {
  return `<section class="sec" style="border-top:0;padding-top:0"><h2>Gilde gründen</h2><div class="row2"><label class="field"><span>Name</span><input class="inp" id="gl-nm" maxlength="${GUILD.nm[1]}" placeholder="z. B. Bullen & Bären"></label><label class="field"><span>Kürzel</span><input class="inp" id="gl-tg" maxlength="${GUILD.tg[1]}" placeholder="BUB"></label></div>
  <div class="btns" style="margin-top:8px"><button class="btn" data-a="glfound">Gründen</button></div><p class="note">Gründungsgebühr ab ${big(GUILD.found)} (geht an die Zentralbank). Danach lädst du Mitspieler ein.</p></section>`;
}
function guildHTML(A, g) {
  const me = E.memberOf(g, A.uid), lead = me.r === 'L', off = me.r !== 'M', L = E.wdLimit(g, A), mem = g.mem.slice().sort((a, b) => 'LOM'.indexOf(a.r) - 'LOM'.indexOf(b.r) || b.c - a.c);
  const goals = (g.wg || []).map(q => { const p = Math.min(1, q.tg > 0 ? q.v / q.tg : 0), v = q.k === 'dep' ? big(q.v) + ' / ' + big(q.tg) : fmt(q.v, 0) + ' / ' + fmt(q.tg, 0); return `<div><span>${q.done ? '✓ ' : ''}${GOAL_TXT[q.k]}</span><b>${v}</b></div><div class="meter"><i style="width:${p * 100}%"></i></div>`; }).join('');
  return `<section class="sec" style="border-top:0;padding-top:0"><div style="display:flex;gap:12px;align-items:baseline;flex-wrap:wrap"><h2 style="margin:0">${esc(g.nm)} <span class="small fg2">[${esc(g.tg)}]</span></h2><span class="small fg2">${ROLE[me.r]} · gegründet ${E.fDate(g.t)}</span></div>
    ${g.tx ? `<p class="note">${esc(g.tx)}</p>` : ''}
    <div class="figs"><div><span class="label">Gilden-Punkte</span><b>${fmt(g.pts, 0)}</b><span class="small fg2">${fmt(g.sp, 0)} Saison + ${fmt(g.gp, 0)} Ziele</span></div><div><span class="label">Gildenkasse</span><b>${big(g.cash)}</b><span class="small fg2">dein Guthaben ${big(me.c)}</span></div><div><span class="label">Mitglieder</span><b>${g.mem.length} / ${GUILD.max}</b></div></div>
    <h3 class="sh" style="margin-top:16px">Wochenziele</h3><div class="lines">${goals}</div>
    <h3 class="sh" style="margin-top:16px">Kasse</h3><div class="row2"><label class="field"><span>Betrag</span><input class="inp" id="gl-amt" inputmode="decimal" placeholder="z. B. 250.000"></label><div class="btns" style="align-self:end"><button class="btn sm" data-a="gldep">Einzahlen</button><button class="btn sm ghost" data-a="glwd">Entnehmen</button></div></div>
    <p class="note">Du darfst höchstens ${big(L.max)} entnehmen (eigenes Guthaben ${big(L.own)}${L.ext > 0 ? ` + ${big(L.ext)} Fremdgeld` : ''}).</p>
    <h3 class="sh" style="margin-top:16px">Mitglieder</h3><div class="lines">${mem.map(m => `<div><span>${esc(m.nm)} <span class="small fg2">${ROLE[m.r]} · eingezahlt ${big(m.c)}</span></span><b>${lead && m.r !== 'L' ? `<button class="btn sm ghost" data-a="glrole" data-u="${m.u}" data-r="${m.r === 'O' ? 'M' : 'O'}">${m.r === 'O' ? 'Zum Mitglied' : 'Zum Offizier'}</button> <button class="btn sm ghost" data-a="glrole" data-u="${m.u}" data-r="L">Leitung übergeben</button> ` : ''}${off && m.r !== 'L' && (lead || m.r === 'M') ? `<button class="btn sm ghost" data-a="glkick" data-u="${m.u}">Entfernen</button>` : ''}</b></div>`).join('')}</div>
    ${off ? `<h3 class="sh" style="margin-top:16px">Einladen</h3><div class="row2"><label class="field"><span>Spielername</span><input class="inp" id="gl-iv" placeholder="Name"></label><div class="btns" style="align-self:end"><button class="btn sm" data-a="glinv">Einladen</button></div></div>
      ${g.inv.length ? `<div class="lines">${g.inv.map(i => `<div><span>${esc(i.nm)} <span class="small fg2">eingeladen von ${esc(i.by)}</span></span><b><button class="btn sm ghost" data-a="gluninv" data-u="${i.u}">Zurückziehen</button></b></div>`).join('')}</div>` : ''}
      <div class="row2" style="margin-top:8px"><label class="field"><span>Beschreibung</span><input class="inp" id="gl-tx" maxlength="${GUILD.tx}" value="${esc(g.tx)}"></label><div class="btns" style="align-self:end"><button class="btn sm ghost" data-a="gltext">Speichern</button></div></div>` : ''}
    <h3 class="sh" style="margin-top:16px">Verlauf</h3><div class="lines">${(g.log || []).slice(0, 10).map(l => `<div><span>${esc(l[1])}</span><b class="small fg2">${E.fDate(l[0])}</b></div>`).join('') || '<div><span>–</span></div>'}</div>
    <div class="btns" style="margin-top:16px"><button class="btn sm ghost" data-a="glleave">Gilde verlassen</button>${lead ? '<button class="btn sm ghost" data-a="gldis">Gilde auflösen</button>' : ''}</div></section>`;
}
const val = id => (($('#' + id) || {}).value || '').trim();
actions.glfound = () => { const nm = val('gl-nm'), tg = val('gl-tg'); if (!nm || !tg) { S.toast('Bitte Name und Kürzel angeben.', 'dn'); return; } openReview({ title: 'Gilde gründen', lines: [['Name', esc(nm)], ['Kürzel', esc(tg.toUpperCase())], ['Gebühr', 'ab ' + fmtE(GUILD.found, 0)]], confirm: 'Gründen', run: () => act({ type: 'gfound', nm, tg }, true) }); };
actions.gljoin = el => act({ type: 'gjoin', g: +el.dataset.g });
actions.gldecl = el => act({ type: 'gdecl', g: +el.dataset.g });
actions.glinv = () => { const name = val('gl-iv'); if (name) act({ type: 'ginv', name }); };
actions.gluninv = el => act({ type: 'guninv', u: +el.dataset.u });
actions.gltext = () => act({ type: 'gtext', tx: val('gl-tx') });
actions.gldep = () => { const amt = parseNum(val('gl-amt')); if (amt > 0) act({ type: 'gdep', amt }); else S.toast('Bitte einen Betrag angeben.', 'dn'); };
actions.glwd = () => { const amt = parseNum(val('gl-amt')); if (amt > 0) act({ type: 'gwd', amt }); else S.toast('Bitte einen Betrag angeben.', 'dn'); };
actions.glrole = el => act({ type: 'grole', u: +el.dataset.u, r: el.dataset.r });
actions.glkick = el => openReview({ title: 'Mitglied entfernen', lines: [['Mitglied', esc(((gOf() || { mem: [] }).mem.find(m => m.u === +el.dataset.u) || {}).nm || '')]], confirm: 'Entfernen', run: () => act({ type: 'gkick', u: +el.dataset.u }, true) });
actions.glleave = () => openReview({ title: 'Gilde verlassen', lines: [['Hinweis', 'Deine Einlage wird dir automatisch ausgezahlt. Reicht die Kasse nicht für alle Einlagen, bekommst du deinen Anteil.']], confirm: 'Verlassen', run: () => act({ type: 'gleave' }, true) });
actions.gldis = () => openReview({ title: 'Gilde auflösen', lines: [['Kasse', 'wird nach Einzahlungen an die Mitglieder zurückgezahlt']], confirm: 'Auflösen', run: () => act({ type: 'gdis' }, true) });
