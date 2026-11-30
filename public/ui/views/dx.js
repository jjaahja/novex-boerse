// „Derivate auf $TICKER“: Produkte der Emittenten (NPC-Banken, später die eigene Bank) in der Detailansicht.
// Preise werden nur für die sichtbaren Karten berechnet (priceDerivative), gekauft wird über den vorhandenen Prüfschritt.
import { S, E, esc, pctS, parseNum, act, actions, inputs, changes, $ } from '../store.js';
import { info } from '../glossary.js';
import { openReview, refreshReview } from './order.js';
const { fmt, fmtE, fmtPx, fDate } = E;
const F = () => S.UI.dxf || (S.UI.dxf = { side: 'all', iss: 'all' });
const RCLS = r => ['AAA', 'AA', 'A'].includes(r) ? 'ok' : r === 'BBB' ? 'n' : r === 'BB' ? 'warn' : 'crit';
const TERM = { ko: 'ko', opt: 'opt', fac: 'fac', disc: 'disc', bonus: 'bonus' };

function rows(id) {
  const f = F(); return E.productsOf(id).filter(p => {
    const side = p.kind === 'opt' ? (p.cp === 'C' ? 1 : -1) : p.kind === 'disc' || p.kind === 'bonus' ? 0 : p.dir;
    return (f.side === 'all' || (f.side === 'long' ? side >= 0 : side <= 0)) && (f.iss === 'all' || p.iss === f.iss);
  });
}
function cardHTML(p) {
  const u = E.I(p.und), c = E.productCard(p), iss = E.issuer(p.iss), own = iss && iss.own && S.A && iss.own === 'u' + S.A.uid;
  const lvl = p.kind === 'ko' ? `KO ${fmtPx(u, p.K)}` : p.kind === 'opt' ? `Strike ${fmtPx(u, p.K)} · ${fDate(p.exp)}` : p.kind === 'fac' ? `${p.F}× ${p.dir > 0 ? 'Long' : 'Short'}` : p.kind === 'disc' ? `Cap ${fmtPx(u, p.cap)} · ${fDate(p.exp)}` : `Bonus ${fmtPx(u, p.B)} · Barriere ${fmtPx(u, p.bar)}`;
  const dir = p.kind === 'opt' ? (p.cp === 'C' ? 'Call' : 'Put') : p.kind === 'ko' || p.kind === 'fac' ? (p.dir > 0 ? 'Long' : 'Short') : 'Seitwärts';
  return `<div class="dxc" data-id="${p.id}"><div class="dxh"><b>${E.KIND_NAME[p.kind]} ${dir}</b> ${info(TERM[p.kind])}<span class="sp"></span><span class="pill ${RCLS(c.rating)}" title="Emittenten-Rating">${c.rating}</span></div>
    <span class="small fg2">${esc(iss ? iss.nm : '')}${own ? ' · <b>deine Bank</b>' : ''}</span>
    <div class="dxk"><span>${lvl}</span><span>Hebel <b>${fmt(c.lev, 1)}×</b></span>${c.dist !== null ? `<span>Abstand <b class="${c.dist < 0.05 ? 'dn' : ''}">${pctS(c.dist, 1)}</b></span>` : ''}<span>Spread <b>${fmt(c.spr * 100, 2)} %</b></span></div>
    <div class="dxf"><b class="num">${fmtE(c.ask)}</b><span class="sp"></span><button class="btn sm" data-a="dxbuy" data-v="${p.id}">Kaufen</button></div></div>`;
}
export function detailHTML(id) {
  return `<section class="sec" id="dx-sec"><h2>Derivate auf $${esc(id)} ${info('issuer')}</h2>
    <div class="pcrow" style="margin-bottom:10px"><div class="chips">${[['all', 'Alle'], ['long', 'Long / Call'], ['short', 'Short / Put']].map(([k, l]) => `<button class="chip ${F().side === k ? 'on' : ''}" data-a="dxside" data-v="${k}">${l}</button>`).join('')}</div>
      <select id="dx-iss" class="inp sel" aria-label="Emittent"><option value="all">Alle Emittenten</option>${Object.values((E.M.dx && E.M.dx.iss) || {}).map(i => `<option value="${i.id}" ${F().iss === i.id ? 'selected' : ''}>${esc(i.nm)}</option>`).join('')}</select></div>
    <div id="dx-rat" class="dxr"></div><div id="dx-list" class="dxl"></div></section>`;
}
// Analysten-Ratings: eigene Bank (falls vorhanden) und KI-Banken
function ratHTML(id) {
  const out = [], x = E.I(id), b = S.A && S.A.bk; const own = b && !b.dead && (b.res || []).find(r => r.id === id);
  if (own) out.push(`<span class="pill ok" title="Rating deiner Bank">${esc(b.nm)}: ${E.RATING[own.rt]} · Ziel ${fmtPx(x, own.pt)}</span>`);
  const R = E.M.dx && E.M.dx.rat && E.M.dx.rat[id]; if (R) for (const k in R) { const i = E.issuer(k); if (i) out.push(`<span class="pill n">${esc(i.nm.split(' ')[0])}: ${E.RATING[R[k].rt]} · ${fmtPx(x, R[k].pt)}</span>`); }
  return out.length ? `<span class="small fg2">Analysten:</span> ${out.join(' ')}` : '';
}
export function detailUpdate(id) {
  const rb = $('#dx-rat'); if (rb) { const h = ratHTML(id); if (rb.innerHTML !== h) rb.innerHTML = h; }
  const box = $('#dx-list'); if (!box) return; const L = rows(id);
  const sig = L.map(p => p.id).join(',');
  if (!L.length) { box.dataset.sig = ''; box.innerHTML = `<p class="note">Gerade keine Produkte der Emittenten auf ${esc(id)}. Neue kommen zur Börseneröffnung – oder nutze den freien Hebel-Rechner („Mit Hebel handeln“).</p>`; return; }
  if (box.dataset.sig !== sig) { box.dataset.sig = sig; box.innerHTML = L.map(cardHTML).join(''); return; }
  for (const p of L) { const el = box.querySelector(`[data-id="${p.id}"]`); if (el) { const h = cardHTML(p); if (el.outerHTML !== h) el.outerHTML = h; } } // nur Zahlen der sichtbaren Karten
}
actions.dxside = el => { F().side = el.dataset.v; el.parentElement.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === el)); const id = S.UI.route.slice(2); detailUpdate(id); };
changes['dx-iss'] = el => { F().iss = el.value; detailUpdate(S.UI.route.slice(2)); };
inputs['dx-amt'] = el => { S.UI.dxAmt = el.value; refreshReview(); };
actions.dxbuy = el => {
  const p = E.productById(el.dataset.v); if (!p) return; const u = E.I(p.und), iss = E.issuer(p.iss);
  const lines = () => { const amt = parseNum(S.UI.dxAmt || '') || 0, c = E.productCard(p), n = amt > 0 ? Math.floor(amt / c.ask) : 0;
    return [['Emittent', `${esc(iss.nm)} · ${c.rating}`, 'issuer'], ['Briefkurs je Stück', fmtE(c.ask)], ['Hebel', fmt(c.lev, 1) + '×'], ['Stück (ca.)', fmt(n, 0)], ['Betrag', fmtE(n * c.ask)]]; };
  openReview({ title: E.productName(p), sub: `${E.KIND_NAME[p.kind]} von ${esc(iss.nm)}`, body: `<label class="field"><span>Anlagebetrag</span><input class="inp" id="dx-amt" inputmode="decimal" autocomplete="off" value="${esc(S.UI.dxAmt || '1000')}"></label>`,
    lines, warn: () => p.kind === 'ko' ? `Berührt ${u.name} ${fmtPx(u, p.K)}, verfällt der Turbo sofort wertlos.` : p.kind === 'bonus' ? `Berührt ${u.name} ${fmtPx(u, p.bar)}, entfällt der Bonus.` : p.kind === 'disc' ? `Gewinn gedeckelt bei ${fmtPx(u, p.cap)}.` : `Emittentenrisiko: Fällt ${iss.nm} aus, verlierst du einen großen Teil des Werts.`,
    confirm: 'Kaufen', run: () => act({ type: 'deriv', prod: p.id, und: p.und, budget: parseNum(S.UI.dxAmt || '1000') }, true) });
  if (!S.UI.dxAmt) S.UI.dxAmt = '1000';
};
