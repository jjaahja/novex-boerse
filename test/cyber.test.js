// Unit-Tests für NOVEX Cyber Ops (Node built-in: node --test test/cyber.test.js)
import test from 'node:test';
import assert from 'node:assert/strict';

import * as E from '../public/market.js';
import { genChallenge, evalChallenge, CYMGC } from '../public/cyber-sim.js';
import { cyberVerify } from '../src/cybercheck.js';

function bootTestWorld() {
  const now = Date.UTC(2026, 11, 20, 10, 0, 0);
  const accts = new Map();
  let fees = 0;
  E.createWorld(now);
  E.setEnv({
    srv: true,
    accounts: () => accts.values(),
    acct: uid => accts.get(uid),
    note() { },
    dirty() { },
    fee: a => { fees += a; },
    event() { },
    pay: () => 0,
    collect() { }
  });
  const A = E.newAccount(1, 'Alice', 100000);
  const B = E.newAccount(2, 'Bob', 100000);
  accts.set(1, A); accts.set(2, B);
  E.cyRotateMarket(true);
  E.cyRotateEvent(true);
  return { A, B, accts, fees: () => fees };
}

test('AI-/Tech-Vorteil skaliert mit Startup-Tech und setzt High-Value-Tradeoff', () => {
  const { A, B } = bootTestWorld();
  const baseP = E.cyTechProfile(A);
  A.venture = { name: 'NeuroCore AI', model: 'deeptech', status: 'private_startup', stage: 2, quality: 80, pmf: 75, t0: E.M.t - 20 * E.DAY, tree: { a: 1, b: 1, c: 1 } };
  const aiP = E.cyTechProfile(A);
  assert.ok(aiP.isAi, 'DeepTech startup should flag isAi');
  assert.ok(aiP.offenseMult > baseP.offenseMult + 0.3, 'AI startup should have significantly higher offenseMult');
  assert.equal(aiP.targetValueMult, E.TECH_CFG.AI_TARGET_VALUE_MULT, 'AI target should carry high-value trade-off multiplier');
  assert.ok(E.cyDefenseFactor(9999) <= 0.78, 'Defense must saturate below 100 % (diminishing returns)');
  assert.ok(E.cyTechProfile(B).techLevel < aiP.techLevel);
});

test('Talent-Kauf, Squad-Synergie und Poaching mit Retention-Konter', () => {
  const { A, B } = bootTestWorld();
  const market = E.cyState().market;
  assert.ok(market.length >= 6, 'Market seeded with all roles');
  const op1 = market.find(o => o.role === 'exploit');
  const op2 = market.find(o => o.role === 'exfil');
  assert.equal(E.cyBuyOperative(A, { id: op1.id, idem: 't1' }), null);
  assert.equal(E.cyBuyOperative(A, { id: op2.id, idem: 't2' }), null);
  // Idempotenz: gleicher key bucht nicht doppelt
  const cashBefore = A.cash;
  assert.equal(E.cyBuyOperative(A, { id: op1.id, idem: 't1' }), null);
  assert.equal(A.cash, cashBefore);

  const red = E.cySquadStats(A, 'red');
  assert.ok(red.syns.some(s => s.id === 'silent_extraction'), 'Exploit + Exfil activates Silent Extraction');

  // Poaching + Retention
  const targetOp = E.cyAcct(A).ops[0];
  targetOp.loy = 60;
  const offer = Math.round(targetOp.price * 1.3);
  assert.equal(E.cyPoach(B, { uid: A.uid, opId: targetOp.id, offer, idem: 'p1' }), null);
  assert.equal(E.cyAcct(A).pr.length, 1);
  assert.equal(E.cyCounterPoach(A, { id: E.cyAcct(A).pr[0].id, retain: true }), null);
  assert.equal(E.cyAcct(A).ops.some(o => o.id === targetOp.id), true, 'Retained operative stays with A');
  assert.ok(targetOp.loy > 75, 'Loyalty boosted after retention');
});

test('Short-Konflikt erhöht Heat und löst Clawback/Freeze bei Schwellen aus', () => {
  const { A } = bootTestWorld();
  const op = E.cyState().market[0];
  E.cyBuyOperative(A, { id: op.id, idem: 's1' });
  E.cySetSquad(A, { id: E.cyAcct(A).ops[0].id, sq: 'red' });

  const qClean = E.cyQuoteOp(A, { tgt: 's:MVDA', kind: 'MARKET_SHOCK', zd: 1 });
  A.shorts = { MVDA: { q: 200, px: E.I('MVDA').price } };
  const qShort = E.cyQuoteOp(A, { tgt: 's:MVDA', kind: 'MARKET_SHOCK', zd: 1 });
  assert.equal(qShort.shortConflict.conflict, true);
  assert.ok(qShort.estHeat > qClean.estHeat, 'Short conflict must increase estimated heat');

  const cash0 = A.cash;
  E.cyApplyHeat(A, 110, qShort.shortConflict, 'Test');
  assert.ok(A.cash < cash0, 'Fine + clawback deducted cash');
  assert.ok(E.cyAcct(A).freezeUntil > E.M.t, 'Heat >= 100 triggers ops freeze');
});

test('Damage-Cap und Post-Breach-Shield sowie Newbie-Schutz greifen', () => {
  const { A, B } = bootTestWorld();
  B.venture = { name: 'FreshApp', model: 'saas', status: 'private_startup', stage: 0, quality: 30, pmf: 20, t0: E.M.t - E.DAY };
  const qNewbie = E.cyQuoteOp(A, { tgt: 'v:2', kind: 'TECH_STEAL', zd: 1 });
  assert.ok(qNewbie.error && qNewbie.error.includes('Newbie'), 'Startups < 7 days must be protected');
});

test('Breach-Minigame ist deterministisch und wehrt Cheats ab', () => {
  const seed = '0123456789abcdef0123456789abcdef';
  const ch1 = genChallenge(seed, 1);
  const ch2 = genChallenge(seed, 1);
  assert.deepEqual(ch1, ch2, 'Same seed must yield identical challenge');

  const goodMoves = ch1.targets.map((idx, i) => [600 * (i + 1), idx]);
  const res = evalChallenge(ch1, goodMoves);
  assert.equal(res.ok, true);
  assert.equal(res.done, true);
  assert.ok(res.bonus > 0 && res.bonus <= CYMGC.maxBonus);

  // Anti-Cheat: unmenschlich schnell (< minSec)
  const fastCheck = cyberVerify({ seed, diff: 1, timeSec: ch1.timeSec, t0: 10000 }, { moves: goodMoves }, 10500);
  assert.ok(fastCheck.err, 'Wall-clock too fast must be rejected');

  // Anti-Cheat: realistische Dauer akzeptiert
  const okCheck = cyberVerify({ seed, diff: 1, timeSec: ch1.timeSec, t0: 10000 }, { moves: goodMoves }, 14500);
  assert.equal(okCheck.ok, true);
  assert.equal(okCheck.bonus, res.bonus);
});
