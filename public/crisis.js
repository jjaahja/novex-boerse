// NOVEX Börse – Krisen als Storylines (Muster politics.js: planen → ankündigen → entscheiden): Staatsschulden-, Banken-, Währungskrise und Blasen-Platzen.
// Jede Krise hat 3 Stufen über 5–12 Tage; der Ausgang (Rettung oder Eskalation) ist geheim (M.sec.cr), öffentlich sind Stufe und Lage (M.x2.cr).
// Wirkungen: Sektor- und Einzelwert-Schocks, Ausweitung der Kreditspreads (M.x2.cs, wirkt auf Anleihen über rating.js rtLayer), Herabstufungen, Währung und
// die Marktphase (events.js startRegime: Zinswende/Rezession). Selten (eine Krise alle ~5–10 Wochen), nur Zeitvergleiche im step-Hook.
import { M, hook, byCls, addNews, setWhy, gauss, pick, clamp, pct, fmt, dayStart, MIN, DAY, WK, recomputeDerived, bumpCmd } from './engine.js';
import { SECTORS } from './data.js';
import { startRegime } from './events.js';
import { rtShock, rtSector, rtLayer } from './rating.js';

const uni = (a, b) => a + Math.random() * (b - a);
const listed = () => byCls('stock').filter(x => !x.delisted);
const sv = x => Math.sqrt(x.vol / 0.3);
function hit(x, j, why) { x.f *= Math.exp(j); x.price = x.f * Math.exp(x.tr); if (why && Math.abs(j) >= 0.004) setWhy(x, `${pct(j, 1)} – ${why}`, j); }
const secHit = (sec, j, why) => { const ids = []; for (const x of listed()) if (sec.includes(x.sector)) { hit(x, j * sv(x) * uni(0.8, 1.2), why); ids.push(x); } recomputeDerived(); return ids.sort((a, b) => b.shares * b.price - a.shares * a.price).slice(0, 4).map(x => x.id); };
const fxMove = (c, j) => { if (M.U[c]) M.U[c] *= Math.exp(j); for (const f of byCls('fx')) f.price = M.U[f.base] / M.U[f.quote]; };

export const X2_CRISES = {
  debt: { name: 'Staatsschuldenkrise', days: [0, 4, 9], desc: 'Zweifel an der Zahlungsfähigkeit südlicher Staaten' },
  bank: { name: 'Bankenkrise', days: [0, 2, 5], desc: 'Eine Großbank gerät in Liquiditätsnot' },
  ccy: { name: 'Währungskrise', days: [0, 3, 7], desc: 'Spekulanten greifen eine Währung an' },
  bubble: { name: 'Blasenbildung', days: [0, 6, 12], desc: 'Eine Branche steigt weit über ihren Wert' }
};
hook('init', () => {
  if (!M.x2) M.x2 = {}; if (!(M.x2.cs >= 1)) M.x2.cs = 1; if (M.x2.cr === undefined) M.x2.cr = null; if (!M.x2.crl) M.x2.crl = [];
  if (!M.sec) M.sec = {}; if (!M.sec.cr) M.sec.cr = { cur: null, next: M.t + Math.round(uni(20, 40)) * DAY };
});
const C = () => M.sec.cr;
function setPub(c, txt) { M.x2.cr = { k: c.k, name: X2_CRISES[c.k].name, st: c.st, n: 3, since: c.t0, txt, sev: c.sev || 0 }; }

function start(k) {
  const c = { k, t0: M.t, st: -1, truth: Math.random() < 0.6, sev: 0 };
  if (k === 'bank') { const f = listed().filter(x => x.sector === 'fin' && !x.player).sort((a, b) => b.shares * b.price - a.shares * a.price).slice(0, 8); if (!f.length) return false; c.id = pick(f).id; }
  if (k === 'ccy') c.ccy = pick(['GBP', 'JPY', 'AUD']);
  if (k === 'bubble') c.sec = pick(['tech', 'semi', 'realty']);
  C().cur = c; c.due = M.t; return true;
}
const ccyName = { GBP: 'Pfund', JPY: 'Yen', AUD: 'Australischer Dollar' };

// Eine Stufe ausführen
function stage(c, s) {
  const k = c.k, x = c.id && M.inst[c.id], X = M.x2; let title, sub, ids = [], tone = -1, eff = null;
  if (k === 'debt') {
    if (s === 0) { X.cs = Math.max(X.cs, 1.6); ids = ['HISP31', 'LOMB33']; secHit(['fin'], -0.012, 'Sorgen um Staatsanleihen'); title = 'Renditen südeuropäischer Staatsanleihen schießen nach oben'; sub = 'Anleger zweifeln an der Schuldentragfähigkeit von Hispalia und Lombardia. Banken mit Staatsanleihen in den Büchern stehen unter Druck.'; eff = -0.012; }
    else if (s === 1) { X.cs = Math.max(X.cs, 2.4); rtShock('S:LOMB', -2, 'Zweifel an der Schuldentragfähigkeit'); rtShock('S:HISP', -1); ids = secHit(['fin', 'realty'], -0.035, 'Staatsschuldenkrise'); fxMove('EUR', -0.025); bumpCmd('GOLD', 1.03); title = 'Schuldenkrise verschärft sich: Ratingagenturen werten Lombardia und Hispalia ab'; sub = 'Banken, Immobilien und der Euro fallen, Gold und deutsche Bundesanleihen sind als sicherer Hafen gefragt.'; eff = -0.035; rtSector('fin', 1); }
    else if (c.truth) { X.cs = 1.3; ids = secHit(['fin', 'realty'], 0.04, 'Rettungsschirm'); fxMove('EUR', 0.02); title = 'Rettungsschirm beschlossen: EZB kauft Staatsanleihen'; sub = 'Die Zentralbank sichert die Finanzierung der Krisenstaaten zu. Die Spreads sinken, Banken erholen sich.'; tone = 1; eff = 0.04; }
    else { X.cs = 3.2; rtShock('S:LOMB', -2, 'Rettungsverhandlungen gescheitert'); ids = secHit(['fin', 'realty', 'auto', 'ind'], -0.045, 'Schuldenkrise eskaliert'); fxMove('EUR', -0.04); title = 'Rettungsgespräche gescheitert: Schuldenkrise eskaliert'; sub = 'Die Märkte rechnen mit Umschuldungen. Die Rezessionsangst wächst.'; eff = -0.045; startRegime('rec'); }
  } else if (k === 'bank') {
    const nm = x ? x.name : 'Großbank';
    if (s === 0) { X.cs = Math.max(X.cs, 1.4); if (x) hit(x, -0.08, 'Liquiditätsgerüchte'); ids = [c.id].concat(secHit(['fin'], -0.015, 'Sorgen um die Banken')); title = `Gerüchte um Liquiditätsengpass bei ${nm}`; sub = 'Kunden und Geschäftspartner ziehen Gelder ab. Das Institut spricht von „unbegründeten Spekulationen“.'; eff = -0.08; }
    else if (s === 1) { X.cs = Math.max(X.cs, 2); if (x) hit(x, -0.15, 'Bank Run'); ids = [c.id].concat(secHit(['fin'], -0.03, 'Bankenkrise')); rtSector('fin', 1.5); title = `Bank Run bei ${nm}: Einleger räumen Konten`; sub = 'Die Aufsicht prüft Notmaßnahmen. Andere Banken verlieren aus Ansteckungsangst, Firmenanleihen werden teurer.'; eff = -0.15; }
    else if (c.truth) { X.cs = 1.3; if (x) hit(x, 0.2, 'Rettung'); ids = [c.id].concat(secHit(['fin'], 0.02, 'Rettung der Bank')); title = `Rettung: Staat und Großbanken stützen ${nm}`; sub = 'Eine Garantie beruhigt die Märkte. Die Aktie erholt sich kräftig.'; tone = 1; eff = 0.2; }
    else { X.cs = 2.8; if (x) hit(x, -0.3, 'Zusammenbruch'); ids = [c.id].concat(secHit(['fin', 'realty'], -0.04, 'Bankenkrise eskaliert')); title = `${nm} bricht zusammen: Abwicklung durch die Aufsicht`; sub = 'Die Aktionäre werden herangezogen, Kreditspreads springen. Die Wirtschaft rutscht in eine Rezession.'; eff = -0.3; startRegime('rec'); }
  } else if (k === 'ccy') {
    const cc = c.ccy, nm = ccyName[cc];
    if (s === 0) { fxMove(cc, -0.04); ids = byCls('fx').filter(f => f.base === cc || f.quote === cc).slice(0, 2).map(f => f.id); title = `Spekulanten greifen ${nm} an`; sub = 'Die Währung verliert innerhalb von Stunden spürbar an Wert. Die Notenbank beobachtet die Lage.'; eff = -0.04; }
    else if (s === 1) { fxMove(cc, -0.06); if (M.fr && M.fr[cc] !== undefined) M.fr[cc] = clamp(M.fr[cc] + 0.015, 0, 0.12); ids = byCls('fx').filter(f => f.base === cc || f.quote === cc).slice(0, 2).map(f => f.id); X.cs = Math.max(X.cs, 1.3); title = `${nm} im freien Fall: Notenbank erhöht den Zins auf ${fmt((M.fr[cc] || 0) * 100, 1)} %`; sub = 'Importpreise steigen, Kapital flieht. Zinserhöhungen sollen die Abwertung bremsen.'; eff = -0.06; }
    else if (c.truth) { fxMove(cc, 0.05); ids = byCls('fx').filter(f => f.base === cc || f.quote === cc).slice(0, 2).map(f => f.id); title = `Gemeinsame Intervention stabilisiert ${nm}`; sub = 'Zentralbanken stützen die Währung mit Milliarden. Ein Teil der Verluste wird wettgemacht.'; tone = 1; eff = 0.05; }
    else { fxMove(cc, -0.05); M.infl = clamp(M.infl + 0.6, -1, 12); secHit(['cons', 'ind'], -0.02, 'Währungskrise'); ids = byCls('fx').filter(f => f.base === cc || f.quote === cc).slice(0, 2).map(f => f.id); title = `Währungskrise: ${nm} wertet weiter ab – Inflationsschub droht`; sub = 'Die Intervention bleibt aus; Importe verteuern sich, Konsum und Industrie leiden.'; eff = -0.05; }
  } else if (k === 'bubble') {
    const sn = SECTORS[c.sec];
    if (s === 0) { ids = secHit([c.sec], 0.06, 'Rallye'); title = `${sn}: Rallye treibt Bewertungen auf Rekordhoch`; sub = 'Anleger kaufen aus Angst, etwas zu verpassen. Mahner sehen eine Blase, bisher läuft der Trend weiter.'; tone = 1; eff = 0.06; }
    else if (s === 1) { ids = secHit([c.sec], 0.05, 'Spekulation'); rtSector(c.sec, 0.5); title = `${sn}: Warnungen vor einer Blase häufen sich`; sub = 'Kurs-Gewinn-Verhältnisse weit über dem Normalmaß, Kleinanleger kaufen auf Kredit. Wann es kippt, weiß niemand.'; eff = 0.05; }
    else if (c.truth) { ids = secHit([c.sec], -0.22, 'Blase geplatzt'); rtSector(c.sec, 2); title = `${sn}: Blase platzt – Kursrutsch auf breiter Front`; sub = 'Gewinnmitnahmen schlagen in Panik um. Kredit-Käufer werden zum Verkauf gezwungen, die Zinsen am Markt steigen.'; eff = -0.22; X.cs = Math.max(X.cs, 1.7); startRegime('hike'); }
    else { ids = secHit([c.sec], -0.05, 'Sanfte Korrektur'); title = `${sn}: Sanfte Korrektur statt Absturz`; sub = 'Die Bewertungen normalisieren sich, ohne dass der Markt kippt.'; tone = 0; eff = -0.05; }
  }
  addNews(title, tone, ids.filter(Boolean), { cat: 'macro', eff, sub: sub + (s < 2 ? ' Wie es ausgeht, ist offen.' : '') });
  c.sev = s + 1; setPub(c, title); recomputeDerived(); rtLayer();
}
hook('gap', () => {
  const S = C(); if (!S || S.cur || M.t < S.next || Math.random() > 0.3) return;
  const k = pick(Object.keys(X2_CRISES)); if (start(k)) { S.next = M.t + Math.round(uni(40, 75)) * DAY; }
  // wenn die Krise nicht startete (kein Ziel), bleibt next bestehen und es wird morgen erneut versucht
});
hook('step', () => {
  const c = M.sec && M.sec.cr && M.sec.cr.cur; if (!c) return;
  if (M.t < c.due) return; const s = c.st + 1;
  stage(c, s); c.st = s;
  if (s >= 2) { M.sec.cr.cur = null; M.x2.crl.unshift({ t: M.t, k: c.k, n: X2_CRISES[c.k].name, ok: c.truth }); if (M.x2.crl.length > 8) M.x2.crl.length = 8; M.x2.cr = Object.assign({}, M.x2.cr, { done: 1, ok: c.truth }); }
  else c.due = c.t0 + X2_CRISES[c.k].days[s + 1] * DAY;
});
// Kreditspreads klingen nach der Krise täglich ab
hook('open', () => {
  const X = M.x2; if (!X) return;
  if (X.cs > 1.001 && !(M.sec.cr && M.sec.cr.cur)) { X.cs = 1 + (X.cs - 1) * 0.88; if (X.cs < 1.01) X.cs = 1; rtLayer(); }
  if (X.cr && X.cr.done && M.t - X.cr.since > 14 * DAY) X.cr = null;
});
// Admin: Krise starten oder beenden
export function crisisStart(k) { if (!X2_CRISES[k]) return 'Unbekannte Krise.'; if (M.sec.cr.cur) return 'Es läuft bereits eine Krise.'; return start(k) ? null : 'Kein passendes Ziel.'; }
export function crisisEnd() { const S = M.sec.cr; S.cur = null; M.x2.cr = null; M.x2.cs = 1; rtLayer(); return null; }
export const CRISIS_KEYS = () => Object.entries(X2_CRISES).map(([k, c]) => ({ k, name: c.name }));
