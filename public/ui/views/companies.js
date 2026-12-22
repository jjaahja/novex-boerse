// Meine Unternehmen: übernommene Firmen führen (Strategien, Quartale, Sonderdividende, Börsengang) und Übernahmeziele finden
import { S, E, mny, esc, sc, pctS, signE, act, actions, inputs, changes, $, myHolds, parseNum } from '../store.js';
import { info } from '../glossary.js';
import { openReview, refreshReview } from './order.js';
import { av } from '../parts.js';
import { tableHTML } from '../table.js';
const { fmt, fmtE, fmtBig, fmtQty, fDate, coEbit, coValue, PE_STRATS, PE_DIRS, PE_PROJ, PE_CEOS, PE_OPS, SECTORS, ipoQuote, shareOf, BID_MIN_SHARE, PK, SECTOR_PERKS, PE_DEPTH, CO_DECK, SYN_TIERS } = E;

export function render() {
  return `<div class="grid2"><div class="stack" style="gap:20px">
    <div><h1 class="h1">Unternehmen</h1><p class="lead" style="margin:6px 0 0">Kauf dich ein, übernimm die Kontrolle, steigere den Wert – und bring die Firma später zurück an die Börse.</p></div>
    <div id="co-bids"></div><div id="co-deals"></div><div id="co-list"></div>
    <section class="sec"><h2>Übernahmeziele ${info('takeover')}</h2><p class="note" style="margin:0 0 8px">Kleinere Unternehmen sind realistische Ziele. Ab ${fmt(BID_MIN_SHARE * 100, 0)} % Beteiligung kannst du in der Detailansicht ein Angebot abgeben.</p><div class="tbl" id="co-targets"></div></section>
  </div><aside class="stack">
    <section class="sec" style="border-top:0;padding-top:0"><h2>Beteiligungsstufen ${info('owner')}</h2><div class="lines">
      <div><span>1 % · Investor Relations</span><b>Tendenz vor den Zahlen</b></div>
      <div><span>5 % · Meldepflicht</span><b>Bilanz-Einblicke, Angebot möglich</b></div>
      <div><span>25 % · Sperrminorität ${info('sperrmin')}</span><b>Abstimmung über Dividende</b></div>
      <div><span>50,1 % · Kontrolle</span><b>Übernahme, Mehrheit</b></div>
      <div><span>100 % · Alleineigentum</span><b>Delisting</b></div></div></section>
    <section class="sec" id="co-acq"></section>
    <section class="sec"><h2>So läuft eine Übernahme</h2><p class="note">1. Baue über die Börse eine Beteiligung auf – große Käufe treiben den Kurs.<br>2. Gib ein Angebot mit Prämie ab ${info('premium')}. Finanzierung: Guthaben, Wertpapierkredit und LBO-Kredit ${info('lbo')}.<br>3. Zur nächsten Börseneröffnung entscheiden die Aktionäre. Der Streubesitz nimmt je nach Prämie an; Mitspieler entscheiden selbst, ob sie andienen. Aktien bei Mitspielern bekommst du nicht über die Börse – nur per Paketkauf oder wenn sie andienen.<br>4. Über 50 %: Der Streubesitz wird abgefunden. Halten Mitspieler danach keine Aktien mehr, geht das Unternehmen von der Börse; sonst bist du Mehrheitsaktionär und die Aktie bleibt notiert.<br>5. Führe es über Quartale und bring es per Börsengang zurück ${info('ipo')} – oder behalte es als Cash-Cow.</p></section>
  </aside></div>`;
}
export function update() {
  const A = S.A, M = E.M;
  const hs = myHolds(), who = new Map([[S.ME.uid, null], ...hs.map(H => [H.uid, H])]);
  const mine = (M.ma && M.ma.bids || []).filter(b => who.has(b.uid));
  $('#co-bids').innerHTML = mine.map(b => { const x = M.inst[b.id], H = who.get(b.uid); return `<div class="alert amb"><div class="t"><b>Laufendes Angebot für ${esc(x ? x.name : b.id)}${H ? ` (${esc(H.name)})` : ''}</b>${fmt(b.P, 2)} € je Aktie (+${fmt(b.prem * 100, 0)} %). Die Aktionäre entscheiden zur Börseneröffnung am ${fDate(b.until, true)}.</div></div>`; }).join('');
  $('#co-deals').innerHTML = dealsHTML(who);
  const own = A.pe.map(co => coHTML(co, null)).concat(...hs.map(H => (H.pe || []).map(co => coHTML(co, H))));
  $('#co-list').innerHTML = own.length ? own.join('') : `<section class="sec" style="border-top:0;padding-top:0"><p class="empty">Du besitzt noch kein eigenes Unternehmen. Der Weg dahin: Beteiligung aufbauen, Übernahmeangebot abgeben, Mehrheit gewinnen.</p></section>`;
  acqHTML();
  const t = E.byCls('stock').map(x => ({ x, mcap: x.shares * x.price, sh: shareOf(A, x) })).filter(r => r.mcap < 1.5e9 || r.sh >= 0.01).sort((a, b) => a.mcap - b.mcap).slice(0, 12);
  $('#co-targets').innerHTML = tableHTML({ id: 'co-t', def: { k: 'mcap', dir: 1 }, rows: t, cols: [
    { k: 'name', label: 'Unternehmen', sort: r => r.x.name, html: r => `<button class="link" data-go="i-${r.x.id}">${esc(r.x.name)}</button><br><span class="small fg2">${SECTORS[r.x.sector]}</span>` },
    { k: 'mcap', label: 'Börsenwert', num: true, sort: r => r.mcap, html: r => `${fmtBig(r.mcap)} €` },
    { k: 'cost', label: '5 % kosten etwa', num: true, sort: r => r.mcap, html: r => `${fmtBig(r.mcap * 0.05)} €` },
    { k: 'sh', label: 'Dein Anteil', num: true, sort: r => r.sh, html: r => r.sh >= 0.0001 ? fmt(r.sh * 100, 2) + ' %' : '–' }] });
}
function coHTML(co, H) {
  const hd = H ? ` data-h="${H.hid}"` : '';
  const ebit = coEbit(co), val = coValue(co), g = val - co.cost, lev = ebit > 0 ? co.debt / ebit : Infinity;
  const levTone = lev < 2.5 ? 'ok' : lev < 4.5 ? 'warn' : 'crit', st = co.st ? PE_STRATS[co.st.k] : null;
  const q = co.q.slice(-6);
  return `<section class="sec" style="border-top:0;padding-top:0">
    <div style="display:flex;align-items:center;gap:12px;margin-bottom:12px">${av({ cls: 'stock', id: co.id, name: co.name })}<div style="min-width:0"><h2 style="margin:0">${esc(co.name)}</h2><span class="small fg2">${SECTORS[co.sector]} · ${H ? `gehört ${esc(H.name)}` : 'dein Unternehmen'} seit ${fDate(co.t0)}</span></div></div>
    <div class="figs"><div><span class="label">Eigenkapitalwert</span><b>${mny(val, 0)}</b><span class="small ${sc(g)}">${signE(g, 0)} ggü. Einsatz</span></div>
      <div><span class="label">Schulden (LBO) ${info('lbo')}</span><b>${mny(co.debt, 0)}</b><span class="small"><span class="pill ${levTone}">${isFinite(lev) ? fmt(lev, 1) + ' × EBIT' : 'kein Gewinn'}</span></span></div>
      <div><span class="label">EBIT pro Jahr ${info('ebit')}</span><b>${mny(ebit, 0)}</b><span class="small fg2">Marge ${fmt(co.m * 100, 1)} %</span></div>
      <div><span class="label">Bewertung ${info('evmult')}</span><b>${fmt(co.mult, 1)} × EBIT</b><span class="small fg2">Umsatz ${fmtBig(co.rev)} € / Jahr</span></div></div>
    <div class="lines" style="margin-top:10px"><div><span>Nächster Quartalsabschluss</span><b>${fDate(co.next, true)}</b></div><div><span>Laufende Strategie</span><b>${st ? esc(st.name) + ` (Quartal ${co.st.q + 1})` : 'keine'}</b></div><div><span>Zins auf die Schulden</span><b>${fmt(co.rate * 100, 2)} %</b></div><div><span>Firmenkasse</span><b>${fmtE(co.cash || 0, 0)}</b></div></div>
    ${q.length ? `<div class="tbl" style="margin-top:12px"><table><thead><tr><th>Quartal</th><th>Umsatz</th><th>EBIT</th><th>Ausschüttung</th><th>Schulden</th><th>Wert</th></tr></thead><tbody>${q.slice().reverse().map(r => `<tr><td>${esc(r.q)}</td><td>${fmtBig(r.rev)} €</td><td class="${sc(r.ebit)}">${fmtBig(r.ebit)} €</td><td>${fmtBig(r.div)} €</td><td>${fmtBig(r.debt)} €</td><td>${fmtBig(r.val)} €</td></tr>`).join('')}</tbody></table></div>` : '<p class="note" style="margin-top:10px">Das erste Quartal unter deiner Führung läuft noch.</p>'}
    ${steerHTML(co, hd)}
    ${perkHTML(co, hd, H)}
    <h3 class="sh" style="margin-top:16px">Strategie festlegen</h3>
    <div class="btns">${Object.entries(PE_STRATS).map(([k, s]) => `<button class="btn sm ghost" data-a="costrat" data-co="${co.id}"${hd} data-v="${k}" ${co.st && k !== 'special' ? 'disabled' : ''}>${esc(s.name)}</button>`).join('')}</div>
    <h3 class="sh" style="margin-top:16px">Börsengang ${info('ipo')}</h3>
    <div class="btns">${[0.25, 0.5, 1].map(f => `<button class="btn sm ${f === 1 ? '' : 'ghost'}" data-a="coipo" data-co="${co.id}"${hd} data-v="${f}" ${co.qs < 1 ? 'disabled' : ''}>${f === 1 ? 'Komplett verkaufen' : fmt(f * 100, 0) + ' % platzieren'}</button>`).join('')}</div>
    ${co.qs < 1 ? '<p class="note" style="margin-top:6px">Möglich nach dem ersten Quartal unter deiner Führung.</p>' : ''}
  </section>`;
}
// Eigentümer der Firma: Spieler oder eine eigene Holding (dann mit „as“ im Namen der Holding)
const ownerOf = el => { const H = el.dataset.h ? S.H[+el.dataset.h] : null; return { H, O: H || S.A, as: H ? { as: H.hid } : {} }; };
actions.costrat = el => {
  const { H, O, as } = ownerOf(el), co = (O.pe || []).find(c => c.id === el.dataset.co), k = el.dataset.v, s = PE_STRATS[k]; if (!co) return;
  const lines = [['Unternehmen', esc(co.name)], ['Strategie', esc(s.name)]];
  if (k === 'special') { const add = Math.max(0, 3.5 * coEbit(co) - co.debt); lines.push(['Neue Schulden des Unternehmens', fmtE(add, 0)], [H ? `Auszahlung an ${esc(H.name)}` : 'Auszahlung an dich', fmtE(add, 0)]); }
  openReview({ title: 'Strategie beschließen', lines, totalLast: k === 'special', warn: s.desc, confirm: 'Beschließen', run: () => act(Object.assign({ type: 'strat', co: co.id, k }, as), true) });
};
actions.coipo = el => {
  const { H, O, as } = ownerOf(el), co = (O.pe || []).find(c => c.id === el.dataset.co), f = +el.dataset.v; if (!co) return; const q = ipoQuote(co, f), pnl = q.net - q.cost;
  openReview({ title: `Börsengang ${co.name}`, lines: [['Platzierte Aktien', fmt(f * 100, 0) + ' %'], ['Unternehmenswert (Eigenkapital)', fmtE(q.V, 0)], ['Ausgabepreis je Aktie', fmt(q.px, 2) + ' € (7 % Abschlag)'], ['Bankgebühren', fmtE(q.fee, 0)], ['Gewinn ggü. Einsatz', `<span class="${sc(pnl)}">${signE(pnl, 0)}</span>`], [H ? `Erlös für ${esc(H.name)}` : 'Erlös für dich', fmtE(q.net, 0)]], warn: f < 1 ? `${H ? esc(H.name) + ' behält' : 'Du behältst'} ${fmt((1 - f) * 100, 0)} % als Aktien im Depot. Das Unternehmen notiert wieder an der Börse.` : 'Du verkaufst alles. Das Unternehmen notiert wieder an der Börse.', confirm: 'An die Börse bringen', run: () => act(Object.assign({ type: 'ipo', co: co.id, frac: f }, as), true) });
};

/* ---------- Angebote & Pakete: Andienen bei laufenden Übernahmeangeboten, Paketverhandlungen ---------- */
function dealsHTML(who) {
  const M = E.M, ents = [...who.entries()].map(([uid, H]) => ({ uid, H, O: H || S.A })), rows = [];
  for (const b of (M.ma && M.ma.bids) || []) { const x = M.inst[b.id]; if (!x) continue;
    for (const { uid, H, O } of ents) { const p = O.pos[b.id]; if (String(b.uid) === String(uid) || !p || !(p.qty > 0)) continue; const tq = (b.tn || {})[String(uid)] || 0, hd = H ? ` data-h="${H.hid}"` : '';
      rows.push(`<div class="vx-card"><div class="vx-t"><b>Übernahmeangebot für ${esc(x.name)}</b><span class="pill n">${fmt(b.P, 2)} €</span></div>
        <small class="fg2">${esc(b.name)} bietet +${fmt(b.prem * 100, 0)} %. ${H ? esc(H.name) + ' hält' : 'Du hältst'} ${fmtQty(x, p.qty)} (${fmt(p.qty / x.shares * 100, 2)} %). Frist: Börseneröffnung am ${fDate(b.until, true)}.</small>
        <div class="lines"><div><span>Angedient</span><b>${tq > 0 ? fmtQty(x, tq) + ` (${fmtE(tq * b.P, 0)})` : 'nichts – du bleibst Aktionär'}</b></div></div>
        <div class="vbtns"><button class="btn sm" data-a="cotender" data-id="${b.id}"${hd} data-v="1">Alle andienen</button><button class="btn sm ghost" data-a="cotender" data-id="${b.id}"${hd} data-v="0.5">Hälfte</button><button class="btn sm ghost" data-a="cotender" data-id="${b.id}"${hd} data-v="0" ${tq > 0 ? '' : 'disabled'}>Nicht andienen</button></div></div>`); } }
  for (const o of (M.ma && M.ma.pk) || []) { const x = M.inst[o.iid]; if (!x) continue;
    const meB = who.has(o.b) || who.has(String(o.b)) ? o.b : null, meS = who.has(o.s) || who.has(String(o.s)) ? o.s : null, me = meB !== null ? meB : meS; if (me === null) continue;
    const H = who.get(me) || who.get(String(me)) || null, hd = H ? ` data-h="${H.hid}"` : '', buy = me === meB, other = buy ? o.sn : o.bn, turn = String(o.turn) === String(me), prem = o.px / x.price - 1;
    rows.push(`<div class="vx-card"><div class="vx-t"><b>Paket ${esc(x.name)}: ${buy ? 'Kauf von' : 'Verkauf an'} ${esc(other)}</b><span class="pill ${turn ? 'amb' : 'n'}">${turn ? 'du bist am Zug' : 'wartet auf ' + esc(other)}</span></div>
      <div class="lines"><div><span>Stück</span><b>${fmtQty(x, o.qty)} (${fmt(o.qty / x.shares * 100, 2)} %)</b></div><div><span>Preis je Aktie</span><b>${fmt(o.px, 2)} € <small class="${prem >= 0 ? 'up' : 'dn'}">${prem >= 0 ? '+' : ''}${fmt(prem * 100, 1)} % zum Kurs</small></b></div><div><span>Gesamt</span><b>${fmtE(o.qty * o.px, 0)}</b></div><div><span>Gültig bis</span><b>${fDate(o.exp, true)}${o.n ? ` · Runde ${o.n + 1}` : ''}</b></div>${H ? `<div><span>Für</span><b>${esc(H.name)}</b></div>` : ''}</div>
      <div class="vbtns">${turn ? `<button class="btn sm ghost" data-a="copk" data-k="dec" data-v="${o.id}"${hd}>Ablehnen</button><button class="btn sm ghost" data-a="copk" data-k="ctr" data-v="${o.id}"${hd}>Gegenangebot</button><button class="btn sm" data-a="copk" data-k="acc" data-v="${o.id}"${hd}>Annehmen</button>` : `<button class="btn sm ghost" data-a="copk" data-k="dec" data-v="${o.id}"${hd}>Zurückziehen</button>`}</div></div>`); }
  return rows.length ? `<section class="sec" style="border-top:0;padding-top:0"><h2>Angebote & Pakete</h2><div class="vx-list">${rows.join('')}</div></section>` : '';
}
actions.cotender = el => { const { O, as } = ownerOf(el), x = E.I(el.dataset.id), p = x && O.pos[x.id]; if (!p) return; const f = +el.dataset.v; act(Object.assign({ type: 'tender', id: x.id, qty: f >= 1 ? p.qty : E.roundQty(x, p.qty * f) }, as)); };
actions.copk = el => {
  const { as } = ownerOf(el), o = (E.M.ma.pk || []).find(k => k.id === el.dataset.v), k = el.dataset.k; if (!o) return; const x = E.M.inst[o.iid];
  if (k === 'dec') { el.disabled = true; act(Object.assign({ type: 'pkdec', pid: o.id }, as)); return; }
  if (k === 'acc') { const buy = String(o.b) === String((ownerOf(el).O).uid); openReview({ title: `Paket ${x.name} ${buy ? 'kaufen' : 'verkaufen'}`, lines: [['Stück', fmtQty(x, o.qty)], ['Preis je Aktie', fmt(o.px, 2) + ' €'], ...(buy ? [['Abwicklungsgebühr (0,1 %)', fmtE(o.qty * o.px * PK.fee, 0)]] : []), [buy ? 'Du zahlst' : 'Du erhältst', fmtE(o.qty * o.px * (buy ? 1 + PK.fee : 1), 0)]], warn: 'Die Aktien wechseln sofort außerbörslich den Besitzer, ohne Kurseffekt. Der Preis gilt 6 Monate als Mindestpreis für Übernahmeangebote.', confirm: 'Annehmen', doneTitle: 'Paket übertragen', run: () => act(Object.assign({ type: 'pkacc', pid: o.id }, as), true) }); return; }
  const D = S.UI.copk = { px: o.px };
  openReview({ title: `Gegenangebot ${x.name}`, body: `<label class="field"><span>Neuer Preis je Aktie (Kurs ${fmt(x.price, 2)} €, bisher ${fmt(o.px, 2)} €, erlaubt ${fmt(x.price * PK.lo, 2)}–${fmt(x.price * PK.hi, 2)} €)</span><input id="copk-p" inputmode="decimal" value="${String(o.px).replace('.', ',')}"></label>`,
    lines: () => [['Stück', fmtQty(x, o.qty)], ['Gesamt', fmtE(o.qty * D.px, 0)]], warn: `Höchstens ${PK.rounds} Runden – danach nur noch annehmen oder ablehnen.`, confirm: 'Gegenangebot senden', doneTitle: 'Gegenangebot gesendet', run: () => act(Object.assign({ type: 'pkctr', pid: o.id, px: D.px }, as), true) });
};
inputs['copk-p'] = el => { const D = S.UI.copk; if (!D) return; D.px = Math.max(0, parseNum(el.value) || 0); refreshReview(); };

/* ---------- Steuerung eigener Firmen (public/peops.js) ---------- */
function steerHTML(co, hd) {
  const dir = co.dir || 'bal', pay = co.pay === undefined ? 1 : co.pay, pj = co.pj, ceo = co.ceo && PE_CEOS[co.ceo.k], lockDir = co.dirQ === co.qs;
  const ceoLock = co.ceoQ !== undefined && co.qs - co.ceoQ < PE_OPS.ceoCool, carveLock = co.qs < 2 || (co.carveQ !== undefined && co.qs - co.carveQ < PE_OPS.carveCool), refiLock = co.refiQ !== undefined && co.qs - co.refiQ < PE_OPS.refiCool;
  return `<h3 class="sh" style="margin-top:16px">Ausrichtung & Ausschüttung</h3>
    <div class="seg">${Object.entries(PE_DIRS).map(([k, d]) => `<button data-a="pedir" data-co="${co.id}"${hd} data-v="${k}" class="${dir === k ? 'on' : ''}" ${lockDir && dir !== k ? 'disabled' : ''} title="${esc(d.desc)}">${esc(d.name)}</button>`).join('')}</div>
    <p class="small fg2" style="margin:4px 0 8px">${esc(PE_DIRS[dir].desc)}${lockDir ? ' Änderung wieder im nächsten Quartal.' : ''}</p>
    <div class="seg">${[1, 0.75, 0.5, 0.25, 0].map(p => `<button data-a="pepay" data-co="${co.id}"${hd} data-v="${p}" class="${Math.abs(pay - p) < 0.01 ? 'on' : ''}">${fmt(p * 100, 0)} %</button>`).join('')}</div>
    <p class="small fg2" style="margin:4px 0 0">Ausschüttungsquote: Der Rest tilgt Schulden (bei Zinsdeckung unter 3×) oder bleibt in der Firmenkasse und gibt etwas Wachstum.</p>
    <h3 class="sh" style="margin-top:16px">Wachstumsprojekte</h3>
    ${pj ? `<p class="note" style="margin:0">Läuft: <b>${esc(PE_PROJ[pj.k].name)}</b> (Quartal ${pj.q + 1})</p>` : `<div class="btns">${Object.entries(PE_PROJ).map(([k, d]) => `<button class="btn sm ghost" data-a="peproj" data-co="${co.id}"${hd} data-v="${k}">${esc(d.name)}</button>`).join('')}</div>`}
    <h3 class="sh" style="margin-top:16px">Management & Umbau</h3>
    <div class="lines"><div><span>CEO</span><b>${ceo ? esc(ceo.name) : 'aus der Übernahme'}</b></div></div>
    <div class="btns" style="margin-top:6px"><button class="btn sm ghost" data-a="peop" data-k="ceo" data-co="${co.id}"${hd} ${ceoLock ? 'disabled' : ''}>CEO austauschen</button><button class="btn sm ghost" data-a="peop" data-k="carve" data-co="${co.id}"${hd} ${carveLock ? 'disabled' : ''}>Geschäftsbereich verkaufen (Carve-out)</button></div>
    <h3 class="sh" style="margin-top:16px">Finanzierung</h3>
    <div class="btns"><button class="btn sm ghost" data-a="pemoney" data-k="repay" data-co="${co.id}"${hd} ${co.debt > 0 ? '' : 'disabled'}>Schulden tilgen</button><button class="btn sm ghost" data-a="pemoney" data-k="inject" data-co="${co.id}"${hd}>Kapital einlegen</button><button class="btn sm ghost" data-a="pemoney" data-k="draw" data-co="${co.id}"${hd} ${co.cash > 0 ? '' : 'disabled'}>Kasse entnehmen</button><button class="btn sm ghost" data-a="peop" data-k="refi" data-co="${co.id}"${hd} ${co.debt > 0 && !refiLock ? '' : 'disabled'}>Refinanzieren</button></div>`;
}
const coOf = el => { const o = ownerOf(el); return Object.assign(o, { co: (o.O.pe || []).find(c => c.id === el.dataset.co) }); };
const pe = (el, k, v) => { const { co, as } = coOf(el); if (!co) return; return act(Object.assign({ type: 'peact', co: co.id, k, v }, as)); };
actions.pedir = el => pe(el, 'dir', el.dataset.v);
actions.pepay = el => pe(el, 'pay', +el.dataset.v);
actions.peproj = el => {
  const { co, as } = coOf(el), k = el.dataset.v, d = PE_PROJ[k]; if (!co) return;
  const cost = k === 'exp' ? 0.08 * co.rev : k === 'bolt' ? 0.15 * coEbit(co) * co.mult : 0.04 * co.rev, fromCash = Math.min(co.cash || 0, k === 'digi' ? 0 : cost);
  openReview({ title: d.name, lines: [['Unternehmen', esc(co.name)], ['Kosten', fmtE(cost, 0)], ...(k === 'digi' ? [['Finanzierung', 'laufend aus dem Ergebnis (2 Quartale)']] : [['Aus der Firmenkasse', fmtE(fromCash, 0)], ['Neue Schulden', fmtE(cost - fromCash, 0)]])], totalLast: false, warn: d.desc, confirm: 'Starten', run: () => act(Object.assign({ type: 'peact', co: co.id, k: 'proj', v: k }, as), true) });
};
actions.peop = el => {
  const { co, as } = coOf(el), k = el.dataset.k; if (!co) return;
  if (k === 'ceo') return openReview({ title: 'CEO austauschen', lines: [['Unternehmen', esc(co.name)], ['Abfindung & Suche (1 % Umsatz)', fmtE(PE_OPS.ceoCost * co.rev, 0)]], totalLast: false, warn: `Wer kommt, entscheidet der Markt: ${Object.values(PE_CEOS).map(c => `${c.name} (${fmt(c.w * 100, 0)} %: Marge ${c.m >= 0 ? '+' : ''}${fmt(c.m * 100, 1)}, Wachstum ${c.g >= 0 ? '+' : ''}${fmt(c.g * 100, 1)} Punkte)`).join(', ')}. Nächster Wechsel frühestens nach ${PE_OPS.ceoCool} Quartalen.`, confirm: 'Austauschen', run: () => act(Object.assign({ type: 'peact', co: co.id, k }, as), true) });
  if (k === 'carve') { const ev = coEbit(co) * co.mult, pr = PE_OPS.carve * ev * (1 - PE_OPS.carveCut), rep = Math.min(pr, PE_OPS.carve * co.debt);
    return openReview({ title: 'Carve-out', lines: [['Verkaufter Anteil am Geschäft', fmt(PE_OPS.carve * 100, 0) + ' %'], ['Verkaufserlös (5 % Abschlag)', fmtE(pr, 0)], ['Davon Schuldentilgung', fmtE(rep, 0)], ['Auszahlung', fmtE(pr - rep, 0)]], warn: 'Umsatz und Einstand sinken um 20 %. Der Gewinn gegenüber dem anteiligen Einstand wird realisiert.', confirm: 'Verkaufen', run: () => act(Object.assign({ type: 'peact', co: co.id, k }, as), true) }); }
  if (k === 'refi') return openReview({ title: 'Refinanzieren', lines: [['Zinsaufschlag heute', fmt(co.spread * 100, 2) + ' %'], ['Danach', fmt(Math.max(PE_OPS.refiMin, co.spread - PE_OPS.refiCut) * 100, 2) + ' %'], ['Gebühr (1 % der Schulden)', fmtE(PE_OPS.refiFee * co.debt, 0)]], totalLast: false, warn: `Banken refinanzieren erst ab ${PE_OPS.refiCov}× Zinsdeckung, höchstens alle ${PE_OPS.refiCool} Quartale.`, confirm: 'Refinanzieren', run: () => act(Object.assign({ type: 'peact', co: co.id, k }, as), true) });
};
actions.pemoney = el => {
  const { co, as, H } = coOf(el), k = el.dataset.k; if (!co) return; const mx = k === 'repay' ? co.debt : k === 'draw' ? co.cash || 0 : Math.max(0, (H || S.A).cash);
  const D = S.UI.pem = { v: Math.round(Math.min(mx, k === 'inject' ? mx / 4 : mx)) }, T = { repay: 'Schulden aus eigenem Guthaben tilgen', inject: 'Kapital in die Firmenkasse einlegen', draw: 'Aus der Firmenkasse entnehmen' }[k];
  openReview({ title: T, body: `<label class="field"><span>Betrag (höchstens ${fmtE(mx, 0)})</span><input id="pem-v" inputmode="decimal" value="${D.v}"></label>`, lines: () => [['Unternehmen', esc(co.name)], ['Betrag', fmtE(D.v, 0)]], totalLast: false,
    warn: k === 'draw' ? 'Die Entnahme ist eine Ausschüttung aus einbehaltenen Gewinnen oder eingelegtem Kapital.' : 'Vermögensneutral: Dein Guthaben sinkt, der Eigenkapitalwert des Unternehmens steigt um denselben Betrag.', confirm: 'Bestätigen', run: () => act(Object.assign({ type: 'peact', co: co.id, k, v: D.v }, as), true) });
};
inputs['pem-v'] = el => { const D = S.UI.pem; if (!D) return; D.v = Math.max(0, parseNum(el.value) || 0); refreshReview(); };

/* ---------- Branchen-Perk, Standorte, Marke, Personal, Ereignisse (public/perks.js) ---------- */
function perkHTML(co, hd, H) {
  const P = SECTOR_PERKS[co.perk || co.sector]; if (!P) return '';
  const O = H || S.A, ctl = E.sectorControl(O, co.sector), tier = ctl >= SYN_TIERS[1] ? 2 : ctl >= SYN_TIERS[0] ? 1 : 0, cool = E.perkCool(co, 'perk', P.act.cool);
  const sites = co.sites || 1, brand = co.brand ?? 50, staff = co.staff ?? 60, ev = co.ev && CO_DECK[co.ev.k], mods = (co.pkt || []).filter(m => m.q > 0);
  const lock = (k, n) => E.perkCool(co, k, n), btn = (k, label, dis, tip) => `<button class="btn sm ghost" data-a="peperk" data-k="${k}" data-co="${co.id}"${hd} ${dis ? 'disabled' : ''} title="${esc(tip)}">${esc(label)}</button>`;
  return `<h3 class="sh" style="margin-top:16px">Branche: ${esc(P.nm)}</h3>
    <p class="small fg2" style="margin:0 0 6px">${esc(P.pd)}</p>
    <div class="lines"><div><span>Synergie im Konzern ${tier ? '' : '(noch keine)'}</span><b>${fmt(ctl * 100, 1)} % des Sektorumsatzes · Stufe ${tier} von 2${tier < 2 ? ` <small class="fg2">(Stufe ${tier + 1} ab ${fmt(SYN_TIERS[tier] * 100, 0)} %)</small>` : ''}</b></div>
      ${mods.length ? `<div><span>Laufende Effekte</span><b>${mods.map(m => `${(m.g ? (m.g > 0 ? '+' : '') + fmt(m.g * 100, 1) + ' Pkt. Wachstum ' : '') + (m.m ? (m.m > 0 ? '+' : '') + fmt(m.m * 100, 1) + ' Pkt. Marge ' : '') + (m.floor !== undefined ? 'Hedge ' : '')}(${m.q} Q.)`).join(' · ')}</b></div>` : ''}
      ${co.pipe ? `<div><span>Pipeline-Projekt</span><b>Quartal ${co.pipe.q + 1} von 3 bis zur Zulassung</b></div>` : ''}
      ${co.lend ? `<div><span>Finanziert von (Spielerbank)</span><b>${esc(co.lend.nm)} · ${fmtE(co.lend.amt, 0)}</b></div>` : ''}</div>
    <div class="btns" style="margin-top:6px">${btn('perk', P.act.nm, cool, P.act.d)}</div>
    <p class="small fg2" style="margin:4px 0 0">${esc(P.act.d)} Kosten ${fmtE(E.perkCost(co, 'perk'), 0)}${cool ? ` · wieder möglich in ${P.act.cool - (co.qs - co.pcd.perk)} Quartalen` : ''}.</p>
    <h3 class="sh" style="margin-top:16px">Standorte, Marke & Personal</h3>
    <div class="lines"><div><span>Standorte</span><b>${sites} von ${PE_DEPTH.sites.max}</b></div><div><span>Marke</span><b>${brand} / 100</b></div><div><span>Personal-Stimmung</span><b class="${staff < 30 ? 'dn' : ''}">${staff} / 100${staff < 30 ? ' – Streikgefahr' : ''}</b></div></div>
    <div class="btns" style="margin-top:6px">${btn('site', PE_DEPTH.sites.nm, sites >= PE_DEPTH.sites.max, PE_DEPTH.sites.d)}${btn('brand', PE_DEPTH.brand.nm, lock('brand', PE_DEPTH.brand.cool), PE_DEPTH.brand.d)}${btn('staff', PE_DEPTH.staff.nm, lock('staff', PE_DEPTH.staff.cool), PE_DEPTH.staff.d)}</div>
    ${ev ? `<div class="alert amb" style="margin-top:10px"><div class="t"><b>${esc(ev.t)}</b>${esc(ev.tx)}<div class="btns" style="margin-top:8px">${ev.opts.map((o, i) => `<button class="btn sm ${i === ev.def ? 'ghost' : ''}" data-a="peevt" data-co="${co.id}"${hd} data-v="${i}">${esc(o.l)}</button>`).join('')}</div><span class="small fg2">Ohne Antwort gilt: ${esc(ev.opts[ev.def].l)}.</span></div></div>` : ''}
    ${(co.evh || []).length ? `<p class="small fg2" style="margin:8px 0 0">Zuletzt: ${(co.evh || []).slice(0, 3).map(e => esc(e.tx)).join(' · ')}</p>` : ''}`;
}
actions.peperk = el => {
  const { co, as } = coOf(el), k = el.dataset.k; if (!co) return; const P = SECTOR_PERKS[co.perk || co.sector], D = k === 'perk' ? P.act : k === 'site' ? PE_DEPTH.sites : PE_DEPTH[k], c = E.perkCost(co, k);
  openReview({ title: D.nm, lines: [['Unternehmen', esc(co.name)], ['Kosten', fmtE(c, 0)], ['Aus der Firmenkasse', fmtE(Math.min(co.cash || 0, c), 0)], ['Neue Schulden', fmtE(Math.max(0, c - (co.cash || 0)), 0)]], totalLast: false, warn: D.d, confirm: 'Beschließen', run: () => act(Object.assign({ type: 'peact', co: co.id, k }, as), true) });
};
actions.peevt = el => { const { co } = coOf(el); if (co) pe(el, 'evt', +el.dataset.v); };

/* ---------- Übernahmefinanzierung durch eine Spielerbank (public/acqfin.js) ---------- */
function acqHTML() {
  const el = $('#co-acq'); if (!el) return; const A = S.A, B = ((E.M.vl && E.M.vl.banks) || []).filter(k => String(k.uid) !== String(A.uid)), cur = A.acqPref ? String(A.acqPref) : '';
  const h = `<h2>Übernahmefinanzierung</h2><p class="note" style="margin:0 0 8px">Der LBO-Teil eines Angebots kann von einer Spielerbank kommen: Sie bekommt die Zinsen und trägt das Ausfallrisiko. Sie sagt nur zu, wenn ihre Kapitalquote es zulässt.</p>
    <label class="field"><span>Finanzierer</span><select id="acq-b"><option value=""${cur ? '' : ' selected'}>Anonymer Kreditmarkt (Leitzins + 4,5 %)</option>${B.map(k => `<option value="${k.uid}"${String(k.uid) === cur ? ' selected' : ''}>${esc(k.nm)} · ${esc(k.rt || '')} · CET1 ${fmt((k.cet1 || 0) * 100, 1)} %</option>`).join('')}</select></label>
    <p class="small fg2" style="margin:4px 0 0">Zins: Leitzins + Kredit-Spread der Bank + 3 %. Die Bankfinanzierung greift, wenn das Unternehmen vollständig von der Börse genommen wird.</p>`;
  if (el._h !== h && !(document.activeElement && document.activeElement.id === 'acq-b')) { el.innerHTML = h; el._h = h; }
}
changes['acq-b'] = el => act({ type: 'acqpref', b: el.value });
