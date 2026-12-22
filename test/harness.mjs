import * as E from '../public/market.js';
export { E };
export function boot(o = {}) {
  // Berliner Zeit wird als UTC-Zahl geführt; Mittwoch 10:00
  E.createWorld(Date.UTC(2026, 11, 16, 10, 0));
  const W = { accts: new Map(), holds: new Map(), hseq: 0, reserve: 1e8, minted: 0, paid: 0, notes: [], events: [] };
  E.setEnv({ srv: true, accounts: () => [...W.accts.values(), ...[...W.holds.values()].filter(h => !h.dead)],
    note: (A, m) => { W.notes.push([A.uid, m]); if (W.notes.length > 5000) W.notes.shift(); }, dirty: () => {}, hold: id => W.holds.get(id), holds: () => W.holds.values(),
    addHold: H => { H.hid = ++W.hseq; H.uid = 'h' + H.hid; W.holds.set(H.hid, H); }, dropHold: H => { H.dead = true; W.holds.delete(H.hid); },
    fee: a => { if (a > 0) W.reserve += a; }, collect: a => { if (a > 0) W.reserve += a; }, event: (A, t, d) => W.events.push([A.uid, t]), week: () => {},
    pay: (A, amt, cat, l) => { A.cash += amt; W.minted += amt; E.book(A, cat || 'x', amt, l); return true; },
    reward: (A, amt, l) => { amt = Math.min(amt, W.reserve); A.cash += amt; W.reserve -= amt; W.paid += amt; return true; },
    loss: a => { W.reserve = Math.max(0, W.reserve - a); }, acct: u => W.accts.get(u), reserve: () => W.reserve, house: d => { W.reserve = Math.max(0, W.reserve + d); } });
  W.add = (uid, name, cash) => { const A = E.newAccount(uid, name, cash); A.week.k = E.M.week; W.accts.set(uid, A); return A; };
  W.day = (n = 1) => { for (let i = 0; i < n; i++) E.advanceTo(E.M.t + 86400000); };
  W.last = (uid, n = 3) => W.notes.filter(x => x[0] === uid).slice(-n).map(x => x[1]);
  return W;
}
export const f = (x, d = 0) => Number(x).toLocaleString('de-DE', { maximumFractionDigits: d });
