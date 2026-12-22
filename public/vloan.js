// NOVEX – Startup-Kredite: Gründer fragen bei einer Spielerbank (auch der eigenen) einen Kredit an, die Bank nimmt an oder lehnt ab.
// Anfragen liegen gemeinsam in M.vl (gehen an alle), der Kredit beim Startup (v.loans) und als Abbild im Kreditbuch der Bank (k.vln, Summe k.vl).
// Zinsen und Tilgung laufen im Startup-Quartal; Börsengang und Exit tilgen automatisch, eine Insolvenz kostet die Bank 75 % des Restbetrags.
import { M, ENV, hook, fmt, fmtE, r2, clamp } from './engine.js';
import { addTradingDays } from './events.js';
import { valuation, vstage, runway, qDays, debtOf } from './venture.js';
import { cet1Ratio, lzNow, rebal, bankRating } from './bank.js';

export const VL = { minStage: 1, ltv: 0.4, big: 0.25, cet1Min: 0.095, rLo: 0.02, rHi: 0.25, terms: [4, 8], days: 3, lgd: 0.75, od: 0.03, rw: 1.5, minAmt: 10000, open: 3 };

const D = () => M.vl || (M.vl = { v: 0, seq: 1, list: [], banks: [] });
const bump = () => { D().v++; };
const acct = uid => { const k = String(uid); for (const A of ENV.accounts()) if (String(A.uid) === k) return A; return null; };
const priv = v => v && v.status === 'private_startup' ? v : null;
const bankAcct = uid => { const B = acct(uid); return B && B.bk && !B.bk.dead ? B : null; };
const book = k => (k.vln = k.vln || []);
export const rateBand = () => { const lz = lzNow(); return { lo: lz + VL.rLo, hi: lz + VL.rHi }; };
// Kreditrahmen: alle Bankkredite zusammen höchstens 40 % des Unternehmenswerts (Eigenkapitalwert + Schulden)
export function vlRoom(v) { if (!priv(v)) return 0; const d = debtOf(v), net = Math.max(0, d - Math.max(0, v.cash)); return Math.max(0, (valuation(v) + net) * VL.ltv - d); }
export const vlInt = (amt, r, v) => r2(amt * r * qDays(v) / 252); // Zinsen je Startup-Quartal
const kpi = v => { const l = v.q[v.q.length - 1], p = v.q[v.q.length - 2], rw = runway(v);
  return { st: vstage(v).name, arr: Math.round(v.arr), g: l && p && p.arr > 0 ? +(l.arr / p.arr - 1).toFixed(3) : null, V: Math.round(valuation(v)), cash: Math.round(v.cash), rw: isFinite(rw) ? +rw.toFixed(1) : 99, debt: Math.round(debtOf(v)), qd: qDays(v), pmf: +v.pmf.toFixed(2) }; };
// Bankenverzeichnis für die Browser (fremde Konten sieht der Browser nicht)
function banks() { const L = []; for (const A of ENV.accounts()) if (A.bk && !A.bk.dead) L.push({ uid: A.uid, nm: A.bk.nm, own: A.name, cet1: +cet1Ratio(A.bk).toFixed(4), rt: bankRating(A.bk) }); L.sort((a, b) => b.cet1 - a.cet1); D().banks = L; }
ENV.vlBanks = banks;
// Prüft, ob die Bank diesen Kredit noch vergeben darf (null = ja)
export function bankCanLend(k, f, amt) {
  if (!k || k.dead) return 'Die Bank existiert nicht mehr.';
  const exp = book(k).filter(e => String(e.f) === String(f)).reduce((s, e) => s + e.amt, 0);
  if (exp + amt > k.cet1 * VL.big + 1e-6) return `Großkreditgrenze: je Startup höchstens ${fmt(VL.big * 100, 0)} % des Kernkapitals (frei: ${fmtE(Math.max(0, k.cet1 * VL.big - exp), 0)}).`;
  if (cet1Ratio(Object.assign({}, k, { vl: (k.vl || 0) + amt })) < VL.cet1Min) return `Die CET1-Quote fiele unter ${fmt(VL.cet1Min * 100, 1)} % – erst Kapital zuführen.`;
  if (k.run) return 'Während eines Bank Runs vergibt die Bank keine neuen Kredite.';
  return null;
}

export function vlRequest(A, b) {
  const v = priv(A.venture); if (!v) return 'Kredite gibt es nur für dein eigenes, nicht börsennotiertes Startup.';
  if (v.stage < VL.minStage) return `Banken leihen erst ab der Phase „Traction“ – vorher fehlt der Umsatz als Sicherheit.`;
  const B = bankAcct(b.b); if (!B) return 'Diese Bank gibt es nicht mehr.';
  const amt = Math.round(Number(b.amt)), q = Number(b.q), rmax = Number(b.rmax), R = rateBand();
  if (!(amt >= VL.minAmt)) return `Mindestens ${fmtE(VL.minAmt, 0)}.`;
  if (!VL.terms.includes(q)) return `Laufzeit: ${VL.terms.join(' oder ')} Quartale.`;
  if (!(rmax >= R.lo - 1e-9 && rmax <= R.hi + 1e-9)) return `Höchstzins: ${fmt(R.lo * 100, 1)} bis ${fmt(R.hi * 100, 1)} %.`;
  const room = vlRoom(v); if (amt > room + 1) return `Kreditrahmen: höchstens ${fmtE(room, 0)} (alle Bankkredite zusammen bis ${fmt(VL.ltv * 100, 0)} % des Unternehmenswerts).`;
  const L = D().list; if (L.some(x => x.f === A.uid && x.b === B.uid)) return 'Bei dieser Bank liegt schon eine Anfrage von dir.';
  if (L.filter(x => x.f === A.uid).length >= VL.open) return `Höchstens ${VL.open} offene Anfragen gleichzeitig.`;
  const o = { id: 'L' + D().seq++, f: A.uid, fn: A.name, co: v.name, b: B.uid, bn: B.bk.nm, amt, q, rmax: +rmax.toFixed(4), t: M.t, exp: addTradingDays(M.t, VL.days) + 22 * 3600000, kpi: kpi(v) };
  L.push(o); bump(); banks();
  if (B !== A) ENV.note(B, `Kreditanfrage an ${B.bk.nm}: ${v.name} (${A.name}) möchte ${fmtE(amt, 0)} für ${q} Quartale, höchstens ${fmt(rmax * 100, 1)} % Zins.`, '', 'info');
  ENV.note(A, `Kreditanfrage an ${B.bk.nm} gesendet: ${fmtE(amt, 0)}, ${q} Quartale, bis ${fmt(rmax * 100, 1)} % Zins.`, '', 'venture');
  ENV.dirty(B); ENV.dirty(A); return null;
}
const take = (id, ok) => { const L = D().list, i = L.findIndex(x => x.id === String(id)); if (i < 0) return null; const o = L[i]; if (!ok(o)) return false; L.splice(i, 1); bump(); return o; };
export function vlCancel(A, b) {
  const o = take(b.id, x => x.f === A.uid); if (o === null) return 'Anfrage nicht gefunden.'; if (o === false) return 'Nur der Gründer kann die Anfrage zurückziehen.';
  const B = acct(o.b); if (B) ENV.dirty(B); return null;
}
export function vlDecline(A, b) {
  const o = take(b.id, x => x.b === A.uid); if (o === null) return 'Anfrage nicht gefunden.'; if (o === false) return 'Diese Anfrage ging an eine andere Bank.';
  const F = acct(o.f); if (F) { ENV.note(F, `${o.bn} lehnt deine Kreditanfrage über ${fmtE(o.amt, 0)} ab.`, 'dn', 'venture'); ENV.dirty(F); } ENV.dirty(A); return null;
}
export function vlAccept(A, b) {
  const k = A.bk; if (!k || k.dead) return 'Keine Bank.';
  const o = D().list.find(x => x.id === String(b.id)); if (!o) return 'Anfrage nicht mehr verfügbar.'; if (o.b !== A.uid) return 'Diese Anfrage ging an eine andere Bank.';
  const F = acct(o.f), v = F && priv(F.venture); if (!v || v.name !== o.co) { take(o.id, () => true); return 'Das Startup ist nicht mehr privat – Anfrage erloschen.'; }
  const R = rateBand(), r = clamp(b.r === undefined || b.r === null ? o.rmax : Number(b.r), R.lo, o.rmax); if (!isFinite(r)) return 'Ungültiger Zins.';
  const room = vlRoom(v); if (o.amt > room + 1) return `Das Startup hat nur noch ${fmtE(room, 0)} Kreditrahmen – Anfrage ablehnen oder auf eine neue warten.`;
  const e = bankCanLend(k, F.uid, o.amt); if (e) return e;
  take(o.id, () => true);
  const due = v.qi + o.q, id = o.id;
  (v.loans = v.loans || []).push({ id, b: A.uid, bn: k.nm, amt: o.amt, r: +r.toFixed(4), due, od: 0, t: M.t });
  book(k).push({ id, f: F.uid, fn: F.name, co: v.name, amt: o.amt, r: +r.toFixed(4), due, od: 0, t: M.t, ii: 0 });
  k.vl = r2((k.vl || 0) + o.amt); v.cash += o.amt; rebal(k); banks();
  ENV.note(F, `${k.nm} gewährt ${v.name} einen Kredit: +${fmtE(o.amt, 0)} in die Firmenkasse, ${fmt(r * 100, 2)} % Zins, Laufzeit ${o.q} Quartale.`, 'up', 'venture');
  if (F !== A) ENV.note(A, `Kredit an ${v.name} vergeben: ${fmtE(o.amt, 0)} zu ${fmt(r * 100, 2)} %.`, 'up', 'info');
  ENV.dirty(A); ENV.dirty(F); return null;
}
// Bankseite eines Kredits (Abbild) und Abschluss
const mirror = (B, id) => B ? book(B.bk).find(e => e.id === id) : null;
function close(B, l, loss) { const k = B.bk; k.vl = r2(Math.max(0, (k.vl || 0) - l.amt)); if (loss) k.cet1 -= loss; k.vln = book(k).filter(e => e.id !== l.id); rebal(k); ENV.dirty(B); }
export function vlRepay(A, b) {
  const v = priv(A.venture); if (!v) return 'Kein privates Startup.'; const l = (v.loans || []).find(x => x.id === String(b.id)); if (!l) return 'Kredit nicht gefunden.';
  let amt = Number(b.amt); if (!(amt > 0)) amt = l.amt; amt = Math.min(amt, l.amt);
  if (amt > v.cash + 1e-6) return `In der Firmenkasse sind nur ${fmtE(Math.max(0, v.cash), 0)} – lege vorher Geld ein.`;
  const B = l.adm ? null : bankAcct(l.b), e = mirror(B, l.id); pay(v, l, B, e, amt);
  ENV.note(A, `${fmtE(amt, 0)} an ${l.bn} getilgt${l.amt < 1 ? ' – Kredit vollständig zurückgezahlt' : `, Rest ${fmtE(l.amt, 0)}`}.`, 'up', 'venture');
  if (B && B !== A) ENV.note(B, `${v.name} tilgt ${fmtE(amt, 0)} vorzeitig.`, 'up', 'info');
  ENV.dirty(A); banks(); return null;
}
// Bank abgewickelt (l.adm): Zinsen und Tilgung gehen an den Insolvenzverwalter (Reserve der Zentralbank), der Kredit bleibt bestehen
function toAdmin(A, v, l) {
  l.adm = 1; l.r = +Math.max(l.r, lzNow()).toFixed(4); l.bn = `${l.bn} (Insolvenzverwalter)`;
  ENV.note(A, `Die Bank von ${v.name} wurde abgewickelt. Der Kredit über ${fmtE(l.amt, 0)} läuft beim Insolvenzverwalter weiter (${fmt(l.r * 100, 2)} % Zins, Fälligkeit unverändert).`, 'dn', 'venture'); ENV.dirty(A);
}
function pay(v, l, B, e, amt) {
  v.cash -= amt; l.amt = r2(l.amt - amt); if (!B || !e) ENV.collect(amt);
  if (B && e) { const k = B.bk; k.vl = r2(Math.max(0, (k.vl || 0) - amt)); e.amt = l.amt; rebal(k); ENV.dirty(B); }
  if (l.amt < 1) { v.loans = v.loans.filter(x => x !== l); if (B && e) { const k = B.bk; if (l.amt > 0) k.vl = r2(Math.max(0, (k.vl || 0) - l.amt)); k.vln = book(k).filter(x => x.id !== l.id); rebal(k); } }
}
// Startup-Quartal: Zinsen, Fälligkeit, Verzug
ENV.vlQuarter = (A, v) => {
  for (const l of [...(v.loans || [])]) {
    const B = bankAcct(l.b), e = mirror(B, l.id);
    if (l.adm || !B || !e) {
      if (!l.adm) toAdmin(A, v, l); const int = vlInt(l.amt, l.r + (l.od ? VL.od : 0), v); v.cash -= int; ENV.collect(int);
      if (v.qi >= l.due) { const p = Math.min(l.amt, Math.max(0, v.cash)); if (p > 0) pay(v, l, null, null, p); if (l.amt >= 1) l.od = 1; ENV.note(A, `Kredit bei ${l.bn} fällig: ${fmtE(p, 0)} getilgt${l.amt >= 1 ? `, ${fmtE(l.amt, 0)} überfällig (+${fmt(VL.od * 100, 0)} Prozentpunkte Zins)` : ''}.`, l.amt >= 1 ? 'dn' : 'up', 'venture'); }
      continue;
    }
    const k = B.bk, int = vlInt(l.amt, l.r + (l.od ? VL.od : 0), v); v.cash -= int; k.cet1 += int; if (k.wk) k.wk.p += int; e.ii = r2((e.ii || 0) + int); k.vii = r2((k.vii || 0) + int);
    if (v.qi >= l.due) {
      const p = Math.min(l.amt, Math.max(0, v.cash)), was = l.amt; pay(v, l, B, e, p);
      if (l.amt >= 1) { l.od = e.od = 1; ENV.note(A, `Kredit bei ${l.bn} fällig: ${fmtE(p, 0)} getilgt, ${fmtE(l.amt, 0)} überfällig (+${fmt(VL.od * 100, 0)} Prozentpunkte Zins). Die Bank treibt jedes Quartal weiter ein.`, 'dn', 'venture'); if (B !== A) ENV.note(B, `${v.name} ist mit ${fmtE(l.amt, 0)} in Verzug.`, 'dn', 'risk'); }
      else { ENV.note(A, `Kredit bei ${l.bn} über ${fmtE(was, 0)} vollständig getilgt.`, 'up', 'venture'); if (B !== A) ENV.note(B, `${v.name} hat ${fmtE(was, 0)} vollständig zurückgezahlt.`, 'up', 'info'); }
    }
    rebal(k); ENV.dirty(B);
  }
  ENV.dirty(A);
};
// Börsengang/Exit (Tilgung) und Insolvenz (Ausfall)
ENV.vlSettle = (A, v, mode) => {
  for (const l of [...(v.loans || [])]) {
    const B = l.adm ? null : bankAcct(l.b), e = mirror(B, l.id);
    const paid = mode === 'exit' ? l.amt : mode === 'ipo' ? Math.min(l.amt, Math.max(0, v.cash)) : 0, rest = l.amt - paid, loss = rest * VL.lgd;
    if (mode === 'ipo') v.cash -= paid;
    if (!B || !e) { if (paid > 0) ENV.collect(paid); continue; }
    close(B, l, loss);
    if (B !== A) ENV.note(B, rest > 1 ? `${v.name} ist ausgefallen: ${fmtE(loss, 0)} Verlust auf den Kredit über ${fmtE(l.amt, 0)} (Verwertung ${fmtE(rest - loss, 0)}).` : `${v.name} tilgt den Kredit über ${fmtE(l.amt, 0)} (${mode === 'ipo' ? 'Börsengang' : 'Exit'}).`, rest > 1 ? 'dn' : 'up', rest > 1 ? 'risk' : 'info');
  }
  if (v.loans && v.loans.length) ENV.dirty(A); v.loans = [];
  const L = D(), n = L.list.length; L.list = L.list.filter(x => x.f !== A.uid); if (L.list.length !== n) bump(); banks();
};
// Eröffnung: abgelaufene Anfragen, verwaiste Kredite (Startup weg → Ausfall; Bank weg → Insolvenzverwalter), Kennzahlen und Bankenverzeichnis
hook('open', () => {
  const by = new Map(); for (const A of ENV.accounts()) by.set(String(A.uid), A);
  const L = D(), n = L.list.length;
  L.list = L.list.filter(x => { const F = by.get(String(x.f)), v = F && priv(F.venture), B = by.get(String(x.b)), ok = v && B && B.bk && !B.bk.dead && x.exp > M.t;
    if (!ok && F && x.exp <= M.t) ENV.note(F, `Deine Kreditanfrage bei ${x.bn} ist abgelaufen.`, '', 'venture'); if (ok) x.kpi = kpi(v); return ok; });
  if (L.list.length !== n || L.list.length) bump();
  for (const B of by.values()) { const k = B.bk; if (!k || k.dead || !(k.vln || []).length) continue;
    for (const e of [...k.vln]) { const F = by.get(String(e.f)), v = F && priv(F.venture), l = v && (v.loans || []).find(x => x.id === e.id);
      if (!l) { close(B, e, e.amt * VL.lgd); ENV.note(B, `Kredit an ${e.co} ausgebucht: ${fmtE(e.amt * VL.lgd, 0)} Verlust.`, 'dn', 'risk'); } } }
  for (const F of by.values()) { const v = priv(F.venture); if (!v || !(v.loans || []).length) continue;
    for (const l of v.loans) { if (l.adm) continue; const B = by.get(String(l.b)); if (!(B && B.bk && !B.bk.dead && (B.bk.vln || []).some(e => e.id === l.id))) toAdmin(F, v, l); } }
  banks();
});
hook('close', () => banks());
