// NOVEX – „Meine Bank“: Vollbank im Endgame. Aggregierte Bilanz-Pools (O(1)), Rechnung nur im Tages-/Wochen-Hook oder bei Ereignissen.
// Etappe 2: Geschäftsbank mit zweistufigem Geldsystem – Kredite schaffen Einlagen, begrenzt durch Kernkapital und Zentralbankgeld.
import { M, hook, ENV, I, clamp, fmt, fmtE, fmtBig, r2, DAY, YR, book, totals, weekStart, addNews } from './engine.js';
import { issuer, ratingOf } from './issuers.js';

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
export const rwa = b => b.ig * BANK.rw.ig + b.hy * BANK.rw.hy + b.gov * BANK.rw.gov + b.mrg * BANK.rw.mrg;
export const cet1Ratio = b => { const r = rwa(b); return r > 0 ? b.cet1 / r : b.cet1 > 0 ? 9.99 : 0; };
export const assets = b => b.cbRes + b.gov + b.ig + b.hy + b.mrg;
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
  k.cbRes = liabs(k) - (k.gov + k.ig + k.hy + k.mrg);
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
