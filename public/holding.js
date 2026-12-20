// NOVEX Börse – Holdings (Phase 1–4): eigene juristische Personen der Spieler mit eigenem Depot, Firmen, Startup, Bank, Krediten,
// beschränkter Haftung, Mitgesellschaftern, Tochter-Holdings und eigenem Börsengang.
// Eine Holding H ist ein kontoähnliches Objekt (gleiche Felder wie ein Spielerkonto, dazu kind: 'hold'). Dadurch laufen Orders,
// Dividenden, Kupons, Zinsen, Squeeze-out und Bezugsrechte ohne Sonderfälle – alle Schleifen über ENV.accounts() sehen auch Holdings.
// Der Server hält Holdings in einer eigenen Tabelle; Spieler kennen ihre Holdings über A.hs (IDs), der Browser über ENV.hold(id).
// Gesellschafterregister: H.own = [{ o: 'u<uid>' | 'h<hid>', s: Anteil }] (Summe 1). Geschäftsführer H.gf (größter Gesellschafter) handelt für die Holding.
// Nach dem Börsengang ist H.own leer: Eigentum läuft über die Aktie H.listed in den Depots.
import { M, hook, ENV, I, TIERS, newAccount, normalizeAccount, totals, availCash, book, extFlow, coreFlow, logHist, isOpen, reservedUnits, posValue, roundQty, coValue, fmtE, fmt, fmtQty, r2, clamp, DAY, YR, derivValue, fxValue, depValue, addNews, addStock, recomputeDerived, setWhy, CCYS } from './engine.js';
import { scheduleReport, addTradingDays } from './events.js';
import { removeFromBaskets } from './company.js';
import { SECTOR_SENS } from './data.js';
import { vxHoldValue } from './venture.js';
import { PE_TAX, PE_TAX_HOLD } from './data.js';
import { cleanAuto } from './auto.js';
import './bank.js'; // Bewertungs-Plug-ins der Bank vor dem Umhüllen laden

export const HOLD = {
  max: 3,              // höchstens gleichzeitig bestehende Holdings je Gründer
  tier: 'Börsenlegende', // nötige Stufe (A.tierMax)
  minCap: 10e9,       // Mindestkapital bei Gründung – nur liquides Kapital (freies Euro-Guthaben, kein Kredit)
  fee: 250e6,          // Gründungsgebühr an die Zentralbank, verdoppelt sich je bestehender Holding des Gründers
  cool: 28 * DAY,      // Sperrfrist zwischen zwei Gründungen
  minRun: 5e9,        // Eigenkapital darunter: keine neuen Käufe
  mFee: 0.001,         // Verwaltungsgebühr je Monat (Anteil am Eigenkapital)
  mFeeMin: 50000,
  outFee: 0.02,        // Ausschüttungsgebühr bei Entnahme und Auflösung
  backFee: 0.02,       // Gebühr beim Zurückholen eingebrachter Werte (auf den aktuellen Wert, zahlt die Holding)
  pierce: 0.2,         // Durchgriffshaftung, wenn die EK-Quote zum letzten Monatsstichtag darunter lag
  haircut: 0.9,        // Verwertung von Wertpapieren und Hebelprodukten in der Insolvenz
  peHaircut: 0.7,      // Verwertung eigener Firmen, Startup und Bank in der Insolvenz
  malus: YR,           // Ratingmalus nach einer Insolvenz
  depth: 3,            // höchstens drei Ebenen (Holding → Tochter → Enkelin)
  joinMin: 100e6,        // Mindestbetrag für den Beitritt eines Mitgesellschafters
  invTtl: 7 * DAY,     // Einladungen verfallen nach einer Woche
  maxOwn: 10,          // höchstens so viele Gesellschafter
  exitDisc: 0.05,      // Austritt: Abfindung zum Eigenkapitalwert abzüglich 5 % (bleiben in der Holding)
  ipoMin: 25e9,       // Börsengang ab diesem Eigenkapital
  ipoAge: 28 * DAY,    // und frühestens vier Wochen nach der Gründung
  ipoFee: 0.03,        // Emissionsgebühr auf den Erlös
  ipoLock: 60,         // Lock-up der Altgesellschafter in Handelstagen
  ipoPx: 50,           // Ausgabepreis je Aktie vor Abschlag (ungefähr)
  nameMin: 3, nameMax: 40
};
const HOLD_TOP = Math.max(0, TIERS.findIndex(t => t.name === 'Weltfinanz-Ikone')); // Holdings rechnen mit der Konditionsstufe der bisherigen Spitze (neue Stufen darüber gelten nur für Spieler)
export const HOLD_TIER = Math.max(0, TIERS.findIndex(t => t.name === HOLD.tier));
// Aktionen, die ein Geschäftsführer im Namen einer Holding ausführen darf (Feld „as“ der Anfrage)
export const HOLD_ACTS = ['order', 'cancel', 'fund', 'corp', 'watch', 'bid', 'mtake', 'vote', 'strat', 'ipo', 'credit', 'loan', 'repay', 'hfound', 'tender', 'pkoffer', 'pkacc', 'pkdec', 'pkctr', 'peact'];

const monthKey = t => { const d = new Date(t); return d.getUTCFullYear() * 12 + d.getUTCMonth(); };
export const isHold = A => !!A && A.kind === 'hold';
export const ownKey = A => isHold(A) ? A.uid : 'u' + A.uid;
const holdOf = id => (ENV.hold ? ENV.hold(Number(id)) : null) || null;
const allHolds = () => ENV.holds ? [...ENV.holds()] : [];
export const holdsOf = A => (A && A.hs ? A.hs : []).map(holdOf).filter(H => H && !H.dead);
export const stakeOf = (H, A) => { const k = ownKey(A), e = H && H.own ? H.own.find(o => o.o === k) : null; return e ? e.s : 0; };
export const isGf = (A, H) => !!H && !!A && H.gf === A.uid;
const acctOf = uid => { if (ENV.acct) return ENV.acct(uid) || null; for (const B of ENV.accounts()) if (B.uid === uid) return B; return null; };
// Eintrag im Gesellschafterregister → Konto (Spieler) oder Holding
export const entOf = k => !k ? null : k[0] === 'u' ? acctOf(Number(k.slice(1))) : holdOf(k.slice(1));
const ownerOf = (H, E) => H && H.own ? H.own.find(o => o.o === ownKey(E)) : null;
// Über welche Einheit ist Spieler A an H beteiligt? Er selbst oder eine Holding, die er führt (Mutter einer Tochter-Holding)
export function seatOf(A, H) {
  if (!A || !H || !H.own) return null; if (ownerOf(H, A)) return A;
  for (const o of H.own) if (o.o[0] === 'h') { const P = holdOf(o.o.slice(1)); if (P && !P.dead && isGf(A, P)) return P; }
  return null;
}
// Wer steht hinter einem Registereintrag? Spieler direkt, bei einer Holding deren Geschäftsführer
const personOf = k => { if (k[0] === 'u') return Number(k.slice(1)); const P = holdOf(k.slice(1)); return P && !P.dead ? P.gf : null; };
// Alle Spieler, die eine Holding sehen sollen (Gesellschafter – auch über Mutter-Holdings – und Geschäftsführer)
export function holdPeople(H, seen = new Set()) {
  const out = new Set(); if (!H || seen.has(H.hid)) return out; seen.add(H.hid);
  if (H.gf !== undefined && H.gf !== null) out.add(H.gf);
  for (const o of H.own || []) { if (o.o[0] === 'u') out.add(Number(o.o.slice(1))); else for (const u of holdPeople(holdOf(o.o.slice(1)), seen)) out.add(u); }
  return out;
}
export const depthOf = H => { let d = 1, P = H; while (P && P.parent && d < 9) { P = holdOf(P.parent); d++; } return d; };
export const isListed = H => !!H && !!H.listed && !!I(H.listed) && !I(H.listed).delisted;
// Töchter: Holdings, an denen H beteiligt ist
const kidsOf = H => holdsOf(H).filter(C => C !== H && ownerOf(C, H));
// Geschäftsführer = größter Gesellschafter (Anteile über Mutter-Holdings zählen für deren Geschäftsführer). Bei Gleichstand bleibt der bisherige.
// skip: Spieler, der gerade entfernt wird (zählt nicht mehr mit)
export function fixGf(H, depth = 0, skip) {
  if (!H || H.dead || depth > HOLD.depth + 1) return;
  let by = new Map();
  if (isListed(H)) { const x = I(H.listed); for (const B of ENV.accounts()) { const p = B.pos && B.pos[x.id]; if (!p || !(p.qty > 0)) continue; const u = isHold(B) ? B.gf : B.uid; if (u === skip) continue; by.set(u, (by.get(u) || 0) + p.qty); } }
  else for (const o of H.own) { const u = personOf(o.o); if (u !== null && u !== undefined && u !== skip) by.set(u, (by.get(u) || 0) + o.s); }
  let best = H.gf === skip ? null : H.gf, bv = best === null ? -1 : by.get(H.gf) || 0; for (const [u, v] of by) if (v > bv + 1e-9) { best = u; bv = v; }
  if (best !== H.gf && best !== null && best !== undefined && acctOf(best)) {
    const old = H.gf === skip ? null : acctOf(H.gf), nw = acctOf(best); H.gf = best;
    if (isListed(H)) { if (old && old.hs) old.hs = old.hs.filter(id => id !== H.hid); if (!(nw.hs || (nw.hs = [])).includes(H.hid)) nw.hs.push(H.hid); }
    if (old) { ENV.note(old, `Du bist nicht mehr Geschäftsführer von ${H.name} – ${nw.name} hält jetzt den größten Anteil.`, 'dn', 'info'); ENV.dirty(old); }
    ENV.note(nw, `Du bist jetzt Geschäftsführer von ${H.name} (größter Anteil).`, 'up', 'info'); ENV.dirty(nw); ENV.dirty(H);
  }
  for (const C of kidsOf(H)) fixGf(C, depth + 1, skip);
}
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
// Im Browser eines Mitgesellschafters fehlt das Konto des Gründers – dann gilt der Schnappschuss H.ext des Servers
const extOf = (H, k) => !ENV.addHold && H.lnk && H.lnk[k] !== null && H.lnk[k] !== undefined && H.ext ? H.ext[k] || 0 : 0;
ENV.ventVal = A => {
  if (isHold(A)) { const B = linkAcct(A, 'v'); return B ? Math.max(0, vv0(B) - vxHoldValue(B)) : extOf(A, 'v'); }
  return payee(A, 'v') !== A ? vxHoldValue(A) : vv0(A);
};
ENV.bankVal = A => { if (isHold(A)) { const B = linkAcct(A, 'b'); return B ? bv0(B) : extOf(A, 'b'); } return payee(A, 'b') !== A ? 0 : bv0(A); };
// Server: Wert von Startup und Bank für Mitgesellschafter mitschicken (nur wenn mehrere Spieler beteiligt sind)
export function snapExt(H) {
  if (!H.lnk || (H.lnk.v === null && H.lnk.b === null) || holdPeople(H).size < 2) { if (H.ext) { delete H.ext; ENV.dirty(H); } return; }
  const v = linkAcct(H, 'v'), b = linkAcct(H, 'b'), e = { v: v ? r2(Math.max(0, vv0(v) - vxHoldValue(v))) : 0, b: b ? r2(bv0(b)) : 0 };
  if (!H.ext || Math.abs(H.ext.v - e.v) > 1 || Math.abs(H.ext.b - e.b) > 1) { H.ext = e; ENV.dirty(H); }
}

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
  Object.assign(H, { kind: 'hold', own: [{ o: 'u' + gf, s: 1, n: (acctOf(gf) || {}).name }], gf, fd: gf, parent: null, cr: M.t, feeM: monthKey(M.t), hs: [], tier: HOLD_TOP, tierMax: HOLD_TOP, start: cap });
  return normalizeHolding(H);
}
// Migration/Absicherung beim Laden: Holding-Felder ergänzen, Stufe fest auf die höchste (Ordergebühr)
export function normalizeHolding(H) {
  normalizeAccount(H); H.kind = 'hold'; if (!Array.isArray(H.own)) H.own = []; if (!Array.isArray(H.hs)) H.hs = []; if (!H.lnk) H.lnk = { v: null, b: null };
  H.tier = H.tierMax = HOLD_TOP; H.credit = !!H.credit; H.drip = !!H.drip; if (!H.ekq) H.ekq = { t: H.cr || M.t, q: 1 };
  return H;
}
// b.parent: Tochter-Holding – Kapital und Gebühr kommen aus der Mutter-Holding, die Hürden gelten für den Geschäftsführer
export function holdFound(A, b) {
  if (isHold(A)) return 'Nur Spieler können Holdings gründen.';
  const P = b && b.parent ? b.parent : null, nm = cleanName(b && b.name), cap = r2(Number(b && b.cap));
  if (P) { const e = canAct(A, P); if (e) return e; if (isListed(P)) return 'Eine börsennotierte Holding gründet keine Töchter.'; if (depthOf(P) + 1 > HOLD.depth) return `Höchstens ${HOLD.depth} Ebenen: ${P.name} ist schon eine Enkel-Holding.`; }
  const e = nameErr(nm); if (e) return e;
  if (!(cap >= HOLD.minCap)) return `Mindestkapital: ${fmtE(HOLD.minCap, 0)}.`;
  const r = holdReqs(A).find(q => !q.ok && !(P && q.k === 'liq')); if (r) return `Voraussetzung fehlt: ${r.t} (${r.v}).`;
  const fee = holdFee(A), src = P || A, liq = liquidOf(src);
  if (cap + fee > liq + 1e-6) return `Dafür reicht ${P ? `das freie Guthaben von ${P.name}` : 'dein liquides Kapital'} nicht: nötig ${fmtE(cap + fee, 0)}, frei ${fmtE(liq, 0)}. Verkaufe vorher Wertpapiere.`;
  if (!ENV.addHold) return 'Holdings werden auf dem Server gegründet.';
  const H = newHolding(nm, A.uid, cap); ENV.addHold(H); // vergibt H.hid und H.uid ('h' + hid)
  if (P) { H.own = [{ o: P.uid, s: 1, n: P.name }]; H.parent = P.hid; }
  src.cash -= cap + fee; ENV.fee(fee);
  book(src, 'hold', -cap, `Stammkapital ${nm}`); book(src, 'fee', -fee, `Gründungsgebühr ${nm}`);
  logHist(src, { t: M.t, id: '', nm, side: P ? 'Tochter gegründet' : 'Holding gegründet', q: 1, px: cap, amt: cap, fee: 0, pnl: null });
  H.cash = cap; book(H, 'start', cap, 'Stammkapital'); H.tw = { u: cap / 100 }; H.week = { k: M.week, start: cap, flow: 0, trades: 0 };
  src.hs = (src.hs || []).concat(H.hid); A.hft = M.t;
  ENV.note(A, `${nm} ist gegründet${P ? ` – als Tochter von ${P.name}` : ''}. Stammkapital ${fmtE(cap, 0)}, Gründungsgebühr ${fmtE(fee, 0)}. Wähle beim Handeln „${nm}“ als Depot.`, 'tier', 'info');
  ENV.dirty(A); ENV.dirty(src); ENV.dirty(H); return null;
}

/* ---------- Kapital: Einlage, Entnahme, Auflösung ---------- */
export function canAct(A, H) {
  if (!H || H.dead) return 'Diese Holding gibt es nicht mehr.';
  if (!isGf(A, H)) return 'Nur der Geschäftsführer darf für diese Holding handeln.';
  return null;
}
// Vor Käufen: Unterkapitalisierte Holdings dürfen nur noch verkaufen
export function holdOrderCheck(H, t, side, id) {
  if (H && H.listed && id !== undefined && String(id) === H.listed && ['order', 'fund', 'bid', 'vote', 'watch', 'pkoffer', 'tender'].includes(t)) return 'Eine Holding handelt nicht mit ihren eigenen Aktien.';
  if ((t === 'order' && side === 'buy') || (t === 'fund' && side === 'buy') || t === 'bid' || (t === 'pkoffer' && side !== 'sell')) {
    const nav = navOf(H); if (nav < HOLD.minRun) return `${H.name} ist unterkapitalisiert (Eigenkapital ${fmtE(nav, 0)}, mindestens ${fmtE(HOLD.minRun, 0)}). Neue Käufe erst nach einer Einlage.`;
  }
  if (t === 'order' && (side === 'short' || side === 'cover')) return 'Holdings dürfen keine Leerverkäufe tätigen.';
  return null;
}
// Neue Anteile zum Eigenkapitalwert ausgeben (keine Verwässerung): E zahlt amt ein und hält danach (alter Anteil × NAV + amt) ÷ (NAV + amt)
function issue(H, E, amt) {
  const nav = navOf(H), tot = nav + amt, k = ownKey(E);
  if (tot <= 0) return; for (const o of H.own) o.s = nav > 0 ? o.s * nav / tot : 0;
  const e = H.own.find(o => o.o === k); if (e) { e.s += amt / tot; e.n = E.name; } else H.own.push({ o: k, s: amt / tot, n: E.name });
  const sum = H.own.reduce((t, o) => t + o.s, 0); for (const o of H.own) o.s = o.s / sum; // Rundung
  H.own = H.own.filter(o => o.s > 1e-9);
}
// Einlage: jeder Gesellschafter (oder die Mutter-Holding über ihren Geschäftsführer), zum aktuellen Eigenkapitalwert
export function holdDeposit(A, H, amt) {
  if (!H || H.dead) return 'Diese Holding gibt es nicht mehr.';
  const src = seatOf(A, H); if (!src) return 'Einlegen können nur Gesellschafter.';
  if (isListed(H)) return 'Eine börsennotierte Holding nimmt keine Einlagen an – ihr Kapital kommt über die Aktie.';
  amt = r2(Number(amt)); if (!(amt >= 100000)) return 'Einlage: mindestens 100.000 €.';
  if (amt > liquidOf(src) + 1e-6) return `Nicht genug freies Guthaben${src !== A ? ` bei ${src.name}` : ''} (frei ${fmtE(liquidOf(src), 0)}).`;
  if (H.own.length > 1 && !(navOf(H) > 0)) return 'Ohne positives Eigenkapital lässt sich der Anteil nicht bewerten.';
  issue(H, src, amt);
  src.cash -= amt; book(src, 'hold', -amt, `Einlage ${H.name}`);
  H.cash += amt; book(H, 'cap', amt, `Einlage von ${src.name}`); H.week.flow += amt; extFlow(H, amt);
  logHist(src, { t: M.t, id: '', nm: H.name, side: 'Einlage Holding', q: 1, px: amt, amt, fee: 0, pnl: null });
  fixGf(H);
  ENV.note(A, `${fmtE(amt, 0)} in ${H.name} eingelegt${H.own.length > 1 ? ` – Anteil jetzt ${fmt(stakeOf(H, src) * 100, 2)} %` : ''}.`, 'up', 'money'); ENV.dirty(A); ENV.dirty(src); ENV.dirty(H); return null;
}

/* ---------- Mitgesellschafter (Phase 4): Einladung, Beitritt, Austritt ---------- */
// Der Geschäftsführer lädt einen Spieler mit einem Betrag ein; nimmt er an, zahlt er ihn ein und erhält Anteile zum Eigenkapitalwert.
const invOk = i => i && M.t - i.t < HOLD.invTtl;
function findPlayer(name) { const k = cleanName(name).toLowerCase(); if (!k) return null; for (const B of ENV.accounts()) if (!isHold(B) && String(B.name).toLowerCase() === k) return B; return null; }
export function holdInvite(A, H, name, amt) {
  const e = canAct(A, H); if (e) return e;
  if (isListed(H)) return 'Nach dem Börsengang kauft man Anteile über die Aktie.';
  const B = findPlayer(name); if (!B) return 'Diesen Spieler gibt es nicht.';
  if (B.uid === A.uid) return 'Dich selbst kannst du nicht einladen.';
  amt = r2(Number(amt)); if (!(amt >= HOLD.joinMin)) return `Beitritt: mindestens ${fmtE(HOLD.joinMin, 0)}.`;
  if (H.own.length >= HOLD.maxOwn && !ownerOf(H, B)) return `Höchstens ${HOLD.maxOwn} Gesellschafter.`;
  H.inv = (H.inv || []).filter(i => invOk(i) && i.u !== B.uid).concat({ u: B.uid, nm: B.name, amt, t: M.t });
  B.hinv = (B.hinv || []).filter(i => invOk(i) && i.h !== H.hid).concat({ h: H.hid, nm: H.name, by: A.name, amt, t: M.t });
  const nav = navOf(H);
  ENV.note(B, `${A.name} lädt dich ein, sich mit ${fmtE(amt, 0)} an ${H.name} zu beteiligen (Eigenkapital ${fmtE(nav, 0)}, dein Anteil ca. ${fmt(amt / (nav + amt) * 100, 1)} %). Annehmen unter „Holdings“ – gültig eine Woche.`, 'up', 'info');
  ENV.note(A, `Einladung an ${B.name} über ${fmtE(amt, 0)} verschickt.`, '', 'info'); ENV.dirty(A); ENV.dirty(B); ENV.dirty(H); return null;
}
export function holdUninvite(A, H, uid) {
  const e = canAct(A, H); if (e) return e; uid = Number(uid);
  H.inv = (H.inv || []).filter(i => i.u !== uid); const B = acctOf(uid); if (B) { B.hinv = (B.hinv || []).filter(i => i.h !== H.hid); ENV.dirty(B); }
  ENV.dirty(H); return null;
}
export function holdDecline(B, hid) {
  hid = Number(hid); B.hinv = (B.hinv || []).filter(i => i.h !== hid); const H = holdOf(hid);
  if (H) { const i = (H.inv || []).find(k => k.u === B.uid); H.inv = (H.inv || []).filter(k => k.u !== B.uid); ENV.dirty(H); if (i) { const G = acctOf(H.gf); if (G) ENV.note(G, `${B.name} hat die Einladung zu ${H.name} abgelehnt.`, '', 'info'); } }
  ENV.dirty(B); return null;
}
export function holdJoin(B, hid) {
  if (isHold(B)) return 'Nur Spieler treten bei.'; hid = Number(hid);
  const H = holdOf(hid), i = H && (H.inv || []).find(k => k.u === B.uid);
  if (!H || H.dead || !i || !invOk(i)) { B.hinv = (B.hinv || []).filter(k => k.h !== hid); ENV.dirty(B); return 'Diese Einladung gilt nicht mehr.'; }
  if (isListed(H)) return 'Die Holding ist inzwischen börsennotiert.';
  if (i.amt > liquidOf(B) + 1e-6) return `Dafür reicht dein freies Guthaben nicht (nötig ${fmtE(i.amt, 0)}, frei ${fmtE(liquidOf(B), 0)}).`;
  if (!(navOf(H) > 0)) return 'Die Holding hat kein positives Eigenkapital.';
  if (H.own.length >= HOLD.maxOwn && !ownerOf(H, B)) return `Höchstens ${HOLD.maxOwn} Gesellschafter.`;
  const amt = i.amt; issue(H, B, amt);
  B.cash -= amt; book(B, 'hold', -amt, `Beitritt ${H.name}`);
  H.cash += amt; book(H, 'cap', amt, `Beitritt von ${B.name}`); H.week.flow += amt; extFlow(H, amt);
  logHist(B, { t: M.t, id: '', nm: H.name, side: 'Beitritt Holding', q: 1, px: amt, amt, fee: 0, pnl: null });
  H.inv = H.inv.filter(k => k.u !== B.uid); B.hinv = (B.hinv || []).filter(k => k.h !== hid);
  if (!(B.hs || (B.hs = [])).includes(H.hid)) B.hs.push(H.hid);
  const s = stakeOf(H, B); fixGf(H);
  ENV.note(B, `Du bist ${H.name} beigetreten: ${fmtE(amt, 0)} eingezahlt, Anteil ${fmt(s * 100, 2)} %.`, 'up', 'money');
  const G = acctOf(H.gf); if (G && G !== B) ENV.note(G, `${B.name} ist ${H.name} mit ${fmtE(amt, 0)} beigetreten (${fmt(s * 100, 2)} %).`, 'up', 'money');
  ENV.dirty(B); ENV.dirty(H); if (G) ENV.dirty(G); return null;
}
// Austritt: Abfindung zum Eigenkapitalwert abzüglich HOLD.exitDisc (bleibt in der Holding) – nur aus freiem Guthaben
export const exitQuote = (H, B) => { const s = stakeOf(H, B), v = navOf(H) * s; return { s, v, pay: r2(v * (1 - HOLD.exitDisc)) }; };
export function holdExit(B, H) {
  if (!H || H.dead) return 'Diese Holding gibt es nicht mehr.';
  if (isListed(H)) return 'Nach dem Börsengang verkaufst du einfach deine Aktien.';
  const o = ownerOf(H, B); if (!o) return 'Du bist nicht direkt an dieser Holding beteiligt.';
  if (H.own.length < 2) return 'Als Alleingesellschafter löst du die Holding auf oder entnimmst Kapital.';
  const q = exitQuote(H, B), free = Math.max(0, availCash(H, null, true));
  if (q.pay > free + 1e-6) return `${H.name} hat nur ${fmtE(free, 0)} freies Guthaben – für deine Abfindung von ${fmtE(q.pay, 0)} muss der Geschäftsführer erst Positionen verkaufen.`;
  H.own = H.own.filter(k => k !== o); const rest = H.own.reduce((t, k) => t + k.s, 0); for (const k of H.own) k.s = k.s / rest;
  H.cash -= q.pay; book(H, 'cap', -q.pay, `Abfindung ${B.name}`); H.week.flow -= q.pay; extFlow(H, -q.pay);
  B.cash += q.pay; book(B, 'hold', q.pay, `Abfindung ${H.name}`);
  logHist(B, { t: M.t, id: '', nm: H.name, side: 'Austritt Holding', q: 1, px: q.pay, amt: q.pay, fee: 0, pnl: null });
  B.hs = (B.hs || []).filter(id => id !== H.hid);
  fixGf(H);
  ENV.note(B, `Du bist aus ${H.name} ausgetreten: Abfindung ${fmtE(q.pay, 0)} (${fmt(HOLD.exitDisc * 100, 0)} % Abschlag auf ${fmtE(q.v, 0)}).`, 'up', 'money');
  const G = acctOf(H.gf); if (G && G !== B) { ENV.note(G, `${B.name} ist aus ${H.name} ausgetreten und wurde mit ${fmtE(q.pay, 0)} abgefunden.`, '', 'money'); ENV.dirty(G); }
  ENV.dirty(B); ENV.dirty(H); return null;
}
// Auszahlung an alle Gesellschafter nach Anteil; Gebühr geht an die Zentralbank
function payOut(H, amt, label) {
  const fee = r2(amt * HOLD.outFee), net = amt - fee; H.cash -= amt; ENV.fee(fee); book(H, 'cap', -amt, label); H.week.flow -= amt; extFlow(H, -amt);
  for (const o of H.own) {
    const B = entOf(o.o); if (!B) continue;
    const g = r2(net * o.s), f = r2(fee * o.s); B.cash += g;
    book(B, 'hold', r2(amt * o.s), `${label} ${H.name}`); book(B, 'fee', -f, `Ausschüttungsgebühr ${H.name}`);
    logHist(B, { t: M.t, id: '', nm: H.name, side: label, q: 1, px: g, amt: g, fee: 0, pnl: null });
    ENV.dirty(B);
  }
  return { fee, net };
}
export function holdWithdraw(A, H, amt) {
  const e = canAct(A, H); if (e) return e; amt = r2(Number(amt));
  if (isListed(H)) return 'Eine börsennotierte Holding schüttet nicht an einzelne Gesellschafter aus – der Wert steckt im Aktienkurs.';
  if (!(amt >= 100000)) return 'Entnahme: mindestens 100.000 €.';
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
  if (holdsOf(H).length) return 'Die Holding hält noch Anteile an anderen Holdings.';
  if (isListed(H)) return 'Eine börsennotierte Holding lässt sich nicht auflösen.';
  if (linkAcct(H, 'v') || linkAcct(H, 'b')) return 'Hole zuerst Startup und Bank aus der Holding zurück.';
  return null;
}
export function holdClose(A, H) {
  const e = canAct(A, H) || holdCloseCheck(H); if (e) return e;
  const src = seatOf(A, H); if (!src || H.own.length !== 1) return 'Auflösen kann nur der Alleingesellschafter.';
  const amt = r2(H.cash); let r = { net: 0, fee: 0 };
  if (amt > 0) r = payOut(H, amt, 'Auflösung'); else H.cash = 0;
  H.dead = true; detach(H);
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
// Bei einer Tochter-Holding ist die Gegenseite die Mutter-Holding (src), sonst der Spieler selbst
function soleErr(A, H) {
  const e = canAct(A, H); if (e) return e;
  const src = seatOf(A, H); if (!src || H.own.length !== 1) return 'Einbringen und Zurückholen gehen nur bei einer Holding mit einem einzigen Gesellschafter.';
  if (isListed(H)) return 'Eine börsennotierte Holding nimmt nichts mehr auf und gibt nichts zurück.';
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
  const e = soleErr(A, H); if (e) return e; const F = seatOf(A, H);
  if (isListed(H) || (H.listed && H.listed === id)) return 'Eigene Aktien nimmt die Holding nicht auf.';
  const r = posQty(F, id, qty); if (r.err) return r.err;
  const X = r2(posValue(id, { qty: r.q })); movePos(F, H, id, r.q); cleanAuto(F);
  capFlow(H, X, `Einbringung ${r.x.name}`, true);
  if (F !== A) ENV.dirty(F); // Mutter-Holding: Wert wandert nur in die Tochter, ihr Vermögen bleibt gleich
  logHist(F, { t: M.t, id, nm: r.x.name, side: `In ${H.name} übertragen`, q: r.q, px: r.x.price, amt: X, fee: 0, pnl: null });
  logHist(H, { t: M.t, id, nm: r.x.name, side: 'Eingebracht', q: r.q, px: r.x.price, amt: X, fee: 0, pnl: null });
  ENV.note(A, `${fmtQty(r.x, r.q)} ${r.x.name} (${fmtE(X, 0)}) in ${H.name} übertragen.`, 'up', 'info'); ENV.dirty(A); ENV.dirty(H); return null;
}
export function holdTakePos(A, H, id, qty) {
  const e = soleErr(A, H); if (e) return e;
  const r = posQty(H, id, qty); if (r.err) return r.err;
  const F = seatOf(A, H), X = r2(posValue(id, { qty: r.q })), f = backFee(H, X, 'dem Kurswert'); if (f.err) return f.err;
  payBack(H, f.fee, `Rückübertragung ${r.x.name}`); movePos(H, F, id, r.q); cleanAuto(H);
  capFlow(H, -X, `Rückübertragung ${r.x.name}`, true);
  if (F !== A) ENV.dirty(F); // Mutter-Holding: Wert wandert nur in die Tochter, ihr Vermögen bleibt gleich
  logHist(H, { t: M.t, id, nm: r.x.name, side: `An ${F.name} zurück`, q: r.q, px: r.x.price, amt: X, fee: f.fee, pnl: null });
  logHist(F, { t: M.t, id, nm: r.x.name, side: `Aus ${H.name} zurück`, q: r.q, px: r.x.price, amt: X, fee: 0, pnl: null });
  ENV.note(A, `${fmtQty(r.x, r.q)} ${r.x.name} aus ${H.name} zurückgeholt. Gebühr ${fmtE(f.fee, 0)} (zahlt die Holding).`, 'up', 'info'); ENV.dirty(A); ENV.dirty(H); return null;
}
// Übernommene Firmen
export function holdPutPe(A, H, coId) {
  const e = soleErr(A, H); if (e) return e;
  const F = seatOf(A, H), co = (F.pe || []).find(c => c.id === String(coId)); if (!co) return 'Dieses Unternehmen gehört dir nicht.';
  const X = r2(coValue(co)); F.pe.splice(F.pe.indexOf(co), 1); (H.pe || (H.pe = [])).push(co);
  capFlow(H, X, `Einbringung ${co.name}`, true);
  if (F !== A) ENV.dirty(F); // Mutter-Holding: Wert wandert nur in die Tochter, ihr Vermögen bleibt gleich
  logHist(F, { t: M.t, id: co.id, nm: co.name, side: `In ${H.name} eingebracht`, q: 1, px: X, amt: X, fee: 0, pnl: null });
  ENV.note(A, `${co.name} (${fmtE(X, 0)}) gehört jetzt ${H.name}. Quartalsgewinne werden dort mit ${fmt(PE_TAX_HOLD * 100, 0)} % statt ${fmt(PE_TAX * 100, 0)} % besteuert.`, 'up', 'info'); ENV.dirty(A); ENV.dirty(H); return null;
}
export function holdTakePe(A, H, coId) {
  const e = soleErr(A, H); if (e) return e;
  const co = (H.pe || []).find(c => c.id === String(coId)); if (!co) return 'Dieses Unternehmen gehört nicht der Holding.';
  const X = r2(coValue(co)), f = backFee(H, X, 'dem Unternehmenswert'); if (f.err) return f.err;
  const F = seatOf(A, H); payBack(H, f.fee, `Rückübertragung ${co.name}`); H.pe.splice(H.pe.indexOf(co), 1); (F.pe || (F.pe = [])).push(co);
  capFlow(H, -X, `Rückübertragung ${co.name}`, true);
  if (F !== A) ENV.dirty(F); // Mutter-Holding: Wert wandert nur in die Tochter, ihr Vermögen bleibt gleich
  logHist(F, { t: M.t, id: co.id, nm: co.name, side: `Aus ${H.name} zurück`, q: 1, px: X, amt: X, fee: 0, pnl: null });
  ENV.note(A, `${co.name} gehört wieder ${F === A ? 'dir' : F.name}. Gebühr ${fmtE(f.fee, 0)} (zahlt ${H.name}).`, 'up', 'info'); ENV.dirty(A); ENV.dirty(H); return null;
}
// Startup (k = 'v') und Bank (k = 'b'): Eigentumsverweis setzen bzw. lösen
const linkVal = (A, k) => k === 'v' ? Math.max(0, vv0(A) - vxHoldValue(A)) : bv0(A);
export function holdPutLink(A, H, k) {
  const e = soleErr(A, H); if (e) return e; if (k !== 'v' && k !== 'b') return 'Unbekannt.';
  if (seatOf(A, H) !== A) return 'Startup und Bank bringst du nur in eine Holding ein, an der du selbst beteiligt bist.';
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

/* ---------- Börsengang der Holding (Phase 4) ---------- */
// Die Altgesellschafter erhalten Aktien nach ihrem Anteil (Lock-up), neue Aktien bringen frisches Kapital in die Holding.
// Danach ist das Register leer; Geschäftsführer ist, wer (auch über seine Holdings) die meisten Aktien hält. Der Kurs orientiert sich am Eigenkapital je Aktie.
const tickerOf = name => { const base = String(name).toUpperCase().replace(/[^A-Z]/g, '').padEnd(4, 'X'); let t = base.slice(0, 4), i = 0; while (M.inst[t]) t = base.slice(0, 3) + String.fromCharCode(65 + (i++ % 26)); return t; };
export function holdIpoReqs(H) {
  const nav = navOf(H), age = M.t - (H.cr || M.t);
  return [
    { k: 'top', ok: !H.parent && H.own.every(o => o.o[0] === 'u'), t: 'Oberste Holding, nur Spieler als Gesellschafter', v: H.parent ? 'Tochter-Holding' : 'erfüllt' },
    { k: 'nav', ok: nav >= HOLD.ipoMin, t: `Eigenkapital mindestens ${fmtE(HOLD.ipoMin, 0)}`, v: fmtE(nav, 0) },
    { k: 'age', ok: age >= HOLD.ipoAge, t: 'Vier Wochen seit der Gründung', v: age >= HOLD.ipoAge ? 'erfüllt' : `noch ${Math.ceil((HOLD.ipoAge - age) / DAY)} Tage` },
    { k: 'ekq', ok: !pierced(H) && ekQuote(H) >= HOLD.pierce, t: `EK-Quote über ${fmt(HOLD.pierce * 100, 0)} %`, v: fmt(ekQuote(H) * 100, 1) + ' %' }
  ];
}
export function holdIpoQuote(H, float, disc) {
  const nav = navOf(H), N0 = Math.max(1000, Math.round(nav / HOLD.ipoPx)), P = nav / N0 * (1 - disc), n = Math.round(N0 * float / (1 - float)), gross = n * P, fee = r2(gross * HOLD.ipoFee);
  return { nav, N0, P, n, shares: N0 + n, gross, fee, raise: r2(gross - fee), navAfter: nav + gross - fee };
}
export function holdIpo(A, H, b) {
  const e = canAct(A, H); if (e) return e;
  if (isListed(H)) return `${H.name} ist schon börsennotiert.`;
  if (!M.isOpen) return 'Die Börsenglocke läutet nur zu Börsenzeiten.';
  const r = holdIpoReqs(H).find(q => !q.ok); if (r) return `Voraussetzung fehlt: ${r.t} (${r.v}).`;
  const float = clamp(Number(b && b.float) || 0.25, 0.1, 0.4), disc = clamp(Number(b && b.disc) || 0, 0, 0.15), q = holdIpoQuote(H, float, disc);
  const id = tickerOf(H.name), sens = Object.assign({}, SECTOR_SENS.fin, { home: 'eu', exp: 0.4, sc: 0 });
  const x = addStock({ id, name: H.name, sector: 'fin', shares: q.shares, price: q.P, beta: 1, vol: 0.22, eps: 0, sens, player: H.uid, desc: `Beteiligungsgesellschaft von ${A.name}. Hält Wertpapiere, Firmen und Beteiligungen.` });
  x.hold = H.hid; x.fin = { g: 0, fy: 0, rev: Math.max(1, q.navAfter * 0.02), eps: 0, hist: [], next: 0, nq: 0, fv: 1 };
  scheduleReport(x); M.idsV = (M.idsV || 0) + 1; recomputeDerived();
  const lock = addTradingDays(M.t, HOLD.ipoLock) + 8 * 3600000;
  for (const o of H.own) {
    const B = entOf(o.o); if (!B) continue; const qty = Math.round(q.N0 * o.s), v0 = q.nav * o.s;
    const p = B.pos[id]; if (p) { p.qty += qty; p.cost = r2(p.cost + v0); } else B.pos[id] = { qty, cost: r2(v0), t0: M.t, lock };
    book(B, 'reval', r2(qty * q.P - v0), `Neubewertung durch Börsengang ${H.name}`);
    logHist(B, { t: M.t, id, nm: H.name, side: 'Aktien aus Börsengang', q: qty, px: q.P, amt: r2(qty * q.P), fee: 0, pnl: null });
    if (B.uid !== H.gf && B.hs) B.hs = B.hs.filter(k => k !== H.hid);
    ENV.note(B, `${H.name} ist an der Börse (${id}). Du erhältst ${fmt(qty, 0)} Aktien zu ${fmt(q.P, 2)} € – Lock-up bis ${new Date(lock).toISOString().slice(8, 10)}.${new Date(lock).toISOString().slice(5, 7)}.`, 'tier', 'info'); ENV.dirty(B);
  }
  H.cash += q.raise; ENV.fee(q.fee); book(H, 'cap', q.gross, `Börsengang: ${fmt(q.n, 0)} neue Aktien zu ${fmt(q.P, 2)} €`); book(H, 'fee', -q.fee, 'Emissionsgebühr'); H.week.flow += q.raise; extFlow(H, q.raise);
  H.own = []; H.inv = []; H.listed = id; H.ipoT = M.t; H.ipoP = q.P;
  setWhy(x, `Börsengang zu ${fmt(q.P, 2)} €`, 0);
  addNews(`Börsengang: ${H.name} läutet die Glocke`, 1, [id], { cat: 'ma', sub: `${fmt(float * 100, 0)} % der Aktien gehen zu ${fmt(q.P, 2)} € an die Börse (${fmt(disc * 100, 0)} % unter dem Eigenkapital je Aktie). Erlös für die Holding: ${fmtE(q.raise, 0)}.` });
  ENV.event(A, 'ipo'); ENV.dirty(A); ENV.dirty(H); return null;
}
// Holding-Aktien: nicht übernehmbar, keine Abstimmungen (die Holding wird von ihrem größten Aktionär geführt)
export const isHoldStock = x => !!x && x.hold !== undefined && x.hold !== null;
// Quartalszahlen der Holding-Aktie: Ergebnis = Veränderung des Eigenkapitals je Aktie, keine Überraschung; der Kurs holt eine große Lücke zum Eigenkapital auf
const vr0 = ENV.ventReport;
ENV.ventReport = x => {
  if (!isHoldStock(x)) return vr0 ? vr0(x) : null;
  const H = holdOf(x.hold); if (!H || H.dead) return null;
  const nav = navOf(H), nps = nav / x.shares, eps = H.qNps ? nps - H.qNps : 0; H.qNps = nps; ENV.dirty(H);
  const rev = Math.max(1, nav * 0.005); return { rev, eps, revE: rev, epsE: eps, gap: nav / Math.max(1, x.price * x.shares) };
};
// Täglicher Zug des Fundamentalwerts zum Eigenkapital je Aktie (Abschlag oder Aufschlag baut sich langsam ab)
function anchor(H) {
  const x = I(H.listed); if (!x || x.delisted) return; const nps = navOf(H) / x.shares; if (!(nps > 0) || !(x.f > 0)) return;
  const j = clamp(0.08 * Math.log(nps / x.f), -0.03, 0.03); if (Math.abs(j) < 1e-5) return;
  x.f *= Math.exp(j); x.price = x.f * Math.exp(x.tr || 0);
}

/* ---------- Laufende Kosten ---------- */
// Verwaltungsgebühr einmal je Kalendermonat zur Börseneröffnung (Eigenkapital × 0,1 %, mindestens 500 €)
export const mgmtFee = H => r2(Math.max(HOLD.mFeeMin, navOf(H) * HOLD.mFee));
hook('open', () => {
  const mk = monthKey(M.t);
  for (const H of ENV.accounts()) {
    if (!isHold(H) || H.dead) continue;
    tidyLinks(H);
    if (H.inv && H.inv.some(i => !invOk(i))) { H.inv = H.inv.filter(invOk); ENV.dirty(H); }
    if (isListed(H)) { anchor(H); fixGf(H); }
    if (ENV.addHold) snapExt(H);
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
  for (const C of kidsOf(H)) if (C.parent === H.hid) holdForceClose(C, `Verwertung durch den Insolvenzverwalter von ${H.name}`); // Töchter zuerst – ihr Rest fließt an H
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
  const P = H.parent ? holdOf(H.parent) : null, G = P && !P.dead ? P : acctOf(H.gf), D = r2(Math.max(0, -H.cash)); let by = null;
  if (D > 0) {
    if (pierce && G) { G.cash -= D; book(G, 'hold', -D, `Durchgriffshaftung ${H.name}`); logHist(G, { t: M.t, id: '', nm: H.name, side: 'Durchgriffshaftung', q: 1, px: D, amt: D, fee: 0, pnl: null }); ENV.dirty(G); by = G === P ? 'parent' : 'gf'; }
    else { if (ENV.loss) ENV.loss(D); by = 'reserve'; }
    H.cash = 0;
  }
  let rest = 0;
  if (H.cash > 0.005) {
    rest = r2(H.cash);
    if (isListed(H)) { const x = I(H.listed), pps = rest / x.shares; for (const B of ENV.accounts()) { const p = B !== H && B.pos && B.pos[x.id]; if (!p) continue; const g = r2(p.qty * pps); B.cash += g; book(B, 'hold', g, `Liquidationserlös ${H.name}`); ENV.dirty(B); } }
    else for (const o of H.own) { const B = entOf(o.o); if (!B) continue; const g = r2(rest * o.s); B.cash += g; book(B, 'hold', g, `Restverteilung ${H.name}`); ENV.dirty(B); }
    H.cash = 0;
  }
  if (isListed(H)) delist(H);
  return { D, by, rest };
}
// Verweise auf eine aufgelöste Holding entfernen (Gesellschafter, Geschäftsführer, Einladungen)
function detach(H) {
  const rm = B => { if (B && B.hs && B.hs.includes(H.hid)) { B.hs = B.hs.filter(id => id !== H.hid); ENV.dirty(B); } };
  for (const o of H.own) rm(entOf(o.o)); rm(acctOf(H.gf));
  for (const i of H.inv || []) { const B = acctOf(i.u); if (B && B.hinv) { B.hinv = B.hinv.filter(k => k.h !== H.hid); ENV.dirty(B); } }
  H.inv = [];
}
// Börsennotierte Holding: Aktie einstellen. Aktionäre erhalten zuvor den Liquidationserlös (settle), die Stücke verfallen.
function delist(H) {
  const x = I(H.listed); if (!x || x.delisted) return;
  for (const B of ENV.accounts()) {
    if (B.pos && B.pos[x.id]) { const p = B.pos[x.id]; logHist(B, { t: M.t, id: x.id, nm: x.name, side: 'Ausgebucht (Liquidation)', q: p.qty, px: 0, amt: 0, fee: 0, pnl: r2(-p.cost) }); delete B.pos[x.id]; ENV.dirty(B); }
    for (const o of B.orders || []) if (isOpen(o) && o.iid === x.id) { o.status = 'gestrichen'; o.note = 'Aktie eingestellt'; }
  }
  if (ENV.shortTakeover) ENV.shortTakeover(x, 0, true);
  removeFromBaskets(x.id); if (M.sec && M.sec.pre) delete M.sec.pre[x.id];
  M.ids = M.ids.filter(id => id !== x.id); x.delisted = { t: M.t, by: H.name, P: 0 }; x.gov = null; M.idsV = (M.idsV || 0) + 1; recomputeDerived();
}
function bury(H) {
  H.dead = true; const G = acctOf(H.fd);
  detach(H);
  if (ENV.dropHold) ENV.dropHold(H);
  return G;
}
export function holdInsolvency(H, why) {
  if (!H || H.dead) return 'Diese Holding gibt es nicht mehr.';
  const pierce = pierced(H), q0 = H.ekq ? H.ekq.q : 1;
  realize(H, 'Insolvenz der Holding'); const r = settle(H, pierce), G = bury(H);
  if (G) { G.hft = M.t; G.hIns = M.t; ENV.dirty(G); }
  addNews(`${H.name} ist insolvent`, -1, [], { cat: 'company', sub: `Der Insolvenzverwalter hat alle Werte verwertet.${r.D > 0 ? ` Fehlbetrag ${fmtE(r.D, 0)} – ${r.by === 'gf' ? 'der Geschäftsführer haftet persönlich (Durchgriff)' : r.by === 'parent' ? 'die Mutter-Holding haftet (Durchgriff)' : 'getragen von der Zentralbankreserve'}.` : ''}` });
  if (G) ENV.note(G, `${H.name} ist insolvent (${why}).${r.D > 0 ? r.by === 'parent' ? ` Die EK-Quote lag zum Stichtag bei ${fmt(q0 * 100, 1)} % – die Mutter-Holding zahlt den Fehlbetrag von ${fmtE(r.D, 0)}.` : r.by === 'gf' ? ` Die EK-Quote lag zum Stichtag bei ${fmt(q0 * 100, 1)} % – unter ${fmt(HOLD.pierce * 100, 0)} %: Du haftest persönlich und zahlst den Fehlbetrag von ${fmtE(r.D, 0)}.` : ` Den Fehlbetrag von ${fmtE(r.D, 0)} trägt die Zentralbankreserve – deine Haftung ist auf das Kapital der Holding beschränkt.` : ''}${r.rest > 0 ? ` Restverteilung an dich: ${fmtE(r.rest, 0)}.` : ''} Neugründung frühestens in vier Wochen, Ratingmalus für ein Jahr.`, 'dn', 'risk');
  return null;
}
// Admin: Zwangsauflösung – verwerten wie bei einer Insolvenz, aber ohne Durchgriff und ohne Malus
export function holdForceClose(H, why) {
  if (!H || H.dead) return 'Diese Holding gibt es nicht mehr.';
  realize(H, why || 'Auflösung durch den Betreiber'); const r = settle(H, false), G = bury(H);
  if (G) ENV.note(G, `${H.name} wurde ${why ? `aufgelöst (${why})` : 'vom Betreiber aufgelöst'}. ${r.rest > 0 ? `Ausgezahlt: ${fmtE(r.rest, 0)}.` : ''}${r.D > 0 ? ` Fehlbetrag ${fmtE(r.D, 0)} trägt die Zentralbankreserve.` : ''}`, '', 'info');
  return null;
}

/* ---------- Spieler entfernt (Admin: Löschen oder Zurücksetzen) ---------- */
// Eigene Holdings (Alleingesellschafter) verschwinden samt Töchtern. Bei gemeinsamen Holdings wird sein Anteil zum
// Eigenkapitalwert an die Zentralbank abgefunden (soweit freies Guthaben reicht); die übrigen Gesellschafter behalten ihren Wert.
function purge(H) { for (const C of kidsOf(H)) if (C.parent === H.hid) purge(C); H.dead = true; detach(H); if (ENV.dropHold) ENV.dropHold(H); }
export function holdLeave(uid) {
  const k = 'u' + uid, gone = acctOf(uid), nm = (gone && gone.name) || '#' + uid;
  for (const H of allHolds().sort((a, b) => depthOf(a) - depthOf(b))) { // Mütter zuerst: ihr neuer Geschäftsführer gilt dann auch für die Töchter
    if (H.dead) continue;
    if (H.inv && H.inv.some(i => i.u === uid)) { H.inv = H.inv.filter(i => i.u !== uid); ENV.dirty(H); }
    for (const l of ['v', 'b']) if (H.lnk && H.lnk[l] === uid) { if (gone) unlink(gone, l); H.lnk[l] = null; ENV.dirty(H); }
    const o = H.own.find(e => e.o === k);
    if (o && H.own.length === 1) { purge(H); continue; }
    if (o) {
      const v = r2(navOf(H) * o.s), pay = r2(Math.min(v, Math.max(0, availCash(H, null, true))));
      if (pay > 0) { H.cash -= pay; ENV.fee(pay); book(H, 'cap', -pay, `Abfindung ${nm} (Zentralbank)`); H.week.flow -= pay; extFlow(H, -pay); }
      H.own = H.own.filter(e => e !== o); const rest = H.own.reduce((t, e) => t + e.s, 0); for (const e of H.own) e.s = e.s / rest;
      for (const e of H.own) { const B = entOf(e.o); if (B && !isHold(B)) ENV.note(B, `${nm} ist aus ${H.name} ausgeschieden (Konto vom Betreiber entfernt). Abfindung an die Zentralbank: ${fmtE(pay, 0)}${pay < v - 1 ? ` – ${fmtE(v - pay, 0)} verbleiben mangels freiem Guthaben in der Holding` : ''}.`, '', 'info'); }
      ENV.dirty(H);
    }
    if (H.gf === uid || o) {
      fixGf(H, 0, uid);
      if (H.gf === uid) { if (isListed(H)) holdForceClose(H, 'kein Aktionär mehr übrig'); else purge(H); }
    }
  }
}
