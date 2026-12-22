// Phase 3 – Ansichten: Immobilien, Auktionshaus, Besitz & Teams, Broker & Aufsicht, High Roller (Lotterie, Würfel).
// Jede Ansicht ist ein eigener Block (render/update); app.js bindet sie über P3.views / P3.nav ein.
import { S, E, esc, sc, act, actions, $, parseNum, toast } from '../store.js';
import { openReview } from './order.js';
const { fmt, fmtE, fmtBig, fDate, fTime, DAY } = E;

const big = v => Math.abs(v) >= 1e7 ? fmtBig(v) + ' €' : fmtE(v, 0);
const pc = (v, d = 1) => (v > 0 ? '+' : v < 0 ? '−' : '') + fmt(Math.abs(v) * 100, d) + ' %';
const val = id => { const el = document.getElementById(id); return el ? parseNum(el.value) : NaN; };
// Nur neu zeichnen, wenn sich etwas geändert hat und gerade nicht getippt wird
function paint(sel, html) { const el = $(sel); if (!el) return; if (el.dataset.h === html) return; const ae = document.activeElement; if (ae && el.contains(ae) && (ae.tagName === 'INPUT' || ae.tagName === 'SELECT')) return; el.dataset.h = html; el.innerHTML = html; }
const spark = (h, w = 90, ht = 24) => { if (!h || h.length < 2) return ''; const lo = Math.min(...h), hi = Math.max(...h), d = hi - lo || 1, pts = h.map((v, i) => `${(i / (h.length - 1) * w).toFixed(1)},${(ht - (v - lo) / d * (ht - 2) - 1).toFixed(1)}`).join(' '); const up = h[h.length - 1] >= h[0]; return `<svg width="${w}" height="${ht}" viewBox="0 0 ${w} ${ht}" aria-hidden="true"><polyline fill="none" stroke="var(${up ? '--up' : '--dn'}, currentColor)" stroke-width="1.5" points="${pts}"/></svg>`; };
const head = (t, sub) => `<h1 class="h1" style="margin-bottom:6px">${t}</h1><p class="note" style="margin:0 0 14px">${sub}</p>`;
const go = (k, l) => `<button class="link" data-go="${k}">${l}</button>`;
const tag = t => `<span class="tag">${esc(t)}</span>`;
const run = (title, lines, warn, confirm, body) => openReview({ title, lines, warn, confirm, run: () => act(body, true) });

/* ---------- Immobilien ---------- */
const Immo = {
  render: () => `<div class="stack" style="gap:14px">${head('Immobilien', 'Acht Objekte in acht Regionen. Der Preis folgt Zinsen, Konjunktur und Inflation – die Miete kommt täglich zur Börseneröffnung. Kauf kostet 6,5 % Nebenkosten, Verkauf 2,5 % Courtage (3 % mehr innerhalb von 7 Tagen).')}<div id="im-sum"></div><div id="im-list"></div></div>`,
  update() {
    const A = S.A, M = E.M; if (!M.prop || !A) return; const rows = E.propRows(A), tot = rows.reduce((s, r) => s + r.v, 0), T = E.totals(A);
    const rent = rows.reduce((s, r) => s + (r.e ? r.v * E.propNet(r.d, r.e.pol) / 365 : 0), 0);
    paint('#im-sum', `<div class="lines"><div><span>Immobilienwert</span><b>${big(tot)}</b></div><div><span>Netto-Miete pro Tag (geschätzt)</span><b class="up">${rent ? '+' : ''}${big(rent)}</b></div><div><span>Beleihungswert (Lombard 50 %)</span><b>${big(tot * 0.5)}</b></div><div><span>Anteil am Vermögen</span><b>${T.total > 0 ? fmt(tot / T.total * 100, 1) : '–'} %</b></div></div>`);
    paint('#im-list', `<div class="rows">${rows.map(({ d, o, e, v }) => { const pol = e ? E.PROP_POL[e.pol || 'fair'] : null;
      return `<div class="item"><div class="hd"><b>${esc(d.name)}</b><span class="small fg2">${esc(d.kind)} · ${esc(d.reg)}</span></div><p>${esc(d.desc)}</p>
      <div class="hd"><span><b>${fmtE(o.p, 0)}</b> je ${esc(d.unit)} <span class="${sc(E.propMonth(d.id))} small">${pc(E.propMonth(d.id))} 30 T</span></span><span class="small fg2">Rendite netto ${fmt(E.propNet(d, 'fair') * 100, 1)} % · frei ${fmt(o.free, 0)} / ${d.supply}</span>${spark(o.h)}</div>
      ${e ? `<div class="lines" style="margin:6px 0"><div><span>Dein Bestand</span><b>${fmt(e.q, 0)} ${esc(d.unit)} · ${big(v)}</b></div><div><span>Mieten bisher</span><b class="up">${fmtE(e.inc || 0, 0)}</b></div>${e.vac > E.M.t ? `<div><span>Leerstand</span><b class="dn">keine Miete bis ${E.fDate(e.vac, true)}</b></div>` : ''}<div><span>Mietpreis-Politik</span><span class="seg sm">${Object.entries(E.PROP_POL).map(([k, P]) => `<button data-a="prpol" data-id="${d.id}" data-v="${k}" class="${(e.pol || 'fair') === k ? 'on' : ''}" title="${esc(P.desc)}">${P.name}</button>`).join('')}</span></div></div>` : ''}
      <div class="row2" style="align-items:end"><label class="field"><span>Einheiten</span><input class="inp" id="pr-q-${d.id}" inputmode="numeric" placeholder="1" value="1"></label><span class="btns"><button class="btn sm" data-a="prbuy" data-id="${d.id}">Kaufen</button>${e ? `<button class="btn sm ghost" data-a="prsell" data-id="${d.id}">Verkaufen</button>` : ''}</span></div></div>`; }).join('')}</div>`);
  }
};
actions.prbuy = el => { const d = E.propDef(el.dataset.id), q = Math.floor(val('pr-q-' + d.id)) || 1, o = E.M.prop.o[d.id], px = o.p * (1 + E.PROP_COST.impact * q / d.supply / 2), amt = px * q;
  run(d.name, [['Einheiten', fmt(q, 0) + ' × ' + d.unit], ['Kaufpreis (ca.)', fmtE(amt, 0)], ['Nebenkosten 6,5 %', fmtE(amt * E.PROP_COST.buy, 0)], ['Gesamt', fmtE(amt * (1 + E.PROP_COST.buy), 0)]], 'Immobilien sind langfristig: Kurs- und Zinsschwankungen sind möglich, Verkauf kostet 2,5 % Courtage.', 'Kaufen', { type: 'prbuy', id: d.id, q }); };
actions.prsell = el => { const d = E.propDef(el.dataset.id), e = S.A.prop[d.id], q = Math.min(e.q, Math.floor(val('pr-q-' + d.id)) || 1);
  run(d.name, [['Einheiten', fmt(q, 0)], ['Erlös (ca.)', fmtE(E.propPx(d.id) * q * (1 - E.PROP_COST.sell), 0)]], 'Courtage 2,5 % (innerhalb von 7 Tagen nach dem Kauf 5,5 %).', 'Verkaufen', { type: 'prsell', id: d.id, q }); };
actions.prpol = el => act({ type: 'prpol', id: el.dataset.id, pol: el.dataset.v });

/* ---------- Auktionshaus ---------- */
const AF = { k: 'lux' };
const timeLeft = ms => { const m = Math.max(0, Math.floor(ms / 60000)); return m >= 1440 ? `${Math.floor(m / 1440)} T ${Math.floor(m % 1440 / 60)} Std.` : m >= 60 ? `${Math.floor(m / 60)} Std. ${m % 60} Min.` : `${m} Min.`; };
function itemOpts(A) {
  if (AF.k === 'lux') return E.LUX.filter(it => (A.lux[it.id] || 0) > 0).map(it => `<option value="${it.id}">${esc(it.name)} (${A.lux[it.id]}×)</option>`).join('');
  if (AF.k === 'pos') return Object.keys(A.pos).filter(id => E.M.inst[id] && E.M.inst[id].cls === 'stock').map(id => `<option value="${id}">${esc(E.M.inst[id].name)} (${fmt(A.pos[id].qty, 0)} Stk.)</option>`).join('');
  return (A.pe || []).map(c => `<option value="${esc(c.id)}">${esc(c.name)} (${big(E.coValue(c))})</option>`).join('');
}
const Auction = {
  render: () => `<div class="stack" style="gap:14px">${head('Auktionshaus', 'Versteigere Sammlerstücke, Aktienpakete und eigene Unternehmen an Mitspieler – oft zu besseren Preisen als der 80-%-Rückkauf der Bank. Gebühren: Einlieferung 0,5 % vom Mindestgebot, Provision 4 % vom Zuschlag, Aufgeld 2 % für den Käufer. Gebote werden reserviert; in den letzten 5 Minuten verlängert jedes Gebot die Auktion. Preisband um den Richtwert: Aktienpakete 80–120 %, alles andere 80–200 %.')}<div id="au-list"></div><section class="sec"><h2>Etwas einliefern</h2><div id="au-form"></div></section><section class="sec"><h2>Zuletzt zugeschlagen</h2><div id="au-done"></div></section></div>`,
  update() {
    const A = S.A, M = E.M, a = M.auc; if (!a || !A) return; const now = M.t;
    paint('#au-list', a.list.length ? `<div class="rows">${a.list.map(o => { const mine = o.s === A.uid, lead = o.hu === A.uid, min = E.aucMin(o), ref = E.aucRef(o);
      return `<div class="item"><div class="hd"><b>${esc(o.nm)}</b>${lead ? tag('du führst') : ''}${mine ? tag('deine') : ''}<span class="small fg2">von ${esc(o.sn)}</span></div>
      <div class="hd"><span>${o.hb ? `Höchstgebot <b>${fmtE(o.hb, 0)}</b> (${esc(o.hn)}, ${o.n} Gebote)` : `Mindestgebot <b>${fmtE(o.p0, 0)}</b>`}</span><span class="small fg2">Richtwert ${big(ref)} · noch ${timeLeft(o.exp - now)}</span></div>
      ${mine ? (o.hu ? '' : `<button class="btn sm ghost" data-a="auccancel" data-id="${o.id}">Zurückziehen</button>`) : `<div class="row2" style="align-items:end"><label class="field"><span>Dein Gebot (min. ${fmtE(min, 0)})</span><input class="inp" id="au-b-${o.id}" inputmode="decimal" value="${Math.ceil(min)}"></label><button class="btn sm" data-a="aucbid" data-id="${o.id}">Bieten</button></div>`}</div>`; }).join('')}</div>` : '<p class="note">Gerade läuft keine Auktion. Liefere selbst etwas ein.</p>');
    paint('#au-form', `<div class="seg" role="group">${[['lux', 'Sammlerstück'], ['pos', 'Aktienpaket'], ['pe', 'Eigene Firma']].map(([k, l]) => `<button data-a="aufk" data-v="${k}" class="${AF.k === k ? 'on' : ''}">${l}</button>`).join('')}</div>
      <div class="row2" style="margin-top:8px"><label class="field"><span>Ware</span><select class="inp" id="au-it">${itemOpts(A) || '<option value="">– nichts vorhanden –</option>'}</select></label>${AF.k === 'pos' ? '<label class="field"><span>Stück</span><input class="inp" id="au-q" inputmode="decimal" placeholder="Anzahl"></label>' : ''}
      <label class="field"><span>Mindestgebot (€)</span><input class="inp" id="au-p0" inputmode="decimal" placeholder="z. B. 5 Mio"></label><label class="field"><span>Laufzeit</span><select class="inp" id="au-h">${E.AUC.durs.map(h => `<option value="${h}" ${h === 24 ? 'selected' : ''}>${h} Std.</option>`).join('')}</select></label></div>
      <button class="btn sm" data-a="auclist" style="margin-top:8px">Einliefern</button>`);
    paint('#au-done', a.done.length ? `<div class="rows">${a.done.map(d => `<div class="r noav"><span><span class="nm">${esc(d.nm)}</span><span class="sub">${d.px ? `an ${esc(d.hn)} von ${esc(d.sn)} · ${fDate(d.t)}` : 'ohne Gebot beendet'}</span></span><span></span><span class="val">${d.px ? fmtE(d.px, 0) : '–'}</span></div>`).join('')}</div>` : '<p class="note">Noch keine Zuschläge.</p>');
  }
};
actions.aufk = el => { AF.k = el.dataset.v; const f = $('#au-form'); if (f) delete f.dataset.h; S.redraw(); };
actions.aucbid = el => { const amt = val('au-b-' + el.dataset.id); run('Gebot abgeben', [['Gebot', fmtE(amt, 0)], ['Aufgeld 2 %', fmtE(amt * 0.02, 0)], ['Reserviert', fmtE(amt * 1.02, 0)]], 'Das Geld wird reserviert und bei Überbieten zurückgebucht. Bei Zuschlag fällt das Aufgeld an.', 'Bieten', { type: 'aucbid', id: el.dataset.id, amt }); };
actions.auccancel = el => act({ type: 'auccancel', id: el.dataset.id });
actions.auclist = () => { const body = { type: 'auclist', k: AF.k, it: $('#au-it').value, q: AF.k === 'pos' ? val('au-q') : 1, p0: val('au-p0'), h: +$('#au-h').value }; if (!body.it) return toast('Nichts zum Einliefern ausgewählt.', 'dn');
  run('Einliefern', [['Ware', $('#au-it').selectedOptions[0].textContent], ['Mindestgebot', fmtE(body.p0, 0)], ['Einlieferungsgebühr 0,5 %', fmtE(body.p0 * 0.005, 0)], ['Laufzeit', body.h + ' Std.']], 'Die Ware liegt bis zum Ende im Treuhandlager. Ohne Gebot bekommst du sie zurück, die Gebühr verfällt.', 'Einliefern', body); };

/* ---------- Besitz & Teams ---------- */
const Own = {
  render: () => `<div class="stack" style="gap:14px">${head('Besitz & Teams', 'Sportvereine, Stiftungen, Museen und Raumfahrt: Prestige statt Rendite. Sammlerstücke und Institutionen kaufst du unter ' + 'Fortschritt → Luxus; hier siehst du dein Prestige und führst Sportteams wie kleine Firmen.')}<div id="ow-pre"></div><section class="sec"><h2>Sportteams</h2><div id="ow-tm"></div></section></div>`,
  update() {
    const A = S.A, M = E.M; if (!A || !M.l2) return; const pp = E.prestige(A), rk = E.prestigeRank(pp), nx = E.PRESTIGE.find(x => x.min > pp), T = E.totals(A);
    const mine = E.LUX2.filter(it => (A.lux[it.id] || 0) > 0), up = mine.reduce((s, it) => s + (it.up || 0) * it.price * A.lux[it.id], 0), inc = mine.reduce((s, it) => s + (it.inc || 0) * it.price * A.lux[it.id], 0);
    paint('#ow-pre', `<div class="lines"><div><span>Prestige</span><b>${fmt(pp, 0)} · ${esc(rk.name)}${nx ? ` <span class="fg2 small">(nächster Rang ab ${fmt(nx.min, 0)})</span>` : ''}</b></div><div><span>Luxus & Sammlung (Buchwert 80 %)</span><b>${big(T.lux)}</b></div><div><span>Teams & Immobilien</span><b>${big(T.prop)}</b></div><div><span>Unterhalt pro Jahr</span><b class="${up ? 'dn' : ''}">${up ? '−' : ''}${big(up)}</b></div>${inc ? `<div><span>Erträge pro Jahr</span><b class="up">+${big(inc)}</b></div>` : ''}</div>
      ${mine.length ? `<p class="note">${mine.map(it => esc(it.name) + (A.lux[it.id] > 1 ? ' ×' + A.lux[it.id] : '')).join(' · ')}</p>` : ''}<p>${go('fortschritt', 'Luxus & Erfolge ansehen ›')}</p>`);
    const season = M.l2.season; paint('#ow-tm', `<p class="note">Saison ${season.n} endet in ${fmt(Math.max(0, (season.end - M.t) / DAY), 1)} Tagen. Pro Saison: Einnahmen (Spielbetrieb, Platzierungsprämie, Sponsoring) minus Gehälter; Meistertitel und Marke steigern den Vereinswert.</p><div class="rows">${E.TEAMS.map(d => { const o = M.l2.tm[d.id], me = o.own === A.uid;
      return `<div class="item"><div class="hd"><b>${esc(d.name)}</b><span class="small fg2">${esc(d.sport)}</span>${me ? tag('dein Verein') : o.own ? tag('Besitzer: ' + o.on) : ''}</div><p>${esc(d.desc)}</p>
      <div class="lines"><div><span>Vereinswert</span><b>${big(o.val)}</b></div><div><span>Qualität · Marke</span><b>${fmt(o.q, 0)} · ${fmt(o.brand, 0)}</b></div><div><span>Platzierungen (neueste zuerst)</span><b>${o.hist.length ? o.hist.map(r => r === 1 ? '🏆' : r).join(' · ') : '–'}</b></div><div><span>Titel</span><b>${o.ti}</b></div>${me ? `<div><span>Vereinskasse</span><b>${big(o.cash)}</b></div>` : ''}</div>
      ${me ? `<div class="small fg2" style="margin:6px 0">Strategie</div><span class="seg sm">${Object.entries(E.TEAM_ST).map(([k, s]) => `<button data-a="tmcfg" data-id="${d.id}" data-f="st" data-v="${k}" class="${o.st === k ? 'on' : ''}" title="${esc(s.desc)}">${s.name}</button>`).join('')}</span> <span class="seg sm">${Object.entries(E.TEAM_SP).map(([k, s]) => `<button data-a="tmcfg" data-id="${d.id}" data-f="sp" data-v="${k}" class="${o.sp === k ? 'on' : ''}" title="${esc(s.desc)}">Sponsoring ${s.name}</button>`).join('')}</span>
      <div class="row2" style="align-items:end;margin-top:8px"><label class="field"><span>Vereinskasse ± (€)</span><input class="inp" id="tm-c-${d.id}" inputmode="decimal" placeholder="z. B. 5 Mio oder -2 Mio"></label><span class="btns"><button class="btn sm" data-a="tmcash" data-id="${d.id}">Buchen</button><button class="btn sm ghost" data-a="tmsell" data-id="${d.id}">Verkaufen</button></span></div>`
      : o.own ? '' : `<div class="hd"><span>Kaufpreis ${fmtE(o.val * E.TEAM.buy, 0)} <span class="fg2 small">(Wert + 5 % Ablöse)</span></span><button class="btn sm" data-a="tmbuy" data-id="${d.id}">Kaufen</button></div>`}</div>`; }).join('')}</div>`);
  }
};
actions.tmbuy = el => { const d = E.teamDef(el.dataset.id), o = E.M.l2.tm[d.id]; run(d.name, [['Vereinswert', fmtE(o.val, 0)], ['Ablöse 5 %', fmtE(o.val * 0.05, 0)], ['Kaufpreis', fmtE(o.val * E.TEAM.buy, 0)]], 'Teams werfen laufende Einnahmen ab, können aber auch Verluste machen. Verkauf: 92 % des Vereinswerts.', 'Kaufen', { type: 'tmbuy', id: d.id }); };
actions.tmsell = el => { const d = E.teamDef(el.dataset.id), o = E.M.l2.tm[d.id]; run(d.name, [['Erlös', fmtE(o.val * E.TEAM.sell + o.cash, 0)]], '8 % Verkaufsabschlag auf den Vereinswert; die Vereinskasse bekommst du zurück.', 'Verkaufen', { type: 'tmsell', id: d.id }); };
actions.tmcfg = el => act({ type: 'tmcfg', id: el.dataset.id, [el.dataset.f]: el.dataset.v });
actions.tmcash = el => act({ type: 'tmcash', id: el.dataset.id, amt: val('tm-c-' + el.dataset.id) });

/* ---------- Broker, Block-Desk, Aufsicht ---------- */
const BF = { id: '', side: 'buy', qty: '' };
const Trade = {
  render: () => `<div class="stack" style="gap:14px">${head('Broker & Aufsicht', 'Niedrigere Handelsgebühren gegen laufende Zahlungen, der Block-Desk für Millionenorders und der Blick des Kartellamts auf deine Marktmacht.')}<div id="tr-brk"></div><section class="sec"><h2>Block-Desk (OTC)</h2><div id="tr-blk"></div></section><section class="sec"><h2>Kartellamt & Aufsicht</h2><div id="tr-reg"></div></section></div>`,
  update() {
    const A = S.A; if (!A) return; const lv = E.brokerLv(A), T = E.totals(A).total, k = A.brk || {};
    paint('#tr-brk', `<div class="rows">${E.BROKER.map((B, i) => `<div class="item"><div class="hd"><b>${esc(B.name)}</b>${i === lv ? tag('aktiv') : ''}</div><p>${esc(B.desc)}</p>${B.mon ? `<p class="small fg2">Freischaltung ${big(B.up)}, danach ${big(B.mon)} pro Monat · ab ${big(B.min)} Vermögen</p>` : ''}${i === lv ? '' : `<button class="btn sm ${i < lv ? 'ghost' : ''}" data-a="brset" data-v="${i}" ${i > lv && T < B.min ? 'disabled' : ''}>${i < lv ? 'Zurückstufen' : 'Buchen'}</button>`}</div>`).join('')}</div><p class="note">Gebühr je Order: ${fmt(E.feeRateOf(A) * 100, 4)} % (Stufe × Broker${A.reg && A.reg.lv >= 2 ? ' × 2 Kartellauflage' : ''}). Bisher für Broker gezahlt: ${fmtE(k.paid || 0, 0)}.</p>`);
    const q = lv >= 1 && BF.id && E.M.inst[BF.id] && BF.qty > 0 ? E.blockQuote(A, BF.id, BF.side, BF.qty) : null;
    paint('#tr-blk', lv < 1 ? '<p class="note">Der Block-Desk beginnt mit der Broker-Stufe „Pro“. Er handelt Orders ab 2 Mio. € außerbörslich zu einem festen Abschlag; nur ein Bruchteil der Marktwirkung erreicht den Kurs.</p>' : `<div class="row2" style="align-items:end"><label class="field"><span>Kürzel (Aktie/ETF)</span><input class="inp" id="bk-id" value="${esc(BF.id)}" placeholder="z. B. NVDA" autocomplete="off"></label><label class="field"><span>Stück</span><input class="inp" id="bk-q" inputmode="decimal" value="${BF.qty || ''}"></label></div>
      <div class="seg" style="margin:8px 0"><button data-a="bkside" data-v="buy" class="${BF.side === 'buy' ? 'on' : ''}">Kaufen</button><button data-a="bkside" data-v="sell" class="${BF.side === 'sell' ? 'on' : ''}">Verkaufen</button></div> <button class="btn sm ghost" data-a="bkquote">Preis berechnen</button>
      ${q ? (q.err ? `<p class="note">${esc(q.err)}</p>` : `<div class="lines"><div><span>Blockpreis</span><b>${fmtE(q.px)} (Abschlag ${fmt(q.disc * 100, 2)} %)</b></div><div><span>Volumen</span><b>${fmtE(q.amount, 0)}</b></div><div><span>OTC-Gebühr 0,15 %</span><b>${fmtE(q.fee, 0)}</b></div><div><span>Börse hätte gekostet</span><b>${fmtE(q.mkt.total, 0)}</b></div><div><span>Vorteil Block</span><b class="${sc(q.saving)}">${fmtE(q.saving, 0)}</b></div></div><button class="btn sm" data-a="bkgo">Block ausführen</button>`) : '<p class="note">Mindestvolumen 2 Mio. €. Bei kleinen Orders ist die Börse günstiger, bei sehr großen der Block.</p>'}
      <p class="note">Blocks heute: ${(k.bd === E.dayStart(S.berlin()) ? k.bn : 0)} von ${E.BLK.perDay[lv]}.</p>`);
    const R = E.regInfo(A), L = ['frei', 'Beobachtung', 'Kartellverfahren'][R.lv];
    paint('#tr-reg', `<div class="lines"><div><span>Status</span><b class="${R.lv ? 'dn' : ''}">${L}</b></div><div><span>Anteil am Aktienmarkt</span><b>${fmt(R.mk * 100, 1)} % <span class="fg2 small">(Beobachtung ab ${E.REG.mk1 * 100} %, Verfahren ab ${E.REG.mk2 * 100} %)</span></b></div>${R.co.map(k => `<div><span>${esc(k.x.name)}</span><b>${fmt(k.s * 100, 1)} % <span class="fg2 small">(${k.lv === 2 ? 'Auflage: 0,2 % p. a.' : 'gemeldet, Auflage ab 50 %'})</span></b></div>`).join('')}<div><span>Größter Sektoranteil</span><b>${R.sec[0] ? `${esc(E.SECTORS[R.sec[0]] || R.sec[0])} ${fmt(R.sec[1] * 100, 0)} %` : '–'} <span class="fg2 small">(Verfahren ab ${E.REG.sc2 * 100} %)</span></b></div>${R.lv >= 2 ? `<div><span>Frist bis zur Entflechtung</span><b class="dn">${fDate(R.due)}</b></div>` : ''}<div><span>Bisherige Bußgelder</span><b>${fmtE(R.fines, 0)}</b></div></div><p class="note">Bei extremer Konzentration eröffnet der Staat ein Verfahren: Gebühren verdoppelt, nach 7 Tagen Bußgeld (0,5 % vom Überhang) und Zwangsverkauf von bis zu 25 % des Überhangs pro Tag.</p>`);
  }
};
actions.brset = el => { const B = E.BROKER[+el.dataset.v]; run('Broker ' + B.name, [['Gebühren', '× ' + B.mul], ['Freischaltung', fmtE(B.up, 0)], ['Monatsgebühr', fmtE(B.mon, 0)]], 'Beides fließt in die Reserve. Wer die Monatsgebühr nicht zahlen kann, wird automatisch zurückgestuft.', 'Bestätigen', { type: 'brset', lv: +el.dataset.v }); };
actions.bkside = el => { BF.side = el.dataset.v; const f = $('#tr-blk'); if (f) delete f.dataset.h; S.redraw(); };
actions.bkquote = () => { BF.id = ($('#bk-id').value || '').trim().toUpperCase(); BF.qty = val('bk-q'); const f = $('#tr-blk'); if (f) delete f.dataset.h; if (f) f.dataset.h = ''; const ae = document.activeElement; if (ae && ae.blur) ae.blur(); S.redraw(); };
actions.bkgo = () => { const q = E.blockQuote(S.A, BF.id, BF.side, BF.qty); if (q.err) return toast(q.err, 'dn'); run('Blocktrade', [['Wert', `${q.x.name}`], ['Blockpreis', fmtE(q.px)], ['Volumen', fmtE(q.amount, 0)], ['Gebühr', fmtE(q.fee, 0)]], 'Außerbörslich, ohne Teilausführung. Der Kurs bewegt sich nur zu einem Bruchteil.', 'Ausführen', { type: 'blk', id: BF.id, side: BF.side, qty: BF.qty }); };

/* ---------- High Roller: Lotterie & Würfel ---------- */
const DF = { bet: 'sev', a: '' };
const HR = {
  render: () => `<div class="stack" style="gap:14px">${head('High Roller', 'Lotterie mit wöchentlicher Ziehung und ein Würfelspiel mit Jackpot-Pool. VIP-Salons mit hohen Limits (ab Stufe Magnat) findest du im Casino. Einsätze und Gewinne zählen nicht in Liga und Rendite.')}<div id="hr-lot"></div><section class="sec"><h2>Würfelspiel</h2><div id="hr-dice"></div></section><p>${go('casino', 'Zum Casino mit den VIP-Salons ›')}</p></div>`,
  update() {
    const A = S.A, C = E.M.cas2; if (!A || !C) return; const L = C.lot, mine = L.tk[A.uid] || 0;
    paint('#hr-lot', `<section class="sec" style="border:0;padding:0"><h2>Lotterie · Ziehung Nr. ${L.n}</h2><div class="lines"><div><span>Topf</span><b>${big(L.pot + L.carry)}</b></div><div><span>Davon Übertrag</span><b>${big(L.carry)}</b></div><div><span>Ziehung</span><b>${fDate(L.end)} um ${fTime(L.end)} Uhr (in ${fmt(Math.max(0, (L.end - E.M.t) / DAY), 1)} Tagen)</b></div><div><span>Deine Lose</span><b>${mine} <span class="fg2 small">von ${Object.values(L.tk).reduce((s, v) => s + v, 0)} im Topf</span></b></div></div>
      <p class="note">Los ${fmtE(E.LOT.price, 0)}, höchstens ${E.LOT.max} je Ziehung. 75 % vom Losumsatz gehen in den Topf: Hauptgewinn 50 %, fünf weitere Gewinner teilen 25 %, der Rest läuft weiter.</p>
      <div class="row2" style="align-items:end"><label class="field"><span>Anzahl Lose</span><input class="inp" id="lo-n" inputmode="numeric" value="10"></label><button class="btn sm" data-a="lotbuy">Lose kaufen</button></div>${C.last ? `<p class="note">Letzte Ziehung (Nr. ${C.last.n}): ${C.last.w.length ? C.last.w.map(w => `${esc(w[0])} ${fmtE(w[1], 0)}`).join(' · ') : 'keine Lose – der Topf läuft weiter'}</p>` : ''}</section>`);
    paint('#hr-dice', `<div class="lines"><div><span>Jackpot-Pool</span><b class="up">${big(C.jp)}</b></div>${C.dr ? `<div><span>Letzter Wurf (${esc(C.dr.u)})</span><b>${C.dr.x} + ${C.dr.y}${C.dr.jp ? ' – JACKPOT ' + big(C.dr.jp) : ''}</b></div>` : ''}</div>
      <div class="seg" style="margin:8px 0">${Object.entries(E.DICE.bets).map(([k, b]) => `<button data-a="dbet" data-v="${k}" class="${DF.bet === k ? 'on' : ''}">${b.nm} ×${b.x}</button>`).join('')}</div>
      <div class="row2" style="align-items:end"><label class="field"><span>Einsatz (€)</span><input class="inp" id="di-a" inputmode="decimal" value="${DF.a}" placeholder="min. ${E.DICE.min}"></label><button class="btn sm" data-a="dice">Würfeln</button></div>
      <p class="note">Doppelte Sechs mit mindestens ${fmtE(E.DICE.jpMin, 0)} Einsatz knackt 30 % des Jackpots. Der Pool lebt nur von den Spielern: 2 % jedes Einsatzes fließen hinein.</p>`);
  }
};
actions.dbet = el => { DF.bet = el.dataset.v; DF.a = $('#di-a') ? $('#di-a').value : DF.a; const f = $('#hr-dice'); if (f) delete f.dataset.h; S.redraw(); };
actions.lotbuy = () => act({ type: 'lotbuy', n: Math.floor(val('lo-n')) });
actions.dice = () => { DF.a = $('#di-a').value; act({ type: 'dice', bet: DF.bet, a: val('di-a') }); };

export const P3 = {
  views: { immo: Immo, auktion: Auction, besitz: Own, handel: Trade, highroller: HR },
  nav: [['immo', 'Immobilien', 'Wohnungen, Büros, Hotels – Miete und Wertzuwachs'], ['auktion', 'Auktionshaus', 'Sammlerstücke, Aktienpakete und Firmen versteigern'], ['besitz', 'Besitz & Teams', 'Prestige, Stiftungen, Sportteams'], ['handel', 'Broker & Aufsicht', 'Gebühren, Block-Desk, Kartellamt'], ['highroller', 'High Roller', 'Lotterie, Würfelspiel und Jackpot']],
  keys: ['immo', 'auktion', 'besitz', 'handel', 'highroller'], zone: 'game'
};
