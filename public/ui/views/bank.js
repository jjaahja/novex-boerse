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
  return `<div class="stack" style="gap:16px"><div style="display:flex;justify-content:space-between;align-items:flex-end;gap:16px;flex-wrap:wrap"><div><span class="label">Meine Bank ${info('bank')}</span><h1 class="h1" style="margin:2px 0 0">${esc(b.nm)}</h1>${E.ownerHold(A, 'b') ? `<div class="small fg2" style="margin-top:4px">gehört ${esc(E.ownerHold(A, 'b').name)} – Kapitalerhöhungen und Dividenden laufen über die Holding</div>` : ''}</div>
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
