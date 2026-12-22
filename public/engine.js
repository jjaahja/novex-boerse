// NOVEX Börse – gemeinsame Engine für Browser (Vorschau) und Cloudflare Worker (verbindliche Ausführung).
// Alle Unternehmen, Staaten, Fonds und Emittenten sind frei erfunden.

import { SECTORS, CSECT, STOCKS, CORE, BONDS, CMDS, CMDNEWS, FXP, ETFS, FUNDS, POSN, NEGN, LIC, LUX, LUX_BUYBACK, ACH, TIERS, LOMBARD, HOLD_CREDIT_ADD } from './data.js';
export * from './data.js';

export const VERSION = 2;
export const MIN = 60000, DAY = 86400000, YR = 365 * DAY;
export const OPEN_MIN = 8 * 60, CLOSE_MIN = 22 * 60, FUND_CUT = 17 * 60 + 30; // Handelszeit 08:00–22:00, Fonds-Annahmeschluss 17:30
export const SESSION = CLOSE_MIN - OPEN_MIN;
export const TDY = 365;
export const WK = 5 / 7;                         // Tagesraten von früher (5 Handelstage je Woche) auf 7 Handelstage umrechnen – gleiches Tempo im Kalender                        // Handelstage pro Jahr: Die Börse ist jeden Tag geöffnet (auch am Wochenende und an Feiertagen)
const DT = 1 / (TDY * SESSION);                  // Jahre je Handelsminute
export const PERM = 0.45, TRANS = 0.15, AMAX = 1.6, IMPACT_Y = 1.0;
export const FEE_RATE = 0.0005, FEE_MIN = 1, KO_SPR = 0.0002;
const C1MAX = 900, CDMAX = 400, CHMAX = 120, HOUR = 3600000; // Minuten-, Tages- und Stundenkerzen (Stunden für die Wochenansicht)
const TD_BASE = Math.pow(0.5, 1 / 45);          // transiente Marktwirkung: Halbwertszeit 45 Min.
const ID_BASE = Math.pow(0.5, 1 / (3 * SESSION)); // Anleihen: 3 Handelstage
const RATES = { USD: 0.040, GBP: 0.040, JPY: 0.005, CHF: 0.0025, AUD: 0.036 };
// Kalibrierung: Diffusion + Volatilitäts-Regime + Übernacht-Lücken + Nachrichtensprünge ergeben zusammen die angegebene Jahresvola
const SIG_M = 0.14, SIG_S = 0.09, SIG_C = 0.10, VS = 0.76, VSH = VS * Math.sqrt(1.25), VSC = 0.68; // VSC: Rohstoffe haben zusätzlich Makro-Preissprünge

export let M = null;
// Erweiterungspunkte für events.js (Marktphasen, Quartalszahlen, Termine) und wealth.js (Konto-Funktionen)
const HOOK = { init: [], gap: [], open: [], close: [], step: [], mark: [], trade: [], news: [] };
export function hook(name, fn) { HOOK[name].push(fn); }
const run = (name, ...a) => { for (const f of HOOK[name]) f(...a); };
// Beim Laden: abgeleitete Parameter neu berechnen und neu hinzugekommene Produkte in den laufenden Markt einfügen
export function setMarket(m) { M = m; const added = buildMissing(); normalize(); if (added.length && M.ids.includes('WELTIX') && !added.includes('WELTIX')) extendWorld(added); run('init'); return added; }
function normalize() {
  for (const id of M.ids) {
    const x = M.inst[id]; if (x.cls !== 'stock' && x.cls !== 'cmd') continue;
    const sg = x.cls === 'cmd' ? SIG_C : SIG_S;
    x.idv = Math.sqrt(Math.max(x.cls === 'cmd' ? 0.0025 : 0.01, x.vol * x.vol - Math.pow(x.beta * SIG_M, 2) - sg * sg));
    const vs = x.cls === 'cmd' ? VSC : VS; x.var = vs * vs * (Math.pow(x.beta * SIG_M, 2) + sg * sg + x.idv * x.idv);
  }
}
export const ENV = { accounts: () => [], note() { }, dirty() { }, fee() { }, event() { }, pay: () => 0, collect() { } };
// Emittenten-Derivate (issuers.js) hängen sich hier ein: Bewertung, Kauf, Verkauf, Schwellen der Katalogprodukte
export const DX = { own: null, value: null, quote: null, open: null, name: null, lev: null, prodLevels: null, prodHit: null, delta: null };
export function setEnv(e) { Object.assign(ENV, e); }

/* ---------- Hilfen ---------- */
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export function gauss() { let u = 0, v = 0; while (u === 0) u = Math.random(); while (v === 0) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
export function heavy() { const g = gauss(); return (Math.random() < 0.04 ? g * 2.5 : g) / 1.1; }
export const pick = a => a[Math.floor(Math.random() * a.length)];
export const dayStart = t => Math.floor(t / DAY) * DAY;
export const minuteOfDay = t => { const d = new Date(t); return d.getUTCHours() * 60 + d.getUTCMinutes(); };
export const weekStart = t => { const d = dayStart(t); return d - ((new Date(d).getUTCDay() + 6) % 7) * DAY; };
function easter(y) { const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451); const mo = Math.floor((h + l - 7 * m + 114) / 31), da = ((h + l - 7 * m + 114) % 31) + 1; return Date.UTC(y, mo - 1, da); }
export function isHoliday(t) {
  const d = new Date(t), m = d.getUTCMonth() + 1, x = d.getUTCDate(), ds = dayStart(t), e = easter(d.getUTCFullYear());
  return (m === 12 && (x === 24 || x === 25 || x === 26 || x === 31)) || (m === 1 && x === 1) || (m === 5 && x === 1) || ds === e - 2 * DAY || ds === e + DAY;
}
export function isTradingDay(t) { return true; } // jeden Tag 08:00–22:00 (isHoliday bleibt für Kalender-Hinweise erhalten)
export function nextOpenFrom(t) { let d = dayStart(t); if (isTradingDay(d) && t < d + OPEN_MIN * MIN) return d + OPEN_MIN * MIN; d += DAY; while (!isTradingDay(d)) d += DAY; return d + OPEN_MIN * MIN; }

const NF = {};
export function fmt(n, d = 2) { if (n === null || n === undefined || !isFinite(n)) return '–'; if (!NF[d]) NF[d] = new Intl.NumberFormat('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d }); return NF[d].format(n); }
export const fmtE = (n, d = 2) => fmt(n, d) + ' €';
// Geldbetrag mit Kurzform ab einer Schwelle (Standard 1 Bio.), damit riesige Beträge in Kacheln und Karten nicht umbrechen
export const fmtMoney = (n, d = 2, from = 1e12) => Math.abs(n) >= from ? fmtBig(n) + ' €' : fmtE(n, d);
export function fmtBig(n) { const a = Math.abs(n); if (!isFinite(n)) return '–'; if (a >= 1e18) return fmt(n / 1e18, 2) + ' Trio.'; if (a >= 1e15) return fmt(n / 1e15, 2) + ' Brd.'; if (a >= 1e12) return fmt(n / 1e12, 2) + ' Bio.'; if (a >= 1e9) return fmt(n / 1e9, 2) + ' Mrd.'; if (a >= 1e6) return fmt(n / 1e6, 2) + ' Mio.'; if (a >= 1e4) return fmt(n / 1e3, 1) + ' Tsd.'; return fmt(n, a < 10 && n % 1 ? 2 : 0); }
export const pct = (n, d = 2) => isFinite(n) ? (n > 0 ? '+' : '') + fmt(n * 100, d) + ' %' : '–';
const p2 = n => String(n).padStart(2, '0');
const WD = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
export function fDate(t, wd) { const d = new Date(t); return (wd ? WD[d.getUTCDay()] + ' ' : '') + p2(d.getUTCDate()) + '.' + p2(d.getUTCMonth() + 1) + '.' + d.getUTCFullYear(); }
export function fTime(t) { const d = new Date(t); return p2(d.getUTCHours()) + ':' + p2(d.getUTCMinutes()); }
export function dig(x) { if (x.cls === 'fx') return x.dec; if (x.cls === 'bond') return 3; if (x.cls === 'cmd' && x.price < 10) return 3; if (x.price < 2) return 4; return 2; }
export function fmtPx(x, p) { return fmt(p, dig(x)) + (x.cls === 'bond' ? ' %' : x.cls === 'cmd' ? ' $' : x.cls === 'fx' || x.cls === 'index' ? '' : ' €'); }
export function fmtQty(x, q) { if (x.cls === 'bond') return fmt(q, 0) + ' € nom.'; if (x.cls === 'fund') return fmt(q, 3) + ' Ant.'; return (Math.abs(q - Math.round(q)) < 1e-9 ? fmt(q, 0) : fmt(q, 4).replace(/0+$/, '')) + ' Stk.'; }
export function fmtD(p) { return fmt(p, p < 1 ? 4 : p < 10 ? 3 : 2) + ' €'; }
export const r2 = n => Math.round(n * 100) / 100;

/* ---------- Black-Scholes ---------- */
export function ncdf(x) { const t = 1 / (1 + 0.2316419 * Math.abs(x)); const d = 0.3989422804014327 * Math.exp(-x * x / 2); const p = d * t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429)))); return x > 0 ? 1 - p : p; }
export function bs(cp, S, K, T, r, q, v) {
  if (T <= 0 || v <= 0) return Math.max(0, cp === 'C' ? S - K : K - S);
  const sq = v * Math.sqrt(T), d1 = (Math.log(S / K) + (r - q + 0.5 * v * v) * T) / sq, d2 = d1 - sq;
  return cp === 'C' ? S * Math.exp(-q * T) * ncdf(d1) - K * Math.exp(-r * T) * ncdf(d2) : K * Math.exp(-r * T) * ncdf(-d2) - S * Math.exp(-q * T) * ncdf(-d1);
}
export function bsDelta(cp, S, K, T, r, q, v) {
  if (T <= 0 || v <= 0) return cp === 'C' ? (S > K ? 1 : 0) : (S < K ? -1 : 0);
  const d1 = (Math.log(S / K) + (r - q + 0.5 * v * v) * T) / (v * Math.sqrt(T));
  return cp === 'C' ? Math.exp(-q * T) * ncdf(d1) : Math.exp(-q * T) * (ncdf(d1) - 1);
}

/* ---------- Basisfunktionen ---------- */
export const I = id => M.inst[id];
export const all = () => M.ids.map(I);
export const byCls = c => M.ids.map(I).filter(x => x.cls === c);
export const isBook = x => x.cls === 'stock' || x.cls === 'bond' || x.cls === 'fx' || x.cls === 'cmd';
export const q2e = u => u.cls === 'fx' ? M.U[u.quote] / M.U.EUR : u.cls === 'cmd' ? M.U.USD / M.U.EUR : 1;
export const rateOf = c => c === 'EUR' ? M.r : (M.fr && M.fr[c] !== undefined ? M.fr[c] : RATES[c]);
const bpx = m => m.cls === 'bond' ? m.tri : m.cls === 'cmd' ? m.price * q2e(m) : m.price;
export const chg = x => x.pc ? x.price / x.pc - 1 : 0;
export const isTradable = x => (x.cls === 'stock' || x.cls === 'etf' || x.cls === 'bond' || x.cls === 'cmd') && !x.matured; // cmd: Rohstoffe und Krypto direkt handelbar (cmdx.js, crypto.js); Notierung in USD, Abrechnung in EUR über q2e

/* ---------- Anleihen ---------- */
function curve(T) { return M.r + M.slope * (1 - Math.exp(-T / 4)) + 0.0035 * (1 - Math.exp(-T / 20)); }
function bondCalc(x, y, t) {
  const cds = x.cds; let i = 0; while (i < cds.length && cds[i] <= t) i++;
  if (i >= cds.length) return { clean: 100, dirty: 100, acc: 0, mdur: 0 };
  const prev = cds[i - 1], next = cds[i], acc = x.cpn * (t - prev) / (next - prev);
  let dirty = 0, dw = 0;
  for (let j = i; j < cds.length; j++) { const tau = (cds[j] - t) / YR, cf = x.cpn + (j === cds.length - 1 ? 100 : 0), df = Math.pow(1 + y, -tau); dirty += cf * df; dw += tau * cf * df; }
  return { clean: dirty - acc, dirty, acc, mdur: dw / dirty / (1 + y) };
}
function reprice(x) {
  if (x.matured) { x.price = 100; x.dirty = 100; x.acc = 0; x.mdur = 0; return; }
  x.ytm = curve((x.mat - M.t) / YR) + x.spr + x.idio;
  const r = bondCalc(x, x.ytm, M.t); x.price = r.clean; x.dirty = r.dirty; x.acc = r.acc; x.mdur = r.mdur;
}
function solveYield(x, clean) {
  let y = x.ytm;
  for (let k = 0; k < 40; k++) { const r = bondCalc(x, y, M.t), f = r.clean - clean; if (Math.abs(f) < 1e-10) break; const d = -r.mdur * r.dirty; if (!d) break; y = clamp(y - f / d, -0.05, 2); }
  return y;
}

/* ---------- Orderbuch-Modell (Square-Root Market Impact) ---------- */
export function bookP(x) {
  if (x.cls === 'stock') return { s: x.spr, k: x.vol / Math.sqrt(TDY) * IMPACT_Y, D: Math.max(1e5, x.advPct * x.shares * x.price * x.liq) };
  if (x.cls === 'bond') return { s: x.sprd, k: Math.max(0.0004, x.mdur * 0.0006) * IMPACT_Y, D: x.adv * x.liq };
  if (x.cls === 'cmd') return { s: x.sprd, k: x.vol / Math.sqrt(TDY) * IMPACT_Y, D: x.adv * x.liq };
  return { s: x.sprd, k: x.sigD * IMPACT_Y, D: x.adv * x.liq };
}
/* Bleibende Kurswirkung hängt am Netto-Handel der letzten Zeit (nz, in Tagesumsätzen, Halbwertszeit ein Handelstag), nicht an der Zahl der Orders:
   Zehn kleine Käufe bewegen den Kurs so weit wie ein großer, und wer alles wieder verkauft, bringt ihn dorthin zurück, wo er war. */
const nzMove = (x, dir, Q, p) => { const z0 = x.nz || 0, z1 = z0 + dir * Q / (p.D / (x.liq || 1)), h = z => Math.sign(z) * p.k * Math.sqrt(Math.abs(z)); return dir * Math.min(AMAX, Math.abs(h(z1) - h(z0))); };
/* Kursdruck bei Rohstoffen und Coins: Handel verschiebt den Kurs höchstens um OV.cy bzw. OV.cmd (log) von seinem Wert ohne diesen Druck.
   Je weiter der Kurs schon verschoben ist, desto weniger bewirkt weiterer Druck in dieselbe Richtung; Gegendruck wirkt voll.
   os = langsamer Teil (steckt in x.f, Halbwertszeit OV.days Handelstage), oq = schneller Teil (steckt in x.tr). Gekauft werden darf unbegrenzt. */
export const OV = { cy: 0.5, cmd: 0.3, days: 3 };
function ovStep(x, d) {
  const C = x.cy ? OV.cy : OV.cmd, s = Math.sign(d), D = clamp((x.os || 0) + (x.oq || 0), -C, C) * s; let r = Math.abs(d), y = D;
  if (y < 0) { const k = Math.min(r, -y); y += k; r -= k; }
  if (r > 0) y = C - (C - y) * Math.exp(-r / C);
  return s * (y - D);
}
export function members(x) {
  let tot = 0; const arr = x.comp.map(c => { const m = I(c.id), v = c.c * bpx(m); tot += v; return { m, v }; });
  return arr.map(a => ({ m: a.m, w: tot > 0 ? a.v / tot : 0 }));
}
function favg(c) { if (Math.abs(c) < 1e-7) return 1 + 2 * c / 3; return 2 * (Math.exp(c) * (c - 1) + 1) / (c * c); }
export function marginal(x, dir, Q) {
  if (x.matured) return 1;
  if (isBook(x)) { const p = bookP(x); return Math.exp(dir * (p.s + Math.min(AMAX, p.k * Math.sqrt(Math.max(0, Q) / p.D)))); }
  let s = 0; for (const { m, w } of members(x)) s += w * marginal(m, dir, Q * w); return Math.exp(dir * (x.sprd || 0)) * s;
}
export function avgRatio(x, dir, Q) {
  if (x.matured) return 1;
  if (isBook(x)) { const p = bookP(x), a = p.k * Math.sqrt(Math.max(0, Q) / p.D); return Math.exp(dir * p.s) * favg(dir * a); }
  let s = 0; for (const { m, w } of members(x)) s += w * avgRatio(m, dir, Q * w); return Math.exp(dir * (x.sprd || 0)) * s;
}
export function permRatio(x, dir, Q) {
  if (x.matured) return 1;
  if (isBook(x)) { const d = (PERM + TRANS) * nzMove(x, dir, Q, bookP(x)); return Math.exp(x.cls === 'cmd' ? ovStep(x, d) : d); }
  let s = 0; for (const { m, w } of members(x)) s += w * permRatio(m, dir, Q * w); return s;
}
export function maxQ(x) {
  if (x.matured) return 0;
  if (isBook(x)) { const p = bookP(x); return p.D * Math.pow(AMAX / p.k, 2); }
  let mq = Infinity; for (const { m, w } of members(x)) if (w > 1e-9 && !m.matured) mq = Math.min(mq, maxQ(m) / w);
  return isFinite(mq) ? mq : 0;
}
export function qAtLimit(x, dir, L) {
  const mid = x.price, ok = q => dir > 0 ? mid * marginal(x, 1, q) <= L * (1 + 1e-12) : mid * marginal(x, -1, q) >= L * (1 - 1e-12);
  if (!ok(0)) return 0; const hq = maxQ(x); if (ok(hq)) return hq;
  let lo = 0, hi = hq; for (let k = 0; k < 70; k++) { const m = (lo + hi) / 2; if (ok(m)) lo = m; else hi = m; } return lo;
}
export function bidAsk(x) { return [x.price * marginal(x, -1, 0), x.price * marginal(x, 1, 0)]; }
export function unitVal(x) { return x.cls === 'bond' ? x.price / 100 : x.cls === 'cmd' ? x.price * q2e(x) : x.price; }
export function settleVal(x, px) { return x.cls === 'bond' ? (px + x.acc) / 100 : x.cls === 'cmd' ? px * q2e(x) : px; }
function pushTS(x, px, q, dir, me) { x.ts.unshift([M.t, px, q, dir, me ? 1 : 0]); if (x.ts.length > 28) x.ts.length = 28; }

export function applyTrade(x, dir, Q, user) {
  if (!(Q > 0) || x.matured) return;
  const before = x.price, vw = before * avgRatio(x, dir, Q);
  if (isBook(x)) {
    const p = bookP(x), a = Math.min(AMAX, p.k * Math.sqrt(Q / p.D)), extreme = before * Math.exp(dir * (p.s + a)), mv = nzMove(x, dir, Q, p);
    x.nz = (x.nz || 0) + dir * Q / (p.D / (x.liq || 1));
    if (x.cls === 'cmd') {
      const d = ovStep(x, (PERM + TRANS) * mv), q = d * TRANS / (PERM + TRANS); x.os = (x.os || 0) + d - q; x.oq = (x.oq || 0) + q;
      x.f *= Math.exp(d - q); x.tr += q; x.price = x.f * Math.exp(x.tr);
    } else if (x.cls === 'stock') { x.f *= Math.exp(PERM * mv); x.tr += TRANS * mv; x.price = x.f * Math.exp(x.tr); }
    else if (x.cls === 'fx') {
      const lg = (PERM + TRANS) * mv;
      if (x.base === 'USD') M.U[x.quote] *= Math.exp(-lg); else if (x.quote === 'USD') M.U[x.base] *= Math.exp(lg); else { M.U[x.base] *= Math.exp(lg / 2); M.U[x.quote] *= Math.exp(-lg / 2); }
      for (const f of byCls('fx')) f.price = M.U[f.base] / M.U[f.quote];
    } else { const y = solveYield(x, x.price * Math.exp((PERM + TRANS) * mv)); x.idio += y - x.ytm; reprice(x); }
    x.liq = Math.max(0.25, x.liq / (1 + 0.6 * Q / p.D));
    const units = x.cls === 'fx' || x.cls === 'cmd' ? Q / (before * q2e(x)) : Q / unitVal({ cls: x.cls, price: before });
    x.dv += units; x.dt += Q;
    const k = x.c1[x.c1.length - 1]; if (k) { k[5] += units; k[2] = Math.max(k[2], extreme, x.price); k[3] = Math.min(k[3], extreme, x.price); }
    x.hi = Math.max(x.hi, extreme); x.lo = Math.min(x.lo, extreme);
    if (user) pushTS(x, vw, units, dir, true);
  } else {
    for (const { m, w } of members(x)) applyTrade(m, dir, Q * w, false);
    x.dv += Q / before; x.dt += Q; const k = x.c1[x.c1.length - 1]; if (k) k[5] += Q / before;
    if (user) pushTS(x, vw, Q / before, dir, true);
  }
  refreshAll();
}
export function recomputeDerived() {
  for (const x of all()) {
    if (x.cls === 'index') { let s = 0; for (const c of x.comp) s += c.c * I(c.id).price; x.price = s / x.divisor; }
    else if (x.cls === 'etf') { let s = 0; for (const c of x.comp) s += c.c * bpx(I(c.id)); x.nav = s * x.ff; x.price = x.nav * (1 + x.prem); }
    else if (x.cls === 'fund') { let s = 0; for (const c of x.comp) s += c.c * bpx(I(c.id)); x.nav = s * x.ff; x.price = x.nav; }
  }
}
export function refreshAll() {
  recomputeDerived();
  for (const x of all()) { const k = x.c1[x.c1.length - 1]; if (k) { k[2] = Math.max(k[2], x.price); k[3] = Math.min(k[3], x.price); k[4] = x.price; } x.lc = x.price; x.hi = Math.max(x.hi, x.price); x.lo = Math.min(x.lo, x.price); }
}

/* ---------- Welt erzeugen ---------- */
function isin(id, i) { return 'NX' + (id + '000000').slice(0, 6).toUpperCase() + String(1000 + i).slice(1) + ((i * 7) % 10); }
function blankStats(x) { x.c1 = []; x.cH = []; x.cD = []; x.ts = []; x.do = x.price; x.pc = x.price; x.hi = x.price; x.lo = x.price; x.dv = 0; x.dt = 0; x.lc = x.price; }
function addInst(x) { M.inst[x.id] = x; M.ids.push(x.id); blankStats(x); return x; }
function compOf(spec) {
  let w = {};
  const core = byCls('stock').filter(s => CORE.has(s.id));
  if (spec === 'ALLCAP') core.forEach(s => w[s.id] = s.shares * s.price);
  else if (spec === 'TECHCAP') core.filter(s => s.sector === 'tech' || s.sector === 'semi').forEach(s => w[s.id] = s.shares * s.price);
  else w = Object.assign({}, spec);
  const tot = Object.values(w).reduce((a, b) => a + b, 0); return Object.keys(w).map(id => ({ id, w: w[id] / tot }));
}
// Eigener ETF einer Spielerbank (Produkt-Fabrik): handelbar wie jeder ETF, NAV aus den Bestandteilen
export function addEtf(d) {
  const x = addInst({ id: d.id, cls: 'etf', name: d.name, ter: d.ter, sprd: 0.0008, adv: d.adv || 5e6, comp: d.comp, ff: 1, prem: 0, price: d.px, nav: d.px, desc: d.desc || '', isin: isin(d.id, 950 + M.ids.length), volA: 0.18, iss: d.iss });
  M.idsV = (M.idsV || 0) + 1; recomputeDerived(); return x;
}
// Legt alle definierten, aber noch fehlenden Produkte an (neue Welt oder Erweiterung eines gespeicherten Markts)
function buildMissing() {
  const added = [], has = id => !!M.inst[id], put = x => { addInst(x); added.push(x.id); return x; };
  STOCKS.forEach((d, i) => {
    const [sym, name, sector, px, sh, beta, vol, advPct, pe, dy, desc] = d; if (has(sym)) return;
    const shares = sh * 1e9, adv = advPct * shares * px;
    put({ id: sym, cls: 'stock', name, sector, shares, beta, vol, advPct, dy, desc, isin: isin(sym, i), f: px, tr: 0, liq: 1, price: px, eps: pe > 0 ? px / pe : -0.9, spr: clamp(0.00035 * Math.sqrt(1e9 / adv), 0.00004, 0.004), volA: vol, core: CORE.has(sym) });
  });
  if (!has('WELTIX')) {
    const core = byCls('stock').filter(s => CORE.has(s.id)), mcap = core.reduce((s, x) => s + x.shares * x.price, 0);
    put({ id: 'WELTIX', cls: 'index', name: 'WELTIX 24', comp: core.map(s => ({ id: s.id, c: s.shares })), divisor: mcap / 18452.37, price: 18452.37, volA: 0.17, isin: 'NX0WELTIX240', desc: 'Leitindex der NOVEX-Börse: 24 große Aktien des Handelsplatzes, gewichtet nach Marktkapitalisierung.' });
  }
  BONDS.forEach((d, i) => {
    const [id, name, issuer, cpn, md, rating, bp, advM, linked] = d; if (has(id)) return;
    const mat = Date.UTC(md[0], md[1] - 1, md[2], 17, 30), cds = []; for (let y = md[0]; y >= 2016; y--) cds.unshift(Date.UTC(y, md[1] - 1, md[2], 17, 30));
    const x = put({ id, cls: 'bond', name, issuer, cpn, mat, rating, sprBase: bp / 1e4, spr: bp / 1e4, z: 0, idio: 0, adv: advM * 1e6, linked, liq: 1, cds, tri: 100, matured: false, sprd: bp >= 300 ? 0.0025 : linked ? 0.0008 : 0.00015, isin: isin(id, 40 + i), price: 100, volA: 0.06 });
    reprice(x); blankStats(x); x.ci = x.cds.findIndex(c => c > M.t); x.volA = Math.max(0.01, x.mdur * 0.0095);
  });
  FXP.forEach((d, i) => {
    const [id, base, quote, advB, pips, vola] = d; if (has(id)) return;
    const price = M.U[base] / M.U[quote], pip = quote === 'JPY' ? 0.01 : 0.0001;
    put({ id, cls: 'fx', name: base + '/' + quote, base, quote, adv: advB * 1e9, pips, pip, dec: quote === 'JPY' ? 3 : 5, sigD: vola / Math.sqrt(TDY), sprd: pips * pip / 2 / price, liq: 1, price, volA: vola, isin: isin(id, 60 + i) });
  });
  CMDS.forEach((d, i) => {
    const [id, name, unit, px, vol, beta, sector, advB, hs, desc] = d; if (has(id)) return;
    put({ id, cls: 'cmd', cy: sector === 'crypto' ? 1 : 0, name, unit, sector, beta, vol, adv: advB * 1e9, sprd: hs, desc, isin: isin(id, 70 + i), f: px, tr: 0, liq: 1, price: px, volA: vol });
  });
  ETFS.forEach((d, i) => { if (has(d.id)) return; put({ id: d.id, cls: 'etf', name: d.name, ter: d.ter, sprd: d.sprd, adv: d.adv, comp: compOf(d.comp).map(c => ({ id: c.id, c: c.w * d.px / bpx(I(c.id)) })), ff: 1, prem: 0, price: d.px, nav: d.px, desc: d.desc, isin: isin(d.id, 80 + i), volA: 0.16 }); });
  FUNDS.forEach((d, i) => { if (has(d.id)) return; put({ id: d.id, cls: 'fund', name: d.name, aa: d.aa, ter: d.ter, av: d.av, type: d.type, comp: compOf(d.comp).map(c => ({ id: c.id, c: c.w * d.px / bpx(I(c.id)) })), ff: 1, price: d.px, nav: d.px, desc: d.desc, isin: isin(d.id, 110 + i), volA: d.type === 'Rentenfonds' ? 0.05 : 0.15, sprd: 0 }); });
  return added;
}
// Neue Aktie zur Laufzeit an die Börse bringen (Börsengang eines Spieler-Startups)
export function addStock(d) {
  const x = { id: d.id, cls: 'stock', name: d.name, sector: d.sector, shares: d.shares, beta: d.beta, vol: d.vol, advPct: d.advPct || 0.006, dy: 0, desc: d.desc || '', isin: isin(d.id, 900 + M.ids.length), f: d.price, tr: 0, liq: 1, price: d.price, eps: d.eps, spr: 0, volA: d.vol, core: false, sens: d.sens, player: d.player };
  x.spr = clamp(0.00035 * Math.sqrt(1e9 / Math.max(1e4, x.advPct * x.shares * x.price)), 0.00004, 0.004);
  addInst(x);
  const sg = SIG_S; x.idv = Math.sqrt(Math.max(0.01, x.vol * x.vol - Math.pow(x.beta * SIG_M, 2) - sg * sg)); x.var = VS * VS * (Math.pow(x.beta * SIG_M, 2) + sg * sg + x.idv * x.idv);
  return x;
}
// now: Berliner Ortszeit in ms (als UTC kodiert)
export function createWorld(now) {
  let t0 = dayStart(now) - DAY; while (!isTradingDay(t0)) t0 -= DAY; // letzter Handelstag vor heute
  const histEnd = (() => { let d = t0 - DAY; while (!isTradingDay(d)) d -= DAY; return d; })();
  M = { v: VERSION, t: t0 + OPEN_MIN * MIN, isOpen: true, lastClose: histEnd, lastCut: 0, eqMark: 0, nseq: 1, week: weekStart(t0), lv: 0, r: 0.0205, slope: 0.0085, U: { USD: 1, EUR: 1.0850, GBP: 1.2710, JPY: 1 / 152.4, CHF: 1.1360, AUD: 0.6540 }, inst: {}, ids: [], news: [] };
  const ids = buildMissing(); normalize(); recomputeDerived();
  genHistory(365, histEnd, ids);
  run('init');
  return M;
}
// Neue Produkte in einen laufenden Markt einfügen: Kurshistorie auf denselben Handelstagen wie der Bestand
function extendWorld(ids) {
  recomputeDerived();
  genHistory(365, null, ids);
  for (const id of ids) { const x = I(id); x.do = x.price; x.hi = x.price; x.lo = x.price; x.lc = x.price; }
  const nm = ids.map(id => I(id)).filter(x => x.cls !== 'bond').slice(0, 6).map(x => x.name).join(', ');
  addNews(`Neu an der NOVEX: ${ids.length} Produkte, darunter ${nm}`, 1);
}
function genHistory(N, lastDay, ids) {
  const want = new Set(ids), ref = M.inst.WELTIX, fresh = want.has('WELTIX');
  const dates = [];
  if (fresh) { let d = lastDay; while (dates.length < N) { if (isTradingDay(d)) dates.unshift(d); d -= DAY; } }
  else ref.cD.slice(-N).forEach(k => dates.push(k[0]));
  N = dates.length;
  if (N < 2) { for (const id of ids) I(id).pc = I(id).price; return; }
  const sd = 1 / Math.sqrt(TDY), pick2 = c => byCls(c).filter(x => want.has(x.id));
  const stocks = pick2('stock'), cmds = pick2('cmd'), bonds = pick2('bond');
  const lr = {}; [...stocks, ...cmds].forEach(s => lr[s.id] = [0]);
  const cur = { EUR: [0], GBP: [0], JPY: [0], CHF: [0], AUD: [0] }, rr = [0], ss = [0]; let lv = 0;
  const jump = x => Math.random() < 1 / 20 ? (Math.random() < 0.5 ? 1 : -1) * (0.01 + Math.abs(gauss()) * 0.025) * x.vol / 0.3 : 0;
  for (let i = 1; i < N; i++) {
    lv = clamp(lv * 0.5 + 0.24 * gauss(), -0.7, 1.6); const vm = Math.exp(lv), rm = 0.07 / TDY + SIG_M * VSH * sd * vm * heavy();
    const sec = {}; for (const k in SECTORS) sec[k] = SIG_S * VSH * sd * vm * gauss();
    const csec = {}; for (const k in CSECT) csec[k] = SIG_C * VSC * Math.sqrt(1.25) * sd * vm * gauss();
    for (const s of stocks) lr[s.id].push(lr[s.id][i - 1] + s.beta * rm + sec[s.sector] + s.idv * VSH * sd * vm * heavy() - 0.5 * s.var * 1.25 * vm * vm / TDY + jump(s));
    for (const s of cmds) lr[s.id].push(lr[s.id][i - 1] + s.beta * rm + csec[s.sector] + s.idv * VSC * Math.sqrt(1.25) * sd * vm * heavy() - 0.5 * s.var * 1.25 * vm * vm / TDY + jump(s));
    const e = 0.05 * sd * gauss();
    cur.EUR.push(cur.EUR[i - 1] + e + 0.04 * sd * gauss()); cur.GBP.push(cur.GBP[i - 1] + e + 0.05 * sd * gauss()); cur.CHF.push(cur.CHF[i - 1] + e + 0.04 * sd * gauss());
    cur.JPY.push(cur.JPY[i - 1] + 0.09 * sd * gauss() - 0.3 * rm); cur.AUD.push(cur.AUD[i - 1] + 0.08 * sd * gauss() + 0.4 * rm);
    rr.push(rr[i - 1] - 0.15 * rr[i - 1] / TDY + 0.009 * sd * gauss()); ss.push(ss[i - 1] - 0.3 * ss[i - 1] / TDY + 0.005 * sd * gauss());
  }
  const closes = {};
  for (const s of [...stocks, ...cmds]) { const a = lr[s.id], end = a[N - 1]; closes[s.id] = a.map(v => s.price * Math.exp(v - end)); }
  if (fresh) {
    const U = {}; for (const c in cur) { const a = cur[c], end = a[N - 1]; U[c] = a.map(v => M.U[c] * Math.exp(v - end)); }
    for (const f of byCls('fx')) closes[f.id] = dates.map((_, i) => (f.base === 'USD' ? 1 : U[f.base][i]) / (f.quote === 'USD' ? 1 : U[f.quote][i]));
  }
  const r0 = M.r, s0 = M.slope;
  for (const b of bonds) {
    const cl = [], dirt = [], paid = [];
    for (let i = 0; i < N; i++) {
      const t = dates[i] + 17.5 * 60 * MIN; M.r = r0 + rr[i] - rr[N - 1]; M.slope = s0 + ss[i] - ss[N - 1];
      const c = bondCalc(b, curve((b.mat - t) / YR) + b.spr, t); cl.push(c.clean); dirt.push(c.dirty);
      const pt = i ? dates[i - 1] + 17.5 * 60 * MIN : t - DAY; paid.push(b.cds.some(cd => cd > pt && cd <= t) ? b.cpn : 0);
    }
    M.r = r0; M.slope = s0;
    const tri = new Array(N); tri[N - 1] = 100; for (let i = N - 1; i > 0; i--) tri[i - 1] = tri[i] * dirt[i - 1] / (dirt[i] + paid[i]);
    b._tri = tri; const scl = b.price / cl[N - 1]; closes[b.id] = cl.map(v => v * scl);
  }
  // Schlusskurse bereits bestehender Produkte (für neue Körbe aus alten Bestandteilen)
  const old = {}, closeOf = id => closes[id] || old[id] || (old[id] = (() => { const x = I(id), mp = new Map(x.cD.map(k => [k[0], k[4]])); let last = x.price; return dates.map(t => (last = mp.has(t) ? mp.get(t) : last)); })());
  const usd = closeOf('EURUSD').map(v => 1 / v); // EUR je USD
  const hp = (id, i) => { const x = I(id); if (x.cls === 'bond') return x._tri ? x._tri[i] : x.tri * closeOf(id)[i] / x.price; if (x.cls === 'cmd') return closeOf(id)[i] * usd[i]; return closeOf(id)[i]; };
  for (const x of all()) {
    if (!want.has(x.id)) continue;
    if (x.cls === 'index') closes[x.id] = dates.map((_, i) => x.comp.reduce((s, c) => s + c.c * closeOf(c.id)[i], 0) / x.divisor);
    if (x.cls === 'etf' || x.cls === 'fund') closes[x.id] = dates.map((_, i) => x.comp.reduce((s, c) => s + c.c * hp(c.id, i), 0));
  }
  for (const x of all()) {
    if (!want.has(x.id)) continue;
    const c = closes[x.id], dv = x.volA * sd;
    const advU = x.cls === 'stock' ? x.advPct * x.shares : x.cls === 'bond' ? x.adv / (x.price / 100) : x.cls === 'cmd' ? x.adv / (x.price * q2e(x)) : (x.cls === 'fx' || x.cls === 'etf') ? x.adv / x.price : 0;
    x.cD = dates.map((t, i) => { const cl = c[i], o = i ? c[i - 1] * Math.exp(dv * 0.25 * gauss()) : cl; return [t, o, Math.max(o, cl) * Math.exp(Math.abs(gauss()) * dv * 0.5), Math.min(o, cl) * Math.exp(-Math.abs(gauss()) * dv * 0.5), cl, advU * Math.exp(0.35 * gauss())]; });
    x.pc = c[N - 1];
  }
  for (const b of bonds) delete b._tri;
}

/* ---------- Nachrichten ---------- */
// Strukturierte Nachricht: Schlagzeile, Einordnung, betroffene Werte, Kategorie, erwarteter Effekt
// cat: earn (Quartalszahlen) · macro (Makro & Zentralbank) · sector (Sektoren) · company (Unternehmen) · rumor (Gerücht)
export function addNews(txt, tone, ids, o = {}) {
  ids = ids ? (Array.isArray(ids) ? ids : [ids]) : [];
  M.news.unshift({ n: M.nseq++, t: M.t, txt, sub: o.sub || '', tone, ids, id: ids[0] || null, cat: o.cat || (ids.length ? 'company' : 'macro'), eff: o.eff === undefined ? null : o.eff, rumor: !!o.rumor, p: o.p === undefined ? null : o.p });
  if (M.news.length > 300) M.news.length = 300;
  run('news', M.news[0]);
}
// Grund für die heutige Kursbewegung merken („Warum bewegt sich der Kurs?“)
export function setWhy(x, txt, eff) { x.why = { t: M.t, txt, eff }; }
function cmdNews(x) {
  const pos = Math.random() < 0.5, mag = (0.01 + Math.abs(gauss()) * 0.025) * (x.vol / 0.3), t = CMDNEWS[x.id], j = pos ? mag : -mag;
  const txt = t ? pick(t[pos ? 0 : 1]) : `${x.name}: ${pos ? 'Preissprung' : 'Preisrutsch'}`;
  addNews(txt, pos ? 1 : -1, x.id, { cat: 'macro', eff: j, sub: `${x.name} reagiert mit etwa ${pct(j, 1)}.` }); setWhy(x, `${pct(j, 1)} – ${txt}`, j);
  return j;
}
export const bumpCmd = (id, f) => { const x = M.inst[id]; if (x) x.f *= f; };
function companyNews(x) {
  const pos = Math.random() < 0.5, mag = (0.01 + Math.abs(gauss()) * 0.025) * (x.vol / 0.3), j = pos ? mag : -mag, txt = pick(pos ? POSN : NEGN).replace('{n}', x.name);
  addNews(txt, pos ? 1 : -1, x.id, { eff: j, sub: pos ? 'Positive Unternehmensnachricht – Käufer greifen zu.' : 'Negative Unternehmensnachricht – Anleger verkaufen.' }); setWhy(x, `${pct(j, 1)} – ${txt}`, j);
  return j;
}
// Zufällige Konjunkturmeldungen (Zinsentscheide und Inflationsdaten kommen als feste Termine aus events.js)
function macroNews(sec) {
  return pick([
    () => { for (const c of ['EUR', 'GBP', 'CHF', 'JPY', 'AUD']) M.U[c] *= 0.997; addNews('Starke US-Arbeitsmarktdaten – Dollar gefragt', 0, ['EURUSD'], { cat: 'macro', eff: 0.002, sub: 'Der Dollar legt gegenüber allen Währungen zu. Euro-Anleger mit US-Werten profitieren.' }); return 0.002; },
    () => { M.lv += 0.45; M.U.CHF *= 1.006; M.U.JPY *= 1.008; bumpCmd('GOLD', 1.02); bumpCmd('BRNT', 1.03); addNews('Geopolitische Spannungen: Anleger flüchten in sichere Häfen', -1, ['GOLD', 'EURCHF'], { cat: 'macro', eff: -0.011, sub: 'Aktien geben nach, Gold, Franken und Yen sind gefragt. Die Schwankungen nehmen zu.' }); return -0.011; },
    () => { addNews('Einkaufsmanagerindizes deuten auf Abschwung hin', -1, [], { cat: 'macro', eff: -0.005, sub: 'Unternehmen bestellen weniger. Zyklische Werte wie Autos und Industrie leiden zuerst.' }); return -0.005; },
    () => { addNews('Konjunkturdaten überraschen positiv', 1, [], { cat: 'macro', eff: 0.006, sub: 'Die Wirtschaft läuft besser als gedacht – gut für Gewinne, aber mehr Zinsdruck.' }); return 0.006; },
    () => { sec.energy += 0.03; bumpCmd('BRNT', 1.06); bumpCmd('NGAS', 1.03); addNews('Ölpreis springt nach Förderkürzung um 6 %', 0, ['BRNT', 'EXXF', 'SHLL'], { cat: 'macro', eff: 0.06, sub: 'Ölkonzerne profitieren, Fluglinien und Chemie leiden unter höheren Kosten.' }); return -0.003; }
  ])();
}

export const HALT_MSG = 'Der Handel ist vom Betreiber vorübergehend ausgesetzt.';
// Volatilitätsunterbrechung abgeschafft: isHalted bleibt für ältere Spielstände; eine noch laufende Pause endet beim nächsten Takt mit der Auktion.
export const isHalted = x => !!(x && x.halt && x.halt > M.t);
export const haltMsg = x => `${x.name}: Der Handel wird gleich wieder aufgenommen.`;
function vuReopen(x) { const a = clamp(x.ha || 0, -0.4, 0.4); x.f *= Math.exp(a); x.price = x.f * Math.exp(x.tr); x.hr = 0; x.hn = 0; x.halt = 0; x.ha = 0; }
/* ---------- Zeitfortschritt ---------- */
// Bringt den Markt auf Berliner Ortszeit `target`. Live in Sekundenschritten, Nachholen in Minuten- bzw. 15-Minuten-Schritten.
export function advanceTo(target) {
  let guard = 0, steps = 0;
  while (M.t < target && guard++ < 400000) {
    if (weekStart(M.t) !== M.week) { const w = M.week; M.week = weekStart(M.t); ENV.week && ENV.week(w); }
    if (!M.isOpen) {
      const no = nextOpenFrom(M.t);
      if (no > target) { M.t = target; break; }
      M.t = no; if (weekStart(M.t) !== M.week) { const w = M.week; M.week = weekStart(M.t); ENV.week && ENV.week(w); }
      openDay(); continue;
    }
    const d0 = dayStart(M.t), closeT = d0 + CLOSE_MIN * MIN, cut = d0 + FUND_CUT * MIN;
    if (M.t >= closeT) { closeDay(); continue; }
    const rem = target - M.t;
    // Nachholen nach Pausen in gröberen Schritten (spart CPU); live in Sekundenschritten
    let dt = rem > 2 * DAY ? 15 * MIN - (M.t % (15 * MIN)) : rem > 3 * 3600000 ? 5 * MIN - (M.t % (5 * MIN)) : rem > MIN ? MIN - (M.t % MIN) : rem;
    dt = Math.min(dt, closeT - M.t, rem);
    if (M.t < cut && M.t + dt > cut) dt = cut - M.t;
    if (dt <= 0) dt = Math.min(MIN, rem);
    if (M.halt) M.t += dt; else step(dt); steps++; // Handelsstopp (Admin): Uhr läuft, Kurse stehen
    if (M.t >= cut && M.lastCut !== d0) { M.lastCut = d0; processFundOrders(); }
  }
  if (weekStart(M.t) !== M.week) { const w = M.week; M.week = weekStart(M.t); ENV.week && ENV.week(w); }
  return steps;
}
function step(dtMs) {
  const dm = dtMs / MIN, dy = dm * DT, sq = Math.sqrt(dy), sdm = Math.sqrt(dm);
  const rp = M.rp || { mu: 0.07, vol: 1, tilt: {} }, lvT = Math.log(rp.vol || 1); // Marktphase (events.js)
  M.lv = clamp(lvT + (M.lv - lvT) * Math.pow(0.996, dm) + 0.025 * Math.min(sdm, 4) * gauss(), -0.7, 1.6);
  const vm = Math.exp(M.lv), sec = {}; for (const k in SECTORS) sec[k] = SIG_S * VS * vm * sq * gauss() + (rp.tilt[k] || 0) * dy;
  let rm = rp.mu * dy + SIG_M * VS * vm * sq * heavy();
  if (Math.random() < dm / (SESSION * 6)) rm += macroNews(sec);
  const sret = {}, mod = minuteOfDay(M.t) - OPEN_MIN;
  const ushape = 0.55 + 0.9 * (Math.exp(-mod / 35) + Math.exp(-(SESSION - mod) / 35));
  const td = Math.pow(TD_BASE, dm), lq = 1 - Math.pow(0.96, dm), nzd = Math.pow(0.5, dm / SESSION);
  for (const x of all()) if (x.nz) x.nz = Math.abs(x.nz) < 1e-7 ? 0 : x.nz * nzd; // Netto-Handel verblasst
  for (const x of byCls('stock')) {
    let r = x.beta * rm + sec[x.sector] + x.idv * VS * vm * sq * heavy() - 0.5 * x.var * vm * vm * dy;
    if (Math.random() < dm / (SESSION * 30)) r += companyNews(x);
    if (x.halt) vuReopen(x); // Altlast: laufende Pause sofort beenden
    sret[x.id] = r; x.f *= Math.exp(r); x.tr *= td; x.liq += (1 - x.liq) * lq; x.price = x.f * Math.exp(x.tr);
  }
  const csec = {}; for (const k in CSECT) csec[k] = SIG_C * VSC * vm * sq * gauss() + (rp.tilt[k] || 0) * dy;
  for (const x of byCls('cmd')) {
    let r = x.beta * rm + csec[x.sector] + x.idv * VSC * vm * sq * heavy() - 0.5 * x.var * vm * vm * dy;
    if (Math.random() < dm / (SESSION * 20)) r += cmdNews(x);
    if (x.os || x.oq) { const o = Math.abs(x.os) < 1e-6 ? 0 : x.os * Math.pow(0.5, dm / (OV.days * SESSION)); r += o - x.os; x.os = o; x.oq = Math.abs(x.oq) < 1e-6 ? 0 : x.oq * td; } // Kursdruck aus Käufen und Verkäufen baut sich ab
    x.f *= Math.exp(r); x.tr *= td; x.liq += (1 - x.liq) * lq; x.price = x.f * Math.exp(x.tr);
  }
  const e = 0.05 * vm * sq * gauss();
  M.U.EUR *= Math.exp(e + 0.04 * vm * sq * gauss()); M.U.GBP *= Math.exp(e + 0.05 * vm * sq * gauss()); M.U.CHF *= Math.exp(e + 0.04 * vm * sq * gauss());
  M.U.JPY *= Math.exp(0.09 * vm * sq * gauss() - 0.3 * rm); M.U.AUD *= Math.exp(0.08 * vm * sq * gauss() + 0.4 * rm);
  for (const f of byCls('fx')) { f.price = M.U[f.base] / M.U[f.quote]; f.liq += (1 - f.liq) * lq; }
  M.r = clamp(M.r + 4 * ((M.lz === undefined ? 0.022 : M.lz + 0.002) - M.r) * dy + 0.006 * vm * sq * gauss(), -0.01, 0.12); // Marktzins folgt dem Leitzins
  M.slope = clamp(M.slope + 0.3 * (0.009 - M.slope) * dy + 0.005 * sq * gauss(), -0.03, 0.05);
  const idd = Math.pow(ID_BASE, dm);
  for (const b of byCls('bond')) {
    if (b.matured) continue;
    b.z = clamp(b.z - 0.5 * b.z * dy + 0.25 * sq * gauss() - 1.5 * (b.linked ? (sret[b.linked] || 0) : 0), -1.5, 2.5);
    b.spr = b.sprBase * Math.exp(b.z); b.idio *= idd; b.liq += (1 - b.liq) * lq;
    const od = b.dirty; reprice(b); b.tri *= b.dirty / od;
  }
  for (const x of byCls('etf')) { x.ff *= Math.exp(-x.ter * dy); x.prem = clamp(x.prem * Math.pow(0.85, dm) + 0.00012 * Math.min(sdm, 3) * gauss(), -0.004, 0.004); }
  for (const x of byCls('fund')) x.ff *= Math.exp(-x.ter * dy + x.av * vm * sq * gauss());
  recomputeDerived();
  const bucket = Math.floor(M.t / MIN) * MIN;
  for (const x of all()) {
    const o = x.lc, c = x.price, w = x.volA * sq * 0.6;
    const h = Math.max(o, c) * (1 + Math.abs(gauss()) * w), l = Math.min(o, c) * (1 - Math.abs(gauss()) * w);
    let v = 0;
    if (x.cls === 'stock') v = x.advPct * x.shares; else if (x.cls === 'bond' && !x.matured) v = x.adv / (x.price / 100); else if (x.cls === 'fx' || x.cls === 'cmd') v = x.adv / (x.price * q2e(x)); else if (x.cls === 'etf') v = x.adv / x.price;
    v *= dm / SESSION * ushape * vm * (x.vb || 1) * Math.exp(0.5 * gauss() - 0.125);
    if (x.cls === 'bond') v = Math.round(v / 1000) * 1000; else if (x.cls !== 'fx') v = Math.round(v);
    const k = x.c1[x.c1.length - 1];
    if (k && k[0] === bucket) { k[2] = Math.max(k[2], h); k[3] = Math.min(k[3], l); k[4] = c; k[5] += v; }
    else { x.c1.push([bucket, o, h, l, c, v]); if (x.c1.length > C1MAX) x.c1.splice(0, x.c1.length - C1MAX); }
    const hb = Math.floor(bucket / HOUR) * HOUR, cH = x.cH || (x.cH = []), kh = cH[cH.length - 1];
    if (kh && kh[0] === hb) { kh[2] = Math.max(kh[2], h); kh[3] = Math.min(kh[3], l); kh[4] = c; kh[5] += v; }
    else { cH.push([hb, o, h, l, c, v]); if (cH.length > CHMAX) cH.splice(0, cH.length - CHMAX); }
    x.lc = c; x.hi = Math.max(x.hi, h); x.lo = Math.min(x.lo, l); x.dv += v; x.dt += v * (x.cls === 'fx' || x.cls === 'cmd' ? x.price * q2e(x) : unitVal(x));
    if (v > 0 && x.cls !== 'index' && x.cls !== 'fund') { const dir = Math.random() < 0.5 ? 1 : -1; pushTS(x, c * marginal(x, dir, 0), Math.max(1, Math.round(v * (0.02 + Math.random() * 0.1))), dir, false); }
  }
  bondEvents();
  M.t += dtMs;
  processOrders(); checkDerivs();
  run('step', dtMs);
  const mark = Math.floor(M.t / (15 * MIN));
  if (mark !== M.eqMark) {
    M.eqMark = mark; const ix = M.inst.WELTIX ? M.inst.WELTIX.price : 0;
    for (const A of ENV.accounts()) {
      const TT = totals(A), T = TT.total; coreTw(A, TT); const cn = coreNav(A, TT); A.eq.push([M.t, r2(T), +unitNav(A, T).toFixed(4), +ix.toFixed(2), cn === null ? 0 : +cn.toFixed(4)]); if (A.eq.length > 1500) A.eq.splice(0, A.eq.length - 1500);
      weekMark(A, T); if (A.kind !== 'hold') run('mark', A, T); ENV.event(A, 'equity'); // Holdings: keine Stufen, Erfolge oder Challenges
    }
  }
}
function bondEvents() {
  for (const b of byCls('bond')) {
    if (b.matured) continue;
    while (b.ci < b.cds.length && M.t >= b.cds[b.ci]) {
      const last = b.ci === b.cds.length - 1;
      b.tri *= (b.dirty + b.cpn) / b.dirty;
      for (const A of ENV.accounts()) {
        const p = A.pos[b.id]; if (!p || p.qty <= 0 || !(b.cpn > 0)) continue;
        const c = r2(p.qty * b.cpn / 100); A.cash += c; A.realized += c; p.inc = r2((p.inc || 0) + c); book(A, 'cpn', c, b.name);
        logHist(A, { t: M.t, id: b.id, nm: b.name, side: 'Kupon', q: p.qty, px: b.cpn, amt: c, fee: 0, pnl: c });
        ENV.note(A, `Kuponzahlung ${b.name}: ${fmtE(c)}`, 'up'); ENV.event(A, 'coupon'); ENV.dirty(A);
      }
      b.ci++;
      if (last) {
        b.matured = true; b.tri *= 100 / b.dirty; reprice(b);
        for (const A of ENV.accounts()) {
          const p = A.pos[b.id];
          if (p && p.qty > 0) { const amt = p.qty, pnl = amt - p.cost; A.cash += amt; A.realized += pnl; logHist(A, { t: M.t, id: b.id, nm: b.name, side: 'Tilgung', q: p.qty, px: 100, amt, fee: 0, pnl }); delete A.pos[b.id]; ENV.note(A, `${b.name} getilgt – ${fmtE(amt)} zurückgezahlt`, 'up'); ENV.dirty(A); }
          for (const o of A.orders) if (o.iid === b.id && isOpen(o)) { o.status = 'gestrichen'; o.note = 'Anleihe getilgt'; ENV.dirty(A); }
        }
        addNews(`${b.name} wurde zu 100 % getilgt`, 0, b.id);
      }
    }
  }
}
function closeDay() {
  const today = dayStart(M.t);
  for (const x of all()) { x.cD.push([today, x.do, Math.max(x.hi, x.price), Math.min(x.lo, x.price), x.price, x.dv]); if (x.cD.length > CDMAX) x.cD.splice(0, x.cD.length - CDMAX); }
  for (const A of ENV.accounts()) for (const o of A.orders) if (isOpen(o) && o.val === 'day' && o.type !== 'fund') { o.status = 'verfallen'; o.note = 'Tagesgültigkeit abgelaufen'; ENV.dirty(A); }
  M.isOpen = false; M.lastClose = today;
  run('close');
}
function openDay() {
  const days = Math.max(1, Math.round((dayStart(M.t) - M.lastClose) / DAY));
  const on = Math.sqrt(0.25 * days / TDY), vm = Math.exp(M.lv), rm = SIG_M * VS * vm * on * heavy();
  for (const x of byCls('stock')) { let r = x.beta * rm + Math.sqrt(Math.pow(SIG_S, 2) + x.idv * x.idv) * VS * vm * on * heavy() - 0.5 * x.var * vm * vm * on * on; if (Math.random() < 0.03 * Math.min(days, 5)) r += companyNews(x); x.f *= Math.exp(r); x.tr = 0; x.liq = 1; x.price = x.f; }
  for (const x of byCls('cmd')) { let r = x.beta * rm + Math.sqrt(SIG_C * SIG_C + x.idv * x.idv) * VSC * vm * on * heavy() - 0.5 * x.var * vm * vm * on * on; if (Math.random() < 0.03 * Math.min(days, 5)) r += cmdNews(x); x.f *= Math.exp(r); x.tr = 0; x.oq = 0; x.liq = 1; x.price = x.f; }
  const e = 0.05 * on * gauss();
  M.U.EUR *= Math.exp(e + 0.04 * on * gauss()); M.U.GBP *= Math.exp(e + 0.05 * on * gauss()); M.U.CHF *= Math.exp(e + 0.04 * on * gauss());
  M.U.JPY *= Math.exp(0.09 * on * gauss()); M.U.AUD *= Math.exp(0.08 * on * gauss() + 0.4 * rm);
  for (const f of byCls('fx')) { f.price = M.U[f.base] / M.U[f.quote]; f.liq = 1; }
  M.r = clamp(M.r + 0.009 * on * gauss(), -0.01, 0.12);
  for (const b of byCls('bond')) if (!b.matured) { const od = b.dirty; reprice(b); b.tri *= b.dirty / od; b.liq = 1; }
  for (const x of all()) if (x.vb) x.vb = x.vb > 1.05 ? 1 + (x.vb - 1) * 0.3 : 0;
  run('gap', days); // Marktphase, Quartalszahlen, Dividenden – wirken als Eröffnungslücke
  recomputeDerived();
  overnightDerivs(days);
  for (const x of all()) { if (x.halt) { x.f *= Math.exp(clamp(x.ha || 0, -0.4, 0.4)); x.price = x.f * Math.exp(x.tr || 0); x.halt = 0; x.ha = 0; } if (x.hn || x.hr) { x.hn = 0; x.hr = 0; } x.pc = x.cD.length ? x.cD[x.cD.length - 1][4] : x.price; x.do = x.price; x.hi = x.price; x.lo = x.price; x.dv = 0; x.dt = 0; x.lc = x.price; }
  M.isOpen = true;
  bondEvents();
  run('open', days); // Zinsen, Festgeld, Sparpläne
  updateFactors(); M.dxDirty = 1; checkDerivs();
}

/* ---------- Konto ---------- */
export const feeRateOf = A => (A && TIERS[A.tier || 0] ? TIERS[A.tier || 0].feeRate : FEE_RATE) * (ENV.brokerMul && A ? ENV.brokerMul(A) : 1); // Broker-Stufen senken die Gebühr (broker.js)
export const fee = (amt, A) => Math.max(FEE_MIN, amt * feeRateOf(A));
export const isOpen = o => o.status === 'offen' || o.status === 'teilausgeführt';
export const CCYS = ['USD', 'CHF', 'GBP']; // Fremdwährungskonten
export const ccyEur = c => c === 'EUR' ? 1 : M.U[c] / M.U.EUR;
export function newAccount(uid, name, cash) {
  return normalizeAccount({ uid, name, cash, start: cash, mig: 1, // mig: Geld-Migration ×100 (scale.js) – neue Konten starten schon auf dem neuen Niveau
     pos: {}, derivs: [], orders: [], hist: [], realized: 0, seq: 1, eq: [], lic: 0, lux: {}, ach: {}, bonus: { day: 0, streak: 0 }, stats: { trades: 0, limitFills: 0 }, week: { k: 0, start: cash, flow: 0, trades: 0, u0: 100 }, reliefT: 0, created: M ? M.t : 0, tw: { u: cash / 100 } });
}
// Fehlende Felder älterer Konten ergänzen (Migration)
export function normalizeAccount(A) {
  const d = (k, v) => { if (A[k] === undefined || A[k] === null) A[k] = v; };
  if (!Number.isFinite(A.cash)) A.cash = 0; // NaN/Infinity würden sonst beim Speichern zu null
  d('fxc', { USD: 0, CHF: 0, GBP: 0 }); d('fxCost', { USD: 0, CHF: 0, GBP: 0 }); d('fxAcc', { USD: 0, CHF: 0, GBP: 0 });
  d('agg', { div: 0, int: 0, cpn: 0, prize: 0, fee: 0, pnl: 0, fx: 0, debt: 0 }); d('flows', []);
  d('drip', false); d('credit', false); d('plans', []); d('deps', []); d('intAcc', 0); d('intMonth', 0);
  d('tier', 0); d('tierMax', 0); d('stats', { trades: 0, limitFills: 0 }); if (A.stats.plans === undefined) A.stats.plans = 0;
  d('ath', 0); d('pe', []); d('loans', []); d('mc', null); d('votes', {}); d('auto', []); d('feed', []); d('venture', null); d('nf', []); d('nfr', 0); d('watch', []); d('vh', []);
  if (!A.tw || !(A.tw.u > 0)) { let T = A.cash; for (const id in A.pos) if (M && M.inst[id]) T += posValue(id, A.pos[id]); A.tw = { u: Math.max(T, 1) / 100 }; }
  if (ENV.normAcct) ENV.normAcct(A); // Hausbank-Felder (deposit.js)
  return A;
}
/* ---------- Benachrichtigungen: dauerhafter Verlauf (max. 30) für alles, was ohne eigenes Zutun passiert ---------- */
export const NF_KINDS = { risk: 'Risiko', order: 'Orders', money: 'Erträge', venture: 'Startup', info: 'Sonstiges' };
export function noteKind(msg, tone) {
  const m = String(msg);
  if (/Margin Call|Notverkauf|Knock-out|wertlos|insolvent|Zwangsschließung|Warnung|Frist|Liquidation|Bußgeld|Aufsicht|Manipulation/i.test(m)) return 'risk';
  if (/Startup|Board|Gründer/.test(m)) return 'venture';
  if (/ausgeführt|Order|Stopp|Stop-Loss|Take-Profit|Fondskauf|Fondsverkauf|ausgelöst|Fälligkeit|Teilausführung|gestrichen/.test(m)) return 'order';
  if (tone === 'div' || /Dividende|Kupon|Zins|Prämie|Bonus|Tilgung/.test(m)) return 'money';
  return 'info';
}
export function pushNf(A, msg, tone, k) {
  if (!A.nf) A.nf = [];
  A.nf.unshift({ t: M.t, m: String(msg).slice(0, 260), o: tone || '', k: k || noteKind(msg, tone) });
  if (A.nf.length > 30) A.nf.length = 30;
}
export const nfUnread = A => (A.nf || []).filter(n => n.t > (A.nfr || 0)).length;
export function logHist(A, h) { if (!h.spr) delete h.spr; if (!h.imp) delete h.imp; A.hist.unshift(h); if (A.hist.length > 300) A.hist.length = 300; if (h.fee || h.spr || h.imp) tcAdd(A, h.t || M.t, h.fee || 0, h.spr || 0, h.imp || 0); }
// Handelskosten je Kalendermonat (Gebühr, Spread, Marktwirkung): A.tc = { m, c: [aktueller Monat], pm, p: [Vormonat] } – O(1), kein eigener Speicherzugriff
const monKey = t => { const d = new Date(t); return d.getUTCFullYear() * 12 + d.getUTCMonth(); };
function tcAdd(A, t, f, sp, im) {
  const m = monKey(t); let c = A.tc;
  if (!c || c.m !== m) { const old = c; c = A.tc = { m, c: [0, 0, 0], pm: m - 1, p: old && old.m === m - 1 ? old.c : [0, 0, 0] }; }
  c.c[0] = r2(c.c[0] + f); c.c[1] = r2(c.c[1] + sp); c.c[2] = r2(c.c[2] + im);
}
// Kosten diesen und letzten Monat – nur Daten, die wirklich aus genau diesen Monaten stammen (Monat ohne Trades → 0)
export function tradeCosts(A, t = M.t) {
  const m = monKey(t), c = A && A.tc, z = [0, 0, 0];
  if (!c) return { cur: z, prev: z };
  return { cur: c.m === m ? c.c : z, prev: c.m === m - 1 ? c.c : c.m === m && c.pm === m - 1 ? c.p : z };
}
// Aufteilung der Kosten gegenüber dem fairen Wert: Spread-Anteil (höchstens die Gesamtkosten), Rest = Marktwirkung
export const costSplit = (total, spr) => { total = Math.max(0, total || 0); const s = Math.min(total, Math.max(0, spr || 0)); return { spr: r2(s), imp: r2(total - s) }; };
// Geldfluss-Buch: Dividenden, Zinsen, Kupons, Prämien, Gebühren, realisierte Gewinne, Währung, Kreditzinsen
export function book(A, cat, amt, txt) {
  if (!A.agg) normalizeAccount(A);
  A.agg[cat] = (A.agg[cat] || 0) + amt;
  A.flows.unshift({ t: M.t, cat, amt: r2(amt), txt: txt || '' }); if (A.flows.length > 300) A.flows.length = 300;
  if (cat === 'venture' && amt) coreFlow(A, amt); // Geld zwischen Privatvermögen und Startup/Bank: keine Portfolio-Rendite
}
// Anteilswert für zeitgewichtete Rendite (Ein- und Auszahlungen verfälschen die Performance nicht)
// Wochenliga risikobereinigt: Höchststand (pk) und größter Rückgang (dd) des Anteilswerts seit Montag – O(1) je 15-Minuten-Marke.
// Basis ist unitNav: Ein-/Auszahlungen und neutrale Flüsse (z. B. Startup-Deals) erzeugen keinen Rückgang.
export const LEAGUE_DD_MIN = 0.02;
export function weekMark(A, T) {
  const w = A.week; if (!w) return; const u = unitNav(A, T); if (!(u > 0)) return;
  if (!(w.pk > 0)) { // Altstand: aus den Verlaufspunkten dieser Woche nachziehen
    const t0 = weekStart(M.t); let pk = 0, dd = 0;
    for (const e of A.eq || []) { if (e[0] < t0 || !(e[2] > 0)) continue; if (e[2] > pk) pk = e[2]; else dd = Math.max(dd, 1 - e[2] / pk); }
    w.pk = pk || u; w.dd = +dd.toFixed(4);
  }
  if (u > w.pk) w.pk = +u.toFixed(4); else { const d = 1 - u / w.pk; if (d > (w.dd || 0)) w.dd = +d.toFixed(4); }
}
// Zeitgewichtet über den Anteilswert (u0 = Anteilswert zu Wochenbeginn): Ein- und Auszahlungen verändern die Rendite nicht, auch nicht über eine kleine Startbasis.
// Altstände ohne u0 rechnen bis zum nächsten Wochenwechsel mit der bisherigen Formel, bezogen auf Startwert plus Zuflüsse.
export const weekPerf = (A, T) => { const w = A.week; if (!w) return 0; if (w.u0 > 0) return unitNav(A, T) / w.u0 - 1; return w.start > 0 ? (T - w.flow - w.start) / Math.max(w.start, w.start + w.flow) : 0; };
export function weekDD(A, T) { const w = A.week; if (!w || !(w.pk > 0)) return w && w.dd || 0; const u = unitNav(A, T); return Math.max(w.dd || 0, u > 0 ? 1 - u / w.pk : 0); }
// Liga-Score: Rendite ÷ größter Rückgang (mind. 2 %). Verluste bleiben als negative Rendite stehen (kein Preisgeld).
export function leagueScore(A, T) { const r = weekPerf(A, T); return r > 0 ? r / Math.max(weekDD(A, T), LEAGUE_DD_MIN) : r; }
export const unitNav = (A, T) => { const v = T === undefined ? totals(A).total : typeof T === 'object' ? T.total : T; return A.tw && A.tw.u > 0 && isFinite(v) ? v / A.tw.u : 100; };
export function extFlow(A, X) { // nach der Buchung aufrufen
  const T = totals(A).total, before = (T - X) / A.tw.u;
  if (before > 1e-6) A.tw.u += X / before; else { A.tw.u = Math.max(T, 1) / 100; if (A.week && A.week.u0 > 0) { A.week.u0 = 100; A.week.pk = 100; } } // Neustart der Anteilsrechnung
  coreFlow(A, X);
}
/* Portfolio-Rendite ohne Startup und Bank: eigene Anteilsrechnung (A.tw2) auf das Vermögen ohne Startup- und Bankwert.
   Geld zwischen Privatvermögen und Startup/Bank (Gründung, Einlagen, Gehalt, Secondary, Exit, Dividende der Bank) zählt als Ein-/Auszahlung, nicht als Gewinn.
   Konten ohne Startup und Bank übernehmen die Gesamtrechnung (gleiche Historie); sonst beginnt die Messung beim ersten Aufruf (t0). */
export const coreValue = T => T.total - (T.vent || 0) - (T.bank || 0);
function coreTw(A, T) {
  if (A.tw2 && A.tw2.u > 0) return A.tw2; if (!A.eq || !A.tw) return null; // nur echte Konten
  const C = coreValue(T || totals(A));
  A.tw2 = !A.venture && !A.bk ? { u: A.tw.u, t0: 0 } : { u: Math.max(C, 1) / 100, t0: M.t };
  return A.tw2;
}
export const coreNav = (A, T) => { const w = A.tw2; if (!w || !(w.u > 0)) return null; const C = coreValue(T || totals(A)); return isFinite(C) ? C / w.u : null; };
export function coreFlow(A, X) { // nach der Buchung aufrufen
  if (!X || !A.eq) return; const T = totals(A), w = coreTw(A, T); if (!w) return;
  const C = coreValue(T), before = (C - X) / w.u;
  if (before > 1e-6) w.u += X / before; else { w.u = Math.max(C, 1) / 100; w.t0 = M.t; }
}
// Merkliste: höchstens 60 Wertpapiere, Reihenfolge = zuletzt hinzugefügt zuerst
export function watchSet(A, id, on) {
  const x = M.inst[id]; if (on && !x) return 'Dieses Wertpapier lässt sich nicht merken.';
  const w = (A.watch || []).filter(k => k !== id); if (on) { if (w.length >= 60) return 'Die Merkliste ist voll (höchstens 60 Werte).'; w.unshift(id); }
  A.watch = w; ENV.dirty(A); return null;
}
export function reservedCash(A, exceptId) {
  let r = 0;
  for (const o of A.orders) {
    if (!isOpen(o) || o.id === exceptId || o.side !== 'buy' || o.type === 'fund') continue;
    const x = I(o.iid), rem = o.qty - o.filled, px = o.type === 'limit' || o.type === 'stoplimit' ? o.limit : o.stop * 1.05;
    const amt = rem * settleVal(x, px); r += amt + fee(amt, A);
  }
  return r;
}
export function reservedUnits(A, iid, exceptId) { let r = 0; for (const o of A.orders) if (isOpen(o) && o.id !== exceptId && o.side === 'sell' && o.iid === iid) r += o.type === 'fund' ? o.qty : o.qty - o.filled; return r; }
// Beleihungsquote (Loan-to-Value) je Wertpapier: sichere Anlagen hoch, schwankende niedrig
const RT_LTV = [1, 1, 1, 1, 1, 1, 1, 0.95, 0.9, 0.85, 0.75, 0.7, 0.6, 0.5, 0.45, 0.35, 0.2, 0]; // Beleihungs-Multiplikator nach Rating (rating.js)
export function ltvOf(x) { const b = ltvBase(x), r = x && x.cls === 'stock' && M.x2 && M.x2.rt ? M.x2.rt[x.id] : undefined; return r === undefined ? b : b * RT_LTV[r]; }
function ltvBase(x) {
  if (!x || x.delisted) return 0;
  if (x.player) return 0.55; // börsennotiertes Spieler-Startup: Standard-Beleihung ab dem Börsengang
  if (x.cls === 'bond') {
    if (x.matured) return 0; const r = x.rating || '', ig = /^A/.test(r), bbb = /^BBB/.test(r);
    if (!x.linked) return r === 'AAA' ? 0.85 : ig ? 0.8 : bbb ? 0.65 : 0.4; // Staatsanleihen
    return ig ? 0.7 : bbb ? 0.6 : 0.35;                                  // Unternehmensanleihen
  }
  if (x.cls === 'cmd') return x.cy ? 0 : x.sector === 'prec' ? 0.6 : 0.4; // physische Rohstoffe beleihbar, Krypto nicht
  if (x.cls === 'etf') { const c = x.comp.map(k => M.inst[k.id]).filter(Boolean); if (c.length && c.every(k => k.cls === 'bond')) return 0.8; if (c.length && c.every(k => k.cls === 'cmd')) return 0.5; return c.length >= 8 ? 0.7 : 0.6; }
  if (x.cls === 'fund') return x.type === 'Rentenfonds' ? 0.75 : x.type === 'Mischfonds' ? 0.65 : x.type === 'Rohstofffonds' ? 0.45 : 0.6;
  if (x.cls === 'stock') { const mcap = x.shares * x.price; if (x.vol >= 0.9) return 0; if (x.vol >= 0.6 || mcap < 1e9) return mcap < 5e8 ? 0.15 : 0.25; if (x.core && mcap >= 5e10 && x.vol <= 0.4) return 0.55; return 0.45; }
  return 0;
}
export const LTV_FX = 0.9, LTV_DEP = 0.95;
// Beleihungswert: Summe aus Wert × Beleihungsquote (Wertpapiere, Fremdwährung, Festgeld)
export function lombardValue(A) {
  let v = 0; for (const id in A.pos) { const x = M.inst[id]; if (x) v += posValue(id, A.pos[id]) * ltvOf(x); }
  return v + fxValue(A) * LTV_FX + depValue(A) * LTV_DEP + (ENV.ventLV ? ENV.ventLV(A) : 0) + (ENV.propLV ? ENV.propLV(A) : 0); // Startup: 0–20 % je Phase; Immobilien: 50 % (prop.js)
}
// Aus dem Wertpapierkredit umgewandelte Übernahmekredite (col, ma.js) belegen ihre Sicherheiten weiter, sonst ließe sich dasselbe Depot mehrfach beleihen
export const lienOf = A => (A.loans || []).reduce((s, l) => s + (l.col ? l.amt : 0), 0);
export const creditLimit = A => (A.credit ? Math.max(0, lombardValue(A) - lienOf(A)) : 0);
export const creditRate = A => (M.lz === undefined ? M.r : M.lz) + ((TIERS[A.tierMax || 0] || TIERS[0]).margin ?? 0.03) + (A.kind === 'hold' ? HOLD_CREDIT_ADD : 0); // Holdings: Aufschlag
// Eigene Unternehmen: Eigenkapitalwert = operativer Gewinn × Bewertungsmultiple − Schulden (nie negativ)
export const coEbit = co => co.rev * co.m;
// Kapitalerhöhung: neue Aktien an einen Mehrheitseigner nie unter dem aktuellen Börsenkurs (Schutz der übrigen Aktionäre)
export function issueShares(x, n, px, holderShare) { if (!(n > 0) || !(px > 0)) return 'Ungültige Kapitalerhöhung.'; if (holderShare > 0.5 && px < x.price) return `Neue Aktien an den Mehrheitseigner nur zum Börsenkurs (mindestens ${x.price.toFixed(2)} €).`; x.shares += n; return null; }
export const coValue = co => Math.max(0, coEbit(co) * co.mult - co.debt + (co.cash || 0)); // inkl. Firmenkasse (peops.js)
export const peValue = A => (A.pe || []).reduce((s, co) => s + coValue(co), 0);
export const loanTotal = A => (A.loans || []).reduce((s, l) => s + l.amt, 0);
// Verfügbar = Cash (+ Kreditrahmen) − für offene Kauforders reserviert. noCredit: nur eigenes Geld (z. B. für Hebelprodukte)
export const availCash = (A, exceptId, noCredit) => A.cash - (A.shorts ? shortLock(A) : 0) + (noCredit ? 0 : creditLimit(A)) - reservedCash(A, exceptId) - (ENV.hbLock ? ENV.hbLock(A) : 0); // Erlöse aus Leerverkäufen + Sicherheitsmarge sind gesperrt

/* ---------- Leerverkäufe mit Wertpapierleihe (G1) ----------
   A.shorts = { id: { q, c (erhaltener Nettoerlös), t0, fee (gezahlte Leihgebühr), rz } }. Der Erlös bleibt als Sicherheit gesperrt,
   dazu eine Marge von 30–60 % (je nach Schwankung). Gemeinsame Regel mit dem Wertpapierkredit: effektive Schuld = Sperre − Guthaben,
   gedeckt durch den Beleihungswert – darüber greifen Margin Call und Zwangseindeckung (credit.js). Leihpool je Wert: 10 % der Aktien. */
export const SHORT = { mrMin: 0.3, mrMax: 0.6, im: 0.2, cap: 0.1, base: 0.005, etf: 0.003, htb: 0.3, maxRate: 0.5, lic: 1 };
export const shortMR = x => clamp(0.2 + (x.vol || 0.3), SHORT.mrMin, SHORT.mrMax);
export function shortValue(A) { let v = 0; for (const id in A.shorts) { const x = M.inst[id]; if (x) v += A.shorts[id].q * x.price; } return v; }
export function shortLock(A) { let v = 0; for (const id in A.shorts) { const x = M.inst[id]; if (x) v += A.shorts[id].q * x.price * (1 + shortMR(x)); } return v; }
export const lentQ = x => (M.sl && M.sl[x.id]) || 0;
export const lendPool = x => x.shares > 0 ? x.shares * SHORT.cap : Infinity; // ETFs: neue Anteile lassen sich jederzeit schaffen – kein knapper Pool
export const lendUtil = x => { const P = lendPool(x); return isFinite(P) ? lentQ(x) / Math.max(1, P) : 0; };
export const lendRate = x => Math.min(SHORT.maxRate, (x.cls === 'etf' ? SHORT.etf : SHORT.base) + SHORT.htb * lendUtil(x) ** 2); // p. a., steigt mit der Auslastung des Leihpools
export const lendLeft = x => Math.max(0, lendPool(x) - lentQ(x));
export const shortNeed = (x, amt) => amt * (shortMR(x) + SHORT.im); // freies Guthaben für einen neuen Leerverkauf (Anfangsmarge)
export function shortable(A, x) {
  if (!x || !(x.cls === 'stock' || x.cls === 'etf') || x.matured || x.delisted) return 'Leerverkäufe gibt es nur für Aktien und ETFs.';
  if ((A.lic || 0) < SHORT.lic) return needLic(() => true, 'Leerverkäufe', SHORT.lic);
  if (x.player && x.player === A.uid) return 'Leerverkauf des eigenen Unternehmens ist nicht erlaubt (Insider).';
  if (A.pos[x.id] && A.pos[x.id].qty > 0) return 'Du hältst diese Aktie – verkaufe zuerst deinen Bestand.';
  if (!(lendLeft(x) > 0)) return 'Keine Leihe verfügbar: Der Leihpool für diesen Wert ist ausgeschöpft.';
  return null;
}
const SHORTED = (A, id) => A.shorts && A.shorts[id] ? A.shorts[id].q : 0;
export function reservedCover(A, iid, exceptId) { let r = 0; for (const o of A.orders) if (isOpen(o) && o.id !== exceptId && o.side === 'cover' && o.iid === iid) r += o.qty - o.filled; return r; }
// Buchung eines Leerverkaufs (short) bzw. einer Eindeckung (cover) – Gegenstück zum Kauf/Verkauf im Depot
function shortBook(A, x, side, e) {
  const S = A.shorts || (A.shorts = {}), sl = M.sl || (M.sl = {});
  if (side === 'short') { A.cash += e.total; const s = S[x.id] || (S[x.id] = { q: 0, c: 0, t0: M.t, fee: 0 }); s.q = +(s.q + e.q).toFixed(6); s.c += e.total; sl[x.id] = +((sl[x.id] || 0) + e.q).toFixed(6); return null; }
  const s = S[x.id], c = s.c * e.q / s.q, pnl = c - e.total; A.cash -= e.total; s.q = +(s.q - e.q).toFixed(6); s.c -= c; s.rz = r2((s.rz || 0) + pnl); A.realized += pnl; book(A, 'pnl', pnl, `${x.name} (Leerverkauf)`);
  sl[x.id] = +Math.max(0, (sl[x.id] || 0) - e.q).toFixed(6); if (s.q <= 1e-9) delete S[x.id]; if (!(sl[x.id] > 1e-9)) delete sl[x.id]; return pnl;
}
// Eindeckung ohne Börse zu festem Preis (Übernahme, Delisting, Rückruf nach Börsenschluss)
export function settleShort(A, id, px, label) {
  const s = A.shorts && A.shorts[id]; if (!s) return 0; const x = M.inst[id], amt = r2(s.q * px), pnl = s.c - amt;
  A.cash -= amt; A.realized += pnl; book(A, 'pnl', pnl, `${x ? x.name : id} (${label})`);
  logHist(A, { t: M.t, id, nm: x ? x.name : id, side: label, q: s.q, px, amt, fee: 0, pnl });
  if (M.sl) { M.sl[id] = Math.max(0, (M.sl[id] || 0) - s.q); if (!(M.sl[id] > 1e-9)) delete M.sl[id]; }
  delete A.shorts[id]; ENV.dirty(A); return pnl;
}
export function posValue(id, p) { const x = I(id); return x.cls === 'bond' ? p.qty * (x.price + x.acc) / 100 : x.cls === 'cmd' ? p.qty * x.price * q2e(x) : p.qty * x.price; }
export function luxValue(A) { let v = 0; for (const it of LUX) v += (A.lux[it.id] || 0) * it.price * LUX_BUYBACK; return v; }
export function fxValue(A) { let v = 0; if (A.fxc) for (const c of CCYS) v += (A.fxc[c] || 0) * ccyEur(c); return v; }
export function depValue(A) { let v = 0; if (A.deps) for (const d of A.deps) v += d.amt + d.amt * d.rate * Math.max(0, Math.min(M.t, d.end) - d.start) / YR; return v; }
export function totals(A) {
  let sec = 0, der = 0, pend = 0;
  for (const id in A.pos) sec += posValue(id, A.pos[id]);
  if (A.co) for (const c of A.co) if (c.k === 'r') { const x = M.inst[c.x]; if (x) sec += Math.max(0, x.price - c.S) * c.q; } // Bezugsrechte (corp.js)
  for (const p of A.derivs) der += derivValue(p);
  for (const o of A.orders) if (o.type === 'fund' && isOpen(o) && o.side === 'buy') pend += o.amount;
  const lux = luxValue(A), fxv = fxValue(A), dep = depValue(A), pe = peValue(A), loans = loanTotal(A), pl = ENV.plTotal ? ENV.plTotal(A) : 0, lomb = Math.max(0, -A.cash), vent = ENV.ventVal ? ENV.ventVal(A) : 0, bank = ENV.bankVal ? ENV.bankVal(A) : 0, hold = ENV.holdVal ? ENV.holdVal(A) : 0, ext = ENV.extVal ? ENV.extVal(A) : 0, prop = ENV.propVal ? ENV.propVal(A) : 0, gd = ENV.gdVal ? ENV.gdVal(A) : 0; // gd: eigene Einlage in der Gildenkasse (guild.js)
  // hold: Anteile an Holdings (holding.js)
  const shv = A.shorts ? shortValue(A) : 0; // Leerverkäufe: Rückgabepflicht zum aktuellen Kurs (Verbindlichkeit)
  const cashAll = A.cash + fxv + dep + pend; // Verrechnungskonto, Fremdwährung, Festgeld, unterwegs
  return { cash: A.cash, fxv, dep, sec, der, pend, lux, pe, loans, lomb, invested: sec + der, cashAll, pl, debt: lomb + loans + pl, gross: Math.max(0, A.cash) + sec + der + pend + lux + fxv + dep + pe + vent + bank + hold + ext + prop + gd, vent, bank, hold, ext, prop, gd, liquid: A.cash + sec + der + pend + fxv + dep - shv + ext, shv, total: A.cash + sec + der + pend + lux + fxv + dep + pe + vent + bank + hold + ext + prop + gd - loans - pl - shv }; // ext: Zusatzwerte aus ENV.extVal (strat.js: Optionsstrategien, cmdx.js: Futures)
}
// Aktien und ETFs auch in Bruchstücken (4 Nachkommastellen), Anleihen in 1.000-€-Schritten
export function roundQty(x, q) { if (!(q > 0)) return 0; if (x.cls === 'bond') return Math.floor(q / 1000 + 1e-6) * 1000; if (x.cls === 'fund') return Math.floor(q * 1e6 + 1e-6) / 1e6; return Math.floor(q * 1e4 + 1e-6) / 1e4; }
const lotOf = x => (x.cls === 'bond' ? 1000 : 1e-4);
export function estimateExchange(x, side, qty, limitPx, A, noFee) {
  const dir = side === 'buy' || side === 'cover' ? 1 : -1, uv = unitVal(x), qReq = roundQty(x, qty);
  let Q = qReq * uv, capped = false, limited = false;
  const qm = maxQ(x); if (Q > qm) { Q = qm; capped = true; }
  if (limitPx > 0) { const ql = qAtLimit(x, dir, limitPx); if (ql < Q) { Q = ql; limited = true; } }
  const q = capped || limited ? Math.min(qReq, roundQty(x, Q / uv)) : qReq;
  if (q <= 0) return { q: 0, capped, limited };
  const Qr = q * uv, ratio = avgRatio(x, dir, Qr), px = x.price * ratio, amount = q * settleVal(x, px), f = noFee ? 0 : fee(amount, A);
  const midAmt = q * settleVal(x, x.price), sprAmt = q * settleVal(x, x.price * marginal(x, dir, 0)), cs = costSplit(Math.abs(amount - midAmt), Math.abs(sprAmt - midAmt));
  return { q, px, amount, fee: f, total: dir > 0 ? amount + f : amount - f, impact: ratio - 1, mid: x.price, spr: cs.spr, imp: cs.imp, after: x.price * permRatio(x, dir, Qr), worst: x.price * marginal(x, dir, Qr), capped, limited, Q: Qr };
}
export function maxBuyQty(x, budget, limitPx, A, noFee) {
  const lot = lotOf(x), fits = q => { const e = estimateExchange(x, 'buy', q, limitPx, A, noFee); return e.q === 0 || e.total <= budget; };
  let hi = roundQty(x, maxQ(x) / unitVal(x)); if (limitPx > 0) hi = Math.min(hi, roundQty(x, qAtLimit(x, 1, limitPx) / unitVal(x)));
  hi = Math.min(hi, roundQty(x, budget / settleVal(x, x.price * marginal(x, 1, 0)) + lot));
  if (hi <= 0) return 0; if (fits(hi)) return hi;
  let lo = 0; for (let k = 0; k < 80 && hi - lo > lot; k++) { const m = roundQty(x, (lo + hi) / 2); if (m <= lo) break; if (fits(m)) lo = m; else hi = m; }
  return lo;
}
// Sofortige Ausführung zum Marktpreis ohne Orderbuch-Eintrag (Sparplan, Dividenden-Wiederanlage, Zwangsverkauf)
// Höchstens 100 % eines Unternehmens: freie Stückzahl für weitere Käufe (offene Kauf-Orders zählen mit, außer skipId)
export function buyRoom(A, x, skipId) {
  if (!x || x.cls !== 'stock' || !(x.shares > 0)) return Infinity;
  const openOf = B => (B.orders || []).filter(o => o.id !== skipId && o.iid === x.id && o.side === 'buy' && isOpen(o)).reduce((s, o) => s + (o.qty - o.filled), 0);
  const own = A.pos[x.id] ? A.pos[x.id].qty : 0, open = openOf(A), gOpen = capped(x) ? groupAll(A).reduce((s, B) => s + openOf(B), 0) : 0;
  return Math.max(0, Math.floor(Math.min(x.shares - own - othersHeld(A, x) - open, posCapQty(x) - groupQty(A, x) - gOpen) + 1e-9));
}
/* ---------- Konzentrationsgrenzen bei viel Geld (Update „Kapital“) ----------
   Positionsobergrenze: An der Börse darf ein Konzern (Spieler samt Holdings) höchstens posCap eines Unternehmens kaufen; darüber geht es nur per Paket
   oder Übernahmeangebot (Stimmrechtsmitteilungen gibt es schon ab 3 % – holders.js). Spieler-Startups und Holding-Aktien sind ausgenommen.
   Ein Tageslimit gibt es bewusst nicht: Große Käufe bremst allein der Preis (Markttiefe und Kurswirkung). */
export const MKT = { posCap: 0.35 };
const capped = x => !!x && x.cls === 'stock' && x.shares > 0 && !x.player && (x.hold === undefined || x.hold === null);
export const posCapQty = x => capped(x) ? MKT.posCap * x.shares : Infinity;
// Konzern: Spieler und alle seine Holdings (holding.js); das Konto selbst ist immer dabei
const groupAll = A => { const g = ENV.group ? ENV.group(A) : [A]; return g.some(B => B === A || String(B.uid) === String(A.uid)) ? g : [A, ...g]; };
export const groupQty = (A, x) => groupAll(A).reduce((s, B) => s + (B.pos && B.pos[x.id] ? B.pos[x.id].qty : 0), 0);
// Sperre während eines eigenen Übernahmeangebots (ma.js): Text oder null. Sonst ließe sich in den selbst ausgelösten Kurssprung verkaufen.
const bidLock = (A, x) => ENV.bidLock ? ENV.bidLock(A, x.id) : null;
// Aktien bei Mitspielern, Holdings und Spielerbanken sind über die Börse nicht zu haben (holders.js) – nur per Paket oder Übernahmeangebot
const othersHeld = (A, x) => ENV.othersQty ? ENV.othersQty(A, x) : 0;
const fillRoom = (A, x) => x && x.cls === 'stock' && x.shares > 0 ? Math.max(0, Math.floor(Math.min(x.shares - othersHeld(A, x) - (A.pos[x.id] ? A.pos[x.id].qty : 0), posCapQty(x) - groupQty(A, x)) + 1e-9)) : Infinity;
// Erklärung, warum nicht mehr gekauft werden kann
export function roomWhy(A, x, room) {
  const oth = othersHeld(A, x), own = A.pos[x.id] ? A.pos[x.id].qty : 0, grp = groupQty(A, x), max = fmt(MKT.posCap * 100, 0);
  if (posCapQty(x) < x.shares && (room > 0 ? grp + room >= posCapQty(x) - 1 : grp >= posCapQty(x) - 1)) return room > 0 ? `Positionsobergrenze: An der Börse darfst du samt deinen Holdings höchstens ${max} % eines Unternehmens kaufen – noch ${fmtQty(x, room)}. Darüber geht es nur per Paketkauf oder Übernahmeangebot.` : `Positionsobergrenze erreicht: Du hältst samt deinen Holdings ${fmt(grp / x.shares * 100, 1)} %, an der Börse sind höchstens ${max} % erlaubt. Mehr geht nur per Paketkauf oder Übernahmeangebot (Detailansicht).`;
  if (oth >= 1) return room > 0 ? `Mitspieler halten ${fmt(oth / x.shares * 100, 2)} % – an der Börse bekommst du höchstens noch ${fmtQty(x, room)}. Für den Rest: Paket mit den Mitspielern verhandeln oder ein Übernahmeangebot abgeben.` : `An der Börse sind keine freien Aktien mehr: ${own > 0 ? `Dir gehören ${fmt(own / x.shares * 100, 2)} %, ` : ''}Mitspieler halten ${fmt(oth / x.shares * 100, 2)} %. Mehr gibt es nur per Paketkauf von den Mitspielern oder über ein Übernahmeangebot.`;
  return room > 0 ? `Du kannst höchstens noch ${fmtQty(x, room)} kaufen – dann gehört dir das ganze Unternehmen (100 %).` : 'Dir gehören bereits alle Aktien (100 %). In der Detailansicht kannst du das Unternehmen direkt übernehmen.';
}
export function executeMarket(A, x, side, qty, o = {}) {
  if (side === 'buy') { const r = fillRoom(A, x); if (r <= 0) return null; if (qty > r) qty = r; } // nie mehr als 100 % besitzen (und an der Börse höchstens posCap)
  if ((side === 'sell' || side === 'short') && !o.force && bidLock(A, x)) return null; // eigenes Übernahmeangebot läuft (Zwangsverkäufe gehen weiter)
  if (side === 'sell' && A.pos[x.id] && A.pos[x.id].lock > M.t) return null; // Lock-up nach dem Börsengang
  if (isHalted(x)) return null; // Volatilitätsunterbrechung: Sparplan, Stop, Zwangsverkauf warten auf die Auktion
  const e = estimateExchange(x, side, qty, 0, A, o.noFee); if (!e.q) return null;
  const dir = side === 'buy' || side === 'cover' ? 1 : -1, sh = side === 'short' || side === 'cover';
  if (side === 'cover' && e.q > SHORTED(A, x.id) + 1e-9) return null;
  applyTrade(x, dir, e.Q, true);
  let pnl = null;
  if (sh) pnl = shortBook(A, x, side, e);
  else if (dir > 0) { A.cash -= e.total; const p = A.pos[x.id] || (A.pos[x.id] = { qty: 0, cost: 0, t0: M.t }); p.qty = +(p.qty + e.q).toFixed(6); p.cost += e.total; }
  else { const p = A.pos[x.id], c = p.cost * e.q / p.qty; pnl = e.total - c; A.cash += e.total; p.qty = +(p.qty - e.q).toFixed(6); p.cost -= c; p.rz = r2((p.rz || 0) + pnl); A.realized += pnl; book(A, 'pnl', pnl, x.name); if (p.qty <= 1e-9) delete A.pos[x.id]; }
  if (e.fee) { ENV.fee(e.fee); book(A, 'fee', -e.fee, x.name); }
  logHist(A, { t: M.t, id: x.id, nm: x.name, side: o.label || SIDE_LBL[side], q: e.q, px: e.px, amt: e.amount, fee: e.fee, pnl, spr: e.spr, imp: e.imp });
  run('trade', A, x, side, e.q, e.px, e.amount);
  ENV.dirty(A); return e;
}
function fillOrder(A, o) {
  const x = I(o.iid); if (!x || x.matured) { o.status = 'gestrichen'; o.note = 'nicht handelbar'; ENV.dirty(A); return 0; }
  const rem = o.qty - o.filled; if (rem <= 0) return 0;
  if ((o.side === 'sell' || o.side === 'short') && bidLock(A, x)) return 0; // wartet, bis das eigene Übernahmeangebot entschieden ist
  const lim = o.type === 'limit' ? o.limit : 0;
  let e = estimateExchange(x, o.side, rem, lim, A); if (e.q <= 0) return 0;
  if (o.side === 'short') { // Marge und Leihpool erst bei Ausführung prüfen (Limit-Orders liegen evtl. lange)
    const err = shortable(A, x); if (err) { o.status = 'gestrichen'; o.note = err; ENV.note(A, `Leerverkauf ${x.name} gestrichen: ${err}`, 'dn'); ENV.dirty(A); return 0; }
    let q = Math.min(e.q, roundQty(x, lendLeft(x))); const av = availCash(A, o.id), unit = e.total / e.q; if (shortNeed(x, q * unit) > av) q = roundQty(x, av / shortNeed(x, unit));
    if (!(q > 0)) { o.status = 'gestrichen'; o.note = 'mangels Sicherheiten gestrichen'; ENV.note(A, `Leerverkauf ${x.name} mangels Sicherheiten gestrichen`, 'dn'); ENV.dirty(A); return 0; }
    if (q < e.q) { e = estimateExchange(x, 'short', q, lim, A); if (e.q <= 0) return 0; }
  } else if (o.side === 'cover') {
    const have = SHORTED(A, o.iid); if (!(have > 0)) { o.status = 'gestrichen'; o.note = 'keine Leerverkaufsposition'; ENV.dirty(A); return 0; }
    if (e.q > have) { e = estimateExchange(x, 'cover', roundQty(x, have) || have, lim, A); if (e.q <= 0) return 0; }
  } else if (o.side === 'buy') {
    const room = fillRoom(A, x); if (room <= 0) { const oth = othersHeld(A, x) >= 1; o.status = 'gestrichen'; const cap = groupQty(A, x) >= posCapQty(x) - 1; o.note = cap ? `Positionsobergrenze ${fmt(MKT.posCap * 100, 0)} % erreicht` : oth ? 'keine freien Aktien mehr – der Rest liegt bei Mitspielern' : '100 % erreicht – dir gehört das ganze Unternehmen'; ENV.note(A, cap ? `Order ${x.name} gestrichen: ${roomWhy(A, x, 0)}` : oth ? `Order ${x.name} gestrichen: Es sind keine freien Aktien mehr an der Börse – der Rest gehört Mitspielern. Verhandle ein Paket oder gib ein Übernahmeangebot ab.` : `Order ${x.name} gestrichen: Dir gehören bereits alle Aktien. Übernehmen kannst du in der Detailansicht.`, ''); ENV.dirty(A); return 0; }
    o.lim = 0; if (e.q > room) { o.lim = 1; e = estimateExchange(x, 'buy', room, lim, A); if (e.q <= 0) return 0; }
    const av = availCash(A, o.id);
    if (e.total > av) { o.lim = 2; const q = maxBuyQty(x, av, lim, A); if (q <= 0) { o.status = 'gestrichen'; o.note = 'mangels Deckung gestrichen'; ENV.note(A, `Order ${x.name} mangels Deckung gestrichen`, 'dn'); ENV.dirty(A); return 0; } e = estimateExchange(x, 'buy', q, lim, A); }
  } else {
    const p = A.pos[o.iid], have = p ? p.qty - reservedUnits(A, o.iid, o.id) : 0;
    if (have < e.q) { if (have <= 0) { o.status = 'gestrichen'; o.note = 'kein Bestand'; ENV.dirty(A); return 0; } e = estimateExchange(x, 'sell', roundQty(x, have), lim, A); if (e.q <= 0) return 0; }
  }
  const dir = o.side === 'buy' || o.side === 'cover' ? 1 : -1, pre = x.price, sh = o.side === 'short' || o.side === 'cover';
  applyTrade(x, dir, e.Q, true);
  let pnl = 0;
  if (sh) pnl = shortBook(A, x, o.side, e) || 0;
  else if (dir > 0) { A.cash -= e.total; const p = A.pos[o.iid] || (A.pos[o.iid] = { qty: 0, cost: 0, t0: M.t }); p.qty = +(p.qty + e.q).toFixed(6); p.cost += e.total; }
  else { const p = A.pos[o.iid], c = p.cost * e.q / p.qty; pnl = e.total - c; A.cash += e.total; p.qty = +(p.qty - e.q).toFixed(6); p.cost -= c; p.rz = r2((p.rz || 0) + pnl); A.realized += pnl; book(A, 'pnl', pnl, x.name); if (p.qty <= 1e-9) delete A.pos[o.iid]; }
  ENV.fee(e.fee); book(A, 'fee', -e.fee, x.name);
  o.avg = (o.avg * o.filled + e.px * e.q) / (o.filled + e.q); o.filled += e.q; o.status = o.filled >= o.qty ? 'ausgeführt' : 'teilausgeführt';
  logHist(A, { t: M.t, id: x.id, nm: x.name, side: SIDE_LBL[o.side], q: e.q, px: e.px, amt: e.amount, fee: e.fee, pnl: o.side === 'sell' || o.side === 'cover' ? pnl : null, spr: e.spr, imp: e.imp });
  run('trade', A, x, o.side, e.q, e.px, e.amount);
  const mv = x.price / pre - 1;
  if (Math.abs(mv) >= 0.03) addNews(`Großorder bewegt ${x.name}: ${pct(mv, 1)} nach ${dir > 0 ? 'Kauf' : 'Verkauf'} über ${fmtBig(e.amount)} €`, dir, x.id);
  ENV.note(A, `${SIDE_LBL[o.side]} ausgeführt: ${fmtQty(x, e.q)} ${x.name} zu ${fmtPx(x, e.px)}${o.status === 'teilausgeführt' ? ' (Teilausführung)' : ''}`, dir > 0 ? 'up' : 'dn');
  ENV.event(A, 'trade', { cls: x.cls, limit: o.otype === 'limit', cmd: x.cls === 'etf' && x.comp.every(c => I(c.id).cls === 'cmd') }); ENV.dirty(A);
  return e.q;
}
export const SIDE_LBL = { buy: 'Kauf', sell: 'Verkauf', short: 'Leerverkauf', cover: 'Eindeckung' };
const okNum = (v, max = 1e15) => typeof v === 'number' && isFinite(v) && v > 0 && v <= max;
export function placeOrder(A, s) {
  if (M.halt) return HALT_MSG;
  if (A.halt > M.t) return `Handelsstopp der Finanzaufsicht bis ${new Date(A.halt).toISOString().slice(8, 10)}.${new Date(A.halt).toISOString().slice(5, 7)}. (${A.haltWhy || 'Insider-Verdacht'}).`;
  const x = M.inst[s.iid];
  if (!x || !isTradable(x)) return 'Dieses Wertpapier ist nicht börslich handelbar.';
  if (!SIDE_LBL[s.side]) return 'Ungültige Orderrichtung.';
  if (!['market', 'limit', 'stop', 'stoplimit'].includes(s.type)) return 'Ungültiger Ordertyp.';
  if (!okNum(s.qty)) return 'Bitte eine gültige Menge eingeben.';
  const qty = roundQty(x, s.qty);
  if (!(qty > 0)) return x.cls === 'bond' ? 'Mindeststückelung: 1.000 € nominal.' : 'Bitte eine Menge größer als 0 eingeben.';
  const needL = s.type === 'limit' || s.type === 'stoplimit', needS = s.type === 'stop' || s.type === 'stoplimit';
  if (needL && !okNum(s.limit, 1e9)) return 'Bitte ein gültiges Limit eingeben.';
  if (needS && !okNum(s.stop, 1e9)) return 'Bitte einen gültigen Stoppkurs eingeben.';
  if (s.type === 'market' && isHalted(x)) return haltMsg(x);
  if (s.type === 'market' && !M.isOpen) return 'Die Börse ist geschlossen. Market-Orders gehen nur von 08:00 bis 22:00 Uhr; Limit- und Stop-Orders kannst du jetzt schon aufgeben.';
  const up = s.side === 'buy' || s.side === 'cover';
  if (needS) { if (up && s.stop <= x.price) return s.side === 'cover' ? 'Stop zum Eindecken muss über dem aktuellen Kurs liegen.' : 'Stop-Buy muss über dem aktuellen Kurs liegen.'; if (!up && s.stop >= x.price) return 'Stop-Loss muss unter dem aktuellen Kurs liegen.'; }
  if (A.orders.filter(isOpen).length >= 50) return 'Maximal 50 offene Orders.';
  if (s.side === 'sell' && A.pos[x.id] && A.pos[x.id].lock > M.t) return `Lock-up: Deine Gründeraktien sind bis ${fDate(A.pos[x.id].lock)} gesperrt.`;
  if (s.side === 'sell' || s.side === 'short') { const l = bidLock(A, x); if (l) return l; }
  if (s.side === 'short') {
    const err = shortable(A, x) || (ENV.resLock ? ENV.resLock(A, x.id) : null); if (err) return err;
    if (qty > lendLeft(x) + 1e-9) return `Im Leihpool sind nur noch ${fmtQty(x, roundQty(x, lendLeft(x)))} verfügbar.`;
    const px = s.type === 'market' ? (estimateExchange(x, 'short', qty, 0, A).px || x.price) : s.type === 'stop' ? s.stop : s.limit, need = shortNeed(x, qty * settleVal(x, px));
    if (need > availCash(A) + 1e-6) return `Nicht genug Sicherheiten: Ein Leerverkauf über ${fmtE(qty * px)} braucht ${fmtE(need)} freies Guthaben (verfügbar ${fmtE(Math.max(0, availCash(A)))}).`;
  } else if (s.side === 'cover') { const have = SHORTED(A, x.id) - reservedCover(A, x.id); if (qty > have + 1e-9) return `Offene Leerverkaufsposition: ${fmtQty(x, Math.max(0, have))}`; }
  else if (s.side === 'sell') { const p = A.pos[x.id], have = p ? p.qty - reservedUnits(A, x.id) : 0; if (qty > have + 1e-9) return `Nicht genug Bestand (verfügbar: ${fmtQty(x, Math.max(0, have))})`; }
  else {
    { const l = ENV.resLock ? ENV.resLock(A, x.id) : null; if (l) return l; } // Handelssperre nach eigenem Rating (bank.js)
    if (SHORTED(A, x.id) > 0) return 'Du bist in diesem Wert leerverkauft – decke zuerst ein (Richtung „Eindecken“).';
    const room = buyRoom(A, x); if (qty > room + 1e-9) return roomWhy(A, x, room);
    let need;
    if (s.type === 'market') { const e = estimateExchange(x, 'buy', qty, 0, A); need = e.q ? e.total : 0; }
    else { const px = s.type === 'stop' ? s.stop * 1.05 : s.limit, amt = qty * settleVal(x, px); need = amt + fee(amt, A); }
    if (need > availCash(A) + 1e-6) return `Nicht genug Guthaben: benötigt ca. ${fmtE(need)}, verfügbar ${fmtE(availCash(A))}.`;
  }
  const o = { id: A.seq++, iid: x.id, side: s.side, type: s.type, otype: s.type, qty, filled: 0, avg: 0, limit: needL ? s.limit : 0, stop: needS ? s.stop : 0, val: s.type === 'market' ? 'day' : (s.val === 'gtc' ? 'gtc' : 'day'), status: 'offen', t: M.t, note: '' };
  A.orders.unshift(o); if (A.orders.length > 200) A.orders.length = 200;
  if (o.type === 'market') {
    fillOrder(A, o);
    if (isOpen(o)) { o.status = o.filled > 0 ? 'ausgeführt' : 'gestrichen'; const why = o.lim === 2 ? 'dein Guthaben reichte nicht' : o.lim === 1 ? 'mehr Aktien darfst du nicht halten oder sind nicht frei' : 'im Orderbuch lag gerade nicht mehr'; o.note = `Restmenge gestrichen (${why})`; if (o.filled > 0) o.qty = o.filled; ENV.note(A, `${x.name}: Restmenge gestrichen – ${why}`, 'dn'); }
  } else if (o.type === 'limit') { if (M.isOpen) fillOrder(A, o); if (isOpen(o)) ENV.note(A, `Limit-Order ${x.name} liegt im Orderbuch`, ''); }
  else ENV.note(A, `Stop-Order ${x.name} angelegt (Auslösung bei ${fmtPx(x, o.stop)})`, '');
  ENV.dirty(A); return null;
}
function processOrders() {
  for (const A of ENV.accounts()) for (const o of A.orders) {
    if (!isOpen(o) || o.type === 'fund') continue;
    const x = I(o.iid); if (isHalted(x)) continue; // in der Pause nichts ausführen – Orders warten auf die Auktion
    if (o.type === 'stop' || o.type === 'stoplimit') {
      if (!(o.side === 'buy' || o.side === 'cover' ? x.price >= o.stop : x.price <= o.stop)) continue;
      o.type = o.type === 'stop' ? 'market' : 'limit'; o.note = 'Stopp ausgelöst ' + fTime(M.t); ENV.note(A, `Stopp ausgelöst: ${x.name} bei ${fmtPx(x, x.price)}`, ''); ENV.dirty(A);
    }
    if (o.type === 'market') { fillOrder(A, o); if (isOpen(o)) { o.status = o.filled > 0 ? 'ausgeführt' : 'gestrichen'; if (o.filled > 0) o.qty = o.filled; o.note += ' · Rest mangels Liquidität gestrichen'; ENV.dirty(A); } }
    else if (o.type === 'limit' && (o.side === 'buy' || o.side === 'cover' ? x.price * marginal(x, 1, 0) <= o.limit : x.price * marginal(x, -1, 0) >= o.limit)) fillOrder(A, o);
  }
}
export function cancelOrder(A, id) {
  const o = A.orders.find(o => o.id === id); if (!o || !isOpen(o)) return 'Order ist nicht mehr offen.';
  if (o.type === 'fund' && o.side === 'buy') A.cash += o.amount;
  o.status = 'gestrichen'; o.note = 'vom Kunden gelöscht'; ENV.dirty(A); return null;
}
export function placeFundOrder(A, iid, side, val) {
  if (M.halt) return HALT_MSG;
  if (A.halt > M.t) return `Handelsstopp der Finanzaufsicht bis ${new Date(A.halt).toISOString().slice(8, 10)}.${new Date(A.halt).toISOString().slice(5, 7)}. (${A.haltWhy || 'Insider-Verdacht'}).`;
  const x = M.inst[iid]; if (!x || x.cls !== 'fund') return 'Unbekannter Fonds.';
  if (A.orders.filter(isOpen).length >= 50) return 'Maximal 50 offene Orders.';
  if (side === 'buy') {
    if (!okNum(val) || val < 10) return 'Mindestanlage: 10 €.';
    if (val > availCash(A) + 1e-6) return `Nicht genug Guthaben (verfügbar ${fmtE(availCash(A))}).`;
    A.cash -= val;
    A.orders.unshift({ id: A.seq++, iid, side, type: 'fund', otype: 'fund', amount: val, qty: 0, filled: 0, avg: 0, val: 'nav', status: 'offen', t: M.t, note: 'Abrechnung zum NAV um 17:30' });
  } else if (side === 'sell') {
    const p = A.pos[iid], have = p ? p.qty - reservedUnits(A, iid) : 0;
    if (!okNum(val)) return 'Bitte Anteile eingeben.';
    if (val > have + 1e-9) return `Nicht genug Anteile (verfügbar ${fmt(Math.max(0, have), 3)}).`;
    A.orders.unshift({ id: A.seq++, iid, side, type: 'fund', otype: 'fund', amount: 0, qty: val, filled: 0, avg: 0, val: 'nav', status: 'offen', t: M.t, note: 'Abrechnung zum NAV um 17:30' });
  } else return 'Ungültige Orderrichtung.';
  ENV.note(A, `Fondsorder ${x.name} angenommen – Abrechnung zum NAV um 17:30`, ''); ENV.dirty(A); return null;
}
function processFundOrders() {
  for (const A of ENV.accounts()) for (const o of A.orders) {
    if (o.type !== 'fund' || !isOpen(o)) continue;
    const x = I(o.iid);
    if (o.side === 'buy') {
      const net = o.amount / (1 + x.aa), ratio = avgRatio(x, 1, net), px = x.nav * ratio, units = net / px;
      applyTrade(x, 1, net, false); ENV.fee(o.amount - net); book(A, 'fee', -(o.amount - net), x.name + ' Ausgabeaufschlag');
      const p = A.pos[x.id] || (A.pos[x.id] = { qty: 0, cost: 0, t0: M.t }); p.qty += units; p.cost += o.amount;
      o.filled = units; o.qty = units; o.avg = px; o.status = 'ausgeführt'; o.note = `NAV ${fmt(x.nav, 2)} · Swing ${pct(ratio - 1, 3)} · Aufschlag ${fmtE(o.amount - net)}`;
      logHist(A, { t: M.t, id: x.id, nm: x.name, side: 'Kauf', q: units, px, amt: o.amount, fee: o.amount - net, pnl: null });
      ENV.note(A, `Fondskauf abgerechnet: ${fmt(units, 3)} Anteile ${x.name}`, 'up');
    } else {
      const p = A.pos[x.id]; if (!p || p.qty < o.qty - 1e-9) { o.status = 'gestrichen'; o.note = 'kein Bestand'; ENV.dirty(A); continue; }
      const gross = o.qty * x.nav, ratio = avgRatio(x, -1, gross), px = x.nav * ratio, amt = o.qty * px;
      applyTrade(x, -1, gross, false);
      const c = p.cost * o.qty / p.qty, pnl = amt - c; A.cash += amt; A.realized += pnl; book(A, 'pnl', pnl, x.name); p.qty -= o.qty; p.cost -= c; if (p.qty <= 1e-9) delete A.pos[x.id];
      o.filled = o.qty; o.avg = px; o.status = 'ausgeführt'; o.note = `Rücknahme zu ${fmt(px, 2)}`;
      logHist(A, { t: M.t, id: x.id, nm: x.name, side: 'Verkauf', q: o.qty, px, amt, fee: 0, pnl });
      ENV.note(A, `Fondsverkauf abgerechnet: ${fmtE(amt)}`, 'dn');
    }
    ENV.event(A, 'fund'); ENV.dirty(A);
  }
}

/* ---------- Derivate (Emittent sichert am Basiswert ab → Marktwirkung) ---------- */
export const undList = () => [I('WELTIX'), ...byCls('stock'), ...byCls('fx'), ...byCls('cmd')];
export const isUnd = u => !!u && (u.cls === 'index' || u.cls === 'stock' || u.cls === 'fx' || u.cls === 'cmd');
export const undVol = u => u.cls === 'stock' || u.cls === 'cmd' ? u.vol : u.cls === 'index' ? 0.17 : u.volA;
export const undCarry = u => u.cls === 'fx' ? rateOf(u.quote) - rateOf(u.base) : u.cls === 'cmd' ? rateOf('USD') : M.r;
export const undQ = u => u.cls === 'fx' ? rateOf(u.base) : u.cls === 'stock' ? u.dy : u.cls === 'cmd' ? 0 : 0.018;
export const undR = u => u.cls === 'fx' ? rateOf(u.quote) : u.cls === 'cmd' ? rateOf('USD') : M.r;
export const ratioFor = u => Math.pow(10, Math.floor(Math.log10(1000 / (u.price * q2e(u)))));
export const sig = (v, n = 5) => +v.toPrecision(n);
export const cfdRate = (u, dir) => u.cls === 'fx' ? (dir > 0 ? rateOf(u.quote) - rateOf(u.base) : rateOf(u.base) - rateOf(u.quote)) + 0.005 : (dir > 0 ? undCarry(u) + 0.03 : 0.03 - undCarry(u));
/* Faktor-Zertifikate: konstanter Hebel, laufend angepasst (pfadabhängig), Ausgabe zu 10 € je Stück */
export const FACTORS = [2, 3, 4, 5, 8, 10, 15, 20];
export const FAC_PX = 10, FAC_SPR = 0.002;
export const facRate = (u, dir, F) => { const c = undCarry(u); return dir > 0 ? (F - 1) * (c + 0.005) + 0.01 : -(F + 1) * c + F * 0.005 + 0.01; }; // Kosten p. a. (negativ = Zinsertrag)
export function facMark(p, S) { return Math.max(0, p.val * Math.max(0.02, 1 + p.F * p.dir * (S / p.ref - 1))); } // Wert je Stück bei Kurs S
function updateFactors() {
  for (const A of ENV.accounts()) for (const p of A.derivs) {
    if (p.kind !== 'fac') continue; const S = I(p.und).price;
    if (S !== p.ref) { p.val = facMark(p, S); p.ref = S; }
  }
}
function koIntr(p, S) { return Math.max(0, p.dir * (S - p.K)) * p.r * q2e(I(p.und)); }
// Große Hebel günstiger: Ab Hebel KO_LREF (beim Kauf) sinkt die Emittenten-Spanne mit dem Hebel (relativ zum Turbopreis gedeckelt),
// und die Absicherung bewegt den Basiswert schwächer (Emittent verrechnet Absicherungen untereinander): Kursbewegung im Turbopreis × Dämpfung^KO_SLIP,
// Volumen auf dem Markt × Dämpfung – beides im selben Verhältnis wie bisher, damit sich ein Turbo nicht durch die eigene Absicherung „hochpumpen“ lässt.
export const KO_LREF = 50, KO_SLIP = 0.5;
export const koDamp = (p, S) => { const s0 = p.S0 || S, L = s0 / Math.max(1e-12, Math.abs(s0 - p.K)); return Math.min(1, KO_LREF / L); };
// Abwicklung beim Knock-out: dieselbe Dämpfung wie beim Kauf (Basis Einstiegskurs S0 – unabhängig vom Kurs-Gap), Volumen höchstens zum Barrierenkurs.
// Alt-Positionen ohne S0 wurden ungedämpft abgesichert → ungedämpft abwickeln. Ergebnis immer endlich und ≥ 0.
export function koUnwindQ(p, S, u) {
  const d = p.S0 > 0 ? koDamp(p, p.S0) : 1, px = Math.min(S, p.K); // Long: S ≤ K → S; Short: S ≥ K → K (Gap nach oben bläht das Volumen nicht auf)
  const Q = p.n * p.r * Math.max(0, px) * q2e(u) * (isFinite(d) ? Math.max(0, Math.min(1, d)) : 1);
  return isFinite(Q) ? Q : 0;
}
const koSpr = (p, S, u) => KO_SPR * S * koDamp(p, S) * p.r * q2e(u);
export function koQuote(p, n, side) {
  const u = I(p.und), S = u.price, Q = n * p.r * S * q2e(u), hd = side * p.dir, R = n > 0 ? avgRatio(u, hd, Q) : marginal(u, hd, 0), Se = S * (1 + (R - 1) * Math.pow(koDamp(p, S), KO_SLIP));
  return { px: Math.max(0, koIntr(p, Se) + side * koSpr(p, S, u)), Se, Q: Q * koDamp(p, S), hd }; // Q: Volumen, das wirklich auf den Markt geht (gedämpft wie die Kursbewegung)
}
// Quartalszahlen vor Laufzeitende: erwarteter Kurssprung (≈ 22 % der Jahresvola, wie in events.js report) kommt als Zusatzvarianz in die IV.
// Nach den Zahlen ist fin.next auf das nächste Quartal gerückt → der Aufschlag fällt weg (IV-Crush). Nur aktiv bis zum Berichtstag einschließlich.
export function evVol(u, exp) { const n = u && u.cls === 'stock' && u.fin && u.fin.next; return n && exp && n >= dayStart(M.t) && exp >= n ? clamp(0.22 * u.vol, 0.02, 0.2) : 0; }
export function eventIV(base, u, exp) { const e = evVol(u, exp); if (!e) return base; const T = Math.max((exp - M.t) / YR, 1 / 365); return clamp(Math.sqrt(base * base + e * e / T), 0.04, 3); }
export function optIV(u, K, exp) { const m = Math.log(K / u.price), b = clamp(undVol(u) * Math.sqrt(Math.exp(M.lv)) * (1 + 0.35 * Math.abs(m) + (m < 0 ? 0.5 * -m : 0)), 0.04, 3); return exp ? eventIV(b, u, exp) : b; }
export const optT = p => Math.max(0, (p.exp - M.t) / YR);
function optUnit(p, S) { const u = I(p.und); return bs(p.cp, S, p.K, optT(p), undR(u), undQ(u), optIV(u, p.K, p.exp)) * p.r * q2e(u); }
export function optDelta(p) { const u = I(p.und); return bsDelta(p.cp, u.price, p.K, optT(p), undR(u), undQ(u), optIV(u, p.K, p.exp)); }
export function optQuote(p, n, side, hedgeUnits) {
  const u = I(p.und), S = u.price, hu = hedgeUnits !== undefined ? hedgeUnits : Math.abs(optDelta(p)) * n * p.r;
  const hd = side * (p.cp === 'C' ? 1 : -1), Q = hu * S * q2e(u), Se = S * (Q > 0 ? avgRatio(u, hd, Q) : marginal(u, hd, 0)), v = optUnit(p, Se);
  return { px: side > 0 ? v * 1.01 + 0.0001 : Math.max(0, v * 0.99 - 0.0001), Se, Q, hd, hu };
}
export function cfdEquity(p, S) { const u = I(p.und); return p.margin + p.dir * p.units * ((S === undefined ? u.price : S) - p.entry) * q2e(u) - p.fin; }
export function derivValue(p) {
  if ((p.iss || p.kind === 'disc' || p.kind === 'bonus') && DX.value) return DX.value(p);
  const u = I(p.und);
  if (p.kind === 'ko') return p.n * Math.max(0, koIntr(p, u.price) - koSpr(p, u.price, u));
  if (p.kind === 'opt') return p.n * Math.max(0, optUnit(p, u.price) * 0.99 - 0.0001);
  if (p.kind === 'fac') return p.n * facMark(p, u.price) * (1 - FAC_SPR);
  return Math.max(0, cfdEquity(p));
}
// Verkaufswert: was ein komplettes Schließen jetzt bringt – inklusive Geld-Brief-Spanne und Kursbewegung des Basiswerts durch die Absicherung
// (bei hohem Hebel ist das Volumen im Basiswert groß, die Kursbewegung kostet dann spürbar). Nur für die Anzeige, das Vermögen rechnet weiter mit derivValue.
export function derivExit(p) {
  const u = I(p.und); if (!u || p.iss) return derivValue(p);
  if (p.kind === 'ko') return p.n * koQuote(p, p.n, -1).px;
  if (p.kind === 'opt') return p.n * optQuote(p, p.n, -1, p.hu).px;
  if ((p.kind === 'disc' || p.kind === 'bonus') && DX.quote) return p.n * DX.quote(p, p.n, -1, p.hu).px;
  if (p.kind === 'fac') { const S = u.price, val = facMark(p, S), Se = S * avgRatio(u, -p.dir, p.F * p.n * val); return p.n * val * Math.max(0.02, 1 + p.F * p.dir * (Se / S - 1)) * (1 - FAC_SPR); }
  if (p.kind === 'cfd') { const Se = u.price * avgRatio(u, -p.dir, p.units * u.price * q2e(u)); return Math.max(0, cfdEquity(p, Se)); }
  return derivValue(p);
}
export function derivLev(p) {
  if ((p.kind === 'disc' || p.kind === 'bonus') && DX.lev) return DX.lev(p);
  const u = I(p.und), S = u.price;
  if (p.kind === 'ko') { const d = p.dir * (S - p.K); return d > 0 ? S / d : Infinity; }
  if (p.kind === 'opt') { const v = optUnit(p, S); return v > 0 ? Math.abs(optDelta(p)) * S * p.r * q2e(u) / v : 0; }
  if (p.kind === 'fac') return p.F;
  const eq = cfdEquity(p); return eq > 0 ? p.units * S * q2e(u) / eq : Infinity;
}
export function derivName(p) {
  if ((p.kind === 'disc' || p.kind === 'bonus') && DX.name) return DX.name(p);
  const u = I(p.und);
  if (p.kind === 'ko') return `Turbo ${p.dir > 0 ? 'Long' : 'Short'} ${u.name} · KO ${fmtPx(u, p.K)}`;
  if (p.kind === 'opt') return `${p.cp === 'C' ? 'Call' : 'Put'} ${u.name} ${fmtPx(u, p.K)} · ${fDate(p.exp)}`;
  if (p.kind === 'fac') return `Faktor ${p.F}× ${p.dir > 0 ? 'Long' : 'Short'} ${u.name}`;
  return `CFD ${p.dir > 0 ? 'Long' : 'Short'} ${u.name} ×${p.lev}`;
}
function maxN(quote, budget, cap) {
  const p1 = quote(1).px; if (!(p1 > 0)) return 0;
  let hi = Math.min(budget / p1, cap); if (hi < 1) return 0;
  const cost = n => n * quote(n).px; if (cost(Math.floor(hi)) <= budget) return Math.floor(hi);
  let lo = 0; for (let k = 0; k < 80; k++) { const m = (lo + hi) / 2; if (cost(m) <= budget) lo = m; else hi = m; } return Math.floor(lo);
}
export const EXPIRIES = [{ l: '1 Woche', d: 7 }, { l: '1 Monat', d: 30 }, { l: '3 Monate', d: 91 }, { l: '6 Monate', d: 182 }, { l: '1 Jahr', d: 365 }];
export function koSpec(uid, dir, lev) { const u = I(uid); return { kind: 'ko', und: uid, dir, K: sig(u.price * (1 - dir / lev)), r: ratioFor(u) }; }
export function optSpec(uid, cp, K, expIdx) { const u = I(uid), e = EXPIRIES[expIdx]; let exp = dayStart(M.t) + e.d * DAY; while (!isTradingDay(exp)) exp += DAY; return { kind: 'opt', und: uid, cp, K, exp: exp + FUND_CUT * MIN, r: ratioFor(u) }; }
export function strikeList(u) {
  const S = u.price, pw = Math.pow(10, Math.floor(Math.log10(S))), stp = pw / 100 * (S / pw >= 5 ? 5 : 1), out = [];
  for (const m of [0.8, 0.85, 0.9, 0.95, 1, 1.05, 1.1, 1.15, 1.2]) { const k = sig(Math.round(S * m / stp) * stp, 6); if (!out.includes(k)) out.push(k); }
  return out;
}
export function estDeriv(d) {
  const u = I(d.und), S = u.price, fx = q2e(u);
  if (d.kind === 'ko') {
    const p = koSpec(d.und, d.dir, d.lev), cap = maxQ(u) / (p.r * S * fx), n = maxN(n => koQuote(p, n, 1), d.budget, cap), q = koQuote(p, Math.max(1, n), 1);
    return { p, n, px: q.px, cost: n * q.px, exposure: n * p.r * S * fx, lev: S / Math.abs(S - p.K), move: n ? permRatio(u, d.dir, n * p.r * S * fx * koDamp(p, S)) - 1 : 0, capped: n >= Math.floor(cap) };
  }
  if (d.kind === 'opt') {
    const p = optSpec(d.und, d.cp, d.K, d.exp), dl = Math.abs(optDelta(p)) || 1e-9, cap = maxQ(u) / (dl * p.r * S * fx);
    const n = maxN(n => optQuote(p, n, 1), d.budget, cap), q = optQuote(p, Math.max(1, n), 1), v = optUnit(p, S);
    return { p, n, px: q.px, cost: n * q.px, delta: optDelta(p), iv: optIV(u, p.K, p.exp), iv0: optIV(u, p.K), evd: evVol(u, p.exp) ? u.fin.next : 0, omega: v > 0 ? dl * S * p.r * fx / v : 0, be: p.cp === 'C' ? p.K + q.px / (p.r * fx) : p.K - q.px / (p.r * fx), move: n ? permRatio(u, q.hd, n * dl * p.r * S * fx) - 1 : 0 };
  }
  if (d.kind === 'fac') {
    const unit = FAC_PX * (1 + FAC_SPR), cap = Math.floor(maxQ(u) / (d.fac * FAC_PX)), n = Math.max(0, Math.min(cap, Math.floor(d.budget / unit + 1e-9)));
    const Q = d.fac * Math.max(1, n) * FAC_PX, Se = S * avgRatio(u, d.dir, Q);
    return { n, px: unit, cost: n * unit, exposure: d.fac * n * FAC_PX, Se, rate: facRate(u, d.dir, d.fac), move: n ? permRatio(u, d.dir, Q) - 1 : 0, capped: n >= cap };
  }
  const Q = d.margin * d.cfdLev, units = Q / (S * fx), Se = S * avgRatio(u, d.dir, Q);
  return { Q, units, Se, liq: Se - d.dir * 0.5 * d.margin / (units * fx), move: permRatio(u, d.dir, Q) - 1, tooBig: Q > maxQ(u) };
}
// Einheitlicher Hinweis: welche Lizenz fehlt und wo es sie gibt
export const needLic = (ok, what, from = 0) => { const l = LIC.slice(from).find(ok) || LIC[LIC.length - 1]; return `Dafür brauchst du die „${l.name}“ (${what}). Du bekommst sie unter Fortschritt → Lizenzen.`; };
export function openDeriv(A, d) {
  if (M.halt) return HALT_MSG;
  if (A.halt > M.t) return `Handelsstopp der Finanzaufsicht bis ${new Date(A.halt).toISOString().slice(8, 10)}.${new Date(A.halt).toISOString().slice(5, 7)}. (${A.haltWhy || 'Insider-Verdacht'}).`;
  const u = M.inst[d.und];
  if (!isUnd(u)) return 'Ungültiger Basiswert.';
  if (isHalted(u)) return haltMsg(u);
  { const l = bidLock(A, u) || (ENV.resLock ? ENV.resLock(A, u.id) : null); if (l) return l; } // eigenes Übernahmeangebot bzw. frisches eigenes Rating
  if (!M.isOpen) return 'Hebelprodukte sind nur zu Börsenzeiten handelbar (täglich 08:00–22:00).';
  if (A.derivs.length >= 50) return 'Maximal 50 offene Hebelpositionen.';
  const L = LIC[A.lic || 0], av = availCash(A, undefined, true); // Hebelprodukte nur mit eigenem Geld
  if (d.prod && DX.open) { const e = DX.open(A, d, L, av); if (e) return e; M.dxDirty = 1; ENV.event(A, 'deriv', { cls: u.cls }); ENV.dirty(A); return null; }
  if (d.iss && DX.openSpec && (d.kind === 'ko' || d.kind === 'opt' || d.kind === 'fac')) { // Hebel auf Anfrage bei einer gewählten Bank
    if (d.kind !== 'opt' && d.dir !== 1 && d.dir !== -1) return 'Ungültige Richtung.';
    let spec;
    if (d.kind === 'ko') { if (!okNum(d.lev, 500) || d.lev < 2) return 'Ungültiger Hebel.'; if (d.lev > L.ko) return needLic(l => l.ko >= d.lev, `Hebel ${d.lev}`); spec = koSpec(d.und, d.dir, d.lev); }
    else if (d.kind === 'opt') {
      if (!L.opt) return needLic(l => l.opt, 'Optionsscheine'); if (d.cp !== 'C' && d.cp !== 'P') return 'Call oder Put wählen.'; if (!EXPIRIES[d.exp]) return 'Ungültige Laufzeit.';
      if (!okNum(d.K) || !strikeList(u).some(k => Math.abs(k / d.K - 1) < 0.2)) return 'Bitte einen gültigen Basispreis wählen.'; spec = optSpec(d.und, d.cp, d.K, d.exp); }
    else { if (!FACTORS.includes(d.fac)) return 'Ungültiger Faktor.'; if (d.fac > (L.fac || 3)) return needLic(l => (l.fac || 3) >= d.fac, `Faktor ${d.fac}`); spec = { kind: 'fac', und: u.id, dir: d.dir, F: d.fac }; }
    if (!okNum(d.budget)) return 'Bitte einen Anlagebetrag eingeben.';
    const e = DX.openSpec(A, spec, d, L, av); if (e) return e; M.dxDirty = 1; ENV.event(A, 'deriv', { cls: u.cls }); ENV.dirty(A); return null;
  }
  if (d.kind === 'ko' || d.kind === 'opt') {
    if (!okNum(d.budget)) return 'Bitte einen Anlagebetrag eingeben.';
    if (d.budget > av + 1e-6) return `Nicht genug Guthaben (verfügbar ${fmtE(av)}).`;
    if (d.kind === 'ko') { if (d.dir !== 1 && d.dir !== -1) return 'Ungültige Richtung.'; if (!okNum(d.lev, 500) || d.lev < 2) return 'Ungültiger Hebel.'; if (d.lev > L.ko) return needLic(l => l.ko >= d.lev, `Hebel ${d.lev}`); }
    else {
      if (!L.opt) return needLic(l => l.opt, 'Optionsscheine');
      if (d.cp !== 'C' && d.cp !== 'P') return 'Call oder Put wählen.';
      if (!EXPIRIES[d.exp]) return 'Ungültige Laufzeit.';
      if (!okNum(d.K) || !strikeList(u).some(k => Math.abs(k / d.K - 1) < 0.2)) return 'Bitte einen gültigen Basispreis wählen.';
    }
    const e = estDeriv(d); if (e.n < 1) return 'Betrag reicht nicht für ein Zertifikat.';
    const q = d.kind === 'ko' ? koQuote(e.p, e.n, 1) : optQuote(e.p, e.n, 1), cost = e.n * q.px;
    if (cost > av + 1e-6) return 'Nicht genug Guthaben.';
    const S0 = u.price, fair = d.kind === 'ko' ? koIntr(e.p, S0) : optUnit(e.p, S0), cs = costSplit(cost - e.n * fair, e.n * (d.kind === 'ko' ? koSpr(e.p, S0, u) : optUnit(e.p, S0) * 0.01 + 0.0001));
    applyTrade(u, q.hd, q.Q, true); A.cash -= cost;
    const pos = Object.assign({ pid: A.seq++, n: e.n, cost, t: M.t, entryPx: q.px, S0: u.price }, e.p, d.kind === 'opt' ? { hu: q.hu } : {});
    A.derivs.push(pos);
    logHist(A, { t: M.t, id: u.id, nm: derivName(pos), side: 'Kauf', q: e.n, px: q.px, amt: cost, fee: 0, pnl: null, spr: cs.spr, imp: cs.imp });
    ENV.note(A, `Gekauft: ${fmt(e.n, 0)} × ${derivName(pos)} zu ${fmtD(q.px)}`, 'up');
  } else if (d.kind === 'fac') {
    if (d.dir !== 1 && d.dir !== -1) return 'Ungültige Richtung.';
    if (!FACTORS.includes(d.fac)) return 'Ungültiger Faktor.';
    if (d.fac > (L.fac || 3)) return needLic(l => (l.fac || 3) >= d.fac, `Faktor ${d.fac}`);
    if (!okNum(d.budget)) return 'Bitte einen Anlagebetrag eingeben.';
    if (d.budget > av + 1e-6) return `Nicht genug Guthaben (verfügbar ${fmtE(av)}).`;
    const e = estDeriv(d); if (e.n < 1) return `Ein Faktor-Zertifikat kostet ${fmtE(FAC_PX * (1 + FAC_SPR))}.`;
    if (e.cost > av + 1e-6) return 'Nicht genug Guthaben.';
    const Q = d.fac * e.n * FAC_PX, Se = u.price * avgRatio(u, d.dir, Q);
    const fcs = costSplit(e.n * FAC_PX * FAC_SPR + e.n * FAC_PX * d.fac * Math.abs(Se / u.price - 1), e.n * FAC_PX * (FAC_SPR + d.fac * Math.abs(marginal(u, d.dir, 0) - 1)));
    applyTrade(u, d.dir, Q, true); A.cash -= e.cost;
    const pos = { pid: A.seq++, kind: 'fac', und: u.id, dir: d.dir, F: d.fac, n: e.n, val: FAC_PX, ref: Se, cost: e.cost, t: M.t, entryPx: e.px, S0: Se };
    A.derivs.push(pos);
    logHist(A, { t: M.t, id: u.id, nm: derivName(pos), side: 'Kauf', q: e.n, px: e.px, amt: e.cost, fee: 0, pnl: null, spr: fcs.spr, imp: fcs.imp });
    ENV.note(A, `Gekauft: ${fmt(e.n, 0)} × ${derivName(pos)} zu ${fmtD(e.px)}`, 'up');
  } else if (d.kind === 'cfd') {
    if (d.dir !== 1 && d.dir !== -1) return 'Ungültige Richtung.';
    if (!okNum(d.margin)) return 'Bitte eine Margin eingeben.';
    if (!okNum(d.cfdLev, 200) || d.cfdLev < 1) return 'Ungültiger Hebel.';
    if (d.cfdLev > L.cfd) return needLic(l => l.cfd >= d.cfdLev, `Hebel 1:${d.cfdLev}`);
    if (d.margin > av + 1e-6) return `Nicht genug Guthaben (verfügbar ${fmtE(av)}).`;
    const sl = okNum(d.sl) ? d.sl : 0, tp = okNum(d.tp) ? d.tp : 0;
    if (sl && (d.dir > 0 ? sl >= u.price : sl <= u.price)) return d.dir > 0 ? 'Stop-Loss muss unter dem Kurs liegen.' : 'Stop-Loss muss über dem Kurs liegen.';
    if (tp && (d.dir > 0 ? tp <= u.price : tp >= u.price)) return d.dir > 0 ? 'Take-Profit muss über dem Kurs liegen.' : 'Take-Profit muss unter dem Kurs liegen.';
    const Q = d.margin * d.cfdLev; if (Q > maxQ(u)) return 'Position übersteigt die gesamte Markttiefe des Basiswerts.';
    const S = u.price, units = Q / (S * q2e(u)), Se = S * avgRatio(u, d.dir, Q), ccs = costSplit(units * Math.abs(Se - S) * q2e(u), Q * Math.abs(marginal(u, d.dir, 0) - 1));
    applyTrade(u, d.dir, Q, true); A.cash -= d.margin;
    const pos = { pid: A.seq++, kind: 'cfd', und: u.id, dir: d.dir, units, entry: Se, margin: d.margin, lev: d.cfdLev, sl, tp, fin: 0, t: M.t, cost: d.margin, S0: Se };
    A.derivs.push(pos);
    logHist(A, { t: M.t, id: u.id, nm: derivName(pos), side: d.dir > 0 ? 'Long' : 'Short', q: units, px: Se, amt: d.margin, fee: 0, pnl: null, spr: ccs.spr, imp: ccs.imp });
    ENV.note(A, `${derivName(pos)} eröffnet zu ${fmtPx(u, Se)}`, d.dir > 0 ? 'up' : 'dn');
  } else return 'Unbekannter Produkttyp.';
  M.dxDirty = 1; ENV.event(A, 'deriv', { cls: u.cls }); ENV.dirty(A); return null;
}
export function closeDeriv(A, pid, frac, reason) {
  if (M.halt && !reason) return HALT_MSG;
  const p = A.derivs.find(p => p.pid === pid); if (!p) return 'Position nicht gefunden.';
  const u = I(p.und); frac = clamp(+frac || 0, 0, 1); if (!(frac > 0)) return 'Ungültiger Anteil.';
  if (!reason && isHalted(u)) return haltMsg(u);
  let payout = 0, costPart = p.cost * frac, px = 0, q = 0, cs = null; const S0 = u.price;
  if (p.kind === 'fac') {
    let n = Math.round(p.n * frac); if (n < 1) n = Math.min(1, p.n); frac = n / p.n; costPart = p.cost * frac;
    p.val = facMark(p, u.price); p.ref = u.price;
    const Q = p.F * n * p.val, Se = u.price * avgRatio(u, -p.dir, Q);
    applyTrade(u, -p.dir, Q, true);
    px = facMark(p, Se) * (1 - FAC_SPR) * (p.iss && DX.value ? DX.value(p, true) : 1); payout = n * px; q = n;
    cs = costSplit(n * facMark(p, S0) - payout, n * (facMark(p, Se) * FAC_SPR + p.val * p.F * Math.abs(marginal(u, -p.dir, 0) - 1))); p.n -= n;
  } else if (p.kind === 'ko' || p.kind === 'opt' || p.kind === 'disc' || p.kind === 'bonus') {
    let n = Math.round(p.n * frac); if (n < 1) n = Math.min(1, p.n); frac = n / p.n; costPart = p.cost * frac;
    const qq = (p.iss || p.kind === 'disc' || p.kind === 'bonus') && DX.quote ? DX.quote(p, n, -1, p.hu ? p.hu * frac : undefined) : p.kind === 'ko' ? koQuote(p, n, -1) : optQuote(p, n, -1, p.hu * frac);
    const dx = qq.fair !== undefined, fair = dx ? qq.fair : p.kind === 'ko' ? koIntr(p, S0) : p.kind === 'opt' ? optUnit(p, S0) : qq.px;
    cs = costSplit(n * (fair - qq.px), dx ? n * (fair - qq.px) : n * (p.kind === 'ko' ? koSpr(p, S0, u) : p.kind === 'opt' ? optUnit(p, S0) * 0.01 + 0.0001 : 0));
    applyTrade(u, qq.hd, qq.Q, true); payout = n * qq.px; px = qq.px; q = n; p.n -= n; if (p.kind === 'opt') p.hu -= p.hu * frac;
    if (p.iss && p.iss[0] === 'b' && DX.own && qq.fair !== undefined) DX.own(p, n * Math.max(0, qq.fair - qq.px)); // Spread an die emittierende Spielerbank
  } else {
    const units = p.units * frac, Q = units * u.price * q2e(u), Se = u.price * avgRatio(u, -p.dir, Q);
    applyTrade(u, -p.dir, Q, true);
    payout = Math.max(0, p.margin * frac + p.dir * units * (Se - p.entry) * q2e(u) - p.fin * frac); px = Se; q = units;
    cs = costSplit(units * Math.abs(S0 - Se) * q2e(u), Q * Math.abs(marginal(u, -p.dir, 0) - 1));
    p.units -= units; p.margin -= p.margin * frac; p.fin -= p.fin * frac;
  }
  p.cost -= costPart; A.cash += payout;
  const pnl = payout - costPart; A.realized += pnl; book(A, 'pnl', pnl, derivName(p));
  logHist(A, { t: M.t, id: u.id, nm: derivName(p), side: reason || (p.kind === 'cfd' ? 'Schließung' : 'Verkauf'), q, px, amt: payout, fee: 0, pnl, spr: cs ? cs.spr : 0, imp: cs ? cs.imp : 0 });
  if (frac >= 0.999 || (p.kind !== 'cfd' && p.n <= 0) || (p.kind === 'cfd' && p.units <= 1e-12)) A.derivs.splice(A.derivs.indexOf(p), 1);
  else if (p.kind === 'fac') p.ref = u.price; // Restbestand ab jetzt vom Kurs nach dem Verkauf
  ENV.note(A, `${reason || (p.kind === 'cfd' ? 'Schließung' : 'Verkauf')}: ${derivName(p)} · Erlös ${fmtE(payout)} (${pnl >= 0 ? '+' : ''}${fmtE(pnl)})`, pnl >= 0 ? 'up' : 'dn');
  M.dxDirty = 1; ENV.event(A, 'derivClose', { pnl, cost: costPart }); ENV.dirty(A); return null;
}
/* ---------- Schwellen-Index: der Tick prüft je Basiswert nur [lo, hi] statt aller Positionen ---------- */
// Für jede Position die Kurse, bei denen etwas passiert (Knock-out, Warnung, Margin Call, Stop/Take-Profit, Totalverlust, Barriere).
// lo = höchster Auslöser bei fallendem Kurs, hi = niedrigster bei steigendem. Zeitereignisse (Fälligkeiten) über M.dxNext.
const LVL_BUF = 0.002; // Puffer für Währungseffekte (CFDs auf Fremdwährung)
function posLevels(p, u, out) {
  const S = u.price, lo = v => { if (v > out[0]) out[0] = v; }, hi = v => { if (v < out[1]) out[1] = v; };
  if (p.kind === 'ko') { if (p.dir > 0) { lo(p.w ? p.K : p.K * 1.03); if (p.w) hi(p.K * 1.06); } else { hi(p.w ? p.K : p.K * 0.97); if (p.w) lo(p.K * 0.94); } }
  else if (p.kind === 'fac') { const tgt = 0.005 / Math.max(1e-9, p.val), lvl = p.ref * (1 + (tgt - 1) / (p.F * p.dir)); if (p.dir > 0) lo(lvl); else hi(lvl); }
  else if (p.kind === 'bonus') { if (!p.hit) lo(p.bar); }
  else if (p.kind === 'cfd') {
    const q = q2e(u), k = p.units * q; if (!(k > 0)) { lo(Infinity); return; }
    const at = f => p.entry + p.dir * (f * p.margin - p.margin + (p.fin || 0)) / k; // Kurs, bei dem das Eigenkapital f × Margin erreicht
    if (p.dir > 0) { lo(at(p.w ? 0.5 : 0.7) * (1 + LVL_BUF)); if (p.w) hi(at(0.85)); if (p.sl > 0) lo(p.sl); if (p.tp > 0) hi(p.tp); }
    else { hi(at(p.w ? 0.5 : 0.7) * (1 - LVL_BUF)); if (p.w) lo(at(0.85)); if (p.sl > 0) hi(p.sl); if (p.tp > 0) lo(p.tp); }
  }
  if ((p.kind === 'opt' || p.kind === 'disc' || p.kind === 'bonus') && p.exp < M.dxNext) M.dxNext = p.exp;
}
function rebuildLevels() {
  const L = {}; M.dxNext = Infinity;
  const get = id => L[id] || (L[id] = [-Infinity, Infinity]);
  for (const A of ENV.accounts()) for (const p of A.derivs) { const u = I(p.und); if (u) posLevels(p, u, get(p.und)); }
  if (DX.prodLevels) DX.prodLevels(get);
  M.dxLv = L; M.dxDirty = 0;
}
export const derivLevels = () => { if (!M.dxLv || M.dxDirty) rebuildLevels(); return M.dxLv; };
function checkDerivs() {
  if (!M.dxLv || M.dxDirty || (M.dxTick = (M.dxTick || 0) + 1) % 120 === 0) rebuildLevels(); // Sicherheitsnetz: regelmäßig neu aufbauen
  if (M.t >= M.dxNext) { scanDerivs(null); return; }
  const L = M.dxLv; let hit = null;
  for (const id in L) { const S = M.inst[id] ? M.inst[id].price : NaN, l = L[id]; if (S <= l[0] || S >= l[1] || S !== S) (hit || (hit = new Set())).add(id); }
  if (hit) scanDerivs(hit);
}
function scanDerivs(only) {
  if (DX.prodHit) DX.prodHit(only);

  for (const A of ENV.accounts()) {
    let guard = 0;
    for (let i = 0; i < A.derivs.length && guard++ < 2000;) {
      const p = A.derivs[i], u = I(p.und), S = u.price;
      if (only && !only.has(p.und)) { i++; continue; }
      if (p.kind === 'bonus' && !p.hit && S <= p.bar) { p.hit = 1; ENV.note(A, `Barriere berührt: ${derivName(p)} – der Bonus entfällt, das Zertifikat läuft wie ein Discount weiter.`, 'dn', 'risk'); ENV.dirty(A); }
      if ((p.kind === 'disc' || p.kind === 'bonus') && M.t >= p.exp) {
        A.derivs.splice(i, 1); const pay = DX.value ? DX.value(p, false, S, true) : 0; A.cash += pay; const pnl = pay - p.cost; A.realized += pnl;
        logHist(A, { t: M.t, id: u.id, nm: derivName(p), side: 'Fälligkeit', q: p.n, px: p.n ? pay / p.n : 0, amt: pay, fee: 0, pnl });
        ENV.note(A, `Fälligkeit ${derivName(p)}: Auszahlung ${fmtE(pay)}`, pay >= p.cost ? 'up' : 'dn'); ENV.event(A, 'derivClose', { pnl, cost: p.cost }); ENV.dirty(A); i = 0; continue;
      }
      if (p.kind === 'ko' && p.dir * (S - p.K) <= 0) {
        A.derivs.splice(i, 1); applyTrade(u, -p.dir, koUnwindQ(p, S, u), false);
        A.realized -= p.cost; logHist(A, { t: M.t, id: u.id, nm: derivName(p), side: 'Knock-out', q: p.n, px: 0, amt: 0, fee: 0, pnl: -p.cost });
        ENV.note(A, `Knock-out! ${derivName(p)} ist wertlos verfallen (−${fmtE(p.cost)})`, 'dn'); ENV.dirty(A); i = 0; continue;
      }
      if (p.kind === 'ko') { const dist = p.dir * (S - p.K) / S; // Frühwarnung: Barriere in Reichweite
        if (dist < 0.03 && !p.w) { p.w = 1; ENV.note(A, `Warnung: ${derivName(p)} ist nur noch ${fmt(dist * 100, 1)} % von der Knock-out-Schwelle entfernt.`, 'dn', 'risk'); ENV.dirty(A); }
        else if (dist > 0.06 && p.w) { delete p.w; ENV.dirty(A); } }
      if (p.kind === 'cfd') { const eq = cfdEquity(p);
        if (eq <= 0.7 * p.margin && !p.w) { p.w = 1; ENV.note(A, `Warnung: ${derivName(p)} hat ${fmt((1 - eq / p.margin) * 100, 0)} % der Margin verloren. Bei 50 % wird die Position zwangsgeschlossen.`, 'dn', 'risk'); ENV.dirty(A); }
        else if (eq > 0.85 * p.margin && p.w) { delete p.w; ENV.dirty(A); } }
      if (p.kind === 'fac' && facMark(p, S) < 0.005) {
        A.derivs.splice(i, 1); A.realized -= p.cost;
        logHist(A, { t: M.t, id: u.id, nm: derivName(p), side: 'Totalverlust', q: p.n, px: 0, amt: 0, fee: 0, pnl: -p.cost });
        ENV.note(A, `${derivName(p)} ist praktisch wertlos geworden (−${fmtE(p.cost)})`, 'dn'); ENV.dirty(A); i = 0; continue;
      }
      if (p.kind === 'opt' && M.t >= p.exp) {
        A.derivs.splice(i, 1);
        const pay = p.n * Math.max(0, p.cp === 'C' ? S - p.K : p.K - S) * p.r * q2e(u);
        applyTrade(u, -(p.cp === 'C' ? 1 : -1), p.hu * S * q2e(u), false);
        A.cash += pay; const pnl = pay - p.cost; A.realized += pnl;
        logHist(A, { t: M.t, id: u.id, nm: derivName(p), side: 'Fälligkeit', q: p.n, px: p.n ? pay / p.n : 0, amt: pay, fee: 0, pnl });
        ENV.note(A, `Fälligkeit ${derivName(p)}: Auszahlung ${fmtE(pay)}`, pay > 0 ? 'up' : 'dn'); ENV.event(A, 'derivClose', { pnl, cost: p.cost }); ENV.dirty(A); i = 0; continue;
      }
      if (p.kind === 'cfd') {
        const eq = cfdEquity(p);
        if (eq <= 0.5 * p.margin) { closeDeriv(A, p.pid, 1, 'Margin Call – Zwangsschließung'); i = 0; continue; }
        if (p.sl > 0 && (p.dir > 0 ? S <= p.sl : S >= p.sl)) { closeDeriv(A, p.pid, 1, 'Stop-Loss'); i = 0; continue; }
        if (p.tp > 0 && (p.dir > 0 ? S >= p.tp : S <= p.tp)) { closeDeriv(A, p.pid, 1, 'Take-Profit'); i = 0; continue; }
      }
      i++;
    }
  }
  rebuildLevels();
}
function overnightDerivs(days) {
  for (const A of ENV.accounts()) for (const p of A.derivs) {
    const u = I(p.und), c = undCarry(u);
    if (p.kind === 'ko') { const f = p.fin ?? 0.03; p.K = p.dir > 0 ? p.K * (1 + (c + f) * days / 360) : p.K * (1 + (c - f) * days / 360); ENV.dirty(A); }
    if (p.kind === 'cfd') { p.fin += p.units * u.price * q2e(u) * cfdRate(u, p.dir) * days / 360; ENV.dirty(A); }
    if (p.kind === 'fac') { p.val *= Math.exp(-(facRate(u, p.dir, p.F) + (p.fin ? p.fin - 0.01 : 0)) * days / 360); ENV.dirty(A); }
  }
  M.dxDirty = 1;
}
