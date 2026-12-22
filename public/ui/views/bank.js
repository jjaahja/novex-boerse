// „Meine Bank“: Gründung, Bilanz & Zinsen, Research Desk, Produkt-Fabrik, Investment Banking.
// Gerendert wird nur der aktive Sub-Tab; Karten tragen einen Versionsschlüssel und werden nur bei Änderungen ersetzt.
import { S, E, esc, sc, pctS, parseNum, act, actions, inputs, changes, $ } from '../store.js';
import { info } from '../glossary.js';
import { openReview, refreshReview } from './order.js';
const { fmt, fmtE, fmtBig } = E;
export const TABS = [['bil', 'Bilanz & Zinsen'], ['liga', 'Ziele & Liga'], ['res', 'Research Desk'], ['fab', 'Produkt-Fabrik'], ['ib', 'Investment Banking'], ['vl', 'Startup-Kredite'], ['pl', 'Privatkredite']];
const U = () => S.UI.bk || (S.UI.bk = { tab: 'bil', set: null, st: null });
const pct = (v, d = 1) => fmt(v * 100, d) + ' %';
const big = v => Math.abs(v) >= 1e6 ? fmtBig(v) + ' €' : fmtE(v, 0);
export const showBank = A => !!A && ((A.bk && !A.bk.dead) || E.licence(A).ok);
const last = {};
const put = (id, h) => { const el = $('#' + id); if (el && last[id] !== h) { el.innerHTML = h; last[id] = h; } };

/* ---------- Gründung ---------- */
function foundHTML() {
  const L = E.licence(S.A), dead = S.A.bk && S.A.bk.dead;
  return `<div class="stack" style="gap:16px;max-width:640px"><h1 class="h1">Meine Bank ${info('bank')}</h1>
    ${dead ? `<div class="alert"><div class="t"><b>${esc(S.A.bk.nm)} wurde abgewickelt.</b>Du kannst eine neue Bank gründen, sobald die Lizenzbedingungen erfüllt sind.</div></div>` : ''}
    <p class="lead" style="margin:0">Gründe eine Vollbank: Kredite vergeben und dabei Geld schöpfen, Analysten-Ratings veröffentlichen, eigene ETFs und Zertifikate emittieren, Börsengänge begleiten.</p>
    <div class="howto"><b>So verdient deine Bank Geld</b><ol><li><b>Zinsen:</b> Kredite bringen mehr Zinsen, als die Einlagen kosten. Die Differenz ist deine Zinsmarge ${info('bknim')}.</li><li><b>Kapital schützen:</b> Das Kernkapital fängt Kreditausfälle auf. Fällt die CET1-Quote unter 8,5 %, droht ein Bank Run ${info('cet1')}.</li><li><b>Wachsen:</b> Ereignisse entscheiden, Wochenziele schaffen, Hebel anbieten und in der Bank-Liga Prämien holen ${info('bkliga')}.</li></ol></div>
    <div class="lines"><div><span>Vermögen ≥ ${fmtE(L.need || E.BANK.licNW, 0)}</span><b class="${L.nw >= (L.need || E.BANK.licNW) ? 'up' : ''}">${big(L.nw)} ${L.nw >= (L.need || E.BANK.licNW) ? '✓' : ''}</b></div>
      <div><span>Eigener Börsengang <span class="fg2">oder</span> ${fmt(E.BANK.licFol, 0)} Pulse-Follower</span><b class="${L.ipo || L.fol >= E.BANK.licFol ? 'up' : ''}">${L.ipo ? 'Börsengang ✓' : fmt(L.fol, 0) + ' Follower' + (L.fol >= E.BANK.licFol ? ' ✓' : '')}</b></div></div>
    ${L.ok ? `<label class="field"><span>Name der Bank</span><input class="inp" id="bk-nm" maxlength="30" placeholder="z. B. Nordstern Bank"></label>
      <label class="field"><span>Kernkapital (mindestens ${fmtE(E.BANK.minCap, 0)})</span><input class="inp" id="bk-amt" inputmode="decimal" value="${E.BANK.minCap}"></label>
      <div class="btns"><button class="btn" data-a="bkfound">Bank gründen</button></div>` : '<p class="note">Sobald du die Bedingungen erfüllst, kannst du hier deine Bank gründen.</p>'}</div>`;
}
actions.bkfound = () => { const nm = ($('#bk-nm') || {}).value || '', amt = parseNum(($('#bk-amt') || {}).value || ''); openReview({ title: 'Bank gründen', lines: [['Name', esc(nm)], ['Kernkapital aus deinem Guthaben', fmtE(amt, 0)]], warn: 'Das Kernkapital trägt alle Verluste der Bank. Fällt die Kapitalquote unter 8,5 %, drohen Bank Run und Abwicklung.', confirm: 'Gründen', run: () => act({ type: 'bfound', nm, amt }, true) }); };

/* ---------- Bilanz & Zinsen ---------- */
function kpiHTML(b) {
  const r = E.cet1Ratio(b), w = b.pnl.length ? b.pnl[b.pnl.length - 1] : b.wk.p, rt = E.bankRating(b)[0];
  return `<div class="figs"><div><span class="label">CET1-Quote ${info('cet1')}</span><b class="num ${r < E.BANK.minCET1 ? 'dn' : r < 0.11 ? 'amb' : 'up'}">${pct(r)}</b><span class="small fg2">Minimum ${pct(E.BANK.minCET1)} · Rating ${rt}</span></div>
    <div><span class="label">Zinsmarge (NIM) ${info('bknim')}</span><b class="num">${pct(E.nim(b), 2)}</b><span class="small fg2">Leitzins ${pct(E.lzNow(), 2)}</span></div>
    <div><span class="label">Bank-Bewertung ${info('bkkbv')}</span><b class="num">${big(E.bankValue(b))}</b><span class="small fg2">KBV ${fmt(E.pbOf(b), 2)} · Ruf ${fmt(b.rep, 0)} ${info('bkrep')}</span></div>
    <div><span class="label">Wochengewinn ${info('bkroe')}</span><b class="num ${sc(w)}">${big(w)}</b><span class="small fg2">EK-Rendite ${pct(E.roe(b))} p. a.</span></div></div>
    ${vlPending().length && U().tab !== 'vl' ? `<div class="alert amb"><div class="t"><b>${vlPending().length === 1 ? 'Eine Kreditanfrage wartet' : vlPending().length + ' Kreditanfragen warten'}</b>Startups möchten Geld von deiner Bank. <button class="link" data-a="bktab" data-v="vl">Jetzt entscheiden</button></div></div>` : ''}
    ${plPending().length && U().tab !== 'pl' ? `<div class="alert amb"><div class="t"><b>${plPending().length === 1 ? 'Eine Privatkreditanfrage wartet' : plPending().length + ' Privatkreditanfragen warten'}</b>Spieler möchten Geld von deiner Bank. <button class="link" data-a="bktab" data-v="pl">Ansehen</button></div></div>` : ''}
    ${b.run ? `<div class="alert"><div class="t"><b>Bank Run läuft!</b>Kunden ziehen Einlagen ab. Kapital zuführen stabilisiert die Quote.</div></div>` : ''}`;
}
function tHTML(b) {
  const tot = Math.max(1, E.assets(b)), row = (l, v, k) => `<div class="tk"><span>${l} ${k ? info(k) : ''}</span><b class="num">${big(v)}</b><i style="width:${Math.max(1, v / tot * 100).toFixed(1)}%"></i></div>`;
  return `<div class="tkonto"><div><span class="label">Aktiva</span>${row('Zentralbankgeld', b.cbRes, 'cbres')}${row('Staatsanleihen', b.gov)}${row('Kredite Investment Grade', b.ig)}${row('Kredite High Yield', b.hy)}${b.mrg ? row('Margin-Finanzierung', b.mrg) : ''}${b.vl ? row('Startup-Kredite', b.vl, 'ventureloan') : ''}<div class="tk tot"><span>Bilanzsumme</span><b class="num">${big(tot)}</b></div></div>
    <div><span class="label">Passiva</span>${row('Kundeneinlagen', b.dep)}${row('Zentralbank-Repo', b.repo, 'bkrepo')}${b.bnd ? row('Bank-Anleihen', b.bnd) : ''}${row('Kernkapital (CET1)', b.cet1, 'cet1')}<div class="tk tot"><span>Bilanzsumme</span><b class="num">${big(E.liabs(b))}</b></div></div></div>`;
}
function sliderHTML(b) {
  const s = U().set || (U().set = Object.assign({}, b.set)), r = E.rates(Object.assign({}, b, { set: s }));
  const val = k => k === 'dr' ? `${pct(r.dep, 2)} Einlagenzins` : k === 'ls' ? `${pct(r.ig, 2)} / HY ${pct(r.hy, 2)}` : k === 'risk' ? `${pct(s.risk, 0)} High Yield` : `${pct(s.bq, 0)} der Einlagen`;
  return Object.entries(E.SLIDERS).map(([k, D]) => `<label class="vsl"><span>${D.name} ${info('bk' + k)}</span><input type="range" id="bks-${k}" min="${D.min}" max="${D.max}" step="${D.step}" value="${s[k]}" aria-label="${D.name}"><b id="bks-${k}-v">${val(k)}</b></label>`).join('')
    + `<div class="btns"><button class="btn sm" data-a="bkset">Übernehmen</button><button class="btn sm ghost" data-a="bkstress">Stresstest starten</button></div><div id="bk-st"></div>`;
}
for (const k of ['dr', 'ls', 'risk', 'bq']) inputs['bks-' + k] = el => { const u = U(); u.set = u.set || Object.assign({}, S.A.bk.set); u.set[k] = +el.value; const r = E.rates(Object.assign({}, S.A.bk, { set: u.set })); const v = $('#bks-' + k + '-v'); if (v) v.textContent = k === 'dr' ? `${pct(r.dep, 2)} Einlagenzins` : k === 'ls' ? `${pct(r.ig, 2)} / HY ${pct(r.hy, 2)}` : k === 'risk' ? `${pct(u.set.risk, 0)} High Yield` : `${pct(u.set.bq, 0)} der Einlagen`; };
actions.bkset = () => act({ type: 'bset', ...U().set });
actions.bkstress = () => { const b = S.A.bk, a = E.stress(b, { dz: 0.02, rec: true, run: 0.2 }), c = E.stress(b, { dz: 0.03, rec: true, run: 0.3 });
  put('bk-st', `<div class="lines" style="margin-top:10px"><div><span>Szenario A: Leitzins +2 %-Punkte, Rezession, 20 % Einlagenabzug</span><b class="${a.pass ? 'up' : 'dn'}">CET1 ${pct(a.ratio)} · ${a.pass ? 'bestanden' : 'durchgefallen'}</b></div>
    <div><span>Szenario B: Leitzins +3 %-Punkte, tiefe Rezession, 30 % Einlagenabzug</span><b class="${c.pass ? 'up' : 'dn'}">CET1 ${pct(c.ratio)} · ${c.pass ? 'bestanden' : 'durchgefallen'}</b></div>
    <div><span>Anleiheverlust / Kreditverluste (A)</span><b>${big(a.bondLoss)} / ${big(a.credLoss)}</b></div></div><p class="note">Vorschau ohne Wirkung auf deine Bank. Abhilfe: weniger Anleihen (Duration), weniger High Yield, mehr Kapital.</p>`); };
function capHTML(b) {
  return `<label class="field"><span>Betrag</span><input class="inp" id="bk-cap" inputmode="decimal" placeholder="z. B. 500.000"></label><div class="btns" style="margin-top:8px"><button class="btn sm" data-a="bkcap" data-v="in">Kapital zuführen</button><button class="btn sm ghost" data-a="bkcap" data-v="out">Dividende ausschütten</button></div>
    <p class="note">Gewinne bleiben als Kernkapital in der Bank. Dividenden nur, solange die CET1-Quote danach über ${pct(E.BANK.minCET1 + 0.02)} bleibt.</p>`;
}
actions.bkcap = el => { const amt = parseNum(($('#bk-cap') || {}).value || ''), dir = el.dataset.v; act({ type: 'bcap', dir, amt }); };

/* ---------- Ansicht ---------- */
export function render() {
  for (const k in last) delete last[k];
  const A = S.A, b = A.bk; if (!b || b.dead) return foundHTML();
  const u = U();
  return `<div class="stack" style="gap:16px"><div style="display:flex;justify-content:space-between;align-items:flex-end;gap:16px;flex-wrap:wrap"><div><span class="label">Meine Bank ${info('bank')} · <span id="bk-rk">${esc(E.rankOf(b).nm)}</span> ${info('bkrank')} · <button class="link" data-a="bkco" data-v="0">Tutorial</button></span><h1 class="h1" style="margin:2px 0 0">${esc(b.nm)}</h1>${E.ownerHold(A, 'b') ? `<div class="small fg2" style="margin-top:4px">gehört ${esc(E.ownerHold(A, 'b').name)} – Kapitalerhöhungen und Dividenden laufen über die Holding</div>` : ''}</div>
    <div class="seg">${TABS.map(([k, l]) => `<button data-a="bktab" data-v="${k}" class="${u.tab === k ? 'on' : ''}">${l}</button>`).join('')}</div></div>
    <div id="bk-kpi"></div><div id="bk-ev"></div><div id="bk-tab">${tabHTML(u.tab)}</div></div>`;
}
function tabHTML(tab) {
  if (tab === 'bil') return `<div class="grid2"><div class="stack" style="gap:0"><section class="sec" style="border-top:0" id="bk-live-sec"><h2>Heute live ${info('bklive')}</h2><div id="bk-live"></div></section><section class="sec"><h2>Bilanz (T-Konto) ${info('tkonto')}</h2><div id="bk-t"></div></section></div>
    <aside class="stack"><section class="sec" style="border-top:0;padding-top:0" id="bk-sl"><h2>Zinsen & Risiko ${info('stress')}</h2>${sliderHTML(S.A.bk)}</section><section class="sec"><h2>Kapital</h2>${capHTML(S.A.bk)}</section></aside></div>`;
  return TAB_HTML[tab] ? TAB_HTML[tab]() : '';
}
export const TAB_HTML = {}, TAB_UPD = {};
actions.bktab = el => { U().tab = el.dataset.v; S.rebuild(); };
export function update() {
  const b = S.A.bk, has = !!(b && !b.dead); if (has !== !!$('#bk-kpi')) { S.rebuild(); return; } // gegründet oder abgewickelt → Ansicht wechseln
  if (!has) return; put('bk-kpi', kpiHTML(b)); put('bk-ev', evHTML(b)); put('bk-rk', esc(E.rankOf(b).nm));
  const tab = U().tab; if (tab === 'bil') { put('bk-live', liveHTML(b)); put('bk-t', tHTML(b)); } else if (TAB_UPD[tab]) TAB_UPD[tab](b);
  coachAuto();
}

/* ---------- Research Desk ---------- */
const R = () => S.UI.bkr || (S.UI.bkr = { id: '', rt: 1, h: 8, tag: '', pt: '' });
const RCL = { 2: 'ok', 1: 'ok', 0: 'n', '-1': 'crit', '-2': 'crit' };
TAB_HTML.res = () => {
  const r = R(), st = E.byCls('stock').filter(x => !x.delisted).sort((a, b) => a.name.localeCompare(b.name)); if (!r.id && st.length) r.id = st[0].id;
  return `<div class="grid2"><div class="stack" style="gap:0"><section class="sec" style="border-top:0"><h2>Aktive Ratings ${info('research')}</h2><div id="bk-rl"></div></section></div>
    <aside class="stack"><section class="sec" style="border-top:0;padding-top:0"><h2>Neue Prognose veröffentlichen</h2>
      <label class="field"><span>Aktie</span><select id="bkr-id" class="inp">${st.map(x => `<option value="${x.id}" ${x.id === r.id ? 'selected' : ''}>$${x.id} · ${esc(x.name)}</option>`).join('')}</select></label>
      <div class="chips" style="margin:10px 0">${[2, 1, 0, -1, -2].map(v => `<button class="chip ${r.rt === v ? 'on' : ''}" data-a="bkrt" data-v="${v}">${E.RATING[v]}</button>`).join('')}</div>
      <label class="field"><span>Kursziel (€)</span><input class="inp" id="bkr-pt" inputmode="decimal" value="${esc(r.pt)}"></label>
      <div class="pcrow" style="margin:10px 0"><span class="small fg2">Horizont</span><span class="chips">${E.RES.horizons.map(h => `<button class="chip ${r.h === h ? 'on' : ''}" data-a="bkrh" data-v="${h}">${h} Wochen</button>`).join('')}</span></div>
      <label class="field"><span>Investment Case (optional)</span><select id="bkr-tag" class="inp"><option value="">–</option>${E.CASE_TAGS.map(t => `<option ${r.tag === t ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
      <p class="small" id="bkr-prev" style="margin:10px 0"></p><div class="btns"><button class="btn sm" data-a="bkrpub">Veröffentlichen</button></div></section></aside></div>`;
};
TAB_UPD.res = b => {
  const L = b.res || [], acc = E.accuracy(b);
  put('bk-rl', `<div class="lines" style="margin-bottom:12px"><div><span>Research-Ruf</span><b>${fmt(b.rr ?? 50, 0)} / 100</b></div><div><span>Trefferquote (Accuracy)</span><b>${acc === null ? '–' : pct(acc, 0)} <span class="fg2">${(b.acc || { hit: 0 }).hit}/${(b.acc || { tot: 0 }).tot}</span></b></div><div><span>Compliance</span><b class="${(b.cpl || 0) >= 50 ? 'dn' : (b.cpl || 0) >= 25 ? 'amb' : 'up'}">${(b.cpl || 0) >= 50 ? 'im Visier der Aufsicht' : (b.cpl || 0) >= 25 ? 'erhöht' : 'unauffällig'}</b></div></div>`
    + (L.length ? L.slice().reverse().map(r => { const x = E.I(r.id); if (!x) return ''; const mv = x.price / r.p0 - 1, prog = r.pt !== r.p0 ? (x.price - r.p0) / (r.pt - r.p0) : 0;
      return `<div class="rrow"><button class="link ptk" data-go="i-${r.id}">$${r.id}</button><span class="pill ${RCL[r.rt]}">${E.RATING[r.rt]}</span><span class="small">Ziel ${E.fmtPx(x, r.pt)} · seit Rating <b class="${sc(mv)}">${pctS(mv, 1)}</b> · noch ${Math.max(0, Math.ceil((r.dl - E.M.t) / 864e5))} Tage</span><div class="meter"><i style="width:${Math.max(0, Math.min(100, prog * 100)).toFixed(0)}%"></i></div></div>`; }).join('') : '<p class="note">Noch keine Ratings. Treffsichere Kursziele steigern den Research-Ruf, mehr Kunden und ETF-Zuflüsse.</p>'));
  bkrPrev();
};
function bkrPrev() {
  const el = $('#bkr-prev'); if (!el) return; const r = R(), x = E.I(r.id), pt = parseNum(($('#bkr-pt') || {}).value || r.pt || '');
  if (!x) return; if (!(pt > 0)) { el.innerHTML = `<span class="fg2">Aktueller Kurs ${E.fmtPx(x, x.price)}. Bitte ein Kursziel eingeben.</span>`; return; }
  const prev = (S.A.bk.res || []).find(q => q.id === x.id), imp = E.ratingImpact(S.A, x, r.rt, prev ? prev.rt : null, pt), nw = Math.max(1, E.totals(S.A).total), own = Math.max(0, E.exposure(S.A, x.id, E.derivValue)) / nw;
  el.innerHTML = `Upside ${pctS(pt / x.price - 1, 1)} · erwartete Kurswirkung <b class="${sc(imp)}">${pctS(imp, 1)}</b>${r.rt >= 1 && pt > x.price * 1.25 && own > 0.05 ? ' · <span class="dn">Achtung: Du hältst selbst eine große Position – Interessenkonflikt!</span>' : ''}`;
}
changes['bkr-id'] = el => { R().id = el.value; const x = E.I(el.value); const p = $('#bkr-pt'); if (p && x) { p.value = (+(x.price * 1.15).toPrecision(4)).toString().replace('.', ','); R().pt = p.value; } bkrPrev(); };
inputs['bkr-pt'] = el => { R().pt = el.value; bkrPrev(); };
changes['bkr-tag'] = el => { R().tag = el.value; };
actions.bkrt = el => { R().rt = +el.dataset.v; el.parentElement.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === el)); bkrPrev(); };
actions.bkrh = el => { R().h = +el.dataset.v; el.parentElement.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === el)); };
actions.bkrpub = async el => { const r = R(); el.disabled = true; await act({ type: 'brate', id: r.id, rt: r.rt, pt: parseNum(($('#bkr-pt') || {}).value || ''), h: r.h, tag: r.tag || null }); el.disabled = false; };

/* ---------- Produkt-Fabrik ---------- */
const FB = () => S.UI.bkf || (S.UI.bkf = { nm: '', tk: '', ter: 0.5, rows: [{ id: '', w: '' }, { id: '', w: '' }, { id: '', w: '' }], yrs: 5 });
TAB_HTML.fab = () => {
  const f = FB(), st = E.byCls('stock').filter(x => !x.delisted).sort((a, b) => a.name.localeCompare(b.name)), opts = sel => `<option value="">Aktie wählen</option>` + st.map(x => `<option value="${x.id}" ${x.id === sel ? 'selected' : ''}>$${x.id} · ${esc(x.name)}</option>`).join('');
  return `<div class="grid2"><div class="stack" style="gap:0"><section class="sec" style="border-top:0"><h2>Deine Produkte ${info('etfown')}</h2><div id="bk-pl"></div></section>
      <section class="sec"><h2>Bank-Anleihen ${info('bankbond')}</h2><div id="bk-bt"></div>
      <div class="pcrow" style="margin-top:8px"><span class="chips">${E.FAB.bondYrs.map(y => `<button class="chip ${f.yrs === y ? 'on' : ''}" data-a="bkby" data-v="${y}">${y} Jahre</button>`).join('')}</span></div>
      <div class="row2" style="margin-top:8px"><label class="field"><span>Volumen (€)</span><input class="inp" id="bkb-amt" inputmode="decimal"></label><label class="field"><span>Kupon (%)</span><input class="inp" id="bkb-cpn" inputmode="decimal"></label></div>
      <div class="btns" style="margin-top:8px"><button class="btn sm" data-a="bkbond">Anleihe platzieren</button></div></section></div>
    <aside class="stack"><section class="sec" style="border-top:0;padding-top:0"><h2>Neuen ETF auflegen</h2>
      <div class="row2"><label class="field"><span>Name</span><input class="inp" id="bkf-nm" maxlength="40" placeholder="Novadex AI & Cloud Leaders" value="${esc(f.nm)}"></label><label class="field"><span>Ticker</span><input class="inp" id="bkf-tk" maxlength="6" placeholder="NVXAI" value="${esc(f.tk)}"></label></div>
      <div id="bkf-rows" class="stack" style="gap:6px;margin-top:10px">${f.rows.map((r, i) => `<div class="pcrow"><select class="inp sel" id="bkf-id-${i}" style="flex:1">${opts(r.id)}</select><input class="inp" id="bkf-w-${i}" inputmode="decimal" placeholder="%" style="width:74px" value="${esc(r.w)}"></div>`).join('')}</div>
      <div class="btns" style="margin-top:6px"><button class="btn sm ghost" data-a="bkfadd" ${f.rows.length >= 8 ? 'disabled' : ''}>+ Aktie</button><button class="btn sm ghost" data-a="bkfeq">Gleich gewichten</button></div>
      <label class="vsl" style="margin-top:8px"><span>TER</span><input type="range" id="bkf-ter" min="0.15" max="1.2" step="0.05" value="${f.ter}"><b id="bkf-ter-v">${fmt(f.ter, 2)} %</b></label>
      <p class="small" id="bkf-sum" style="margin:6px 0"></p><div class="btns"><button class="btn sm" data-a="bkfgo">ETF auflegen</button></div>
      <p class="note">Startkapital (Seed) ${fmtE(E.FAB.seed, 0)} aus der Bank. Zuflüsse kaufen die Bestandteile – leichter Kaufdruck auf deine Aktien. Die TER fließt wöchentlich an die Bank.</p></section></aside></div>`;
};
const fabSum = () => { const f = FB(), sum = f.rows.reduce((s, r) => s + (parseNum(r.w) || 0), 0), el = $('#bkf-sum'); if (el) el.innerHTML = `Summe der Gewichte: <b class="${Math.abs(sum - 100) <= 0.5 ? 'up' : 'dn'}">${fmt(sum, 1)} %</b> · ${f.rows.filter(r => r.id).length} Aktien`; };
TAB_UPD.fab = b => {
  const L = Object.entries(b.etf || {}); put('bk-pl', L.length ? `<div class="lines">${L.map(([tk, e]) => { const x = E.I(tk); if (!x) return ''; const perf = x.price / e.nav0 - 1;
    return `<div><span><button class="link ptk" data-go="i-${tk}">$${tk}</button> ${esc(x.name)}<br><span class="small fg2">AUM ${big(e.aum)} · Netto-Zuflüsse ${big(e.flow || 0)} · TER verdient ${big(e.fees)}</span></span><b class="num">${E.fmtPx(x, x.price)} <span class="${sc(perf)}">${pctS(perf, 1)}</span></b></div>`; }).join('')}</div>` : '<p class="note">Noch keine eigenen ETFs.</p>');
  const T = E.bondTerms(b, FB().yrs); put('bk-bt', `<div class="lines"><div><span>Rating der Bank</span><b>${T.rating}</b></div><div><span>Mindestkupon (${FB().yrs} Jahre)</span><b>${pct(T.min, 2)}</b></div><div><span>Platzierbar</span><b>${big(Math.max(0, T.max))}</b></div><div><span>Ausstehend</span><b>${big(b.bnd)} ${b.bnd ? `· Ø ${pct(b.bc, 2)}` : ''}</b></div></div>`);
  fabSum();
};
for (let i = 0; i < 8; i++) { changes['bkf-id-' + i] = el => { FB().rows[i].id = el.value; fabSum(); }; inputs['bkf-w-' + i] = el => { FB().rows[i].w = el.value; fabSum(); }; }
inputs['bkf-nm'] = el => { FB().nm = el.value; }; inputs['bkf-tk'] = el => { FB().tk = el.value.toUpperCase(); };
inputs['bkf-ter'] = el => { FB().ter = +el.value; const v = $('#bkf-ter-v'); if (v) v.textContent = fmt(+el.value, 2) + ' %'; };
actions.bkfadd = () => { FB().rows.push({ id: '', w: '' }); S.rebuild(); };
actions.bkfeq = () => { const f = FB(), n = f.rows.filter(r => r.id).length || f.rows.length, w = Math.floor(10000 / n) / 100; f.rows.forEach((r, i) => { r.w = String(i === 0 ? +(100 - w * (n - 1)).toFixed(2) : w).replace('.', ','); }); S.rebuild(); };
actions.bkfgo = async el => { const f = FB(); el.disabled = true; const r = await act({ type: 'betf', nm: f.nm, tk: f.tk, ter: f.ter / 100, comp: f.rows.filter(x => x.id).map(x => ({ id: x.id, w: parseNum(x.w) })) }); el.disabled = false; if (r.ok) { S.UI.bkf = null; S.rebuild(); } };
actions.bkby = el => { FB().yrs = +el.dataset.v; el.parentElement.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === el)); last['bk-bt'] = ''; update(); };
actions.bkbond = () => act({ type: 'bbond', yrs: FB().yrs, amt: parseNum(($('#bkb-amt') || {}).value || ''), cpn: (parseNum(($('#bkb-cpn') || {}).value || '') || 0) / 100 });

/* ---------- Investment Banking ---------- */
const IBU = () => S.UI.bki || (S.UI.bki = { fee: 3, band: 'fair' });
TAB_HTML.ib = () => `<div class="grid2"><div class="stack" style="gap:0"><section class="sec" style="border-top:0"><h2>Offene Mandate ${info('ibank')}</h2><div id="bk-deals"></div></section>
    <section class="sec"><h2>Begleitete Emissionen</h2><div id="bk-mand"></div></section></div>
  <aside class="stack"><section class="sec" style="border-top:0;padding-top:0"><h2>Erträge</h2><div id="bk-inc"></div></section>
    <section class="sec"><h2>Vermögensverwaltung ${info('wealth')}</h2><div id="bk-wm"></div></section>
    <section class="sec"><h2>Compliance</h2><div id="bk-cpl"></div></section></aside></div>`;
TAB_UPD.ib = b => {
  const D = (E.M.ipo && E.M.ipo.list) || [], me = 'u' + S.A.uid, u = IBU();
  put('bk-deals', D.length ? D.map(d => { const mine = d.bids.find(q => q.b === me);
    return `<div class="dxc" style="margin-bottom:8px"><div class="dxh"><b>${d.kind === 'ipo' ? 'Börsengang' : 'Kapitalerhöhung'}: ${esc(d.nm)}</b><span class="sp"></span><span class="small fg2">Abschluss ${E.fDate(d.close)}</span></div>
      <span class="small fg2">Volumen ${big(d.raise)}${d.sector ? ' · ' + esc(E.SECTORS[d.sector] || '') : ''} · ${d.bids.length} Gebot${d.bids.length === 1 ? '' : 'e'} von Spielerbanken</span>
      ${mine ? `<span class="small">Dein Gebot: ${fmt(mine.fee * 100, 1)} % Gebühr, Spanne ${esc({ cons: 'konservativ', fair: 'marktgerecht', aggr: 'aggressiv' }[mine.band])}</span>` : ''}
      <div class="pcrow"><label class="ptog">Gebühr <input class="inp" style="width:70px" id="bki-fee-${d.id}" inputmode="decimal" value="${fmt(u.fee, 1)}"> %</label><select class="inp sel" id="bki-band-${d.id}">${[['cons', 'Konservativ'], ['fair', 'Marktgerecht'], ['aggr', 'Aggressiv']].map(([k, l]) => `<option value="${k}" ${u.band === k ? 'selected' : ''}>${l}</option>`).join('')}</select><button class="btn sm" data-a="bkbid" data-v="${d.id}">${mine ? 'Gebot ändern' : 'Bewerben'}</button></div></div>`; }).join('')
    : '<p class="note">Gerade keine Emissionen. Etwa alle 4–6 Wochen plant eine KI-Firma einen Börsengang oder eine Kapitalerhöhung.</p>');
  put('bk-mand', (b.mand || []).length ? `<div class="lines">${b.mand.slice().reverse().map(m => `<div><span>${m.id && E.I(m.id) ? `<button class="link ptk" data-go="i-${m.id}">${esc(m.nm)}</button>` : esc(m.nm)} <span class="small fg2">${E.fDate(m.t)}</span></span><b class="${m.ok ? 'up' : 'dn'}">${big(m.fee)}</b></div>`).join('')}</div>` : '<p class="note">Noch keine Mandate.</p>');
  put('bk-inc', `<div class="lines"><div><span>Emissionsgebühren</span><b>${big(b.ibInc || 0)}</b></div><div><span>Prime Brokerage (Kreditzinsen der Trader)</span><b>${big(b.pbInc || 0)}</b></div><div><span>Margin-Finanzierung (Bilanz)</span><b>${big(b.mrg || 0)}</b></div><div><span>Derivate-Desk</span><b class="${sc(b.dxPnl || 0)}">${big((b.dxInc || 0) + (b.dxPnl || 0))}</b></div></div>`);
  put('bk-wm', Object.entries(E.WM).map(([k, D]) => { const m = (b.wm || {})[k] || { aum: 0, on: 0, fees: 0, hw: 0 }, dd = m.hw > 0 ? 1 - m.aum / m.hw : 0;
    return `<div class="rrow" style="grid-template-columns:1fr auto"><span><b>${D.name}</b> <span class="small fg2">${pct(D.eq, 0)} Aktien · Gebühr ${pct(D.fee, 1)} · max. Drawdown ${pct(D.dd, 0)}</span><br><span class="small">AUM ${big(m.aum)} · Gebühren ${big(m.fees)}${dd > 0.01 ? ` · <span class="${dd > D.dd ? 'dn' : 'amb'}">Drawdown ${pct(dd, 1)}</span>` : ''}</span></span><button class="pfb ${m.on ? 'on' : ''}" data-a="bkwm" data-v="${k}" aria-pressed="${!!m.on}">${m.on ? 'Angeboten' : 'Anbieten'}</button></div>`; }).join(''));
  const c = b.cpl || 0; put('bk-cpl', `<div class="lines"><div><span>Compliance-Meter</span><b class="${c >= 50 ? 'dn' : c >= 25 ? 'amb' : 'up'}">${c >= 50 ? 'im Visier der Aufsicht' : c >= 25 ? 'erhöht' : 'unauffällig'}</b></div></div><div class="meter"><i style="width:${Math.min(100, c)}%"></i></div><p class="note">Kaufempfehlungen für eigene Positionen, eigene ETFs oder frisch begleitete Emissionen fallen auf. Ab 70: Bußgeld und Ruf-Verlust.</p>`);
};
actions.bkbid = el => { const id = el.dataset.v, fee = parseNum(($('#bki-fee-' + id) || {}).value || '3'), band = ($('#bki-band-' + id) || {}).value || 'fair'; IBU().fee = fee; IBU().band = band; act({ type: 'bbid', id, fee: fee / 100, band }); };
actions.bkwm = el => { const k = el.dataset.v, on = el.getAttribute('aria-pressed') !== 'true'; act({ type: 'bwm', k, on }); };

/* ---------- Derivate-Desk (in der Produkt-Fabrik) ---------- */
const DK = () => S.UI.bkd || (S.UI.bkd = { und: '', kind: 'ko', dir: 1, lev: 5, mny: 1, h: 8, spr: 0.3, fin: 3 });
const deskHTML = () => { const d = DK(), st = E.byCls('stock').filter(x => !x.delisted).sort((a, b) => a.name.localeCompare(b.name)), hot = E.hypeList(); if (!d.und && st.length) d.und = hot[0] || st[0].id;
  return `<section class="sec"><h2>Derivate-Desk ${info('desk')}</h2>${hot.length ? `<p class="small" style="margin:0 0 8px">Pulse-Hype gerade: ${hot.map(id => `<button class="link ptk" data-a="bkdund" data-v="${id}">$${id}</button>`).join(' ')}</p>` : ''}
    <div class="row2"><label class="field"><span>Basiswert</span><select class="inp" id="bkd-und">${st.map(x => `<option value="${x.id}" ${x.id === d.und ? 'selected' : ''}>$${x.id} · ${esc(x.name)}</option>`).join('')}</select></label>
      <label class="field"><span>Produkt</span><select class="inp" id="bkd-kind">${[['ko', 'Knock-Out'], ['opt', 'Optionsschein'], ['fac', 'Faktor'], ['disc', 'Discount'], ['bonus', 'Bonus']].map(([k, l]) => `<option value="${k}" ${d.kind === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label></div>
    <div class="pcrow" style="margin:8px 0"><span class="chips">${[[1, 'Long / Call'], [-1, 'Short / Put']].map(([v, l]) => `<button class="chip ${d.dir === v ? 'on' : ''}" data-a="bkddir" data-v="${v}">${l}</button>`).join('')}</span>
      <label class="ptog">Hebel <input class="inp" style="width:60px" id="bkd-lev" inputmode="decimal" value="${d.lev}"></label><label class="ptog">Strike/Cap/Barriere × Kurs <input class="inp" style="width:64px" id="bkd-mny" inputmode="decimal" value="${String(d.mny).replace('.', ',')}"></label></div>
    <div class="pcrow"><label class="ptog">Spread % <input class="inp" style="width:60px" id="bkd-spr" inputmode="decimal" value="${String(d.spr).replace('.', ',')}"></label><label class="ptog">Finanzierung % p. a. <input class="inp" style="width:60px" id="bkd-fin" inputmode="decimal" value="${String(d.fin).replace('.', ',')}"></label><span class="chips">${[4, 8, 12].map(h => `<button class="chip ${d.h === h ? 'on' : ''}" data-a="bkdh" data-v="${h}">${h} Wo.</button>`).join('')}</span></div>
    <div class="btns" style="margin-top:8px"><button class="btn sm" data-a="bkdgo">Derivat auflegen</button></div>
    <h2 style="margin-top:16px">Risiko je Basiswert</h2><div id="bk-risk"></div>
    <div class="pcrow" style="margin-top:8px"><span class="small fg2">Absicherung</span><span class="chips"><button class="chip" data-a="bkdhedge" data-v="1" id="bkdh-1">Voll-Hedge</button><button class="chip" data-a="bkdhedge" data-v="0.5" id="bkdh-05">Teil-Hedge</button></span><label class="ptog">Limit je Basiswert <input class="inp" style="width:110px" id="bkd-lim" inputmode="decimal"></label><button class="btn sm ghost" data-a="bkdlim">Setzen</button></div></section>`; };
const prevFab = TAB_HTML.fab; TAB_HTML.fab = () => prevFab().replace('</aside></div>', deskHTML() + '</aside></div>');
const prevFabU = TAB_UPD.fab; TAB_UPD.fab = b => { prevFabU(b); const own = ((E.M.dx && E.M.dx.prod) || []).filter(p => p.iss === 'b' + S.A.uid), net = b.net || {}, desk = b.desk || { hedge: 1, lim: E.DESK.lim };
  put('bk-risk', `${own.length ? `<div class="lines">${own.map(p => `<div><span>${esc(E.productName(p))}</span><b class="small">${p.und}</b></div>`).join('')}</div>` : '<p class="note">Noch keine eigenen Derivate.</p>'}
    ${Object.keys(net).length ? `<div class="lines" style="margin-top:8px">${Object.entries(net).map(([id, v]) => `<div><span>Netto-Kundendelta $${id}</span><b class="${Math.abs(v) > desk.lim * 0.8 ? 'dn' : ''}">${big(v)} / Limit ${big(desk.lim)}</b></div>`).join('')}</div>` : ''}
    <div class="lines" style="margin-top:8px"><div><span>Spread-Erträge (Kundenhandel)</span><b>${big(b.dxInc || 0)}</b></div><div><span>Hedge-/Finanzierungs-Ergebnis</span><b class="${sc(b.dxPnl || 0)}">${big(b.dxPnl || 0)}</b></div></div>`);
  for (const [v, id] of [[1, 'bkdh-1'], [0.5, 'bkdh-05']]) { const el = $('#' + id); if (el) el.classList.toggle('on', desk.hedge === v); } };
changes['bkd-und'] = el => { DK().und = el.value; }; changes['bkd-kind'] = el => { DK().kind = el.value; };
for (const k of ['lev', 'mny', 'spr', 'fin']) inputs['bkd-' + k] = el => { DK()[k] = parseNum(el.value) || DK()[k]; };
actions.bkdund = el => { DK().und = el.dataset.v; const s = $('#bkd-und'); if (s) s.value = el.dataset.v; };
actions.bkddir = el => { DK().dir = +el.dataset.v; el.parentElement.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === el)); };
actions.bkdh = el => { DK().h = +el.dataset.v; el.parentElement.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === el)); };
actions.bkdgo = () => { const d = DK(); act({ type: 'bdx', und: d.und, kind: d.kind, dir: d.dir, lev: d.lev, mny: d.mny, h: d.h, spr: d.spr / 100, fin: d.fin / 100 }); };
actions.bkdhedge = el => act({ type: 'bdxset', hedge: +el.dataset.v });
actions.bkdlim = () => act({ type: 'bdxset', lim: parseNum(($('#bkd-lim') || {}).value || '') });

/* ---------- Spielebene: Live-Tagesbilanz, Ereignisse, Rang, Wochenziele, Liga ---------- */
const hhmm = t => new Date(t).toISOString().slice(11, 16);
function liveHTML(b) {
  const hp = b.hp || [], mx = Math.max(1, ...hp.map(Math.abs)), sum = hp.reduce((s, x) => s + x, 0), tk = b.tk || [];
  const off = Math.max(0, (b.sl || 0) - hp.length), bars = Array.from({ length: E.BK_SLICES }, (_, i) => { const v = hp[i - off]; return v === undefined ? `<i class="nx" title="${8 + i}–${9 + i} Uhr"></i>` : `<i class="${v >= 0 ? 'up' : 'dn'}" style="height:${Math.max(4, Math.abs(v) / mx * 100).toFixed(0)}%" title="${8 + i}–${9 + i} Uhr: ${fmtE(v, 0)}"></i>`; }).join('');
  return `<div class="pcrow" style="justify-content:space-between"><span class="small fg2">Ergebnis heute (${hp.length} von ${E.BK_SLICES} Stunden)</span><b class="num ${sc(sum)}">${fmtE(sum, 0)}</b></div>
    <div class="hbars" role="img" aria-label="Ergebnis je Handelsstunde">${bars}</div><div class="hbx"><span>8 Uhr</span><span>15 Uhr</span><span>22 Uhr</span></div>
    ${tk.length ? `<div class="lines tick">${tk.map(x => `<div><span><span class="fg2 small">${hhmm(x[0])}</span> ${esc(x[1])}</span><b class="${x[3] ? '' : sc(x[2])}">${x[2] ? (x[3] ? big(x[2]) : fmtE(x[2], 0)) : ''}</b></div>`).join('')}</div>` : '<p class="note">Der Ticker füllt sich mit der ersten Handelsstunde.</p>'}`;
}
function evHTML(b) {
  const L = b.ev || []; if (!L.length) return '';
  return `<div class="evs">${L.map(e => { const D = E.BKEV[e.k]; if (!D) return ''; const h = Math.max(0, Math.ceil((e.until - E.M.t) / 36e5));
    return `<div class="evc"><div class="pcrow" style="justify-content:space-between"><b>${esc(D.t)} ${info('bkev')}</b><span class="small fg2">noch ${h} Std.</span></div><p class="small" style="margin:4px 0 8px">${esc(D.d(e))}</p>
      <div class="evo">${D.o.map((o, i) => `<button class="btn sm ${i ? 'ghost' : ''}" data-a="bkev" data-i="${e.i}" data-v="${i}"><span>${esc(o.l)}</span><small>${esc(typeof o.fx === 'function' ? o.fx(e) : o.fx)}</small></button>`).join('')}</div></div>`; }).join('')}</div>`;
}
actions.bkev = async el => { el.disabled = true; await act({ type: 'bev', i: +el.dataset.i, o: +el.dataset.v }); };

TAB_HTML.liga = () => `<div class="grid2"><div class="stack" style="gap:0"><section class="sec" style="border-top:0" id="bk-goal-sec"><h2>Wochenziele ${info('bkgoal')}</h2><div id="bk-goal"></div></section>
    <section class="sec"><h2>Rang ${info('bkrank')}</h2><div id="bk-rank"></div></section></div>
  <aside class="stack"><section class="sec" style="border-top:0;padding-top:0" id="bk-liga-sec"><h2>Bank-Liga ${info('bkliga')}</h2><div id="bk-liga"></div></section></aside></div>`;
TAB_UPD.liga = b => {
  const G = (b.goal && b.goal.list) || [];
  put('bk-goal', G.length ? G.map(g => { const p = E.goalProg(b, g); return `<div class="rrow" style="grid-template-columns:1fr auto"><span>${g.done ? '✓ ' : ''}${esc(E.goalName(g))}</span><b class="small ${g.done ? 'up' : ''}">${g.done ? 'geschafft' : fmt(p * 100, 0) + ' %'}</b><div class="meter" style="grid-column:1/-1"><i style="width:${(p * 100).toFixed(0)}%"></i></div></div>`; }).join('')
    + `<p class="note">Belohnung je Ziel: ${fmtE(Math.max(25000, Math.round(b.cet1 * 0.005 / 1000) * 1000), 0)} Kernkapital und +2 Ruf. Neue Ziele jeden Montag.</p>` : '<p class="note">Die Wochenziele erscheinen mit der ersten Handelsstunde.</p>');
  const ri = E.rankIdx(b), nx = E.rankNext(b);
  put('bk-rank', `<div class="rankbar">${E.RANKS.map((r, i) => `<span class="${i < ri ? 'done' : i === ri ? 'on' : ''}">${esc(r.nm)}</span>`).join('')}</div>
    <div class="lines" style="margin-top:8px"><div><span>Jetzt: ${esc(E.RANKS[ri].nm)}</span><b class="small">${E.DESK.maxOwn + E.RANKS[ri].desk} Desk-Produkte · ${E.FAB.maxEtf + E.RANKS[ri].etf} ETFs</b></div>
    ${nx ? `<div><span>Bilanzsumme für ${esc(nx.nm)}</span><b>${big(E.assets(b))} / ${big(nx.a)}</b></div><div><span>Ruf für ${esc(nx.nm)}</span><b>${fmt(b.rep, 0)} / ${nx.rep}</b></div>` : '<div><span>Höchster Rang erreicht</span><b class="up">Systembank</b></div>'}</div>
    ${nx ? `<div class="meter" style="margin-top:6px"><i style="width:${(nx.p * 100).toFixed(0)}%"></i></div>` : ''}`);
  const Lg = E.M.bkLg || {}, live = Lg.live || [], last = Lg.last, row = (r, i, pz) => `<div><span>${i + 1}. <b>${esc(r.nm)}</b> <span class="small fg2">${esc(r.pl)} · ${esc(r.rk)}</span></span><b class="${sc(r.roe)}">${pctS(r.roe, 2)}${pz && r.pz ? ` · ${fmtE(r.pz, 0)}` : ''}</b></div>`;
  put('bk-liga', `<span class="label">Diese Woche (Eigenkapitalrendite)</span>${live.length ? `<div class="lines">${live.map((r, i) => row(r, i)).join('')}</div>` : '<p class="note">Noch keine Werte in dieser Woche.</p>'}
    <p class="note">Prämien zum Wochenwechsel: ${E.LIGA.prize.map(x => fmtE(x, 0)).join(' / ')} ab ${E.LIGA.min} Banken.${(Lg.n || 0) < E.LIGA.min ? ' Es fehlen noch Mitspieler mit eigener Bank.' : ''}</p>
    ${last && last.rows && last.rows.length ? `<span class="label" style="margin-top:12px;display:block">Letzte Woche</span><div class="lines">${last.rows.map((r, i) => row(r, i, 1)).join('')}</div>` : ''}`);
};

/* ---------- Hebelprodukte (Produkt-Fabrik): automatisch auf alle Aktien und den Index ---------- */
const loHTML = () => { const i = E.M.dx && E.M.dx.iss['b' + S.A.uid];
  return `<section class="sec" id="bk-lo-sec"><h2>Hebelprodukte ${info('levoffer')}</h2>
    <p class="small" style="margin:0 0 8px">Deine Bank bietet automatisch Turbos, Faktoren und Optionsscheine auf alle Aktien und den WELTIX an. Sie erscheint bei allen Spielern in der Bankauswahl des Hebel-Rechners. Ein niedriger Spread lockt Kunden.</p>
    <div class="pcrow"><label class="ptog">Spread % <input class="inp" style="width:64px" id="bklo-spr" inputmode="decimal" value="${fmt((i ? i.spr : 0.003) * 100, 2)}"></label><label class="ptog">Finanzierung % p. a. <input class="inp" style="width:64px" id="bklo-fin" inputmode="decimal" value="${fmt((i ? i.fin : 0.03) * 100, 1)}"></label><button class="btn sm" data-a="bklogo">Übernehmen</button></div>
    <div id="bk-lo" style="margin-top:8px"></div></section>`; };
const prevFab2 = TAB_HTML.fab; TAB_HTML.fab = () => prevFab2().replace('<section class="sec"><h2>Derivate-Desk', loHTML() + '<section class="sec"><h2>Derivate-Desk');
const prevFabU2 = TAB_UPD.fab; TAB_UPD.fab = b => { prevFabU2(b); const i = E.M.dx && E.M.dx.iss['b' + S.A.uid];
  put('bk-lo', `<div class="lines"><div><span>Aktuell</span><b>${i ? `Spread ${fmt(i.spr * 100, 2)} % · Finanzierung ${fmt(i.fin * 100, 1)} % p. a.` : '–'}</b></div><div><span>Spread-Ertrag aus Kundenhandel</span><b class="up">${big(b.dxInc || 0)}</b></div></div>`); };
actions.bklogo = () => act({ type: 'bdxset', spr: (parseNum(($('#bklo-spr') || {}).value || '') || 0) / 100, fin: (parseNum(($('#bklo-fin') || {}).value || '') || 0) / 100 });

/* ---------- Tutorial (Coach) ---------- */
const COACH = [
  { tab: 'bil', sel: '#bk-t', t: 'Deine Bilanz', d: 'Links steht, was deine Bank besitzt (Kredite, Anleihen, Zentralbankgeld), rechts, woher das Geld kommt (Einlagen, Repo, Kernkapital). Vergibst du einen Kredit, wachsen beide Seiten: So schöpft deine Bank Geld.' },
  { tab: 'bil', sel: '#bk-sl', t: 'Die vier Regler', d: 'Einlagenzins, Kredit-Spread, Risikoprofil und Anleihequote steuern deine Zinsmarge. Mehr Spread bringt mehr Zinsen, aber weniger Kreditnachfrage. Mehr High Yield bringt mehr Ertrag, aber mehr Ausfälle. Mit „Übernehmen“ gilt die Einstellung ab der nächsten Stunde.' },
  { tab: 'bil', sel: '#bk-kpi', t: 'Kapitalquote im Blick', d: 'Die CET1-Quote ist dein Sicherheitspolster. Unter 8,5 % droht ein Bank Run, bei null Kapital die Abwicklung. Der Stresstest zeigt, was eine Krise anrichten würde.' },
  { tab: 'bil', sel: '#bk-live-sec', t: 'Stündlich live', d: 'Deine Bank rechnet jede Handelsstunde. Die Balken zeigen das Ergebnis je Stunde, der Ticker Einlagen, Kredite und Ausfälle. Etwa einmal am Tag kommt ein Ereignis, über dem Tab erscheint dann eine Entscheidungskarte.' },
  { tab: 'fab', sel: '#bk-lo-sec', t: 'Hebelprodukte', d: 'Deine Bank bietet automatisch Turbos, Faktoren und Optionsscheine auf alle Aktien und den WELTIX an und erscheint bei allen Spielern im Hebel-Rechner. Mit Spread und Finanzierung bestimmst du, wie attraktiv sie ist: Du verdienst daran, trägst aber das Kundenrisiko.' },
  { tab: 'liga', sel: '#bk-liga-sec', t: 'Ziele, Rang und Liga', d: 'Jede Woche drei Ziele mit Kapitalbonus. Mit Bilanzsumme und Ruf steigst du von der Volksbank zur Systembank auf. In der Bank-Liga zählt die Wochen-Eigenkapitalrendite, die besten drei gewinnen Prämien.' }
];
const TUT_KEY = 'nvx-bank-tut';
let cs = -1, autoDone = false;
const tutSeen = () => { try { return localStorage.getItem(TUT_KEY) === '1'; } catch { return true; } };
function coachEnd() { cs = -1; document.querySelectorAll('.coach-hl').forEach(e => e.classList.remove('coach-hl')); const box = document.getElementById('bk-coach'); if (box) box.remove(); try { localStorage.setItem(TUT_KEY, '1'); } catch { /* privat */ } }
function coach(i) {
  if (i < 0 || i >= COACH.length || !S.A.bk || S.A.bk.dead) { coachEnd(); return; }
  cs = i; const c = COACH[i]; if (U().tab !== c.tab) { U().tab = c.tab; S.rebuild(); }
  document.querySelectorAll('.coach-hl').forEach(e => e.classList.remove('coach-hl'));
  let box = document.getElementById('bk-coach'); if (!box) { box = document.createElement('div'); box.id = 'bk-coach'; box.className = 'coach'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-live', 'polite'); document.body.appendChild(box); }
  box.innerHTML = `<span class="small fg2">Tutorial · Schritt ${i + 1} von ${COACH.length}</span><b>${esc(c.t)}</b><p>${esc(c.d)}</p>
    <div class="btns"><button class="btn sm ghost" data-a="bkco" data-v="-1">Überspringen</button><span style="flex:1"></span>${i ? `<button class="btn sm ghost" data-a="bkco" data-v="${i - 1}">Zurück</button>` : ''}<button class="btn sm" data-a="bkco" data-v="${i + 1}">${i === COACH.length - 1 ? 'Fertig' : 'Weiter'}</button></div>`;
  requestAnimationFrame(() => { const t = document.querySelector(c.sel); if (t) { t.classList.add('coach-hl'); t.scrollIntoView({ block: 'center', behavior: 'smooth' }); } });
}
actions.bkco = el => coach(+el.dataset.v);
function coachAuto() { if (autoDone || cs >= 0) return; if (tutSeen()) { autoDone = true; return; } if (document.querySelector('#sheet .scrim')) return; autoDone = true; setTimeout(() => { if ($('#bk-kpi') && cs < 0 && !document.querySelector('#sheet .scrim')) coach(0); else autoDone = false; }, 500); } // erst nach geschlossenem Bestätigungsblatt
window.addEventListener('hashchange', () => { if (cs >= 0 && !location.hash.startsWith('#bank')) coachEnd(); });

/* ---------- Startup-Kredite (public/vloan.js) ---------- */
const vlPending = () => ((E.M.vl && E.M.vl.list) || []).filter(o => String(o.b) === String(S.A.uid));
const rP = r => fmt(r * 100, 2) + ' %';
const vlKpi = k => k ? `${esc(k.st)} · ARR ${big(k.arr)}${k.g !== null && k.g !== undefined ? ` (${k.g >= 0 ? '+' : '−'}${fmt(Math.abs(k.g) * 100, 0)} % QoQ)` : ''} · Bewertung ${big(k.V)} · Kasse ${big(k.cash)} · ${k.rw >= 99 ? 'profitabel' : `Runway ${fmt(k.rw, 0)} Mon.`}${k.debt ? ` · Schulden ${big(k.debt)}` : ''}` : '';
TAB_HTML.vl = () => `<div class="grid2"><div class="stack" style="gap:0"><section class="sec" style="border-top:0"><h2>Kreditanfragen ${info('ventureloan')}</h2><div id="bk-vlr"></div></section></div>
  <aside class="stack"><section class="sec" style="border-top:0;padding-top:0"><h2>Kreditbuch</h2><div id="bk-vlb"></div></section></aside></div>`;
TAB_UPD.vl = b => {
  const L = vlPending(), cap = Math.max(0, b.cet1 * E.VL.big);
  put('bk-vlr', L.length ? `<div class="vx-list">${L.map(o => { const e = E.bankCanLend(b, o.f, o.amt), self = String(o.f) === String(S.A.uid);
    return `<div class="vx-card"><div class="vx-t"><b>${esc(o.co)}</b><span class="pill n">${fmtE(o.amt, 0)}</span></div><small class="fg2">Gründer ${esc(o.fn)}${self ? ' (dein eigenes Startup)' : ''}</small>
      <div class="lines"><div><span>Laufzeit</span><b>${o.q} Startup-Quartale${o.kpi && o.kpi.qd ? ` (je ${o.kpi.qd} Handelstage)` : ''}</b></div><div><span>Höchstzins</span><b class="num">${rP(o.rmax)}</b></div><div><span>Gültig bis</span><b>${E.fDate(o.exp)}</b></div></div>
      <small class="fg2 vx-kpi">${vlKpi(o.kpi)}</small>${e ? `<p class="note dn" style="margin:6px 0 0">${esc(e)}</p>` : ''}
      <div class="vbtns"><button class="btn sm ghost" data-a="bkvldec" data-v="${esc(o.id)}">Ablehnen</button><button class="btn sm" data-a="bkvlacc" data-v="${esc(o.id)}" ${e ? 'disabled' : ''}>Annehmen</button></div></div>`; }).join('')}</div>`
    : '<p class="note">Keine offenen Anfragen. Gründer fragen im Startup-Bereich unter „Bankkredit“ bei deiner Bank an – du entscheidest über Zins und Zusage.</p>');
  const B = b.vln || [], ii = B.reduce((s, e) => s + (e.ii || 0), 0), od = B.filter(e => e.od);
  put('bk-vlb', `<div class="lines"><div><span>Ausgeliehen</span><b class="num">${big(b.vl || 0)}</b></div><div><span>Zinsertrag (laufende Kredite)</span><b class="num up">${big(ii)}</b></div><div><span>Großkreditgrenze je Startup</span><b class="num">${big(cap)}</b></div><div><span>Risikogewicht</span><b>${fmt(E.BANK.rw.vl * 100, 0)} %</b></div>${od.length ? `<div><span>Überfällig</span><b class="dn">${od.length} · ${big(od.reduce((s, e) => s + e.amt, 0))}</b></div>` : ''}</div>
    ${B.length ? `<div class="lines" style="margin-top:10px">${B.map(e => `<div><span><b>${esc(e.co)}</b> · ${rP(e.r + (e.od ? E.VL.od : 0))}${e.od ? ' <small class="dn">überfällig</small>' : ''}</span><b class="num">${big(e.amt)}</b></div>`).join('')}</div>` : ''}
    <p class="note">Startup-Kredite binden viel Kapital (Risikogewicht ${fmt(E.BANK.rw.vl * 100, 0)} %). Zinsen kommen jedes Startup-Quartal; bei Insolvenz verlierst du ${fmt(E.VL.lgd * 100, 0)} % des offenen Betrags. Börsengang und Exit tilgen automatisch.</p>`);
};
actions.bkvldec = el => { el.disabled = true; act({ type: 'vldec', id: el.dataset.v }); };
actions.bkvlacc = el => {
  const o = vlPending().find(x => x.id === el.dataset.v); if (!o) return; const R = E.rateBand(), D = S.UI.bkvl = { r: o.rmax }, b = S.A.bk;
  openReview({ title: `Kredit an ${o.co}`, sub: `Gründer ${o.fn}`,
    body: `<p class="small fg2" style="margin:0 0 8px">${vlKpi(o.kpi)}</p><label class="vsl"><span>Zins</span><input type="range" id="bkvl-r" min="${Math.min(R.lo, o.rmax)}" max="${o.rmax}" step="0.0025" value="${o.rmax}"><b id="bkvl-rv">${rP(o.rmax)}</b></label>`,
    lines: () => { const qd = (o.kpi && o.kpi.qd) || 1, int = o.amt * D.r * qd / 252, after = E.cet1Ratio(Object.assign({}, b, { vl: (b.vl || 0) + o.amt })); return [['Betrag', fmtE(o.amt, 0)], ['Laufzeit', `${o.q} Startup-Quartale`], ['Zinsertrag je Quartal', fmtE(int, 0)], ['Zinsertrag gesamt (planmäßig)', fmtE(int * o.q, 0)], ['CET1-Quote danach', pct(after)], ['Möglicher Verlust bei Insolvenz', fmtE(o.amt * E.VL.lgd, 0)]]; },
    totalLast: false, warn: 'Das Geld fließt sofort in die Firmenkasse des Startups. Ein höherer Zins bringt mehr Ertrag, belastet aber die Kasse des Startups – und damit das Ausfallrisiko.',
    confirm: 'Kredit gewähren', doneTitle: 'Kredit vergeben', run: () => act({ type: 'vlacc', id: o.id, r: +D.r.toFixed(4) }, true) });
};
inputs['bkvl-r'] = el => { const D = S.UI.bkvl; if (!D) return; D.r = +el.value; const v = $('#bkvl-rv'); if (v) v.textContent = rP(D.r); refreshReview(); };

/* ---------- Privatkredite an Spieler (public/ploan.js) ---------- */
const plPending = () => ((E.M.pl && E.M.pl.list) || []).filter(o => String(o.b) === String(S.A.uid));
const plPf = p => p ? `Vermögen ${big(p.nw)} · Liquide ${big(p.liq)} · Schulden ${big(p.debt)} · Rating ${esc(p.rt)} · Pfändbar ${big(p.seiz)}${p.n ? ` · ${p.n} laufende Privatkredite` : ''}` : '';
const OWNK = { pos: 'Wertpapier', lux: 'Luxusgut', pe: 'Unternehmen', vh: 'Startup-Anteil' };
TAB_HTML.pl = () => `<div class="grid2"><div class="stack" style="gap:0"><section class="sec" style="border-top:0"><h2>Kreditanfragen ${info('privloan')}</h2><div id="bk-plr"></div></section>
  <section class="sec"><h2>Gepfändetes Vermögen</h2><div id="bk-plo"></div></section></div>
  <aside class="stack"><section class="sec" style="border-top:0;padding-top:0"><h2>Kreditbuch</h2><div id="bk-plb"></div></section>
  <section class="sec"><h2>Organkredit ${info('privloan')}</h2><div id="bk-plown"></div></section></aside></div>`;
TAB_UPD.pl = b => {
  const L = plPending();
  put('bk-plr', L.length ? `<div class="vx-list">${L.map(o => { const e = E.bankCanLendPl(b, o.amt), p = o.pf || {}, cover = p.seiz + Math.max(0, p.liq) >= o.amt;
    return `<div class="vx-card"><div class="vx-t"><b>${esc(o.an)}</b><span class="pill n">${fmtE(o.amt, 0)}</span></div>${o.why ? `<small class="fg2">„${esc(o.why)}“</small>` : ''}
      <div class="lines"><div><span>Laufzeit</span><b>${o.d} Tage</b></div><div><span>Höchstzins</span><b class="num">${rP(o.rmax)} p. a.</b></div><div><span>Gültig bis</span><b>${E.fDate(o.exp)}</b></div>
      <div><span>Deckung durch pfändbares Vermögen</span><b class="${cover ? 'up' : 'dn'}">${p.seiz > 0 ? fmt(Math.min(999, (p.seiz / o.amt) * 100), 0) + ' %' : 'keine'}</b></div></div>
      <small class="fg2 vx-kpi">${plPf(p)}</small>${e ? `<p class="note dn" style="margin:6px 0 0">${esc(e)}</p>` : ''}
      <div class="vbtns"><button class="btn sm ghost" data-a="bkpldec" data-v="${esc(o.id)}">Ablehnen</button><button class="btn sm" data-a="bkplacc" data-v="${esc(o.id)}" ${e ? 'disabled' : ''}>Annehmen</button></div></div>`; }).join('')}</div>`
    : '<p class="note">Keine offenen Anfragen. Spieler fragen im Konto unter „Kredit bei einer Spielerbank“ an – in beliebiger Höhe. Du prüfst Vermögen und Deckung und entscheidest über Zins und Zusage.</p>');
  const B = b.pln || [], ii = B.reduce((s, e) => s + (e.ii || 0), 0), od = B.filter(e => e.od);
  put('bk-plb', `<div class="lines"><div><span>Ausgeliehen</span><b class="num">${big(b.pl || 0)}</b></div><div><span>Zinsertrag (laufende Kredite)</span><b class="num up">${big(ii)}</b></div><div><span>Risikogewicht</span><b>${fmt(E.BANK.rw.pl * 100, 0)} %</b></div>${od.length ? `<div><span>In Verzug</span><b class="dn">${od.length} · ${big(od.reduce((s, e) => s + e.amt, 0))}</b></div>` : ''}</div>
    ${B.length ? `<div class="lines" style="margin-top:10px">${B.map(e => `<div><span><b>${esc(e.an)}</b> · ${rP(e.r)} · fällig ${E.fDate(e.due)}${e.od ? ' <small class="dn">Verzug – Pfändung droht</small>' : ''}</span><b class="num">${big(e.amt)}</b></div>`).join('')}</div>` : ''}
    <p class="note">Zinsen fließen täglich. Zahlt ein Kreditnehmer bei Fälligkeit nicht, pfändet das System nach einem Handelstag Nachfrist Wertpapiere, Luxusgüter, Startup-Beteiligungen und Unternehmen (Schuld + ${fmt(E.PL.fee * 100, 0)} % Verwertung). Reicht das Vermögen nicht, trägt deine Bank den Rest.</p>`);
  const mx = ownMax(b), mine = (S.A.bl || []).filter(l => l.own);
  put('bk-plown', `<p class="note" style="margin-top:0">Als Inhaber leihst du dir selbst Geld bei ${esc(b.nm)} – ohne Anfrage, den Zins legst du ab dem Leitzins fest. Höchstens ${fmt(E.PL.ownCap * 100, 0)} % des Kernkapitals (Kredite an deine Holdings zählen mit), und die CET1-Quote darf nicht unter ${fmt(E.PL.cet1Min * 100, 1)} % fallen. Zinsen fließen als Ertrag in deine Bank; bei Fälligkeit ohne Geld pfändet deine Bank wie bei jedem Kunden.</p>
    <div class="lines"><div><span>Höchstens möglich</span><b class="num">${big(mx)}</b></div>${mine.length ? `<div><span>Laufende Organkredite</span><b class="num">${mine.length} · ${big(mine.reduce((s, l) => s + l.amt, 0))}</b></div>` : ''}</div>
    <div class="btns" style="margin-top:8px"><button class="btn sm" data-a="bkown" ${mx >= E.PL.minAmt ? '' : 'disabled'}>Organkredit aufnehmen</button></div>`);
  const O = E.ownItems(b), tot = O.reduce((s, x) => s + x.v, 0);
  put('bk-plo', O.length ? `<div class="lines"><div><span>Gesamtwert (zählt zu den Aktiva)</span><b class="num">${big(tot)}</b></div></div><div class="vx-list" style="margin-top:8px">${O.map(x => `<div class="vx-card"><div class="vx-t"><b>${esc(x.nm)}</b><span class="pill n">${big(x.v)}</span></div>
      <small class="fg2">${OWNK[x.k]}${x.k === 'pos' ? ` · ${fmt(x.q, Math.abs(x.q - Math.round(x.q)) < 1e-9 ? 0 : 4)} Stück` : x.k === 'lux' ? ` · ${x.q} Stück` : x.k === 'vh' ? ` · ${fmt(x.q * 100, 2)} %` : ''}</small>
      <div class="vbtns"><button class="btn sm ghost" data-a="bkplsell" data-k="${x.k}" data-v="${esc(x.id)}">Verwerten (−${fmt(E.PL.cut[x.k] * 100, 0)} %)</button><button class="btn sm" data-a="bkpltake" data-k="${x.k}" data-v="${esc(x.id)}">Privat übernehmen</button></div></div>`).join('')}</div>`
    : '<p class="note">Noch nichts gepfändet. Gepfändete Posten gehören der Bank, werden täglich neu bewertet und lassen sich verwerten (Erlös ins Zentralbankgeld) oder zum Marktwert privat übernehmen.</p>');
};
actions.bkpldec = el => { el.disabled = true; act({ type: 'pldec', id: el.dataset.v }); };
actions.bkplacc = el => {
  const o = plPending().find(x => x.id === el.dataset.v); if (!o) return; const D = S.UI.bkpl = { r: o.rmax }, b = S.A.bk;
  openReview({ title: `Privatkredit an ${o.an}`, sub: o.why ? `„${esc(o.why)}“` : '',
    body: `<p class="small fg2" style="margin:0 0 8px">${plPf(o.pf)}</p><label class="vsl"><span>Zins</span><input type="range" id="bkpl-r" min="0" max="${o.rmax}" step="0.0025" value="${o.rmax}"><b id="bkpl-rv">${rP(o.rmax)}</b></label>`,
    lines: () => { const int = o.amt * D.r * o.d / 365, after = E.cet1Ratio(Object.assign({}, b, { pl: (b.pl || 0) + o.amt })); return [['Betrag', fmtE(o.amt, 0)], ['Laufzeit', `${o.d} Tage`], ['Zinsertrag gesamt (planmäßig)', fmtE(int, 0)], ['CET1-Quote danach', pct(after)], ['Pfändbares Vermögen heute', fmtE((o.pf || {}).seiz || 0, 0)]]; },
    totalLast: false, warn: 'Das Geld geht sofort auf das Konto des Spielers. Die Bank prüft die Bonität selbst: Ist bei Ausfall zu wenig pfändbar, trägt deine Bank den Verlust.',
    confirm: 'Kredit gewähren', doneTitle: 'Kredit vergeben', run: () => act({ type: 'placc', id: o.id, r: +D.r.toFixed(4) }, true) });
};
inputs['bkpl-r'] = el => { const D = S.UI.bkpl; if (!D) return; D.r = +el.value; const v = $('#bkpl-rv'); if (v) v.textContent = rP(D.r); refreshReview(); };
const ownIt = el => E.ownItems(S.A.bk).find(x => x.k === el.dataset.k && x.id === el.dataset.v);
actions.bkplsell = el => { const x = ownIt(el); if (!x) return; const v = x.k === 'lux' ? x.v / x.q : x.v, c = E.PL.cut[x.k];
  openReview({ title: `${x.nm} verwerten`, lines: [['Marktwert', fmtE(v, 0)], ['Abschlag', fmt(c * 100, 0) + ' %'], ['Erlös für die Bank', fmtE(v * (1 - c), 0)]], warn: x.k === 'lux' ? 'Verwertet wird ein Stück.' : x.k === 'vh' ? 'Der Anteil fällt an den Gründer zurück.' : '', confirm: 'Verwerten', doneTitle: 'Verwertet', run: () => act({ type: 'plsell', k: x.k, id: x.id }, true) }); };
actions.bkpltake = el => { const x = ownIt(el); if (!x) return; const v = x.k === 'lux' ? x.v / x.q : x.v;
  openReview({ title: `${x.nm} privat übernehmen`, lines: [['Preis (Marktwert, an die Bank)', fmtE(v, 0)], ['Dein Guthaben', fmtE(S.A.cash, 0)]], warn: 'Du zahlst den Marktwert aus deinem Privatvermögen an deine Bank; der Posten wandert in dein Depot.', confirm: 'Übernehmen', doneTitle: 'Übernommen', run: () => act({ type: 'pltake', k: x.k, id: x.id }, true) }); };

// Organkredit bei der eigenen Bank: Betrag bis zur CET1-Grenze, Laufzeit und Zins frei
function ownMax(b) { if (!b || b.dead || b.run) return 0; let lo = 0, hi = Math.max(1e3, b.cet1 * 20); const ok = a => E.cet1Ratio(Object.assign({}, b, { pl: (b.pl || 0) + a })) >= E.PL.cet1Min; if (!ok(0)) return 0; for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2; if (ok(m)) lo = m; else hi = m; } return Math.floor(Math.min(lo, E.ownRoom(S.A)) / 1000) * 1000; }
actions.bkown = () => {
  const b = S.A.bk; if (!b) return; const mx = ownMax(b), D = S.UI.bkow = { a: Math.min(mx, Math.max(E.PL.minAmt, Math.round(mx / 4 / 1000) * 1000)), d: 30, r: 0 }, r0 = Math.ceil(Math.max(0, E.lzNow()) * 1e4) / 1e4; D.r = r0;
  openReview({ title: `Organkredit bei ${b.nm}`, sub: 'Kredit an dich selbst',
    body: `<label class="field"><span>Betrag (höchstens ${big(mx)})</span><input id="bkow-a" inputmode="decimal" value="${D.a}"></label>
      <label class="field"><span>Laufzeit</span><select id="bkow-d">${E.PL.terms.map(d => `<option value="${d}" ${d === D.d ? 'selected' : ''}>${d} Tage</option>`).join('')}</select></label>
      <label class="vsl"><span>Zins</span><input type="range" id="bkow-r" min="${r0}" max="${E.PL.rMax}" step="0.0025" value="${D.r}"><b id="bkow-rv">${rP(D.r)}</b></label>`,
    lines: () => { const int = D.a * D.r * D.d / 365, after = E.cet1Ratio(Object.assign({}, b, { pl: (b.pl || 0) + D.a })); return [['Betrag', fmtE(D.a, 0)], ['Laufzeit', `${D.d} Tage`], ['Zinsen gesamt (gehen an deine Bank)', fmtE(int, 0)], ['CET1-Quote danach', `<span class="${after < E.PL.cet1Min ? 'dn' : ''}">${pct(after)}</span>`]]; },
    totalLast: false, warn: 'Das Geld kommt sofort auf dein Konto und zählt als Schuld. Ein niedriger Zins schont dich, schmälert aber den Ertrag deiner Bank. Tilgen kannst du jederzeit im Konto.',
    confirm: 'Kredit aufnehmen', doneTitle: 'Organkredit ausgezahlt', run: () => act({ type: 'plown', amt: Math.round(D.a), d: D.d, r: +D.r.toFixed(4) }, true) });
};
inputs['bkow-a'] = el => { const D = S.UI.bkow; if (!D) return; D.a = Math.max(0, parseNum(el.value) || 0); refreshReview(); };
inputs['bkow-d'] = el => { const D = S.UI.bkow; if (!D) return; D.d = +el.value; refreshReview(); };
inputs['bkow-r'] = el => { const D = S.UI.bkow; if (!D) return; D.r = +el.value; const v = $('#bkow-rv'); if (v) v.textContent = rP(D.r); refreshReview(); };
