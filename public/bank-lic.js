// NOVEX – Bank-Lizenzen je Geschäftsfeld, Leasing, Anleihen-Platzierung, M&A-Beratung und schärfere Aufsicht (LCR, Stresstest-Pflicht).
// Aufbauend auf RANKS (bank.js). Kosten und Kapitalbindung relativ zum Kernkapital. Tägliche Rechnung, nur Server.
import { M, hook, ENV, I, clamp, fmt, fmtE, fmtBig, r2, DAY, book, addNews, pick } from './engine.js';
import { BANK, RANKS, rankIdx, rwa, cet1Ratio, stress, lzNow, bankRating } from './bank.js';
import { ISSUERS } from './issuers.js';
import { ds, custSec } from './deposit.js';

export const BLIC = {
  ib: { nm: 'Konsortialführung', rank: 2, fee: 0.02, rw: 0.6, up: 0.003, desc: 'Börsengänge, Kapitalerhöhungen und Anleihe-Platzierungen führen.' },
  pay: { nm: 'Zahlungsverkehr', rank: 1, fee: 0.01, rw: 0.3, up: 0.002, desc: 'Überweisungs- und Wechselgebühren deiner Kunden fließen an deine Bank, dazu Kartenerträge.' },
  cus: { nm: 'Custody (Depotführung)', rank: 2, fee: 0.015, rw: 0.4, up: 0.003, desc: 'Verwahrentgelt auf die Wertpapiere deiner Kunden.' },
  sec: { nm: 'Verbriefung', rank: 3, fee: 0.03, rw: 0.8, up: 0.004, desc: 'Kredite bündeln und weiterverkaufen: weniger Kapitalbindung auf IG-Krediten, Gebühren – aber Risiko in der Rezession.' }
};
export const LEASE = { rank: 1, spread: 0.032, loss: 0.014, cap: 4 };
export const SUP = { every: 28 * DAY, grace: 7 * DAY, retry: 3 * DAY, bondFee: [0.003, 0.012], bondMax: 2 };
const alive = A => A && A.bk && !A.bk.dead;
const players = () => [...ENV.accounts()].filter(A => A.kind !== 'hold' && typeof A.uid === 'number' && alive(A));

/* ---------- Lizenzen ---------- */
export function licOf(k) { if (!k.lic) { k.lic = {}; if (k.t0 < ds().lt) k.lic.ib = { t: M.t, rw: 0, up: 0, gf: 1 }; } return k.lic; } // Bestandsschutz: bestehende Banken behalten die Konsortialführung
ENV.licCheck = (k, key) => licOf(k)[key] ? null : `Dafür brauchst du die Lizenz „${BLIC[key].nm}“ (Bank → Lizenzen & Aufsicht).`;
export function licBuy(A, b) {
  const k = A.bk; if (!k || k.dead) return 'Keine Bank.'; const key = String(b.k || ''), D = BLIC[key]; if (!D) return 'Unbekannte Lizenz.'; const L = licOf(k);
  if (b.drop) { if (!L[key]) return 'Diese Lizenz besitzt du nicht.'; k.lrw = Math.max(0, (k.lrw || 0) - L[key].rw); delete L[key]; ENV.dirty(A); return null; }
  if (L[key]) return 'Diese Lizenz besitzt du bereits.';
  if (rankIdx(k) < D.rank) return `Dafür brauchst du mindestens den Rang ${RANKS[D.rank].nm}.`;
  const rw = r2(k.cet1 * D.rw), cost = r2(Math.max(25000, k.cet1 * D.fee));
  if (cet1Ratio(Object.assign({}, k, { cet1: k.cet1 - cost, lrw: (k.lrw || 0) + rw })) < BANK.minCET1 + 0.02) return `Die Lizenz bindet Kapital (${fmtE(rw, 0)} Risikoaktiva) und kostet ${fmtE(cost, 0)} – danach läge die CET1-Quote unter ${fmt((BANK.minCET1 + 0.02) * 100, 1)} %.`;
  k.cet1 -= cost; k.cbRes -= cost; k.wk.p -= cost; k.lrw = (k.lrw || 0) + rw; L[key] = { t: M.t, rw, up: r2(k.cet1 * D.up) }; ENV.fee(cost);
  ENV.note(A, `Lizenz „${D.nm}“ erteilt. Gebühr ${fmtE(cost, 0)}, gebundene Risikoaktiva ${fmtE(rw, 0)}.`, 'tier', 'info'); ENV.dirty(A); return null;
}

/* ---------- Leasing ---------- */
export function leaseSet(A, b) {
  const k = A.bk; if (!k || k.dead) return 'Keine Bank.'; if (rankIdx(k) < LEASE.rank) return `Leasing gibt es ab dem Rang ${RANKS[LEASE.rank].nm}.`;
  const x = Number(b.x); if (!isFinite(x)) return 'Ungültiger Wert.'; k.lsT = clamp(Math.round(x * 20) / 20, 0, LEASE.cap); ENV.dirty(A); return null;
}
function leaseDay(A, k, f) {
  const cur = k.lease || 0, tgt = (k.lsT || 0) * k.cet1, m = M.mac || { unemp: 5 };
  if (cur > 0 || tgt > 0) {
    let d = tgt > cur ? (tgt - cur) * 0.25 : (tgt - cur) * 0.2;
    if (d > 0) { const room = Math.max(0, k.cet1 / (BANK.minCET1 + 0.01) - rwa(k)) / BANK.rw.lease, liq = Math.max(0, k.cbRes - BANK.minRes * k.dep * 1.5); d = Math.min(d, room, liq); if (k.run || k.nogrow) d = 0; }
    k.lease = Math.max(0, cur + d);
    const inc = k.lease * (lzNow() + LEASE.spread) * f, loss = k.lease * LEASE.loss * (1 + 0.3 * Math.max(0, m.unemp - 5)) * f, net = inc - loss; k.cet1 += net; k.wk.p += net; k.leaseInc = r2((k.leaseInc || 0) + net);
  }
}

/* ---------- Aufsicht: LCR und Stresstest-Pflicht ---------- */
export const lcr = k => { const out = 0.08 * k.dep + 0.06 * (k.cust || 0) + 0.3 * k.repo + 0.1 * k.bnd; return (Math.max(0, k.cbRes) + 0.85 * k.gov) / Math.max(1, out); };
const supOf = k => k.sup || (k.sup = { next: M.t + 14 * DAY, last: 0, pass: 1, lb: 0, res: null, retry: 0 });
ENV.supBlock = k => { const s = supOf(k); if (!s.pass) return 'Aufsichtsauflage: Nach dem nicht bestandenen Stresstest sind keine Ausschüttungen erlaubt.'; if (s.lb >= 3) return 'Aufsichtsauflage: Die Liquiditätsquote (LCR) liegt unter 100 %.'; return null; };
export function supTest(A) {
  const k = A.bk; if (!k || k.dead) return 'Keine Bank.'; const s = supOf(k); if (s.retry > M.t) return `Der nächste Test ist erst am ${new Date(s.retry).toLocaleDateString('de-DE')} möglich.`;
  const cost = r2(Math.max(5000, k.cet1 * 0.0005)); k.cet1 -= cost; k.cbRes -= cost; k.wk.p -= cost; ENV.fee(cost);
  const a = stress(k, { dz: 0.02, rec: true, run: 0.2 }); s.pass = a.pass ? 1 : 0; s.res = r2(a.ratio * 1000) / 1000; s.last = M.t; s.next = M.t + SUP.every; s.retry = M.t + SUP.retry; s.nt = (s.nt || 0) + 1;
  k.nogrow = !s.pass || s.lb >= 3 ? 1 : 0;
  ENV.note(A, a.pass ? `Aufsichts-Stresstest bestanden (CET1 ${fmt(a.ratio * 100, 1)} % im Szenario).` : `Aufsichts-Stresstest NICHT bestanden (CET1 ${fmt(a.ratio * 100, 1)} % im Szenario). Auflage: keine neuen Kredite, keine Ausschüttungen – Kapital zuführen und nach 3 Tagen erneut testen.`, a.pass ? 'up' : 'dn', 'risk');
  ENV.dirty(A); return null;
}
function supDay(A, k, days) {
  const s = supOf(k), l = lcr(k);
  if (l < 1) { s.lb = (s.lb || 0) + days; if (s.lb >= 3) { k.rep = clamp(k.rep - days, 0, 100); if (!s.w) { s.w = 1; ENV.note(A, `Aufsicht: Die Liquiditätsquote (LCR) von ${k.nm} liegt seit Tagen unter 100 % (${fmt(l * 100, 0)} %). Keine neuen Kredite, keine Ausschüttungen.`, 'dn', 'risk'); } } }
  else { s.lb = Math.max(0, (s.lb || 0) - days); if (s.lb < 3) s.w = 0; }
  if (M.t > s.next + SUP.grace) { const fine = r2(Math.max(50000, k.cet1 * 0.005)); k.cet1 -= fine; k.cbRes -= fine; k.wk.p -= fine; k.rep = clamp(k.rep - 5, 0, 100); ENV.fee(fine); s.next = M.t + 14 * DAY;
    ENV.note(A, `Aufsicht: Der vorgeschriebene Stresstest von ${k.nm} ist überfällig. Bußgeld ${fmtE(fine, 0)}, Ruf −5.`, 'dn', 'risk'); }
  k.nogrow = !s.pass || s.lb >= 3 ? 1 : 0; s.lcr = r2(l * 1000) / 1000;
}

/* ---------- Anleihen-Platzierung ---------- */
const mkt20 = () => { const ix = I('WELTIX'); return ix && ix.cD.length > 20 ? ix.price / ix.cD[ix.cD.length - 20][4] - 1 : 0; };
export function bondBid(A, b) {
  const k = A.bk; if (!k || k.dead) return 'Keine Bank.'; const e = ENV.licCheck(k, 'ib'); if (e) return e;
  const d = ds().bm.list.find(q => q.id === String(b.id)); if (!d) return 'Dieses Mandat ist nicht mehr offen.'; const fee = Number(b.fee);
  if (!(fee >= SUP.bondFee[0] - 1e-9 && fee <= SUP.bondFee[1] + 1e-9)) return 'Gebühr zwischen 0,3 % und 1,2 %.'; if (cet1Ratio(k) < BANK.minCET1 + 0.01) return 'Für eine Übernahmegarantie ist die Kapitalquote zu niedrig.';
  d.bids = d.bids.filter(q => q.b !== 'u' + A.uid); d.bids.push({ b: 'u' + A.uid, nm: k.nm, fee, rep: k.rep }); ENV.dirty(A); return null;
}
function bondDeals() {
  const B = ds().bm; if (!B.next) B.next = M.t + 10 * DAY;
  if (M.t >= B.next && B.list.length < SUP.bondMax) { const st = Object.values(M.inst).filter(x => x.cls === 'stock' && !x.delisted && !x.player && x.eps > 0);
    if (st.length) { const x = pick(st), raise = r2(x.price * x.shares * (0.01 + Math.random() * 0.02)); B.list.push({ id: 'B' + B.seq++, x: x.id, nm: x.name, raise, t: M.t, close: M.t + 4 * DAY, bids: [] });
      addNews(`${x.name} plant eine Unternehmensanleihe über ${fmtBig(raise)} €`, 0, [x.id], { cat: 'ma', sub: 'Banken mit Konsortiallizenz bewerben sich um die Platzierung.' }); }
    B.next = M.t + (16 + Math.random() * 10) * DAY; }
  for (const d of B.list.filter(q => M.t >= q.close)) {
    const npc = Object.keys(ISSUERS).map(id => ({ b: 'npc:' + id, nm: ISSUERS[id].nm, fee: 0.006 + Math.random() * 0.005, rep: 60 })), all = d.bids.concat(npc);
    const score = q => q.rep / 100 * 0.6 + (0.012 - q.fee) * 40 + Math.random() * 0.15, win = all.sort((a, b2) => score(b2) - score(a))[0], fill = clamp(0.92 + 0.5 * mkt20() + (Math.random() - 0.4) * 0.25, 0.55, 1);
    if (win.b[0] === 'u') { const A = players().find(q => 'u' + q.uid === win.b), k = A && A.bk; if (k) { const quota = Math.min(1, k.cet1 * 6 / d.raise), fee = win.fee * d.raise * fill * quota, loss = d.raise * (1 - fill) * quota * 0.04;
      k.cet1 += fee - loss; k.cbRes += fee - loss; k.wk.p += fee - loss; k.ibInc = (k.ibInc || 0) + fee; k.rep = clamp(k.rep + (fill >= 0.97 ? 3 : -5), 0, 100); (k.mand = k.mand || []).push({ id: d.x, nm: 'Anleihe ' + d.nm, t: M.t, fee: r2(fee), ok: fill >= 0.97 ? 1 : 0 }); if (k.mand.length > 10) k.mand.shift();
      ENV.note(A, `${k.nm} platziert die Anleihe von ${d.nm} (Quote ${fmt(quota * 100, 1)} %): Gebühr ${fmtE(fee, 0)}${fill < 1 ? `, Restbestand verlustreich übernommen (−${fmtE(loss, 0)})` : ''}.`, fill >= 0.97 ? 'tier' : 'dn', 'info'); ENV.dirty(A); } }
    else for (const q of d.bids) { const A = players().find(z => 'u' + z.uid === q.b); if (A) ENV.note(A, `Anleihe-Mandat ${d.nm} ging an ${win.nm}.`, '', 'info'); }
  }
  B.list = B.list.filter(q => M.t < q.close);
}

/* ---------- Tagesrechnung ---------- */
hook('open', days => {
  if (!ENV.srv) return; const f = days / 365, m = M.mac || { unemp: 5 };
  for (const A of players()) { const k = A.bk, L = licOf(k);
    for (const key in L) { const l = L[key], up = (l.up || 0) * f; if (up > 0) { k.cet1 -= up; k.wk.p -= up; } }
    if (L.pay) { const x = (k.cust || 0) * 0.0012 * f; k.cet1 += x; k.wk.p += x; k.payInc = (k.payInc || 0) + x; }
    if (L.cus) { const x = custSec(('u' + A.uid)) * 0.0004 * f; k.cet1 += x; k.wk.p += x; k.cusInc = (k.cusInc || 0) + x; }
    if (L.sec) { const x = k.ig * 0.004 * f - k.ig * 0.004 * Math.max(0, m.unemp - 5.5) * f; k.cet1 += x; k.wk.p += x; }
    leaseDay(A, k, f); supDay(A, k, days); ENV.dirty(A); }
  bondDeals();
});

/* ---------- Hooks für Firmen/Übernahmen (ma.js, peops.js) ---------- */
/** M&A-Beratung: Gebühr (Standard 0,3 % des Preises) auf Kosten des Kunden; Hausbank mit Konsortiallizenz bekommt sie, sonst die Reserve. Gibt die Gebühr zurück. */
ENV.bankAdvise = (A, price, label) => {
  const fee = r2(Math.min(Math.max(0, price) * 0.003, Math.max(0, A.cash))); if (!(fee >= 0.01)) return 0;
  A.cash -= fee; book(A, 'fee', -fee, label || 'M&A-Beratung Hausbank'); const B = ENV.acct && typeof A.hb === 'string' && A.hb[0] === 'u' ? ENV.acct(+A.hb.slice(1)) : null;
  if (B && B.bk && !B.bk.dead && licOf(B.bk).ib) { const k = B.bk; k.cet1 += fee; k.cbRes += fee; k.wk.p += fee; k.advInc = (k.advInc || 0) + fee; ENV.dirty(B); } else if (ENV.collect) ENV.collect(fee);
  return fee;
};
