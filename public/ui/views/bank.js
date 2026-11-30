// „Meine Bank“: Gründung, Bilanz & Zinsen, Research Desk, Produkt-Fabrik, Investment Banking.
// Gerendert wird nur der aktive Sub-Tab; Karten tragen einen Versionsschlüssel und werden nur bei Änderungen ersetzt.
import { S, E, esc, sc, pctS, parseNum, act, actions, inputs, changes, $ } from '../store.js';
import { info } from '../glossary.js';
import { openReview } from './order.js';
const { fmt, fmtE, fmtBig } = E;
const TABS = [['bil', 'Bilanz & Zinsen'], ['res', 'Research Desk'], ['fab', 'Produkt-Fabrik'], ['ib', 'Investment Banking']];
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
    <div class="lines"><div><span>Vermögen ≥ ${fmtE(E.BANK.licNW, 0)}</span><b class="${L.nw >= E.BANK.licNW ? 'up' : ''}">${big(L.nw)} ${L.nw >= E.BANK.licNW ? '✓' : ''}</b></div>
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
    <div><span class="label">Zinsmarge (NIM)</span><b class="num">${pct(E.nim(b), 2)}</b><span class="small fg2">Leitzins ${pct(E.lzNow(), 2)}</span></div>
    <div><span class="label">Bank-Bewertung</span><b class="num">${big(E.bankValue(b))}</b><span class="small fg2">KBV ${fmt(E.pbOf(b), 2)} · Ruf ${fmt(b.rep, 0)}</span></div>
    <div><span class="label">Wochengewinn</span><b class="num ${sc(w)}">${big(w)}</b><span class="small fg2">EK-Rendite ${pct(E.roe(b))} p. a.</span></div></div>
    ${b.run ? `<div class="alert"><div class="t"><b>Bank Run läuft!</b>Kunden ziehen Einlagen ab. Kapital zuführen stabilisiert die Quote.</div></div>` : ''}`;
}
function tHTML(b) {
  const tot = Math.max(1, E.assets(b)), row = (l, v, k) => `<div class="tk"><span>${l} ${k ? info(k) : ''}</span><b class="num">${big(v)}</b><i style="width:${Math.max(1, v / tot * 100).toFixed(1)}%"></i></div>`;
  return `<div class="tkonto"><div><span class="label">Aktiva</span>${row('Zentralbankgeld', b.cbRes, 'cbres')}${row('Staatsanleihen', b.gov)}${row('Kredite Investment Grade', b.ig)}${row('Kredite High Yield', b.hy)}${b.mrg ? row('Margin-Finanzierung', b.mrg) : ''}<div class="tk tot"><span>Bilanzsumme</span><b class="num">${big(tot)}</b></div></div>
    <div><span class="label">Passiva</span>${row('Kundeneinlagen', b.dep)}${row('Zentralbank-Repo', b.repo)}${b.bnd ? row('Bank-Anleihen', b.bnd) : ''}${row('Kernkapital (CET1)', b.cet1, 'cet1')}<div class="tk tot"><span>Bilanzsumme</span><b class="num">${big(E.liabs(b))}</b></div></div></div>`;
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
  return `<div class="stack" style="gap:16px"><div style="display:flex;justify-content:space-between;align-items:flex-end;gap:16px;flex-wrap:wrap"><div><span class="label">Meine Bank ${info('bank')}</span><h1 class="h1" style="margin:2px 0 0">${esc(b.nm)}</h1></div>
    <div class="seg">${TABS.map(([k, l]) => `<button data-a="bktab" data-v="${k}" class="${u.tab === k ? 'on' : ''}">${l}</button>`).join('')}</div></div>
    <div id="bk-kpi"></div><div id="bk-tab">${tabHTML(u.tab)}</div></div>`;
}
function tabHTML(tab) {
  if (tab === 'bil') return `<div class="grid2"><div class="stack" style="gap:0"><section class="sec" style="border-top:0"><h2>Bilanz (T-Konto) ${info('tkonto')}</h2><div id="bk-t"></div></section></div>
    <aside class="stack"><section class="sec" style="border-top:0;padding-top:0"><h2>Zinsen & Risiko</h2>${sliderHTML(S.A.bk)}</section><section class="sec"><h2>Kapital</h2>${capHTML(S.A.bk)}</section></aside></div>`;
  return TAB_HTML[tab] ? TAB_HTML[tab]() : '';
}
export const TAB_HTML = {}, TAB_UPD = {};
actions.bktab = el => { U().tab = el.dataset.v; S.rebuild(); };
export function update() {
  const b = S.A.bk, has = !!(b && !b.dead); if (has !== !!$('#bk-kpi')) { S.rebuild(); return; } // gegründet oder abgewickelt → Ansicht wechseln
  if (!has) return; put('bk-kpi', kpiHTML(b));
  const tab = U().tab; if (tab === 'bil') put('bk-t', tHTML(b)); else if (TAB_UPD[tab]) TAB_UPD[tab](b);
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
