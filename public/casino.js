// NOVEX – Casino: Roulette (europäisch) und Blackjack an gemeinsamen Tischen gegen das Haus (Reserve der Zentralbank).
// Der Tisch-State lebt nur im Speicher des Servers (kein Speichern, kein Markt-Blob). Phasen laufen über Wanduhr-Deadlines (d);
// der Worker ruft casStep(now) im bestehenden Takt bzw. zum nächsten Deadline-Wecker auf. Clients bekommen Änderungen gepusht.
// Ökonomie: Einsätze und Auszahlungen sind neutrale Flüsse (Kategorie „casino“) – sie zählen weder in der Wochenliga noch in der
// zeitgewichteten Rendite. Gegenpartei ist immer das Haus: Geld kann so nie von Spieler zu Spieler wandern.
import { M, ENV, book, extFlow, totals, availCash, r2, dayStart, fmtE } from './engine.js';

export const CASINO = {
  min: 1000, share: 0.1, loss: 0.25, resv: 0.02, bankW: 0.002, // bankW: Anteil am Gesamtvermögen aller Spieler, der als Bankroll des Hauses zählt
  maxBets: 20, hist: 24,
  cap: [5e5, 2.5e6, 1e7, 5e7, 2.5e8, 1e9, 2.5e9, 5e9, 1e10, 2.5e10, 5e10, 1e11, 2.5e11, 5e11], // Höchsteinsatz je Runde nach Stufe (×100, Stufen 11–14 neu)
  rBet: 15000, rRes: 8000, bBet: 12000, bTurn: 15000, bRes: 8000, decks: 6, idleMax: 3, seats: 5
};
export const TABLES = [
  { id: 'R1', k: 'R', nm: 'Roulette', min: 1000, tier: 0 },
  { id: 'R2', k: 'R', nm: 'Roulette High Roller', min: 100000, tier: 3 },
  { id: 'B1', k: 'B', nm: 'Blackjack', min: 1000, tier: 0 },
  { id: 'B2', k: 'B', nm: 'Blackjack High Roller', min: 100000, tier: 3 }
];
export const CAS = { tb: {}, paused: false };
let rng = () => { const a = new Uint32Array(1); globalThis.crypto.getRandomValues(a); return a[0] / 4294967296; };
export const setCasRng = f => { rng = f; }; // für Tests
const rint = n => Math.floor(rng() * n);
export function casTable(id) {
  if (CAS.tb[id]) return CAS.tb[id]; const T = TABLES.find(t => t.id === id); if (!T) return null;
  return CAS.tb[id] = T.k === 'R' ? { ...T, ph: 'idle', d: 0, n: [], b: [], z: null } : { ...T, ph: 'idle', d: 0, shoe: [], s: Array(CASINO.seats).fill(null), dl: [], cur: null };
}

/* ---------- Geld (neutral, gegen das Haus) ---------- */
function day(A) {
  const d = dayStart(M.t), c = A.cas || (A.cas = { day: 0, net: 0, es: 0, lim: 0 });
  if (c.day !== d) { c.day = d; c.net = 0; c.r = 0; c.top = 0; c.lim = r2(Math.max(10000, totals(A).total * CASINO.loss)); } return c;
}
const flow = (A, X, txt) => { A.cash += X; book(A, 'casino', X, txt); if (A.week) A.week.flow += X; extFlow(A, X); };
export function stake(A, a, txt) { const c = day(A); flow(A, -a, txt); c.es = r2(c.es + a); c.net = r2(c.net - a); if (ENV.house) ENV.house(a); }
// Bilanz je gespielter Runde: Anzahl und größter Netto-Gewinn des Tages
function tally(A, net) { const c = day(A); c.r = (c.r || 0) + 1; if (net > (c.top || 0)) c.top = r2(net); }
export function payout(A, p, rel, txt) { const c = day(A); c.es = r2(Math.max(0, c.es - rel)); if (p > 0) { flow(A, p, txt); c.net = r2(c.net + p); if (ENV.house) ENV.house(-p); } if (ENV.dirty) ENV.dirty(A); }
// Spielraum je Runde: Stufe, Vermögen, Reserve des Hauses, freies Guthaben (kein Kredit) und Tages-Verlustlimit
export function casLimit(A, T) {
  const c = day(A), tot = totals(A).total, tier = A.tier || 0, odds = T && T.k === 'R' ? 36 : 4;
  const res = ENV.bankroll ? ENV.bankroll() / odds : ENV.houseRoll ? ENV.houseRoll() * CASINO.resv / odds : ENV.reserve ? ENV.reserve() * CASINO.resv / odds : Infinity, left = Math.max(0, c.lim + c.net);
  const max = Math.floor(Math.max(0, Math.min(tot * CASINO.share, Math.max(CASINO.cap[Math.min(tier, CASINO.cap.length - 1)], T && T.cap || 0), res, availCash(A, null, true), left)));
  return { min: T ? T.min : CASINO.min, max, left, net: c.net, lim: c.lim };
}
function canStake(A, T, a, sofar) {
  if ((A.tier || 0) < T.tier) return `Dieser Tisch ist ab Stufe ${T.tier + 1} geöffnet.`;
  const L = casLimit(A, T); if (L.left < L.min) return `Tageslimit erreicht: Du hast heute ${fmtE(-L.net, 0)} verloren. Morgen geht es weiter.`;
  if (!(a > 0) || !isFinite(a)) return 'Ungültiger Einsatz.';
  if (a < L.min) return `Mindesteinsatz ${fmtE(L.min, 0)}.`;
  if (sofar + a > L.max + 1e-9) return L.max < L.min ? 'Dein Spielraum reicht für diesen Tisch gerade nicht.' : `Höchstens ${fmtE(L.max, 0)} je Runde (noch ${fmtE(Math.max(0, L.max - sofar), 0)}).`;
  return null;
}
const acct = uid => { if (ENV.acct) return ENV.acct(uid); for (const A of ENV.accounts()) if (A.uid === uid) return A; return null; };

/* ---------- Roulette ---------- */
export const RED = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
const rng37 = (a, b) => { const r = []; for (let i = a; i <= b; i++) r.push(i); return r; };
// Zahlen einer Wette (null = ungültig). Auszahlung: 36 / Anzahl − 1 zu 1
export function rNums(key) {
  const k = String(key || ''), m = /^([a-z]+)(\d+)?(?:-(\d+))?$/.exec(k); if (!m) return null; const a = +m[2], b = +m[3];
  if (m[1] === 'n' && m[2] !== undefined && a >= 0 && a <= 36) return [a];
  if (m[1] === 's' && m[3] !== undefined) { const [x, y] = a < b ? [a, b] : [b, a];
    if (x === 0 && y >= 1 && y <= 3) return [x, y];
    if (x >= 1 && y <= 36 && (y - x === 3 || (y - x === 1 && Math.ceil(x / 3) === Math.ceil(y / 3)))) return [x, y]; return null; }
  if (m[1] === 't' && m[3] === undefined && a >= 1 && a <= 34 && a % 3 === 1) return [a, a + 1, a + 2]; // Straße (Querreihe) 11:1
  if (m[1] === 'l' && m[3] === undefined && a >= 1 && a <= 31 && a % 3 === 1) return rng37(a, a + 5); // Sechserlinie 5:1
  if (m[1] === 'c' && a >= 1 && a <= 32 && a % 3 !== 0) return [a, a + 1, a + 3, a + 4];
  if (m[1] === 'd' && a >= 1 && a <= 3) return rng37(12 * a - 11, 12 * a);
  if (m[1] === 'k' && a >= 1 && a <= 3) return rng37(1, 36).filter(n => (n - a) % 3 === 0);
  if (m[3] !== undefined || m[2] !== undefined) return null;
  const all = rng37(1, 36);
  return { red: all.filter(n => RED.has(n)), blk: all.filter(n => !RED.has(n)), evn: all.filter(n => n % 2 === 0), odd: all.filter(n => n % 2), lo: rng37(1, 18), hi: rng37(19, 36) }[m[1]] || null;
}
export const rOdds = key => { const n = rNums(key); return n ? 36 / n.length - 1 : 0; };
export const rPay = (key, a, z) => { const n = rNums(key); return n && n.includes(z) ? r2(a * 36 / n.length) : 0; };
export const rColor = z => z === 0 ? 'g' : RED.has(z) ? 'r' : 'b';

/* ---------- Blackjack ---------- */
export const cRank = c => (c - 1) % 13 + 1; // 1 = Ass, 11–13 = Bube, Dame, König
export const cVal = c => Math.min(10, cRank(c));
export function hVal(cs) { let v = 0, a = 0; for (const c of cs) { if (!c) continue; const x = cVal(c); v += x; if (x === 1) a++; } const soft = a > 0 && v + 10 <= 21; return { v: soft ? v + 10 : v, soft }; }
const isBJ = h => h.c.length === 2 && !h.sp && hVal(h.c).v === 21;
function newShoe(T) { const s = []; for (let d = 0; d < CASINO.decks; d++) for (let c = 1; c <= 52; c++) s.push(c); for (let i = s.length - 1; i > 0; i--) { const j = rint(i + 1); [s[i], s[j]] = [s[j], s[i]]; } T.shoe = s; T.mix = (T.mix || 0) + 1; }
const draw = T => { if (!T.shoe.length) newShoe(T); return T.shoe.pop(); };
const seatOf = (T, uid) => T.s.findIndex(x => x && x.u === uid);
function deal(T, now) {
  if (T.shoe.length < CASINO.decks * 52 / 4) newShoe(T);
  for (let i = 0; i < T.s.length; i++) { const x = T.s[i]; if (!x) continue;
    if (x.bet > 0) { x.h = [{ c: [draw(T)], b: x.bet, st: 'play' }]; x.bet = 0; x.idle = 0; x.go = false; } else { x.h = []; if (x.gone || ++x.idle >= CASINO.idleMax) T.s[i] = null; } }
  T.dl = [draw(T)]; for (const x of T.s) if (x && x.h.length) x.h[0].c.push(draw(T)); T.dl.push(draw(T));
  for (const x of T.s) if (x && x.h.length && isBJ(x.h[0])) x.h[0].st = 'bj';
  const up = cVal(T.dl[0]); if ((up === 1 || up === 10) && hVal(T.dl).v === 21) return finish(T, now); // Dealer-Peek: Blackjack beendet die Runde sofort
  T.ph = 'play'; T.cur = null; next(T, now);
}
function next(T, now) {
  for (let i = 0; i < T.s.length; i++) { const x = T.s[i]; if (!x) continue; for (let j = 0; j < x.h.length; j++) if (x.h[j].st === 'play') {
    if (x.gone) { x.h[j].st = 'stand'; continue; } T.cur = [i, j]; T.d = now + CASINO.bTurn; return; } }
  T.cur = null; finish(T, now);
}
function finish(T, now) {
  const anyLive = T.s.some(x => x && x.h.some(h => h.st === 'stand' || h.st === 'dbl'));
  const dBJ = hVal(T.dl).v === 21 && T.dl.length === 2;
  if (anyLive && !dBJ) while (hVal(T.dl).v < 17) T.dl.push(draw(T)); // Dealer steht auf Soft 17
  const dv = hVal(T.dl).v;
  for (const x of T.s) { if (!x || !x.h.length) continue; const A = acct(x.u); let net = 0;
    for (const h of x.h) { const pv = hVal(h.c).v; let p = 0;
      if (h.st === 'bust') p = 0; else if (dBJ) p = h.st === 'bj' ? h.b : 0; else if (h.st === 'bj') p = h.b * 2.5;
      else if (dv > 21 || pv > dv) p = h.b * 2; else if (pv === dv) p = h.b;
      h.p = r2(p); net += p - h.b; if (A) payout(A, h.p, h.b, `Blackjack: ${p > h.b ? 'Gewinn' : p === h.b && p > 0 ? 'Unentschieden' : 'Verlust'}`); }
    x.net = r2(net); if (A) tally(A, net); }
  T.ph = 'res'; T.d = now + CASINO.bRes; T.cur = null;
}
function bjAct(A, T, op, now) {
  if (T.ph !== 'play' || !T.cur) return 'Gerade ist niemand am Zug.';
  const [i, j] = T.cur, x = T.s[i]; if (!x || x.u !== A.uid) return 'Du bist nicht am Zug.'; const h = x.h[j];
  if (op === 'hit') { h.c.push(draw(T)); const v = hVal(h.c).v; if (v > 21) h.st = 'bust'; else if (v === 21) h.st = 'stand'; }
  else if (op === 'stand') h.st = 'stand';
  else if (op === 'double') { if (h.c.length !== 2) return 'Verdoppeln geht nur mit zwei Karten.';
    if (h.b > availCash(A, null, true) + 1e-6) return 'Nicht genug freies Guthaben zum Verdoppeln.';
    const L = casLimit(A, T); if (h.b > L.left) return 'Tageslimit erlaubt kein Verdoppeln mehr.';
    stake(A, h.b, 'Blackjack: verdoppelt'); h.b *= 2; h.c.push(draw(T)); h.st = hVal(h.c).v > 21 ? 'bust' : 'dbl'; }
  else if (op === 'split') { if (h.c.length !== 2 || cRank(h.c[0]) !== cRank(h.c[1])) return 'Teilen geht nur mit einem Paar.'; if (x.h.length > 1) return 'Nur einmal teilen.';
    if (h.b > availCash(A, null, true) + 1e-6) return 'Nicht genug freies Guthaben zum Teilen.';
    const L = casLimit(A, T); if (h.b > L.left) return 'Tageslimit erlaubt kein Teilen mehr.';
    stake(A, h.b, 'Blackjack: geteilt'); const ace = cRank(h.c[0]) === 1, h2 = { c: [h.c.pop(), draw(T)], b: h.b, st: 'play', sp: 1 }; h.c.push(draw(T)); h.sp = 1; x.h.splice(j + 1, 0, h2);
    for (const k of [h, h2]) if (ace) k.st = 'stand'; else if (hVal(k.c).v === 21) k.st = 'stand'; } // geteilte Asse: je eine Karte; 21 nach Teilen ist kein Blackjack
  else return 'Unbekannter Zug.';
  if (h.st !== 'play') next(T, now); else T.d = now + CASINO.bTurn;
  return null;
}

/* ---------- Aktionen (vom Worker aufgerufen) ---------- */
export function casBet(A, id, b, now) {
  const T = casTable(id); if (!T) return 'Tisch nicht gefunden.'; const a = r2(Number(b.a));
  if (T.k === 'R') {
    if (T.ph === 'res') return 'Die Kugel rollt – gleich geht die nächste Runde los.';
    if (T.ph === 'idle' && CAS.paused) return 'Das Casino pausiert gerade (hohe Serverlast). Bitte später erneut versuchen.';
    const key = String(b.key || ''); if (!rNums(key)) return 'Ungültige Wette.';
    const mine = T.b.filter(x => x.u === A.uid), sofar = mine.reduce((s, x) => s + x.a, 0), same = mine.find(x => x.key === key);
    if (!same && mine.length >= CASINO.maxBets) return `Höchstens ${CASINO.maxBets} Wetten je Runde.`;
    const err = canStake(A, T, a, sofar); if (err) return err;
    stake(A, a, `Roulette: Einsatz ${key}`); if (same) same.a = r2(same.a + a); else T.b.push({ u: A.uid, nm: A.name, key, a });
    if (T.ph === 'idle') { T.ph = 'bet'; T.d = now + CASINO.rBet; } return null;
  }
  if (T.ph !== 'idle' && T.ph !== 'bet') return 'Die Runde läuft – setze zur nächsten.';
  if (T.ph === 'idle' && CAS.paused) return 'Das Casino pausiert gerade (hohe Serverlast). Bitte später erneut versuchen.';
  let i = seatOf(T, A.uid); if (i < 0) { i = T.s.indexOf(null); if (i < 0) return 'Alle Plätze sind besetzt.'; T.s[i] = { u: A.uid, nm: A.name, h: [], bet: 0, idle: 0 }; }
  const x = T.s[i]; x.gone = false; const err = canStake(A, T, a, x.bet); if (err) { if (!x.bet && !x.h.length && T.ph === 'idle') T.s[i] = null; return err; }
  stake(A, a, 'Blackjack: Einsatz'); x.bet = r2(x.bet + a);
  if (T.ph === 'idle') { T.ph = 'bet'; T.d = now + CASINO.bBet; T.dl = []; for (const s of T.s) if (s) { s.h = []; s.net = undefined; } }
  x.go = false; return null;
}
// Mehrere Roulette-Wetten in einem Zug („Nochmal“, „Alles verdoppeln“): erst alles prüfen, dann buchen – ganz oder gar nicht
export function casBetMulti(A, id, list, now) {
  const T = casTable(id); if (!T || T.k !== 'R') return 'Tisch nicht gefunden.'; if (!Array.isArray(list) || !list.length) return 'Keine Wetten.';
  if (list.length > CASINO.maxBets) return `Höchstens ${CASINO.maxBets} Wetten je Runde.`;
  const L = list.map(x => ({ key: String((x && x.key) || '').slice(0, 12), a: r2(Number(x && x.a)) }));
  if (L.some(x => !rNums(x.key) || !(x.a > 0))) return 'Ungültige Wette.';
  if (T.ph === 'res') return 'Die Kugel rollt – gleich geht die nächste Runde los.';
  if (T.ph === 'idle' && CAS.paused) return 'Das Casino pausiert gerade (hohe Serverlast). Bitte später erneut versuchen.';
  const mine = T.b.filter(x => x.u === A.uid), keys = new Set([...mine.map(x => x.key), ...L.map(x => x.key)]);
  if (keys.size > CASINO.maxBets) return `Höchstens ${CASINO.maxBets} Wetten je Runde.`;
  const sofar = mine.reduce((s, x) => s + x.a, 0), sum = r2(L.reduce((s, x) => s + x.a, 0));
  if (L.some(x => x.a < T.min)) return `Mindesteinsatz je Wette ${fmtE(T.min, 0)}.`;
  const err = canStake(A, T, sum, sofar); if (err) return err;
  for (const x of L) { const e = casBet(A, id, x, now); if (e) return e; } return null;
}
// „Austeilen“: wer gesetzt hat, kann die Setzphase verkürzen – es geht los, sobald alle Sitzenden gesetzt und bestätigt haben
export function casGo(A, id, now) {
  const T = casTable(id); if (!T || T.k !== 'B' || T.ph !== 'bet') return 'Gerade nicht möglich.'; const i = seatOf(T, A.uid); if (i < 0 || !(T.s[i].bet > 0)) return 'Erst setzen.';
  T.s[i].go = true; if (T.s.every(s => !s || (s.bet > 0 && s.go))) deal(T, now); return null;
}
export function casClear(A, id) {
  const T = casTable(id); if (!T || T.ph !== 'bet') return 'Einsätze lassen sich nur in der Setzphase zurücknehmen.';
  if (T.k === 'R') { const mine = T.b.filter(x => x.u === A.uid); if (!mine.length) return 'Du hast nichts gesetzt.'; const s = r2(mine.reduce((t, x) => t + x.a, 0)); T.b = T.b.filter(x => x.u !== A.uid); payout(A, s, s, 'Roulette: Einsatz zurück'); if (!T.b.length) { T.ph = 'idle'; T.d = 0; } return null; }
  const i = seatOf(T, A.uid); if (i < 0 || !(T.s[i].bet > 0)) return 'Du hast nichts gesetzt.'; const s = T.s[i].bet; T.s[i].bet = 0; payout(A, s, s, 'Blackjack: Einsatz zurück');
  if (!T.s.some(x => x && x.bet > 0)) { T.ph = 'idle'; T.d = 0; } return null;
}
export function casPlay(A, id, op, now) { const T = casTable(id); if (!T || T.k !== 'B') return 'Tisch nicht gefunden.'; return bjAct(A, T, op, now); }
// Platz verlassen: Einsatz in der Setzphase zurück, laufende Hände spielt die AFK-Regel (Stand) zu Ende
export function casLeave(A, id, now) {
  const T = casTable(id); if (!T || T.k !== 'B') return null; const i = seatOf(T, A.uid); if (i < 0) return null; const x = T.s[i];
  if (x.bet > 0) { payout(A, x.bet, x.bet, 'Blackjack: Einsatz zurück'); x.bet = 0; }
  if (T.ph === 'play' && x.h.some(h => h.st === 'play')) { x.gone = true; for (const h of x.h) if (h.st === 'play') h.st = 'stand'; if (T.cur && T.cur[0] === i) next(T, now); }
  else if (T.ph === 'res' || T.ph === 'play') x.gone = true; else T.s[i] = null;
  if (T.ph === 'bet' && !T.s.some(s => s && s.bet > 0)) { T.ph = 'idle'; T.d = 0; }
  else if (T.ph === 'bet' && T.s.some(s => s) && T.s.every(s => !s || (s.bet > 0 && s.go))) deal(T, now);
  return null;
}
// Fällige Phasen weiterschalten; liefert die geänderten Tisch-IDs
export function casStep(now) {
  const ch = [];
  for (const id in CAS.tb) { const T = CAS.tb[id]; if (T.ph === 'idle' || now < T.d) continue; ch.push(id);
    if (T.k === 'R') {
      if (T.ph === 'bet') { const z = rint(37); T.z = z; T.n.unshift(z); if (T.n.length > CASINO.hist) T.n.length = CASINO.hist;
        const per = new Map(); for (const x of T.b) { x.p = rPay(x.key, x.a, z); const q = per.get(x.u) || { s: 0, p: 0 }; q.s += x.a; q.p += x.p; per.set(x.u, q); }
        for (const [u, q] of per) { const A = acct(u); if (A) { tally(A, q.p - q.s); payout(A, r2(q.p), r2(q.s), `Roulette: ${z} ${rColor(z) === 'r' ? 'Rot' : rColor(z) === 'b' ? 'Schwarz' : 'Zero'}`); } }
        T.ph = 'res'; T.d = now + CASINO.rRes; }
      else { T.ph = 'idle'; T.d = 0; T.b = []; }
    } else {
      if (T.ph === 'bet') { if (T.s.some(s => s && s.bet > 0)) deal(T, now); else { T.ph = 'idle'; T.d = 0; } }
      else if (T.ph === 'play') { const [i, j] = T.cur || [-1, -1], h = T.s[i] && T.s[i].h[j]; if (h && h.st === 'play') h.st = 'stand'; next(T, now); } // AFK: automatisch stehen
      else { T.ph = 'idle'; T.d = 0; T.dl = []; T.cur = null; T.s = T.s.map(s => !s || s.gone ? null : (s.h = [], s.net = undefined, s)); }
    } }
  return ch;
}
export const casNext = () => { let t = Infinity; for (const id in CAS.tb) { const T = CAS.tb[id]; if (T.ph !== 'idle' && T.d < t) t = T.d; } return t; };
export function casMembers(id) { const T = CAS.tb[id]; if (!T) return []; return T.k === 'R' ? [...new Set(T.b.map(x => x.u))] : T.s.filter(Boolean).map(s => s.u); }
// Nach einem Neustart sind die Tische leer: offene Einsätze (Treuhand im Konto) neutral erstatten
export function casRecover(A) { const c = A.cas; if (!c || !(c.es > 0)) return false; const s = c.es; flow(A, s, 'Casino: offener Einsatz erstattet (Neustart)'); c.net = r2(c.net + s); c.es = 0; if (ENV.house) ENV.house(-s); return true; }
// Kompakte Sicht für Clients: keine UIDs, verdeckte Dealerkarte als 0
export function casView(id) {
  const T = casTable(id); if (!T) return null; const base = { id: T.id, k: T.k, nm: T.nm, min: T.min, tier: T.tier, ph: T.ph, d: T.d };
  if (T.k === 'R') return { ...base, n: T.n, z: T.ph === 'res' ? T.z : null, b: T.b.map(x => T.ph === 'res' ? [x.nm, x.key, x.a, x.p] : [x.nm, x.key, x.a]) };
  const hide = T.ph === 'play' && T.dl.length === 2;
  return { ...base, sh: T.shoe.length, dl: hide ? [T.dl[0], 0] : T.dl, cur: T.cur, s: T.s.map(x => x && { n: x.nm, bet: x.bet, go: !!x.go, h: x.h.map(h => [h.c, h.b, h.st, h.p]), net: x.net }) };
}
export function casLobby() { return TABLES.map(t => { const T = casTable(t.id); return { id: t.id, k: t.k, nm: t.nm, min: t.min, tier: t.tier, ph: T.ph, p: casMembers(t.id).length, n: T.k === 'R' ? T.n.slice(0, 6) : undefined }; }); }
