// Übersicht: Vermögen, Verlauf, Depot, Termine, Analyse
import { S, E, esc, sc, pctS, signE, actions, $, act } from '../store.js';
import { info } from '../glossary.js';
import { drawChart } from '../chart.js';
import { row, upcoming, av } from '../parts.js';
import { flap } from '../fx.js';
import { phaseTone } from './macro.js';
const { fmt, fmtE, fmtQty, fmtPx, fDate, fTime, dayStart, DAY, chg, totals, unitNav, posValue, derivValue, derivName, REGIMES, TIERS } = E;

const ALLOC_SHADE = [100, 72, 50, 34, 22, 14, 9];
export const allocBar = list => `<div class="alloc" role="img" aria-label="Aufteilung">${list.map((a, i) => `<i style="flex:${Math.max(a.w, 0.004)};background:color-mix(in srgb, var(--fg) ${ALLOC_SHADE[Math.min(i, 6)]}%, var(--bg))"></i>`).join('')}</div>
  <div class="legend">${list.map((a, i) => `<div><i style="background:color-mix(in srgb, var(--fg) ${ALLOC_SHADE[Math.min(i, 6)]}%, var(--bg))"></i>${esc(a.label)}<b>${fmt(a.w * 100, 0)} %</b></div>`).join('')}</div>`;

// Tagesveränderung zeitgewichtet (Ein-/Auszahlungen und Prämien zählen nicht als Gewinn)
export function todayDelta(A) {
  const T = totals(A).total, navNow = unitNav(A, T), d0 = dayStart(E.M.t);
  let ref = null; for (const e of A.eq) { if (e[0] < d0 && e[2]) ref = e[2]; else if (ref === null && e[2]) { ref = e[2]; break; } else break; }
  if (!(ref > 0)) return { abs: 0, rel: 0 };
  const rel = navNow / ref - 1; return { abs: T - T / (1 + rel), rel };
}
// Dasselbe nur für das Portfolio (ohne Startup und Bank), aus der eigenen Anteilsrechnung (Spalte 5 im Verlauf)
export function coreToday(A) {
  const cn = E.coreNav(A); if (cn === null) return null; const C = E.coreValue(totals(A)), d0 = dayStart(E.M.t);
  let ref = null; for (const e of A.eq) { if (!(e[4] > 0)) continue; if (e[0] < d0) ref = e[4]; else { if (ref === null) ref = e[4]; break; } }
  if (!(ref > 0)) return { abs: 0, rel: 0, since: cn / 100 - 1 };
  const rel = cn / ref - 1; return { abs: C - C / (1 + rel), rel, since: cn / 100 - 1 };
}
// Startup oder Bank vorhanden → Umschalter „Gesamt / Nur Portfolio“
const hasSide = (A, T) => !!(A.venture || A.bk || T.vent > 0 || T.bank > 0);
const coreMode = (A, T) => S.UI.hCore && hasSide(A, T);
function eqSeries(range) {
  const A = S.A, TT = totals(A), T = TT.total, cn = E.coreNav(A, TT), pts = A.eq.map(e => [e[0], e[1], e[2] || null, e[3] || null, e[4] || null]).concat([[E.M.t, T, unitNav(A, T), E.M.inst.WELTIX.price, cn]]);
  const now = E.M.t, from = range === '1T' ? dayStart(now) : range === '1W' ? now - 7 * DAY : range === '1M' ? now - 30 * DAY : 0;
  let s = pts.filter(p => p[0] >= from); if (s.length < 2) s = pts.slice(-Math.min(pts.length, 60));
  return s;
}
export function render() {
  const U = S.UI;
  return `<div class="grid2"><div class="stack">
    <div id="h-mc"></div><div id="h-co"></div><div id="h-cele"></div>
    <section class="hero" aria-live="polite">
      <span class="label" id="h-lbl">Nettovermögen ${info('networth')}</span><span id="h-mode"></span>
      <span class="big" id="h-total">–</span>
      <span class="delta" id="h-delta"></span>
    </section>
    <div class="chart-wrap"><canvas id="pchart" class="chart" aria-label="Verlauf deines Vermögens"></canvas></div><p class="note" id="h-empty" hidden>Dein Verlauf startet gerade – der Chart füllt sich mit jedem Handelstag.</p>
    <div class="ranges">${['1T', '1W', '1M', 'Max'].map(r => `<button data-a="prange" data-v="${r}" class="${U.pRange === r ? 'on' : ''}">${r}</button>`).join('')}<span class="sp"></span><button data-a="cmp" class="${U.cmp ? 'on' : ''}" aria-pressed="${U.cmp}">Mit WELTIX vergleichen</button>${info('bench')}</div>
    <div class="figs" id="h-figs" style="margin-top:18px"></div>
    <section class="sec" style="margin-top:8px"><h2>Depot <span class="sp"></span></h2><div class="rows" id="h-pos"></div></section>
    <div id="h-sh"></div>
    <section class="sec" id="h-der-sec" hidden><h2>Hebelprodukte ${info('lever')}</h2><div class="rows" id="h-der"></div></section>
  </div>
  <aside class="stack">
    <section class="sec" id="h-bonus" hidden></section>
    <section class="sec"><h2>Merkliste ${info('watch')}<span class="sp"></span><button class="link small" data-a="mwatch">Alle</button></h2><div class="rows" id="h-watch"></div></section>
    <section class="sec"><h2>Demnächst</h2><div id="h-up"></div></section>
    <section class="sec"><h2>Dein Depot unter der Lupe ${info('divers')}</h2><div id="h-an"></div></section>
    <section class="sec"><h2>Markt heute</h2><div id="h-mkt"></div></section>
  </aside></div>`;
}
const fm = (v, d = 2) => E.fmtMoney(v, d, 1e9);
export function update() {
  const A = S.A, M = E.M, T = totals(A), U = S.UI;
  const cel = S.celebrate && Date.now() - S.celebrate.t < 60000 ? S.celebrate : null;
  const hc = $('#h-cele'), ck = cel ? String(cel.t) : ''; if (hc.dataset.k !== ck) { hc.dataset.k = ck; hc.innerHTML = cel ? `<div class="celebrate"><span class="av" style="background:var(--upbg);color:var(--up)">${cel.tone === 'tier' ? '↑' : '★'}</span><span><b>${esc(cel.msg)}</b><br><span class="small fg2">${cel.tone === 'tier' ? 'Schau unter Fortschritt, was neu freigeschaltet ist.' : 'Dein Portfolio war noch nie so viel wert.'}</span></span></div>` : ''; }
  const core = coreMode(A, T), side = hasSide(A, T), mk = side ? (core ? 'c' : 't') : '';
  const hm = $('#h-mode'); if (hm.dataset.k !== mk) { hm.dataset.k = mk; hm.innerHTML = side ? `<span class="seg sm h-mode" role="group" aria-label="Ansicht"><button data-a="hcore" data-v="" class="${core ? '' : 'on'}" aria-pressed="${!core}">Gesamt</button><button data-a="hcore" data-v="1" class="${core ? 'on' : ''}" aria-pressed="${core}">Nur Portfolio</button></span>` : '';
    $('#h-lbl').innerHTML = core ? `Portfolio ohne Startup & Bank ${info('coreret')}` : `Nettovermögen ${info('networth')}`; }
  flap($('#h-total'), E.fmtMoney(core ? E.coreValue(T) : T.total, 2, 1e11));
  const ci = E.creditInfo(A);
  $('#h-mc').innerHTML = A.mc ? `<div class="alert" role="alert" style="margin-bottom:16px"><div class="t"><b>Margin Call – noch ${fmt(Math.max(0, A.mc.left) / 60, 1)} Handelsstunden</b>Dein Kredit liegt ${fmtE(A.mc.need)} über dem Beleihungswert. Verkaufe Positionen oder tilge, sonst verkauft die Bank.</div><button class="btn sm" data-a="gocredit">Zum Kredit-Monitor</button></div>`
    : ci.status === 'warn' || ci.status === 'critical' ? `<div class="alert amb" style="margin-bottom:16px"><div class="t"><b>Kredit zu ${fmt(ci.use * 100, 0)} % ausgelastet</b>Ein Kursrückgang von ${fmt(ci.buffer * 100, 1)} % löst einen Margin Call aus.</div></div>` : '';
  const co = coHTML(A), hco = $('#h-co'); if (hco.dataset.k !== co) { hco.dataset.k = co; hco.innerHTML = co; }
  const sh = shHTML(A), hsh = $('#h-sh'); if (hsh.dataset.k !== sh) { hsh.dataset.k = sh; hsh.innerHTML = sh; }
  const td = todayDelta(A), nav = unitNav(A, T), cd = core ? coreToday(A) : null;
  if (core) $('#h-delta').innerHTML = cd ? `<span class="${sc(cd.abs)}">${signE(cd.abs)} (${pctS(cd.rel)})</span> <span class="fg2">heute</span> &nbsp;·&nbsp; <span class="${sc(cd.since)}">${pctS(cd.since)}</span> <span class="fg2">${A.tw2 && A.tw2.t0 ? 'seit ' + fDate(A.tw2.t0).slice(0, 6) : 'seit Start'} ${info('twr')}</span>` : '<span class="fg2">Die Messung startet mit dem nächsten Verlaufspunkt (spätestens in 15 Minuten).</span>';
  else $('#h-delta').innerHTML = `<span class="${sc(td.abs)}">${signE(td.abs)} (${pctS(td.rel)})</span> <span class="fg2">heute ${info('today')}</span> &nbsp;·&nbsp; <span class="${sc(nav / 100 - 1)}">${pctS(nav / 100 - 1)}</span> <span class="fg2">seit Start ${info('twr')}</span>`;
  const s = eqSeries(U.pRange);
  $('#h-empty').hidden = s.length >= 4;
  if (core) { const c = s.filter(p => p[4] > 0); if (c.length) drawChart($('#pchart'), c.map(p => [p[0], p[4], 0, 0, p[4]]), { cmp: U.cmp ? c.filter(p => p[3]).map(p => [p[0], p[3]]) : null, pct: true, daily: U.pRange === 'Max' || U.pRange === '1M' }); }
  else if (U.cmp) drawChart($('#pchart'), s.map(p => [p[0], p[2] || p[1], 0, 0, p[2] || p[1]]), { cmp: s.filter(p => p[3]).map(p => [p[0], p[3]]), pct: true, daily: U.pRange === 'Max' || U.pRange === '1M' });
  else drawChart($('#pchart'), s.map(p => [p[0], p[1], p[1], p[1], p[1]]), { digits: 2, daily: U.pRange === 'Max' || U.pRange === '1M', fmtV: v => fmtE(v) });
  $('#h-figs').innerHTML = `<div><span class="label">Depot ${info('invested')}</span><b>${fm(T.invested)}</b><span class="small fg2">Aktien, ETFs, Anleihen, Hebel</span></div>
    <div><span class="label">Verrechnungskonto ${info('cash')}</span><b class="${T.cash < 0 ? 'dn' : ''}">${fm(T.cash)}</b><span class="small fg2">${T.cash < 0 ? 'Wertpapierkredit genutzt' : `+ ${fm(T.dep + T.fxv, 0)} Festgeld & Währung`}</span></div>
    ${T.pe > 0 || A.pe.length ? `<div><span class="label">Beteiligungen ${info('evmult')}</span><b>${fm(T.pe, 0)}</b><span class="small fg2">${A.pe.length} eigene${A.pe.length === 1 ? 's Unternehmen' : ' Unternehmen'}</span></div>` : ''}
    ${T.vent > 0 ? `<div><span class="label">Startup (illiquide) ${info('liqdisc')}</span><b>${fm(T.vent, 0)}</b><span class="small fg2">liquide: ${fm(T.liquid, 0)}</span></div>` : ''}
    ${T.debt > 0 ? `<div><span class="label">Kredite ${info('credit')}</span><b class="dn">−${fm(T.debt, 0)}</b><span class="small fg2">${T.loans > 0 ? 'inkl. Unternehmenskredit' : 'Wertpapierkredit'}</span></div>` : `<div><span class="label">Stufe ${info('tier')}</span><b class="txt">${esc(TIERS[A.tier || 0].name)}</b></div>`}`;
  const ids = Object.keys(A.pos).sort((a, b) => posValue(b, A.pos[b]) - posValue(a, A.pos[a]));
  $('#h-pos').innerHTML = ids.length ? ids.map(id => {
    const x = E.I(id), p = A.pos[id], v = posValue(id, p), g = v - p.cost;
    const ao = (A.auto || []).filter(o => o.tg === 'pos' && o.ref === id).length, open = S.qa === id;
    return `<div class="rq">${row(x, { tint: true, sub: `${fmtQty(x, p.qty)} · ${fmt(chg(x) * 100, 2).replace(/^(?!-)/, '+')} % heute${ao ? ` · ${ao} Auto-Order${ao > 1 ? 's' : ''}` : ''}`, right: `<b>${fmtE(v)}</b><small class="${sc(g)}">${signE(g)} (${pctS(p.cost ? g / p.cost : 0)})</small>` })}<button class="qa" data-a="qa" data-v="${id}" aria-expanded="${open}" aria-label="Schnellaktionen für ${esc(x.name)}">⋯</button></div>`
      + (open ? `<div class="qmenu"><button class="btn sm" data-a="dbuy" data-v="${id}">Kaufen</button><button class="btn sm ghost" data-a="dsell" data-v="${id}">Verkaufen</button>${E.autoBlocked(x) ? '' : `<button class="btn sm ghost" data-a="dauto" data-v="${id}">Stop-Loss / Take-Profit</button>`}<button class="btn sm ghost" data-go="i-${id}">Details</button></div>` : '');
  }).join('') : `<p class="empty">Noch keine Wertpapiere. Unter <button class="link" data-go="markt">Markt</button> findest du Aktien, ETFs und mehr – ein Sparplan auf den WELTIX-ETF ist ein guter Start.</p>`;
  $('#h-der-sec').hidden = !A.derivs.length;
  $('#h-der').innerHTML = A.derivs.map(p => { const u = E.I(p.und), v = E.derivExit(p), g = v - p.cost; return `<button class="r" data-go="p-${p.pid}">${av(u)}<span style="min-width:0"><span class="nm" style="display:block">${esc(derivName(p))}</span><span class="sub" style="display:block">Einsatz ${fmtE(p.cost)}</span></span><span></span><span class="val"><b>${fmtE(v)}</b><small class="${sc(g)}">${pctS(p.cost ? g / p.cost : 0)}</small></span></button>`; }).join('');
  // Tagesbonus
  const claim = A.bonus.day !== dayStart(S.berlin());
  $('#h-bonus').hidden = !claim;
  if (claim) { const b = S.BANK, streak = A.bonus.day === dayStart(S.berlin()) - DAY ? A.bonus.streak + 1 : 1, amt = Math.min(b.reserve, b.bonusBase * (1 + 0.15 * (Math.min(streak, 7) - 1))); $('#h-bonus').innerHTML = `<h2>Tagesbonus</h2><div class="setting" style="border:0;padding:0"><div class="t"><b>+${fmtE(amt)} abholen</b><small>Tag ${streak} deiner Serie – je länger, desto mehr.</small></div><button class="btn sm" data-a="bonus">Abholen</button></div>`; }
  const wl = (A.watch || []).map(id => E.I(id)).filter(Boolean);
  $('#h-watch').innerHTML = wl.length ? wl.slice(0, 8).map(x => row(x, { noSpark: true })).join('') + (wl.length > 8 ? `<p class="small fg2" style="margin:6px 0 0">+ ${wl.length - 8} weitere unter Markt → Merkliste</p>` : '') : '<p class="note" style="margin:0">Noch leer. Tippe bei einem Wertpapier auf ☆ „Merken“, um es hier zu verfolgen.</p>';
  const ua = upcoming(14), up = [...ua.filter(e => e.mine), ...ua.filter(e => !e.mine)].slice(0, 6).sort((a, b) => a.t - b.t); // eigene Termine zuerst
  $('#h-up').innerHTML = up.length ? up.map(e => `<div class="cal-item" style="padding:8px 0;border-bottom:1px solid var(--line)"><span class="k">${dayStart(e.t) === dayStart(M.t) ? 'Heute ' + fTime(e.t) : fDate(e.t, true).slice(0, 9)}</span><span style="flex:1;min-width:0">${e.id ? `<button class="link" data-go="i-${e.id}">${esc(e.txt)}</button>` : esc(e.txt)}${e.sub ? `<br><span class="small fg2">${esc(e.sub)}</span>` : ''}</span>${e.mine && e.id ? '<span class="tag">im Depot</span>' : ''}</div>`).join('') : '<p class="empty">Keine Termine in den nächsten zwei Wochen.</p>';
  const an = E.analyze(A), adv = (A.tierMax || 0) >= 1;
  $('#h-an').innerHTML = allocBar(an.alloc.slice(0, 7)) + `<div class="lines" style="margin-top:12px">${an.verdicts.map(v => `<div><span style="color:var(--fg)">${esc(v)}</span></div>`).join('')}</div>` +
    (adv ? `<div class="lines"><div><span>Effektive Positionen ${info('divers')}</span><b>${fmt(an.effN, 1)}</b></div><div><span>Beta ${info('beta')}</span><b>${fmt(an.beta, 2)}</b></div><div><span>Erwartete Schwankung ${info('vola')}</span><b>±${fmt(an.vol * 100, 0)} % p. a.</b></div></div>` : `<p class="note" style="margin-top:8px">Beta und Schwankungsrechnung schaltest du als „Aktiver Trader“ frei (ab 25.000 €).</p>`);
  const ix = M.inst.WELTIX, R = REGIMES[M.reg.k];
  $('#h-mkt').innerHTML = `<div class="rows">${row(ix, { sub: 'Leitindex' })}</div><div class="lines" style="margin-top:6px">
    <div><span>Marktphase ${info('phase')}</span><b><span class="pill ${phaseTone(M.reg.k)}">${esc(R.name)}</span></b></div>
    <div><span>Leitzins ${info('leitzins')}</span><b>${fmt(M.lz * 100, 2)} %</b></div>
    <div><span>Inflation ${info('inflation')}</span><b>${fmt(M.infl, 1)} %</b></div>
    ${M.mac ? `<div><span>BIP-Wachstum ${info('gdp')}</span><b>${fmt(M.mac.gdp, 1)} %</b></div>` : ''}
    <div><span>EUR/USD</span><b>${fmt(M.inst.EURUSD.price, 4)} <span class="${sc(chg(M.inst.EURUSD))}">${pctS(chg(M.inst.EURUSD))}</span></b></div></div>
    <p class="note" style="margin-top:8px">${esc(R.desc)}</p>`;
}
// Kapitalmaßnahmen: offene Bezugsrechte und Rückkaufangebote (nur sichtbar, wenn vorhanden)
function coHTML(A) {
  const L = E.corpOf(A); if (!L.length) return '';
  return `<section class="sec" style="margin-bottom:16px"><h2>Kapitalmaßnahmen ${info('corp')}</h2><div class="lines">${L.map(c => {
    const x = E.I(c.x), o = E.offerOf(c.o); if (!x || !o) return '';
    const bis = fDate(c.exp).slice(0, 6);
    if (c.k === 'r') { const val = Math.max(0, x.price - c.S) * c.q, pay = c.S * c.q;
      return `<div style="gap:12px"><span style="display:block;min-width:0;text-align:left"><b style="color:var(--fg)">${esc(x.name)}</b><br><span class="small" style="display:inline">Bezugsrecht 1 : ${o.n} · ${fmt(c.q, 2)} neue Aktien zu ${fmtE(c.S)} · Wert ${fmtE(val)} · bis ${bis}</span></span><b style="flex:none"><button class="btn sm" data-a="corp" data-v="${c.o}">Ausüben (${fmtE(pay, 0)})</button></b></div>`; }
    return `<div style="gap:12px"><span style="display:block;min-width:0;text-align:left"><b style="color:var(--fg)">${esc(x.name)}</b><br><span class="small" style="display:inline">Rückkauf bis ${fmt(c.q, 2)} Aktien zu ${fmtE(c.Pt)} (<span class="${sc(c.Pt - x.price)}" style="display:inline">${pctS(c.Pt / x.price - 1, 1)}</span> zum Kurs) · bis ${bis}</span></span><b style="flex:none"><button class="btn sm" data-a="corp" data-v="${c.o}">Annehmen (${fmtE(c.Pt * c.q, 0)})</button></b></div>`;
  }).join('')}</div><p class="note" style="margin:6px 0 0">Nicht ausgeübte Bezugsrechte verkauft die Bank zum Fristende automatisch (3 % Abschlag).</p></section>`;
}
// Leerverkäufe: offene Short-Positionen mit Ergebnis und Leihgebühr (nur sichtbar, wenn vorhanden)
function shHTML(A) {
  const ids = A.shorts ? Object.keys(A.shorts) : []; if (!ids.length) return '';
  const lock = E.shortLock(A);
  return `<section class="sec"><h2>Leerverkäufe ${info('short')}</h2><div class="lines">${ids.map(id => {
    const x = E.I(id), h = A.shorts[id]; if (!x) return '';
    const val = h.q * E.settleVal(x, x.price), pl = h.c - val;
    return `<div style="gap:12px"><span style="display:block;min-width:0;text-align:left"><button class="link" data-go="i-${x.id}"><b style="color:var(--fg)">${esc(x.name)}</b></button><br><span class="small" style="display:inline">${fmtQty(x, h.q)} · Einstieg ${fmtPx(x, h.c / h.q)} · jetzt ${fmtPx(x, x.price)} · <span class="${sc(pl)}" style="display:inline">${signE(pl)}</span> · Leihe ${fmt(E.lendRate(x) * 100, 2)} % p. a.${x.halted ? ' · <span class="amb" style="display:inline">ausgesetzt</span>' : ''}</span></span><b style="flex:none"><button class="btn sm ghost" data-a="dcover" data-v="${x.id}">Eindecken</button></b></div>`;
  }).join('')}</div><p class="note" style="margin:6px 0 0">Als Sicherheit gesperrt: ${fmtE(lock, 0)}.${A.shw ? ' <b class="amb">Deine Sicherheiten werden knapp – steigt der Kurs weiter, deckt die Bank zwangsweise ein.</b>' : ''}</p></section>`;
}
actions.corp = async el => { el.disabled = true; await act({ type: 'corp', o: +el.dataset.v }); update(); };
actions.mwatch = () => { S.UI.mkt = 'watch'; S.go('markt'); };
actions.hcore = el => { S.UI.hCore = !!el.dataset.v; try { if (S.UI.hCore) localStorage.setItem('novex-hcore', '1'); else localStorage.removeItem('novex-hcore'); } catch { } update(); };
try { S.UI.hCore = localStorage.getItem('novex-hcore') === '1'; } catch { }
actions.qa = el => { S.qa = S.qa === el.dataset.v ? null : el.dataset.v; update(); };
actions.gocredit = () => { S.UI.acct = 'credit'; S.go('konto'); };
actions.prange = el => { S.UI.pRange = el.dataset.v; el.parentElement.querySelectorAll('[data-a="prange"]').forEach(b => b.classList.toggle('on', b === el)); update(); };
actions.cmp = el => { S.UI.cmp = !S.UI.cmp; el.classList.toggle('on', S.UI.cmp); el.setAttribute('aria-pressed', S.UI.cmp); update(); };
export function redraw() { update(); }
