// NOVEX Börse – Insiderhandel-Aufsicht & Whistleblower.
// Große Aktien-Orders landen kurz in einem geheimen Ring (M.sec.mp.wt). Kommt dann eine Ankündigung (Quartalszahlen, Politik, M&A, große Unternehmensnachricht)
// in Richtung der Order, entsteht ein Verdachtsfall (A.mx.w.c). Die Aufsicht entdeckt Fälle nur mit Wahrscheinlichkeit – oder ein Mitspieler meldet sie.
// Gewicht: Großaktionäre (Meldeschwellen MS_LEVELS aus holders.js) gelten als Insider und wiegen schwerer.
// Aufsichts-Score A.mx.w.s (0–120, baut sich täglich ab): ab 40 Bußgeld, ab 80 Handelsstopp (A.halt, von engine.js durchgesetzt).
// Whistleblower: Meldung kostet ein Pfand; stimmt sie, bekommt der Melder 35 % des Bußgelds, sonst ist das Pfand weg (3 Fehlmeldungen = Sperre).
import { M, ENV, hook, I, addNews, book, totals, dayStart, clamp, r2, fmt, fmtE, DAY } from './engine.js';
import { MS_LEVELS } from './holders.js';
import { MP_ACTS, mpSec, byName, byUid, isPlayer, mx, charge, scaled, can, ownerOf } from './mp.js';

export const WATCH = { minAmt: 50000, minPct: 0.01, ring: 3 * DAY, ringMax: 30, fineMin: 100000, fineNw: 0.005, fineCase: 0.25, case: 30, find: 0.25, caseTtl: 14 * DAY, decay: 3, s1: 40, s2: 80, halt: 2 * DAY,
  cats: { earn: 0.025, politics: 0.02, ma: 0.03, company: 0.05 }, rewardPct: 0.35, bond: 0.001, bondMin: 25000, wrong: 3, ban: 7 * DAY, tip: 40 };
export const watchOf = A => mx(A).w;
export const secState = s => s >= WATCH.s2 ? ['Handelsstopp-Gefahr', 'dn'] : s >= WATCH.s1 ? ['im Visier der Aufsicht', 'dn'] : s >= 15 ? ['erhöht', 'amb'] : ['unauffällig', 'up'];
const ring = () => { const s = mpSec(); return s.wt || (s.wt = {}); };
const note = (A, msg, tone) => { if (A) { ENV.note(A, msg, tone || '', 'risk'); ENV.dirty(A); } };

// Orders aufzeichnen (nur Server, nur Aktien, nur nennenswerte Größen)
hook('trade', (A, x, side, qty, px, amt) => {
  if (!ENV.srv || !x || x.cls !== 'stock' || !(amt > 0)) return;
  const P = ownerOf(A); if (!P) return; const nw = Math.max(1, totals(A).total);
  if (amt < Math.max(WATCH.minAmt, WATCH.minPct * nw)) return;
  const r = ring(), L = r[x.id] || (r[x.id] = []); L.push([P.uid, M.t, r2(side === 'buy' ? amt : -amt), +(amt / nw).toFixed(4)]);
  while (L.length && (M.t - L[0][1] > WATCH.ring || L.length > WATCH.ringMax)) L.shift();
});
const insiderW = (P, x) => { let q = 0; for (const B of ENV.accounts()) if (String(B.uid) === String(P.uid) || (B.kind === 'hold' && String(B.gf) === String(P.uid))) q += B.pos && B.pos[x.id] ? B.pos[x.id].qty : 0; const s = x.shares > 0 ? q / x.shares : 0; return s >= MS_LEVELS[3] ? 1.5 : s >= MS_LEVELS[1] ? 1 : s >= MS_LEVELS[0] ? 0.7 : 0.4; };

// Ankündigung → Orders davor prüfen
hook('news', n => {
  if (!ENV.srv || !n || n.rumor || n.eff === null || n.eff === undefined) return; const th = WATCH.cats[n.cat]; if (!th || Math.abs(n.eff) < th) return;
  const r = ring(), wx = mpSec().wx || {};
  for (const id of (n.ids || []).slice(0, 6)) {
    const x = I(id), L = r[id]; if (!x || x.cls !== 'stock' || !L || !L.length) continue;
    const ex = (wx[id] || []).map(String);
    for (const e of L) {
      if (n.t - e[1] > WATCH.ring || n.t < e[1] || ex.includes(String(e[0])) || Math.sign(e[2]) !== Math.sign(n.eff)) continue;
      const P = byUid(e[0]); if (!P || !isPlayer(P)) continue; const W = watchOf(P);
      if (W.c.some(c => c.id === id && c.t === e[1])) continue;
      const w = insiderW(P, x) * Math.min(1, Math.abs(n.eff) / 0.08) * Math.min(1, e[3] / 0.05) * (n.t - e[1] < DAY ? 1 : 0.6);
      if (w < 0.08) continue;
      W.c.push({ id, nm: x.name, t: e[1], a: Math.abs(e[2]), e: +n.eff.toFixed(4), pts: Math.round(WATCH.case * w), st: 0, k: n.cat }); if (W.c.length > 12) W.c.shift(); ENV.dirty(P);
    }
  }
});

// Fall aus einem anderen Modul (z. B. Vorauslaufen eigener Ratings, bank.js): p = Entdeckung je Tag, fx = Bußgeld als Vielfaches des Vorteils
ENV.watchCase = (A, c) => { const P = ownerOf(A) || A; if (!P || !isPlayer(P)) return; const W = watchOf(P); W.c.push(c); if (W.c.length > 12) W.c.shift(); ENV.dirty(P); };

/* ---------- Ahndung ---------- */
function punish(P, c, why) {
  const W = watchOf(P); c.st = 1; W.s = clamp(W.s + c.pts, 0, 120); const nw = Math.max(0, totals(P).total);
  let txt = `Aufsicht: Verdacht auf Insiderhandel bei ${c.nm} (${why}).`, fine = 0;
  if (W.s >= WATCH.s1) {
    fine = r2(Math.max(WATCH.fineMin, WATCH.fineNw * nw, (c.fx || WATCH.fineCase) * c.a * Math.abs(c.e))); fine = Math.min(fine, Math.max(0, P.cash) + Math.max(0, nw * 0.2));
    P.cash -= fine; book(P, 'fee', -fine, `Bußgeld Insiderhandel ${c.nm}`); if (ENV.fee) ENV.fee(fine); txt += ` Bußgeld: ${fmtE(fine, 0)}.`;
    addNews(`Finanzaufsicht verhängt Bußgeld gegen ${P.name}`, 0, [c.id], { cat: 'market', sub: `Verdacht auf Insiderhandel bei ${c.nm}: Orders kurz vor der Ankündigung. Bußgeld ${fmtE(fine, 0)}.` });
  }
  if (W.s >= WATCH.s2) { P.halt = M.t + WATCH.halt; P.haltWhy = 'Insider-Verdacht'; W.s = 50; W.h = (W.h || 0) + 1; txt += ' Handelsstopp für 2 Tage.'; }
  W.f = r2(W.f + fine); note(P, txt, 'dn'); return fine;
}
// Täglich: Fälle entdecken (Aufsicht), Score abbauen, alte Fälle löschen
hook('open', () => {
  if (!ENV.srv) return; const r = ring();
  for (const id in r) { r[id] = r[id].filter(e => M.t - e[1] <= WATCH.ring); if (!r[id].length) delete r[id]; }
  for (const P of ENV.accounts()) {
    if (!isPlayer(P) || !P.mx || !P.mx.w) continue; const W = P.mx.w; let ch = false;
    for (const c of W.c) if (!c.st && Math.random() < (c.p || WATCH.find)) { punish(P, c, 'Routineprüfung'); ch = true; }
    const n0 = W.c.length; W.c = W.c.filter(c => M.t - c.t < WATCH.caseTtl); if (W.c.length !== n0) ch = true;
    if (W.s > 0) { W.s = Math.max(0, W.s - WATCH.decay); ch = true; } if (ch) ENV.dirty(P);
  }
});

/* ---------- Whistleblower ---------- */
function report(A, b) {
  if (!isPlayer(A)) return 'Nur Spieler melden.'; const W = watchOf(A);
  if (W.ban > M.t) return 'Du bist für Meldungen gesperrt (zu viele unbegründete Hinweise).';
  const T = byName(b.name), x = I(String(b.id)); if (!T || T.uid === A.uid) return 'Mitspieler nicht gefunden.'; if (!x || x.cls !== 'stock') return 'Bitte eine Aktie angeben.';
  const d = dayStart(M.t); if (W.d === d) return 'Eine Meldung pro Tag.';
  const bond = scaled(A, WATCH.bond, WATCH.bondMin, 5e6); if (!can(A, bond)) return `Das Pfand für die Meldung beträgt ${fmtE(bond, 0)}.`;
  W.d = d;
  const c = (watchOf(T).c || []).find(k => k.id === x.id && k.st < 2);
  if (!c) { charge(A, bond, 'fee', `Pfand Hinweisgeber ${x.name}`); W.fr = (W.fr || 0) + 1; let t = `Deine Meldung gegen ${T.name} zu ${x.name} war unbegründet: Das Pfand (${fmtE(bond, 0)}) ist verfallen.`; if (W.fr % WATCH.wrong === 0) { W.ban = M.t + WATCH.ban; t += ' Nach drei Fehlmeldungen bist du eine Woche gesperrt.'; } note(A, t, 'dn'); ENV.dirty(A); return null; }
  if (c.st === 0) watchOf(T).s = clamp(watchOf(T).s + WATCH.tip, 0, 120); // bestätigter Hinweis: Fall sofort entscheidungsreif
  const fine = c.st === 0 ? punish(T, c, `Hinweis von ${A.name}`) : 0; c.st = 2; if (c.st === 2 && fine === 0) { const W2 = watchOf(T); W2.s = clamp(W2.s + 10, 0, 120); }
  const rew = r2(fine * WATCH.rewardPct); if (rew > 0 && ENV.reward) ENV.reward(A, rew, `Belohnung Hinweisgeber (${T.name})`);
  note(A, `Hinweis bestätigt: ${T.name} wurde bei ${x.name} belangt.${rew > 0 ? ` Belohnung ${fmtE(rew, 0)} (${fmt(WATCH.rewardPct * 100, 0)} % des Bußgelds).` : ''}`, 'tier'); ENV.dirty(A); ENV.dirty(T); return null;
}
Object.assign(MP_ACTS, { wbrep: report });
