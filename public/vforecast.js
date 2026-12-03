// NOVEX – Startup-Prognose für die Admin-Konsole: Monte-Carlo mit dem echten Spielmodell (venture.js: simRun → dayStep).
// Enthalten: Hyperscaling (inkl. verfrüht), Unit Economics, Kapazität, Studien/Zulassung, Markt- und Kartellgrenzen, Regler.
// Nicht enthalten: künftige Spielerentscheidungen und Ereignisse (Krisen, Rivalen-Angriffe) – das Szenario hält die heutigen Einstellungen fest.
import { simRun, ventureDrivers, qDays, vm, ratesOf, plOf } from './venture.js';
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
    step(n = 10) { for (let i = 0; i < n && paths.length < runs; i++) paths.push(simRun(v, { periods: N, scen: o.scen || 'cur', vc: o.vc, pol: o.pol })); },
    result() { return aggregate(v, paths, N, o.scen || 'cur', o.now, o); }
  };
}
export function ventureForecast(v, o = {}) { const j = forecastJob(v, o); while (!j.done) j.step(50); return j.result(); }

function aggregate(v, paths, N, scen, now, o = {}) {
  const K = Object.keys(FC_KEYS), out = {}; for (const k of K) out[k] = Array.from({ length: N }, () => []);
  const t = []; let tt = now || Date.now();
  for (let i = 0; i < N; i++) {
    const live = paths.map(p => p.rec[i]).filter(Boolean); t.push((now || Date.now()) + (live.length ? pctl(live.map(r => r.days), 0.5) : (i + 1) * qDays(v)) * 864e5); // Median der Kalendertage (ein Startup-Tag = ein Kalendertag)
    for (const p of paths) { const r = p.rec[i]; for (const k of K) out[k][i].push(r ? r[k] : 0); }
  }
  const k = {}; for (const key of K) k[key] = { p10: out[key].map(a => pctl(a, 0.1)), p50: out[key].map(a => pctl(a, 0.5)), p90: out[key].map(a => pctl(a, 0.9)) };
  const R = paths.length, listed = v.status === 'public_listed', ipo = paths.filter(p => p.ipoAt >= 0).map(p => p.ipoAt);
  const stEnd = paths.filter(p => !p.dead).map(p => p.rec[N - 1].stage);
  return { t, k, n: N, runs: R, scen, drivers: ventureDrivers(v), sum: {
    fail: paths.filter(p => p.dead).length / R, ipoP: listed ? null : ipo.length / R, ipoT: !listed && ipo.length ? t[Math.round(pctl(ipo, 0.5))] : null,
    stage: stEnd.length ? Math.round(pctl(stEnd, 0.5)) : -1, valEnd: k.val.p50[N - 1], prem: paths.reduce((s, p) => s + p.prem, 0) / R,
    capHit: paths.filter(p => p.capHit).length / R, caps: pctl(paths.map(p => p.caps || 0), 0.5), rels: pctl(paths.map(p => p.rels || 0), 0.5), tamHit: paths.filter(p => p.tamHit).length / R, rounds: paths.reduce((s, p) => s + p.rounds, 0) / R, bridge: paths.filter(p => p.bridges > 0).length / R, vc: o.vc !== false } };
}

// Wann ist der Börsengang realistisch? Läufe bis zur Börsenreife (höchstens maxQ Startup-Quartale = Board-Perioden)
export const IPO_MAXQ = 40;
export function ipoJob(v, o = {}) {
  const maxQ = o.maxQ || IPO_MAXQ, qd = qDays(v), runs = o.runs || Math.max(40, Math.min(200, Math.floor(FC_STEPS / (maxQ * qd)))), res = [];
  return {
    runs, get done() { return v.status !== 'private_startup' || res.length >= runs; }, get progress() { return res.length / runs; },
    step(n = 10) { for (let i = 0; i < n && res.length < runs; i++) { const r = simRun(v, { periods: maxQ, scen: o.scen || 'cur', vc: o.vc, pol: o.pol, stopAtIpo: true }); res.push(r.ipoAt >= 0 ? r.ipoAt + 1 : r.dead ? -1 : 0); } },
    result() {
      if (v.status !== 'private_startup') return { listed: v.status === 'public_listed', maxQ, runs: 0 };
      const hit = res.filter(q => q > 0), now = o.now || Date.now(), at = q => now + q * qd * 864e5; // ein Startup-Tag = ein Kalendertag (Börse täglich offen)
      const q50 = hit.length ? Math.round(pctl(hit, 0.5)) : null;
      return { maxQ, runs: res.length, qd, p: hit.length / res.length, fail: res.filter(q => q < 0).length / res.length,
        q10: hit.length ? Math.round(pctl(hit, 0.1)) : null, q50, q90: hit.length ? Math.round(pctl(hit, 0.9)) : null, t50: q50 ? at(q50) : null, t10: hit.length ? at(Math.round(pctl(hit, 0.1))) : null, t90: hit.length ? at(Math.round(pctl(hit, 0.9))) : null,
        need: Math.max(0, IPO_MIN_Q - (v.qi || 0)) };
    }
  };
}

/* ---------- Optimal-Szenario: Koordinatensuche über die Strategie ---------- */
// Ziel: höchster Median-Wert des Gründeranteils am Horizont-Ende (Insolvenz zählt als 0) bei höchstens 10 % Insolvenzrisiko.
export const OPT = { sR: [0.05, 0.1, 0.2, 0.35, 0.5], rR: [0.05, 0.1, 0.2, 0.3], pl: [0.9, 1, 1.15], eff: [0.3, 0.6, 0.9], maxFail: 0.1, runs: 30, passes: 2, steps: 150000 };
export function currentPolicy(v) { const r = ratesOf(v); return { sR: r.s, rR: r.r, pl: plOf(v), eff: v.eff ?? 0.5, hyper: vm(v).hyper && v.status === 'private_startup' ? (v.hyper && v.hyper.on ? 'auto' : 'off') : undefined, cap: vm(v).cap && v.cap ? 'none' : undefined }; }
export function optimizeJob(v, o = {}) {
  const m = vm(v), listed = v.status === 'public_listed', qd = qDays(v), H = Math.max(2, Math.min(listed ? 4 : 8, Math.round(o.periods || 8)));
  const dims = [];
  if (m.hyper && !listed) dims.push(['hyper', ['off', 'auto']]);
  if (m.cap && v.cap) dims.push(['cap', ['none', 'auto']]);
  dims.push(['path', ['auto', 'off']]);
  dims.push(['sR', OPT.sR], ['rR', OPT.rR], ['pl', OPT.pl], ['eff', OPT.eff]);
  const cand = dims.reduce((a, d) => a + d[1].length, 0) * OPT.passes, runs = Math.max(8, Math.min(OPT.runs, Math.floor(OPT.steps / (cand * H * qd))));
  const evalOne = function* (pol) { const own = []; let dead = 0; for (let i = 0; i < runs; i++) { const r = simRun(v, { periods: H, vc: o.vc, pol }); const last = r.rec[H - 1]; if (r.dead || !last) dead++; own.push(r.dead || !last ? 0 : last.own); yield; } return { med: pctl(own, 0.5), fail: dead / runs }; };
  const better = (a, b) => { const fa = a.fail <= OPT.maxFail, fb = b.fail <= OPT.maxFail; return fa !== fb ? fa : fa ? a.med > b.med * 1.02 : a.fail < b.fail; };
  let best = Object.assign(currentPolicy(v), { cap: m.cap && v.cap ? 'none' : undefined, path: 'auto' }), bestS = null, tried = 0; const log = [];
  const gen = (function* () {
    bestS = yield* evalOne(best); tried++;
    for (let pass = 0; pass < OPT.passes; pass++) for (const [k, vals] of dims) for (const x of vals) {
      if (best[k] === x) continue; const pol = Object.assign({}, best, { [k]: x }), sc = yield* evalOne(pol); tried++;
      if (better(sc, bestS)) { best = pol; bestS = sc; log.push(`${k} → ${x}`); }
    }
  })();
  const total = (dims.reduce((a, d) => a + d[1].length, 0) * OPT.passes + 1) * runs; let done = 0, fin = false;
  return {
    get done() { return fin; }, get progress() { return Math.min(1, done / total); },
    step(n = 10) { for (let i = 0; i < n && !fin; i++) { const r = gen.next(); if (r.done) fin = true; else done++; } },
    result() { return { pol: best, score: bestS, tried, runs, horizon: H, log }; }
  };
}

/* ---------- Weg zur Spitze: wann erreicht das Startup eine Zielbewertung (z. B. den wertvollsten Konzern)? ---------- */
// Läufe mit Strategie + Wachstumspfad (Durchbrüche, Expansion, Börsengang) bis maxDays; Meilensteine, Engpässe, Bewertungsfächer
export function goalJob(v, o = {}) {
  const goal = o.goal, maxDays = o.maxDays || 1095, pol = Object.assign({ path: 'auto' }, o.pol || {}), runs = o.runs || Math.max(20, Math.min(60, Math.floor(300000 / maxDays))), res = [];
  return {
    runs, get done() { return res.length >= runs; }, get progress() { return res.length / runs; },
    step(n = 2) { for (let i = 0; i < n && res.length < runs; i++) res.push(simRun(v, { periods: 400, maxDays, goal, pol, vc: o.vc })); },
    result() {
      const now = o.now || Date.now(), day = d => now + d * 864e5, hit = res.filter(r => r.goalAt >= 0);
      const q = r => { const i = r.rec.findIndex(x => x && x.val >= goal); return i + 1; };
      const pd = (arr, p) => arr.length ? Math.round(pctl(arr, p)) : null;
      const ms = []; for (let c = 1; c <= 4; c++) { const d = res.map(r => r.catAt[c]).filter(x => x !== undefined); ms.push({ k: 'cat' + c, cat: c, p: d.length / res.length, d50: pd(d, 0.5) }); }
      { const d = res.filter(r => r.ipoSimDay >= 0).map(r => r.ipoSimDay); if (v.status === 'private_startup') ms.push({ k: 'ipo', p: d.length / res.length, d50: pd(d, 0.5) }); }
      for (const r of ['us', 'asia', 'eu']) { const d = res.map(x => x.regAt[r]).filter(x => x !== undefined); if (!(v.reg2 || []).includes(r)) ms.push({ k: 'reg_' + r, p: d.length / res.length, d50: pd(d, 0.5) }); }
      const un = {}; for (const r of res) for (const k in r.unmet) un[k] = (un[k] || 0) + r.unmet[k]; const unS = Object.entries(un).map(([k, n]) => ({ k, days: n / res.length })).sort((a, b) => b.days - a.days).slice(0, 4);
      const grid = []; for (let g = 30; g <= maxDays; g += 30) grid.push(g);
      const at = (r, g) => { let val = null; for (const x of r.rec) { if (!x) break; if (x.days <= g) val = x.val; else break; } return r.dead && val === null ? 0 : val; };
      const fan = { t: grid.map(day), p10: [], p50: [], p90: [] }; for (const g of grid) { const a = res.map(r => at(r, g)).filter(x => x !== null); fan.p10.push(pctl(a, 0.1)); fan.p50.push(pctl(a, 0.5)); fan.p90.push(pctl(a, 0.9)); }
      const gd = hit.map(r => r.goalAt), gq = hit.map(q);
      return { goal, maxDays, runs: res.length, p: hit.length / res.length, fail: res.filter(r => r.dead).length / res.length,
        d10: pd(gd, 0.1), d50: pd(gd, 0.5), d90: pd(gd, 0.9), q50: pd(gq, 0.5), q10: pd(gq, 0.1), q90: pd(gq, 0.9), t50: hit.length ? day(pctl(gd, 0.5)) : null,
        ms, unmet: unS, fan, endCat: pd(res.map(r => r.cat), 0.5), endVal: pctl(res.map(r => { const l = r.rec.filter(Boolean).pop(); return l ? l.val : 0; }), 0.5) };
    }
  };
}
