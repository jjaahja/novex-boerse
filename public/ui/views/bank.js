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
