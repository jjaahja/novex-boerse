// NOVEX Börse – Aktivisten und Wirtschaftsspionage.
// Aktivisten: Wer mindestens 1 % an einer Aktie hält, startet eine Kampagne (Ausschüttung oder Neuaufstellung). Mitaktionäre (Aktionärsregister holders.js) schließen sich an.
// Nach 5 Tagen entscheidet die Hauptversammlung – je größer der gemeinsame Anteil, desto besser die Chance. Kosten sind weg, Scheitern drückt den Kurs.
// Spionage: gegen das Startup eines Mitspielers (Einblick oder Abwerben). Die Compliance-Abteilung des Ziels (A.mx.cl, Stufe 0–4) senkt die Erfolgschance
// und erhöht die Entdeckungschance. Wer erwischt wird, zahlt Strafe und fällt der Aufsicht auf (Score aus watch.js).
// Öffentlich: M.mp.ac = { seq, camps: [Kampagne], cd, log }.
import { M, ENV, hook, I, addNews, setWhy, recomputeDerived, totals, clamp, r2, gauss, fmt, fmtE, DAY, dayStart } from './engine.js';
import { holdersOf } from './holders.js';
import { shareOf } from './ma.js';
import { watchOf } from './watch.js';
import { MP_ACTS, mpPub, mpSec, byName, byUid, isPlayer, mx, charge, scaled, can, logTo } from './mp.js';

export const ACT = { minShare: 0.01, days: 5, costPct: 0.005, costFloor: 250000, costCap: 2e8, jump: 0.005, join: 50000, joinMin: 0.002, max: 4, cool: 21 * DAY, kinds: { div: 'Höhere Ausschüttung', reorg: 'Neuaufstellung' }, pillMinus: 0.15 };
export const SPY = { intel: { nm: 'Einblick', pct: 0.001, floor: 150000, p: 0.8, caught: 0.2 }, poach: { nm: 'Abwerben', pct: 0.004, floor: 600000, p: 0.6, caught: 0.4 }, perLvP: 0.18, perLvC: 0.12, failFine: 1, failScore: 20, cool: DAY, perTarget: 2, week: 7 * DAY, keep: 8,
  lv: [250000, 600000, 1500000, 4000000], lvMax: 4 };
const AC = () => { const m = mpPub(); if (!m.ac) m.ac = {}; const a = m.ac; if (!a.seq) a.seq = 1; if (!a.camps) a.camps = []; if (!a.cd) a.cd = {}; if (!a.log) a.log = []; return a; };
hook('init', () => { AC(); });
const note = (A, msg, tone) => { if (A) { ENV.note(A, msg, tone || '', 'info'); ENV.dirty(A); } };
const listed = x => !!x && x.cls === 'stock' && !x.delisted && M.ids.includes(x.id) && (x.hold === undefined || x.hold === null);

/* ---------- Aktivisten ---------- */
export const campShare = (c, x) => { let s = 0; for (const u of [c.by, ...c.sup]) { const A = byUid(u); if (A) s += shareOf(A, x); } return s; };
export const campChance = (c, x) => { const def = ENV.defense && ENV.defense.pillOn && ENV.defense.pillOn(x.id) ? ACT.pillMinus : 0; return clamp(0.2 + 2.2 * campShare(c, x) + 0.04 * c.sup.length - def, 0.1, 0.8); };
function start(A, b) {
  const x = I(String(b.id)), D = AC(); if (!listed(x)) return 'Dieses Unternehmen ist nicht (mehr) an der Börse.'; if (!isPlayer(A)) return 'Nur Spieler.';
  const k = String(b.k); if (!ACT.kinds[k]) return 'Unbekannte Forderung.';
  if (shareOf(A, x) < ACT.minShare) return `Aktivisten brauchen mindestens ${fmt(ACT.minShare * 100, 0)} % der Aktien (du hast ${fmt(shareOf(A, x) * 100, 2)} %).`;
  if (D.camps.some(c => c.by === A.uid)) return 'Du führst schon eine Kampagne.'; if (D.camps.some(c => c.id === x.id)) return 'Gegen dieses Unternehmen läuft schon eine Kampagne.';
  if (D.camps.length >= ACT.max) return `Höchstens ${ACT.max} Kampagnen gleichzeitig.`; if (D.cd[x.id] > M.t) return 'Nach einer Kampagne gilt eine Sperre von 21 Tagen für dieses Unternehmen.';
  const cost = r2(Math.min(ACT.costCap, Math.max(ACT.costFloor, ACT.costPct * shareOf(A, x) * x.shares * x.price))); if (!can(A, cost)) return `Die Kampagne kostet ${fmtE(cost, 0)} (Anwälte, PR, Stimmrechtsberater).`;
  charge(A, cost, 'fee', `Aktivisten-Kampagne ${x.name}`);
  const w = ENV.srv ? (mpSec().wx || (mpSec().wx = {})) : null; if (w) (w[x.id] = w[x.id] || []).push(String(A.uid)); // Aufsicht: Initiator ist ausgenommen
  const c = { n: D.seq++, id: x.id, by: A.uid, bn: A.name, k, t0: M.t, t1: M.t + ACT.days * DAY, sup: [], p0: x.price };
  D.camps.push(c); logTo(D.log, `${A.name} gegen ${x.name}: ${ACT.kinds[k]}`);
  x.f *= Math.exp(ACT.jump); x.price = x.f * Math.exp(x.tr || 0); setWhy(x, `+${fmt(ACT.jump * 100, 1)} % nach Aktivisten-Einstieg von ${A.name}`, ACT.jump); recomputeDerived();
  addNews(`Aktivist ${A.name} fordert bei ${x.name}: ${ACT.kinds[k]}`, 1, [x.id], { cat: 'ma', eff: ACT.jump, sub: `${A.name} hält ${fmt(shareOf(A, x) * 100, 1)} % und startet eine Kampagne. Weitere Aktionäre können sich anschließen. Die Hauptversammlung entscheidet in ${ACT.days} Tagen.` });
  for (const h of holdersOf(x, A)) if (h.B && !h.bank) note(h.B, `${A.name} startet eine Aktivisten-Kampagne bei ${x.name} (${ACT.kinds[k]}). Du kannst dich unter „Machtspiele → Aktivisten“ anschließen.`, 'up');
  note(A, `Kampagne gegen ${x.name} gestartet (Kosten ${fmtE(cost, 0)}). Entscheidung am ${new Date(c.t1).toISOString().slice(8, 10)}.${new Date(c.t1).toISOString().slice(5, 7)}.`, 'up'); return null;
}
function joinCamp(A, b) {
  const D = AC(), c = D.camps.find(k => k.n === Number(b.n)); if (!c) return 'Kampagne nicht gefunden.'; const x = I(c.id);
  if (c.by === A.uid || c.sup.includes(A.uid)) return 'Du bist schon dabei.'; if (shareOf(A, x) < ACT.joinMin) return `Du brauchst mindestens ${fmt(ACT.joinMin * 100, 1)} % der Aktien.`;
  if (!can(A, ACT.join)) return `Beitritt kostet ${fmtE(ACT.join, 0)}.`; charge(A, ACT.join, 'fee', `Kampagne ${x.name}`); c.sup.push(A.uid);
  note(byUid(c.by), `${A.name} schließt sich deiner Kampagne bei ${x.name} an (${fmt(shareOf(A, x) * 100, 2)} %).`, 'up'); note(A, `Du unterstützt die Kampagne bei ${x.name}.`, 'up'); return null;
}
hook('open', () => {
  const D = M.mp && M.mp.ac; if (!D) return;
  for (const c of [...D.camps]) {
    if (M.t < c.t1) continue; D.camps.splice(D.camps.indexOf(c), 1); const x = I(c.id), A = byUid(c.by); D.cd[c.id] = M.t + ACT.cool; if (!listed(x)) continue;
    const small = A ? shareOf(A, x) < ACT.minShare : true, p = small ? 0 : campChance(c, x), ok = !small && Math.random() < p;
    const j = ok ? (c.k === 'reorg' ? 0.04 + Math.abs(gauss()) * 0.03 : 0.025 + Math.abs(gauss()) * 0.015) : -(c.k === 'reorg' ? 0.08 : 0.045) - Math.abs(gauss()) * 0.01;
    x.f *= Math.exp(j); x.price = x.f * Math.exp(x.tr || 0); setWhy(x, `${j > 0 ? '+' : ''}${fmt(j * 100, 1)} % nach Hauptversammlung`, j);
    if (ok && c.k === 'div') x.gov = { pay: 'div', by: c.bn, t: M.t }; recomputeDerived();
    addNews(ok ? `Hauptversammlung ${x.name}: Aktivist ${c.bn} setzt sich durch` : `Hauptversammlung ${x.name}: Aktivist ${c.bn} scheitert`, ok ? 1 : -1, [x.id], { cat: 'company', eff: j, sub: small ? 'Der Aktivist hatte seinen Anteil zu weit abgebaut.' : `Gemeinsamer Anteil ${fmt(campShare(c, x) * 100, 1)} % mit ${c.sup.length} Mitstreitern (Chance ${fmt(p * 100, 0)} %). ${ok ? (c.k === 'div' ? 'Die Dividende wird erhöht.' : 'Der Konzern wird neu aufgestellt.') : 'Die Mehrheit stimmt dagegen.'}` });
    logTo(D.log, `${x.name}: ${c.bn} ${ok ? 'erfolgreich' : 'gescheitert'}`); for (const u of [c.by, ...c.sup]) note(byUid(u), `Kampagne bei ${x.name}: ${ok ? 'durchgesetzt' : 'gescheitert'} (Kurs ${j > 0 ? '+' : ''}${fmt(j * 100, 1)} %).`, ok ? 'tier' : 'dn');
  }
  for (const id in D.cd) if (D.cd[id] <= M.t) delete D.cd[id];
});

/* ---------- Spionage & Compliance ---------- */
export const hasStartup = A => !!(A && A.venture && (A.venture.status === 'private_startup' || A.venture.status === 'public_listed'));
export const spyCost = (A, k) => scaled(A, SPY[k].pct, SPY[k].floor, 2e7);
export const spyChance = (T, k) => clamp(SPY[k].p - SPY.perLvP * mx(T).cl, 0.08, 0.95);
export const catchChance = (T, k) => clamp(SPY[k].caught + SPY.perLvC * mx(T).cl, 0, 0.95);
function spy(A, b) {
  const T = byName(b.to), k = String(b.k); if (!SPY[k]) return 'Unbekannte Operation.'; if (!T || T.uid === A.uid || !isPlayer(T)) return 'Mitspieler nicht gefunden.'; if (!hasStartup(T)) return `${T.name} führt kein Startup.`;
  const m = mx(A), d = dayStart(M.t); m.spy = (m.spy || []).filter(s => M.t - s.t < SPY.week);
  if (m.spy.some(s => dayStart(s.t) === d)) return 'Eine Operation pro Tag.'; if (m.spy.filter(s => s.u === T.uid).length >= SPY.perTarget) return `Gegen ${T.name} höchstens ${SPY.perTarget} Operationen pro Woche.`;
  const cost = spyCost(A, k); if (!can(A, cost)) return `Die Operation kostet ${fmtE(cost, 0)} (Detekteien, Berater).`; charge(A, cost, 'fee', `Wirtschaftsspionage (${SPY[k].nm})`);
  m.spy.push({ t: M.t, u: T.uid }); const v = T.venture, ok = Math.random() < spyChance(T, k);
  if (!ok) { const pen = charge(A, cost * SPY.failFine, 'fee', 'Strafe Wirtschaftsspionage'); const W = watchOf(A); W.s = clamp(W.s + SPY.failScore, 0, 120);
    note(A, `Spionage gegen ${T.name} aufgeflogen: Strafe ${fmtE(pen, 0)}, Aufsichts-Score +${SPY.failScore}.`, 'dn'); note(T, `Wirtschaftsspionage abgewehrt: Spuren führen zu ${A.name}.`, 'up');
    addNews(`Spionage-Versuch gegen ${v.name} aufgeflogen`, 0, [], { cat: 'startup', sub: `Die Spur führt zu ${A.name}.` }); ENV.dirty(A); return null; }
  if (k === 'intel') { m.intel = { u: T.uid, nm: T.name, v: v.name, t: M.t, st: v.stage, arr: r2(v.arr || 0), cash: r2(v.cash || 0), cu: Math.round(v.customers || 0), pmf: +(v.pmf || 0).toFixed(2), q: +(v.quality || 0).toFixed(2) };
    note(A, `Einblick in ${v.name}: Umsatz (ARR) ${fmtE(v.arr || 0, 0)}, Kasse ${fmtE(v.cash || 0, 0)}, ${Math.round(v.customers || 0)} Kunden, Product-Market-Fit ${fmt((v.pmf || 0) * 100, 0)} %.`, 'up'); }
  else { v.pmf = Math.max(0.05, (v.pmf || 0) - 0.02); note(A, `Abwerbung bei ${v.name} gelungen: deren Product-Market-Fit sinkt spürbar.`, 'up'); note(T, `Unruhe bei ${v.name}: Mitarbeiter wurden abgeworben (Product-Market-Fit −2 Punkte).`, 'dn'); }
  if (Math.random() < catchChance(T, k)) { note(T, `Datenabfluss bei ${v.name} entdeckt – die Spur führt zu ${A.name}.`, 'dn'); note(A, `Deine Operation gegen ${T.name} wurde nachträglich entdeckt.`, 'dn'); const W = watchOf(A); W.s = clamp(W.s + 10, 0, 120); }
  ENV.dirty(A); ENV.dirty(T); return null;
}
function compliance(A) {
  const m = mx(A); if (m.cl >= SPY.lvMax) return 'Die Compliance-Abteilung ist schon voll ausgebaut.'; const cost = SPY.lv[m.cl]; if (!can(A, cost)) return `Stufe ${m.cl + 1} kostet ${fmtE(cost, 0)}.`;
  charge(A, cost, 'fee', `Compliance-Abteilung Stufe ${m.cl + 1}`); m.cl++; note(A, `Compliance-Abteilung Stufe ${m.cl}: Spionage gegen dich gelingt seltener und fliegt häufiger auf.`, 'up'); return null;
}
Object.assign(MP_ACTS, { acamp: start, ajoin: joinCamp, aspy: spy, acomp: compliance });
