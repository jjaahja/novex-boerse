// NOVEX Börse – Holdings (Phase 1): eigene juristische Personen der Spieler mit eigenem Depot.
// Eine Holding H ist ein kontoähnliches Objekt (gleiche Felder wie ein Spielerkonto, dazu kind: 'hold'). Dadurch laufen Orders,
// Dividenden, Kupons, Zinsen, Squeeze-out und Bezugsrechte ohne Sonderfälle – alle Schleifen über ENV.accounts() sehen auch Holdings.
// Der Server hält Holdings in einer eigenen Tabelle; Spieler kennen ihre Holdings über A.hs (IDs), der Browser über ENV.hold(id).
// Gesellschafterregister: H.own = [{ o: 'u<uid>', s: Anteil }] (Summe 1). Geschäftsführer H.gf darf für die Holding handeln.
import { M, hook, ENV, TIERS, newAccount, normalizeAccount, totals, availCash, book, extFlow, logHist, isOpen, fmtE, r2, DAY } from './engine.js';

export const HOLD = {
  max: 3,              // höchstens gleichzeitig bestehende Holdings je Gründer
  tier: 'Börsenlegende', // nötige Stufe (A.tierMax)
  minCap: 100e6,       // Mindestkapital bei Gründung – nur liquides Kapital (freies Euro-Guthaben, kein Kredit)
  fee: 2.5e6,          // Gründungsgebühr an die Zentralbank, verdoppelt sich je bestehender Holding des Gründers
  cool: 28 * DAY,      // Sperrfrist zwischen zwei Gründungen
  minRun: 50e6,        // Eigenkapital darunter: keine neuen Käufe
  mFee: 0.001,         // Verwaltungsgebühr je Monat (Anteil am Eigenkapital)
  mFeeMin: 500,
  outFee: 0.02,        // Ausschüttungsgebühr bei Entnahme und Auflösung
  nameMin: 3, nameMax: 40
};
export const HOLD_TIER = Math.max(0, TIERS.findIndex(t => t.name === HOLD.tier));
// Aktionen, die ein Geschäftsführer im Namen einer Holding ausführen darf (Feld „as“ der Anfrage)
export const HOLD_ACTS = ['order', 'cancel', 'fund', 'corp', 'watch'];

const monthKey = t => { const d = new Date(t); return d.getUTCFullYear() * 12 + d.getUTCMonth(); };
export const isHold = A => !!A && A.kind === 'hold';
export const ownKey = A => isHold(A) ? A.uid : 'u' + A.uid;
const holdOf = id => (ENV.hold ? ENV.hold(Number(id)) : null) || null;
const allHolds = () => ENV.holds ? [...ENV.holds()] : [];
export const holdsOf = A => (A && A.hs ? A.hs : []).map(holdOf).filter(H => H && !H.dead);
export const stakeOf = (H, A) => { const k = ownKey(A), e = H && H.own ? H.own.find(o => o.o === k) : null; return e ? e.s : 0; };
export const isGf = (A, H) => !!H && !!A && H.gf === A.uid;

/* ---------- Bewertung ---------- */
// Eigenkapital (NAV) einer Holding: Gesamtvermögen nach Schulden, nie negativ (beschränkte Haftung)
export function navOf(H, depth = 0) { if (!H || H.dead || depth > 3) return 0; const T = totals(H); return Math.max(0, T.total); }
// Wert der Holding-Anteile eines Spielers (oder einer Mutter-Holding) – Plug-in für totals()
export function holdVal(A) {
  if (!A || !A.hs || !A.hs.length) return 0;
  let v = 0; for (const H of holdsOf(A)) { if (H === A) continue; const s = stakeOf(H, A); if (s > 0) v += s * navOf(H); }
  return v;
}
ENV.holdVal = holdVal;

/* ---------- Gründung ---------- */
// Voraussetzungen als Liste (für die Oberfläche) und als erste Fehlermeldung (für den Server)
export const holdFee = A => HOLD.fee * Math.pow(2, foundedBy(A).length);
export const foundedBy = A => allHolds().length ? allHolds().filter(H => !H.dead && H.fd === A.uid) : holdsOf(A).filter(H => H.fd === A.uid);
const peCount = A => (A.pe || []).length + holdsOf(A).reduce((s, H) => s + (H.pe || []).length, 0);
export const liquidOf = A => Math.max(0, availCash(A, null, true)); // freies Euro-Guthaben ohne Kreditrahmen, abzüglich gesperrter Beträge
export function holdReqs(A) {
  const fee = holdFee(A), liq = liquidOf(A), n = foundedBy(A).length, wait = (A.hft || 0) + HOLD.cool - M.t;
  const listed = !!(A.venture && A.venture.status === 'public_listed'), bank = !!(A.bk && !A.bk.dead);
  return [
    { k: 'tier', ok: (A.tierMax || 0) >= HOLD_TIER, t: `Stufe ${HOLD.tier} erreicht`, v: (TIERS[A.tierMax || 0] || TIERS[0]).name },
    { k: 'pe', ok: peCount(A) >= 1, t: 'Mindestens ein übernommenes Unternehmen', v: `${peCount(A)} eigene ${peCount(A) === 1 ? 'Firma' : 'Firmen'}` },
    { k: 'ent', ok: listed || bank, t: 'Eigenes Startup an der Börse oder eigene Bank', v: listed ? 'Startup börsennotiert' : bank ? 'Bank vorhanden' : 'fehlt' },
    { k: 'liq', ok: liq >= HOLD.minCap + fee, t: `${fmtE(HOLD.minCap, 0)} liquides Kapital plus ${fmtE(fee, 0)} Gründungsgebühr`, v: `${fmtE(liq, 0)} frei verfügbar` },
    { k: 'max', ok: n < HOLD.max, t: `Höchstens ${HOLD.max} Holdings gleichzeitig`, v: `${n} bestehend` },
    { k: 'cool', ok: wait <= 0, t: 'Vier Wochen seit der letzten Gründung', v: wait > 0 ? `noch ${Math.ceil(wait / DAY)} Tage` : 'erfüllt' }
  ];
}
export function canFound(A) { const r = holdReqs(A).find(q => !q.ok); return r ? `Voraussetzung fehlt: ${r.t} (${r.v}).` : null; }
const cleanName = s => String(s || '').replace(/[\u0000-\u001f<>]/g, '').replace(/\s+/g, ' ').trim();
function nameErr(nm, self) {
  if (nm.length < HOLD.nameMin || nm.length > HOLD.nameMax) return `Name: ${HOLD.nameMin}–${HOLD.nameMax} Zeichen.`;
  const k = nm.toLowerCase();
  if (allHolds().some(H => H !== self && !H.dead && H.name.toLowerCase() === k)) return 'Diesen Namen trägt schon eine andere Holding.';
  if (ENV.accounts && [...ENV.accounts()].some(B => B.kind !== 'hold' && B.name.toLowerCase() === k)) return 'So heißt schon ein Spieler.';
  return null;
}
export function newHolding(name, gf, cap) {
  const H = newAccount(0, name, 0);
  Object.assign(H, { kind: 'hold', own: [{ o: 'u' + gf, s: 1 }], gf, fd: gf, parent: null, cr: M.t, feeM: monthKey(M.t), hs: [], tier: TIERS.length - 1, tierMax: TIERS.length - 1, start: cap });
  return normalizeHolding(H);
}
// Migration/Absicherung beim Laden: Holding-Felder ergänzen, Stufe fest auf die höchste (Ordergebühr)
export function normalizeHolding(H) {
  normalizeAccount(H); H.kind = 'hold'; if (!Array.isArray(H.own)) H.own = []; if (!Array.isArray(H.hs)) H.hs = [];
  H.tier = H.tierMax = TIERS.length - 1; H.credit = false; H.drip = !!H.drip;
  return H;
}
export function holdFound(A, b) {
  if (isHold(A)) return 'Nur Spieler können Holdings gründen.';
  const nm = cleanName(b && b.name), cap = r2(Number(b && b.cap));
  const e = nameErr(nm); if (e) return e;
  if (!(cap >= HOLD.minCap)) return `Mindestkapital: ${fmtE(HOLD.minCap, 0)}.`;
  const err = canFound(A); if (err) return err;
  const fee = holdFee(A);
  if (cap + fee > liquidOf(A) + 1e-6) return `Dafür reicht dein liquides Kapital nicht: nötig ${fmtE(cap + fee, 0)}, frei ${fmtE(liquidOf(A), 0)}. Verkaufe vorher Wertpapiere.`;
  if (!ENV.addHold) return 'Holdings werden auf dem Server gegründet.';
  const H = newHolding(nm, A.uid, cap); ENV.addHold(H); // vergibt H.hid und H.uid ('h' + hid)
  A.cash -= cap + fee; ENV.fee(fee);
  book(A, 'hold', -cap, `Stammkapital ${nm}`); book(A, 'fee', -fee, `Gründungsgebühr ${nm}`);
  logHist(A, { t: M.t, id: '', nm, side: 'Holding gegründet', q: 1, px: cap, amt: cap, fee: 0, pnl: null });
  H.cash = cap; book(H, 'start', cap, 'Stammkapital'); H.tw = { u: cap / 100 }; H.week = { k: M.week, start: cap, flow: 0, trades: 0 };
  A.hs = (A.hs || []).concat(H.hid); A.hft = M.t;
  ENV.note(A, `${nm} ist gegründet. Stammkapital ${fmtE(cap, 0)}, Gründungsgebühr ${fmtE(fee, 0)}. Wähle beim Handeln „${nm}“ als Depot.`, 'tier', 'info');
  ENV.dirty(A); ENV.dirty(H); return null;
}

/* ---------- Kapital: Einlage, Entnahme, Auflösung ---------- */
export function canAct(A, H) {
  if (!H || H.dead) return 'Diese Holding gibt es nicht mehr.';
  if (!isGf(A, H)) return 'Nur der Geschäftsführer darf für diese Holding handeln.';
  return null;
}
// Vor Käufen: Unterkapitalisierte Holdings dürfen nur noch verkaufen
export function holdOrderCheck(H, t, side) {
  if ((t === 'order' && side === 'buy') || (t === 'fund' && side === 'buy')) {
    const nav = navOf(H); if (nav < HOLD.minRun) return `${H.name} ist unterkapitalisiert (Eigenkapital ${fmtE(nav, 0)}, mindestens ${fmtE(HOLD.minRun, 0)}). Neue Käufe erst nach einer Einlage.`;
  }
  if (t === 'order' && (side === 'short' || side === 'cover')) return 'Holdings dürfen keine Leerverkäufe tätigen.';
  return null;
}
export function holdDeposit(A, H, amt) {
  const e = canAct(A, H); if (e) return e; amt = r2(Number(amt));
  if (!(amt >= 1000)) return 'Einlage: mindestens 1.000 €.';
  if (amt > liquidOf(A) + 1e-6) return `Nicht genug freies Guthaben (frei ${fmtE(liquidOf(A), 0)}).`;
  // Phase 1: Einlage nur durch den Alleingesellschafter (sonst verschöben sich die Anteile)
  if (H.own.length !== 1 || H.own[0].o !== ownKey(A)) return 'Einlagen gehen nur bei einer Holding mit einem einzigen Gesellschafter.';
  A.cash -= amt; book(A, 'hold', -amt, `Einlage ${H.name}`);
  H.cash += amt; book(H, 'cap', amt, `Einlage von ${A.name}`); H.week.flow += amt; extFlow(H, amt);
  logHist(A, { t: M.t, id: '', nm: H.name, side: 'Einlage Holding', q: 1, px: amt, amt, fee: 0, pnl: null });
  ENV.note(A, `${fmtE(amt, 0)} in ${H.name} eingelegt.`, 'up', 'money'); ENV.dirty(A); ENV.dirty(H); return null;
}
// Auszahlung an alle Gesellschafter nach Anteil; Gebühr geht an die Zentralbank
function payOut(H, amt, label) {
  const fee = r2(amt * HOLD.outFee), net = amt - fee; H.cash -= amt; ENV.fee(fee); book(H, 'cap', -amt, label); H.week.flow -= amt; extFlow(H, -amt);
  for (const o of H.own) {
    const B = o.o[0] === 'u' ? (ENV.acct ? ENV.acct(Number(o.o.slice(1))) : null) : holdOf(o.o.slice(1)); if (!B) continue;
    const g = r2(net * o.s), f = r2(fee * o.s); B.cash += g;
    book(B, 'hold', r2(amt * o.s), `${label} ${H.name}`); book(B, 'fee', -f, `Ausschüttungsgebühr ${H.name}`);
    logHist(B, { t: M.t, id: '', nm: H.name, side: label, q: 1, px: g, amt: g, fee: 0, pnl: null });
    ENV.dirty(B);
  }
  return { fee, net };
}
export function holdWithdraw(A, H, amt) {
  const e = canAct(A, H); if (e) return e; amt = r2(Number(amt));
  if (!(amt >= 1000)) return 'Entnahme: mindestens 1.000 €.';
  const free = Math.max(0, availCash(H, null, true)); if (amt > free + 1e-6) return `Die Holding hat nur ${fmtE(free, 0)} freies Guthaben. Verkaufe vorher Positionen der Holding.`;
  const nav = navOf(H); if (nav - amt < HOLD.minRun - 1e-6) return `Nach der Entnahme läge das Eigenkapital unter ${fmtE(HOLD.minRun, 0)}. Entnimm höchstens ${fmtE(Math.max(0, nav - HOLD.minRun), 0)} – oder löse die Holding auf.`;
  const r = payOut(H, amt, 'Entnahme');
  ENV.note(A, `Entnahme aus ${H.name}: ${fmtE(r.net, 0)} ausgezahlt, Ausschüttungsgebühr ${fmtE(r.fee, 0)}.`, 'up', 'money');
  ENV.dirty(A); ENV.dirty(H); return null;
}
// Auflösung: nur ohne Positionen und offene Geschäfte. Das restliche Guthaben geht abzüglich Gebühr an die Gesellschafter.
export function holdCloseCheck(H) {
  if (Object.keys(H.pos).length) return 'Verkaufe zuerst alle Positionen der Holding.';
  if (H.orders.some(isOpen)) return 'Streiche zuerst alle offenen Orders der Holding.';
  if (H.derivs.length || (H.shorts && Object.keys(H.shorts).length) || (H.deps && H.deps.length) || (H.pe && H.pe.length) || (H.loans && H.loans.length)) return 'Die Holding hat noch offene Geschäfte (Hebel, Festgeld, Firmen oder Kredite).';
  if (H.fxc && Object.values(H.fxc).some(v => v > 0.005)) return 'Tausche zuerst die Fremdwährung der Holding zurück.';
  if (H.co && H.co.length) return 'Die Holding hat noch offene Bezugsrechte.';
  if (H.hs && H.hs.length) return 'Die Holding hält noch Anteile an anderen Holdings.';
  return null;
}
export function holdClose(A, H) {
  const e = canAct(A, H) || holdCloseCheck(H); if (e) return e;
  if (H.own.length !== 1 || H.own[0].o !== ownKey(A)) return 'Auflösen kann nur der Alleingesellschafter.';
  const amt = r2(H.cash); let r = { net: 0, fee: 0 };
  if (amt > 0) r = payOut(H, amt, 'Auflösung'); else H.cash = 0;
  H.dead = true; A.hs = (A.hs || []).filter(id => id !== H.hid);
  ENV.note(A, `${H.name} ist aufgelöst. Ausgezahlt: ${fmtE(r.net, 0)} (Gebühr ${fmtE(r.fee, 0)}).`, 'up', 'info');
  if (ENV.dropHold) ENV.dropHold(H); ENV.dirty(A); return null;
}
export function holdRename(A, H, name) {
  const e = canAct(A, H); if (e) return e; const nm = cleanName(name), ne = nameErr(nm, H); if (ne) return ne;
  const old = H.name; H.name = nm; ENV.note(A, `${old} heißt jetzt ${nm}.`, '', 'info'); ENV.dirty(H); ENV.dirty(A); return null;
}
export function holdDrip(A, H, on) { const e = canAct(A, H); if (e) return e; H.drip = !!on; ENV.dirty(H); return null; }

/* ---------- Laufende Kosten ---------- */
// Verwaltungsgebühr einmal je Kalendermonat zur Börseneröffnung (Eigenkapital × 0,1 %, mindestens 500 €)
export const mgmtFee = H => r2(Math.max(HOLD.mFeeMin, navOf(H) * HOLD.mFee));
hook('open', () => {
  const mk = monthKey(M.t);
  for (const H of ENV.accounts()) {
    if (!isHold(H) || H.dead) continue;
    if (H.feeM === mk) continue;
    const f = mgmtFee(H); H.cash -= f; ENV.fee(f); book(H, 'fee', -f, 'Verwaltungsgebühr');
    logHist(H, { t: M.t, id: '', nm: 'Verwaltungsgebühr', side: 'Gebühr', q: 1, px: f, amt: f, fee: 0, pnl: null });
    H.feeM = mk; ENV.note(H, `Monatliche Verwaltungsgebühr: ${fmtE(f, 0)}.`, '', 'money'); ENV.dirty(H);
  }
});
