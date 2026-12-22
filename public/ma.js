// NOVEX Börse – Beteiligungen & Übernahmen: Stimmrecht ab 25 %, Übernahmeangebot mit Prämie, Finanzierung aus Cash,
// Wertpapierkredit und LBO-Kredit, Rückzug von der Börse, eigene Unternehmen mit Strategien und späterem Börsengang.
import { M, hook, ENV, I, all, addNews, setWhy, recomputeDerived, closeDeriv, isOpen, isHalted, book, logHist, availCash, roundQty, reservedUnits, q2e, fmtE, fmt, fmtQty, pct, r2, clamp, gauss, dayStart, DAY, coEbit, coValue } from './engine.js';
import { holdersOf, npcFloat } from './holders.js';
import { cleanAuto } from './auto.js';
import { peFx, peAfter, peInit } from './peops.js';
import { perkFx, perkPre, perkPost, cartelSell, CARTEL } from './perks.js';
import { addTradingDays, qLabel, scheduleReport } from './events.js';
import { BID_MIN_SHARE, LBO_SPREAD, LBO_MAX_X, LBO_MAX_SHARE, PE_STRATS, PE_TAX, PE_TAX_HOLD } from './data.js';
import { macroRevFactor } from './macro.js';
import { peerMult, removeFromBaskets, sectorRev } from './company.js';

const listed = x => !!x && x.cls === 'stock' && !x.delisted && M.ids.includes(x.id);
export const shareOf = (A, x) => x && A.pos[x.id] ? A.pos[x.id].qty / x.shares : 0;
// Praktisch alle Aktien: weniger als eine Aktie oder höchstens 0,01 % fehlen (Bruchteile lassen sich nicht mehr kaufen)
export const ownsAll = (A, x) => { if (!x || !(x.shares > 0)) return false; const rest = x.shares - (A.pos[x.id] ? A.pos[x.id].qty : 0); return rest < 1 || rest <= x.shares * 1e-4; };
// Kartellgrenze: Anteil am Jahresumsatz eines Sektors, den ein Spieler mit eigenen Firmen, gelistetem Startup und dem Ziel kontrollieren würde
// Konzernweit: Spieler und alle seine Holdings zählen zusammen (ENV.group aus holding.js), sonst ließe sich die Grenze über Holdings umgehen
function sectorParts(A, sector, extra = 0) {
  const grp = ENV.group ? ENV.group(A) : [A]; let own = 0, vr = 0;
  for (const B of grp) { own += (B.pe || []).filter(c => c.sector === sector).reduce((s, c) => s + c.rev, 0); const v = B.venture; if (v && v.status === 'public_listed' && v.sector === sector) vr += v.arr; }
  return { n: own + vr + extra, t: sectorRev(sector) + own + extra };
}
export function sectorControl(A, sector, extra = 0) { const p = sectorParts(A, sector, extra); return p.t > 0 ? p.n / p.t : 0; }
export const SECTOR_CAP = 0.4;
ENV.sectorCtl = sectorControl; // für die Synergiestufen der Branchen-Perks (perks.js)
// Kartellauflage statt hartem Verbot: Bis 55 % Sektoranteil darf übernommen werden, der Teil über 40 % wird nach der Übernahme mit Abschlag verkauft.
// 0 = keine Auflage, Zahl = Anteil des Zielgeschäfts, der verkauft werden muss, null = auch mit Auflage verboten
export function cartelFrac(A, x) {
  const extra = x.fin ? x.fin.rev * 4 : 0, p = sectorParts(A, x.sector, extra), c = p.t > 0 ? p.n / p.t : 0;
  if (c <= SECTOR_CAP) return 0; if (c > CARTEL.max || !(extra > 0)) return null;
  const f = Math.min(1, Math.ceil(100 * (c - SECTOR_CAP) * p.t / (1 - SECTOR_CAP) / extra) / 100); return f <= CARTEL.maxFrac ? f : null;
}
const cartelMsg = (x, f) => f === null ? `Kartellgrenze: Mit ${x.name} würdest du so viel vom Sektorumsatz kontrollieren, dass die Wettbewerbsbehörde es auch mit Auflagen untersagt (über ${fmt(CARTEL.max * 100, 0)} % bzw. mehr als die Hälfte des Ziels müsste verkauft werden).` : '';
// Steuersatz auf den Quartalsgewinn eigener Firmen: in einer Holding niedriger (Organschaft)
export const taxOf = A => A && A.kind === 'hold' ? PE_TAX_HOLD : PE_TAX;
// Zinsdeckung (EBIT / Zinsen) einer übernommenen Firma – unter 1× sind Ausschüttungen gesperrt
export const coverage = co => { const i = co.debt * (co.rate || 0); return i > 0 ? coEbit(co) / i : Infinity; };

ENV.bidReq = x => bidReq(x); // für Insider-Einblicke (events.js)
hook('init', () => { if (!M.ma) M.ma = { bids: [] }; if (!M.ma.pk) M.ma.pk = []; if (!M.ma.minP) M.ma.minP = {}; if (!M.ma.ctrl) M.ma.ctrl = {}; if (!M.ma.pseq) M.ma.pseq = 1; if (!M.sec) M.sec = {}; if (!M.sec.bid) M.sec.bid = {}; if (!M.sec.req) M.sec.req = {}; if (M.idsV === undefined) M.idsV = 0; });

/* ---------- Kennzahlen eines Ziels ---------- */
// Operativer Jahresgewinn (EBIT) und Umsatz aus den letzten vier Quartalen
export function targetFigures(x) {
  const h = x.fin ? x.fin.hist.slice(-4) : [], rev = h.length === 4 ? h.reduce((s, k) => s + k.rev, 0) : (x.fin ? x.fin.rev * 4 : x.shares * x.price / 2);
  const epsA = h.length === 4 ? h.reduce((s, k) => s + k.eps, 0) : x.eps, ebit = Math.max(0, epsA * x.shares * 1.3);
  return { rev, ebit, margin: rev > 0 ? ebit / rev : 0, mcap: x.shares * x.price };
}
export function lboMax(x, P) { const f = targetFigures(x); return Math.max(0, Math.min(LBO_MAX_X * f.ebit, LBO_MAX_SHARE * P * x.shares)); }
// Grobe Einschätzung, ohne Geheimwissen: Wie gut stehen die Chancen bei dieser Prämie?
export function bidOutlook(prem) { return prem < 0.15 ? { k: 'low', t: 'gering' } : prem < 0.22 ? { k: 'mid', t: 'unsicher' } : prem < 0.32 ? { k: 'good', t: 'gut' } : { k: 'high', t: 'sehr gut' }; }
export function quoteBid(A, x, prem, lbo) {
  const own = A.pos[x.id] ? A.pos[x.id].qty : 0, rem = x.shares - own, P = x.price * (1 + prem), cost = rem * P, fee = 0.01 * cost;
  const lmax = lboMax(x, P), l = clamp(lbo || 0, 0, Math.min(lmax, cost)), need = cost + fee - l, cash = Math.max(0, A.cash), avail = availCash(A);
  // Mitspieler-Anteile: Sie entscheiden selbst, ob sie andienen. Ohne sie zählt nur der freie Streubesitz.
  const hs = holdersOf(x, A), oth = hs.reduce((s, h) => s + h.q, 0), float = Math.max(0, x.shares - own - oth), mp = minPrice(x);
  const needT = Math.max(0, 0.501 * x.shares - own - float); // so viele Mitspieler-Aktien braucht es selbst dann, wenn der ganze Streubesitz annimmt
  const cartel = cartelFrac(A, x);
  return { cartel, own, rem, P, cost, fee, lmax, lbo: l, need, fromCash: Math.min(cash, need), fromCredit: Math.max(0, need - cash), avail, ok: need <= avail + 1e-6, share: own / x.shares, total: P * x.shares, hs, oth, float, needT, minP: mp.P, minWhy: mp.why };
}
// Mindestpreis eines Übernahmeangebots (nach dem Vorbild des WpÜG): mindestens der 3-Monats-Durchschnittskurs
// und der höchste Preis, den der Bieter oder ein anderer Käufer in den letzten 6 Monaten für ein Aktienpaket gezahlt hat
export const MINP_DAYS = 182;
export function minPrice(x) {
  const c = (x.cD || []).slice(-63).map(k => k[4]).filter(v => v > 0), avg = c.length ? c.reduce((s, v) => s + v, 0) / c.length : 0;
  const pk = M.ma && M.ma.minP && M.ma.minP[x.id] && M.t - M.ma.minP[x.id].t < MINP_DAYS * DAY ? M.ma.minP[x.id].px : 0;
  return pk > avg ? { P: pk, why: `höchster Paketpreis der letzten 6 Monate (${fmt(pk, 2)} €)` } : { P: avg, why: `3-Monats-Durchschnittskurs (${fmt(avg, 2)} €)` };
}

/* ---------- Übernahmeangebot ---------- */
// Solange das eigene Angebot läuft, verkauft der ganze Konzern (Spieler und Holdings) keine Aktien des Ziels: Sonst ließe sich der selbst ausgelöste Kurssprung risikolos mitnehmen.
const bidGroup = A => { const g = ENV.group ? ENV.group(A) : [A]; return g.includes(A) ? g : [A, ...g]; };
ENV.bidLock = (A, id) => {
  if (!M.ma || !M.ma.bids || !M.ma.bids.length) return null; const b = M.ma.bids.find(k => k.id === id); if (!b) return null;
  return bidGroup(A).some(B => String(B.uid) === String(b.uid)) ? `Dein Übernahmeangebot für ${(M.inst[id] || {}).name || id} läuft: Bis zum Ergebnis zur nächsten Börseneröffnung kannst du keine Aktien verkaufen und keine Hebelprodukte oder Leerverkäufe eröffnen.` : null;
};
// Geheime Mindestprämie, ab der die Mehrheit der Aktionäre verkauft (wachstumsstarke Firmen verlangen mehr)
export function bidReq(x) {
  if (!M.sec.req) M.sec.req = {};
  if (M.sec.req[x.id] === undefined) M.sec.req[x.id] = clamp(0.15 + Math.random() * 0.17 + 0.1 * Math.max(0, (x.fin ? x.fin.g : 0) - 0.1) - (x.cD.length > 200 && x.price < 0.7 * Math.max(...x.cD.slice(-365).map(k => k[2])) ? 0.05 : 0), 0.08, 0.45);
  return M.sec.req[x.id];
}
export function placeBid(A, b) {
  const x = I(String(b.id)), prem = Number(b.prem), lbo = Number(b.lbo) || 0;
  if (!listed(x)) return 'Dieses Unternehmen ist nicht (mehr) an der Börse.';
  if (!M.isOpen) return 'Übernahmeangebote gibst du zu Börsenzeiten ab.';
  if (x.hold !== undefined && x.hold !== null) return 'Börsennotierte Holdings lassen sich nicht übernehmen – wer die meisten Aktien hält, führt die Holding.';
  if (M.ma.bids.some(k => k.id === x.id)) return 'Für dieses Unternehmen läuft bereits ein Angebot.';
  if (M.ma.bids.some(k => k.uid === A.uid)) return 'Du hast schon ein laufendes Übernahmeangebot.';
  if (!(prem >= 0.05 && prem <= 0.8)) return 'Prämie: 5 bis 80 % auf den aktuellen Kurs.';
  if (A.bidCool && A.bidCool[x.id] > M.t) return 'Nach einem gescheiterten Angebot musst du vier Wochen warten.';
  if (shareOf(A, x) < BID_MIN_SHARE) return `Ein Übernahmeangebot setzt mindestens ${fmt(BID_MIN_SHARE * 100, 0)} % Beteiligung voraus.`;
  const grp = bidGroup(A);
  if (grp.some(B => (B.derivs || []).some(p => p.und === x.id) || (B.shorts && B.shorts[x.id] && B.shorts[x.id].q > 0))) return `Interessenkonflikt: Schließe zuerst alle Hebelprodukte und Leerverkäufe auf ${x.name} – auch in deinen Holdings.`;
  const cf = cartelFrac(A, x); if (cf === null) return cartelMsg(x, cf);
  const q = quoteBid(A, x, prem, lbo);
  if (lbo > q.lmax + 1) return `Der LBO-Kredit ist auf ${fmtE(q.lmax, 0)} begrenzt (4,5 × EBIT, höchstens 60 % des Kaufpreises).`;
  if (!q.ok) return `Finanzierung reicht nicht: Du brauchst ${fmtE(q.need, 0)}, verfügbar sind ${fmtE(Math.max(0, q.avail), 0)} (inkl. Wertpapierkredit).`;
  if (q.P < q.minP - 0.005) return `Mindestpreis nicht erreicht: Das Angebot muss mindestens ${fmt(q.minP, 2)} € je Aktie bieten – ${q.minWhy}. Erhöhe die Prämie.`;
  const pre = x.price;
  if (ENV.defense) ENV.defense.onBid(A, x, q.P, prem); // Phase 5: Übernahme-Abwehr (defense.js)
  const req = bidReq(x); delete M.sec.req[x.id];
  M.sec.bid[x.id] = { req };
  const until = dayStart(addTradingDays(M.t, 1)) + 8 * 60 * 60000;
  // Optional: Eine Spielerbank finanziert den LBO-Teil (acqfin.js); sonst kommt er wie bisher anonym vom Kreditmarkt
  const lend = q.lbo > 0 && ENV.acqPick ? ENV.acqPick(A, x, q.lbo, b.lender) : null;
  M.ma.bids.push({ uid: A.uid, name: A.name, id: x.id, prem, P: q.P, lbo: q.lbo, pre, t: M.t, until, tn: {}, lend: lend ? lend.uid : undefined });
  const bid = M.ma.bids[M.ma.bids.length - 1];
  // Arbitrage: Der Kurs springt in Richtung Angebotspreis, mit Abschlag für das Risiko des Scheiterns
  const pAcc = 1 / (1 + Math.exp(-(prem - req) / 0.05)), target = q.P * (0.9 + 0.07 * pAcc), j = Math.log(target / x.price); bid.j = j;
  x.f *= Math.exp(j); x.tr = 0; x.price = x.f; setWhy(x, `${pct(j, 1)} nach Übernahmeangebot von ${A.name}`, j); recomputeDerived();
  addNews(`${A.name} bietet ${fmt(q.P, 2)} € je Aktie für ${x.name}`, 1, [x.id], { cat: 'ma', eff: j, sub: `Übernahmeangebot mit ${fmt(prem * 100, 0)} % Prämie, Gesamtwert ${fmtE(q.total, 0)}${q.lbo ? `, davon ${fmtE(q.lbo, 0)} über einen LBO-Kredit${lend ? ` der ${lend.nm}` : ''}` : ''}. Die Annahmefrist endet zur nächsten Börseneröffnung. Gelingt die Übernahme (über 50 %), erhält der Streubesitz ${fmt(q.P, 2)} € je Aktie.${q.oth >= 1 ? ` Mitspieler mit zusammen ${fmt(q.oth / x.shares * 100, 1)} % entscheiden selbst, ob sie andienen – wer nicht andient, bleibt Aktionär und ${x.name} bleibt dann an der Börse.` : ` Danach wird ${x.name} von der Börse genommen.`}` });
  for (const h of q.hs) if (h.B && !h.bank) { ENV.note(h.B, `Übernahmeangebot für ${x.name}: ${A.name} bietet ${fmt(q.P, 2)} € je Aktie (+${fmt(prem * 100, 0)} %). ${h.B.kind === 'hold' ? h.B.name + ' hält' : 'Du hältst'} ${fmt(h.q / x.shares * 100, 2)} %. Unter „Unternehmen → Angebote & Pakete“ entscheidest du bis zur nächsten Börseneröffnung, ob du andienst – ohne Antwort behältst du deine Aktien.`, 'up', 'info'); ENV.dirty(h.B); }
  ENV.note(A, `Übernahmeangebot für ${x.name} abgegeben: ${fmt(q.P, 2)} € je Aktie. Ergebnis zur nächsten Börseneröffnung.${cf > 0 ? ` Kartellauflage: ${fmt(cf * 100, 0)} % von ${x.name} musst du nach der Übernahme verkaufen.` : ''}${lend ? ` Den LBO-Teil finanziert ${lend.nm} (${fmt(lend.spread * 100, 2)} % über Leitzins), wenn das Unternehmen vollständig übernommen wird.` : ''}${q.oth >= 1 ? ` Mitspieler halten ${fmt(q.oth / x.shares * 100, 1)} % – sie müssen selbst andienen.` : ''}`, 'up'); ENV.dirty(A);
  return null;
}
hook('open', () => {
  if (!M.ma || !M.ma.bids.length) return;
  const accts = [...ENV.accounts()];
  for (const b of [...M.ma.bids]) {
    if (M.t < b.until) continue;
    M.ma.bids.splice(M.ma.bids.indexOf(b), 1);
    const x = I(b.id), A = accts.find(a => a.uid === b.uid), sec = M.sec.bid[b.id] || { req: 0.25 }; delete M.sec.bid[b.id];
    if (!listed(x)) continue;
    if (!A) { revert(x, b); continue; }
    const dg = ENV.defense ? ENV.defense.settle(b, x) : null; // Phase 5: Giftpille, Weißer Ritter, Gegenbieter (defense.js)
    if (dg && dg.block) { fail(A, x, b, dg.block); continue; }
    const accept = clamp(1 / (1 + Math.exp(-(b.prem - sec.req - (dg ? dg.add : 0)) / 0.035)) + 0.05 * gauss(), 0, 1);
    // Mitspieler dienen nur an, was sie ausdrücklich angedient haben (höchstens ihr Bestand ohne Sperrfrist); Spielerbanken verwerten Pfandaktien zum Angebotspreis
    const own = A.pos[x.id] ? A.pos[x.id].qty : 0, hs = holdersOf(x, A), tend = [];
    for (const h of hs) {
      if (h.bank) { tend.push({ h, q: h.q }); continue; }
      const p = h.B.pos[x.id], want = (b.tn || {})[String(h.uid)] || 0, q = p && !(p.lock > M.t) ? Math.min(want, p.qty - reservedUnits(h.B, x.id)) : 0;
      if (q > 1e-9) tend.push({ h, q });
    }
    const tq = tend.reduce((s, t) => s + t.q, 0), oth = hs.reduce((s, h) => s + h.q, 0), float = Math.max(0, x.shares - own - oth);
    const reach = (own + tq + accept * float) / x.shares, cost = (float + tq) * b.P, lbo = Math.min(b.lbo, LBO_MAX_SHARE * cost), fee = 0.01 * cost, need = cost + fee - lbo;
    if (reach >= 0.501 && own / x.shares >= BID_MIN_SHARE * 0.5 && need <= availCash(A) + 1e-6) settleBid(A, x, Object.assign({}, b, { lbo }), accts, accept, tend, float, oth - tq);
    else fail(A, x, b, reach < 0.501 ? `Nur ${fmt(reach * 100, 1)} % der Aktien wurden angedient – nötig sind 50,1 %.${oth >= 1 ? ` Mitspieler hielten ${fmt(oth / x.shares * 100, 1)} %, davon angedient: ${fmt(tq / x.shares * 100, 1)} %.` : ''}` : 'Die Finanzierung reichte zum Stichtag nicht mehr aus.', reach >= 0.501);
  }
});
// Angediente Mitspieler-Aktien gehen zum Angebotspreis an den Bieter
function takeTendered(A, x, P, tend) {
  let q0 = 0, c0 = 0;
  for (const { h, q } of tend) {
    const amt = r2(q * P), B = h.B;
    if (h.bank) { if (ENV.bkTender) ENV.bkTender(B, x.id, q, P); ENV.note(B, `${B.bk.nm}: Die gepfändeten ${fmtQty(x, q)} ${x.name} wurden im Übernahmeangebot zu ${fmt(P, 2)} € verwertet (${fmtE(amt, 0)}).`, 'up', 'info'); }
    else {
      const p = B.pos[x.id], c = p.cost * q / p.qty, pnl = amt - c;
      B.cash += amt; B.realized += pnl; p.qty = +(p.qty - q).toFixed(6); p.cost -= c; p.rz = r2((p.rz || 0) + pnl); if (p.qty <= 1e-9) delete B.pos[x.id];
      book(B, 'pnl', pnl, `Andienung ${x.name}`); logHist(B, { t: M.t, id: x.id, nm: x.name, side: 'Angedient', q, px: P, amt, fee: 0, pnl }); cleanAuto(B);
      ENV.note(B, `Übernahme ${x.name}: Deine angedienten ${fmtQty(x, q)} wurden zu ${fmt(P, 2)} € übernommen (${fmtE(amt, 0)}).`, pnl >= 0 ? 'up' : 'dn');
    }
    ENV.dirty(B); q0 += q; c0 += amt;
  }
  if (q0 > 0) { const p = A.pos[x.id] || (A.pos[x.id] = { qty: 0, cost: 0, t0: M.t }); p.qty = +(p.qty + q0).toFixed(6); p.cost += c0; A.cash -= c0; }
  return c0;
}
// Was der Kauf ins Minus zieht, wird ein Akquisitionskredit (Leitzins + LBO_SPREAD): Das Konto ist nicht überzogen, es droht kein sofortiger Margin Call.
// Nur bei vollständiger Übernahme: Bleibt die Aktie notiert, dient sie weiter als Sicherheit für den Wertpapierkredit
function acqDebt(A, x, spent) {
  const amt = r2(Math.min(-A.cash, spent)); if (!(amt >= 1)) return 0;
  A.loans.push({ id: A.seq++, amt, spread: LBO_SPREAD, rating: 'Akquisition', t0: M.t, col: 1 }); A.cash += amt; book(A, 'loan', amt, `Akquisitionskredit ${x.name}`);
  ENV.note(A, `${fmtE(amt, 0)} des Kaufpreises für ${x.name} laufen als Akquisitionskredit (Leitzins + ${fmt(LBO_SPREAD * 100, 1)} %). Tilgen kannst du jederzeit unter Konto → Kredit.`, '', 'money'); return amt;
}
// Erfolgreiches Angebot: Streubesitz abfinden, angediente Aktien übernehmen. Ohne verbliebene Mitspieler → Delisting, sonst bleibt die Aktie notiert.
function settleBid(A, x, b, accts, accept, tend, float, holdout) {
  const P = b.P; x.f = P; x.tr = 0; x.price = P;
  const paid = takeTendered(A, x, P, tend);
  for (const B of accts) if (B !== A && (b.tn || {})[String(B.uid)] !== undefined) ENV.dirty(B);
  if (holdout < 1) {
    // Den Teil des LBO, der auf die angedienten Aktien entfällt, trägt ebenfalls das Unternehmen; die Beraterkosten darauf zahlt der Bieter
    const fee = r2(0.01 * paid); if (fee > 0) { A.cash -= fee; ENV.fee(fee); book(A, 'fee', -fee, `Übernahmeberatung ${x.name}`); A.pos[x.id].cost += fee; }
    complete(A, x, Object.assign(b, { paid: paid + fee }), accts, accept, false, tend.length ? (tend.reduce((s, t) => s + t.q, 0) / x.shares) : 0); return;
  }
  // Mitspieler halten weiter Aktien: Der Bieter kauft den Streubesitz und beherrscht das Unternehmen, die Aktie bleibt an der Börse
  const cost = r2(float * P), fee = r2(0.01 * (cost + paid));
  if (float > 0) { const p = A.pos[x.id] || (A.pos[x.id] = { qty: 0, cost: 0, t0: M.t }); p.qty = +(p.qty + float).toFixed(6); p.cost += cost + fee; A.cash -= cost; }
  A.cash -= fee; ENV.fee(fee); book(A, 'fee', -fee, `Übernahmeberatung ${x.name}`);
  logHist(A, { t: M.t, id: x.id, nm: x.name, side: 'Übernahme', q: float + tend.reduce((s, t) => s + t.q, 0), px: P, amt: r2(cost + paid), fee, pnl: null });
  if (b.lbo > 0) { const l = { id: A.seq++, amt: r2(b.lbo), spread: LBO_SPREAD, rating: 'Akquisition', t0: M.t }; A.loans.push(l); A.cash += l.amt; book(A, 'loan', l.amt, `Akquisitionskredit ${x.name}`); }
  const sh = A.pos[x.id].qty / x.shares;
  M.ma.ctrl[x.id] = { uid: A.uid, name: A.name, t: M.t };
  if (M.sec.rumors) M.sec.rumors = M.sec.rumors.filter(r => r.id !== x.id);
  recomputeDerived(); setWhy(x, `Übernahme durch ${A.name} – Mehrheit ${fmt(sh * 100, 1)} %`, 0);
  addNews(`${A.name} übernimmt die Mehrheit an ${x.name}`, 1, [x.id], { cat: 'ma', sub: `${fmt(accept * 100, 0)} % des Streubesitzes haben angedient und werden zu ${fmt(P, 2)} € abgefunden. ${A.name} hält jetzt ${fmt(sh * 100, 1)} %. Mitspieler mit zusammen ${fmt(holdout / x.shares * 100, 1)} % haben nicht angedient und bleiben Minderheitsaktionäre – ${x.name} bleibt an der Börse.` });
  for (const B of accts) if (B !== A && B.pos[x.id]) { ENV.note(B, `${A.name} beherrscht jetzt ${x.name} (${fmt(sh * 100, 1)} %). Du bleibst Minderheitsaktionär – die Aktie bleibt notiert. Verkaufen kannst du an der Börse oder per Paket an den Mehrheitsaktionär.`, '', 'info'); ENV.dirty(B); }
  ENV.note(A, `Übernahme geglückt: Du hältst ${fmt(sh * 100, 1)} % an ${x.name}${A.kind === 'hold' ? ` (${A.name})` : ''}. Mitspieler mit ${fmt(holdout / x.shares * 100, 1)} % haben nicht angedient – kaufe ihre Pakete, dann kannst du ${x.name} von der Börse nehmen.${b.lbo > 0 ? ` Der LBO-Teil (${fmtE(b.lbo, 0)}) läuft als Akquisitionskredit, solange die Firma notiert ist.` : ''}`, 'tier');
  ENV.event(A, 'takeover', { id: x.id }); ENV.dirty(A);
}
// Geplatzt: Der Kurssprung des Angebots fällt vollständig weg, die übrige Kursbewegung bleibt (Altstände ohne j: wie bisher)
function revert(x, b) { const j = isFinite(b.j) ? -b.j : 0.85 * Math.log(b.pre / x.price); x.f *= Math.exp(j); x.price = x.f * Math.exp(x.tr); setWhy(x, `${pct(j, 1)} – Übernahme geplatzt`, j); recomputeDerived(); return j; }
export const BID_FEE = { fail: 0.003, fin: 0.01 }; // Beraterkosten: Angebot abgelehnt bzw. Finanzierung geplatzt (Anteil am Angebotswert)
function fail(A, x, b, why, fin) {
  const j = revert(x, b), fee = r2((fin ? BID_FEE.fin : BID_FEE.fail) * b.P * x.shares);
  A.cash -= fee; ENV.fee(fee); book(A, 'fee', -fee, `Beraterkosten Übernahme ${x.name}`);
  (A.bidCool || (A.bidCool = {}))[x.id] = M.t + 28 * DAY;
  addNews(`Übernahme von ${x.name} gescheitert`, -1, [x.id], { cat: 'ma', eff: j, sub: `${why} Der Kurs fällt zurück.` });
  ENV.note(A, `Übernahme von ${x.name} gescheitert. ${why} ${fin ? 'Beraterkosten und Vertragsstrafe' : 'Beraterkosten'}: ${fmtE(fee)}`, 'dn'); ENV.dirty(A);
}
function complete(A, x, b, accts, accept, direct, tendS) {
  const P = b.P, cf = cartelFrac(A, x) || 0; // vor dem Delisting: Sektoranteil mit dem Ziel x.f = P; x.tr = 0; x.price = P;
  // Alle anderen Aktionäre werden ausgezahlt (Squeeze-out), Hebelprodukte und Orders aufgelöst
  for (const B of accts) {
    for (const p of [...B.derivs]) if (p.und === x.id) closeDeriv(B, p.pid, 1, 'Übernahme');
    for (const o of B.orders) if (o.iid === x.id && isOpen(o)) { o.status = 'gestrichen'; o.note = 'Wert von der Börse genommen'; }
    B.plans = (B.plans || []).filter(pl => pl.iid !== x.id);
    const p = B.pos[x.id];
    if (B !== A && p) {
      const amt = r2(p.qty * P), pnl = amt - p.cost; B.cash += amt; B.realized += pnl; book(B, 'pnl', pnl, `Übernahme ${x.name}`);
      logHist(B, { t: M.t, id: x.id, nm: x.name, side: 'Squeeze-out', q: p.qty, px: P, amt, fee: 0, pnl }); delete B.pos[x.id];
      ENV.note(B, `${x.name} wurde übernommen: Deine Aktien wurden zu ${fmt(P, 2)} € abgefunden (${fmtE(amt)}).`, pnl >= 0 ? 'up' : 'dn');
    }
    ENV.dirty(B);
  }
  const own = A.pos[x.id] || { qty: 0, cost: 0 }, rem = Math.max(0, x.shares - own.qty), cost = rem * P, fee = r2(0.01 * cost);
  delete A.pos[x.id]; delete M.ma.ctrl[x.id]; for (const o of M.ma.pk.filter(o => o.iid === x.id)) pkDrop(o, 'Das Unternehmen wurde von der Börse genommen.');
  A.cash -= r2(cost + fee - b.lbo); ENV.fee(fee);
  book(A, 'fee', -fee, `Übernahmeberatung ${x.name}`); book(A, 'ma', -r2(cost - b.lbo), `Kauf ${x.name} (Eigenanteil)`);
  acqDebt(A, x, cost + fee - b.lbo + (b.paid || 0));
  logHist(A, { t: M.t, id: x.id, nm: x.name, side: 'Übernahme', q: rem, px: P, amt: r2(cost), fee, pnl: null });
  removeFromBaskets(x.id); // Index, ETFs und Fonds bereinigen, ohne Sprung im Kurs
  if (M.sec.pre) delete M.sec.pre[x.id];
  if (M.sec.rumors) M.sec.rumors = M.sec.rumors.filter(r => r.id !== x.id);
  if (M.sec.pol) for (const e of M.sec.pol) if (e.id2 === x.id) e.done = true;
  if (ENV.shortTakeover) ENV.shortTakeover(x, P);
  M.ids = M.ids.filter(id => id !== x.id); x.delisted = { t: M.t, by: A.name, P }; x.gov = null; M.idsV++;
  recomputeDerived();
  // Eigenes Unternehmen anlegen
  const f = targetFigures(x), m = f.ebit > 0 && f.rev > 0 ? clamp(f.margin, 0.02, 0.6) : 0.03, ebit = f.rev * m;
  const co = { id: x.id, name: x.name, sector: x.sector, shares: x.shares, rev: f.rev, m, mBase: m, g: clamp(x.fin ? x.fin.g : 0.03, -0.05, 0.3), debt: b.lbo, spread: LBO_SPREAD, rate: (M.lz || 0) + LBO_SPREAD, mult: ebit > 0 ? (P * x.shares) / ebit : 10, cost: r2(own.cost + cost + fee - b.lbo), t0: M.t, next: dayStart(addTradingDays(M.t, 91)), q: [], st: null, qs: 0, neg: 0, spec: -1, P };
  co.rev0 = co.rev; co.m = Math.max(-0.05, co.m - 0.02); // Integrationsaufwand im ersten Quartal
  peInit(co); A.pe.push(co);
  // Bankfinanzierung (acqfin.js): Zins und Ausfallrisiko des LBO-Teils gehen an die Spielerbank
  if (b.lend && b.lbo > 0 && ENV.acqDraw) { const d = ENV.acqDraw(A, x, b.lbo, b.lend); if (d) { co.spread = d.spread; co.rate = (M.lz || 0) + d.spread; co.lend = { uid: d.uid, nm: d.nm, amt: r2(b.lbo) }; } }
  if (cf > 0) { cartelSell(A, co, cf); co.rev0 = r2(co.rev0 * (1 - cf)); }
  const v = A.venture; if (v && v.status === 'public_listed' && v.sector === x.sector) { (v.clk = v.clk || []).push({ i: v.seq++, k: 'int', s: 0, S: 5 + Math.floor(Math.random() * 3) }); v.debt = clamp((v.debt || 0) + 0.15, 0, 1); } // Post-Merger-Integration im eigenen Konzern
  addNews(`${A.name} übernimmt ${x.name} und nimmt das Unternehmen von der Börse`, 1, [x.id], { cat: 'ma', sub: `${direct ? 'Alle Aktien in einer Hand – ohne Übernahmeangebot von der Börse genommen.' : `${fmt(accept * 100, 0)} % der freien Aktionäre haben angedient${tendS ? `, Mitspieler ${fmt(tendS * 100, 1)} %` : ''}.`} Alle übrigen Aktien werden zu ${fmt(P, 2)} € abgefunden. ${x.name} verlässt Index, ETFs und Fonds.` });
  ENV.note(A, `Übernahme geglückt! ${x.name} gehört jetzt ${A.kind === 'hold' ? A.name : 'dir'} – zu finden unter „Unternehmen“.`, 'tier'); ENV.event(A, 'takeover', { id: x.id }); ENV.dirty(A);
}

// Direkte Übernahme ohne Angebot: Wer 100 % der Aktien hält, nimmt das Unternehmen zum aktuellen Kurs von der Börse
export function takeOverFull(A, id) {
  const x = I(String(id));
  if (!listed(x)) return 'Dieses Unternehmen ist nicht (mehr) an der Börse.';
  if (!M.isOpen) return 'Übernahmen gehen nur zu Börsenzeiten.';
  if (x.hold !== undefined && x.hold !== null) return 'Börsennotierte Holdings lassen sich nicht übernehmen.';
  if (M.ma.bids.some(k => k.id === x.id)) return 'Für dieses Unternehmen läuft gerade ein Übernahmeangebot.';
  if (!ownsAll(A, x)) { const oth = holdersOf(x, A).reduce((s, h) => s + h.q, 0); return `Direkt übernehmen kannst du erst mit 100 % der Aktien (du hast ${fmt(shareOf(A, x) * 100, 2)} %).${oth >= 1 ? ` Mitspieler halten noch ${fmt(oth / x.shares * 100, 2)} % – kaufe ihre Pakete oder gib ein Übernahmeangebot ab.` : ' Sonst geht es über ein Übernahmeangebot.'}`; }
  if (holdersOf(x, A).some(h => h.q >= 1)) return 'Mitspieler halten noch Aktien – ohne ihre Zustimmung (Paketverkauf) kannst du das Unternehmen nicht von der Börse nehmen.';
  if (cartelFrac(A, x) === null) return cartelMsg(x, null);
  complete(A, x, { P: x.price, lbo: 0, prem: 0 }, [...ENV.accounts()], 1, true); return null;
}

/* ---------- Stimmrecht (ab 25 %) ---------- */
export function vote(A, id, v) {
  const x = I(String(id)); if (!listed(x)) return 'Unternehmen nicht gefunden.';
  if (x.hold !== undefined && x.hold !== null) return 'Bei Holding-Aktien gibt es keine Abstimmung über die Ausschüttung.';
  if (shareOf(A, x) < 0.25) return 'Abstimmen kannst du ab 25 % Beteiligung (Sperrminorität).';
  if (!['div', 'bal', 're'].includes(v)) return 'Ungültige Wahl.';
  x.gov = v === 'bal' ? null : { pay: v, by: A.name, t: M.t };
  const txt = v === 'div' ? 'höhere Ausschüttung (Dividende × 1,8, etwas weniger Wachstum)' : v === 're' ? 'Reinvestition (Dividende × 0,3, mehr Wachstum)' : 'ausgewogene Ausschüttung';
  addNews(`Hauptversammlung ${x.name}: Großaktionär ${A.name} setzt ${v === 'div' ? 'höhere Dividende' : v === 're' ? 'Reinvestition der Gewinne' : 'ausgewogene Gewinnverwendung'} durch`, 0, [x.id], { cat: 'ma', sub: `Gilt ab den nächsten Quartalszahlen: ${txt}.` });
  ENV.note(A, `Abstimmung durchgesetzt: ${txt}`, 'up'); ENV.dirty(A); return null;
}

/* ---------- Eigene Unternehmen ---------- */
hook('open', () => { for (const A of ENV.accounts()) if (A.pe && A.pe.length) for (const co of [...A.pe]) if (M.t >= co.next) quarter(A, co); });
function quarter(A, co) {
  const x = M.inst[co.id] || { id: co.id, sector: co.sector, vol: 0.3 };
  const padj = clamp(x.padj || 0, -0.5, 0.5); x.padj = 0; co.m *= 1 + padj; co.mBase *= 1 + padj;
  peInit(co); perkPre(A, co); const fx = peFx(co), pk = perkFx(A, co); let gq = co.g / 4 + macroRevFactor(x) + 0.02 * gauss() + fx.gq + pk.gq, one = fx.one + pk.one; const st = co.st;
  if (st) {
    if (st.k === 'cost') { if (st.q < 2) co.mBase += 0.02; if (st.q === 0) one = 0.02 * co.rev; if (st.q < 4) gq -= 0.03 / 4; }
    else if (st.k === 'rnd') { if (st.q < 3) co.mBase -= 0.01; if (st.q === 3) { co.mBase += 0.03; st.ok = Math.random() < 0.7; } if (st.q >= 3 && st.q < 9) gq += (st.ok ? 0.06 : 0.01) / 4; }
    else if (st.k === 'price') { if (st.q === 0) co.mBase += 0.03; if (st.q < 4) gq -= 0.02 / 4 + (M.mac && M.mac.conf < -15 ? 0.03 / 4 : 0); }
    st.q++; if ((st.k === 'cost' && st.q >= 4) || (st.k === 'rnd' && st.q >= 9) || (st.k === 'price' && st.q >= 4)) co.st = null;
  }
  if (pk.floor !== undefined) gq = Math.max(gq, pk.floor); // Preis-Hedging (Energie)
  co.rev *= Math.exp(gq); co.m = clamp(co.m + 0.4 * (co.mBase - co.m) + 0.003 * gauss(), -0.1, 0.7);
  co.rate = (M.lz || 0) + co.spread;
  const revQ = co.rev / 4, ebitQ = revQ * co.m, intQ = co.debt * co.rate / 4, pre = ebitQ - intQ - one, tR = taxOf(A), tax = tR * Math.max(0, pre), ni = pre - tax;
  const fcf = ni > 0 ? ni * 0.85 : ni, amort = fcf > 0 ? Math.min(co.debt, fcf * 0.6) : 0;
  co.debt = Math.max(0, co.debt - amort + (fcf < 0 ? -fcf : 0));
  const div0 = fcf > 0 && coverage(co) >= 1 ? r2(fcf - amort) : 0; // Solvenzsperre: keine Ausschüttung bei Zinsdeckung unter 1×
  if (co.lend && ENV.acqSync) ENV.acqSync(A, co); // Bankforderung folgt den Schulden der Firma (acqfin.js)
  const div = peAfter(co, div0); // Ausschüttungsquote: Rest tilgt Schulden oder bleibt in der Firmenkasse (peops.js)
  if (div >= 0.01) { A.cash += div; book(A, 'pe', div, `Ausschüttung ${co.name}`); }
  // Nicht börsennotiert und klein: Abschlag gegenüber großen Konkurrenten (Illiquidität), Zuschlag für Wachstum
  const tgt = clamp(peerMult(co.sector) * 0.65 * (1 + 2 * (co.g - 0.05)), 4, 30); co.mult += 0.25 * (tgt - co.mult);
  const val = coValue(co);
  co.q.push({ q: qLabel(M.t - 45 * DAY), t: M.t, rev: revQ, ebit: ebitQ, int: intQ, ni, div, debt: co.debt, val, m: co.m }); if (co.q.length > 12) co.q.shift();
  co.qs++; co.next = dayStart(addTradingDays(M.t, 91)); perkPost(A, co);
  if (val <= 0) co.neg++; else co.neg = 0;
  if (co.neg >= 2) {
    if (co.lend && ENV.acqDefault) ENV.acqDefault(A, co);
    A.pe.splice(A.pe.indexOf(co), 1);
    addNews(`${co.name} meldet Insolvenz an`, -1, [], { cat: 'ma', sub: 'Die Schulden aus der Übernahme waren nicht mehr tragbar. Der Eigentümer verliert seinen Einsatz.' });
    ENV.note(A, `${co.name} ist insolvent – deine Beteiligung ist verloren. Die LBO-Schulden trägt das Unternehmen, nicht du.`, 'dn');
  } else ENV.note(A, `${co.name}: Quartal abgeschlossen – EBIT ${fmtE(ebitQ, 0)}, Steuern ${fmtE(tax, 0)} (${fmt(tR * 100, 0)} %), Ausschüttung ${fmtE(div, 0)}, Schulden ${fmtE(co.debt, 0)}`, div > 0 ? 'div' : '');
  ENV.dirty(A);
}
export function setStrategy(A, coId, k) {
  const co = (A.pe || []).find(c => c.id === coId); if (!co) return 'Unternehmen nicht gefunden.';
  if (!PE_STRATS[k]) return 'Unbekannte Strategie.';
  if (k === 'special') {
    if (co.spec === co.qs) return 'Eine Sonderdividende ist einmal je Quartal möglich.';
    if (coverage(co) < 1) return 'Gesperrt: Die Zinsdeckung liegt unter 1× – erst Schulden abbauen (Solvenzschutz).';
    const add = r2(Math.max(0, 3.5 * coEbit(co) - co.debt)); if (add < 1000) return 'Kein Spielraum: Die Schulden liegen schon bei 3,5 × EBIT.';
    co.debt += add; co.spec = co.qs; A.cash += add; book(A, 'pe', add, `Sonderdividende ${co.name}`);
    ENV.note(A, `${co.name} schüttet ${fmtE(add)} Sonderdividende aus (kreditfinanziert).`, 'div'); ENV.dirty(A); return null;
  }
  if (co.st) return `Es läuft bereits: ${PE_STRATS[co.st.k].name}.`;
  co.st = { k, q: 0 }; ENV.note(A, `${co.name}: ${PE_STRATS[k].name} beschlossen – wirkt ab dem nächsten Quartal.`, 'up'); ENV.dirty(A); return null;
}
export function ipoQuote(co, frac) { const V = coValue(co), cap = co.P ? co.P * Math.max(0.5, co.rev / (co.rev0 || co.rev)) : Infinity, px = Math.min(V / co.shares * 0.93, cap) /* höchstens Übernahmepreis × gemessenes Umsatzwachstum */, gross = frac * co.shares * px, fee = 0.03 * gross; return { V, px, gross, fee, net: gross - fee, cost: co.cost * frac }; }
export function ipo(A, coId, frac) {
  const co = (A.pe || []).find(c => c.id === coId); if (!co) return 'Unternehmen nicht gefunden.';
  if (!M.isOpen) return 'Ein Börsengang findet zu Börsenzeiten statt.';
  if (co.qs < 2) return 'Führe das Unternehmen mindestens zwei Quartale, bevor du es wieder an die Börse bringst (kein schneller Weiterverkauf).';
  frac = Number(frac); if (!(frac >= 0.25 && frac <= 1)) return 'Platziere zwischen 25 % und 100 % der Aktien.';
  const q = ipoQuote(co, frac); if (!(q.px > 0.01)) return 'Das Unternehmen hat aktuell keinen positiven Eigenkapitalwert.';
  const x = M.inst[co.id]; if (!x) return 'Unternehmen nicht gefunden.';
  A.cash += r2(q.net); ENV.fee(r2(q.fee)); if (co.lend && ENV.acqRepaid) ENV.acqRepaid(A, co);
  const pnl = r2(q.net - q.cost); A.realized += pnl; book(A, 'pnl', pnl, `Börsengang ${co.name}`);
  logHist(A, { t: M.t, id: x.id, nm: x.name, side: 'Börsengang', q: frac * co.shares, px: q.px, amt: r2(q.net), fee: r2(q.fee), pnl });
  // Wieder an die Börse: Kurs, Gewinne und Quartalstermine neu setzen
  const ebitA = coEbit(co), niA = (ebitA - co.debt * co.rate) * 0.75;
  Object.assign(x, { delisted: null, gov: null, f: q.px, tr: 0, price: q.px, liq: 1, eps: niA / co.shares, do: q.px, pc: q.px, hi: q.px, lo: q.px, lc: q.px, dv: 0, dt: 0, padj: 0 });
  if (x.fin) { x.fin.rev = co.rev / 4; x.fin.eps = niA / co.shares / 4; x.fin.g = co.g; x.fin.fv = (x.fin.fv || 0) + 1; scheduleReport(x); }
  M.ids.push(x.id); M.idsV++;
  if (frac < 1) A.pos[x.id] = { qty: roundQty(x, (1 - frac) * co.shares), cost: r2(co.cost * (1 - frac)), t0: M.t };
  A.pe.splice(A.pe.indexOf(co), 1);
  setWhy(x, `Börsengang zu ${fmt(q.px, 2)} €`, 0);
  addNews(`Börsengang: ${x.name} kehrt an die NOVEX zurück`, 1, [x.id], { cat: 'ma', sub: `${A.name} platziert ${fmt(frac * 100, 0)} % der Aktien zu ${fmt(q.px, 2)} € (Bewertung ${fmtE(q.V, 0)}, ${fmt(q.V / co.P / co.shares * 100 - 100, 0)} % gegenüber dem Übernahmepreis).` });
  ENV.note(A, `Börsengang geglückt: ${fmtE(q.net)} Erlös, ${pnl >= 0 ? 'Gewinn' : 'Verlust'} ${fmtE(pnl)}`, pnl >= 0 ? 'tier' : 'dn'); ENV.event(A, 'ipo'); ENV.dirty(A);
  return null;
}

/* ---------- Andienen: Mitspieler entscheiden selbst über ein laufendes Übernahmeangebot ---------- */
export function tender(A, b) {
  const x = I(String(b.id)), bid = (M.ma.bids || []).find(k => k.id === String(b.id));
  if (!x || !bid) return 'Für dieses Unternehmen läuft kein Übernahmeangebot.';
  if (String(bid.uid) === String(A.uid)) return 'Der Bieter dient nicht bei sich selbst an.';
  const dn = ENV.defense && ENV.defense.noTender(A, x); if (dn) return dn; // Phase 5: Weißer Ritter hält still
  const p = A.pos[x.id]; if (!p || !(p.qty > 0)) return `Du hältst keine Aktien von ${x.name}.`;
  if (p.lock > M.t) return 'Deine Aktien unterliegen noch einer Sperrfrist (Lock-up) und können nicht angedient werden.';
  let q = Number(b.qty); if (!(q >= 0) || !isFinite(q)) return 'Ungültige Stückzahl.'; q = Math.min(q, p.qty);
  bid.tn = bid.tn || {}; if (q > 1e-9) bid.tn[String(A.uid)] = +q.toFixed(6); else delete bid.tn[String(A.uid)];
  ENV.note(A, q > 0 ? `${fmtQty(x, q)} ${x.name} angedient zu ${fmt(bid.P, 2)} € – verbindlich, wenn das Angebot zur Börseneröffnung gelingt. Bis dahin kannst du es ändern.` : `Du dienst ${x.name} nicht an und bleibst Aktionär.`, q > 0 ? 'up' : '', 'info');
  ENV.dirty(A); return null;
}

/* ---------- Paketverhandlung: außerbörslicher Kauf oder Verkauf eines Aktienpakets zwischen zwei Spielern ---------- */
// M.ma.pk = [{ id, iid, b: Käufer-uid, bn, s: Verkäufer-uid, sn, qty, px, turn: wer antworten muss, by: wer begonnen hat, t, exp, n: Gegenangebote }]
export const PK = { days: 3, max: 3, fee: 0.001, rounds: 6, lo: 0.8, hi: 1.2 };
// Preisband um den Börsenkurs (wie bei Auktionen): gilt beim Anbieten, Gegenbieten und Annehmen
const pkBand = (x, px) => px < PK.lo * x.price - 0.005 || px > PK.hi * x.price + 0.005 ? `Der Paketpreis muss zwischen ${fmt(PK.lo * 100, 0)} und ${fmt(PK.hi * 100, 0)} % des Kurses liegen, also zwischen ${fmt(PK.lo * x.price, 2)} € und ${fmt(PK.hi * x.price, 2)} €.` : null;
const pkHalt = x => M.halt ? 'Der Handel ist ausgesetzt.' : isHalted(x) ? `${x.name} ist gerade vom Handel ausgesetzt – Pakete sind erst danach wieder möglich.` : null;
const accOf = uid => { const k = String(uid); for (const B of ENV.accounts()) if (String(B.uid) === k) return B; return null; };
const pkFind = id => (M.ma.pk || []).find(o => o.id === String(id));
function pkDrop(o, why, by) {
  M.ma.pk = M.ma.pk.filter(k => k !== o);
  for (const uid of [o.b, o.s]) { if (by && String(by.uid) === String(uid)) continue; const B = accOf(uid); if (B) { ENV.note(B, `Paket ${fmtQty(M.inst[o.iid] || {}, o.qty)} ${(M.inst[o.iid] || {}).name || o.iid}: ${why}`, '', 'info'); ENV.dirty(B); } }
}
export function pkOffer(A, b) {
  const x = I(String(b.id)), side = b.side === 'sell' ? 'sell' : 'buy', B = accOf(b.to);
  if (!listed(x)) return 'Pakete gibt es nur für börsennotierte Aktien.';
  if (x.hold !== undefined && x.hold !== null && side === 'buy' && A.kind === 'hold' && String(x.hold) === String(A.hid)) return 'Eine Holding kauft keine eigenen Aktien.';
  if (!B || B === A || String(B.uid) === String(A.uid)) return 'Gegenpartei nicht gefunden.';
  const S = side === 'buy' ? B : A, Bu = side === 'buy' ? A : B;
  const qty = Number(b.qty), px = Number(b.px); if (!(qty > 0) || !isFinite(qty)) return 'Ungültige Stückzahl.'; if (!(px > 0) || !isFinite(px)) return 'Ungültiger Preis.';
  const bad = pkHalt(x) || pkBand(x, px); if (bad) return bad;
  const lk = ENV.bidLock(S, x.id); if (lk) return S === A ? lk : `${S.name} hat selbst ein Übernahmeangebot für ${x.name} laufen und kann bis zum Ergebnis nicht verkaufen.`;
  const p = S.pos[x.id], have = p ? p.qty - reservedUnits(S, x.id) : 0;
  if (qty > have + 1e-9) return side === 'buy' ? `${S.name} hält nur ${fmtQty(x, Math.max(0, have))} frei verfügbar.` : `Du hast nur ${fmtQty(x, Math.max(0, have))} frei verfügbar.`;
  if (p && p.lock > M.t) return side === 'buy' ? `Die Aktien von ${S.name} unterliegen noch einer Sperrfrist.` : 'Deine Aktien unterliegen noch einer Sperrfrist (Lock-up).';
  if (side === 'buy' && qty * px * (1 + PK.fee) > availCash(A) + 1e-6) return `Finanzierung reicht nicht: ${fmtE(qty * px * (1 + PK.fee), 0)} nötig, verfügbar ${fmtE(Math.max(0, availCash(A)), 0)}.`;
  if (M.ma.pk.filter(o => String(o.by) === String(A.uid)).length >= PK.max) return `Höchstens ${PK.max} offene Paketangebote gleichzeitig.`;
  if (M.ma.pk.some(o => o.iid === x.id && String(o.by) === String(A.uid) && [String(o.b), String(o.s)].includes(String(B.uid)))) return 'Mit diesem Partner verhandelst du über diese Aktie bereits.';
  const o = { id: 'K' + M.ma.pseq++, iid: x.id, b: Bu.uid, bn: Bu.name, s: S.uid, sn: S.name, qty: +qty.toFixed(6), px: +px.toFixed(4), turn: B.uid, by: A.uid, t: M.t, exp: dayStart(addTradingDays(M.t, PK.days)) + 8 * 3600000, n: 0 };
  M.ma.pk.push(o);
  const prem = px / x.price - 1;
  ENV.note(B, `Paketangebot von ${A.name}: ${side === 'buy' ? 'kauft' : 'verkauft'} ${fmtQty(x, qty)} ${x.name} (${fmt(qty / x.shares * 100, 2)} %) zu ${fmt(px, 2)} € (${prem >= 0 ? '+' : ''}${fmt(prem * 100, 1)} % zum Kurs). Antworte unter „Unternehmen → Angebote & Pakete“.`, 'up', 'info');
  ENV.note(A, `Paketangebot an ${B.name} gesendet: ${fmtQty(x, qty)} ${x.name} zu ${fmt(px, 2)} €.`, '', 'info');
  ENV.dirty(A); ENV.dirty(B); return null;
}
export function pkCounter(A, b) {
  const o = pkFind(b.pid); if (!o) return 'Angebot nicht mehr verfügbar.';
  if (String(o.turn) !== String(A.uid)) return 'Du bist nicht am Zug – warte auf die Antwort der Gegenseite.';
  const x = M.inst[o.iid], px = Number(b.px); if (!(px > 0) || !isFinite(px)) return 'Ungültiger Preis.';
  const bad = pkHalt(x) || pkBand(x, px); if (bad) return bad;
  if (o.n >= PK.rounds) return `Nach ${PK.rounds} Runden ist Schluss – annehmen oder ablehnen.`;
  const other = String(o.b) === String(A.uid) ? o.s : o.b, B = accOf(other); if (!B) { pkDrop(o, 'Die Gegenseite existiert nicht mehr.'); return 'Die Gegenseite existiert nicht mehr.'; }
  if (String(o.b) === String(A.uid) && o.qty * px * (1 + PK.fee) > availCash(A) + 1e-6) return `Finanzierung reicht nicht: ${fmtE(o.qty * px * (1 + PK.fee), 0)} nötig.`;
  o.px = +px.toFixed(4); o.turn = B.uid; o.n++; o.exp = dayStart(addTradingDays(M.t, PK.days)) + 8 * 3600000;
  ENV.note(B, `Gegenangebot von ${A.name}: ${fmtQty(x, o.qty)} ${x.name} zu ${fmt(px, 2)} €.`, '', 'info');
  ENV.dirty(A); ENV.dirty(B); return null;
}
export function pkDecline(A, b) {
  const o = pkFind(b.pid); if (!o) return 'Angebot nicht mehr verfügbar.';
  if (![String(o.b), String(o.s)].includes(String(A.uid))) return 'Das ist nicht deine Verhandlung.';
  pkDrop(o, String(o.by) === String(A.uid) && String(o.turn) !== String(A.uid) ? `${A.name} hat das Angebot zurückgezogen.` : `${A.name} hat abgelehnt.`, A);
  ENV.dirty(A); return null;
}
export function pkAccept(A, b) {
  const o = pkFind(b.pid); if (!o) return 'Angebot nicht mehr verfügbar.';
  if (String(o.turn) !== String(A.uid)) return 'Du bist nicht am Zug – warte auf die Antwort der Gegenseite.';
  const x = M.inst[o.iid]; if (!listed(x)) { pkDrop(o, 'Die Aktie ist nicht mehr an der Börse.'); return 'Die Aktie ist nicht mehr an der Börse.'; }
  const off = pkHalt(x); if (off) return off; const bw = pkBand(x, o.px); if (bw) return `Der Kurs hat sich seit dem Angebot zu stark bewegt. ${bw} Mach ein Gegenangebot.`;
  const S = accOf(o.s), Bu = accOf(o.b); if (!S || !Bu) { pkDrop(o, 'Die Gegenseite existiert nicht mehr.'); return 'Die Gegenseite existiert nicht mehr.'; }
  const lk = ENV.bidLock(S, x.id); if (lk) return S === A ? lk : `${S.name} hat selbst ein Übernahmeangebot für ${x.name} laufen und kann bis zum Ergebnis nicht verkaufen.`;
  const p = S.pos[x.id], have = p && !(p.lock > M.t) ? p.qty - reservedUnits(S, x.id) : 0;
  if (o.qty > have + 1e-9) return `${S === A ? 'Du hast' : S.name + ' hat'} nur noch ${fmtQty(x, Math.max(0, have))} frei verfügbar.`;
  const amt = r2(o.qty * o.px), fee = r2(amt * PK.fee);
  if (amt + fee > availCash(Bu) + 1e-6) return `${Bu === A ? 'Dir' : Bu.name} fehlt das Geld: ${fmtE(amt + fee, 0)} nötig.`;
  // Übertragung außerbörslich, ohne Kurseffekt
  const c = p.cost * o.qty / p.qty, pnl = amt - c;
  S.cash += amt; S.realized += pnl; p.qty = +(p.qty - o.qty).toFixed(6); p.cost -= c; p.rz = r2((p.rz || 0) + pnl); if (p.qty <= 1e-9) delete S.pos[x.id];
  book(S, 'pnl', pnl, `Paketverkauf ${x.name}`); logHist(S, { t: M.t, id: x.id, nm: x.name, side: 'Paketverkauf', q: o.qty, px: o.px, amt, fee: 0, pnl }); cleanAuto(S);
  const q = Bu.pos[x.id] || (Bu.pos[x.id] = { qty: 0, cost: 0, t0: M.t }); q.qty = +(q.qty + o.qty).toFixed(6); q.cost += amt + fee; Bu.cash -= amt + fee; ENV.fee(fee);
  logHist(Bu, { t: M.t, id: x.id, nm: x.name, side: 'Paketkauf', q: o.qty, px: o.px, amt, fee, pnl: null });
  M.ma.pk = M.ma.pk.filter(k => k !== o);
  // Mindestpreis für spätere Übernahmeangebote (6 Monate)
  const mp = M.ma.minP[x.id]; if (!mp || M.t - mp.t >= MINP_DAYS * DAY || o.px >= mp.px) M.ma.minP[x.id] = { px: o.px, t: M.t };
  // Läuft ein Angebot des Käufers, wird es auf den höheren Paketpreis nachgebessert
  const bid = M.ma.bids.find(k => k.id === x.id && String(k.uid) === String(Bu.uid)); let up = '';
  if (bid && o.px > bid.P) { bid.P = o.px; bid.prem = o.px / bid.pre - 1; up = ` Das laufende Übernahmeangebot wird auf ${fmt(o.px, 2)} € nachgebessert.`; }
  const sh = Bu.pos[x.id].qty / x.shares;
  addNews(`Paketverkauf: ${Bu.name} übernimmt ${fmt(o.qty / x.shares * 100, 2)} % an ${x.name} von ${S.name}`, 0, [x.id], { cat: 'ma', sub: `Außerbörslich zu ${fmt(o.px, 2)} € je Aktie (${fmtE(amt, 0)}). ${Bu.name} hält jetzt ${fmt(sh * 100, 2)} %.${up}` });
  ENV.note(S, `Paket verkauft: ${fmtQty(x, o.qty)} ${x.name} an ${Bu.name} zu ${fmt(o.px, 2)} € (${fmtE(amt, 0)}, ${pnl >= 0 ? 'Gewinn' : 'Verlust'} ${fmtE(pnl, 0)}).`, pnl >= 0 ? 'up' : 'dn');
  ENV.note(Bu, `Paket gekauft: ${fmtQty(x, o.qty)} ${x.name} von ${S.name} zu ${fmt(o.px, 2)} € – du hältst jetzt ${fmt(sh * 100, 2)} %.${up}${ownsAll(Bu, x) ? ' Dir gehören jetzt alle Aktien – du kannst das Unternehmen in der Detailansicht von der Börse nehmen.' : ''}`, 'up');
  ENV.dirty(S); ENV.dirty(Bu); return null;
}
// Abgelaufene Verhandlungen räumen
hook('open', () => { if (!M.ma || !M.ma.pk) return; for (const o of [...M.ma.pk]) if (M.t >= o.exp || !listed(M.inst[o.iid])) pkDrop(o, M.t >= o.exp ? 'Die Verhandlung ist abgelaufen.' : 'Die Aktie ist nicht mehr an der Börse.'); });
