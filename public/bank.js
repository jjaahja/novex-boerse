// NOVEX – „Meine Bank“: Vollbank im Endgame. Aggregierte Bilanz-Pools (O(1)), Rechnung nur im Tages-/Wochen-Hook oder bei Ereignissen.
// Etappe 2: Geschäftsbank mit zweistufigem Geldsystem – Kredite schaffen Einlagen, begrenzt durch Kernkapital und Zentralbankgeld.
import { M, hook, ENV, I, clamp, fmt, fmtE, fmtBig, fmtPx, pick, r2, DAY, YR, book, totals, weekStart, addNews, setWhy, applyTrade, maxQ, byCls, derivValue, addEtf } from './engine.js';
import { issuer, ratingOf, ISSUERS } from './issuers.js';
import { exposure } from './venture-play.js';
import { bankPost, fameTier, pu } from './pulse.js';

/**
 * @typedef {{ nm:string, t0:number, cet1:number, dep:number, repo:number, bnd:number, cbRes:number, gov:number, dur:number, ig:number, hy:number, mrg:number,
 *   set:{ dr:number, ls:number, risk:number, bq:number }, rep:number, lz:number, wk:{ k:number, p:number }, pnl:number[], run:number, cpl:number, days:number, lastP:number }} BankState
 */
export const BANK = {
  licNW: 5e6, licFol: 1e4, minCap: 2e6, minCET1: 0.085, minRes: 0.02,
  rw: { ig: 0.5, hy: 1.0, gov: 0, mrg: 0.2 },            // Risikogewichte
  dur: 4,                                               // Duration der Staatsanleihen (Jahre)
  pdIG: 0.004, pdHY: 0.035,                             // Ausfallraten p. a. im Normalfall
  lgd: 0.55,                                            // Verlust bei Ausfall
  opex: 0.008                                           // Betriebskosten p. a. auf die Einlagen
};
export const SLIDERS = {
  dr: { name: 'Einlagenzins', min: -0.005, max: 0.015, step: 0.0005, desc: 'Aufschlag auf den Einlagensatz der Zentralbank. Höher = mehr Einlagen, teurere Refinanzierung.' },
  ls: { name: 'Kredit-Spread', min: 0.008, max: 0.07, step: 0.001, desc: 'Aufschlag auf den Leitzins für Unternehmenskredite. Höher = mehr Marge, weniger Nachfrage.' },
  risk: { name: 'Risikoprofil', min: 0, max: 1, step: 0.05, desc: 'Anteil der Neukredite an riskantere Firmen und Startups (High Yield): mehr Zins, mehr Ausfälle, mehr Kapitalbindung.' },
  bq: { name: 'Anleihequote', min: 0, max: 0.6, step: 0.05, desc: 'Anteil der Einlagen, der in Staatsanleihen fließt: sichere Zinsen, aber Kursrisiko bei Zinserhöhungen.' }
};

/* ---------- Kennzahlen (rein) ---------- */
export const lzNow = () => M.lz === undefined ? M.r : M.lz;
export const dfrNow = () => Math.max(-0.005, lzNow() - 0.005);       // Einlagenfazilität
export const rwa = b => b.ig * BANK.rw.ig + b.hy * BANK.rw.hy + b.gov * BANK.rw.gov + b.mrg * BANK.rw.mrg + (b.sec || 0);
export const cet1Ratio = b => { const r = rwa(b); return r > 0 ? b.cet1 / r : b.cet1 > 0 ? 9.99 : 0; };
export const assets = b => b.cbRes + b.gov + b.ig + b.hy + b.mrg + (b.sec || 0);
export const liabs = b => b.dep + b.repo + b.bnd + b.cet1;
export const rates = b => { const lz = lzNow(), dfr = dfrNow(); return { lz, dfr, dep: Math.max(0, dfr + b.set.dr), ig: lz + b.set.ls, hy: lz + b.set.ls + 0.035, gov: lz + 0.004 + Math.max(0, (M.slope || 0.008)) * 0.5, repo: lz }; };
export function nim(b) { const r = rates(b), earn = b.ig + b.hy + b.gov + b.cbRes; if (!(earn > 0)) return 0; const ii = b.ig * r.ig + b.hy * r.hy + b.gov * r.gov + Math.max(0, b.cbRes - BANK.minRes * b.dep) * r.dfr, ie = b.dep * r.dep + b.repo * r.repo + b.bnd * (b.bc || 0.04); return (ii - ie) / earn; }
export function pdNow() { const m = M.mac || { gdp: 1.5, unemp: 5 }, k = 1 + 0.45 * Math.max(0, m.unemp - 5) + 0.25 * Math.max(0, 1 - m.gdp); return { ig: BANK.pdIG * k, hy: BANK.pdHY * k * 1.3 }; }
// Bankbewertung: Kurs-Buchwert aus Eigenkapitalrendite und Reputation
export function roe(b) { const L = b.pnl || []; if (!(b.cet1 > 0)) return 0; if (!L.length) return 0.08; return L.reduce((s, x) => s + x, 0) / L.length * 52 / b.cet1; } // ohne Historie: marktübliche 8 %
export const pbOf = b => clamp(1 + 6 * (roe(b) - 0.08) + (b.rep - 50) / 120, 0.3, 2.8); // KBV 1 bei 8 % Eigenkapitalrendite
export const bankValue = b => b && b.cet1 > 0 ? b.cet1 * pbOf(b) : 0;
ENV.bankVal = A => A && A.bk && !A.bk.dead ? bankValue(A.bk) : 0;
export const bankRating = b => ratingOf(cet1Ratio(b) * 0.9);

/* ---------- Lizenz & Gründung ---------- */
export function licence(A) {
  const nw = Math.max(0, totals(A).total), ipo = !!(A.ach && A.ach.ownipo) || !!(A.venture && A.venture.status === 'public_listed'), fol = (A.pu && A.pu.fol) || 0;
  return { nw, ipo, fol, ok: nw >= BANK.licNW && (ipo || fol >= BANK.licFol) };
}
export function foundBank(A, b) {
  if (A.bk && !A.bk.dead) return 'Du hast bereits eine Bank.'; const L = licence(A);
  if (!L.ok) return `Banklizenz: mindestens ${fmtE(BANK.licNW, 0)} Vermögen und ein eigener Börsengang oder ${fmt(BANK.licFol, 0)} Pulse-Follower.`;
  const nm = String(b.nm || '').trim().replace(/\s+/g, ' ').slice(0, 30), amt = Number(b.amt); if (nm.length < 3) return 'Bitte einen Namen (3–30 Zeichen) wählen.';
  if (!(amt >= BANK.minCap)) return `Kernkapital: mindestens ${fmtE(BANK.minCap, 0)}.`; if (amt > A.cash + 1e-6) return `Nicht genug Guthaben (verfügbar ${fmtE(Math.max(0, A.cash), 0)}).`;
  A.cash -= amt; book(A, 'venture', -amt, `Gründung ${nm}`);
  // Startbilanz: Eigenkapital als Zentralbankgeld, erste Einlagen und Kredite aus dem Kundenstamm
  const dep = amt * 3, ig = amt * 2.2, hy = amt * 0.6, gov = dep * 0.25;
  A.bk = { nm, t0: M.t, cet1: amt, dep, repo: 0, bnd: 0, bc: 0.04, gov, dur: BANK.dur, ig, hy, mrg: 0, cbRes: 0, set: { dr: 0.002, ls: 0.025, risk: 0.25, bq: 0.25 }, rep: 50, lz: lzNow(), wk: { k: weekStart(M.t), p: 0 }, pnl: [], run: 0, cpl: 0, days: 0, lastP: 0 };
  A.bk.cbRes = liabs(A.bk) - (A.bk.gov + A.bk.ig + A.bk.hy + A.bk.mrg);
  ENV.note(A, `${nm} ist gegründet – Banklizenz erteilt. Kernkapital ${fmtE(amt, 0)}, CET1-Quote ${fmt(cet1Ratio(A.bk) * 100, 1)} %.`, 'tier', 'info');
  addNews(`Neue Bank am Markt: ${nm}`, 1, [], { cat: 'company', sub: `Gründer ${A.name} startet mit ${fmtBig(amt)} € Kernkapital.` });
  ENV.event(A, 'bank'); ENV.dirty(A); return null;
}
export function setBank(A, b) {
  const k = A.bk; if (!k || k.dead) return 'Keine Bank.'; for (const key in SLIDERS) if (b[key] !== undefined) { const S = SLIDERS[key], v = Number(b[key]); if (!isFinite(v)) return 'Ungültiger Wert.'; k.set[key] = clamp(Math.round(v / S.step) * S.step, S.min, S.max); }
  ENV.dirty(A); return null;
}
// Kapital zwischen Privatvermögen und Bank
export function bankCapital(A, b) {
  const k = A.bk; if (!k || k.dead) return 'Keine Bank.'; const amt = Number(b.amt); if (!(amt > 0)) return 'Bitte einen Betrag eingeben.';
  if (b.dir === 'in') { if (amt > A.cash + 1e-6) return 'Nicht genug Guthaben.'; A.cash -= amt; k.cet1 += amt; k.cbRes += amt; book(A, 'venture', -amt, `Kapitalerhöhung ${k.nm}`); if (k.run) { k.run = Math.max(0, k.run - 1); } }
  else { const after = Object.assign({}, k, { cet1: k.cet1 - amt }); if (cet1Ratio(after) < BANK.minCET1 + 0.02) return `Die CET1-Quote muss danach über ${fmt((BANK.minCET1 + 0.02) * 100, 1)} % bleiben.`; if (amt > k.cbRes - BANK.minRes * k.dep) return 'Dafür fehlt Zentralbankgeld (Liquidität).';
    k.cet1 -= amt; k.cbRes -= amt; A.cash += amt; book(A, 'venture', amt, `Dividende ${k.nm}`); }
  ENV.dirty(A); return null;
}

/* ---------- Stresstest (rein, ohne Zustandsänderung) ---------- */
export function stress(b, o = {}) {
  const dz = o.dz ?? 0.02, rec = o.rec ?? true, run = o.run ?? 0.2, x = Object.assign({}, b);
  const bondLoss = x.gov * x.dur * dz, credLoss = rec ? (x.ig * 0.015 + x.hy * 0.09) * BANK.lgd / 0.55 : 0;
  x.cet1 -= bondLoss + credLoss; x.gov -= bondLoss; x.ig -= rec ? x.ig * 0.015 : 0; x.hy -= rec ? x.hy * 0.09 : 0;
  const out = x.dep * run, liq = x.cbRes - BANK.minRes * x.dep * (1 - run) + x.gov * 0.97 - out; // Notverkauf der Anleihen mit 3 % Abschlag
  return { bondLoss, credLoss, cet1: x.cet1, ratio: cet1Ratio(x), pass: cet1Ratio(x) >= BANK.minCET1 && liq >= 0, liq };
}

/* ---------- Tagesrechnung (O(1) je Bank) ---------- */
export function bankDay(A, days) {
  const k = A.bk; if (!k || k.dead) return 0; const f = days / 365, r = rates(k), m = M.mac || { gdp: 1.5, unemp: 5 }, pd = pdNow(); let p = 0;
  // Zinsänderungsrisiko: Kurswert der Staatsanleihen bei Leitzinsänderung
  if (k.lz !== r.lz) { const d = r.lz - k.lz, loss = k.gov * k.dur * d; k.gov -= loss; k.cet1 -= loss; p -= loss; k.lz = r.lz; if (Math.abs(loss) > k.cet1 * 0.02) ENV.note(A, `${k.nm}: Leitzins ${d > 0 ? 'steigt' : 'sinkt'} – Staatsanleihen ${loss > 0 ? 'verlieren' : 'gewinnen'} ${fmtE(Math.abs(loss), 0)}.`, loss > 0 ? 'dn' : 'up', 'info'); }
  // Kreditnachfrage (Spread, Konjunktur, Ruf) und Kapitalgrenze
  const dem = k.cet1 * 9 * clamp(1.5 - 20 * (k.set.ls - 0.02), 0.15, 2) * clamp(1 + 0.12 * (m.gdp - 1.5), 0.5, 1.5) * (0.6 + k.rep / 125);
  const loans = k.ig + k.hy, room = Math.max(0, k.cet1 / (BANK.minCET1 + 0.01) - rwa(k)), w = BANK.rw.ig * (1 - k.set.risk) + BANK.rw.hy * k.set.risk;
  let dL = clamp((dem - loans) * 0.04 * days, -loans * 0.05 * days, room / w);
  if (k.run) dL = Math.min(dL, 0); // im Bank Run keine neuen Kredite
  if (dL > 0) { k.ig += dL * (1 - k.set.risk); k.hy += dL * k.set.risk; k.dep += dL * 0.85; } // Geldschöpfung: neuer Kredit = neue Sichteinlage (15 % fließen zu anderen Banken)
  else if (dL < 0) { const s = loans > 0 ? -dL / loans : 0; k.ig -= k.ig * s; k.hy -= k.hy * s; k.dep -= -dL * 0.6; }
  // Einlagenflüsse (Zinsdifferenz, Ruf)
  const depT = k.cet1 * 9 * clamp(1 + 60 * (r.dep - r.dfr) + (k.rep - 50) / 100, 0.3, 2.5), dD = clamp((depT - k.dep) * 0.03 * days, -k.dep * 0.04 * days, k.dep * 0.06 * days); k.dep += dD;
  // Anleihequote
  const govT = k.set.bq * k.dep; k.gov += clamp((govT - k.gov) * 0.2, -k.gov, Math.max(0, k.cbRes - BANK.minRes * k.dep));
  // Zinsen, Ausfälle, Kosten
  const ii = (k.ig * r.ig + k.hy * r.hy + k.gov * r.gov + Math.max(0, k.cbRes - BANK.minRes * k.dep) * r.dfr) * f, ie = (k.dep * r.dep + k.repo * (r.repo + (k.run ? 0.02 : 0)) + k.bnd * k.bc) * f;
  const dIG = k.ig * pd.ig * f, dHY = k.hy * pd.hy * f * (1 + 0.6 * k.set.risk); k.ig -= dIG; k.hy -= dHY; const loss = (dIG + dHY) * BANK.lgd, opex = (k.dep * BANK.opex + 20000) * f;
  p += ii - ie - loss - opex; k.cet1 += ii - ie - loss - opex - (dIG + dHY) * (1 - BANK.lgd) * 0; // Restwert der Ausfälle fließt in die Liquidität
  // Liquidität: Zentralbankgeld ist die Ausgleichsposition; Mindestreserve über Repo, Überschuss tilgt Repo
  k.cbRes = liabs(k) - (k.gov + k.ig + k.hy + k.mrg + (k.sec || 0));
  const need = BANK.minRes * k.dep - k.cbRes; if (need > 0) { k.repo += need; k.cbRes += need; } else if (k.repo > 0) { const pay = Math.min(k.repo, -need * 0.5); k.repo -= pay; k.cbRes -= pay; }
  // Ruf: Gewinne, Kapitalstärke
  const ratio = cet1Ratio(k); k.rep = clamp(k.rep + days * (0.15 * Math.sign(p) + (ratio > 0.13 ? 0.1 : ratio < BANK.minCET1 ? -1 : 0)), 0, 100);
  bankRun(A, k, ratio);
  k.days += days; k.wk.p += p; k.lastP = p;
  const wk = weekStart(M.t); if (k.wk.k !== wk) { k.pnl.push(r2(k.wk.p)); if (k.pnl.length > 12) k.pnl.shift(); k.wk = { k: wk, p: 0 }; }
  M.bkFlow = (M.bkFlow || 0) + dL; // Kreditwachstum für die Geldmenge
  if (A.bk.iss) syncIssuer(A);
  return p;
}
// Bank Run: Vertrauensverlust bei schwacher Kapitalquote (oder Pulse-Gerücht über die Bank)
function bankRun(A, k, ratio) {
  const trigger = ratio < BANK.minCET1 || (k.rumor && k.rumor > M.t);
  if (!k.run && trigger && Math.random() < (ratio < BANK.minCET1 ? 0.35 : 0.12)) {
    k.run = 3; const out = k.dep * (0.1 + Math.random() * 0.3); k.dep -= out; k.cbRes -= out;
    ENV.note(A, `Bank Run bei ${k.nm}! Kunden ziehen ${fmtE(out, 0)} Einlagen ab. Kapitalquote stärken (Kapital zuführen) oder Anleihen werden notverkauft.`, 'dn', 'risk');
    addNews(`Bank Run: Kunden stürmen ${k.nm}`, -1, [], { cat: 'macro', sub: `CET1-Quote ${fmt(ratio * 100, 1)} %. Die Bank muss Anleihen verkaufen und sich bei der Zentralbank refinanzieren.` });
  } else if (k.run && ratio >= BANK.minCET1 + 0.01) k.run--;
  if (k.cbRes < 0) { // Liquiditätslücke: Notverkauf von Anleihen (3 % Abschlag), dann Notfall-Repo
    const sell = Math.min(k.gov, -k.cbRes / 0.97); k.gov -= sell; k.cet1 -= sell * 0.03; k.cbRes += sell * 0.97;
    if (k.cbRes < 0) { k.repo += -k.cbRes; k.cbRes = 0; }
  }
  if (k.cet1 <= 0) { k.dead = M.t; ENV.note(A, `${k.nm} ist insolvent – die Bankenaufsicht wickelt die Bank ab. Dein Kernkapital ist verloren.`, 'dn', 'risk'); addNews(`${k.nm} wird abgewickelt`, -1, [], { cat: 'macro', sub: 'Die Bankenaufsicht übernimmt.' }); }
}
function syncIssuer(A) { const i = issuer('b' + A.uid); if (i) i.cet1 = cet1Ratio(A.bk) * 0.9; }

hook('open', days => {
  M.bkFlow = 0;
  for (const A of ENV.accounts()) if (A.bk && !A.bk.dead) { bankDay(A, days); ENV.dirty(A); }
  // Makro-Rückkopplung: Kreditwachstum der Spielerbanken erhöht die Geldmenge (gedeckelt)
  if (M.mac && M.bkFlow) M.mac.m2 = clamp(M.mac.m2 + clamp(M.bkFlow / 2e10, -0.3, 0.3), -4, 14);
});


/* ================= Etappe 3: Research Desk ================= */
export const RATING = { 2: 'Strong Buy', 1: 'Buy', 0: 'Hold', '-1': 'Sell', '-2': 'Strong Sell' };
export const CASE_TAGS = ['Bewertung', 'Wachstum', 'Margendruck', 'Turnaround', 'Dividende', 'Zyklus'];
export const RES = { max: 12, horizons: [4, 8, 12], cplFine: 70 };
const resOf = k => k.res || (k.res = []);
export const accuracy = k => k.acc && k.acc.tot ? k.acc.hit / k.acc.tot : null;
// Kursimpuls einer Rating-Veröffentlichung: Richtung × Stärke (Up-/Downgrade), skaliert mit Research-Ruf, Pulse-Fame und Firmengröße
export function ratingImpact(A, x, rt, prevRt, pt) {
  const k = A.bk, d = rt - (prevRt ?? 0), up = pt / x.price - 1; if (!d && Math.abs(up) < 0.05) return 0;
  const rr = k.rr ?? 50, fame = fameTier((A.pu && A.pu.fol) || 0), size = clamp(Math.pow(5e9 / Math.max(1e6, x.price * x.shares), 0.3), 0.3, 1.5);
  return clamp((0.008 * d + 0.03 * clamp(up, -0.5, 0.5) * Math.sign(rt || d)) * (0.3 + rr / 80) * (1 + 0.15 * fame) * size, -0.08, 0.08);
}
export function publishRating(A, b) {
  const k = A.bk; if (!k || k.dead) return 'Keine Bank.'; const x = I(String(b.id || '')), rt = Number(b.rt), h = Number(b.h), pt = Number(b.pt), tag = CASE_TAGS.includes(b.tag) ? b.tag : null;
  if (!x || x.cls !== 'stock' || x.delisted) return 'Ratings gibt es nur für gelistete Aktien.'; if (!(rt in RATING)) return 'Bitte ein Rating wählen.';
  if (!RES.horizons.includes(h)) return 'Zeithorizont: 4, 8 oder 12 Wochen.'; if (!(pt > 0) || pt < x.price * 0.3 || pt > x.price * 3) return 'Das Kursziel muss zwischen 30 % und 300 % des Kurses liegen.';
  const L = resOf(k), prev = L.find(r => r.id === x.id); if (prev && prev.t > M.t - DAY) return 'Pro Aktie höchstens ein Rating am Tag.';
  if (prev) L.splice(L.indexOf(prev), 1); if (L.length >= RES.max) L.shift();
  const imp = ratingImpact(A, x, rt, prev ? prev.rt : null, pt);
  if (imp) { x.tr += imp * 0.4; x.price = x.f * Math.exp(x.tr); if (M.pi) { const cur = M.pi[x.id] ? M.pi[x.id][0] : 0; M.pi[x.id] = [clamp(cur + imp * 0.6, -0.15, 0.15), 1 / 20]; } x.vb = Math.max(x.vb || 1, 1 + Math.abs(imp) * 40); setWhy(x, `${imp > 0 ? '+' : '−'}${fmt(Math.abs(imp) * 100, 1)} % – ${k.nm}: ${RATING[rt]}, Kursziel ${fmtPx(x, pt)}`, imp); }
  const r = { id: x.id, rt, pt, h, tag, p0: x.price, t: M.t, dl: M.t + h * 7 * DAY }; L.push(r);
  const verb = prev ? (rt > prev.rt ? 'stuft hoch' : rt < prev.rt ? 'stuft herunter' : 'bestätigt') : 'startet Coverage';
  addNews(`${k.nm} ${verb}: ${x.name} „${RATING[rt]}“, Kursziel ${fmtPx(x, pt)}`, Math.sign(rt), [x.id], { cat: 'company', eff: imp || null, sub: `Horizont ${h} Wochen${tag ? ` · Investment Case: ${tag}` : ''}. Research-Ruf ${fmt(k.rr ?? 50, 0)}, Trefferquote ${accuracy(k) === null ? '–' : fmt(accuracy(k) * 100, 0) + ' %'}.` });
  bankPost(A, k.nm, `$${x.id} ${RATING[rt]} – Kursziel ${fmtPx(x, pt)} (${h} Wochen)${tag ? ` · ${tag}` : ''}.`, x.id, Math.sign(rt));
  // Chinese Walls: Kaufempfehlung mit extremem Ziel bei eigenem Interesse (privat, eigener ETF, frisches Mandat)
  if (rt >= 1 && pt > x.price * 1.25) {
    const nw = Math.max(1, totals(A).total), own = Math.max(0, exposure(A, x.id, derivValue)) / nw, etfW = Object.values(k.etf || {}).reduce((m, e) => Math.max(m, (e.w && e.w[x.id]) || 0), 0), mand = (k.mand || []).some(mm => mm.id === x.id && mm.t > M.t - 30 * DAY);
    const c = (own > 0.05 ? 25 + own * 200 : 0) + (etfW > 0.2 ? 20 : 0) + (mand ? 30 : 0); if (c > 0) { k.cpl = clamp((k.cpl || 0) + c * (rt === 2 ? 1.3 : 1), 0, 150); ENV.note(A, `Compliance: Kaufempfehlung für ${x.name} trotz eigenem Interesse${mand ? ' (Emissionsmandat)' : own > 0.05 ? ' (eigene Position)' : ' (eigener ETF)'}. Die Aufsicht schaut genauer hin.`, 'dn', 'risk'); }
  }
  ENV.dirty(A); return null;
}
// Täglich: Kursziele auswerten (Ziel erreicht oder klare Bewegung in Richtung = Treffer), Ruf und Compliance
function researchDay(A, k) {
  const L = resOf(k); k.acc = k.acc || { hit: 0, tot: 0 }; if (k.rr === undefined) k.rr = 50;
  for (let i = L.length - 1; i >= 0; i--) {
    const r = L[i], x = I(r.id); if (!x) { L.splice(i, 1); continue; } const dir = Math.sign(r.rt) || Math.sign(r.pt - r.p0) || 1, move = x.price / r.p0 - 1, need = r.pt / r.p0 - 1;
    const reached = dir > 0 ? x.price >= r.pt : x.price <= r.pt, over = M.t >= r.dl;
    if (reached || over) { const hit = reached || (dir * move >= Math.abs(need) * 0.5 && dir * move > 0.02); k.acc.tot++; if (hit) k.acc.hit++; k.rr = clamp(k.rr + (hit ? 4 : -5) * (r.rt === 2 || r.rt === -2 ? 1.3 : 1), 0, 100);
      ENV.note(A, `Research ${k.nm}: Kursziel ${x.name} ${hit ? 'getroffen' : 'verfehlt'} (${fmt(move * 100, 1)} % seit Rating). Research-Ruf ${fmt(k.rr, 0)}.`, hit ? 'up' : 'dn', 'info'); L.splice(i, 1); }
  }
  if (k.cpl >= RES.cplFine) { const fine = r2(Math.max(50000, k.cet1 * 0.02)); k.cet1 -= fine; k.rr = clamp(k.rr - 15, 0, 100); k.rep = clamp(k.rep - 10, 0, 100); k.cpl = 30; ENV.fee(fine);
    ENV.note(A, `Aufsicht: Bußgeld ${fmtE(fine, 0)} gegen ${k.nm} wegen Interessenkonflikten im Research. Research-Ruf −15.`, 'dn', 'risk'); addNews(`Aufsicht verhängt Bußgeld gegen ${k.nm}`, -1, [], { cat: 'macro', sub: 'Interessenkonflikte zwischen Research und Eigengeschäft.' }); }
  else if (k.cpl > 0) k.cpl = Math.max(0, k.cpl - 2);
}
// Ratings der KI-Banken (für die Detailansicht): täglich wenige neue, je Aktie und Bank höchstens eines
function npcRatings() {
  if (!M.dx) return; const R = M.dx.rat || (M.dx.rat = {}), st = byCls('stock').filter(x => !x.delisted);
  for (const k in ISSUERS) { if (Math.random() > 0.6) continue; const x = pick(st); if (!x) continue; const mom = x.cD.length > 20 ? x.price / x.cD[x.cD.length - 20][4] - 1 : 0, pe = x.eps > 0 ? x.price / x.eps : 40;
    const sc = clamp(Math.round(-mom * 6 + (pe < 15 ? 1 : pe > 35 ? -1 : 0) + (Math.random() - 0.5) * 2), -2, 2); (R[x.id] || (R[x.id] = {}))[k] = { rt: sc, pt: +(x.price * (1 + 0.08 * sc + 0.04 * (Math.random() - 0.5))).toPrecision(5), t: M.t }; }
  const ids = Object.keys(R); if (ids.length > 40) for (const id of ids.slice(0, ids.length - 40)) delete R[id];
}

/* ================= Etappe 3: Produkt-Fabrik (ETFs, Bank-Anleihen) ================= */
export const FAB = { maxEtf: 3, ter: [0.0015, 0.012], seed: 1e6, bondYrs: [2, 5, 10] };
export function createEtf(A, b) {
  const k = A.bk; if (!k || k.dead) return 'Keine Bank.'; k.etf = k.etf || {}; if (Object.keys(k.etf).length >= FAB.maxEtf) return `Höchstens ${FAB.maxEtf} eigene ETFs.`;
  const tk = String(b.tk || '').toUpperCase().replace(/[^A-Z0-9]/g, ''), nm = String(b.nm || '').trim().replace(/\s+/g, ' ').slice(0, 40), ter = Number(b.ter), comp = Array.isArray(b.comp) ? b.comp : [];
  if (tk.length < 3 || tk.length > 6) return 'Ticker: 3–6 Buchstaben oder Ziffern.'; if (M.inst[tk]) return `Den Ticker ${tk} gibt es schon.`; if (nm.length < 4) return 'Bitte einen Namen eingeben.';
  if (!(ter >= FAB.ter[0] - 1e-9 && ter <= FAB.ter[1] + 1e-9)) return 'TER zwischen 0,15 % und 1,20 %.';
  const ids = comp.map(c => String(c.id)), ws = comp.map(c => Number(c.w)); if (ids.length < 3 || ids.length > 8) return '3 bis 8 Aktien auswählen.'; if (new Set(ids).size !== ids.length) return 'Jede Aktie nur einmal.';
  if (ids.some(id => !M.inst[id] || M.inst[id].cls !== 'stock' || M.inst[id].delisted)) return 'Nur gelistete Aktien.'; if (ws.some(w => !(w > 0))) return 'Alle Gewichte müssen größer als 0 sein.';
  const sum = ws.reduce((a, b) => a + b, 0); if (Math.abs(sum - 100) > 0.5) return `Die Gewichte ergeben ${fmt(sum, 1)} % statt 100 %.`;
  if (cet1Ratio(Object.assign({}, k, { sec: (k.sec || 0) + FAB.seed })) < BANK.minCET1 + 0.005) return `Das Startkapital (Seed, ${fmtE(FAB.seed, 0)}) bindet Eigenkapital – die CET1-Quote würde unter das Minimum fallen.`;
  const px = 100, c = ids.map((id, i) => ({ id, c: ws[i] / 100 * px / M.inst[id].price }));
  addEtf({ id: tk, name: nm, ter, comp: c, px, iss: 'u' + A.uid, desc: `Aufgelegt von ${k.nm}. ${ids.length} Aktien, TER ${fmt(ter * 100, 2)} %.`, adv: 2e6 });
  k.etf[tk] = { aum: FAB.seed, t: M.t, nav0: px, fees: 0, flow: 0, w: Object.fromEntries(ids.map((id, i) => [id, ws[i] / 100])) };
  k.cbRes -= FAB.seed; k.sec = (k.sec || 0) + FAB.seed; if (k.cbRes < BANK.minRes * k.dep) { const g = BANK.minRes * k.dep - k.cbRes; k.repo += g; k.cbRes += g; } // Seed: Eigenhandel, Liquidität notfalls per Repo
  for (const cc of c) applyTrade(M.inst[cc.id], 1, FAB.seed * (ws[ids.indexOf(cc.id)] / 100), false);
  addNews(`${k.nm} legt ETF auf: ${nm} (${tk})`, 1, ids, { cat: 'company', sub: `${ids.length} Aktien, TER ${fmt(ter * 100, 2)} %. Startvolumen ${fmtBig(FAB.seed)} €.` });
  ENV.note(A, `ETF ${tk} ist handelbar – für dich, deine Mitspieler und NPC-Anleger.`, 'tier', 'info'); ENV.dirty(A); return null;
}
// Täglich: Mittelzuflüsse aus Performance, Fame und Research-Ruf; Zuflüsse kaufen die Bestandteile (Kaufdruck), Abflüsse verkaufen
function etfDay(A, k) {
  const fame = fameTier((A.pu && A.pu.fol) || 0), ix = I('WELTIX');
  for (const tk in k.etf || {}) {
    const e = k.etf[tk], x = I(tk); if (!x) continue; const perf = x.price / e.nav0 - 1, ixp = ix && e.ix0 ? ix.price / e.ix0 - 1 : 0; if (!e.ix0 && ix) e.ix0 = ix.price;
    const rate = clamp(0.002 + 0.02 * (perf - ixp) + 0.0008 * fame + 0.00004 * ((k.rr ?? 50) - 50), -0.03, 0.04), flow = e.aum * rate + 2e4 * (1 + fame);
    const g = x.price / (e.lp || x.price); if (e.seed === undefined) e.seed = FAB.seed; const dv = e.seed * (g - 1); e.seed += dv; k.sec = (k.sec || 0) + dv; k.cet1 += dv; k.wk.p += dv;
    e.aum = Math.max(0, e.aum * g + flow); e.lp = x.price; e.flow = (e.flow || 0) + flow;
    for (const c of x.comp) { const u = I(c.id); if (u && Math.abs(flow) > 1000) applyTrade(u, Math.sign(flow), Math.min(Math.abs(flow) * (e.w[c.id] || 0), maxQ(u) * 0.01), false); }
  }
}
function etfWeek(A, k) { for (const tk in k.etf || {}) { const e = k.etf[tk], x = I(tk); if (!x) continue; const fee = e.aum * x.ter / 52; e.fees += fee; k.cet1 += fee; k.cbRes += fee; k.wk.p += fee; } }
// Eigene Bank-Anleihen: langfristige Refinanzierung; platzierbares Volumen und nötiger Kupon hängen am Rating
export function bondTerms(k, yrs) { const rt = bankRating(k), sp = { AAA: 0.004, AA: 0.006, A: 0.009, BBB: 0.014, BB: 0.03, B: 0.05, CCC: 0.09 }[rt[0]] + 0.0015 * yrs; return { min: lzNow() + sp, max: k.cet1 * ({ AAA: 4, AA: 3.5, A: 3, BBB: 2, BB: 1, B: 0.5, CCC: 0.2 }[rt[0]]) - k.bnd, rating: rt[0] }; }
export function issueBond(A, b) {
  const k = A.bk; if (!k || k.dead) return 'Keine Bank.'; const yrs = Number(b.yrs), amt = Number(b.amt), cpn = Number(b.cpn); if (!FAB.bondYrs.includes(yrs)) return 'Laufzeit 2, 5 oder 10 Jahre.';
  const T = bondTerms(k, yrs); if (!(amt > 0)) return 'Bitte ein Volumen eingeben.'; if (amt > T.max) return `Bei Rating ${T.rating} sind höchstens ${fmtE(Math.max(0, T.max), 0)} platzierbar.`;
  if (!(cpn >= T.min - 1e-9)) return `Investoren verlangen bei Rating ${T.rating} mindestens ${fmt(T.min * 100, 2)} % Kupon.`; if (cpn > 0.2) return 'Kupon zu hoch.';
  k.bonds = k.bonds || []; if (k.bonds.length >= 5) return 'Höchstens 5 Anleihen gleichzeitig.';
  k.bonds.push({ amt, cpn, mat: M.t + yrs * YR }); k.bc = (k.bnd * (k.bc || 0) + amt * cpn) / (k.bnd + amt); k.bnd += amt; k.cbRes += amt;
  addNews(`${k.nm} platziert Anleihe über ${fmtBig(amt)} €`, 1, [], { cat: 'macro', sub: `Laufzeit ${yrs} Jahre, Kupon ${fmt(cpn * 100, 2)} %, Rating ${T.rating}.` }); ENV.dirty(A); return null;
}
function bondDay(k) { for (let i = (k.bonds || []).length - 1; i >= 0; i--) { const b = k.bonds[i]; if (M.t >= b.mat) { k.bnd -= b.amt; k.cbRes -= b.amt; k.bonds.splice(i, 1); } } if (k.bnd <= 0) { k.bnd = 0; k.bc = 0.04; } else k.bc = k.bonds.reduce((s, b) => s + b.amt * b.cpn, 0) / k.bnd; }

hook('open', () => {
  npcRatings();
  for (const A of ENV.accounts()) { const k = A.bk; if (!k || k.dead) continue; researchDay(A, k); etfDay(A, k); bondDay(k); const wk = weekStart(M.t); if (k.fwk !== wk) { k.fwk = wk; etfWeek(A, k); } k.cbRes = liabs(k) - (k.gov + k.ig + k.hy + k.mrg + (k.sec || 0)); }
});
