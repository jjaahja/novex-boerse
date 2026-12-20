// NOVEX Börse – Welt & Events (Phase 4): Naturkatastrophen, Skandale, Cyberangriffe, Pandemie, Lieferketten, Streiks, Rohstoff-Schocks,
// zusätzliche Gerüchte und Makro-Meldungen sowie Wahlen. Alles seltene Ereignisse (Planung einmal je Handelstag, Auswertung nur gegen die Uhr) – kein Aufwand je Tick.
// Kurswirkung im Mittel NEUTRAL (wie flavor.js): Gerüchte sind Martingale (Vorab-Preis = Wahrscheinlichkeit × Wirkung, Auflösung gleicht aus),
// und jede Bewegung wird durch eine kleine, marktkapitalgewichtete Gegenbewegung bei den übrigen Aktien (Umschichtung) ausgeglichen.
// Geheimes (Wahrheit, Zielwerte) liegt in M.sec.x2, Öffentliches (Kalender, Wahl) in M.x2 bzw. M.events (kind 'x2').
import { M, ENV, hook, byCls, addNews, setWhy, gauss, pick, clamp, pct, fmt, fmtBig, fDate, dayStart, MIN, DAY, WK, recomputeDerived, bumpCmd } from './engine.js';
import { SECTORS } from './data.js';

const uni = (a, b) => a + Math.random() * (b - a);
const CITIES = ['Yokohama', 'Istanbul', 'Rotterdam', 'Valencia', 'Houston', 'Taipeh', 'Hamburg', 'Mumbai', 'Lagos', 'Singapur', 'Shenzhen', 'Antwerpen'];
const listed = () => byCls('stock').filter(x => !x.delisted);
const capOf = x => x.shares * x.price;
const sv = x => Math.sqrt(x.vol / 0.3);
const SEC_NAME = s => SECTORS[s] || s;

/* ---------- Ereignis-Pool ----------
   scope: 'co' (ein Unternehmen der Branchen) | 'sec' (alle Unternehmen der Branchen)
   sg: Vorzeichen der Hauptwirkung (-1, 1; 0 = zufällig) · j: Betrag der Wirkung (log) · peer: Anteil der Gegenwirkung bei Konkurrenten derselben Branche (+) oder Mitleidenschaft (−)
   pos: Branchen, die profitieren (Faktor) · cmd: Rohstoff → Preiswirkung (log) · lead: [Gerücht, Wahrscheinlichkeit, Bestätigung, Dementi] – sonst Ereignis ohne Vorwarnung
   tail: Folgemeldung nach der Bestätigung (Tage, Anteil der Wirkung, Titel) · lv: Zusatz zur Marktunruhe · lab: Kalender-Bezeichnung */
export const X2_POOL = [
  // Naturkatastrophen
  { k: 'quake', cat: 'nature', w: 1, scope: 'co', sectors: ['ind', 'auto', 'semi', 'chem'], sg: -1, j: [0.04, 0.09], peer: 0.3, ti: 'Erdbeben in {c}: Werk von {n} steht still', su: 'Die Produktion ist für Wochen unterbrochen, Konkurrenten mit freien Kapazitäten profitieren.' },
  { k: 'hurricane', cat: 'nature', w: 1, scope: 'sec', sectors: ['energy'], sg: -1, j: [0.015, 0.035], pos: { util: 0.3 }, cmd: { BRNT: [0.04, 0.08], NGAS: [0.05, 0.1] }, ti: 'Hurrikan trifft Ölplattformen im Golf von Mexiko', su: 'Förderausfälle treiben Öl- und Gaspreise, Raffinerien und Bohrinseln melden Schäden.' },
  { k: 'flood', cat: 'nature', w: 1, scope: 'co', sectors: ['ind', 'auto', 'chem', 'cons'], sg: -1, j: [0.03, 0.07], peer: 0.25, ti: 'Überschwemmung: Hafen und Zulieferwege von {n} unter Wasser', su: 'Lieferketten reißen ab, Rückstellungen für Schäden werden fällig.' },
  { k: 'drought', cat: 'nature', w: 0.8, scope: 'sec', sectors: ['cons', 'chem'], sg: -1, j: [0.01, 0.025], cmd: { WHEA: [0.08, 0.16] }, ti: 'Jahrhundert-Dürre: Ernten in wichtigen Anbaugebieten fallen aus', su: 'Weizen wird knapp und teuer; Lebensmittelhersteller leiden unter höheren Einkaufspreisen.' },
  { k: 'fire', cat: 'nature', w: 0.8, scope: 'co', sectors: ['util', 'realty'], sg: -1, j: [0.04, 0.09], peer: 0.15, ti: 'Waldbrände: {n} wegen beschädigter Leitungen unter Haftungsdruck', su: 'Schadensersatzforderungen und teure Netzreparaturen belasten die Bilanz.' },
  { k: 'coldwave', cat: 'nature', w: 0.9, scope: 'sec', sectors: ['util', 'energy'], sg: 1, j: [0.01, 0.025], pos: { ind: -0.4 }, cmd: { NGAS: [0.08, 0.16], BRNT: [0.02, 0.04] }, ti: 'Kältewelle in Europa: Gasverbrauch auf Rekordniveau', su: 'Versorger und Energieförderer profitieren, energieintensive Industrie bremst die Produktion.' },
  { k: 'harvest', cat: 'nature', w: 0.7, scope: 'sec', sectors: ['cons'], sg: 1, j: [0.008, 0.02], cmd: { WHEA: [-0.12, -0.06] }, ti: 'Rekordernte: Getreidepreise geben deutlich nach', su: 'Günstige Rohstoffe entlasten die Lebensmittelhersteller, Agrarpreise fallen.' },
  // Skandale
  { k: 'fraud', cat: 'scandal', w: 1, scope: 'co', sectors: Object.keys(SECTORS), sg: -1, j: [0.14, 0.28], peer: -0.1, lead: ['Leerverkäufer-Bericht: Bilanz von {n} soll geschönt sein', 0.4, 'Bilanzfälschung bei {n} bestätigt: Wirtschaftsprüfer verweigern das Testat', 'Prüfung entlastet {n}: Vorwürfe der Leerverkäufer entkräftet'], ti: 'Bilanzskandal bei {n}', su: 'Zahlen werden korrigiert, Staatsanwälte ermitteln, Anleger verlieren das Vertrauen.', lab: 'Ermittlung' },
  { k: 'diesel', cat: 'scandal', w: 0.8, scope: 'co', sectors: ['auto'], sg: -1, j: [0.07, 0.14], peer: 0.15, lead: ['Behörde prüft Abschalteinrichtungen bei {n}', 0.5, 'Abgasmanipulation bei {n}: Rückruf und Milliardenstrafe drohen', '{n}: Abgasprüfung ohne Beanstandung abgeschlossen'], ti: 'Abgas-Skandal bei {n}', su: 'Rückrufe, Strafen und Imageverlust treffen den Hersteller.', lab: 'Prüfung' },
  { k: 'leak', cat: 'scandal', w: 1, scope: 'co', sectors: ['tech', 'fin', 'tel', 'cons'], sg: -1, j: [0.04, 0.09], peer: 0.1, ti: 'Datenleck bei {n}: Millionen Kundendaten im Netz', su: 'Datenschutzbehörden ermitteln, Bußgelder und Klagen drohen.' },
  { k: 'bribery', cat: 'scandal', w: 0.9, scope: 'co', sectors: Object.keys(SECTORS), sg: -1, j: [0.05, 0.11], peer: 0.1, lead: ['Razzia: Staatsanwälte durchsuchen Büros von {n}', 0.55, 'Korruptionsvorwürfe gegen {n} erhärten sich – Vorstand tritt zurück', 'Ermittlungen gegen {n} ohne Ergebnis eingestellt'], ti: 'Korruptionsaffäre bei {n}', su: 'Die Führung ist angeschlagen, öffentliche Aufträge stehen auf dem Spiel.', lab: 'Ermittlung' },
  { k: 'recall', cat: 'scandal', w: 0.9, scope: 'co', sectors: ['health', 'cons', 'chem'], sg: -1, j: [0.05, 0.12], peer: 0.2, ti: 'Rückruf: {n} nimmt Produkt wegen Gesundheitsrisiko vom Markt', su: 'Kosten für Rückruf und mögliche Klagen belasten das Ergebnis.' },
  { k: 'envir', cat: 'scandal', w: 0.8, scope: 'co', sectors: ['chem', 'energy', 'ind'], sg: -1, j: [0.04, 0.1], peer: 0.1, lead: ['Whistleblower: {n} soll Umweltauflagen verletzt haben', 0.5, 'Umweltverstöße bei {n} bestätigt: Strafe und Sanierungskosten', '{n}: Umweltbehörde sieht keine Verstöße'], ti: 'Umweltskandal bei {n}', su: 'Sanierung und Bußgelder schmälern den Gewinn.', lab: 'Prüfung' },
  // Cyberangriffe
  { k: 'ransom', cat: 'cyber', w: 1.2, scope: 'co', sectors: Object.keys(SECTORS), sg: -1, j: [0.03, 0.07], peer: 0.1, pos: { tech: 0.1 }, ti: 'Ransomware-Angriff legt {n} lahm', su: 'Systeme sind verschlüsselt, die Produktion steht. Die Hacker fordern Lösegeld.' },
  { k: 'payment', cat: 'cyber', w: 0.7, scope: 'sec', sectors: ['fin'], sg: -1, j: [0.01, 0.025], pos: { tech: 0.3 }, ti: 'Cyberangriff auf das Zahlungsnetz: Überweisungen stundenlang gestört', su: 'Banken melden Ausfälle, IT-Sicherheitsfirmen sind gefragt.' },
  { k: 'grid', cat: 'cyber', w: 0.6, scope: 'sec', sectors: ['util', 'energy'], sg: -1, j: [0.015, 0.035], pos: { ind: 0.15, tech: 0.15 }, ti: 'Hackerangriff auf Stromnetze und Raffinerien', su: 'Teile der Versorgung fallen aus; der Staat verspricht Milliarden für den Schutz kritischer Infrastruktur.' },
  { k: 'cloud', cat: 'cyber', w: 0.7, scope: 'co', sectors: ['tech', 'tel'], sg: -1, j: [0.03, 0.06], peer: 0.15, ti: 'Großausfall bei {n}: Tausende Dienste weltweit offline', su: 'Kunden fordern Entschädigung und prüfen Alternativen.' },
  // Pandemie (mehrstufig)
  { k: 'pandemic', cat: 'pandemic', w: 0.35, scope: 'sec', sectors: ['cons', 'auto', 'ind', 'energy', 'realty'], sg: -1, j: [0.025, 0.05], pos: { health: 1.4, tech: 0.6 }, cmd: { BRNT: [-0.1, -0.05] }, lv: 0.4, lead: ['Gesundheitsbehörden melden Häufung unbekannter Atemwegserkrankungen', 0.45, 'Notlage ausgerufen: Neuer Erreger breitet sich aus – Reisebeschränkungen und Schulschließungen', 'Entwarnung: Häufung war ein lokaler Ausbruch'], tail: [9, -0.7, 'Impfstoff zugelassen: Märkte rechnen mit Rückkehr zur Normalität'], ti: 'Pandemie-Warnung', su: 'Gesundheit und digitale Dienste gewinnen, Reise-, Konsum- und Industriewerte verlieren.', lab: 'Gesundheitslage' },
  // Lieferketten
  { k: 'strait', cat: 'supply', w: 0.8, scope: 'sec', sectors: ['ind', 'auto', 'cons'], sg: -1, j: [0.012, 0.03], cmd: { BRNT: [0.03, 0.06] }, pos: { energy: 0.3 }, ti: 'Wichtige Handelsroute blockiert: Containerschiffe stauen sich', su: 'Frachtpreise steigen, Liefertermine verschieben sich.' },
  { k: 'chipshort', cat: 'supply', w: 0.8, scope: 'sec', sectors: ['auto', 'ind'], sg: -1, j: [0.015, 0.035], pos: { semi: 0.5 }, ti: 'Chip-Engpass zwingt Hersteller zu Produktionspausen', su: 'Halbleiter-Hersteller können Preise erhöhen, Autobauer stehen still.' },
  { k: 'rare', cat: 'supply', w: 0.6, scope: 'sec', sectors: ['semi', 'tech', 'auto'], sg: -1, j: [0.012, 0.03], cmd: { COPR: [0.04, 0.08] }, ti: 'Exportstopp für Seltene Erden verknappt Rohstoffe', su: 'Magnete und Batterien werden teurer, Hersteller suchen neue Quellen.' },
  { k: 'port', cat: 'supply', w: 0.8, scope: 'co', sectors: ['ind', 'cons', 'auto', 'chem'], sg: -1, j: [0.02, 0.05], peer: 0.2, ti: 'Hafenstreik und Staus bremsen Lieferungen von {n}', su: 'Lagerbestände schmelzen, Aufträge verspäten sich.' },
  // Streiks (angekündigt)
  { k: 'strike', cat: 'strike', w: 1.2, scope: 'co', sectors: ['auto', 'ind', 'tel', 'health', 'util', 'cons'], sg: -1, j: [0.03, 0.07], peer: 0.15, lead: ['Gewerkschaft droht {n} mit unbefristetem Streik', 0.55, 'Streik bei {n}: Produktion und Betrieb stehen still', 'Einigung in letzter Minute: Tarifvertrag bei {n} steht'], ti: 'Tarifstreit bei {n}', su: 'Ein Arbeitskampf kostet Umsatz und Marge, am Ende steht meist ein teurer Kompromiss.', lab: 'Tarifrunde' },
  // Rohstoff-Schocks
  { k: 'copmine', cat: 'commodity', w: 0.8, scope: 'sec', sectors: ['ind', 'auto'], sg: -1, j: [0.006, 0.015], cmd: { COPR: [0.06, 0.12] }, ti: 'Streik und Unfall legen große Kupfermine lahm', su: 'Kupfer verteuert sich, Verarbeiter blicken auf höhere Kosten.' },
  { k: 'opec', cat: 'commodity', w: 0.9, scope: 'sec', sectors: ['energy'], sg: -1, j: [0.012, 0.03], cmd: { BRNT: [-0.09, -0.05] }, pos: { auto: 0.2, chem: 0.2 }, ti: 'Ölkartell uneinig: Fördermengen steigen, Preis fällt', su: 'Ölproduzenten verlieren, Verbraucher und Chemie profitieren.' },
  { k: 'goldbuy', cat: 'commodity', w: 0.7, scope: 'sec', sectors: ['fin'], sg: 1, j: [0.002, 0.006], cmd: { GOLD: [0.03, 0.06], SILV: [0.03, 0.07] }, ti: 'Zentralbanken kaufen so viel Gold wie seit Jahrzehnten nicht', su: 'Edelmetalle ziehen an, Anleger sichern sich ab.' },
  { k: 'solar', cat: 'commodity', w: 0.6, scope: 'sec', sectors: ['util', 'energy'], sg: 1, j: [0.006, 0.014], cmd: { SILV: [0.05, 0.1] }, ti: 'Solar-Boom: Silber als Rohstoff für Zellen knapp', su: 'Ausbauprogramme erhöhen die Nachfrage nach Silber und Netzen.' },
  { k: 'gasleak', cat: 'commodity', w: 0.7, scope: 'sec', sectors: ['chem', 'util'], sg: -1, j: [0.012, 0.03], cmd: { NGAS: [0.1, 0.2] }, pos: { energy: 0.3 }, ti: 'Pipeline-Leck: Gasversorgung bricht ein', su: 'Chemie und Versorger zahlen mehr für Energie, Gasproduzenten gewinnen.' },
  // Positive Ereignisse
  { k: 'fusion', cat: 'breakthrough', w: 0.5, scope: 'sec', sectors: ['util', 'energy', 'ind'], sg: 1, j: [0.01, 0.025], pos: { energy: -0.5 }, cmd: { BRNT: [-0.04, -0.02] }, ti: 'Fusions-Prototyp liefert erstmals mehr Energie als er verbraucht', su: 'Langfristig günstiger Strom: Versorger und Anlagenbauer steigen, fossile Energie verliert.' },
  { k: 'peace', cat: 'breakthrough', w: 0.5, scope: 'sec', sectors: ['ind', 'cons', 'auto'], sg: 1, j: [0.008, 0.02], cmd: { BRNT: [-0.05, -0.02], GOLD: [-0.03, -0.01] }, ti: 'Waffenstillstand: Handelswege öffnen sich wieder', su: 'Sichere Häfen verlieren, konjunktursensible Werte atmen auf.' },
  { k: 'approval', cat: 'breakthrough', w: 0.8, scope: 'co', sectors: ['health'], sg: 1, j: [0.05, 0.12], peer: -0.1, lead: ['Zulassungsstudie von {n}: Hoffnung auf Durchbruch bei Volkskrankheit', 0.55, 'Zulassungsbehörde genehmigt Wirkstoff von {n}', 'Studie bei {n} verfehlt Hauptziel'], ti: 'Durchbruch in der Medizin bei {n}', su: 'Ein neues Präparat eröffnet Milliardenmärkte.', lab: 'Zulassung' }
];

/* ---------- Gerüchte (zusätzlich zu data.js RUMORS): Martingal, Wahrheit geheim ---------- */
export const X2_RUMORS = [
  { txt: '{n} verhandelt angeblich über Verkauf einer Sparte', yes: '{n} verkauft Sparte zu attraktivem Preis', no: '{n} dementiert Verkaufspläne', mv: [0.03, 0.07], p: 0.45 },
  { txt: 'Bericht: Aktivistischer Investor steigt bei {n} ein', yes: '{n}: Aktivist fordert Aufspaltung und Aktienrückkauf', no: '{n}: Kein Aktivist bei der Aktie – Meldung war falsch', mv: [0.03, 0.06], p: 0.4 },
  { txt: 'Insider: Gewinnwarnung bei {n} steht bevor', yes: '{n} senkt die Jahresprognose', no: '{n} bestätigt die Prognose', mv: [-0.07, -0.03], p: 0.4 },
  { txt: 'Medien: {n} plant milliardenschwere Kapitalerhöhung', yes: '{n} kündigt Kapitalerhöhung an', no: '{n}: Keine Kapitalerhöhung geplant', mv: [-0.06, -0.03], p: 0.35 },
  { txt: 'Gerücht: Neuer Konzernchef bei {n} soll Neuausrichtung bringen', yes: '{n} stellt neuen Vorstandschef mit Sanierungsplan vor', no: '{n}: Vorstandschef bleibt im Amt', mv: [0.02, 0.05], p: 0.5 },
  { txt: 'Branchenkreise: Großkunde droht {n} mit Auftragsentzug', yes: '{n} verliert Großauftrag', no: '{n} sichert Großkunden mit neuem Vertrag', mv: [-0.07, -0.03], p: 0.4 },
  { txt: 'Analysten spekulieren über Aufnahme von {n} in einen großen Index', yes: '{n} wird in den Leitindex aufgenommen – Indexfonds müssen kaufen', no: '{n} bleibt außerhalb des Index', mv: [0.02, 0.05], p: 0.4 }
];
// Zusätzliche Konjunktur-Meldungen: kleine, ausgeglichene Marktwirkung (up/dn gleich wahrscheinlich)
export const X2_MACRO = [
  { ti: 'Einkaufsmanagerindex steigt überraschend über die 50er-Marke', ti2: 'Einkaufsmanagerindex fällt überraschend unter die 50er-Marke', su: 'Die Industrie wächst – zyklische Branchen profitieren.', su2: 'Die Industrie schrumpft – zyklische Branchen leiden.', j: 0.004, sec: { ind: 0.8, auto: 0.8, chem: 0.6 } },
  { ti: 'Arbeitsmarkt: Neue Stellen übertreffen die Erwartungen', ti2: 'Arbeitsmarkt: Neue Stellen verfehlen die Erwartungen', su: 'Starker Konsum stützt Handel und Dienstleister.', su2: 'Die Konsumlaune lässt nach, Händler und Banken leiden.', j: 0.003, sec: { cons: 0.8, tel: 0.3, fin: 0.3 } },
  { ti: 'Handelsbilanz: Exporte legen überraschend zu', ti2: 'Handelsbilanz: Exporte brechen ein', su: 'Starke Auslandsnachfrage hilft exportstarken Herstellern.', su2: 'Schwache Auslandsnachfrage belastet exportstarke Hersteller.', j: 0.004, sec: { ind: 0.8, auto: 0.9, semi: 0.5 } },
  { ti: 'Hauspreise legen im Jahresvergleich kräftig zu', ti2: 'Hauspreise geben im Jahresvergleich deutlich nach', su: 'Immobilienwerte und Baufinanzierer gewinnen.', su2: 'Immobilienwerte und Baufinanzierer verlieren.', j: 0.004, sec: { realty: 1, fin: 0.3 } },
  { ti: 'Verbrauchervertrauen steigt auf Jahreshoch', ti2: 'Verbrauchervertrauen sackt auf Jahrestief', su: 'Die Kauflaune steigt, Händler und Autohersteller gewinnen.', su2: 'Die Konsumlaune trübt sich ein, Händler und Autohersteller leiden.', j: 0.004, sec: { cons: 0.9, auto: 0.6 } },
  { ti: 'Stromverbrauch durch Rechenzentren steigt stärker als erwartet', ti2: 'Stromverbrauch der Rechenzentren bleibt unter den Erwartungen', su: 'Versorger und Chip-Hersteller sehen steigende Nachfrage.', su2: 'Die Nachfrage nach Strom und Chips enttäuscht.', j: 0.004, sec: { util: 0.8, semi: 0.6, tech: 0.4 } },
  { ti: 'Weltbank hebt die Wachstumsprognose an', ti2: 'Weltbank senkt die Wachstumsprognose', su: 'Mehr Wachstum stützt zyklische Werte und Rohstoffe.', su2: 'Weniger Wachstum drückt zyklische Werte und Rohstoffe.', j: 0.004, sec: { ind: 0.6, energy: 0.6, chem: 0.5 } }
];

/* ---------- Wahlen: verschieben die Wahrscheinlichkeiten der Politik-Storylines (politics.js) ---------- */
export const X2_CAMPS = {
  wirtschaft: { name: 'Wirtschaftsliberale', desc: 'Steuersenkungen, Deregulierung, höhere Verteidigungsausgaben', eff: { fin: 0.025, energy: 0.02, ind: 0.015, tech: 0.01, util: -0.01 }, w: { taxcut: 2.2, dereg: 2.2, defense: 1.3, stimulus: 0.6, antitrust: 0.5 } },
  gruen: { name: 'Grün-Soziale', desc: 'Konjunkturprogramme, schärfere Kartellaufsicht, keine Steuersenkungen', eff: { util: 0.02, tech: 0.01, auto: -0.015, energy: -0.02, chem: -0.012, fin: -0.01 }, w: { stimulus: 2, antitrust: 1.8, taxcut: 0.3, dereg: 0.4 } },
  populist: { name: 'Nationalpopulisten', desc: 'Zölle, Exportkontrollen, weniger Handelsabkommen', eff: { ind: 0.012, cons: 0.006, semi: -0.02, tech: -0.015, auto: -0.01 }, w: { tariff: 2.2, exportban: 1.8, deal: 0.4, defense: 1.2 } },
  mitte: { name: 'Große Koalition', desc: 'Kompromisse: Politik bleibt im gewohnten Rahmen', eff: { util: 0.003, health: 0.003 }, w: {} }
};
const CAMP_KEYS = Object.keys(X2_CAMPS);

/* ---------- Zustand ---------- */
const X = () => M.sec.x2;
hook('init', () => {
  if (!M.sec) M.sec = {};
  if (!M.sec.x2) M.sec.x2 = { n: 0, ev: [], rum: [], elT: 0 };
  if (!M.x2) M.x2 = { el: null, elog: [] };
  if (M.x2.el === undefined) M.x2.el = null; if (!M.x2.elog) M.x2.elog = [];
  if (!M.sec.x2.elT) M.sec.x2.elT = dayStart(M.t) + Math.round(uni(10, 30)) * DAY;
});
// Wahlsieger: Gewicht für die Auswahl der nächsten Politik-Storyline (politics.js ruft ENV.polW je Kandidat)
ENV.polW = P => { const el = M.x2 && M.x2.el; if (!el || M.t > el.until) return 1; const c = X2_CAMPS[el.lean]; return c && c.w[P.k] ? c.w[P.k] : 1; };

/* ---------- Kursbewegungen: kapitalneutral ---------- */
function move(x, j, why) { x.f *= Math.exp(j); x.price = x.f * Math.exp(x.tr); if (why && Math.abs(j) >= 0.004) setWhy(x, `${pct(j, 1)} – ${why}`, j); }
// Bewegungen anwenden und den marktkapitalgewichteten Saldo bei allen übrigen Aktien ausgleichen (Umschichtung, kein Netto-Effekt auf den Gesamtmarkt)
export function x2Apply(mv, why, noOffset) {
  const out = []; let net = 0;
  for (const id in mv) { const x = M.inst[id]; if (!x || x.delisted) continue; net += capOf(x) * (Math.exp(mv[id]) - 1); move(x, mv[id], why); out.push([id, mv[id]]); }
  if (!noOffset && net) {
    const others = listed().filter(x => !(x.id in mv)), cap = others.reduce((s, x) => s + capOf(x), 0);
    const c = clamp(-net / Math.max(1, cap), -0.02, 0.02);
    if (Math.abs(c) > 1e-6) for (const x of others) move(x, Math.log1p(c) * (0.6 + 0.4 * x.beta), null);
  }
  recomputeDerived();
  out.sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])); return out;
}
const avgOf = a => a.length ? a.slice(0, 4).reduce((s, m) => s + m[1], 0) / Math.min(4, a.length) : 0;

/* ---------- Ereignis planen ---------- */
const cat = k => ({ nature: 'macro', scandal: 'company', cyber: 'macro', pandemic: 'macro', supply: 'macro', strike: 'politics', commodity: 'macro', breakthrough: 'company' }[k] || 'macro');
function plan(spec, i) {
  const sg = spec.sg || (Math.random() < 0.5 ? 1 : -1), base = uni(spec.j[0], spec.j[1]) * sg, mv = {}, cm = {}, ids = [];
  let name = '';
  if (spec.scope === 'co') {
    const cands = listed().filter(x => spec.sectors.includes(x.sector) && !x.player); if (!cands.length) return null;
    const x = pick(cands); name = x.name; mv[x.id] = base * sv(x); ids.push(x.id);
    if (spec.peer) for (const y of cands) if (y.id !== x.id && y.sector === x.sector) mv[y.id] = (spec.peer > 0 ? -1 : 1) * base * Math.abs(spec.peer) * sv(y) * uni(0.6, 1.2);
  } else {
    for (const x of listed()) if (spec.sectors.includes(x.sector) && !x.player) { mv[x.id] = base * sv(x) * uni(0.7, 1.3); }
    for (const x of listed().sort((a, b) => capOf(b) - capOf(a))) if (mv[x.id] !== undefined && ids.length < 4) ids.push(x.id);
  }
  if (spec.pos) for (const x of listed()) { const f = spec.pos[x.sector]; if (f && mv[x.id] === undefined && !x.player) mv[x.id] = -base * f * sv(x) * uni(0.7, 1.2); }
  if (spec.cmd) for (const id in spec.cmd) { if (M.inst[id]) { cm[id] = uni(spec.cmd[id][0], spec.cmd[id][1]); ids.push(id); } }
  const today = dayStart(M.t), e = { id: ++X().n, i, mv: roundMv(mv), cm, name, c: pick(CITIES), ids: ids.slice(0, 5), truth: true, p: 0, st: [], at: 0 };
  const T = (d, lo, hi) => today + (d * 1440 + Math.round(uni(lo, hi))) * MIN;
  const fill = s => s.replace('{n}', name).replace('{c}', e.c).replace('{s}', spec.sectors.length === 1 ? SEC_NAME(spec.sectors[0]) : 'Branchen');
  e.ti = fill(spec.ti); e.su = spec.su;
  if (spec.lead) {
    e.p = Math.round(spec.lead[1] * 20 + 0.5 * gauss()) / 20; e.p = clamp(e.p, 0.2, 0.8); e.truth = Math.random() < e.p; // wahre Wahrscheinlichkeit = angezeigte
    const d1 = 1 + Math.floor(Math.random() * 3);
    e.st.push({ t: T(0, 9 * 60, 19 * 60), sc: e.p, ru: 1, ti: fill(spec.lead[0]), su: `Unbestätigt. Der Markt rechnet mit ${Math.round(e.p * 100)} % Wahrscheinlichkeit; Details folgen. ${spec.su}` });
    e.st.push({ t: T(d1, 10 * 60, 17 * 60), res: 1, yes: fill(spec.lead[2]), no: fill(spec.lead[3]) });
    if (spec.tail) e.st.push({ t: T(d1 + spec.tail[0], 10 * 60, 17 * 60), sc: spec.tail[1], ti: spec.tail[2], su: 'Die Lage entspannt sich – ein Teil der Verluste wird wettgemacht.', ifTrue: 1 });
  } else e.st.push({ t: T(0, 9 * 60 + 30, 20 * 60), sc: 1, ti: e.ti, su: e.su });
  return e;
}
const roundMv = mv => { const o = {}; for (const id in mv) o[id] = +mv[id].toFixed(5); return o; };

/* ---------- Ereignis abarbeiten ---------- */
function shown(e) { // öffentlicher Kalendereintrag (ohne die Wahrheit)
  const spec = X2_POOL[e.i]; if (!spec.lead) return;
  let ev = M.events.find(v => v.kind === 'x2' && v.xid === e.id);
  const open = e.st[e.at];
  if (!open || e.done) { if (ev) { ev.done = true; ev.res = e.truth ? 1 : 0; } return; }
  const rs = e.st.find(s => s.res && !s.done); if (!rs) return;
  if (!ev) { ev = { id: 'x' + e.id, kind: 'x2', xid: e.id, t: rs.t, done: false }; M.events.push(ev); }
  ev.title = 'Klärung: ' + e.ti; ev.p = e.p; ev.ids = e.ids; ev.lab = spec.lab || 'Ereignis'; ev.t = rs.t;
}
function fire(e, s) {
  const spec = X2_POOL[e.i]; let sc = s.sc, title = s.ti, sub = s.su, ru = !!s.ru, tone;
  if (s.res) { sc = e.truth ? 1 - e.p : -e.p; title = e.truth ? s.yes : s.no; sub = e.truth ? `Bestätigt. ${spec.su}` : 'Das Gerücht war falsch – der Kurs gibt den Aufschlag wieder ab.'; }
  if (s.ifTrue && !e.truth) { s.done = true; return; }
  const out = x2Apply(scaleMv(e.mv, sc), title);
  for (const id in e.cm) bumpCmd(id, Math.exp(e.cm[id] * sc));
  if (spec.lv && sc > 0) M.lv = clamp(M.lv + spec.lv * Math.min(1, sc), -0.7, 1.6);
  const eff = avgOf(out), ids = e.ids.length ? e.ids : out.slice(0, 4).map(a => a[0]);
  tone = eff > 0.002 ? 1 : eff < -0.002 ? -1 : 0;
  addNews(title, tone, ids, { cat: cat(spec.cat), rumor: ru, p: ru ? e.p : null, eff: Math.abs(eff) > 0.0005 ? eff : null, sub });
  s.done = true;
}
const scaleMv = (mv, sc) => { const o = {}; for (const id in mv) o[id] = mv[id] * sc; return o; };

/* ---------- Gerüchte ---------- */
function planRumor() {
  const R = X().rum; if (R.length >= 2) return;
  const x = pick(listed().filter(s => !s.player && !R.some(r => r.id === s.id))); if (!x) return;
  const k = Math.floor(Math.random() * X2_RUMORS.length), T = X2_RUMORS[k], today = dayStart(M.t), full = uni(T.mv[0], T.mv[1]) * sv(x);
  R.push({ id: x.id, k, p: T.p, truth: Math.random() < T.p, full, tR: today + Math.round(uni(9 * 60, 19 * 60)) * MIN, tX: today + (Math.floor(uni(1, 4)) * 1440 + Math.round(uni(10 * 60, 17 * 60))) * MIN, st: 0 });
}
function stepRumors() {
  const R = X().rum;
  for (const r of R) {
    const x = M.inst[r.id], T = X2_RUMORS[r.k]; if (!x || x.delisted) { r.st = 2; continue; }
    if (r.st === 0 && M.t >= r.tR) {
      r.st = 1; const out = x2Apply({ [x.id]: r.full * r.p }, T.txt.replace('{n}', x.name));
      addNews(T.txt.replace('{n}', x.name), r.full > 0 ? 1 : -1, [x.id], { cat: 'company', rumor: true, p: r.p, eff: r.full * r.p, sub: `Unbestätigt – Markt-Einschätzung: ${Math.round(r.p * 100)} % Wahrscheinlichkeit.` });
    } else if (r.st === 1 && M.t >= r.tX) {
      r.st = 2; const sc = r.truth ? 1 - r.p : -r.p, txt = (r.truth ? T.yes : T.no).replace('{n}', x.name);
      x2Apply({ [x.id]: r.full * sc }, txt);
      addNews(txt, r.truth ? (r.full > 0 ? 1 : -1) : (r.full > 0 ? -1 : 1), [x.id], { cat: 'company', eff: r.full * sc, sub: r.truth ? 'Das Gerücht hat sich bestätigt.' : 'Das Gerücht war falsch.' });
    }
  }
  X().rum = R.filter(r => r.st < 2);
}

/* ---------- Makro-Meldung (kleiner, neutraler Marktimpuls) ---------- */
function macroNews2() {
  const m = pick(X2_MACRO), up = Math.random() < 0.5, mv = {};
  for (const x of listed()) { const f = m.sec[x.sector]; if (f) mv[x.id] = Math.abs(m.j) * f * (up ? 1 : -1) * sv(x); }
  const out = x2Apply(mv, up ? m.ti : m.ti2);
  addNews(up ? m.ti : m.ti2, up ? 1 : -1, out.slice(0, 3).map(a => a[0]), { cat: 'macro', eff: avgOf(out), sub: up ? m.su : m.su2 });
}

/* ---------- Wahlen ---------- */
function planElection() {
  const today = dayStart(M.t), x = X();
  if (M.events.some(e => e.kind === 'x2' && e.el && !e.done)) return;
  const raw = CAMP_KEYS.map(k => ({ k, w: k === 'mitte' ? 1.4 : 1 })), tot = raw.reduce((s, a) => s + a.w, 0), P = {};
  let acc = 0; for (const a of raw) P[a.k] = a.w / tot;
  // Ausgangslage: Umfragen mit etwas Rauschen, Wahrheit wird erst am Wahltag gezogen
  const base = {}; let sum = 0; for (const k of CAMP_KEYS) { base[k] = P[k] * Math.exp(0.5 * gauss()); sum += base[k]; } for (const k of CAMP_KEYS) base[k] = +(base[k] / sum).toFixed(3);
  const t = today + Math.floor(uni(8, 12)) * DAY + 11 * 60 * MIN, name = pick(['Parlamentswahl in Teutonien', 'Präsidentschaftswahl in den USA', 'Wahl zum Europäischen Parlament', 'Parlamentswahl in Lombardia']);
  M.events.push({ id: 'x' + (++x.n), kind: 'x2', el: 1, xid: 0, t, done: false, title: name, p: Math.max(...Object.values(base)), lab: 'Wahl', ids: [], pl: base });
  x.elX = { t, name, pl: base, tp: t - 3 * DAY, polled: 0 };
  addNews(`${name}: Wahltermin steht – Märkte warten auf den Ausgang`, 0, [], { cat: 'politics', sub: `Gewählt wird am ${fDate(t, true).slice(0, 9)}. Je nach Sieger ändern sich Steuer-, Zoll- und Haushaltspläne – das verschiebt die Wahrscheinlichkeiten politischer Entscheidungen.` });
  x.elT = t + Math.round(uni(40, 75)) * DAY;
}
function stepElection() {
  const x = X(), E = x.elX; if (!E) return;
  const ev = M.events.find(v => v.kind === 'x2' && v.el && !v.done);
  if (!E.polled && M.t >= E.tp) {
    E.polled = 1; for (const k of CAMP_KEYS) E.pl[k] = +clamp(E.pl[k] * Math.exp(0.35 * gauss()), 0.04, 0.9).toFixed(3);
    const s = Object.values(E.pl).reduce((a, b) => a + b, 0); for (const k of CAMP_KEYS) E.pl[k] = +(E.pl[k] / s).toFixed(3);
    const top = CAMP_KEYS.slice().sort((a, b) => E.pl[b] - E.pl[a])[0];
    if (ev) { ev.pl = Object.assign({}, E.pl); ev.p = E.pl[top]; }
    addNews(`${E.name}: Letzte Umfragen sehen ${X2_CAMPS[top].name} bei ${Math.round(E.pl[top] * 100)} %`, 0, [], { cat: 'politics', rumor: true, p: E.pl[top], sub: CAMP_KEYS.map(k => `${X2_CAMPS[k].name} ${Math.round(E.pl[k] * 100)} %`).join(' · ') + '. Der Markt hat diese Wahrscheinlichkeiten eingepreist; nur Überraschungen bewegen die Kurse.' });
  }
  if (M.t >= E.t) {
    let u = Math.random(), win = CAMP_KEYS[0]; for (const k of CAMP_KEYS) { u -= E.pl[k]; if (u <= 0) { win = k; break; } }
    const exp = {}; for (const k of CAMP_KEYS) for (const s in X2_CAMPS[k].eff) exp[s] = (exp[s] || 0) + E.pl[k] * X2_CAMPS[k].eff[s];
    const mv = {}; for (const st of listed()) { const j = (X2_CAMPS[win].eff[st.sector] || 0) - (exp[st.sector] || 0); if (Math.abs(j) > 1e-5) mv[st.id] = j * sv(st); }
    const out = x2Apply(mv, `nach der Wahl: ${X2_CAMPS[win].name}`), C = X2_CAMPS[win];
    M.x2.el = { lean: win, name: C.name, since: M.t, until: M.t + 120 * DAY }; M.x2.elog.unshift({ t: M.t, w: win, n: E.name }); if (M.x2.elog.length > 6) M.x2.elog.length = 6;
    const was = E.pl[win];
    addNews(`${E.name}: ${C.name} gewinnen${was < 0.3 ? ' überraschend' : ''}`, 0, out.slice(0, 4).map(a => a[0]), { cat: 'politics', eff: avgOf(out), sub: `${C.desc}. Der Sieg war nur zu ${Math.round(was * 100)} % eingepreist. In den nächsten Monaten häufen sich Entscheidungen in diese Richtung.` });
    if (ev) { ev.done = true; ev.res = 1; } x.elX = null;
  }
}

/* ---------- Ablauf ---------- */
hook('gap', () => { // einmal je Handelstag zur Eröffnung
  const x = X(), open = x.ev.filter(e => !e.done).length;
  if (open < 3 && Math.random() < 0.55 * WK) { const spec = pickSpec(); if (spec) { const e = plan(spec.s, spec.i); if (e) { x.ev.push(e); shown(e); } } }
  if (Math.random() < 0.28 * WK) planRumor();
  if (Math.random() < 0.22 * WK) macroNews2();
  if (!x.elX && M.t >= x.elT) planElection();
  for (const e of x.ev) shown(e);
  M.events = M.events.filter(ev => !(ev.kind === 'x2' && ev.done && M.t - ev.t > 3 * DAY));
});
function pickSpec() {
  const act = new Set(X().ev.filter(e => !e.done).map(e => e.i)); let tot = 0; const c = [];
  X2_POOL.forEach((s, i) => { if (act.has(i)) return; tot += s.w; c.push({ s, i, w: s.w }); });
  let u = Math.random() * tot; for (const a of c) { u -= a.w; if (u <= 0) return a; } return c[0] || null;
}
hook('step', () => {
  const x = M.sec && M.sec.x2; if (!x) return;
  let any = false;
  for (const e of x.ev) {
    if (e.done) continue;
    const s = e.st[e.at]; if (!s) { e.done = true; continue; }
    if (M.t >= s.t) { fire(e, s); e.at++; any = true; if (e.at >= e.st.length || (!e.truth && e.st[e.at] && e.st[e.at].ifTrue && e.at >= e.st.length - 1)) e.done = true; shown(e); }
  }
  if (any) x.ev = x.ev.filter(e => !e.done || e.at < e.st.length);
  x.ev = x.ev.filter(e => !e.done);
  if (x.rum.length) stepRumors();
  if (x.elX) stepElection();
});
// Für Anzeige und Admin
export const x2Pending = () => ((M.sec && M.sec.x2 && M.sec.x2.ev) || []).filter(e => !e.done).map(e => ({ id: e.id, ti: e.ti, k: X2_POOL[e.i].k, next: e.st[e.at] ? e.st[e.at].t : 0 }));
// Admin: Ereignis sofort auslösen (nach Schlüssel); ohne Schlüssel zufällig
export function x2Fire(k) {
  const i = k ? X2_POOL.findIndex(s => s.k === k) : -1, idx = i >= 0 ? i : Math.floor(Math.random() * X2_POOL.length), e = plan(X2_POOL[idx], idx); if (!e) return 'Kein passendes Ziel.';
  e.st.forEach((s, n) => { s.t = M.t + 1000 + n * 90000; }); M.sec.x2.ev.push(e); shown(e); return null;
}
export const X2_KEYS = () => X2_POOL.map(s => s.k);
