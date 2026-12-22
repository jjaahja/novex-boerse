// NOVEX Börse – Broker-Upgrades und Blocktrades (OTC).
// Broker-Stufen senken die Handelsgebühr (Multiplikator auf die Gebühr der Vermögensstufe, Haken: ENV.brokerMul in engine.js feeRateOf).
// Dafür zahlt der Spieler dauerhaft: einmalige Freischaltung plus monatliche Gebühr (beides Senke in die Reserve). Wer sich die Stufe nicht mehr leisten kann,
// wird automatisch eine Stufe zurückgestuft. Ab Stufe „Pro“ gibt es den Block-Desk: Großorders ab 2 Mio. € außerbörslich mit festem Abschlag,
// nur ein Bruchteil der Marktwirkung erreicht den Kurs (Ventil für Millionenorders), plus 0,15 % OTC-Gebühr. Marktdaten und Preise: engine.js (estimateExchange).
// Konto: A.brk = { lv, m (letzte Abrechnung, Monat), paid, bd (Tag), bn (Blocks heute), vol (Blockvolumen gesamt) }
import { M, hook, ENV, book, availCash, totals, estimateExchange, applyTrade, buyRoom, roomWhy, maxQ, reservedUnits, roundQty, isHalted, I, logHist, r2, fmt, fmtE, fmtQty, dayStart } from './engine.js';

export const BROKER = [
  { name: 'Basis', mul: 1, up: 0, mon: 0, min: 0, desc: 'Standardgebühr deiner Vermögensstufe.' },
  { name: 'Pro', mul: 0.75, up: 100e3, mon: 15e3, min: 5e6, desc: 'Gebühr ×0,75, Block-Desk für Großorders ab 2 Mio. €.' },
  { name: 'Premium', mul: 0.5, up: 500e3, mon: 80e3, min: 5e7, desc: 'Gebühr ×0,5 und günstigere Blocktrades (Abschlag ×0,8).' },
  { name: 'Institutional', mul: 0.3, up: 2.5e6, mon: 400e3, min: 5e8, desc: 'Gebühr ×0,3, Blocktrades mit Abschlag ×0,65.' },
  { name: 'Prime Broker', mul: 0.15, up: 12e6, mon: 2e6, min: 5e9, desc: 'Gebühr ×0,15, Blocktrades mit Abschlag ×0,5 und mehr Blocks je Tag.' }
];
export const BLK = { min: 2e6, base: 0.004, k: 0.5, q: 0.1, fee: 0.0015, share: 0.5, perDay: [0, 3, 4, 6, 10], disc: [1, 1, 0.8, 0.65, 0.5] };
const mkey = t => { const d = new Date(t); return d.getUTCFullYear() * 12 + d.getUTCMonth(); };
export const brokerLv = A => (A && A.brk && A.brk.lv) || 0;
ENV.brokerMul = A => { let m = BROKER[brokerLv(A)] ? BROKER[brokerLv(A)].mul : 1; if (A && A.reg && A.reg.lv >= 2) m *= 2; return m; }; // Kartellauflage: doppelte Gebühr (regulator.js)
const bk = A => A.brk || (A.brk = { lv: 0, m: 0, paid: 0, bd: 0, bn: 0, vol: 0 });

export function brokerSet(A, b) {
  if (A.kind === 'hold') return 'Broker-Stufen gelten für Spieler.'; const lv = Math.floor(Number(b.lv)); if (!(lv >= 0 && lv < BROKER.length)) return 'Unbekannte Stufe.';
  const k = bk(A), cur = k.lv, B = BROKER[lv];
  if (lv === cur) return 'Das ist deine aktuelle Stufe.';
  if (lv < cur) { k.lv = lv; ENV.note(A, `Broker-Stufe gewechselt: ${B.name}.`, ''); ENV.dirty(A); return null; }
  const T = totals(A).total; if (T < B.min) return `${B.name} gibt es ab ${fmtE(B.min, 0)} Vermögen.`;
  const cost = BROKER[lv].up - (lv > cur ? BROKER[cur].up : 0), tot = r2(cost + B.mon);
  if (tot > availCash(A, null, true) + 1e-6) return `Freischaltung ${fmtE(cost, 0)} plus erste Monatsgebühr ${fmtE(B.mon, 0)}: nicht genug freies Guthaben.`;
  A.cash -= tot; ENV.collect(tot); book(A, 'brk', -tot, `Broker ${B.name}: Freischaltung und Monatsgebühr`); k.lv = lv; k.m = mkey(M.t); k.paid = r2((k.paid || 0) + tot);
  ENV.note(A, `Broker ${B.name} aktiv: Gebühren ×${B.mul}.`, 'up'); ENV.dirty(A); return null;
}
// Monatliche Abrechnung bei der Eröffnung
hook('open', () => {
  const m = mkey(M.t);
  for (const A of ENV.accounts()) {
    const k = A.brk; if (!k || !k.lv || k.m === m || A.kind === 'hold') continue; const B = BROKER[k.lv];
    if (availCash(A, null, true) >= B.mon && totals(A).total >= B.min * 0.5) { A.cash -= B.mon; ENV.collect(B.mon); book(A, 'brk', -B.mon, `Broker ${B.name}: Monatsgebühr`); k.paid = r2((k.paid || 0) + B.mon); k.m = m; }
    else { k.lv--; k.m = m; ENV.note(A, `Broker-Gebühr nicht bezahlbar: Du wurdest auf „${BROKER[k.lv].name}“ zurückgestuft.`, 'dn', 'risk'); }
    ENV.dirty(A);
  }
});

/* ---------- Blocktrade ---------- */
// Vorschau (für die Ansicht): Preis, Abschlag, Gebühr, Marktvergleich
export function blockQuote(A, id, side, qty) {
  const x = I(id); if (!x || !(x.cls === 'stock' || x.cls === 'etf')) return { err: 'Blocktrades gibt es für Aktien und ETFs.' };
  if (x.delisted || x.matured) return { err: 'Nicht handelbar.' }; const lv = brokerLv(A); if (lv < 1) return { err: 'Der Block-Desk beginnt mit der Broker-Stufe „Pro“.' };
  if (!(Number(qty) > 0)) return { err: 'Menge fehlt.' };
  const dir = side === 'buy' ? 1 : -1, q = roundQty(x, Number(qty)); if (!(q > 0)) return { err: 'Menge zu klein.' };
  const e = estimateExchange(x, side, q, 0, A, true); if (!e.q) return { err: 'Keine Liquidität.' };
  const mid = x.price * q, disc = (BLK.base + BLK.k * Math.abs(e.impact)) * BLK.disc[lv], px = x.price * (1 + dir * disc), amount = r2(px * q), fee = r2(amount * BLK.fee);
  return { x, q, dir, px, amount, fee, total: dir > 0 ? amount + fee : amount - fee, disc, mid, mkt: e, capped: e.q < q, saving: dir > 0 ? e.total - (amount + fee) : (amount - fee) - e.total };
}
export function blockTrade(A, b) {
  if (A.kind === 'hold') return 'Der Block-Desk steht Spielern offen.'; if (M.halt) return 'Der Handel ist ausgesetzt.'; if (!M.isOpen) return 'Blocktrades laufen nur zu Börsenzeiten (täglich 08:00–22:00).';
  const side = b.side === 'sell' ? 'sell' : 'buy', Q = blockQuote(A, String(b.id), side, b.qty); if (Q.err) return Q.err; const { x, q, dir } = Q;
  if (isHalted(x)) return 'Der Wert ist gerade vom Handel ausgesetzt.'; if (q * x.price < BLK.min) return `Block-Mindestvolumen ${fmtE(BLK.min, 0)}.`;
  if (q * x.price > maxQ(x) * BLK.share) return `Zu groß für den Block-Desk: höchstens ${fmtE(maxQ(x) * BLK.share, 0)} je Block.`;
  const k = bk(A), today = dayStart(M.t); if (k.bd !== today) { k.bd = today; k.bn = 0; } if (k.bn >= BLK.perDay[brokerLv(A)]) return `Heute sind keine Blocks mehr frei (${BLK.perDay[brokerLv(A)]} je Tag).`;
  if (dir > 0) { const lk = ENV.resLock ? ENV.resLock(A, x.id) : null; if (lk) return lk; const room = buyRoom(A, x); if (q > room + 1e-9) return roomWhy(A, x, room); if (Q.total > availCash(A) + 1e-6) return `Nicht genug Guthaben: ${fmtE(Q.total, 0)} nötig.`; }
  else { const lk = ENV.bidLock ? ENV.bidLock(A, x.id) : null; if (lk) return lk; const p = A.pos[x.id]; if (!p || p.lock > M.t) return p ? 'Die Aktien sind noch gesperrt (Lock-up).' : 'Du besitzt diesen Wert nicht.'; if (q > p.qty - reservedUnits(A, x.id) + 1e-9) return `Frei verfügbar: ${fmtQty(x, Math.max(0, p.qty - reservedUnits(A, x.id)))}.`; }
  applyTrade(x, dir, Q.mkt.Q * BLK.q, true); // nur ein Bruchteil der Marktwirkung erreicht den Kurs
  let pnl = null;
  if (dir > 0) { A.cash -= Q.total; const p = A.pos[x.id] || (A.pos[x.id] = { qty: 0, cost: 0, t0: M.t }); p.qty = +(p.qty + q).toFixed(6); p.cost += Q.total; }
  else { const p = A.pos[x.id], c = p.cost * q / p.qty; pnl = Q.total - c; A.cash += Q.total; p.qty = +(p.qty - q).toFixed(6); p.cost -= c; p.rz = r2((p.rz || 0) + pnl); A.realized += pnl; book(A, 'pnl', pnl, `${x.name} (Block)`); if (p.qty <= 1e-9) delete A.pos[x.id]; }
  ENV.collect(Q.fee); book(A, 'fee', -Q.fee, `${x.name}: OTC-Gebühr`); k.bn++; k.vol = (k.vol || 0) + Q.amount;
  logHist(A, { t: M.t, id: x.id, nm: x.name, side: dir > 0 ? 'Blockkauf' : 'Blockverkauf', q, px: Q.px, amt: Q.amount, fee: Q.fee, pnl });
  ENV.note(A, `Blocktrade ${dir > 0 ? 'Kauf' : 'Verkauf'}: ${fmtQty(x, q)} ${x.name} zu ${fmt(Q.px, 2)} € (Abschlag ${fmt(Q.disc * 100, 2)} %). Gegenüber der Börse ${Q.saving >= 0 ? 'gespart' : 'Mehrkosten'}: ${fmtE(Math.abs(Q.saving), 0)}`, dir > 0 ? 'up' : 'dn');
  ENV.event(A, 'trade', { cls: x.cls, limit: false }); ENV.dirty(A); return null;
}
