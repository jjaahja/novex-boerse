// NOVEX Börse – Immobilienmarkt: Objekte in acht Regionen, handelbar in Einheiten (Wohnungen, Büroflächen, Zimmer …).
// Preis folgt Leitzins (Kapitalisierung), Konjunktur und Inflation; Miete ist ein laufender Ertrag mit wählbarer Mietpreis-Politik.
// Tickschonend: Preise und Mieten werden nur einmal je Handelstag bei Börseneröffnung gerechnet (kein Eingriff in den Minutentakt).
// Markt-State: M.prop = { day, k (Inflationsfaktor), o: { id: { p, free, h: [Tagespreise], s } } } · Konto: A.prop = { id: { q, cost, t0, pol, inc, ct } }
// Käufer zahlen Erwerbsnebenkosten (Grunderwerbsteuer, Makler), Verkäufer eine Courtage, beides fließt in die Zentralbank-Reserve (ENV.fee).
import { M, hook, ENV, book, availCash, gauss, clamp, dayStart, fmt, fmtE, r2, DAY, addNews, logHist, lombardValue } from './engine.js';
import { effDebt, MC_HARD } from './credit.js';

export const PROP = [
  { id: 'wohn', name: 'Wohnquartier Nordstadt', kind: 'Wohnen', reg: 'Nordstadt', p0: 350000, supply: 600, y: 0.036, dur: 7, cyc: 0.5, vol: 0.06, unit: 'Wohnung', desc: 'Gefragte Mietwohnungen in der Nordstadt. Stabiler Ertrag, reagiert vor allem auf Zinsen.' },
  { id: 'buero', name: 'Bürotürme Finanzviertel', kind: 'Büro', reg: 'Finanzviertel', p0: 4200000, supply: 150, y: 0.048, dur: 11, cyc: 1.2, vol: 0.11, unit: 'Etage', desc: 'Prime-Büroflächen im Bankenviertel. Konjunktur- und zinsempfindlich.' },
  { id: 'handel', name: 'Einkaufszentrum Rheinallee', kind: 'Handel', reg: 'Rheinallee', p0: 2800000, supply: 120, y: 0.056, dur: 9, cyc: 1.0, vol: 0.12, unit: 'Ladenfläche', desc: 'Großes Einkaufszentrum. Hoher Ertrag, schwankt mit dem Konsumklima.' },
  { id: 'logi', name: 'Logistikpark Hafen', kind: 'Logistik', reg: 'Hafenstadt', p0: 1500000, supply: 200, y: 0.052, dur: 8, cyc: 0.7, vol: 0.08, unit: 'Halle', desc: 'Lagerhallen am Containerhafen. Profitiert vom Onlinehandel.' },
  { id: 'hotel', name: 'Grandhotel Seeblick', kind: 'Hotel', reg: 'Seenland', p0: 6500000, supply: 60, y: 0.062, dur: 8, cyc: 1.6, vol: 0.16, unit: 'Zimmerflügel', desc: 'Fünf-Sterne-Hotel am See. Hoher Ertrag, stark konjunkturabhängig.' },
  { id: 'villa', name: 'Villen am Seeufer', kind: 'Luxuswohnen', reg: 'Seenland', p0: 12000000, supply: 40, y: 0.029, dur: 12, cyc: 0.6, vol: 0.07, unit: 'Villa', desc: 'Exklusive Villen mit Seezugang. Niedriger Ertrag, aber ein ruhiger Wertspeicher.' },
  { id: 'rz', name: 'Rechenzentrum-Campus', kind: 'Rechenzentrum', reg: 'Technologiepark', p0: 9000000, supply: 80, y: 0.059, dur: 9, cyc: 0.9, vol: 0.14, unit: 'Modul', desc: 'Serverflächen für Cloud-Anbieter. Langfristige Mietverträge, hohe Nachfrage.' },
  { id: 'resort', name: 'Ferienresort Costa Taleria', kind: 'Ferien', reg: 'Südküste', p0: 3000000, supply: 100, y: 0.068, dur: 7, cyc: 1.4, vol: 0.18, unit: 'Bungalowpark', desc: 'Ferienanlage an der Südküste. Höchster Ertrag, aber auch die größten Schwankungen.' }
];
export const PROP_POL = {
  low: { name: 'Sozial', mult: 0.8, occ: 0.99, up: 0.4, vac: 0, desc: 'Niedrige Mieten, volle Auslastung (99 %), 60 % weniger Instandhaltung. Sicher, bei ertragsschwachen Objekten fast so gut wie marktüblich.' },
  fair: { name: 'Marktüblich', mult: 1, occ: 0.94, up: 1, vac: 0, desc: 'Ortsübliche Mieten, 94 % Auslastung.' },
  high: { name: 'Hochpreisig', mult: 1.25, occ: 0.83, up: 1, vac: 0.003, desc: 'Spitzenmieten, 83 % Auslastung und zeitweise 30 Tage Leerstand ohne Miete – in schwacher Konjunktur öfter.' }
};
export const PROP_COST = { buy: 0.065, sell: 0.025, quick: 0.03, quickDays: 7, tax: 0.002, upkeep: 0.008, ltv: 0.5, impact: 0.25, maxShare: 0.4, minPx: 0.35, vacDays: 30 };
const NEUTRAL_LZ = 0.025;
const POSN3 = n => `${n}: Leerstand sinkt, Mieten steigen`, NEGN3 = n => `${n}: Mieterwechsel und Sanierungsstau drücken den Wert`;
export const propDef = id => PROP.find(p => p.id === id);

/* ---------- Markt ---------- */
hook('init', () => {
  if (!M.prop) M.prop = { day: 0, k: 1, o: {} };
  for (const d of PROP) {
    const o = M.prop.o[d.id] || (M.prop.o[d.id] = { p: d.p0, free: d.supply, h: [], s: 0 });
    if (!(o.p > 0)) o.p = d.p0; if (!(o.free >= 0)) o.free = d.supply; if (!o.h) o.h = []; if (!o.h.length) o.h.push(Math.round(o.p));
  }
});
export const propPx = id => { const o = M.prop && M.prop.o[id]; return o ? o.p : 0; };
const mac = () => M.mac || { gdp: 1.5, conf: -8 };
// Fairer Wert einer Einheit: Ausgangspreis × Inflationsfaktor × Zinswirkung (Duration) × Konjunktur
function fair(d) {
  const lz = M.lz === undefined ? M.r : M.lz, m = mac();
  return d.p0 * M.prop.k * Math.exp(-d.dur * (lz - NEUTRAL_LZ) + 0.012 * d.cyc * (m.gdp - 1.5) + 0.003 * d.cyc * (m.conf + 8) / 5);
}
export const propMonth = (id, n = 21) => { const h = M.prop && M.prop.o[id] ? M.prop.o[id].h : []; return h.length > n ? h[h.length - 1] / h[h.length - 1 - n] - 1 : h.length > 1 ? h[h.length - 1] / h[0] - 1 : 0; };
export const propRent = (d, pol) => { const P = PROP_POL[pol || 'fair'] || PROP_POL.fair; return d.y * P.mult * P.occ; }; // Bruttomietrendite p. a. nach Politik
// Leerstand: Wahrscheinlichkeit je Tag (Hochpreisig), abhängig von der Konjunktur; danach vacDays Tage ohne Miete
export const vacRate = (d, pol) => (PROP_POL[pol || 'fair'] || PROP_POL.fair).vac * clamp(1 - 0.35 * d.cyc * (mac().gdp - 1.5), 0.3, 3);
const vacShare = (d, pol) => { const k = vacRate(d, pol) * PROP_COST.vacDays; return k / (1 + k); }; // erwarteter Zeitanteil ohne Miete
export const propUp = pol => PROP_COST.upkeep * (PROP_POL[pol || 'fair'] || PROP_POL.fair).up;
export const propNet = (d, pol) => propRent(d, pol) * (1 - vacShare(d, pol)) - propUp(pol) - PROP_COST.tax; // erwartete Nettorendite p. a.

hook('open', days => {
  const P = M.prop; if (!P) return; const today = dayStart(M.t); if (P.day === today) return; P.day = today;
  const dt = Math.max(1, days || 1), infl = (M.infl === undefined ? 2.2 : M.infl) / 100;
  P.k *= Math.exp(0.8 * infl * dt / 365);
  for (const d of PROP) {
    const o = P.o[d.id], f = fair(d); o.s = 0.85 * (o.s || 0) + 0.015 * gauss(); // Stimmung (träge)
    let r = 0.02 * dt * Math.log(f / o.p) + d.vol * Math.sqrt(dt / 365) * gauss() + 0.1 * o.s * Math.sqrt(dt);
    if (Math.random() < 0.012 * Math.min(dt, 5)) { const e = (Math.random() < 0.5 ? -1 : 1) * (0.025 + Math.random() * 0.03); r += e; addNews(e > 0 ? POSN3(d.name) : NEGN3(d.name), e > 0 ? 1 : -1, null, { cat: 'macro', sub: `${d.kind} · ${d.reg}: ${e > 0 ? '+' : ''}${fmt(e * 100, 1)} %` }); }
    o.p = clamp(o.p * Math.exp(clamp(r, -0.12, 0.12)), d.p0 * PROP_COST.minPx, d.p0 * 4 * Math.max(1, P.k));
    o.h.push(Math.round(o.p)); if (o.h.length > 90) o.h.splice(0, o.h.length - 90);
  }
  // Mieten (nur Konten mit Immobilien)
  for (const A of ENV.accounts()) {
    if (A.kind === 'hold' || !A.prop) continue; let net = 0, tax = 0, any = false;
    for (const id in A.prop) { const e = A.prop[id], d = propDef(id); if (!d || !(e.q > 0)) continue; any = true;
      if (!(e.vac > M.t) && Math.random() < 1 - Math.pow(1 - vacRate(d, e.pol), dt)) { e.vac = M.t + PROP_COST.vacDays * DAY; ENV.note(A, `Leerstand: Mieter ziehen aus „${d.name}“ aus. ${PROP_COST.vacDays} Tage lang kommt dort keine Miete.`, 'dn', 'money'); }
      const v = e.q * propPx(id), rent = e.vac > M.t ? 0 : v * propRent(d, e.pol) * dt / 365, cost = v * propUp(e.pol) * dt / 365, t = v * PROP_COST.tax * dt / 365;
      net += rent - cost - t; tax += t; e.inc = r2((e.inc || 0) + rent - cost - t); }
    if (!any) continue; net = r2(net); A.cash += net; A.realized += net; book(A, 'rent', net, 'Mieten abzüglich Instandhaltung und Grundsteuer'); if (tax > 0) ENV.collect(tax);
    A.pr = { t: M.t, d: net }; ENV.dirty(A);
  }
});

/* ---------- Bewertung ---------- */
export function propVal(A) { let v = 0; if (A && A.prop && M.prop) for (const id in A.prop) v += (A.prop[id].q || 0) * propPx(id); return v; }
ENV.propVal = A => propVal(A) + (ENV.teamVal ? ENV.teamVal(A) : 0); // Immobilien + Sportteams (lux2.js)
ENV.propLV = A => propVal(A) * PROP_COST.ltv;
export const propRows = A => PROP.map(d => { const e = A.prop && A.prop[d.id], o = M.prop.o[d.id]; return { d, o, e: e && e.q > 0 ? e : null, px: o.p, v: e ? e.q * o.p : 0 }; });

/* ---------- Aktionen ---------- */
const pr = A => A.prop || (A.prop = {});
function guard(A) { if (A.kind === 'hold') return 'Immobilien können nur Spieler halten.'; if (!M.prop) return 'Der Immobilienmarkt ist noch nicht geöffnet.'; return null; }
export function propBuy(A, b) {
  const g = guard(A); if (g) return g; const d = propDef(String(b.id)), q = Math.floor(Number(b.q)); if (!d) return 'Unbekanntes Objekt.'; if (!(q >= 1)) return 'Mindestens 1 Einheit.';
  const o = M.prop.o[d.id]; if (q > o.free) return `Nur noch ${fmt(o.free, 0)} von ${d.supply} Einheiten frei.`;
  const have = (A.prop && A.prop[d.id] ? A.prop[d.id].q : 0); if (have + q > Math.floor(d.supply * PROP_COST.maxShare)) return `Höchstens ${Math.floor(d.supply * PROP_COST.maxShare)} Einheiten (${PROP_COST.maxShare * 100} %) je Objekt und Spieler.`;
  const imp = PROP_COST.impact * q / d.supply, px = o.p * (1 + imp / 2), amt = r2(px * q), fee = r2(amt * PROP_COST.buy), tot = amt + fee;
  if (tot > availCash(A, null, true) + 1e-6) return `Nicht genug freies Guthaben: ${fmtE(tot, 0)} nötig (Kaufpreis ${fmtE(amt, 0)} + Nebenkosten ${fmtE(fee, 0)}).`;
  A.cash -= tot; ENV.fee(fee); book(A, 'prop', -fee, `Erwerbsnebenkosten ${d.name}`);
  const e = pr(A)[d.id] || (pr(A)[d.id] = { q: 0, cost: 0, t0: M.t, pol: 'fair', inc: 0 }); e.q += q; e.cost = r2(e.cost + tot); e.ct = M.t; // ct: letzter Kauf (Spekulationsfrist)
  o.free -= q; o.p *= 1 + imp;
  logHist(A, { t: M.t, id: '', nm: d.name, side: 'Immobilienkauf', q, px, amt, fee, pnl: null });
  ENV.note(A, `${fmt(q, 0)} × ${d.unit} „${d.name}“ gekauft: ${fmtE(amt, 0)} + ${fmtE(fee, 0)} Nebenkosten`, 'up'); ENV.dirty(A); return null;
}
export function propSell(A, b, forced) {
  const g = guard(A); if (g) return g; const d = propDef(String(b.id)), e = A.prop && A.prop[String(b.id)]; if (!d || !e || !(e.q > 0)) return 'Du besitzt dieses Objekt nicht.';
  const q = Math.min(e.q, Math.floor(Number(b.q))); if (!(q >= 1)) return 'Mindestens 1 Einheit.';
  const o = M.prop.o[d.id], imp = PROP_COST.impact * q / d.supply * (forced ? 1.6 : 1), px = o.p * (1 - imp / 2), amt = r2(px * q);
  const quick = M.t - (e.ct || 0) < PROP_COST.quickDays * DAY, fee = r2(amt * (forced ? 0.05 : PROP_COST.sell + (quick ? PROP_COST.quick : 0))), net = r2(amt - fee);
  const c = e.cost * q / e.q, pnl = net - c; A.cash += net; A.realized += pnl; ENV.fee(fee); book(A, 'pnl', pnl, `${d.name} (Verkauf)`);
  e.q -= q; e.cost = r2(e.cost - c); o.free += q; o.p *= 1 - imp; if (e.q <= 0) delete A.prop[d.id];
  logHist(A, { t: M.t, id: '', nm: d.name, side: forced ? 'Zwangsverkauf' : 'Immobilienverkauf', q, px, amt, fee, pnl });
  ENV.note(A, `${fmt(q, 0)} × ${d.unit} „${d.name}“ ${forced ? 'zwangsverkauft' : 'verkauft'}: ${fmtE(net, 0)} netto${quick && !forced ? ' (inkl. Spekulationsfrist-Zuschlag)' : ''}`, forced ? 'dn' : '', forced ? 'risk' : undefined); ENV.dirty(A); return null;
}
export function propPolicy(A, b) {
  const g = guard(A); if (g) return g; const e = A.prop && A.prop[String(b.id)]; if (!e || !(e.q > 0)) return 'Du besitzt dieses Objekt nicht.'; if (!PROP_POL[b.pol]) return 'Unbekannte Mietpreis-Politik.';
  e.pol = b.pol; ENV.dirty(A); return null;
}
// Bei einem Kredit ohne verwertbare Wertpapiere (Notbremse bei 125 % des Beleihungswerts) verkauft die Bank Immobilien zwangsweise
hook('step', () => {
  if (!M.prop) return;
  for (const A of ENV.accounts()) {
    if (A.kind === 'hold' || !A.prop || !(A.cash < 0)) continue;
    for (let n = 0; n < 6; n++) {
      const debt = effDebt(A), lv = lombardValue(A); if (!(debt > 0.5) || (lv > 0 && debt / lv < MC_HARD)) break;
      const id = Object.keys(A.prop).sort((a, b) => A.prop[b].q * propPx(b) - A.prop[a].q * propPx(a))[0]; if (!id) break;
      if (propSell(A, { id, q: Math.max(1, Math.ceil(A.prop[id].q / 4)) }, true)) break;
    }
  }
});
