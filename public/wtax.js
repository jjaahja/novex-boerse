// NOVEX – Vermögenssteuer auf das freie Verrechnungskonto (Update „Kapital“, Phase 1).
// Besteuert wird NUR das Guthaben auf dem Verrechnungskonto (A.cash > 0, auch das einer Holding) – nicht Depot, Firmen, Bank, Festgeld oder Fremdwährung.
// Der Freibetrag hängt am Medianvermögen aller Spieler (M.wt.med, einmal je Handelstag berechnet): wächst die Spielerschaft insgesamt,
// wächst die Grenze mit; ein einzelner Milliardär verschiebt den Median nicht. Oberhalb des Freibetrags gilt eine progressive Staffel
// in Vielfachen des Medians (Sätze pro Jahr). Die Steuer läuft täglich auf (A.wt.acc) und wird mit dem Wochenwechsel abgebucht;
// der Ertrag fließt in die Zentralbank-Reserve (ENV.collect). Politik: Sinkt M.pol.tax (Steuersenkung 30 → 25), sinken auch die Sätze entsprechend.
// Kosten je Tag: eine Schleife über alle Konten (ca. 30) – keine Rechnung im Tick.
import { M, ENV, hook, totals, book, r2, fmtE, dayStart } from './engine.js';

export const WTAX = {
  // [ab Vielfachem des Medians, Satz p. a.] – die Staffel gilt für den Teil des Guthabens, der in die Stufe fällt
  brackets: [[3, 0.01], [10, 0.03], [50, 0.06], [500, 0.10]],
  floor: 1e6,          // der Median zählt nie weniger als das Startkapital (kleine Spielerschaft / Krise)
  maxShare: 0.5,       // je Abrechnung höchstens die Hälfte des Guthabens
  minPay: 100,         // Kleinstbeträge werden mitgeführt
  base: 30             // Referenz für M.pol.tax (Standard 30 %)
};
const median = a => { if (!a.length) return 0; a.sort((x, y) => x - y); const h = a.length >> 1; return a.length % 2 ? a[h] : (a[h - 1] + a[h]) / 2; };
// Steuer p. a. auf ein Guthaben bei gegebenem Median (reine Funktion, wird auch von Simulation und Anzeige genutzt)
export function wtaxYear(cash, med, mult = 1) {
  if (!(cash > 0) || !(med > 0)) return 0;
  const b = WTAX.brackets; let t = 0;
  for (let i = 0; i < b.length; i++) {
    const lo = b[i][0] * med, hi = i + 1 < b.length ? b[i + 1][0] * med : Infinity;
    if (cash > lo) t += (Math.min(cash, hi) - lo) * b[i][1];
  }
  return t * mult;
}
// Bemessungsgrundlage: freies Guthaben, Festgeld und die eigene Einlage in der Gildenkasse
export const wtaxBase = A => Math.max(0, A.cash) + (A.deps || []).reduce((s, d) => s + d.amt, 0) + (ENV.gdVal ? ENV.gdVal(A) : 0);
export const wtaxMult = () => (M.pol && M.pol.tax > 0 ? M.pol.tax / WTAX.base : 1);
export const wtaxMed = () => (M.wt && M.wt.med > 0 ? M.wt.med : WTAX.floor);
export const wtaxFree = () => wtaxMed() * WTAX.brackets[0][0];
// Anzeige: Freibetrag, Satz der obersten betroffenen Stufe, Steuer p. a. und je Tag, aufgelaufener Betrag
export function wtaxInfo(A) {
  const med = wtaxMed(), mult = wtaxMult(), cash = wtaxBase(A), year = wtaxYear(cash, med, mult);
  let rate = 0; for (const [m, r] of WTAX.brackets) if (cash > m * med) rate = r * mult;
  return { med, free: wtaxFree(), cash, year, day: year / 365, rate, acc: A.wt ? A.wt.acc || 0 : 0, over: Math.max(0, cash - wtaxFree()) };
}

// Einmal je Handelstag bei Börseneröffnung (nur Server): Median neu bestimmen, Steuer auflaufen lassen; Wochenwechsel: abbuchen
hook('open', days => {
  if (!ENV.srv) return;
  const day = dayStart(M.t); if (M.wt && M.wt.d === day) return;
  const W = M.wt || (M.wt = { med: WTAX.floor, d: 0, tot: 0 }); W.d = day;
  const tots = []; for (const A of ENV.accounts()) if (A.kind !== 'hold' && A.agg) { const T = totals(A).total; if (isFinite(T)) tots.push(T); }
  W.med = Math.max(WTAX.floor, median(tots));
  const mult = wtaxMult(), d = Math.max(1, Math.min(7, days || 1));
  for (const A of ENV.accounts()) {
    if (!A.agg) continue;
    const wt = A.wt || (A.wt = { acc: 0, w: M.week });
    const base = wtaxBase(A); if (base > 0) wt.acc += wtaxYear(base, W.med, mult) * d / 365;
    if (wt.w !== M.week) { // neue Woche: fällige Steuer abbuchen
      wt.w = M.week;
      const due = r2(Math.min(wt.acc, Math.max(0, A.cash) * WTAX.maxShare));
      if (due >= WTAX.minPay) {
        A.cash -= due; wt.acc = r2(Math.max(0, wt.acc - due)); book(A, 'tax', -due, 'Vermögenssteuer auf Guthaben');
        if (ENV.collect) ENV.collect(due); W.tot = r2((W.tot || 0) + due);
        ENV.note(A, `Vermögenssteuer: −${fmtE(due, 0)} auf Verrechnungskonto, Festgeld und Gildeneinlage (Freibetrag ${fmtE(W.med * WTAX.brackets[0][0], 0)}). Geld arbeiten zu lassen lohnt sich.`, 'dn', 'money');
      } else if (!(wt.acc > 0)) wt.acc = 0;
      ENV.dirty(A);
    }
  }
});
