// NOVEX Pulse 2.0 – FinTwit-Ökosystem: strukturierte Posts, Votes, Replies, Quotes, Bearbeiten, Folgen, Fame-Stufen.
// Normalisierter Zustand in M.pulse (postsById / postIds / repliesByPostId / accountsById). Im Preis-Tick läuft nur das
// Abklingen der Kursimpulse; Follower, Votes, NPC-Antworten und Viralität entstehen ausschließlich bei Ereignissen und im Tages-Hook.
import { M, hook, ENV, I, addNews, setWhy, book, totals, derivValue, clamp, pick, fmt, fmtE, r2, MIN, DAY, weekStart, byCls } from './engine.js';
import { exposure } from './venture-play.js';

/**
 * @typedef {{ n:number, t:number, a:string, nm:string, h:string, b:string, id:string|null, s:-1|0|1, tx:string, ver:{v:number,p:number}|null,
 *   it:-1|0|1, cw:number, cr:number, re:number|null, q:number|null, p0:number|null, imp:number, nl:number, nd:number, pl:number, pd:number,
 *   vt:Record<string,1|-1>, ed?:string, del?:1, rat?:1, vir?:number, u:number }} PulsePost
 * @typedef {{ id:string, h:string, nm:string, b:string, real?:1, fol:number, f:Record<string,1>, cr:number, hit:number, tot:number, top?:string, su?:string, st?:string, u:number }} PulseAccount
 * @typedef {{ cred:number, fol:number, fd:number, f0:number, last:number, lr:number, dn:[number,number], calls:object[], sec:number, ban:number,
 *   hit:number, tot:number, fw:Record<string,1>, vir:number, ib:object[], ibr:number, aff:Record<string,number>, rv:Record<string,number>, eng:number, wk:number }} PulseProfile
 */
export const HORIZONS = [1, 3, 5, 10, 20]; // Handelszeitraum eines Calls in Tagen (Standard 5)
export const PULSE = { max: 80, replies: 10, len: 240, gap: 5 * MIN, rgap: 30e3, perDay: 20, cap: 0.15, k: 1 / 20, dumpDays: 3, evalDays: 5, intentDays: 3, grace: DAY, ib: 20 };
export const FAME = [
  { name: 'Retail-Rookie', min: 0, desc: 'Kaum Reichweite – der Markt hört kaum hin.' },
  { name: 'Rising FinFluencer', min: 1000, desc: 'Erste Community: kleine Werte reagieren leicht auf verifizierte Calls.' },
  { name: 'Market Voice', min: 1e4, desc: 'Verifiziertes Badge, Medien zitieren deine Calls, spürbarer Impuls auf Mid-Caps. Creator-Einkommen.' },
  { name: 'Alpha-Caller', min: 1e5, desc: 'FOMO-Wellen und sofortige Threads, Rivalen-CEOs reagieren nervös – aber auch Hater und Short-Seller.' },
  { name: 'FinTwit-Ikone', min: 1e6, desc: 'Markt-Legende: Verifizierte Positionen und Ankündigungen bewegen den Markt deutlich.' }
];
export const fameTier = fol => FAME.reduce((t, f, i) => fol >= f.min ? i : t, 0);
export function fameProgress(fol) { const t = fameTier(fol), a = FAME[t].min, b = FAME[t + 1] ? FAME[t + 1].min : null; return b ? clamp((Math.log10(fol + 1) - Math.log10(a + 1)) / (Math.log10(b + 1) - Math.log10(a + 1)), 0, 1) : 1; }
export const BADGE = { bank: 'Bank-Research', player: 'Spieler', trader: 'Trader', whale: 'Fonds', retail: 'Retail', media: 'Medien', ceo: 'CEO / Analyst', hater: 'Parodie', short: 'Short-Seller', cyber: 'Cyber-Alert' };
export const NPCS = {
  nord: { nm: 'Nordlicht Capital', h: 'nordlicht_cap', b: 'whale', fol: 210000 }, helv: { nm: 'Helvetia Global Fund', h: 'helvetia_gf', b: 'whale', fol: 340000 },
  kev: { nm: 'Kevin | Diamond Hands', h: 'tothemoon_kev', b: 'retail', fol: 2400 }, lisa: { nm: 'Lisa Lombard', h: 'lisa_tradet', b: 'retail', fol: 5100 }, didi: { nm: 'Dividenden-Didi', h: 'divididi', b: 'retail', fol: 1800 },
  tick: { nm: 'Börsenticker Breaking', h: 'ticker_breaking', b: 'media', fol: 900000 }, blick: { nm: 'FinanzBlick', h: 'finanzblick', b: 'media', fol: 450000 },
  petra: { nm: 'Dr. Petra Brandt · Research', h: 'petra_research', b: 'ceo', fol: 64000 },
  hate: { nm: 'Not Financial Advice 🤡', h: 'nfa_parodie', b: 'hater', fol: 12000 }, shorty: { nm: 'Grizzly Research', h: 'grizzly_short', b: 'short', fol: 150000 },
  cyalert: { nm: 'CyberWatch Alert', h: 'cyberwatch_ops', b: 'cyber', fol: 185000 }
};
// Persistente Sim-Trader (Rivalen und Top-Trader, denen man folgen kann)
export const TRADERS = {
  alpha: { nm: 'AlphaTrader', h: 'alphatrader', st: 'momentum', fol: 42000 }, vwl: { nm: 'VWL_Whale', h: 'vwl_whale', st: 'value', fol: 380000 },
  moon: { nm: 'MoonMaxi', h: 'moonmaxi', st: 'bull', fol: 8500 }, berta: { nm: 'Bärenmarkt Berta', h: 'baerin_berta', st: 'bear', fol: 23000 },
  quant: { nm: 'Quant Quentin', h: 'quantq', st: 'momentum', fol: 61000 }, dora: { nm: 'Dividenden-Dora', h: 'dividora', st: 'value', fol: 15000 },
  finn: { nm: 'Founder Finn', h: 'founderfinn', st: 'bull', fol: 120000, su: 'Finn Robotics' }, ice: { nm: 'Eiskalt Investments', h: 'eiskalt_inv', st: 'value', fol: 1300000 }
};
const TPL = {
  hypeBull: ['{T} – wenn {P} kauft, bin ich dabei. 🚀', 'Hab {T} gerade nachgekauft. Danke für den Call, {P}!', '{T} Breakout incoming? {P} ist sich sicher.', 'Ok {P}, ich vertrau dir. {T} ist im Depot.'],
  hypeBear: ['{T} shorten, weil {P} es sagt? Mutig.', 'Puh, {P} gegen {T} – ich steige lieber aus.', 'Wenn {P} recht hat, wird es bei {T} hässlich.'],
  doubt: ['Wieder so ein Call von {P}… letzte Woche lag er auch daneben.', 'Erst mal sehen, ob {P} wirklich drin ist.', 'Keine Position verifiziert, keine Meinung. Next.'],
  whale: ['Wir beobachten die Positionierung von {P} in {T} genau. Bewertung bleibt ambitioniert.', 'Großer Spieler, große Wette: {P} bewegt {T}. Wir bleiben diszipliniert.', 'Liquidität in {T} zieht an – institutionelle Desks reagieren auf {P}.'],
  media: ['EILMELDUNG: {P} {D} – Kurs reagiert sofort', 'Markt hört zu: {P} äußert sich zu {N}, {T} mit erhöhtem Volumen', 'Viel beachteter Call: {P} zu {T}.'],
  ceo: ['Wir respektieren jede Meinung, aber {P} unterschätzt {N}. Unsere Pipeline spricht für sich.', 'Die Zahlen von {N} sind solide. Shortseller kommen und gehen.', 'Analystensicht: Die Bear-These von {P} zu {T} ignoriert die Margenentwicklung.'],
  dump: ['Moment mal: {P} hat {T} gestern noch gepusht und jetzt verkauft? Klassischer Pump & Dump. 🚩', 'Screenshot gesichert. {P} verkauft in die eigene Rally. Die Aufsicht schaut hoffentlich hin.', 'Gerade die Bags von {P} gekauft. Danke für nichts. 🤡'],
  hater: ['Sir, this is a Wendy’s. 🍔', '{P} postet wieder Signale. Ich mache das Gegenteil.', 'Erinnert sich noch jemand an den letzten Call von {P}? Genau.', 'Parodie: „Ich kaufe {T}, weil ich {T} gekauft habe.“ – {P}'],
  short: ['Wir sind short {T}. Der Hype um den Call von {P} ist eingepreist – und mehr als das.', 'Neuer Report: Warum wir gegen {P} und {T} wetten.'],
  rival: ['@{P} schon wieder gegen mich? Lass uns in fünf Tagen nochmal reden.', 'Interessant, @{P}. Ich sehe {T} komplett anders.', 'Danke für den Dislike, @{P}. Mein Depot sagt was anderes.'],
  thanks: ['Danke @{P}! 🙌', 'Starker Punkt, @{P}.', 'Genau das meinte ich, @{P}.'],
  bigUp: ['{T} +{X} heute! Wer hat das kommen sehen? 🔥', '{T} geht ab – Gewinne laufen lassen oder mitnehmen?', 'Was für ein Tag für {T}-Aktionäre.'],
  bigDn: ['{T} −{X}… Nachkaufen oder Messer fangen?', 'Autsch, {T}. Stop-Loss hat mich gerettet.', '{T} im freien Fall. Wer hält noch?'],
  newsUp: ['{N}: deutlicher Kurssprung, {T} +{X}.', 'Marktbewegung: {T} legt {X} zu.'], newsDn: ['{N}: deutlicher Kursrutsch, {T} −{X}.', 'Marktbewegung: {T} verliert {X}.'],
  macro: ['Makro schlägt Mikro: Wir passen die Gewichtungen an.', 'Diese Nachricht ändert unser Bild für die nächsten Wochen. Risiko runter, Qualität rauf.', 'Zinsen, Zölle, Politik – genau jetzt trennt sich Spreu von Weizen.'],
  mile: ['{N} ({T}) macht Schlagzeilen – Gründer {P} liefert.', 'Neuer Player an der Börse: {N}. Wir schauen genau hin.'],
  trBull: ['{T} ist mein Top-Pick für die nächsten Tage. Long.', 'Ich lade {T} nach. Chartbild sauber, Story intakt.', 'Unterschätzt: {T}. Ich bin drin.'],
  trBear: ['{T} ist zu teuer. Ich bin raus und short.', 'Bei {T} sehe ich nur noch Luft. Vorsicht.', 'Gewinne mitnehmen bei {T} – das wird eng.'],
  trWin: ['Call auf {T} aufgegangen: {X}. Wer war dabei?', 'Wieder richtig gelegen bei {T} ({X}).'], trLoss: ['{T} lief gegen mich ({X}). Abgehakt, nächster Trade.']
};
let busy = false;
const fill = (s, c) => s.replace(/\{(\w)\}/g, (_, k) => c[k] ?? '');
const minutes = (a, b) => (a + Math.random() * (b - a)) * MIN;
const smooth = u => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };

/* ---------- Zustand, Migration, Synchronisation ---------- */
function state() {
  if (!M.pi) M.pi = {};
  let P = M.pulse;
  if (!P || !P.byId) { // erste Version (unveränderliche Liste) → normalisiertes Schema
    const old = P && P.posts || [], N = { seq: (P && P.seq) || 1, useq: 1, byId: {}, ids: [], rp: {}, acc: {}, gone: [], cd: (P && P.cd) || {} };
    for (const p of old) { const q = Object.assign({ q: null, p0: null, nl: p.lk || 0, nd: 0, pl: 0, pd: 0, vt: {}, u: 1 }, p); delete q.lk; N.byId[q.n] = q; if (q.re === null || q.re === undefined) { q.re = null; N.ids.push(q.n); } }
    for (const p of old) if (p.re !== null && p.re !== undefined && N.byId[p.re]) (N.rp[p.re] = N.rp[p.re] || []).push(p.n); else if (p.re !== null && p.re !== undefined) delete N.byId[p.n];
    M.pulse = P = N;
  }
  if (!P.acc.nord) {
    for (const k in NPCS) { const n = NPCS[k]; P.acc[k] = { id: k, h: n.h, nm: n.nm, b: n.b, fol: n.fol, f: {}, cr: 60, hit: 0, tot: 0, u: 1 }; }
    const st = byCls('stock'); for (const k in TRADERS) { const t = TRADERS[k]; P.acc['tr:' + k] = { id: 'tr:' + k, h: t.h, nm: t.nm, b: 'trader', st: t.st, fol: t.fol, f: {}, cr: 55 + Math.round(Math.random() * 15), hit: 6 + Math.round(Math.random() * 6), tot: 12, top: st.length ? pick(st).id : null, su: t.su, calls: [], u: 1 }; }
  }
  if (!P.acc.cyalert) { const n = NPCS.cyalert; P.acc.cyalert = { id: 'cyalert', h: n.h, nm: n.nm, b: n.b, fol: n.fol, f: {}, cr: 72, hit: 0, tot: 0, u: 1 }; }
  return P;
}
const bump = o => { const P = state(); o.u = ++P.useq; return o; };
export const P0 = () => state();
// Client: Delta aus dem Server-Takt einmischen (Posts, Accounts, gelöschte Posts)
export function pulseMerge(d) {
  const P = state();
  for (const a of d.a || []) P.acc[a.id] = a;
  for (const p of d.p || []) {
    P.byId[p.n] = p;
    if (p.re === null) { if (!P.ids.includes(p.n)) { P.ids.push(p.n); P.ids.sort((a, b) => a - b); } }
    else { const l = P.rp[p.re] || (P.rp[p.re] = []); if (!l.includes(p.n)) { l.push(p.n); l.sort((a, b) => a - b); } }
    P.useq = Math.max(P.useq, p.u); P.seq = Math.max(P.seq, p.n + 1);
  }
  for (const n of d.g || []) drop(n);
  while (P.ids.length > PULSE.max) drop(P.ids[0]);
}
function drop(n) {
  const P = state(), p = P.byId[n]; if (!p) return; delete P.byId[n];
  if (p.re === null) { const i = P.ids.indexOf(n); if (i >= 0) P.ids.splice(i, 1); for (const r of P.rp[n] || []) delete P.byId[r]; delete P.rp[n]; }
  else { const l = P.rp[p.re]; if (l) { const i = l.indexOf(n); if (i >= 0) l.splice(i, 1); } }
  P.gone.push([n, ++P.useq]); if (P.gone.length > 60) P.gone.shift();
}
// Server: was sich seit Update-Stand lu geändert hat (nur wenn sich überhaupt etwas geändert hat)
export function pulseDelta(lu) {
  const P = M.pulse; if (!P || !P.byId || P.useq <= lu) return null;
  const p = [], a = []; for (const k in P.byId) if (P.byId[k].u > lu) p.push(P.byId[k]); for (const k in P.acc) if (P.acc[k].u > lu) a.push(P.acc[k]);
  return { p, a, g: P.gone.filter(g => g[1] > lu).map(g => g[0]), u: P.useq };
}
function newPost(o) {
  const P = state(), p = bump(Object.assign({ n: P.seq++, t: M.t, id: null, s: 0, ver: null, it: 0, cw: 0, cr: 0, re: null, q: null, p0: null, imp: 0, nl: 0, nd: 0, pl: 0, pd: 0, vt: {} }, o));
  P.byId[p.n] = p;
  if (p.re === null) { P.ids.push(p.n); while (P.ids.length > PULSE.max) drop(P.ids[0]); }
  else { const l = P.rp[p.re] || (P.rp[p.re] = []); l.push(p.n); if (l.length > PULSE.replies) drop(l[0]); }
  return p;
}
function npcPost(key, tx, o = {}) { const P = state(), a = P.acc[key]; return newPost(Object.assign({ t: M.t + (o.dt || 0), a: key, nm: a.nm, h: a.h, b: a.b, tx, nl: Math.round(5 + Math.random() * (o.lk || 60)), nd: Math.round(Math.random() * 6) }, o, { dt: undefined, lk: undefined })); }
function ceoPost(x, tx, o = {}) {
  const P = state(), k = 'ceo:' + x.id; if (!P.acc[k]) P.acc[k] = bump({ id: k, h: x.id.toLowerCase() + '_ir', nm: `CEO · ${x.name}`, b: 'ceo', fol: 20000 + Math.round(Math.random() * 80000), f: {}, cr: 60, hit: 0, tot: 0 });
  return npcPost(k, tx, Object.assign({ id: x.id, s: 1, lk: 200 }, o));
}
const cool = (k, ms) => { const P = state(); if ((P.cd[k] || 0) > M.t) return false; P.cd[k] = M.t + ms; return true; };
export const likesOf = p => (p.nl || 0) + (p.pl || 0), dislikesOf = p => (p.nd || 0) + (p.pd || 0);
const lk = likesOf, dk = dislikesOf;

/* ---------- Spielerprofil ---------- */
/** @returns {PulseProfile} */
export function pu(A) {
  const P = A.pu || (A.pu = { cred: 60, fol: 0, last: 0, dn: [0, 0], calls: [], sec: 0, ban: 0 });
  if (P.fw === undefined) Object.assign(P, { fd: 0, f0: P.fol || 0, hit: 0, tot: 0, fw: {}, vir: 0, ib: [], ibr: 0, aff: {}, rv: {}, eng: 0, wk: 0, lr: 0 });
  return P;
}
export const netWorth = A => Math.max(0, totals(A).total);
// Marktmacht = Kapital × Reichweite: ohne Follower wirkt Kapital gedämpft, ohne Kapital trägt allein die Reichweite (bis 0,25)
export function cloutOf(A, nw) {
  const w = nw ?? netWorth(A), cap = smooth((Math.log10(Math.max(1, w)) - 5) / 2), reach = clamp(Math.log10(1 + ((A.pu && A.pu.fol) || 0)) / 6, 0, 1);
  return clamp(cap * (0.4 + 0.6 * reach) + 0.25 * reach, 0, 1);
}
export const cloutTier = c => c >= 0.75 ? 'Star-Investor' : c >= 0.45 ? 'Whale' : c >= 0.12 ? 'Bekannter Trader' : 'Retail';
// Glaubwürdigkeit ändern – immer mit Grund im Verlauf (P.cl, neueste zuerst) und optional als Hinweis
function credAdj(A, d, why, note = true) {
  const P = pu(A), c0 = P.cred; P.cred = clamp(P.cred + d, 0, 100); const real = Math.round((P.cred - c0) * 10) / 10; if (!real) return;
  (P.cl = Array.isArray(P.cl) ? P.cl : []).unshift({ t: M.t, d: real, w: String(why).slice(0, 120) }); if (P.cl.length > 20) P.cl.length = 20;
  if (note) ENV.note(A, `Pulse: Glaubwürdigkeit ${real > 0 ? '+' : '−'}${fmt(Math.abs(real), 0)} – ${why}`, real > 0 ? 'up' : 'dn', 'info');
}
const hzOf = c => HORIZONS.includes(c.h) ? c.h : PULSE.evalDays;
// Schwellen wachsen mit dem Zeitraum (√t): 1 Tag ±0,9 / −0,4 %, 5 Tage +2 / −1 %, 20 Tage +4 / −2 %
export const callBar = h => { const k = Math.sqrt((HORIZONS.includes(h) ? h : PULSE.evalDays) / PULSE.evalDays); return { hit: 0.02 * k, miss: -0.01 * k }; };
// Pump-&-Dump-Fenster: höchstens 3 Tage, bei kurzen Calls die erste Hälfte des Zeitraums
const dumpWin = c => Math.min(PULSE.dumpDays, hzOf(c) / 2) * DAY;
// Call werten – am Ende des Zeitraums oder beim Ausstieg (Gewinnmitnahme bzw. Glattstellen) zum Ausführungskurs
function evalCall(A, c, x, px, exit) {
  const P = pu(A), S = state(), h = hzOf(c), bar = callBar(h); c.ev = 1; c.ex2 = exit ? 1 : 0; P.tot++;
  const r = c.s * (px / c.p0 - 1), held = exit || Math.sign(exposure(A, c.id, derivValue)) === c.s, vir = P.vir > M.t ? 3 : 1, c0 = cloutOf(A); c.r = Math.round(r * 1e4) / 1e4;
  const how = exit ? `beim Ausstieg ${r >= 0 ? '+' : '−'}${fmt(Math.abs(r) * 100, 1)} %` : `nach ${h} ${h > 1 ? 'Tagen' : 'Tag'} ${r >= 0 ? '+' : '−'}${fmt(Math.abs(r) * 100, 1)} %`;
  if (r > bar.hit) { P.hit++; c.res = 1; credAdj(A, 4 + (held && !c.dump ? 2 : 0), `Call zu ${x.name} lag richtig (${how})${held && !c.dump ? ', Position gehalten' : ''}`); addFol(A, Math.round((100 + 0.07 * P.fol) * (1 + c0) * vir)); }
  else if (r < bar.miss) { c.res = -1; credAdj(A, -6, `Call zu ${x.name} lag daneben (${how})`); addFol(A, -Math.round(P.fol * 0.1), 'Fehl-Call'); }
  else { c.res = 0; ENV.note(A, `Pulse: Call zu ${x.name} neutral gewertet (${how}; Treffer ab +${fmt(bar.hit * 100, 1)} %).`, '', 'info'); }
  // Prognose-Liga „Analyst der Woche“: Summe der Richtungsrenditen gewerteter Calls dieser Woche (je Call auf ±15 % begrenzt, Pump & Dump zählt nicht)
  if (!c.dump) { const wk = weekStart(M.t); if (!P.aw || P.aw.k !== wk) P.aw = { k: wk, n: 0, h: 0, s: 0 }; P.aw.n++; if (c.res === 1) P.aw.h++; P.aw.s = Math.round((P.aw.s + clamp(r, -0.15, 0.15)) * 1e4) / 1e4; }
  if (c.ver && Math.abs(r) >= 0.15 && P.vir <= M.t) { P.vir = M.t + 3 * DAY; const p = S.byId[c.n]; if (p) { p.vir = P.vir; bump(p); } ENV.note(A, `Pulse: Dein ${r > 0 ? 'Gewinner' : 'Verlust'}-Call zu ${x.name} geht viral – drei Tage lang dreifache Reichweite.`, 'tier', 'info'); }
}
// Absicht per Hebelprodukt/Derivat eingelöst? (neue Position auf den Basiswert in angekündigter Richtung seit dem Post)
const derivIntent = (A, c) => (A.derivs || []).some(p => p.und === c.id && p.t >= c.t && p.t - c.t <= PULSE.intentDays * DAY && (p.dir !== undefined ? Math.sign(p.dir) || 1 : p.cp === 'P' || p.cp === 'put' ? -1 : 1) === c.it);
// Nachvergütung (einmalig, beim Server-Start): alte Calls ohne Zeitraum nach den neuen Regeln nachrechnen, nur Gutschriften.
const dirOfHist = (h, x) => h.nm === x.name ? (h.side === 'Verkauf' ? -1 : 1) : h.side !== 'Kauf' ? 0 : /Short|Put/.test(h.nm) ? -1 : 1;
export function pulseComp(A) {
  const P = A.pu; if (!P || P.cv) return false; P.cv = 1; let tot = 0; const names = new Set(), hist = A.hist || [];
  for (const c of P.calls || []) {
    if (c.h || !c.p0) continue; const x = I(c.id); if (!x) continue;
    if (c.dump) {
      const sale = hist.find(h => h.id === c.id && h.nm === x.name && h.t >= c.t && h.t - c.t <= PULSE.dumpDays * DAY && dirOfHist(h, x) === -c.s);
      const te = sale ? (sale.t - c.t) / DAY : 0, r = sale ? c.s * (sale.px / c.p0 - 1) : 0, H = HORIZONS.find(d => d >= te) || 20;
      if (sale && te >= 0.5 && r > callBar(H).hit) {
        let old = 0; if (c.ev) { const k = [...(x.cD || [])].reverse().find(d => d[0] <= c.t + PULSE.evalDays * DAY), r5 = k ? c.s * (k[4] / c.p0 - 1) : r; old = r5 > 0.02 ? 4 : r5 < -0.01 ? -6 : 0; }
        tot += 25 + 6 - old; c.dump = 0; P.sec = Math.max(0, (P.sec || 0) - 35); names.add(x.name);
        if (!c.ev) { c.ev = 1; P.tot = (P.tot || 0) + 1; P.hit = (P.hit || 0) + 1; } else if (old !== 4) P.hit = (P.hit || 0) + 1; // als Ausstieg gewertet – keine zweite Wertung am Tag 5
        c.ex2 = 1; c.res = 1; c.r = Math.round(r * 1e4) / 1e4; c.h = H;
      }
    }
    if (c.it && c.ex && !c.ful && hist.some(h => h.id === c.id && h.t >= c.t && h.t - c.t <= PULSE.intentDays * DAY && dirOfHist(h, x) === c.it)) { tot += 11; c.ful = 1; names.add(x.name); }
  }
  if (tot > 0) credAdj(A, tot, `Nachträglich nach den neuen Call-Regeln (${[...names].slice(0, 3).join(', ')}): richtige Calls mit Ausstieg bzw. eingelöster Ankündigung`);
  return true;
}
export const ANALYST = { min: 3, share: 0.2, cred: 5 };
// Wertung der Prognose-Liga für die Woche wk (null, wenn zu wenige Calls)
export const analystOf = (A, wk) => { const a = A.pu && A.pu.aw; return a && a.k === wk && a.n >= ANALYST.min ? a : null; };
export function analystWin(A) { credAdj(A, ANALYST.cred, 'Analyst der Woche'); addFol(A, Math.round(200 + 0.05 * pu(A).fol), 'Analyst der Woche'); }
export const credLabel = c => c >= 75 ? ['hoch', 'up'] : c >= 45 ? ['solide', ''] : c >= 25 ? ['angeschlagen', 'amb'] : ['verbrannt', 'dn'];
export const secLabel = s => s >= 70 ? ['im Visier der Aufsicht', 'dn'] : s >= 35 ? ['erhöht', 'amb'] : ['unauffällig', 'up'];
export const winRate = o => o.tot ? o.hit / o.tot : null;
export function impactOf(A, x, b) {
  if (!x || x.cls !== 'stock' || !b.s) return { now: 0, drift: 0, amp: 0, vol: 1 };
  const P = pu(A), c = cloutOf(A), credF = 0.3 + P.cred / 100, cap = x.price * x.shares, sizeF = clamp(Math.pow(5e9 / Math.max(1e6, cap), 0.3), 0.2, 2);
  const nw = Math.max(1, netWorth(A)), e = Math.abs(exposure(A, x.id, derivValue)), sig = (b.ver ? 1 + Math.min(1, 2 * e / nw) : 0.7) * (b.it ? 1.2 : 1) * (P.vir > M.t ? 1.3 : 1);
  const amp = b.s * 0.06 * Math.pow(c, 1.5) * credF * sizeF * sig, nowF = b.it ? 0.4 : 0.15;
  return { now: amp * nowF, drift: amp * (1 - nowF), amp, vol: 1 + 3 * c };
}
// Spieler-Account im gemeinsamen Verzeichnis (öffentliches Abbild, nur bei Ereignissen aktualisiert)
export function syncAcc(A) {
  const P = pu(A), S = state(), id = 'u' + A.uid; let top = null, tv = 0;
  for (const k in A.pos) { const x = I(k); if (x && x.cls === 'stock') { const v = A.pos[k].qty * x.price; if (v > tv) { tv = v; top = k; } } }
  const v = A.venture, su = v && (v.status === 'private_startup' || v.status === 'public_listed') ? v.name : undefined;
  S.acc[id] = bump({ id, h: A.name.toLowerCase().replace(/[^a-z0-9_]/g, '') || 'trader', nm: A.name, b: 'player', real: 1, fol: Math.round(P.fol), f: Object.assign({}, P.fw), cr: Math.round(P.cred), hit: P.hit, tot: P.tot, top, su, vir: P.vir > M.t ? P.vir : 0 });
}
function accOf(uid) { for (const B of ENV.accounts()) if (B.uid === uid) return B; return null; }
function inbox(A, tx, a, n) { const P = pu(A); P.ib.unshift({ t: M.t, tx, a, n: n ?? null }); if (P.ib.length > PULSE.ib) P.ib.length = PULSE.ib; ENV.dirty(A); }
export const inboxUnread = A => A && A.pu && A.pu.ib ? A.pu.ib.filter(i => i.t > (A.pu.ibr || 0)).length : 0;
// Follower ändern (mit Tages-Delta und Stufenwechsel-Meldung)
function addFol(A, d, why) {
  const P = pu(A), t0 = fameTier(P.fol); P.fol = Math.max(0, P.fol + d); const t1 = fameTier(P.fol);
  if (t1 > t0) ENV.note(A, `Pulse: Neue Fame-Stufe „${FAME[t1].name}“ – ${FAME[t1].desc}`, 'tier', 'info');
  else if (t1 < t0) ENV.note(A, `Pulse: Abstieg auf „${FAME[t1].name}“${why ? ` (${why})` : ''}.`, 'dn', 'info');
  if (A.venture) A.venture.fame = t1;
}

/* ---------- NPC-Votes: aus Reichweite, Glaubwürdigkeit und Kursentwicklung seit dem Post (nur bei Ereignissen) ---------- */
function npcVotes(p) {
  const P = state(), a = P.acc[p.a]; if (!a || p.del) return; const fol = a.fol || 0, x = p.id ? I(p.id) : null;
  const r = x && p.s && p.p0 ? p.s * (x.price / p.p0 - 1) : 0, viral = p.vir > M.t ? 3 : 1;
  const aud = (4 + 0.012 * Math.pow(fol, 0.85)) * viral * (p.re === null ? 1 : 0.3), ok = clamp(0.62 + 4 * r + ((a.cr || 60) - 60) / 200 - (a.b === 'hater' ? 0.3 : 0), 0.05, 0.97);
  const nl = Math.round(aud * ok), nd = Math.round(aud * (1 - ok) * 0.7);
  if (nl === p.nl && nd === p.nd) return; p.nl = nl; p.nd = nd;
  if (!p.rat && dk(p) > 2 * lk(p) && lk(p) + dk(p) >= 20) { p.rat = 1; if (a.real) { const A = accOf(+p.a.slice(1)); if (A) { const Q = pu(A); credAdj(A, -2, 'Post wurde ge-ratio\'d', false); addFol(A, -Math.round(Q.fol * 0.02), 'Ratio'); inbox(A, `Dein Post wurde ge-ratio'd (mehr Dislikes als Likes).`, p.a, p.n); } } }
  bump(p);
}

/* ---------- Spieler-Post (auch Quote) ---------- */
export function postPulse(A, b) {
  const P = pu(A), S = state(), tx = String(b.tx || '').replace(/\s+/g, ' ').trim().slice(0, PULSE.len), s = [-1, 0, 1].includes(Number(b.s)) ? Number(b.s) : 0, id = b.id ? String(b.id) : null, x = id ? I(id) : null;
  const q = b.q !== undefined && b.q !== null ? Number(b.q) : null, qp = q !== null ? S.byId[q] : null;
  if (P.ban > M.t) return `Postingsperre der Finanzaufsicht bis ${new Date(P.ban).toISOString().slice(8, 10)}.${new Date(P.ban).toISOString().slice(5, 7)}.`;
  if (tx.length < 3) return 'Bitte einen kurzen Kommentar schreiben (mindestens 3 Zeichen).';
  if (q !== null && (!qp || qp.del)) return 'Der zitierte Beitrag ist nicht mehr verfügbar.';
  if (id && (!x || x.cls !== 'stock' || x.delisted)) return 'Pulse-Posts gehen nur zu börsennotierten Aktien.';
  if (!id && (s || b.ver || b.it)) return 'Für Stance, Verifizierung oder Absicht bitte eine Aktie wählen.';
  if (M.t - P.last < PULSE.gap) return `Nicht so schnell – nächster Post in ${Math.ceil((PULSE.gap - (M.t - P.last)) / MIN)} Min.`;
  const day = Math.floor(M.t / DAY); if (P.dn[0] !== day) P.dn = [day, 0]; if (P.dn[1] >= PULSE.perDay) return `Höchstens ${PULSE.perDay} Posts am Tag.`;
  const it = b.it && s ? s : 0, hz = HORIZONS.includes(Number(b.h)) ? Number(b.h) : PULSE.evalDays, nw = netWorth(A), e = x ? exposure(A, x.id, derivValue) : 0;
  if (b.ver && (!s || Math.sign(e) !== s || Math.abs(e) < 1)) return s > 0 ? 'Verifizieren geht nur mit einer Long-Position in dieser Aktie.' : s < 0 ? 'Verifizieren geht nur mit einer Short-Position (z. B. Turbo Short) in dieser Aktie.' : 'Für die Verifizierung bitte Bullish oder Bearish wählen.';
  const c = cloutOf(A, nw), imp = x ? impactOf(A, x, { s, ver: !!b.ver, it }) : { now: 0, drift: 0, amp: 0, vol: 1 };
  P.last = M.t; P.dn[1]++; syncAcc(A);
  const pPre = x ? x.price : null;
  const post = newPost({ a: 'u' + A.uid, nm: A.name, h: S.acc['u' + A.uid].h, b: 'player', id, s, tx, q, ver: b.ver ? { v: r2(Math.abs(e)), p: Math.round(Math.abs(e) / Math.max(1, nw) * 1000) / 1000 } : null, it, hz: s ? hz : undefined, cw: Math.round(c * 100) / 100, cr: Math.round(P.cred), p0: pPre, imp: Math.round(imp.amp * 1e4) / 1e4 });
  npcVotes(post);
  if (qp && qp.a[0] === 'u' && qp.a !== post.a) { const B = accOf(+qp.a.slice(1)); if (B) { inbox(B, `@${post.h} hat deinen Beitrag zitiert.`, post.a, post.n); pu(B).eng += 3; } }
  if (x && s) {
    if (Math.abs(imp.amp) > 1e-5) {
      x.tr += imp.now; x.price = x.f * Math.exp(x.tr); impulse(x, imp.drift); x.vb = Math.max(x.vb || 1, imp.vol);
      if (Math.abs(imp.amp) >= 0.002) setWhy(x, `${imp.amp > 0 ? '+' : '−'}${fmt(Math.abs(imp.amp) * 100, 1)} % Impuls – Pulse-Post von ${A.name}${it ? ' (angekündigte Order)' : ''}`, imp.amp);
    }
    P.calls.push({ n: post.n, id: x.id, s, it, h: hz, p0: pPre, t: M.t, cw: post.cw, q0: A.pos[x.id] ? A.pos[x.id].qty : 0, e0: r2(e), ver: b.ver ? 1 : 0 }); if (P.calls.length > 24) P.calls.shift();
    reactTo(A, post, x, c);
  }
  ENV.dirty(A); return null;
}
function impulse(x, d) { const cur = M.pi[x.id] ? M.pi[x.id][0] : 0, room = Math.max(0, 1 - Math.abs(cur) / PULSE.cap) * (Math.sign(cur) === -Math.sign(d) ? 1.5 : 1); M.pi[x.id] = [clamp(cur + d * Math.min(1, room), -PULSE.cap, PULSE.cap), PULSE.k]; }
// NPC-Reaktionen auf einen Spieler-Call (zeitversetzt sichtbar). Reichweite aus Clout und Fame-Stufe.
function reactTo(A, post, x, c) {
  const P = pu(A), tier = fameTier(P.fol), ctx = { T: '$' + x.id, N: x.name, P: A.name, D: post.s > 0 ? `setzt auf ${x.name}` : `wettet gegen ${x.name}` }, cr = P.cred, reach = Math.max(c, tier / 4);
  if (reach >= 0.15) { const n = reach >= 0.6 ? 3 : reach >= 0.35 ? 2 : 1, keys = ['kev', 'lisa', 'didi'].sort(() => Math.random() - 0.5);
    for (let i = 0; i < n; i++) npcPost(keys[i], fill(pick(cr < 40 || !post.ver && Math.random() < 0.3 ? TPL.doubt : post.s > 0 ? TPL.hypeBull : TPL.hypeBear), ctx), { re: post.n, id: x.id, s: post.s, dt: minutes(1, 12), lk: 40 }); }
  if (c >= 0.5 || tier >= 3) npcPost(pick(['nord', 'helv']), fill(pick(TPL.whale), ctx), { re: post.n, id: x.id, dt: minutes(5, 25), lk: 150 });
  if ((c >= 0.6 || tier >= 2) && cool('med:' + A.uid, (tier >= 3 ? 2 : 8) * 3600e3)) {
    npcPost(pick(['tick', 'blick']), fill(pick(TPL.media), ctx), { id: x.id, s: post.s, q: post.n, dt: minutes(2, 8), lk: 400 }); // Medien zitieren den Call
    if (c >= 0.6 || tier >= 3) { busy = true; addNews(`${A.name} ${post.s > 0 ? 'setzt öffentlich auf' : 'wettet öffentlich gegen'} ${x.name}`, post.s, [x.id], { cat: 'company', eff: post.imp, sub: `${FAME[tier].name} mit ${fmt(P.fol, 0)} Followern${post.ver ? `, verifizierte Position ${fmtE(post.ver.v, 0)}` : ''}${post.it ? ', kündigt weitere Order an' : ''}. Der Markt reagiert.` }); busy = false; }
  }
  if (post.s < 0 && (c >= 0.1 || tier >= 2)) ceoPost(x, fill(pick(TPL.ceo), ctx), { re: post.n, dt: minutes(10, 40) });
  if (tier >= 3) { // Nebenwirkungen des Ruhms
    if (Math.random() < 0.6) npcPost('hate', fill(pick(TPL.hater), ctx), { re: post.n, id: x.id, dt: minutes(3, 30), lk: 120 });
    if (post.s > 0 && Math.random() < 0.3 && cool('short:' + x.id, DAY)) { npcPost('shorty', fill(pick(TPL.short), ctx), { id: x.id, s: -1, q: post.n, dt: minutes(30, 120), lk: 300 }); impulse(x, -Math.abs(post.imp) * 0.3); }
  }
}

// Offizieller Research-Call einer Bank (Meine Bank → Research Desk): eigener Account, erscheint im Feed und bei der Aktie
export function bankPost(A, nm, tx, id, s) {
  const S = state(), k = 'bk' + A.uid;
  S.acc[k] = bump(Object.assign(S.acc[k] || { f: {}, hit: 0, tot: 0 }, { id: k, h: nm.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 18) + '_research', nm: nm + ' Research', b: 'bank', fol: Math.round(20000 + (pu(A).fol || 0) * 0.5), cr: 60 }));
  const x = id ? I(id) : null; return newPost({ a: k, nm: S.acc[k].nm, h: S.acc[k].h, b: 'bank', id, s, tx, p0: x ? x.price : null, nl: Math.round(30 + Math.random() * 200), nd: Math.round(Math.random() * 20) });
}
export function cyberPost(tx, o = {}) {
  const S = state();
  if (!S.acc.cyalert) { const n = NPCS.cyalert; S.acc.cyalert = bump({ id: 'cyalert', h: n.h, nm: n.nm, b: n.b, fol: n.fol, f: {}, cr: 72, hit: 0, tot: 0 }); }
  return npcPost('cyalert', String(tx || '').slice(0, PULSE.len), Object.assign({ lk: 140 }, o));
}
export function cyberRepAdj(A, d, why) {
  if (!A || A.kind === 'hold') return;
  credAdj(A, d, why, true);
  if (d < 0) addFol(A, -Math.round((pu(A).fol || 0) * Math.min(0.12, Math.abs(d) * 0.008)), why);
  else if (d > 0) addFol(A, Math.round(40 + (pu(A).fol || 0) * 0.01), why);
  syncAcc(A);
}

/* ---------- Interaktionen ---------- */
const own = (A, p) => p && p.a === 'u' + A.uid;
export function pulseVote(A, b) {
  const S = state(), p = S.byId[Number(b.n)], v = [1, -1, 0].includes(Number(b.v)) ? Number(b.v) : 0, k = String(A.uid); if (!p || p.del) return 'Beitrag nicht gefunden.';
  const was = p.vt[k] || 0; if (was === v) return null;
  if (was === 1) p.pl--; else if (was === -1) p.pd--; if (v === 1) p.pl++; else if (v === -1) p.pd++; if (v) p.vt[k] = v; else delete p.vt[k]; bump(p);
  if (own(A, p) || !v) return null;
  const P = pu(A); P.aff[p.a] = (P.aff[p.a] || 0) + (v > 0 ? 1 : 0); if (v < 0) P.rv[p.a] = (P.rv[p.a] || 0) + 1;
  if (p.a[0] === 'u') { const B = accOf(+p.a.slice(1)); if (B) { if (v > 0) { inbox(B, `@${S.acc['u' + A.uid] ? S.acc['u' + A.uid].h : A.name} hat deinen ${p.id ? '$' + p.id + '-' : ''}${p.re === null ? 'Beitrag' : 'Kommentar'} geliked.`, 'u' + A.uid, p.n); pu(B).eng += 1; } } }
  else traderReact(A, p, v);
  // Co-Sign: Like auf einen gleichgerichteten Call verstärkt das Retail-Momentum leicht
  if (v > 0 && p.id && p.s && p.re === null && p.t > M.t - DAY) { const x = I(p.id), im = impactOf(A, x, { s: p.s }); if (Math.abs(im.amp) > 1e-4) impulse(x, im.amp * 0.1); }
  ENV.dirty(A); return null;
}
// Sim-Trader: Follow-Back bei viel Zuneigung, Rivalen-Reply bei wiederholten Dislikes
function traderReact(A, p, v) {
  const S = state(), a = S.acc[p.a], P = pu(A), me = 'u' + A.uid; if (!a || a.b !== 'trader') return;
  if (v > 0 && (P.aff[p.a] || 0) >= 3 && !a.f[me] && Math.random() < 0.5) { a.f[me] = 1; bump(a); addFol(A, 1 + Math.round(a.fol * 0.002)); inbox(A, `@${a.h} folgt dir jetzt.`, a.id); syncAcc(A); }
  if (v < 0 && (P.rv[p.a] || 0) >= 3 && cool('rv:' + p.a + me, DAY)) { const mine = [...S.ids].reverse().map(n => S.byId[n]).find(q => q.a === me && !q.del); if (mine) { npcPost(a.id, fill(pick(TPL.rival), { P: S.acc[me] ? S.acc[me].h : A.name, T: mine.id ? '$' + mine.id : 'das' }), { re: mine.n, id: mine.id, s: mine.id ? -mine.s : 0, dt: minutes(2, 20), lk: 80 }); inbox(A, `@${a.h} nimmt dich ins Visier.`, a.id, mine.n); } }
}
export function pulseReply(A, b) {
  const S = state(), P = pu(A); let p = S.byId[Number(b.n)]; if (!p || p.del) return 'Beitrag nicht gefunden.'; if (p.re !== null) p = S.byId[p.re]; if (!p) return 'Beitrag nicht gefunden.';
  const tx = String(b.tx || '').replace(/\s+/g, ' ').trim().slice(0, PULSE.len), s = [-1, 0, 1].includes(Number(b.s)) ? Number(b.s) : 0;
  if (P.ban > M.t) return 'Postingsperre der Finanzaufsicht.'; if (tx.length < 2) return 'Bitte eine Antwort schreiben.';
  if (M.t - (P.lr || 0) < PULSE.rgap) return 'Kurz durchatmen – gleich kannst du wieder antworten.';
  if ((S.rp[p.n] || []).length >= PULSE.replies) return `Der Thread ist voll (${PULSE.replies} Antworten).`;
  P.lr = M.t; if (!S.acc['u' + A.uid]) syncAcc(A);
  const r = newPost({ a: 'u' + A.uid, nm: A.name, h: S.acc['u' + A.uid].h, b: 'player', id: p.id, s: p.id ? s : 0, tx, re: p.n, cw: Math.round(cloutOf(A) * 100) / 100, cr: Math.round(P.cred), p0: p.id ? I(p.id).price : null }); npcVotes(r);
  if (p.a !== 'u' + A.uid) {
    P.aff[p.a] = (P.aff[p.a] || 0) + 1;
    if (p.a[0] === 'u') { const B = accOf(+p.a.slice(1)); if (B) { inbox(B, `@${r.h} hat geantwortet: „${tx.slice(0, 60)}${tx.length > 60 ? '…' : ''}“`, r.a, p.n); pu(B).eng += 3; } }
    else { const a = S.acc[p.a]; if (a && Math.random() < (a.b === 'trader' ? 0.6 : 0.35) && (S.rp[p.n] || []).length < PULSE.replies) npcPost(a.id, fill(pick(s && p.s && s !== p.s ? TPL.rival : TPL.thanks), { P: r.h, T: p.id ? '$' + p.id : '' }), { re: p.n, id: p.id, dt: minutes(2, 25), lk: 30 }); traderReact(A, p, 1); }
  }
  ENV.dirty(A); return null;
}
export function pulseEdit(A, b) {
  const S = state(), p = S.byId[Number(b.n)]; if (!own(A, p) || p.del) return 'Nur eigene Beiträge lassen sich bearbeiten.';
  const tx = String(b.tx || '').replace(/\s+/g, ' ').trim().slice(0, PULSE.len), s = p.id && [-1, 0, 1].includes(Number(b.s)) ? Number(b.s) : p.s; if (tx.length < 3) return 'Bitte einen Text eingeben.';
  const x = p.id ? I(p.id) : null, moved = x && p.p0 ? Math.abs(x.price / p.p0 - 1) : 0, grace = M.t - p.t < PULSE.grace && moved < 0.03;
  if (!grace && p.ed === undefined) p.ed = p.tx;
  if (s !== p.s && !grace) credAdj(A, -5, `Haltung zu ${x ? x.name : 'einem Call'} nachträglich gedreht`);
  p.tx = tx; p.s = s; bump(p); ENV.dirty(A); return null;
}
// Moderation (nur Admin, über adminMarket): Text eines beliebigen Beitrags ändern oder ihn entfernen. Geht per Pulse-Delta an alle Clients
export function pulseMod(op, b) {
  const S = state(), p = S.byId[Number(b.n)]; if (!p) return 'Diesen Beitrag gibt es nicht mehr.';
  if (op === 'pdel') { p.del = 1; p.tx = '[Beitrag von der Moderation entfernt]'; delete p.ed; p.ver = null; p.it = 0; p.mod = 1; bump(p); return null; }
  const tx = String(b.tx || '').replace(/\s+/g, ' ').trim().slice(0, PULSE.len); if (tx.length < 3) return 'Bitte einen Text eingeben.';
  p.tx = tx; p.mod = 1; bump(p); return null;
}
export function pulseRetract(A, b) {
  const S = state(), p = S.byId[Number(b.n)]; if (!own(A, p) || p.del) return 'Nur eigene Beiträge lassen sich zurückziehen.';
  const reach = lk(p) + dk(p) + (S.rp[p.n] || []).length;
  if (reach < 5 && Math.abs(p.imp) < 0.005 && !S.ids.some(n => S.byId[n].q === p.n)) drop(p.n);
  else { p.del = 1; p.tx = '[Beitrag vom Autor zurückgezogen]'; delete p.ed; p.ver = null; p.it = 0; bump(p); }
  ENV.dirty(A); return null;
}
export function pulseFollow(A, b) {
  const S = state(), id = String(b.id || ''), me = 'u' + A.uid, P = pu(A), on = !!b.on, a = S.acc[id];
  if (!a || id === me) return 'Diesem Account kannst du nicht folgen.';
  if (!!P.fw[id] === on) return null;
  if (on) { if (Object.keys(P.fw).length >= 200) return 'Du folgst bereits 200 Accounts.'; P.fw[id] = 1; } else delete P.fw[id];
  if (a.real) { const B = accOf(+id.slice(1)); if (B) { addFol(B, on ? 1 : -1); if (on) inbox(B, `@${S.acc[me] ? S.acc[me].h : A.name} folgt dir jetzt.`, me); syncAcc(B); } }
  else { a.fol = Math.max(0, a.fol + (on ? 1 : -1)); bump(a); }
  syncAcc(A); ENV.dirty(A); return null;
}
export function pulseRead(A) { pu(A).ibr = M.t; ENV.dirty(A); return null; }

/* ---------- Tick: nur aktive Kursimpulse, exponentielles Abklingen ---------- */
hook('init', () => { state(); });
hook('step', dtMs => {
  const pi = M.pi; if (!pi) return; const dm = dtMs / MIN;
  for (const id in pi) {
    const x = M.inst[id], e = pi[id]; if (!x || x.delisted) { delete pi[id]; continue; }
    const d = e[0] * (1 - Math.exp(-e[1] * dm)); x.tr += d; x.price = x.f * Math.exp(x.tr); e[0] -= d;
    if (Math.abs(e[0]) < 1e-4) delete pi[id];
  }
});

/* ---------- Trades: Pump & Dump erkennen, Absichten erfüllen ---------- */
hook('trade', (A, x, side, qty, px, amt) => {
  if (!A.pu || !A.pu.calls.length || x.cls !== 'stock') return; const P = A.pu, dir = side === 'buy' ? 1 : -1; let ch = 0;
  for (const c of P.calls) {
    if (c.id !== x.id || c.ev) continue; const age = M.t - c.t;
    if (c.it && !c.ful && !c.ex && dir === c.it && age <= PULSE.intentDays * DAY) { c.ful = 1; credAdj(A, 3, `Angekündigte Order zu ${x.name} ausgeführt`, false); ch = 1; }
    if (dir === c.s || age > hzOf(c) * DAY) continue;
    const moved = c.s * (px / c.p0 - 1), big = c.s > 0 ? c.q0 > 0 && qty >= 0.3 * c.q0 : amt >= 0.01 * netWorth(A);
    if (!big) continue;
    if (age < dumpWin(c)) { if (!c.dump && c.cw >= 0.15 && moved > 0.005) dumped(A, x, c, amt * moved); continue; }
    evalCall(A, c, x, px, true); ch = 1;
  }
  if (ch) syncAcc(A);
});
function dumped(A, x, c, gain) {
  const P = pu(A), S = state(), nw = Math.max(1, netWorth(A)); c.dump = 1;
  credAdj(A, -25, `Pump & Dump bei ${x.name}`, false); P.sec = clamp(P.sec + 35 + Math.min(30, gain / nw * 1000), 0, 120); addFol(A, -Math.round(P.fol * 0.15), 'Pump & Dump');
  if (S.byId[c.n]) npcPost(pick(['kev', 'lisa', 'didi']), fill(pick(TPL.dump), { T: '$' + x.id, P: A.name }), { re: c.n, id: x.id, s: -c.s, dt: minutes(1, 6), lk: 300 });
  let txt = `${c.s > 0 ? 'Verkauf kurz nach deinem Bullish-Post' : 'Kauf kurz nach deinem Bearish-Post'} zu ${x.name}: Glaubwürdigkeit −25, 15 % deiner Follower sind weg, die Finanzaufsicht wird aufmerksam.`;
  if (P.sec >= 70) { const fine = r2(Math.max(0.1 * gain, 0.005 * nw)); A.cash -= fine; book(A, 'fee', -fine, 'Bußgeld Marktmanipulation'); ENV.fee(fine); txt += ` Bußgeld wegen Marktmanipulation: ${fmtE(fine, 0)}.`; }
  if (P.sec >= 100) { A.halt = M.t + 3 * DAY; A.haltWhy = 'Marktmanipulation'; P.ban = M.t + 7 * DAY; P.sec = 60; txt += ' Handelsstopp für 3 Tage und Postingsperre für 7 Tage.'; }
  ENV.note(A, 'Warnung Aufsicht: ' + txt, 'dn', 'risk'); syncAcc(A); ENV.dirty(A);
}

/* ---------- Täglich: Calls, Follower, Viralität, Votes, Sim-Trader, Creator-Einkommen ---------- */
export const CREATOR = { perFol: 0.005, max: 5000, tier: 2 };
hook('open', () => {
  const S = state(); for (const k in S.cd) if (S.cd[k] < M.t - DAY) delete S.cd[k];
  for (const n of S.ids) { const p = S.byId[n]; if (p.t > M.t - 7 * DAY) npcVotes(p); }
  traders();
  for (const A of ENV.accounts()) {
    const P = A.pu; if (!P) continue; pu(A); let ch = 0;
    if (P.sec > 0) { P.sec = Math.max(0, P.sec - 3); ch = 1; }
    const c0 = cloutOf(A);
    for (const c of P.calls) {
      const x = I(c.id); if (!x) { c.ev = 1; continue; }
      if (c.it && !c.ful && !c.ex && derivIntent(A, c)) { c.ful = 1; credAdj(A, 3, `Angekündigte Order zu ${x.name} per Hebelprodukt ausgeführt`, false); ch = 1; }
      if (c.it && !c.ful && !c.ex && M.t - c.t > PULSE.intentDays * DAY) { c.ex = 1; credAdj(A, -8, `Angekündigte ${c.it > 0 ? 'Kauf' : 'Verkaufs'}-Order zu ${x.name} nicht innerhalb von ${PULSE.intentDays} Tagen ausgeführt`); ch = 1; }
      if (!c.ev && M.t - c.t >= hzOf(c) * DAY) { evalCall(A, c, x, x.price, false); ch = 1; }
    }
    if (P.calls.length && P.calls.every(c => c.ev) && M.t - P.calls[P.calls.length - 1].t > 30 * DAY) { P.calls = []; ch = 1; }
    const act = P.last > M.t - 7 * DAY ? 1 : 0, eng = P.eng || 0; P.eng = 0;
    const g = Math.round((act * (3 + 15 * c0) + 0.5 * eng) * (P.vir > M.t ? 3 : 1)); if (g) { addFol(A, g); ch = 1; }
    if (P.fol > 50 && !act) { addFol(A, -Math.round(P.fol * 0.005)); ch = 1; }
    const wk = weekStart(M.t); if (P.wk !== wk) { P.wk = wk; const t = fameTier(P.fol); if (t >= CREATOR.tier) { const amt = r2(Math.min(CREATOR.max, P.fol * CREATOR.perFol)); if (amt >= 1 && ENV.pay(A, amt, 'prize', 'Creator-Einkommen (Pulse)')) ch = 1; } }
    P.fd = Math.round(P.fol - (P.f0 ?? P.fol)); P.f0 = P.fol; if (A.venture) A.venture.fame = fameTier(P.fol);
    if (ch || act) syncAcc(A); if (ch) ENV.dirty(A);
  }
});
// Sim-Trader: posten 0–2 Calls am Tag (je nach Stil), Calls nach 5 Tagen ausgewertet, Follower wachsen oder schrumpfen
function traders() {
  const S = state(), st = byCls('stock').filter(x => !x.delisted && !x.player); if (!st.length) return;
  for (const k in TRADERS) {
    const a = S.acc['tr:' + k]; if (!a) continue; a.calls = a.calls || [];
    for (const c of a.calls) if (!c.ev && M.t - c.t >= PULSE.evalDays * DAY) {
      const x = I(c.id); c.ev = 1; if (!x) continue; const r = c.s * (x.price / c.p0 - 1); a.tot++;
      if (r > 0.02) { a.hit++; a.fol = Math.round(a.fol * (1.02 + Math.random() * 0.03)); if (Math.random() < 0.4) npcPost(a.id, fill(pick(TPL.trWin), { T: '$' + x.id, X: fmt(r * 100, 1) + ' %' }), { id: x.id, s: c.s, dt: minutes(5, 300), lk: 90 }); }
      else if (r < -0.01) { a.fol = Math.round(a.fol * 0.98); if (Math.random() < 0.25) npcPost(a.id, fill(pick(TPL.trLoss), { T: '$' + x.id, X: fmt(r * 100, 1) + ' %' }), { id: x.id, dt: minutes(5, 300), lk: 40 }); }
      a.cr = clamp(Math.round(40 + 50 * (a.hit / Math.max(1, a.tot))), 0, 100);
    }
    a.calls = a.calls.filter(c => !c.ev).slice(-4);
    if (Math.random() < 0.45) {
      const sorted = a.st === 'momentum' ? st.slice().sort((p, q) => Math.abs(q.price / q.pc - 1) - Math.abs(p.price / p.pc - 1)).slice(0, 6) : a.st === 'value' ? st.slice().sort((p, q) => q.price * q.shares - p.price * p.shares).slice(0, 12) : st;
      const x = pick(sorted), s = a.st === 'bear' ? (Math.random() < 0.8 ? -1 : 1) : a.st === 'bull' ? (Math.random() < 0.85 ? 1 : -1) : a.st === 'momentum' ? (Math.sign(x.price / x.pc - 1) || 1) : (Math.random() < 0.7 ? 1 : -1);
      const p = npcPost(a.id, fill(pick(s > 0 ? TPL.trBull : TPL.trBear), { T: '$' + x.id }), { id: x.id, s, p0: x.price, dt: minutes(10, 600), lk: 60 }); npcVotes(p);
      a.calls.push({ n: p.n, id: x.id, s, p0: x.price, t: M.t }); a.top = x.id;
    }
    bump(a);
  }
}

/* ---------- NPCs reagieren auf Nachrichten (nur bei Ereignissen, mit Cooldowns) ---------- */
hook('news', n => {
  if (!M.pulse || busy) return; const S = state(), id = n.ids && n.ids[0], x = id ? I(id) : null, eff = n.eff || 0;
  if (x && x.player) {
    if (cool('mile:' + id, 6 * 3600e3)) {
      const A = accOf(x.player); npcPost(pick(['tick', 'blick']), fill(pick(TPL.mile), { T: '$' + id, N: x.name, P: A ? '@' + (S.acc['u' + A.uid] ? S.acc['u' + A.uid].h : A.name) : 'das Gründerteam' }), { id, s: 1, dt: minutes(1, 5), lk: 300 });
      if (A) { const P = pu(A), big = /Börsengang|Durchbruch/.test(n.txt), g = Math.round((big ? 1500 : 200) + P.fol * (big ? 0.08 : 0.02)); addFol(A, g); inbox(A, `${x.name} in den Schlagzeilen: +${fmt(g, 0)} Follower.`, 'tick'); syncAcc(A); }
    }
    return;
  }
  if (x && x.cls === 'stock' && Math.abs(eff) >= 0.04) {
    const ctx = { T: '$' + id, N: x.name, X: fmt(Math.abs(eff) * 100, 1) + ' %' };
    if (cool('r:' + id, 6 * 3600e3)) npcPost(pick(['kev', 'lisa', 'didi']), fill(pick(eff > 0 ? TPL.bigUp : TPL.bigDn), ctx), { id, s: Math.sign(eff), dt: minutes(1, 10) });
    if (Math.abs(eff) >= 0.07 && cool('m:' + id, 6 * 3600e3)) npcPost(pick(['tick', 'blick']), fill(pick(eff > 0 ? TPL.newsUp : TPL.newsDn), ctx), { id, s: Math.sign(eff), dt: minutes(0, 3), lk: 200 });
    for (const k of S.ids) { const p = S.byId[k]; if (p.id === id && p.s && p.t > M.t - 7 * DAY) npcVotes(p); }
    return;
  }
  if ((n.cat === 'macro' || n.cat === 'politics') && n.tone && cool('w', 3 * 3600e3)) npcPost(pick(['nord', 'helv', 'petra']), pick(TPL.macro), { dt: minutes(2, 20), lk: 120 });
});

/* ---------- Abfragen für die Oberfläche ---------- */
export const pulseVisible = p => p && p.t <= M.t;
export function mainPosts() { const S = M && M.pulse && M.pulse.byId ? M.pulse : null; if (!S) return []; const out = []; for (let i = S.ids.length - 1; i >= 0; i--) { const p = S.byId[S.ids[i]]; if (pulseVisible(p)) out.push(p); } return out; }
export function repliesOf(n) { const S = M.pulse; return S && S.rp && S.rp[n] ? S.rp[n].map(k => S.byId[k]).filter(pulseVisible) : []; }
export const accById = id => M.pulse && M.pulse.acc ? M.pulse.acc[id] : null;
export const postById = n => M.pulse && M.pulse.byId ? M.pulse.byId[n] : null;
export const visiblePosts = mainPosts;
