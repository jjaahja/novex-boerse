// NOVEX – Erfolge: Kategorien mit Stufen (Bronze bis Diamant), Prestige-Punkte und kleine, gedeckelte Prämien aus der Zentralbank-Reserve.
// Gestufte Erfolge werden am mark-Hook (alle 15 Spielminuten je Konto) geprüft – nur Feldzugriffe, O(Anzahl Erfolge).
// Einmalige Erfolge (bisherige IDs) vergibt weiterhin der Worker über seine Ereignisse; neue Stufen melden sich per ENV.event(A, 'ach', { key }).
import { M, hook, ENV, byCls } from './engine.js';
import { ACH } from './data.js';
import { assets, accuracy, bankRating } from './bank.js';
import { pu } from './pulse.js';
import { valuation } from './venture.js';

export const TIER = {
  bronze: { name: 'Bronze', pts: 10, reward: 25000 },
  silber: { name: 'Silber', pts: 25, reward: 100000 },
  gold: { name: 'Gold', pts: 60, reward: 250000 },
  platin: { name: 'Platin', pts: 150, reward: 0 },
  diamant: { name: 'Diamant', pts: 400, reward: 0 }
};
export const ACH_CATS = [['wealth', 'Vermögen'], ['trade', 'Trading'], ['income', 'Einkommen'], ['startup', 'Startup'], ['bank', 'Bank'], ['pulse', 'Pulse'], ['market', 'Konzern & Markt']];
// Rang-Titel nach Prestige-Punkten
export const PRESTIGE = [{ min: 0, name: 'Neuling' }, { min: 100, name: 'Trader' }, { min: 400, name: 'Profi' }, { min: 1200, name: 'Legende' }, { min: 3000, name: 'Ikone' }];

const own = A => A.venture;
const ventVal = v => { if (!v || v.status === 'failed') return 0; if (v.status === 'public_listed') { const x = M.inst[v.listedId]; return x ? x.price * x.shares : 0; } return v.status === 'private_startup' ? valuation(v) : 0; };
// Größte Beteiligung an einer Aktie (Anteil an allen Aktien)
const maxStake = A => { let m = 0; for (const id in A.pos) { const x = M.inst[id], p = A.pos[id]; if (x && x.cls === 'stock' && x.shares > 0 && (x.hold === undefined || x.hold === null)) m = Math.max(m, p.qty / x.shares); } return m; };
// Wertvollstes börsennotiertes Unternehmen (einmal je Spielzeitpunkt berechnet)
let topCache = { t: -1, id: null };
const topId = () => { if (topCache.t !== M.t) { let best = null, bv = 0; for (const x of byCls('stock')) { if (x.delisted) continue; const v = x.price * x.shares; if (v > bv) { bv = v; best = x.id; } } topCache = { t: M.t, id: best }; } return topCache.id; };

// Gestufte Erfolge: steps = [Schwelle, Stufe, Text]; alias = bisherige Erfolgs-ID, die einer Stufe entspricht (keine doppelte Prämie)
export const ACH_STEPS = [
  { id: 'wealth', cat: 'wealth', name: 'Vermögen', unit: '€', metric: (A, T) => T, steps: [[1e7, 'bronze', '10 Mio. €'], [1e8, 'bronze', '100 Mio. €', 'million'], [1e9, 'silber', '1 Mrd. €'], [1e10, 'silber', '10 Mrd. €'], [1e11, 'gold', '100 Mrd. €'], [1e12, 'gold', '1 Bio. €'], [1e13, 'platin', '10 Bio. €'], [3e13, 'platin', '30 Bio. €'], [9e13, 'diamant', '90 Bio. € · Obergrenze']] },
  { id: 'trades', cat: 'trade', name: 'Ausgeführte Trades', unit: '', metric: A => A.stats.trades || 0, steps: [[10, 'bronze', '10'], [100, 'silber', '100'], [1000, 'gold', '1.000'], [10000, 'platin', '10.000']] },
  { id: 'realized', cat: 'trade', name: 'Realisierter Gewinn', unit: '€', metric: A => A.realized || 0, steps: [[1e6, 'bronze', '1 Mio. €'], [1e8, 'silber', '100 Mio. €'], [1e10, 'gold', '10 Mrd. €'], [1e12, 'platin', '1 Bio. €']] },
  { id: 'passive', cat: 'income', name: 'Passive Erträge', unit: '€', metric: A => (A.agg.div || 0) + (A.agg.int || 0) + (A.agg.cpn || 0), steps: [[1e4, 'bronze', '10 Tsd. €', 'passive100'], [1e6, 'silber', '1 Mio. €'], [1e8, 'gold', '100 Mio. €'], [1e10, 'platin', '10 Mrd. €']] },
  { id: 'streak', cat: 'income', name: 'Tagesbonus in Folge', unit: 'Tage', metric: A => (A.bonus && A.bonus.streak) || 0, steps: [[7, 'bronze', '7 Tage', 'streak'], [30, 'silber', '30 Tage'], [100, 'gold', '100 Tage']] },
  { id: 'arr', cat: 'startup', name: 'Jahresumsatz (ARR) des Startups', unit: '€', metric: A => { const v = own(A); if (v && v.arr > (A.stats.maxArr || 0)) A.stats.maxArr = v.arr; return A.stats.maxArr || 0; }, steps: [[1e6, 'bronze', '1 Mio. €', 'arr1m'], [1e8, 'silber', '100 Mio. €'], [1e10, 'gold', '10 Mrd. €'], [1e11, 'platin', '100 Mrd. €']] },
  { id: 'val', cat: 'startup', name: 'Bewertung des eigenen Unternehmens', unit: '€', metric: A => { const x = ventVal(own(A)); if (x > (A.stats.maxVal || 0)) A.stats.maxVal = x; return A.stats.maxVal || 0; }, steps: [[1e9, 'gold', 'Einhorn · 1 Mrd. €', 'unicorn'], [1e10, 'gold', 'Decacorn · 10 Mrd. €'], [1e11, 'platin', 'Hectocorn · 100 Mrd. €'], [1e12, 'diamant', 'Billionen-Firma · 1 Bio. €']] },
  { id: 'cat', cat: 'startup', name: 'Kategorie-Durchbrüche', unit: '', metric: A => { const v = own(A), c = v ? v.cat || 0 : 0; if (c > (A.stats.maxCat || 0)) A.stats.maxCat = c; return A.stats.maxCat || 0; }, steps: [[1, 'silber', 'Segment'], [2, 'gold', 'Neue Kategorie'], [3, 'platin', 'Plattform'], [4, 'diamant', 'Weltstandard']] },
  { id: 'top', cat: 'startup', name: 'Weltspitze', unit: '', metric: A => { const v = own(A); return v && v.status === 'public_listed' && v.listedId && topId() === v.listedId ? 1 : (A.ach['top:0'] ? 1 : 0); }, steps: [[1, 'diamant', 'Dein Unternehmen ist das wertvollste an der Börse']] },
  { id: 'bankcap', cat: 'bank', name: 'Bilanzsumme der eigenen Bank', unit: '€', metric: A => A.bk && !A.bk.dead ? assets(A.bk) : 0, steps: [[1, 'bronze', 'Bank gegründet'], [1e8, 'silber', '100 Mio. €'], [1e10, 'gold', '10 Mrd. €'], [1e12, 'platin', '1 Bio. €']] },
  { id: 'research', cat: 'bank', name: 'Research-Trefferquote (ab 10 Ratings)', unit: '%', metric: A => { const k = A.bk; return k && k.acc && k.acc.tot >= 10 ? accuracy(k) * 100 : 0; }, steps: [[60, 'silber', '60 %'], [75, 'gold', '75 %']] },
  { id: 'etf', cat: 'bank', name: 'Verwaltetes ETF-Vermögen', unit: '€', metric: A => A.bk && A.bk.etf ? Object.values(A.bk.etf).reduce((s, e) => s + (e.aum || 0), 0) : 0, steps: [[1e8, 'silber', '100 Mio. €'], [1e10, 'gold', '10 Mrd. €']] },
  { id: 'mandates', cat: 'bank', name: 'Gewonnene Emissions-Mandate', unit: '', metric: A => A.bk ? A.bk.mandN || (A.bk.mand || []).length : 0, steps: [[1, 'silber', '1'], [10, 'gold', '10']] },
  { id: 'aaa', cat: 'bank', name: 'Bonität der eigenen Bank', unit: '', metric: A => A.bk && !A.bk.dead && bankRating(A.bk)[0] === 'AAA' ? 1 : 0, steps: [[1, 'gold', 'Rating AAA']] },
  { id: 'followers', cat: 'pulse', name: 'Pulse-Follower', unit: '', metric: A => (A.pu && A.pu.fol) || 0, steps: [[1e3, 'bronze', '1.000 · Rising FinFluencer'], [1e4, 'silber', '10.000 · Market Voice'], [1e5, 'gold', '100.000 · Alpha-Caller'], [1e6, 'platin', '1 Mio. · FinTwit-Ikone']] },
  { id: 'calls', cat: 'pulse', name: 'Treffer-Calls', unit: '', metric: A => (A.pu && A.pu.hit) || 0, steps: [[10, 'silber', '10'], [100, 'gold', '100']] },
  { id: 'stake', cat: 'market', name: 'Größte Beteiligung an einem Konzern', unit: '%', metric: A => maxStake(A) * 100, steps: [[1, 'silber', '1 %', 'owner'], [10, 'gold', '10 %'], [25, 'platin', '25 % · Kontrolle']] },
  { id: 'leagues', cat: 'market', name: 'Wochensiege', unit: '', metric: A => A.stats.leagueWins || (A.ach.league ? 1 : 0), steps: [[1, 'silber', '1', 'league'], [5, 'gold', '5'], [20, 'platin', '20']] }
];
// Einmalige Erfolge (bisherige IDs): Kategorie und Stufe; Prämie wie bisher
const ONE = { first: ['trade', 'bronze'], limit: ['trade', 'bronze'], lever: ['trade', 'silber'], fx: ['trade', 'bronze'], cmd: ['trade', 'bronze'], divers: ['trade', 'silber'], tenbagger: ['trade', 'gold'],
  coupon: ['income', 'bronze'], fund: ['income', 'bronze'], drip: ['income', 'bronze'], plan: ['income', 'bronze'],
  founder: ['startup', 'bronze'], pmf: ['startup', 'silber'], ownipo: ['startup', 'gold'], exit: ['startup', 'gold'], beatmkt: ['startup', 'silber'],
  crisis: ['market', 'gold'], takeover: ['market', 'gold'], ipo: ['market', 'gold'] };
export const ACH_ONE = ACH.filter(a => ONE[a.id]).map(a => Object.assign({}, a, { cat: ONE[a.id][0], tier: ONE[a.id][1] }));
const ALIAS = {}; for (const s of ACH_STEPS) s.steps.forEach((st, k) => { if (st[3]) ALIAS[s.id + ':' + k] = st[3]; });

// Definition zu einem Schlüssel ('wealth:4' oder bisherige ID) – für Vergabe, Meldung und Anzeige
export function achDef(key) {
  const [id, k] = String(key).split(':');
  if (k !== undefined) { const s = ACH_STEPS.find(z => z.id === id), st = s && s.steps[+k]; if (!st) return null; const T = TIER[st[1]]; return { key, name: `${s.name} – ${T.name}: ${st[2]}`, tier: st[1], pts: T.pts, reward: ALIAS[key] ? 0 : T.reward, alias: ALIAS[key] || null }; }
  const o = ACH_ONE.find(a => a.id === id); if (o) return { key, name: o.name, tier: o.tier, pts: TIER[o.tier].pts, reward: o.reward };
  const a = ACH.find(z => z.id === id); return a ? { key, name: a.name, tier: 'bronze', pts: 10, reward: a.reward } : null; // Altlasten (z. B. million) – bleiben gültig
}
export const isDone = (A, key) => !!(A.ach[key] || (ALIAS[key] && A.ach[ALIAS[key]]));
export function prestige(A) {
  let p = 0; for (const s of ACH_STEPS) s.steps.forEach((st, k) => { if (isDone(A, s.id + ':' + k)) p += TIER[st[1]].pts; });
  for (const o of ACH_ONE) if (A.ach[o.id]) p += TIER[o.tier].pts; return p;
}
export const prestigeRank = p => PRESTIGE.reduce((r, x) => p >= x.min ? x : r, PRESTIGE[0]);
// Höchstsumme aller Geldprämien (gestuft ohne Aliase + einmalige)
export const newRewards = () => ACH_STEPS.reduce((s, z) => s + z.steps.reduce((a, st, k) => a + (ALIAS[z.id + ':' + k] ? 0 : TIER[st[1]].reward), 0), 0);
export const maxRewards = () => ACH_STEPS.reduce((s, z) => s + z.steps.reduce((a, st, k) => a + (ALIAS[z.id + ':' + k] ? 0 : TIER[st[1]].reward), 0), 0) + ACH_ONE.reduce((s, o) => s + o.reward, 0);

// Fortschritt je gestuftem Erfolg (für die Anzeige)
export function achProgress(A, T) {
  return ACH_STEPS.map(s => { const v = s.metric(A, T); const k = s.steps.findIndex((st, i) => !isDone(A, s.id + ':' + i));
    return { s, v, next: k < 0 ? null : s.steps[k], k, done: s.steps.map((st, i) => isDone(A, s.id + ':' + i)) }; });
}
// Neue Stufen prüfen: Aliase werden still nachgetragen, echte neue Stufen per Ereignis gemeldet (der Worker zahlt die Prämie)
export function checkAch(A, T) {
  if (!A.ach) A.ach = {}; if (!A.stats) A.stats = {};
  for (const s of ACH_STEPS) { const v = s.metric(A, T);
    for (let k = 0; k < s.steps.length; k++) { const key = s.id + ':' + k; if (A.ach[key]) continue; if (v < s.steps[k][0]) break;
      if (ALIAS[key] && A.ach[ALIAS[key]]) { A.ach[key] = A.ach[ALIAS[key]]; continue; }
      if (ENV.event) ENV.event(A, 'ach', { key }); } }
}
hook('mark', (A, T) => checkAch(A, T));
