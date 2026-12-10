// NOVEX – Leerverkäufe: Leihgebühr, Rückruf der Leihe, Leihpool, Frühwarnung. Buchung und Marge stehen in engine.js, Zwangseindeckung in credit.js.
import { M, ENV, hook, I, book, r2, fmt, fmtE, fmtQty, lendRate, lendUtil, shortLock, shortValue, lombardValue, executeMarket, settleShort, isHalted } from './engine.js';

export const LEND = { days: 252, recall: 0.1, recallFrom: 0.7, warn: 0.15 };
// Leihgebühr: täglich zum Börsenschluss (Zinssatz p. a. / 252) an die Reserve. Rückruf: bei knappem Leihpool kann der Verleiher die Aktien zurückfordern.
hook('close', () => {
  for (const A of ENV.accounts()) {
    if (!A.shorts) continue; let ch = false;
    for (const id of Object.keys(A.shorts)) {
      const x = I(id), s = A.shorts[id]; if (!x || x.delisted) { settleShort(A, id, x && x.delisted && x.delisted.P || (x ? x.price : 0), 'Eindeckung (Delisting)'); ch = true; continue; }
      const amt = r2(s.q * x.price * lendRate(x) / LEND.days); if (amt > 0) { A.cash -= amt; s.fee = r2((s.fee || 0) + amt); book(A, 'lend', -amt, `Leihgebühr ${x.name}`); ENV.fee(amt); ch = true; }
      const u = lendUtil(x); if (u > LEND.recallFrom && Math.random() < LEND.recall * (u - LEND.recallFrom) / (1 - LEND.recallFrom)) {
        settleShort(A, id, x.price * 1.01, 'Rückruf der Leihe'); ch = true;
        ENV.note(A, `Rückruf: Der Verleiher fordert deine ${x.name}-Aktien zurück. Deine Position wurde zum Schlusskurs (+1 %) eingedeckt.`, 'dn', 'risk'); }
    }
    if (A.shorts && !Object.keys(A.shorts).length) delete A.shorts;
    if (ch) ENV.dirty(A);
  }
});
// Leihpool zur Eröffnung aus den Konten neu aufbauen (selbstheilend, eine Schleife)
hook('open', () => { const sl = {}; for (const A of ENV.accounts()) if (A.shorts) for (const id in A.shorts) sl[id] = +((sl[id] || 0) + A.shorts[id].q).toFixed(6); M.sl = sl; });
// Frühwarnung je 15-Minuten-Marke: wenig Puffer bis zur Zwangseindeckung
hook('mark', A => {
  if (!A.shorts) { if (A.shw) A.shw = undefined; return; }
  const shv = shortValue(A); if (!(shv > 0)) return; const free = A.cash - shortLock(A) + lombardValue(A), r = free / shv;
  if (r < LEND.warn && !A.shw) { A.shw = 1; ENV.note(A, `Leerverkäufe: Nur noch ${fmtE(Math.max(0, free), 0)} Puffer bis zur Zwangseindeckung. Decke teilweise ein oder zahle Guthaben ein.`, 'dn', 'risk'); ENV.dirty(A); }
  else if (r > 2 * LEND.warn && A.shw) { A.shw = undefined; ENV.dirty(A); }
});
// Dividende: Leerverkäufer zahlen sie an den Verleiher (Dividendenausgleich)
export function shortDividend(x, dps, q) {
  for (const A of ENV.accounts()) { const s = A.shorts && A.shorts[x.id]; if (!s) continue; const amt = r2(s.q * dps); if (!(amt >= 0.01)) continue;
    A.cash -= amt; book(A, 'div', -amt, `Dividendenausgleich ${x.name} ${q} (Leerverkauf)`);
    ENV.note(A, `Dividendenausgleich: Als Leerverkäufer zahlst du die Dividende von ${x.name} an den Verleiher (−${fmtE(amt)}).`, 'dn'); ENV.dirty(A); }
}
// Kapitalerhöhung: Der Kursabschlag (Wert des Bezugsrechts) steht dem Verleiher zu
export function shortRights(x, perShare, txt) {
  for (const A of ENV.accounts()) { const s = A.shorts && A.shorts[x.id]; if (!s) continue; const amt = r2(s.q * perShare); if (!(amt >= 0.01)) continue;
    A.cash -= amt; book(A, 'corp', -amt, `Ausgleich Bezugsrecht ${x.name} (Leerverkauf)`);
    ENV.note(A, `${txt}: Als Leerverkäufer gleichst du den Wert des Bezugsrechts aus (−${fmtE(amt)}).`, 'dn'); ENV.dirty(A); }
}
// Übernahme / Squeeze-out / Liquidation: Leerverkäufe werden zum Abfindungspreis eingedeckt
// liq: Liquidation (Insolvenz einer börsennotierten Holding) statt Übernahme
export function shortTakeover(x, P, liq) { for (const A of ENV.accounts()) if (A.shorts && A.shorts[x.id]) { settleShort(A, x.id, P, liq ? 'Eindeckung (Liquidation)' : 'Eindeckung (Übernahme)'); ENV.note(A, liq ? `${x.name} wurde liquidiert und eingestellt – deine Leerverkaufsposition wurde zu ${fmt(P, 2)} € eingedeckt.` : `${x.name} wurde übernommen – deine Leerverkaufsposition wurde zu ${fmt(P, 2)} € eingedeckt.`, liq ? 'up' : 'dn'); } }
// Anbindung ohne Import-Zyklus: events.js, corp.js und ma.js rufen über ENV (optional) – hier einmalig registriert
Object.assign(ENV, { shortDiv: shortDividend, shortRights, shortTakeover }); // setEnv mischt nur zusammen – die Einträge bleiben erhalten
