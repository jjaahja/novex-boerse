// NOVEX Börse – Steuerung eigener (übernommener) Unternehmen: Ausrichtung, Ausschüttungsquote, Wachstumsprojekte,
// Management & Umbau, Finanzierung. Die Quartalsrechnung in ma.js ruft peFx (Effekte im Quartal) und peAfter (Gewinnverwendung) auf.
// Felder je Firma: dir (grow/bal/cash), dirQ, pay (0–1), cash (Firmenkasse), ceo {k}, ceoQ, pj {k, q, ok}, refiQ, carveQ, rb (Wachstumsschub aus Reinvestition)
import { perkInit, perkAct } from './perks.js';
import { M, ENV, book, availCash, logHist, fmt, fmtE, r2, clamp, coEbit, coValue } from './engine.js';

export const PE_DIRS = {
  grow: { name: 'Wachstum', g: 0.02, m: -0.01, desc: 'Mehr Vertrieb und Marketing: Wachstum +2 Punkte pro Jahr, Marge −1 Punkt.' },
  bal: { name: 'Balance', g: 0, m: 0, desc: 'Ausgewogener Kurs ohne Schwerpunkt.' },
  cash: { name: 'Cashflow', g: -0.015, m: 0.01, desc: 'Kosten im Griff, Investitionen gedrosselt: Marge +1 Punkt, Wachstum −1,5 Punkte.' }
};
export const PE_CEOS = {
  fix: { name: 'Sanierer', g: -0.01, m: 0.02, w: 0.285 },
  grow: { name: 'Wachstumstreiber', g: 0.02, m: -0.01, w: 0.285 },
  strat: { name: 'Stratege', g: 0.01, m: 0.005, w: 0.28 },
  flop: { name: 'Fehlgriff', g: -0.01, m: -0.015, w: 0.15 }
};
export const PE_PROJ = {
  exp: { name: 'Auslandsexpansion', desc: 'Kostet 8 % des Jahresumsatzes. Zwei Quartale Anlaufkosten (Marge ≈ −1 Punkt), danach mit 70 % Wahrscheinlichkeit 1,5 Jahre lang +4 Punkte Wachstum, sonst nur +1 Punkt.' },
  bolt: { name: 'Zukauf (Bolt-on)', desc: 'Ein kleiner Konkurrent wird gekauft: Umsatz sofort +15 %. Kaufpreis zum eigenen Bewertungsmultiple. Zwei Quartale Integration (Marge ≈ −1 Punkt); mit 20 % Wahrscheinlichkeit bleiben die Synergien aus (Marge −1 Punkt dauerhaft), sonst +0,5 Punkte.' },
  digi: { name: 'Digitalisierung & Automatisierung', desc: 'Kostet 4 % des Jahresumsatzes, verteilt auf zwei Quartale. Danach Marge dauerhaft +2,5 Punkte.' }
};
export const PE_OPS = { levMax: 6, ceoCost: 0.01, ceoCool: 4, carve: 0.2, carveCut: 0.05, carveCool: 4, refiCut: 0.015, refiMin: 0.015, refiFee: 0.01, refiCov: 3, refiCool: 4, payStep: 0.05 };

const cover = co => { const i = co.debt * (co.rate || 0); return i > 0 ? coEbit(co) / i : Infinity; };
export function peInit(co) {
  if (!co.dir) co.dir = 'bal'; if (co.pay === undefined) co.pay = 1; if (!(co.cash >= 0)) co.cash = 0;
  if (co.ceo === undefined) co.ceo = null; if (co.pj === undefined) co.pj = null;
  perkInit(co); // Branchen-Perk, Standorte, Marke, Personal (perks.js)
  return co;
}
// Kosten bezahlen: zuerst aus der Firmenkasse, der Rest erhöht die Schulden
function spend(co, amt) { const c = Math.min(co.cash, amt); co.cash = r2(co.cash - c); co.debt = r2(co.debt + amt - c); }
const levAfter = (co, amt) => { const e = coEbit(co); return e > 0 ? (co.debt + Math.max(0, amt - co.cash)) / e : Infinity; };

/* ---------- Effekte im Quartal (vor der Gewinnrechnung) ---------- */
export function peFx(co) {
  peInit(co);
  let gq = (PE_DIRS[co.dir] || PE_DIRS.bal).g / 4, one = 0;
  if (co.ceo && PE_CEOS[co.ceo.k]) gq += PE_CEOS[co.ceo.k].g / 4;
  if (co.rb) { gq += co.rb / 4; co.rb = 0; }
  one -= co.cash * Math.max(0, M.lz || 0) / 4; // Zinsertrag auf die Firmenkasse
  const pj = co.pj;
  if (pj) {
    if (pj.k === 'exp') {
      if (pj.q < 2) one += 0.0025 * co.rev;
      if (pj.q === 2) pj.ok = Math.random() < 0.7;
      if (pj.q >= 2 && pj.q < 8) gq += (pj.ok ? 0.04 : 0.01) / 4;
      pj.q++; if (pj.q >= 8) co.pj = null;
    } else if (pj.k === 'bolt') {
      if (pj.q < 2) one += 0.0025 * co.rev;
      if (pj.q === 1) { pj.ok = Math.random() < 0.8; co.mBase += pj.ok ? 0.005 : -0.01; }
      pj.q++; if (pj.q >= 2) co.pj = null;
    } else if (pj.k === 'digi') {
      if (pj.q < 2) one += 0.02 * co.rev;
      if (pj.q === 1) co.mBase += 0.025;
      pj.q++; if (pj.q >= 2) co.pj = null;
    } else co.pj = null;
  }
  return { gq, one };
}
/* ---------- Gewinnverwendung: Ausschüttungsquote, Rest tilgt oder bleibt in der Kasse ---------- */
export function peAfter(co, div) {
  peInit(co); if (!(div > 0)) return div;
  const out = r2(div * clamp(co.pay, 0, 1)), rest = r2(div - out);
  if (rest > 0) {
    const t = cover(co) < 3 ? Math.min(co.debt, rest) : 0; co.debt = r2(co.debt - t); co.cash = r2(co.cash + rest - t);
    co.rb = Math.min(0.02, 0.5 * rest * 4 / Math.max(1, co.rev)); // reinvestiertes Geld: leichter Wachstumsschub im nächsten Quartal
  }
  return out;
}

/* ---------- Entscheidungen des Eigentümers ---------- */
export function peAct(A, b) {
  const co = (A.pe || []).find(c => c.id === String(b.co)); if (!co) return 'Unternehmen nicht gefunden.'; peInit(co);
  const k = String(b.k), v = b.v, me = A.kind === 'hold' ? A.name : 'dich';
  const done = msg => { ENV.note(A, `${co.name}: ${msg}`, 'up'); ENV.dirty(A); return null; };
  if (k === 'dir') {
    const d = PE_DIRS[v]; if (!d) return 'Unbekannte Ausrichtung.'; if (v === co.dir) return 'Diese Ausrichtung gilt bereits.';
    if (co.dirQ === co.qs) return 'Die Ausrichtung lässt sich einmal je Quartal ändern.';
    co.mBase += d.m - PE_DIRS[co.dir].m; co.dir = v; co.dirQ = co.qs;
    return done(`Neue Ausrichtung „${d.name}“ – ${d.desc}`);
  }
  if (k === 'pay') {
    const p = Math.round(clamp(Number(v), 0, 1) / PE_OPS.payStep) * PE_OPS.payStep; if (!isFinite(p)) return 'Ungültige Quote.';
    co.pay = +p.toFixed(2); return done(`Ausschüttungsquote ${fmt(p * 100, 0)} % – der Rest ${co.debt > 0 ? 'tilgt Schulden (bei Zinsdeckung unter 3×) oder ' : ''}bleibt in der Firmenkasse.`);
  }
  if (k === 'proj') {
    const P = PE_PROJ[v]; if (!P) return 'Unbekanntes Projekt.'; if (co.pj) return `Es läuft bereits: ${PE_PROJ[co.pj.k].name}.`;
    if (cover(co) < 1.5) return 'Gesperrt: Die Zinsdeckung liegt unter 1,5× – erst Schulden abbauen.';
    if (v === 'exp') { const c = r2(0.08 * co.rev); if (levAfter(co, c) > PE_OPS.levMax) return `Zu hoch verschuldet: Nach dem Projekt lägen die Schulden über ${PE_OPS.levMax} × EBIT. Erst Kapital einlegen oder tilgen.`; spend(co, c); co.pj = { k: v, q: 0 }; return done(`Auslandsexpansion gestartet (${fmtE(c, 0)}).`); }
    if (v === 'bolt') { const c = r2(0.15 * coEbit(co) * co.mult); if (!(c > 0)) return 'Ohne operativen Gewinn findet sich kein Kreditgeber für einen Zukauf.'; if (levAfter(co, c) > PE_OPS.levMax) return `Zu hoch verschuldet: Nach dem Zukauf lägen die Schulden über ${PE_OPS.levMax} × EBIT.`; spend(co, c); co.rev = r2(co.rev * 1.15); co.pj = { k: v, q: 0 }; return done(`Zukauf abgeschlossen (${fmtE(c, 0)}) – Umsatz +15 %.`); }
    co.pj = { k: v, q: 0 }; return done('Digitalisierung gestartet – die Kosten laufen über die nächsten zwei Quartale.');
  }
  if (k === 'ceo') {
    if (co.ceoQ !== undefined && co.qs - co.ceoQ < PE_OPS.ceoCool) return `Ein neuer CEO ist frühestens ${PE_OPS.ceoCool} Quartale nach dem letzten Wechsel möglich.`;
    const c = r2(PE_OPS.ceoCost * co.rev); if (levAfter(co, c) > PE_OPS.levMax + 0.5) return 'Zu hoch verschuldet für die Abfindung des alten Managements.';
    spend(co, c); let r = Math.random(), kk = 'strat'; for (const [id, e] of Object.entries(PE_CEOS)) { if (r < e.w) { kk = id; break; } r -= e.w; }
    const old = co.ceo && PE_CEOS[co.ceo.k]; co.mBase += PE_CEOS[kk].m - (old ? old.m : 0); co.ceo = { k: kk }; co.ceoQ = co.qs;
    return done(`Neuer CEO (Abfindung und Suche ${fmtE(c, 0)}): ${PE_CEOS[kk].name}${kk === 'flop' ? ' – leider ein Fehlgriff. Ein Wechsel ist in vier Quartalen wieder möglich.' : '.'}`);
  }
  if (k === 'carve') {
    if (co.qs < 2) return 'Ein Teilverkauf ist frühestens nach zwei Quartalen unter deiner Führung möglich.';
    if (co.carveQ !== undefined && co.qs - co.carveQ < PE_OPS.carveCool) return `Ein weiterer Teilverkauf ist frühestens ${PE_OPS.carveCool} Quartale nach dem letzten möglich.`;
    const f = PE_OPS.carve, ev = coEbit(co) * co.mult; if (!(ev > 0)) return 'Ohne operativen Gewinn findet sich kein Käufer.';
    const proceeds = r2(f * ev * (1 - PE_OPS.carveCut)), rep = r2(Math.min(proceeds, f * co.debt)), toOwner = r2(proceeds - rep), cPart = r2(co.cost * f), pnl = r2(toOwner - cPart);
    co.rev = r2(co.rev * (1 - f)); co.debt = r2(co.debt - rep); co.cost = r2(co.cost - cPart); co.carveQ = co.qs;
    A.cash += toOwner; A.realized += pnl; book(A, 'pnl', pnl, `Teilverkauf ${co.name}`);
    logHist(A, { t: M.t, id: co.id, nm: co.name, side: 'Carve-out', q: f, px: proceeds, amt: toOwner, fee: r2(f * ev * PE_OPS.carveCut), pnl });
    return done(`Carve-out: ${fmt(f * 100, 0)} % des Geschäfts für ${fmtE(proceeds, 0)} verkauft, ${fmtE(rep, 0)} Schulden getilgt, ${fmtE(toOwner, 0)} an ${me} (${pnl >= 0 ? 'Gewinn' : 'Verlust'} ${fmtE(pnl, 0)}).`);
  }
  if (k === 'repay' || k === 'inject') {
    let amt = r2(Number(v)); if (!(amt > 0)) return 'Ungültiger Betrag.';
    if (k === 'repay') { if (!(co.debt > 0)) return 'Das Unternehmen ist schuldenfrei.'; amt = Math.min(amt, co.debt); }
    const av = availCash(A, undefined, true); if (amt > av + 1e-6) return `Nicht genug freies Guthaben (verfügbar ${fmtE(Math.max(0, av), 0)}).`;
    A.cash -= amt; co.cost = r2(co.cost + amt); if (k === 'repay') co.debt = r2(co.debt - amt); else co.cash = r2(co.cash + amt);
    book(A, 'pe', -amt, `${k === 'repay' ? 'Tilgung für' : 'Kapitaleinlage in'} ${co.name}`);
    return done(k === 'repay' ? `${fmtE(amt, 0)} Schulden aus ${A.kind === 'hold' ? 'dem Holding-Guthaben' : 'deinem Guthaben'} getilgt.` : `${fmtE(amt, 0)} in die Firmenkasse eingelegt.`);
  }
  if (k === 'draw') {
    const amt = r2(Math.min(Number(v) > 0 ? Number(v) : co.cash, co.cash)); if (!(amt > 0)) return 'Die Firmenkasse ist leer.';
    if (cover(co) < 1) return 'Gesperrt: Die Zinsdeckung liegt unter 1× (Solvenzschutz).';
    co.cash = r2(co.cash - amt); A.cash += amt; book(A, 'pe', amt, `Entnahme aus ${co.name}`);
    return done(`${fmtE(amt, 0)} aus der Firmenkasse an ${me} ausgeschüttet.`);
  }
  if (k === 'refi') {
    if (!(co.debt > 0)) return 'Das Unternehmen ist schuldenfrei.';
    if (cover(co) < PE_OPS.refiCov) return `Refinanzierung erst ab einer Zinsdeckung von ${PE_OPS.refiCov}× (aktuell ${fmt(cover(co), 1)}×).`;
    if (co.spread <= PE_OPS.refiMin + 1e-9) return 'Der Zinsaufschlag ist bereits am Minimum.';
    if (co.refiQ !== undefined && co.qs - co.refiQ < PE_OPS.refiCool) return `Eine Refinanzierung ist höchstens alle ${PE_OPS.refiCool} Quartale möglich.`;
    const fee = r2(PE_OPS.refiFee * co.debt); spend(co, fee); const old = co.spread; co.spread = Math.max(PE_OPS.refiMin, co.spread - PE_OPS.refiCut); co.rate = (M.lz || 0) + co.spread; co.refiQ = co.qs;
    return done(`Refinanziert: Zinsaufschlag ${fmt(old * 100, 2)} % → ${fmt(co.spread * 100, 2)} % (Gebühr ${fmtE(fee, 0)}).`);
  }
  const pr = perkAct(A, co, k, v); if (pr) return pr.err || done(pr.ok); // Branchen-Perk, Standorte, Marke, Personal, Ereignisse (perks.js)
  return 'Unbekannte Entscheidung.';
}
export const peValueNote = co => ({ val: coValue(co), cov: cover(co) });
