/* Krypto-Klasse (Phase 4): sechs Coins als Instrumente der Klasse 'cmd' mit Marker cy:1 und eigener Sektorgruppe 'crypto'.
   Dadurch laufen Kursmodell, Historie, Orderbuch, Migration (buildMissing) und Depotbewertung ohne Sonderlogik.
   Eigene Dynamik: hohe Vola, niedrige Marktkorrelation (beta ~0.1-0.25), Regulierungs-Storyline (Gerücht → Entscheidung), Hack-Ereignisse.
   Alle Exporte tragen das Präfix cy*. */
import { M, hook, addNews, setWhy, gauss, pick, clamp, pct, dayStart, DAY, WK, recomputeDerived } from './engine.js';
import { CMDS, CSECT, CMDNEWS } from './data.js';

CSECT.crypto = 'Krypto';
export const CY_COINS = [
  ['BTC', 'Bitcoin', 'Coin', 68000, 0.65, 0.18, 'crypto', 30, 0.0003, 'Der Platzhirsch unter den Kryptowährungen. Knappes Angebot, enorme Schwankungen, kaum Gleichlauf mit Aktien.'],
  ['ETH', 'Ether', 'Coin', 3400, 0.80, 0.22, 'crypto', 14, 0.0004, 'Treibstoff der größten Smart-Contract-Plattform. Schwankt stärker als Bitcoin.'],
  ['SOL', 'Solara', 'Coin', 165, 1.05, 0.25, 'crypto', 3, 0.0007, 'Schnelle Blockchain mit lebhafter Entwicklergemeinde – und regelmäßigen Ausfällen.'],
  ['XRP', 'Ripplon', 'Coin', 0.62, 0.90, 0.15, 'crypto', 2.5, 0.0008, 'Zahlungsnetzwerk für Banken; stark von Gerichtsverfahren und Regulierern abhängig.'],
  ['DOGE', 'Dogefant', 'Coin', 0.16, 1.25, 0.12, 'crypto', 1.2, 0.0012, 'Ursprünglich ein Scherz, heute ein Stimmungsbarometer für Kleinanleger-Fieber.'],
  ['ADA', 'Cardion', 'Coin', 0.45, 1.00, 0.20, 'crypto', 0.8, 0.0012, 'Wissenschaftlich geplante Blockchain mit treuer Fangemeinde und langsamer Entwicklung.']
];
export const CY_IDS = CY_COINS.map(c => c[0]);
for (const c of CY_COINS) if (!CMDS.some(d => d[0] === c[0])) CMDS.push(c);
Object.assign(CMDNEWS, {
  BTC: [['Großer Vermögensverwalter legt Bitcoin-Fonds auf', 'Bitcoin-Halving rückt näher – Kurs zieht an'], ['Walle verschiebt große Bitcoin-Bestände an Börsen', 'Gewinnmitnahmen bei Bitcoin']],
  ETH: [['Netzwerk-Update senkt Gebühren bei Ether', 'Neue Anwendungen treiben Ether-Nachfrage'], ['Ether-Staking-Welle löst Verkäufe aus', 'Gebührenstreit verunsichert Ether-Anleger']],
  SOL: [['Solara gewinnt große Zahlungsplattform als Partner', 'Entwickler strömen zur Solara-Blockchain'], ['Netzwerkausfall bei Solara', 'Solara-Gründer verkauft Coins']],
  XRP: [['Ripplon-Netzwerk von weiterer Großbank genutzt', 'Gericht entscheidet zugunsten von Ripplon'], ['Aufsicht prüft Ripplon-Zahlungsnetzwerk', 'Großinhaber verkaufen Ripplon']],
  DOGE: [['Meme-Welle treibt Dogefant', 'Prominenter Fürsprecher lobt Dogefant'], ['Meme-Hype ebbt ab, Dogefant fällt', 'Anleger flüchten aus Dogefant']],
  ADA: [['Cardion-Entwickler liefern lange erwartetes Update', 'Neue Börsennotierung für Cardion'], ['Update bei Cardion verzögert sich erneut', 'Cardion-Stiftung verkauft Coins']]
});
const bump = (id, j) => { const x = M.inst[id]; if (!x) return; x.f *= Math.exp(j); x.price = x.f * Math.exp(x.tr); setWhy(x, `${pct(j, 1)} – Krypto-Nachricht`, j); };
const coins = () => CY_IDS.filter(id => M.inst[id]);
const uni = (a, b) => a + Math.random() * (b - a);
hook('init', () => { if (!M.x2) M.x2 = { el: null, elog: [] }; if (!M.sec) M.sec = {}; if (!M.sec.cy) M.sec.cy = { reg: null }; if (M.x2.cyReg === undefined) M.x2.cyReg = null; });

/* ---------- Regulierung: Gerücht → Entscheidung (Martingal: erwarteter Kurs gleich) ---------- */
const REG = {
  ban: { rumor: 'Gerücht: Regierung erwägt Verbot für Krypto-Handel', yes: 'Krypto-Verbot beschlossen – Handel stark eingeschränkt', no: 'Krypto-Verbot vom Tisch – Aufsicht setzt auf Regeln statt Verbote', sg: -1, mag: [0.14, 0.26] },
  appr: { rumor: 'Gerücht: Aufsicht will Krypto-Fonds zulassen', yes: 'Krypto-Fonds zugelassen – Großanleger steigen ein', no: 'Zulassung von Krypto-Fonds abgelehnt', sg: 1, mag: [0.12, 0.22] },
  tax: { rumor: 'Gerücht: Neue Steuer auf Krypto-Gewinne geplant', yes: 'Krypto-Steuer beschlossen – Anleger verkaufen', no: 'Krypto-Steuer gekippt – Erleichterung am Markt', sg: -1, mag: [0.06, 0.12] }
};
function regulation() {
  const S = M.sec.cy; if (S.reg) return;
  const k = pick(Object.keys(REG)), r = REG[k], p = Math.round(uni(0.3, 0.7) * 20) / 20, mag = uni(r.mag[0], r.mag[1]) * r.sg;
  S.reg = { k, p, mag, truth: Math.random() < p, due: dayStart(M.t) + (1 + Math.floor(Math.random() * 3)) * DAY + 10 * 60 * 60000 };
  M.x2.cyReg = { k, p, txt: r.rumor, since: M.t, due: S.reg.due, st: 'rumor' };
  for (const id of coins()) bump(id, p * mag * (0.7 + 0.6 * Math.random()) * (id === 'BTC' ? 0.7 : 1));
  recomputeDerived();
  addNews(`${r.rumor} (${Math.round(p * 100)} % Wahrscheinlichkeit)`, r.sg, 'BTC', { cat: 'politics', rumor: true, p, sub: 'Unbestätigt. Der Krypto-Markt preist die Wahrscheinlichkeit bereits ein.' });
}
function resolve() {
  const S = M.sec.cy, g = S.reg; if (!g || M.t < g.due) return;
  const r = REG[g.k], mv = g.truth ? (1 - g.p) * g.mag : -g.p * g.mag;
  for (const id of coins()) bump(id, mv * (0.7 + 0.6 * Math.random()) * (id === 'BTC' ? 0.7 : 1));
  recomputeDerived();
  const txt = g.truth ? r.yes : r.no, tone = (g.truth ? 1 : -1) * r.sg;
  addNews(txt, tone, 'BTC', { cat: 'politics', eff: mv, sub: `Krypto-Werte reagieren mit etwa ${pct(mv, 1)}.` });
  M.x2.cyReg = { k: g.k, p: g.p, txt, since: M.t, st: 'done', ok: g.truth }; S.reg = null;
}
/* ---------- Hack einer Börse/eines Netzwerks: starker Einbruch beim betroffenen Coin, leichter Sog bei allen, Teilerholung ---------- */
function hack() {
  const id = pick(coins().filter(i => i !== 'BTC')), x = M.inst[id], j = -uni(0.14, 0.32);
  bump(id, j); for (const o of coins()) if (o !== id) bump(o, j * uni(0.08, 0.2));
  recomputeDerived();
  (M.sec.cy.rebound || (M.sec.cy.rebound = [])).push({ id, j: -j * 0.35, due: dayStart(M.t) + 3 * DAY });
  addNews(`Hackerangriff auf ${x.name}-Netzwerk – Millionen Coins gestohlen`, -1, id, { cat: 'company', eff: j, sub: `${x.name} bricht um etwa ${pct(j, 0)} ein; Anleger fürchten weitere Lücken.` });
}
function upside() {
  const id = pick(coins()), x = M.inst[id], j = uni(0.07, 0.18);
  bump(id, j); recomputeDerived();
  addNews(pick([`Großinvestor baut Position in ${x.name} auf`, `Börse nimmt ${x.name}-Futures ins Programm`, `${x.name}-Fieber unter Kleinanlegern`]), 1, id, { cat: 'macro', eff: j, sub: `${x.name} steigt um etwa ${pct(j, 0)}.` });
}
hook('gap', () => {
  const S = M.sec.cy; if (!S) return;
  resolve();
  for (const r of [...(S.rebound || [])]) if (M.t >= r.due) { bump(r.id, r.j); S.rebound.splice(S.rebound.indexOf(r), 1); }
  if (!S.reg && Math.random() < 0.05 * WK) regulation();
  if (Math.random() < 0.025 * WK) hack();
  if (Math.random() < 0.05 * WK) upside();
});
// Admin: Ereignisse sofort auslösen
export function cyAdmin(what) { if (what === 'hack') hack(); else if (what === 'reg') regulation(); else if (what === 'resolve') { if (M.sec.cy.reg) M.sec.cy.reg.due = 0; resolve(); } else if (what === 'up') upside(); else return 'Unbekannt'; return null; }
