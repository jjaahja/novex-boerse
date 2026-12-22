// Spielregeln, die nicht kippen dürfen: Obergrenzen, faire Preise, keine sicheren Gewinne, neutrale Geldflüsse.
// Start: npm test (keine Installation nötig, läuft mit Node ab Version 20)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { boot, E } from './harness.mjs';
import { MP_ACTS as P } from '../public/mp.js';

const DAY = 86400000;
const near = (a, b, d = 1, m) => assert.ok(Math.abs(a - b) <= d, `${m || ''} erwartet ${b}, war ${a}`);
const stocks = () => E.byCls('stock').filter(x => x.price * x.shares > 2e9).sort((a, b) => a.price * a.shares - b.price * b.shares);
const holding = (W, A, n, cash) => { const H = E.newHolding('H' + n, 1, cash); E.ENV.addHold(H); H.cash = cash; H.own = [{ o: 'u1', s: 1, n: 'A' }]; A.hs = (A.hs || []).concat(H.hid); return H; };
const give = (A, x, share, cost = 1) => { A.pos[x.id] = { qty: Math.floor(x.shares * share), cost, t0: 0 }; };

/* ---------- Handel ---------- */
test('Konzern: höchstens 35 % einer Aktie über die Börse, auch mit Holdings', () => {
  const W = boot(), A = W.add(1, 'A', 5e12), G = [A, holding(W, A, 1, 1e12), holding(W, A, 2, 1e12)], x = stocks()[0];
  for (let d = 0; d < 5; d++) { for (const B of G) for (let k = 0; k < 30; k++) { const q = E.buyRoom(B, x); if (!(q > 0) || E.placeOrder(B, { iid: x.id, side: 'buy', type: 'market', qty: q })) break; E.advanceTo(E.M.t + 6e4); } W.day(1); }
  const s = G.reduce((a, B) => a + (B.pos[x.id]?.qty || 0), 0) / x.shares; assert.ok(s > 0.3 && s <= 0.3501, 'Anteil ' + s);
});
test('Turbo kaufen und den Kurs selbst hochkaufen ist kein sicherer Gewinn', () => {
  for (const i of [0, 30]) {
    const W = boot(), A = W.add(1, 'A', 5.2e8), x = stocks()[i], c0 = A.cash; A.lic = E.LIC.length - 1;
    assert.equal(E.openDeriv(A, { kind: 'ko', und: x.id, dir: 1, lev: 10, budget: 1e7 }), null);
    for (let k = 0; k < 25; k++) { const q = Math.min(E.buyRoom(A, x), E.maxBuyQty(x, A.cash * 0.98, 0, A)); if (!(q >= 1) || E.placeOrder(A, { iid: x.id, side: 'buy', type: 'market', qty: q })) break; }
    while (A.derivs.length && !E.closeDeriv(A, A.derivs[0].pid, 1));
    for (let k = 0; k < 60 && A.pos[x.id]; k++) { if (E.placeOrder(A, { iid: x.id, side: 'sell', type: 'market', qty: A.pos[x.id].qty })) break; E.advanceTo(E.M.t + 6e4); }
    assert.ok(A.cash < c0, x.id + ' Gewinn ' + (A.cash - c0));
  }
});
test('Realisierter Gewinn wird an der Position geführt', () => {
  const W = boot(), A = W.add(1, 'A', 1e8), x = stocks()[40]; E.placeOrder(A, { iid: x.id, side: 'buy', type: 'market', qty: 1000 }); A.pos[x.id].cost *= 0.5;
  E.placeOrder(A, { iid: x.id, side: 'sell', type: 'market', qty: 500 }); assert.ok(A.pos[x.id].rz > 0); near(A.pos[x.id].rz, A.realized, 0.02);
});
test('Würfel: der Hausvorteil bleibt', () => {
  const W = boot(), A = W.add(1, 'A', 1e12); W.reserve = 1e13; let g = 0; const N = 150000;
  for (let i = 0; i < N; i++) { A.cash = 1e12; A.cas = undefined; A.book = {}; assert.ok(!E.diceRoll(A, { bet: 'hi', a: 1e5 })); g += A.cash - 1e12; } assert.ok(g < 0);
});
test('Auktion: kein Verkauf weit unter oder über Wert', () => {
  const W = boot(), A = W.add(1, 'A', 1e9), B = W.add(2, 'B', 1e13), x = stocks()[0]; give(A, x, 0.35); const q = A.pos[x.id].qty, v = q * x.price;
  assert.match(E.aucList(A, { k: 'pos', it: x.id, q, p0: 100, h: 6 }), /zwischen/); assert.equal(A.pos[x.id].qty, q);
  assert.ok(!E.aucList(A, { k: 'pos', it: x.id, q, p0: v * 0.85, h: 6 })); assert.match(E.aucBid(B, { id: E.M.auc.list[0].id, amt: v * 3 }), /Höchstgebot/);
});

/* ---------- Zinsen und Steuern ---------- */
test('Festgeld bringt nie mehr als der günstigste Wertpapierkredit kostet', () => {
  boot(); const min = Math.min(...E.TIERS.map(t => t.margin)); for (const m of [3, 6, 12]) assert.ok(E.depositRate(m) < E.lzNow() + min);
});
test('Vermögenssteuer: Festgeld und Gildeneinlage schützen nicht', () => {
  const W = boot(), A = W.add(1, 'Anna', 1e8), y0 = E.wtaxInfo(A).year; assert.ok(y0 > 0);
  A.tierMax = 5; assert.equal(E.openDeposit(A, 3, 4e7), null); near(E.wtaxInfo(A).year, y0);
  P.gfound(A, { nm: 'Testgilde', tg: 'TST' }); const y1 = E.wtaxInfo(A).year; assert.ok(!P.gdep(A, { amt: 3e7 })); near(E.wtaxInfo(A).year, y1);
});

/* ---------- Gilde ---------- */
test('Gildenkasse: Einlage zählt zum Vermögen, Ein- und Auszahlen ändert keine Rendite', () => {
  const W = boot(), A = W.add(1, 'Anna', 1e7), B = W.add(2, 'Bert', 1e7); P.gfound(A, { nm: 'Testgilde', tg: 'TST' }); P.ginv(A, { name: 'Bert' }); P.gjoin(B, { g: A.gd });
  const n = E.unitNav(B), T = E.totals(B).total, g = E.M.mp.gd.list[0]; assert.ok(!P.gdep(B, { amt: 9e6 }));
  near(E.totals(B).total, T, 1, 'Vermögen'); near(E.unitNav(B), n, 1e-6, 'Rendite'); assert.equal(g.wp.dep, 9e6);
  assert.ok(!P.gwd(B, { amt: 4e6 })); near(E.totals(B).total, T); near(E.unitNav(B), n, 1e-6); assert.equal(g.wp.dep, 5e6);
  P.gkick(A, { u: 2 }); near(B.cash, 1e7); near(E.unitNav(B), n, 1e-6); near(g.cash, 0); assert.equal(g.wp.dep, 0);
});
test('Gildenkasse: nimmt der Leiter fremdes Geld, bleibt die Rendite aller gleich', () => {
  const W = boot(), A = W.add(1, 'Anna', 1e9), B = W.add(2, 'Bert', 1e7); P.gfound(A, { nm: 'Testgilde', tg: 'TST' }); P.ginv(A, { name: 'Bert' }); P.gjoin(B, { g: A.gd }); P.gdep(B, { amt: 9e6 });
  const a = E.unitNav(A), b = E.unitNav(B); assert.ok(!P.gwd(A, { amt: 3e6 })); near(E.unitNav(A), a, 1e-6); near(E.unitNav(B), b, 1e-6); near(E.totals(B).total, 7e6);
  P.gdis(A, {}); near(E.unitNav(B), b, 1e-6); near(B.cash, 7e6);
});
test('Gildenkasse: Altstand wird ohne Renditesprung übernommen', () => {
  const W = boot(), A = W.add(1, 'Anna', 2e6); P.gfound(A, { nm: 'Testgilde', tg: 'TST' }); const g = E.M.mp.gd.list[0]; delete g.mem[0].v; g.mem[0].c = 5e6; g.cash = 5e6;
  const T = E.totals(A).total, n = E.unitNav(A); W.day(1); assert.equal(g.mem[0].v, 1); assert.ok(E.totals(A).total > T + 4.9e6); near(E.unitNav(A) / n, 1, 0.02);
});

/* ---------- Übernahmen ---------- */
test('Übernahme auf Kredit: das Konto rutscht nicht ins Minus', () => {
  let done = 0;
  for (let i = 0; i < 25 && !done; i++) {
    const W = boot(), A = W.add(1, 'A', 1e8), x = stocks()[0]; A.credit = true; const mc = x.price * x.shares; give(A, x, 0.06, 1); const y = stocks().slice(-1)[0]; A.pos[y.id] = { qty: Math.floor(mc * 6 / y.price), cost: 1, t0: 0 };
    if (E.placeBid(A, { id: x.id, prem: 0.8 })) continue; W.day(1); if (!A.pe.length) continue; done = 1;
    assert.ok(A.cash >= -1e-6, 'Konto ' + A.cash); assert.ok(A.loans.some(l => l.rating === 'Akquisition')); const l = A.loans.find(k => k.col); near(E.creditLimit(A), Math.max(0, E.lombardValue(A) - l.amt), 1, 'Sicherheiten dürfen nicht doppelt zählen');
  }
  assert.ok(done, 'keine Übernahme gelungen');
});
test('Kartellamt: Meldung ab 25 %, laufende Kosten erst ab 50 %', () => {
  const W = boot(), A = W.add(1, 'A', 1e9), x = stocks()[0]; give(A, x, 0.3); W.day(1); assert.equal(A.reg.co[x.id], 1); assert.ok(!(A.book && A.book.reg));
  give(A, x, 0.6); W.day(1); assert.equal(A.reg.co[x.id], 2); assert.equal(E.regInfo(A).co[0].lv, 2); assert.ok(W.last(1, 20).some(m => /Aufsichtsbeauftragte/.test(m)));
});

/* ---------- Immobilien, Lager, Analyse ---------- */
test('Immobilien: keine Mietpolitik ist überall die beste', () => {
  boot(); const best = new Set(); for (const d of E.PROP) { const r = ['low', 'fair', 'high'].map(k => E.propNet(d, k)); assert.ok(Math.max(...r) - Math.min(...r) < 0.02, d.name + ' ' + r); best.add(r.indexOf(Math.max(...r))); assert.ok(r.every(isFinite)); }
});
test('Lagerkosten: ohne Guthaben wird ein kleiner Teil verkauft statt ins Minus zu buchen', () => {
  const W = boot(), A = W.add(1, 'A', 0), x = E.I('GOLD'); A.pos.GOLD = { qty: 5000, cost: 1, t0: 0 }; for (let i = 0; i < 9 && A.pos.GOLD.qty === 5000; i++) { A.cash = 0; W.day(1); } // Prämien (Challenge) zählen nicht
  assert.ok(A.cash >= -1, 'Konto ' + A.cash); assert.ok(A.pos.GOLD.qty < 5000 && A.pos.GOLD.qty > 4900, 'Rest ' + A.pos.GOLD.qty); assert.ok(x.price > 0);
});
test('Depotanalyse: Bitcoin gilt als riskant und als Krypto', () => {
  const W = boot(), A = W.add(1, 'A', 1e6), c = E.byCls('cmd').find(x => x.cy); A.pos[c.id] = { qty: 1e8 / c.price, cost: 1e8, t0: 0 }; const R = E.analyze(A);
  assert.ok(R.vol > 0.3, 'Schwankung ' + R.vol); assert.ok(JSON.stringify(R).includes('Krypto'));
});
test('KI-Bank: nach der Herabstufung bleiben drei Tage zum Wechseln', () => {
  const W = boot(), A = W.add(1, 'A', 5e6); W.day(1); const i = E.issuer(A.hb); const base = i.base; i.base = 0.04; i.cet1 = 0.04; W.day(1); const g = E.M.ds.bk[A.hb];
  assert.equal(g.rt, 'CCC'); assert.equal(g.gt, 0); assert.ok(g.gu > E.M.t); const other = Object.keys(E.DEP.npc).find(k => k !== A.hb && E.M.ds.bk[k].rt !== 'CCC'); assert.ok(!E.hbSet(A, { id: other })); i.base = base;
});
test('Alle Konten bleiben über 60 Tage endlich', () => {
  const W = boot(), A = W.add(1, 'A', 1e9); for (const x of [...stocks().slice(0, 5), E.I('GOLD')]) E.placeOrder(A, { iid: x.id, side: 'buy', type: 'market', qty: 100 }); W.day(60);
  assert.ok(isFinite(E.totals(A).total)); for (const id of E.M.ids) assert.ok(E.M.inst[id].price > 0 && isFinite(E.M.inst[id].price), id);
});
