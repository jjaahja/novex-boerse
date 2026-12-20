// NOVEX Börse – Spielbare Zentralbank: Inhaber einer Bank im Rang „Systembank“ dürfen vor der nächsten Zinssitzung
// Anhörungen führen (billig, kleine Wirkung) und lobbyieren (teuer, größere Wirkung, mit Entdeckungsrisiko).
// Die Wirkung verschiebt nur die tatsächliche Entscheidung (ENV.cbPlay.shift in events.js cbDecision), nicht die öffentliche Erwartung M.cb.p –
// der Markt wird also überrascht. Gesamtwirkung höchstens ±15 Prozentpunkte, alles ist in M.mp.cbl öffentlich sichtbar. Kosten sind eine Senke.
import { M, ENV, hook, addNews, book, clamp, r2, fmt, fmtE, DAY } from './engine.js';
import * as BK from './bank.js';
import { MP_ACTS, mpPub, byUid, isPlayer, charge, scaled, can, logTo } from './mp.js';

export const CBP = { hear: { w: 0.04, pct: 0.001, floor: 200000, nm: 'Anhörung' }, lobby: { w: 0.08, pct: 0.004, floor: 1500000, nm: 'Lobbying', caught: 0.25, fine: 3, rep: 8 }, step: 0.5, cap: 0.15, closeH: 1 };
const CB = () => { const m = mpPub(); if (!m.cbl) m.cbl = { t: 0, acts: [], last: null }; return m.cbl; };
hook('init', () => { CB(); });
export const eligible = A => { const k = A && A.bk; return !!(isPlayer(A) && k && !k.dead && BK.rankIdx && BK.RANKS && BK.rankIdx(k) >= BK.RANKS.length - 1); };
// aktuelle Sitzung: bei neuem Termin (M.cb.next) beginnt die Liste von vorn
function sess() { const C = CB(), n = M.cb && M.cb.next || 0; if (C.t !== n) { finalize(C); C.t = n; C.acts = []; } return C; }
export const netShift = C => clamp(C.acts.filter(a => !a.out).reduce((s, a) => s + (a.d === 'up' ? a.w : a.d === 'down' ? -a.w : 0), 0), -CBP.cap, CBP.cap);
export const costOf = (A, kind) => { const C = sess(); return r2(scaled(A, CBP[kind].pct, CBP[kind].floor, 3e7) * (1 + CBP.step * C.acts.filter(a => !a.out).length)); };
function act(A, b, kind) {
  if (!eligible(A)) return 'Nur Inhaber einer Bank im Rang „Systembank“ dürfen bei der Zentralbank vorsprechen.';
  const C = sess(), d = String(b.d); if (!['up', 'hold', 'down'].includes(d)) return 'Wähle: Erhöhung, Halten oder Senkung.';
  if (!M.cb || !M.cb.next || M.cb.next - M.t < CBP.closeH * 3600000) return 'Die Sitzung steht unmittelbar bevor – die Tagesordnung ist geschlossen.';
  if (C.acts.some(a => a.u === A.uid && a.k === kind)) return `Du hattest in dieser Sitzung schon eine ${CBP[kind].nm}.`;
  const cost = costOf(A, kind); if (!can(A, cost)) return `Die ${CBP[kind].nm} kostet ${fmtE(cost, 0)}.`;
  charge(A, cost, 'fee', `${CBP[kind].nm} Zentralbank`);
  const e = { u: A.uid, nm: A.bk.nm || A.name, k: kind, d, w: CBP[kind].w, t: M.t, c: cost, out: 0 }; C.acts.push(e);
  const lab = { up: 'für höhere Zinsen', hold: 'für unveränderte Zinsen', down: 'für niedrigere Zinsen' }[d];
  if (kind === 'lobby' && Math.random() < CBP.lobby.caught) {
    e.out = 1; const fine = charge(A, cost * CBP.lobby.fine, 'fee', 'Bußgeld Lobbying'); A.bk.rep = clamp((A.bk.rep || 0) - CBP.lobby.rep, 0, 100);
    addNews(`Lobbying-Skandal: ${e.nm} wollte die Zentralbank beeinflussen`, -1, [], { cat: 'macro', sub: `Die Einflussnahme ${lab} ist aufgeflogen und wirkungslos. Bußgeld und Ruf-Abzug für ${e.nm}.` });
    ENV.note(A, `Lobbying aufgeflogen: Bußgeld ${fmtE(fine, 0)}, Ruf −${CBP.lobby.rep}. Keine Wirkung auf die Zinsentscheidung.`, 'dn', 'risk');
  } else {
    addNews(`${e.nm}: ${kind === 'hear' ? 'Anhörung bei der Zentralbank' : 'Lobbyisten bei der Zentralbank'} ${lab}`, 0, [], { cat: 'macro', sub: `Die Zentralbank berücksichtigt die Stimme einer Systembank – die Wirkung auf die nächste Entscheidung ist begrenzt (höchstens ±${fmt(CBP.cap * 100, 0)} Prozentpunkte).` });
    ENV.note(A, `${CBP[kind].nm} ${lab} eingereicht (${fmtE(cost, 0)}). Wirkung auf die nächste Entscheidung: ca. ${fmt(CBP[kind].w * 100, 0)} Prozentpunkte.`, 'up', 'info');
  }
  ENV.dirty(A); return null;
}
// Wahrscheinlichkeiten für die Entscheidung verschieben (Erwartung bleibt unverändert)
function shift(p) {
  const C = sess(), s = netShift(C), q = { up: p.up, hold: p.hold, down: p.down };
  const holdAct = C.acts.filter(a => !a.out && a.d === 'hold').reduce((t, a) => t + a.w * 2, 0);
  if (holdAct > 0) { const m = Math.min(holdAct, q.up + q.down), f = (q.up + q.down) > 0 ? m / (q.up + q.down) : 0; q.hold += m; q.up -= q.up * f; q.down -= q.down * f; }
  if (s > 0) { const a = Math.min(s, q.down), r = Math.min(s - a, q.hold); q.down -= a; q.hold -= r; q.up += a + r; }
  else if (s < 0) { const a = Math.min(-s, q.up), r = Math.min(-s - a, q.hold); q.up -= a; q.hold -= r; q.down += a + r; }
  return q;
}
ENV.cbPlay = { shift };
// Nach der Entscheidung: Sitzung abschließen, Ergebnis festhalten
function finalize(C) {
  const l = M.cb && M.cb.last; if (!C.t || !l || l.t < C.t - 6 * 3600000 || !C.acts.length) return;
  const acts = C.acts.filter(a => !a.out); C.last = { t: l.t, d: l.d, acts: C.acts.map(a => [a.nm, a.k, a.d, a.out]), s: +netShift(C).toFixed(3) };
  for (const a of acts) { const A = byUid(a.u); if (A) { const ok = (a.d === 'up' && l.d > 0) || (a.d === 'down' && l.d < 0) || (a.d === 'hold' && l.d === 0); ENV.note(A, `Zinsentscheid: ${l.d > 0 ? 'Erhöhung' : l.d < 0 ? 'Senkung' : 'unverändert'} – deine ${CBP[a.k].nm} ${ok ? 'lag auf der Linie der Entscheidung.' : 'ging in die Gegenrichtung.'}`, ok ? 'up' : '', 'info'); ENV.dirty(A); } }
}
hook('open', () => { if (M.mp && M.mp.cbl) sess(); });
Object.assign(MP_ACTS, { cbhear: (A, b) => act(A, b, 'hear'), cblobby: (A, b) => act(A, b, 'lobby') });
