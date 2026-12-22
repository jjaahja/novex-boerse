// NOVEX Börse – High-Roller-Casino: VIP-Salons (Roulette/Blackjack mit hohen Limits), wöchentliche Lotterie, Würfelspiel mit Jackpot-Pool.
// Ergänzt casino.js (dessen Tageslimit, Treuhandbuchung und neutrale Flüsse genutzt werden). Die Bankroll des Hauses wächst mit dem Gesamtvermögen aller Spieler
// (ENV.houseRoll – ein Geld-Agent kann sie ersetzen), nicht nur mit der Reserve. Markt-State: M.cas2 = { jp, lot: { n, end, tk: { uid: Tickets }, pot, carry }, last }
import { M, hook, ENV, book, availCash, totals, extFlow, r2, fmtE, dayStart, weekStart, DAY, addNews } from './engine.js';
import { TABLES, casLimit, stake, payout, CASINO } from './casino.js';

// VIP-Salons: nur ab Stufe „Magnat“, eigene Höchsteinsätze
for (const t of [{ id: 'R3', k: 'R', nm: 'Roulette VIP-Salon', min: 100000, tier: 6, cap: 2e9, vip: 1 }, { id: 'B3', k: 'B', nm: 'Blackjack VIP-Salon', min: 100000, tier: 6, cap: 2e9, vip: 1 }]) if (!TABLES.some(x => x.id === t.id)) TABLES.push(t);
export const LOT = { price: 1000, max: 500, pot: 0.75, first: 0.5, second: 0.25, n2: 5 }; // 25 % vom Losumsatz in die Reserve, 25 % des Topfes laufen weiter
export const DICE = { min: 100, fee: 0.02, jpMin: 50000, jpShare: 0.3, seed: 1e5, bets: { lo: { nm: 'Niedrig (2–6)', p: 15 / 36, x: 2.3 }, hi: { nm: 'Hoch (8–12)', p: 15 / 36, x: 2.3 }, sev: { nm: 'Sieben', p: 6 / 36, x: 5.6 } } };
const rnd = () => { const a = new Uint32Array(1); globalThis.crypto.getRandomValues(a); return a[0] / 4294967296; };
const d6 = () => 1 + Math.floor(rnd() * 6);
const acct = uid => { for (const A of ENV.accounts()) if (A.uid === uid) return A; return null; };
const neutral = (A, X, txt) => { A.cash += X; book(A, 'lot', X, txt); if (A.week) A.week.flow += X; extFlow(A, X); };

hook('init', () => {
  if (!M.cas2) M.cas2 = { jp: DICE.seed, lot: { n: 1, end: 0, tk: {}, pot: 0, carry: 0 }, last: null };
  const l = M.cas2.lot; if (!l.end) l.end = weekStart(M.t) + 7 * DAY;
});
// Bankroll des Hauses: mindestens die Reserve, wächst mit 0,2 % des Gesamtvermögens aller Spieler (höchstens einmal je Minute neu gerechnet)
let hr = { t: 0, v: 0 };
ENV.houseRoll = () => { const now = Date.now(); if (now - hr.t > 60000) { let s = 0; for (const A of ENV.accounts()) if (A.kind !== 'hold') s += Math.max(0, totals(A).total); hr = { t: now, v: s * 0.002 }; } return Math.max(ENV.reserve ? ENV.reserve() : 0, hr.v); };

/* ---------- Lotterie ---------- */
export function lotBuy(A, b) {
  if (A.kind === 'hold') return 'Nur Spieler können Lose kaufen.'; const L = M.cas2.lot, n = Math.floor(Number(b.n)); if (!(n >= 1)) return 'Mindestens 1 Los.';
  const have = L.tk[A.uid] || 0; if (have + n > LOT.max) return `Höchstens ${LOT.max} Lose je Ziehung (du hast ${have}).`;
  const cost = r2(n * LOT.price); if (cost > availCash(A, null, true) + 1e-6) return `${n} Lose kosten ${fmtE(cost, 0)} – nicht genug freies Guthaben.`;
  neutral(A, -cost, `Lotterie: ${n} Lose`); L.tk[A.uid] = have + n; const pot = r2(cost * LOT.pot); L.pot = r2(L.pot + pot); ENV.collect(cost - pot);
  ENV.note(A, `${n} Lose für die Ziehung Nr. ${L.n} gekauft (${fmtE(cost, 0)}).`, ''); ENV.dirty(A); return null;
}
function draw() {
  const C = M.cas2, L = C.lot, ids = Object.keys(L.tk).filter(u => L.tk[u] > 0), total = ids.reduce((s, u) => s + L.tk[u], 0), pot = r2(L.pot + L.carry);
  const pick = skip => { let r = rnd() * ids.reduce((s, u) => s + (skip.has(u) ? 0 : L.tk[u]), 0); for (const u of ids) { if (skip.has(u)) continue; r -= L.tk[u]; if (r <= 0) return u; } return null; };
  let res = { n: L.n, t: M.t, pot, tickets: total, w: [] };
  if (total > 0) {
    const first = r2(pot * LOT.first), winners = [], sk = new Set(); const u1 = pick(new Set()); if (u1) { winners.push([u1, first]); sk.add(u1); }
    const second = r2(pot * LOT.second), cnt = Math.min(LOT.n2, ids.length - sk.size); const part = cnt > 0 ? r2(second / cnt) : 0; for (let i = 0; i < cnt; i++) { const u = pick(sk); if (!u) break; winners.push([u, part]); sk.add(u); }
    const paid = winners.reduce((s, w) => s + w[1], 0); L.carry = r2(pot - paid);
    for (const [u, amt] of winners) { const A = acct(+u) || acct(u); if (!A) { L.carry = r2(L.carry + amt); continue; } neutral(A, amt, `Lotterie: Ziehung ${L.n}`); res.w.push([A.name, amt]); ENV.note(A, `Lotterie Nr. ${L.n}: Du gewinnst ${fmtE(amt, 0)}!`, 'up'); ENV.dirty(A); }
    if (res.w.length) addNews(`Lotterie Nr. ${L.n}: ${res.w[0][0]} gewinnt ${fmtE(res.w[0][1], 0)}`, 1, null, { cat: 'macro', sub: `${total} Lose im Topf, Gesamtausschüttung ${fmtE(paid, 0)}.` });
  } else L.carry = pot;
  C.last = res; L.n++; L.tk = {}; L.pot = 0; L.end += 7 * DAY; if (L.end <= M.t) L.end = weekStart(M.t) + 7 * DAY;
}
hook('open', () => { if (M.cas2 && M.t >= M.cas2.lot.end) draw(); });

/* ---------- Würfelspiel ---------- */
export function diceRoll(A, b) {
  if (A.kind === 'hold') return 'Nur Spieler können spielen.'; const T = DICE.bets[b.bet]; if (!T) return 'Unbekannte Wette.'; const a = r2(Number(b.a)), L = casLimit(A, null);
  if (!(a >= DICE.min)) return `Mindesteinsatz ${fmtE(DICE.min, 0)}.`; if (L.left < a) return `Tageslimit erreicht: Du hast heute ${fmtE(-L.net, 0)} verloren.`; if (a > L.max + 1e-9) return `Höchstens ${fmtE(Math.max(0, L.max), 0)} je Wurf.`;
  const C = M.cas2; stake(A, a, 'Würfel: Einsatz'); C.jp = r2(C.jp + a * DICE.fee);
  const x = d6(), y = d6(), s = x + y, win = b.bet === 'lo' ? s <= 6 : b.bet === 'hi' ? s >= 8 : s === 7; let p = win ? r2(a * T.x) : 0, jp = 0;
  if (x === 6 && y === 6 && a >= DICE.jpMin) { jp = r2(C.jp * DICE.jpShare); C.jp = r2(C.jp - jp); /* kein Nachfüllen: Der Pool lebt nur von den 2 % der Einsätze */ p = r2(p + jp); }
  payout(A, p, a, `Würfel: ${x}+${y}${jp ? ' – JACKPOT' : ''}`);
  if (jp) { ENV.note(A, `JACKPOT! Doppelte Sechs – ${fmtE(jp, 0)} aus dem Jackpot-Pool.`, 'up'); addNews(`Jackpot geknackt: ${A.name} gewinnt ${fmtE(jp, 0)} beim Würfelspiel`, 1, null, { cat: 'macro' }); }
  if (!jp) ENV.note(A, `Würfel ${x} + ${y} = ${s}: ${p > 0 ? 'Gewinn ' + fmtE(p, 0) : 'verloren'}`, p > a ? 'up' : p > 0 ? '' : 'dn');
  C.dr = { u: A.name, x, y, a, p, jp, t: M.t }; ENV.dirty(A); return null;
}
export const diceLast = () => M.cas2 && M.cas2.dr;
