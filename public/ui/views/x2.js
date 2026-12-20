// Welt (Phase 4): Lage (Krisen, Wahlen, Krypto-Regulierung, Ereignisse), Ratings, Krypto & Rohstoffe, Options-Strategien
import { S, E, esc, sc, pctS, parseNum, act, actions, $ } from '../store.js';
const { fmt, fmtE, fDate, SECTORS, EXPIRIES, RT_SCALE, OS_KINDS, osQuote } = E;
const tone = i => i <= 6 ? 'ok' : i <= 12 ? 'warn' : 'crit';
const U = () => S.UI.x2 || (S.UI.x2 = { kind: 'straddle', und: 'BTC', exp: 1, amt: '' });
const lines = a => a.length ? `<div class="lines">${a.join('')}</div>` : '<p class="empty">Gerade nichts Besonderes.</p>';
const row = (t, s, r) => `<div><span>${t}${s ? `<br><small class="fg2">${s}</small>` : ''}</span><b style="white-space:nowrap">${r || ''}</b></div>`;

export function render() {
  return `<div class="grid2"><div class="stack" style="gap:20px">
    <div><h1 class="h1">Welt</h1><p class="lead" style="margin:6px 0 0">Krisen, Wahlen, Rating-Agenturen und neue Anlageklassen – was draußen passiert und was es für dein Geld bedeutet.</p></div>
    <section class="sec"><h2>Lage</h2><div id="x2-lage"></div></section>
    <section class="sec"><h2>Rating-Agenturen</h2><div id="x2-rt"></div></section>
    <section class="sec"><h2>Krypto & Rohstoffe im Depot</h2><div id="x2-cmd"></div></section>
  </div><aside class="stack">
    <section class="sec" style="border-top:0;padding-top:0"><h2>Options-Strategien</h2><div id="x2-st"></div></section>
  </aside></div>`;
}
export function update() {
  const M = E.M, X = M.x2 || {}, out = [];
  if (X.cr) out.push(row(`Krise: ${esc(X.cr.name)} <span class="pill ${X.cr.st >= 2 ? 'crit' : 'warn'}">Stufe ${X.cr.st + 1}/${X.cr.n}</span>`, esc(X.cr.txt), `seit ${fDate(X.cr.since)}`));
  if (X.el && M.t <= X.el.until) out.push(row(`Regierung: ${esc(X.el.name)}`, 'Das Wahlergebnis verschiebt, welche Gesetzesvorhaben wahrscheinlicher werden.', `bis ${fDate(X.el.until)}`));
  if (X.cyReg) out.push(row(`Krypto-Regulierung ${X.cyReg.st === 'rumor' ? '<span class="pill warn">Gerücht</span>' : ''}`, esc(X.cyReg.txt), X.cyReg.p ? Math.round(X.cyReg.p * 100) + ' %' : ''));
  for (const ev of M.events || []) if (ev.kind === 'x2' && !ev.done) out.push(row(esc(ev.title), `${esc(ev.lab || 'Ereignis')} · Klärung ${fDate(ev.t)}`, ev.p ? Math.round(ev.p * 100) + ' %' : ''));
  $('#x2-lage').innerHTML = lines(out);
  const rt = Object.entries(X.rt || {}).filter(([k]) => k.startsWith('S:')).map(([k, v]) => row('Staat ' + esc(E.SOV_NAMES[k] || k), '', `<span class="pill ${tone(v)}">${RT_SCALE[v]}</span>`));
  const lg = (X.rl || []).slice(0, 8).map(r => row(esc(r.n), fDate(r.t), `<span class="pill ${tone(r.b)}">${RT_SCALE[r.a]} → ${RT_SCALE[r.b]}</span>`));
  $('#x2-rt').innerHTML = `<h3 class="small fg2" style="margin:0 0 6px">Staaten</h3>${lines(rt)}<h3 class="small fg2" style="margin:12px 0 6px">Letzte Änderungen</h3>${lines(lg)}<p class="note">Ein schlechteres Rating senkt die Beleihungsquote und macht Kredite teurer.</p>`;
  const hold = Object.keys(S.A.pos).map(id => E.M.inst[id]).filter(x => x && x.cls === 'cmd').map(x => { const p = S.A.pos[x.id], v = E.posValue(x.id, p), cost = v * E.cxRate(x.id); return row(esc(x.name), `${fmt(p.qty, 4)} · ${fmtE(v, 0)}`, `Lager ${fmtE(cost, 0)}/Jahr`); });
  $('#x2-cmd').innerHTML = lines(hold) + '<p class="note">Rohstoffe und Coins sind unter Markt → Rohstoffe / Krypto direkt handelbar. Lager- und Verwahrkosten werden wöchentlich abgebucht.</p>';
  const u = U(), q = osQuote(u.kind, u.und, u.exp), cands = ['BTC', 'ETH', 'GOLD', 'BRNT', 'SOL'].concat(E.byCls('stock').slice(0, 6).map(x => x.id)).filter(id => E.M.inst[id]);
  if (!$('#x2-st').dataset.on) {
    $('#x2-st').dataset.on = 1;
    $('#x2-st').innerHTML = `<div class="stack" style="gap:10px"><label class="field"><span>Strategie</span><select class="inp" id="x2-k">${Object.entries(OS_KINDS).map(([k, v]) => `<option value="${k}">${v.n}</option>`).join('')}</select></label>
      <p class="note" id="x2-kx"></p>
      <label class="field"><span>Basiswert</span><select class="inp" id="x2-u">${cands.map(id => `<option value="${id}">${esc(E.M.inst[id].name)}</option>`).join('')}</select></label>
      <label class="field"><span>Laufzeit</span><select class="inp" id="x2-e">${EXPIRIES.map((e, i) => `<option value="${i}" ${i === 1 ? 'selected' : ''}>${e.l}</option>`).join('')}</select></label>
      <label class="field"><span>Gesamtbudget (€)</span><input class="inp" id="x2-a" inputmode="decimal" placeholder="z. B. 10000"></label>
      <div id="x2-q" class="note"></div><div class="btns"><button class="btn" data-a="x2go">Strategie eröffnen</button></div></div>`;
    for (const id of ['x2-k', 'x2-u', 'x2-e']) $('#' + id).addEventListener('change', () => { const o = U(); o.kind = $('#x2-k').value; o.und = $('#x2-u').value; o.exp = +$('#x2-e').value; update(); });
  }
  $('#x2-kx').textContent = OS_KINDS[u.kind].x;
  $('#x2-q').innerHTML = q ? q.legs.map(l => `${l.cp === 'C' ? 'Call' : 'Put'} · Basispreis ${fmt(l.K, 2)} · Gewicht ${l.w}`).join('<br>') + ` · ${q.exp}` : '';
}
actions.x2go = () => { const u = U(), amt = parseNum(($('#x2-a') || {}).value || ''); act({ type: 'ostrat', kind: u.kind, und: u.und, exp: u.exp, budget: amt }); };
