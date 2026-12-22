// NOVEX – Privatkredite: Spieler fragen bei einer fremden Spielerbank einen Kredit in beliebiger Höhe an, die Bank prüft selbst und nimmt an oder lehnt ab.
// Anfragen liegen gemeinsam in M.pl (gehen an alle), der Kredit beim Kreditnehmer (A.bl) und als Abbild im Kreditbuch der Bank (k.pln, Summe k.pl).
// Zinsen laufen täglich. Bei Fälligkeit wird getilgt; fehlt das Geld, folgt nach einem Handelstag Nachfrist die Pfändung:
// Wertpapiere, Luxusgüter, Startup-Beteiligungen und eigene Unternehmen gehen ins Eigentum der Bank (k.own, Buchwert k.ownV).
import { M, ENV, hook, I, fmt, fmtE, r2, clamp, totals, book, posValue, coValue, DAY } from './engine.js';
import { LUX, LUX_BUYBACK } from './data.js';
import { addTradingDays } from './events.js';
import { cet1Ratio, lzNow, rebal } from './bank.js';
import { bonity } from './credit.js';
import { vxHoldValue } from './venture.js';

export const PL = { terms: [7, 30, 90, 180], rMax: 0.5, cet1Min: 0.095, minAmt: 100000, ownCap: 0.25, days: 7, open: 3, fee: 0.1, grace: 1, cut: { pos: 0.02, lux: 0.02, pe: 0.1, vh: 0.1 } };

const D = () => M.pl || (M.pl = { v: 0, seq: 1, list: [] });
const bump = () => { D().v++; };
const acct = uid => { const k = String(uid); for (const A of ENV.accounts()) if (String(A.uid) === k) return A; return null; };
const bankAcct = uid => { const B = acct(uid); return B && B.bk && !B.bk.dead ? B : null; };
const lbook = k => (k.pln = k.pln || []);
export const own = k => (k.own = k.own || { pos: {}, lux: {}, pe: [], vh: [] });
const BK = 'bk:';
export const isBkUid = uid => String(uid).startsWith(BK);
const bkOwner = uid => isBkUid(uid) ? bankAcct(String(uid).slice(BK.length)) : null;
export const plTotal = A => (A && A.bl || []).reduce((s, l) => s + l.amt, 0);
ENV.plTotal = plTotal;

/* ---------- Bewertung ---------- */
const posOk = (id, p) => p && p.qty > 0 && !(p.lock > M.t) && M.inst[id];
const luxUnit = id => { const it = LUX.find(x => x.id === id); return it ? it.price * LUX_BUYBACK : 0; };
const vhVal = e => e.pct * (e.val || 0) * (e.liq || 0);
// pfändbares Vermögen eines Spielers (ohne gesperrte Gründeraktien)
export function seizable(A) {
  let s = 0; for (const id in A.pos || {}) if (posOk(id, A.pos[id])) s += Math.max(0, posValue(id, A.pos[id]));
  for (const id in A.lux || {}) s += (A.lux[id] || 0) * luxUnit(id);
  return s + vxHoldValue(A) + (A.pe || []).reduce((t, co) => t + coValue(co), 0);
}
// Kreditnehmerprofil für die Prüfung durch die Bank
export function plProfile(A) {
  const T = totals(A), b = bonity(A);
  return { nw: Math.round(T.total), cash: Math.round(A.cash), liq: Math.round(Math.max(0, A.cash) + T.sec + T.fxv + T.dep), debt: Math.round(T.debt), rt: b.rating, cf: Math.round(b.cf), seiz: Math.round(seizable(A)), n: (A.bl || []).length };
}
export function ownItems(k) {
  const o = own(k), L = [];
  for (const id in o.pos) { const p = o.pos[id], x = M.inst[id]; if (!x || !(p.qty > 0)) continue; L.push({ k: 'pos', id, nm: x.name, q: p.qty, v: posValue(id, p) }); }
  for (const id in o.lux) { const n = o.lux[id] || 0, it = LUX.find(x => x.id === id); if (!it || !(n > 0)) continue; L.push({ k: 'lux', id, nm: it.name, q: n, v: n * luxUnit(id) }); }
  for (const co of o.pe) L.push({ k: 'pe', id: co.id, nm: co.name, q: 1, v: coValue(co) });
  for (const e of o.vh) L.push({ k: 'vh', id: String(e.o), nm: e.co || 'Startup', q: e.pct, v: vhVal(e) });
  return L;
}
export const ownValue = k => k && k.own ? ownItems(k).reduce((s, x) => s + x.v, 0) : 0;
// Bankeigentum neu bewerten: Wertänderung geht direkt ins Kernkapital
function reval(k) { if (!k.own && !k.ownV) return; const v = ownValue(k), d = v - (k.ownV || 0); if (Math.abs(d) < 0.01) return; k.ownV = r2(v); k.cet1 += d; rebal(k); }

/* ---------- Anfrage, Annahme, Tilgung ---------- */
export function bankCanLendPl(k, amt) {
  if (!k || k.dead) return 'Die Bank existiert nicht mehr.';
  if (k.run) return 'Während eines Bank Runs vergibt die Bank keine neuen Kredite.';
  if (cet1Ratio(Object.assign({}, k, { pl: (k.pl || 0) + amt })) < PL.cet1Min) return `Die CET1-Quote fiele unter ${fmt(PL.cet1Min * 100, 1)} % – erst Kapital zuführen oder einen kleineren Betrag gewähren.`;
  return null;
}
// Organkredit (Inhaber samt Holdings): zusammen höchstens ownCap des Kernkapitals
const sameGroup = (A, F) => F === A || String(F.uid) === String(A.uid) || (ENV.group ? ENV.group(A) : []).some(x => x === F || String(x.uid) === String(F.uid));
export function ownRoom(A) {
  const k = A.bk; if (!k || k.dead) return 0; const g = ENV.group ? ENV.group(A) : [A], ids = new Set([A, ...g].map(x => String(x.uid)));
  return Math.max(0, r2(PL.ownCap * Math.max(0, k.cet1) - lbook(k).filter(e => ids.has(String(e.a))).reduce((s, e) => s + e.amt, 0)));
}
const capMsg = (A, room) => `Kredite an dich und deine Holdings sind auf ${fmt(PL.ownCap * 100, 0)} % des Kernkapitals begrenzt – noch ${fmtE(room, 0)} frei.`;
export function plRequest(A, b) {
  const B = bankAcct(b.b); if (!B) return 'Diese Bank gibt es nicht mehr.';
  if (B === A || String(B.uid) === String(A.uid)) return 'Bei deiner eigenen Bank brauchst du keine Anfrage – nimm den Organkredit direkt in der Bankansicht auf.';
  const amt = Math.round(Number(b.amt)), d = Number(b.d), rmax = Number(b.rmax), why = String(b.why || '').trim().replace(/\s+/g, ' ').slice(0, 80);
  if (!(amt >= PL.minAmt) || !isFinite(amt)) return `Mindestens ${fmtE(PL.minAmt, 0)}.`;
  if (!PL.terms.includes(d)) return `Laufzeit: ${PL.terms.join(', ')} Tage.`;
  if (!(rmax > 0 && rmax <= PL.rMax + 1e-9)) return `Höchstzins: über 0 bis ${fmt(PL.rMax * 100, 0)} % p. a.`;
  const L = D().list; if (L.some(x => x.a === A.uid && x.b === B.uid)) return 'Bei dieser Bank liegt schon eine Anfrage von dir.';
  if (L.filter(x => x.a === A.uid).length >= PL.open) return `Höchstens ${PL.open} offene Anfragen gleichzeitig.`;
  const o = { id: 'P' + D().seq++, a: A.uid, an: A.name, b: B.uid, bn: B.bk.nm, amt, d, rmax: +rmax.toFixed(4), why, t: M.t, exp: addTradingDays(M.t, PL.days) + 22 * 3600000, pf: plProfile(A) };
  L.push(o); bump();
  ENV.note(B, `Privatkreditanfrage an ${B.bk.nm}: ${A.name} möchte ${fmtE(amt, 0)} für ${d} Tage, höchstens ${fmt(rmax * 100, 1)} % Zins.`, '', 'info');
  ENV.note(A, `Kreditanfrage an ${B.bk.nm} gesendet: ${fmtE(amt, 0)}, ${d} Tage, bis ${fmt(rmax * 100, 1)} % Zins.`, '', 'info');
  ENV.dirty(B); ENV.dirty(A); return null;
}
const take = (id, ok) => { const L = D().list, i = L.findIndex(x => x.id === String(id)); if (i < 0) return null; const o = L[i]; if (!ok(o)) return false; L.splice(i, 1); bump(); return o; };
export function plCancel(A, b) {
  const o = take(b.id, x => x.a === A.uid); if (o === null) return 'Anfrage nicht gefunden.'; if (o === false) return 'Nur der Antragsteller kann die Anfrage zurückziehen.';
  const B = acct(o.b); if (B) ENV.dirty(B); ENV.dirty(A); return null;
}
export function plDecline(A, b) {
  const o = take(b.id, x => x.b === A.uid); if (o === null) return 'Anfrage nicht gefunden.'; if (o === false) return 'Diese Anfrage ging an eine andere Bank.';
  const F = acct(o.a); if (F) { ENV.note(F, `${o.bn} lehnt deine Kreditanfrage über ${fmtE(o.amt, 0)} ab.`, 'dn', 'info'); ENV.dirty(F); } ENV.dirty(A); return null;
}
export function plAccept(A, b) {
  const k = A.bk; if (!k || k.dead) return 'Keine Bank.';
  const o = D().list.find(x => x.id === String(b.id)); if (!o) return 'Anfrage nicht mehr verfügbar.'; if (o.b !== A.uid) return 'Diese Anfrage ging an eine andere Bank.';
  const F = acct(o.a); if (!F || F === A) { take(o.id, () => true); return 'Der Antragsteller existiert nicht mehr – Anfrage erloschen.'; }
  const r = clamp(b.r === undefined || b.r === null ? o.rmax : Number(b.r), 0, o.rmax); if (!isFinite(r)) return 'Ungültiger Zins.';
  if (sameGroup(A, F) && o.amt > ownRoom(A) + 1) return capMsg(A, ownRoom(A));
  const e = bankCanLendPl(k, o.amt); if (e) return e;
  take(o.id, () => true);
  grant(A, F, o.amt, r, o.d, o.id, `Privatkredit ${k.nm}`);
  ENV.note(F, `${k.nm} gewährt dir einen Kredit: +${fmtE(o.amt, 0)} auf dein Konto, ${fmt(r * 100, 2)} % Zins, fällig in ${o.d} Tagen. Zahlst du bei Fälligkeit nicht, wird gepfändet.`, 'up', 'info');
  ENV.note(A, `Privatkredit an ${F.name} vergeben: ${fmtE(o.amt, 0)} zu ${fmt(r * 100, 2)} %, ${o.d} Tage.`, 'up', 'info');
  ENV.dirty(A); ENV.dirty(F); return null;
}
// Kredit buchen: beim Kreditnehmer (F.bl) und als Abbild im Kreditbuch der Bank von B
function grant(B, F, amt, r, d, id, txt, own) {
  const k = B.bk, rec = { id, amt, r: +r.toFixed(4), t0: M.t, due: M.t + d * DAY, od: 0 };
  (F.bl = F.bl || []).push(Object.assign({ b: B.uid, bn: k.nm }, own ? { own: 1 } : {}, rec));
  lbook(k).push(Object.assign({ a: F.uid, an: F.name, ii: 0 }, own ? { own: 1 } : {}, rec));
  k.pl = r2((k.pl || 0) + amt); rebal(k);
  F.cash += amt; book(F, 'debt', amt, txt);
}
// Organkredit: Der Bankinhaber leiht sich bei der eigenen Bank Geld – ohne Anfrage, Zins mindestens Leitzins, begrenzt durch ownCap und die Kapitalquote
export function plOwn(A, b) {
  const k = A.bk; if (!k || k.dead) return 'Du besitzt keine Bank.';
  const amt = Math.round(Number(b.amt)), d = Number(b.d), r = Number(b.r);
  if (!(amt >= PL.minAmt) || !isFinite(amt)) return `Mindestens ${fmtE(PL.minAmt, 0)}.`;
  if (!PL.terms.includes(d)) return `Laufzeit: ${PL.terms.join(', ')} Tage.`;
  const rMin = Math.max(0, lzNow()); if (!(r >= rMin - 1e-4 && r <= PL.rMax + 1e-9)) return `Zins: ${fmt(rMin * 100, 2)} % (Leitzins) bis ${fmt(PL.rMax * 100, 0)} % p. a.`;
  const room = ownRoom(A); if (amt > room + 1) return capMsg(A, room);
  const e = bankCanLendPl(k, amt); if (e) return e;
  const id = 'O' + D().seq++; bump();
  grant(A, A, amt, r, d, id, `Organkredit ${k.nm}`, true);
  ENV.note(A, `Organkredit bei ${k.nm}: +${fmtE(amt, 0)} auf dein Konto, ${fmt(r * 100, 2)} % Zins, fällig in ${d} Tagen. CET1-Quote jetzt ${fmt(cet1Ratio(k) * 100, 1)} %. Zahlst du bei Fälligkeit nicht, pfändet deine Bank wie bei jedem Kunden.`, 'up', 'info');
  ENV.dirty(A); return null;
}
// Pfandaktien einer Bank, die in einem Übernahmeangebot verwertet werden (ma.js): Aktiv wird zu Liquidität zum Angebotspreis
ENV.bkTender = (B, id, q, P) => {
  const k = B && B.bk; if (!k || !k.own || !k.own.pos[id]) return; reval(k);
  const p = k.own.pos[id], qq = Math.min(q, p.qty), v = r2(qq * P), f = qq / p.qty; p.cost = r2(p.cost * (1 - f)); p.qty -= qq; if (!(p.qty > 1e-9)) delete k.own.pos[id];
  k.ownV = r2(Math.max(0, (k.ownV || 0) - v)); rebal(k);
};
const mirror = (B, id) => B ? lbook(B.bk).find(e => e.id === id) : null;
// Zahlung an die Bank (Tilgung); schließt den Kredit, wenn er beglichen ist
// Ist die Bank abgewickelt (l.adm), geht die Zahlung an den Insolvenzverwalter (Reserve der Zentralbank)
function pay(A, l, amt) {
  const B = bankAcct(l.b), e = mirror(B, l.id); l.amt = r2(l.amt - amt); if (!B || !e) ENV.collect(amt);
  if (B && e) { const k = B.bk; k.pl = r2(Math.max(0, (k.pl || 0) - amt)); e.amt = l.amt; if (l.amt < 0.01) { if (l.amt > 0) k.pl = r2(Math.max(0, k.pl - l.amt)); k.pln = lbook(k).filter(x => x.id !== l.id); } rebal(k); ENV.dirty(B); }
  if (l.amt < 0.01) A.bl = (A.bl || []).filter(x => x !== l);
}
export function plRepay(A, b) {
  const l = (A.bl || []).find(x => x.id === String(b.id)); if (!l) return 'Kredit nicht gefunden.';
  let amt = Number(b.amt); if (!(amt > 0)) amt = l.amt; amt = r2(Math.min(amt, l.amt));
  if (amt > A.cash + 1e-6) return `Auf deinem Konto sind nur ${fmtE(Math.max(0, A.cash), 0)}.`;
  A.cash -= amt; book(A, 'debt', -amt, `Tilgung Privatkredit ${l.bn}`); const B = l.adm ? null : bankAcct(l.b); pay(A, l, amt);
  ENV.note(A, `${fmtE(amt, 0)} an ${l.bn} getilgt${l.amt < 0.01 ? ' – Kredit vollständig zurückgezahlt' : `, Rest ${fmtE(l.amt, 0)}`}.`, 'up', 'info');
  if (B) ENV.note(B, `${A.name} tilgt ${fmtE(amt, 0)} Privatkredit.`, 'up', 'info');
  ENV.dirty(A); return null;
}

/* ---------- Pfändung ---------- */
const lot = x => x.cls === 'bond' ? 1000 : x.cls === 'fund' ? 1e-6 : 1e-4;
// pfändet Vermögen von A bis `need` (Marktwert) gedeckt ist; gibt Wert und Liste zurück
export function seize(A, B, need) {
  const k = B.bk, o = own(k), got = []; let W = 0;
  const left = () => need - W;
  // 1. Wertpapiere
  const ids = Object.keys(A.pos || {}).filter(id => posOk(id, A.pos[id]) && posValue(id, A.pos[id]) > 0).sort((a, b) => posValue(b, A.pos[b]) - posValue(a, A.pos[a]));
  for (const id of ids) { if (left() <= 0.005) break; const p = A.pos[id], x = I(id), val = posValue(id, p), unit = val / p.qty;
    let q = val <= left() ? p.qty : Math.min(p.qty, Math.ceil(left() / unit / lot(x) - 1e-9) * lot(x)); if (q >= p.qty - 1e-9) q = p.qty; const v = q * unit, c = (p.cost || 0) * q / p.qty;
    p.qty -= q; p.cost = r2(p.cost - c); if (!(p.qty > 1e-9)) delete A.pos[id];
    const t = o.pos[id] || (o.pos[id] = { qty: 0, cost: 0 }); t.qty += q; t.cost = r2(t.cost + v); W += v; got.push(`${fmt(q, Math.abs(q - Math.round(q)) < 1e-9 ? 0 : 4)} ${x.name}`); }
  // 2. Luxusgüter (teuerstes zuerst)
  for (const it of [...LUX].sort((a, b) => b.price - a.price)) { while (left() > 0.005 && (A.lux[it.id] || 0) > 0) { A.lux[it.id]--; o.lux[it.id] = (o.lux[it.id] || 0) + 1; W += it.price * LUX_BUYBACK; got.push(it.name); } }
  // 3. Startup-Beteiligungen (Cap Table wechselt auf die Bank)
  for (const e of [...(A.vh || [])]) { if (left() <= 0.005) break; const val = vhVal(e); if (!(val > 0)) continue; const F = acct(e.o), v = F && F.venture; const h = v && v.capt && (v.capt.pl || []).find(x => String(x.uid) === String(A.uid)); if (!h) continue;
    const f = Math.min(1, left() / val), pct = h.pct * f;
    h.pct -= pct; if (h.pct < 1e-9 || f >= 1) { v.capt.pl = v.capt.pl.filter(x => x !== h); A.vh = A.vh.filter(x => x !== e); } else { e.pct = +(e.pct * (1 - f)).toFixed(6); e.cost = r2((e.cost || 0) * (1 - f)); }
    const bu = BK + B.uid; let hb = v.capt.pl.find(x => x.uid === bu); if (!hb) v.capt.pl.push(hb = { uid: bu, pct: 0, t: M.t }); hb.pct += pct;
    let ob = o.vh.find(x => String(x.o) === String(e.o)); if (!ob) o.vh.push(ob = { o: e.o, co: e.co, pct: 0, val: e.val, liq: e.liq }); ob.pct = +hb.pct.toFixed(6); ob.val = e.val; ob.liq = e.liq;
    W += val * f; got.push(`${fmt(pct * 100, 2)} % ${e.co || 'Startup'}`); ENV.dirty(F); }
  // 4. Eigene Unternehmen (unteilbar): das kleinste, das den Rest deckt, sonst das größte
  while (left() > 0.005 && (A.pe || []).length) { const L = [...A.pe].sort((a, b) => coValue(a) - coValue(b)); const co = L.find(c => coValue(c) >= left()) || L[L.length - 1]; if (!(coValue(co) > 0)) break;
    A.pe = A.pe.filter(c => c !== co); o.pe.push(co); W += coValue(co); got.push(co.name); }
  return { W: r2(W), got };
}
// Ausfall nach der Nachfrist: Pfändung, Überschuss zurück, Rest abschreiben
// Bank abgewickelt: Der Kredit bleibt bestehen, der Insolvenzverwalter treibt ihn zu den alten Fristen ein (Zins mindestens Leitzins)
function toAdmin(A, l) {
  l.adm = 1; l.r = +Math.max(l.r, lzNow()).toFixed(4); l.bn = `${l.bn} (Insolvenzverwalter)`;
  ENV.note(A, `Deine Bank wurde abgewickelt. Dein Kredit über ${fmtE(l.amt, 0)} läuft beim Insolvenzverwalter weiter: ${fmt(l.r * 100, 2)} % Zins, Fälligkeit unverändert. Fehlt dann Geld, wird der Rest deinem Verrechnungskonto belastet.`, 'dn', 'risk'); ENV.dirty(A);
}
function admDay(A, l, days) {
  const int = r2(l.amt * l.r * days / 365); if (int > 0) { A.cash -= int; book(A, 'debt', -int, `Zinsen ${l.bn}`); ENV.collect(int); }
  if (M.t >= l.due) { const p = l.amt; A.cash -= p; book(A, 'debt', -p, `Tilgung ${l.bn}`); pay(A, l, p); ENV.note(A, `Kredit bei ${l.bn} fällig: ${fmtE(p, 0)} wurden abgebucht.${A.cash < 0 ? ' Dein Verrechnungskonto ist jetzt im Minus (Wertpapierkredit).' : ''}`, A.cash < 0 ? 'dn' : 'up', 'risk'); }
  ENV.dirty(A);
}
function default_(A, l) {
  const B = bankAcct(l.b), e = mirror(B, l.id); if (!B || !e) { A.bl = (A.bl || []).filter(x => x !== l); return; }
  const k = B.bk, rest = l.amt, target = r2(rest * (1 + PL.fee)), { W, got } = seize(A, B, target);
  let over = 0, loss = 0;
  if (W >= target) { over = r2(W - target); A.cash += over; } else loss = r2(Math.max(0, rest - W));
  k.pl = r2(Math.max(0, (k.pl || 0) - rest)); k.pln = lbook(k).filter(x => x.id !== l.id); k.ownV = r2((k.ownV || 0) + W); k.cet1 += W - over - rest; rebal(k);
  A.bl = (A.bl || []).filter(x => x !== l);
  if (W > 0) book(A, 'debt', -r2(W - over), `Pfändung durch ${k.nm}`);
  const what = got.length ? got.slice(0, 8).join(', ') + (got.length > 8 ? ` und ${got.length - 8} weitere` : '') : 'nichts Pfändbares'; const dot = /\.$/.test(what) ? '' : '.';
  ENV.note(A, `${k.nm} hat gepfändet (${fmtE(rest, 0)} Kredit + ${fmt(PL.fee * 100, 0)} % Verwertung): ${what}${dot}${over > 0 ? ` Überschuss ${fmtE(over, 0)} zurück auf dein Konto.` : ''}${loss > 0 ? ` Dein Vermögen reichte nicht – ${fmtE(loss, 0)} schreibt die Bank ab.` : ''}`, 'dn', 'risk');
  ENV.note(B, `Pfändung bei ${A.name}: ${what} (Wert ${fmtE(W, 0)}) gehen ins Eigentum von ${k.nm}.${loss > 0 ? ` Abschreibung ${fmtE(loss, 0)}.` : ''}`, loss > 0 ? 'dn' : 'up', 'risk');
  ENV.dirty(A); ENV.dirty(B);
}
// Fälligkeit: freies Guthaben tilgt, Rest nach Nachfrist pfänden
function dueCheck(A, l) {
  const B = bankAcct(l.b), p = r2(Math.min(l.amt, Math.max(0, A.cash)));
  if (p > 0) { A.cash -= p; book(A, 'debt', -p, `Tilgung Privatkredit ${l.bn}`); pay(A, l, p); }
  if (l.amt < 0.01) { ENV.note(A, `Privatkredit bei ${l.bn} fällig und vollständig getilgt.`, 'up', 'info'); if (B) ENV.note(B, `${A.name} hat den Privatkredit vollständig zurückgezahlt.`, 'up', 'info'); return; }
  if (!l.od) { l.od = addTradingDays(M.t, PL.grace); const e = mirror(B, l.id); if (e) e.od = l.od;
    ENV.note(A, `Privatkredit bei ${l.bn} fällig: ${fmtE(l.amt, 0)} offen. Zahle bis zur nächsten Eröffnung, sonst pfändet die Bank Wertpapiere, Luxusgüter, Beteiligungen und Unternehmen.`, 'dn', 'risk');
    if (B) ENV.note(B, `${A.name} ist mit ${fmtE(l.amt, 0)} Privatkredit in Verzug – Pfändung nach einem Handelstag.`, 'dn', 'risk'); ENV.dirty(A); return; }
  if (M.t >= l.od) default_(A, l);
}

/* ---------- Bankeigentum verwerten oder privat übernehmen ---------- */
function ownRemove(k, kind, id, q) {
  const o = own(k);
  if (kind === 'pos') { const p = o.pos[id]; const f = Math.min(1, q / p.qty); p.cost = r2(p.cost * (1 - f)); p.qty -= Math.min(q, p.qty); if (!(p.qty > 1e-9)) delete o.pos[id]; }
  else if (kind === 'lux') { o.lux[id] -= q; if (!(o.lux[id] > 0)) delete o.lux[id]; }
  else if (kind === 'pe') o.pe = o.pe.filter(c => c.id !== id);
  else if (kind === 'vh') o.vh = o.vh.filter(e => String(e.o) !== id);
}
const bkEntry = (B, fo) => { const F = acct(fo), v = F && F.venture; const h = v && v.capt && (v.capt.pl || []).find(x => x.uid === BK + B.uid); return { F, v, h }; };
export function plOwnSell(A, b) {
  const k = A.bk; if (!k || k.dead) return 'Keine Bank.'; const kind = String(b.k), id = String(b.id); reval(k);
  const it = ownItems(k).find(x => x.k === kind && x.id === id); if (!it) return 'Dieser Posten gehört der Bank nicht (mehr).';
  const q = kind === 'lux' ? 1 : it.q, v = kind === 'lux' ? it.v / it.q : it.v, cash = r2(v * (1 - (PL.cut[kind] || 0)));
  if (kind === 'vh') { const { F, v: vv, h } = bkEntry(A, id); if (vv && h) { vv.capt.founder += h.pct; vv.capt.pl = vv.capt.pl.filter(x => x !== h); ENV.dirty(F); } }
  ownRemove(k, kind, id, q); k.ownV = r2(Math.max(0, (k.ownV || 0) - v)); k.cet1 += cash - v; rebal(k);
  ENV.note(A, `${k.nm} verwertet ${kind === 'lux' ? '1 × ' : ''}${it.nm}: Erlös ${fmtE(cash, 0)} (Abschlag ${fmt((PL.cut[kind] || 0) * 100, 0)} %).`, 'up', 'info');
  ENV.dirty(A); return null;
}
export function plOwnTake(A, b) {
  const k = A.bk; if (!k || k.dead) return 'Keine Bank.'; const kind = String(b.k), id = String(b.id); reval(k);
  const it = ownItems(k).find(x => x.k === kind && x.id === id); if (!it) return 'Dieser Posten gehört der Bank nicht (mehr).';
  const q = kind === 'lux' ? 1 : it.q, v = r2(kind === 'lux' ? it.v / it.q : it.v);
  if (v > A.cash + 1e-6) return `Du brauchst ${fmtE(v, 0)} Guthaben (verfügbar ${fmtE(Math.max(0, A.cash), 0)}).`;
  const o = own(k);
  if (kind === 'pos') { const p = A.pos[id] || (A.pos[id] = { qty: 0, cost: 0, t0: M.t }); p.qty += q; p.cost = r2((p.cost || 0) + v); }
  else if (kind === 'lux') A.lux[id] = (A.lux[id] || 0) + 1;
  else if (kind === 'pe') { const co = o.pe.find(c => c.id === id); (A.pe = A.pe || []).push(co); }
  else if (kind === 'vh') { const { F, v: vv, h } = bkEntry(A, id); if (!vv || !h) return 'Das Startup gibt es nicht mehr.';
    let hp = vv.capt.pl.find(x => String(x.uid) === String(A.uid)); if (!hp) vv.capt.pl.push(hp = { uid: A.uid, pct: 0, t: M.t }); hp.pct += h.pct; vv.capt.pl = vv.capt.pl.filter(x => x !== h);
    A.vh = A.vh || []; let e = A.vh.find(x => String(x.o) === String(F.uid)); if (!e) A.vh.push(e = { o: F.uid, cost: 0, t: M.t }); e.cost = r2((e.cost || 0) + v); if (ENV.vxSync) ENV.vxSync(F, vv); ENV.dirty(F); }
  ownRemove(k, kind, id, q); A.cash -= v; book(A, 'bank', -v, `Übernahme aus ${k.nm}: ${it.nm}`);
  k.ownV = r2(Math.max(0, (k.ownV || 0) - v)); rebal(k); // Aktiv gegen Zentralbankgeld getauscht, Kernkapital bleibt
  ENV.note(A, `${it.nm} aus dem Bankeigentum privat übernommen für ${fmtE(v, 0)}.`, 'up', 'info'); ENV.dirty(A); return null;
}

/* ---------- Startup-Lebenszyklus für Bank-Beteiligungen (aus vx.js) ---------- */
ENV.plVx = (h, F, v, kind, x) => {
  const B = bkOwner(h.uid); if (!B) return; const k = B.bk, o = own(k), e = o.vh.find(y => String(y.o) === String(F.uid));
  if (kind === 'dist') { k.cet1 += x.amt; rebal(k); ENV.note(B, `${v.name} schüttet aus: ${k.nm} erhält ${fmtE(x.amt, 0)} für die gepfändeten ${fmt(h.pct * 100, 2)} %.`, 'up', 'info'); reval(k); ENV.dirty(B); return; }
  if (kind === 'sync') { if (!e) o.vh.push({ o: F.uid, co: x.co, pct: x.pct, val: x.val, liq: x.liq }); else Object.assign(e, { co: x.co, pct: x.pct, val: x.val, liq: x.liq }); return; }
  o.vh = o.vh.filter(y => y !== e);
  if (kind === 'ipo') { const p = o.pos[x.id] || (o.pos[x.id] = { qty: 0, cost: 0 }); p.qty += h.pct * x.N; ENV.note(B, `${v.name} geht an die Börse: die gepfändeten ${fmt(h.pct * 100, 2)} % von ${k.nm} werden zu Aktien ${x.id}.`, 'tier', 'info'); }
  else if (kind === 'exit') { const amt = r2(x.price * h.pct), old = e ? vhVal(e) : 0; k.ownV = r2(Math.max(0, (k.ownV || 0) - old)); k.cet1 += amt - old; rebal(k); ENV.note(B, `Exit bei ${v.name}: ${k.nm} erhält ${fmtE(amt, 0)} für die gepfändeten ${fmt(h.pct * 100, 2)} %.`, 'tier', 'info'); }
  else ENV.note(B, `${v.name} ist insolvent – die gepfändete Beteiligung von ${k.nm} ist wertlos.`, 'dn', 'risk');
  reval(k); ENV.dirty(B);
};
ENV.plIsBk = isBkUid;

/* ---------- Tagesablauf ---------- */
hook('open', days => {
  const by = new Map(); for (const A of ENV.accounts()) by.set(String(A.uid), A);
  const L = D(), n = L.list.length;
  L.list = L.list.filter(x => { const F = by.get(String(x.a)), B = by.get(String(x.b)), ok = F && B && B.bk && !B.bk.dead && x.exp > M.t;
    if (!ok && F && x.exp <= M.t) ENV.note(F, `Deine Kreditanfrage bei ${x.bn} ist abgelaufen.`, '', 'info'); if (ok) x.pf = plProfile(F); return ok; });
  if (L.list.length !== n || L.list.length) bump();
  // Zinsen und Fälligkeit
  for (const A of by.values()) { if (!(A.bl || []).length) continue;
    for (const l of [...A.bl]) { const B = bankAcct(l.b), e = mirror(B, l.id);
      if (l.adm || !B || !e) { if (!l.adm) toAdmin(A, l); admDay(A, l, days); continue; }
      const k = B.bk, int = r2(l.amt * l.r * days / 365);
      if (int > 0) { A.cash -= int; book(A, 'debt', -int, `Zinsen Privatkredit ${l.bn}`); k.cet1 += int; if (k.wk && !l.own) k.wk.p += int; /* Organkredit-Zinsen: Umbuchung vom Inhaber, kein Bankgewinn (Eigenkapitalrendite, Bank-Liga) */ e.ii = r2((e.ii || 0) + int); k.pii = r2((k.pii || 0) + int); rebal(k); ENV.dirty(B); }
      if (M.t >= l.due) dueCheck(A, l); ENV.dirty(A); } }
  // Kreditbücher: Kreditnehmer weg → abschreiben; Bank-Beteiligungen ohne Bank zurück an den Gründer; Bankeigentum neu bewerten
  for (const B of by.values()) { const k = B.bk; if (!k || k.dead) continue;
    for (const e of [...(k.pln || [])]) { const F = by.get(String(e.a)); if (F && (F.bl || []).some(l => l.id === e.id)) continue;
      k.pln = k.pln.filter(x => x !== e); k.pl = r2(Math.max(0, (k.pl || 0) - e.amt)); k.cet1 -= e.amt; rebal(k); ENV.note(B, `Privatkredit an ${e.an} ausgebucht: ${fmtE(e.amt, 0)} Verlust.`, 'dn', 'risk'); ENV.dirty(B); }
    if (k.own) { reval(k); ENV.dirty(B); } }
  for (const F of by.values()) { const v = F.venture; if (!v || !v.capt || !(v.capt.pl || []).length) continue; const k0 = v.capt.pl.length;
    v.capt.pl = v.capt.pl.filter(h => { if (!isBkUid(h.uid)) return true; if (bkOwner(h.uid)) return true; v.capt.founder += h.pct; return false; }); if (v.capt.pl.length !== k0) ENV.dirty(F); }
});
hook('close', () => { for (const B of ENV.accounts()) if (B.bk && !B.bk.dead && B.bk.own) { reval(B.bk); ENV.dirty(B); } });
