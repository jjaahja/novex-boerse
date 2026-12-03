// NOVEX – Tagesberater für die Admin-Konsole: findet die besten Entscheidungen eines Startups für den heutigen Handelstag.
// Jede mögliche Entscheidung (Inbox, Verhandlung, Release, Fokus-Züge, Wochenziel, Leads, Aufgaben, Einstellungen, Kapazität, Personal,
// Expansion …) wird auf einer Kopie des Kontos ausgeführt und mit dem echten Spielmodell (simRun, inkl. laufender Uhren) über mehrere
// Quartale fortgeschrieben. Verglichen wird mit „heute nichts tun“ – mit denselben Zufallszahlen (Common Random Numbers).
// Alles läuft in einem Sandkasten: Markt, News und ENV werden nach jeder Bewertung exakt zurückgesetzt.
import { M, ENV, setEnv } from './engine.js';
import { simRun, vIpo, decide, vFocus, vLaunch, vOkr, vLead, vTask, vSlider, setHyper, buildCapacity, hire, vExpand, vBreak, vOffice, vSecondary, vSite, vOrder, vSrv, vMix, vLeak, fund, buyback, dividend, valuation, founderPct, vm, hyperReady, capacity, ratesOf, plOf, vShip, treeOf, nodeStart, nodeScore, nodeRank, ROMAN, nodeDef, projSlots, projRunning } from './venture.js';
import { CAMPAIGNS, EXECS } from './data.js';
import { RELEASE, REACTIONS, launchResolve, releaseSeed } from './venture-play.js';
import { LEAD_OPS, REGIONS, LEAKS, TASKS, taskPhase } from './venture-ops.js';
import { srvBonus } from './venture.js';

const CANDLE = new Set(['c1', 'cH', 'cD', 'ts']);
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const clone = o => JSON.parse(JSON.stringify(o));

/* ---------- Sandkasten: Markt und ENV sichern, danach exakt zurücksetzen ---------- */
function snapMarket() { const inst = {}; for (const id in M.inst) { const x = M.inst[id], r = {}; for (const k in x) if (!CANDLE.has(k)) r[k] = x[k]; inst[id] = r; } const top = {}; for (const k in M) if (k !== 'inst') top[k] = M[k]; return JSON.stringify({ top, inst }); }
function restoreMarket(snap) {
  const o = JSON.parse(snap);
  for (const k of Object.keys(M)) if (k !== 'inst' && !(k in o.top)) delete M[k];
  Object.assign(M, o.top);
  for (const id of Object.keys(M.inst)) { if (!o.inst[id]) { delete M.inst[id]; continue; } const x = M.inst[id], r = o.inst[id]; for (const k of Object.keys(x)) if (!CANDLE.has(k) && !(k in r)) delete x[k]; Object.assign(x, r); }
}
export function sandbox(fn) {
  const snap = snapMarket(), env = Object.assign({}, ENV), rnd = Math.random;
  setEnv({ note() { }, dirty() { }, event() { }, fee() { }, collect() { }, week() { }, pay: () => 0 });
  try { return fn(); } finally { Math.random = rnd; for (const k of Object.keys(ENV)) if (!(k in env)) delete ENV[k]; setEnv(env); restoreMarket(snap); }
}

/* ---------- Bewertung: Mittelwert des Gründeranteils nach H Quartalen + Veränderung des Privatvermögens ---------- */
function score(A0, X, H, R, seed, vc, cont) {
  let own = 0, fail = 0; const v = X.venture;
  for (let r = 0; r < R; r++) {
    Math.random = rng(seed + r * 7919);
    const res = simRun(v, { periods: H, full: true, Ax: X, vc, pol: cont }), last = res.rec.filter(Boolean)[H - 1] || res.rec[res.rec.length - 1];
    if (res.dead || !last) fail++; else own += last.own;
  }
  return { own: own / R, fail: fail / R, cash: X.cash - A0.cash, total: own / R + (X.cash - A0.cash) };
}

/* ---------- Kandidaten: alle heute möglichen Entscheidungen ---------- */
const pc = x => Math.round(x * 100) + ' %';
export function candidates(A, o = {}) {
  const v = A.venture, out = [], add = (g, cat, label, apply, extra = {}) => out.push(Object.assign({ g, cat, label, apply }, extra));
  if (!v || (v.status !== 'private_startup' && v.status !== 'public_listed')) return out;
  const m = vm(v), priv = v.status === 'private_startup';
  // Inbox: jede Option jeder offenen Entscheidung
  for (const it of v.inbox || []) {
    if (it.k === 'release') {
      // Release-Fenster: alle Verteilungen der Fokus-Punkte und Reaktionen exakt vorab auswerten (launchResolve ist deterministisch)
      const P = RELEASE.points, R = Object.keys(REACTIONS), sets = [[]].concat(R.map(r => [r]), R.flatMap((a, i) => R.slice(i + 1).map(b => [a, b]))).filter(x => x.length <= RELEASE.maxReact), pre = [];
      for (let q = 0; q <= P; q++) for (let s = 0; s <= P - q; s++) { const a = { q, s, h: P - q - s }; for (const r of sets) { const res = launchResolve(v.model, a, r, releaseSeed(v, it.id), !!(it.data && it.data.major), srvBonus(v)); pre.push({ a, r, val: res.cust * 2 + res.pmf * 3 + res.quality * 2 + Math.max(0, res.hit) - res.cost * 0.5 }); } }
      pre.sort((x, y) => y.val - x.val);
      for (const c of pre.slice(0, 4)) add('rel', 'Release', `${it.title}: Qualität ${c.a.q} · Skalierung ${c.a.s} · Hype ${c.a.h}${c.r.length ? ' · Reaktionen: ' + c.r.map(k => REACTIONS[k].name).join(', ') : ''}`, X => vLaunch(X, { id: it.id, a: c.a, r: c.r }), { must: true });
      continue;
    }
    if (!it.opts) continue;
    for (const op of it.opts) {
      if (op.k === 'neg') continue;
      add('in' + it.id, 'Entscheidung', `${it.title}: ${op.label}`, X => decide(X, it.id, op.k), { must: true, def: it.def !== undefined && it.opts[it.def] && it.opts[it.def].k === op.k });
    }
    // Verhandlungen (Term Sheet, Großdeal): Zugfolgen vorab im Sandkasten durchspielen, die zwei besten voll bewerten
    if (it.opts.some(op => op.k === 'neg') && (it.k === 'vc' || it.k === 'deal')) {
      const mv = ['demo', 'milestone', 'push'], seqs = [[]]; for (const a of mv) { seqs.push([a]); for (const b of mv) { seqs.push([a, b]); for (const c of mv) seqs.push([a, b, c]); } }
      const pre = sandbox(() => seqs.map(sq => { const X = clone(A); if (decide(X, it.id, 'neg', { moves: sq })) return null; const w = X.venture; return { sq, val: valuation(w) * founderPct(w) + w.cash * 0 + w.customers * 0 }; }).filter(Boolean));
      pre.sort((x, y) => y.val - x.val);
      for (const c of pre.slice(0, 2)) add('in' + it.id, 'Verhandlung', `${it.title}: verhandeln (${c.sq.length ? c.sq.join(' → ') + ' → ' : ''}abschließen)`, X => decide(X, it.id, 'neg', { moves: c.sq }), { must: true });
    }
  }
  // Tagesaufgaben und Extra-Schichten
  if ((v.todo || []).length) {
    const all = X => { for (const t of [...(X.venture.todo || [])]) vTask(X, { i: t.i }); return null; };
    add('tasks', 'Aufgaben', `Alle ${v.todo.length} Tagesaufgaben erledigen`, all);
    for (const T of TASKS[taskPhase(v)].filter(t => !t.fx.moral)) for (const n of [1, 2, 3]) add('tasks', 'Aufgaben', `Alle Tagesaufgaben + ${n} Extra-Schicht${n > 1 ? 'en' : ''} „${T.name}“`, X => { all(X); for (let i = 0; i < n; i++) { const e = vTask(X, { extra: true, k: T.k }); if (e) return e; } return null; });
  }
  // Fokus-Züge
  // Fokusbaum: verfügbare Projekte (Voraussetzungen erfüllt, Gabel frei), nur bei freiem Slot – die 12 mit der größten Wachstumswirkung
  if (projRunning(v) < projSlots(v)) {
    const av = []; for (const L of treeOf(v).lanes) for (const N of L.nodes) if (!nodeStart(v, N)) av.push(N); // neue Projekte, Ausbaustufen und Meisterprojekte
    const sc = new Map(av.map(N => [N, nodeScore(v, N)])); av.sort((a, b) => sc.get(b) - sc.get(a));
    const LN = Object.fromEntries(treeOf(v).lanes.map(L => [L.k, L.name]));
    for (const N of av.slice(0, 12)) for (const md of ['clean', 'mvp']) add('node' + N.id, 'Fokusbaum', `${LN[N.ln]}: ${N.name}${nodeRank(v, N) ? (N.rep ? ` – Meisterstufe ${nodeRank(v, N) + 1}` : ` – Ausbaustufe ${ROMAN[nodeRank(v, N) + 1]}`) : ''} (${md === 'mvp' ? 'MVP' : 'saubere Architektur'}${N.ship ? '' : ', wirkt sofort'})`, X => vFocus(X, { op: 'node', ln: N.ln, n: N.k, m: md }));
  }
  // Launch-Backlog: jetzt launchen (einzeln bzw. alles gebündelt) gegen weiter halten (= kein Kandidat)
  const bl = v.bl || [];
  if (bl.length && !(v.inbox || []).some(i => i.k === 'release')) {
    const shipNow = keys => X => { const e = vShip(X, { keys }); if (e) return e; const it = X.venture.inbox.find(i => i.k === 'release'); return it ? vLaunch(X, { id: it.id, a: { q: 2, s: 2, h: 2 }, r: [] }) : null; };
    if (bl.length > 1) add('ship', 'Launch', `Großes Update jetzt launchen (${bl.length} Features gebündelt)`, shipNow(bl.map(b => `${b.ln}:${b.k}`)));
    for (const b of bl) { const N = nodeDef(v, b.ln, b.k); add('ship', 'Launch', `Feature jetzt einzeln launchen: ${N ? N.name : b.k}`, shipNow([`${b.ln}:${b.k}`])); }
  }
  for (const c of v.clk || []) if (c.k !== 'int') add('push' + c.i, 'Fokus', `Laufende Maßnahme beschleunigen (${c.k === 'node' ? 'Fokusbaum-Projekt' : c.k === 'cap' ? 'Kapazitätsausbau' : c.k === 'atk' ? 'Angriff' : c.k === 'reg' ? 'Expansion' : c.k})`, X => vFocus(X, { op: 'push', i: c.i }));
  add('refactor', 'Fokus', 'Refactoring (technische Schuld senken)', X => vFocus(X, { op: 'refactor' }));
  add('ab', 'Fokus', 'A/B-Test (Kundengewinnung günstiger)', X => vFocus(X, { op: 'ab' }));
  add('audit', 'Fokus', 'Kosten-Audit', X => vFocus(X, { op: 'audit' }));
  for (const r of v.rivals || []) { const x = M.inst[r]; for (const sub in CAMPAIGNS) add('attack', 'Angriff', `${CAMPAIGNS[sub].name} gegen ${x ? x.name : r}`, X => vFocus(X, { op: 'attack', sub, rival: r })); }
  if (v.okr && (v.okr.p === null || v.okr.p === undefined)) (v.okr.c || []).forEach((c, i) => add('okr', 'Wochenziel', `Wochenziel ${i + 1} wählen`, X => vOkr(X, { i }), { okr: c }));
  for (const L of v.pipe || []) for (const op in LEAD_OPS) add('lead' + L.i, 'Vertrieb', `Lead ${L.n}: ${LEAD_OPS[op].name}`, X => vLead(X, { i: L.i, op }));
  for (const k in LEAKS) add('leak', 'Gerüchteküche', `Gerücht streuen: ${LEAKS[k].name || k}`, X => vLeak(X, { k }));
  // Einstellungen, Hyperscaling, Kapazität, Betrieb
  if (o.pol) { const p = o.pol; add('set', 'Einstellungen', `Regler: Vertrieb ${pc(p.sR)}, F&E ${pc(p.rR)}, Preis ${pc(p.pl)}, Effizienz ${pc(p.eff)} (optimale Strategie)`, X => { const e = vSlider(X, { sR: p.sR, rR: p.rR, pl: p.pl, eff: p.eff }); if (e) return e; if (p.hyper && priv && m.hyper) { const on = p.hyper === 'auto' && hyperReady(X.venture); if (on !== !!(X.venture.hyper && X.venture.hyper.on)) return setHyper(X, on); } return null; }); }
  if (m.hyper && priv) add('hyper', 'Einstellungen', v.hyper && v.hyper.on ? 'Hyperscaling ausschalten' : 'Hyperscaling zünden', X => setHyper(X, !(v.hyper && v.hyper.on)));
  if (m.cap && v.cap && !v.cap.building) add('cap', 'Kapazität', `Kapazität ausbauen (Auslastung ${pc(Math.min(1, v.customers / Math.max(1, capacity(v))))})`, X => buildCapacity(X));
  if (m.hyper && v.ops) add('srv', 'Betrieb', v.ops.srv === 'res' ? 'Server: zurück zu On-Demand' : 'Server reservieren (bessere Marge)', X => vSrv(X, { m: v.ops.srv === 'res' ? 'od' : 'res' }));
  if (v.ops && v.ops.inv !== undefined) { add('order', 'Betrieb', `Autobestellung ${v.ops.auto ? 'aus' : 'an'}`, X => vOrder(X, { auto: !v.ops.auto })); for (const q of [20, 60, 150]) add('order', 'Betrieb', `${q} Einheiten Bauteile bestellen`, X => vOrder(X, { q })); }
  if (v.model === 'biotech') { add('site', 'Betrieb', 'Studienzentrum eröffnen', X => vSite(X, { d: 1 })); add('site', 'Betrieb', 'Studienzentrum schließen', X => vSite(X, { d: -1 })); }
  if (v.mix) for (const [nm, mx] of [['Bezahlt', { paid: 0.6, viral: 0.2, infl: 0.1, store: 0.1 }], ['Viral', { paid: 0.2, viral: 0.5, infl: 0.15, store: 0.15 }], ['Influencer', { paid: 0.2, viral: 0.2, infl: 0.45, store: 0.15 }], ['Ausgewogen', { paid: 0.25, viral: 0.25, infl: 0.25, store: 0.25 }]]) add('mix', 'Marketing', `Kanal-Mix „${nm}“`, X => vMix(X, mx));
  for (const r in REGIONS) add('reg', 'Expansion', `Expansion nach ${REGIONS[r].name}`, X => vExpand(X, { r }));
  add('break', 'Expansion', 'Kategorie-Durchbruch starten', X => vBreak(X));
  if (priv) add('office', 'Betrieb', 'Büro vergrößern', X => vOffice(X));
  if (priv && v.stage >= 3) for (const [band, nm] of [['cons', 'konservativ'], ['fair', 'marktgerecht'], ['aggr', 'aggressiv']]) add('ipo', 'Börsengang', `Börsengang heute (Preisspanne ${nm}, 25 % Streubesitz)`, X => vIpo(X, { band, float: 0.25, lock: 60 }));
  for (const role in EXECS) if (!(v.execs || {})[role]) for (const a of EXECS[role].a) for (const esop of [false, true]) add('hire' + role, 'Personal', `${EXECS[role].name} einstellen (${a.name || a.k}${esop ? ', mit ESOP' : ', Gehalt'})`, X => hire(X, { role, k: a.k, esop }));
  if (priv && v.secWin) for (const p of [0.3, 0.6, 1]) add('sec', 'Privat', `Secondary: ${pc(p)} des möglichen Anteils verkaufen`, X => vSecondary(X, { p }));
  if (priv && A.cash > 1000) for (const f of [0.1, 0.3]) add('fund', 'Privat', `${pc(f)} des Privatvermögens ins Startup einlegen`, X => fund(X, Math.floor(A.cash * f)));
  if (!priv) for (const f of [0.05, 0.15]) { add('buyback', 'Börse', `Aktienrückkauf (${pc(f)} der Kasse)`, X => buyback(X, Math.floor(v.cash * f))); add('div', 'Börse', `Dividende (${pc(f)} der Kasse)`, X => dividend(X, Math.floor(v.cash * f))); }
  return out;
}

/* ---------- Ablauf in Häppchen: Strategie (optional), Basis, Kandidaten, kombinierter Plan ---------- */
export function advisorJob(A, o = {}) {
  const v = A.venture, listed = v && v.status === 'public_listed', H = o.H || (listed ? 2 : Math.max(2, Math.min(8, o.periods || 6))), R = o.runs || 20, seed = o.seed || 4242, vc = o.vc !== false;
  // Fortsetzung nach heute: der Spieler spielt gut weiter (Wachstumspfad: Expansion, Durchbrüche, Börsengang; Kapazität bei Bedarf)
  const cont = o.cont || { path: 'auto', cap: v && vm(v).cap ? 'auto' : undefined };
  let cands = null, base = null, i = 0, plan = null, done = false; const res = [];
  const steps = () => (cands ? cands.length : 60) + 2;
  function evalOne(apply) { return sandbox(() => { const X = clone(A), f0 = X.venture.focus || 0; const err = apply ? apply(X) : null; if (err) return { err }; const f = Math.max(0, f0 - (X.venture.focus || 0)); return Object.assign(score(A, X, H, R, seed, vc, cont), { f }); }); }
  return {
    get done() { return done; }, get progress() { return done ? 1 : (res.length + (base ? 1 : 0)) / steps(); },
    step(n = 1) {
      for (let k = 0; k < n && !done; k++) {
        if (!cands) { cands = candidates(A, o); continue; }
        if (!base) { base = evalOne(null); continue; }
        if (i < cands.length) { const c = cands[i++], r = evalOne(c.apply); if (!r.err) res.push(Object.assign({}, c, r, { gain: r.total - base.total })); continue; }
        if (!plan) { plan = buildPlan(A, v, res, base, evalOne); done = true; }
      }
    },
    result() { return { H, R, base, plan, cands: res, focus: v.focus || 0 }; }
  };
}
// Bester Kandidat je Gruppe; Pflicht-Entscheidungen immer; Fokus-Züge per Rucksack auf den verfügbaren Fokus; danach als Ganzes bewerten
function buildPlan(A, v, res, base, evalOne) {
  const groups = {}; for (const c of res) (groups[c.g] = groups[c.g] || []).push(c);
  // Gleichstand (Unterschied < 0,2 % des Basiswerts): Standard-Option bevorzugen – die Simulation sieht dann keinen messbaren Vorteil
  const tol = Math.max(1, Math.abs(base.total) * 0.002);
  const best = Object.values(groups).map(L => { L.sort((a, b) => b.gain - a.gain); const top = L[0], tie = L.filter(c => top.gain - c.gain <= tol), pickD = tie.find(c => c.def) || top; const rest = L.filter(c => c !== pickD);
    return { best: pickD, alts: rest.slice(0, 4), must: pickD.must, tie: tie.length > 1, spread: L.length > 1 ? top.gain - L[L.length - 1].gain : 0 }; });
  const free = best.filter(b => !b.must && b.best.f === 0 && b.best.gain > 0), must = best.filter(b => b.must), foc = best.filter(b => !b.must && b.best.f > 0 && b.best.gain > 0);
  // Rucksack über Fokus (klein: höchstens 7 Punkte)
  // Verfügbarer Fokus: nach Pflicht-Entscheidungen und fokusfreien Schritten (Aufgaben bringen ggf. +1 Fokus, Verhandlungen kosten welchen)
  const pre = must.concat(free); const cap = Math.max(0, Math.min(7, Math.floor(sandbox(() => { const X = clone(A); for (const c of pre) c.best.apply(X); return X.venture.focus || 0; })))); let dp = [{ g: 0, s: [] }]; for (let c = 1; c <= cap; c++) dp.push({ g: 0, s: [] });
  for (const it of foc) { const f = it.best.f; for (let c = cap; c >= f; c--) if (dp[c - f].g + it.best.gain > dp[c].g) dp[c] = { g: dp[c - f].g + it.best.gain, s: dp[c - f].s.concat(it) }; }
  const pick = dp.reduce((a, b) => b.g > a.g ? b : a, dp[0]).s;
  const order = ['tasks', 'in', 'rel', 'set', 'hyper', 'cap'];
  const chosen = must.concat(free, pick).sort((a, b) => { const r = x => { const i = order.findIndex(p => x.best.g.startsWith(p)); return i < 0 ? 99 : i; }; return r(a) - r(b); });
  // Als Ganzes ausführen; was in dieser Reihenfolge nicht geht (z. B. Fokus aufgebraucht), fällt heraus
  const bad = new Set(); sandbox(() => { const X = clone(A); for (const c of chosen) if (c.best.apply(X)) bad.add(c); });
  const ok = chosen.filter(c => !bad.has(c)), all = evalOne(X => { for (const c of ok) c.best.apply(X); return null; });
  return { steps: ok, dropped: [...bad].map(c => c.best.label), total: all, gain: all.total - base.total, skipped: best.filter(b => !chosen.includes(b)).sort((a, b) => b.best.gain - a.best.gain).slice(0, 6) };
}
