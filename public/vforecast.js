// NOVEX – Startup-Prognose für die Admin-Konsole: Monte-Carlo mit dem echten Spielmodell (venture.js: simRun → dayStep).
// Enthalten: Hyperscaling (inkl. verfrüht), Unit Economics, Kapazität, Studien/Zulassung, Markt- und Kartellgrenzen, Regler.
// Nicht enthalten: künftige Spielerentscheidungen und Ereignisse (Krisen, Rivalen-Angriffe) – das Szenario hält die heutigen Einstellungen fest.
import { simRun, ventureDrivers, qDays } from './venture.js';
import { IPO_MIN_QUARTERS as IPO_MIN_Q } from './data.js';

const pctl = (arr, p) => { if (!arr.length) return 0; const s = arr.slice().sort((a, b) => a - b), i = (s.length - 1) * p, lo = Math.floor(i), hi = Math.ceil(i); return s[lo] + (s[hi] - s[lo]) * (i - lo); };
export const FC_KEYS = { val: 'Bewertung / Marktkap.', arr: 'ARR', rev: 'Umsatz je Quartal', ebit: 'EBIT je Quartal', cash: 'Kasse', cust: 'Kunden', own: 'Wert des Gründeranteils', pmf: 'Product-Market Fit', share: 'Marktanteil', moral: 'Team-Moral' };
export const FC_STEPS = 40000; // Tagesschritte je Prognose (Browser: etwa 0,5–1 s)

// Prognose in Häppchen rechnen: job.step(n) simuliert n weitere Läufe, job.result() fasst zusammen
export function forecastJob(v, o = {}) {
  const N = Math.max(1, Math.min(24, Math.round(o.periods || 8))), qd = qDays(v), runs = o.runs || Math.max(40, Math.min(300, Math.floor(FC_STEPS / (N * qd))));
  const paths = [];
  return {
    runs, get done() { return paths.length >= runs; }, get progress() { return paths.length / runs; },
    step(n = 10) { for (let i = 0; i < n && paths.length < runs; i++) paths.push(simRun(v, { periods: N, scen: o.scen || 'cur', vc: o.vc })); },
    result() { return aggregate(v, paths, N, o.scen || 'cur', o.now, o); }
  };
}
export function ventureForecast(v, o = {}) { const j = forecastJob(v, o); while (!j.done) j.step(50); return j.result(); }

function aggregate(v, paths, N, scen, now, o = {}) {
  const K = Object.keys(FC_KEYS), out = {}; for (const k of K) out[k] = Array.from({ length: N }, () => []);
  const t = []; let tt = now || Date.now();
  for (let i = 0; i < N; i++) {
    const live = paths.map(p => p.rec[i]).filter(Boolean), qd = live.length ? live[0].qd : qDays(v); tt += qd * 7 / 5 * 864e5; t.push(tt); // Handelstage → Kalendertage
    for (const p of paths) { const r = p.rec[i]; for (const k of K) out[k][i].push(r ? r[k] : 0); }
  }
  const k = {}; for (const key of K) k[key] = { p10: out[key].map(a => pctl(a, 0.1)), p50: out[key].map(a => pctl(a, 0.5)), p90: out[key].map(a => pctl(a, 0.9)) };
  const R = paths.length, listed = v.status === 'public_listed', ipo = paths.filter(p => p.ipoAt >= 0).map(p => p.ipoAt);
  const stEnd = paths.filter(p => !p.dead).map(p => p.rec[N - 1].stage);
  return { t, k, n: N, runs: R, scen, drivers: ventureDrivers(v), sum: {
    fail: paths.filter(p => p.dead).length / R, ipoP: listed ? null : ipo.length / R, ipoT: !listed && ipo.length ? t[Math.round(pctl(ipo, 0.5))] : null,
    stage: stEnd.length ? Math.round(pctl(stEnd, 0.5)) : -1, valEnd: k.val.p50[N - 1], prem: paths.reduce((s, p) => s + p.prem, 0) / R,
    capHit: paths.filter(p => p.capHit).length / R, tamHit: paths.filter(p => p.tamHit).length / R, rounds: paths.reduce((s, p) => s + p.rounds, 0) / R, bridge: paths.filter(p => p.bridges > 0).length / R, vc: o.vc !== false } };
}

// Wann ist der Börsengang realistisch? Läufe bis zur Börsenreife (höchstens maxQ Startup-Quartale = Board-Perioden)
export const IPO_MAXQ = 40;
export function ipoJob(v, o = {}) {
  const maxQ = o.maxQ || IPO_MAXQ, qd = qDays(v), runs = o.runs || Math.max(40, Math.min(200, Math.floor(FC_STEPS / (maxQ * qd)))), res = [];
  return {
    runs, get done() { return v.status !== 'private_startup' || res.length >= runs; }, get progress() { return res.length / runs; },
    step(n = 10) { for (let i = 0; i < n && res.length < runs; i++) { const r = simRun(v, { periods: maxQ, scen: o.scen || 'cur', vc: o.vc, stopAtIpo: true }); res.push(r.ipoAt >= 0 ? r.ipoAt + 1 : r.dead ? -1 : 0); } },
    result() {
      if (v.status !== 'private_startup') return { listed: v.status === 'public_listed', maxQ, runs: 0 };
      const hit = res.filter(q => q > 0), now = o.now || Date.now(), at = q => now + q * qd * 7 / 5 * 864e5;
      const q50 = hit.length ? Math.round(pctl(hit, 0.5)) : null;
      return { maxQ, runs: res.length, qd, p: hit.length / res.length, fail: res.filter(q => q < 0).length / res.length,
        q10: hit.length ? Math.round(pctl(hit, 0.1)) : null, q50, q90: hit.length ? Math.round(pctl(hit, 0.9)) : null, t50: q50 ? at(q50) : null, t10: hit.length ? at(Math.round(pctl(hit, 0.1))) : null, t90: hit.length ? at(Math.round(pctl(hit, 0.9))) : null,
        need: Math.max(0, IPO_MIN_Q - (v.qi || 0)) };
    }
  };
}
