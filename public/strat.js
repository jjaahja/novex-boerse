/* Options-Strategien (Phase 4) als Bündel einzelner Optionsscheine: Straddle, Strangle, Strap, Strip.
   Jedes Bündel besteht aus zwei Long-Positionen (Call + Put) auf denselben Basiswert und Laufzeit; Budget wird nach Gewicht geteilt.
   Reiner Aufbau über openDeriv – keine eigene Bewertung. Schlägt das zweite Bein fehl, wird das erste wieder geschlossen.
   Short-Strategien (Spreads, Collar, Covered Call) brauchen Leerverkauf von Optionen und sind noch nicht enthalten. */
import { M, openDeriv, closeDeriv, strikeList, EXPIRIES, isUnd } from './engine.js';

const okNum = v => typeof v === 'number' && isFinite(v) && v > 0 && v <= 1e15;
export const OS_KINDS = {
  straddle: { n: 'Straddle', x: 'Call und Put am Geld: Gewinn bei einem großen Kurssprung in beide Richtungen. Kostet Prämie, verliert bei Stillstand.', k: [[4, 'C', 1], [4, 'P', 1]] },
  strangle: { n: 'Strangle', x: 'Call 5 % über, Put 5 % unter dem Kurs: günstiger als der Straddle, braucht aber einen größeren Sprung.', k: [[5, 'C', 1], [3, 'P', 1]] },
  strap: { n: 'Strap', x: 'Zwei Teile Call, ein Teil Put am Geld: Wette auf Bewegung mit Hang nach oben.', k: [[4, 'C', 2], [4, 'P', 1]] },
  strip: { n: 'Strip', x: 'Zwei Teile Put, ein Teil Call am Geld: Wette auf Bewegung mit Hang nach unten.', k: [[4, 'C', 1], [4, 'P', 2]] }
};
export function osQuote(kind, und, exp) {
  const S = OS_KINDS[kind], u = M.inst[und]; if (!S || !isUnd(u)) return null;
  const ks = strikeList(u); return { name: S.n, legs: S.k.map(([i, cp, w]) => ({ cp, K: ks[Math.min(i, ks.length - 1)], w })), exp: EXPIRIES[exp] && EXPIRIES[exp].l };
}
export function osOpen(A, d) {
  const q = osQuote(d.kind, d.und, d.exp); if (!q) return 'Unbekannte Strategie oder ungültiger Basiswert.';
  if (!okNum(d.budget)) return 'Bitte einen Anlagebetrag eingeben.';
  if (!EXPIRIES[d.exp]) return 'Ungültige Laufzeit.';
  const tw = q.legs.reduce((s, l) => s + l.w, 0), opened = [];
  for (const l of q.legs) {
    const before = new Set(A.derivs.map(p => p.pid));
    const err = openDeriv(A, { kind: 'opt', und: d.und, cp: l.cp, exp: d.exp, K: l.K, budget: Math.floor(d.budget * l.w / tw * 100) / 100 });
    if (err) { for (const pid of opened) closeDeriv(A, pid, 1, 'Strategie abgebrochen'); return `${q.name} nicht eröffnet: ${err}`; }
    const np = A.derivs.find(p => !before.has(p.pid)); if (np) opened.push(np.pid);
  }
  return null;
}
