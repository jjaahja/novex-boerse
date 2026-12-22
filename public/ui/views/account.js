// Konto: Verrechnungskonto, Zinsen, Festgeld, Kredit, Währungen, Sparpläne, Geldfluss, Orders
import { S, E, mny, esc, sc, pctS, signE, parseNum, act, actions, inputs, changes, $ } from '../store.js';
import { info } from '../glossary.js';
import { openReview } from './order.js';
import { hbHTML, hbUpdate, hbName } from './hausbank.js';
const { fmt, fmtE, fmtQty, fmtPx, dig, fDate, fTime, totals, availCash, creditLimit, lombardValue, CCYS, ccyEur, TIERS, DEPOSIT_PREMIUM, CASH_RATE_CAP, depositRate, quoteExchange, nextPlanDate, isOpen, dayStart, DAY } = E;
const TABS = [['cash', 'Geld & Zinsen'], ['credit', 'Kredit'], ['fx', 'Währungen'], ['plans', 'Sparpläne'], ['flow', 'Geldfluss'], ['risk', 'Stresstest'], ['orders', 'Orders']];
// Vermögenssteuer (wtax.js): trifft nur das freie Guthaben oberhalb des Freibetrags (Vielfaches des Medianvermögens)
const wtaxRows = A => { const w = E.wtaxInfo(A); return `<div><span>Vermögenssteuer-Freibetrag ${info('wtax')}</span><b>${fmtE(w.free, 0)}</b></div>` + (w.over > 0 ? `<div><span>Vermögenssteuer auf dein Guthaben</span><b class="dn">−${fmtE(w.year, 0)} p. a. (${fmt(w.rate * 100, 0)} %-Stufe)</b></div>` : '<div><span>Vermögenssteuer</span><b>Guthaben unter dem Freibetrag</b></div>') + (w.acc > 0 ? `<div><span>Aufgelaufen, wird zum Wochenwechsel abgebucht</span><b>${fmtE(w.acc, 0)}</b></div>` : ''); };
const CATN = { start: 'Startkapital', div: 'Dividenden', int: 'Zinsen', cpn: 'Kupons', pe: 'Ausschüttungen eigener Firmen', prize: 'Prämien & Boni', pnl: 'Realisierte Gewinne', fee: 'Gebühren', debt: 'Kreditzinsen', fx: 'Währungsgewinne', loan: 'Unternehmenskredit', ma: 'Übernahmen (Eigenanteil)', spend: 'Lizenzen & Luxus', corp: 'Kapitalmaßnahmen', duel: 'Duelle (Treuhand)', tax: 'Vermögenssteuer', casino: 'Casino', lend: 'Leihgebühren', xfer: 'Überweisungen', hold: 'Holdings (Einlagen / Entnahmen)', cap: 'Kapital der Gesellschafter' };
Object.assign(CATN, { rent: 'Mieten (Immobilien)', prop: 'Immobilien, Teams & Unterhalt', auc: 'Auktionshaus', lot: 'Lotterie & Würfel', brk: 'Broker-Gebühren', reg: 'Bußgelder (Kartellamt)' }); // Phase 3

export function render() {
  const t = S.UI.acct;
  return `<div class="stack" style="gap:20px"><h1 class="h1">Konto</h1>
    <div class="figs" id="a-figs"></div>
    <div class="seg" role="tablist">${TABS.map(x => `<button data-a="atab" data-v="${x[0]}" class="${t === x[0] ? 'on' : ''}">${x[1]}</button>`).join('')}</div>
    <div id="a-body">${body(t)}</div></div>`;
}
function body(t) {
  const A = S.A, tier = TIERS[A.tierMax || 0];
  if (t === 'cash') return `<div class="grid2"><div class="stack" style="gap:0">
    <section class="sec" style="border-top:0;padding-top:0"><h2>Zinsen auf dein Guthaben ${info('cash')}</h2><div class="lines" id="a-int"></div></section>
    <section class="sec"><h2>Festgeld ${info('festgeld')}</h2><div class="rows" id="a-deps"></div>
      <div class="stack" style="margin-top:14px"><div class="seg" role="group">${[3, 6, 12].map(m => `<button data-a="dterm" data-v="${m}" class="${(S.dterm || 3) === m ? 'on' : ''}" ${tier.terms.includes(m) ? '' : 'disabled title="Ab Stufe Aktiver Trader"'}>${m} Monate</button>`).join('')}</div>
      <label class="field"><span>Betrag (ab 100.000 €)</span><input class="inp" id="d-amt" inputmode="decimal" autocomplete="off" placeholder="z. B. 500.000"></label><div class="lines" id="d-prev"></div><button class="btn" data-a="dreview">Festgeld prüfen</button></div></section>
  </div><aside class="stack" style="gap:0"><section class="sec" style="border-top:0;padding-top:0"><h2>Einstellungen</h2><div id="a-set"></div></section><section class="sec"><h2>Hausbank & Einlagensicherung</h2><div id="a-hb"></div></section></aside></div>`;
  if (t === 'credit') return `<div class="grid2"><div class="stack" style="gap:0">
    <div id="cr-alert"></div>
    <section class="sec" style="border-top:0;padding-top:0"><h2>Wertpapierkredit ${info('credit')} <span class="sp"></span><span id="cr-tog"></span></h2><div id="cr-mon"></div></section>
    <section class="sec"><h2>Deine Sicherheiten ${info('ltv')}</h2><div id="cr-col"></div></section>
  </div><aside class="stack" style="gap:0">
    <section class="sec" style="border-top:0;padding-top:0"><h2>Unternehmenskredit ${info('acqloan')}</h2><div id="cr-acq"></div></section>
    <section class="sec"><h2>Kredit bei einer Spielerbank ${info('privloan')}</h2><div id="cr-pkf">${pkForm()}</div><div id="cr-pkl"></div></section>
    <section class="sec"><h2>So funktioniert's</h2><p class="note">Der Wertpapierkredit ist ein Dispo auf dein Depot: Kaufst du mehr, als du Guthaben hast, rutscht das Verrechnungskonto ins Minus. Zinsen werden täglich berechnet. Fallen die Kurse, sinkt der Beleihungswert – übersteigt der Kredit ihn, kommt der Margin Call ${info('margincall')}.</p></section>
  </aside></div>`;
  if (t === 'fx') return `<div class="grid2"><div class="stack"><section class="sec" style="border-top:0;padding-top:0"><h2>Fremdwährungskonten ${info('fxacc')}</h2><div class="rows" id="fx-bal"></div></section></div>
    <aside class="stack"><section class="sec" style="border-top:0;padding-top:0"><h2>Währung tauschen</h2>
      <div class="row2"><label class="field"><span>Von</span><select class="inp" id="fx-from">${['EUR', ...CCYS].map(c => `<option ${S.fxFrom === c ? 'selected' : ''}>${c}</option>`).join('')}</select></label><label class="field"><span>Nach</span><select class="inp" id="fx-to">${['EUR', ...CCYS].map(c => `<option ${(S.fxTo || 'USD') === c ? 'selected' : ''}>${c}</option>`).join('')}</select></label></div>
      <label class="field"><span>Betrag</span><input class="inp" id="fx-amt" inputmode="decimal" autocomplete="off" placeholder="0"></label><div class="lines" id="fx-prev"></div><button class="btn" data-a="fxreview">Tausch prüfen</button></section></aside></div>`;
  if (t === 'plans') {
    const opts = [['etf', 'ETFs & ETCs'], ['stock', 'Aktien'], ['fund', 'Fonds']].map(([c, l]) => `<optgroup label="${l}">${E.byCls(c).map(x => `<option value="${x.id}" ${(S.planPre || 'WLTX') === x.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</optgroup>`).join('');
    return `<div class="grid2"><div class="stack"><section class="sec" style="border-top:0;padding-top:0"><h2>Deine Sparpläne ${info('sparplan')}</h2><div class="rows" id="pl-list"></div></section></div>
      <aside class="stack"><section class="sec" style="border-top:0;padding-top:0"><h2>Neuer Sparplan</h2>
      <label class="field"><span>Wertpapier</span><select class="inp" id="pl-iid">${opts}</select></label>
      <label class="field"><span>Sparrate (€)</span><input class="inp" id="pl-amt" inputmode="decimal" value="100"></label>
      <div class="seg"><button data-a="plfreq" data-v="m" class="${(S.plFreq || 'm') === 'm' ? 'on' : ''}">Monatlich</button><button data-a="plfreq" data-v="w" class="${S.plFreq === 'w' ? 'on' : ''}">Wöchentlich</button></div>
      <label class="field"><span>${(S.plFreq || 'm') === 'm' ? 'Am Tag des Monats' : 'Am Wochentag'}</span><select class="inp" id="pl-day">${(S.plFreq || 'm') === 'm' ? [1, 5, 10, 15, 20, 25].map(d => `<option value="${d}">${d}.</option>`).join('') : [['1', 'Montag'], ['2', 'Dienstag'], ['3', 'Mittwoch'], ['4', 'Donnerstag'], ['5', 'Freitag']].map(d => `<option value="${d[0]}">${d[1]}</option>`).join('')}</select></label>
      <p class="note">Ohne Ordergebühr, auch in Bruchstücken. Fehlt Guthaben, wird die Ausführung ausgesetzt.</p>
      <button class="btn" data-a="pladd">Sparplan anlegen</button></section></aside></div>`;
  }
  if (t === 'flow') return `<div class="grid2"><div class="stack"><section class="sec" style="border-top:0;padding-top:0"><h2>Bewegungen</h2><div id="fl-list"></div></section></div><aside class="stack"><section class="sec" style="border-top:0;padding-top:0"><h2>Gezahlte Handelskosten ${info('tcost')}</h2><div id="fl-tc"></div></section><section class="sec"><h2>Summen seit Start</h2><div class="lines" id="fl-sum"></div></section></aside></div>`;
  if (t === 'risk') return `<section class="sec" style="border-top:0;padding-top:0"><h2>Stresstest für dein Depot ${info('stress')}</h2><p class="note" style="margin:0 0 10px">Was wäre, wenn …? Alle Szenarien wirken sofort und gleichzeitig auf Aktien, ETFs, Anleihen, Rohstoffe, Währungen und Hebelprodukte. Gerechnet wird nur in deinem Browser – nichts wird gehandelt.</p><div id="st-list"></div></section>`;
  return `<section class="sec" style="border-top:0;padding-top:0"><h2>Offene Orders ${info('limit')}</h2><div id="or-open"></div></section><section class="sec"><h2>Erledigte Orders</h2><div id="or-done"></div></section>`;
}
export function update() {
  const A = S.A, T = totals(A), lz = E.M.lz, lim = creditLimit(A), tier = TIERS[A.tier || 0];
  $('#a-figs').innerHTML = `<div><span class="label">Verfügbar ${info('cash')}</span><b class="${A.cash < 0 ? 'dn' : ''}">${mny(availCash(A, undefined, true))}</b><span class="small fg2">Kontostand ${fmtE(A.cash)}</span></div>
    <div><span class="label">Zinssatz ${info('leitzins')}</span><b>${fmt(lz * 100, 2)} %</b><span class="small fg2">bis ${fmtE(CASH_RATE_CAP, 0)}</span></div>
    <div><span class="label">Festgeld</span><b>${mny(T.dep)}</b><span class="small fg2">${A.deps.length} Anlage${A.deps.length === 1 ? '' : 'n'}</span></div>
    <div><span class="label">Fremdwährung</span><b>${mny(T.fxv)}</b><span class="small fg2">in Euro bewertet</span></div>`;
  const t = S.UI.acct;
  if (t === 'cash') {
    $('#a-int').innerHTML = `<div><span>Guthabenzins (${esc(hbName(A.hb))})</span><b>${fmt(E.cashRateOf(A, lz) * 100, 2)} % p. a.</b></div><div><span>Diesen Monat aufgelaufen</span><b>${fmtE(A.intAcc + CCYS.reduce((s, c) => s + A.fxAcc[c], 0))}</b></div><div><span>Gutschrift</span><b>am ersten Handelstag des Monats</b></div><div><span>Bisher erhalten</span><b>${fmtE(A.agg.int || 0)}</b></div>${wtaxRows(A)}`;
    $('#a-deps').innerHTML = A.deps.length ? A.deps.map(d => `<div class="r noav" style="cursor:default"><span><span class="nm" style="display:block">${E.fmtMoney(d.amt, 2, 1e6)} · ${d.months} Monate</span><span class="sub" style="display:block">${fmt(d.rate * 100, 2)} % p. a. · fällig ${fDate(d.end)}</span></span><span></span><span class="val"><b>+${fmtE(d.amt * d.rate * (d.end - d.start) / E.YR)}</b><small class="fg2">Zinsen bei Fälligkeit</small></span></div>`).join('') : '<p class="empty">Noch kein Festgeld. Sicherer Hafen, wenn die Märkte wackeln.</p>';
    depPrev();
    hbUpdate();
    const used = Math.max(0, -A.cash), lv = lombardValue(A);
    $('#a-set').innerHTML = `<div class="setting"><div class="t"><b>Dividenden wieder anlegen ${info('drip')}</b><small>Dividenden kaufen automatisch neue Anteile derselben Aktie.</small></div><button class="toggle ${A.drip ? 'on' : ''}" data-a="drip" aria-pressed="${A.drip}" aria-label="Dividenden wieder anlegen"></button></div>
      <div class="setting"><div class="t"><b>Wertpapierkredit ${info('credit')}</b><small>${A.credit ? `Aktiv · genutzt ${fmtE(Math.max(0, -A.cash))} von ${fmtE(lombardValue(A))}` : 'Depot beleihen, ohne zu verkaufen.'}</small></div><button class="btn sm ghost" data-a="atab" data-v="credit">Kredit-Monitor</button></div>`;
  } else if (t === 'credit') creditView(A, T);
  else if (t === 'fx') {
    $('#fx-bal').innerHTML = CCYS.map(c => { const v = A.fxc[c] * ccyEur(c), g = v - A.fxCost[c]; return `<div class="r noav" style="cursor:default"><span><span class="nm" style="display:block">${c} · ${fmt(A.fxc[c], 2)}</span><span class="sub" style="display:block">Zins ${fmt(E.rateOf(c) * 100, 2)} % p. a. · 1 ${c} = ${fmt(ccyEur(c), 4)} €</span></span><span></span><span class="val"><b>${fmtE(v)}</b>${A.fxc[c] > 0 ? `<small class="${sc(g)}">${signE(g)} Währungseffekt</small>` : '<small class="fg2">leer</small>'}</span></div>${A.fxc[c] > 0.005 ? `<div class="qmenu" style="padding-left:0"><button class="btn sm ghost" data-a="aedit" data-tg="fx" data-ref="${c}" data-id="0">${(A.auto || []).some(o => o.tg === 'fx' && o.ref === c) ? 'Stop-Loss / Take-Profit ändern' : 'Stop-Loss / Take-Profit'}</button></div>` : ''}`; }).join('') + '<p class="note" style="margin-top:10px">Auch Währungsguthaben lassen sich absichern: Fällt oder steigt der Euro-Wert der Fremdwährung auf deine Schwelle, wird automatisch in Euro zurückgetauscht.</p>';
    fxPrev();
  } else if (t === 'plans') {
    $('#pl-list').innerHTML = A.plans.length ? A.plans.map(p => { const x = E.I(p.iid); return `<div class="r noav" style="cursor:default"><span><span class="nm" style="display:block">${esc(x.name)}</span><span class="sub" style="display:block">${fmtE(p.amt)} ${p.freq === 'w' ? 'wöchentlich' : 'monatlich'} · nächste Ausführung ${fDate(p.next, true).slice(0, 9)} · ${p.runs || 0}× ausgeführt</span></span><span></span><span class="val"><button class="btn sm ghost" data-a="plrm" data-v="${p.id}">${S.confirmPlan === p.id ? 'Wirklich löschen?' : 'Löschen'}</button></span></div>`; }).join('') : '<p class="empty">Noch kein Sparplan. Schon 50 € im Monat in einen breiten ETF bauen über die Jahre ein ordentliches Vermögen auf.</p>';
  } else if (t === 'risk') { const h = stressHTML(A, T), el = $('#st-list'); if (el && el.dataset.h !== h) { el.dataset.h = h; el.innerHTML = h; }
  } else if (t === 'flow') {
    { const h = tcHTML(A), el = $('#fl-tc'); if (el && el.dataset.h !== h) { el.dataset.h = h; el.innerHTML = h; } }
    $('#fl-sum').innerHTML = Object.keys(CATN).filter(k => A.agg[k]).map(k => `<div><span>${CATN[k]}</span><b class="${k === 'start' ? '' : sc(A.agg[k])}">${signE(A.agg[k])}</b></div>`).join('') || '<p class="empty">Noch keine Bewegungen.</p>';
    $('#fl-list').innerHTML = A.flows.length ? `<div class="tbl"><table><thead><tr><th>Datum</th><th>Art</th><th>Vorgang</th><th>Betrag</th></tr></thead><tbody>${A.flows.slice(0, 80).map(f => `<tr><td>${fDate(f.t).slice(0, 6)} ${fTime(f.t)}</td><td style="text-align:left">${CATN[f.cat] || f.cat}</td><td style="text-align:left;white-space:normal">${esc(f.txt)}</td><td class="${f.cat === 'start' ? '' : sc(f.amt)}">${signE(f.amt)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="empty">Noch keine Bewegungen.</p>';
  } else {
    const row = (o, open) => { const x = E.I(o.iid); return `<tr><td>${fDate(o.t).slice(0, 6)} ${fTime(o.t)}</td><td style="text-align:left">${esc(x.name)}<br><span class="small fg2">${esc(o.note || '')}</span></td><td class="${o.side === 'buy' ? '' : ''}">${E.SIDE_LBL[o.side] || o.side}</td><td>${{ market: 'Market', limit: 'Limit', stop: 'Stop', stoplimit: 'Stop-Limit', fund: 'Fonds' }[o.otype] || o.otype}${o.limit ? ' ' + fmt(o.limit, dig(x)) : ''}${o.stop ? ' / S ' + fmt(o.stop, dig(x)) : ''}</td><td>${o.type === 'fund' && o.side === 'buy' && o.status !== 'ausgeführt' ? fmtE(o.amount) : fmtQty(x, o.qty)}</td><td>${o.status}</td>${open ? `<td><button class="btn sm ghost" data-a="ocancel" data-v="${o.id}">Löschen</button></td>` : ''}</tr>`; };
    const op = A.orders.filter(isOpen), dn = A.orders.filter(o => !isOpen(o)).slice(0, 60);
    $('#or-open').innerHTML = op.length ? `<div class="tbl"><table><thead><tr><th>Zeit</th><th>Wertpapier</th><th>Art</th><th>Typ</th><th>Menge</th><th>Status</th><th></th></tr></thead><tbody>${op.map(o => row(o, true)).join('')}</tbody></table></div>` : '<p class="empty">Keine offenen Orders.</p>';
    $('#or-done').innerHTML = dn.length ? `<div class="tbl"><table><thead><tr><th>Zeit</th><th>Wertpapier</th><th>Art</th><th>Typ</th><th>Menge</th><th>Status</th></tr></thead><tbody>${dn.map(o => row(o, false)).join('')}</tbody></table></div>` : '<p class="empty">Noch keine Orders.</p>';
  }
}
// Handelskosten: aktueller und direkter Vormonat (Monat ohne Trades → 0 €), darunter die letzten Trades mit ihren Kosten
const MON = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
function tcHTML(A) {
  const { cur, prev } = E.tradeCosts(A, E.M.t), d = new Date(E.M.t), m = d.getUTCMonth(), pm = (m + 11) % 12, sum = a => a[0] + a[1] + a[2];
  const col = (l, a) => `<div><span>${l}</span><b>${fmtE(sum(a))}</b></div><div class="small fg2" style="padding-left:10px"><span>Gebühren ${fmtE(a[0])} · Spread ${fmtE(a[1])} · Marktwirkung ${fmtE(a[2])}</span></div>`;
  const tr = A.hist.filter(h => h.fee || h.spr || h.imp).slice(0, 8);
  return `<div class="lines">${col(MON[m], cur)}${col(MON[pm], prev)}</div>` +
    (tr.length ? `<div class="lines" style="margin-top:10px">${tr.map(h => `<div><span>${fDate(h.t).slice(0, 6)} · ${esc(h.side)} ${esc(h.nm)}</span><b title="Gebühr ${fmtE(h.fee || 0)} · Spread ${fmtE(h.spr || 0)} · Marktwirkung ${fmtE(h.imp || 0)}">${fmtE((h.fee || 0) + (h.spr || 0) + (h.imp || 0))}</b></div>`).join('')}</div>` : '') +
    '<p class="note" style="margin-top:8px">Spread und Marktwirkung stecken im Kurs – gemessen am Mittelkurs bzw. fairen Wert beim Handel.</p>';
}
/* ---------- Stresstest (nur Browser): Kurse kurz schocken, Depot neu bewerten, alles zurücksetzen ---------- */
const SENS = E.SECTOR_SENS || {};
export const STRESS = [
  { id: 'crash', nm: 'Börsencrash', d: 'Aktien −20 % (je nach Beta), Rohstoffe −12 %, Gold +5 %, Flucht in Anleihen (Zinsen −0,5 Pkt.)', st: x => -0.2 * (x.beta || 1), cmd: x => x.sector === 'prec' ? 0.05 : -0.12, dy: -0.005 },
  { id: 'rate', nm: 'Zinsschock', d: 'Zinsen +2 Prozentpunkte, zinsempfindliche Branchen fallen stärker', st: x => -0.05 * ((SENS[x.sector] || {}).rate ?? 0.7), cmd: x => x.sector === 'prec' ? -0.06 : -0.03, dy: 0.02 },
  { id: 'tech', nm: 'Tech-Einbruch', d: 'Software und Halbleiter −30 %, übrige Aktien −5 %', st: x => x.sector === 'tech' || x.sector === 'semi' ? -0.3 : -0.05 * (x.beta || 1), cmd: () => 0, dy: -0.002 },
  { id: 'cmd', nm: 'Rohstoff-Crash', d: 'Rohstoffe −25 % (Gold −10 %), Energieaktien −15 %, Chemie +3 %', st: x => x.sector === 'energy' ? -0.15 : x.sector === 'chem' ? 0.03 : 0, cmd: x => x.sector === 'prec' ? -0.1 : -0.25, dy: 0 },
  { id: 'eur', nm: 'Euro +10 %', d: 'Der Euro wertet gegen alle Währungen um 10 % auf – Fremdwährung, Rohstoffe und Devisen verlieren in Euro', st: () => 0, cmd: () => 0, dy: 0, eur: 0.1 }
];
export function stressRun(A, sc) {
  const M = E.M, saved = [], U = { ...M.U }, f = new Map(), set = (x, k) => { saved.push([x, x.price, x.tri]); x.price *= k; if (x.tri) x.tri *= k; };
  try {
    const all = Object.values(M.inst), w = new Map();
    for (const x of all) if (x.comp && !x.matured) w.set(x, E.members(x)); // Gewichte vor dem Schock
    for (const x of all) { if (x.matured) continue;
      if (x.cls === 'stock') f.set(x, Math.max(0.02, 1 + sc.st(x)));
      else if (x.cls === 'cmd') f.set(x, Math.max(0.02, 1 + sc.cmd(x)));
      else if (x.cls === 'bond' && x.price > 0) f.set(x, Math.max(0.02, 1 - (x.mdur || 0) * sc.dy * (x.price + (x.acc || 0)) / x.price)); }
    for (const [x, ms] of w) { let k = 0, sw = 0; for (const { m, w: ww } of ms) { k += ww * (f.get(m) || 1); sw += ww; } f.set(x, sw > 0 ? k / sw : 1); }
    for (const [x, k] of f) if (k !== 1) set(x, k);
    if (sc.eur) { M.U.EUR *= 1 + sc.eur; for (const x of E.byCls('fx')) { saved.push([x, x.price, x.tri]); x.price = M.U[x.base] / M.U[x.quote]; } }
    const T = totals(A), ko = A.derivs.filter(p => p.kind === 'ko' && p.dir * (E.I(p.und).price - p.K) <= 0).length, debt = Math.max(0, -A.cash), lv = lombardValue(A);
    let worst = null; for (const id in A.pos) { const x = E.I(id), d = E.posValue(id, A.pos[id]) * (1 - 1 / (f.get(x) || 1)); if (!worst || d < worst[1]) worst = [x, d]; }
    return { T, ko, mc: debt > 0 && debt > lv, worst: worst && worst[1] < 0 ? worst : null };
  } finally { for (let i = saved.length - 1; i >= 0; i--) { const [x, p, tr] = saved[i]; x.price = p; if (tr !== undefined) x.tri = tr; } Object.assign(M.U, U); }
}
function stressHTML(A, T0) {
  const base = T0.total; if (!(base > 0)) return '<p class="empty">Kein Vermögen zum Durchrechnen.</p>';
  return `<div class="tbl"><table><thead><tr><th style="text-align:left">Szenario</th><th>Vermögen danach</th><th>Veränderung</th><th style="text-align:left">Folgen</th></tr></thead><tbody>${STRESS.map(z => {
    let r; try { r = stressRun(A, z); } catch { return ''; }
    const d = r.T.total - base, warn = [r.ko ? `${r.ko} Turbo${r.ko === 1 ? '' : 's'} ausgeknockt` : '', r.mc ? '<b class="dn">Margin Call</b>' : '', r.worst ? `größter Verlust: ${esc(r.worst[0].name)} ${fmtE(r.worst[1], 0)}` : ''].filter(Boolean).join(' · ') || '<span class="fg2">keine besonderen Folgen</span>';
    return `<tr><td style="text-align:left;white-space:normal"><b>${z.nm}</b><br><span class="small fg2">${z.d}</span></td><td>${fmtE(r.T.total, 0)}</td><td class="${sc(d)}">${fmtE(d, 0)}<br><small>${pctS(d / base, 1)}</small></td><td style="text-align:left;white-space:normal" class="small">${warn}</td></tr>`; }).join('')}</tbody></table></div>
    <p class="note" style="margin-top:8px">Vereinfachte Momentaufnahme: Startups, eigene Firmen, Festgeld und Luxusgüter bleiben unverändert, Orderbuch-Effekte beim Verkaufen sind nicht eingerechnet.</p>`;
}
function creditView(A, T) {
  const c = E.creditInfo(A), pct = v => fmt(v * 100, 1) + ' %', tone = c.status === 'call' || c.status === 'critical' ? 'crit' : c.status === 'warn' ? 'warn' : 'ok';
  $('#cr-tog').innerHTML = `<button class="toggle ${A.credit ? 'on' : ''}" data-a="credit" aria-pressed="${A.credit}" aria-label="Wertpapierkredit ${A.credit ? 'ausschalten' : 'einschalten'}"></button>`;
  $('#cr-alert').innerHTML = A.mc ? `<div class="alert" role="alert" style="margin-bottom:18px"><div class="t"><b>Margin Call – noch ${fmt(Math.max(0, A.mc.left) / 60, 1)} Handelsstunden</b>Dein Kredit liegt ${fmtE(A.mc.need)} über dem Beleihungswert. Verkaufe Positionen, tausche Fremdwährung oder löse Festgeld auf. Danach verkauft die Bank selbst – zuerst Werte mit niedriger Beleihungsquote.</div><button class="btn sm" data-go="home">Positionen ansehen</button></div>`
    : c.status === 'critical' || c.status === 'warn' ? `<div class="alert amb" style="margin-bottom:18px"><div class="t"><b>Dein Kredit ist ${c.status === 'critical' ? 'fast' : 'stark'} ausgelastet</b>Schon ein Kursrückgang von ${pct(c.buffer)} löst einen Margin Call aus.</div></div>` : '';
  const w = Math.min(100, (c.use || 0) * 100);
  $('#cr-mon').innerHTML = `<div class="figs"><div><span class="label">Beleihungswert ${info('lv')}</span><b>${mny(c.lv)}</b><span class="small fg2">maximaler Kredit</span></div>
      <div><span class="label">Genutzter Kredit</span><b>${mny(c.debt)}</b><span class="small fg2">${A.credit ? `frei ${fmtE(c.avail)}` : 'Kredit ausgeschaltet'}</span></div>
      <div><span class="label">Auslastung ${info('ltvuse')}</span><b class="${c.debt > 0 ? (tone === 'ok' ? '' : tone === 'warn' ? 'amb' : 'dn') : ''}">${c.debt > 0 ? (isFinite(c.use) ? pct(c.use) : '> 100 %') : '0 %'}</b><span class="small"><span class="pill ${c.debt > 0 ? tone : 'n'}">${{ none: 'kein Kredit', ok: 'entspannt', warn: 'erhöht', critical: 'kritisch', call: 'Margin Call' }[c.status]}</span></span></div>
      <div><span class="label">Zinssatz ${info('creditrate')}</span><b>${fmt(c.rate * 100, 2)} %</b><span class="small fg2">Leitzins + ${fmt((c.rate - E.M.lz) * 100, 1)} %</span></div></div>
    <div style="margin:16px 0 6px"><div class="meter big"><i class="${tone}" style="width:${w.toFixed(1)}%"></i><span class="mark" style="left:75%"></span><span class="mark" style="left:calc(100% - 2px)"></span></div>
    <div class="small fg2" style="display:flex;justify-content:space-between;margin-top:4px"><span>0 %</span><span>75 % Warnung</span><span>100 % Margin Call</span></div></div>
    <div class="lines"><div><span>Puffer bis zum Margin Call ${info('buffer')}</span><b>${c.debt > 0 ? `${pct(c.buffer)} Kursrückgang · ${fmtE(c.bufferEur)}` : '–'}</b></div>
      <div><span>Kreditzinsen pro Jahr</span><b>${fmtE(c.debt * c.rate)}</b></div>${c.lock > 0 ? `<div><span>Gesperrt für Leerverkäufe ${info('short')}</span><b>${fmtE(c.lock)}</b></div>` : ''}</div>
    <p class="note" style="margin-top:8px">${A.credit ? 'Kaufst du mehr, als du Guthaben hast, nutzt du automatisch den Kredit. Getilgt wird mit jedem Euro, der aufs Verrechnungskonto fließt.' : 'Schalte den Kredit ein, um dein Depot zu beleihen – zum Beispiel für ein Übernahmeangebot.'}</p>`;
  const rows = E.collateralRows(A);
  $('#cr-col').innerHTML = rows.length ? `<div class="lines">${rows.map(r => `<div><span style="display:block">${r.id ? `<button class="link" data-go="i-${r.id}">${esc(r.name)}</button>` : esc(r.name)}<small class="fg2" style="display:block">${fmtE(r.v, r.v >= 1e5 ? 0 : 2)} × ${fmt(r.q * 100, 0)} %${r.q === 0 ? ' – zu riskant als Sicherheit' : ''}</small></span><b>${fmtE(r.lv, r.lv >= 1e5 ? 0 : 2)}</b></div>`).join('')}<div class="tot"><span>Beleihungswert gesamt</span><b>${fmtE(rows.reduce((a, r) => a + r.lv, 0), 0)}</b></div></div>
    ${A.deps.length ? `<div class="lines" style="margin-top:10px">${A.deps.map(d => `<div><span>Festgeld ${fmtE(d.amt)} (${d.months} M.)</span><b><button class="btn sm ghost" data-a="breakdep" data-v="${d.id}">${S.confirmDep === d.id ? 'Ohne Zinsen auflösen?' : 'Vorzeitig auflösen'}</button></b></div>`).join('')}</div>` : ''}`
    : '<p class="empty">Noch keine Sicherheiten. Kaufe Anleihen, ETFs oder große Aktien – sie zählen am meisten.</p>';
  pkList(A);
  const b = E.bonity(A);
  $('#cr-acq').innerHTML = !b.unlocked ? '<p class="note">Ab der Stufe „Fondsmanager“ (25 Mio. € Vermögen) leiht dir die Bank Geld für große Vorhaben – abhängig von Vermögen, Cashflow und Bonität.</p>'
    : `<div class="lines"><div><span>Bonität ${info('bonity')}</span><b><span class="pill ${/^A/.test(b.rating) ? 'ok' : b.rating === 'BBB' ? 'n' : 'warn'}">${b.rating}</span></b></div>
      <div><span>Zins</span><b>Leitzins + ${fmt(b.spread * 100, 1)} %</b></div><div><span>Cashflow (12 Monate)</span><b>${fmtE(b.cf, 0)}</b></div><div><span>Verfügbarer Rahmen</span><b>${fmtE(b.limit, 0)}</b></div></div>
      <label class="field" style="margin-top:12px"><span>Betrag (ab 1 Mio. €)</span><input class="inp" id="ln-amt" inputmode="decimal" autocomplete="off" placeholder="z. B. 10 Mio"></label>
      <button class="btn" data-a="lnreview" style="margin-top:10px">Kredit prüfen</button>
      ${(A.loans || []).length ? `<h3 class="sh" style="margin-top:18px">Laufende Kredite</h3>${A.loans.map(l => `<div class="setting"><div class="t"><b>${fmtE(l.amt)}</b><small>Leitzins + ${fmt(l.spread * 100, 1)} % · seit ${fDate(l.t0)}</small></div><button class="btn sm ghost" data-a="lnrepay" data-v="${l.id}">Tilgen</button></div>`).join('')}` : ''}`;
}
function depPrev() {
  const box = $('#d-prev'); if (!box) return; const m = S.dterm || 3, v = parseNum(($('#d-amt') || {}).value), r = depositRate(m);
  box.innerHTML = `<div><span>Zinssatz für ${m} Monate</span><b>${fmt(r * 100, 2)} % p. a.</b></div>` + (v > 0 ? `<div><span>Zinsen bei Fälligkeit</span><b>+${fmtE(v * r * m / 12)}</b></div>` : '') + (v > availCash(S.A, undefined, true) ? '<p class="warn">Übersteigt dein freies Guthaben.</p>' : '');
}
function fxPrev() {
  const box = $('#fx-prev'); if (!box) return; const from = $('#fx-from').value, to = $('#fx-to').value, v = parseNum($('#fx-amt').value);
  if (from === to || (from !== 'EUR' && to !== 'EUR')) { box.innerHTML = '<p class="note">Getauscht wird zwischen Euro und USD, CHF oder GBP.</p>'; return; }
  const q = v > 0 ? quoteExchange(from, to, v) : null, have = from === 'EUR' ? availCash(S.A, undefined, true) : S.A.fxc[from];
  box.innerHTML = `<div><span>Verfügbar</span><b>${fmt(have, 2)} ${from}</b></div>` + (q ? `<div><span>Kurs inkl. Spread</span><b>1 EUR = ${fmt(q.rate, 4)} ${q.ccy}</b></div><div class="tot"><span>Du bekommst</span><b>${fmt(q.got, 2)} ${to}</b></div>` : '') + (v > have + 1e-9 ? '<p class="warn">Mehr als verfügbar.</p>' : '') + (!E.M.isOpen ? '<p class="warn">Getauscht wird zu Börsenzeiten (Mo–Fr 08:00–22:00).</p>' : '');
}
actions.breakdep = async el => { const id = +el.dataset.v; if (S.confirmDep !== id) { S.confirmDep = id; update(); return; } S.confirmDep = null; await act({ type: 'breakdep', id }); };
actions.lnreview = () => { const v = parseNum($('#ln-amt').value), b = E.bonity(S.A); if (!(v > 0)) { S.toast('Bitte einen Betrag eingeben.', 'dn'); return; } openReview({ title: 'Unternehmenskredit aufnehmen', lines: [['Betrag', fmtE(v)], ['Bonität', b.rating], ['Zins heute', fmt((E.M.lz + b.spread) * 100, 2) + ' % p. a. (variabel)'], ['Zinsen pro Jahr', fmtE(v * (E.M.lz + b.spread))]], warn: 'Der Kredit wird von deinem Nettovermögen abgezogen und kostet laufend Zinsen. Steigt der Leitzins, steigt auch dein Zins.', confirm: 'Kredit aufnehmen', run: () => act({ type: 'loan', amt: v }, true) }); };
actions.lnrepay = el => { const l = S.A.loans.find(k => k.id === +el.dataset.v); if (!l) return; const amt = Math.min(l.amt, Math.max(0, E.availCash(S.A, undefined, true))); if (!(amt > 0)) { S.toast('Kein freies Guthaben zum Tilgen.', 'dn'); return; } openReview({ title: 'Kredit tilgen', lines: [['Offen', fmtE(l.amt)], ['Tilgung', fmtE(amt)], ['Danach offen', fmtE(l.amt - amt)]], confirm: 'Jetzt tilgen', run: () => act({ type: 'repay', id: l.id, amt }, true) }); };
actions.atab = el => { S.UI.acct = el.dataset.v; S.rebuild(); };
actions.drip = async el => { el.disabled = true; await act({ type: 'drip', on: !S.A.drip }); };
actions.credit = async el => { el.disabled = true; await act({ type: 'credit', on: !S.A.credit }); };
actions.dterm = el => { S.dterm = +el.dataset.v; el.parentElement.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === el)); depPrev(); };
actions.dreview = () => { const m = S.dterm || 3, v = parseNum($('#d-amt').value); if (!(v > 0)) { S.toast('Bitte einen Betrag eingeben.', 'dn'); return; } openReview({ title: `Festgeld über ${m} Monate`, lines: [['Betrag', fmtE(v)], ['Zinssatz', fmt(depositRate(m) * 100, 2) + ' % p. a.'], ['Laufzeit', `${m} Monate`], ['Zinsen bei Fälligkeit', '+' + fmtE(v * depositRate(m) * m / 12)]], warn: 'Während der Laufzeit kommst du nicht an das Geld.', confirm: 'Festgeld anlegen', run: () => act({ type: 'deposit', months: m, amt: v }, true) }); };
actions.fxreview = () => { const from = $('#fx-from').value, to = $('#fx-to').value, v = parseNum($('#fx-amt').value), q = v > 0 ? quoteExchange(from, to, v) : null; if (!q) { S.toast('Bitte Betrag und Währungen prüfen.', 'dn'); return; } openReview({ title: `${from} in ${to} tauschen`, lines: [['Du gibst', `${fmt(v, 2)} ${from}`], ['Kurs inkl. Spread', `1 EUR = ${fmt(q.rate, 4)} ${q.ccy}`], ['Du bekommst', `${fmt(q.got, 2)} ${to}`]], confirm: 'Jetzt tauschen', run: () => act({ type: 'exchange', from, to, amt: v }, true) }); };
actions.plfreq = el => { S.plFreq = el.dataset.v; S.planPre = $('#pl-iid').value; S.rebuild(); };
actions.pladd = async el => { el.disabled = true; const r = await act({ type: 'plan', iid: $('#pl-iid').value, amt: parseNum($('#pl-amt').value), freq: S.plFreq || 'm', day: +$('#pl-day').value }); if (!r.ok) el.disabled = false; };
actions.plrm = async el => { const id = +el.dataset.v; if (S.confirmPlan !== id) { S.confirmPlan = id; update(); return; } S.confirmPlan = null; await act({ type: 'unplan', id }); };
actions.ocancel = async el => { el.disabled = true; await act({ type: 'cancel', id: +el.dataset.v }); };
inputs['d-amt'] = () => depPrev();
inputs['fx-amt'] = () => fxPrev();
changes['fx-from'] = el => { S.fxFrom = el.value; if (el.value !== 'EUR') { $('#fx-to').value = 'EUR'; S.fxTo = 'EUR'; } fxPrev(); };
changes['fx-to'] = el => { S.fxTo = el.value; if (el.value !== 'EUR') { $('#fx-from').value = 'EUR'; S.fxFrom = 'EUR'; } fxPrev(); };

/* ---------- Privatkredit bei einer Spielerbank (public/ploan.js) ---------- */
const pkBanks = () => ((E.M.vl && E.M.vl.banks) || []).filter(k => String(k.uid) !== String(S.A.uid));
function pkForm() {
  const L = pkBanks();
  if (!L.length) return '<p class="note">Noch gibt es keine fremde Spielerbank. Sobald ein Mitspieler eine Bank gründet, kannst du hier Geld in beliebiger Höhe anfragen.</p>';
  return `<p class="note" style="margin-top:0">Frag bei einer Spielerbank einen Kredit in beliebiger Höhe an – die Bank prüft dein Vermögen und entscheidet über Zusage und Zins. Sicherheiten brauchst du vorab nicht, aber: Zahlst du bei Fälligkeit nicht, wird gepfändet (Wertpapiere, Luxusgüter, Startup-Beteiligungen, Unternehmen).</p>
    <label class="field"><span>Bank</span><select class="inp" id="pk-b">${L.map(k => `<option value="${esc(String(k.uid))}">${esc(k.nm)} (${esc(k.own)} · CET1 ${fmt(k.cet1 * 100, 1)} %)</option>`).join('')}</select></label>
    <div class="row2"><label class="field"><span>Betrag</span><input class="inp" id="pk-amt" inputmode="decimal" autocomplete="off" placeholder="z. B. 1.000.000"></label>
      <label class="field"><span>Laufzeit</span><select class="inp" id="pk-d">${E.PL.terms.map(d => `<option value="${d}" ${d === 30 ? 'selected' : ''}>${d} Tage</option>`).join('')}</select></label></div>
    <div class="row2"><label class="field"><span>Höchstzins p. a. (%)</span><input class="inp" id="pk-r" inputmode="decimal" autocomplete="off" value="${fmt(Math.min(E.PL.rMax, (E.M.lz || 0) + 0.06) * 100, 1)}"></label>
      <label class="field"><span>Zweck (optional)</span><input class="inp" id="pk-why" maxlength="80" autocomplete="off" placeholder="z. B. Übernahme"></label></div>
    <button class="btn" data-a="pkreview" style="margin-top:6px">Anfrage prüfen</button>`;
}
function pkList(A) {
  const f = $('#cr-pkf'), sig = pkBanks().map(k => k.uid + ':' + k.nm).join('|'); // Bankenliste kommt ggf. erst nach dem Rendern → Formular dann neu aufbauen
  if (f && f._sig !== sig) { const keep = {}; for (const id of ['pk-b', 'pk-amt', 'pk-d', 'pk-r', 'pk-why']) { const e = $('#' + id); if (e) keep[id] = e.value; } f.innerHTML = pkForm(); f._sig = sig; for (const id in keep) { const e = $('#' + id); if (e && keep[id] !== '' && (e.tagName !== 'SELECT' || [...e.options].some(o => o.value === keep[id]))) e.value = keep[id]; } }
  const el = $('#cr-pkl'); if (!el) return;
  const R = ((E.M.pl && E.M.pl.list) || []).filter(o => String(o.a) === String(A.uid)), L = A.bl || [];
  const h = (R.length ? `<h3 class="sh" style="margin-top:18px">Offene Anfragen</h3>${R.map(o => `<div class="setting"><div class="t"><b>${fmtE(o.amt, 0)} bei ${esc(o.bn)}</b><small>${o.d} Tage · bis ${fmt(o.rmax * 100, 1)} % · gültig bis ${fDate(o.exp)}</small></div><button class="btn sm ghost" data-a="pkcancel" data-v="${esc(o.id)}">Zurückziehen</button></div>`).join('')}` : '')
    + (L.length ? `<h3 class="sh" style="margin-top:18px">Laufende Privatkredite</h3>${L.map(l => `<div class="setting"><div class="t"><b>${fmtE(l.amt, 0)} bei ${esc(l.bn)}</b><small>${fmt(l.r * 100, 2)} % p. a. · fällig ${fDate(l.due)}${l.od ? ` · <span class="dn">überfällig – Pfändung ab ${fDate(l.od)}</span>` : ''}</small></div><button class="btn sm ghost" data-a="pkrepay" data-v="${esc(l.id)}">Tilgen</button></div>`).join('')}` : '');
  if (el._h !== h) { el.innerHTML = h; el._h = h; }
}
actions.pkreview = () => {
  const b = ($('#pk-b') || {}).value, amt = parseNum(($('#pk-amt') || {}).value || ''), d = +(($('#pk-d') || {}).value || 30), r = parseNum(($('#pk-r') || {}).value || '') / 100, why = (($('#pk-why') || {}).value || '').trim(), B = pkBanks().find(k => String(k.uid) === String(b));
  if (!B) { S.toast('Bitte eine Bank wählen.', 'dn'); return; } if (!(amt > 0)) { S.toast('Bitte einen Betrag eingeben.', 'dn'); return; } if (!(r > 0)) { S.toast('Bitte einen Höchstzins eingeben.', 'dn'); return; }
  openReview({ title: `Kreditanfrage an ${esc(B.nm)}`, lines: [['Betrag', fmtE(amt, 0)], ['Laufzeit', `${d} Tage`], ['Höchstzins', fmt(r * 100, 2) + ' % p. a.'], ['Zinsen bis Fälligkeit (höchstens)', fmtE(amt * r * d / 365, 0)], ['Pfändbares Vermögen heute', fmtE(E.seizable(S.A), 0)]],
    warn: 'Die Bank entscheidet. Bei Fälligkeit wird automatisch von deinem Konto getilgt. Fehlt das Geld, pfändet die Bank nach einem Handelstag Nachfrist Wertpapiere, Luxusgüter, Startup-Beteiligungen und Unternehmen – bis Schuld plus 10 % Verwertung gedeckt sind.',
    confirm: 'Anfrage senden', doneTitle: 'Anfrage gesendet', run: () => act({ type: 'plreq', b: B.uid, amt, d, rmax: +r.toFixed(4), why }, true) });
};
actions.pkcancel = el => { el.disabled = true; act({ type: 'plcancel', id: el.dataset.v }); };
actions.pkrepay = el => { const l = (S.A.bl || []).find(x => x.id === el.dataset.v); if (!l) return; const amt = Math.min(l.amt, Math.max(0, S.A.cash)); if (!(amt > 0)) { S.toast('Kein Guthaben zum Tilgen.', 'dn'); return; }
  openReview({ title: `Privatkredit bei ${esc(l.bn)} tilgen`, lines: [['Offen', fmtE(l.amt, 0)], ['Tilgung', fmtE(amt, 0)], ['Danach offen', fmtE(l.amt - amt, 0)]], confirm: 'Jetzt tilgen', run: () => act({ type: 'plrepay', id: l.id, amt: +amt.toFixed(2) }, true) }); };
