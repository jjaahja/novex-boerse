// NOVEX Börse – Luxus & Prestige 2: Sammlerstücke, Stiftungen, Museen und Raumfahrt (Preise von Mio. bis Bio. €) sowie Sportteams.
// Die neuen Besitztümer hängen an die vorhandene Liste LUX an: Kauf, Rückkauf (80 %), Vorrat der Bank, Rangliste, Lombard-Pfand und Vermögensbewertung laufen unverändert.
// Dazu kommen laufender Unterhalt bzw. Ertrag (täglich, Senke in die Reserve) und neue gestufte Erfolge für Prestigepunkte.
// Sportteams sind kleine Firmen nach dem Muster von peops.js: eigene Vereinskasse, Strategie (Gehälter), Sponsoring und Saisonergebnisse.
// Markt-State: M.l2 = { tm: { id: { own, on, val, cash, q, brand, ti, rk, st, sp, hist } }, season: { n, end } } · Konto: A.team = [ids], A.l2 = { tt, skip }
import { M, hook, ENV, book, availCash, gauss, clamp, dayStart, fmt, fmtE, r2, DAY, addNews, logHist, pct } from './engine.js';
import { LUX } from './data.js';
import { ACH_STEPS, ACH_CATS, PRESTIGE } from './achievements.js';
import { propVal } from './prop.js';

// cat: sam = Sammlerstück, inst = Institution (Stiftung, Museum …), raum = Raumfahrt · up: Unterhalt p. a. (Anteil am Preis) · inc: Ertrag p. a.
export const LUX2 = [
  { id: 'kunst', cat: 'sam', name: 'Gemälde „Bulle im Nebel“', price: 4.5e6, supply: 4, desc: 'Ein Meisterwerk der Börsenmalerei. Hängt im Salon und wird in jedem Katalog erwähnt.' },
  { id: 'oldtimer', cat: 'sam', name: 'Ferrino 250 GTO (Oldtimer)', price: 18e6, supply: 2, desc: 'Nur zwei Exemplare im Spiel. Wer sie hat, fährt sie nicht – er zeigt sie.' },
  { id: 'jet', cat: 'sam', name: 'Privatjet Gulfwind G700', price: 65e6, supply: 3, up: 0.02, desc: 'Interkontinental, mit eigenem Schlafzimmer. Unterhalt 2 % des Preises im Jahr.' },
  { id: 'weingut', cat: 'sam', name: 'Weingut Château Novex', price: 30e6, supply: 2, inc: 0.01, desc: 'Grand-Cru-Lage mit eigener Kellerei. Ein Weinjahrgang bringt 1 % des Werts im Jahr ein.' },
  { id: 'schloss', cat: 'sam', name: 'Schloss Eltzburg', price: 95e6, supply: 2, up: 0.005, desc: 'Burg mit Park und 40 Zimmern. Unterhalt 0,5 % im Jahr.' },
  { id: 'megayacht', cat: 'sam', name: 'Megayacht „Kapitalfluss“', price: 420e6, supply: 1, up: 0.015, desc: '140 Meter, Helikopterdeck und U-Boot. Unterhalt 1,5 % im Jahr.' },
  { id: 'diamant', cat: 'sam', name: 'Der „Stern von Talera“ (Diamant)', price: 260e6, supply: 1, desc: '312 Karat, tiefblau. Der teuerste Stein der Welt.' },
  { id: 'stiftung', cat: 'inst', name: 'Novex-Stiftung für Bildung', price: 60e6, supply: 6, up: 0.01, desc: 'Stipendien für 5.000 Studierende. Ausgaben 1 % des Stiftungskapitals im Jahr. Zählt für Prestige.' },
  { id: 'museum', cat: 'inst', name: 'Museum für Moderne Kunst', price: 450e6, supply: 3, up: 0.01, desc: 'Dein Name über dem Portal. Betrieb 1 % im Jahr. Zählt für Prestige.' },
  { id: 'oper', cat: 'inst', name: 'Opernhaus Novexia', price: 1.4e9, supply: 1, up: 0.01, desc: 'Das Haus mit der besten Akustik des Kontinents. Zählt für Prestige.' },
  { id: 'uni', cat: 'inst', name: 'Eigene Universität „Novex Institute“', price: 6e9, supply: 1, up: 0.008, desc: 'Forschung und Lehre unter deinem Namen. Zählt für Prestige.' },
  { id: 'satelliten', cat: 'raum', name: 'Satellitenflotte „Orbita“', price: 25e9, supply: 2, up: 0.006, desc: '600 Satelliten für weltweites Internet. Raumfahrt-Pionier.' },
  { id: 'mond', cat: 'raum', name: 'Mondbasis-Konsortium', price: 180e9, supply: 1, up: 0.004, desc: 'Ständig bewohnte Station am Südpol des Mondes.' },
  { id: 'mars', cat: 'raum', name: 'Marsmission „Ares Novex“', price: 1.2e12, supply: 1, up: 0.003, desc: 'Die erste Kolonie auf dem Mars. Das ultimative Endgame-Prestigeprojekt.' }
];
for (const it of LUX2) if (!LUX.some(x => x.id === it.id)) LUX.push(it);
export const lux2Def = id => LUX2.find(x => x.id === id);

/* ---------- Unterhalt und Erträge (täglich) ---------- */
hook('open', days => {
  const dt = Math.max(1, days || 1);
  for (const A of ENV.accounts()) {
    if (A.kind === 'hold' || !A.lux) continue; let cost = 0, inc = 0;
    for (const it of LUX2) { const n = A.lux[it.id] || 0; if (!n) continue; if (it.up) cost += n * it.price * it.up * dt / 365; if (it.inc) inc += n * it.price * it.inc * dt / 365; }
    if (!cost && !inc) continue; cost = r2(cost); inc = r2(inc);
    if (inc > 0) { A.cash += inc; A.realized += inc; book(A, 'div', inc, 'Erträge aus Sammlerstücken'); }
    if (cost > 0) { if (availCash(A, null, true) >= cost) { A.cash -= cost; ENV.collect(cost); book(A, 'prop', -cost, 'Unterhalt und Stiftungsausgaben'); } else { const l = A.l2 || (A.l2 = { tt: 0, skip: 0 }); l.skip = (l.skip || 0) + 1; if (l.skip === 1 || l.skip % 30 === 0) ENV.note(A, `Unterhalt (${fmtE(cost, 0)}) offen: Auf dem Verrechnungskonto fehlt freies Guthaben.`, 'dn', 'risk'); } }
    ENV.dirty(A);
  }
});

/* ---------- Sportteams ---------- */
export const TEAMS = [
  { id: 'eis', name: 'Eisadler Hockey', sport: 'Eishockey', p0: 30e6, q0: 54, desc: 'Traditionsverein mit treuer Fankurve. Kleine Liga, kleines Risiko.' },
  { id: 'bul', name: 'Börsen-Bullen Basketball', sport: 'Basketball', p0: 45e6, q0: 58, desc: 'Der Klub der Finanzstadt. Bekannt für Sponsoren aus der Branche.' },
  { id: 'fcn', name: 'FC Novexia', sport: 'Fußball', p0: 80e6, q0: 62, desc: 'Der größte Fußballverein des Landes. Hohe Einnahmen, hohe Gehälter.' },
  { id: 'rac', name: 'Taleria Racing Team', sport: 'Motorsport', p0: 320e6, q0: 66, desc: 'Werksteam mit eigener Rennstrecke. Teure Technik, riesige Marke.' },
  { id: 'tit', name: 'Kaiserstadt Titans', sport: 'American Football', p0: 750e6, q0: 70, desc: 'Meister-Franchise mit ausverkauftem Stadion. Teuerster Verein der Liga.' },
  { id: 'cup', name: 'Segel-Syndikat „Aurora“', sport: 'Segeln', p0: 2.4e9, q0: 74, desc: 'Herausforderer im Pokal der Meere. Eine Milliardärs-Spielwiese.' }
];
export const TEAM = { season: 14 * DAY, clubs: 12, rev: 0.0042, prize: 0.0015, spons: 0.0008, wage: 0.0042, grow: 0.004, buy: 1.05, sell: 0.92, max: 2 };
export const TEAM_ST = { sparen: { name: 'Sparkurs', w: 0.55, dq: -3, desc: 'Gehälter ×0,55, die Mannschaft altert: Qualität pendelt sich bei etwa 30 ein.' }, normal: { name: 'Solide', w: 1, dq: 0, desc: 'Normale Gehälter, Qualität pendelt sich bei etwa 60 ein.' }, star: { name: 'Starkult', w: 1.6, dq: 3, desc: 'Gehälter ×1,6, Superstars heben die Qualität auf bis zu 90.' } };
export const TEAM_SP = { loc: { name: 'Regional', desc: 'Stabile Partner vor Ort: Sponsoring unabhängig von der Platzierung (×0,7).' }, glob: { name: 'Global', desc: 'Konzernpartner mit Prämien: ×1,3, aber nur bei Platz 1–6 voll, sonst 40 %.' } };
export const teamDef = id => TEAMS.find(t => t.id === id);

hook('init', () => {
  if (!M.l2) M.l2 = { tm: {}, season: { n: 1, end: 0 } };
  for (const d of TEAMS) { const o = M.l2.tm[d.id] || (M.l2.tm[d.id] = { own: null, on: '', val: d.p0, cash: 0, q: d.q0, brand: 50, ti: 0, rk: 0, st: 'normal', sp: 'loc', hist: [] }); if (!(o.val > 0)) o.val = d.p0; if (!o.hist) o.hist = []; }
  if (!M.l2.season.end) M.l2.season.end = dayStart(M.t) + TEAM.season;
});
export const teamVal = A => { let v = 0; if (A && A.team && M.l2) for (const id of A.team) { const o = M.l2.tm[id]; if (o && o.own === A.uid) v += o.val + o.cash; } return v; };
ENV.teamVal = teamVal;
const acctOf = uid => { for (const A of ENV.accounts()) if (A.uid === uid) return A; return null; };
// Saisonabschluss: Platzierung gegen 11 Konkurrenten, Einnahmen (Spielbetrieb, Prämien, Sponsoring) minus Gehälter, Wertentwicklung
function settleSeason() {
  const S = M.l2.season;
  for (const d of TEAMS) {
    const o = M.l2.tm[d.id], perf = o.q + 7 * gauss(); let rk = 1; for (let i = 0; i < TEAM.clubs - 1; i++) if (55 + 12 * gauss() > perf) rk++;
    o.rk = rk; o.hist.unshift(rk); if (o.hist.length > 8) o.hist.length = 8; const top = (TEAM.clubs - rk) / (TEAM.clubs - 1); // 1 = Meister
    const st = TEAM_ST[o.st] || TEAM_ST.normal, spf = o.sp === 'glob' ? (rk <= 6 ? 1.3 : 0.4) : 0.7;
    const rev = o.val * (TEAM.rev * (0.7 + 0.6 * o.brand / 100) + TEAM.prize * top + TEAM.spons * spf * (0.5 + o.brand / 100) * (0.6 + 0.8 * top)), wage = o.val * TEAM.wage * st.w, net = r2(rev - wage);
    o.q = clamp(o.q + st.dq - 0.1 * (o.q - 60), 25, 95); o.brand = clamp(o.brand + 6 * top - 2.5 + 0.8 * gauss(), 10, 100);
    o.val = r2(o.val * Math.exp(TEAM.grow * (6.5 - rk) / 5.5 + 0.004 * gauss())); if (rk === 1) { o.ti++; }
    if (rk === 1) addNews(`${d.name} gewinnt die Meisterschaft (${d.sport})`, 1, null, { cat: 'macro', sub: o.own ? `Besitzer: ${o.on}` : 'Verein ohne Besitzer' });
    if (!o.own) { o.cash = 0; continue; }
    const A = acctOf(o.own); if (!A) { o.own = null; o.on = ''; continue; }
    if (rk === 1) { const l = A.l2 || (A.l2 = { tt: 0, skip: 0 }); l.tt = (l.tt || 0) + 1; }
    if (net >= 0) o.cash = r2(o.cash + net);
    else { const lack = -net, fromK = Math.min(o.cash, lack); o.cash = r2(o.cash - fromK); const rest = r2(lack - fromK);
      if (rest > 0) { if (availCash(A, null, true) >= rest) { A.cash -= rest; book(A, 'prop', -rest, `${d.name}: Saisonverlust`); } else { o.q = clamp(o.q - 5, 25, 95); ENV.note(A, `${d.name}: Die Kasse reicht nicht für die Gehälter – Stars wandern ab (Qualität −5).`, 'dn', 'risk'); } } }
    ENV.note(A, `Saison ${S.n} ${d.name}: Platz ${rk}, ${net >= 0 ? 'Überschuss' : 'Defizit'} ${fmtE(Math.abs(net), 0)}${rk === 1 ? ' – MEISTER!' : ''}`, rk <= 3 || net > 0 ? 'up' : 'dn'); ENV.dirty(A);
  }
  S.n++; S.end = S.end + TEAM.season; if (S.end <= M.t) S.end = dayStart(M.t) + TEAM.season;
}
hook('open', () => { if (M.l2 && M.t >= M.l2.season.end) settleSeason(); });
const guard = A => A.kind === 'hold' ? 'Teams können nur Spieler besitzen.' : !M.l2 ? 'Der Sportmarkt ist noch nicht geöffnet.' : null;
export function teamBuy(A, b) {
  const g = guard(A); if (g) return g; const d = teamDef(String(b.id)), o = d && M.l2.tm[d.id]; if (!d) return 'Unbekanntes Team.';
  if (o.own) return `${d.name} gehört bereits ${o.on}.`; if ((A.team || []).length >= TEAM.max) return `Höchstens ${TEAM.max} Teams.`;
  const price = r2(o.val * TEAM.buy); if (price > availCash(A, null, true) + 1e-6) return `${d.name} kostet ${fmtE(price, 0)} (Wert ${fmtE(o.val, 0)} + 5 % Ablöse).`;
  A.cash -= price; ENV.collect(price - o.val); o.own = A.uid; o.on = A.name; o.cash = 0; (A.team || (A.team = [])).push(d.id);
  book(A, 'prop', -(price - o.val), `Ablöse ${d.name}`); logHist(A, { t: M.t, id: '', nm: d.name, side: 'Teamkauf', q: 1, px: price, amt: price, fee: price - o.val, pnl: null });
  ENV.note(A, `${d.name} gehört jetzt dir. Saisonende in ${fmt((M.l2.season.end - M.t) / DAY, 0)} Tagen.`, 'up'); ENV.dirty(A); return null;
}
export function teamSell(A, b) {
  const g = guard(A); if (g) return g; const d = teamDef(String(b.id)), o = d && M.l2.tm[d.id]; if (!d || o.own !== A.uid) return 'Dieses Team gehört dir nicht.';
  const get = r2(o.val * TEAM.sell), back = o.cash; A.cash += get + back; ENV.collect(o.val - get); A.realized += get - o.val;
  book(A, 'prop', -(o.val - get), `Verkaufsabschlag ${d.name}`); o.own = null; o.on = ''; o.cash = 0; A.team = (A.team || []).filter(x => x !== d.id);
  logHist(A, { t: M.t, id: '', nm: d.name, side: 'Teamverkauf', q: 1, px: get, amt: get, fee: o.val - get, pnl: null });
  ENV.note(A, `${d.name} verkauft: ${fmtE(get + back, 0)} (inkl. Vereinskasse)`, ''); ENV.dirty(A); return null;
}
export function teamCfg(A, b) {
  const g = guard(A); if (g) return g; const d = teamDef(String(b.id)), o = d && M.l2.tm[d.id]; if (!d || o.own !== A.uid) return 'Dieses Team gehört dir nicht.';
  if (b.st !== undefined) { if (!TEAM_ST[b.st]) return 'Unbekannte Strategie.'; o.st = b.st; } if (b.sp !== undefined) { if (!TEAM_SP[b.sp]) return 'Unbekanntes Sponsoring.'; o.sp = b.sp; }
  ENV.dirty(A); return null;
}
export function teamCash(A, b) { // Vereinskasse: positiv einzahlen, negativ entnehmen
  const g = guard(A); if (g) return g; const d = teamDef(String(b.id)), o = d && M.l2.tm[d.id]; if (!d || o.own !== A.uid) return 'Dieses Team gehört dir nicht.';
  const x = r2(Number(b.amt)); if (!isFinite(x) || !x) return 'Betrag fehlt.';
  if (x > 0) { if (x > availCash(A, null, true) + 1e-6) return 'Nicht genug freies Guthaben.'; A.cash -= x; o.cash = r2(o.cash + x); }
  else { if (-x > o.cash + 1e-6) return `Die Vereinskasse enthält nur ${fmtE(o.cash, 0)}.`; o.cash = r2(o.cash + x); A.cash -= x; }
  ENV.dirty(A); return null;
}

/* ---------- Erfolgsstufen für Prestige ---------- */
if (!ACH_CATS.some(c => c[0] === 'prestige')) ACH_CATS.push(['prestige', 'Besitz & Prestige']);
const ownedCat = (A, c) => LUX2.reduce((s, it) => s + (it.cat === c ? (A.lux && A.lux[it.id] || 0) : 0), 0);
const sumLux = A => LUX.reduce((s, it) => s + (A.lux && A.lux[it.id] || 0) * it.price, 0);
const NEW_STEPS = [
  { id: 'collect', cat: 'prestige', name: 'Wert der Sammlung', unit: '€', metric: A => sumLux(A), steps: [[1e7, 'bronze', '10 Mio. €'], [1e8, 'silber', '100 Mio. €'], [1e9, 'gold', '1 Mrd. €'], [1e10, 'platin', '10 Mrd. €'], [1e11, 'diamant', '100 Mrd. €']] },
  { id: 'inst', cat: 'prestige', name: 'Stiftungen und Institutionen', unit: '', metric: A => ownedCat(A, 'inst'), steps: [[1, 'bronze', 'Erste Stiftung'], [2, 'silber', 'Zwei Institutionen'], [3, 'gold', 'Mäzen'], [5, 'platin', 'Kulturkönig'], [7, 'diamant', 'Weltmäzen']] },
  { id: 'space', cat: 'prestige', name: 'Raumfahrt', unit: '', metric: A => ownedCat(A, 'raum'), steps: [[1, 'gold', 'Raumfahrt-Pionier'], [2, 'platin', 'Mondbasis'], [3, 'diamant', 'Marsmission']] },
  { id: 'club', cat: 'prestige', name: 'Sportvereine', unit: '', metric: A => (A.team || []).length + ((A.l2 && A.l2.tt) || 0) * 0, steps: [[1, 'bronze', 'Eigener Verein'], [2, 'silber', 'Zwei Vereine']] },
  { id: 'titles', cat: 'prestige', name: 'Meistertitel als Besitzer', unit: '', metric: A => (A.l2 && A.l2.tt) || 0, steps: [[1, 'silber', 'Erste Meisterschaft'], [3, 'gold', 'Dreifacher Meister'], [10, 'platin', 'Dynastie'], [25, 'diamant', 'Ewiger Meister']] },
  { id: 'estate', cat: 'prestige', name: 'Immobilienportfolio', unit: '€', metric: A => propVal(A), steps: [[1e7, 'bronze', '10 Mio. €'], [1e8, 'silber', '100 Mio. €'], [1e9, 'gold', '1 Mrd. €'], [1e10, 'platin', '10 Mrd. €'], [1e11, 'diamant', '100 Mrd. €']] }
];
for (const s of NEW_STEPS) if (!ACH_STEPS.some(x => x.id === s.id)) ACH_STEPS.push(s);
{ const w = ACH_STEPS.find(x => x.id === 'wealth'); if (w) for (const [v, t, l] of [[1e13, 'diamant', '10 Bio. €'], [1e14, 'diamant', '100 Bio. €']]) if (!w.steps.some(z => z[0] === v)) w.steps.push([v, t, l]); } // oberhalb von 1 Bio.
for (const r of [{ min: 6000, name: 'Weltikone' }, { min: 12000, name: 'Jahrhundert-Name' }]) if (!PRESTIGE.some(x => x.min === r.min)) PRESTIGE.push(r);
