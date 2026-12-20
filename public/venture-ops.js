// NOVEX Börse – Startup 5.0: reine Spielregeln für den Gründer-Alltag (Aufgaben-Queue, Extra-Schichten),
// die Wochen-Agenda (OKR-Karten), Pipeline/Kanäle/Betrieb, Krisen-Ketten, Board-Stimmen und Expansion.
// Keine eigenen Zustände – Browser und Worker rechnen identisch.
import { clamp } from './engine.js';

/* ---------- Gründer-Alltag: täglich nachgefüllte Ein-Klick-Aufgaben je Phase ---------- */
// fx: Wirkung je Erledigung · pmf/quality in Punkten (0–1), cust = Anteil am Kundenstamm (mind. min), tb.* = dauerhafte Kleinst-Boni mit Obergrenze
export const TASKS = {
  0: [
    { k: 'interview', name: 'Kundeninterview', desc: 'Mit einem Kunden über seine Probleme sprechen.', fx: { pmf: 0.003 } },
    { k: 'cold', name: 'Kaltakquise', desc: 'Zehn potenzielle Kunden direkt anschreiben.', fx: { cust: 0.006, min: 0.1 } },
    { k: 'bugfix', name: 'Bug fixen', desc: 'Einen nervigen Fehler selbst beheben.', fx: { quality: 0.006 } },
    { k: 'pitch', name: 'Pitch-Deck schärfen', desc: 'Zahlen und Story für die nächste Finanzierungsrunde polieren.', fx: { tb: { pitch: 0.005 } } },
    { k: 'dinner', name: 'Team-Abendessen', desc: 'Pizza im Büro – die Gründungscrew zusammenhalten.', fx: { moral: 0.02 } }
  ],
  1: [
    { k: 'tickets', name: 'Support-Tickets', desc: 'Offene Kundenanfragen abarbeiten.', fx: { quality: 0.004, pmf: 0.001 } },
    { k: 'sales', name: 'Vertriebsgespräch', desc: 'Einen heißen Interessenten anrufen.', fx: { cust: 0.004, min: 0.1, lead: 0.03 } },
    { k: 'hire', name: 'Bewerbungsgespräch', desc: 'Gute Leute kennen, bevor man sie braucht.', fx: { tb: { hire: -0.01 } } },
    { k: 'onboard', name: 'Onboarding verbessern', desc: 'Die ersten Minuten im Produkt glätten.', fx: { tb: { cac: -0.002 } } },
    { k: 'retro', name: 'Team-Retro', desc: 'Was lief gut, was nervt? Dem Team zuhören.', fx: { moral: 0.02 } }
  ],
  2: [
    { k: 'process', name: 'Prozess optimieren', desc: 'Einen teuren Ablauf automatisieren.', fx: { tb: { opex: -0.002 } } },
    { k: 'partner', name: 'Partner-Meeting', desc: 'Einen Vertriebspartner pflegen.', fx: { cust: 0.003, min: 0.15 } },
    { k: 'supply', name: 'Einkauf verhandeln', desc: 'Lieferanten bzw. Cloud-Anbieter nachverhandeln.', fx: { tb: { ops: -0.003 } } },
    { k: 'expand', name: 'Expansion vorbereiten', desc: 'Rechtliches und Personal für neue Märkte klären.', fx: { regPush: 0.2 } },
    { k: 'offsite', name: 'Offsite-Tag', desc: 'Raus aus dem Büro: Strategie und Teambuilding.', fx: { moral: 0.03 } }
  ],
  3: [
    { k: 'road', name: 'Roadshow-Termin', desc: 'Einen Großinvestor vom Börsengang überzeugen.', fx: { tb: { road: 0.01 } } },
    { k: 'dd', name: 'Due-Diligence-Unterlagen', desc: 'Datenraum für die Emissionsbanken vervollständigen.', fx: { tb: { road: 0.005 }, auth: 0.3 } },
    { k: 'analyst', name: 'Analysten-Vorgespräch', desc: 'Erwartungen vor dem Börsengang einordnen.', fx: { auth: 0.5 } },
    { k: 'tickets', name: 'Support-Tickets', desc: 'Auch kurz vor der Börse zählt jeder Kunde.', fx: { quality: 0.003 } },
    { k: 'allhands', name: 'All-Hands vor dem IPO', desc: 'Das ganze Team auf den Börsengang einschwören.', fx: { moral: 0.03 } }
  ],
  ipo: [
    { k: 'ir', name: 'Investor-Relations-Call', desc: 'Einen Fonds über die Strategie informieren.', fx: { tb: { ir: 0.01 }, px: 0.001 } },
    { k: 'qa', name: 'Aktionärsfragen beantworten', desc: 'Transparenz schafft Vertrauen.', fx: { auth: 0.3, px: 0.0005 } },
    { k: 'town', name: 'Mitarbeiter-Townhall', desc: 'Das Team auf Kurs halten.', fx: { moral: 0.03 } },
    { k: 'process', name: 'Prozess optimieren', desc: 'Kosten im Konzern senken.', fx: { tb: { opex: -0.002 } } }
  ]
};
export const TB_CAP = { pitch: 0.05, hire: -0.15, cac: -0.06, opex: -0.08, ops: -0.1, road: 0.2, ir: 0.15 };
export const DAY_CAP = { pmf: 0.005, cust: 0.003, quality: 0.008, px: 0.01, tb: 0.006, moral: 0.04 };
// Motiviertes Team: ab 90 % Moral wirken Aufgaben (außer Teamevents) um 15 % stärker
export const MORAL = { hi: 0.9, boost: 1.15 };
export const moralBoost = v => (v.moral ?? 0.9) >= MORAL.hi ? MORAL.boost : 1;
export const TODO = { slots: 8, keep: 2, perFocus: 6, maxFocus: 1, extraDecay: 0.7, extraMoral: 0.02 };
export const taskPhase = v => v.status === 'public_listed' ? 'ipo' : Math.min(3, v.stage || 0);
export const taskDef = (v, k) => (TASKS[taskPhase(v)] || TASKS[0]).find(t => t.k === k) || null;
// Effekt einer Erledigung (vor Tagesdeckel); extra = Index der Extra-Schicht am Tag (0 = normale Aufgabe)
export function taskEffect(v, k, extra = 0) {
  const T = taskDef(v, k); if (!T) return null; const f = T.fx, m = (extra ? Math.pow(TODO.extraDecay, extra) : 1) * (f.moral ? 1 : moralBoost(v)), o = {};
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
  if (r.cust) r.cust = Math.max(0, Math.min(r.cust, Math.max(0.25, cust * DAY_CAP.cust) - (d.c || 0)));
  if (r.px) r.px = Math.max(0, Math.min(r.px, DAY_CAP.px - (d.px || 0)));
  if (r.moral) r.moral = Math.max(0, Math.min(r.moral, DAY_CAP.moral - (d.mo || 0)));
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

/* ---------- A2: Wachstums-Engine je Modell ---------- */
// B2B-Pipeline: benannte Großkunden (frei erfunden) mit Stufe Lead → Pilot → Vertrag
export const LEAD_NAMES = ['Bauhaus Logistik', 'Nordwerk Maschinenbau', 'Hanse Versicherung', 'Alpenland Kliniken', 'Rheinmetall Systeme', 'Spree Energie', 'Elbtal Chemie', 'Bodensee Pharma', 'Stadtwerke Mitte', 'Kontor Handel', 'Isar Automotive', 'Main Finanz', 'Weser Werften', 'Schwarzwald Präzision', 'Harz Bergbau', 'Ostsee Logistik', 'Mosel Agrar', 'Taunus Telekom'];
export const PIPE_MODELS = ['saas', 'fintech', 'deeptech', 'cleantech'];
export const LEAD_STAGES = ['Lead', 'Pilot', 'Vertrag'];
export const LEAD_OPS = {
  demo: { name: 'Demo', focus: 1, desc: 'Produktdemo beim Kunden – wirkt mit hohem PMF und CTO am stärksten.' },
  pilot: { name: 'Pilot starten', focus: 0, cash: 0.05, desc: 'Kostenloser Pilot: kostet etwa 5 % des Deal-Werts, erhöht die Chance deutlich.' },
  disc: { name: 'Rabatt', focus: 0, desc: '15 % Rabatt auf den Vertrag: höhere Chance, weniger Umsatz.' },
  close: { name: 'Jetzt abschließen', focus: 1, desc: 'Abschluss sofort versuchen – mit der aktuellen Chance.' }
};
export function newLead(v, rnd, ticketArr) {
  const n = Math.max(1, Math.round(Math.max(1, (v.customers || 0) * (0.03 + 0.04 * rnd())) * 10) / 10);
  return { n: LEAD_NAMES[Math.floor(rnd() * LEAD_NAMES.length)], s: 0, c: Math.round(clamp(0.25 + 0.3 * (v.pmf || 0) + (v.leadB || 0), 0.1, 0.8) * 100) / 100, q: n, d: 0, due: (v.age || 0) + 7 + Math.floor(rnd() * 6), arr: Math.round(n * ticketArr) };
}
export function leadOp(lead, op, ctx) {
  const L = Object.assign({}, lead);
  if (op === 'demo') { L.c = clamp(L.c + 0.1 + 0.12 * ctx.pmf + (ctx.cto ? 0.05 : 0), 0, 0.95); L.s = Math.max(L.s, 1); }
  if (op === 'pilot') { L.c = clamp(L.c + 0.15, 0, 0.95); L.s = 2; L.due = Math.max((ctx.age || 0) + 2, L.due - 2); }
  if (op === 'disc') { L.c = clamp(L.c + 0.18, 0, 0.95); L.d = Math.min(0.3, (L.d || 0) + 0.15); }
  return L;
}
// B2C-Kanal-Mix: CAC je Kanal mit Ermüdung (wer immer denselben Kanal nutzt, zahlt mehr)
export const CHANNELS = { paid: { name: 'Paid Ads', base: 1.0, desc: 'Planbar, aber teuer – ermüdet schnell.' }, viral: { name: 'Viral & Referral', base: 0.7, desc: 'Günstig, wirkt nur mit hohem PMF.' }, infl: { name: 'Influencer', base: 0.85, desc: 'Starke Wellen, schnelle Ermüdung.' }, store: { name: 'App-Store-Optimierung', base: 0.95, desc: 'Langsam, aber stabil.' } };
export const MIX0 = { paid: 0.4, viral: 0.2, infl: 0.2, store: 0.2 };
export function chanCac(k, fat, pmf) { const C = CHANNELS[k]; return C.base * (1 + (fat || 0)) * (k === 'viral' ? 1.5 - 0.9 * (pmf || 0) : 1); }
export function mixCac(mix, fat, pmf) { let s = 0, w = 0; for (const k in CHANNELS) { const x = (mix && mix[k]) ?? MIX0[k]; s += x * chanCac(k, fat && fat[k], pmf); w += x; } return w > 0 ? Math.max(0.82, s / w) : 1; }
export function fatigueStep(mix, fat) { const o = {}; for (const k in CHANNELS) { const w = (mix && mix[k]) ?? MIX0[k], rate = k === 'infl' ? 0.06 : k === 'paid' ? 0.04 : k === 'store' ? 0.015 : 0.02; o[k] = Math.round(clamp((fat && fat[k] || 0) + rate * w * 4 - 0.04 * (1 - w), 0, 0.8) * 1000) / 1000; } return o; }
// Biotech: Studienzentren beschleunigen die Rekrutierung (Mindestdauer der Studienphase sinkt)
export const SITES = { max: 6, cost: 2500, opex: 1200 };
export const siteFactor = n => 1.15 - 0.06 * clamp(n || 1, 1, SITES.max);

/* ---------- A3: Betrieb – Lieferkette (CapEx) bzw. Server-Vertrag (Hyperscale) ---------- */
export const SUPPLY_CMD = { deeptech: 'COPR', cleantech: 'COPR' };
export const ORDER = { lead: { deeptech: 1, cleantech: 2 }, // Lieferzeit der Bauteile in Handelstagen
  auto: 1.05, hold: 0.02 };
export const SRV = { od: { name: 'On-Demand', desc: 'Flexibel: hält jeden Ansturm aus, kostet aber mehr Marge.', gm: -0.02, spike: 0.1 }, res: { name: 'Reserviert', desc: 'Günstige Fixkapazität: bessere Marge, aber bei Launch-Spikes am Limit.', gm: 0.03, spike: -0.15 } };

/* ---------- C2: Krisen-Ketten (mehrstufige Storylines mit Fristen) ---------- */
// Jede Stufe: Titel, Text, Optionen {k, label, fx, next: [Stufe, Tage, Wahrscheinlichkeit]}. fx wird in venture.js angewendet.
export const CRISES = {
  leak: { name: 'Datenleck', ok: v => v.customers > 10, st: [
    { t: 'Datenleck bei einem Dienstleister', x: 'Kundendaten sind über einen externen Dienstleister abgeflossen. Noch weiß es niemand.', o: [{ k: 'tell', l: 'Offen informieren (5 % der Kasse)', fx: { cash: -0.05, churn: 1.1 } }, { k: 'hush', l: 'Stillschweigend beheben', fx: {}, next: [1, 7, 0.6] }] },
    { t: 'Datenschutzbehörde ermittelt', x: 'Die Behörde hat vom Leck erfahren und fordert Unterlagen an.', o: [{ k: 'coop', l: 'Kooperieren (Bußgeld)', fx: { fineArr: 0.04, reg: 2 } }, { k: 'fight', l: 'Juristisch wehren (2 % der Kasse)', fx: { cash: -0.02 }, next: [2, 10, 0.5] }] },
    { t: 'Sammelklage der Kunden', x: 'Betroffene Kunden schließen sich zusammen. Ein Vergleich ist teuer, ein Prozess ein Risiko.', o: [{ k: 'settle', l: 'Vergleich (8 % der Kasse)', fx: { cash: -0.08 } }, { k: 'court', l: 'Vor Gericht', fx: { gamble: [0.5, { cash: -0.2, down: 0.85 }] } }] }
  ] },
  supplier: { name: 'Lieferantenausfall', ok: v => v.model === 'deeptech' || v.model === 'cleantech', st: [
    { t: 'Hauptlieferant meldet Insolvenz', x: 'Euer wichtigster Bauteil-Lieferant fällt aus. Offene Bestellungen verspäten sich.', o: [{ k: 'switch', l: 'Sofort zu Ersatzlieferant (+30 % Preis, 3 Wochen)', fx: { partPrem: 0.3 } }, { k: 'stock', l: 'Restbestände aufkaufen (4 Wochen Vorrat, +20 %)', fx: { stock: 4 } }, { k: 'wait', l: 'Abwarten', fx: { delay: 7 }, next: [1, 6, 0.5] }] },
    { t: 'Engpass verschärft sich', x: 'Ohne Bauteile stehen die Bänder still. Kunden werden ungeduldig.', o: [{ k: 'build', l: 'Eigenfertigung aufbauen (15 % der Kasse, Kapazität +10 %)', fx: { cash: -0.15, capUp: 0.1 } }, { k: 'accept', l: 'Kunden warten lassen', fx: { conv: 0.8 } }] }
  ] },
  viral: { name: 'Viraler Hit', ok: v => v.model === 'b2c', st: [
    { t: 'Eure App geht viral', x: 'Ein Video macht die Runde – Millionen Aufrufe, die Server ächzen.', o: [{ k: 'scale', l: 'Sofort Kapazität zukaufen (6 % der Kasse)', fx: { cash: -0.06, cust: 0.1 } }, { k: 'ride', l: 'Welle reiten', fx: { cust: 0.15 }, next: [1, 3, 0.7] }] },
    { t: 'Server-Kollaps', x: 'Die Plattform ist stundenlang nicht erreichbar. Neue Nutzer beschweren sich lautstark.', o: [{ k: 'emerg', l: 'Notfall-Team (8 % der Kasse)', fx: { cash: -0.08 } }, { k: 'sorry', l: 'Entschuldigen und abwarten', fx: { churn: 1.3, quality: -0.05 } }] }
  ] },
  outage: { name: 'Großer Ausfall', ok: v => v.model === 'saas' || v.model === 'fintech', st: [
    { t: 'Großer Ausfall im Rechenzentrum', x: 'Kritische Kunden sind seit Stunden ohne Service.', o: [{ k: 'hot', l: 'Alle Mann an Deck (3 % der Kasse)', fx: { cash: -0.03 } }, { k: 'sla', l: 'Gutschriften gewähren (−5 % Umsatz je Kunde)', fx: { arpu: 0.95 }, next: [1, 8, 0.4] }] },
    { t: 'Kunden fordern ein Sicherheits-Audit', x: 'Großkunden verlangen einen externen Prüfbericht, sonst kündigen sie.', o: [{ k: 'audit', l: 'Audit beauftragen (4 % der Kasse, Qualität +5)', fx: { cash: -0.04, quality: 0.05 } }, { k: 'refuse', l: 'Ablehnen', fx: { churn: 1.25 } }] }
  ] },
  trial: { name: 'Studienpanne', ok: v => v.model === 'biotech' && v.trial && v.trial.phase < 4, st: [
    { t: 'Unerwartete Nebenwirkung', x: 'Bei mehreren Patienten treten Nebenwirkungen auf.', o: [{ k: 'pause', l: 'Studie pausieren und prüfen', fx: { prog: -0.15 } }, { k: 'go', l: 'Weiterlaufen lassen', fx: {}, next: [1, 7, 0.4] }] },
    { t: 'Ethikkommission stoppt die Studie', x: 'Die Kommission verlangt eine Überarbeitung des Studiendesigns.', o: [{ k: 'appeal', l: 'Widerspruch (6 % der Kasse)', fx: { cash: -0.06, gamble: [0.5, { prog: -0.4 }] } }, { k: 'redesign', l: 'Design überarbeiten', fx: { progSet: 0.2 } }] }
  ] }
};
export const crisisCandidates = v => Object.keys(CRISES).filter(k => CRISES[k].ok(v));

/* ---------- C1: Board-Abstimmungen ---------- */
// Investoren stimmen nach Präferenz: „growth“ (Shark) mag Tempo, „eff“ (Smart Money) mag Disziplin
export const MOVES = { hyper: { name: 'Hyperscaling zünden', growth: 0.85, eff: 0.25 }, campus: { name: 'Umzug auf den Campus', growth: 0.6, eff: 0.2 }, ipoAggr: { name: 'Aggressiver Börsengang', growth: 0.8, eff: 0.3 }, salary: { name: 'Gründergehalt über Marktniveau', growth: 0.2, eff: 0.1 }, secondary: { name: 'Gründer verkauft Anteile', growth: 0.3, eff: 0.4 }, payout: { name: 'Ausschüttung aus der Firmenkasse', growth: 0.25, eff: 0.55 } };
export function boardVote(v, move, age) {
  const M0 = MOVES[move], capt = v.capt || { founder: 1, inv: [] }, memo = v.memo && v.memo[move] && v.memo[move] >= age ? 0.15 : 0;
  let yes = capt.founder * (0.6 + clamp((v.auth ?? 50) / 200, 0, 0.5)), no = 0; // Gründerstimmen zählen mit Autorität
  for (const i of capt.inv || []) { const s = clamp((M0[i.pref || 'growth'] ?? 0.5) + memo, 0, 1); yes += i.pct * s; no += i.pct * (1 - s); }
  return { yes, no, ok: !(capt.inv || []).length || yes >= no, need: no - yes };
}

/* ---------- B3: Secondary-Verkauf ---------- */
export const SECONDARY = { max: 0.1, disc: 0.2, days: 14, auth: -5 };
export function secondaryQuote(v, pctOfFounder) { const w = v.secWin; if (!w) return null; const p = clamp(pctOfFounder, 0, SECONDARY.max), share = (v.capt.founder || 0) * p; return { share, cash: share * w.pre * (1 - SECONDARY.disc) }; }

/* ---------- A4: Expansion in neue Märkte ---------- */
export const REGIONS = {
  eu: { name: 'EU', home: 'eu', tam: 0.35, days: 10, risk: 'Datenschutz-Auflagen: ein Quartal −4 Pkt. Marge.' },
  us: { name: 'USA', home: 'us', tam: 0.5, days: 12, risk: 'Klagefreudige Platzhirsche: Legacy-Rivalen greifen öfter an.' },
  asia: { name: 'Asien', home: 'asia', tam: 0.4, days: 14, risk: 'Fast-Follower kopieren eine Woche schneller.' }
};
export const regionOpen = v => (v.stage || 0) >= 2 || Object.keys(v.nodes || {}).filter(id => id.startsWith('p:') && v.nodes[id].d).length >= 3;
export const regionCost = v => Math.max(5000, Math.max(0, v.cash) * 0.12);

/* ---------- B2: Gerüchteküche ---------- */
export const LEAKS = {
  round: { name: 'Finanzierungsgerücht streuen', desc: 'Lässt durchsickern, dass Top-Investoren Schlange stehen.', fx: 'Nächste Finanzierungsrunde +5 % Bewertung. Risiko 25 %: Die Quelle fliegt auf – Autorität −10, Compliance +30.', p: 0.25 },
  rival: { name: 'Schwächen des Rivalen streuen', desc: 'Ein Hintergrundgespräch über Probleme beim Ziel-Rivalen.', fx: 'Kurs des Rivalen −1,5 %, er verliert Kunden. Risiko 30 %: Marktmanipulations-Verdacht – Autorität −10, Compliance +35.', p: 0.3 }
};

/* ---------- C3: Aktivisten, Analyst Day, Lock-up-Ende ---------- */
export const ACTIVIST_GAP = 0.2;

/* ---------- Kategorie-Durchbrüche: ein herausragendes Produkt vergrößert seinen eigenen Markt ---------- */
// mult = Marktvolumen gegenüber der Start-Nische. Bis „Kategorie“ auch vor dem Börsengang, Plattform und Weltstandard nur als AG.
export const CATS = [
  { name: 'Nische', mult: 1, desc: 'Ein klar umrissener Markt mit etablierten Rivalen.' },
  { name: 'Segment', mult: 6, pmf: 0.85, q: 0.75, share: 0.25, stage: 2, days: 15, desc: 'Das Produkt löst das Problem so gut, dass angrenzende Kundengruppen es übernehmen.' },
  { name: 'Neue Kategorie', mult: 30, pmf: 0.9, q: 0.8, share: 0.25, stage: 2, tree: 1, days: 20, desc: 'Ihr definiert eine eigene Produktkategorie – Analysten vergleichen andere mit euch.' },
  { name: 'Plattform', mult: 150, pmf: 0.93, q: 0.85, share: 0.25, listed: 1, reg: 1, days: 25, desc: 'Andere Firmen bauen auf eurem Produkt auf. Wachstum über ein ganzes Ökosystem.' },
  { name: 'Weltstandard', mult: 600, pmf: 0.95, q: 0.88, share: 0.25, listed: 1, reg: 3, days: 30, desc: 'Euer Produkt ist Infrastruktur für die Weltwirtschaft – Bewertungen in Billionenhöhe sind möglich.' }
];
// Bedingungen für die nächste Stufe: [Text, erfüllt?]
export function catReq(v, share) {
  const n = (v.cat || 0) + 1, C = CATS[n]; if (!C) return null; const r = [];
  r.push([`Product-Market Fit ≥ ${Math.round(C.pmf * 100)} %`, v.pmf >= C.pmf]);
  r.push([`Produktqualität ≥ ${Math.round(C.q * 100)} %`, v.quality >= C.q]);
  r.push([`Marktanteil ≥ ${Math.round(C.share * 100)} % in der ${CATS[n - 1].name}`, share >= C.share]);
  if (C.stage) r.push(['Scale-Up-Phase erreicht', v.status === 'public_listed' || (v.stage || 0) >= C.stage]);
  if (C.tree) r.push(['Drei Produkt-Projekte gelauncht', Object.keys(v.nodes || {}).filter(id => id.startsWith('p:') && v.nodes[id].d && v.nodes[id].l !== 0).length >= 3]);
  if (C.listed) r.push(['Börsennotiert', v.status === 'public_listed']);
  if (C.reg) r.push([`${C.reg} ${C.reg > 1 ? 'Regionen' : 'Region'} erschlossen`, (v.reg2 || []).length >= C.reg]);
  return r;
}
// Durchbrüche starten automatisch und kostenlos, sobald alle Bedingungen erfüllt sind (public/venture.js, catStart)
// Bewertungs-Multiple schrumpft mit der Größe (Gesetz der großen Zahl), Kategorie-Führer bekommen eine Prämie
export const sizeFactor = arr => arr > 1e9 ? clamp(Math.pow(1e9 / arr, 0.15), 0.35, 1) : 1;
export const catPremium = cat => 1 + 0.15 * (cat || 0);
export const ANTITRUST_REV = 0.4; // höchstens 40 % des Sektor-Umsatzes
