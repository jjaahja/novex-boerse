// NOVEX Börse – Phase 3 (Geld-Senken & Endgame): gemeinsame Anbindung der neuen Module an den Worker und den Browser.
// Der Worker ruft p3Act für alle Aktionen aus P3_ACTS auf (eine Zeile in src/worker.js), tickMsg schickt p3Pub() mit (eine Zeile).
export * from './prop.js'; export * from './lux2.js'; export * from './auction.js'; export * from './broker.js'; export * from './regulator.js'; export * from './casino2.js';
import { M } from './engine.js';
import { propBuy, propSell, propPolicy } from './prop.js';
import { teamBuy, teamSell, teamCfg, teamCash } from './lux2.js';
import { aucList, aucBid, aucCancel } from './auction.js';
import { brokerSet, blockTrade } from './broker.js';
import { lotBuy, diceRoll } from './casino2.js';

const n = v => (v === null || v === undefined || v === '') ? NaN : Number(v), s = v => String(v === undefined || v === null ? '' : v).slice(0, 40);
const ACT = {
  prbuy: (A, b) => propBuy(A, { id: s(b.id), q: n(b.q) }),
  prsell: (A, b) => propSell(A, { id: s(b.id), q: n(b.q) }),
  prpol: (A, b) => propPolicy(A, { id: s(b.id), pol: s(b.pol) }),
  auclist: (A, b) => aucList(A, { k: s(b.k), it: s(b.it), q: n(b.q), p0: n(b.p0), h: n(b.h) }),
  aucbid: (A, b) => aucBid(A, { id: s(b.id), amt: n(b.amt) }),
  auccancel: (A, b) => aucCancel(A, { id: s(b.id) }),
  tmbuy: (A, b) => teamBuy(A, { id: s(b.id) }),
  tmsell: (A, b) => teamSell(A, { id: s(b.id) }),
  tmcfg: (A, b) => teamCfg(A, { id: s(b.id), st: b.st === undefined ? undefined : s(b.st), sp: b.sp === undefined ? undefined : s(b.sp) }),
  tmcash: (A, b) => teamCash(A, { id: s(b.id), amt: n(b.amt) }),
  brset: (A, b) => brokerSet(A, { lv: n(b.lv) }),
  blk: (A, b) => blockTrade(A, { id: s(b.id), side: b.side === 'sell' ? 'sell' : 'buy', qty: n(b.qty) }),
  lotbuy: (A, b) => lotBuy(A, { n: n(b.n) }),
  dice: (A, b) => diceRoll(A, { bet: s(b.bet), a: n(b.a) })
};
export const P3_ACTS = Object.keys(ACT);
export const p3Act = (A, b) => ACT[b.type] ? ACT[b.type](A, b) : 'Unbekannte Aktion.';
// Öffentlicher Zustand für den Live-Takt (nur bei Änderung gesendet): Immobilienpreise, Auktionen, Teams, Casino-Pools
export function p3Pub() {
  const P = M.prop, C = M.cas2, l = C && C.lot;
  return { prop: P ? { day: P.day, o: Object.fromEntries(Object.entries(P.o).map(([k, o]) => [k, { p: Math.round(o.p), free: o.free, h: o.h.slice(-60) }])) } : undefined, auc: M.auc, l2: M.l2,
    cas2: C ? { jp: C.jp, dr: C.dr, last: C.last, lot: { n: l.n, end: l.end, pot: l.pot, carry: l.carry, tk: l.tk } } : undefined };
}
export const P3_KEYS = ['prop', 'auc', 'l2', 'cas2'];
