// NOVEX Börse – Staatsreaktion auf Marktdominanz: Aufsicht, Kartellverfahren und Entflechtung.
// Täglich bei Börseneröffnung wird je Konzern (Spieler plus Holdings) geprüft, wie viel vom Aktienmarkt und von einem Sektor er hält.
//  Stufe 1 „Beobachtung“: Hinweis, keine Folgen. Stufe 2 „Kartellverfahren“: Frist 7 Tage, Handelsgebühren doppelt (ENV.brokerMul, broker.js).
//  Nach Fristablauf: Bußgeld (0,5 % vom Überhang) und Entflechtung – bis zu 25 % des Überhangs werden täglich zwangsverkauft, bis der Konzern wieder unter der Grenze liegt.
// Schutz vor einer Übermacht durch Cheat-Geld, Lombard-Hebel oder Übernahmen: nur Aktien (Depot), keine eigenen Firmen (die regelt die Sektorgrenze in ma.js).
// Konto: A.reg = { lv, since, due, n, fines, d, cool, mk, sec: [sektor, anteil] }
import { M, hook, ENV, book, executeMarket, byCls, dayStart, fmt, fmtE, r2, DAY, addNews, roundQty } from './engine.js';
import { SECTORS } from './data.js';

export const REG = { mk1: 0.10, mk2: 0.18, sc1: 0.35, sc2: 0.50, frist: 7 * DAY, fine: 0.005, sell: 0.25, cool: 30 * DAY, goal: 0.9, co: [0.25, 0.5], coFee: 0.002 };
const group = A => (ENV.group ? ENV.group(A) : [A]);
const secName = s => (SECTORS && SECTORS[s] && (SECTORS[s].name || SECTORS[s])) || s;
// Marktanteile des Konzerns: Börsenwert aller Aktien im Depot gegen die gesamte Marktkapitalisierung, und je Sektor
export function dominance(A) {
  let tot = 0; const cap = {}, own = {}, have = {};
  for (const x of byCls('stock')) { if (x.delisted) continue; const v = x.price * x.shares; tot += v; cap[x.sector] = (cap[x.sector] || 0) + v; }
  let sum = 0; for (const B of group(A)) for (const id in B.pos) { const x = M.inst[id]; if (!x || x.cls !== 'stock' || x.delisted) continue; const v = B.pos[id].qty * x.price; sum += v; own[x.sector] = (own[x.sector] || 0) + v; (have[id] = have[id] || []).push([B, B.pos[id].qty]); }
  let sec = ['', 0]; for (const s in own) { const r = own[s] / Math.max(1, cap[s]); if (r > sec[1]) sec = [s, r]; }
  return { mk: tot > 0 ? sum / tot : 0, sec, tot, sum, own, cap, have };
}
/* Anteil an einem einzelnen Unternehmen (Konzern, nur notierte fremde Firmen): ab 25 % Meldung, ab 50 % Auflage „Aufsichtsbeauftragter“ (0,2 % des Pakets p. a.).
   Übernahmen bleiben erlaubt; mit der vollständigen Übernahme oder unter 50 % endet die Auflage. A.reg.co = { Kürzel: Stufe } */
export function stakes(A, D) {
  const out = []; for (const id in D.have) { const x = M.inst[id]; if (x.player || (x.hold !== undefined && x.hold !== null)) continue; const s = D.have[id].reduce((a, h) => a + h[1], 0) / x.shares; if (s >= REG.co[0]) out.push({ id, x, s, lv: s >= REG.co[1] ? 2 : 1, v: s * x.shares * x.price }); }
  return out.sort((a, b) => b.s - a.s);
}
function stakeDay(A, D, R, days) {
  const L = stakes(A, D), old = R.co || {}, now = {}; let fee = 0;
  for (const k of L) {
    now[k.id] = k.lv; if (k.lv === 2) fee += k.v * REG.coFee * days / 365;
    if ((old[k.id] || 0) >= k.lv) continue; const p = fmt(k.s * 100, 1);
    addNews(`Kartellamt: ${A.name} hält ${p} % an ${k.x.name}`, 0, [k.id], { cat: 'ma', sub: k.lv === 2 ? 'Beherrschende Beteiligung – die Behörde setzt einen Aufsichtsbeauftragten ein.' : 'Meldepflichtige Beteiligung, vorerst ohne Auflagen.' });
    ENV.note(A, k.lv === 2 ? `Kartellamt: Du beherrschst ${k.x.name} (${p} %). Auflage: Der Aufsichtsbeauftragte kostet ${fmt(REG.coFee * 100, 1)} % des Pakets pro Jahr, bis du das Unternehmen ganz übernimmst oder unter ${REG.co[1] * 100} % gehst.` : `Kartellamt: Dein Anteil an ${k.x.name} (${p} %) ist gemeldet. Ab ${REG.co[1] * 100} % kommt eine Auflage dazu.`, '', 'info');
  }
  if (Object.keys(now).length || R.co) R.co = now;
  fee = r2(Math.min(fee, Math.max(0, A.cash))); if (fee >= 1) { A.cash -= fee; ENV.collect(fee); book(A, 'reg', -fee, 'Aufsichtsbeauftragter Kartellamt'); ENV.dirty(A); }
}
const level = D => D.mk >= REG.mk2 || D.sec[1] >= REG.sc2 ? 2 : D.mk >= REG.mk1 || D.sec[1] >= REG.sc1 ? 1 : 0;
export const regInfo = A => { const D = dominance(A), r = A.reg || { lv: 0 }; return { mk: D.mk, sec: D.sec, lv: r.lv || 0, due: r.due || 0, fines: r.fines || 0, n: r.n || 0, calc: level(D), co: stakes(A, D) }; };

function enforce(A, D, r) {
  // Überhang: Marktanteil über dem Ziel (90 % der Verfahrensgrenze) bzw. Sektoranteil über dem Ziel
  const overMk = Math.max(0, D.mk - REG.mk2 * REG.goal) * D.tot, overSec = D.sec[1] >= REG.sc2 ? Math.max(0, D.sec[1] - REG.sc2 * REG.goal) * (D.cap[D.sec[0]] || 0) : 0;
  const excess = Math.max(overMk, overSec), onlySec = overSec > overMk; if (!(excess > 0)) return;
  const cand = []; for (const id in D.have) { const x = M.inst[id]; if (onlySec && x.sector !== D.sec[0]) continue; for (const [B, q] of D.have[id]) cand.push({ B, x, v: q * x.price, q }); }
  cand.sort((a, b) => b.v - a.v); const want = excess * REG.sell; let sold = 0;
  for (const c of cand) { if (sold >= want) break; const take = Math.min(c.v, want - sold), q = roundQty(c.x, Math.min(c.q, take / c.x.price)); if (!(q > 0)) continue;
    const e = executeMarket(c.B, c.x, 'sell', q, { label: 'Auflage Kartellamt', noFee: true, force: true }); if (e) { sold += e.amount; ENV.dirty(c.B); } }
  const fine = Math.min(r2(excess * REG.fine), Math.max(0, A.cash)); if (fine > 0) { A.cash -= fine; ENV.collect(fine); book(A, 'reg', -fine, 'Bußgeld Kartellamt'); r.fines = r2((r.fines || 0) + fine); }
  r.n = (r.n || 0) + 1; r.due = M.t + 3 * DAY;
  addNews(`Kartellamt greift durch: ${A.name} muss Beteiligungen abbauen`, -1, null, { cat: 'macro', sub: `Marktanteil ${fmt(D.mk * 100, 1)} %${D.sec[0] ? `, ${secName(D.sec[0])} ${fmt(D.sec[1] * 100, 0)} %` : ''}. Zwangsverkäufe über ${fmtE(sold, 0)} und Bußgeld ${fmtE(fine, 0)}.` });
  ENV.note(A, `Kartellamt: Entflechtung – Aktien für ${fmtE(sold, 0)} zwangsverkauft, Bußgeld ${fmtE(fine, 0)}. Senke deinen Anteil unter ${fmt(REG.mk2 * 100, 0)} % des Marktes bzw. ${fmt(REG.sc2 * 100, 0)} % eines Sektors.`, 'dn', 'risk');
}
hook('open', days => {
  const today = dayStart(M.t);
  for (const A of ENV.accounts()) {
    if (A.kind === 'hold' || !A.pos || (A.reg && A.reg.d === today)) continue;
    const R = A.reg || (A.reg = { lv: 0 }); R.d = today; const D = dominance(A), L = level(D); R.mk = +D.mk.toFixed(4); R.sec = [D.sec[0], +D.sec[1].toFixed(4)]; stakeDay(A, D, R, Math.max(1, days || 1));
    if (L === 0) { if (R.lv > 0) { R.lv = 0; R.due = 0; ENV.note(A, 'Aufsicht beendet: Dein Marktanteil liegt wieder unter den Beobachtungsgrenzen.', 'up'); ENV.dirty(A); } continue; }
    if (L === 1) { if (R.lv === 0) { R.lv = 1; R.since = M.t; ENV.note(A, `Kartellamt beobachtet dich: ${fmt(D.mk * 100, 1)} % vom Aktienmarkt${D.sec[0] ? `, ${fmt(D.sec[1] * 100, 0)} % im Sektor ${secName(D.sec[0])}` : ''}. Ab ${fmt(REG.mk2 * 100, 0)} % Markt bzw. ${fmt(REG.sc2 * 100, 0)} % Sektor droht ein Verfahren.`, 'dn', 'risk'); ENV.dirty(A); } else if (R.lv === 2) { R.lv = 1; R.due = 0; ENV.note(A, 'Das Kartellverfahren wurde eingestellt: Du bist wieder unter der Verfahrensgrenze.', 'up'); ENV.dirty(A); } continue; }
    if (R.lv < 2) { R.lv = 2; R.since = M.t; R.due = M.t + REG.frist; ENV.note(A, `Kartellverfahren: ${fmt(D.mk * 100, 1)} % vom Aktienmarkt${D.sec[1] >= REG.sc2 ? `, ${fmt(D.sec[1] * 100, 0)} % im Sektor ${secName(D.sec[0])}` : ''}. Du hast ${REG.frist / DAY} Tage, Anteile abzubauen. Bis dahin sind deine Handelsgebühren verdoppelt.`, 'dn', 'risk'); addNews(`Kartellamt eröffnet Verfahren gegen ${A.name}`, -1, null, { cat: 'macro', sub: `Marktanteil ${fmt(D.mk * 100, 1)} %.` }); ENV.dirty(A); }
    else if (M.t >= R.due) { enforce(A, D, R); ENV.dirty(A); }
  }
});
