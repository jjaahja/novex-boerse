/* Physischer Rohstoffhandel (Phase 4): die sechs Rohstoffe und die Coins sind direkt handelbar (engine.js isTradable, Abrechnung in EUR über q2e).
   Dieses Modul rechnet die Lagerkosten: Wer physisch hält, zahlt Lagerung/Versicherung (Gold wenig, Weizen und Gas viel), Coins zahlen Verwahrgebühr.
   Abgebucht wird wöchentlich vom Verrechnungskonto (kein Flow-Spam); reicht die Kasse nicht, wird die Position anteilig verwertet.
   Futures: bewusst nicht doppelt gebaut – Termingeschäfte auf Rohstoffe laufen über die vorhandenen CFDs/Optionsscheine/Optionen (Rohstoffe sind dort Basiswerte). */
import { M, ENV, hook, book, r2, q2e, fmt, posValue, roundQty, executeMarket } from './engine.js';

export const CX_STORE = { GOLD: 0.005, SILV: 0.008, COPR: 0.015, BRNT: 0.025, NGAS: 0.03, WHEA: 0.04 }; // p. a. vom Positionswert
export const CX_CUSTODY = 0.0015;                                                                         // Coins: Verwahrgebühr p. a.
const rateOf = x => x.cy ? CX_CUSTODY : CX_STORE[x.id] || 0.02;
export const cxRate = id => { const x = M.inst[id]; return x ? rateOf(x) : 0; };
export const cxPerDay = A => { let s = 0; for (const id in A.pos) { const x = M.inst[id], p = A.pos[id]; if (x && x.cls === 'cmd' && p.qty > 0) s += p.qty * x.price * q2e(x) * rateOf(x) / 365; } return s; };

hook('open', days => {
  for (const A of ENV.accounts()) {
    if (!A.pos) continue;
    const d = cxPerDay(A); if (!(d > 0)) continue;
    const c = A.cx || (A.cx = { acc: 0, last: M.t }); c.acc += d * days;
    if (M.t - c.last < 7 * 86400000 || c.acc < 0.01) continue;
    const k = r2(c.acc); c.acc = 0; c.last = M.t;
    // Reicht das Guthaben nicht, wird von jeder gelagerten Position anteilig so viel verkauft, dass die Kosten gedeckt sind
    const gap = k - Math.max(0, A.cash);
    if (gap > 0) { const L = Object.keys(A.pos).filter(id => M.inst[id] && M.inst[id].cls === 'cmd' && A.pos[id].qty > 0), sum = L.reduce((s, id) => s + posValue(id, A.pos[id]), 0);
      if (sum > 0) { const fr = Math.min(1, gap / sum * 1.02); for (const id of L) { const x = M.inst[id], q = Math.min(A.pos[id].qty, roundQty(x, A.pos[id].qty * fr) || A.pos[id].qty); executeMarket(A, x, 'sell', q, { label: 'Verkauf für Lagerkosten', noFee: true, force: true }); }
        ENV.note(A, `Dein Guthaben reichte nicht für die Lagerkosten – ein kleiner Teil deiner Rohstoffe und Coins wurde dafür verkauft.`, 'dn', 'money'); } }
    A.cash -= k; book(A, 'fee', -k, 'Lager- und Verwahrkosten Rohstoffe/Krypto'); ENV.collect && ENV.collect(k); ENV.dirty(A);
    ENV.note(A, `Lager- und Verwahrkosten: ${fmt(k, 2)} €`, 'dn');
  }
});
