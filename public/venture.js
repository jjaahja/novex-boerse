// NOVEX Börse – Ventures: das eigene Startup von der Garage bis zur Börse.
// Läuft im Spieltakt automatisch mit (Autopilot), der Spieler steuert über Strategie-Regler, Quartals-Board-Meetings und eine ruhige Entscheidungs-Inbox.
// Verzahnt mit Börse (Marktanteile kosten gelistete Rivalen Gewinn), Makro (Zinsen, Konsumklima, Zölle) und Neobroker-Depot (Börsengang als echte Aktie).
import { M, hook, ENV, I, minuteOfDay, OPEN_MIN, addNews, setWhy, book, availCash, applyTrade, addStock, recomputeDerived, fmt, fmtE, fmtBig, pct, r2, clamp, gauss, pick, dayStart, DAY, coreFlow } from './engine.js';
import { TREES, RING, MASTER_SOFT, LANE_STEPS, RADAR, FOCUS, NODE_STEPS, NODE_COST, BIZ_MODELS, VENTURE_STAGES, VENTURE_MIN, VENTURE_SHARES, IPO_MIN_QUARTERS, EXECS, EXEC_PAY, EXEC_ESOP, VC_ROUNDS, VC_NAMES, CAMPAIGNS, SECTOR_SENS, sensOf } from './data.js';
import { sectorRev, peerPS, rivalsOf, rivalProfile, rateFactor } from './company.js';
import { addTradingDays, scheduleReport, payDividend, qLabel } from './events.js';
import { totals, derivValue, weekStart } from './engine.js';
import { REGIONS, regionOpen, regionCost, LEAKS, ACTIVIST_GAP, CATS, catReq, sizeFactor, catPremium, ANTITRUST_REV } from './venture-ops.js';
import { CRISES, crisisCandidates, boardVote, MOVES, SECONDARY, secondaryQuote } from './venture-ops.js';
import { PIPE_MODELS, LEAD_OPS, newLead, leadOp, CHANNELS, MIX0, mixCac, fatigueStep, SITES, siteFactor, SUPPLY_CMD, ORDER, SRV } from './venture-ops.js';
import { TASKS, TB_CAP, TODO, taskPhase, taskDef, taskEffect, capEffect, effectText, okrDeck, okrProgress, okrText, OKR } from './venture-ops.js';
import { benchmark } from './venture-play.js';
import { RELEASE, REACTIONS, launchResolve, releaseSeed, exposure, complianceHit, COMPLIANCE, BANDS, bookbuild, OFFICE, archetype, ARCH, SUPPLY, STAKE_MIN, rng as prng } from './venture-play.js';

const PRICE = { low: { arpu: 0.8, conv: 1.3, churn: 0.85, name: 'Günstig' }, normal: { arpu: 1, conv: 1, churn: 1, name: 'Marktüblich' }, premium: { arpu: 1.25, conv: 0.7, churn: 1.2, name: 'Premium' } };
const GROWTH = { lean: 0.12, normal: 0.25, aggressive: 0.45 };
const RD_NEED = { saas: 8000, b2c: 6000, fintech: 10000, deeptech: 16000, cleantech: 16000, biotech: 0 };
const OPEX_K = [0.40, 0.40, 0.33, 0.28]; // Team- und Verwaltungskosten in % vom Rohertrag je Phase (margenschwache Modelle haben schlankere Teams)
const TRIAL = [{ name: 'Präklinik', cost: 6000, p: 0.75, minQ: 2 }, { name: 'Phase I', cost: 60000, p: 0.7, minQ: 2 }, { name: 'Phase II', cost: 600000, p: 0.65, minQ: 3 }, { name: 'Phase III & Zulassung', cost: 4000000, p: 0.75, minQ: 4 }]; // minQ: Mindestdauer in Quartalen – Studien lassen sich nicht beliebig beschleunigen
const PIPE = [500000, 8000000, 300000000, 6500000000];                // Bewertung der Wirkstoff-Pipeline je erreichter Studienphase
const TICKET = [0.3, 0.6, 1, 1.3];                                  // erst kleine Kunden (Mittelstand), später Konzerne
const SAL_MAX = [800, 2500, 10000, 30000];                          // marktübliches Gründergehalt je Quartal und Phase (mehr akzeptieren die Investoren nicht)
export const salaryOf = v => Math.min(v.salary || 0, SAL_MAX[Math.min(v.stage, 3)]);
const HUSTLE = { saas: 3.2, b2c: 700, fintech: 160, deeptech: 0.9, cleantech: 0.7, biotech: 0.6 }; // vom Gründer selbst gewonnene Kunden je Quartal
export { PRICE, GROWTH, TRIAL, PIPE, SAL_MAX };
export const vm = v => BIZ_MODELS[v.model];
export const vstage = v => VENTURE_STAGES[v.stage];
// Dauer eines Startup-Quartals in Handelstagen: Phase × Branchentempo ab dem Scale-Up (Hardware, Energie und Pharma haben längere Zyklen)
export const LISTED_Q = 63; // Quartal nach dem Börsengang in Handelstagen (Fokusbaum 3.0: schneller als ein Kalenderquartal)
export const qDays = v => v.status === 'public_listed' ? LISTED_Q : Math.max(4, Math.round(vstage(v).qd * (v.stage >= 2 || vm(v).trial ? vm(v).pace || 1 : 1))); // Garage & Traction: wöchentliches Board-Meeting (Pharma folgt dem Studienkalender)
const qName = qi => `Q${qi % 4 + 1} J${Math.floor(qi / 4) + 1}`;

/* ---------- Kennzahlen (Browser und Server) ---------- */
const approvedNow = v => !vm(v).trial || (v.trial && v.trial.phase >= 4);
function fxOf(v, k) { let f = 1; for (const e of v.fx || []) if (e.k === k && e.until > v.qi) f *= e.m; return f; }
const ex = (v, role) => v.execs && v.execs[role] ? EXECS[role].a.find(a => a.k === v.execs[role].k).fx : {};
export function segTAM(v) { const now = sectorRev(v.sector), base = v.tamBase || now; return vm(v).tam * (base > 0 ? clamp(now / base, 0.5, 2) : 1) * (CATS[v.cat || 0] || CATS[0]).mult * (1 + (v.reg2 || []).reduce((s, r) => s + (REGIONS[r] ? REGIONS[r].tam : 0), 0)); }
export function vShare(v) { return clamp(v.arr / segTAM(v), 0, 0.95); }
export function unit(v) {
  const m = vm(v), P = priceOf(v), sh = vShare(v), tf = treeFx(v), mac = M.mac || { conf: -8 }, tar = M.mac ? M.mac.tarImp || 0 : 0;
  const confF = 1 - m.sens.cons * clamp((-8 - mac.conf) / 40, -0.3, 0.5); // schwaches Konsumklima drückt Preise und Abschlüsse
  const priceF = P.arpu * tf.arpu * fxOf(v, 'arpu') * (1 + 0.25 * m.moat * clamp(v.arr / 5e7, 0, 1)) * (m.sens.cons > 0.5 ? confF : 1), ticket = TICKET[Math.min(v.stage, 3)];
  const arpu = (v.arpuB || m.arpu * ticket) * priceF, arpuNew = m.arpu * ticket * priceF;
  const net = sh > 0.2 ? 1 - Math.min(1, m.net + tf.net) * clamp((sh - 0.2) * 2, 0, 0.5) : 1;                                  // Netzwerkeffekte senken die Akquisekosten
  const cac = m.cac * ticket * tf.cac * (1 + tbOf(v, 'cac')) * (v.model === 'b2c' ? mixCac(v.mix, v.fat, v.pmf) : 1) * (ex(v, 'growth').cac || 1) * fxOf(v, 'cac') * net * (1 - 0.04 * (v.fame || 0)) * (1 + 2 * Math.max(0, sh - 0.5)) / (0.45 + 0.55 * v.pmf) / (m.sens.cons > 0.5 ? confF : 1);
  const prem = v.hyper && v.hyper.on && !hyperReady(v);
  const churn = clamp(m.churn * P.churn * tf.churn * (ex(v, 'growth').churn || 1) * fxOf(v, 'churn') * (1.5 - 0.8 * v.pmf) * (1.3 - 0.3 * v.quality) * (1 - 0.3 * m.moat * clamp(v.arr / 2e7, 0, 1)) * (prem ? 2.6 : 1), 0.005, 0.6);
  const gm = clamp(m.gm + tf.gm + (m.hyper && v.ops && v.ops.srv ? SRV[v.ops.srv].gm : 0) + 0.02 * synergy(v) - complexity(v) + (ex(v, 'coo').gm || 0) + (m.hyper ? 0 : 0.15 * clamp(v.arr / 5e7, 0, 1)) - m.sens.tar * tar / 100 * 0.5 * (v.tarShield ? 0.2 : 1) - (v.reg && v.reg.until > v.qi ? 0.04 : 0) - ((v.fx || []).some(e => e.k === 'gmcut' && e.until > v.qi) ? 0.1 : 0), 0.05, 0.92);
  return { arpu, arpuNew, priceF, ticket, cac, churn, gm, ltv: arpuNew / 4 * gm / churn, ratio: cac > 0 ? arpuNew / 4 * gm / churn / cac : 0, share: sh, conv: m.conv * P.conv * tf.conv * effOf(v).conv * officeOf(v).conv * Math.min(1, 0.45 + 0.12 * v.qi + 0.3 * v.pmf) };
}
// Preisniveau (Regler 0,8–1,3): höherer Preis = mehr Umsatz je Kunde, weniger Abschlüsse, etwas mehr Kündigungen
const PL = { low: 0.85, normal: 1, premium: 1.2 };
export const plOf = v => v.pl !== undefined ? v.pl : PL[v.price] || 1;
export function priceOf(v) { const p = plOf(v); return { arpu: p, conv: Math.pow(p, -1.3), churn: Math.pow(p, 0.85) }; }
// Effizienz (Regler 0–1): schlanke Organisation senkt Fixkosten, kostet aber Vertriebskraft und etwas Produktqualität
export const effOf = v => { const e = v.eff === undefined ? 0.5 : v.eff; return { opex: (1.15 - 0.3 * e) * (1 - (v.burnCut || 0)), conv: 1.1 - 0.2 * e, q: 0.03 * (0.5 - e) }; };
// Wachstumsbudget je Quartal in % der Kasse: Vertrieb + F&E (alte Spielstände: Tempo-Stufe × Aufteilung)
const SPLIT = { lean: 0.12, normal: 0.25, aggressive: 0.45 };
export const ratesOf = v => v.sR !== undefined ? { s: v.sR, r: v.rR } : { s: (SPLIT[v.growth] || 0.25) * (1 - v.rd), r: (SPLIT[v.growth] || 0.25) * v.rd };
export function hyperReady(v) { const m = vm(v); if (!m.hyper) return false; const u = unitNoHyper(v); return v.pmf >= 0.8 && u.ratio >= 3; }
function unitNoHyper(v) { const h = v.hyper; v.hyper = { on: false }; const u = unit(v); v.hyper = h; return u; }
const cashMix = e => e.mix !== undefined ? e.mix : e.esop ? 1 : 0; // Anteil der Vergütung in Mitarbeiteranteilen
// Quartalskosten (Team, Infrastruktur, Führungskräfte) – ohne Marketing und F&E
export function opexQ(v) {
  let base = (900 * (1 + v.stage) + OPEX_K[Math.min(v.stage, 3)] * v.arr / 4 * unit(v).gm) * (ex(v, 'cfo').opex || 1) * (ex(v, 'coo').opex || 1); // wächst mit dem Geschäft, ohne Sprung beim Phasenwechsel
  for (const r in v.execs || {}) base += EXEC_PAY[Math.min(v.stage, 3)] * EXECS[r].a.find(a => a.k === v.execs[r].k).pay * (v.execs[r].pf || 1) * officeOf(v).talent * (1 + tbOf(v, 'hire')) * (1 - cashMix(v.execs[r]));
  const tf = treeFx(v), integ = (v.clk || []).some(c => c.k === 'int') ? 1.1 : 1; // Tech Debt, Fehlentwicklungen am Markt vorbei und Integrationen kosten laufend
  return officeOf(v).opex + opsOpex(v) + base * effOf(v).opex * (1 + tbOf(v, 'opex')) * tf.opex * (1 + 0.3 * (v.debt || 0)) * (1 + 0.03 * (v.miss || 0)) * integ + hyperTeam(v) + capOpex(v) + salaryOf(v);
}
// Wachstumsbudget: wird beim Board-Meeting (oder bei Strategiewechsel) aus der Kasse festgelegt und dann im Quartal ausgegeben – auch wenn die Kasse schrumpft
export const budgetRate = v => { const r = ratesOf(v); return Math.min(0.95, (r.s + r.r) * (v.hyper && v.hyper.on ? 3 : 1)); };
export const rdShare = v => { const r = ratesOf(v); return r.s + r.r > 0 ? r.r / (r.s + r.r) : 0.5; };
// Aggressives Wachstum und Hyperscaling binden Ausgaben an den Umsatzplan statt an die Kasse (Teams, Verträge, Werbebuchungen) – reichen Kasse und Unit Economics nicht, droht die Pleite
export const budgetFloor = v => { const r = ratesOf(v); return Math.max(clamp((r.s + r.r - 0.25) / 0.2, 0, 1) * 0.35, v.hyper && v.hyper.on ? 1 : 0) * v.arr / 4; }; // ab 25 % der Kasse je Quartal werden Ausgaben fest verplant
export function setBudget(v) { v.budget = Math.max(Math.max(0, v.cash) * budgetRate(v), budgetFloor(v)); v.budgetLeft = v.budget; }
export function spendQ(v) { return v.budget === undefined ? Math.max(Math.max(0, v.cash) * budgetRate(v), budgetFloor(v)) : v.budget; }
// Hyperscaling baut Fixkosten auf (Leute, Server, Büros), die nicht sofort wieder verschwinden
export const hyperTeam = v => (v.hyperCost || 0);
// Fabriken, Anlagen und Labore kosten laufend Personal und Wartung – wer zu früh ausbaut, trägt hohe Fixkosten
export const capOpex = v => (v.capexSum || 0) * 0.05;
export function burnM(v) { const u = unit(v), net = v.arr / 4 * u.gm - opexQ(v) - spendQ(v); return Math.max(0, -net / 3); } // pro Startup-Monat
export function runway(v) { if (v.cash <= 0) return 0; const b = burnM(v); return b > 0 ? v.cash / b : Infinity; }
// Modellbewertung: ARR × Multiple (Peers, Wachstum, PMF, Zinsen) – nie unter der Kasse
export function valuation(v) {
  if (!v || v.status === 'failed') return 0;
  const m = vm(v), last = v.q.length ? v.q[v.q.length - 1] : null, prev = v.q.length > 1 ? v.q[v.q.length - 2] : null;
  const g = last && prev && prev.arr > 0 ? last.arr / prev.arr - 1 : 0.3;
  const peer = clamp(peerPS(v.sector) / 4, 0.6, 2), cfo = ex(v, 'cfo').val || 1;
  const mult = m.mult * (1 + 0.8 * m.moat) * clamp(1 + 1.8 * g, 0.5, 2.5) * (0.5 + 0.5 * v.pmf) * rateFactor(m.sens.rate) * peer * cfo * (1 + (v.pr || 0)) * (v.down || 1) * sizeFactor(v.arr) * catPremium(v.cat);
  let V = v.arr * mult;
  if (m.trial && v.trial && v.trial.phase < 4) V = Math.max(V, PIPE[v.trial.phase] * (0.5 + v.pmf) * clamp(0.3 + v.trial.prog, 0.3, 1.3) * rateFactor(m.sens.rate));
  V += (v.pat || []).reduce((s, p) => s + p.v * p.d / p.D, 0) * rateFactor(m.sens.rate); // befristete Patente (Erstanmelder, nicht verlängerbar)
  const d = debtOf(v), net = Math.max(0, d - Math.max(0, v.cash)); // Bankkredite: Nettoschulden (über die Kasse hinaus) mindern den Eigenkapitalwert
  return Math.max(0, V - net, Math.max(0, v.cash) + (v.cap ? (v.cap.level - 1) * m.cap.cost * 0.4 : 0) - d); // nur selbst gebaute Kapazität zählt als Substanz
}
export const debtOf = v => (v && v.loans || []).reduce((s, l) => s + l.amt, 0); // offene Bankkredite (public/vloan.js)
export const founderPct = v => v.capt ? v.capt.founder : 1;
// Anrechnung im Nettovermögen (illiquide, mit Abschlag je Phase) und als Kreditsicherheit
// Beteiligungen an Startups von Mitspielern (Startup-Börse, public/vx.js): Abbild beim Käufer, vom Server aktuell gehalten
export const vxHoldValue = A => (A && A.vh || []).reduce((s, e) => s + e.pct * e.val * e.liq, 0);
export function ventureValue(A) { const v = A && A.venture, h = vxHoldValue(A); if (!v || v.status !== 'private_startup') return h; return founderPct(v) * valuation(v) * vstage(v).liq + h; }
export function ventureLTV(v) { if (!v || v.status !== 'private_startup') return 0; return v.stage >= 2 || (v.rounds || []).some(r => r === 'a' || r === 'b' || r === 'c') ? 0.2 : 0; }
ENV.ventVal = ventureValue;
ENV.ventLV = A => { const v = A.venture; return v && v.status === 'private_startup' ? founderPct(v) * valuation(v) * ventureLTV(v) : 0; };

/* ---------- Gründung & Steuerung ---------- */
export function found(A, b) {
  if (A.venture && A.venture.status === 'private_startup') return 'Du führst bereits ein Startup.';
  if (A.venture && A.venture.status === 'public_listed') return 'Du bist bereits CEO eines börsennotierten Unternehmens.';
  const m = BIZ_MODELS[b.model]; if (!m) return 'Unbekanntes Geschäftsmodell.';
  const name = String(b.name || '').trim().replace(/\s+/g, ' ').slice(0, 28); if (name.length < 2) return 'Bitte einen Namen (2–28 Zeichen) angeben.';
  const amt = Number(b.amt); if (!(amt >= VENTURE_MIN)) return `Startkapital: mindestens ${fmtE(VENTURE_MIN, 0)}.`;
  if (amt > availCash(A) + 1e-6) return `Nicht genug Guthaben (verfügbar ${fmtE(Math.max(0, availCash(A)))}).`;
  const nw0 = totals(A).total; A.cash -= amt; book(A, 'venture', -amt, `Gründung ${name}`);
  const rivals = rivalsOf(m.sector).map(x => x.id), w = {}; let tot = 0; for (const id of rivals) { const x = I(id); tot += x.fin.rev; } for (const id of rivals) w[id] = tot > 0 ? I(id).fin.rev / tot : 1 / rivals.length;
  A.venture = { status: 'private_startup', name, model: b.model, sector: m.sector, t0: M.t, stage: 0, qi: 0, day: 0, cash: amt, invested: amt, customers: 0, arr: 0, pmf: m.trial ? 0.35 : 0.25, quality: 1, price: 'normal', growth: 'normal', rd: m.trial ? 0.8 : 0.5, salary: 0,
    hyper: { on: false, since: 0 }, cap: m.cap ? { level: 1, building: 0, qLeft: 0, cost: m.cap.cost } : null, trial: m.trial ? { phase: 0, prog: 0 } : null, rdSum: 0,
    tamBase: sectorRev(m.sector), rivals, w, lost: {}, lastShare: 0, capt: { founder: 1, esop: 0, inv: [] }, execs: {}, fx: [], inbox: [], q: [], cur: blankCur(), board: 70, rounds: [], target: null, seq: 1 };
  A.venture.bm = { nw0: r2(nw0), ix0: M.inst.WELTIX ? M.inst.WELTIX.price : 0 }; A.venture.rel = { n: 0, next: 8 }; A.venture.off = 0; A.venture.cpl = 0;
  migrate(A.venture); daily5(A, A.venture); A.venture.shk = drawShock(A.venture); A.venture.plan = planOf(A.venture); // Gründer-Alltag, Wochen-Agenda und Prognose-Korridor gleich ab Tag 0
  addNews(`Neues Startup: ${name} will den Markt für ${m.sub} aufmischen`, 0, rivals.slice(0, 2), { cat: 'company', sub: `Gegründet von ${A.name} mit ${fmtE(amt, 0)} Startkapital. Gegner sind etablierte Konzerne wie ${rivals.map(id => I(id).name).slice(0, 2).join(' und ')}.` });
  note(A, `${name} ist gegründet! Erstes Board-Meeting in ${qDays(A.venture)} Tagen.`, 'tier'); ENV.event(A, 'founder'); ENV.dirty(A); return null;
}
// Benachrichtigung + Eintrag in der Chronik des Startups (die Oberfläche zeigt, was deine Entscheidungen bewirkt haben)
function note(A, msg, tone) { ENV.note(A, msg, tone); const v = A.venture; if (v) chron(v, msg, tone); }
// Firmen-Ticker: die letzten 10 Ereignisse mit Handelstag seit Gründung (hält A.venture klein)
function chron(v, msg, tone) { if (v._sim) return; (v.log = Array.isArray(v.log) ? v.log : []).unshift({ d: v.age || 0, t: M.t, m: String(msg).slice(0, 160), k: tone || '' }); if (v.log.length > 10) v.log.length = 10; }
const blankCur = () => ({ rev: 0, gross: 0, opex: 0, mkt: 0, rd: 0, capex: 0, newC: 0, churnC: 0, days: 0 });
const own = A => { const v = A.venture; return v && v.status === 'private_startup' ? v : null; };
// Gehört das Startup einer Holding (holding.js), fließt Geld von und an die Holding statt an den Gründer
const payee = A => ENV.payee ? ENV.payee(A, 'v') : A;
const live = A => { const v = A.venture; return v && (v.status === 'private_startup' || v.status === 'public_listed') ? v : null; }; // privat oder börsennotiert
export function fund(A, amt) {
  const v = A.venture; if (!v || (v.status !== 'private_startup' && v.status !== 'public_listed')) return 'Kein aktives Unternehmen.';
  amt = Number(amt); if (!(amt >= 100)) return 'Mindestens 100 €.';
  const P = payee(A), via = P !== A ? ` aus ${P.name}` : '';
  if (amt > availCash(P) + 1e-6) return P !== A ? `${P.name} hat nicht genug freies Guthaben (${fmtE(Math.max(0, availCash(P)))}).` : `Nicht genug Guthaben (verfügbar inkl. Wertpapierkredit ${fmtE(Math.max(0, availCash(A)))}).`;
  P.cash -= amt; v.cash += amt; v.invested += amt; book(P, 'venture', -amt, `Einlage ${v.name}`); if (P !== A) ENV.dirty(P);
  if (v.budget !== undefined) { const add = amt * budgetRate(v); v.budget += add; v.budgetLeft = (v.budgetLeft || 0) + add; } // Einlage wirkt sofort aufs laufende Quartalsbudget (F&E und Vertrieb), nicht erst beim nächsten Board-Meeting
  if (v.status === 'private_startup') v.plan = planOf(v); // mehr Budget → neuer Prognose-Korridor bis zum Board-Meeting
  note(A, `${fmtE(amt)}${via} in ${v.name} eingelegt – ohne Verwässerung.${A.cash < 0 && P === A ? ' Finanziert über deinen Wertpapierkredit.' : ''}`, 'up'); ENV.dirty(A); return null;
}
// Ausschüttung aus der Firmenkasse (nur privates Startup): Alle Gesellschafter erhalten anteilig, du deinen Gründeranteil.
// Gesperrt bleibt eine Reserve aus offenen Bankkrediten, dem verplanten Quartalsbudget und zwei Quartalen Fixkosten. Mit Investoren braucht es eine Board-Mehrheit.
export const VPAY = { min: 100, reserveQ: 2 };
export function payoutInfo(v) {
  if (!v || v.status !== 'private_startup') return null;
  const f = founderPct(v), reserve = r2(debtOf(v) + Math.max(0, v.budgetLeft || 0) + VPAY.reserveQ * opexQ(v)), free = Math.max(0, r2(v.cash - reserve));
  return { f, reserve, free, max: r2(free * f), drawn: v.drawn || 0 };
}
export function vDraw(A, amt) {
  const v = own(A); if (!v) return 'Ausschüttungen gibt es nur für ein privates Startup (als AG: Dividende oder Rückkauf).';
  const lk = ceoLocked(v); if (lk) return lk;
  amt = r2(Number(amt)); if (!(amt >= VPAY.min)) return `Mindestens ${fmtE(VPAY.min, 0)}.`;
  if (v.cash <= 0 || (v.fail || 0) > 0) return 'Die Firmenkasse ist leer oder das Startup in der Insolvenz-Rettungsfrist.';
  const I0 = payoutInfo(v); if (!(I0.f > 0)) return 'Du hältst keine Anteile mehr.';
  if (amt > I0.max + 0.5) return I0.max > 0 ? `Höchstens ${fmtE(I0.max, 0)} möglich (Reserve ${fmtE(I0.reserve, 0)} bleibt in der Kasse${I0.f < 1 ? `, der Rest geht anteilig an die übrigen Gesellschafter` : ''}).` : `Nichts frei: Die Kasse (${fmtE(v.cash, 0)}) deckt gerade die Reserve von ${fmtE(I0.reserve, 0)} (Bankkredite, verplantes Quartalsbudget, zwei Quartale Fixkosten).`;
  if ((v.capt.inv || []).length) { const e = voteErr(v, 'payout'); if (e) return e; }
  amt = Math.min(amt, I0.max); const out = r2(amt / I0.f), P = payee(A), via = P !== A ? ` an ${P.name}` : '';
  v.cash = r2(v.cash - out); v.invested = r2(Math.max(0, v.invested - amt)); v.drawn = r2((v.drawn || 0) + amt);
  P.cash += amt; book(P, 'venture', amt, `Ausschüttung ${v.name}`); if (P !== A) ENV.dirty(P);
  if (ENV.vxDist && (v.capt.pl || []).length) ENV.vxDist(A, v, out); // Mitspieler-Beteiligungen erhalten ihren Anteil bar
  v.plan = planOf(v);
  note(A, `${fmtE(amt, 0)} aus der Firmenkasse von ${v.name}${via} ausgeschüttet${out - amt > 1 ? ` – insgesamt ${fmtE(out, 0)}, der Rest ging anteilig an die übrigen Gesellschafter` : ''}.`, 'up'); ENV.dirty(A); return null;
}
export function vSetStrategy(A, b) { // ältere Einzel-Aktionen (Tempo-Stufe, Preisstufe, Aufteilung, Gehalt) – intern auf die Regler abgebildet
  const v = A.venture; if (!v || v.status === 'failed' || v.status === 'exited') return 'Kein aktives Unternehmen.';
  const r = ratesOf(v), tot = b.growth && SPLIT[b.growth] ? SPLIT[b.growth] : r.s + r.r, sh = b.rd !== undefined && Number(b.rd) >= 0 && Number(b.rd) <= 1 ? Number(b.rd) : rdShare(v);
  return vSlider(A, { sR: tot * (1 - sh), rR: tot * sh, pl: b.price && PL[b.price] ? PL[b.price] : undefined, salary: b.salary });
}
const GN = t => t < 0.18 ? 'lean' : t < 0.35 ? 'normal' : 'aggressive';
// „Kurs setzen“: alle Regler in einer Aktion (Vertrieb %, F&E %, Effizienz, Preisniveau, Gehalt, Hyperscaling, CapEx-Ausbau)
export function vSlider(A, b) {
  const v = A.venture; if (!v || (v.status !== 'private_startup' && v.status !== 'public_listed')) return 'Kein aktives Unternehmen.';
  const num = (x, lo, hi) => x === undefined || x === null || x === '' || !isFinite(Number(x)) ? undefined : clamp(Number(x), lo, hi);
  const sR = num(b.sR, 0, 0.6), rR = num(b.rR, 0, 0.6), eff = num(b.eff, 0, 1), pl = num(b.pl, 0.8, 1.3), sal = num(b.salary, 0, 1e7);
  if (ceoLocked(v)) return ceoLocked(v); if (sal !== undefined && sal > 0.75 * SAL_MAX[Math.min(v.stage, 3)] && sal > (v.salary || 0)) { const e = voteErr(v, 'salary'); if (e) return e; }
  const r = ratesOf(v), was = { s: r.s, r: r.r, eff: v.eff ?? 0.5, pl: plOf(v), sal: salaryOf(v) }, parts = [];
  if (sR !== undefined || rR !== undefined) { v.sR = sR ?? r.s; v.rR = rR ?? r.r; const t = v.sR + v.rR; v.growth = GN(t); v.rd = t > 0 ? v.rR / t : 0.5; }
  if (eff !== undefined) v.eff = eff;
  if (pl !== undefined) { v.pl = pl; v.price = pl < 0.93 ? 'low' : pl > 1.1 ? 'premium' : 'normal'; }
  if (sal !== undefined) v.salary = r2(sal);
  let err = null;
  if (b.hyper !== undefined && !!b.hyper !== !!(v.hyper && v.hyper.on) && v.status === 'private_startup') err = setHyper(A, !!b.hyper);
  if (b.capex) err = buildCapacity(A) || err; // auch nach dem Börsengang
  setBudget(v);
  const nr = ratesOf(v), pc = x => Math.round(x * 100) + ' %';
  if (Math.abs(nr.s - was.s) > 0.004) parts.push(`Vertrieb ${pc(nr.s)}`); if (Math.abs(nr.r - was.r) > 0.004) parts.push(`F&E ${pc(nr.r)}`);
  if (Math.abs((v.eff ?? 0.5) - was.eff) > 0.01) parts.push(`Effizienz ${pc(v.eff)}`); if (Math.abs(plOf(v) - was.pl) > 0.005) parts.push(`Preisniveau ${pc(plOf(v))}`);
  if (Math.abs(salaryOf(v) - was.sal) > 1) parts.push(`Gehalt ${fmtE(salaryOf(v), 0)}`);
  if (parts.length) chron(v, `Kurs gesetzt: ${parts.join(' · ')} – Budget ${fmtE(v.budget, 0)} je Quartal.`, '');
  if (v.status === 'private_startup') v.plan = planOf(v); // neuer Prognose-Korridor bis zum Board-Meeting
  ENV.dirty(A); return err;
}

/* ---------- Prognose mit Unsicherheit (läuft identisch im Browser und im Worker) ---------- */
// Bandbreite der Prognose (±): junge Firmen haben kaum Daten, ein CFO plant genauer, Hyperscaling macht alles schwerer planbar
export function confBand(v) {
  let b = [0.30, 0.18, 0.16, 0.12][Math.min(v.stage, 3)];
  if (v.status === 'public_listed') b = 0.12;
  const c = v.execs && v.execs.cfo; if (c) b *= c.k === 'eff' ? 0.4 : 0.5;
  if (v.hyper && v.hyper.on) b += 0.10;
  return b + 0.1 * (v.debt || 0); // technische Schuld macht Ergebnisse unberechenbarer
}
export const confLabel = b => b > 0.22 ? 'Niedrig' : b > 0.13 ? 'Mittel' : 'Hoch';
// Ein Quartal vorausrechnen (ohne Zufall): Kopie des Startups, Regler-Entwurf anwenden, restliche Tage simulieren
export function forecast(v, patch = {}, days) {
  const w = JSON.parse(JSON.stringify(v)); w._sim = 1; w.shk = { n: 1, c: 1 }; w.inbox = []; w.log = [];
  for (const k of ['sR', 'rR', 'eff', 'pl', 'salary']) if (patch[k] !== undefined) w[k] = patch[k];
  if (patch.sR !== undefined && patch.rR === undefined) w.rR = ratesOf(v).r; if (patch.rR !== undefined && patch.sR === undefined) w.sR = ratesOf(v).s;
  if (patch.hyper !== undefined && vm(w).hyper) w.hyper = { on: !!patch.hyper, since: w.qi };
  if (patch.capex && w.cap && !w.cap.building) { const c = capCost(w); w.cash -= c; w.capexSum = (w.capexSum || 0) + c; }
  setBudget(w);
  // heute schon gerechnete Teilschritte zählen nicht doppelt
  const n = days || Math.max(1 / SLICES, qDays(w) - (w.day || 0) - (w.sd === dayStart(M.t) ? (w.sl || 0) / SLICES : 0)), A = { cash: 0 }, a0 = w.arr, c0 = w.cash, p0 = w.pmf, q0 = w.quality, s0 = vShare(w);
  let gross = 0, lost = 0; const cu0 = w.customers;
  const st = 1 / SLICES; // in denselben stündlichen Teilschritten wie das Spiel (sliceTo), sonst überschätzt die Prognose schnelles Wachstum
  for (let i = 0; i < n - 1e-9; i += st) { const k = Math.min(st, n - i), u = unit(w), ch = w.customers * u.churn * k / qDays(w); lost += ch * (w.arpuB || 0) * u.priceF; dayStep(A, w, k); }
  const b = confBand(v), burnM = Math.max(0, (c0 - w.cash) / (n / qDays(w)) / 3), add = Math.max(0, w.arr - a0 + lost);
  const lo = a0 + add * (1 - b) - lost * (1 + b / 2), hi = a0 + add * (1 + b) - lost * (1 - b / 2), u1 = unit(w);
  return { days: Math.max(1, Math.ceil(n - 1e-9)), arr0: a0, arr: w.arr, lo: Math.max(0, lo), hi, g: a0 > 0 ? w.arr / a0 - 1 : null, gLo: a0 > 0 ? lo / a0 - 1 : null, gHi: a0 > 0 ? hi / a0 - 1 : null,
    burn: burnM, burnLo: burnM * (1 - b / 2), burnHi: burnM * (1 + b / 2), cash: w.cash, runwayQ: burnM > 0 ? Math.max(0, w.cash) / (burnM * 3) : Infinity,
    pmf: w.pmf - p0, quality: w.quality - q0, share: vShare(w) - s0, cust: w.customers - cu0, rev: w.cur.rev - (v.cur ? v.cur.rev : 0), qrev: w.cur.rev, qebit: w.cur.gross - w.cur.opex - w.cur.mkt - w.cur.rd - w.cur.capex, band: b, prem: !!(w.hyper && w.hyper.on && !hyperReady(w)), ratio: u1.ratio };
}
// Admin-Prognose: mehrere Perioden mit dem echten Tagesmodell (Hyperscaling, Unit Economics, Kapazität, Studien, Marktgrenzen).
// Monte-Carlo über Quartals-Schwankungen und Studienausgänge. Rechnet nur auf Kopien – keine News, Notizen oder Marktänderungen.
// scen: 'cur' (aktueller Kurs), 'hyperOn', 'hyperOff', 'cap' (Kapazität jetzt ausbauen). onPath(i, rec) nach jedem Lauf.
export const SIM_SCEN = { cur: 'Aktueller Kurs', hyperOn: 'Hyperscaling an', hyperOff: 'Hyperscaling aus', capAuto: 'Kapazität bei Bedarf ausbauen', path: 'Wachstumspfad', optimal: 'Optimal' };
export function simScenarios(v) { const m = vm(v), o = ['cur']; if (m.hyper && v.status === 'private_startup') o.push(v.hyper && v.hyper.on ? 'hyperOff' : 'hyperOn'); if (m.cap && v.cap) o.push('capAuto'); if ((v.cat || 0) < CATS.length - 1 || v.status === 'private_startup') o.push('path'); if (v.status === 'private_startup' || v.status === 'public_listed') o.push('optimal'); return o; }
export function simRun(v, o = {}) {
  const N = Math.max(1, o.periods || 8), m = vm(v), listed0 = v.status === 'public_listed', x = listed0 ? I(v.listedId) : null, val0 = valuation(v) || 1, mcap0 = x ? x.price * x.shares : val0;
  // Börsenwert nach dem Spiel-Mechanismus report(): Kurs bewegt sich je Quartalsbericht, eine Unterbewertung wird nur schrittweise aufgeholt (max. +0,9 log je Quartal)
  let mcap = mcap0, gEst = x && x.fin ? x.fin.g : 0.6, lastRev = 0; const vol = m.hyper ? 0.55 : 0.42;
  const w = JSON.parse(JSON.stringify(v)); w._sim = 1; w.log = []; if (!o.full) { w.clk = []; w.inbox = []; } migrate(w);
  // o.full (nur im Sandkasten des Tagesberaters): laufende Uhren (Produktknoten, Angriffe, Audits, Expansion …) und Fokus wie daily()
  const Ax = o.full ? Object.assign({}, o.Ax || { cash: 0 }, { venture: w }) : null;
  { const ck = (v.clk || []).find(c => c.k === 'cap'); if (w.cap && w.cap.building && ck) w.cap.dLeft = Math.max(1, Math.round(ck.S - ck.s)); } // laufender Ausbau: Resttage der Spiel-Uhr
  if (o.scen === 'hyperOn' && m.hyper) w.hyper = { on: true, since: w.qi }; if (o.scen === 'hyperOff' && m.hyper) w.hyper = { on: false, since: 0 };
  // Strategie (Optimal-Szenario bzw. Regeln): Regler wie vSlider, Hyperscaling-Regel 'auto'/'off', Kapazitätsregel 'auto'
  const pol = Object.assign({}, o.pol || {}); if (o.scen === 'capAuto') pol.cap = 'auto';
  if (pol.sR !== undefined || pol.rR !== undefined) { const r = ratesOf(w); w.sR = clamp(pol.sR ?? r.s, 0, 0.6); w.rR = clamp(pol.rR ?? r.r, 0, 0.6); }
  if (pol.pl !== undefined) w.pl = clamp(pol.pl, 0.8, 1.3); if (pol.eff !== undefined) w.eff = clamp(pol.eff, 0, 1);
  if (pol.hyper && m.hyper && !listed0) w.hyper = { on: pol.hyper === 'auto' && hyperReady(w), since: w.qi };
  const pathRule = pol.path === 'auto' || o.scen === 'path', capRule = (pol.cap === 'auto' || pathRule) && m.cap && w.cap, isL = () => w.status === 'public_listed'; // Wachstumspfad baut Kapazität bei Bedarf aus
  if (o.scen === 'path' && m.cap && w.cap) pol.cap = 'auto';
  w.rel = w.rel || { n: 0, next: (w.age || 0) + 8 }; let caps = 0, rels = 0;
  const A = { cash: 0 }, rec = [], catAt = {}, regAt = {}, unmet = {}; let days = 0, ipoSimAt = -1, goalAt = -1, nodes = 0, dead = false, own = founderPct(w), ipoAt = -1, prem = 0, capHit = 0, tamHit = 0, lastBridge = -9, fails = w.fail || 0, lastCap = -9, rounds = 0, bridges = 0, deals = 0;
  for (let i = 0; i < N; i++) {
    if (dead) { rec.push(null); continue; }
    w.shk = drawShock(w); setBudget(w); w.cur = blankCur(); w.day = 0; w._noCand = 0; const qd = qDays(w); // neue Phase/Stufen: Kandidaten neu prüfen
    let cBefore = w.customers;
    for (let d = 0; d < qd; d++) {
      if (needsParts(w)) cBefore = w.customers;
      const rd0 = w.cur.rd; dayStep(A, w); w.age = (w.age || 0) + 1;
      if (Ax) { w.focus = Math.min(focusMax(w), (w.focus || 0) + focusRegen(w)); const P = w.clk.filter(c => c.k === 'node'), al = rdAlloc(w, w.cur.rd - rd0, P), sp = nodeSpeed(w); P.forEach((c, i) => { c.s = Math.min(c.S, c.s + al[i] * sp); });
        for (const ck of [...(w.clk || [])]) { if (ck.k !== 'node') ck.s = Math.min(ck.S, ck.s + 1);
          if (ck.s >= ck.S - 1e-9) { w.clk.splice(w.clk.indexOf(ck), 1); if (ck.k === 'cap' && w.cap && w.cap.dLeft !== undefined) continue; if (ck.k === 'node') { nodes++; w._noCand = 0; } clockDone(Ax, w, ck); } }
        // verzögerte Folgen wie play(): eskalierende Krisen, Whistleblower nach vertuschter Sicherheitslücke
        if (w.crisis && w.crisis.at !== null && w.crisis.at !== undefined && w.age >= w.crisis.at) { w.crisis.at = null; crisisInbox(Ax, w, w.crisis.k, w.crisis.st); }
        if (w.bomb && w.age >= w.bomb.at) { const leak = Math.random() < 0.7; w.bomb = null; if (leak) { w.down = (w.down || 1) * 0.7; w.board = clamp(w.board - 20, 0, 100); (w.fx = w.fx || []).push({ k: 'churn', m: 1.4, until: w.qi + 1 }); } } }
      if (w.pipe) { // B2B-Vertriebspipeline wie ops5: alle 4 Tage ein Lead, fällige Deals mit ihrer Abschlusschance
        if (w.pipe.length < 5 && w.age % 4 === 0) { const u = unit(w); w.pipe.push(Object.assign({ i: w.seq++ }, newLead(w, Math.random, u.arpuNew * 1.4))); }
        for (const L of [...w.pipe]) if (w.age >= L.due) { w.pipe.splice(w.pipe.indexOf(L), 1); if (Math.random() < L.c) { const u = unit(w), base = w.arpuB || u.arpuNew / u.priceF, c0 = w.customers, n = addCust(w, L.q); w.arpuB = (c0 * base + n * base * 1.4 * (1 - (L.d || 0))) / Math.max(1e-9, c0 + n); w.arr = w.customers * w.arpuB * u.priceF; deals++; } }
      }
      // Produkt-Releases wie play()/launch(): ohne Entscheidung nach dem Fenster ein Standard-Launch (ohne Rivalen- und News-Effekte)
      // Launch-Backlog: 'auto' nimmt alle fertigen Features mit, sonst (Halten bzw. Wachstumspfad) bündeln bis 2 Features oder 21 Tage; Leak-Risiko beim Halten
      const bl = w.bl || [], bundle = pathRule || w.ship === 'hold', ripe = bl.length && (!bundle || bl.length >= 2 || bl.some(b => w.age - b.d0 >= 21));
      if (bundle && bl.length) for (const b of bl) if (Math.random() < SHIP.leak) { b.d0 = w.age; w.pmf = clamp(w.pmf - 0.03, 0, 1); }
      if (ripe && !w._open) { w._open = 1; w.rel.next = Math.min(w.rel.next, w.age); }
      if (w.age >= w.rel.next + RELEASE.window) {
        const items = w._open ? bl.slice() : [], sq = shipQuote(w, items); w._open = 0;
        let boost = 1; if (items.length) { boost = sq.w * (1 + sq.hype); if (Math.random() < sq.first) boost *= 0.75; for (const b of items) shipNode(w, b); treeTouch(w); w.bl = []; }
        const res = launchResolve(w.model, { q: 2, s: 2, h: 2 }, [], releaseSeed(w, w.seq++), items.length > 0, srvBonus(w)), cost = res.cost * Math.max(0, w.cash);
        res.cust *= boost; res.pmf *= items.length ? 1 + 0.25 * (items.length - 1) : 1;
        w.cash -= cost; w.cur.mkt += cost; addCust(w, w.customers * res.cust); (w.fx = w.fx || []).push({ k: 'conv', m: 1 + 0.25 * Math.max(-0.6, res.score), until: w.qi + 1 });
        w.quality = clamp(w.quality + res.quality, 0.3, 1.15); w.pmf = clamp(w.pmf + res.pmf, 0, 1); w.rel.n++; rels++;
        w.rel.next = w.age + RELEASE.every[0] + Math.floor(Math.random() * (RELEASE.every[1] - RELEASE.every[0] + 1)); // wie im Spiel: Fenster öffnet nach 14–19 Tagen, Launch 5 Tage später
      }
      // Kapazität: Ausbau läuft in Tagen wie die Spiel-Uhr (cap.qLeft × capDays, auch nach dem Börsengang); Regel prüft täglich wie ein aktiver Spieler
      if (w.cap && w.cap.building) { if (w.cap.dLeft === undefined) w.cap.dLeft = Math.max(1, w.cap.qLeft || 1) * capDays(w); if (--w.cap.dLeft <= 0) { w.cap.level++; w.cap.building = 0; w.cap.wear = 0; delete w.cap.dLeft; } }
      if (capRule && !w.cap.building && isFinite(capacity(w)) && w.customers >= 0.85 * capacity(w)) { const cc = capCost(w); if (w.cash >= cc) { w.cash -= cc; w.cur.capex += cc; w.capexSum = (w.capexSum || 0) + cc; w.cap.building = 1; w.cap.qLeft = Math.max(1, m.cap.q + (ex(w, 'coo').capQ || 0)); w.cap.dLeft = w.cap.qLeft * capDays(w); caps++; } }
      // Wachstumspfad (pol.path): Expansion und Kategorie-Durchbrüche wie vExpand/vBreak, sobald möglich; Dauer in Tagen wie die Spiel-Uhren
      if (pathRule) {
        // Fokusbaum wie vFocus('node', saubere Architektur): freie Slots mit dem besten startbaren Knoten füllen (nodeValue: Produkt, Wachstumswirkung, Slots, IPO, Radar, geringe Tiefe);
        // Fortschritt über das F&E-Budget im Wasserfall (wie daily), Abschluss wie clockDone
        const pj = (w.clk = w.clk || []).filter(c => c.k === 'node');
        if (!Ax) w.focus = Math.min(focusMax(w), (w.focus || 0) + focusRegen(w)); // Fokus begrenzt auch hier die Starts (2 je Projekt)
        for (let g = 0; g < 6 && !w._noCand && pj.length < projSlots(w) && (w.focus || 0) >= FOCUS.cost.clean; g++) {
          let best = null; for (const N of nodeCands(w)) if (!nodeStart(w, N)) { best = N; break; }
          if (!best) { w._noCand = 1; break; } const r0 = nodeRank(w, best) + (best.rep && nodeRank(w, best) ? nodeRuns(w, best) : 0), c = clockAdd(w, Object.assign({ k: 'node', ln: best.ln, n: best.k, m: 'clean', s: 0, S: nodeSteps(best, r0) }, r0 ? { up: r0 + 1 } : {})); pj.push(c);
          w.focus -= FOCUS.cost.clean; }
        if (!Ax) { const al = rdAlloc(w, w.cur.rd - rd0, pj), sp = nodeSpeed(w); pj.forEach((c, i) => { c.s += al[i] * sp; });
          for (const c of [...pj]) if (c.s >= c.S - 1e-9) { w.clk.splice(w.clk.indexOf(c), 1); nodeApply(w, c); nodes++; w._noCand = 0; } }
        if (w._regT && --w._regT.d <= 0) { (w.reg2 = w.reg2 || []).push(w._regT.r); if (w._regT.r === 'eu') w.reg = { until: w.qi + 1 }; regAt[w._regT.r] = days + d; delete w._regT; }
        if (w._catT && --w._catT.d <= 0) { w.cat = w._catT.n; w.quality = clamp(w.quality - 0.04, 0, 1.15); catAt[w.cat] = days + d; delete w._catT; }
        const nextR = ['us', 'asia', 'eu'].find(r => !(w.reg2 || []).includes(r));
        if (nextR && !w._regT && regionOpen(w) && !(w.clk || []).some(c => c.k === 'reg') && (!Ax || (w.focus || 0) >= 2)) { const rc = regionCost(w); if (w.cash >= rc) { w.cash -= rc; w.cur.mkt += rc; if (Ax) w.focus -= 2; w._regT = { r: nextR, d: REGIONS[nextR].days }; } }
        const nC = (w.cat || 0) + 1;
        if (CATS[nC] && !w._catT && !(w.clk || []).some(c => c.k === 'cat')) { const req = catReq(w, vShare(w)), miss = req.filter(r => !r[1]);
          if (!miss.length) { w.cat = nC; w.quality = clamp(w.quality - 0.04, 0, 1.15); catAt[w.cat] = days + d; } // sofort, automatisch und kostenlos
          else for (const r of miss) unmet[r[0]] = (unmet[r[0]] || 0) + 1; }
      }
      // Ausfälle unter Last (daily): technische Schuld bei Hyperscaling
      if (w.hyper && w.hyper.on && Math.random() < 0.03 * (w.debt || 0)) { w.customers *= 0.97; w.quality = clamp(w.quality - 0.03, 0.3, 1.15); }
      if (w.pat && w.pat.length) { for (const pt of w.pat) pt.d--; w.pat = w.pat.filter(pt => pt.d > 0); } // befristete Patente laufen ab
      // Bauteile (ops5): Verbrauch durch Neukunden, Lieferungen, Autobestellung wie im Spiel
      if (needsParts(w)) {
        const add = Math.max(0, w.customers - cBefore); w.ops.inv = Math.max(0, w.ops.inv - add); cBefore = w.customers;
        for (const od of [...(w.ops.ord || [])]) if (w.age >= od.at) { w.ops.ord.splice(w.ops.ord.indexOf(od), 1); w.ops.inv += od.q; }
        const pipeQ = (w.ops.ord || []).reduce((a, od) => a + od.q, 0);
        if (w.ops.auto && w.ops.inv + pipeQ < weekDemand(w) * 2) { const q = Math.max(1, Math.round(weekDemand(w) * 3)), cost = q * partCost(w) * ORDER.auto; w.cash -= cost; w.cur.capex += cost; (w.ops.ord = w.ops.ord || []).push({ q, at: w.age + ORDER.lead[w.model] }); if (w.ops.ord.length > 3) w.ops.ord.shift(); }
      }
    }
    const c = w.cur, ebit = c.gross - c.opex - c.mkt - c.rd - c.capex;
    // Periodenende wie im Board (ohne Meldungen)
    w.hyperCost = (w.hyperCost || 0) * 0.5 + 0.2 * (c.hyp || 0);
    w.hq = w.hyper && w.hyper.on ? (w.hq || 0) + 1 : 0; w.moral = clamp((w.moral ?? 0.9) + (w.hq >= 2 ? -0.12 : 0.08), 0.1, 1);
    if (w.cap && w.model === 'deeptech') w.cap.wear = Math.min(0.2, (w.cap.wear || 0) + 0.02);
    if (m.trial && w.trial && w.trial.phase < 4 && w.trial.prog >= 1) { const T = TRIAL[w.trial.phase], ok = Math.random() < T.p + 0.15 * (w.pmf - 0.5), gone = !ok && w.trial.phase >= 2 && Math.random() < 0.3;
      if (ok) { w.trial.phase++; w.trial.prog = 0; w.pmf = clamp(w.pmf + 0.12, 0, 1); } else if (gone) { w.trial.phase = 1; w.trial.prog = 0; w.pmf = clamp(w.pmf - 0.2, 0.1, 1); w.down = (w.down || 1) * 0.7; } else w.trial.prog = 0.35; }
    // Hyperscaling-Regel 'auto': an, wenn bereit und die Kasse mindestens zwei Quartale Burn trägt
    if (pol.hyper === 'auto' && m.hyper && !isL()) { const on = hyperReady(w) && w.cash >= 2 * Math.max(0, -ebit); if (on !== !!(w.hyper && w.hyper.on)) w.hyper = { on, since: w.qi }; }
    if (w.hyper && w.hyper.on && !hyperReady(w)) prem++;
    if (m.cap && capacity(w) < Infinity && w.customers >= capacity(w) * 0.98) capHit++;
    if (w.arr >= 0.94 * Math.min(0.95 * segTAM(w), ANTITRUST_REV * sectorRev(w.sector))) tamHit++;
    // Finanzierung wie im Spiel (offers): Term Sheet, sobald ARR und PMF die nächste Runde erreichen – angenommen wird Smart Money (o.vc !== false)
    const burn = Math.max(0, -ebit), V = valuation(w), next = !isL() && VC_ROUNDS.find(r => !(w.rounds || []).includes(r.k)), ri = next ? VC_ROUNDS.indexOf(next) : -1;
    const okTrial = !!next && m.trial && w.trial && (w.trial.phase >= 4 ? w.arr >= next.arr : w.trial.phase >= ri && (ri > 0 || (w.rdSum || 0) >= 2000));
    if (o.vc !== false && next && V > 0 && (okTrial || (w.arr >= next.arr * (m.hyper ? 1 : 0.6) && w.pmf >= next.pmf * (m.hyper ? 1 : 0.75)))) {
      const pre = V * 0.95 * (ex(w, 'cfo').val || 1), dil = next.dil[1]; w.cash += pre * dil / (1 - dil); own *= 1 - dil; (w.rounds = w.rounds || []).push(next.k); w.down = 1;
      w.customers *= 1.08; w.arr *= 1.08; (w.fx = w.fx || []).push({ k: 'cac', m: 0.9, until: w.qi + 2 }); rounds++;
    }
    if (isL() && w.cash < 2 * burn && V > 0 && i - lastCap >= 4) { lastCap = i; const raise = burn * 4; w.cash += raise; own *= V / (V + raise); } // Kapitalerhöhung nach dem IPO
    // Brückenfinanzierung der Bestandsinvestoren (wie im Spiel: nur mit Investoren, Board ≥ 25, höchstens alle 4 Perioden)
    if (w.cash < 0 && !isL() && o.vc !== false && ((w.capt && w.capt.inv.length) || (w.rounds || []).length) && (w.board ?? 60) >= 25 && i - lastBridge >= 4) { lastBridge = i; bridges++; const amt = -w.cash + opexQ(w) * 2; own *= 1 - clamp(amt / Math.max(1, V * 0.6), 0.05, 0.35); w.cash += amt; }
    // Insolvenz wie im Spiel: drei Perioden in Folge im Minus
    if (w.cash < 0) { if (++fails >= 3) { dead = true; rec.push(null); continue; } } else fails = 0;
    if (Ax) {
      // Board-Mandat / Covenant (wie board()): verfehlt → Bewertungsabschlag, beim Shark-VC Straf-Verwässerung
      if (w.mand && w.qi >= w.mand.q) { if (w.arr >= w.mand.arr) w.auth = clamp((w.auth ?? 50) + 15, 0, 100); else { w.auth = clamp((w.auth ?? 50) - 20, 0, 100); w.down = (w.down || 1) * 0.8; if (w.mand.pen && w.capt && w.capt.inv.length) { const f0 = w.capt.founder, pn = Math.min(w.mand.pen, f0 - 0.05); if (pn > 0) { w.capt.founder -= pn; own *= w.capt.founder / f0; } } } w.mand = null; }
      // Unbeantwortete Entscheidungen fallen nach zwei Quartalen auf die Standard-Option (wie im Spiel, Board −8)
      for (const it of [...(w.inbox || [])]) if (it.opts && w.qi - (it.q ?? w.qi) >= 2) { decideItem(Ax, w, it, it.def ?? 0, true); w.board = clamp(w.board - 8, 0, 100); }
    }
    w.qi++; w.fx = (w.fx || []).filter(e => e.until > w.qi); // befristete Effekte laufen ab
    const ipoOk = !isL() && w.qi >= IPO_MIN_QUARTERS && (w.arr >= (m.ipoArr || VENTURE_STAGES[3].min) * (1 - ipoCut(w)) || (m.trial && w.trial && w.trial.phase >= 3 && w.trial.prog >= 0.4 && valuation(w) >= 1e9));
    w.stage = isL() ? w.stage : ipoOk ? 3 : VENTURE_STAGES.reduce((k, s2, j) => (j < 3 && w.arr >= s2.min ? j : k), 0);
    if (ipoOk && ipoAt < 0) ipoAt = i;
    // Wachstumspfad: Börsengang, sobald börsenreif (marktgerechte Spanne, 25 % Streubesitz wie vIpoQuote); danach Quartale à LISTED_Q (63) Tage
    if (pathRule && ipoOk && !o.stopAtIpo) { const q = vIpoQuote(w, 0.07, 0.25); w.cash += q.raise; own *= 0.75; w.status = 'public_listed'; mcap = q.P * q.shares; lastRev = c.rev; ipoSimAt = i; }
    else if (isL() && qd >= 60) { // Quartalsbericht
      const revE = (lastRev || c.rev) * (1 + gEst / 4), sur = clamp(c.rev / Math.max(1, revE) - 1, -0.5, 0.5), j0 = clamp((0.9 * sur + 0.5 * clamp(sur, -0.3, 0.3) + 0.012 * gauss()) * Math.sqrt(vol / 0.3), -0.3, 0.3);
      const gap = valuation(w) / Math.max(1, mcap), lg = Math.log(Math.max(1e-9, gap)), exx = lg > 0.4 ? lg - 0.4 : lg < -0.7 ? lg + 0.7 : 0, j = clamp(j0 + clamp(0.35 * exx, -0.2, 0.6), -0.45, 0.9);
      mcap *= Math.exp(j); gEst = clamp(0.8 * gEst + 0.2 * (lastRev > 0 ? (c.rev / lastRev - 1) * 4 : gEst), -0.4, 1.2); lastRev = c.rev; }
    if (o.stopAtIpo && ipoAt >= 0) break; // IPO-Schätzung: Lauf endet mit der Börsenreife
    const val = isL() ? mcap : valuation(w); days += qd;
    rec.push({ val, arr: w.arr, rev: c.rev, ebit, cash: w.cash, cust: w.customers, own: val * own, pmf: w.pmf, share: vShare(w), moral: w.moral ?? 0.9, stage: w.stage, qd, cat: w.cat || 0, regs: (w.reg2 || []).length, days, listed: isL() ? 1 : 0 });
    if (o.goal && goalAt < 0 && val >= o.goal) { goalAt = days; if (o.stopAtGoal) break; }
    if (o.maxDays && days >= o.maxDays) break;
  }
  return { rec, dead, ipoAt, prem: prem / N, capHit: capHit > 0, tamHit: tamHit > 0, rounds, bridges, deals, caps, rels, catAt, regAt, ipoSimAt, ipoSimDay: ipoSimAt >= 0 && rec[ipoSimAt] ? rec[ipoSimAt].days : -1, goalAt, unmet, days, cat: w.cat || 0, listed: isL(), nodes };
}
// Bewertungsdecke einer Kategorie-Stufe: ARR-Grenze (Markt bzw. Kartell) × Multiple bei vollem PMF, ohne bzw. mit starkem Wachstum
export function valCeiling(v, cat = v.cat || 0, regs = v.reg2 || []) {
  const m = vm(v), w = Object.assign({}, v, { cat, reg2: regs }), lim = Math.min(0.95 * segTAM(w), ANTITRUST_REV * sectorRev(v.sector));
  const mult = m.mult * (1 + 0.8 * m.moat) * rateFactor(m.sens.rate) * clamp(peerPS(v.sector) / 4, 0.6, 2) * (ex(v, 'cfo').val || 1) * sizeFactor(lim) * catPremium(cat);
  return { arr: lim, lo: lim * mult, hi: lim * mult * 2.5, kartell: lim >= ANTITRUST_REV * sectorRev(v.sector) * 0.999 };
}
export function ventureDrivers(v) {
  const m = vm(v), u = unit(v), cap = m.cap ? capacity(v) : null, lim = Math.min(0.95 * segTAM(v), ANTITRUST_REV * sectorRev(v.sector));
  return { model: m.name, hyperOk: !!m.hyper, hyper: !!(v.hyper && v.hyper.on), ready: m.hyper ? hyperReady(v) : null, ratio: u.ratio, churn: u.churn, gm: u.gm, cac: u.cac, arpu: u.arpuNew, conv: u.conv,
    share: vShare(v), tam: segTAM(v), lim, capLvl: v.cap ? v.cap.level : null, cap, capUse: cap && isFinite(cap) ? v.customers / cap : null, capBuild: !!(v.cap && v.cap.building),
    trial: m.trial && v.trial ? { phase: v.trial.phase, prog: v.trial.prog, name: (TRIAL[Math.min(v.trial.phase, 3)] || {}).name } : null, ipoArr: (m.ipoArr || VENTURE_STAGES[3].min) * (1 - ipoCut(v)),
    budget: Math.max(Math.max(0, v.cash) * budgetRate(v), budgetFloor(v)), rates: ratesOf(v), pmf: v.pmf, quality: v.quality, debt: v.debt || 0, qd: qDays(v), qi: v.qi,
    cat: v.cat || 0, catName: CATS[v.cat || 0].name, catNext: CATS[(v.cat || 0) + 1] ? CATS[(v.cat || 0) + 1].name : null, catReq: catReq(v, vShare(v)), regs: (v.reg2 || []).slice(), ceilNow: valCeiling(v), ceilTop: valCeiling(v, CATS.length - 1, ['eu', 'us', 'asia']),
    proj: projRunning(v), slots: projSlots(v), bl: (v.bl || []).length, blHype: shipQuote(v).hype, ship: v.ship || 'auto', pmfCap: pmfCap(v), lanes: treeOf(v).lanes.map(L => ({ name: L.name, n: laneDone(v, L.k), N: L.nodes.length, rk: L.nodes.reduce((t, N) => t + (N.rep ? 0 : nodeRank(v, N)), 0), ms: nodeRank(v, L.nodes[L.nodes.length - 1]) })), fmax: focusMax(v), freg: focusRegen(v), rd: rdCover(v), ipoCut: ipoCut(v) };
}
export function planOf(v) { const f = forecast(v); return { lo: Math.round(f.lo), base: Math.round(f.arr), hi: Math.round(f.hi), b: f.band }; }
// Echte Abweichungen je Quartal: Werbekosten, Großkunden, Kündigungen, Konsumklima – Streuung wie die Prognose-Bandbreite
function drawShock(v) {
  const s = confBand(v) / 2, m = vm(v), conf = M.mac ? M.mac.conf : -8, tilt = -0.5 * s * clamp((-8 - conf) / 20, -1, 1) * (0.3 + m.sens.cons);
  const deal = Math.random() < 0.12 ? s * (1 + Math.random()) : 0; // gelegentlich ein Großkunde (Größe skaliert mit der Planungsunsicherheit)
  return { n: Math.round(clamp(Math.exp(s * gauss() + tilt) + deal, 0.4, 2.2) * 1000) / 1000, c: Math.round(clamp(Math.exp(0.6 * s * gauss()), 0.5, 1.8) * 1000) / 1000, deal: deal > 0 ? 1 : 0, macro: tilt < -0.02 ? 1 : 0 };
}
// Begründung für Plan-vs.-Ist im Board-Bericht
function deviationWhy(v, dev) {
  const k = v.shk || { n: 1, c: 1 }, out = [];
  if (dev < 0) { if (k.n < 0.95) out.push(k.macro ? 'schwächeres Konsumklima und höhere CAC' : 'höhere Werbekosten (CAC-Spitze) und längere Vertriebszyklen'); if (k.c > 1.08) out.push('mehr Kündigungen als erwartet'); if (!out.length) out.push('Verzögerungen in Vertrieb und Produkt'); }
  else { if (v.cur && v.cur.sx) out.push('der Enterprise-Deal aus deinem Gründer-Sprint'); if (k.deal) out.push('ein Großkunden-Deal'); if (k.n > 1.05) out.push('starke organische Empfehlungen'); if (k.c < 0.93) out.push('treuere Kunden als geplant'); if (!out.length) out.push('günstigere Werbekosten'); }
  return out.slice(0, 2).join(' und ');
}

export function setHyper(A, on) {
  const v = own(A); if (!v) return 'Kein Startup.';
  if (on && !vm(v).hyper) return `${vm(v).name} ist nicht hyperscale-fähig: ${vm(v).why}`;
  if (ceoLocked(v)) return ceoLocked(v); if (on && !(v.hyper && v.hyper.on)) { const e = voteErr(v, 'hyper'); if (e) return e; }
  v.hyper = { on: !!on, since: on ? v.qi : 0 }; setBudget(v); v.plan = planOf(v);
  if (!on) chron(v, 'Hyperscaling gestoppt – das aufgebaute Team kostet noch eine Weile weiter.', '');
  if (on) note(A, hyperReady(v) ? 'Hyperscaling gezündet: Das Marketingbudget verdreifacht sich.' : 'Achtung, Premature Scaling: Product-Market Fit oder Unit Economics reichen noch nicht – Kunden springen schnell wieder ab.', hyperReady(v) ? 'up' : 'dn');
  ENV.dirty(A); return null;
}
export function buildCapacity(A) {
  const v = live(A); if (!v) return 'Kein aktives Unternehmen.'; const m = vm(v); if (!m.cap) return 'Dein Geschäftsmodell braucht keine Fabriken – es skaliert digital.';
  migrate(v); if (v.cap.building || v.clk.some(c => c.k === 'cap')) return 'Es wird bereits ausgebaut.';
  const sub = subsidyActive(v), cost = capCost(v);
  if (v.cash < cost) return `Der Ausbau kostet ${fmtE(cost, 0)} – in der Firmenkasse sind ${fmtE(v.cash, 0)}.`;
  v.cash -= cost; v.cur.capex += cost; v.capexSum = (v.capexSum || 0) + cost; v.cap.building = 1; v.cap.qLeft = Math.max(1, m.cap.q + (ex(v, 'coo').capQ || 0)); clockAdd(v, { k: 'cap', s: 0, S: v.cap.qLeft * capDays(v) }); if (v.status === 'private_startup') v.plan = planOf(v);
  const dur = v.status === 'public_listed' ? `${v.cap.qLeft * capDays(v)} Tagen` : `${v.cap.qLeft} Quartal${v.cap.qLeft > 1 ? 'en' : ''}`;
  note(A, `Kapazitätsausbau gestartet (${fmtE(cost, 0)}${sub ? ', 30 % Förderung' : ''}) – fertig in ${dur}.`, 'up'); ENV.dirty(A); return null;
}
// Bauzeit je Ausbau-Quartal in Handelstagen: vor dem Börsengang eine Board-Periode, danach fest (sonst LISTED_Q = 63 Tage je Quartal)
export const CAP_DAYS_LISTED = 29; // = Board-Periode „Börsenreif“ – kein Sprung beim IPO
export const capDays = v => v.status === 'public_listed' ? CAP_DAYS_LISTED : qDays(v);
export const capCost = v => vm(v).cap ? r2(vm(v).cap.cost * Math.pow(1.9, v.cap.level - 1) * (subsidyActive(v) ? 0.7 : 1) * (1 - 0.1 * synergy(v)) * (v.sb && v.sb.cap ? 0.85 : 1)) : 0;
export const capacity = v => { const m = vm(v); return m.cap ? v.cap.level * m.cap.unit * (ex(v, 'coo').capU || 1) * treeFx(v).capU * (v.capB || 1) * (1 - (v.cap.wear || 0)) * Math.pow(1.6, v.cap.level - 1) : Infinity; };
function subsidyActive(v) { const m = vm(v); return !!(m.subsidy && M.mac && M.mac.stim > 0.3); }
export function hire(A, b) {
  const v = A.venture; if (!v || (v.status !== 'private_startup' && v.status !== 'public_listed')) return 'Kein aktives Unternehmen.';
  const R = EXECS[b.role]; if (!R) return 'Unbekannte Rolle.'; const a = R.a.find(x => x.k === b.k); if (!a) return 'Unbekannter Archetyp.';
  if (v.execs[b.role]) return `${R.name} ist bereits besetzt.`;
  let mix = b.mix !== undefined && isFinite(Number(b.mix)) ? clamp(Number(b.mix), 0, 1) : b.esop ? 1 : 0, pf = 1;
  if (Array.isArray(b.moves)) { // 3-Runden-Verhandlung mit Gegenangebot eines Börsenkonzerns
    migrate(v); if ((v.focus ?? 0) < FOCUS.cost.neg) return `Eine Verhandlung kostet ${FOCUS.cost.neg} Fokus.`; v.focus -= FOCUS.cost.neg;
    const moves = b.moves.map(String).filter(m => NEG_MOVES.exec[m]).slice(0, 4), st = negPlay('exec', Object.assign(negCtx(v), { rival: execRival(v) }), negSeed(v, hashS(b.role + b.k)), moves.includes('fix') ? moves : moves.concat('fix'));
    if (!st.ok) { note(A, `${a.name} hat abgesagt und geht zu ${execRival(v)}. ${st.why || ''}`, 'dn'); ENV.dirty(A); return null; }
    const T = negTermsOf('exec', st); mix = T.mix; pf = T.pay;
  }
  const pct = r2(EXEC_ESOP * mix * 1e4) / 1e4; // Mischung aus Gehalt und Mitarbeiteranteilen
  if (pct > 0) { if (v.capt.founder < pct + 0.05) return 'Zu wenig Gründeranteile für ein Aktienpaket.'; v.capt.founder -= pct; v.capt.esop += pct; }
  v.execs[b.role] = { k: a.k, mix: Math.round(mix * 100) / 100, pf: Math.round(pf * 100) / 100, t: v.qi };
  const pay = EXEC_PAY[Math.min(v.stage, 3)] * a.pay * pf * (1 - mix);
  note(A, `${a.name} als ${R.name} eingestellt – ${pay > 0 ? `${fmtE(pay, 0)} je Quartal` : ''}${pay > 0 && pct > 0 ? ' plus ' : ''}${pct > 0 ? `${fmt(pct * 100, 1)} % Mitarbeiteranteile` : ''}.`, 'up');
  if (v.status === 'private_startup') { setBudget(v); v.plan = planOf(v); } ENV.dirty(A); return null;
}
export function fire(A, role) { const v = A.venture; if (!v || !v.execs[role]) return 'Position ist nicht besetzt.'; delete v.execs[role]; chron(v, `${EXECS[role].name} entlassen – Board −5.`, 'dn'); v.board = clamp(v.board - 5, 0, 100); ENV.dirty(A); return null; }
/* ---------- Gründer-Sprints: aktive, optionale Hands-on-Aktionen mit Erfolgs-Spanne ---------- */
export const SPRINTS = {
  deal: { name: 'Enterprise-Deal-Pitch', days: 4, desc: 'Du pitchst selbst bei einem Konzern. Kostet Vertriebsbudget; Chance und Deal-Größe steigen mit Product-Market Fit und VP Growth.' },
  product: { name: 'Produkt- & Architektur-Sprint', days: 5, desc: 'Ein fokussierter Sprint am Produkt: Qualität und PMF steigen, Stress aus dem Hyperscaling wird abgebaut. Kostet F&E-Budget.' },
  audit: { name: 'Kosten- & Effizienz-Audit', days: 3, desc: 'Alle Verträge und Prozesse auf den Prüfstand: Die Burn Rate sinkt dauerhaft ein Stück, das Wachstum lahmt ein Quartal lang leicht.' },
  attack: { name: 'Konkurrenten-Attacke', days: 0, desc: 'Gezielter Angriff auf einen gelisteten Rivalen – Preisbrecher, Talent-Abwerbung, Patente oder PR-Blitz.' }
};
// Kosten, Dauer und Erfolgschance eines Sprints (Browser-Vorschau und Server-Ausführung nutzen dieselbe Rechnung)
export function sprintQuote(v, k, sub) {
  const S = SPRINTS[k]; if (!S) return null; const sp = spendQ(v), sh = rdShare(v), gx = v.execs && v.execs.growth, cx = v.execs && v.execs.cto, fx = v.execs && v.execs.cfo;
  if (k === 'deal') { const n = Math.max(1, v.customers * 0.025 * (0.5 + v.pmf)); return { k, days: S.days, cost: r2(Math.max(300, sp * (1 - sh) * 0.3)), p: clamp(0.2 + 0.6 * v.pmf + (gx ? (gx.k === 'eff' ? 0.12 : 0.06) : 0), 0.1, 0.9), lo: n * 0.6, hi: n * 1.4, arr: n * unit(v).arpuNew * 1.3 }; }
  if (k === 'product') return { k, days: S.days, cost: r2(Math.max(300, sp * sh * 0.3)), p: clamp(0.7 + (cx ? 0.15 : 0), 0, 0.92) };
  if (k === 'audit') return { k, days: S.days, cost: r2(Math.max(200, opexQ(v) * 0.05)), p: clamp(0.85 + (fx && fx.k === 'eff' ? 0.1 : 0), 0, 0.95), cut: (v.burnCut || 0) < 0.15 ? 0.03 : 0 };
  if (k === 'attack') { const C = CAMPAIGNS[sub]; if (!C) return null; return { k, sub, days: S.days, cost: r2(Math.max(2000, Math.max(0, v.cash) * C.cost)), p: clamp(0.6 + 0.2 * v.pmf, 0, 0.85) }; }
}
export function vSprint(A, b) { // ältere Aktion: Attacke und Audit laufen jetzt als Fokus-Züge mit Uhr
  const k = String(b.k || ''); if (k === 'attack' || k === 'audit') return vFocus(A, { op: k, sub: b.sub, rival: b.rival });
  return k === 'deal' ? 'Großdeals verhandelst du jetzt direkt in der Inbox.' : 'Produktentwicklung läuft jetzt über den Produktbaum.';
}
export function campaign(A, b) { return vSprint(A, { k: 'attack', sub: b.k, rival: b.rival }); } // alte Aktion: Kampagne = Attacke-Sprint
function sprintDone(A, v, s) {
  {
    const ok = Math.random() < s.p, u = unit(v), x = s.r ? I(s.r) : null;
    if (s.k === 'deal') {
      if (!ok) { chron(v, 'Enterprise-Pitch ohne Abschluss – der Konzern hat sich für den Platzhirsch entschieden.', 'dn'); return; }
      const q = sprintQuote(v, 'deal'), n = Math.min(Math.max(0, capacity(v) - v.customers), q.lo + Math.random() * (q.hi - q.lo)), add = n * u.arpuNew * 1.3;
      const base = v.arpuB || u.arpuNew / u.priceF; v.arpuB = (v.customers * base + n * base * 1.3) / Math.max(1e-9, v.customers + n); v.customers += n; v.arr = v.customers * v.arpuB * u.priceF;
      v.cur.sx = (v.cur.sx || 0) + add;
      note(A, `Enterprise-Sprint erfolgreich – +${fmtE(add, 0)} ARR (${fmt(n, n < 10 ? 1 : 0)} neue Kunden).`, 'up');
    } else if (s.k === 'product') {
      const g = ok ? 1 : 0.35, cv = v.execs && v.execs.cto && v.execs.cto.k === 'vision' ? 0.02 : 0;
      v.quality = clamp(v.quality + 0.06 * g, 0.3, 1.15); v.pmf = clamp(v.pmf + (0.03 + cv) * g, 0, 1); v.hyperCost = (v.hyperCost || 0) * (ok ? 0.85 : 0.95);
      chron(v, ok ? `Produkt-Sprint abgeschlossen – Qualität +${fmt(6, 0)}, PMF +${fmt((0.03 + cv) * 100, 0)} Punkte, weniger Team-Stress.` : 'Produkt-Sprint nur teilweise geschafft – kleine Verbesserungen.', ok ? 'up' : '');
    } else if (s.k === 'audit') {
      if (ok) v.burnCut = Math.min(0.15, (v.burnCut || 0) + 0.03);
      v.fx.push({ k: 'conv', m: 0.9, until: v.qi + 1 });
      chron(v, ok ? `Kosten-Audit: Fixkosten dauerhaft −3 % (insgesamt −${fmt(v.burnCut * 100, 0)} %), Vertrieb kurz gebremst.` : 'Kosten-Audit ohne große Einsparungen – der Vertrieb war trotzdem abgelenkt.', ok ? 'up' : 'dn');
    } else if (s.k === 'attack') {
      const g = (ok ? 1 : 0.5) * (x ? earnMult(x) : 1), U = v.qi + 2; if (x && (s.sub === 'poach' || s.sub === 'patent')) hurt(v, x, s.sub === 'poach' ? 0.01 * g : (vm(v).moat > 0.5 ? 0.03 : 0.01) * g);
      if (s.sub === 'price') v.fx.push({ k: 'arpu', m: 1 - 0.12 * g, until: U, camp: 1 }, { k: 'conv', m: 1 + 0.4 * g, until: U, camp: 1 });
      if (s.sub === 'poach') { v.pmf = clamp(v.pmf + 0.06 * g, 0, 1); if (x) x.padj = (x.padj || 0) - 0.01 * g; }
      if (s.sub === 'patent') { v.fx.push({ k: 'churn', m: 1 - 0.2 * g, until: U, camp: 1 }); if (x) x.padj = (x.padj || 0) - (vm(v).moat > 0.5 ? 0.03 : 0.01) * g; }
      if (s.sub === 'pr') { v.fx.push({ k: 'cac', m: 1 - 0.25 * g, until: U, camp: 1 }); v.pr = 0.1 * g; }
      v.target2 = s.r; const C = CAMPAIGNS[s.sub]; if (x) { const j = -0.015 * g; x.f *= Math.exp(j); x.price = x.f * Math.exp(x.tr); setWhy(x, `${pct(j, 1)} – Attacke von ${v.name}`, j); recomputeDerived(); } compliance(A, v, true);
      if (x) addNews(`${v.name} ${ok ? 'trifft' : 'attackiert'} ${x.name}: ${C.name}`, 0, [x.id], { cat: 'company', sub: C.desc });
      note(A, `${C.name} gegen ${x ? x.name : 'Rivalen'} ${ok ? 'voll erfolgreich' : 'nur mit halber Wirkung'}${x ? ` – Aktie ${pct(-0.015 * g, 1)}` : ''}.`, ok ? 'up' : '');
    }
  }
}

/* ==================== Startup 3.0: Fokus, Produktbaum, Uhren, Tech Debt, Radar, Mandate, Verhandlungen ==================== */
// Fokusbaum 2.0: vier Bereiche als echter Baum (TREES in data.js); Zustand v.nodes['bereich:k'] = { d: 1, m, l } – l = 0: fertig, wartet auf den Launch
export const treeOf = v => TREES[v.model] || { lanes: [], by: {} };
export const laneList = v => treeOf(v).lanes.map(L => ({ k: L.k, name: L.name }));
export const nodeDef = (v, ln, k) => treeOf(v).by[`${ln}:${k}`];
export const nodeSt = (v, ln, k) => (v.nodes || {})[`${ln}:${k}`];
const nodeActive = (n, N) => n && n.d && N && (n.l !== 0 || !N.ship); // aktiv = fertig und (gelauncht oder intern)
// Fertige Projekte je Bereich – zwischengespeichert am Knoten-Objekt (treeTouch verwirft)
export const laneDone = (v, ln) => { const ns = v.nodes; if (!ns) return 0; let o = ns[LDX];
  if (!o) { o = {}; for (const id in ns) if (ns[id].d) { const k = id.slice(0, id.indexOf(':')); o[k] = (o[k] || 0) + 1; } Object.defineProperty(ns, LDX, { value: o, configurable: true, writable: true }); }
  return o[ln] || 0; };
const LDX = Symbol('ldx');
const PHASE_OK = { $scale: v => v.status === 'public_listed' || (v.stage || 0) >= 2, $ipo: v => v.status === 'public_listed', $cat3: v => (v.cat || 0) >= 3 };
const reqOk = (v, r) => { if (r[0] === '$') return PHASE_OK[r](v); const at = r.indexOf('@'); if (at > 0) return laneDone(v, r.slice(0, at)) >= +r.slice(at + 1); const st = (v.nodes || {})[r]; return !!(st && st.d); };
export const nodeMiss = (v, N) => N.req.filter(r => !reqOk(v, r));
export function reqName(v, r) { if (r[0] === '$') return `Phase ${RING[r].name}`; const at = r.indexOf('@'), L = treeOf(v).lanes; if (at > 0) { const l = L.find(x => x.k === r.slice(0, at)); return `${r.slice(at + 1)} fertige Projekte in „${l ? l.name : r}“`; } const N = treeOf(v).by[r]; return N ? N.name : r; }
// Umbau einer Gabel: der Knoten und alles, was (auch über Querverbindungen) auf ihm aufbaut
export function nodeDeps(v, N) { const T = treeOf(v), out = [N.id]; let grow = true;
  while (grow) { grow = false; for (const id in v.nodes || {}) { const M2 = T.by[id]; if (M2 && !out.includes(id) && M2.req.some(r => out.includes(r))) { out.push(id); grow = true; } } }
  return out.filter(id => (v.nodes || {})[id]); }
// Börsenreife früher durch Organisation & Kapital (höchstens −20 %)
export const ipoCut = v => Math.min(0.2, treeFx(v).ipo);
// ARR-Schwelle für die Börsenreife (Board-Meeting prüft genau diese)
export const ipoArrNeed = v => (vm(v).ipoArr || VENTURE_STAGES[3].min) * (1 - ipoCut(v));
// Fortschritt zur nächsten Phase (Anzeige im Startup-Kopf) – gleiche Schwellen wie board()
export function stageNext(v) {
  if (!v || v.status !== 'private_startup' || v.stage >= 3) return null;
  const m = vm(v), k = v.stage + 1, S = VENTURE_STAGES[k], need = k === 3 ? ipoArrNeed(v) : S.min;
  const alt = k === 3 && m.trial ? 'oder klinische Phase III zu 40 % und Bewertung ab 1 Mrd. €' : null;
  return { name: S.name, k, need, have: v.arr, p: need > 0 ? Math.min(1, v.arr / need) : 1, q: k === 3 ? { have: v.qi, need: IPO_MIN_QUARTERS } : null, alt, drop: v.stage > 0 && v.stage < 3 && v.arr < VENTURE_STAGES[v.stage].min ? VENTURE_STAGES[v.stage - 1].name : null };
}
export const nodeRunning = (v, N) => (v.clk || []).some(c => c.k === 'node' && (c.ln || 'p') === N.ln && c.n === N.k);
export const nodeRuns = (v, N) => (v.clk || []).filter(c => c.k === 'node' && (c.ln || 'p') === N.ln && c.n === N.k).length;
export const MASTER_PAR = 2; // Meisterprojekte: bis zu zwei Stufen je Bereich parallel (zwei Teams)
// Grobe Wachstumswirkung eines Knotens (für Wachstumspfad und Berater): Produkt, Kundengewinnung, Umsatz, Bindung, Marge, Tempo, Slots, Börsenreife, Radar, Tiefe
const fxGrow = N => N._g ?? (N._g = (N.fx.conv ? (N.fx.conv - 1) * 20 : 0) + (N.fx.cac ? (1 - N.fx.cac) * 20 : 0) + (N.fx.arpu ? (N.fx.arpu - 1) * 15 : 0) + (N.fx.churn ? (1 - N.fx.churn) * 10 : 0) + (N.fx.trial ? (N.fx.trial - 1) * 25 : 0)
  + (N.fx.capU ? (N.fx.capU - 1) * 10 : 0) + (N.fx.gm || 0) * 20 + (N.fx.opex ? (1 - N.fx.opex) * 10 : 0) + (N.fx.speed ? (N.fx.speed - 1) * 20 : 0) + (N.fx.slot ? 3 : 0) + (N.fx.ipo ? 3 : 0) + (N.ln === 'p' ? 5 : 0) - N.d);
// Wert eines startbaren Schritts für Wachstumspfad und Berater: neue Projekte voll, Ausbau ×0,6 je Stufe abnehmend, Meister zuletzt
export const nodeScore = (v, N, tf = treeFx(v)) => { const r = nodeRank(v, N), b = nodeValue(v, N);
  return N.rep ? -20 - r : r ? (b + N.d) * 0.6 / r - N.d - 1 : b + (N.ln === 'p' && tf.core < 3 ? 3 : 0); };
export const nodeValue = (v, N) => fxGrow(N) + (N.tags.some(q => (v.radar || []).includes(q)) ? 2 : 0);
// Startbar? null = ja, sonst Grund: 'done' | 'run' | 'fork' (Geschwister der Gabel gewählt) | 'req' (Voraussetzung fehlt)
export function nodeLock(v, N) {
  const st = (v.nodes || {})[N.id]; if (st && st.d) return 'done'; if (nodeRunning(v, N)) return 'run';
  if (N.x) { const L = treeOf(v).lanes.find(l => l.k === N.ln); for (const O of L.nodes) if (O !== N && O.x === N.x && ((((v.nodes || {})[O.id]) || {}).d || nodeRunning(v, O))) return 'fork'; }
  return nodeMiss(v, N).length ? 'req' : null;
}
/* ---------- Fokusbaum 3.0: Ausbaustufen I–V und Meisterprojekte ----------
   Rang im Zustand (r, fehlt = I); Feature-Ränge warten als rp im Launch-Backlog; Meisterprojekte (rep) zählen Stufen ohne Grenze */
export const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V'];
export const nodeRank = (v, N) => { const st = (v.nodes || {})[N.id]; return st && st.d ? st.r || 1 : 0; };
// Höchste erlaubte Ausbaustufe nach Phase: II ab Traction, III ab Scale-Up, IV nach dem Börsengang, V ab Kategorie „Plattform“
export const rankCap = v => v.status === 'public_listed' ? ((v.cat || 0) >= 3 ? 5 : 4) : [1, 2, 3, 3][Math.min(3, v.stage || 0)];
export const RING_NAME = { 7: 'Scale-Up', 8: 'Börse', 9: 'Plattform' };
export const RANK_PHASE = ['', '', 'Traction', 'Scale-Up', 'Börsengang', 'Kategorie „Plattform“'];
// Ausbau startbar? null = ja, sonst 'new' (noch nicht fertig) | 'run' | 'ship' (Stufe wartet auf Launch) | 'max' | 'phase'
export function nodeUp(v, N) {
  const st = (v.nodes || {})[N.id]; if (!st || !st.d) return 'new'; if (N.rep ? nodeRuns(v, N) >= MASTER_PAR : nodeRunning(v, N)) return 'run';
  if (N.ship && (st.l === 0 || st.rp)) return 'ship'; const r = st.r || 1;
  if (N.rep) return null; if (r >= (N.max || 5)) return 'max'; return r >= rankCap(v) ? 'phase' : null;
}
// Einheitlich: neu starten oder ausbauen – null = startbar
export const nodeStart = (v, N) => nodeRank(v, N) ? nodeUp(v, N) : nodeLock(v, N);
export function upText(v, N, why) { const r = nodeRank(v, N);
  return why === 'max' ? 'Höchste Ausbaustufe erreicht.' : why === 'ship' ? 'Erst launchen: die letzte Stufe liegt noch im Launch-Backlog.' : why === 'run' ? 'Dieses Projekt läuft bereits.' : why === 'phase' ? `Ausbaustufe ${ROMAN[r + 1]} gibt es ab ${RANK_PHASE[r + 1]}.` : ''; }
// Stärke einer Stufe: Abweichung vom neutralen Wert ×(1 + 0,35 je weiterer Stufe); Meister: Stufen bis 25 voll, danach halb
export const RANK_K = 0.35;
export const rankMul = (N, r) => N.rep ? Math.min(r, MASTER_SOFT) + Math.max(0, r - MASTER_SOFT) / 2 : 1 + RANK_K * (Math.max(1, r) - 1);
// Wirkung eines Knotens bei Stufe r (für Detailblatt und Berater)
const LOWER = new Set(['cac', 'churn', 'opex']); // hier ist kleiner besser
export const fxGood = (key, x) => good(key, x); // Verbessert der Effekt den Wert? (Filter im Fokusbaum)
const good = (key, x) => ADD.has(key) ? x > 0 : LOWER.has(key) ? x < 1 : x > 1;
// Nur die Vorteile wachsen mit der Stufe – Nachteile (etwa weniger Abschlüsse bei Enterprise) bleiben wie auf Stufe I
export function nodeFxAt(N, r) { const k = rankMul(N, r), o = {}; for (const key in N.fx) { const x = N.fx[key]; o[key] = !good(key, x) ? x : ADD.has(key) ? x * k : N.rep ? Math.pow(x, k) : 1 + (x - 1) * k; } return o; }
// Effekte aller aktiven Knoten – läuft in jedem unit()-Aufruf, daher je Knotenmenge zwischengespeichert
// Schlüssel: XOR der Knoten-Hashes + Anzahl (Reihenfolge egal, ohne String-Aufbau)
const idHash = id => { let x = 2166136261; for (let i = 0; i < id.length; i++) x = Math.imul(x ^ id.charCodeAt(i), 16777619); return (x >>> 0) || 1; };
const SAT = { conv: Math.log(4), arpu: Math.log(3), cac: Math.log(4), churn: Math.log(4), capU: Math.log(5), opex: Math.log(2), trial: Math.log(4), speed: Math.log(2.5), gm: 0.25 };
const BREADTH = 0.015, TF_MEMO = new Map(), ADD = new Set(['gm', 'net', 'plat', 'pat', 'pmf', 'fmax', 'freg', 'slot', 'ipo']);
export function treeFx(v) {
  const ns = v.nodes || NO_NODES, hit = ns[TFX]; if (hit && hit.m === v.model) return hit.o;
  const o = treeFxCalc(v, ns); if (ns !== NO_NODES) Object.defineProperty(ns, TFX, { value: { o, m: v.model }, configurable: true, writable: true }); return o;
}
// Jede Änderung an v.nodes (fertig, Launch, Umbau) muss den Zwischenspeicher am Knoten-Objekt verwerfen
export const treeTouch = v => { if (v.nodes) { delete v.nodes[TFX]; delete v.nodes[LDX]; } };
// Alle Knoten nach nodeScore absteigend: der erste startbare ist der beste Schritt. Zwischengespeichert je Effekt-Objekt (= aktive Knoten mit Stufen) und Radar
const CAND_MEMO = new WeakMap();
export function nodeCands(v) { const tf = treeFx(v), rk = v.model + (v.radar || []).join(); let mm = CAND_MEMO.get(tf); if (!mm) CAND_MEMO.set(tf, mm = new Map()); let l = mm.get(rk);
  if (!l) { l = treeOf(v).lanes.flatMap(L => L.nodes).map(N => [nodeScore(v, N, tf), N]).sort((a, b) => b[0] - a[0]).map(x => x[1]); if (mm.size > 20) mm.clear(); mm.set(rk, l); } return l; }
const TFX = Symbol('tfx'), NO_NODES = {};
function treeFxCalc(v, ns) {
  const T = treeOf(v); let h = 0, c = 0;
  for (const id in ns) { const n = ns[id], N = T.by[id]; if (n && n.d && nodeActive(n, N)) { h ^= Math.imul(N.h || (N.h = idHash(id)), 2 * (n.r || 1) + 1) >>> 0; c += 1 + 64 * (n.r || 1); } }
  const key = (v.model || '') + h + ':' + c; let o = TF_MEMO.get(key); if (o) return o;
  o = { cac: 1, arpu: 1, churn: 1, conv: 1, gm: 0, net: 0, capU: 1, opex: 1, plat: 0, pat: 0, trial: 1, pmf: 0, fmax: 0, freg: 0, slot: 0, speed: 1, ipo: 0, done: 0, core: 0, extra: 0 };
  const ids = Object.keys(ns).filter(id => ns[id] && ns[id].d && nodeActive(ns[id], T.by[id])).sort((a, b) => (T.by[a].ln === 'p' ? 0 : 1) - (T.by[b].ln === 'p' ? 0 : 1));
  let br = 0;
  for (const id of ids) { const N = T.by[id], r = ns[id].r || 1; if (N.ln === 'p' && o.core < 3 && !N.rep) o.core++; else o.extra++; if (!N.rep) br += r; o.done++;
    const f = nodeFxAt(N, r); for (const k in f) { if (ADD.has(k)) o[k] += f[k]; else o[k] = (o[k] ?? 1) * f[k]; } }
  // Sättigung: viele Stufen wirken immer weiter, aber abnehmend (weich gegen eine Obergrenze je Größe)
  for (const k in SAT) { const C = SAT[k]; if (k === 'gm') o.gm = C * Math.tanh(o.gm / C); else if (o[k] > 0) o[k] = Math.exp(C * Math.tanh(Math.log(o[k]) / C)); }
  br -= o.core; o.ranks = br; o.conv *= 1 + BREADTH * Math.min(30, br); // Breite zahlt sich aus: jede weitere aktive Stufe +1,5 % Abschlüsse (höchstens 30)
  if (TF_MEMO.size > 5000) TF_MEMO.clear(); TF_MEMO.set(key, Object.freeze(o)); return o;
}
// PMF-Decke: die ersten drei gelaunchten Produkt-Knoten je +17 Pkt., jeder weitere aktive Knoten +1,5 Pkt., Radar-Treffer je +5 (höchstens +20)
export const pmfCap = v => { const tf = treeFx(v); return Math.min(1, 0.45 + 0.17 * tf.core + 0.015 * tf.extra + tf.pmf + 0.05 * Math.min(4, v.hits || 0)); };

/* PMF-Übersicht für Cockpit und Fokusbaum (nur lesen): Ziel = min(F&E-Reife, Decke) × Qualitätsfaktor; täglich zieht der PMF 0,35/Quartalstage des Abstands nach.
   Biotech folgt anderen Regeln (Studienphasen +12, jedes fertige Projekt +3). */
export const PMF_CORE = 0.17, PMF_EXTRA = 0.015, PMF_HIT = 0.05, PMF_HITS = 4, PMF_BASE = 0.45;
export function pmfInfo(v) {
  const m = vm(v), tf = treeFx(v), pmf = v.pmf || 0, hits = Math.min(PMF_HITS, v.hits || 0);
  if (m.trial) return { trial: true, pmf, phase: (v.trial && v.trial.phase) || 0 };
  const { pT, cap, qf, target } = pmfTarget(v), need = RD_NEED[v.model] * Math.pow(1 + Math.max(0, v.arr || 0) / 2e6, 0.35), rd = v.rdSum || 0; // gleiche Zielformel wie die Simulation
  const rate = 0.35 * (ex(v, 'cto').pmf || 1) / qDays(v), day = rate * (target - pmf);
  // nötige F&E-Summe, damit die F&E-Reife die Decke erreicht (100 % nur asymptotisch – dann 97 % als Ziel)
  const rdGoal = Math.min(cap, 0.97), rdFor = c => -need * Math.log(1 - (Math.max(0.25, c) - 0.25) / 0.75), r = ratesOf(v);
  return { pmf, cap, pT, qf, target, day, lim: pT + 1e-6 < cap ? 'rd' : 'cap', rdGoal, rdMiss: Math.max(0, rdFor(rdGoal) - rd), rdDay: rdDay(v), rdRate: r.r, rdMax: r.r >= 0.6 - 1e-6, core: tf.core, extra: tf.extra, fx: tf.pmf, hits,
    parts: [['Grundwert', PMF_BASE], [`Produkt-Launches (${tf.core} von 3)`, PMF_CORE * tf.core], [`Weitere aktive Projekte (${tf.extra})`, PMF_EXTRA * tf.extra], ['Projekte mit PMF-Effekt', tf.pmf], [`Radar-Treffer (${hits} von ${PMF_HITS})`, PMF_HIT * hits]] };
}
// Was ein noch nicht aktives Projekt für den PMF bringt: now = sofort (Punkte), cap = Decke (Punkte), why = Gründe
export function nodePmf(v, N) {
  const st = (v.nodes || {})[N.id], active = st && st.d && (!N.ship || N.rep || st.l !== 0), o = { now: 0, cap: 0, why: [] };
  if (active || N.rep) { if (N.fx.pmf) o.why.push('wirkt bereits'); return o; }
  const waiting = !!(st && st.d); // fertig, wartet auf Launch: Radar und Biotech-Bonus sind schon verbucht, die Decke kommt mit dem Launch
  if (vm(v).trial) { if (!waiting) { o.now += 0.03; o.why.push('jedes fertige Projekt +3 PMF'); } }
  else {
    if (N.ln === 'p' && treeFx(v).core < 3) { o.cap += PMF_CORE; o.why.push(`eines der ersten drei Produkt-Projekte: Decke +${Math.round(PMF_CORE * 100)}`); }
    else { o.cap += PMF_EXTRA; }
    if (N.fx.pmf) { o.cap += N.fx.pmf; o.why.push(`Decke +${Math.round(N.fx.pmf * 100)}`); }
  }
  if (!waiting && N.tags.some(t => (v.radar || []).includes(t))) { o.now += PMF_HIT; o.why.push('Radar-Treffer: sofort +5 PMF'); if (!vm(v).trial && (v.hits || 0) < PMF_HITS) { o.cap += PMF_HIT; o.why.push('Decke +5'); } }
  o.key = o.now > 0 || o.cap > PMF_EXTRA + 1e-9; return o;
}
// PMF-Ziel: dorthin läuft der PMF in jedem Teilschritt (darüber sinkt er). F&E-Fortschritt, gedeckelt durch den Fokusbaum, mal Produktqualität.
export function pmfTarget(v) {
  if (vm(v).trial) return null;
  const pT = 0.25 + 0.75 * (1 - Math.exp(-(v.rdSum || 0) / (RD_NEED[v.model] * Math.pow(1 + v.arr / 2e6, 0.35)))), cap = pmfCap(v), qf = 0.6 + 0.4 * v.quality;
  return { pT, cap, qf, target: Math.min(pT, cap) * qf };
}
// Haupttreiber für die Anzeige im Cockpit
export function pmfWhy(v) {
  const T = pmfTarget(v); if (!T) return null;
  const P = x => Math.round(x * 100) + ' %', gap = T.target - v.pmf, dir = gap > 0.005 ? 'up' : gap < -0.005 ? 'dn' : 'flat';
  const qWhy = [v.hyper && v.hyper.on ? 'Hyperscaling belastet die Server' : '', (v.debt || 0) > 0.3 ? `technische Schuld ${P(v.debt)}` : '', rdShare(v) < 0.4 ? 'F&E-Anteil unter 40 %' : ''].filter(Boolean).join(', ');
  let why, tip;
  if (T.cap < T.pT && T.cap * T.qf < v.pmf + 0.02 && T.qf >= 0.95) { why = `Decke ${P(T.cap)}`; tip = `PMF ist durch den Fokusbaum auf ${P(T.cap)} gedeckelt. Abgeschlossene Projekte (vor allem im ersten Bereich) und Radar-Treffer heben die Decke.`; }
  else if (T.qf < 0.95) { why = `Qualität ${P(Math.min(1, v.quality))}`; tip = `Die Produktqualität drückt das Ziel um ${P(1 - T.qf)}${qWhy ? ` (${qWhy})` : ''}. Hilft: Refactoring (1 Fokus), mehr F&E, Hyperscaling pausieren.`; }
  else if (T.pT <= T.cap) { why = 'F&E zu knapp'; tip = `Die bisherige Entwicklung trägt erst ${P(T.pT)} PMF – mit wachsendem Umsatz braucht es mehr F&E für denselben Stand. ${ratesOf(v).r >= 0.6 - 1e-6 ? 'Der F&E-Regler steht am Maximum – F&E ist ein Anteil der Kasse, es hilft also nur mehr Geld im Unternehmen (Einlage oder Finanzierungsrunde). Launch-Schübe und Radar-Treffer wirken bis dahin nur kurz.' : 'Hilft: F&E-Anteil im „Kurs setzen“ erhöhen oder Kapital einlegen.'}`; }
  else { why = `Decke ${P(T.cap)}`; tip = `PMF ist durch den Fokusbaum auf ${P(T.cap)} gedeckelt. Abgeschlossene Projekte (vor allem im ersten Bereich) heben die Decke.`; }
  if (dir === 'up') tip = `PMF steigt Richtung ${P(T.target)}. Begrenzt durch: ${why}. ` + tip;
  else if (dir === 'dn') tip = `PMF liegt über seinem Ziel von ${P(T.target)} und sinkt langsam dorthin – z. B. nach einem Launch-Schub. Begrenzt durch: ${why}. ` + tip;
  return { target: T.target, dir, why, tip };
}
// Parallele Projekte: Slots nach Phase und Team (Garage 1, Traction 2, ab Scale-Up 3, börsennotiert 3 bzw. 4 ab „Plattform“, +1 CTO, +1 COO, + Hubs; höchstens 6, als AG 7)
export const projSlots = v => Math.min(v.status === 'public_listed' ? 7 : 6, (v.status === 'public_listed' ? 3 + ((v.cat || 0) >= 3 ? 1 : 0) : [1, 2, 3, 3][Math.min(3, v.stage || 0)]) + (v.execs && v.execs.cto ? 1 : 0) + (v.execs && v.execs.coo ? 1 : 0) + treeFx(v).slot);
export const projRunning = v => (v.clk || []).filter(c => c.k === 'node').length;
// Fokus wächst mit den Slots: Maximum 6 + 2 je weiterem Slot (+ Organisation), Aufladung 2 + 0,5 je weiterem Slot; Tech Debt > 50 % oder Moral < 40 % halbieren sie
export const focusMax = v => Math.floor(FOCUS.max + 2 * (projSlots(v) - 1) + treeFx(v).fmax);
export const focusRegen = v => (FOCUS.regen + 0.5 * (projSlots(v) - 1) + treeFx(v).freg) * ((v.debt || 0) > 0.5 || (v.moral ?? 1) < 0.4 ? 0.5 : 1);
// Fokus gutschreiben bis zum Maximum; Überstunden-Fokus aus Deep Work (über dem Maximum) wird dabei nie gekürzt
export const addFocus = (v, n) => { const f = v.focus || 0; v.focus = Math.max(f, Math.min(focusMax(v), f + n)); };
// Launch-Backlog: Hype (+1 % je Tag, höchstens 30 %), Bündel-Gewicht 1 + 0,35 je weiterem Feature (bis ×2,4)
export const SHIP = { hypeDay: 0.01, hypeMax: 0.3, bundle: 0.35, bundleMax: 2.4, leak: 0.006, board: 45 };
// Hype je Feature: Wartezeit (bis +30 %) plus aktive Hype-Aktionen (b.hx); b.ri: zusätzliches Risiko, dass ein Rivale zuvorkommt (Keynote)
export const featHype = (v, b) => Math.min(SHIP.hypeMax, Math.max(0, (v.age || 0) - b.d0) * SHIP.hypeDay) + (b.hx || 0);
export function shipQuote(v, items) { const L = items || v.bl || [], n = L.length; if (!n) return { n: 0, w: 1, hype: 0, days: 0, ri: 0, first: 0 };
  const days = L.reduce((s, b) => s + Math.max(0, (v.age || 0) - b.d0), 0) / n, hype = L.reduce((s, b) => s + featHype(v, b), 0) / n, ri = L.reduce((s, b) => s + (b.ri || 0), 0) / n;
  return { n, w: Math.min(SHIP.bundleMax, 1 + SHIP.bundle * (n - 1)), hype, days, ri, first: Math.min(0.5, Math.min(0.4, days * 0.008) + ri), leak: 1 - Math.pow(1 - SHIP.leak, n) }; }
/* Hype aktiv aufbauen statt nur warten: jede Aktion einmal je Feature, gilt für alle gewählten (sonst alle) Features im Backlog.
   Die Kosten fallen je Aktion an, nicht je Feature – große Bündel lohnen sich also besonders. Ein Leak setzt den Hype eines Features zurück. */
export const HYPE_OPS = {
  teaser: { name: 'Teaser-Kampagne', h: 0.08, f: 0, cash: 0.025, min: 2000, desc: 'Teaser-Videos, Wartelisten und Anzeigen: +8 % Hype. Kostet 2,5 % der Kasse (mindestens 2.000 €).' },
  beta: { name: 'Closed Beta', h: 0.06, f: 1, cash: 0, q: 0.01, desc: 'Ausgewählte Kunden testen vorab und erzählen davon: +6 % Hype, Qualität +1 Punkt durch gefundene Bugs. Kostet 1 Fokus.' },
  keynote: { name: 'Keynote-Ankündigung', h: 0.12, f: 2, cash: 0, ri: 0.1, desc: 'Große Bühne, fester Termin: +12 % Hype. Aber die Konkurrenz ist gewarnt – das Risiko, dass ein Rivale zuvorkommt, steigt um 10 Punkte. Kostet 2 Fokus.' }
};
export const hypeCost = (v, op) => { const H = HYPE_OPS[op]; return H ? { f: H.f, cash: H.cash ? r2(Math.max(H.min || 0, Math.max(0, v.cash) * H.cash)) : 0 } : null; };
export function vHype(A, b) {
  const v = live(A); if (!v) return 'Kein aktives Unternehmen.'; migrate(v);
  const op = String(b.op || ''), H = HYPE_OPS[op]; if (!H) return 'Unbekannte Hype-Aktion.';
  const keys = Array.isArray(b.keys) && b.keys.length ? b.keys.map(String) : null, pick = (v.bl || []).filter(x => !keys || keys.includes(`${x.ln}:${x.k}`)), todo = pick.filter(x => !(x.ha || []).includes(op));
  if (!pick.length) return 'Keine fertigen Features im Backlog.';
  if (!todo.length) return `${H.name} läuft für ${pick.length > 1 ? 'diese Features' : 'dieses Feature'} schon.`;
  const c = hypeCost(v, op); if ((v.focus || 0) < c.f) return `Dafür fehlt Fokus (${c.f} nötig).`; if (c.cash && v.cash < c.cash) return 'Dafür reicht die Kasse nicht.';
  v.focus -= c.f; if (c.cash) { v.cash -= c.cash; v.cur.mkt += c.cash; }
  for (const x of todo) { x.ha = (x.ha || []).concat(op); x.hx = r2((x.hx || 0) + H.h); if (H.ri) x.ri = r2((x.ri || 0) + H.ri); }
  if (H.q) v.quality = clamp(v.quality + H.q, 0.3, 1.15);
  chron(v, `${H.name} für ${todo.length > 1 ? `${todo.length} Features` : (nodeDef(v, todo[0].ln, todo[0].k) || {}).name || 'ein Feature'}: Hype +${fmt(H.h * 100, 0)} %${H.ri ? ', Rivalen sind gewarnt' : ''}.`, 'up');
  ENV.dirty(A); return null;
}
// CleanTech: Förder-Synergie aus aktiven Energie-/Konjunktur-Storylines, Konjunkturpaket und Energiepreis (Stufe 0–3)
export function synergy(v) {
  if (v.model !== 'cleantech') return 0; let n = 0;
  if ((M.sec && M.sec.pol || []).some(e => !e.done && e.sectors && (e.sectors === 'all' || e.sectors.includes('energy')) && (e.k === 'stimulus' || e.k === 'dereg'))) n++;
  if (M.mac && M.mac.stim > 0.3) n++; if (M.mac && M.mac.energy > 0.1) n++;
  return Math.min(3, n);
}
// DeepTech: ohne gemeinsame Plattform wird jede weitere Ausbaustufe komplexer (−2 Punkte Bruttomarge je Stufe)
export const complexity = v => v.model === 'deeptech' && v.cap && !treeFx(v).plat ? 0.02 * Math.max(0, v.cap.level - 1) : 0;
// Kunden-Radar: drei stärkste Marktsignale
export function radarNow() {
  const mac = M.mac || { conf: -8, gdp: 1.5, stim: 0, energy: 0, tarImp: 0 }, lz = M.lz === undefined ? 0.02 : M.lz, pol = (M.sec && M.sec.pol) || [];
  const sc = { cost: lz * 25 + Math.max(0, -mac.conf - 8) / 8, ai: 1 + 0.3 * (mac.gdp - 1.5) + (pol.some(e => e.k === 'exportban' && !e.done) ? 0.6 : 0), privacy: 0.6 + 0.5 * pol.filter(e => !e.done && (e.k === 'antitrust' || e.k === 'dereg')).length,
    green: 0.4 + 2 * Math.max(0, mac.stim) + 3 * Math.max(0, mac.energy || 0), security: 0.4 + (mac.tarImp || 0) / 20 + (pol.some(e => e.k === 'defense' && !e.done) ? 0.8 : 0), scale: 0.6 + Math.max(0, 0.03 - lz) * 40 + Math.max(0, mac.conf + 8) / 10 };
  return Object.keys(sc).sort((a, b) => sc[b] - sc[a]).slice(0, 3);
}
export const nodeScale = v => Math.sqrt(1 + v.arr / 5e5);
// Budget je Projekt nach Tiefe: Produkt-Bereich wie bisher, weitere Bereiche 40 % günstiger
// r = aktuelle Stufe (0 = neu): Ausbau auf r+1 dauert ×(0,5 + 0,25·r), mindestens 3 + 2·r Tage, und kostet ×1,5^(r−1); Meisterstufe L: 21 + 5·L Tage, Budget ×1,25^L
export const MASTER_COST = 1.3e6;
export const nodeBudget = (v, N, r = 0) => !N ? 0 : (N.rep ? MASTER_COST * Math.pow(1.25, r) : NODE_COST[Math.max(0, Math.min(8, N.d - 1))] * (r ? Math.pow(1.5, r - 1) : 1)) * nodeScale(v) * (N.cost || 1) * (N.ln === 'p' ? 1 : 0.6);
export const nodeSteps = (N, r = 0) => { if (!N) return 1; if (N.rep) return 21 + 5 * r; const b = (N.ln === 'p' ? NODE_STEPS : LANE_STEPS)[Math.max(0, Math.min(8, N.d - 1))]; return r ? Math.max(3 + 2 * r, Math.round(b * (0.5 + 0.25 * r))) : b; }; // Ausbau mindestens 3 + 2·r Tage
const clkR = c => c.up ? c.up - 1 : 0;
export const nodeStep = (v, c) => { const N = nodeDef(v, c.ln || 'p', c.n); return nodeBudget(v, N, clkR(c)) / nodeSteps(N, clkR(c)); };
// F&E-Budget nach dem Wasserfall-Prinzip: kleinere Projekte zuerst voll versorgt, der Rest geht an die übrigen; Fortschritt je Projekt 0–1
export function rdAlloc(v, rd, projs) {
  const need = projs.map(c => nodeStep(v, c)), ord = need.map((_, i) => i).sort((a, b) => need[a] - need[b]), out = projs.map(() => 0); let B = Math.max(0, rd), n = projs.length;
  for (const i of ord) { const give = Math.min(need[i], B / n); out[i] = need[i] > 0 ? give / need[i] : 1; B -= give; n--; }
  return out;
}
// F&E-Budget je Tag und wie viele laufende Projekte es voll versorgt
export const rdDay = v => spendQ(v) * rdShare(v) / Math.max(1, qDays(v));
export function rdCover(v) { const P = (v.clk || []).filter(c => c.k === 'node'), a = rdAlloc(v, rdDay(v), P); return { n: P.length, full: a.filter(x => x >= 0.999).length, avg: P.length ? a.reduce((s, x) => s + x, 0) / P.length : 1 }; }
// Ältere Spielstände auf das neue Modell heben (Sprints → Uhren, Kapazitätsausbau → Bau-Uhr, Investorenziel → Mandat)
// Reparatur (Build 2026-12-04.4–.8): ein Fehler brach den Projektabschluss ab – Feature war fertig (l: 0), landete aber nicht im Launch-Backlog.
// Regel: fertig und nicht gelauncht ⇔ im Backlog. Billige Prüfung bei jedem Laden des Spielstands, beim Server-Start und in migrate(). true = etwas nachgetragen
export function blRepair(v) {
  if (!v || !v.nodes || v.status === 'failed' || v.status === 'exited') return false; const ns = v.nodes, T = treeOf(v); let n = 0;
  for (const id in ns) { const x = ns[id], N = T.by[id]; if (x && x.d && x.l === 0 && N && N.ship && !N.rep && !(v.bl || []).some(b => `${b.ln}:${b.k}` === id)) { (v.bl = v.bl || []).push({ ln: N.ln, k: N.k, d0: v.age || 0 }); n++; } }
  if (!n) return false; delete v.blFix; treeTouch(v); chron(v, `${n} fertige${n > 1 ? '' : 's'} Feature${n > 1 ? 's' : ''} wieder im Launch-Backlog (Fehlerkorrektur).`, 'up'); return true;
}
function migrate(v) {
  if (v.focus === undefined) { v.focus = 4; v.nodes = {}; v.ft = 2; v.debt = 0; v.moral = 0.9; v.auth = 50; v.clk = []; v.pat = []; v.radar = radarNow(); v.hits = 0; v.miss = 0; }
  blRepair(v);
  if (v.sp) { for (const s of v.sp) if (s.k === 'attack' || s.k === 'audit') v.clk.push({ i: v.seq++, k: s.k === 'attack' ? 'atk' : 'audit', sub: s.sub, r: s.r, s: s.D - s.d, S: s.D, p: s.p }); delete v.sp; }
  if (v.cap && v.cap.building && !v.clk.some(c => c.k === 'cap')) { v.clk.push({ i: v.seq++, k: 'cap', s: 0, S: Math.max(1, v.cap.qLeft) * capDays(v) }); }
  if (v.target && !v.mand) { v.mand = { arr: v.target.arr, q: v.target.q }; delete v.target; }
  // Fokusbaum: Produkt-Bahn auf 5 Stufen, bisherige Knoten gelten als gelauncht, weitere Bahnen und Backlog anlegen
  // Fokusbaum 2.0: Stufen-Arrays (v.tree, v.lanes) → Knoten-Map; bisherige Knoten bleiben fertig (alte Spielstände ohne Launch-Flag gelten als gelauncht)
  if ((v.ft || 0) < 2) { treeTouch(v); const ns = v.nodes = v.nodes || {}, put = (ln, n) => { if (n && n.k && n.d && nodeDef(v, ln, n.k)) ns[`${ln}:${n.k}`] = { d: 1, m: n.m || 'clean', l: v.ft && n.l === 0 ? 0 : 1 }; };
    for (const n of v.tree || []) put('p', n); for (const ln in v.lanes || {}) for (const n of v.lanes[ln] || []) put(ln, n);
    v.clk = (v.clk || []).filter(c => c.k !== 'node' || nodeDef(v, c.ln || 'p', c.n)); for (const c of v.clk) if (c.k === 'node') { c.ln = c.ln || 'p'; delete c.t; }
    v.bl = (v.bl || []).filter(b => nodeDef(v, b.ln || 'p', b.k)).map(b => ({ ln: b.ln || 'p', k: b.k, d0: b.d0 || 0 })); v.ship = v.ship || 'auto'; delete v.tree; delete v.lanes; v.ft = 2; }
}
export function clockAdd(v, c) { c.i = v.seq++; (v.clk = v.clk || []).push(c); if (v.clk.length > 10) v.clk.splice(v.clk.findIndex(x => x.k !== 'node'), 1); return c; } // laufende Projekte nie verdrängen
// Täglicher Betrieb (im open-Hook, einmal je Handelstag; die Wirtschaft läuft stündlich in Teilschritten): Fokus, Uhren, Patente, Ausfälle, Kurz-Bilanz des Tages
function daily(A, v, before) {
  migrate(v); atkFlush(A);
  addFocus(v, focusRegen(v));
  catAuto(A, v);
  const rdD = v.cur.rd - before.rd, P = v.clk.filter(c => c.k === 'node'), al = rdAlloc(v, rdD, P), sp = nodeSpeed(v);
  P.forEach((c, i) => { c.s = Math.min(c.S, c.s + al[i] * sp); }); // F&E-Budget im Wasserfall auf parallele Projekte
  for (const c of [...v.clk]) {
    if (c.k !== 'node') c.s = Math.min(c.S, c.s + 1);
    if (c.s >= c.S - 1e-9) { v.clk.splice(v.clk.indexOf(c), 1); clockDone(A, v, c); }
  }
  for (const p of v.pat || []) p.d--; if (v.pat) v.pat = v.pat.filter(p => p.d > 0);
  if (v.hyper && v.hyper.on && Math.random() < 0.03 * (v.debt || 0)) { v.customers *= 0.97; v.quality = clamp(v.quality - 0.03, 0.3, 1.15); chron(v, `Ausfall unter Last: Technische Schuld ${Math.round(v.debt * 100)} % – 3 % der Kunden gehen, Qualität −3.`, 'dn'); }
  play(A, v);
  v.last = [Math.round((v.cur.newC - before.newC) * 10) / 10, Math.round(v.arr - before.arr), Math.round(v.cash - before.cash)]; // Tages-Puls: Neukunden, ΔARR, ΔKasse
}
// Projekt abschließen (Spiel und Simulation): neu → Stufe I, Ausbau → Stufe c.up (Features erst nach dem Launch), Radar/Patent nur beim ersten Abschluss
function nodeApply(v, c) {
  const ln = c.ln || 'p', N = nodeDef(v, ln, c.n); if (!N) return null; const ns = v.nodes = v.nodes || {}, st = ns[N.id], sh = N.ship && !N.rep;
  if (c.up && st && st.d) { if (sh) st.rp = c.up; else st.r = Math.max(st.r || 1, c.up); }
  else { ns[N.id] = { d: 1, m: c.m, l: sh ? 0 : 1 };
    if (N.tags.some(t => (v.radar || []).includes(t))) { v.hits = (v.hits || 0) + 1; v.pmf = clamp(v.pmf + 0.05, 0, 1); } else if (!N.rep) v.miss = (v.miss || 0) + 1;
    if (N.fx.pat) { const D = 120; (v.pat = v.pat || []).push({ k: c.n, n: N.name, d: D, D, v: N.fx.pat * (1 + v.stage) }); if (v.pat.length > 3) v.pat.shift(); } }
  treeTouch(v); if (v.trial) v.pmf = clamp(v.pmf + 0.03, 0, 1);
  if (sh) (v.bl = v.bl || []).push(Object.assign({ ln, k: c.n, d0: v.age || 0 }, c.up ? { r: c.up } : {})); // Feature bzw. neue Stufe → Launch-Backlog
  return N;
}
// Launch: Feature wirkt ab jetzt, eine wartende Ausbaustufe greift
export function shipNode(v, b) { const n = (v.nodes || {})[`${b.ln}:${b.k}`]; if (!n) return; n.l = 1; if (n.rp) { n.r = Math.max(n.r || 1, n.rp); delete n.rp; } }
function clockDone(A, v, c) {
  if (c.k === 'node') {
    const N = nodeApply(v, c); if (!N) return; const sh = N.ship && !N.rep, pat = N.fx.pat && !c.up;
    if (sh && v.ship !== 'hold') { v.rel = v.rel || { n: 0, next: (v.age || 0) + 3 }; v.rel.major = c.n; v.rel.next = Math.min(v.rel.next, (v.age || 0) + 1); } // automatisch: Launch im nächsten Release-Fenster
    note(A, `${N.name}${c.up ? (N.rep ? ` – Meisterstufe ${c.up}` : ` – Ausbaustufe ${ROMAN[c.up]}`) : ''} fertig${pat ? ` – Patent angemeldet (${fmtE(N.fx.pat * (1 + v.stage), 0)}, 120 Tage)` : ''}${sh ? (v.ship === 'hold' ? ' – liegt im Launch-Backlog.' : ' – Launch im nächsten Release-Fenster.') : ' – wirkt ab sofort.'}`, 'up');
  } else if (c.k === 'cap') { v.cap.level++; v.cap.building = 0; v.cap.wear = 0; note(A, `${v.name}: Neue Kapazität ist in Betrieb (Stufe ${v.cap.level}).`, 'up'); }
  else if (c.k === 'int') chron(v, `Integration abgeschlossen – die Organisation läuft wieder normal.`, 'up');
  else if (c.k === 'cat') { const C = CATS[c.n]; if (C) { v.cat = c.n; v.quality = clamp(v.quality - 0.04, 0, 1); v.cat0 = v.cat0 || M.t;
      addNews(`${v.name} gelingt der Durchbruch: ${C.name}`, 1, v.listedId ? [v.listedId] : [], { cat: 'company', sub: `${C.desc} Das adressierbare Marktvolumen steigt auf das ${fmt(C.mult, 0)}-Fache der Start-Nische.` });
      note(A, `Durchbruch: ${v.name} ist jetzt ${C.name}! Marktvolumen ×${fmt(C.mult, 0)} gegenüber der Nische. Wachstumsschmerz: Qualität −4 Pkt.`, 'tier'); } }
  else if (c.k === 'reg') { const R0 = REGIONS[c.r]; (v.reg2 = v.reg2 || []).push(c.r); if (c.r === 'eu') v.reg = { until: v.qi + 1 };
    const x = M.ids.map(id => M.inst[id]).find(y => y && y.cls === 'stock' && !y.delisted && y.fin && y.sector === v.sector && !v.rivals.includes(y.id) && COMPANY_SENS_HOME(y) === R0.home);
    if (x) { v.rivals.push(x.id); v.w[x.id] = 0.15; }
    addNews(`${v.name} startet in ${R0.name}`, 1, x ? [x.id] : [], { cat: 'company', sub: `Das Startup expandiert – ${x ? `${x.name} bekommt einen neuen Gegner.` : 'neue Kunden warten.'}` });
    note(A, `Expansion nach ${R0.name} abgeschlossen: Marktvolumen +${fmt(R0.tam * 100, 0)} %${x ? `, neuer Rivale ${x.name}` : ''}. ${R0.risk}`, 'tier'); }
  else if (c.k === 'atk' || c.k === 'audit') sprintDone(A, v, { k: c.k === 'atk' ? 'attack' : 'audit', sub: c.sub, r: c.r, p: c.p });
}
// Attacken wirken sofort: noch laufende Attacke-Uhren (aus älteren Versionen) gleich ausführen. true = etwas ausgeführt
export function atkFlush(A) {
  const v = A && A.venture; if (!v || !Array.isArray(v.clk) || v._sim) return false; const L = v.clk.filter(c => c.k === 'atk'); if (!L.length) return false;
  v.clk = v.clk.filter(c => c.k !== 'atk'); for (const c of L) clockDone(A, v, c); return true;
}
// Sofortige taktische Züge mit Fokus-Punkten (eine Aktion, keine Wartezeit)
export function focusQuote(v, b) {
  const C = FOCUS.cost, op = b.op;
  if (op === 'node') { const ln = String(b.ln || 'p'), N = nodeDef(v, ln, String(b.n)); if (!N) return { err: 'Unbekanntes Projekt.' };
    const mvp = b.m === 'mvp', r0 = nodeRank(v, N) + (N.rep && nodeRank(v, N) ? nodeRuns(v, N) : 0), S = Math.max(2, Math.round(nodeSteps(N, r0) * (mvp ? 0.5 : 1))); return { f: mvp ? C.mvp : C.clean, S, cost: 0, budget: r2(nodeBudget(v, N, r0) * (mvp ? 0.5 : 1)), debt: mvp ? 0.15 : 0, N, ln, up: r0 ? r0 + 1 : 0 }; } // bezahlt wird über das laufende Entwicklungsbudget
  if (op === 'push') return { f: C.push };
  if (op === 'refactor') return { f: C.refactor, cost: r2(Math.max(200, spendQ(v) * rdShare(v) * 0.1)), debt: -0.15 };
  if (op === 'ab') return { f: C.ab, cost: r2(Math.max(150, spendQ(v) * (1 - rdShare(v)) * 0.05)), p: 0.65 };
  if (op === 'audit') { const q = sprintQuote(v, 'audit'); return { f: C.audit, cost: q.cost, p: q.p }; }
  if (op === 'attack') { const q = sprintQuote(v, 'attack', b.sub); return q ? { f: C.attack, cost: q.cost, p: q.p, days: q.days } : { err: 'Unbekannte Attacke.' }; }
  if (op === 'repath') { const N = nodeDef(v, String(b.ln || 'p'), String(b.n)); if (!N) return { err: 'Unbekanntes Projekt.' }; return { f: C.repath, cost: r2(nodeBudget(v, N) * 0.6), debt: 0.1, N, drop: nodeDeps(v, N) }; }
  return { err: 'Unbekannter Zug.' };
}
export const PUSH = 1.5; // Fokus-Push: +1,5 Schritte
export function vFocus(A, b) {
  const v = live(A); if (!v) return 'Fokus-Züge gibt es nur für ein aktives Unternehmen.'; migrate(v); atkFlush(A); if (ceoLocked(v)) return ceoLocked(v);
  const q = focusQuote(v, b); if (q.err) return q.err;
  if ((v.focus || 0) < q.f) return `Dafür brauchst du ${q.f} Fokus – du hast ${v.focus}. Fokus lädt sich jeden Handelstag auf.`;
  if (q.cost && v.cash < q.cost) return `Das kostet ${fmtE(q.cost, 0)} – in der Firmenkasse sind ${fmtE(v.cash, 0)}.`;
  const op = b.op;
  if (op === 'node') {
    const ln = q.ln, N = q.N, lk = q.up ? nodeUp(v, N) : nodeLock(v, N);
    if (q.up && lk) return upText(v, N, lk);
    if (lk === 'done') return 'Dieses Projekt ist schon fertig.'; if (lk === 'run') return 'Dieses Projekt läuft bereits.';
    if (lk === 'fork') return 'An dieser Gabelung ist schon der andere Weg gewählt – nur ein teures Umbauen öffnet sie wieder.';
    if (lk === 'req') return `Erst fertigstellen: ${nodeMiss(v, N).map(r => reqName(v, r)).join(', ')}.`;
    if (projRunning(v) >= projSlots(v)) return `Alle ${projSlots(v)} Projekt-Slots sind belegt. Mehr Slots gibt es mit der nächsten Phase, CTO bzw. COO oder Engineering-Hubs.`;
    clockAdd(v, Object.assign({ k: 'node', ln, n: N.k, m: b.m === 'mvp' ? 'mvp' : 'clean', s: 0, S: q.S }, q.up ? { up: q.up } : {}));
    v.debt = clamp((v.debt || 0) + q.debt, 0, 1);
    chron(v, `Projekt gestartet: ${q.N.name}${q.up ? (N.rep ? ` – Meisterstufe ${q.up}` : ` – Ausbaustufe ${ROMAN[q.up]}`) : ''} (${b.m === 'mvp' ? 'MVP, +15 % Tech Debt' : 'saubere Architektur'}) – ${q.S} Schritte, ${projRunning(v)} von ${projSlots(v)} Slots belegt.`, 'up');
  } else if (op === 'push') {
    const c = v.clk.find(x => x.i === Number(b.i)); if (!c) return 'Diese Maßnahme läuft nicht mehr.'; if (c.k === 'int') return 'Die Integration lässt sich nicht beschleunigen.';
    c.s = Math.min(c.S, c.s + PUSH); if (c.s >= c.S - 1e-9) { v.clk.splice(v.clk.indexOf(c), 1); clockDone(A, v, c); } else chron(v, 'Fokus eingesetzt: +1,5 Schritte.', '');
  } else if (op === 'refactor') { v.debt = clamp((v.debt || 0) + q.debt, 0, 1); v.quality = clamp(v.quality + 0.02, 0.3, 1.15); chron(v, `Refactoring: Technische Schuld jetzt ${Math.round(v.debt * 100)} %.`, 'up'); }
  else if (op === 'ab') { const ok = Math.random() < q.p; if (ok) v.fx.push({ k: 'cac', m: 0.95, until: v.qi + 1 }); chron(v, ok ? 'A/B-Test erfolgreich: Kundengewinnung 5 % günstiger bis zum Board-Meeting.' : 'A/B-Test ohne klaren Sieger – nichts gewonnen, nichts verloren.', ok ? 'up' : ''); }
  else if (op === 'attack') { // wirkt sofort (Bestätigung im Browser)
    if (!v.rivals.includes(b.rival)) return 'Bitte einen Rivalen wählen.';
    watch(A, v, b.rival); sprintDone(A, v, { k: 'attack', sub: b.sub, r: b.rival, p: Math.round(q.p * 100) / 100 });
  } else if (op === 'audit') {
    if (v.clk.some(c => c.k === 'audit')) return 'Läuft bereits.';
    clockAdd(v, { k: 'audit', sub: b.sub, s: 0, S: 3, p: Math.round(q.p * 100) / 100 });
    chron(v, `Kosten-Audit gestartet (Chance ~${Math.round(q.p * 100)} %).`, 'up');
  } else if (op === 'repath') {
    const N = q.N; if (!((v.nodes || {})[N.id] || {}).d) return 'Dieses Projekt ist nicht fertig.'; if (!N.x) return 'Nur Projekte an einer Gabelung lassen sich umbauen.';
    for (const id of q.drop) delete v.nodes[id]; treeTouch(v); v.clk = v.clk.filter(c => !(c.k === 'node' && q.drop.includes(`${c.ln || 'p'}:${c.n}`))); v.bl = (v.bl || []).filter(x => !q.drop.includes(`${x.ln}:${x.k}`)); v.debt = clamp((v.debt || 0) + q.debt, 0, 1);
    chron(v, `${N.name} zurückgebaut${q.drop.length > 1 ? ` (mit ${q.drop.length - 1} abhängigen Projekten)` : ''} – teuer, aber der andere Weg ist wieder offen.`, 'dn');
  }
  v.flow = (v.flow || 0) + 1; v.focus -= q.f; if (q.cost) { v.cash -= q.cost; if (op === 'node' || op === 'refactor' || op === 'repath') v.cur.rd += q.cost; else v.cur.mkt += q.cost; }
  v.plan = planOf(v); ENV.dirty(A); return null;
}

/* ---------- 3-Runden-Verhandlungen: deterministisch (fester Seed), läuft im Browser und wird im Worker nachgespielt ---------- */
function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export const NEG_MOVES = {
  vc: { demo: 'CTO-Produktdemo', milestone: 'Meilenstein anbieten', push: 'Höhere Bewertung fordern', fix: 'Jetzt abschließen' },
  deal: { demo: 'CTO-Produktdemo', milestone: 'Laufzeit-Bindung anbieten', push: 'Rabatt verweigern', fix: 'Jetzt abschließen' },
  exec: { demo: 'Vision pitchen', esop: 'Gehalt gegen ESOP tauschen', push: 'Gehalt drücken', fix: 'Jetzt abschließen' }
};
export function negInit(kind, ctx) {
  const st = { int: kind === 'exec' ? 45 : 50, pat: 3, str: 15, push: 0, ms: 0, mix: kind === 'exec' ? 0.3 : 0, done: 0, ok: 0, r: 0 };
  st.att = kind === 'vc' ? (ctx.g > 0.25 ? 'Investor achtet stark auf Wachstumstempo' : 'Investor achtet auf solide Unit Economics') : kind === 'deal' ? 'Einkauf will Rabatt und lange Bindung' : `${ctx.rival || 'Ein Börsenkonzern'} bietet mit – Kandidat fordert Beteiligung`;
  return st;
}
export function negStep(kind, st, mv, ctx, rnd) {
  if (st.done) return st; const s = Object.assign({}, st), u = (lo, hi) => lo + (hi - lo) * rnd();
  if (mv === 'fix') { s.done = 1; s.ok = s.int >= 30 ? 1 : 0; return s; }
  if (mv === 'demo') { s.int += u(6, 10) + 22 * (ctx.pmf || 0.5) + (ctx.cto ? 5 : 0); s.str += 5; }
  else if (mv === 'milestone') { s.int += u(8, 14); s.ms++; s.str -= 8; }
  else if (mv === 'esop' && kind === 'exec') { s.mix = Math.min(1, s.mix + 0.25); s.int += u(4, 9); }
  else if (mv === 'push') { s.push++; s.int -= u(6, 12); s.str += u(18, 30); }
  else return s;
  s.r++; s.pat--; s.int = clamp(s.int, 0, 100); s.str = clamp(s.str, 0, 100);
  if (s.str >= 100) { s.done = 1; s.ok = 0; s.why = 'Zu viel Druck – die Gegenseite bricht ab.'; }
  else if (s.pat <= 0) { s.done = 1; s.ok = s.int >= 40 ? 1 : 0; if (!s.ok) s.why = 'Die Geduld ist aufgebraucht.'; }
  return s;
}
export function negPlay(kind, ctx, seed, moves) { const rnd = rng(seed); let st = negInit(kind, ctx); for (const m of (moves || []).slice(0, 4)) st = negStep(kind, st, m, ctx, rnd); return st; }
// Konditionen aus dem Verhandlungsstand
export function negTermsOf(kind, st, d) {
  const i = st.int / 100;
  if (kind === 'vc') { const pre = r2(d.loPre + (d.hiPre - d.loPre) * i * (1 + 0.06 * st.push)), dil = Math.round((d.dLo - (d.dLo - d.dHi) * i) * 1000) / 1000; return { pre, dil, raise: r2(pre * dil / (1 - dil)), tgt: r2(d.tgt * (0.75 + 0.1 * st.push + 0.12 * st.ms)) }; }
  if (kind === 'deal') return { n: Math.max(1, Math.round(d.n * (0.6 + 0.8 * i))), disc: clamp(0.3 - 0.15 * i - 0.04 * st.push, 0.05, 0.35), lock: st.ms };
  return { pay: clamp(1.15 - 0.3 * i - 0.08 * st.push, 0.6, 1.3), mix: st.mix };
}
export const negSeed = (v, salt) => (Number(salt) * 2654435761 + (v.t0 || 0) % 1e9 + (v.qi || 0) * 97) >>> 0;

/* ==================== Startup 4.0: Releases, Cross-Play mit dem Depot, Rivalen-Archetypen, Ereignis-Deck, Büro ==================== */
export const officeOf = v => OFFICE[v.off || 0];
// Entwicklungstempo: Büro, Beteiligungen an Zulieferern, abgewanderte Schlüsselleute
export const nodeSpeed = v => officeOf(v).speed * treeFx(v).speed * (v.sb && v.sb.rd ? 1.2 : 1) * ((v.slow || 0) > (v.age || 0) ? 0.7 : 1);
const age = v => v.age || 0;
// Operative Boni aus Depot-Beteiligungen (≥ 3 % an Zulieferern bzw. ≥ 5 % an Rivalen) – täglich neu bestimmt
function stakes(A, v) {
  const sup = SUPPLY[v.model] || [], sb = { cap: 0, rd: 0, calm: [], ids: [] };
  for (const id in A.pos) { const x = I(id); if (!x || x.cls !== 'stock' || x.delisted) continue; const sh = A.pos[id].qty / x.shares;
    if (v.rivals.includes(id) && sh >= 0.05) { sb.calm.push(id); sb.ids.push(id); } else if (sup.includes(x.sector) && sh >= STAKE_MIN) { sb.cap = 1; sb.rd = 1; sb.ids.push(id); } }
  v.sb = sb.ids.length ? sb : null;
}
// Compliance: Exposure-Schnappschuss bei Ankündigung, Prüfung bei Umsetzung
function watch(A, v, r) { if (r && I(r)) v.watch = { r, e: Math.round(exposure(A, r, derivValue)), d: age(v) }; }
function compliance(A, v, against) {
  const w = v.watch; v.watch = null; if (!w || !I(w.r)) return;
  const hit = complianceHit(exposure(A, w.r, derivValue) - w.e, totals(A).total, against); if (hit < 1) return;
  v.cpl = Math.min(100, (v.cpl || 0) + hit);
  if (v.cpl >= 100) { const fine = r2(Math.max(1000, Math.max(0, A.cash) * COMPLIANCE.fine)); A.cash -= fine; coreFlow(A, -fine); ENV.collect && ENV.collect(fine); A.halt = M.t + COMPLIANCE.halt * DAY; v.cpl = 40;
    book(A, 'fee', -fine, 'Bußgeld der Finanzaufsicht'); addNews(`Finanzaufsicht verhängt Bußgeld gegen Gründer von ${v.name}`, -1, [w.r], { cat: 'politics', sub: 'Verdacht auf Insiderhandel rund um eigene Unternehmensankündigungen. Handelsstopp für drei Tage.' });
    note(A, `Insider-Verdacht: Bußgeld ${fmtE(fine, 0)} und ${COMPLIANCE.halt} Tage Handelsstopp für dein Depot.`, 'dn'); }
}
// Tägliche Spiel-Ereignisse (im open-Hook): Release-Fenster, Compliance-Abbau, Beteiligungen, Kopien, Leaks, Ereignis-Deck
function play(A, v) {
  daily5(A, v); // Gründer-Alltag, Wochen-Agenda, Short-Seller (auch nach dem Börsengang)
  v.rel = v.rel || { n: 0, next: age(v) + 8 }; v.cpl = Math.max(0, (v.cpl || 0) - COMPLIANCE.decay);
  stakes(A, v);
  const open = v.inbox.find(i => i.k === 'release');
  if (open && age(v) - open.data.d0 >= RELEASE.window) launch(A, v, open, { q: 2, s: 2, h: 2 }, [], true); // nicht entschieden → Standard-Launch
  else if (!open && age(v) >= v.rel.next) openRelease(A, v, v.ship === 'hold' ? [] : (v.bl || []).slice()); // automatisch: alle fertigen Features mitnehmen
  // Launch-Backlog zurückhalten: Leak-Risiko je Feature und Tag, Board drängt nach 45 Tagen
  if (v.ship === 'hold' && (v.bl || []).length) {
    for (const b of v.bl) if (Math.random() < SHIP.leak) { b.d0 = age(v); b.hx = 0; b.ri = 0; b.ha = []; v.pmf = clamp(v.pmf - 0.03, 0, 1); const N = nodeDef(v, b.ln, b.k); note(A, `Leak: Details zu ${N ? N.name : 'einem Feature'} sind durchgesickert – ein Fast-Follower zieht nach, der Hype ist verpufft (PMF −3).`, 'dn'); }
    if (v.bl.some(b => age(v) - b.d0 > SHIP.board) && age(v) % 7 === 0) { v.board = clamp(v.board - 1, 0, 100); chron(v, 'Das Board drängt: Fertige Features liegen seit Wochen im Backlog.', 'dn'); }
  }
  // Fast-Follower kopieren neue Produkte nach 3–4 Wochen – außer ein Burggraben schützt
  for (const c of [...(v.cp || [])]) if (age(v) >= c.at) {
    v.cp.splice(v.cp.indexOf(c), 1); const x = I(c.r); if (!x) continue; const node = (v.nodes || {})[c.n] || Object.entries(v.nodes || {}).filter(([id]) => id.endsWith(':' + c.n)).map(e => e[1])[0], moat = (v.pat || []).length > 0 || (node && node.m === 'clean' && v.quality > 0.95);
    if (moat) { chron(v, `${x.name} scheitert beim Kopieren – euer Burggraben hält.`, 'up'); continue; }
    v.pmf = clamp(v.pmf - 0.06, 0, 1); addNews(`${x.name} bringt Kopie des neuen ${v.name}-Produkts`, 0, [x.id], { cat: 'company', sub: 'Fast-Follower bauen erfolgreiche Funktionen in Wochen nach.' }); note(A, `${x.name} hat euer Produkt kopiert – PMF −6. Patente oder saubere Architektur mit hoher Qualität schützen.`, 'dn');
  }
  if (v.crisis && v.crisis.at !== null && age(v) >= v.crisis.at) { v.crisis.at = null; crisisInbox(A, v, v.crisis.k, v.crisis.st); }
  // Vertuschte Sicherheitslücke: der Whistleblower meldet sich
  if (v.bomb && age(v) >= v.bomb.at) { const leak = Math.random() < 0.7; v.bomb = null;
    if (leak) { v.down = (v.down || 1) * 0.7; v.board = clamp(v.board - 20, 0, 100); v.fx.push({ k: 'churn', m: 1.4, until: v.qi + 1 }); addNews(`Whistleblower: ${v.name} hat Sicherheitslücke vertuscht`, -1, [], { cat: 'company', sub: 'Interne Dokumente belegen, dass die Lücke bekannt war. Investoren und Kunden sind alarmiert.' }); note(A, 'Der Whistleblower-Leak ist da: Bewertung −30 %, Board −20, Kunden kündigen.', 'dn'); }
    else chron(v, 'Die vertuschte Sicherheitslücke ist nie öffentlich geworden – Glück gehabt.', ''); }
  // Ereignis-Deck: im Schnitt 1–2 Management-Entscheidungen pro Woche
  if (v.inbox.filter(i => i.opts).length < 4 && Math.random() < 0.22) deck(A, v);
}
function deck(A, v) {
  if (!v.crisis && !v.inbox.some(i => i.k === 'crisis') && Math.random() < 0.3) { const cand = crisisCandidates(v); if (cand.length) { const k = pick(cand); v.crisis = { k, st: 0, at: null }; crisisInbox(A, v, k, 0); return; } }
  const has = k => v.inbox.some(i => i.k === k), cash = Math.max(0, v.cash), c = [];
  if (!has('bomb') && !v.bomb && v.customers > 1) c.push(() => addInbox(v, { k: 'bomb', title: 'Sicherheitslücke entdeckt', text: 'Ein Entwickler findet eine Lücke, über die Kundendaten abfließen könnten. Sofort beheben kostet Geld und bremst die Entwicklung – vertuschen hält das Wachstum hoch.', opts: [{ k: 'fix', label: `Sofort beheben (~${fmtE(Math.max(300, cash * 0.08), 0)})` }, { k: 'cover', label: 'Stillschweigend weitermachen' }], def: 0, data: { c: r2(Math.max(300, cash * 0.08)) } }));
  if (!has('talent') && Object.keys(v.execs || {}).length + (v.stage >= 1 ? 1 : 0) > 0) c.push(() => addInbox(v, { k: 'talent', title: 'Lead-Entwicklerin will mehr Anteile', text: `Sie hat ein Angebot von ${I(v.rivals[0]) ? I(v.rivals[0]).name : 'einem Rivalen'}. Ohne zusätzliche Mitarbeiteranteile geht sie – und die Entwicklung wird drei Wochen langsamer.`, opts: [{ k: 'esop', label: '0,6 % ESOP geben' }, { k: 'let', label: 'Gehen lassen' }], def: 1, data: {} }));
  if (!has('partner') && v.customers > 5) c.push(() => addInbox(v, { k: 'partner', title: 'Vertriebspartner bietet Kooperation', text: 'Ein großer Partner würde dein Produkt mitverkaufen – gegen 10 Punkte Bruttomarge für zwei Quartale.', opts: [{ k: 'yes', label: 'Annehmen (+25 % Abschlüsse, −10 Pkt. Marge)' }, { k: 'no', label: 'Ablehnen' }], def: 1, data: {} }));
  if (c.length) c[Math.floor(Math.random() * c.length)]();
}
// Launch abschließen: Fokus-Verteilung + Reaktionen → Kunden, Qualität, PMF, Rivale verliert Anteile; Compliance-Prüfung
export function vLaunch(A, b) {
  const v = live(A); if (!v) return 'Kein laufendes Startup.'; const it = v.inbox.find(i => i.id === Number(b.id) && i.k === 'release'); if (!it) return 'Kein offenes Release-Fenster.';
  const a = { q: Math.max(0, Math.round(Number(b.a && b.a.q) || 0)), s: Math.max(0, Math.round(Number(b.a && b.a.s) || 0)), h: Math.max(0, Math.round(Number(b.a && b.a.h) || 0)) };
  if (a.q + a.s + a.h > RELEASE.points) return `Höchstens ${RELEASE.points} Punkte verteilen.`;
  return launch(A, v, it, a, Array.isArray(b.r) ? b.r.map(String) : [], false);
}
// Release-Fenster öffnen; feat = mitgenommene Features aus dem Backlog (leer = Wartungs-Release)
function openRelease(A, v, feat) {
  const r = v.rivals.slice().sort((a, b) => (v.w[b] || 0) - (v.w[a] || 0))[v.rel.n % Math.max(1, v.rivals.length)], x = I(r), n = feat.length, N = n ? nodeDef(v, feat[0].ln, feat[0].k) : null;
  const title = n > 1 ? `Major-Update (${n} Features)` : n ? `Feature-Launch: ${N ? N.name : 'neues Feature'}` : 'Wartungs-Release';
  addInbox(v, { k: 'release', title: `${title} gegen ${x ? x.name : 'den Markt'}`, text: `Release-Fenster offen: Verteile ${RELEASE.points} Fokus-Punkte auf Qualität, Skalierung und Hype, dann reagierst du live auf den Launch-Tag. Ohne Entscheidung startet der Launch in ${RELEASE.window} Tagen mit Standard-Einstellung.`, opts: [{ k: 'go', label: 'Standard-Launch jetzt' }], def: 0, data: { r, major: n ? 1 : 0, d0: age(v), feat: feat.map(b => ({ ln: b.ln, k: b.k })) } });
  if (x) addNews(`${v.name} kündigt ${n > 1 ? 'ein großes Update' : n ? 'neues Feature' : 'ein Update'} an – ${x.name} unter Druck`, 0, [x.id], { cat: 'company', sub: `Der Launch soll Kunden von ${x.name} abwerben. Analysten erwarten Druck auf dessen Marktanteil.` });
  watch(A, v, r); v.rel.major = null;
}
// Launch-Strategie: mode 'auto' (fertige Features beim nächsten Release-Fenster) bzw. 'hold' (sammeln); keys = jetzt launchen (sofort oder gebündelt)
export function vShip(A, b) {
  const v = live(A); if (!v) return 'Kein aktives Unternehmen.'; migrate(v);
  if (b.mode) { v.ship = b.mode === 'hold' ? 'hold' : 'auto'; chron(v, v.ship === 'hold' ? 'Launch-Strategie: Features sammeln und gebündelt launchen.' : 'Launch-Strategie: jedes Feature im nächsten Release-Fenster launchen.', ''); ENV.dirty(A); if (!b.keys) return null; }
  const keys = (Array.isArray(b.keys) ? b.keys : []).map(String), pick = (v.bl || []).filter(x => keys.includes(`${x.ln}:${x.k}`)); if (!pick.length) return 'Bitte mindestens ein fertiges Feature aus dem Backlog wählen.';
  const open = v.inbox.find(i => i.k === 'release');
  if (open) { const f = open.data.feat = open.data.feat || []; for (const x of pick) if (!f.some(y => y.ln === x.ln && y.k === x.k)) f.push({ ln: x.ln, k: x.k }); open.data.major = 1; open.title = `${f.length > 1 ? `Major-Update (${f.length} Features)` : 'Feature-Launch'} – Release-Fenster offen`; }
  else openRelease(A, v, pick);
  chron(v, `${pick.length > 1 ? `${pick.length} Features als großes Update` : 'Feature'} für den Launch eingeplant.`, 'up'); ENV.dirty(A); return null;
}
function launch(A, v, it, a, reacts, auto) {
  const res = launchResolve(v.model, a, reacts, releaseSeed(v, it.id), !!it.data.major, srvBonus(v)), x = I(it.data.r), cost = r2(res.cost * Math.max(0, v.cash));
  const ix = v.inbox.indexOf(it); if (ix >= 0) v.inbox.splice(ix, 1); v.cash -= cost; v.cur.mkt += cost;
  // Features aus dem Backlog: Bündel-Gewicht × Hype; wer zu lange wartet, riskiert, dass ein Rivale zuerst kommt
  const feat = (it.data.feat || []).filter(f => (v.bl || []).some(b => b.ln === f.ln && b.k === f.k)), items = (v.bl || []).filter(b => feat.some(f => f.ln === b.ln && b.k === f.k)), sq = shipQuote(v, items);
  let boost = 1, first = false; if (items.length) { boost = sq.w * (1 + sq.hype); first = Math.random() < sq.first; if (first) boost *= 0.75;
    for (const b of items) shipNode(v, b); treeTouch(v); v.bl = (v.bl || []).filter(b => !items.includes(b));
    for (const id of v.rivals) { const x2 = I(id); if (x2 && archetype(rivalProfile(x2).k) === 'follower') { (v.cp = v.cp || []).push({ r: id, at: (v.age || 0) + 21 + Math.floor(Math.random() * 8) - ((v.reg2 || []).includes('asia') ? 7 : 0), n: `${items[0].ln}:${items[0].k}` }); if (v.cp.length > 3) v.cp.shift(); } } } // eine Kopie-Chance je Launch
  res.cust *= boost; res.hit *= Math.min(2, boost); res.pmf *= items.length ? 1 + 0.25 * (items.length - 1) : 1;
  const add = addCust(v, v.customers * res.cust);
  v.fx.push({ k: 'conv', m: 1 + 0.25 * Math.max(-0.6, res.score), until: v.qi + 1 }); v.quality = clamp(v.quality + res.quality, 0.3, 1.15); v.pmf = clamp(v.pmf + res.pmf, 0, 1);
  if (x && res.hit > 0) { const em = earnMult(x); res.hit *= em; hurt(v, x, res.hit); x.padj = (x.padj || 0) - res.hit; const j = -res.hit * 2; x.f *= Math.exp(j); x.price = x.f * Math.exp(x.tr); setWhy(x, `${pct(j, 1)} – Launch von ${v.name}`, j); recomputeDerived(); v.lost[x.id] = (v.lost[x.id] || 0) + res.hit * 0.5; }
  v.rel.n++; v.rel.next = age(v) + RELEASE.every[0] + Math.floor(Math.random() * (RELEASE.every[1] - RELEASE.every[0] + 1));
  const verdict = res.score >= 1 ? 'voller Erfolg' : res.score > 0.2 ? 'gelungen' : res.score > -0.3 ? 'durchwachsen' : 'Fehlstart';
  addNews(`Launch bei ${v.name}: ${verdict}`, res.score > 0 ? 1 : -1, x ? [x.id] : [], { cat: 'company', sub: res.imp.map(i => i.t).join(' · ') + (x && res.hit > 0 ? `. ${x.name} verliert Marktanteile.` : '') });
  if (items.length) chron(v, `${items.length > 1 ? `Großes Update mit ${items.length} Features` : 'Feature-Launch'}: Wirkung ×${fmt(boost, 2)}${sq.hype > 0.005 ? ` (Hype +${fmt(sq.hype * 100, 0)} %)` : ''}${first ? ' – ein Rivale war mit einem ähnlichen Feature schneller (−25 %)' : ''}. Die Features wirken ab jetzt.`, first ? 'dn' : 'up');
  note(A, `${auto ? 'Standard-Launch' : 'Launch'} ${verdict}: ${res.imp.filter(i => i.ok).length}/3 Signale positiv${res.R.length ? `, Reaktionen: ${res.R.map(k => REACTIONS[k].name).join(', ')}` : ''} – +${fmt(add, add < 10 ? 1 : 0)} Kunden, Abschlüsse ${res.score >= 0 ? '+' : ''}${fmt(25 * Math.max(-0.6, res.score), 0)} % bis zum Board.`, res.score > 0 ? 'up' : 'dn');
  if (it.data.tip) tipSettleAll(A, it.data.tip, `Launch ${verdict}`);
  compliance(A, v, true); v.plan = planOf(v); ENV.dirty(A); return null;
}
/* ---------- Launch-Tipp: Gründer kündigt einen Launch anderen Startup-Spielern an, sie shorten den Ziel-Rivalen, der Gründer bekommt einen Anteil am Gewinn ---------- */
// Der Short ist ein einfacher Differenzkontrakt: Gewinn = Einsatz × (1 − Kurs beim Schließen / Einstiegskurs), Verlust höchstens der Einsatz.
// Abrechnung automatisch beim Launch (nach dem Kursrutsch), vorher jederzeit per Hand; ohne Launch nach spätestens TIP.max Tagen.
export const TIP = { sh: [0.1, 0.2, 0.3], min: 100000, frac: 0.1, cap: 50000000, cpl: 12, max: 10, keep: 14 };
const tipKey = (A, it) => `${A.uid}-${it.id}`;
const accOf = uid => { for (const B of ENV.accounts()) if (B.uid === uid) return B; return null; };
const tipPeers = A => ENV.accounts().filter(B => B.uid !== A.uid && B.venture && live(B));
export function vTipShare(A, b) {
  const v = live(A); if (!v) return 'Kein laufendes Startup.'; const it = v.inbox.find(i => i.k === 'release'); if (!it) return 'Kein offenes Release-Fenster.';
  if (it.data.tip) return 'Dieser Launch ist schon angekündigt.'; const x = I(it.data.r); if (!x) return 'Dieser Launch hat keinen börsennotierten Ziel-Rivalen.';
  const sh = TIP.sh.includes(Number(b.sh)) ? Number(b.sh) : 0.2, peers = tipPeers(A); if (!peers.length) return 'Gerade gibt es keine anderen Startup-Spieler.';
  const n = tipKey(A, it), left = Math.max(0, RELEASE.window - (age(v) - it.data.d0));
  it.data.tip = { n, sh, to: peers.length, j: 0, sum: 0, fee: 0 };
  for (const B of peers) { (B.tips = B.tips || []).unshift({ n, f: A.uid, fn: A.name, vn: v.name, r: x.id, sh, t: M.t, st: 'open' }); if (B.tips.length > 12) B.tips.length = 12;
    ENV.note(B, `Launch-Tipp von ${A.name}: ${v.name} launcht in spätestens ${left} Tag${left === 1 ? '' : 'en'} gegen ${x.name}. Short mitgehen? ${A.name} bekommt ${fmt(sh * 100, 0)} % vom Gewinn.`, ''); ENV.dirty(B); }
  v.cpl = Math.min(99, (v.cpl || 0) + TIP.cpl);
  chron(v, `Launch gegen ${x.name} an ${peers.length} Startup-Spieler angekündigt (Gewinnbeteiligung ${fmt(sh * 100, 0)} %). Die Finanzaufsicht wird aufmerksamer.`, ''); ENV.dirty(A); return null;
}
const tipCap = A => Math.min(TIP.cap, Math.max(0, TIP.frac * totals(A).total) - (A.tips || []).reduce((s, t) => s + (t.st === 'in' ? t.amt : 0), 0));
export const tipRoom = A => Math.max(0, Math.floor(Math.min(tipCap(A), Math.max(0, A.cash))));
export function vTipJoin(A, b) {
  const t = (A.tips || []).find(z => z.n === String(b.n)); if (!t) return 'Diesen Launch-Tipp gibt es nicht.'; if (t.st !== 'open') return 'Dieser Tipp ist schon abgeschlossen.';
  const x = I(t.r); if (!x || x.delisted) return 'Der Rivale ist nicht mehr handelbar.'; if (A.halt > M.t) return 'Handelsstopp: dein Depot ist gesperrt.';
  const amt = Math.floor(Number(b.amt) || 0); if (amt < TIP.min) return `Mindestens ${fmtE(TIP.min, 0)} einsetzen.`;
  if (amt > tipRoom(A)) return `Höchstens ${fmtE(tipRoom(A), 0)} – Launch-Shorts sind auf ${fmt(TIP.frac * 100, 0)} % deines Vermögens (max. ${fmtE(TIP.cap, 0)}) und dein Bargeld begrenzt.`;
  const F = accOf(t.f), fv = F && live(F), it = fv && fv.inbox.find(i => i.k === 'release' && i.data.tip && i.data.tip.n === t.n); if (!it) return 'Der Launch ist schon gelaufen.';
  Object.assign(t, { st: 'in', amt, p0: x.price, tj: M.t }); it.data.tip.j++; it.data.tip.sum += amt;
  ENV.note(F, `${A.name} geht deinen Launch-Tipp mit ${fmtE(amt, 0)} Short auf ${x.name} mit.`, 'up'); ENV.dirty(F); ENV.dirty(A); return null;
}
export const tipPnl = t => { const x = I(t.r); return t.st === 'in' && x ? Math.max(-t.amt, t.amt * (1 - x.price / t.p0)) : t.pnl || 0; };
function tipClose(B, t, why, F) {
  const x = I(t.r); if (t.st !== 'in') { if (t.st === 'open') t.st = 'gone'; return 0; }
  const pnl = r2(tipPnl(t)), fee = pnl > 0 ? r2(pnl * t.sh) : 0, net = r2(pnl - fee);
  B.cash += net; book(B, 'pnl', net, `Launch-Short ${x ? x.name : t.r} (${why})${fee ? `, ${fmt(t.sh * 100, 0)} % an ${t.fn}` : ''}`);
  if (fee && F) { F.cash += fee; book(F, 'pnl', fee, `Gewinnbeteiligung Launch-Tipp: ${B.name}`); ENV.dirty(F); }
  Object.assign(t, { st: 'done', pnl, fee, p1: x ? x.price : t.p0, t1: M.t });
  ENV.note(B, `Launch-Short auf ${x ? x.name : t.r} abgerechnet (${why}): ${pnl >= 0 ? '+' : ''}${fmtE(pnl, 0)}${fee ? `, davon ${fmtE(fee, 0)} an ${t.fn}` : ''}.`, pnl >= 0 ? 'up' : 'dn'); ENV.dirty(B); return fee;
}
function tipSettleAll(F, tp, why) {
  let fee = 0, n = 0; for (const B of ENV.accounts()) { const t = (B.tips || []).find(z => z.n === tp.n); if (!t) continue; if (t.st === 'in') n++; fee += tipClose(B, t, why, F); }
  tp.fee = r2(fee); if (n) note(F, `Launch-Tipp abgerechnet: ${n} Mitspieler, deine Gewinnbeteiligung ${fmtE(fee, 0)}.`, fee > 0 ? 'up' : '');
}
// Vor dem Launch per Hand schließen (Gewinnbeteiligung gilt trotzdem)
export function vTipClose(A, b) {
  const t = (A.tips || []).find(z => z.n === String(b.n)); if (!t || t.st !== 'in') return 'Kein offener Launch-Short.'; if (A.halt > M.t) return 'Handelsstopp: dein Depot ist gesperrt.';
  tipClose(A, t, 'vorzeitig geschlossen', accOf(t.f)); return null;
}
// Täglich: Tipps ohne Launch (Startup gescheitert o. Ä.) nach TIP.max Tagen abrechnen, alte Einträge aufräumen
hook('open', () => {
  for (const B of ENV.accounts()) { if (!B.tips || !B.tips.length) continue; const n0 = B.tips.length;
    for (const t of B.tips) if ((t.st === 'in' || t.st === 'open') && M.t - t.t > TIP.max * DAY) tipClose(B, t, 'ohne Launch abgelaufen', accOf(t.f));
    B.tips = B.tips.filter(t => (t.st === 'in' || t.st === 'open') || M.t - (t.t1 || t.t) < TIP.keep * DAY); if (B.tips.length !== n0) ENV.dirty(B); }
});
// Büro-Stufe ausbauen
export function vOffice(A) {
  const v = own(A); if (!v) return 'Kein laufendes Startup.'; const n = (v.off || 0) + 1, O = OFFICE[n]; if (!O) return 'Größer geht es nicht.';
  if (v.stage < O.stage) return `${O.name} lohnt sich erst ab der Phase „${VENTURE_STAGES[O.stage].name}“.`;
  if (n === 3) { const e = voteErr(v, 'campus'); if (e) return e; }
  if (v.cash < O.cost) return `${O.name} kostet ${fmtE(O.cost, 0)} – in der Firmenkasse sind ${fmtE(v.cash, 0)}.`;
  v.cash -= O.cost; v.cur.capex += O.cost; v.off = n; v.plan = planOf(v);
  note(A, `Umzug ins ${O.name}: Entwicklung ${fmt((O.speed - 1) * 100, 0)} % schneller, Abschlüsse +${fmt((O.conv - 1) * 100, 0)} %, Fixkosten +${fmtE(O.opex, 0)} je Quartal.`, 'up'); ENV.dirty(A); return null;
}

/* ==================== Startup 5.0: Gründer-Alltag, Wochen-Agenda, Earnings-Duell, CEO-Alltag ==================== */
// Earnings-Duell: Angriffe in den 7 Tagen vor den Quartalszahlen eines Rivalen wirken ×1,3 – und der Schaden wird mitgeschrieben
export const earnMult = x => x && x.fin && x.fin.next && x.fin.next - M.t <= 7 * DAY && x.fin.next > M.t ? 1.3 : 1;
function hurt(v, x, amt) { if (!x || !(amt > 0)) return; (v.dmg = v.dmg || {})[x.id] = Math.round(((v.dmg[x.id] || 0) + amt) * 10000) / 10000; }
ENV.ventRival = (x, verdict, j) => {
  for (const A of ENV.accounts()) { const v = A.venture; if (!v || !v.dmg || !v.dmg[x.id]) continue;
    chron(v, `${x.name} legt Zahlen vor: ${verdict === 'miss' ? 'Erwartungen verfehlt' : verdict === 'beat' ? 'trotzdem übertroffen' : 'im Rahmen'} – Kurs ${pct(j, 1)}. Eure Angriffe kosteten rund ${fmt(v.dmg[x.id] * 100, 1)} % Gewinn.`, verdict === 'miss' ? 'up' : '');
    delete v.dmg[x.id]; ENV.dirty(A); }
};
// Dauerhafte Kleinst-Boni aus dem Gründer-Alltag (gedeckelt)
export const tbOf = (v, k) => (v.tb && v.tb[k]) || 0;
function daily5(A, v) {
  ops5(A, v); rumors5(A, v);
  if (v.ceoOff && v.ceoOff <= age(v)) { v.ceoOff = 0; v.auth = Math.max(v.auth ?? 0, 30); v.missM = 0; note(A, 'Du bist zurück als CEO. Das Board gibt dir eine zweite Chance.', 'up'); }
  const a = age(v), d = v.td;
  if (d && d.d !== a && d.n > 0) chron(v, `${d.n} Aufgaben erledigt${d.x ? ` (+${d.x} Extra-Schichten)` : ''}${d.pmf ? ` · PMF +${fmt(d.pmf * 100, 1)}` : ''}${d.c ? ` · +${fmt(d.c, d.c < 10 ? 1 : 0)} Kunden` : ''}${d.f ? ` · +${d.f} Fokus` : ''}.`, 'up');
  if (!d || d.d !== a) v.td = { d: a, n: 0, x: 0, f: 0, pmf: 0, q: 0, c: 0, px: 0, tb: 0 };
  // Aufgaben-Queue nachfüllen (ältere als 2 Tage verfallen)
  const T = TASKS[taskPhase(v)]; v.todo = (v.todo || []).filter(t => a - t.d < TODO.keep && T.some(z => z.k === t.k));
  while (v.todo.length < TODO.slots) { const cnt = k => v.todo.filter(t => t.k === k).length, m = Math.min(...T.map(z => cnt(z.k))), opts = T.filter(z => cnt(z.k) === m); if (!opts.length) break; v.todo.push({ i: v.seq++, k: pick(opts).k, d: a }); }
  v.share = Math.round(vShare(v) * 1e5) / 1e5;
  { const bm = benchmark(v.bm); if (bm && totals(A).total >= 2 * bm) ENV.event(A, 'beatmkt'); } // Erfolg: doppelt so gut wie der Index
  // Wochen-Agenda: Auswertung der alten Woche, neue Karten
  const wk = weekStart(M.t), o = v.okr, due = o && o.p !== null && o.p !== undefined && a >= o.u;
  if (due || (v.wk !== wk && !(o && o.p !== null && o.p !== undefined))) { // gewähltes Ziel läuft 7 Tage ab der Wahl; ohne Wahl neue Karten zum Wochenstart
    if (due) { const c = o.c[o.p], ok = okrProgress(v, c, o.b) >= 1;
      if (ok) { addFocus(v, 2); v.auth = clamp((v.auth ?? 50) + 3, 0, 100); if (c.k === 'cust' || c.k === 'share') v.fx.push({ k: 'conv', m: 1.08, until: v.qi + 1 }); else if (c.k === 'pmf' || c.k === 'quality') v.pmf = clamp(v.pmf + 0.01, 0, 1); else if (c.k === 'burn') v.cash += r2(Math.max(200, c.t * 0.1)); }
      else v.auth = clamp((v.auth ?? 50) - 3, 0, 100);
      chron(v, `Wochenziel „${okrText(c)}“ ${ok ? 'erreicht – +2 Fokus, Autorität +3' : 'verfehlt – Autorität −3'}.`, ok ? 'up' : 'dn'); }
    v.lastBurn = v.wkCash !== undefined ? Math.max(0, v.wkCash - v.cash) : 0; v.wkCash = Math.round(v.cash); v.wk = wk;
    v.okr = { w: wk, c: okrDeck(v, Math.random), p: null, b: null };
  }
  // Nach dem Börsengang: Short-Seller-Angriff bei hoher Bewertung und schwacher Qualität
  if (v.status === 'public_listed') { const x = I(v.listedId); if (x && !v.inbox.some(i => i.k === 'short') && (x.price * x.shares) / Math.max(1, v.arr) > 18 && v.quality < 0.9 && Math.random() < 0.04) {
    const j = -0.06; x.f *= Math.exp(j); x.price = x.f * Math.exp(x.tr); setWhy(x, `${pct(j, 1)} – Short-Seller-Report`, j); recomputeDerived();
    addNews(`Short-Seller attackiert ${v.name}: „Wachstum auf Sand gebaut“`, -1, [x.id], { cat: 'company', eff: j, sub: 'Ein Leerverkäufer veröffentlicht einen kritischen Bericht über Qualität und Bewertung.' });
    addInbox(v, { k: 'short', title: 'Short-Seller-Report gegen eure Aktie', text: 'Ein Leerverkäufer zweifelt öffentlich an Qualität und Bewertung. Die Aktie gibt nach. Reagiere, bevor sich die Story festsetzt.', opts: [{ k: 'facts', label: 'Mit Fakten kontern (Transparenz-Offensive)' }, { k: 'buy', label: 'Aktienrückkauf ankündigen' }, { k: 'sit', label: 'Aussitzen' }], def: 2, data: { id: x.id } }); } }
}
// Gründer-Alltag: eine Aufgabe erledigen (oder Extra-Schicht ohne Aufgabe)
export function vTask(A, b) {
  const v = live(A); if (!v) return 'Kein aktives Unternehmen.'; if (!v.td || v.td.d !== age(v)) daily5(A, v);
  let k, extra = 0;
  if (b.extra) { k = String(b.k || (TASKS[taskPhase(v)][0].k)); const D = taskDef(v, k); if (!D) return 'Unbekannte Aufgabe.'; if (D.fx.moral) return 'Teamevents lassen sich nicht als Extra-Schicht erzwingen.'; extra = ++v.td.x; v.moral = clamp((v.moral ?? 0.9) - TODO.extraMoral, 0.1, 1); }
  else { const t = (v.todo || []).find(z => z.i === Number(b.i)); if (!t) return 'Diese Aufgabe ist schon erledigt oder verfallen.'; k = t.k; v.todo.splice(v.todo.indexOf(t), 1); }
  const e = capEffect(taskEffect(v, k, extra), v.td, v.customers), d = v.td;
  if (e.pmf) { v.pmf = clamp(v.pmf + e.pmf, 0, 1); d.pmf += e.pmf; }
  if (e.quality) { v.quality = clamp(v.quality + e.quality, 0.3, 1.15); d.q += e.quality; }
  if (e.cust) d.c += addCust(v, e.cust);
  if (e.auth) v.auth = clamp((v.auth ?? 50) + e.auth, 0, 100); if (e.moral) { v.moral = clamp((v.moral ?? 0.9) + e.moral, 0.1, 1); d.mo = (d.mo || 0) + e.moral; }
  if (e.lead) v.leadB = clamp((v.leadB || 0) + e.lead, 0, 0.3); if (e.regPush) { const rc = (v.clk || []).find(z => z.k === 'reg'); if (rc) rc.s = Math.min(rc.S - 1, rc.s + e.regPush); }
  if (e.px && v.status === 'public_listed') { const x = I(v.listedId); if (x) { x.f *= Math.exp(e.px); x.price = x.f * Math.exp(x.tr); d.px += e.px; } }
  if (e.tb) { v.tb = v.tb || {}; for (const key in e.tb) { const cap = TB_CAP[key], nv = (v.tb[key] || 0) + e.tb[key]; v.tb[key] = Math.round((cap < 0 ? Math.max(cap, nv) : Math.min(cap, nv)) * 1e4) / 1e4; d.tb += Math.abs(e.tb[key]); } }
  d.n++; v.tdone = (v.tdone || 0) + 1;
  if (!extra && d.n % TODO.perFocus === 0 && d.f < TODO.maxFocus) { d.f++; addFocus(v, 1); }
  ENV.dirty(A); return null;
}
// Wochen-Agenda: eine der drei Karten verbindlich wählen (1 Fokus)
export function vOkr(A, b) {
  const v = live(A); if (!v || !v.okr) return 'Keine Wochen-Agenda verfügbar.'; const o = v.okr, i = Number(b.i);
  if (o.p !== null && o.p !== undefined) return 'Diese Woche ist schon ein Ziel gesetzt.'; if (!o.c[i]) return 'Unbekannte Karte.';
  if ((v.focus || 0) < 1) return 'Ein Wochenziel kostet 1 Fokus.';
  v.focus -= 1; o.p = i; o.u = age(v) + 7; o.b = { c: Math.round(v.customers * 10) / 10, p: v.pmf, cash: Math.round(v.cash), s: vShare(v), n: v.tdone || 0 };
  chron(v, `Wochenziel gesetzt: ${okrText(o.c[i])}.`, ''); ENV.dirty(A); return null;
}

/* ---------- Etappe 2: Wachstums-Engine je Modell (Pipeline, Kanäle, Studienzentren) und Betrieb (Bauteile, Server) ---------- */
// Neue Kunden außerhalb des Autopiloten (Deals, Launches, Aufgaben): begrenzt durch Kapazität und – bei Hardware – durch Bauteile
export function addCust(v, n) { let add = Math.max(0, Math.min(n, capacity(v) - v.customers)); if (needsParts(v)) { add = Math.min(add, Math.max(0, v.ops.inv)); v.ops.inv -= add; } v.customers += add; return add; }
export const needsParts = v => !!(SUPPLY_CMD[v.model] && v.ops && v.ops.inv !== undefined);
export const srvBonus = v => vm(v).hyper && v.ops && v.ops.srv ? SRV[v.ops.srv].spike : 0;
export const cmdFactor = v => { const x = I(SUPPLY_CMD[v.model]); return x && v.ops && v.ops.p0 ? clamp(x.price / v.ops.p0, 0.5, 2.5) : 1; };
// Preis je Bauteil-Einheit (eine Einheit = ein Kunde): 10 % des Jahresumsatzes je Neukunde × Rohstoffpreis × Zoll
export function partCost(v) { const m = vm(v), tar = M.mac ? M.mac.tarImp || 0 : 0, pr = v.ops && v.ops.prem && v.ops.prem.until > age(v) ? v.ops.prem.m : 1; return r2(m.arpu * TICKET[Math.min(v.stage, 3)] * 0.1 * cmdFactor(v) * pr * (1 + tar / 100 * m.sens.tar * 0.5 * (v.tarShield ? 0.2 : 1))); }
function opsOpex(v) { let o = 0; if (needsParts(v)) o += Math.max(0, v.ops.inv) * partCost(v) * ORDER.hold * 13; if (v.sites > 1) o += (v.sites - 1) * SITES.opex * (1 + v.stage); return o; }
// Erstausstattung und Altstände
function migrate5(v) {
  if (PIPE_MODELS.includes(v.model) && !v.pipe) v.pipe = [];
  if (v.model === 'b2c' && !v.mix) { v.mix = Object.assign({}, MIX0); v.fat = {}; }
  if (v.model === 'biotech' && !v.sites) v.sites = 1;
  if (!v.ops) { v.ops = {}; if (vm(v).hyper) v.ops.srv = 'od'; if (SUPPLY_CMD[v.model]) { const x = I(SUPPLY_CMD[v.model]); Object.assign(v.ops, { inv: 12, ord: [], auto: 1, p0: x ? x.price : 1 }); } }
}
// Bedarf an Bauteilen je Woche (aus den letzten Tagen geschätzt)
const weekDemand = v => Math.max(2, (v.cur.days ? v.cur.newC / v.cur.days : 0.5) * 7);
function ops5(A, v) {
  migrate5(v); const a = age(v);
  // B2B-Pipeline: alle 4 Tage ein neuer Lead (max. 5), fällige Deals entscheiden
  if (v.pipe) {
    if (v.pipe.length < 5 && a % 4 === 0) { const u = unit(v); v.pipe.push(Object.assign({ i: v.seq++ }, newLead(v, Math.random, u.arpuNew * 1.4))); }
    for (const L of [...v.pipe]) if (a >= L.due) closeLead(A, v, L);
  }
  if (v.mix) v.fat = fatigueStep(v.mix, v.fat);
  // Bauteile: Lieferungen kommen an, Autobestellung bei knappem Lager
  if (needsParts(v)) {
    for (const o of v.ops.ord) o.at = Math.min(o.at, a + ORDER.lead[v.model]); // ältere Bestellungen (früher 7–9 Tage) auf die neue Lieferzeit kürzen
    for (const o of [...v.ops.ord]) if (a >= o.at) { v.ops.ord.splice(v.ops.ord.indexOf(o), 1); v.ops.inv += o.q; chron(v, `Lieferung eingetroffen: ${fmt(o.q, 0)} Einheiten Bauteile.`, ''); }
    const pipeQ = v.ops.ord.reduce((s, o) => s + o.q, 0);
    if (v.ops.auto && v.ops.inv + pipeQ < weekDemand(v) * 2) order(A, v, Math.ceil(weekDemand(v) * 3), true);
  }
}
function order(A, v, q, auto) {
  q = Math.max(1, Math.round(q)); const cost = r2(q * partCost(v) * (auto ? ORDER.auto : 1)); if (v.cash < cost && !auto) return `Die Bestellung kostet ${fmtE(cost, 0)} – in der Firmenkasse sind ${fmtE(v.cash, 0)}.`;
  v.cash -= cost; v.cur.capex += cost; (v.ops.ord = v.ops.ord || []).push({ q, at: age(v) + ORDER.lead[v.model] }); if (v.ops.ord.length > 3) v.ops.ord.shift();
  if (!auto) chron(v, `${fmt(q, 0)} Einheiten Bauteile bestellt (${fmtE(cost, 0)}), Lieferung in ${ORDER.lead[v.model]} Tagen.`, ''); return null;
}
function closeLead(A, v, L) {
  v.pipe.splice(v.pipe.indexOf(L), 1); const win = Math.random() < L.c;
  if (win) { const u = unit(v), base = v.arpuB || u.arpuNew / u.priceF, c0 = v.customers, n = addCust(v, L.q); v.arpuB = (c0 * base + n * base * 1.4 * (1 - (L.d || 0))) / Math.max(1e-9, c0 + n); v.arr = v.customers * v.arpuB * u.priceF;
    note(A, `Vertrag mit ${L.n} unterschrieben: +${fmtE(L.arr * (1 - (L.d || 0)), 0)} ARR (${fmt(n, n < 10 ? 1 : 0)} Kunden).`, 'up'); }
  else { const x = v.rivals.map(id => I(id)).find(y => y && archetype(rivalProfile(y).k) === 'disruptor') || I(v.rivals[0]); chron(v, `${L.n} hat sich gegen euch entschieden${x ? ` – ${x.name} hat unterboten` : ''}.`, 'dn'); }
}
export function vLead(A, b) {
  const v = live(A); if (!v || !v.pipe) return 'Keine Vertriebs-Pipeline in diesem Geschäftsmodell.'; const L = v.pipe.find(z => z.i === Number(b.i)); if (!L) return 'Dieser Lead ist nicht mehr offen.';
  const op = String(b.op), O = LEAD_OPS[op]; if (!O) return 'Unbekannter Zug.'; if ((v.focus || 0) < O.focus) return `Das kostet ${O.focus} Fokus.`;
  if (op === 'close') { v.focus -= O.focus; closeLead(A, v, L); ENV.dirty(A); return null; }
  if (op === 'pilot') { const c = r2(L.arr * O.cash); if (v.cash < c) return `Der Pilot kostet ${fmtE(c, 0)}.`; v.cash -= c; v.cur.mkt += c; }
  v.focus -= O.focus; Object.assign(L, leadOp(L, op, { pmf: v.pmf, cto: !!(v.execs && v.execs.cto), age: age(v) })); ENV.dirty(A); return null;
}
export function vMix(A, b) {
  const v = live(A); if (!v || !v.mix) return 'Kanal-Mix gibt es nur für Consumer-Plattformen.'; const m = {}; let s = 0;
  for (const k in CHANNELS) { const x = Math.max(0, Number(b[k]) || 0); m[k] = x; s += x; } if (!(s > 0)) return 'Mindestens ein Kanal braucht Budget.';
  for (const k in m) m[k] = Math.round(m[k] / s * 100) / 100; v.mix = m; chron(v, `Kanal-Mix: ${Object.keys(m).map(k => `${CHANNELS[k].name} ${Math.round(m[k] * 100)} %`).join(', ')}.`, ''); ENV.dirty(A); return null;
}
export function vSite(A, b) {
  const v = live(A); if (!v || v.model !== 'biotech') return 'Studienzentren gibt es nur in Biotech.'; const d = Number(b.d) > 0 ? 1 : -1, n = clamp((v.sites || 1) + d, 1, SITES.max); if (n === v.sites) return d > 0 ? 'Mehr Studienzentren sind nicht sinnvoll.' : 'Mindestens ein Studienzentrum.';
  if (d > 0) { const c = r2(SITES.cost * (1 + v.stage)); if (v.cash < c) return `Ein neues Zentrum kostet ${fmtE(c, 0)}.`; v.cash -= c; v.cur.rd += c; }
  v.sites = n; chron(v, `${n} Studienzentren – Rekrutierung ${d > 0 ? 'schneller' : 'langsamer'}, Fixkosten ${d > 0 ? 'höher' : 'niedriger'}.`, ''); v.plan = planOf(v); ENV.dirty(A); return null;
}
export function vOrder(A, b) {
  const v = live(A); if (!v || !needsParts(v)) return 'Bauteile bestellt nur Hardware und CleanTech.';
  if (b.auto !== undefined) { v.ops.auto = b.auto ? 1 : 0; ENV.dirty(A); return null; }
  const e = order(A, v, Number(b.q) || 0, false); if (!e) ENV.dirty(A); return e;
}
export function vSrv(A, b) {
  const v = live(A); if (!v || !vm(v).hyper) return 'Server-Verträge gibt es nur bei digitalen Modellen.'; const m = b.m === 'res' ? 'res' : 'od';
  if (v.ops.srv === m) return null; if ((v.ops.lock || 0) > age(v)) return `Der Reservierungs-Vertrag läuft noch ${v.ops.lock - age(v)} Tage.`;
  v.ops.srv = m; if (m === 'res') v.ops.lock = age(v) + 21; chron(v, m === 'res' ? 'Server reserviert (21 Tage Laufzeit): bessere Marge, aber weniger Puffer für Launch-Spikes.' : 'Zurück zu On-Demand-Servern: flexibel, etwas teurer.', ''); ENV.dirty(A); return null;
}

/* ---------- Etappe 3: Krisen-Ketten, Board-Abstimmungen, Secondary ---------- */
export function adminCrisis(A, k) { const v = A.venture; if (!v || !CRISES[k]) return 'Unbekannte Krise.'; if (v.crisis) return 'Es läuft schon eine Krise.'; v.crisis = { k, st: 0, at: null }; crisisInbox(A, v, k, 0); return null; }
function crisisInbox(A, v, k, st) { const C = CRISES[k], S0 = C.st[st]; addInbox(v, { k: 'crisis', title: S0.t, text: `${C.name}: ${S0.x}`, opts: S0.o.map(o => ({ k: o.k, label: o.l })), def: 0, data: { c: k, st } }); if (st > 0) note(A, `${C.name} eskaliert: ${S0.t}`, 'dn'); }
function applyCfx(A, v, fx) {
  if (!fx) return; const cash = Math.max(0, v.cash), U = v.qi + 1;
  if (fx.gamble) { if (Math.random() < fx.gamble[0]) applyCfx(A, v, fx.gamble[1]); else chron(v, 'Glück gehabt – das Risiko ist nicht eingetreten.', 'up'); }
  if (fx.cash) { const c = r2(cash * -fx.cash); v.cash -= c; v.cur.opex += c; }
  if (fx.fineArr) { const c = r2(Math.max(1000, v.arr * fx.fineArr)); v.cash -= c; v.cur.opex += c; }
  if (fx.churn) v.fx.push({ k: 'churn', m: fx.churn, until: U }); if (fx.conv) v.fx.push({ k: 'conv', m: fx.conv, until: U }); if (fx.arpu) v.fx.push({ k: 'arpu', m: fx.arpu, until: U });
  if (fx.quality) v.quality = clamp(v.quality + fx.quality, 0.3, 1.15); if (fx.down) v.down = (v.down || 1) * fx.down; if (fx.reg) v.reg = { until: v.qi + fx.reg };
  if (fx.cust) addCust(v, v.customers * fx.cust);
  if (fx.capUp) v.capB = (v.capB || 1) * (1 + fx.capUp);
  if (fx.partPrem && v.ops) v.ops.prem = { m: 1 + fx.partPrem, until: age(v) + 21 };
  if (fx.stock && needsParts(v)) { const q = Math.ceil(weekDemand(v) * fx.stock), c = r2(q * partCost(v) * 1.2); v.cash -= c; v.cur.capex += c; v.ops.inv += q; }
  if (fx.delay && v.ops && v.ops.ord) for (const o of v.ops.ord) o.at += fx.delay;
  if (fx.prog && v.trial) v.trial.prog = clamp(v.trial.prog + fx.prog, 0, 1.2); if (fx.progSet !== undefined && v.trial) v.trial.prog = Math.min(v.trial.prog, fx.progSet);
}
export const ceoLocked = v => (v.ceoOff || 0) > age(v) ? `Du bist noch ${v.ceoOff - age(v)} Tage als CEO abberufen – der Interims-CEO entscheidet.` : null;
function voteErr(v, move) { const r = boardVote(v, move, age(v)); return r.ok ? null : `Das Board stimmt gegen „${MOVES[move].name}“ (${fmt(r.yes * 100, 0)} : ${fmt(r.no * 100, 0)} Stimmen). Ein Board-Memo (1 Fokus) kann es umstimmen.`; }
export function vMemo(A, b) {
  const v = live(A); if (!v) return 'Kein aktives Unternehmen.'; const m = String(b.m); if (!MOVES[m]) return 'Unbekanntes Thema.'; if ((v.focus || 0) < 1) return 'Ein Board-Memo kostet 1 Fokus.';
  v.focus -= 1; (v.memo = v.memo || {})[m] = age(v) + 7; chron(v, `Board-Memo zu „${MOVES[m].name}“ verschickt – eine Woche lang mehr Zustimmung.`, ''); ENV.dirty(A); return null;
}
export function vSecondary(A, b) {
  const v = own(A); if (!v) return 'Secondary-Verkäufe gibt es nur vor dem Börsengang.'; if (!v.secWin || v.secWin.until < age(v)) return 'Ein Secondary ist nur kurz nach einer Finanzierungsrunde möglich.';
  const q = secondaryQuote(v, Number(b.p)); if (!q || !(q.share > 0)) return 'Bitte einen Anteil wählen (bis 10 % deiner Anteile).';
  { const e = voteErr(v, 'secondary'); if (e) return e; }
  v.capt.founder -= q.share; v.capt.inv[v.capt.inv.length - 1].pct += q.share; const cash = r2(q.cash), P = payee(A); P.cash += cash; book(P, 'venture', cash, `Secondary-Verkauf ${v.name}`); if (P !== A) ENV.dirty(P);
  v.auth = clamp((v.auth ?? 50) + SECONDARY.auth, 0, 100); v.secWin = null;
  note(A, `Secondary: ${fmt(q.share * 100, 1)} % von ${v.name} für ${fmtE(cash, 0)} verkauft – das Geld liegt ${P !== A ? `bei ${P.name}` : 'auf deinem Konto'}. Autorität ${SECONDARY.auth}.`, 'up'); ENV.dirty(A); return null;
}

/* ---------- Etappe 4: Expansion, Gerüchteküche, CEO-Ereignisse nach dem Börsengang ---------- */
const COMPANY_SENS_HOME = x => sensOf(x).home;
export function vExpand(A, b) {
  const v = live(A); if (!v) return 'Kein aktives Unternehmen.'; const r = String(b.r), R0 = REGIONS[r]; if (!R0) return 'Unbekannte Region.';
  if (!regionOpen(v)) return 'Expansion lohnt sich erst ab dem Scale-Up oder nach Stufe 3 im Produktbaum.'; if ((v.reg2 || []).includes(r)) return `${R0.name} ist schon erschlossen.`;
  if ((v.clk || []).some(c => c.k === 'reg')) return 'Es läuft bereits eine Expansion.'; if ((v.focus || 0) < 2) return 'Eine Expansion kostet 2 Fokus.';
  const cost = r2(regionCost(v)); if (v.cash < cost) return `Die Expansion kostet ${fmtE(cost, 0)}.`;
  v.focus -= 2; v.cash -= cost; v.cur.mkt += cost; clockAdd(v, { k: 'reg', r, s: 0, S: R0.days }); chron(v, `Expansion nach ${R0.name} gestartet (${fmtE(cost, 0)}, ${R0.days} Tage).`, 'up'); ENV.dirty(A); return null;
}
// Kategorie-Durchbruch: sofort, automatisch und kostenlos, sobald alle Bedingungen erfüllt sind (stündlich in sliceTo und täglich in daily)
function catStart(A, v) {
  const n = (v.cat || 0) + 1, C = CATS[n]; if (!C) return 'Höchste Stufe erreicht.';
  if ((v.clk || []).some(c => c.k === 'cat')) return 'Der Durchbruch läuft bereits.';
  const miss = catReq(v, vShare(v)).filter(r => !r[1]); if (miss.length) return `Noch nicht bereit: ${miss.map(r => r[0]).join(', ')}.`;
  chron(v, `Durchbruch zur Stufe „${C.name}“ – alle Bedingungen erfüllt.`, 'up'); clockDone(A, v, { k: 'cat', n }); // sofort, ohne Wartezeit
  ENV.dirty(A); return null;
}
const catAuto = (A, v) => { if (CATS[(v.cat || 0) + 1] && !(v.clk || []).some(c => c.k === 'cat') && catReq(v, vShare(v)).every(r => r[1])) catStart(A, v); };
export function vBreak(A) { const v = live(A); if (!v) return 'Kein aktives Unternehmen.'; return catStart(A, v); }
export function vLeak(A, b) {
  const v = live(A); if (!v) return 'Kein aktives Unternehmen.'; const k = String(b.k); if (k === 'deny') return vDeny(A, v); const L = LEAKS[k]; if (!L) return 'Unbekanntes Gerücht.';
  if ((v.focus || 0) < 1) return 'Ein Gerücht zu streuen kostet 1 Fokus.'; if ((v.leakD || -9) >= age(v) - 3) return 'Zu viele Gerüchte fallen auf – warte ein paar Tage.';
  v.focus -= 1; v.leakD = age(v); const caught = Math.random() < L.p;
  if (k === 'round') { v.tb = v.tb || {}; v.tb.pitch = Math.min(0.1, (v.tb.pitch || 0) + 0.05); addNews(`Gerücht: Top-Investoren wollen bei ${v.name} einsteigen`, 1, [], { cat: 'company', rumor: true, p: 0.5 }); }
  else { const x = I(v.target2 || v.rivals[0]); if (x) { watch(A, v, x.id); const j = -0.015; x.f *= Math.exp(j); x.price = x.f * Math.exp(x.tr); setWhy(x, `${pct(j, 1)} – Gerüchte über Probleme`, j); recomputeDerived(); hurt(v, x, 0.005); x.padj = (x.padj || 0) - 0.005; addNews(`Gerücht: Probleme bei ${x.name}`, -1, [x.id], { cat: 'company', rumor: true, p: 0.4 }); compliance(A, v, true); } }
  if (caught) { v.auth = clamp((v.auth ?? 50) - 10, 0, 100); v.cpl = Math.min(99, (v.cpl || 0) + (k === 'rival' ? 35 : 30)); note(A, 'Die Quelle des Gerüchts ist aufgeflogen: Autorität −10, die Finanzaufsicht schaut genauer hin.', 'dn'); }
  else chron(v, `Gerücht platziert: ${L.name}.`, '');
  ENV.dirty(A); return null;
}
function vDeny(A, v) {
  if (!v.rum || v.rum.until < age(v)) return 'Es kursiert gerade kein Gerücht über euch.'; if ((v.focus || 0) < 1) return 'Ein Dementi kostet 1 Fokus.';
  v.focus -= 1; const ok = Math.random() < 0.7; if (ok) { v.rum = null; v.fx = v.fx.filter(e => e.k !== 'rumconv'); chron(v, 'Dementi überzeugt – das Gerücht ist vom Tisch.', 'up'); } else chron(v, 'Das Dementi wirkt halbherzig – das Gerücht hält sich.', 'dn'); ENV.dirty(A); return null;
}
// Gerüchte über das eigene Unternehmen (passiv) und CEO-Ereignisse nach dem IPO
function rumors5(A, v) {
  if ((!v.rum || v.rum.until < age(v)) && Math.random() < 0.04) {
    const neg = Math.random() < 0.5 || v.quality < 0.85; v.rum = { neg: neg ? 1 : 0, until: age(v) + 6 };
    addNews(neg ? `Gerücht: Ärger bei ${v.name} – Kunden unzufrieden?` : `Gerücht: ${v.name} vor großem Deal`, neg ? -1 : 1, v.listedId ? [v.listedId] : [], { cat: 'company', rumor: true, p: 0.5 });
    if (neg) { v.fx.push({ k: 'conv', m: 0.93, until: v.qi + 1 }); chron(v, 'Ein negatives Gerücht kursiert – Abschlüsse leiden. Ein Dementi (1 Fokus) kann helfen.', 'dn'); }
  }
  if (v.status !== 'public_listed') return; const x = I(v.listedId), ix = M.inst.WELTIX; if (!x || !ix) return;
  if (!v.ipoIx) v.ipoIx = ix.price;
  const gap = (x.price / (v.ipoP || x.price)) / (ix.price / v.ipoIx) - 1, has = k => v.inbox.some(i => i.k === k);
  if (gap < -ACTIVIST_GAP && !has('activist') && (v.actD || -99) < age(v) - 30) { v.actD = age(v); addInbox(v, { k: 'activist', title: 'Aktivistischer Investor steigt ein', text: `Die Aktie liegt ${fmt(-gap * 100, 0)} % hinter dem WELTIX. Ein Hedgefonds fordert öffentlich Veränderungen.`, opts: [{ k: 'div', label: 'Sonderdividende (3 % der Kasse)' }, { k: 'cut', label: 'Sparprogramm (Effizienz hoch)' }, { k: 'fight', label: 'Dagegenhalten' }], def: 0, data: { id: x.id } }); addNews(`Aktivist attackiert Management von ${v.name}`, -1, [x.id], { cat: 'company', sub: 'Der Investor fordert Ausschüttungen oder einen Strategiewechsel.' }); }
  if (x.fin && x.fin.next && x.fin.next - M.t < 20 * DAY && x.fin.next - M.t > 10 * DAY && !has('analyst') && v.anlQ !== v.qi) { v.anlQ = v.qi; addInbox(v, { k: 'analyst', title: 'Analyst Day vor den Quartalszahlen', text: 'Analysten wollen wissen, was sie erwarten dürfen. Ambitionierte Ansagen heben den Kurs jetzt – und die Messlatte später.', opts: [{ k: 'bold', label: 'Ambitioniert (+3 % Kurs, Erwartung +6 %)' }, { k: 'cons', label: 'Vorsichtig (−1 % Kurs, Erwartung −5 %)' }, { k: 'skip', label: 'Absagen' }], def: 2, data: { id: x.id } }); }
  if (v.lockUntil && M.t >= v.lockUntil && !v.luDone) { v.luDone = 1; addInbox(v, { k: 'lockup', title: 'Lock-up endet: Mitarbeiter wollen verkaufen', text: 'Mit dem Ende der Haltefrist dürfen Mitarbeiter ihre ESOP-Aktien verkaufen. Ohne Plan drückt das den Kurs.', opts: [{ k: 'hold', label: 'Halteprogramm (1 % der Kasse)' }, { k: 'orderly', label: 'Geordnete Platzierung (−3 %)' }, { k: 'none', label: 'Nichts tun (−8 %)' }], def: 2, data: { id: x.id } }); }
}

/* ---------- Tagesgeschäft (Autopilot) ---------- */
function dayStep(A, v, w = 1) { // w = Anteil eines Tages (Teilschritte über den Handelstag)
  const m = vm(v), u = unit(v), f = w / qDays(v), sh = v.shk || { n: 1, c: 1 };
  if (v.budget === undefined) setBudget(v);
  const commit = budgetFloor(v) * f, spend = Math.max(Math.min(v.budget * f, Math.max(0, v.cash + v.arr / 4 * f)), Math.min(commit, v.budget * f)), rdS = spend * rdShare(v), mktS = spend - rdS; // frei verfügbares Budget nur mit Geld, gebundene Ausgaben laufen weiter
  v.budgetLeft -= spend; if (v.hyper && v.hyper.on) v.cur.hyp = (v.cur.hyp || 0) + spend;
  const opex = (opexQ(v) - salaryOf(v)) * f; // Gründergehalt separat (nur wenn Geld da ist)
  // F&E: Product-Market Fit und Qualität (bei Biotech: Studienfortschritt)
  v.rdSum += rdS;
  if (m.trial) { const T = TRIAL[Math.min(v.trial.phase, 3)]; if (v.trial.phase < 4) v.trial.prog = Math.min(1.2, v.trial.prog + Math.min(rdS / T.cost * (ex(v, 'cto').pmf || 1), f / (T.minQ * siteFactor(v.sites))) * treeFx(v).trial); v.pmf = clamp(v.pmf + f * 0.04 * (v.trial.phase >= 4 ? 1 : 0.3), 0, 1); }
  else v.pmf = clamp(v.pmf + f * 0.35 * (ex(v, 'cto').pmf || 1) * (pmfTarget(v).target - v.pmf), 0.05, 1);
  const stress = v.hyper && v.hyper.on ? 0.07 * (ex(v, 'cto').stress || 1) : 0;
  if (stress && !v._sim && v.hypQ !== v.qi && v.quality < 0.95) { v.hypQ = v.qi; chron(v, `Hyperscaling erhöht die Serverlast – Produktqualität ${fmt(v.quality * 100, 0)} %.`, 'dn'); }
  v.quality = clamp(v.quality + f * (0.05 * (1 - v.quality) + (ex(v, 'cto').quality || 0) - stress + 0.04 * (rdShare(v) - 0.4) + effOf(v).q - 0.03 * (v.debt || 0)), 0.3, 1.15);
  // Kunden: bezahlt + organisch (Mundpropaganda, Netzwerkeffekt) − Abwanderung, begrenzt durch Kapazität und Zulassung
  const approved = !m.trial || v.trial.phase >= 4;
  let newC = mktS / u.cac * u.conv * fxOf(v, 'conv');
  if (v.stage < 2 && v.status === 'private_startup') newC += f * HUSTLE[v.model] * (PIPE_MODELS.includes(v.model) ? 0.7 : 1) * (1 + 2 * v.pmf) * (v.stage === 0 ? 1 : 0.5) * (approvedNow(v) ? 1 : 0.4);
  const nt = Math.min(1, m.net + treeFx(v).net); newC += v.customers * f * (0.05 * v.pmf * v.pmf * (0.4 + nt) + (u.share > 0.2 ? 0.12 * nt * (u.share - 0.2) : 0)) * (v.growthPen && v.growthPen > v.qi ? 0.7 : 1);
  if (!approved) newC = Math.min(newC, Math.max(0, 2 + v.trial.phase - v.customers)); // vor der Zulassung nur Lizenz- und Forschungspartner
  if (m.trial && approved) newC += v.customers * f * 0.3; // Markteinführung: Ärzte und Kliniken verschreiben das zugelassene Produkt weiter
  newC *= Math.pow(Math.max(0, 1 - u.share), 1.6) * sh.n * (v.arr > ANTITRUST_REV * sectorRev(v.sector) ? 0 : 1); // Sättigung + Quartals-Schwankung (Werbekosten, Deals, Konjunktur)
  const churnC = v.customers * u.churn * f * sh.c;
  const inv = needsParts(v) ? Math.max(0, v.ops.inv) : Infinity, c0 = v.customers, c1 = Math.max(0, Math.min(capacity(v), c0 - churnC + Math.min(newC, inv), c0 + newC - churnC)), added = Math.max(0, c1 - (c0 - churnC));
  if (needsParts(v) && !v._sim) { v.ops.inv = Math.round((v.ops.inv - added) * 100) / 100; if (newC > inv + 1e-9 && v.ops.short !== v.qi) { v.ops.short = v.qi; chron(v, 'Bauteile fehlen – Kunden müssen warten. Rechtzeitig nachbestellen!', 'dn'); } }
  v.arpuB = c1 > 0 ? ((c0 - churnC > 0 ? (c0 - churnC) * (v.arpuB || u.arpuNew / u.priceF) : 0) + added * u.arpuNew / u.priceF) / Math.max(1e-9, Math.max(0, c0 - churnC) + added) : (v.arpuB || 0);
  v.customers = c1;
  v.arr = v.customers * (v.arpuB || 0) * u.priceF * (approved ? 1 : 0.6);
  { const lim = Math.min(0.95 * segTAM(v), ANTITRUST_REV * sectorRev(v.sector)); if (v.arr > lim && lim > 0) { const k = lim / v.arr; v.customers *= k; v.arr = lim; } } // Marktgröße und Kartellgrenze
  const rev = v.arr / 4 * f, gross = rev * u.gm;
  if (salaryOf(v) > 0 && v.cash > 0) { const s = Math.min(v.cash, salaryOf(v) * f); v.cash -= s; v.cur.opex += s; if (!v._sim) { const P = payee(A); P.cash += s; v.paid = (v.paid || 0) + s; book(P, 'venture', r2(s), `Gründergehalt ${v.name}`); if (P !== A) ENV.dirty(P); } }
  v.cash += gross - opex - spend;
  Object.assign(v.cur, { rev: v.cur.rev + rev, gross: v.cur.gross + gross, opex: v.cur.opex + opex, mkt: v.cur.mkt + mktS, rd: v.cur.rd + rdS, newC: v.cur.newC + newC, churnC: v.cur.churnC + churnC, days: v.cur.days + w });
  v.nSum = (v.nSum || 0) + newC;
}
const active = v => v && (v.status === 'private_startup' || v.status === 'public_listed');
// Autopilot: Die Wirtschaft (Umsatz, Kosten, Kunden, PMF) läuft in SLICES stündlichen Teilschritten über den Handelstag (09:00 … 22:00);
// Fokus, Projekte, Zufälle und Board-Meetings einmal je Handelstag zur Eröffnung. Spielgeschwindigkeit: weiterhin 1 Startup-Tag je Handelstag.
export const SLICES = 14;
const sliceNow = () => Math.max(0, Math.min(SLICES, Math.floor((minuteOfDay(M.t) - OPEN_MIN) / 60)));
// Spielstände ohne Teilschritt-Zustand: der heutige Tag gilt als gerechnet (alte Eröffnung hat ihn vollständig gerechnet)
function sliceInit(v) { if (v.sd === undefined) { v.sd = dayStart(M.t); v.sl = SLICES; } if (!v.b0) v.b0 = { rd: v.rdSum || 0, n: v.nSum || 0, arr: v.arr, cash: v.cash }; }
function sliceTo(A, v, k) { let n = 0; while ((v.sl || 0) < k && active(v)) { dayStep(A, v, 1 / SLICES); v.sl = (v.sl || 0) + 1; n++; } if (n && active(v)) catAuto(A, v); return n; }
hook('step', () => {
  const today = dayStart(M.t), k = sliceNow(); if (!k) return;
  for (const A of ENV.accounts()) { const v = A.venture; if (!active(v)) continue; sliceInit(v); if (v.sd === today && v.sl < k && sliceTo(A, v, k)) ENV.dirty(A); }
});
// Admin: alle bis jetzt fälligen Teilschritte sofort nachholen (z. B. nach einem Handelsstopp) – nichts Zusätzliches
export function ventCatchUp() {
  const today = dayStart(M.t), k = M.isOpen ? sliceNow() : SLICES; let n = 0, s = 0;
  for (const A of ENV.accounts()) { const v = A.venture; if (!active(v)) continue; sliceInit(v); if (v.sd !== today) continue; const d = sliceTo(A, v, k); if (d) { n++; s += d; ENV.dirty(A); } }
  return { n, s };
}
hook('close', () => {
  const today = dayStart(M.t);
  for (const A of ENV.accounts()) { const v = A.venture; if (!active(v)) continue; sliceInit(v); if (v.sd === today && sliceTo(A, v, SLICES)) ENV.dirty(A); }
});
// idempotent – ein zweites „open“ am selben Tag rechnet nichts doppelt
hook('open', () => {
  const today = dayStart(M.t);
  for (const A of ENV.accounts()) {
    const v = A.venture; if (!active(v) || v.lastDay === today) continue;
    sliceInit(v); if (v.sd !== today) sliceTo(A, v, SLICES); // Reste des Vortags (z. B. Handelsstopp)
    if (!active(v)) { ENV.dirty(A); continue; }
    v.lastDay = today; v.age = (v.age || 0) + 1; migrate(v);
    const b = v.b0, before = { rd: v.cur.rd - ((v.rdSum || 0) - b.rd), newC: v.cur.newC - ((v.nSum || 0) - b.n), arr: b.arr, cash: b.cash }, seq0 = v.seq; // seit der letzten Eröffnung
    daily(A, v, before);
    if (v.status === 'public_listed') { const x = I(v.listedId); if (x && x.fin) x.fin.rev = v.arr / 4; }
    else if (v.status === 'private_startup' && ++v.day >= qDays(v)) board(A, v);
    v.sd = today; v.sl = 0; v.b0 = { rd: v.rdSum || 0, n: v.nSum || 0, arr: v.arr, cash: v.cash };
    const fresh = (v.inbox || []).filter(it => it.id >= seq0 && it.opts); // neue Entscheidungen → Benachrichtigung
    if (fresh.length) ENV.note(A, `Startup ${v.name}: ${fresh.length > 1 ? `${fresh.length} neue Entscheidungen – ` : ''}${fresh[0].title}`, '', 'venture');
    ENV.dirty(A);
  }
});

/* ---------- Quartals-Board-Meeting ---------- */
function board(A, v) {
  const m = vm(v), u = unit(v), c = v.cur, ebit = c.gross - c.opex - c.mkt - c.rd - c.capex;
  const prevArr = v.q.length ? v.q[v.q.length - 1].arr : 0, g = prevArr > 0 ? v.arr / prevArr - 1 : null;
  // Board-Zufriedenheit: Wachstum, Runway, Ziele der Investoren
  let mood = (g === null ? 0 : clamp(g * 40, -15, 15)) + (runway(v) < 6 ? -8 : 2) + (v.pmf > 0.7 ? 3 : 0) - (v.hyper.on && !hyperReady(v) ? 6 : 0);
  migrate(v);
  if (v.mand && v.qi >= v.mand.q) { if (v.arr >= v.mand.arr) { mood += 10; v.auth = clamp((v.auth ?? 50) + 15, 0, 100); chron(v, `Board-Mandat erfüllt (${fmtE(v.mand.arr, 0)} ARR) – Autorität +15.`, 'up'); } else { mood -= 15; v.auth = clamp((v.auth ?? 50) - 20, 0, 100); v.down = (v.down || 1) * 0.8; v.missM = (v.missM || 0) + 1; if (v.mand.pen && v.capt.inv.length) { const p = Math.min(v.mand.pen, v.capt.founder - 0.05); v.capt.founder -= p; v.capt.inv[v.capt.inv.length - 1].pct += p; chron(v, `Covenant verfehlt: Der Shark-VC erhält ${fmt(p * 100, 1)} % Straf-Verwässerung.`, 'dn'); } addInbox(v, { k: 'info', title: 'Board-Mandat verfehlt', text: `Das vereinbarte ARR-Ziel von ${fmtE(v.mand.arr, 0)} wurde verpasst. Autorität −20, die nächste Finanzierungsrunde wird mit Abschlag bewertet (Down Round).` }); } v.mand = null; }
  v.board = clamp(v.board + mood, 0, 100);
  // Plan vs. Ist: nur außerhalb des Korridors gilt der Plan als verfehlt bzw. übertroffen (reine Anzeige, ohne Spielwirkung)
  const P = v.plan, dev = P && P.base > 0 ? v.arr / P.base - 1 : 0, out = P ? (v.arr < P.lo ? -1 : v.arr > P.hi ? 1 : 0) : 0, why = out ? deviationWhy(v, dev) : '';
  if (out) chron(v, `ARR ${g !== null ? `${pct(g, 0)} ggü. Vorquartal, ` : ''}${fmt(Math.abs(dev) * 100, 0)} % ${out > 0 ? 'über' : 'unter'} Plan: ${why}.`, out > 0 ? 'up' : 'dn');
  v.q.push({ q: qName(v.qi), t: M.t, plan: P ? [P.lo, P.base, P.hi] : null, why, rev: c.rev, gross: c.gross, ebit, arr: v.arr, cust: v.customers, newC: c.newC, churnC: c.churnC, cash: v.cash, gm: u.gm, cac: u.cac, ltv: u.ltv, churn: u.churn, pmf: v.pmf, share: u.share, board: v.board, val: valuation(v) });
  { const r = v.q[v.q.length - 1]; for (const k in r) if (typeof r[k] === 'number' && k !== 't') r[k] = +r[k].toPrecision(5); if (r.plan) r.plan = r.plan.map(x => +x.toPrecision(5)); } // kompakt speichern
  if (v.q.length > 12) v.q.shift();
  v.qi++; v.day = 0; v.cur = blankCur(); v.pr = 0;
  // Hyperscaling-Team: wächst mit, solange skaliert wird, und baut sich danach nur langsam ab
  v.hyperCost = (v.hyperCost || 0) * 0.5 + 0.2 * (c.hyp || 0);
  v.fx = (v.fx || []).filter(e => e.until > v.qi);
  // Kapazitätsausbau, Studien
  if (v.cap && v.model === 'deeptech') v.cap.wear = Math.min(0.2, (v.cap.wear || 0) + 0.02); // Verschleiß der Anlagen, ein neuer Ausbau setzt ihn zurück
  v.hq = v.hyper && v.hyper.on ? (v.hq || 0) + 1 : 0; v.moral = clamp((v.moral ?? 0.9) + (v.hq >= 2 ? -0.12 : 0.08), 0.1, 1); // Dauer-Hyperscaling zehrt am Team
  v.radar = radarNow();
  if (!v.ceoOff && v.capt.founder < 0.3 && (v.auth ?? 50) < 20 && (v.missM || 0) >= 2) { v.ceoOff = age(v) + 14; v.sR = 0.1; v.rR = 0.08; v.eff = 0.75; if (v.hyper && v.hyper.on) v.hyper = { on: false, since: 0 }; setBudget(v); note(A, 'Das Board hat dich als CEO abberufen – ein Interims-CEO führt zwei Wochen lang vorsichtig. Danach bekommst du eine zweite Chance.', 'dn'); addNews(`${v.name}: Gründer als CEO abberufen`, -1, [], { cat: 'company', sub: 'Nach verfehlten Zielen übernimmt vorübergehend ein Interims-CEO.' }); }
  if (v.trial && v.trial.phase < 4 && v.trial.prog >= 1) trialReadout(A, v);
  setBudget(v); // Budget für das neue Quartal
  // Phase
  const ipoOk = v.qi >= IPO_MIN_QUARTERS && (v.arr >= ipoArrNeed(v) || (m.trial && v.trial && v.trial.phase >= 3 && v.trial.prog >= 0.4 && valuation(v) >= 1e9)); // Biotech darf vor der Zulassung an die Börse
  const ns = ipoOk ? 3 : VENTURE_STAGES.reduce((k, s, i) => (i < 3 && v.arr >= s.min ? i : k), 0);
  if (ns !== v.stage) { const up = ns > v.stage; v.stage = ns; note(A, `${v.name} ${up ? 'erreicht' : 'fällt zurück in'} die Phase „${vstage(v).name}“.`, up ? 'tier' : 'dn'); if (up) addNews(`${v.name} wächst: ${fmtBig(v.arr)} € Jahresumsatz`, 1, [], { cat: 'company', sub: `Das Startup von ${A.name} ist jetzt in der Phase „${vstage(v).name}“.` }); }
  // Erfolge
  if (v.pmf >= 0.8) ENV.event(A, 'pmf'); if (v.arr >= 1e6) ENV.event(A, 'arr1m'); if (valuation(v) >= 1e9) ENV.event(A, 'unicorn');
  duel(A, v, u); rivalAI(A, v, u); government(A, v, u); offers(A, v, u);
  // Pleite-Gefahr
  if (ENV.vlQuarter && v.loans && v.loans.length) ENV.vlQuarter(A, v); // Zinsen und Tilgung der Bankkredite
  if (v.cash < 0) { v.fail = (v.fail || 0) + 1; if (v.fail >= 3) return bankrupt(A, v); addInbox(v, { k: 'info', title: 'Kasse leer', text: `${v.name} ist im Minus (${fmtE(v.cash, 0)}). Lege Geld ein, nimm eine Finanzierungsrunde an oder senke die Kosten – nach ${3 - v.fail} weiteren Quartal${3 - v.fail > 1 ? 'en' : ''} droht die Insolvenz.` }); }
  else v.fail = 0;
  // Ignorierte Entscheidungen: nach zwei Quartalen greift der Standard
  for (const it of [...v.inbox]) if (it.opts && v.qi - it.q >= 2) { decideItem(A, v, it, it.def, true); v.board = clamp(v.board - 8, 0, 100); }
  v.inbox = v.inbox.filter(it => it.opts || v.qi - it.q < 3);
  if (v.board < 15 && v.capt.inv.length) addInbox(v, { k: 'info', title: 'Der Aufsichtsrat ist unzufrieden', text: 'Die Investoren drängen auf profitables Wachstum. Senke das Tempo oder verbessere die Unit Economics, sonst sinken die Bewertungen.' });
  v.shk = drawShock(v); v.plan = planOf(v); // neue Schwankung und neuer Prognose-Korridor fürs nächste Quartal
  note(A, `Board-Meeting ${v.q[v.q.length - 1].q}: ARR ${fmtE(v.arr, 0)}${g !== null ? ` (${pct(g, 0)})` : ''}, Kasse ${fmtE(v.cash, 0)}, Board ${Math.round(v.board)}/100`, g !== null && g < 0 ? 'dn' : 'up');
}
function trialReadout(A, v) {
  const T = TRIAL[v.trial.phase], ok = Math.random() < T.p + 0.15 * (v.pmf - 0.5);
  const dead = !ok && v.trial.phase >= 2 && Math.random() < 0.3; // der Wirkstoff ist gescheitert – zurück auf Anfang mit neuem Kandidaten
  if (ok) { v.trial.phase++; v.trial.prog = 0; v.pmf = clamp(v.pmf + 0.12, 0, 1); }
  else if (dead) { v.trial.phase = 1; v.trial.prog = 0; v.pmf = clamp(v.pmf - 0.2, 0.1, 1); v.down = (v.down || 1) * 0.7; }
  else v.trial.prog = 0.35;
  const done = v.trial.phase >= 4;
  addNews(ok ? `${v.name}: ${T.name} erfolgreich${done ? ' – Zulassung erteilt' : ''}` : dead ? `${v.name}: Wirkstoff scheitert in ${T.name}` : `${v.name}: ${T.name} verfehlt das Studienziel`, ok ? 1 : -1, [], { cat: 'company', sub: ok ? (done ? 'Das Medikament darf verkauft werden. Patente schützen es für Jahre.' : `Nächster Schritt: ${TRIAL[v.trial.phase].name}.`) : dead ? 'Der Kandidat wird eingestellt. Mit einem Nachfolger beginnt die klinische Entwicklung neu – die Bewertung bricht ein.' : 'Ein Teil der Studie muss wiederholt werden – das kostet Zeit und Geld.' });
  note(A, ok ? `${T.name} bestanden!${done ? ' Dein Produkt ist zugelassen.' : ''}` : dead ? `${T.name}: Wirkstoff gescheitert – ihr startet mit einem neuen Kandidaten in Phase I.` : `${T.name} gescheitert – Studie wird teilweise wiederholt.`, ok ? 'tier' : 'dn');
}
function bankrupt(A, v) {
  v.status = 'failed'; v.failedT = M.t;
  if (ENV.vxFail) ENV.vxFail(A, v);
  if (ENV.vlSettle) ENV.vlSettle(A, v, 'default');
  addNews(`${v.name} meldet Insolvenz an`, -1, [], { cat: 'company', sub: 'Das Geld ist ausgegangen. Die Gründer verlieren ihren Einsatz – persönlich haften sie nicht.' });
  book(A, 'venture', 0, `${v.name} insolvent – Beteiligung verloren`);
  note(A, `${v.name} ist insolvent. Deine Beteiligung ist verloren, weitere Schulden entstehen dir nicht. Du kannst jederzeit neu gründen.`, 'dn'); ENV.dirty(A);
}

/* ---------- Markt-Duell: Marktanteile kosten gelistete Rivalen echten Gewinn ---------- */
function duel(A, v, u) {
  const d = u.share - (v.lastShare || 0); v.lastShare = u.share; if (!(d > 0.0005)) return;
  const T = segTAM(v); let best = null;
  for (const id of v.rivals) {
    const x = I(id); if (!x || x.delisted || !x.fin) continue;
    const w = v.w[id] * (v.target2 === id ? 1.8 : 1), lostPts = d * w / (v.target2 ? 1.27 : 1), lostRev = lostPts * T / (CATS[v.cat || 0] || CATS[0]).mult, revA = x.fin.rev * 4;
    x.padj = (x.padj || 0) - clamp(1.5 * lostRev / revA, 0, 0.3); hurt(v, x, clamp(1.5 * lostRev / revA, 0, 0.3));
    const before = v.lost[id] || 0; v.lost[id] = before + lostPts; if (!best || lostPts > best[1]) best = [x.name, lostPts];
    if (Math.floor(v.lost[id] / 0.05) > Math.floor(before / 0.05)) {
      const j = -clamp(3 * lostRev / revA + 0.01, 0.005, 0.08); x.f *= Math.exp(j); x.price = x.f * Math.exp(x.tr); setWhy(x, `${pct(j, 1)} – verliert Kunden an ${v.name}`, j); recomputeDerived();
      addNews(`${v.name} jagt ${x.name} Marktanteile ab`, -1, [x.id], { cat: 'company', eff: j, sub: `Seit dem Start hat ${x.name} rund ${fmt(v.lost[id] * 100, 0)} Prozentpunkte im Segment verloren. Das schlägt bei den nächsten Quartalszahlen durch.` });
    }
  }
  if (best && best[1] >= 0.0005) chron(v, `${fmt(best[1] * 100, best[1] < 0.01 ? 2 : 1)} Pp Marktanteil von ${best[0]} gewonnen.`, 'up');
}
// Rivalen-KI nach Archetyp (Legacy-Konzern, Cash-Burn-Disruptor, Fast-Follower) – je Board-Meeting, also im 1–2-Wochen-Takt
function rivalAI(A, v, u) {
  for (const id of v.rivals) {
    const x = I(id); if (!x || x.delisted) continue; const pr = rivalProfile(x), ar = archetype(pr.k), calm = v.sb && v.sb.calm.includes(id) ? 0.5 : 1; // Beteiligung am Rivalen dämpft seine Angriffe
    const p = (0.03 + 1.6 * u.share + (v.lost[id] || 0) * 2) * pr.aggr * calm * ((v.reg2 || []).includes('us') && ar === 'legacy' ? 1.4 : 1); if (Math.random() > p) continue;
    const r = Math.random(), V = valuation(v), has = k => v.inbox.some(i => i.k === k);
    if (V > 3e6 && u.share > 0.01 && pr.cash >= 0.5 && r < 0.15 && !has('buyout')) {
      const price = r2(V * (1.2 + Math.random() * 0.4) * (ex(v, 'cfo').val || 1) * (1 + ((v.auth ?? 50) - 50) / 500));
      addInbox(v, { k: 'buyout', title: `${x.name} will ${v.name} kaufen`, text: `Angebot: ${fmtE(price, 0)} für das ganze Unternehmen (${pct(price / V - 1, 0)} über der aktuellen Bewertung). Dein Anteil (${fmt(founderPct(v) * 100, 1)} %) wäre ${fmtE(price * founderPct(v), 0)} wert – sofort und in bar. Lehnst du ab, bleibt der Weg zum eigenen Börsengang.`, opts: [{ k: 'accept', label: 'Verkaufen (Exit)' }, { k: 'reject', label: 'Ablehnen' }], def: 1, data: { id, price } });
      addNews(`Gerücht: ${x.name} prüft Übernahme von ${v.name}`, 0, [x.id], { cat: 'ma', rumor: true, p: 0.5 });
    } else if (ar === 'legacy') {
      if (u.share >= 0.15 && !has('suit')) { const c = r2(Math.max(3000, Math.max(0, v.cash) * 0.08)); addInbox(v, { k: 'suit', title: `${x.name} verklagt ${v.name} wegen Patentverletzung`, text: `Der Konzern wehrt sich mit Anwälten statt Produkten. Ein Vergleich kostet ${fmtE(c, 0)} – ein Prozess kann gewonnen werden, verloren aber teuer und mit einstweiliger Verfügung.`, opts: [{ k: 'settle', label: `Vergleich (${fmtE(c, 0)})` }, { k: 'fight', label: 'Prozess führen' }], def: 0, data: { id, c } }); addNews(`${x.name} verklagt ${v.name}`, 0, [x.id], { cat: 'company', sub: 'Klassische Abwehr eines Platzhirschs gegen einen Angreifer.' }); }
      else if (vm(v).sens.reg > 0.3 && !has('lobby')) addInbox(v, { k: 'lobby', title: `${x.name} macht Lobbyarbeit gegen ${v.name}`, text: 'In Berlin und Brüssel wird über strengere Regeln für euer Geschäftsmodell gesprochen. Gegenlobby kostet Geld, Abwarten riskiert Auflagen.', opts: [{ k: 'counter', label: 'Gegenlobby (5 % der Kasse)' }, { k: 'wait', label: 'Abwarten' }], def: 1, data: { id } });
    } else if (ar === 'disruptor') {
      const roles = Object.keys(v.execs || {});
      if (r < 0.55 || !roles.length) { if (!has('pricewar')) { addInbox(v, { k: 'pricewar', title: `${x.name} startet eine Rabattschlacht`, text: `${x.name} verbrennt Geld für Kampfpreise, um Kunden zurückzuholen. Ziehst du mit, sinkt dein Umsatz pro Kunde; hältst du die Preise, verlierst du Kunden.`, opts: [{ k: 'match', label: 'Preiskampf mitgehen' }, { k: 'diff', label: 'Qualitäts-Konter via CTO' }, { k: 'hold', label: 'Nische verteidigen' }], def: 2, data: { id } }); addNews(`${x.name} senkt die Preise – Kampfansage an ${v.name}`, -1, [x.id], { cat: 'company', sub: 'Preiskämpfe kosten beide Seiten Marge.' }); x.padj = (x.padj || 0) - 0.01; } }
      else if (!has('poach')) { const role = roles[Math.floor(Math.random() * roles.length)]; addInbox(v, { k: 'poach', title: `${x.name} wirbt deinen ${EXECS[role].name} ab`, text: 'Ein deutlich besseres Angebot liegt auf dem Tisch. Eine Halteprämie in Anteilen könnte reichen.', opts: [{ k: 'retain', label: '0,5 % Anteile als Halteprämie' }, { k: 'let', label: 'Gehen lassen' }], def: 1, data: { id, role } }); }
    } else if (!v.cp || !v.cp.length) { // Fast-Follower ohne geplante Kopie: kleiner Funktions-Klon
      v.pmf = clamp(v.pmf - 0.03, 0, 1); addNews(`${x.name} baut Funktionen von ${v.name} nach`, 0, [x.id], { cat: 'company', sub: 'Der Vorsprung des Startups schrumpft.' }); note(A, `${x.name} klont eine eurer Funktionen – PMF −3.`, 'dn');
    }
  }
}
function government(A, v, u) {
  if (vm(v).hyper && u.share > 0.4 && !(v.reg && v.reg.until > v.qi) && !v.inbox.some(i => i.k === 'antitrust')) {
    const k = vm(v).model === 'fintech' ? 'Finanzaufsicht' : pick(['Kartellamt', 'Datenschutzbehörde', 'Finanzministerium (Digitalsteuer)']);
    addInbox(v, { k: 'antitrust', title: `${k} nimmt ${v.name} ins Visier`, text: `Mit ${fmt(u.share * 100, 0)} % Marktanteil gilt ${v.name} als marktbeherrschend. Zugeständnisse bremsen das Wachstum, ein Rechtsstreit kann teuer werden.`, opts: [{ k: 'concede', label: 'Zugeständnisse (Wachstum gebremst)' }, { k: 'fight', label: 'Vor Gericht kämpfen' }], def: 0, data: {} });
    addNews(`${k} prüft Marktmacht von ${v.name}`, -1, [], { cat: 'politics', rumor: true, p: 0.6, sub: `Das Startup von ${A.name} dominiert seinen Markt – Regulierung oder Strafen drohen.` });
  }
  const m = vm(v);
  if (m.subsidy && subsidyActive(v) && !v.subT) { v.subT = M.t; const g = r2(Math.max(5000, (v.capexSum || 0) * 0.1)); v.cash += g; addNews(`Förderprogramm: ${v.name} erhält ${fmtE(g, 0)} Zuschuss`, 1, [], { cat: 'politics', sub: 'Das Konjunkturpaket fördert Investitionen in Schlüsseltechnologien. Kapazitätsausbau ist 30 % günstiger.' }); note(A, `Subvention: ${fmtE(g, 0)} für ${v.name}.`, 'up'); }
  if (!subsidyActive(v)) v.subT = 0;
}
// Finanzierungsangebote (Term Sheets) und Gelegenheiten
function offers(A, v, u) {
  const next = VC_ROUNDS.find(r => !v.rounds.includes(r.k));
  const ri = next ? VC_ROUNDS.indexOf(next) : -1, okTrial = !!next && vm(v).trial && v.trial && (v.trial.phase >= 4 ? v.arr >= next.arr : v.trial.phase >= ri && (ri > 0 || v.rdSum >= 2000));
  if (next && !v.inbox.some(i => i.k === 'vc') && (okTrial || (v.arr >= next.arr * (vm(v).hyper ? 1 : 0.6) && v.pmf >= next.pmf * (vm(v).hyper ? 1 : 0.75)))) {
    const V = valuation(v), cfo = ex(v, 'cfo').val || 1, inv = pick(VC_NAMES);
    const pb = 1 + tbOf(v, 'pitch') + 0.02 * (v.fame || 0), hiPre = r2(V * 1.35 * cfo * pb), loPre = r2(V * 0.95 * cfo * pb); const dHi = next.dil[0], dLo = next.dil[1];
    if (v.tb) v.tb.pitch = 0; // der Pitch-Bonus fließt in dieses Angebot ein
    const tgt = r2(v.arr * (next.k === 'seed' ? 4 : 2.6));
    addInbox(v, { k: 'vc', title: `Term Sheet: ${next.name} von ${inv}`, text: `${inv} möchte investieren. Höhere Bewertung heißt weniger Verwässerung, aber strenge Wachstumsziele.`, opts: [
      { k: 'hi', label: `Shark-VC: ${fmtE(hiPre, 0)} vor Geld, ${fmt(dHi * 100, 0)} % abgeben → ${fmtE(hiPre * dHi / (1 - dHi), 0)}`, desc: `Covenant: ${fmtE(tgt, 0)} ARR in 4 Quartalen – sonst 5 % Straf-Verwässerung` },
      { k: 'lo', label: `Smart-Money-VC: ${fmtE(loPre, 0)} vor Geld, ${fmt(dLo * 100, 0)} % abgeben → ${fmtE(loPre * dLo / (1 - dLo), 0)}`, desc: 'Weiches Ziel, dafür Netzwerk: sofort +8 % Kunden, Kundengewinnung 10 % günstiger' },
      { k: 'no', label: 'Ablehnen (Bootstrapping)' }], def: 2, data: { round: next.k, name: next.name, inv, hiPre, loPre, dHi, dLo, tgt } });
  }
  // Brückenfinanzierung: Bestandsinvestoren retten eine leere Kasse – teuer (Verwässerung, Abschlag), aber besser als die Insolvenz
  if (v.cash < 0 && v.capt.inv.length && v.board >= 25 && v.qi - (v.bridgeQ ?? -99) >= 4 && !v.inbox.some(i => i.k === 'bridge')) {
    const amt = r2(-v.cash + opexQ(v) * 2), dil = r2(clamp(amt / Math.max(1, valuation(v) * 0.6), 0.05, 0.35) * 1000) / 1000;
    addInbox(v, { k: 'bridge', title: 'Investoren bieten Brückenfinanzierung an', text: `Eure Investoren würden ${fmtE(amt, 0)} nachschießen, damit ${v.name} nicht insolvent wird – gegen ${fmt(dil * 100, 1)} % der Anteile und einen Bewertungsabschlag. Danach ist der Spielraum für weitere Rettungen erst einmal aufgebraucht.`, opts: [{ k: 'yes', label: `Annehmen (+${fmtE(amt, 0)}, ${fmt(dil * 100, 1)} % abgeben)` }, { k: 'no', label: 'Ablehnen' }], def: 1, data: { amt, dil } });
  }
  // Förderbank: Industrie, Energie und Biotech bekommen regelmäßig nicht verwässernde Zuschüsse (Schlüsseltechnologien)
  if (vm(v).subsidy && v.qi - (v.grantQ ?? -99) >= 4 && v.qi >= 2 && (v.grants || 0) < 4 && !v.inbox.some(i => i.k === 'grant')) {
    const own = (v.rdSum + (v.capexSum || 0)) - (v.grantBase || 0); // Förderung nur als Zuschuss zu eigenen Investitionen (Matching)
    const g = r2(Math.min(Math.max(4000, own * 0.6, v.arr * 0.15), 50e6) * (subsidyActive(v) ? 1.5 : 1));
    addInbox(v, { k: 'grant', title: 'Förderbank bietet Zuschuss an', text: `Für ${vm(v).sub} gibt es ${fmtE(g, 0)} aus dem Programm für Schlüsseltechnologien – ohne Anteile abzugeben. Bedingung: Ihr investiert in Kapazität und Arbeitsplätze im Inland.`, opts: [{ k: 'yes', label: `Annehmen (+${fmtE(g, 0)})` }, { k: 'no', label: 'Ablehnen' }], def: 1, data: { g } });
  }
  if (v.stage >= 1 && Math.random() < 0.25 && !v.inbox.some(i => i.k === 'deal')) {
    const n = Math.max(1, Math.round(v.customers * 0.15)), add = r2(n * u.arpu);
    addInbox(v, { k: 'deal', title: 'Großkunde will einsteigen', text: `Ein Konzern möchte ${fmt(n, 0)} Lizenzen bzw. Einheiten abnehmen (+${fmtE(add, 0)} ARR) – aber nur mit 30 % Rabatt und eigenen Sonderwünschen.`, opts: [{ k: 'yes', label: 'Annehmen (+Umsatz, −Marge)' }, { k: 'no', label: 'Ablehnen' }], def: 1, data: { n } });
  }
  if (vm(v).sens.tar >= 0.6 && M.mac && M.mac.tarImp > 10 && !v.inbox.some(i => i.k === 'tariff') && !v.tarDone) {
    addInbox(v, { k: 'tariff', title: 'Zölle verteuern eure Bauteile', text: `Bei ${fmt(M.mac.tarImp, 0)} % Importzoll schrumpft die Bruttomarge. Eine eigene Lieferkette in Europa kostet einmalig, schützt aber dauerhaft.`, opts: [{ k: 'move', label: 'Lieferkette verlagern (einmalige Kosten)' }, { k: 'price', label: 'Preise erhöhen' }], def: 1, data: {} });
  }
}
function addInbox(v, it) { it.id = v.seq++; it.q = v.qi; v.inbox.unshift(it); if (v.inbox.length > 12) v.inbox.length = 12; }

/* ---------- Entscheidungen ---------- */
// Nachverhandeln: höhere Bewertung = weniger Verwässerung, aber geringere Abschlusschance und strengeres ARR-Ziel
export const negChance = ask => clamp(0.9 - 2.4 * ask, 0.15, 0.9);
export function negTerms(d, ask) { const pre = r2(d.hiPre * (1 + ask)), raise = r2(pre * d.dHi / (1 - d.dHi)); return { pre, raise, dil: d.dHi, tgt: r2(d.tgt * (1 + 1.5 * ask)), p: negChance(ask) }; }
export function decide(A, id, opt, extra = {}) {
  const v = A.venture; if (!v) return 'Kein Unternehmen.'; const it = v.inbox.find(i => i.id === Number(id)); if (!it) return 'Eintrag nicht gefunden.';
  if (!it.opts) { v.inbox.splice(v.inbox.indexOf(it), 1); ENV.dirty(A); return null; }
  if (opt === 'neg' && (it.k === 'vc' || it.k === 'deal') && Array.isArray(extra.moves)) { // 3-Runden-Verhandlung: Server spielt die Züge mit demselben Seed nach
    if ((v.focus ?? 0) < FOCUS.cost.neg) return `Eine Verhandlung kostet ${FOCUS.cost.neg} Fokus.`;
    const moves = extra.moves.map(String).filter(m => NEG_MOVES[it.k][m]).slice(0, 4), st = negPlay(it.k, negCtx(v), negSeed(v, it.id), moves.includes('fix') ? moves : moves.concat('fix'));
    v.focus -= FOCUS.cost.neg; v.inbox.splice(v.inbox.indexOf(it), 1);
    if (!st.ok) { v.board = clamp(v.board - 3, 0, 100); note(A, `Verhandlung gescheitert: ${st.why || 'kein Abschluss'} (${it.title}).`, 'dn'); ENV.dirty(A); return null; }
    const T = negTermsOf(it.k, st, it.data);
    if (it.k === 'vc') { applyRound(A, v, it.data, T.pre, T.dil); v.mand = { arr: T.tgt, q: v.qi + 4 }; note(A, `${it.data.name} verhandelt: ${fmtE(T.pre, 0)} vor Geld, ${fmt(T.dil * 100, 1)} % abgegeben, Mandat ${fmtE(T.tgt, 0)} ARR.`, 'tier'); }
    else { const n = addCust(v, T.n); v.fx.push({ k: 'arpu', m: 1 - T.disc * n / Math.max(1, v.customers), until: v.qi + 4 }); if (T.lock) v.fx.push({ k: 'churn', m: 0.9, until: v.qi + 4 }); note(A, `Großdeal verhandelt: +${fmt(n, 0)} Kunden mit ${fmt(T.disc * 100, 0)} % Rabatt${T.lock ? ', lange Bindung' : ''}.`, 'up'); }
    v.plan = planOf(v); ENV.dirty(A); return null;
  }
  if (opt === 'neg' && it.k === 'vc') {
    const ask = clamp(Number(extra.ask) || 0, 0.01, 0.3), t = negTerms(it.data, ask);
    if (Math.random() >= t.p) { v.inbox.splice(v.inbox.indexOf(it), 1); v.board = clamp(v.board - 3, 0, 100); note(A, `${it.data.inv} lehnt die Nachverhandlung (+${fmt(ask * 100, 0)} %) ab und steigt aus. Die nächste Runde kommt, sobald die Kennzahlen wieder passen.`, 'dn'); ENV.dirty(A); return null; }
    Object.assign(it.data, { hiPre: t.pre, tgt: t.tgt }); note(A, `Nachverhandlung erfolgreich: ${fmtE(t.pre, 0)} vor Geld (+${fmt(ask * 100, 0)} %).`, 'up');
    return decideItem(A, v, it, it.opts.findIndex(o => o.k === 'hi'), false);
  }
  const k = it.opts.findIndex(o => o.k === opt); if (k < 0) return 'Ungültige Wahl.';
  return decideItem(A, v, it, k, false);
}
function decideItem(A, v, it, k, auto) {
  const o = it.opts[k].k, d = it.data || {}, x = d.id ? I(d.id) : null;
  v.inbox.splice(v.inbox.indexOf(it), 1);
  if (!['vc', 'grant', 'bridge', 'buyout'].includes(it.k) || o === 'no' || o === 'reject') chron(v, `${auto ? 'Automatisch entschieden' : 'Entscheidung'}: ${it.title} → ${it.opts[k].label}`, auto ? 'dn' : '');
  if (it.k === 'vc' && o !== 'no') {
    const pre = o === 'hi' ? d.hiPre : d.loPre, dil = o === 'hi' ? d.dHi : d.dLo, raise = r2(pre * dil / (1 - dil));
    d.pref = o === 'hi' ? 'growth' : 'eff'; applyRound(A, v, d, pre, dil); v.mand = { arr: o === 'hi' ? d.tgt : r2(d.tgt * 0.75), q: v.qi + 4, pen: o === 'hi' ? 0.05 : 0 }; // Kapital gegen Quartalsziel
    if (o === 'lo') { addCust(v, v.customers * 0.08); v.fx.push({ k: 'cac', m: 0.9, until: v.qi + 2 }); } // Smart Money: Kunden und Kontakte aus dem Netzwerk
  } else if (it.k === 'vc') note(A, auto ? 'Das Term Sheet ist verfallen.' : 'Finanzierungsrunde abgelehnt – du behältst alle Anteile.', '');
  if (it.k === 'buyout' && o === 'accept') return exit(A, v, d.price, x);
  if (it.k === 'pricewar') { if (o === 'match') v.fx.push({ k: 'arpu', m: 0.9, until: v.qi + 3 }); else if (o === 'hold') { v.customers *= 0.92; v.fx.push({ k: 'churn', m: 0.85, until: v.qi + 3 }); } else { const c = r2(Math.max(1000, Math.max(0, v.cash) * 0.08)); v.cash -= c; v.pmf = clamp(v.pmf + 0.04 + (v.execs && v.execs.cto ? 0.03 : 0), 0, 1); v.quality = clamp(v.quality + 0.03, 0.3, 1.15); } }
  if (it.k === 'lobby') { if (o === 'counter') v.cash -= r2(Math.max(0, v.cash) * 0.05); else if (Math.random() < 0.5) { v.reg = { until: v.qi + 4 }; addNews(`Neue Auflagen für ${vm(v).sub}`, -1, x ? [x.id] : [], { cat: 'politics', sub: `Die Lobbyarbeit hat gewirkt – ${v.name} muss strengere Regeln erfüllen. Das kostet Marge.` }); } }
  if (it.k === 'antitrust') { if (o === 'concede') { v.growthPen = v.qi + 4; v.fx.push({ k: 'arpu', m: 0.95, until: v.qi + 4 }); v.reg = { until: v.qi + 4 }; } else { v.cash -= r2(Math.max(0, v.cash) * 0.05); if (Math.random() < 0.45) { const fine = r2(v.arr * 0.1); v.cash -= fine; v.fx.push({ k: 'arpu', m: 0.9, until: v.qi + 4 }); addNews(`Strafe gegen ${v.name}: ${fmtE(fine, 0)}`, -1, [], { cat: 'politics', sub: 'Das Gericht sieht Marktmissbrauch. Dazu kommen Auflagen für die Preisgestaltung.' }); } else addNews(`${v.name} gewinnt vor Gericht`, 1, [], { cat: 'politics', sub: 'Die Vorwürfe wurden fallen gelassen.' }); } }
  if (it.k === 'grant') { v.grantQ = v.qi; if (o === 'yes') { v.cash += d.g; v.grants = (v.grants || 0) + 1; v.grantBase = v.rdSum + (v.capexSum || 0); addNews(`Förderung: ${v.name} erhält ${fmtE(d.g, 0)}`, 1, [], { cat: 'politics', sub: 'Die Förderbank unterstützt Investitionen in Schlüsseltechnologien.' }); note(A, `Zuschuss über ${fmtE(d.g, 0)} erhalten.`, 'up'); } }
  if (it.k === 'bridge') { v.bridgeQ = v.qi; if (o === 'yes') { for (const key of ['founder', 'esop']) v.capt[key] *= 1 - d.dil; for (const i of v.capt.inv) i.pct *= 1 - d.dil; for (const i of v.capt.pl || []) i.pct *= 1 - d.dil; if (ENV.vxSync) ENV.vxSync(A, v); const lead = v.capt.inv[v.capt.inv.length - 1]; lead.pct += d.dil; lead.pref = 'eff'; v.cash += d.amt; v.down = (v.down || 1) * 0.85; v.board = clamp(v.board - 5, 0, 100); addNews(`${v.name} erhält Brückenfinanzierung`, -1, [], { cat: 'ma', sub: `Die Investoren schießen ${fmtE(d.amt, 0)} nach. Die Bewertung leidet.` }); note(A, `Brückenfinanzierung: +${fmtE(d.amt, 0)}, Verwässerung ${fmt(d.dil * 100, 1)} %.`, 'dn'); } }
  if (it.k === 'release') return launch(A, v, it, { q: 2, s: 2, h: 2 }, [], true);
  if (it.k === 'activist' || it.k === 'analyst' || it.k === 'lockup') { const x = I(d.id); let j = 0;
    if (it.k === 'activist') { if (o === 'div') { const c = r2(Math.max(0, v.cash) * 0.03); if (x && c > 0) { v.cash -= c; payDividend(x, c / x.shares, 'Sonderdividende'); } j = 0.04; } else if (o === 'cut') { v.eff = Math.max(v.eff ?? 0.5, 0.85); setBudget(v); j = 0.03; } else { const r = boardVote(v, 'secondary', age(v)); j = r.ok && (v.auth ?? 50) >= 50 ? 0.01 : -0.05; chron(v, j > 0 ? 'Der Aktivist zieht sich zurück – das Board steht hinter dir.' : 'Der Aktivist mobilisiert Aktionäre – der Kurs leidet.', j > 0 ? 'up' : 'dn'); } }
    if (it.k === 'analyst') { if (o === 'bold') { j = 0.03; v.anl = 0.06; } else if (o === 'cons') { j = -0.01; v.anl = -0.05; } else v.anl = 0; }
    if (it.k === 'lockup') { if (o === 'hold') { const c = r2(Math.max(0, v.cash) * 0.01); v.cash -= c; } else j = o === 'orderly' ? -0.03 : -0.08; }
    if (x && j) { x.f *= Math.exp(j); x.price = x.f * Math.exp(x.tr); setWhy(x, `${pct(j, 1)} – ${it.title}`, j); recomputeDerived(); } }
  if (it.k === 'crisis') { const C = CRISES[d.c], S0 = C && C.st[d.st], O = S0 && S0.o.find(z => z.k === o); if (O) { applyCfx(A, v, O.fx); const nx = O.next; if (nx && Math.random() < nx[2]) { v.crisis = { k: d.c, st: nx[0], at: age(v) + nx[1] }; chron(v, `${C.name}: „${O.l}“ – die Sache ist noch nicht ausgestanden.`, 'dn'); } else { v.crisis = null; chron(v, `${C.name} überstanden: ${O.l}.`, 'up'); } } }
  if (it.k === 'short') { const x = I(d.id); if (x) { const j = o === 'facts' ? (v.quality > 0.8 ? 0.05 : -0.02) : o === 'buy' ? 0.03 : -0.04; if (o === 'facts') v.focus = Math.max(0, (v.focus || 0) - 1); if (o === 'buy') { const c = r2(Math.max(0, v.cash) * 0.03); v.cash -= c; x.shares -= c / x.price; }
    x.f *= Math.exp(j); x.price = x.f * Math.exp(x.tr); setWhy(x, `${pct(j, 1)} – Antwort auf den Short-Seller`, j); recomputeDerived(); chron(v, o === 'facts' ? (j > 0 ? 'Transparenz-Offensive überzeugt – die Aktie erholt sich.' : 'Die Fakten überzeugen nicht ganz – die Qualität ist zu schwach.') : o === 'buy' ? 'Der Rückkauf stützt die Aktie.' : 'Aussitzen kostet weiter Kurs.', j > 0 ? 'up' : 'dn'); } }
  if (it.k === 'bomb') { if (o === 'fix') { v.cash -= d.c; v.cur.rd += d.c; for (const c of v.clk || []) if (c.k === 'node') c.s = Math.max(0, c.s - 2); chron(v, 'Sicherheitslücke geschlossen – teuer, aber sauber.', 'up'); } else { v.bomb = { at: age(v) + 30 + Math.floor(Math.random() * 20) }; chron(v, 'Die Lücke bleibt offen. Niemand soll davon erfahren …', 'dn'); } }
  if (it.k === 'talent') { if (o === 'esop' && v.capt.founder > 0.06) { v.capt.founder -= 0.006; v.capt.esop += 0.006; chron(v, 'Lead-Entwicklerin bleibt – 0,6 % Mitarbeiteranteile.', 'up'); } else { v.slow = age(v) + 21; chron(v, 'Lead-Entwicklerin geht zum Rivalen – Entwicklung drei Wochen 30 % langsamer.', 'dn'); } }
  if (it.k === 'partner' && o === 'yes') v.fx.push({ k: 'conv', m: 1.25, until: v.qi + 2 }, { k: 'gmcut', m: 1, until: v.qi + 2 });
  if (it.k === 'suit') { if (o === 'settle') { v.cash -= d.c; chron(v, `Vergleich mit ${x ? x.name : 'dem Konzern'}: ${fmtE(d.c, 0)}.`, ''); } else if (Math.random() < 0.6) chron(v, `Klage von ${x ? x.name : 'dem Konzern'} abgewiesen.`, 'up'); else { v.cash -= r2(d.c * 1.8); for (const c of v.clk || []) if (c.k === 'node') c.s = Math.max(0, c.s - 3); chron(v, `Prozess verloren: ${fmtE(d.c * 1.8, 0)} und einstweilige Verfügung – Entwicklung zurückgeworfen.`, 'dn'); } }
  if (it.k === 'poach') { const role = d.role; if (o === 'retain' && v.capt.founder > 0.06) { v.capt.founder -= 0.005; v.capt.esop += 0.005; chron(v, `${EXECS[role] ? EXECS[role].name : 'Führungskraft'} bleibt – Halteprämie in Anteilen.`, 'up'); } else if (v.execs[role]) { delete v.execs[role]; v.board = clamp(v.board - 3, 0, 100); chron(v, `${EXECS[role] ? EXECS[role].name : 'Führungskraft'} wechselt zu ${x ? x.name : 'einem Rivalen'}.`, 'dn'); } }
  if (it.k === 'launch') { const N = Object.values(treeOf(v).by).find(n => n.k === d.n) || { name: 'Produkt' };
    if (o === 'keynote') { if (Math.random() < 0.8 * (v.debt || 0)) { v.fx.push({ k: 'churn', m: 1.3, until: v.qi + 1 }); v.pmf = clamp(v.pmf - 0.05, 0, 1); chron(v, `Keynote zu ${N.name} geht schief: Bugs live auf der Bühne – Shitstorm, Abwanderung steigt.`, 'dn'); }
      else { v.fx.push({ k: 'conv', m: v.quality > 0.9 ? 1.3 : 1.15, until: v.qi + 1 }); chron(v, `Keynote-Launch von ${N.name}: Medien und Kunden ziehen mit – ${v.quality > 0.9 ? '+30' : '+15'} % Abschlüsse bis zum Board-Meeting.`, 'up'); } }
    else { v.fx.push({ k: 'conv', m: 1.08, until: v.qi + 1 }); chron(v, `${N.name} startet leise als Beta – +8 % Abschlüsse, kein Risiko.`, ''); } }
  if (it.k === 'deal' && o === 'yes') { addCust(v, d.n); v.fx.push({ k: 'arpu', m: 0.93, until: v.qi + 4 }); }
  if (it.k === 'tariff') { v.tarDone = 1; if (o === 'move') { const c = r2(Math.max(2000, v.arr * 0.15)); v.cash -= c; v.tarShield = 1; } else v.fx.push({ k: 'conv', m: 0.85, until: v.qi + 3 }); }
  ENV.dirty(A); return null;
}
function applyRound(A, v, d, pre, dil) {
  const raise = r2(pre * dil / (1 - dil));
  for (const key of ['founder', 'esop']) v.capt[key] *= 1 - dil; for (const i of v.capt.inv) i.pct *= 1 - dil; for (const i of v.capt.pl || []) i.pct *= 1 - dil;
  v.capt.inv.push({ name: d.inv, round: d.name, pct: dil, pref: d.pref || 'growth' }); v.cash += raise; v.rounds.push(d.round); v.down = 1;
  if (ENV.vxSync) ENV.vxSync(A, v);
  v.secWin = { until: age(v) + SECONDARY.days, pre: r2(pre) }; // Fenster für einen Secondary-Verkauf an den neuen Investor
  addNews(`${v.name} sammelt ${fmtE(raise, 0)} ein (${d.name})`, 1, [], { cat: 'ma', sub: `${d.inv} führt die Runde an, Bewertung nach der Runde: ${fmtE(pre + raise, 0)}.` });
  note(A, `${d.name} abgeschlossen: +${fmtE(raise, 0)} in die Firmenkasse, Verwässerung ${fmt(dil * 100, 0)} %.`, 'tier');
}
export const hashS = t => { let h = 7; for (const c of String(t)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
export const execRival = v => { const x = I(v.rivals[0]); return x ? x.name : 'Ein Börsenkonzern'; };
export const negCtx = v => { const l = v.q[v.q.length - 1], p = v.q[v.q.length - 2]; return { pmf: v.pmf, cto: !!(v.execs && v.execs.cto), g: l && p && p.arr > 0 ? l.arr / p.arr - 1 : 0.3 }; };
function exit(A, v, price, x) {
  const mine = r2(price * founderPct(v)), pnl = r2(mine - v.invested), P = payee(A);
  P.cash += mine; P.realized += pnl; book(P, 'venture', mine, `Exit: ${v.name} an ${x ? x.name : 'Käufer'}`); if (P !== A) { ENV.dirty(P); if (ENV.unlink) ENV.unlink(A, 'v'); }
  if (ENV.vxExit) ENV.vxExit(A, v, price);
  if (ENV.vlSettle) ENV.vlSettle(A, v, 'exit'); // der Käufer übernimmt und tilgt die Bankkredite
  v.status = 'exited'; v.exitT = M.t; v.exitPrice = price; v.exitMine = mine;
  if (x) { x.padj = (x.padj || 0) + clamp(v.arr / (x.fin.rev * 4) * 0.5, 0, 0.2); addNews(`${x.name} übernimmt ${v.name} für ${fmtE(price, 0)}`, 1, [x.id], { cat: 'ma', sub: `${A.name} verkauft das Startup und erhält für den eigenen Anteil ${fmtE(mine, 0)}.` }); }
  note(A, `Exit! ${P !== A ? P.name + ' erhält' : 'Du erhältst'} ${fmtE(mine, 0)} für deinen Anteil an ${v.name}.`, 'tier'); ENV.event(A, 'exit'); ENV.dirty(A); return null;
}

/* ---------- Börsengang ---------- */
export function vIpoQuote(v, disc, float) {
  const V = valuation(v), N = VENTURE_SHARES, P = V * (1 - disc) * (1 + ((v.auth ?? 50) - 50) / 1000) / N, n = N * float / (1 - float), // Board-Autorität: bis ±5 % beim Emissionspreis
    raise = n * P * 0.97;
  const before = founderPct(v) * V * vstage(v).liq, after = founderPct(v) * N * P;
  return { V, P, n, raise, shares: N + n, mine: founderPct(v) * N, before, after, reval: after - before };
}
function ticker(name) {
  const base = name.toUpperCase().replace(/[^A-Z]/g, '').padEnd(4, 'X'); let t = base.slice(0, 4), i = 0;
  while (M.inst[t]) t = base.slice(0, 3) + String.fromCharCode(65 + (i++ % 26));
  return t;
}
export function vIpo(A, b) {
  const v = own(A); if (!v) return 'Kein Startup.';
  if (!M.isOpen) return 'Die Börsenglocke läutet nur zu Börsenzeiten.';
  if (v.stage < 3) return `Noch nicht börsenreif: nötig sind ${fmtE(VENTURE_STAGES[3].min, 0)} ARR und ${IPO_MIN_QUARTERS} abgeschlossene Quartale.`;
  if (b.band === 'aggr') { const e = voteErr(v, 'ipoAggr'); if (e) return e; }
  const band = BANDS[b.band] ? b.band : null, disc = band ? BANDS[band].disc : clamp(Number(b.disc), 0, 0.2), float = clamp(Number(b.float), 0.15, 0.4), lock = [30, 60, 90].includes(Number(b.lock)) ? Number(b.lock) : 60;
  const q = vIpoQuote(v, disc, float), m = vm(v), sens = Object.assign({}, SECTOR_SENS[m.sector], { rate: m.sens.rate, home: 'eu', exp: 0.4, sc: m.sens.tar * 0.6 });
  const last4 = v.q.slice(-4), ebitA = last4.reduce((s, r) => s + r.ebit, 0) * (4 / Math.max(1, last4.length));
  const id = ticker(v.name), x = addStock({ id, name: v.name, sector: m.sector, shares: q.shares, price: q.P, beta: m.hyper ? 1.4 : 1.1, vol: m.hyper ? 0.55 : 0.42, eps: ebitA * 0.75 / q.shares, sens, player: A.uid, desc: `${m.name}: ${m.sub}. Gegründet von ${A.name}.` });
  const hist = v.q.slice(-8).map((r, i, a) => ({ q: r.q, end: r.t, date: r.t, revE: i ? a[i - 1].rev * 1.05 : r.rev, rev: r.rev, epsE: (i ? a[i - 1].ebit : r.ebit) * 0.75 / q.shares, eps: r.ebit * 0.75 / q.shares, margin: r.rev > 0 ? r.ebit / r.rev : 0, guid: 'keep', verdict: 'inline', move: 0, sum: `Quartal als Startup (${r.q}).` }));
  const gQ = last4.length > 1 && last4[0].arr > 0 ? Math.pow(v.arr / last4[0].arr, 1 / (last4.length - 1)) - 1 : 0.1;
  x.fin = { g: clamp(gQ * 4, -0.2, 1.2), fy: 0, rev: v.arr / 4, eps: ebitA * 0.75 / 4 / q.shares, hist, next: 0, nq: 0, fv: 1 };
  scheduleReport(x); M.idsV = (M.idsV || 0) + 1; recomputeDerived();
  v.cash += q.raise; if (ENV.ipoMandate) v.cash -= ENV.ipoMandate(A, id, v.name, q.raise); v.status = 'public_listed'; v.listedId = id; v.ipoT = M.t; v.ipoP = q.P; v.ipoIx = M.inst.WELTIX ? M.inst.WELTIX.price : 0; v.lockUntil = addTradingDays(M.t, lock) + 8 * 3600000;
  const P = payee(A); // gehört das Startup einer Holding, landen die Gründeraktien in deren Depot
  P.pos[id] = { qty: q.mine, cost: r2(v.invested), t0: M.t, lock: v.lockUntil };
  if (ENV.vxIpo) ENV.vxIpo(A, v, id, VENTURE_SHARES); // Mitspieler-Anteile werden zu Aktien
  if (ENV.vlSettle) ENV.vlSettle(A, v, 'ipo'); // Bankkredite aus dem Emissionserlös tilgen
  book(P, 'reval', r2(q.reval), `Neubewertung durch Börsengang ${v.name}`); if (P !== A) { ENV.dirty(P); if (ENV.unlink) ENV.unlink(A, 'v'); }
  setWhy(x, `Börsengang zu ${fmt(q.P, 2)} €`, 0);
  addNews(`Börsengang: ${v.name} läutet die Glocke`, 1, [id], { cat: 'ma', sub: `${fmt(float * 100, 0)} % der Aktien gehen zu ${fmt(q.P, 2)} € an die Börse. Bewertung: ${fmtE(q.P * q.shares, 0)}. Gründer ${A.name} hält ${fmt(founderPct(v) * 100 * (1 - float), 1)} % und darf bis ${new Date(v.lockUntil).toISOString().slice(8, 10)}.${new Date(v.lockUntil).toISOString().slice(5, 7)}. nicht verkaufen (Lock-up).` });
  // Bookbuilding: Zeichnung und erster Handelstag hängen von Preisspanne, Produktstärke, Autorität und Marktlage ab
  const ix = M.inst.WELTIX, mkt = ix && ix.cD && ix.cD.length > 20 ? ix.price / ix.cD[ix.cD.length - 20][4] - 1 : 0;
  const bk = bookbuild(band || (disc >= 0.12 ? 'cons' : disc >= 0.05 ? 'fair' : 'aggr'), { pmf: v.pmf, auth: v.auth, mkt, hype: 0.03 * Math.min(5, (v.rel && v.rel.n) || 0) + tbOf(v, 'road') + 0.04 * (v.fame || 0) }, Math.random);
  if (bk.fill < 1) { const miss = r2(q.raise * (1 - bk.fill)); v.cash -= miss; }
  x.f *= Math.exp(bk.move); x.price = x.f; x.pc = q.P; setWhy(x, `${pct(bk.move, 1)} am ersten Handelstag (${bk.label})`, bk.move); recomputeDerived();
  v.ipoBook = { sub: Math.round(bk.sub * 100) / 100, move: Math.round(bk.move * 1000) / 1000, label: bk.label };
  addNews(`${v.name}: ${bk.label} – ${bk.sub >= 1 ? `${fmt(bk.sub, 1)}-fach überzeichnet` : `nur ${fmt(bk.sub * 100, 0)} % gezeichnet`}`, bk.move >= 0 ? 1 : -1, [id], { cat: 'ma', eff: bk.move, sub: `Die Aktie ${bk.move >= 0 ? 'steigt' : 'fällt'} am ersten Handelstag um ${fmt(Math.abs(bk.move) * 100, 1)} %.` });
  note(A, `Willkommen an der Börse! ${v.name} notiert als ${id} – ${bk.label}: ${bk.move >= 0 ? '+' : ''}${fmt(bk.move * 100, 1)} % am ersten Tag.`, 'tier'); ENV.event(A, 'ownipo'); ENV.dirty(A); return null;
}
// Quartalszahlen der börsennotierten Spieler-Firma: echte Zahlen aus der Simulation, Erwartung = eigene Guidance
ENV.ventReport = x => {
  let A = null; for (const B of ENV.accounts()) if (B.uid === x.player) { A = B; break; }
  const v = A && A.venture; if (!v || v.listedId !== x.id) return null;
  const c = v.cur, ebit = c.gross - c.opex - c.mkt - c.rd - c.capex, rev = c.rev, eps = ebit * 0.75 / x.shares + Math.abs(ebit * 0.75 / x.shares) * 0.5 * tbOf(v, 'ir'); // gute Investor Relations: weniger Überraschungen
  const revE = v.guid ? v.guid.rev : x.fin.rev * (1 + x.fin.g / 4), epsE = (v.guid ? v.guid.eps : (x.fin.eps || eps * 0.95)) * (1 + (v.anl || 0) * Math.sign(x.fin.eps || 1)); v.anl = 0; // Analyst Day verschiebt die Messlatte
  v.q.push({ q: qLabel(M.t - 45 * DAY), t: M.t, rev, gross: c.gross, ebit, arr: v.arr, cust: v.customers, newC: c.newC, churnC: c.churnC, cash: v.cash, gm: unit(v).gm, cac: unit(v).cac, ltv: unit(v).ltv, churn: unit(v).churn, pmf: v.pmf, share: vShare(v), board: v.board, val: x.price * x.shares, guid: v.guid || null });
  if (v.q.length > 12) v.q.shift();
  if (v.cash > 2 * v.arr && v.cash > 1e6) { const o = r2(v.cash * 0.005); v.cash -= o; chron(v, `Verwaltungsaufwand für hohe Barbestände: −${fmtE(o, 0)}.`, ''); } // aufgeblähte Kasse kostet
  v.qi++; v.cur = blankCur(); v.guid = null; v.shk = drawShock(v); v.fx = (v.fx || []).filter(e => e.until > v.qi); setBudget(v); // Budget je Quartal wie beim Board-Meeting (F&E für den Fokusbaum wächst mit)
  const u = unit(v); duel(A, v, u); rivalAI(A, v, u); government(A, v, u);
  ENV.dirty(A);
  return { rev, eps, revE, epsE, gap: valuation(v) / Math.max(1, x.price * x.shares) };
};
// Governance nach dem Börsengang: CEO-Entscheidungen nur mit mindestens 25 % eigenen Aktien
export const ceoStake = A => { const v = A.venture, x = v && I(v.listedId), p = x && A.pos[x.id]; return x && p ? p.qty / x.shares : 0; };
const govErr = A => ceoStake(A) < 0.25 ? `Als CEO brauchst du mindestens 25 % der Aktien (du hältst ${fmt(ceoStake(A) * 100, 1)} %).` : null;
// Solvenzsperre: keine Ausschüttung aus der Substanz, wenn das operative Geschäft Verluste schreibt und die Kasse knapp ist
export function solvencyErr(v) { const l4 = v.q.slice(-4), ebit = l4.reduce((s, r) => s + r.ebit, 0); return ebit < 0 && v.cash < burnM(v) * 6 ? 'Gesperrt: Das Unternehmen schreibt Verluste und die Kasse reicht keine zwei Quartale (Solvenzschutz).' : null; }
export function setGuidance(A, b) {
  const v = A.venture; if (!v || v.status !== 'public_listed') return 'Guidance gibt es erst nach dem Börsengang.'; { const g = govErr(A); if (g) return g; }
  const rev = Number(b.rev), eps = Number(b.eps); if (!(rev > 0) || !isFinite(eps)) return 'Bitte Umsatz und Gewinn je Aktie angeben.';
  v.guid = { rev, eps, t: M.t }; const x = I(v.listedId);
  if (x) addNews(`${v.name} gibt Prognose: ${fmtBig(rev)} € Umsatz im Quartal`, 0, [x.id], { cat: 'company', sub: `Gewinn je Aktie erwartet: ${fmt(eps, 2)} €. Die nächsten Zahlen werden an dieser Prognose gemessen.` });
  ENV.dirty(A); return null;
}
export function buyback(A, amt) {
  const v = A.venture; if (!v || v.status !== 'public_listed') return 'Nur für börsennotierte Unternehmen.'; const x = I(v.listedId); if (!x) return 'Aktie nicht gefunden.';
  if (!M.isOpen) return 'Rückkäufe laufen zu Börsenzeiten.'; { const g = govErr(A) || solvencyErr(v); if (g) return g; }
  amt = Number(amt); if (!(amt >= 1000)) return 'Mindestens 1.000 €.'; if (amt > v.cash) return `In der Firmenkasse sind ${fmtE(v.cash, 0)}.`;
  const p0 = x.price; applyTrade(x, 1, amt, true); const n = amt / ((p0 + x.price) / 2); x.shares -= n; v.cash -= amt; recomputeDerived();
  addNews(`${v.name} kauft eigene Aktien für ${fmtE(amt, 0)} zurück`, 1, [x.id], { cat: 'company', sub: 'Weniger Aktien bedeuten mehr Gewinn je Aktie – Aktionäre profitieren.' });
  note(A, `Rückkauf: ${fmt(n, 0)} Aktien eingezogen.`, 'up'); ENV.dirty(A); return null;
}
export function dividend(A, amt) {
  const v = A.venture; if (!v || v.status !== 'public_listed') return 'Nur für börsennotierte Unternehmen.'; const x = I(v.listedId); if (!x) return 'Aktie nicht gefunden.'; { const g = govErr(A) || solvencyErr(v); if (g) return g; }
  amt = Number(amt); if (!(amt >= 1000)) return 'Mindestens 1.000 €.'; if (amt > v.cash) return `In der Firmenkasse sind ${fmtE(v.cash, 0)}.`;
  v.cash -= amt; payDividend(x, amt / x.shares, 'Sonderdividende');
  note(A, `Sonderdividende über ${fmtE(amt, 0)} beschlossen – auch du erhältst deinen Anteil.`, 'div'); ENV.dirty(A); return null;
}
export function ventureReset(A) { const v = A.venture; if (!v || (v.status !== 'failed' && v.status !== 'exited')) return 'Erst nach Insolvenz oder Exit möglich.'; A.venture = null; ENV.dirty(A); return null; }

/* ---------- Deep Work: Minigame „Lastspitze“ → Fokus-Splitter (10 = 1 Fokus) ----------
   Rohwert je Runde = min(12, Score / 90). Gutschrift = Rohwert × (1 − heute verdient / 50) × Vertrauensstufe:
   weiche Abnahme statt harter Rundengrenze (Tag nähert sich 5 Fokus, Woche höchstens 25). Aus Deep Work darf der Fokus
   bis zu 5 über das Maximum steigen (Überstunden). Wer viel spielt (ab 30 Splittern am Tag), braucht ein höheres Vertrauen. */
export const MGR = { div: 90, rawMax: 12, day: 50, week: 250, over: 5, full: 0.75, half: 0.4, strict: 30, strictTrust: 0.9 };
const MG_BN = { saas: 'digital', b2c: 'digital', fintech: 'fintech', deeptech: 'deeptech', cleantech: 'cleantech', biotech: 'biotech' };
export const mgModel = v => MG_BN[v && v.model] || 'digital';
export const focusCap = v => focusMax(v) + MGR.over;
// Stand von heute/dieser Woche (ohne zu verändern) – für Anzeige und Gutschrift
export function mgToday(v) {
  const m = (v && v.mg) || {}, d = dayStart(M.t), w = weekStart(M.t);
  return { e: m.d === d ? m.e || 0 : 0, n: m.d === d ? m.n || 0 : 0, we: m.w === w ? m.we || 0 : 0, b: m.b || 0, best: m.best || 0, h: m.h || [], fl: m.fl || [] };
}
export function mgCanStart(A) {
  const v = live(A); if (!v) return 'Deep Work gibt es nur für ein aktives Unternehmen.'; migrate(v);
  return null;
}
export function mgApply(A, r) {
  const v = live(A); if (!v) return null; migrate(v);
  const T = mgToday(v), m = v.mg = Object.assign(v.mg || {}, { d: dayStart(M.t), w: weekStart(M.t), e: T.e, n: T.n, we: T.we });
  const hist = (m.h || []).slice(-20), sorted = [...hist].sort((a, b) => a - b), p90 = sorted.length ? sorted[Math.floor(sorted.length * 0.9)] : 0;
  let trust = r.trust; const why = [...(r.why || [])];
  if (hist.length >= 5 && r.score > Math.max(500, 1.6 * p90)) { trust *= 0.8; why.push('Weit über deinen bisherigen Runden'); }
  const strict = m.e >= MGR.strict, tf = trust >= (strict ? MGR.strictTrust : MGR.full) ? 1 : trust >= MGR.half ? 0.5 : 0;
  const raw = Math.min(MGR.rawMax, r.score / MGR.div);
  let cr = raw * Math.max(0, 1 - m.e / MGR.day) * tf; cr = Math.max(0, Math.min(cr, MGR.day - m.e, MGR.week - m.we)); cr = Math.round(cr * 100) / 100;
  m.e += cr; m.we += cr; m.n++; m.b = (m.b || 0) + cr;
  const whole = Math.floor(m.b / 10 + 1e-9), room = Math.max(0, Math.floor(focusCap(v) - (v.focus || 0))), add = Math.min(whole, room);
  v.focus = (v.focus || 0) + add; m.b = Math.round((m.b - whole * 10) * 100) / 100; const lost = whole - add;
  m.h = hist.concat(r.score).slice(-20); m.best = Math.max(m.best || 0, r.score); m.runs = (m.runs || 0) + 1;
  if (tf < 1 && why.length) { m.fl = (m.fl || []).concat({ t: M.t, s: r.score, tr: Math.round(trust * 100) / 100, why: why.slice(0, 3) }).slice(-10); m.flags = (m.flags || 0) + 1; }
  if (add) chron(v, `Deep Work: +${add} Fokus erspielt (${r.score} Punkte).`, 'up');
  ENV.dirty(A);
  return { score: r.score, reason: r.reason, sec: r.sec, raw: Math.round(raw * 100) / 100, cr, add, lost, tf, strict, why: tf < 1 ? why : [], e: m.e, we: m.we, b: m.b, best: m.best, focus: v.focus, cap: focusCap(v) };
}
