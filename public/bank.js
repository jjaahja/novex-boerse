// NOVEX – „Meine Bank“: Vollbank im Endgame. Aggregierte Bilanz-Pools (O(1)), Rechnung nur im Tages-/Wochen-Hook oder bei Ereignissen.
// Etappe 2: Geschäftsbank mit zweistufigem Geldsystem – Kredite schaffen Einlagen, begrenzt durch Kernkapital und Zentralbankgeld.
import { M, hook, ENV, I, DX, minuteOfDay, OPEN_MIN, clamp, fmt, fmtE, fmtBig, fmtPx, pick, r2, DAY, YR, MIN, FUND_CUT, sig, ratioFor, strikeList, q2e, dayStart, book, totals, weekStart, addNews, setWhy, applyTrade, maxQ, byCls, derivValue, derivLev, addEtf, addStock, recomputeDerived, availCash } from './engine.js';
import { scheduleReport } from './events.js';
import { SECTORS, SECTOR_SENS } from './data.js';
import { bookbuild } from './venture-play.js';
import { deltaOf, productById, productName } from './issuers.js';
import { issuer, ratingOf, ISSUERS } from './issuers.js';
import { bankPost, fameTier, pu } from './pulse.js';

/**
 * @typedef {{ nm:string, t0:number, cet1:number, dep:number, repo:number, bnd:number, cbRes:number, gov:number, dur:number, ig:number, hy:number, mrg:number,
 *   set:{ dr:number, ls:number, risk:number, bq:number }, rep:number, lz:number, wk:{ k:number, p:number }, pnl:number[], run:number, cpl:number, days:number, lastP:number }} BankState
 */
export const BANK = {
  licNW: 5e8, licFol: 1e4, minCap: 2e8, minCET1: 0.085, minRes: 0.02,
  rw: { ig: 0.5, hy: 1.0, gov: 0, mrg: 0.2, vl: 1.5, pl: 1.0, lease: 0.75 },            // Risikogewichte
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

/* ---------- Ränge: Bilanzsumme und Ruf; höhere Ränge schalten mehr Desk-Produkte und ETFs frei ---------- */
export const RANKS = [
  { nm: 'Volksbank', a: 0, rep: 0, desk: 0, etf: 0 },
  { nm: 'Regionalbank', a: 5e9, rep: 45, desk: 0, etf: 0 },
  { nm: 'Privatbank', a: 2.5e10, rep: 55, desk: 1, etf: 1 },
  { nm: 'Großbank', a: 1.5e11, rep: 60, desk: 2, etf: 1 },
  { nm: 'Systembank', a: 1e12, rep: 70, desk: 4, etf: 2 }
];
export const rankIdx = b => { let i = 0; for (let j = 0; j < RANKS.length; j++) if (assets(b) >= RANKS[j].a && b.rep >= RANKS[j].rep) i = j; return i; };
export const rankOf = b => RANKS[rankIdx(b)];

/* ---------- Kennzahlen (rein) ---------- */
export const lzNow = () => M.lz === undefined ? M.r : M.lz;
export const dfrNow = () => Math.max(-0.005, lzNow() - 0.005);       // Einlagenfazilität
export const rwa = b => b.ig * BANK.rw.ig * (b.lic && b.lic.sec ? 0.7 : 1) + b.hy * BANK.rw.hy + b.gov * BANK.rw.gov + b.mrg * BANK.rw.mrg + (b.sec || 0) + (b.vl || 0) * BANK.rw.vl + ((b.pl || 0) + (b.ownV || 0)) * BANK.rw.pl + (b.lease || 0) * BANK.rw.lease + (b.lrw || 0); // Leasing, Lizenz-Kapitalbindung (bank-lic.js); Verbriefungslizenz entlastet Kredite
export const cet1Ratio = b => { const r = rwa(b); return r > 0 ? b.cet1 / r : b.cet1 > 0 ? 9.99 : 0; };
const xtra = b => b.mrg + (b.sec || 0) + (b.vl || 0) + (b.pl || 0) + (b.ownV || 0) + (b.lease || 0); // Margin-Kredite, Desk-Bestand, Startup-Kredite, Privatkredite, gepfändetes Bankeigentum
export const assets = b => b.cbRes + b.gov + b.ig + b.hy + xtra(b);
export const liabs = b => b.dep + b.repo + b.bnd + b.cet1 + (b.cust || 0); // cust: Kundeneinlagen der Hausbank-Kunden (deposit.js, Spiegel der Spielerkonten)
// Zentralbankgeld als Ausgleichsposition neu setzen; fehlende Mindestreserve über Repo (nach Einzelbuchungen, z. B. Startup-Krediten)
export function rebal(k) { k.cbRes = liabs(k) - (k.gov + k.ig + k.hy + xtra(k)); const need = BANK.minRes * k.dep - k.cbRes; if (need > 0) { k.repo += need; k.cbRes += need; } }
export const rates = b => { const lz = lzNow(), dfr = dfrNow(); return { lz, dfr, dep: Math.max(0, dfr + b.set.dr), ig: lz + b.set.ls, hy: lz + b.set.ls + 0.035, gov: lz + 0.004 + Math.max(0, (M.slope || 0.008)) * 0.5, repo: lz }; };
export function nim(b) { const r = rates(b), earn = b.ig + b.hy + b.gov + b.cbRes; if (!(earn > 0)) return 0; const ii = b.ig * r.ig + b.hy * r.hy + b.gov * r.gov + Math.max(0, b.cbRes - BANK.minRes * b.dep) * r.dfr, ie = b.dep * r.dep + b.repo * r.repo + b.bnd * (b.bc || 0.04); return (ii - ie) / earn; }
export function pdNow() { const m = M.mac || { gdp: 1.5, unemp: 5 }, k = 1 + 0.45 * Math.max(0, m.unemp - 5) + 0.25 * Math.max(0, 1 - m.gdp); return { ig: BANK.pdIG * k, hy: BANK.pdHY * k * 1.3 }; }
// Bankbewertung: Kurs-Buchwert aus Eigenkapitalrendite und Reputation
// Organkredite (Kredite der Bank an ihren eigenen Inhaber) und das damit eingezahlte Kapital sind ein Kreislauf ohne echten Wert:
// Sie zählen 1:1 statt mit dem Kurs-Buchwert, und die Eigenkapitalrendite rechnet nur auf das übrige Kernkapital.
export const ownPl = b => (b && b.pln || []).reduce((s, e) => s + (e.own ? (e.amt || 0) : 0), 0);
export const coreCap = b => Math.max(0, b.cet1 - ownPl(b));
export function roe(b) { const L = b.pnl || [], c = coreCap(b); if (!(c > 0)) return 0; if (!L.length) return 0.08; return L.reduce((s, x) => s + x, 0) / L.length * 52 / c; } // ohne Historie: marktübliche 8 %
export const pbOf = b => clamp(1 + 6 * (roe(b) - 0.08) + (b.rep - 50) / 120, 0.3, b.pbx || 2.8); // KBV 1 bei 8 % Eigenkapitalrendite; Deckel 2,0 für neu gegründete Banken (pbx), ältere behalten 2,8
export const bankValue = b => { if (!b || !(b.cet1 > 0)) return 0; const c = coreCap(b); return c * pbOf(b) + (b.cet1 - c); };
ENV.bankVal = A => A && A.bk && !A.bk.dead ? bankValue(A.bk) : 0;
export const bankRating = b => ratingOf(cet1Ratio(b) * 0.9);

/* ---------- Lizenz & Gründung ---------- */
export function licence(A) {
  const nw = Math.max(0, totals(A).total), ipo = !!(A.ach && A.ach.ownipo) || !!(A.venture && A.venture.status === 'public_listed'), fol = (A.pu && A.pu.fol) || 0, need = BANK.licNW * (ENV.licF ? ENV.licF(A) : 1); // Beteiligungsbank (perks.js) senkt die Schwelle
  return { nw, ipo, fol, need, ok: nw >= need && (ipo || fol >= BANK.licFol) };
}
export function foundBank(A, b) {
  if (A.bk && !A.bk.dead) return 'Du hast bereits eine Bank.'; const L = licence(A);
  if (!L.ok) return `Banklizenz: mindestens ${fmtE(L.need, 0)} Vermögen und ein eigener Börsengang oder ${fmt(BANK.licFol, 0)} Pulse-Follower.`;
  const nm = String(b.nm || '').trim().replace(/\s+/g, ' ').slice(0, 30), amt = Number(b.amt); if (nm.length < 3) return 'Bitte einen Namen (3–30 Zeichen) wählen.';
  if (!(amt >= BANK.minCap)) return `Kernkapital: mindestens ${fmtE(BANK.minCap, 0)}.`; if (amt > A.cash + 1e-6) return `Nicht genug Guthaben (verfügbar ${fmtE(Math.max(0, A.cash), 0)}).`;
  A.cash -= amt; book(A, 'venture', -amt, `Gründung ${nm}`);
  // Startbilanz: Eigenkapital als Zentralbankgeld, erste Einlagen und Kredite aus dem Kundenstamm
  const dep = amt * 3, ig = amt * 2.2, hy = amt * 0.6, gov = dep * 0.25;
  A.bk = { nm, t0: M.t, pbx: 2, cet1: amt, dep, repo: 0, bnd: 0, bc: 0.04, gov, dur: BANK.dur, ig, hy, mrg: 0, cbRes: 0, set: { dr: 0.002, ls: 0.025, risk: 0.25, bq: 0.25 }, rep: 50, lz: lzNow(), wk: { k: weekStart(M.t), p: 0 }, pnl: [], run: 0, cpl: 0, days: 0, lastP: 0, sd: dayStart(M.t), sl: clamp(Math.floor((minuteOfDay(M.t) - OPEN_MIN) / 60), 0, BK_SLICES), hp: [] };
  A.bk.cbRes = liabs(A.bk) - (A.bk.gov + A.bk.ig + A.bk.hy + A.bk.mrg);
  ENV.note(A, `${nm} ist gegründet – Banklizenz erteilt. Kernkapital ${fmtE(amt, 0)}, CET1-Quote ${fmt(cet1Ratio(A.bk) * 100, 1)} %.`, 'tier', 'info');
  addNews(`Neue Bank am Markt: ${nm}`, 1, [], { cat: 'company', sub: `Gründer ${A.name} startet mit ${fmtBig(amt)} € Kernkapital.` });
  ensureLevIssuer(A); if (ENV.vlBanks) ENV.vlBanks(); ENV.event(A, 'bank'); ENV.dirty(A); return null;
}
export function setBank(A, b) {
  const k = A.bk; if (!k || k.dead) return 'Keine Bank.'; for (const key in SLIDERS) if (b[key] !== undefined) { const S = SLIDERS[key], v = Number(b[key]); if (!isFinite(v)) return 'Ungültiger Wert.'; k.set[key] = clamp(Math.round(v / S.step) * S.step, S.min, S.max); }
  ENV.dirty(A); return null;
}
// Kapital zwischen Privatvermögen und Bank
export function bankCapital(A, b) {
  const k = A.bk; if (!k || k.dead) return 'Keine Bank.'; const amt = Number(b.amt); if (!(amt > 0)) return 'Bitte einen Betrag eingeben.';
  const P = ENV.payee ? ENV.payee(A, 'b') : A; // gehört die Bank einer Holding, zahlt bzw. empfängt die Holding
  if (b.dir === 'in') { if (amt > (P === A ? A.cash : Math.max(0, availCash(P, null, true))) + 1e-6) return P !== A ? `${P.name} hat nicht genug freies Guthaben.` : 'Nicht genug Guthaben.';
    // Kernkapital darf nicht aus Krediten stammen: offene Privatkredite (auch Organkredite der eigenen Bank) mindern das einzahlbare Guthaben.
    // Sonst ließe sich Kapital im Kreis schöpfen: Organkredit aufnehmen → als Kapitalerhöhung einzahlen → größeren Organkredit aufnehmen …
    const debt = [A, P].filter((x, i, a) => a.indexOf(x) === i).reduce((s, x) => s + (x.bl || []).reduce((t, l) => t + (l.amt || 0), 0), 0);
    const free = (P === A ? A.cash : Math.max(0, availCash(P, null, true))) - debt;
    if (debt > 0 && amt > free + 1e-6) return `Kernkapital darf nicht aus Krediten stammen: Du hast ${fmtE(debt, 0)} offene Privatkredite${(A.bl || []).some(l => l.own) ? ' (inkl. Organkredit)' : ''}. Einzahlbar sind höchstens ${fmtE(Math.max(0, free), 0)} – erst tilgen.`;
    P.cash -= amt; k.cet1 += amt; k.cbRes += amt; book(P, 'venture', -amt, `Kapitalerhöhung ${k.nm}`); if (k.run) { k.run = Math.max(0, k.run - 1); } }
  else { const after = Object.assign({}, k, { cet1: k.cet1 - amt }); if (cet1Ratio(after) < BANK.minCET1 + 0.02) return `Die CET1-Quote muss danach über ${fmt((BANK.minCET1 + 0.02) * 100, 1)} % bleiben.`; if (amt > k.cbRes - BANK.minRes * k.dep) return 'Dafür fehlt Zentralbankgeld (Liquidität).';
    if (ENV.supBlock) { const e = ENV.supBlock(k); if (e) return e; } k.cet1 -= amt; k.cbRes -= amt; P.cash += amt; book(P, 'venture', amt, `Dividende ${k.nm}`); }
  if (P !== A) ENV.dirty(P); ENV.dirty(A); return null;
}

/* ---------- Stresstest (rein, ohne Zustandsänderung) ---------- */
export function stress(b, o = {}) {
  const dz = o.dz ?? 0.02, rec = o.rec ?? true, run = o.run ?? 0.2, x = Object.assign({}, b);
  const bondLoss = x.gov * x.dur * dz, vlL = rec ? (x.vl || 0) * 0.15 : 0, plL = rec ? (x.pl || 0) * 0.1 : 0, credLoss = rec ? (x.ig * 0.015 + x.hy * 0.09) * BANK.lgd / 0.55 + vlL * 0.75 + plL * 0.5 : 0;
  x.cet1 -= bondLoss + credLoss; x.gov -= bondLoss; x.ig -= rec ? x.ig * 0.015 : 0; x.hy -= rec ? x.hy * 0.09 : 0; x.vl = (x.vl || 0) - vlL; x.pl = (x.pl || 0) - plL;
  const out = (x.dep + (x.cust || 0)) * run, liq = x.cbRes - BANK.minRes * x.dep * (1 - run) + x.gov * 0.97 - out; // Notverkauf der Anleihen mit 3 % Abschlag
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
  if (k.run || k.nogrow) dL = Math.min(dL, 0); // im Bank Run oder unter Aufsichtsauflage (bank-lic.js) keine neuen Kredite
  if (dL > 0) { k.ig += dL * (1 - k.set.risk); k.hy += dL * k.set.risk; k.dep += dL * 0.85; } // Geldschöpfung: neuer Kredit = neue Sichteinlage (15 % fließen zu anderen Banken)
  else if (dL < 0) { const s = loans > 0 ? -dL / loans : 0; k.ig -= k.ig * s; k.hy -= k.hy * s; k.dep -= -dL * 0.6; }
  // Einlagenflüsse (Zinsdifferenz, Ruf)
  const depT = k.cet1 * 9 * clamp(1 + 60 * (r.dep - r.dfr) + (k.rep - 50) / 100, 0.3, 2.5), dD = clamp((depT - k.dep) * 0.03 * days, -k.dep * 0.04 * days, k.dep * 0.06 * days); k.dep += dD;
  // Anleihequote
  const govT = k.set.bq * k.dep; k.gov += clamp((govT - k.gov) * 0.2, -k.gov, Math.max(0, k.cbRes - BANK.minRes * k.dep));
  // Zinsen, Ausfälle, Kosten
  const ii = (k.ig * r.ig + k.hy * r.hy + k.gov * r.gov + Math.max(0, k.cbRes - BANK.minRes * k.dep) * r.dfr) * f, ie = (k.dep * r.dep + k.repo * (r.repo + (k.run ? 0.02 : 0)) + k.bnd * k.bc) * f;
  const dIG = k.ig * pd.ig * f, dHY = k.hy * pd.hy * f * (1 + 0.6 * k.set.risk); k.ig -= dIG; k.hy -= dHY; const loss = (dIG + dHY) * BANK.lgd, opex = (k.dep * BANK.opex + 2e6) * f;
  k.lb = { ii, ie, loss, opex, dD, dL, f: days }; // Einzelposten für Live-Tagesbilanz und Ticker
  p += ii - ie - loss - opex; k.cet1 += ii - ie - loss - opex - (dIG + dHY) * (1 - BANK.lgd) * 0; // Restwert der Ausfälle fließt in die Liquidität
  // Liquidität: Zentralbankgeld ist die Ausgleichsposition; Mindestreserve über Repo, Überschuss tilgt Repo
  k.cbRes = liabs(k) - (k.gov + k.ig + k.hy + xtra(k));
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
    ENV.note(A, `Bank Run bei ${k.nm}! Kunden ziehen ${fmtE(out, 0)} Einlagen ab. Kapitalquote stärken (Kapital zuführen) oder Anleihen werden notverkauft.`, 'dn', 'risk'); if (ENV.bankRunHit) ENV.bankRunHit(A, k, out);
    addNews(`Bank Run: Kunden stürmen ${k.nm}`, -1, [], { cat: 'macro', sub: `CET1-Quote ${fmt(ratio * 100, 1)} %. Die Bank muss Anleihen verkaufen und sich bei der Zentralbank refinanzieren.` });
  } else if (k.run && ratio >= BANK.minCET1 + 0.01) k.run--;
  if (k.cbRes < 0) { // Liquiditätslücke: Notverkauf von Anleihen (3 % Abschlag), dann Notfall-Repo
    const sell = Math.min(k.gov, -k.cbRes / 0.97); k.gov -= sell; k.cet1 -= sell * 0.03; k.cbRes += sell * 0.97;
    if (k.cbRes < 0) { k.repo += -k.cbRes; k.cbRes = 0; }
  }
  if (k.cet1 <= 0) { k.dead = M.t; if (ENV.bankFail) ENV.bankFail(A, k); if (M.dx && M.dx.iss['b' + A.uid]) M.dx.iss['b' + A.uid].off = 1; ENV.note(A, `${k.nm} ist insolvent – die Bankenaufsicht wickelt die Bank ab. Dein Kernkapital ist verloren.`, 'dn', 'risk'); addNews(`${k.nm} wird abgewickelt`, -1, [], { cat: 'macro', sub: 'Die Bankenaufsicht übernimmt.' }); }
}
function syncIssuer(A) { const i = issuer('b' + A.uid); if (i) i.cet1 = cet1Ratio(A.bk) * 0.9; }

// Stündlich: tagsüber rechnet bank-play.js die Bilanz in 14 Teilschritten (je Handelsstunde 1/14 Tag); hier nur Nacht und Wochenende.
export const BK_SLICES = 14;
hook('open', days => {
  M.bkFlow = 0; const today = dayStart(M.t);
  for (const A of ENV.accounts()) if (A.bk && !A.bk.dead && M.dx && !M.dx.iss['b' + A.uid]) ensureLevIssuer(A); // bestehende Banken werden Emittent
  for (const A of ENV.accounts()) { const k = A.bk; if (!k || k.dead || k.sd === today) continue;
    if (k.sd !== undefined && (k.sl || 0) < BK_SLICES) bankDay(A, (BK_SLICES - (k.sl || 0)) / BK_SLICES); // Reste des Vortags (z. B. Handelsstopp)
    bankDay(A, Math.max(0, days - 1)); k.sd = today; k.sl = 0; k.hp = []; ENV.dirty(A); }
  // Makro-Rückkopplung: Kreditwachstum der Spielerbanken erhöht die Geldmenge (gedeckelt)
  if (M.mac && M.bkFlow) M.mac.m2 = clamp(M.mac.m2 + clamp(M.bkFlow / 2e10, -0.3, 0.3), -4, 14);
});


/* ================= Etappe 3: Research Desk ================= */
export const RATING = { 2: 'Strong Buy', 1: 'Buy', 0: 'Hold', '-1': 'Sell', '-2': 'Strong Sell' };
export const CASE_TAGS = ['Bewertung', 'Wachstum', 'Margendruck', 'Turnaround', 'Dividende', 'Zyklus'];
export const RES = { max: 12, horizons: [4, 8, 12], cplFine: 70, imp: 0.7, lock: DAY, stakeMin: 0.005, find: 0.06, fine: 0.6 };
const resOf = k => k.res || (k.res = []);
export const accuracy = k => k.acc && k.acc.tot ? k.acc.hit / k.acc.tot : null;
// Kursimpuls einer Rating-Veröffentlichung: Richtung × Stärke (Up-/Downgrade), skaliert mit Research-Ruf, Pulse-Fame und Firmengröße
export function ratingImpact(A, x, rt, prevRt, pt) {
  const k = A.bk, d = rt - (prevRt ?? 0), up = pt / x.price - 1; if (!d && Math.abs(up) < 0.05) return 0;
  const rr = k.rr ?? 50, fame = fameTier((A.pu && A.pu.fol) || 0), size = clamp(Math.pow(5e9 / Math.max(1e6, x.price * x.shares), 0.3), 0.3, 1.5);
  return clamp(RES.imp * (0.008 * d + 0.03 * clamp(up, -0.5, 0.5) * Math.sign(rt || d)) * (0.3 + rr / 80) * (1 + 0.15 * fame) * size, -0.055, 0.055);
}
// Einsatz des ganzen Konzerns in einer Aktie: Aktien, Leerverkäufe und Hebelprodukte mit ihrem Hebel (> 0 = setzt auf steigende Kurse)
const groupOfA = A => { const g = ENV.group ? ENV.group(A) : [A]; return g.includes(A) ? g : [A, ...g]; };
export function ratingStake(A, id) {
  const x = I(id); if (!x) return 0; let e = 0;
  for (const B of groupOfA(A)) {
    if (B.pos && B.pos[id]) e += B.pos[id].qty * x.price; if (B.shorts && B.shorts[id]) e -= B.shorts[id].q * x.price;
    for (const p of B.derivs || []) if (p.und === id) { const s = p.kind === 'opt' ? (p.cp === 'P' ? -1 : 1) : Math.sign(p.dir) || 1, L = derivLev(p); e += s * derivValue(p) * (isFinite(L) ? Math.min(500, Math.abs(L)) : 1); }
  }
  return e;
}
// Handelssperre: Nach einem eigenen Rating eröffnet der Konzern einen Tag lang keine neuen Positionen in der Aktie (Verkaufen und Schließen bleibt erlaubt)
ENV.resLock = (A, id) => {
  for (const B of groupOfA(A)) { const k = B.bk, r = k && !k.dead && (k.res || []).find(q => q.id === id); if (r && M.t - r.t < RES.lock) return `Handelssperre: ${k.nm} hat gerade ein Rating zu ${(M.inst[id] || {}).name || id} veröffentlicht. Neue Positionen gehen erst wieder nach 24 Stunden, verkaufen kannst du jederzeit.`; }
  return null;
};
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
  // Vorauslaufen: Wer vor dem eigenen Rating in dessen Richtung positioniert war (auch über Hebel oder Holdings), wird mit Glück nicht entdeckt.
  // Der Fall liegt 14 Tage bei der Insider-Aufsicht (watch.js): 6 % Entdeckung je Tag. Wer erwischt wird, zahlt mehr als er gewonnen hat – im Schnitt bleibt ein kleiner Vorteil.
  const stake = ratingStake(A, x.id), gain = Math.abs(stake * imp);
  if (ENV.srv && imp && Math.sign(stake) === Math.sign(imp) && gain >= 10000 && Math.abs(stake) > RES.stakeMin * Math.max(1, totals(A).total) && ENV.watchCase) {
    ENV.watchCase(A, { id: x.id, nm: x.name, t: M.t, a: r2(Math.abs(stake)), e: +imp.toFixed(4), pts: 45, st: 0, k: 'rating', p: RES.find, fx: RES.fine });
    ENV.note(A, `Compliance: ${k.nm} bewertet ${x.name}, während du auf diese Richtung setzt. Die Aufsicht kann das in den nächsten 14 Tagen als Marktmanipulation werten.`, 'dn', 'risk');
  }
  // Chinese Walls: Kaufempfehlung mit extremem Ziel bei eigenem Interesse (privat, eigener ETF, frisches Mandat)
  if (rt >= 1 && pt > x.price * 1.25) {
    const nw = Math.max(1, totals(A).total), own = Math.max(0, stake) / nw, etfW = Object.values(k.etf || {}).reduce((m, e) => Math.max(m, (e.w && e.w[x.id]) || 0), 0), mand = (k.mand || []).some(mm => mm.id === x.id && mm.t > M.t - 30 * DAY);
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
  if (k.cpl >= RES.cplFine) { const fine = r2(Math.max(5e6, k.cet1 * 0.02)); k.cet1 -= fine; k.rr = clamp(k.rr - 15, 0, 100); k.rep = clamp(k.rep - 10, 0, 100); k.cpl = 30; ENV.fee(fine);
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
export const FAB = { maxEtf: 3, ter: [0.0015, 0.012], seed: 1e8, bondYrs: [2, 5, 10] };
export function createEtf(A, b) {
  const k = A.bk; if (!k || k.dead) return 'Keine Bank.'; k.etf = k.etf || {}; const mxE = FAB.maxEtf + rankOf(k).etf; if (Object.keys(k.etf).length >= mxE) return `Höchstens ${mxE} eigene ETFs (mehr mit dem nächsten Bank-Rang).`;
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
    const rate = clamp(0.002 + 0.02 * (perf - ixp) + 0.0008 * fame + 0.00004 * ((k.rr ?? 50) - 50), -0.03, 0.04), flow = e.aum * rate + 2e6 * (1 + fame);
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
  for (const A of ENV.accounts()) { const k = A.bk; if (!k || k.dead) continue; researchDay(A, k); etfDay(A, k); bondDay(k); const wk = weekStart(M.t); if (k.fwk !== wk) { k.fwk = wk; etfWeek(A, k); } k.cbRes = liabs(k) - (k.gov + k.ig + k.hy + xtra(k)); }
});


/* ================= Etappe 4: Investment Banking (Emissionen), Prime Brokerage, Vermögensverwaltung, Derivate-Desk ================= */
export const IB = { every: [28, 42], window: 5, maxDeals: 3, npcFee: [0.025, 0.04], fee: [0.02, 0.05], quota: 2, primeShare: 0.25 };
const PRE = ['Aurora', 'Helix', 'Quanta', 'Vireo', 'Solace', 'Nexum', 'Arcadia', 'Lumen', 'Kestrel', 'Polaris', 'Corvid', 'Altair'];
const SUF = { tech: 'Cloud', semi: 'Chips', auto: 'Mobility', fin: 'Pay', health: 'Bio', energy: 'Power', util: 'Grid', ind: 'Systems', cons: 'Brands', tel: 'Connect', chem: 'Materials', retail: 'Commerce' };
const NPC_BANKS = () => Object.keys(ISSUERS).map(k => ({ id: 'npc:' + k, nm: ISSUERS[k].nm, rep: 55 + (k === 'ncm' ? 10 : k === 'nqb' ? -5 : 0) }));
const deals = () => M.ipo || (M.ipo = { next: 0, list: [], seq: 1 });
const mkt20 = () => { const ix = I('WELTIX'); return ix && ix.cD.length > 20 ? ix.price / ix.cD[ix.cD.length - 20][4] - 1 : 0; };
function announce() {
  const D = deals(), st = byCls('stock').filter(x => !x.delisted && !x.player && x.fin && x.eps > 0), isIpo = Math.random() < 0.6 || !st.length;
  if (isIpo) {
    const sector = pick(Object.keys(SECTORS)), peers = st.filter(x => x.sector === sector), capAvg = peers.length ? peers.reduce((s, x) => s + x.price * x.shares, 0) / peers.length : 2e10;
    const cap = capAvg * (0.05 + Math.random() * 0.15), raise = r2(cap * 0.25), nm = `${pick(PRE)} ${SUF[sector] || 'Group'}`;
    D.list.push({ id: 'E' + D.seq++, kind: 'ipo', nm, sector, cap, raise, t: M.t, close: M.t + IB.window * DAY, bids: [] });
    addNews(`Börsengang angekündigt: ${nm} will ${fmtBig(raise)} € einsammeln`, 1, [], { cat: 'ma', sub: `Sektor ${SECTORS[sector]}. Banken bewerben sich um das Mandat als Konsortialführer.` });
  } else {
    const x = pick(st), raise = r2(x.price * x.shares * (0.04 + Math.random() * 0.06));
    D.list.push({ id: 'E' + D.seq++, kind: 'cap', x: x.id, nm: x.name, raise, t: M.t, close: M.t + IB.window * DAY, bids: [] });
    addNews(`${x.name} plant Kapitalerhöhung über ${fmtBig(raise)} €`, -1, [x.id], { cat: 'ma', sub: 'Neue Aktien mit Abschlag – Banken bewerben sich um die Platzierung.' });
  }
}
export function bidMandate(A, b) {
  const k = A.bk; if (!k || k.dead) return 'Keine Bank.'; const d = deals().list.find(q => q.id === String(b.id)); if (!d) return 'Dieses Mandat ist nicht mehr offen.';
  if (ENV.licCheck) { const le = ENV.licCheck(k, 'ib'); if (le) return le; } // Konsortialführung braucht eine Lizenz (bank-lic.js)
  const fee = Number(b.fee), band = ['cons', 'fair', 'aggr'].includes(b.band) ? b.band : 'fair'; if (!(fee >= IB.fee[0] - 1e-9 && fee <= IB.fee[1] + 1e-9)) return 'Gebühr zwischen 2 % und 5 %.';
  if (cet1Ratio(k) < BANK.minCET1 + 0.01) return 'Für eine Übernahmegarantie ist die Kapitalquote zu niedrig.';
  d.bids = d.bids.filter(q => q.b !== 'u' + A.uid); d.bids.push({ b: 'u' + A.uid, nm: k.nm, fee, band, rep: k.rep }); ENV.dirty(A); return null;
}
// Abschluss: Mandat an das beste Gebot (Ruf vs. Gebühr), Bookbuilding, neue Aktie bzw. neue Aktien, Gebühr an die Bank
function closeDeal(d) {
  const all = d.bids.concat(NPC_BANKS().map(n => ({ b: n.id, nm: n.nm, fee: IB.npcFee[0] + Math.random() * (IB.npcFee[1] - IB.npcFee[0]), band: pick(['cons', 'fair', 'fair']), rep: n.rep })));
  const score = q => q.rep / 100 * 0.6 + (0.05 - q.fee) * 12 + Math.random() * 0.15, win = all.sort((a, b) => score(b) - score(a))[0];
  const bk = bookbuild(win.band, { pmf: 0.8, auth: 50, mkt: mkt20(), hype: 0 }, Math.random), disc = { cons: 0.15, fair: 0.07, aggr: -0.04 }[win.band], fill = bk.fill;
  if (d.kind === 'ipo') {
    const price = +(20 + Math.random() * 80).toFixed(2), P = +(price * (1 - disc)).toFixed(2), shares = Math.round(d.cap / price), peers = byCls('stock').filter(x => x.sector === d.sector && x.eps > 0), pe = peers.length ? peers.reduce((s, x) => s + x.price / x.eps, 0) / peers.length : 20;
    const tk = d.nm.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4); let id = tk, i = 0; while (M.inst[id]) id = tk.slice(0, 3) + String.fromCharCode(65 + (i++ % 26));
    const x = addStock({ id, name: d.nm, sector: d.sector, shares, price: P, beta: 1.1, vol: 0.4, eps: price / pe, sens: Object.assign({}, SECTOR_SENS[d.sector] || {}, { home: 'eu' }), desc: `Börsengang ${d.nm}, Konsortialführer ${win.nm}.` });
    x.fin = { g: 0.12, fy: 0, rev: price * shares / 4 / 3, eps: price / pe / 4, hist: [], next: 0, nq: 0, fv: 1 }; scheduleReport(x); M.idsV = (M.idsV || 0) + 1;
    x.f *= Math.exp(bk.move); x.price = x.f; recomputeDerived(); d.x = id;
    addNews(`${d.nm} (${id}) startet an der Börse: ${bk.label} (${bk.move >= 0 ? '+' : ''}${fmt(bk.move * 100, 1)} %)`, bk.move >= 0 ? 1 : -1, [id], { cat: 'ma', sub: `Ausgabepreis ${fmt(P, 2)} €, ${fmt(bk.sub, 1)}-fach überzeichnet. Konsortialführer: ${win.nm}.` });
  } else {
    const x = I(d.x); if (x) { const n = Math.round(d.raise * fill / x.price); x.shares += n; const j = -clamp(0.02 + Math.max(0, disc) * 0.4 + (fill < 1 ? 0.04 : 0), 0.01, 0.12); x.f *= Math.exp(j); x.price = x.f * Math.exp(x.tr); setWhy(x, `${fmt(j * 100, 1)} % – Kapitalerhöhung (${fmtBig(d.raise * fill)} €)`, j); recomputeDerived();
      addNews(`${x.name} platziert Kapitalerhöhung: ${fill < 1 ? 'nur teilweise' : 'vollständig'} gezeichnet`, -1, [x.id], { cat: 'ma', sub: `Platzierung durch ${win.nm}, Volumen ${fmtBig(d.raise * fill)} €.` }); }
  }
  if (win.b[0] === 'u') { const A = [...ENV.accounts()].find(q => 'u' + q.uid === win.b); const k = A && A.bk; if (k && !k.dead) {
    const quota = Math.min(1, k.cet1 * IB.quota / d.raise), fee = win.fee * d.raise * fill * quota, unsold = d.raise * (1 - fill) * quota, loss = unsold * 0.08; k.cet1 += fee - loss; k.cbRes += fee - loss; k.wk.p += fee - loss; k.rep = clamp(k.rep + (fill >= 1 ? 5 : -8), 0, 100); k.ibInc = (k.ibInc || 0) + fee;
    (k.mand = k.mand || []).push({ id: d.x, nm: d.nm, t: M.t, fee: r2(fee), ok: fill >= 1 ? 1 : 0 }); k.mandN = (k.mandN || 0) + 1; if (k.mand.length > 10) k.mand.shift();
    ENV.note(A, `${k.nm} führt ${d.kind === 'ipo' ? 'den Börsengang' : 'die Kapitalerhöhung'} von ${d.nm} (Konsortialquote ${fmt(quota * 100, quota < 0.01 ? 2 : 1)} %): Gebühr ${fmtE(fee, 0)}${fill < 1 ? `, Restbestand verlustreich übernommen (−${fmtE(loss, 0)})` : ''}.`, fill >= 1 ? 'tier' : 'dn', 'info'); ENV.dirty(A); } }
  else for (const q of d.bids) { const A = [...ENV.accounts()].find(z => 'u' + z.uid === q.b); if (A) ENV.note(A, `Mandat ${d.nm} ging an ${win.nm}.`, '', 'info'); }
}
// Börsengang eines Spieler-Startups: Die angesehenste Spielerbank (nicht die eigene) übernimmt das Mandat, die eigene nur mit Compliance-Vermerk
ENV.ipoMandate = (A, id, nm, raise) => {
  const banks = [...ENV.accounts()].filter(q => q.bk && !q.bk.dead); if (!banks.length) return 0;
  const B = banks.filter(q => q !== A).sort((a, b) => b.bk.rep - a.bk.rep)[0] || A, k = B.bk, fee = r2(raise * 0.03 * Math.min(1, k.cet1 * IB.quota / raise));
  k.cet1 += fee; k.cbRes += fee; k.wk.p += fee; k.ibInc = (k.ibInc || 0) + fee; (k.mand = k.mand || []).push({ id, nm, t: M.t, fee, ok: 1 }); k.mandN = (k.mandN || 0) + 1; if (k.mand.length > 10) k.mand.shift();
  if (B === A) k.cpl = clamp((k.cpl || 0) + 15, 0, 150);
  ENV.note(B, `${k.nm} begleitet den Börsengang von ${nm}: Emissionsgebühr ${fmtE(fee, 0)}.`, 'tier', 'info'); ENV.dirty(B); return fee;
};

// Prime Brokerage: Anteil der Kredit- und Lombardzinsen aller Trader fließt an die Spielerbanken (nach Ruf), Margin-Finanzierung auf der Bilanz
ENV.prime = (interest) => {
  const banks = [...ENV.accounts()].filter(q => q.bk && !q.bk.dead); if (!banks.length) return 0;
  const share = interest * IB.primeShare, tot = banks.reduce((s, q) => s + q.bk.rep, 0) || 1;
  for (const q of banks) { const x = share * q.bk.rep / tot; q.bk.cet1 += x; q.bk.cbRes += x; q.bk.wk.p += x; q.bk.pbInc = (q.bk.pbInc || 0) + x; } return share;
};
function primeBook() { const banks = [...ENV.accounts()].filter(q => q.bk && !q.bk.dead); if (!banks.length) return; let debt = 0; for (const A of ENV.accounts()) debt += Math.max(0, -A.cash) + (A.loans || []).reduce((s, l) => s + l.amt, 0);
  const tot = banks.reduce((s, q) => s + q.bk.rep, 0) || 1; for (const q of banks) q.bk.mrg = r2(debt * IB.primeShare * q.bk.rep / tot); }

// Vermögensverwaltung: drei Mandate als AUM-Pools mit Benchmark aus Aktien (WELTIX) und Anleihen
export const WM = { cons: { name: 'Konservativ', eq: 0.3, fee: 0.005, dd: 0.05 }, bal: { name: 'Ausgewogen', eq: 0.6, fee: 0.008, dd: 0.12 }, gro: { name: 'Wachstum', eq: 0.9, fee: 0.012, dd: 0.25 } };
export function setWealth(A, b) { const k = A.bk; if (!k || k.dead) return 'Keine Bank.'; if (!WM[b.k]) return 'Unbekanntes Mandat.'; k.wm = k.wm || {}; const m = k.wm[b.k] || (k.wm[b.k] = { aum: 0, hw: 0, on: 0, fees: 0 }); m.on = b.on ? 1 : 0; ENV.dirty(A); return null; }
function wealthDay(A, k, days) {
  const ix = I('WELTIX'), ret = ix && k.wmIx ? ix.price / k.wmIx - 1 : 0; if (ix) k.wmIx = ix.price; const fame = fameTier((A.pu && A.pu.fol) || 0);
  for (const key in k.wm || {}) { const m = k.wm[key], D = WM[key], r = D.eq * ret + (1 - D.eq) * lzNow() * days / 365; m.aum *= 1 + r; m.hw = Math.max(m.hw, m.aum);
    const dd = m.hw > 0 ? 1 - m.aum / m.hw : 0; if (m.on) m.aum += 1e7 * days * (k.rep / 50) * (1 + 0.2 * fame) * (dd > D.dd ? -3 : 1); else m.aum *= Math.pow(0.97, days);
    if (dd > D.dd) { m.aum *= Math.pow(0.97, days); k.rep = clamp(k.rep - 0.5 * days, 0, 100); } m.aum = Math.max(0, m.aum); if (m.aum < m.hw * 0.5) m.hw = m.aum; }
}
function wealthWeek(k) { for (const key in k.wm || {}) { const m = k.wm[key], fee = m.aum * WM[key].fee / 52; m.fees += fee; k.cet1 += fee; k.cbRes += fee; k.wk.p += fee; } }

// Derivate-Desk: eigene Produkte im Emittenten-Katalog, Risiko-Buckets je Basiswert, Voll- oder Teil-Hedge
export const DESK = { maxOwn: 6, hedge: [0.5, 1], lim: 2e9 };
function ownIssuer(A) { const k = A.bk, id = 'b' + A.uid; if (!M.dx) return null; const X = M.dx; if (!X.iss[id]) X.iss[id] = { id, nm: k.nm, base: 0.12, cet1: cet1Ratio(k) * 0.9, spr: 0.003, fin: 0.03, levs: [2, 3, 5, 10, 15, 20], kinds: [], own: 'u' + A.uid }; const i = X.iss[id]; i.nm = k.nm; k.iss = id; return i; }
export function issueDerivative(A, b) {
  const k = A.bk; if (!k || k.dead) return 'Keine Bank.'; const i = ownIssuer(A), u = I(String(b.und || '')); if (!i) return 'Derivate-Markt nicht bereit.';
  if (!u || (u.cls !== 'stock' && u.cls !== 'index') || u.delisted) return 'Basiswert: gelistete Aktie oder Index.'; const kind = String(b.kind); if (!['ko', 'opt', 'fac', 'disc', 'bonus'].includes(kind)) return 'Unbekannter Produkttyp.';
  const own = M.dx.prod.filter(p => p.iss === i.id); const mxD = DESK.maxOwn + rankOf(k).desk; if (own.length >= mxD) return `Höchstens ${mxD} eigene Produkte gleichzeitig (mehr mit dem nächsten Bank-Rang).`; if (M.dx.prod.length >= 40) { const old = M.dx.prod.filter(q => q.iss[0] !== 'b').sort((a, b) => a.t - b.t)[0]; if (!old) return 'Der Markt ist voll (40 Produkte) – warte auf Fälligkeiten.'; M.dx.prod.splice(M.dx.prod.indexOf(old), 1); } // Spieler-Produkte verdrängen das älteste KI-Produkt
  const spr = clamp(Number(b.spr) || 0.003, 0.001, 0.02), fin = clamp(Number(b.fin) || 0.03, 0.005, 0.08); i.spr = spr; i.fin = fin;
  const S = u.price, t0 = dayStart(M.t), h = [4, 8, 12].includes(Number(b.h)) ? Number(b.h) : 8, exp = t0 + h * 7 * DAY + FUND_CUT * MIN, dir = Number(b.dir) === -1 ? -1 : 1, p = { id: 'D' + M.dx.seq++, iss: i.id, und: u.id, kind, r: ratioFor(u), t: M.t };
  if (kind === 'ko') { const lev = clamp(Number(b.lev) || 5, 2, 20); Object.assign(p, { dir, K: sig(S * (1 - dir / lev)) }); }
  else if (kind === 'opt') { const ks = strikeList(u); Object.assign(p, { cp: dir > 0 ? 'C' : 'P', K: ks.reduce((a, c) => Math.abs(c / S - (Number(b.mny) || 1)) < Math.abs(a / S - (Number(b.mny) || 1)) ? c : a, ks[4]), exp }); }
  else if (kind === 'fac') Object.assign(p, { F: [3, 5].includes(Number(b.lev)) ? Number(b.lev) : 3, dir, val: 10, ref: S });
  else if (kind === 'disc') Object.assign(p, { cap: sig(S * clamp(Number(b.mny) || 1, 0.85, 1.1)), exp });
  else Object.assign(p, { B: sig(S * 1.1), cap: sig(S * 1.18), bar: sig(S * clamp(Number(b.mny) || 0.8, 0.65, 0.9)), exp });
  M.dx.prod.push(p); M.dxDirty = 1;
  addNews(`${k.nm} emittiert ${productName(p)}`, 0, [u.id], { cat: 'company', sub: `Spread ${fmt(spr * 100, 2)} %, Finanzierung ${fmt(fin * 100, 1)} % p. a.` }); ENV.dirty(A); return null;
}
// Hebel auf Anfrage: Jede lebende Spielerbank bietet automatisch Turbos, Faktoren und Optionsscheine auf alle Aktien und den Index an
export const LEV_KINDS = ['ko', 'fac', 'opt'];
export function ensureLevIssuer(A) { const k = A.bk; if (!k) return; const i = ownIssuer(A); if (!i) return; i.off = k.dead ? 1 : 0; if (i.lo) delete i.lo; M.dxDirty = 1; }
export function setDesk(A, b) { const k = A.bk; if (!k || k.dead) return 'Keine Bank.'; k.desk = k.desk || { hedge: 1, lim: DESK.lim }; if (b.spr > 0 || b.fin > 0) { const i = ownIssuer(A); if (!i) return 'Derivate-Markt nicht bereit.'; if (b.spr > 0) i.spr = clamp(Number(b.spr), 0.001, 0.02); if (b.fin > 0) i.fin = clamp(Number(b.fin), 0.005, 0.08); M.dxDirty = 1; } if (b.hedge !== undefined) k.desk.hedge = Number(b.hedge) >= 0.99 ? 1 : 0.5; if (b.lim !== undefined) k.desk.lim = clamp(Number(b.lim) || DESK.lim, 1e8, 2e10); ENV.dirty(A); return null; }
// Spread-Ertrag beim Kundenhandel mit eigenen Produkten und Exposure-Limit (aus issuers.js über DX.own)
DX.own = (p, eur, net) => { const A = [...ENV.accounts()].find(q => 'b' + q.uid === p.iss); const k = A && A.bk; if (!k || k.dead) return 'Der Emittent nimmt keine Aufträge mehr an.';
  if (net !== undefined) { const lim = (k.desk || { lim: DESK.lim }).lim; if (Math.abs(((k.net || {})[p.und] || 0) + net) > lim) return `${k.nm} hat das Risikolimit für ${p.und} erreicht.`; return null; }
  k.cet1 += eur; k.cbRes += eur; k.wk.p += eur; k.dxInc = (k.dxInc || 0) + eur; return null; };
function deskDay(A, k) {
  const id = 'b' + A.uid; if (!M.dx || !M.dx.iss[id]) return; const net = {}; let fin = 0;
  for (const B of ENV.accounts()) for (const p of B.derivs) if (p.iss === id) { const u = I(p.und); if (!u) continue; net[p.und] = (net[p.und] || 0) + deltaOf(p, u.price) * p.n * u.price * q2e(u); if (p.kind === 'ko' || p.kind === 'fac') fin += Math.abs(deltaOf(p, u.price) * p.n * u.price * q2e(u)) * (p.fin || 0.03) / 365; }
  // NPC-Anleger handeln die Produkte der Bank: Spread-Ertrag und zusätzliches (ungesichertes) Kunden-Delta
  const fame = fameTier((A.pu && A.pu.fol) || 0), npc = k.npc || {}; let spread = 0;
  for (const und in npc) npc[und] *= 0.85;
  for (const p of M.dx.prod) if (p.iss === id) { const u = I(p.und); if (!u) continue; const vol = 5e4 * (1 + 0.5 * fame) * (M.dx.iss[id].spr < 0.003 ? 1.5 : 1); spread += vol * M.dx.iss[id].spr * 2; const sg = Math.sign(deltaOf(p, u.price)) || 1; npc[p.und] = (npc[p.und] || 0) + sg * vol * 0.5; }
  k.npc = npc; for (const und in npc) net[und] = (net[und] || 0) + npc[und];
  const h = (k.desk || { hedge: 1 }).hedge; let pnl = fin + spread;
  for (const und in Object.assign({}, k.net || {}, net)) { const u = I(und); if (!u) continue; const prev = (k.net || {})[und] || 0, ret = k.dxPx && k.dxPx[und] ? u.price / k.dxPx[und] - 1 : 0;
    pnl -= (1 - h) * prev * ret;                                   // ungesicherter Teil: Kunden gewinnen, Bank verliert (und umgekehrt)
    if (Math.abs(ret) > 0.05) pnl -= Math.abs(prev) * Math.abs(ret) * 0.1 * (h < 1 ? 2 : 1); // Gap-/Gamma-Verlust bei Sprüngen
    pnl -= Math.abs(prev) * 0.0002 * h; }                          // Hedge-Kosten (Handel im Basiswert)
  k.net = net; k.dxPx = Object.fromEntries(Object.keys(net).map(id => [id, I(id).price])); k.cet1 += pnl; k.cbRes += pnl; k.wk.p += pnl; k.dxPnl = (k.dxPnl || 0) + pnl;
}

hook('open', days => {
  const D = deals(); if (!D.next) D.next = M.t + (IB.every[0] + Math.random() * (IB.every[1] - IB.every[0])) * DAY;
  if (M.t >= D.next && D.list.length < IB.maxDeals) { announce(); D.next = M.t + (IB.every[0] + Math.random() * (IB.every[1] - IB.every[0])) * DAY; }
  for (const d of D.list.filter(q => M.t >= q.close)) closeDeal(d); D.list = D.list.filter(q => M.t < q.close);
  primeBook();
  for (const A of ENV.accounts()) { const k = A.bk; if (!k || k.dead) continue; wealthDay(A, k, days); deskDay(A, k); if (k.wwk !== weekStart(M.t)) { k.wwk = weekStart(M.t); wealthWeek(k); } k.cbRes = liabs(k) - (k.gov + k.ig + k.hy + xtra(k)); if (k.cbRes < BANK.minRes * k.dep) { const g = BANK.minRes * k.dep - k.cbRes; k.repo += g; k.cbRes += g; } if (k.iss) syncIssuer(A); }
});
