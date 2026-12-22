// NOVEX Börse – Auktionshaus: Spieler versteigern Sammlerstücke, Aktienpakete („Firmenpakete“) und eigene Unternehmen an Mitspieler.
// Ablauf: Einlieferung (Ware wandert ins Treuhandlager) → Gebote mit Mindestschritt und Verlängerung kurz vor Ende → Zuschlag nach Frist.
// Gebühren sind eine Geldsenke (Reserve der Zentralbank): Einlieferung 0,5 % vom Mindestgebot, Verkäuferprovision 4 %, Käuferaufgeld 2 %.
// Das Gebot samt Aufgeld wird beim Bieten reserviert und beim Überbieten zurückgegeben. Alle Geldflüsse sind neutral (wie im Casino): Sie zählen weder
// in der Wochenliga noch in der Rendite. Die starre 80-%-Rücknahme der Bank (LUX_BUYBACK) bleibt bestehen – Auktionen sind eine Ergänzung.
// Startup-Anteile laufen weiter über die Startup-Börse (vx.js): Cap Table und Bewertungsband lassen sich nicht sauber versteigern.
// State: M.auc = { seq, v, next, list: [Auktion], done: [Ergebnisse] } – klein, wird mit dem Markt gespeichert und per Takt verteilt.
import { M, hook, ENV, book, availCash, totals, extFlow, coValue, reservedUnits, r2, fmt, fmtE, fmtQty, DAY, MIN, logHist } from './engine.js';
import { LUX, LUX_BUYBACK } from './data.js';
import { cleanAuto } from './auto.js';

export const AUC = { list: 0.005, sell: 0.04, buy: 0.02, inc: 0.02, snipe: 5 * MIN, maxExt: 6, per: 3, max: 40, durs: [6, 24, 72, 168], done: 12 };
hook('init', () => { if (!M.auc) M.auc = { seq: 1, v: 0, next: 0, list: [], done: [] }; });
// Preisband gegen verdeckte Vermögensübertragungen (Überweisungslimit): Gebote bleiben in der Nähe des Richtwerts
export const AUC_BAND = { lo: 0.8, pos: 1.2, hi: 2 };
export const aucBand = o => { const v = aucRef(o); return { lo: r2(v * AUC_BAND.lo), hi: r2(v * (o.k === 'pos' ? AUC_BAND.pos : AUC_BAND.hi)) }; };
const haltErr = (A, k) => M.halt ? 'Der Handel ist ausgesetzt.' : k === 'pos' && A.halt > M.t ? `Handelsstopp der Finanzaufsicht (${A.haltWhy || 'Insider-Verdacht'}): Aktienpakete sind gesperrt.` : null;
const D = () => M.auc;
const acct = uid => { for (const A of ENV.accounts()) if (A.uid === uid) return A; return null; };
const isSpieler = A => A.kind !== 'hold';
const bump = () => { const a = D(); a.v++; a.next = a.list.reduce((m, o) => Math.min(m, o.exp), Infinity); if (!isFinite(a.next)) a.next = 0; };
// Neutraler Geldfluss (wie Casino): zählt nicht als Rendite
const neutral = (A, X, txt) => { A.cash += X; book(A, 'auc', X, txt); if (A.week) A.week.flow += X; extFlow(A, X); };
// Wert der Ware für die Vermögensrechnung: Änderung des Gesamtvermögens als neutraler Fluss buchen
function shift(A, fn) { const t0 = totals(A).total; fn(); const dv = totals(A).total - t0; if (A.week) A.week.flow += dv; extFlow(A, dv); }
export const aucMin = o => Math.max(o.p0, o.hb ? Math.ceil(o.hb * (1 + AUC.inc)) : 0);
export const aucCost = bid => r2(bid * (1 + AUC.buy)); // Gebot plus Käuferaufgeld
// Richtwert der Ware für die Anzeige
export function aucRef(o) {
  if (o.k === 'lux') { const it = LUX.find(x => x.id === o.it); return it ? it.price * o.q : 0; }
  if (o.k === 'pos') { const x = M.inst[o.it]; return x ? x.price * o.q : 0; }
  return o.co ? coValue(o.co) : 0;
}

/* ---------- Einliefern ---------- */
export function aucList(A, b) {
  if (!isSpieler(A)) return 'Nur Spieler können versteigern.';
  const a = D(), k = String(b.k), it = String(b.it || ''), p0 = r2(Number(b.p0)), h = Number(b.h);
  if (!['lux', 'pos', 'pe'].includes(k)) return 'Unbekannte Warenart.';
  if (!(p0 >= 100) || !isFinite(p0)) return 'Mindestgebot: mindestens 100 €.'; if (!AUC.durs.includes(h)) return 'Laufzeit: 6, 24, 72 oder 168 Stunden.';
  const he = haltErr(A, k); if (he) return he;
  if (a.list.filter(o => o.s === A.uid).length >= AUC.per) return `Höchstens ${AUC.per} laufende Auktionen je Spieler.`; if (a.list.length >= AUC.max) return 'Das Auktionshaus ist voll – warte, bis Auktionen enden.';
  const fee = r2(p0 * AUC.list); if (fee > availCash(A, null, true) + 1e-6) return `Einlieferungsgebühr ${fmtE(fee)} (0,5 % vom Mindestgebot) – nicht genug freies Guthaben.`;
  const o = { id: 'A' + a.seq++, k, it, q: 1, s: A.uid, sn: A.name, nm: '', p0, hb: 0, hu: null, hn: '', n: 0, t: M.t, exp: M.t + h * 3600000, ext: 0 };
  const bandErr = () => { const B = aucBand(o); return p0 < B.lo - 0.01 || p0 > B.hi + 0.01 ? `Das Mindestgebot muss zwischen ${fmtE(B.lo, 0)} und ${fmtE(B.hi, 0)} liegen (Richtwert ${fmtE(aucRef(o), 0)}).` : null; };
  if (k === 'lux') {
    const d = LUX.find(x => x.id === it); if (!d) return 'Unbekanntes Sammlerstück.'; if (!(A.lux[it] > 0)) return 'Das Stück besitzt du nicht.'; o.nm = d.name; const be = bandErr(); if (be) return be;
    shift(A, () => { A.lux[it]--; if (!A.lux[it]) delete A.lux[it]; });
  } else if (k === 'pos') {
    const x = M.inst[it], p = A.pos[it], q = Number(b.q); if (!x || x.cls !== 'stock' || x.delisted || !p) return 'Dieses Aktienpaket besitzt du nicht.';
    if (!(q > 0) || q > p.qty - reservedUnits(A, it) + 1e-9) return `Frei verfügbar sind ${fmtQty(x, Math.max(0, p.qty - reservedUnits(A, it)))}.`; if (p.lock > M.t) return 'Die Aktien sind noch gesperrt (Lock-up).';
    const lk = ENV.bidLock ? ENV.bidLock(A, it) : null; if (lk) return lk;
    o.q = +q.toFixed(4); { const be = bandErr(); if (be) return be; } o.nm = `${fmt(o.q, o.q % 1 ? 2 : 0)} × ${x.name}`; o.cost = r2(p.cost * o.q / p.qty);
    shift(A, () => { p.qty = +(p.qty - o.q).toFixed(6); p.cost -= o.cost; if (p.qty <= 1e-9) delete A.pos[it]; }); cleanAuto(A);
  } else {
    const co = (A.pe || []).find(c => c.id === it); if (!co) return 'Dieses Unternehmen gehört dir nicht.'; o.nm = co.name; o.co = co; const be = bandErr(); if (be) return be;
    shift(A, () => { A.pe.splice(A.pe.indexOf(co), 1); });
  }
  neutral(A, -fee, `Auktionshaus: Einlieferung ${o.nm}`); ENV.collect(fee);
  a.list.push(o); bump(); ENV.note(A, `${o.nm} im Auktionshaus eingeliefert: Mindestgebot ${fmtE(p0, 0)}, Laufzeit ${h} Std.`, 'up'); ENV.dirty(A); return null;
}
/* ---------- Bieten ---------- */
export function aucBid(A, b) {
  if (!isSpieler(A)) return 'Nur Spieler können bieten.'; const a = D(), o = a.list.find(x => x.id === String(b.id)); if (!o) return 'Diese Auktion ist beendet.';
  if (o.s === A.uid) return 'Auf eigene Auktionen kannst du nicht bieten.'; if (M.t >= o.exp) return 'Die Auktion ist abgelaufen.';
  const bid = r2(Number(b.amt)), min = aucMin(o); if (!isFinite(bid) || bid < min - 1e-6) return `Mindestgebot: ${fmtE(min, 0)}.`;
  const he = haltErr(A, o.k); if (he) return he; const mx = Math.max(aucBand(o).hi, o.hb ? 0 : o.p0); if (bid > mx + 0.01) return o.hb && min > mx ? 'Das höchste zulässige Gebot liegt schon vor.' : `Höchstgebot: ${fmtE(mx, 0)} (Richtwert ${fmtE(aucRef(o), 0)}).`;
  if (o.k === 'pos' && ENV.resLock) { const l = ENV.resLock(A, o.it); if (l) return l; }
  const cost = aucCost(bid), had = o.hu === A.uid ? o.esc : 0; if (cost - had > availCash(A, null, true) + 1e-6) return `Gebot ${fmtE(bid, 0)} plus 2 % Aufgeld = ${fmtE(cost, 0)}: nicht genug freies Guthaben.`;
  if (o.k === 'pos') { const x = M.inst[o.it]; if (!x || x.delisted) return 'Die Aktie ist nicht mehr an der Börse.'; }
  if (o.hu && o.hu !== A.uid) { const P = acct(o.hu); if (P) { neutral(P, o.esc, `Auktionshaus: Gebot zurück (${o.nm})`); ENV.note(P, `Du wurdest bei „${o.nm}“ überboten (${fmtE(bid, 0)}). Dein Gebot ist zurückgebucht.`, 'dn'); ENV.dirty(P); } }
  neutral(A, -(cost - had), `Auktionshaus: Gebot ${o.nm}`);
  o.hb = bid; o.hu = A.uid; o.hn = A.name; o.esc = cost; o.n++;
  if (o.exp - M.t < AUC.snipe && o.ext < AUC.maxExt) { o.exp += AUC.snipe; o.ext++; } // Verlängerung gegen Last-Second-Gebote
  bump(); ENV.dirty(A); return null;
}
export function aucCancel(A, b) {
  const a = D(), o = a.list.find(x => x.id === String(b.id)); if (!o) return 'Diese Auktion ist beendet.'; if (o.s !== A.uid) return 'Nur der Einlieferer kann zurückziehen.';
  if (o.hu) return 'Es liegt schon ein Gebot vor – die Auktion läuft bis zum Ende.';
  returnGoods(A, o); a.list.splice(a.list.indexOf(o), 1); bump(); ENV.note(A, `Auktion „${o.nm}“ zurückgezogen (Gebühr verfällt).`, ''); ENV.dirty(A); return null;
}

/* ---------- Abschluss ---------- */
function returnGoods(A, o) { shift(A, () => give(A, o, 0)); }
// Ware an A übergeben; paid: gezahlter Preis (für den Einstand von Aktienpaketen)
function give(A, o, paid) {
  if (o.k === 'lux') A.lux[o.it] = (A.lux[o.it] || 0) + 1;
  else if (o.k === 'pos') { const p = A.pos[o.it] || (A.pos[o.it] = { qty: 0, cost: 0, t0: M.t }); p.qty = +(p.qty + o.q).toFixed(6); p.cost += paid || o.cost; }
  else (A.pe || (A.pe = [])).push(o.co);
}
function finish(o) {
  const a = D(), S = acct(o.s), W = o.hu ? acct(o.hu) : null; a.list.splice(a.list.indexOf(o), 1);
  if (!o.hu || !W) { // kein Gebot (oder Bieter weg): Ware zurück
    if (S) { returnGoods(S, o); ENV.note(S, `Auktion „${o.nm}“ ohne Gebot beendet – die Ware liegt wieder bei dir.`, ''); ENV.dirty(S); }
    else if (o.hu && !W) { /* Bieter gelöscht: Treuhandgeld verfällt an die Reserve */ ENV.collect(o.esc || 0); }
    a.done.unshift({ id: o.id, nm: o.nm, k: o.k, t: M.t, px: 0 }); a.done.length = Math.min(a.done.length, AUC.done); return;
  }
  const px = o.hb, buyFee = r2(o.esc - px), sellFee = r2(px * AUC.sell), net = r2(px - sellFee), ref = aucRef(o);
  shift(W, () => give(W, o, o.esc)); ENV.collect(buyFee + sellFee);
  if (S) { neutral(S, net, `Auktionshaus: Erlös ${o.nm}`); if (o.k === 'pos') S.realized += net - (o.cost || 0); ENV.note(S, `„${o.nm}“ ersteigert von ${W.name}: ${fmtE(px, 0)} (Provision ${fmtE(sellFee, 0)}) – ${fmtE(net, 0)} gutgeschrieben.`, 'up'); ENV.dirty(S); } else ENV.collect(net);
  logHist(W, { t: M.t, id: o.k === 'pos' ? o.it : '', nm: o.nm, side: 'Ersteigert', q: o.q, px, amt: px, fee: buyFee, pnl: null });
  ENV.note(W, `Zuschlag: „${o.nm}“ gehört dir für ${fmtE(px, 0)} (+ ${fmtE(buyFee, 0)} Aufgeld).`, 'up'); ENV.dirty(W);
  a.done.unshift({ id: o.id, nm: o.nm, k: o.k, t: M.t, px, ref, hn: o.hn, sn: o.sn }); a.done.length = Math.min(a.done.length, AUC.done);
}
function sweep() { const a = D(); if (!a || !a.list.length) return; let ch = false; for (const o of a.list.slice()) if (M.t >= o.exp) { finish(o); ch = true; } if (ch) bump(); }
hook('step', () => { const a = D(); if (a && a.next && M.t >= a.next) sweep(); });
hook('open', sweep); hook('close', sweep);
// Spieler gelöscht oder zurückgesetzt: laufende Auktionen räumen (Treuhandgeld zurück, Ware an die Reserve-Seite verfallen lassen)
ENV.aucPurge = uid => { const a = D(); if (!a) return; for (const o of a.list.slice()) { if (o.s === uid) { if (o.hu) { const P = acct(o.hu); if (P) neutral(P, o.esc, 'Auktionshaus: Gebot zurück'); } a.list.splice(a.list.indexOf(o), 1); } else if (o.hu === uid) { o.hu = null; o.hb = 0; o.esc = 0; } } bump(); };
