// NOVEX – Einmalige Geld-Migration „×100“ (Update „Kapital“, Phase 1). Wird nur vom Worker beim Laden aufgerufen (nie im Browser).
// Altkonten bleiben reich: Bargeld, Festgeld, Fremdwährung, Firmenkassen, Startup-Kasse und Sparpläne werden einmalig ×100 genommen,
// Wertpapier-Stückzahlen NICHT (der Aktienmarkt wächst nicht mit). Schulden bleiben unverändert (Lombard, Unternehmenskredit, Privatkredite):
// Sie hängen an Sicherheiten, die nicht skaliert werden; mitskaliert würden sie sofort einen Margin Call auslösen.
// Der Vermögenssprung wird wie eine Einzahlung gebucht (extFlow, week.flow), damit Rendite, Wochenliga und Duelle unberührt bleiben.
// Luxusgüter haben ab jetzt ×100-Preise; der Wertzuwachs zählt ebenfalls als Einzahlung, nicht als Rendite.
import { M, totals, extFlow, luxValue, r2 } from './engine.js';

export const MIG_X = 100;
export const MIG_VER = 1;    // Version der Konto-Migration (A.mig)
export const BANK_MIG_VER = 1; // Version der Zentralbank-Migration (bank.mig)

const sc = (o, k) => { if (o && typeof o[k] === 'number' && o[k] > 0) o[k] = r2(o[k] * MIG_X); };

// Gibt true zurück, wenn das Konto verändert wurde
export function migrateAccount(A) {
  if (!A || !A.agg || (A.mig || 0) >= MIG_VER) return false;
  const T0 = totals(A).total, lux0 = luxValue(A) / MIG_X; // Luxus: Wert vor der Preisumstellung (Preise sind bereits ×100)
  const pre = T0 - luxValue(A) + lux0;
  if (A.cash > 0) A.cash = r2(A.cash * MIG_X); // negatives Guthaben = Wertpapierkredit: unverändert
  sc(A, 'intAcc'); sc(A, 'start');
  for (const d of A.deps || []) sc(d, 'amt');
  for (const c in A.fxc || {}) { sc(A.fxc, c); sc(A.fxCost, c); sc(A.fxAcc, c); }
  for (const co of A.pe || []) sc(co, 'cash');
  if (A.venture && A.venture.status !== 'failed') sc(A.venture, 'cash');
  for (const pl of A.plans || []) sc(pl, 'amt');
  if (A.xf) { A.xf = { day: 0, sum: 0, n: 0 }; }
  A.mig = MIG_VER;
  const X = totals(A).total - pre; // Zuwachs durch die Migration
  if (A.tw && isFinite(X) && Math.abs(X) > 0.005) { extFlow(A, X); if (A.week) A.week.flow += X; }
  return true;
}

// Zentralbank (Reserve, Treuhand, Statistik) und offene Duell-Einsätze im Markt
export function migrateBank(b) {
  if (!b || (b.mig || 0) >= BANK_MIG_VER) return false;
  for (const k of ['initial', 'reserve', 'escrow', 'minted', 'paid', 'fees', 'losses']) if (typeof b[k] === 'number') b[k] = r2(b[k] * MIG_X);
  if (b.cas) for (const k of ['tot', 'day']) if (typeof b.cas[k] === 'number') b.cas[k] = r2(b.cas[k] * MIG_X);
  for (const l of b.league || []) { if (typeof l.pool === 'number') l.pool = r2(l.pool * MIG_X); for (const r of l.results || []) sc(r, 'prize'); if (l.an) sc(l.an, 'prize'); }
  b.mig = BANK_MIG_VER; return true;
}
export function migrateMarket() {
  if (!M || (M.mig || 0) >= MIG_VER) return false;
  if (M.du) for (const d of M.du.list || []) sc(d, 's'); // Duell-Einsätze liegen in Treuhand (bereits vom Konto abgebucht)
  M.mig = MIG_VER; return true;
}
