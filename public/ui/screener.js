// Markt-Screener: Kennzahlen je Anlageklasse, Min/Max-Filter, Kategorien, Vorlagen, Sortierung nach jeder Kennzahl.
// Rein im Browser auf Daten, die ohnehin da sind – keine Anfragen, kein Speicherzugriff auf dem Server.
// Teure Werte (Volatilität, Wertentwicklung, 52-Wochen-Hoch) werden je Takt einmal pro Wertpapier berechnet.
import { S, E, esc, parseNum } from './store.js';
import { isEtc } from './parts.js';
import { info } from './glossary.js';

const { fmt, fmtBig, chg, SECTORS, REGION } = E;
const DAY = 864e5;

/* ---------- Kennzahlen ---------- */
const cache = new Map(); let cacheT = -1;
function stats(x) {
  const t = E.M.t; if (cacheT !== t) { cache.clear(); cacheT = t; }
  let s = cache.get(x.id); if (s) return s;
  const cd = x.cD || [], last = cd.length ? cd[cd.length - 1][4] : x.price, px = x.price || last;
  const back = days => { const lim = t - days * DAY; for (let i = cd.length - 1; i >= 0; i--) if (cd[i][0] <= lim) return cd[i][4]; return cd.length ? cd[0][4] : NaN; };
  const p1m = back(30), p1y = back(365), r = [], c = cd.slice(-31);
  for (let i = 1; i < c.length; i++) r.push(Math.log(c[i][4] / c[i - 1][4]));
  const m = r.reduce((a, b) => a + b, 0) / (r.length || 1), vol = r.length > 4 ? Math.sqrt(r.reduce((a, b) => a + (b - m) ** 2, 0) / (r.length - 1) * E.TDY) : (x.volA || x.vol || NaN);
  let hi = x.hi || 0; for (const k of cd) if (k[0] > t - 365 * DAY && k[2] > hi) hi = k[2];
  s = { m1: p1m > 0 ? px / p1m - 1 : NaN, y1: p1y > 0 ? px / p1y - 1 : NaN, vol, hi: hi > 0 ? px / hi - 1 : NaN };
  cache.set(x.id, s); return s;
}
const years = x => (x.mat - E.M.t) / E.YR;
const RATING = ['AAA', 'AA+', 'AA', 'AA-', 'A+', 'A', 'A-', 'BBB+', 'BBB', 'BBB-', 'BB+', 'BB', 'BB-', 'B+', 'B', 'B-', 'CCC'];
const rIdx = r => { const i = RATING.indexOf(r); return i < 0 ? RATING.length : i; };

// Feld: k Schlüssel, l Bezeichnung, u Einheit ('%' = Anteil, Eingabe in Prozent; 'mrd' = Milliarden €; '' = Zahl), g Wert, d Nachkommastellen, i Glossar
const F = {
  chg: { l: 'Heute', u: '%', g: x => chg(x), d: 2 },
  m1: { l: '1 Monat', u: '%', g: x => stats(x).m1, d: 1 },
  y1: { l: '1 Jahr', u: '%', g: x => stats(x).y1, d: 1 },
  vol: { l: 'Volatilität', u: '%', g: x => stats(x).vol, d: 0, i: 'vola' },
  hi: { l: 'Abstand 52-W-Hoch', u: '%', g: x => stats(x).hi, d: 1, i: 'hilo' },
  mcap: { l: 'Börsenwert', u: 'mrd', g: x => x.shares * x.price / 1e9, d: 1, i: 'mcap' },
  kgv: { l: 'KGV', u: '', g: x => x.eps > 0 ? x.price / x.eps : NaN, d: 1, i: 'kgv' },
  dy: { l: 'Dividendenrendite', u: '%', g: x => x.dy || 0, d: 2, i: 'divy' },
  beta: { l: 'Beta', u: '', g: x => x.beta, d: 2, i: 'beta' },
  g: { l: 'Umsatzwachstum', u: '%', g: x => x.fin ? x.fin.g : NaN, d: 1, i: 'rev' },
  ter: { l: 'Laufende Kosten', u: '%', g: x => x.ter, d: 2, i: 'ter' },
  aa: { l: 'Ausgabeaufschlag', u: '%', g: x => x.aa, d: 2, i: 'aa' },
  ytm: { l: 'Rendite', u: '%', g: x => x.matured ? NaN : x.ytm, d: 2, i: 'ytm' },
  cpn: { l: 'Kupon', u: '%', g: x => x.cpn / 100, d: 2, i: 'coupon' },
  yrs: { l: 'Restlaufzeit (Jahre)', u: '', g: x => x.matured ? NaN : years(x), d: 1 },
  dur: { l: 'Duration', u: '', g: x => x.matured ? NaN : x.mdur, d: 1, i: 'duration' },
  carry: { l: 'Zinsdifferenz', u: '%', g: x => E.rateOf(x.base) - E.rateOf(x.quote), d: 2, i: 'leitzins' }
};
// Kennzahlen je Klasse (Reihenfolge = Anzeige im Filter und in der Sortierung)
const NUM = {
  stock: ['mcap', 'kgv', 'dy', 'g', 'beta', 'vol', 'chg', 'm1', 'y1', 'hi'],
  etf: ['ter', 'vol', 'chg', 'm1', 'y1', 'hi'],
  fund: ['ter', 'aa', 'vol', 'chg', 'm1', 'y1'],
  bond: ['ytm', 'cpn', 'yrs', 'dur', 'chg', 'm1', 'y1'],
  cmd: ['beta', 'vol', 'chg', 'm1', 'y1', 'hi'], crypto: ['beta', 'vol', 'chg', 'm1', 'y1', 'hi'],
  fx: ['carry', 'vol', 'chg', 'm1', 'y1']
};
// Kategorien: Auswahl als Chips (mehrfach = oder-verknüpft)
const CAT = {
  stock: [
    { k: 'sector', l: 'Branche', o: () => Object.entries(SECTORS), g: x => x.sector },
    { k: 'idx', l: 'Index', o: () => [['core', 'WELTIX 24'], ['side', 'Nebenwerte']], g: x => x.core ? 'core' : 'side' },
    { k: 'home', l: 'Heimatmarkt', o: () => Object.entries(REGION), g: x => E.sensOf(x).home },
    { k: 'kind', l: 'Art', o: () => [['npc', 'Börsen-Unternehmen'], ['player', 'Spieler-AGs']], g: x => x.player ? 'player' : 'npc' }
  ],
  etf: [{ k: 'kind', l: 'Art', o: () => [['etf', 'ETF'], ['etc', 'ETC (Rohstoff)']], g: x => isEtc(x) ? 'etc' : 'etf' }],
  fund: [{ k: 'type', l: 'Fondsart', o: () => [...new Set(E.byCls('fund').map(x => x.type))].map(t => [t, t]), g: x => x.type }],
  bond: [
    { k: 'grade', l: 'Bonität', o: () => [['aaa', 'AAA–AA'], ['a', 'A'], ['bbb', 'BBB'], ['hy', 'Hochzins (BB und schlechter)']], g: x => rIdx(x.rating) <= 3 ? 'aaa' : rIdx(x.rating) <= 6 ? 'a' : rIdx(x.rating) <= 9 ? 'bbb' : 'hy', i: 'rating' },
    { k: 'iss', l: 'Emittent', o: () => [['gov', 'Staaten'], ['corp', 'Unternehmen']], g: x => x.linked ? 'corp' : 'gov' },
    { k: 'live', l: 'Status', o: () => [['live', 'Laufend'], ['done', 'Getilgt']], g: x => x.matured ? 'done' : 'live' }
  ],
  cmd: [], crypto: [], fx: []
};
// Vorlagen: übliche Screens, setzen Filter und Sortierung
const PRESETS = {
  stock: [
    { l: 'Dividendenstars', f: { dy: [3, null] }, s: 'dy' },
    { l: 'Günstig bewertet', f: { kgv: [null, 15] }, s: 'kgv', asc: 1 },
    { l: 'Wachstum', f: { g: [10, null] }, s: 'g' },
    { l: 'Defensiv', f: { beta: [null, 0.9], vol: [null, 25] }, s: 'vol', asc: 1 },
    { l: 'Momentum', f: { y1: [15, null] }, s: 'y1' },
    { l: 'Nahe am Tief', f: { hi: [null, -20] }, s: 'hi', asc: 1 }
  ],
  etf: [{ l: 'Günstigste', f: { ter: [null, 0.2] }, s: 'ter', asc: 1 }],
  fund: [{ l: 'Ohne hohen Aufschlag', f: { aa: [null, 4] }, s: 'aa', asc: 1 }],
  bond: [{ l: 'Sicher & kurz', c: { grade: ['aaa'] }, f: { yrs: [null, 5] }, s: 'ytm' }, { l: 'Hohe Rendite', f: { ytm: [5, null] }, s: 'ytm' }, { l: 'Lange Laufzeit', f: { yrs: [10, null] }, s: 'dur' }],
  cmd: [{ l: 'Krisenschutz (Beta < 0,3)', f: { beta: [null, 0.3] }, s: 'beta', asc: 1 }],
  fx: [{ l: 'Carry (Zinsvorteil)', f: { carry: [1, null] }, s: 'carry' }]
};
export const SORTS = cls => [['cap', 'Größte zuerst'], ['up', 'Gewinner heute'], ['dn', 'Verlierer heute'], ['name', 'Name']].concat((NUM[cls] || []).filter(k => k !== 'chg').map(k => ['f:' + k, F[k].l]));

/* ---------- Zustand (je Klasse, im Browser gemerkt) ---------- */
const KEY = 'novex-screener';
function st() {
  if (!S.UI.scr) { let v = null; try { v = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { } S.UI.scr = v && typeof v === 'object' ? v : {}; }
  const c = S.UI.mkt; return S.UI.scr[c] || (S.UI.scr[c] = { n: {}, c: {}, asc: 0 });
}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S.UI.scr)); } catch { } };
const toVal = (k, s) => { const n = parseNum(String(s).replace('−', '-')); if (s === '' || s === null || s === undefined || !isFinite(n)) return null; return F[k].u === '%' ? n / 100 : n; };
const show = (k, v) => !isFinite(v) ? '–' : F[k].u === '%' ? fmt(v * 100, F[k].d) + ' %' : F[k].u === 'mrd' ? fmtBig(v * 1e9) + ' €' : fmt(v, F[k].d);
const inVal = (k, v) => v === null || v === undefined ? '' : String(+(F[k].u === '%' ? v * 100 : v).toFixed(4)).replace('.', ',');
export const activeCount = () => { const s = st(); return Object.values(s.n).filter(r => r && (r[0] !== null || r[1] !== null)).length + Object.values(s.c).filter(a => a && a.length).length; };

/* ---------- Filtern & Sortieren ---------- */
export function apply(list) {
  const s = st(), cls = S.UI.mkt, cats = CAT[cls] || [];
  const nf = Object.entries(s.n).filter(([k, r]) => F[k] && (NUM[cls] || []).includes(k) && r && (r[0] !== null || r[1] !== null));
  const cf = cats.filter(c => (s.c[c.k] || []).length);
  if (nf.length || cf.length) list = list.filter(x => {
    for (const [k, [lo, hi]] of nf) { const v = F[k].g(x); if (!isFinite(v) || (lo !== null && v < lo - 1e-12) || (hi !== null && v > hi + 1e-12)) return false; }
    for (const c of cf) if (!s.c[c.k].includes(c.g(x))) return false;
    return true;
  });
  return list;
}
// Sortierung nach Kennzahl: fehlende Werte (z. B. KGV bei Verlust) ans Ende
export function sortBy(list, key) {
  const k = key.slice(2), s = st(), dir = s.asc ? 1 : -1;
  return list.sort((a, b) => { const va = F[k].g(a), vb = F[k].g(b), fa = isFinite(va), fb = isFinite(vb); return fa && fb ? (va - vb) * dir : fa ? -1 : fb ? 1 : 0; });
}
// Zusatz in der Zeile: Wert der sortierten Kennzahl
export const metricNote = (x, key) => key && key.startsWith('f:') && F[key.slice(2)] ? `${F[key.slice(2)].l} ${show(key.slice(2), F[key.slice(2)].g(x))}` : '';
export const isMetric = key => !!(key && key.startsWith('f:') && F[key.slice(2)]);
export const ascOf = () => !!st().asc;
// Sortierung je Klasse merken (Aktien nach KGV, Anleihen nach Rendite …)
export const sortOf = () => st().sort || 'cap';
export const setSort = k => { st().sort = k; save(); };

/* ---------- Oberfläche ---------- */
export function bar() {
  const cls = S.UI.mkt, n = activeCount(), open = !!S.UI.scrOpen, P = PRESETS[cls] || [];
  return `<div class="scr-bar"><button class="btn sm ${open || n ? '' : 'ghost'}" data-a="scrtog" aria-expanded="${open}" aria-controls="m-scr">Filter${n ? ` · ${n}` : ''}</button>
    ${P.length ? `<div class="chips" role="group" aria-label="Vorlagen">${P.map((p, i) => `<button class="chip" data-a="scrpre" data-v="${i}">${esc(p.l)}</button>`).join('')}</div>` : ''}
    ${n ? '<button class="btn sm ghost" data-a="scrclr">Zurücksetzen</button>' : ''}</div>
    <div class="scr" id="m-scr" ${open ? '' : 'hidden'}>${open ? panel() : ''}</div>`;
}
function panel() {
  const cls = S.UI.mkt, s = st(), cats = CAT[cls] || [], nums = NUM[cls] || [];
  const catH = cats.map(c => `<div class="scr-cat"><span class="label">${esc(c.l)} ${c.i ? info(c.i) : ''}</span><div class="chips">${c.o().map(([v, l]) => `<button class="chip ${(s.c[c.k] || []).includes(v) ? 'on' : ''}" aria-pressed="${(s.c[c.k] || []).includes(v)}" data-a="scrcat" data-k="${c.k}" data-v="${esc(v)}">${esc(l)}</button>`).join('')}</div></div>`).join('');
  const unit = k => F[k].u === '%' ? '%' : F[k].u === 'mrd' ? 'Mrd. €' : '';
  const numH = nums.map(k => { const r = s.n[k] || [null, null];
    return `<div class="scr-num"><span class="label">${esc(F[k].l)} ${F[k].i ? info(F[k].i) : ''}</span><span class="scr-mm"><input class="inp" id="mf-${k}-0" inputmode="decimal" placeholder="min" aria-label="${esc(F[k].l)} von" value="${inVal(k, r[0])}"><span class="fg2">–</span><input class="inp" id="mf-${k}-1" inputmode="decimal" placeholder="max" aria-label="${esc(F[k].l)} bis" value="${inVal(k, r[1])}"><small class="fg2">${unit(k)}</small></span></div>`; }).join('');
  return `${catH}${numH ? `<div class="scr-grid">${numH}</div>` : ''}<p class="small fg2" style="margin:0">Leer lassen = keine Grenze. Prozentwerte in Prozent eingeben (z. B. 3 für 3 %). Werte ohne Angabe (z. B. KGV bei Verlust) fallen bei gesetztem Filter heraus.</p>`;
}
// Eingaben registrieren (eine Funktion je Feld, Ereignis-Delegation über die id)
export function bind(inputs, actions, rerun) {
  for (const k in F) for (const j of [0, 1]) inputs[`mf-${k}-${j}`] = el => { const s = st(), r = s.n[k] || [null, null]; r[j] = toVal(k, el.value.trim()); s.n[k] = r; save(); rerun(false); };
  actions.scrtog = () => { S.UI.scrOpen = !S.UI.scrOpen; rerun(true); };
  actions.scrclr = () => { S.UI.scr[S.UI.mkt] = { n: {}, c: {}, asc: 0, sort: st().sort }; save(); rerun(true); };
  actions.scrcat = el => { const s = st(), k = el.dataset.k, v = el.dataset.v, a = new Set(s.c[k] || []); if (a.has(v)) a.delete(v); else a.add(v); s.c[k] = [...a]; save(); rerun(true); };
  actions.scrpre = el => { const p = (PRESETS[S.UI.mkt] || [])[+el.dataset.v]; if (!p) return; const n = {}; for (const k in p.f || {}) n[k] = p.f[k].map(v => v === null ? null : F[k].u === '%' ? v / 100 : v);
    S.UI.scr[S.UI.mkt] = { n, c: Object.assign({}, p.c || {}), asc: p.asc ? 1 : 0, sort: 'f:' + p.s }; save(); rerun(true); };
  actions.scrdir = () => { const s = st(); s.asc = s.asc ? 0 : 1; save(); rerun(true); };
}
