// NOVEX – Startup-Prognose für die Admin-Konsole: Monte-Carlo-Fortschreibung des bisherigen Verlaufs (v.q).
// Rein und deterministisch (fester Seed). Spielerentscheidungen, Krisen und Marktphasen sind nicht vorhersehbar –
// die Prognose zeigt, wohin der bisherige Trend führt, und wie breit die Spanne ist.
import { VENTURE_STAGES, IPO_MIN_QUARTERS } from './data.js';

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
// Kleiner, schneller Zufallsgenerator mit Seed (mulberry32) und Normalverteilung (Box-Muller)
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const gaussOf = r => () => { let u = 0; while (u === 0) u = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r()); };
const pctl = (arr, p) => { if (!arr.length) return 0; const s = arr.slice().sort((a, b) => a - b), i = (s.length - 1) * p, lo = Math.floor(i), hi = Math.ceil(i); return s[lo] + (s[hi] - s[lo]) * (i - lo); };

export const FC_KEYS = { val: 'Bewertung / Marktkap.', arr: 'ARR', rev: 'Umsatz je Periode', ebit: 'EBIT je Periode', cash: 'Kasse', cust: 'Kunden', own: 'Wert des Gründeranteils' };

/**
 * s: Zusammenfassung aus der Admin-Aktion „ventures“ – { status, stage, arr, cash, val, cust, board, founder, qd, hist: v.q }
 * Rückgabe: { t: [Zeitpunkte], k: { key: { p10: [], p50: [], p90: [] } }, sum: { fail, ipoP, ipoT, stage, valEnd } }
 */
export function ventureForecast(s, o = {}) {
  const N = clamp(Math.round(o.periods || 8), 1, 24), R = clamp(Math.round(o.runs || 400), 50, 2000), r = rng(o.seed ?? 12345), gauss = gaussOf(r);
  const H = (s.hist || []).filter(q => q && q.arr > 0), listed = s.status === 'public_listed', qd = Math.max(1, s.qd || 7), per = qd / 365, DAYMS = 864e5;
  // Wachstum je Periode aus der Historie (Log-Renditen, jüngere Perioden stärker gewichtet)
  const lr = []; for (let i = 1; i < H.length; i++) if (H[i - 1].arr > 0) lr.push(Math.log(H[i].arr / H[i - 1].arr));
  let mu, sd;
  if (lr.length >= 2) { let w = 0, m = 0; lr.forEach((x, i) => { const wi = Math.pow(1.5, i); w += wi; m += wi * x; }); mu = m / w; sd = Math.sqrt(lr.reduce((a, x) => a + (x - mu) ** 2, 0) / (lr.length - 1)); }
  else { mu = Math.log(1 + (listed ? 0.04 : s.stage >= 2 ? 0.12 : 0.25)); sd = 0.15; }
  mu = clamp(mu, -0.5, 1.2); sd = clamp(sd || 0.1, 0.03, 0.6);
  // Marge: Trend aus den letzten Perioden
  const mg = H.filter(q => q.rev > 0).map(q => clamp(q.ebit / q.rev, -3, 0.4)), m0 = mg.length ? mg[mg.length - 1] : -0.5;
  const mTrend = mg.length >= 3 ? clamp((mg[mg.length - 1] - mg[0]) / (mg.length - 1), -0.1, 0.15) : 0.03, mTarget = clamp(m0 + mTrend * 6, -1.5, 0.4);
  // Kunden je ARR-Euro, Startbewertung und Multiple
  const arr0 = Math.max(1, s.arr || (H.length ? H[H.length - 1].arr : 1)), cpa = (s.cust || 0) / arr0, val0 = Math.max(0, s.val || 0), mult0 = val0 / arr0;
  const g0 = Math.exp(mu) - 1, gFac = g => clamp(1 + 1.8 * g, 0.5, 2.5) / clamp(1 + 1.8 * g0, 0.5, 2.5);
  const ipoMin = VENTURE_STAGES[3].min, done0 = H.length;
  const K = Object.keys(FC_KEYS), out = {}; for (const k of K) out[k] = Array.from({ length: N }, () => []);
  let fails = 0, ipoHits = 0; const ipoAt = [], stEnd = [];
  for (let run = 0; run < R; run++) {
    let arr = arr0, cash = s.cash || 0, m = m0, own = clamp(s.founder ?? 1, 0, 1), dead = false, ipo = listed ? 0 : -1, stage = s.stage || 0;
    for (let i = 0; i < N; i++) {
      if (!dead) {
        const dec = mu * Math.pow(0.92, i + 1), gm = mu > 0 ? Math.max(Math.log(1.01), dec) : dec, g = Math.exp(gm + sd * gauss()) - 1; // Wachstum flacht mit der Zeit ab
        arr = Math.max(0, arr * (1 + g)); m = m + 0.15 * (mTarget - m) + 0.04 * gauss() * Math.abs(m);
        const rev = arr * per, ebit = rev * clamp(m, -3, 0.45); cash += ebit;
        const mult = Math.max(mult0 * gFac(g) * (1 + 0.05 * gauss()), m > 0.3 ? 6 * m : 0), val = Math.max(arr * mult, Math.max(0, cash));
        if (cash < 0) {
          const burn = -ebit;
          if (!listed && ipo < 0 && (s.board ?? 60) >= 40 && val > 0) { const raise = Math.max(val * 0.25, burn * 3); cash += raise; own *= val / (val + raise); } // VC-Runde
          else if (listed && val > 0) { const raise = burn * 4; cash += raise; own *= val / (val + raise); } // Kapitalerhöhung
          if (cash < 0) { dead = true; fails++; }
        }
        if (!listed && ipo < 0 && arr >= ipoMin && done0 + i + 1 >= IPO_MIN_QUARTERS) { ipo = i; ipoHits++; ipoAt.push(i); }
        while (stage < VENTURE_STAGES.length - 1 && arr >= VENTURE_STAGES[stage + 1].min) stage++;
        const v = dead ? { val: 0, arr: 0, rev: 0, ebit: 0, cash: 0, cust: 0, own: 0 } : { val, arr, rev, ebit, cash, cust: arr * cpa, own: val * own };
        for (const k of K) out[k][i].push(v[k]);
      } else for (const k of K) out[k][i].push(0);
    }
    stEnd.push(dead ? -1 : stage);
  }
  const now = s.now || (H.length ? H[H.length - 1].t : Date.now()), t = Array.from({ length: N }, (_, i) => now + (i + 1) * qd * DAYMS), k = {};
  for (const key of K) k[key] = { p10: out[key].map(a => pctl(a, 0.1)), p50: out[key].map(a => pctl(a, 0.5)), p90: out[key].map(a => pctl(a, 0.9)) };
  const alive = stEnd.filter(x => x >= 0), stageMed = alive.length ? Math.round(pctl(alive, 0.5)) : -1;
  return { t, k, n: N, runs: R, qd, sum: { fail: fails / R, ipoP: listed ? null : ipoHits / R, ipoT: !listed && ipoAt.length ? now + (Math.round(pctl(ipoAt, 0.5)) + 1) * qd * DAYMS : null, stage: stageMed, valEnd: k.val.p50[N - 1], g: g0, sd } };
}
