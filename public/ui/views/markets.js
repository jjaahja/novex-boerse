// Markt: Klassen-Segmente, Suche, Sortierung
import { S, E, esc, sc, pctS, actions, inputs, changes, $ } from '../store.js';
import { info } from '../glossary.js';
import { row, isEtc } from '../parts.js';
import { squarify } from '../fx.js';
import * as Derivs from './derivs.js';
import * as Scr from '../screener.js';
const { fmt, fmtBig, fmtPx, chg, REGIMES, SECTORS, rateOf, bidAsk } = E;

export const SEGS = [['watch', '☆ Merkliste'], ['stock', 'Aktien'], ['etf', 'ETFs & ETCs'], ['fund', 'Fonds'], ['bond', 'Anleihen'], ['cmd', 'Rohstoffe'], ['crypto', 'Krypto'], ['fx', 'Devisen'], ['lever', 'Hebel']];
const INTRO = {
  crypto: 'Digitale Coins: hohe Schwankungen, kaum Gleichlauf mit Aktien. Regulierung und Hacks bewegen den Kurs; Verwahrkosten fallen wöchentlich an. Beleihung nicht möglich.',
  stock: 'Unternehmen aus allen Branchen, 24 davon im Leitindex WELTIX. Kaufen kannst du auch Bruchstücke – schon ab wenigen Euro.',
  etf: 'Ein ETF kauft für dich einen ganzen Korb an Wertpapieren. ETCs bilden einen Rohstoff wie Gold ab. Günstig, breit gestreut, jederzeit handelbar.',
  fund: 'Aktiv gemanagte Fonds mit Ausgabeaufschlag. Abgerechnet wird einmal täglich um 17:30 Uhr zum Inventarwert.',
  bond: 'Anleihen zahlen feste Zinsen (Kupon) und am Ende 100 % zurück. Der Kurs schwankt mit den Marktzinsen.',
  cmd: 'Rohstoffe in US-Dollar. Ohne Hebel über ETCs, mit Hebel über Turbos, Faktor-Zertifikate, Optionsscheine oder CFDs.',
  fx: 'Wechselkurse schwanken mit Zinsen und Nachrichten. Tauschen kannst du im Konto, auf Kursbewegungen setzen unter „Hebel“.',
  lever: '',
  watch: 'Deine gemerkten Wertpapiere aus allen Anlageklassen. Merken kannst du jedes Wertpapier auf seiner Detailseite mit ☆.'
};
export function render() {
  const U = S.UI, seg = U.mkt;
  return `<div class="stack" style="gap:20px">
    <div class="figs" id="m-head"></div>
    <div class="seg" role="tablist" aria-label="Anlageklasse">${SEGS.map(s => `<button role="tab" aria-selected="${seg === s[0]}" class="${seg === s[0] ? 'on' : ''}" data-a="mseg" data-v="${s[0]}">${s[1]}</button>`).join('')}</div>
    ${seg === 'lever' ? Derivs.render() : `<p class="lead" style="margin:0">${INTRO[seg]}</p>
    <div class="row2" style="max-width:560px"><label class="field"><span>Suchen</span><input class="inp" id="m-q" value="${esc(U.q)}" placeholder="Name oder Kürzel" autocomplete="off"></label>
    <label class="field"><span>Sortieren</span><span class="scr-sort"><select class="inp" id="m-sort">${Scr.SORTS(seg).map(o => `<option value="${o[0]}" ${sortKey() === o[0] ? 'selected' : ''}>${o[1]}</option>`).join('')}</select>${Scr.isMetric(sortKey()) ? `<button class="btn sm ghost" data-a="scrdir" aria-label="Richtung umkehren" title="Richtung umkehren">${Scr.ascOf() ? '↑ aufsteigend' : '↓ absteigend'}</button>` : ''}</span></label></div>
    ${seg === 'watch' ? '' : Scr.bar()}
    ${seg === 'stock' ? `<div class="seg sm" role="group" aria-label="Darstellung" style="align-self:flex-start"><button class="${U.mview !== 'map' ? 'on' : ''}" aria-pressed="${U.mview !== 'map'}" data-a="mview" data-v="list">Liste</button><button class="${U.mview === 'map' ? 'on' : ''}" aria-pressed="${U.mview === 'map'}" data-a="mview" data-v="map">Heatmap</button></div>` : ''}
    ${seg === 'stock' && U.mview === 'map' ? `<div class="hm-opt"><div class="seg sm" role="group" aria-label="Zeitraum der Farbe">${['1T', '1W', '1M'].map(k => `<button class="${(U.hmp || '1T') === k ? 'on' : ''}" aria-pressed="${(U.hmp || '1T') === k}" data-a="hmset" data-k="hmp" data-v="${k}">${k === '1T' ? 'Tag' : k === '1W' ? 'Woche' : 'Monat'}</button>`).join('')}</div><div class="seg sm" role="group" aria-label="Flächengröße">${[['cap', 'Nach Börsenwert'], ['eq', 'Gleich groß']].map(([k, l]) => `<button class="${(U.hmz || 'cap') === k ? 'on' : ''}" aria-pressed="${(U.hmz || 'cap') === k}" data-a="hmset" data-k="hmz" data-v="${k}">${l}</button>`).join('')}</div></div>` : ''}
    ${seg === 'stock' && U.mview === 'map' ? '<div class="hm" id="m-hm" role="list" aria-label="Aktien nach Börsenwert, Farbe nach Tagesveränderung"></div><div class="hm-leg" aria-hidden="true"><span>−3 %</span><i></i><span>+3 %</span><span class="fg2">Fläche = Börsenwert</span></div>' : '<p class="small fg2" id="m-cnt" style="margin:0" aria-live="polite"></p><div class="rows" id="m-list"></div>'}`}
  </div>`;
}
const size = x => x.cls === 'stock' ? x.shares * x.price : x.cls === 'bond' ? x.adv : x.adv || x.price;
export function update() {
  const M = E.M, U = S.UI, ix = M.inst.WELTIX;
  $('#m-head').innerHTML = `<div><span class="label">WELTIX 24</span><b>${fmt(ix.price, 2)}</b><span class="small ${sc(chg(ix))}">${pctS(chg(ix))}</span></div>
    <div><span class="label">Marktphase ${info('phase')}</span><b>${esc(REGIMES[M.reg.k].name)}</b><span class="small fg2">${M.isOpen ? 'Börse offen' : 'Börse geschlossen'}</span></div>
    <div><span class="label">Leitzins ${info('leitzins')}</span><b>${fmt(M.lz * 100, 2)} %</b><span class="small fg2">nächster Entscheid ${E.fDate(M.cb.next).slice(0, 6)}</span></div>
    <div><span class="label">Inflation ${info('inflation')}</span><b>${fmt(M.infl, 1)} %</b><span class="small fg2">erwartet ${fmt(M.cpi.exp, 1)} %</span></div>`;
  if (U.mkt === 'lever') { Derivs.update(); return; }
  const q = U.q.trim().toLowerCase();
  const all = U.mkt === 'watch' ? (S.A.watch || []).map(id => E.I(id)).filter(Boolean) : (U.mkt === 'cmd' ? E.byCls('cmd').filter(x => !x.cy) : U.mkt === 'crypto' ? E.byCls('cmd').filter(x => x.cy) : E.byCls(U.mkt)); let list = (U.mkt === 'watch' ? x => x : Scr.apply)(all.filter(x => !q || x.name.toLowerCase().includes(q) || x.id.toLowerCase().includes(q)));
  const cnt = $('#m-cnt'), ct = list.length < all.length ? `${list.length} von ${all.length} Werten` : `${all.length} Werte`; if (cnt && cnt.textContent !== ct) cnt.textContent = ct;
  const fb = $('[data-a="scrtog"]'), ft = 'Filter' + (Scr.activeCount() ? ` · ${Scr.activeCount()}` : ''); if (fb && fb.textContent !== ft) fb.textContent = ft;
  if (U.mkt === 'stock' && U.mview === 'map' && $('#m-hm')) { heat(list); return; }
  const sk = sortKey(), shown = { etf: 'f:ter', fund: 'f:aa', bond: 'f:ytm' }[U.mkt], note = x => { const t = sk === shown ? '' : Scr.metricNote(x, sk); return t ? ' · ' + t : ''; }; // bereits sichtbare Kennzahl nicht doppelt
  if (Scr.isMetric(sk)) Scr.sortBy(list, sk); else list.sort(sk === 'up' ? (a, b) => chg(b) - chg(a) : sk === 'dn' ? (a, b) => chg(a) - chg(b) : sk === 'name' ? (a, b) => a.name.localeCompare(b.name, 'de') : (a, b) => size(b) - size(a));
  $('#m-list').innerHTML = list.length ? list.map(x => {
    if (x.cls === 'bond') return row(x, { right: x.matured ? '<b>getilgt</b>' : `<b>${fmt(x.price, 2)} %</b><small class="fg2">Rendite ${fmt(x.ytm * 100, 2)} %</small>`, sub: `${x.rating} · ${x.matured ? 'getilgt' : fmt((x.mat - M.t) / E.YR, 1) + ' J.'}${note(x)}` });
    if (x.cls === 'fx') return row(x, { right: `<b>${fmt(x.price, x.dec)}</b><small class="${sc(chg(x))}">${pctS(chg(x))}</small>`, sub: `Zins ${x.base} ${fmt(rateOf(x.base) * 100, 2)} % · ${x.quote} ${fmt(rateOf(x.quote) * 100, 2)} %${note(x)}` });
    if (x.cls === 'fund') return row(x, { sub: `${x.type} · Ausgabeaufschlag ${fmt(x.aa * 100, 2)} %${note(x)}` });
    if (x.cls === 'etf') return row(x, { sub: `${isEtc(x) ? 'ETC' : 'ETF'} · Kosten ${fmt(x.ter * 100, 2)} % p. a.${note(x)}` });
    if (x.cls === 'stock') return row(x, { sub: `${x.id} · ${SECTORS[x.sector]} · ${fmtBig(x.shares * x.price)} €${note(x)}` });
    const n = Scr.metricNote(x, sk); return n ? row(x, { sub: n }) : row(x);
  }).join('') : U.mkt === 'watch' && !all.length ? '<p class="empty">Noch nichts gemerkt. Öffne ein Wertpapier und tippe auf ☆ „Merken“.</p>' : `<p class="empty">Nichts gefunden.${Scr.activeCount() ? ' Lockere die Filter oder setze sie zurück.' : ''}</p>`;
}
// Heatmap: Fläche = Börsenwert, Farbe = Tagesveränderung, gruppiert nach Branche.
// Layout nur neu bei anderer Breite oder anderer Auswahl; je Takt werden nur Farben und Prozentwerte der geänderten Kacheln gesetzt.
const HM = { key: '', cells: new Map() };
const HMP = { '1T': [0, 0.03], '1W': [5, 0.06], '1M': [21, 0.12] }; // Zeitraum → [Handelstage zurück, Skalierung der Farbe]
const hmChg = x => { const [d] = HMP[S.UI.hmp || '1T']; if (!d) return chg(x); const c = x.cD || [], b = c[c.length - 1 - d]; return b && b[4] > 0 ? x.price / b[4] - 1 : chg(x); };
const hmCol = c => { const k = Math.min(1, Math.abs(c) / HMP[S.UI.hmp || '1T'][1]); return `color-mix(in srgb, var(--${c >= 0 ? 'up' : 'dn'}) ${Math.round(18 + 72 * k)}%, var(--hm0))`; };
function heat(list) {
  const box = $('#m-hm'), W = box.clientWidth, H = box.clientHeight; if (!W || !H) return;
  const key = W + 'x' + H + ':' + (S.UI.hmz || 'cap') + (S.UI.hmp || '1T') + ':' + list.map(x => x.id).join(',');
  if (HM.key !== key || !box.firstChild) {
    HM.key = key; HM.cells.clear(); const g = {};
    for (const x of list) (g[x.sector] = g[x.sector] || []).push({ x, w: S.UI.hmz === 'eq' ? 1 : Math.max(1, x.shares * x.price) });
    const secs = Object.keys(g).map(k => ({ k, w: g[k].reduce((a, b) => a + b.w, 0) })); let html = '';
    for (const sR of squarify(secs, 0, 0, W, H)) {
      if (sR.w > 70 && sR.h > 34) html += `<span class="hm-sec" style="transform:translate(${sR.x.toFixed(1)}px,${sR.y.toFixed(1)}px);max-width:${(sR.w - 8).toFixed(0)}px">${esc(SECTORS[sR.it.k])}</span>`;
      for (const r of squarify(g[sR.it.k], sR.x, sR.y, sR.w, sR.h)) { const x = r.it.x, sm = r.w < 58 || r.h < 38 ? ' sm' : '', xs = r.w < 30 || r.h < 20 ? ' xs' : '';
        html += `<button class="cell${sm}${xs}" role="listitem" data-go="i-${x.id}" data-id="${x.id}" style="left:${r.x.toFixed(1)}px;top:${r.y.toFixed(1)}px;width:${r.w.toFixed(1)}px;height:${r.h.toFixed(1)}px"><b>${esc(x.id)}</b><small></small></button>`; }
    }
    box.innerHTML = html;
    for (const el of box.querySelectorAll('.cell')) HM.cells.set(el.dataset.id, { el, c: NaN, p: NaN });
  }
  const pinged = [];
  for (const x of list) {
    const h = HM.cells.get(x.id); if (!h) continue; const c = hmChg(x);
    if (h.c !== c) { const moved = isFinite(h.p) && h.p > 0 && Math.abs(x.price / h.p - 1) >= 0.0015; /* nur spürbare Sprünge leuchten kurz auf */ h.c = c; h.el.style.background = hmCol(c); h.el.lastChild.textContent = pctS(c); h.el.setAttribute('aria-label', `${x.name}: ${pctS(c)}, Börsenwert ${fmtBig(x.shares * x.price)} €`); h.el.title = `${x.name} · ${SECTORS[x.sector]}\n${pctS(c)} heute · ${fmtBig(x.shares * x.price)} €`;
      if (moved) pinged.push(h.el); }
    h.p = x.price;
  }
  if (pinged.length) { for (const el of pinged) el.classList.remove('ping'); void box.offsetWidth; for (const el of pinged) el.classList.add('ping'); } // ein Reflow je Takt
}
actions.hmset = el => { S.UI[el.dataset.k] = el.dataset.v; HM.key = ''; S.rebuild(); };
actions.mview = el => { S.UI.mview = el.dataset.v; HM.key = ''; S.rebuild(); };
actions.mseg = el => { S.UI.mkt = el.dataset.v; S.rebuild(); };
inputs['m-q'] = el => { S.UI.q = el.value; update(); };
changes['m-sort'] = el => { Scr.setSort(el.value); S.rebuild(); };
// Sortierung je Klasse; eine Kennzahl, die es hier nicht gibt (z. B. KGV bei Anleihen), fällt auf „Größte zuerst“ zurück
const sortKey = () => { const k = Scr.sortOf(); return Scr.SORTS(S.UI.mkt).some(o => o[0] === k) ? k : 'cap'; };
Scr.bind(inputs, actions, full => { if (full) { HM.key = ''; S.rebuild(); } else update(); });
