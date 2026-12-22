// NOVEX – Kapitalmaßnahmen der Börsenfirmen: Kapitalerhöhung mit Bezugsrecht und Aktienrückkauf-Angebot (Tender).
// Zur Eröffnung (open-Hook) mit kleiner Wahrscheinlichkeit; Anspruch erhält, wer bei Ankündigung Aktien hält (Stichtag = Ankündigung).
// Bezugsrechte haben einen Wert (Kurs − Bezugspreis) und zählen zum Vermögen – die Verwässerung kostet Aktionäre daher nichts.
// Nicht ausgeübte Rechte verkauft die Depotbank am Ende automatisch (3 % Abschlag). Rückkauf: Annahme bis 20 % des Bestands zum festen Preis.
import { M, ENV, hook, I, byCls, book, availCash, addNews, setWhy, clamp, r2, fmt, fmtE, fmtPx, fmtQty, fDate, DAY } from './engine.js';
import { addTradingDays } from './events.js';

export const CORP = { pR: 1 / 1800, pB: 1 / 1400, max: 2, days: 5, disc: [0.15, 0.25], ratio: [6, 12], prem: [0.05, 0.12], cap: 0.2, sellCut: 0.03 };
const C = () => M.co || (M.co = { seq: 1, list: [] });
const rnd = (a, b) => a + Math.random() * (b - a);
export const corpOf = A => (A.co || []).filter(c => C().list.some(o => o.id === c.o));
export const offerOf = id => C().list.find(o => o.id === id);

function announce(x, k) {
  const D = C(), P = x.price, exp = addTradingDays(M.t, CORP.days) + 20 * 3600000;
  if (k === 'r') {
    const n = Math.round(rnd(CORP.ratio[0], CORP.ratio[1])), S = r2(P * (1 - rnd(CORP.disc[0], CORP.disc[1]))), terp = (n * P + S) / (n + 1);
    const o = { id: D.seq++, x: x.id, k, n, S, P0: P, t: M.t, exp }; D.list.push(o);
    x.f *= terp / P; x.price = x.f * Math.exp(x.tr || 0); x.shares = Math.round(x.shares * (1 + 1 / n)); // Abschlag um den Bezugsrechtswert, neue Aktien (von Banken garantiert)
    for (const A of ENV.accounts()) { const p = A.pos[x.id]; if (!p || !(p.qty > 0)) continue; (A.co || (A.co = [])).push({ o: o.id, k, x: x.id, q: +(p.qty / n).toFixed(4), S, exp });
      ENV.note(A, `${x.name}: Kapitalerhöhung – du erhältst Bezugsrechte für ${fmt(p.qty / n, 2)} neue Aktien zu je ${fmtE(S)}. Ausüben bis ${fDate(exp).slice(0, 6)} (Übersicht → Kapitalmaßnahmen).`, 'tier', 'money'); ENV.dirty(A); }
    addNews(`${x.name} kündigt Kapitalerhöhung an: 1 neue Aktie je ${n} alte zu ${fmtE(S)} (${fmt((1 - S / P) * 100, 0)} % Abschlag)`, -1, [x.id], { cat: 'corp' });
    setWhy(x, `Kapitalerhöhung: Kurs um den Wert des Bezugsrechts angepasst`, terp / P - 1);
    if (ENV.shortRights) ENV.shortRights(x, P - terp, `${x.name}: Kapitalerhöhung`); // Leerverkäufer gleichen den Bezugsrechtswert aus
  } else {
    const prem = rnd(CORP.prem[0], CORP.prem[1]), Pt = r2(P * (1 + prem)), o = { id: D.seq++, x: x.id, k, Pt, P0: P, t: M.t, exp }; D.list.push(o);
    x.f *= 1.02; x.price = x.f * Math.exp(x.tr || 0);
    for (const A of ENV.accounts()) { const p = A.pos[x.id]; if (!p || !(p.qty > 0)) continue; (A.co || (A.co = [])).push({ o: o.id, k, x: x.id, q: +(p.qty * CORP.cap).toFixed(4), Pt, exp });
      ENV.note(A, `${x.name} bietet dir den Rückkauf von bis zu ${fmt(p.qty * CORP.cap, 2)} Aktien zu ${fmtE(Pt)} an (${fmt(prem * 100, 1)} % über dem Kurs). Annahme bis ${fDate(exp).slice(0, 6)}.`, 'tier', 'money'); ENV.dirty(A); }
    addNews(`${x.name} startet Aktienrückkauf: Angebot an alle Aktionäre zu ${fmtE(Pt)} je Aktie (+${fmt(prem * 100, 1)} %)`, 1, [x.id], { cat: 'corp' });
    setWhy(x, 'Aktienrückkauf angekündigt', 0.02);
  }
}
// Rechte/Angebote annehmen: q = Anzahl neuer bzw. angedienter Aktien (Standard: alles)
export function corpAct(A, b) {
  const c = (A.co || []).find(c => c.o === Number(b.o)), o = c && offerOf(c.o); if (!c || !o) return 'Angebot nicht gefunden oder abgelaufen.';
  const x = I(o.x); if (!x || x.delisted) return 'Die Aktie wird nicht mehr gehandelt.';
  let q = Number(b.q) > 0 ? Math.min(Number(b.q), c.q) : c.q; q = Math.floor(q * 1e4) / 1e4; if (!(q > 0)) return 'Ungültige Menge.';
  if (c.k === 'r') {
    const pay = r2(q * c.S); if (pay > availCash(A, null, true) + 1e-6) return `Nicht genug Guthaben: ${fmtE(pay)} nötig.`;
    A.cash -= pay; const p = A.pos[x.id] || (A.pos[x.id] = { qty: 0, cost: 0, t0: M.t }); p.qty = +(p.qty + q).toFixed(6); p.cost += pay;
    A.hist.unshift({ t: M.t, id: x.id, nm: x.name, side: 'Bezug', q, px: c.S, amt: pay, fee: 0, pnl: null }); if (A.hist.length > 300) A.hist.length = 300;
    ENV.note(A, `Bezugsrechte ausgeübt: ${fmtQty(x, q)} ${x.name} zu ${fmtE(c.S)}.`, 'up', 'money');
  } else {
    const p = A.pos[x.id]; if (!p || p.qty < q - 1e-9) return 'So viele Aktien hast du nicht mehr.'; if (p.lock > M.t) return 'Deine Aktien sind noch gesperrt (Lock-up).'; const lk = ENV.bidLock ? ENV.bidLock(A, x.id) : null; if (lk) return lk;
    const amt = r2(q * c.Pt), cost = p.cost * q / p.qty, pnl = amt - cost; A.cash += amt; p.qty = +(p.qty - q).toFixed(6); p.cost -= cost; p.rz = r2((p.rz || 0) + pnl); A.realized += pnl; book(A, 'pnl', pnl, x.name);
    if (p.qty <= 1e-9) delete A.pos[x.id]; x.shares = Math.max(1, Math.round(x.shares - q));
    A.hist.unshift({ t: M.t, id: x.id, nm: x.name, side: 'Rückkauf', q, px: c.Pt, amt, fee: 0, pnl }); if (A.hist.length > 300) A.hist.length = 300;
    ENV.note(A, `Rückkauf angenommen: ${fmtQty(x, q)} ${x.name} zu ${fmtE(c.Pt)} (${fmtE(amt)}).`, 'up', 'money');
  }
  c.q = +(c.q - q).toFixed(4); if (c.q < 1e-4) A.co = A.co.filter(z => z !== c); ENV.dirty(A); return null;
}
// Wert offener Bezugsrechte (für totals): je neue Aktie Kurs − Bezugspreis
export function rightsValue(A) { let v = 0; for (const c of A.co || []) if (c.k === 'r') { const x = M.inst[c.x]; if (x) v += Math.max(0, x.price - c.S) * c.q; } return v; } // in totals (engine.js) als Teil von sec
function expire() {
  const D = C(); if (!D.list.length) return;
  const gone = new Set(D.list.filter(o => M.t >= o.exp).map(o => o.id)); if (!gone.size) return;
  D.list = D.list.filter(o => !gone.has(o.id));
  for (const A of ENV.accounts()) { if (!A.co || !A.co.length) continue; let ch = false;
    for (const c of A.co) { if (!gone.has(c.o)) continue; ch = true; const x = M.inst[c.x];
      if (c.k === 'r' && x) { const v = r2(Math.max(0, x.price - c.S) * c.q * (1 - CORP.sellCut)); if (v > 0) { A.cash += v; book(A, 'corp', v, `Bezugsrechte ${x.name} automatisch verkauft`); ENV.note(A, `Nicht ausgeübte Bezugsrechte ${x.name} wurden für ${fmtE(v)} verkauft.`, 'div', 'money'); } } }
    if (ch) { A.co = A.co.filter(c => !gone.has(c.o)); ENV.dirty(A); } }
}
hook('open', () => {
  expire(); const D = C(); if (D.list.length >= CORP.max) return;
  const st = byCls('stock').filter(x => !x.player && !x.delisted && !x.halt && !D.list.some(o => o.x === x.id));
  for (const x of st) { const r = Math.random(); if (r < CORP.pR) { announce(x, 'r'); break; } if (r < CORP.pR + CORP.pB) { announce(x, 'b'); break; } }
});
export const corpAnnounce = announce; // für Tests und den Betreiber
