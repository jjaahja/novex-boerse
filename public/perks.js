// NOVEX Börse – Branchen-Perks und Firmentiefe für übernommene Unternehmen (Phase 2.1/2.4).
// Je Sektor: eine passive Fähigkeit, eine aktive Aktion mit Cooldown, Synergie bei Sektorbesitz im Konzern. Dazu Standorte, Marke,
// Personal und ein kleines Firmen-Ereignisdeck. Alles additiv und gedeckelt (wie PE_DIRS ±1–2 Punkte) und nur im Quartal oder bei einer Aktion
// berechnet – nie im Tick. Importiert absichtlich weder ma.js noch peops.js (Zyklus): ma.js trägt ENV.sectorCtl ein, peops.js ruft perkAct auf.
// Felder je Firma (alle lazy über perkInit): perk, pkt (zeitlich begrenzte Effekte), pkm (zuletzt angewendeter Margenzuschlag), pko (Einmalkosten
// im nächsten Quartal), pcd (Cooldowns), sites, brand, staff, ev (offene Entscheidung), evh (Protokoll), pat/pipe (Pharma).
import { M, ENV, book, fmt, fmtE, r2, clamp, coEbit, coValue } from './engine.js';

export const PERK_CAP = { g: 0.04, m: 0.03 };            // Summe aller Zuschläge dieses Moduls je Jahr (Wachstum / Marge)
export const PERK_LEV = 6, PERK_COVER = 1.5;             // Aktionen nur bei tragbarer Verschuldung (wie Wachstumsprojekte)
export const SYN_TIERS = [0.05, 0.15];                   // Sektoranteil des Konzerns: Stufe 1 ab 5 %, Stufe 2 ab 15 % des Sektorumsatzes

/* ---------- Branchen-Perks ---------- */
// pass: laufender Zuschlag je Jahr (g Wachstum, m Marge); syn: zusätzlich je Synergiestufe; act: aktive Aktion (c = Kosten in % Jahresumsatz, cool = Quartale Wartezeit)
export const SECTOR_PERKS = {
  tech: { nm: 'Startup-Kooperation', pass: { g: 0.008, m: 0 }, syn: { g: 0.004, m: 0.002 }, pd: 'Technologie-Know-how: Wachstum +0,8 Punkte.', act: { nm: 'Kooperation mit eigenem Startup', c: 0.02, cool: 4, d: 'Joint Venture mit deinem Startup: Wachstum +1,5 Punkte für 4 Quartale, das Startup gewinnt Produkt-Markt-Passung. Braucht ein eigenes Startup.' } },
  semi: { nm: 'Foundry-Allianz', pass: { g: 0.006, m: 0.003 }, syn: { g: 0.003, m: 0.002 }, pd: 'Fertigungs-Know-how: Wachstum +0,6, Marge +0,3 Punkte.', act: { nm: 'Foundry-Kontingent für das Startup', c: 0.02, cool: 4, d: 'Reserviert Fertigungskapazität für dein Startup: Marge +1 Punkt für 4 Quartale, das Startup gewinnt Produktqualität. Braucht ein eigenes Startup.' } },
  auto: { nm: 'Marke & Leasing', pass: { g: 0.004, m: 0.002 }, syn: { g: 0.003, m: 0.002 }, pd: 'Markenwert trägt die Nachfrage: Wachstum +0,4, Marge +0,2 Punkte.', act: { nm: 'Leasing-Programm', c: 0.01, cool: 4, d: 'Günstige Leasingraten: Wachstum +2,5 Punkte, Marge −0,5 Punkte für 4 Quartale, Marke +3.' } },
  fin: { nm: 'Beteiligungsbank', pass: { g: 0, m: 0.005 }, syn: { g: 0.002, m: 0.002 }, pd: 'Eigene Beteiligungsbank: Marge +0,5 Punkte; senkt die Vermögensschwelle der Banklizenz (−25 % je Finanzfirma, höchstens −50 %).', act: { nm: 'Eigenhandel & Beteiligungen', c: 0, cool: 2, d: 'Handelsgeschäft mit dem Firmenkapital: Ergebnis ca. 3 % des Umsatzes, aber stark schwankend – auch Verluste möglich.' } },
  cons: { nm: 'Markenpreis', pass: { g: 0.004, m: 0.003 }, syn: { g: 0.003, m: 0.002 }, pd: 'Starke Marken: Wachstum +0,4, Marge +0,3 Punkte.', act: { nm: 'Preiserhöhung', c: 0, cool: 6, d: 'Marge +2 Punkte für 4 Quartale, Marke −5. Risiko der Kundenabwanderung (bei schwacher Marke größer): dann Wachstum −3 Punkte für 4 Quartale.' } },
  energy: { nm: 'Stabiler Cashflow', pass: { g: 0, m: 0.004 }, syn: { g: 0.002, m: 0.002 }, pd: 'Planbarer Cashflow: Marge +0,4 Punkte; der Cashflow zählt stärker für deinen Kreditrahmen.', act: { nm: 'Preis-Hedging', c: 0.015, cool: 6, d: 'Sichert Preise für 4 Quartale: Wachstumseinbrüche werden auf höchstens −1 Punkt je Quartal begrenzt.' } },
  health: { nm: 'Pipeline', pass: { g: 0, m: 0.004 }, syn: { g: 0.003, m: 0.002 }, pd: 'Etablierte Präparate: Marge +0,4 Punkte. Achtung: Patente laufen irgendwann ab (Wachstum und Marge −1,5 Punkte für 6 Quartale).', act: { nm: 'Pipeline-Projekt starten', c: 0.05, cool: 12, d: 'Neues Präparat in der Entwicklung. Nach 3 Quartalen entscheidet die Zulassung (55 % Erfolg): Wachstum +4, Marge +1 Punkt für 8 Quartale – sonst ist das Geld verloren.' } },
  ind: { nm: 'Zulieferer-Verbund', pass: { g: 0.003, m: 0.004 }, syn: { g: 0.002, m: 0.003 }, pd: 'Skaleneffekte im Einkauf: Wachstum +0,3, Marge +0,4 Punkte.', act: { nm: 'Rahmenvertrag mit Startup', c: 0.01, cool: 4, d: 'Dein Startup bekommt günstige Vorprodukte (Produktqualität +), du sicherst dir Abnahme: Marge +1 Punkt für 4 Quartale.' } },
  tel: { nm: 'Reichweite', pass: { g: 0.004, m: 0.002 }, syn: { g: 0.003, m: 0.002 }, pd: 'Netz und Medien: Wachstum +0,4, Marge +0,2 Punkte; bringt jedes Quartal Pulse-Follower.', act: { nm: 'Reichweiten-Kampagne', c: 0.01, cool: 4, d: 'Bewirbt deinen Pulse-Account über das Netz: viele neue Follower, Wachstum +1 Punkt für 2 Quartale.' } },
  chem: { nm: 'Rohstoff-Verbund', pass: { g: 0.003, m: 0.004 }, syn: { g: 0.002, m: 0.003 }, pd: 'Verbundstandorte: Wachstum +0,3, Marge +0,4 Punkte.', act: { nm: 'Rohstoff-Rahmenvertrag mit Startup', c: 0.01, cool: 4, d: 'Dein Startup bekommt Rohstoffe zum Konzernpreis (Produktqualität +), Marge +1 Punkt für 4 Quartale.' } },
  util: { nm: 'Regulierte Erträge', pass: { g: 0, m: 0.005 }, syn: { g: 0.002, m: 0.002 }, pd: 'Regulierte, stabile Erträge: Marge +0,5 Punkte; der Cashflow zählt stärker für deinen Kreditrahmen.', act: { nm: 'Netzausbau', c: 0.05, cool: 6, d: 'Investition ins Netz: Wachstum +2, Marge +0,5 Punkte für 8 Quartale.' } },
  realty: { nm: 'Immobilienbestand', pass: { g: 0.003, m: 0.003 }, syn: { g: 0.002, m: 0.002 }, pd: 'Substanzwerte: Wachstum +0,3, Marge +0,3 Punkte; der Wert dient (zu 40 %) als Sicherheit für deinen Kreditrahmen.', act: { nm: 'Modernisierung', c: 0.03, cool: 6, d: 'Aufwertung des Bestands: Wachstum +1,5, Marge +0,5 Punkte für 6 Quartale.' } }
};
export const perkOf = co => SECTOR_PERKS[co.perk || co.sector] || null;

/* ---------- Standorte, Marke, Personal ---------- */
export const PE_DEPTH = {
  sites: { nm: 'Standort eröffnen', max: 5, c: 0.03, d: 'Neuer Standort: Wachstum +0,4 Punkte je Standort über dem ersten, dafür Marge −0,2 Punkte je zusätzlichem Standort (Fixkosten). Kosten 3 % des Jahresumsatzes je bestehendem Standort.' },
  brand: { nm: 'Marke stärken', c: 0.015, cool: 2, d: 'Kampagne für 1,5 % des Jahresumsatzes: Marke +10 (von 0–100). Die Marke verblasst ohne Pflege um 2 Punkte je Quartal; über 50 steigen Marge und Wachstum, darunter sinken sie.' },
  staff: { nm: 'Gehaltsrunde', c: 0.01, cool: 2, d: 'Gehaltsrunde für 1 % des Jahresumsatzes: Personal-Stimmung +12 (von 0–100). Gute Stimmung hebt die Marge, bei unter 30 drohen Streiks.' }
};
const DEF = { sites: 1, brand: 50, staff: 60 };

export function perkInit(co) {
  if (!co.perk) co.perk = co.sector;
  if (!Array.isArray(co.pkt)) co.pkt = [];
  if (!(co.pkm >= -1)) co.pkm = 0;
  if (typeof co.pko !== 'number' || !isFinite(co.pko)) co.pko = 0;
  if (!co.pcd || typeof co.pcd !== 'object') co.pcd = {};
  if (!(co.sites >= 1)) co.sites = DEF.sites; if (!(co.brand >= 0)) co.brand = DEF.brand; if (!(co.staff >= 0)) co.staff = DEF.staff;
  if (co.ev === undefined) co.ev = null; if (!Array.isArray(co.evh)) co.evh = [];
  if (co.perk === 'health' && !(co.pat > 0)) co.pat = (co.qs || 0) + 8 + Math.floor(Math.random() * 8);
  return co;
}
// Synergiestufe: Anteil des Konzerns am Sektorumsatz (Spieler + Holdings, ma.js trägt ENV.sectorCtl ein)
export function synTier(A, co) { const c = ENV.sectorCtl ? ENV.sectorCtl(A, co.sector) : 0; return c >= SYN_TIERS[1] ? 2 : c >= SYN_TIERS[0] ? 1 : 0; }

const addMod = (co, mod) => { co.pkt = (co.pkt || []).filter(x => x.k !== mod.k); co.pkt.push(mod); if (co.pkt.length > 8) co.pkt.shift(); };
const log = (co, tx) => { co.evh = (co.evh || []); co.evh.unshift({ q: co.qs || 0, t: M.t, tx }); if (co.evh.length > 5) co.evh.length = 5; };

/* ---------- Wirkung im Quartal (von ma.js vor der Gewinnrechnung gerufen) ---------- */
// Liefert { gq, one, floor }: Wachstum im Quartal, Einmalkosten, Untergrenze für das Quartalswachstum (Hedging).
// Der Margenzuschlag wird als Differenz auf co.mBase angewendet (wie die Ausrichtung in peops.js).
export function perkFx(A, co) {
  perkInit(co);
  const P = perkOf(co), t = synTier(A, co); let g = 0, m = 0, floor;
  if (P) { g += P.pass.g + t * P.syn.g; m += P.pass.m + t * P.syn.m; }
  g += 0.004 * (co.sites - 1); m -= 0.002 * (co.sites - 1);
  g += 0.01 * (co.brand - 50) / 50; m += 0.015 * (co.brand - 50) / 50 + 0.01 * (co.staff - 60) / 60;
  for (const x of co.pkt) { g += x.g || 0; m += x.m || 0; if (x.floor !== undefined) floor = floor === undefined ? x.floor : Math.max(floor, x.floor); }
  g = clamp(g, -PERK_CAP.g, PERK_CAP.g); m = clamp(m, -PERK_CAP.m, PERK_CAP.m);
  co.mBase += m - co.pkm; co.pkm = m;
  const one = co.pko; co.pko = 0;
  return { gq: g / 4, one, floor };
}
const tel = (A, co) => { if (co.perk === 'tel' && A.pu && A.pu.fol >= 0) A.pu.fol += Math.round(Math.min(2000, 40 + 0.015 * A.pu.fol) * (1 + synTier(A, co))); };

/* ---------- Ende des Quartals: Laufzeiten, Alterung, Pharma, Ereignis ziehen ---------- */
export function perkPost(A, co) {
  perkInit(co);
  for (const x of co.pkt) x.q--; co.pkt = co.pkt.filter(x => x.q > 0);
  co.brand = Math.max(10, co.brand - 2); co.staff = clamp(co.staff + (co.staff > 60 ? -3 : co.staff < 60 ? 3 : 0), 0, 100);
  tel(A, co);
  if (co.perk === 'health') {
    if (co.pipe) { co.pipe.q++; if (co.pipe.q >= 3) { const ok = Math.random() < 0.55; if (ok) { addMod(co, { k: 'pipe', g: 0.04, m: 0.01, q: 8 }); log(co, 'Zulassung erteilt'); ENV.note(A, `${co.name}: Das neue Präparat bekommt die Zulassung! Wachstum +4, Marge +1 Punkt für 8 Quartale.`, 'up'); } else { log(co, 'Zulassung abgelehnt'); ENV.note(A, `${co.name}: Die Zulassung wurde abgelehnt – die Entwicklungskosten sind verloren.`, 'dn'); } co.pipe = null; } }
    if (co.qs >= co.pat) { const half = co.pkt.some(x => x.k === 'pipe') ? 0.5 : 1; addMod(co, { k: 'pat', g: -0.015 * half, m: -0.015 * half, q: 6 }); co.pat = co.qs + 12 + Math.floor(Math.random() * 6); log(co, 'Patentablauf'); ENV.note(A, `${co.name}: Ein wichtiges Patent läuft ab – Generika drücken Wachstum und Marge${half < 1 ? ' (durch die neue Zulassung nur halb so stark)' : ''}.`, 'dn'); }
  }
  // Ereignisdeck: nur wenn keine Entscheidung offen ist (offene Entscheidungen löst resolveDue vor dem Quartal mit der Standardwahl auf)
  if (!co.ev) drawEvent(A, co);
}
// Zu Quartalsbeginn: eine nicht beantwortete Entscheidung läuft mit der Standardwahl
export function perkPre(A, co) {
  perkInit(co);
  if (co.ev && CO_DECK[co.ev.k]) { const c = CO_DECK[co.ev.k]; const msg = c.opts[c.def].fn(co, A); log(co, `${c.t}: ${c.opts[c.def].l} (keine Antwort)`); ENV.note(A, `${co.name}: ${c.t} – ohne Entscheidung gilt „${c.opts[c.def].l}“. ${msg || ''}`, '', 'info'); }
  co.ev = null;
}

/* ---------- Firmen-Ereignisdeck (Muster venture-play.js) ---------- */
const cost = (co, f) => { co.pko += r2(f * co.rev); };
const hasSec = (co, ...s) => s.includes(co.sector);
// w: Gewicht (selten ≤ 1), rare: seltenes Ereignis, opts[i] = { l: Beschriftung, fn(co, A) → Text }, def: Standardwahl
export const CO_DECK = {
  order: { t: 'Großauftrag', rare: 0, w: 4, tx: 'Ein Großkunde bietet einen Rahmenvertrag an – dafür muss die Produktion kurzfristig hochgefahren werden.', def: 1, opts: [
    { l: 'Annehmen (Kosten 1 % Umsatz)', fn: co => { cost(co, 0.01); co.rev = r2(co.rev * 1.03); return 'Umsatz +3 %.'; } }, { l: 'Ablehnen', fn: () => 'Nichts passiert.' }] },
  strike: { t: 'Tarifkonflikt', rare: 0, w: 3, tx: 'Die Belegschaft fordert mehr Lohn und droht mit Streik.', def: 1, opts: [
    { l: 'Zugeständnis (0,8 % Umsatz)', fn: co => { cost(co, 0.008); co.staff = Math.min(100, co.staff + 10); return 'Stimmung +10.'; } },
    { l: 'Hart bleiben', fn: co => { if (Math.random() < 0.5) { co.staff = Math.max(0, co.staff - 15); cost(co, 0.015); return 'Es wird gestreikt: Stimmung −15, Produktionsausfall 1,5 % des Umsatzes.'; } return 'Die Gewerkschaft lenkt ein.'; } }] },
  supply: { t: 'Lieferkettenstörung', rare: 0, w: 3, tx: 'Ein wichtiger Zulieferer fällt aus.', def: 1, opts: [
    { l: 'Ersatzlieferant (1 % Umsatz)', fn: co => { cost(co, 0.01); return 'Die Produktion läuft weiter.'; } },
    { l: 'Aussitzen', fn: co => { addMod(co, { k: 'supply', g: -0.02, m: -0.01, q: 2 }); return 'Wachstum −2, Marge −1 Punkt für 2 Quartale.'; } }] },
  poach: { t: 'Fachkräfte abgeworben', rare: 0, w: 3, tx: 'Ein Konkurrent wirbt Schlüsselpersonal ab.', def: 1, opts: [
    { l: 'Halteprämien (0,7 % Umsatz)', fn: co => { cost(co, 0.007); co.staff = Math.min(100, co.staff + 5); return 'Das Team bleibt.'; } },
    { l: 'Ersatz suchen', fn: co => { co.staff = Math.max(0, co.staff - 8); addMod(co, { k: 'poach', g: 0, m: -0.005, q: 2 }); return 'Stimmung −8, Marge −0,5 Punkte für 2 Quartale.'; } }] },
  audit: { t: 'Behördenprüfung', rare: 0, w: 3, tx: 'Die Aufsicht prüft Compliance und Umweltauflagen.', def: 1, opts: [
    { l: 'Anwälte einschalten (0,5 % Umsatz)', fn: co => { cost(co, 0.005); return 'Die Prüfung läuft ohne Beanstandung.'; } },
    { l: 'Selbst klären', fn: co => { if (Math.random() < 0.35) { cost(co, 0.02); return 'Bußgeld in Höhe von 2 % des Umsatzes.'; } return 'Keine Beanstandung.'; } }] },
  commodity: { t: 'Rohstoffpreis-Schock', rare: 0, w: 3, tx: 'Die Einkaufspreise steigen deutlich.', ok: co => hasSec(co, 'ind', 'chem', 'auto', 'energy', 'cons', 'util'), def: 1, opts: [
    { l: 'An Kunden weitergeben', fn: co => { co.brand = Math.max(0, co.brand - 5); return 'Marke −5, die Marge bleibt stabil.'; } },
    { l: 'Selbst tragen', fn: co => { cost(co, 0.015); return 'Kosten 1,5 % des Umsatzes.'; } }] },
  grant: { t: 'Förderprogramm', rare: 0, w: 2, tx: 'Ein staatliches Programm fördert Investitionen in deiner Branche.', def: 0, auto: true, opts: [
    { l: 'Antrag stellen', fn: co => { const a = r2(0.015 * co.rev); co.cash = r2(co.cash + a); return `${fmtE(a, 0)} landen in der Firmenkasse.`; } }] },
  award: { t: 'Branchenpreis', rare: 0, w: 2, tx: 'Die Firma gewinnt einen vielbeachteten Branchenpreis.', def: 0, auto: true, opts: [
    { l: 'Feiern', fn: co => { co.brand = Math.min(100, co.brand + 10); return 'Marke +10.'; } }] },
  cyber: { t: 'Cyberangriff', rare: 1, w: 3, tx: 'Erpresser haben die IT lahmgelegt und verlangen Lösegeld.', def: 1, opts: [
    { l: 'Lösegeld zahlen (2 % Umsatz)', fn: co => { cost(co, 0.02); return 'Die Systeme laufen wieder.'; } },
    { l: 'Systeme neu aufbauen (1 % Umsatz)', fn: co => { cost(co, 0.01); addMod(co, { k: 'cyber', g: -0.02, m: 0, q: 2 }); return 'Wachstum −2 Punkte für 2 Quartale.'; } }] },
  recall: { t: 'Produktrückruf', rare: 1, w: 3, tx: 'Ein Qualitätsmangel macht einen Rückruf nötig.', ok: co => hasSec(co, 'auto', 'health', 'cons', 'chem', 'semi', 'ind'), def: 1, opts: [
    { l: 'Transparent aufklären (1,5 % Umsatz)', fn: co => { cost(co, 0.015); co.brand = Math.max(0, co.brand - 10); return 'Marke −10.'; } },
    { l: 'Abwiegeln', fn: co => { if (Math.random() < 0.5) { co.brand = Math.max(0, co.brand - 30); cost(co, 0.02); return 'Der Skandal fliegt auf: Marke −30, Kosten 2 % des Umsatzes.'; } co.brand = Math.max(0, co.brand - 5); return 'Es bleibt ruhig: Marke −5.'; } }] },
  fire: { t: 'Brand im Werk', rare: 1, w: 2, tx: 'Ein Feuer beschädigt einen Standort.', def: 0, auto: true, opts: [
    { l: 'Versicherung regelt es', fn: co => { cost(co, 0.03); if (co.sites > 2) co.sites--; return 'Schaden 3 % des Umsatzes' + (co.sites > 1 ? '.' : ', der Standort wird wieder aufgebaut.'); } }] },
  breakthrough: { t: 'Innovationsdurchbruch', rare: 1, w: 3, tx: 'Die Entwickler melden einen Durchbruch.', def: 0, auto: true, opts: [
    { l: 'Nutzen', fn: co => { addMod(co, { k: 'bt', g: 0.03, m: 0, q: 4 }); return 'Wachstum +3 Punkte für 4 Quartale.'; } }] },
  investor: { t: 'Strategischer Partner', rare: 1, w: 2, tx: 'Ein Partner bietet einen Kooperationsvertrag mit Vorauszahlung an.', def: 0, opts: [
    { l: 'Annehmen', fn: co => { const a = r2(0.03 * co.rev); co.cash = r2(co.cash + a); co.brand = Math.min(100, co.brand + 3); return `${fmtE(a, 0)} Vorauszahlung in die Firmenkasse, Marke +3.`; } }, { l: 'Ablehnen', fn: () => 'Keine Veränderung.' }] }
};
// Häufige Ereignisse 18 %, seltene 4 % je Quartal; bei Streikgefahr (Stimmung < 30) wird der Tarifkonflikt wahrscheinlicher
const P_COMMON = 0.18, P_RARE = 0.04;
function drawEvent(A, co) {
  const r0 = Math.random(); if (r0 >= P_COMMON + P_RARE) return; const rare = r0 < P_RARE;
  const pool = Object.entries(CO_DECK).filter(([, c]) => !!c.rare === rare && (!c.ok || c.ok(co))).map(([k, c]) => [k, c.w * (k === 'strike' && co.staff < 30 ? 3 : 1)]);
  let r = Math.random() * pool.reduce((s, p) => s + p[1], 0), k = pool[0] && pool[0][0]; for (const [id, w] of pool) { if (r < w) { k = id; break; } r -= w; }
  const c = CO_DECK[k]; if (!c) return;
  if (c.auto) { const msg = c.opts[0].fn(co, A); log(co, `${c.t}: ${msg}`); ENV.note(A, `${co.name}: ${c.t}. ${c.tx} ${msg}`, 'up', 'info'); return; }
  co.ev = { k, q: co.qs };
  ENV.note(A, `${co.name}: ${c.t} – ${c.tx} Entscheide unter „Unternehmen“, sonst gilt die Standardwahl zum nächsten Quartalsabschluss.`, rare ? 'dn' : '', 'info');
}

/* ---------- Aktionen des Eigentümers (von peAct in peops.js weitergereicht) ---------- */
const cover = co => { const i = co.debt * (co.rate || 0); return i > 0 ? coEbit(co) / i : Infinity; };
const cooling = (co, k, n) => !!co.pcd && co.pcd[k] !== undefined && co.qs - co.pcd[k] < n;
// Kosten zahlen: erst Firmenkasse, Rest als Schulden; null = ok, sonst Fehlertext
function pay(co, amt) {
  if (!(amt > 0)) return null;
  if (cover(co) < PERK_COVER) return `Gesperrt: Die Zinsdeckung liegt unter ${fmt(PERK_COVER, 1)}× – erst Schulden abbauen.`;
  const e = coEbit(co), d = co.debt + Math.max(0, amt - co.cash); if (d > PERK_LEV * Math.max(e, 0) + 1e-9) return `Zu hoch verschuldet: Danach lägen die Schulden über ${PERK_LEV} × EBIT.`;
  const c = Math.min(co.cash, amt); co.cash = r2(co.cash - c); co.debt = r2(co.debt + amt - c); return null;
}
const venture = A => A.venture && (A.venture.status === 'private_startup' || A.venture.status === 'public_listed') ? A.venture : null;
const boostV = (v, pmf, q) => { v.pmf = clamp((v.pmf || 0) + pmf, 0, 1); if (q) v.quality = clamp((v.quality || 0) + q, 0, 1); };
// Jede aktive Perk-Aktion: { err } oder { ok }
const ACTS = {
  tech: (A, co) => { const v = venture(A); if (!v) return { err: 'Dafür brauchst du ein eigenes Startup (Unternehmensgründung).' }; return { pay: 0.02, run: () => { addMod(co, { k: 'act', g: 0.015, m: 0, q: 4 }); boostV(v, 0.02, 0.01); ENV.dirty(A); return `Die Kooperation mit ${v.name} läuft: Wachstum +1,5 Punkte für 4 Quartale, das Startup gewinnt Produkt-Markt-Passung.`; } }; },
  semi: (A, co) => { const v = venture(A); if (!v) return { err: 'Dafür brauchst du ein eigenes Startup (Unternehmensgründung).' }; return { pay: 0.02, run: () => { addMod(co, { k: 'act', g: 0, m: 0.01, q: 4 }); boostV(v, 0, 0.03); ENV.dirty(A); return `Fertigungskapazität für ${v.name} reserviert: Marge +1 Punkt für 4 Quartale, Produktqualität des Startups steigt.`; } }; },
  auto: (A, co) => ({ pay: 0.01, run: () => { addMod(co, { k: 'act', g: 0.025, m: -0.005, q: 4 }); co.brand = Math.min(100, co.brand + 3); return 'Leasing-Programm gestartet: Wachstum +2,5, Marge −0,5 Punkte für 4 Quartale, Marke +3.'; } }),
  cons: (A, co) => ({ pay: 0, run: () => { addMod(co, { k: 'act', g: 0, m: 0.02, q: 4 }); const risk = co.brand < 45 ? 0.6 : 0.35; co.brand = Math.max(0, co.brand - 5); if (Math.random() < risk) { addMod(co, { k: 'churn', g: -0.03, m: 0, q: 4 }); return 'Preise erhöht: Marge +2 Punkte für 4 Quartale – aber Kunden wandern ab, Wachstum −3 Punkte für 4 Quartale.'; } return 'Preise erhöht: Marge +2 Punkte für 4 Quartale. Die Kunden bleiben treu.'; } }),
  fin: (A, co) => ({ pay: 0, run: () => { const x = 0.03 * co.rev * (1 + 1.2 * (Math.random() + Math.random() + Math.random() - 1.5)); co.pko = r2(co.pko - x); const loss = x < 0; return loss ? `Handelsverlust: etwa ${fmtE(-x, 0)} belasten das nächste Quartal.` : `Handelsgewinn: etwa ${fmtE(x, 0)} verbessern das nächste Quartal.`; } }),
  energy: (A, co) => ({ pay: 0.015, run: () => { addMod(co, { k: 'act', g: 0, m: 0, q: 4, floor: -0.01 / 4 }); return 'Preise gesichert: Das Quartalswachstum fällt für 4 Quartale nicht unter −1 Punkt (annualisiert).'; } }),
  health: (A, co) => { if (co.pipe) return { err: 'Es läuft bereits ein Pipeline-Projekt.' }; return { pay: 0.05, run: () => { co.pipe = { q: 0 }; return 'Pipeline-Projekt gestartet – nach 3 Quartalen entscheidet die Zulassung.'; } }; },
  ind: (A, co) => { const v = venture(A); return { pay: 0.01, run: () => { addMod(co, { k: 'act', g: 0, m: 0.01, q: 4 }); if (v) { boostV(v, 0, 0.03); ENV.dirty(A); } return `Rahmenvertrag geschlossen: Marge +1 Punkt für 4 Quartale${v ? `, ${v.name} bekommt günstige Vorprodukte` : ' (ohne eigenes Startup entfällt der Startup-Vorteil)'}.`; } }; },
  tel: (A, co) => { if (!A.pu) return { err: 'Du brauchst einen Pulse-Account (Tab Pulse), damit die Kampagne Follower erreichen kann.' }; return { pay: 0.01, run: () => { const f = Math.round(Math.min(20000, 500 + 0.05 * A.pu.fol) * (1 + synTier(A, co))); A.pu.fol += f; addMod(co, { k: 'act', g: 0.01, m: 0, q: 2 }); ENV.dirty(A); return `Kampagne: ${fmt(f, 0)} neue Pulse-Follower, Wachstum +1 Punkt für 2 Quartale.`; } }; },
  chem: (A, co) => { const v = venture(A); return { pay: 0.01, run: () => { addMod(co, { k: 'act', g: 0, m: 0.01, q: 4 }); if (v) { boostV(v, 0, 0.03); ENV.dirty(A); } return `Rohstoffvertrag geschlossen: Marge +1 Punkt für 4 Quartale${v ? `, ${v.name} bekommt Konzernpreise` : ' (ohne eigenes Startup entfällt der Startup-Vorteil)'}.`; } }; },
  util: (A, co) => ({ pay: 0.05, run: () => { addMod(co, { k: 'act', g: 0.02, m: 0.005, q: 8 }); return 'Netzausbau beschlossen: Wachstum +2, Marge +0,5 Punkte für 8 Quartale.'; } }),
  realty: (A, co) => ({ pay: 0.03, run: () => { addMod(co, { k: 'act', g: 0.015, m: 0.005, q: 6 }); return 'Modernisierung beschlossen: Wachstum +1,5, Marge +0,5 Punkte für 6 Quartale.'; } })
};
export function perkAct(A, co, k, v) {
  if (!['perk', 'site', 'brand', 'staff', 'evt'].includes(k)) return undefined;
  perkInit(co);
  if (k === 'evt') {
    const c = co.ev && CO_DECK[co.ev.k], i = Math.round(Number(v)); if (!c) return { err: 'Es ist keine Entscheidung offen.' }; if (!(i >= 0 && i < c.opts.length)) return { err: 'Ungültige Wahl.' };
    const msg = c.opts[i].fn(co, A); log(co, `${c.t}: ${c.opts[i].l}`); co.ev = null; return { ok: `${c.t} – „${c.opts[i].l}“. ${msg || ''}` };
  }
  if (k === 'perk') {
    const P = perkOf(co); if (!P) return { err: 'Für diesen Sektor gibt es keine Branchen-Fähigkeit.' };
    if (cooling(co, 'perk', P.act.cool)) return { err: `${P.act.nm} ist erst ${P.act.cool} Quartale nach der letzten Nutzung wieder möglich.` };
    const a = ACTS[co.perk || co.sector](A, co); if (a.err) return a; const e = pay(co, r2((a.pay || 0) * co.rev)); if (e) return { err: e };
    co.pcd.perk = co.qs; return { ok: `${P.act.nm}: ${a.run()}${a.pay ? ` (Kosten ${fmtE(a.pay * co.rev, 0)})` : ''}` };
  }
  const D = PE_DEPTH[k === 'site' ? 'sites' : k];
  if (k === 'site') {
    if (co.sites >= D.max) return { err: `Mehr als ${D.max} Standorte sind nicht vorgesehen.` };
    const c = r2(D.c * co.rev * co.sites), e = pay(co, c); if (e) return { err: e }; co.sites++; return { ok: `Standort ${co.sites} eröffnet (${fmtE(c, 0)}): Wachstum steigt, Fixkosten auch.` };
  }
  if (cooling(co, k, D.cool)) return { err: `Das ist erst ${D.cool} Quartale nach der letzten Maßnahme wieder möglich.` };
  const c = r2(D.c * co.rev), e = pay(co, c); if (e) return { err: e }; co.pcd[k] = co.qs;
  if (k === 'brand') { co.brand = Math.min(100, co.brand + 10); return { ok: `Marke gestärkt (${fmtE(c, 0)}): jetzt ${co.brand} von 100.` }; }
  co.staff = Math.min(100, co.staff + 12); return { ok: `Gehaltsrunde (${fmtE(c, 0)}): Stimmung jetzt ${co.staff} von 100.` };
}
export const perkCool = (co, k, n) => cooling(co, k, n);
export const perkCost = (co, k) => k === 'perk' ? (() => { const P = perkOf(co); return P ? (({ tech: 0.02, semi: 0.02, auto: 0.01, fin: 0, cons: 0, energy: 0.015, health: 0.05, ind: 0.01, tel: 0.01, chem: 0.01, util: 0.05, realty: 0.03 })[co.perk || co.sector] || 0) * co.rev : 0; })() : k === 'site' ? PE_DEPTH.sites.c * co.rev * (co.sites || 1) : PE_DEPTH[k].c * co.rev;

/* ---------- Kartellauflage statt hartem Verbot (Teilverkauf nach der Übernahme) ---------- */
export const CARTEL = { max: 0.55, cut: 0.1, maxFrac: 0.5 };
// Teilverkauf nach der Übernahme: f des Geschäfts wird mit 10 % Abschlag verkauft (Erlös tilgt zuerst Schulden), Rest geht an den Eigentümer
export function cartelSell(A, co, f) {
  const ev = coEbit(co) * co.mult, proceeds = r2(f * Math.max(0, ev) * (1 - CARTEL.cut)), rep = r2(Math.min(proceeds, f * co.debt)), toOwner = r2(proceeds - rep), cPart = r2(co.cost * f);
  co.rev = r2(co.rev * (1 - f)); co.debt = r2(co.debt - rep); co.cost = r2(co.cost - cPart);
  if (toOwner > 0) { A.cash += toOwner; const pnl = r2(toOwner - cPart); A.realized += pnl; book(A, 'pnl', pnl, `Kartellauflage ${co.name}`); }
  ENV.note(A, `Kartellauflage: Die Wettbewerbsbehörde verlangt den Verkauf von ${fmt(f * 100, 0)} % des Geschäfts von ${co.name} (Abschlag 10 %). Erlös ${fmtE(proceeds, 0)}, davon ${fmtE(rep, 0)} Schuldentilgung, ${fmtE(toOwner, 0)} an ${A.kind === 'hold' ? A.name : 'dich'}.`, 'dn');
}

/* ---------- Anbindung an andere Module (nur Flags / Zahlen lesen) ---------- */
// Banklizenz: Finanzfirmen im Konzern senken die Vermögensschwelle (−25 % je Firma, höchstens −50 %); bank.js liest ENV.licF
ENV.licF = A => { const n = ((A && A.pe) || []).filter(c => (c.perk || c.sector) === 'fin').length; return Math.max(0.5, 1 - 0.25 * n); };
// Kreditrahmen: stabiler Cashflow von Energie/Versorgern und der Immobilienbestand als Pfand; credit.js liest ENV.credX
ENV.credX = A => { let x = 0; for (const co of (A && A.pe) || []) { const p = co.perk || co.sector; if (p === 'energy' || p === 'util') x += 1.2 * Math.max(0, coEbit(co) - co.debt * (co.rate || 0)); else if (p === 'realty') x += 0.4 * coValue(co); } return x; };
