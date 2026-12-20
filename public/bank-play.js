// NOVEX – Meine Bank, Spielebene: stündliche Bilanz (14 Teilschritte je Handelstag), Live-Tagesbilanz und Ticker,
// Bank-Ereignisse mit Entscheidung, Ränge, Wochenziele und die Bank-Liga. Alles O(1) je Bank und Stunde.
import { M, hook, ENV, clamp, fmt, fmtE, fmtBig, r2, dayStart, weekStart, minuteOfDay, OPEN_MIN, addNews, pick } from './engine.js';
import { bankDay, BK_SLICES, RANKS, rankIdx, rankOf, assets, cet1Ratio, nim, BANK } from './bank.js';

/* ---------- Stündliche Teilschritte ---------- */
const sliceNow = () => Math.max(0, Math.min(BK_SLICES, Math.floor((minuteOfDay(M.t) - OPEN_MIN) / 60)));
const live = A => A.bk && !A.bk.dead;
// Spielstände ohne Teilschritt-Zustand: Der heutige Tag gilt als gerechnet (die alte Eröffnung hat ihn vollständig gerechnet)
function sliceInit(k) { if (k.sd === undefined) { k.sd = dayStart(M.t); k.sl = BK_SLICES; k.hp = k.hp || []; } }
function slice(A, k) {
  const p = bankDay(A, 1 / BK_SLICES); k.sl = (k.sl || 0) + 1; if (!live(A)) return;
  (k.hp = k.hp || []).push(r2(p)); if (k.hp.length > BK_SLICES) k.hp.shift();
  const b = k.lb || {}, h = 8 + k.sl; // Stunde (Ende des Teilschritts, 08:00 + sl)
  tick(k, `${h - 1}–${h} Uhr: Ergebnis`, p);
  if (b.loss > Math.max(100000, 0.3 * Math.abs((b.ii || 0) - (b.ie || 0)))) tick(k, 'Kreditausfälle', -b.loss);
  else if (Math.abs(b.dD || 0) > k.dep * 0.004) tick(k, b.dD > 0 ? 'Neue Einlagen' : 'Einlagen abgezogen', b.dD, 1);
  else if ((b.dL || 0) > k.cet1 * 0.01) tick(k, 'Neue Kredite vergeben', b.dL, 1);
  events(A, k); goals(A, k); rankUp(A, k);
}
// Ticker: [Zeit, Text, Betrag, Volumen statt Ergebnis]
function tick(k, m, v, vol) { (k.tk = k.tk || []).unshift([M.t, m, r2(v), vol ? 1 : 0]); if (k.tk.length > 8) k.tk.length = 8; }
function sliceTo(A, k, n) { let c = 0; while ((k.sl || 0) < n && live(A)) { slice(A, k); c++; } return c; }
hook('step', () => {
  const today = dayStart(M.t), n = sliceNow(); if (!n) return; let any = 0;
  for (const A of ENV.accounts()) { const k = A.bk; if (!live(A)) continue; sliceInit(k); if (k.sd === today && (k.sl || 0) < n && sliceTo(A, k, n)) { ENV.dirty(A); any = 1; } }
  if (any) ligaLive();
});
hook('close', () => {
  const today = dayStart(M.t); let any = 0;
  for (const A of ENV.accounts()) { const k = A.bk; if (!live(A)) continue; sliceInit(k); if (k.sd === today && sliceTo(A, k, BK_SLICES)) { ENV.dirty(A); any = 1; } }
  if (any) ligaLive();
});

/* ---------- Bank-Ereignisse: Entscheidungskarten ---------- */
const pct = (k, f) => Math.max(1e6, Math.round(k.cet1 * f / 1000) * 1000);
const cost = (k, x) => { k.cet1 -= x; k.cbRes -= x; k.wk.p -= x; };
const gain = (k, x) => { k.cet1 += x; k.cbRes += x; k.wk.p += x; };
const rep = (k, d) => { k.rep = clamp(k.rep + d, 0, 100); };
export const BKEV = {
  kredit: { t: 'Großkunde will einen Kredit', mk: k => ({ a: pct(k, 1.5) }), d: e => `Ein Industriekonzern fragt ${fmtE(e.a, 0)} an – gutes Geschäft, aber ein Klumpenrisiko.`, def: 1,
    o: [{ l: 'Voll vergeben (High Yield)', fx: 'Kredite +, Zinsertrag +, Ausfallrisiko +, Ruf +1', run: (A, k, e) => { k.hy += e.a; k.dep += e.a * 0.85; k.cbRes += e.a * 0.85 - e.a; rep(k, 1); return `Kredit über ${fmtE(e.a, 0)} vergeben.`; } },
      { l: 'Nur gegen Sicherheiten', fx: 'Halber Kredit, sicheres Geschäft', run: (A, k, e) => { k.ig += e.a / 2; k.dep += e.a * 0.425; k.cbRes += e.a * 0.425 - e.a / 2; return `Besicherter Kredit über ${fmtE(e.a / 2, 0)} vergeben.`; } },
      { l: 'Ablehnen', fx: 'Ruf −2', run: (A, k) => { rep(k, -2); return 'Der Kunde geht zur Konkurrenz – das spricht sich herum.'; } }] },
  aufsicht: { t: 'Die Bankenaufsicht kündigt eine Prüfung an', mk: k => ({ a: pct(k, 0.003), f: pct(k, 0.015) }), d: e => 'Die Prüfer wollen Kapital, Risiken und Liquidität sehen.', def: 1,
    o: [{ l: 'Externe Berater holen', fx: e => `Kosten ${fmtE(e.a, 0)}, Ruf +2`, run: (A, k, e) => { cost(k, e.a); rep(k, 2); return 'Die Prüfung verläuft reibungslos.'; } },
      { l: 'Selbst vorbereiten', fx: e => `Bei CET1 unter 12 %: Bußgeld ${fmtE(e.f, 0)} und Ruf −4`, run: (A, k, e) => { if (cet1Ratio(k) < 0.12) { cost(k, e.f); rep(k, -4); return `Mängel gefunden: Bußgeld ${fmtE(e.f, 0)}.`; } rep(k, 1); return 'Keine Beanstandungen – Ruf +1.'; } }] },
  hack: { t: 'Hackerangriff auf das Online-Banking', mk: k => ({ a: pct(k, 0.004) }), d: e => 'Kunden melden seltsame Überweisungen. Jede Stunde zählt.', def: 1,
    o: [{ l: 'Sicherheitsfirma beauftragen', fx: e => `Kosten ${fmtE(e.a, 0)}, Ruf +1`, run: (A, k, e) => { cost(k, e.a); rep(k, 1); return 'Angriff abgewehrt, die Kunden sind beruhigt.'; } },
      { l: 'Intern lösen', fx: 'Halbe Chance: Ruf −6 und 3 % der Einlagen weg', run: (A, k) => { if (Math.random() < 0.5) { const out = k.dep * 0.03; k.dep -= out; k.cbRes -= out; rep(k, -6); return `Daten abgeflossen – Kunden ziehen ${fmtE(out, 0)} ab.`; } return 'Glück gehabt: Das eigene Team stopft die Lücke.'; } }] },
  trader: { t: 'Dein Top-Händler will zur Konkurrenz', mk: k => ({ a: pct(k, 0.002) }), d: e => 'Er kennt eure besten Kunden.', def: 1,
    o: [{ l: 'Bonus zahlen', fx: e => `Kosten ${fmtE(e.a, 0)}, Ruf +1`, run: (A, k, e) => { cost(k, e.a); rep(k, 1); return 'Er bleibt – und bringt einen neuen Großkunden mit.'; } },
      { l: 'Gehen lassen', fx: 'Ruf −2, vielleicht gehen Kunden mit', run: (A, k) => { rep(k, -2); if (Math.random() < 0.3) { const out = k.dep * 0.02; k.dep -= out; k.cbRes -= out; return `Er nimmt Kunden mit: ${fmtE(out, 0)} Einlagen weg.`; } return 'Er geht allein.'; } }] },
  geruecht: { t: 'Ein Influencer verbreitet ein Gerücht über deine Bank', mk: k => ({ a: pct(k, 0.001) }), d: e => '„Die ist doch pleite!“ – der Beitrag geht viral.', def: 1,
    o: [{ l: 'Öffentlich dementieren', fx: e => `Kosten ${fmtE(e.a, 0)}, Ruf +1`, run: (A, k, e) => { cost(k, e.a); rep(k, 1); k.rumor = 0; return 'Das Dementi wirkt, die Kunden bleiben.'; } },
      { l: 'Ignorieren', fx: 'Einen Tag lang Bank-Run-Gefahr', run: (A, k) => { k.rumor = M.t + 86400000; return 'Das Gerücht hält sich – Vorsicht vor einem Bank Run.'; } }] },
  fusion: { t: 'Eine kleine Sparkasse sucht einen Käufer', mk: k => ({ a: pct(k, 0.15) }), d: e => `Du übernimmst ihre Kunden: ${fmtBig(e.a * 6)} € Einlagen und ${fmtBig(e.a * 5)} € Kredite. Die Integration kostet ${fmtE(e.a * 0.1, 0)}.`, def: 1,
    o: [{ l: 'Kaufen', fx: e => `Bilanz wächst, Kosten ${fmtE(e.a * 0.1, 0)}, Ruf +2`, run: (A, k, e) => { k.dep += e.a * 6; k.ig += e.a * 5; k.cbRes += e.a * 1; cost(k, e.a * 0.1); rep(k, 2); return 'Übernahme abgeschlossen – deine Bank wächst.'; } },
      { l: 'Ablehnen', fx: 'Nichts passiert', run: () => 'Die Sparkasse geht an einen Wettbewerber.' }] },
  zins: { t: 'Die Treasury schlägt eine Zinswette vor', mk: k => ({ a: pct(k, 0.02) }), d: e => `Einsatz ${fmtE(e.a, 0)}: Gewinn oder Verlust in gleicher Höhe.`, def: 1,
    o: [{ l: 'Wette eingehen (55 %)', fx: e => `±${fmtE(e.a, 0)}`, run: (A, k, e) => { if (Math.random() < 0.55) { gain(k, e.a); return `Volltreffer: +${fmtE(e.a, 0)}.`; } cost(k, e.a); return `Daneben: −${fmtE(e.a, 0)}.`; } },
      { l: 'Ablehnen', fx: 'Kein Risiko', run: () => 'Die Treasury bleibt neutral positioniert.' }] },
  spende: { t: 'Das Stadtfest sucht einen Hauptsponsor', mk: k => ({ a: pct(k, 0.001) }), d: e => 'Großes Banner, viele Besucher.', def: 1,
    o: [{ l: 'Sponsern', fx: e => `Kosten ${fmtE(e.a, 0)}, Ruf +3`, run: (A, k, e) => { cost(k, e.a); rep(k, 3); return 'Die Stadt feiert mit deiner Bank – Ruf +3.'; } },
      { l: 'Nicht dieses Jahr', fx: 'Nichts passiert', run: () => 'Ein Konkurrent springt ein.' }] }
};
export const BKEV_CFG = { p: 0.07, max: 2, ttl: 6 * 3600000 };
function events(A, k) {
  const L = k.ev = k.ev || [];
  for (const e of L.filter(e => M.t >= e.until)) decide(A, k, e, BKEV[e.k] ? BKEV[e.k].def : 0, true);
  if (L.length >= BKEV_CFG.max || Math.random() >= BKEV_CFG.p) return;
  const key = pick(Object.keys(BKEV).filter(x => !L.some(e => e.k === x))), D = BKEV[key]; if (!D) return;
  const e = Object.assign({ i: (k.evs = (k.evs || 0) + 1), k: key, t: M.t, until: M.t + BKEV_CFG.ttl }, D.mk(k)); L.push(e);
  ENV.note(A, `${k.nm}: ${D.t} – bitte entscheiden (Bank → Bilanz & Zinsen).`, 'info');
}
function decide(A, k, e, o, auto) {
  const D = BKEV[e.k]; k.ev = (k.ev || []).filter(x => x !== e); if (!D || !D.o[o]) return 'Unbekannte Option.';
  const msg = D.o[o].run(A, k, e); k.evn = (k.evn || 0) + 1; tick(k, `${D.t}: ${D.o[o].l}`, 0);
  ENV.note(A, `${k.nm}: ${auto ? 'Frist abgelaufen – ' : ''}${D.o[o].l}. ${msg}`, auto ? 'dn' : 'info'); ENV.dirty(A); return null;
}
export function bankDecide(A, b) {
  const k = A.bk; if (!k || k.dead) return 'Keine Bank.'; const e = (k.ev || []).find(x => x.i === Number(b.i)); if (!e) return 'Dieses Ereignis ist schon entschieden.';
  return decide(A, k, e, Number(b.o), false);
}

/* ---------- Wochenziele ---------- */
const rw = k => Math.max(2.5e6, Math.round(k.cet1 * 0.005 / 1000) * 1000);
export const GOALS = {
  pf: { n: g => `Wochengewinn ≥ ${fmtE(g.tgt, 0)}`, mk: k => ({ tgt: Math.max(2e6, Math.round(k.cet1 * 0.012 / 1000) * 1000) }), p: (k, g) => (k.wk.p || 0) / g.tgt },
  nim: { n: g => `Zinsmarge mindestens ${fmt(g.tgt * 100, 1)} %`, mk: k => ({ tgt: Math.ceil(Math.max(0.018, nim(k) + 0.002) * 1000) / 1000 }), p: (k, g) => nim(k) / g.tgt },
  dep: { n: () => 'Einlagen um 5 % steigern', mk: k => ({ base: k.dep }), p: (k, g) => (k.dep / Math.max(1, g.base) - 1) / 0.05 },
  res: { n: () => '2 Research-Treffer', mk: k => ({ base: (k.acc && k.acc.hit) || 0 }), p: (k, g) => (((k.acc && k.acc.hit) || 0) - g.base) / 2 },
  rep: { n: () => 'Ruf um 3 Punkte steigern', mk: k => ({ base: k.rep }), p: (k, g) => (k.rep - g.base) / 3 },
  cet: { n: g => `CET1-Quote mindestens ${fmt(g.tgt * 100, 0)} %`, mk: k => ({ tgt: Math.ceil(Math.max(0.14, cet1Ratio(k) + 0.01) * 100) / 100 }), p: (k, g) => cet1Ratio(k) / g.tgt, need: k => cet1Ratio(k) < 0.16 },
  ev: { n: () => '2 Bank-Ereignisse entscheiden', mk: k => ({ base: k.evn || 0 }), p: (k, g) => ((k.evn || 0) - g.base) / 2 },
  lev: { n: g => `Spread-Ertrag aus Hebelprodukten ≥ ${fmtE(g.tgt, 0)}`, mk: k => ({ base: k.dxInc || 0, tgt: 500000 }), p: (k, g) => ((k.dxInc || 0) - g.base) / g.tgt }
};
function goals(A, k) {
  const wk = weekStart(M.t);
  if (!k.goal || k.goal.wk !== wk) { const keys = Object.keys(GOALS).filter(x => !GOALS[x].need || GOALS[x].need(k)), list = [];
    while (list.length < 3 && keys.length) { const x = keys.splice(Math.floor(Math.random() * keys.length), 1)[0]; list.push(Object.assign({ k: x, done: 0 }, GOALS[x].mk(k))); }
    k.goal = { wk, list }; }
  for (const g of k.goal.list) { if (g.done) continue; const G = GOALS[g.k]; if (G && G.p(k, g) >= 1) { g.done = M.t; const r = rw(k); gain(k, r); rep(k, 2);
    tick(k, `Wochenziel geschafft: ${G.n(g)}`, r); ENV.note(A, `${k.nm}: Wochenziel „${G.n(g)}“ geschafft – +${fmtE(r, 0)} Kernkapital, Ruf +2.`, 'up'); } }
}
export const goalProg = (k, g) => { const G = GOALS[g.k]; return G ? clamp(g.done ? 1 : G.p(k, g), 0, 1) : 0; };
export const goalName = g => GOALS[g.k] ? GOALS[g.k].n(g) : g.k;

/* ---------- Ränge ---------- */
function rankUp(A, k) {
  const r = rankIdx(k); if (k.rk === undefined) { k.rk = r; return; } if (r <= k.rk) return; k.rk = r; const R = RANKS[r];
  ENV.note(A, `${k.nm} steigt auf zur ${R.nm}! ${R.desk || R.etf ? `Neu: ${[R.desk ? `${R.desk} Desk-Produkte mehr` : '', R.etf ? `${R.etf} ETF mehr` : ''].filter(Boolean).join(', ')}.` : 'Mehr Ansehen bei Kunden und Aufsicht.'}`, 'tier');
  addNews(`${k.nm} ist jetzt eine ${R.nm}`, 1, [], { cat: 'company', sub: `Bilanzsumme ${fmtBig(assets(k))} €, Ruf ${Math.round(k.rep)}.` });
}
// Fortschritt zum nächsten Rang (0–1, beide Bedingungen; die schwächere zählt)
export function rankNext(k) {
  const i = rankIdx(k), N = RANKS[i + 1]; if (!N) return null;
  const a = clamp(assets(k) / N.a, 0, 1), r = clamp(k.rep / N.rep, 0, 1); return { nm: N.nm, a: N.a, rep: N.rep, p: Math.min(a, r), pa: a, pr: r };
}

/* ---------- Bank-Liga: Wochen-Eigenkapitalrendite, Prämien zum Wochenwechsel ---------- */
export const LIGA = { prize: [25000000, 10000000, 5000000], min: 2 };
function rowOf(A, p) { const k = A.bk; return { nm: k.nm, pl: A.name, roe: k.cet1 > 0 ? r2(p / k.cet1 * 1e4) / 1e4 : 0, p: r2(p), rk: RANKS[rankIdx(k)].nm }; }
function ligaLive() { const L = M.bkLg = M.bkLg || { wk: weekStart(M.t) }; const rows = []; for (const A of ENV.accounts()) if (live(A)) rows.push(rowOf(A, A.bk.wk.p || 0)); L.live = rows.sort((a, b) => b.roe - a.roe).slice(0, 8); L.n = rows.length; }
hook('open', () => {
  const wk = weekStart(M.t); if (M.bkLg && M.bkLg.wk === wk) return;
  const prev = M.bkLg; M.bkLg = { wk, last: prev ? prev.last || null : null };
  if (prev) { // abgelaufene Woche: Wochengewinn steht nach dem Wochenwechsel in k.pnl (letzter Eintrag)
    const rows = []; for (const A of ENV.accounts()) { const k = A.bk; if (!live(A) || k.wk.k !== wk || !(k.pnl || []).length || k.t0 >= prev.wk) continue; rows.push(Object.assign(rowOf(A, k.pnl[k.pnl.length - 1]), { uid: A.uid })); }
    rows.sort((a, b) => b.roe - a.roe);
    if (rows.length >= LIGA.min) rows.slice(0, 3).forEach((r, i) => { const A = [...ENV.accounts()].find(q => q.uid === r.uid); r.pz = LIGA.prize[i]; if (A && ENV.reward) ENV.reward(A, LIGA.prize[i], `Bank-Liga Platz ${i + 1}`); });
    for (const r of rows) { const A = [...ENV.accounts()].find(q => q.uid === r.uid), i = rows.indexOf(r); if (A) ENV.note(A, `Bank-Liga: ${r.nm} wird ${i + 1}. von ${rows.length} (Eigenkapitalrendite ${fmt(r.roe * 100, 2)} % in der Woche)${r.pz ? ` – Prämie ${fmtE(r.pz, 0)}` : ''}.`, i < 3 && r.pz ? 'up' : 'info'); }
    if (rows.length) M.bkLg.last = { wk: prev.wk, rows: rows.slice(0, 5).map(({ uid, ...r }) => r) };
    if (rows.length >= LIGA.min) addNews(`Bank-Liga: ${rows[0].nm} ist Bank der Woche`, 1, [], { cat: 'company', sub: `Eigenkapitalrendite ${fmt(rows[0].roe * 100, 2)} % in einer Woche.` });
  }
  ligaLive();
});
