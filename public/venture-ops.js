// NOVEX Börse – Startup 5.0: reine Spielregeln für den Gründer-Alltag (Aufgaben-Queue, Extra-Schichten),
// die Wochen-Agenda (OKR-Karten), Pipeline/Kanäle/Betrieb, Krisen-Ketten, Board-Stimmen und Expansion.
// Keine eigenen Zustände – Browser und Worker rechnen identisch.
import { clamp } from './engine.js';

/* ---------- Gründer-Alltag: täglich nachgefüllte Ein-Klick-Aufgaben je Phase ---------- */
// fx: Wirkung je Erledigung · pmf/quality in Punkten (0–1), cust = Anteil am Kundenstamm (mind. min), tb.* = dauerhafte Kleinst-Boni mit Obergrenze
export const TASKS = {
  0: [
    { k: 'interview', name: 'Kundeninterview', desc: 'Mit einem Kunden über seine Probleme sprechen.', fx: { pmf: 0.003 } },
    { k: 'cold', name: 'Kaltakquise', desc: 'Zehn potenzielle Kunden direkt anschreiben.', fx: { cust: 0.006, min: 0.3 } },
    { k: 'bugfix', name: 'Bug fixen', desc: 'Einen nervigen Fehler selbst beheben.', fx: { quality: 0.006 } },
    { k: 'pitch', name: 'Pitch-Deck schärfen', desc: 'Zahlen und Story für die nächste Finanzierungsrunde polieren.', fx: { tb: { pitch: 0.005 } } }
  ],
  1: [
    { k: 'tickets', name: 'Support-Tickets', desc: 'Offene Kundenanfragen abarbeiten.', fx: { quality: 0.004, pmf: 0.001 } },
    { k: 'sales', name: 'Vertriebsgespräch', desc: 'Einen heißen Interessenten anrufen.', fx: { cust: 0.004, min: 0.3, lead: 0.03 } },
    { k: 'hire', name: 'Bewerbungsgespräch', desc: 'Gute Leute kennen, bevor man sie braucht.', fx: { tb: { hire: -0.01 } } },
    { k: 'onboard', name: 'Onboarding verbessern', desc: 'Die ersten Minuten im Produkt glätten.', fx: { tb: { cac: -0.002 } } }
  ],
  2: [
    { k: 'process', name: 'Prozess optimieren', desc: 'Einen teuren Ablauf automatisieren.', fx: { tb: { opex: -0.002 } } },
    { k: 'partner', name: 'Partner-Meeting', desc: 'Einen Vertriebspartner pflegen.', fx: { cust: 0.003, min: 0.5 } },
    { k: 'supply', name: 'Einkauf verhandeln', desc: 'Lieferanten bzw. Cloud-Anbieter nachverhandeln.', fx: { tb: { ops: -0.003 } } },
    { k: 'expand', name: 'Expansion vorbereiten', desc: 'Rechtliches und Personal für neue Märkte klären.', fx: { regPush: 0.2 } }
  ],
  3: [
    { k: 'road', name: 'Roadshow-Termin', desc: 'Einen Großinvestor vom Börsengang überzeugen.', fx: { tb: { road: 0.01 } } },
    { k: 'dd', name: 'Due-Diligence-Unterlagen', desc: 'Datenraum für die Emissionsbanken vervollständigen.', fx: { tb: { road: 0.005 }, auth: 0.3 } },
    { k: 'analyst', name: 'Analysten-Vorgespräch', desc: 'Erwartungen vor dem Börsengang einordnen.', fx: { auth: 0.5 } },
    { k: 'tickets', name: 'Support-Tickets', desc: 'Auch kurz vor der Börse zählt jeder Kunde.', fx: { quality: 0.003 } }
  ],
  ipo: [
    { k: 'ir', name: 'Investor-Relations-Call', desc: 'Einen Fonds über die Strategie informieren.', fx: { tb: { ir: 0.01 }, px: 0.001 } },
    { k: 'qa', name: 'Aktionärsfragen beantworten', desc: 'Transparenz schafft Vertrauen.', fx: { auth: 0.3, px: 0.0005 } },
    { k: 'town', name: 'Mitarbeiter-Townhall', desc: 'Das Team auf Kurs halten.', fx: { moral: 0.03 } },
    { k: 'process', name: 'Prozess optimieren', desc: 'Kosten im Konzern senken.', fx: { tb: { opex: -0.002 } } }
  ]
};
export const TB_CAP = { pitch: 0.05, hire: -0.15, cac: -0.06, opex: -0.08, ops: -0.1, road: 0.2, ir: 0.15 };
export const DAY_CAP = { pmf: 0.015, cust: 0.015, quality: 0.03, px: 0.01, tb: 0.01 };
export const TODO = { slots: 8, keep: 2, perFocus: 3, maxFocus: 2, extraDecay: 0.7, extraMoral: 0.02 };
export const taskPhase = v => v.status === 'public_listed' ? 'ipo' : Math.min(3, v.stage || 0);
export const taskDef = (v, k) => (TASKS[taskPhase(v)] || TASKS[0]).find(t => t.k === k) || null;
// Effekt einer Erledigung (vor Tagesdeckel); extra = Index der Extra-Schicht am Tag (0 = normale Aufgabe)
export function taskEffect(v, k, extra = 0) {
  const T = taskDef(v, k); if (!T) return null; const m = extra ? Math.pow(TODO.extraDecay, extra) : 1, f = T.fx, o = {};
  if (f.pmf) o.pmf = f.pmf * m; if (f.quality) o.quality = f.quality * m; if (f.auth) o.auth = f.auth * m; if (f.moral) o.moral = f.moral * m; if (f.px) o.px = f.px * m;
  if (f.cust) o.cust = Math.max(f.min || 0, (v.customers || 0) * f.cust) * m; if (f.lead) o.lead = f.lead * m; if (f.regPush) o.regPush = f.regPush * m;
  if (f.tb) { o.tb = {}; for (const key in f.tb) o.tb[key] = f.tb[key] * m; }
  return o;
}
// Tagesdeckel: wieviel von einem Effekt heute noch wirkt
export function capEffect(o, day, cust) {
  const r = Object.assign({}, o), d = day || {};
  if (r.pmf) r.pmf = Math.max(0, Math.min(r.pmf, DAY_CAP.pmf - (d.pmf || 0)));
  if (r.quality) r.quality = Math.max(0, Math.min(r.quality, DAY_CAP.quality - (d.q || 0)));
  if (r.cust) r.cust = Math.max(0, Math.min(r.cust, Math.max(1, cust * DAY_CAP.cust) - (d.c || 0)));
  if (r.px) r.px = Math.max(0, Math.min(r.px, DAY_CAP.px - (d.px || 0)));
  if (r.tb) { const used = d.tb || 0, left = Math.max(0, DAY_CAP.tb - used); let s = 0; for (const k in r.tb) s += Math.abs(r.tb[k]); const f = s > left ? left / s : 1; for (const k in r.tb) r.tb[k] *= f; }
  return r;
}
export function effectText(o) {
  const p = [], pt = x => (x * 100).toFixed(x * 100 < 1 ? 1 : 0).replace('.', ',');
  if (o.pmf) p.push(`PMF +${pt(o.pmf)}`); if (o.quality) p.push(`Qualität +${pt(o.quality)}`); if (o.cust) p.push(`+${o.cust < 10 ? o.cust.toFixed(1).replace('.', ',') : Math.round(o.cust)} Kunden`);
  if (o.auth) p.push(`Autorität +${o.auth.toFixed(1).replace('.', ',')}`); if (o.moral) p.push(`Moral +${pt(o.moral)}`); if (o.px) p.push(`Kurs +${pt(o.px)} %`);
  if (o.lead) p.push('Deal-Chance +'); if (o.regPush) p.push('Expansion schneller');
  if (o.tb) { const L = { pitch: 'nächste Runde', hire: 'Gehälter', cac: 'Kundenkosten', opex: 'Fixkosten', ops: 'Einkauf', road: 'IPO-Nachfrage', ir: 'Beat-Chance' }; for (const k in o.tb) if (o.tb[k]) p.push(`${L[k]} ${o.tb[k] > 0 ? '+' : '−'}${pt(Math.abs(o.tb[k]))} %`); }
  return p.join(' · ') || 'Tagesdeckel erreicht – kaum noch Wirkung';
}

/* ---------- Wochen-Agenda: drei Ziel-Karten, eine wählen ---------- */
export const OKR = {
  cust: { name: 'Kunden ausbauen', desc: 'Mehr Kunden als zu Wochenbeginn.', unit: '%' },
  pmf: { name: 'Product-Market Fit heben', desc: 'PMF-Punkte gegenüber Wochenbeginn.', unit: 'Pkt.' },
  quality: { name: 'Qualität sichern', desc: 'Produktqualität am Wochenende mindestens so hoch.', unit: '%' },
  burn: { name: 'Burn im Griff', desc: 'Kasse sinkt diese Woche um höchstens den Zielwert.', unit: '€' },
  share: { name: 'Marktanteil erobern', desc: 'Marktanteil gegenüber Wochenbeginn steigern.', unit: 'Pkt.' },
  tasks: { name: 'Gründer-Alltag', desc: 'Aufgaben im Gründer-Alltag erledigen.', unit: '' }
};
// Drei Karten je Woche, Ziele aus dem aktuellen Stand abgeleitet (ehrgeizig, aber erreichbar)
export function okrDeck(v, rnd) {
  const c = [], burn = Math.max(0, (v.lastBurn || 0));
  c.push({ k: 'cust', t: Math.round(clamp(6 + 8 * rnd(), 4, 15)) });
  if (v.pmf < 0.95) c.push({ k: 'pmf', t: Math.round(clamp(2 + 3 * rnd(), 2, 5)) });
  c.push({ k: 'tasks', t: 10 + Math.floor(rnd() * 8) });
  if (v.quality < 1.1) c.push({ k: 'quality', t: Math.round(Math.min(100, (v.quality || 1) * 100)) });
  if (burn > 0) c.push({ k: 'burn', t: Math.round(burn * 0.9) });
  c.push({ k: 'share', t: Math.round(clamp(10 + 30 * rnd(), 5, 40)) / 100 });
  for (let i = c.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [c[i], c[j]] = [c[j], c[i]]; }
  return c.slice(0, 3);
}
// Fortschritt 0–1 einer Karte gegenüber dem Stand bei der Auswahl (b = Basiswerte)
export function okrProgress(v, card, b) {
  if (!card || !b) return 0;
  if (card.k === 'cust') return b.c > 0 ? clamp((v.customers / b.c - 1) * 100 / card.t, 0, 1) : clamp(v.customers / 1, 0, 1);
  if (card.k === 'pmf') return clamp((v.pmf - b.p) * 100 / card.t, 0, 1);
  if (card.k === 'quality') return clamp(Math.min(1, v.quality) * 100 >= card.t ? 1 : (Math.min(1, v.quality) * 100) / card.t, 0, 1);
  if (card.k === 'burn') { const drop = b.cash - v.cash; return drop <= card.t ? 1 : clamp(card.t / Math.max(1, drop), 0, 1); }
  if (card.k === 'share') return clamp((v.share - b.s) * 100 / card.t, 0, 1);
  if (card.k === 'tasks') return clamp(((v.tdone || 0) - b.n) / card.t, 0, 1);
  return 0;
}
export const okrText = c => c.k === 'cust' ? `+${c.t} % Kunden` : c.k === 'pmf' ? `PMF +${c.t} Pkt.` : c.k === 'quality' ? `Qualität ≥ ${c.t} %` : c.k === 'burn' ? `Kasse sinkt um höchstens ${c.t.toLocaleString('de-DE')} €` : c.k === 'share' ? `Marktanteil +${String(c.t).replace('.', ',')} Pkt.` : `${c.t} Aufgaben erledigen`;
