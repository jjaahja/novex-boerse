// NOVEX Börse – Holdings (Phase 1–3): eigene juristische Personen der Spieler mit eigenem Depot, Firmen, Startup, Bank, Krediten und beschränkter Haftung.
// Eine Holding H ist ein kontoähnliches Objekt (gleiche Felder wie ein Spielerkonto, dazu kind: 'hold'). Dadurch laufen Orders,
// Dividenden, Kupons, Zinsen, Squeeze-out und Bezugsrechte ohne Sonderfälle – alle Schleifen über ENV.accounts() sehen auch Holdings.
// Der Server hält Holdings in einer eigenen Tabelle; Spieler kennen ihre Holdings über A.hs (IDs), der Browser über ENV.hold(id).
// Gesellschafterregister: H.own = [{ o: 'u<uid>', s: Anteil }] (Summe 1). Geschäftsführer H.gf darf für die Holding handeln.
import { M, hook, ENV, I, TIERS, newAccount, normalizeAccount, totals, availCash, book, extFlow, coreFlow, logHist, isOpen, reservedUnits, posValue, roundQty, coValue, fmtE, fmt, fmtQty, r2, DAY, YR, derivValue, fxValue, depValue, addNews, CCYS } from './engine.js';
import { vxHoldValue } from './venture.js';
import { PE_TAX, PE_TAX_HOLD } from './data.js';
import { cleanAuto } from './auto.js';
import './bank.js'; // Bewertungs-Plug-ins der Bank vor dem Umhüllen laden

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
  backFee: 0.02,       // Gebühr beim Zurückholen eingebrachter Werte (auf den aktuellen Wert, zahlt die Holding)
  pierce: 0.2,         // Durchgriffshaftung, wenn die EK-Quote zum letzten Monatsstichtag darunter lag
  haircut: 0.9,        // Verwertung von Wertpapieren und Hebelprodukten in der Insolvenz
  peHaircut: 0.7,      // Verwertung eigener Firmen, Startup und Bank in der Insolvenz
  malus: YR,           // Ratingmalus nach einer Insolvenz
  nameMin: 3, nameMax: 40
};
export const HOLD_TIER = Math.max(0, TIERS.findIndex(t => t.name === HOLD.tier));
// Aktionen, die ein Geschäftsführer im Namen einer Holding ausführen darf (Feld „as“ der Anfrage)
export const HOLD_ACTS = ['order', 'cancel', 'fund', 'corp', 'watch', 'bid', 'vote', 'strat', 'ipo', 'credit', 'loan', 'repay'];

const monthKey = t => { const d = new Date(t); return d.getUTCFullYear() * 12 + d.getUTCMonth(); };
export const isHold = A => !!A && A.kind === 'hold';
export const ownKey = A => isHold(A) ? A.uid : 'u' + A.uid;
const holdOf = id => (ENV.hold ? ENV.hold(Number(id)) : null) || null;
const allHolds = () => ENV.holds ? [...ENV.holds()] : [];
export const holdsOf = A => (A && A.hs ? A.hs : []).map(holdOf).filter(H => H && !H.dead);
export const stakeOf = (H, A) => { const k = ownKey(A), e = H && H.own ? H.own.find(o => o.o === k) : null; return e ? e.s : 0; };
export const isGf = (A, H) => !!H && !!A && H.gf === A.uid;
const acctOf = uid => { if (ENV.acct) return ENV.acct(uid) || null; for (const B of ENV.accounts()) if (B.uid === uid) return B; return null; };
// Konzern: Spieler und alle seine Holdings (für die Kartellgrenze in ma.js)
export function groupOf(A) {
  if (!A) return [];
  if (isHold(A)) { const B = acctOf(A.gf); return B ? groupOf(B) : [A]; }
  return [A, ...holdsOf(A)];
}
ENV.group = groupOf;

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

/* ---------- Startup und Bank im Eigentum einer Holding (Verweis A.venture.hold / A.bk.hold = H.hid, H.lnk = { v, b }) ---------- */
// Die Objekte bleiben beim Gründer (Steuerung, Entscheidungen, Erfolge); Wert und Geldflüsse gehören der Holding.
const objOf = (A, k) => A ? (k === 'v' ? A.venture : A.bk) : null;
const objOk = (o, k) => !!o && (k === 'v' ? o.status === 'private_startup' : !o.dead);
// Konto des verknüpften Gründers – nur solange der Verweis auf beiden Seiten gilt
export function linkAcct(H, k) {
  const uid = H && H.lnk ? H.lnk[k] : null; if (uid === null || uid === undefined) return null;
  const A = acctOf(uid), o = objOf(A, k); return o && o.hold === H.hid && objOk(o, k) ? A : null;
}
// Wem gehört das Startup (k = 'v') bzw. die Bank (k = 'b') des Spielers? Holding oder der Spieler selbst
export function payee(A, k) {
  const o = objOf(A, k); if (!o || o.hold === undefined || o.hold === null || isHold(A)) return A;
  const H = holdOf(o.hold); return H && !H.dead && H.lnk && H.lnk[k] === A.uid ? H : A;
}
ENV.payee = payee;
export const ownerHold = (A, k) => { const P = payee(A, k); return P !== A ? P : null; };
// Verweis lösen (nach Exit, Börsengang, Zurückholen)
export function unlink(A, k) {
  const o = objOf(A, k); if (!o) return; const H = o.hold !== undefined && o.hold !== null ? holdOf(o.hold) : null;
  delete o.hold; if (H && H.lnk && H.lnk[k] === A.uid) { H.lnk[k] = null; ENV.dirty(H); } ENV.dirty(A);
}
ENV.unlink = unlink;
// Bewertung: Wert genau einmal zählen – beim Spieler raus, bei der Holding rein. Kreditsicherheit nur beim Eigentümer.
const vv0 = ENV.ventVal, bv0 = ENV.bankVal, lv0 = ENV.ventLV;
ENV.ventVal = A => {
  if (isHold(A)) { const B = linkAcct(A, 'v'); return B ? Math.max(0, vv0(B) - vxHoldValue(B)) : 0; }
  return payee(A, 'v') !== A ? vxHoldValue(A) : vv0(A);
};
ENV.bankVal = A => { if (isHold(A)) { const B = linkAcct(A, 'b'); return B ? bv0(B) : 0; } return payee(A, 'b') !== A ? 0 : bv0(A); };
ENV.ventLV = A => isHold(A) || payee(A, 'v') !== A ? 0 : lv0(A);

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
  normalizeAccount(H); H.kind = 'hold'; if (!Array.isArray(H.own)) H.own = []; if (!Array.isArray(H.hs)) H.hs = []; if (!H.lnk) H.lnk = { v: null, b: null };
  H.tier = H.tierMax = TIERS.length - 1; H.credit = !!H.credit; H.drip = !!H.drip; if (!H.ekq) H.ekq = { t: H.cr || M.t, q: 1 };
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
  if ((t === 'order' && side === 'buy') || (t === 'fund' && side === 'buy') || t === 'bid') {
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
  if (linkAcct(H, 'v') || linkAcct(H, 'b')) return 'Hole zuerst Startup und Bank aus der Holding zurück.';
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

/* ---------- Einbringen und Zurückholen (Phase 2) ---------- */
// Nur der Alleingesellschafter, der zugleich Geschäftsführer ist. Für den Spieler vermögensneutral (Wert wandert in die Holding),
// bei der Holding ein Kapitalzufluss. Zurückholen kostet HOLD.backFee auf den aktuellen Wert, bezahlt aus dem Guthaben der Holding.
function soleErr(A, H) {
  const e = canAct(A, H); if (e) return e;
  if (H.own.length !== 1 || H.own[0].o !== ownKey(A)) return 'Einbringen und Zurückholen gehen nur bei einer Holding mit einem einzigen Gesellschafter.';
  return null;
}
// Anteilswert der Holding nachführen; core = false für Startup und Bank (zählen nicht zur Kernrendite)
function capFlow(H, X, txt, core) {
  book(H, 'cap', X, txt); H.week.flow += X;
  if (core) { extFlow(H, X); return; }
  const T = totals(H).total, before = (T - X) / H.tw.u; if (before > 1e-6) H.tw.u += X / before; else H.tw.u = Math.max(T, 1) / 100;
}
function backFee(H, X, what) {
  const fee = r2(X * HOLD.backFee), free = Math.max(0, availCash(H, null, true));
  if (fee > free + 1e-6) return { err: `Zurückholen kostet ${fmtE(fee, 0)} (${fmt(HOLD.backFee * 100, 0)} % von ${what}). ${H.name} hat nur ${fmtE(free, 0)} freies Guthaben.` };
  return { fee };
}
function payBack(H, fee, txt) { if (!(fee > 0)) return; H.cash -= fee; ENV.fee(fee); book(H, 'fee', -fee, txt); }
// Teilmenge einer Position verschieben: Einstand anteilig, Haltedauer und Lock-up wandern mit
function movePos(F, T, id, qty) {
  const p = F.pos[id], full = qty >= p.qty - 1e-9, c = full ? p.cost : p.cost * qty / p.qty;
  const q = full ? p.qty : qty, t = T.pos[id];
  if (t) { t.qty = +(t.qty + q).toFixed(6); t.cost = r2(t.cost + c); t.t0 = Math.min(t.t0 || M.t, p.t0 || M.t); if (p.lock > (t.lock || 0)) t.lock = p.lock; }
  else { T.pos[id] = { qty: q, cost: r2(c), t0: p.t0 || M.t }; if (p.lock) T.pos[id].lock = p.lock; }
  if (full) delete F.pos[id]; else { p.qty = +(p.qty - q).toFixed(6); p.cost = r2(p.cost - c); }
  return q;
}
function posQty(F, id, qty) {
  const x = M.inst[id], p = F.pos[id]; if (!x || !p) return { err: 'Diese Position gibt es nicht.' };
  let q = Number(qty); if (!(q > 0)) return { err: 'Bitte eine Menge angeben.' };
  if (q >= p.qty - 1e-9) q = p.qty; else q = roundQty(x, q);
  if (!(q > 0)) return { err: 'Die Menge ist zu klein.' };
  const free = p.qty - reservedUnits(F, id); if (q > free + 1e-9) return { err: `In offenen Verkaufsorders reserviert – frei sind ${fmt(Math.max(0, free), 4)} Stück.` };
  return { x, q };
}
export function holdPutPos(A, H, id, qty) {
  const e = soleErr(A, H); if (e) return e;
  const r = posQty(A, id, qty); if (r.err) return r.err;
  const X = r2(posValue(id, { qty: r.q })); movePos(A, H, id, r.q); cleanAuto(A);
  capFlow(H, X, `Einbringung ${r.x.name}`, true);
  logHist(A, { t: M.t, id, nm: r.x.name, side: `In ${H.name} übertragen`, q: r.q, px: r.x.price, amt: X, fee: 0, pnl: null });
  logHist(H, { t: M.t, id, nm: r.x.name, side: 'Eingebracht', q: r.q, px: r.x.price, amt: X, fee: 0, pnl: null });
  ENV.note(A, `${fmtQty(r.x, r.q)} ${r.x.name} (${fmtE(X, 0)}) in ${H.name} übertragen.`, 'up', 'info'); ENV.dirty(A); ENV.dirty(H); return null;
}
export function holdTakePos(A, H, id, qty) {
  const e = soleErr(A, H); if (e) return e;
  const r = posQty(H, id, qty); if (r.err) return r.err;
  const X = r2(posValue(id, { qty: r.q })), f = backFee(H, X, 'dem Kurswert'); if (f.err) return f.err;
  payBack(H, f.fee, `Rückübertragung ${r.x.name}`); movePos(H, A, id, r.q); cleanAuto(H);
  capFlow(H, -X, `Rückübertragung ${r.x.name}`, true);
  logHist(H, { t: M.t, id, nm: r.x.name, side: `An ${A.name} zurück`, q: r.q, px: r.x.price, amt: X, fee: f.fee, pnl: null });
  logHist(A, { t: M.t, id, nm: r.x.name, side: `Aus ${H.name} zurück`, q: r.q, px: r.x.price, amt: X, fee: 0, pnl: null });
  ENV.note(A, `${fmtQty(r.x, r.q)} ${r.x.name} aus ${H.name} zurückgeholt. Gebühr ${fmtE(f.fee, 0)} (zahlt die Holding).`, 'up', 'info'); ENV.dirty(A); ENV.dirty(H); return null;
}
// Übernommene Firmen
export function holdPutPe(A, H, coId) {
  const e = soleErr(A, H); if (e) return e;
  const co = (A.pe || []).find(c => c.id === String(coId)); if (!co) return 'Dieses Unternehmen gehört dir nicht.';
  const X = r2(coValue(co)); A.pe.splice(A.pe.indexOf(co), 1); (H.pe || (H.pe = [])).push(co);
  capFlow(H, X, `Einbringung ${co.name}`, true);
  logHist(A, { t: M.t, id: co.id, nm: co.name, side: `In ${H.name} eingebracht`, q: 1, px: X, amt: X, fee: 0, pnl: null });
  ENV.note(A, `${co.name} (${fmtE(X, 0)}) gehört jetzt ${H.name}. Quartalsgewinne werden dort mit ${fmt(PE_TAX_HOLD * 100, 0)} % statt ${fmt(PE_TAX * 100, 0)} % besteuert.`, 'up', 'info'); ENV.dirty(A); ENV.dirty(H); return null;
}
export function holdTakePe(A, H, coId) {
  const e = soleErr(A, H); if (e) return e;
  const co = (H.pe || []).find(c => c.id === String(coId)); if (!co) return 'Dieses Unternehmen gehört nicht der Holding.';
  const X = r2(coValue(co)), f = backFee(H, X, 'dem Unternehmenswert'); if (f.err) return f.err;
  payBack(H, f.fee, `Rückübertragung ${co.name}`); H.pe.splice(H.pe.indexOf(co), 1); (A.pe || (A.pe = [])).push(co);
  capFlow(H, -X, `Rückübertragung ${co.name}`, true);
  logHist(A, { t: M.t, id: co.id, nm: co.name, side: `Aus ${H.name} zurück`, q: 1, px: X, amt: X, fee: 0, pnl: null });
  ENV.note(A, `${co.name} gehört wieder dir. Gebühr ${fmtE(f.fee, 0)} (zahlt ${H.name}).`, 'up', 'info'); ENV.dirty(A); ENV.dirty(H); return null;
}
// Startup (k = 'v') und Bank (k = 'b'): Eigentumsverweis setzen bzw. lösen
const linkVal = (A, k) => k === 'v' ? Math.max(0, vv0(A) - vxHoldValue(A)) : bv0(A);
export function holdPutLink(A, H, k) {
  const e = soleErr(A, H); if (e) return e; if (k !== 'v' && k !== 'b') return 'Unbekannt.';
  const o = objOf(A, k);
  if (!o || !objOk(o, k)) return k === 'v' ? (o && o.status === 'public_listed' ? 'Dein Startup ist börsennotiert – übertrage stattdessen die Aktien.' : 'Du hast kein privates Startup.') : 'Du hast keine aktive Bank.';
  if (payee(A, k) !== A) return `${k === 'b' ? 'Deine Bank gehört' : 'Dein Startup gehört'} schon einer Holding.`;
  if (linkAcct(H, k)) return `${H.name} besitzt schon ein${k === 'b' ? 'e Bank' : ' Startup'}.`;
  const X = r2(linkVal(A, k)), nm = k === 'v' ? o.name : o.nm;
  o.hold = H.hid; H.lnk = Object.assign({ v: null, b: null }, H.lnk, { [k]: A.uid });
  coreFlow(A, X); capFlow(H, X, `Einbringung ${nm}`, false);
  logHist(A, { t: M.t, id: '', nm, side: `In ${H.name} eingebracht`, q: 1, px: X, amt: X, fee: 0, pnl: null });
  ENV.note(A, `${nm} (${fmtE(X, 0)}) gehört jetzt ${H.name}. Du steuerst weiter selbst; ${k === 'v' ? 'Gehalt, Secondary und Exit-Erlös' : 'Kapitalerhöhungen und Dividenden'} laufen über die Holding.`, 'up', 'info');
  ENV.dirty(A); ENV.dirty(H); return null;
}
export function holdTakeLink(A, H, k) {
  const e = soleErr(A, H); if (e) return e; if (k !== 'v' && k !== 'b') return 'Unbekannt.';
  if (linkAcct(H, k) !== A) return `${H.name} besitzt kein${k === 'b' ? 'e Bank' : ' Startup'} von dir.`;
  const o = objOf(A, k), X = r2(linkVal(A, k)), nm = k === 'v' ? o.name : o.nm, f = backFee(H, X, `dem ${k === 'v' ? 'Startup' : 'Bank'}wert`); if (f.err) return f.err;
  payBack(H, f.fee, `Rückübertragung ${nm}`); unlink(A, k);
  capFlow(H, -X, `Rückübertragung ${nm}`, false); coreFlow(A, -X);
  logHist(A, { t: M.t, id: '', nm, side: `Aus ${H.name} zurück`, q: 1, px: X, amt: X, fee: 0, pnl: null });
  ENV.note(A, `${nm} gehört wieder dir. Gebühr ${fmtE(f.fee, 0)} (zahlt ${H.name}).`, 'up', 'info'); ENV.dirty(A); ENV.dirty(H); return null;
}
// Veraltete Verweise (Exit, Insolvenz, Neustart des Startups) aufräumen
function tidyLinks(H) {
  if (!H.lnk) return; for (const k of ['v', 'b']) if (H.lnk[k] !== null && H.lnk[k] !== undefined && !linkAcct(H, k)) {
    const A = acctOf(H.lnk[k]), o = objOf(A, k); if (o && o.hold === H.hid) delete o.hold; H.lnk[k] = null; ENV.dirty(H); if (A) ENV.dirty(A);
  }
}

/* ---------- Laufende Kosten ---------- */
// Verwaltungsgebühr einmal je Kalendermonat zur Börseneröffnung (Eigenkapital × 0,1 %, mindestens 500 €)
export const mgmtFee = H => r2(Math.max(HOLD.mFeeMin, navOf(H) * HOLD.mFee));
hook('open', () => {
  const mk = monthKey(M.t);
  for (const H of ENV.accounts()) {
    if (!isHold(H) || H.dead) continue;
    tidyLinks(H);
    if (H.feeM === mk) continue;
    const f = mgmtFee(H); H.cash -= f; ENV.fee(f); book(H, 'fee', -f, 'Verwaltungsgebühr');
    logHist(H, { t: M.t, id: '', nm: 'Verwaltungsgebühr', side: 'Gebühr', q: 1, px: f, amt: f, fee: 0, pnl: null });
    H.feeM = mk; H.ekq = { t: M.t, q: r2(ekQuote(H) * 1e4) / 1e4 }; // Stichtag für die Durchgriffshaftung
    ENV.note(H, `Monatliche Verwaltungsgebühr: ${fmtE(f, 0)}. EK-Quote zum Stichtag: ${fmt(H.ekq.q * 100, 1)} %.`, '', 'money'); ENV.dirty(H);
  }
});

/* ---------- Haftung und Insolvenz (Phase 3) ---------- */
// EK-Quote = Eigenkapital ÷ Bruttovermögen. Liegt sie zum letzten Monatsstichtag unter HOLD.pierce, haftet der Geschäftsführer bei einer Insolvenz persönlich.
export function ekQuote(H, T) { T = T || totals(H); return T.gross > 0 ? Math.max(0, T.total) / T.gross : 1; }
export const pierced = H => !!H.ekq && H.ekq.q < HOLD.pierce;
ENV.insMalus = A => { const t = isHold(A) ? (acctOf(A.gf) || {}).hIns : A.hIns; return !!t && M.t - t < HOLD.malus; };
// Laufende Prüfung nach Margin Call und Notverkauf (credit.js läuft vorher): Warnung unter der Schwelle, Insolvenz bei negativem Eigenkapital
hook('step', () => {
  for (const H of ENV.accounts()) {
    if (!isHold(H) || H.dead) continue;
    const T = totals(H), q = ekQuote(H, T);
    if (T.total < -0.5) { holdInsolvency(H, 'Überschuldung'); continue; }
    if (q < HOLD.pierce && !H.ekw) { H.ekw = 1; ENV.note(H, `Warnung: EK-Quote nur noch ${fmt(q * 100, 1)} %. Liegt sie zum Monatsstichtag unter ${fmt(HOLD.pierce * 100, 0)} %, haftest du bei einer Insolvenz mit deinem Privatvermögen.`, 'dn', 'risk'); ENV.dirty(H); }
    else if (q >= HOLD.pierce + 0.05 && H.ekw) { H.ekw = 0; ENV.dirty(H); }
  }
});
// Verwertung aller Werte: Wertpapiere und Hebel mit Abschlag, Firmen, Startup und Bank zu 70 %. Gibt die Erlöse zurück.
function realize(H, why) {
  let got = 0; const add = (v, txt) => { v = r2(Math.max(0, v)); if (v > 0) { H.cash += v; got += v; } };
  for (const o of H.orders) if (isOpen(o)) { o.status = 'gestrichen'; o.note = why; }
  H.auto = []; H.plans = [];
  for (const p of H.derivs) add(derivValue(p) * HOLD.haircut, 'Verwertung Hebelprodukt'); H.derivs = [];
  for (const id in H.pos) { const x = M.inst[id], v = x ? posValue(id, H.pos[id]) : 0, p = H.pos[id]; add(v * HOLD.haircut, `Verwertung ${x ? x.name : id}`); if (x) logHist(H, { t: M.t, id, nm: x.name, side: 'Verwertung', q: p.qty, px: x.price * HOLD.haircut, amt: r2(v * HOLD.haircut), fee: 0, pnl: null }); }
  H.pos = {}; H.co = [];
  const fx = fxValue(H); if (fx > 0) add(fx, 'Fremdwährung umgetauscht'); for (const c of CCYS) { if (H.fxc) H.fxc[c] = 0; if (H.fxCost) H.fxCost[c] = 0; }
  const dep = depValue(H); if (dep > 0) add(dep, 'Festgeld aufgelöst'); H.deps = [];
  for (const co of H.pe || []) add(coValue(co) * HOLD.peHaircut, `Verkauf ${co.name}`); H.pe = [];
  // Startup und Bank fallen an den Gründer zurück – er zahlt ihren Verwertungswert in die Masse
  for (const k of ['v', 'b']) {
    const A = linkAcct(H, k); if (!A) continue; const o = objOf(A, k), nm = k === 'v' ? o.name : o.nm, v = r2(linkVal(A, k) * HOLD.peHaircut);
    unlink(A, k); if (v > 0) { A.cash -= v; book(A, 'venture', -v, `${nm} aus der Insolvenzmasse von ${H.name} ausgelöst`); add(v, `Auslösung ${nm}`); } // wie eine Einlage ins eigene Startup: neutral für die Depotrendite
    ENV.note(A, `${nm} gehört wieder dir. Für die Insolvenzmasse von ${H.name} wurden dir ${fmtE(v, 0)} (${fmt(HOLD.peHaircut * 100, 0)} % des Werts) belastet.`, 'dn', 'risk'); ENV.dirty(A);
  }
  return got;
}
// Masse verteilen: Kredite tilgen, Fehlbetrag (Durchgriff oder Reserve), Überschuss an die Gesellschafter
function settle(H, pierce) {
  const loans = (H.loans || []).reduce((s, l) => s + l.amt, 0); H.cash = r2(H.cash - loans); if (loans > 0) book(H, 'loan', -loans, 'Tilgung aus der Insolvenzmasse'); H.loans = [];
  const D = r2(Math.max(0, -H.cash)), G = acctOf(H.gf); let by = null;
  if (D > 0) {
    if (pierce && G) { G.cash -= D; book(G, 'hold', -D, `Durchgriffshaftung ${H.name}`); logHist(G, { t: M.t, id: '', nm: H.name, side: 'Durchgriffshaftung', q: 1, px: D, amt: D, fee: 0, pnl: null }); ENV.dirty(G); by = 'gf'; }
    else { if (ENV.loss) ENV.loss(D); by = 'reserve'; }
    H.cash = 0;
  }
  let rest = 0;
  if (H.cash > 0.005) { rest = r2(H.cash); for (const o of H.own) { const B = o.o[0] === 'u' ? acctOf(Number(o.o.slice(1))) : holdOf(o.o.slice(1)); if (!B) continue; const g = r2(rest * o.s); B.cash += g; book(B, 'hold', g, `Restverteilung ${H.name}`); ENV.dirty(B); } H.cash = 0; }
  return { D, by, rest };
}
function bury(H) {
  H.dead = true; const G = acctOf(H.fd);
  for (const o of H.own) { const B = o.o[0] === 'u' ? acctOf(Number(o.o.slice(1))) : holdOf(o.o.slice(1)); if (B && B.hs) { B.hs = B.hs.filter(id => id !== H.hid); ENV.dirty(B); } }
  if (ENV.dropHold) ENV.dropHold(H);
  return G;
}
export function holdInsolvency(H, why) {
  if (!H || H.dead) return 'Diese Holding gibt es nicht mehr.';
  const pierce = pierced(H), q0 = H.ekq ? H.ekq.q : 1;
  realize(H, 'Insolvenz der Holding'); const r = settle(H, pierce), G = bury(H);
  if (G) { G.hft = M.t; G.hIns = M.t; ENV.dirty(G); }
  addNews(`${H.name} ist insolvent`, -1, [], { cat: 'company', sub: `Der Insolvenzverwalter hat alle Werte verwertet.${r.D > 0 ? ` Fehlbetrag ${fmtE(r.D, 0)} – ${r.by === 'gf' ? 'der Geschäftsführer haftet persönlich (Durchgriff)' : 'getragen von der Zentralbankreserve'}.` : ''}` });
  if (G) ENV.note(G, `${H.name} ist insolvent (${why}).${r.D > 0 ? r.by === 'gf' ? ` Die EK-Quote lag zum Stichtag bei ${fmt(q0 * 100, 1)} % – unter ${fmt(HOLD.pierce * 100, 0)} %: Du haftest persönlich und zahlst den Fehlbetrag von ${fmtE(r.D, 0)}.` : ` Den Fehlbetrag von ${fmtE(r.D, 0)} trägt die Zentralbankreserve – deine Haftung ist auf das Kapital der Holding beschränkt.` : ''}${r.rest > 0 ? ` Restverteilung an dich: ${fmtE(r.rest, 0)}.` : ''} Neugründung frühestens in vier Wochen, Ratingmalus für ein Jahr.`, 'dn', 'risk');
  return null;
}
// Admin: Zwangsauflösung – verwerten wie bei einer Insolvenz, aber ohne Durchgriff und ohne Malus
export function holdForceClose(H) {
  if (!H || H.dead) return 'Diese Holding gibt es nicht mehr.';
  realize(H, 'Auflösung durch den Betreiber'); const r = settle(H, false), G = bury(H);
  if (G) ENV.note(G, `${H.name} wurde vom Betreiber aufgelöst. ${r.rest > 0 ? `Ausgezahlt: ${fmtE(r.rest, 0)}.` : ''}${r.D > 0 ? ` Fehlbetrag ${fmtE(r.D, 0)} trägt die Zentralbankreserve.` : ''}`, '', 'info');
  return null;
}
