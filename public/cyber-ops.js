// NOVEX – Cyber Ops Engine: Ziele, Pre-Flight Odds, Ausführung (6 Op-Typen), Honeypots,
// Ransomware-Dilemmata, Forensik/False-Flag, Short-Konflikt & Heat-Eskalation, World-Events & Lifecycle-Hooks.
import { M, hook, ENV, I, byCls, addNews, setWhy, book, totals, clamp, pick, fmt, fmtE, fmtBig, r2, DAY, availCash } from './engine.js';
import { rebal } from './bank.js';
import { cyberPost, cyberRepAdj } from './pulse.js';
import { CY_LIMITS, TECH_CFG, CY_TIERS, CY_OPS, CY_EVENTS, cyMoney } from './cyber-config.js';
import {
  cyState, cySec, cyBump, cyAcct, cyAccOf, cyCheckIdem, cyMaxZeroDays, cyMaxCompute,
  cyTechProfile, cyStockTechProfile, cySquadStats, cyDefenseFactor, cyRotateMarket
} from './cyber-core.js';

/* ---------- World-Events ---------- */
export function cyEventModFor(sector) {
  const ev = cyState().ev;
  if (!ev || (ev.until && M.t > ev.until)) return { atk: 0, def: 0, heat: 1, cost: 1, loot: 1, active: false };
  const applies = !ev.sectors || !ev.sectors.length || (sector && ev.sectors.includes(sector));
  if (!applies) return { atk: 0, def: 0, heat: 1, cost: 1, loot: 1, active: false };
  return Object.assign({ active: true, name: ev.name, id: ev.id }, ev.mod);
}

export function cyRotateEvent(force = false) {
  const C = cyState();
  if (!force && C.ev && C.ev.until > M.t) return false;
  const prevId = C.ev && C.ev.id;
  const pool = CY_EVENTS.filter(e => e.id !== prevId);
  const picked = pick(pool.length ? pool : CY_EVENTS);
  const dur = CY_LIMITS.eventMinMs + Math.random() * (CY_LIMITS.eventMaxMs - CY_LIMITS.eventMinMs);
  C.ev = { id: picked.id, name: picked.name, desc: picked.desc, sectors: picked.sectors, mod: picked.mod, t0: M.t, until: M.t + Math.round(dur) };
  C.mod = {};
  for (const s of picked.sectors || []) C.mod[s] = picked.mod;
  cyBump();
  if (picked.id === 'black_auction') cyRotateMarket(true);
  if (ENV.srv && !force) {
    addNews(`Cyber-Event: ${picked.name}`, 0, [], { cat: 'cyber', sub: picked.desc });
    cyberPost(`[CYBER-EVENT] ${picked.name}: ${picked.desc}`, { s: 0 });
  }
  return true;
}

/* ---------- Ziele & Ziel-Auflösung (O(1)) ---------- */
export function cyTargets(A) {
  const C = cyState(), out = [];
  // 1) Gelistete Top-Aktien (AI/Tech, Banken & Auswahl weiterer Konzerne)
  const stocks = byCls('stock').filter(x => !x.delisted);
  for (const x of stocks) {
    const isAi = TECH_CFG.AI_TICKERS.includes(x.id) || TECH_CFG.TECH_SECTORS.includes(x.sector);
    const isBank = TECH_CFG.BANK_TICKERS.includes(x.id) || x.sector === 'fin';
    const key = 's:' + x.id;
    const tp = cyStockTechProfile(x);
    const sh = C.sh[key] && C.sh[key] > M.t ? C.sh[key] : 0;
    const cap = x.price * x.shares;
    out.push({
      key, kind: isBank ? 'stock_bank' : 'stock', id: x.id, name: x.name, sector: x.sector,
      isAi, isBank, techLevel: tp.techLevel, def: tp.defenseBase, valMult: tp.targetValueMult,
      cap, shielded: sh > 0, shieldUntil: sh, npc: !x.player, ownerUid: x.player || null
    });
  }
  // 2) Spieler-Startups & Spieler-Banken (nur Server oder bekannte Konten)
  for (const B of ENV.accounts()) {
    if (!B || B.kind === 'hold' || (A && B.uid === A.uid)) continue;
    if (B.venture && (B.venture.status === 'private_startup' || B.venture.status === 'public_listed')) {
      const key = 'v:' + B.uid;
      const tp = cyTechProfile(B);
      const blue = cySquadStats(B, 'blue');
      const sh = C.sh[key] && C.sh[key] > M.t ? C.sh[key] : 0;
      const young = (M.t - (B.venture.t0 || 0)) < CY_LIMITS.newbieProtectMs;
      out.push({
        key, kind: 'venture', id: B.venture.listedId || null, name: `${B.venture.name} (${B.name})`,
        sector: TECH_CFG.TECH_MODELS.includes(B.venture.model) ? 'tech' : 'ind',
        isAi: tp.isAi, isBank: false, techLevel: tp.techLevel, def: blue.def, valMult: tp.targetValueMult,
        cap: B.venture.arr || 0, shielded: sh > 0, shieldUntil: sh, young, npc: false, ownerUid: B.uid
      });
    }
    if (B.bk && !B.bk.dead) {
      const key = 'b:' + B.uid;
      const blue = cySquadStats(B, 'blue');
      const sh = C.sh[key] && C.sh[key] > M.t ? C.sh[key] : 0;
      out.push({
        key, kind: 'bank', id: null, name: `${B.bk.nm} (${B.name})`, sector: 'fin',
        isAi: false, isBank: true, techLevel: 45, def: blue.def + 22, valMult: 1.3,
        cap: B.bk.cet1 || 0, shielded: sh > 0, shieldUntil: sh, npc: false, ownerUid: B.uid
      });
    }
  }
  return out;
}

export function cyResolveTarget(tgtKey) {
  const C = cyState(), key = String(tgtKey || '');
  const shUntil = C.sh[key] && C.sh[key] > M.t ? C.sh[key] : 0;
  if (key.startsWith('s:')) {
    const x = I(key.slice(2));
    if (!x || x.cls !== 'stock' || x.delisted) return null;
    const tp = cyStockTechProfile(x);
    const isBank = TECH_CFG.BANK_TICKERS.includes(x.id) || x.sector === 'fin';
    const cap = x.price * x.shares;
    const owner = x.player ? cyAccOf(x.player) : null;
    const blue = owner ? cySquadStats(owner, 'blue') : null;
    const bountyDef = owner ? Math.min(CY_LIMITS.bountyMaxDef, ((cyAcct(owner).inv.bounty || 0) / CY_LIMITS.bountyDivisor) * 3) : 0;
    return {
      key, kind: isBank ? 'stock_bank' : 'stock', name: x.name, ticker: x.id, sector: x.sector,
      stock: x, victim: owner, isAi: tp.isAi, isBank, techLevel: tp.techLevel,
      rawDef: (blue ? Math.max(tp.defenseBase, blue.def) : tp.defenseBase) + bountyDef,
      bountyDef, trapChance: blue ? blue.trapChance : 0.06,
      valMult: tp.targetValueMult, shielded: shUntil > 0, shieldUntil: shUntil,
      protectedWhy: cap < CY_LIMITS.smallCapProtect && x.player ? 'Small-Cap-Schutz für junge Spieler-AGs.' : null
    };
  }
  if (key.startsWith('v:')) {
    const B = cyAccOf(Number(key.slice(2)));
    if (!B || !B.venture || (B.venture.status !== 'private_startup' && B.venture.status !== 'public_listed')) return null;
    const tp = cyTechProfile(B), blue = cySquadStats(B, 'blue'), bc = cyAcct(B);
    const bountyDef = Math.min(CY_LIMITS.bountyMaxDef, ((bc.inv.bounty || 0) / CY_LIMITS.bountyDivisor) * 3);
    const young = (M.t - (B.venture.t0 || 0)) < CY_LIMITS.newbieProtectMs;
    return {
      key, kind: 'venture', name: `${B.venture.name} (${B.name})`, ticker: B.venture.listedId || null,
      sector: TECH_CFG.TECH_MODELS.includes(B.venture.model) ? 'tech' : 'ind',
      victim: B, venture: B.venture, isAi: tp.isAi, isBank: false, techLevel: tp.techLevel,
      rawDef: blue.def + bountyDef, bountyDef, trapChance: blue.trapChance,
      valMult: tp.targetValueMult, shielded: shUntil > 0, shieldUntil: shUntil,
      protectedWhy: young ? 'Newbie-Schutz: Startups unter 7 Tagen sind geschützt.' : null
    };
  }
  if (key.startsWith('b:')) {
    const B = cyAccOf(Number(key.slice(2)));
    if (!B || !B.bk || B.bk.dead) return null;
    const blue = cySquadStats(B, 'blue'), bc = cyAcct(B);
    const bountyDef = Math.min(CY_LIMITS.bountyMaxDef, ((bc.inv.bounty || 0) / CY_LIMITS.bountyDivisor) * 3);
    return {
      key, kind: 'bank', name: `${B.bk.nm} (${B.name})`, ticker: null, sector: 'fin',
      victim: B, bank: B.bk, isAi: false, isBank: true, techLevel: 45,
      rawDef: blue.def + 22 + bountyDef, bountyDef, trapChance: blue.trapChance,
      valMult: 1.3, shielded: shUntil > 0, shieldUntil: shUntil, protectedWhy: null
    };
  }
  return null;
}

/* ---------- Short-Konflikt-Prüfung (O(1)) ---------- */
export function cyShortConflict(A, ticker) {
  if (!A || !ticker) return { conflict: false, exposure: 0, heatMult: 1 };
  let exp = 0;
  if (A.shorts && A.shorts[ticker]) {
    const x = I(ticker);
    exp += (A.shorts[ticker].q || 0) * (x ? x.price : 0);
  }
  for (const p of A.derivs || []) {
    if (p.und !== ticker) continue;
    const dir = p.dir !== undefined ? Math.sign(p.dir) : (p.cp === 'P' || p.cp === 'put' ? -1 : 1);
    if (dir < 0) exp += Math.abs(p.cost || p.margin || 0);
  }
  const nw = Math.max(1, totals(A).total);
  const ratio = exp / nw;
  if (exp > 0) return { conflict: true, exposure: r2(exp), heatMult: ratio > 0.15 ? 2.4 : 1.75 };
  return { conflict: false, exposure: 0, heatMult: 1 };
}

/* ---------- Pre-Flight-Berechnung (rein, für UI & Server) ---------- */
export function cyQuoteOp(A, b) {
  const c = cyAcct(A);
  const op = CY_OPS[String(b.kind || '')];
  if (!op) return { error: 'Unbekannter Operationstyp.' };
  const T = cyResolveTarget(b.tgt);
  if (!T) return { error: 'Ziel nicht gefunden oder nicht mehr aktiv.' };
  if (T.victim && T.victim.uid === A.uid) return { error: 'Du kannst dich nicht selbst angreifen.' };

  const allowed = op.targets.includes(T.kind) || (op.targets.includes('stock') && T.kind === 'stock_bank');
  if (!allowed) return { error: `${op.name} ist für dieses Ziel nicht geeignet.` };

  const red = cySquadStats(A, 'red');
  const evMod = cyEventModFor(T.sector);
  const zd = Math.max(0, Math.min(3, Number.isFinite(Number(b.zd)) ? Math.round(Number(b.zd)) : op.zd));
  const useZd = Math.max(op.zd, zd);
  const cost = r2(op.cost * red.costMult * (evMod.cost || 1));
  const compute = Math.max(8, Math.round(op.compute * red.costMult));
  const shortC = cyShortConflict(A, T.ticker);

  // Faktoren-Breakdown
  const base = op.baseOdds;
  const squadBonus = clamp((red.atk / 260) * 0.34, 0, 0.36);
  const aiBonus = clamp((red.tech.offenseMult - 1) * 0.22, 0, 0.22);
  const bankSpec = T.isBank ? red.bankBonus * 0.5 : 0;
  const zdBonus = Math.max(0, useZd - op.zd) * 0.07 + (useZd > 0 ? 0.04 : 0);
  const defPen = cyDefenseFactor(T.rawDef) * 0.58;
  const evBonus = (evMod.atk || 0) - (evMod.def || 0) * 0.5;
  const rawOdds = base + squadBonus + aiBonus + bankSpec + zdBonus + evBonus - defPen;
  const odds = clamp(Math.round(rawOdds * 1000) / 1000, TECH_CFG.OP_CHANCE_MIN, TECH_CFG.OP_CHANCE_MAX);

  const heatRaw = op.heatBase * red.heatMult * (evMod.heat || 1) * shortC.heatMult;
  const estHeat = Math.round(clamp(heatRaw, 3, 65));
  const estImpact = Math.round(clamp(op.maxImpact * (0.45 + Math.min(0.55, red.impact / 220)) * red.impactMult, 0.008, op.maxImpact) * 1000) / 1000;

  let blocker = null;
  if (c.freezeUntil > M.t) blocker = 'Operations-Stopp durch Aufsicht aktiv.';
  else if (T.protectedWhy) blocker = T.protectedWhy;
  else if (T.shielded) blocker = 'Ziel steht aktuell unter Post-Breach Recovery Shield.';
  else if (red.count === 0) blocker = 'Weise mindestens einen Spezialisten dem Red Team zu.';
  else if (availCash(A) < cost) blocker = `Nicht genug Guthaben (${fmtE(cost, 0)} benötigt).`;
  else if ((c.inv.zd || 0) < useZd) blocker = `Nicht genug Zero-Days (${useZd} benötigt, Bestand ${c.inv.zd || 0}).`;
  else if (c.compute < compute) blocker = `Nicht genug Compute (${compute} benötigt, verfügbar ${Math.round(c.compute)}).`;

  return {
    error: blocker,
    op, target: T, cost, compute, zd: useZd, odds, estHeat, estImpact, shortConflict: shortC,
    factors: {
      base: Math.round(base * 100),
      squad: Math.round(squadBonus * 100),
      ai: Math.round(aiBonus * 100),
      zd: Math.round(zdBonus * 100),
      event: Math.round(evBonus * 100),
      defense: -Math.round(defPen * 100),
      bank: Math.round(bankSpec * 100)
    },
    trapRisk: Math.round(T.trapChance * 100)
  };
}

/* ---------- Heat-Eskalation (SEC / Cyber-Taskforce) ---------- */
export function cyApplyHeat(A, delta, shortC, reason) {
  const c = cyAcct(A);
  const prLvl = (c.inv.infra && c.inv.infra.legal_pr) || 0;
  const fineMult = Math.max(0.55, 1 - prLvl * 0.15);
  c.heat = clamp(Math.round((c.heat + delta) * 10) / 10, 0, CY_LIMITS.heatCap);
  const events = [];

  if (c.heat >= CY_LIMITS.heatFineAt) {
    const nw = Math.max(cyMoney(5000), totals(A).total);
    const fine = r2(Math.min(Math.max(cyMoney(1500), nw * 0.015), cyMoney(150000)) * fineMult);
    A.cash = r2(A.cash - fine);
    book(A, 'cyber', -fine, `Aufsichts-Bußgeld (${reason})`);
    ENV.fee(fine);
    events.push(`Bußgeld ${fmtE(fine, 0)}`);
    ENV.note(A, `Aufsicht (Heat ${Math.round(c.heat)}): Bußgeld ${fmtE(fine, 0)} verhängt.`, 'dn', 'risk');
  }
  if (c.heat >= CY_LIMITS.heatClawbackAt && shortC && shortC.conflict) {
    const claw = r2(Math.min(shortC.exposure * 0.18, Math.max(cyMoney(2000), A.cash * 0.25)) * fineMult);
    if (claw > 0) {
      A.cash = r2(A.cash - claw);
      book(A, 'cyber', -claw, 'Clawback verdächtiger Short-Gewinne');
      ENV.fee(claw);
      events.push(`Short-Clawback ${fmtE(claw, 0)}`);
      ENV.note(A, `SEC-Clawback: Verdächtige Short-Kombo erkannt — ${fmtE(claw, 0)} eingezogen!`, 'dn', 'risk');
    }
  }
  if (c.heat >= CY_LIMITS.heatFreezeAt) {
    c.freezeUntil = M.t + CY_LIMITS.freezeMs;
    c.heat = 60;
    c.stats.caught = (c.stats.caught || 0) + 1;
    if (c.inv.bp.length) c.inv.bp.pop();
    cyberRepAdj(A, -12, 'Cyber-Aufsicht: Operations-Stopp');
    events.push('48 h Operations-Stopp');
    ENV.note(A, 'Cyber-Taskforce: 48 h Operations-Stopp, gestohlener Blueprint beschlagnahmt, Pulse-Ruf −12.', 'dn', 'risk');
    addNews(`Aufsicht verhängt Cyber-Sperre gegen ${A.name}`, -1, [], { cat: 'cyber', sub: 'Ungewöhnliche Markt- und Short-Aktivität löst Untersuchung aus.' });
  }
  return events;
}

/* ---------- XP & Burnout nach Einsatz ---------- */
function awardSquadXp(A, won) {
  const c = cyAcct(A);
  for (const op of c.ops) {
    if (op.sq !== 'red') continue;
    op.xp = (op.xp || 0) + (won ? 35 : 18);
    op.loy = clamp((op.loy || 80) - (won ? 3 : 6), 20, 100);
    const need = (CY_TIERS[op.tier] ? CY_TIERS[op.tier].xpNeed : 150) * (op.lvl || 1);
    if (op.xp >= need && (op.lvl || 1) < 10) {
      op.xp -= need;
      op.lvl = (op.lvl || 1) + 1;
      for (const k of ['atk', 'def', 'stealth', 'impact']) op.st[k] = clamp((op.st[k] || 30) + 2, 10, 99);
      ENV.note(A, `Level-Up: ${op.name} erreicht Stufe ${op.lvl}!`, 'up', 'info');
    }
  }
}

/* ---------- Operation ausführen (Server-Authoritative) ---------- */
export function cyExecuteOp(A, b, mgBonus = 0) {
  if (b.idem && cyCheckIdem(A, b.idem)) return { ok: true, dedup: true };
  const q = cyQuoteOp(A, b);
  if (q.error) return { err: q.error };

  const C = cyState(), S = cySec(), c = cyAcct(A);
  const T = q.target, op = q.op;
  // Ressourcen abbuchen
  A.cash = r2(A.cash - q.cost);
  book(A, 'cyber', -q.cost, `Cyber Op: ${op.short} → ${T.name}`);
  ENV.fee(q.cost);
  c.inv.zd = Math.max(0, (c.inv.zd || 0) - q.zd);
  c.compute = Math.max(0, c.compute - q.compute);
  c.stats.ops = (c.stats.ops || 0) + 1;

  const incId = 'inc' + (C.opSeq++);
  const bonus = clamp(Number(mgBonus) || 0, 0, CY_LIMITS.mgMaxBonus);
  const finalOdds = clamp(q.odds + bonus, TECH_CFG.OP_CHANCE_MIN, TECH_CFG.OP_CHANCE_MAX);

  // 1) Honeypot-Falle prüfen
  if (T.trapChance > 0 && Math.random() < T.trapChance * (1 - bonus * 0.5)) {
    const heatAdded = Math.round(q.estHeat * 1.45);
    const esc = cyApplyHeat(A, heatAdded, q.shortConflict, 'Honeypot-Falle');
    awardSquadXp(A, false);
    const entry = { id: incId, t: M.t, kind: op.id, tgt: T.key, tgtNm: T.name, ok: 0, trap: 1, by: A.name, txt: `Honeypot ausgelöst bei ${T.name} — Angreifer ${A.name} enttarnt.` };
    C.log.unshift(entry); if (C.log.length > CY_LIMITS.maxOpsLog) C.log.length = CY_LIMITS.maxOpsLog;
    c.hist.unshift(entry); if (c.hist.length > CY_LIMITS.maxPlayerOpsHist) c.hist.length = CY_LIMITS.maxPlayerOpsHist;
    if (T.victim) {
      ENV.note(T.victim, `Honeypot-Erfolg! Ein Angriff (${op.short}) von ${A.name} wurde abgefangen & enttarnt.`, 'up', 'info');
      ENV.dirty(T.victim);
    }
    cyBump(); ENV.dirty(A);
    return { ok: true, success: false, trap: true, inc: entry, heatAdded, esc, odds: finalOdds };
  }

  // 2) Erfolgs-Wurf
  const success = Math.random() < finalOdds;
  let summary = '';
  let lootCash = 0;
  let shockApplied = 0;
  let publicActor = 'Unbekannt';
  const red = cySquadStats(A, 'red');
  const evMod = cyEventModFor(T.sector);

  if (success) {
    c.stats.wins = (c.stats.wins || 0) + 1;
    // Post-Breach Recovery Shield setzen
    C.sh[T.key] = M.t + (CY_LIMITS.shieldMs[op.id] || 8 * 3600000);

    // False-Flag Attribution
    let framedName = null;
    if (op.id === 'FALSE_FLAG' && b.frameUid) {
      const F = cyAccOf(Number(b.frameUid));
      if (F && F.uid !== A.uid) {
        framedName = F.name;
        publicActor = F.name;
        S.trueAtk[incId] = { uid: A.uid, name: A.name, framedUid: F.uid, framedNm: F.name, uncovered: 0 };
      }
    } else if (Math.random() < clamp(0.28 * red.heatMult, 0.08, 0.65)) {
      publicActor = A.name;
    }

    if (op.id === 'TECH_STEAL') {
      const mult = Math.round(T.valMult * red.lootMult * (evMod.loot || 1) * 100) / 100;
      if (c.inv.bp.length < CY_LIMITS.maxBlueprints) {
        c.inv.bp.push({ id: 'bp' + (C.opSeq++), src: T.name, mult, t: M.t });
      }
      c.stats.stolen = (c.stats.stolen || 0) + 1;
      if (T.venture) {
        T.venture.quality = clamp((T.venture.quality || 10) - 2.5, 5, 100);
        ENV.note(T.victim, `Cyber-Vorfall: IP-Diebstahl bei ${T.venture.name} (Qualität −2,5, 8 h Schutzschild aktiv).`, 'dn', 'risk');
        ENV.dirty(T.victim);
      }
      summary = `Blueprint aus ${T.name} erbeutet (Wert-Faktor ×${fmt(mult, 2)}).`;
    } else if (op.id === 'MARKET_SHOCK' && T.stock) {
      const x = T.stock;
      const imp = -clamp(q.estImpact, 0.01, op.maxImpact);
      shockApplied = imp;
      x.tr += imp * 0.45;
      x.price = x.f * Math.exp(x.tr);
      if (M.pi) {
        const cur = M.pi[x.id] ? M.pi[x.id][0] : 0;
        M.pi[x.id] = [clamp(cur + imp * 0.55, -0.15, 0.15), 1 / 25];
      }
      x.vb = Math.max(x.vb || 1, 1 + Math.abs(imp) * 35);
      setWhy(x, `${fmt(imp * 100, 1)} % – Cyber-Ausfall / Service Outage`, imp);
      addNews(`Service-Ausfall bei ${x.name}: Aktie unter Druck`, -1, [x.id], { cat: 'cyber', eff: imp, sub: `Temporäre Infrastrukturstörung (${fmt(imp * 100, 1)} %). Erholung nach Incident Response erwartet.` });
      cyberPost(`[OUTAGE] $${x.id} meldet Service-Störung — Kurs reagiert (${fmt(imp * 100, 1)} %).`, { id: x.id, s: -1 });
      summary = `Kurs-Schock ${fmt(imp * 100, 1)} % bei ${x.name} ausgelöst.`;
    } else if (op.id === 'BANK_DISRUPTION') {
      if (T.bank && T.victim) {
        const k = T.bank;
        const rawLoot = r2(Math.min(k.cet1 * 0.025, cyMoney(25000)) * red.lootMult);
        const insured = cyAcct(T.victim).inv.ins ? r2(rawLoot * CY_LIMITS.insCoverRatio) : 0;
        const netLoss = r2(Math.max(0, rawLoot - insured));
        k.cet1 = Math.max(cyMoney(200000), r2(k.cet1 - netLoss));
        k.cbRes -= netLoss;
        rebal(k);
        k.rep = clamp((k.rep || 50) - 6, 5, 100);
        k.run = Math.min(3, (k.run || 0) + 1);
        lootCash = rawLoot;
        A.cash = r2(A.cash + lootCash);
        book(A, 'cyber', lootCash, `Bank-Fee-Beute (${k.nm})`);
        ENV.note(T.victim, `Cyber-Angriff auf ${k.nm}! Ruf −6, Mini-Bank-Run ausgelöst (Nettoschaden ${fmtE(netLoss, 0)}${insured ? `, Versicherung deckte ${fmtE(insured, 0)}` : ''}).`, 'dn', 'risk');
        ENV.dirty(T.victim);
        addNews(`Liquiditäts-Störung bei ${k.nm}`, -1, [], { cat: 'cyber', sub: `Cyber-Incident drückt Reputation und löst kurzfristige Abflüsse aus.` });
        cyberPost(`[BANK-ALERT] ${k.nm} meldet IT-Störung im Zahlungsverkehr — Kunden verunsichert.`, { s: -1 });
        summary = `Bank-Schock bei ${k.nm} (+${fmtE(lootCash, 0)} Treasury-Beute, Ruf −6).`;
      } else if (T.stock) {
        const x = T.stock, imp = -clamp(q.estImpact, 0.012, op.maxImpact);
        shockApplied = imp;
        x.tr += imp * 0.45; x.price = x.f * Math.exp(x.tr);
        if (M.pi) M.pi[x.id] = [clamp((M.pi[x.id] ? M.pi[x.id][0] : 0) + imp * 0.55, -0.15, 0.15), 1 / 25];
        setWhy(x, `${fmt(imp * 100, 1)} % – Bank-IT-Störung`, imp);
        lootCash = r2(cyMoney(3500) * red.lootMult * (evMod.loot || 1));
        A.cash = r2(A.cash + lootCash);
        book(A, 'cyber', lootCash, `Bank-Disruption Beute (${x.id})`);
        addNews(`IT-Ausfall bei ${x.name}`, -1, [x.id], { cat: 'cyber', eff: imp, sub: `Temporärer Liquiditäts- und Vertrauensschock.` });
        summary = `${x.name} getroffen (${fmt(imp * 100, 1)} %, +${fmtE(lootCash, 0)} Beute).`;
      }
    } else if (op.id === 'RANSOMWARE') {
      const demand = r2(Math.min(cyMoney(22000), Math.max(cyMoney(2500), (T.victim ? totals(T.victim).total * 0.025 : cyMoney(6000)))));
      if (T.victim) {
        const vc = cyAcct(T.victim);
        if (vc.rd.length < CY_LIMITS.maxPendingRansom) {
          vc.rd.push({ id: incId, from: A.uid, fromNm: publicActor, tgtNm: T.name, demand, until: M.t + CY_LIMITS.ransomExpireMs });
          ENV.note(T.victim, `Ransomware-Alarm bei ${T.name}! Forderung: ${fmtE(demand, 0)}. Entscheide im Cyber-Ops-Tab (Zahlen / Verhandeln / Rebuild).`, 'dn', 'risk');
          ENV.dirty(T.victim);
        }
        summary = `Ransomware bei ${T.name} platziert (Forderung ${fmtE(demand, 0)}, warte auf Reaktion).`;
      } else {
        // NPC-Ziel zahlt oder löst kleinen Kurs-Schock aus
        lootCash = r2(demand * 0.65 * red.lootMult);
        A.cash = r2(A.cash + lootCash);
        book(A, 'cyber', lootCash, `Ransomware-Vergleich (${T.name})`);
        if (T.stock) {
          const imp = -0.018;
          T.stock.tr += imp; T.stock.price = T.stock.f * Math.exp(T.stock.tr);
          setWhy(T.stock, `−1,8 % – Ransomware-Vorfall`, imp);
        }
        summary = `NPC-Ziel ${T.name} zahlte Vergleich: +${fmtE(lootCash, 0)}.`;
      }
    } else if (op.id === 'PULSE_HIJACK') {
      const tag = T.ticker ? `$${T.ticker}` : T.name;
      cyberPost(`[UNBESTÄTIGT · FAKE-LEAK-SIM] Gerücht über Buchungsfehler bei ${tag} — offizielles Dementi steht aus.`, { id: T.ticker || null, s: -1 });
      if (T.stock) {
        const imp = -clamp(q.estImpact * 0.8, 0.008, op.maxImpact);
        shockApplied = imp;
        if (M.pi) M.pi[T.stock.id] = [clamp((M.pi[T.stock.id] ? M.pi[T.stock.id][0] : 0) + imp, -0.15, 0.15), 1 / 18];
        setWhy(T.stock, `${fmt(imp * 100, 1)} % – Pulse-Disinfo-Welle`, imp);
      }
      if (T.victim) {
        cyberRepAdj(T.victim, -4, `Pulse-Hijack gegen ${T.name}`);
        ENV.note(T.victim, `Pulse-Hijack gegen ${T.name}! Starte eine Forensik-Prüfung zum Dementi.`, 'dn', 'risk');
        ENV.dirty(T.victim);
      }
      summary = `Disinfo-Welle auf NOVEX Pulse gegen ${T.name} platziert.`;
    } else if (op.id === 'FALSE_FLAG') {
      if (T.stock) {
        const imp = -0.022;
        T.stock.tr += imp * 0.5; T.stock.price = T.stock.f * Math.exp(T.stock.tr);
        setWhy(T.stock, `−2,2 % – Cyber-Vorfall (Spur zeigt auf ${publicActor})`, imp);
      }
      cyberPost(`[INCIDENT] Spuren nach Angriff auf ${T.name} zeigen angeblich auf ${publicActor}. Forensik läuft.`, { id: T.ticker || null, s: -1 });
      summary = `False-Flag erfolgreich: Spuren zeigen auf ${publicActor}${framedName ? ' (echte Spur geheim)' : ''}.`;
    }
  } else {
    summary = `Abgewehrt durch ${T.name} (Chance war ${Math.round(finalOdds * 100)} %).`;
  }

  // 3) Heat & XP
  const heatAdded = Math.round(q.estHeat * (success ? 1.0 : 0.65));
  const esc = cyApplyHeat(A, heatAdded, q.shortConflict, op.short);
  awardSquadXp(A, success);

  const entry = {
    id: incId, t: M.t, kind: op.id, tgt: T.key, tgtNm: T.name,
    ok: success ? 1 : 0, by: publicActor, txt: summary,
    imp: shockApplied || 0, loot: lootCash || 0,
    canForensic: success ? 1 : 0
  };
  C.log.unshift(entry); if (C.log.length > CY_LIMITS.maxOpsLog) C.log.length = CY_LIMITS.maxOpsLog;
  c.hist.unshift(Object.assign({}, entry, { odds: Math.round(finalOdds * 100), mg: Math.round(bonus * 100) }));
  if (c.hist.length > CY_LIMITS.maxPlayerOpsHist) c.hist.length = CY_LIMITS.maxPlayerOpsHist;

  cyBump();
  ENV.dirty(A);
  return { ok: true, success, trap: false, inc: entry, odds: finalOdds, mgBonus: bonus, heatAdded, esc, lootCash, shockApplied };
}

/* ---------- Ransomware-Dilemma auflösen ---------- */
export function cyRansom(A, b) {
  const c = cyAcct(A);
  const idx = c.rd.findIndex(r => r.id === String(b.id || ''));
  if (idx < 0) return 'Kein offener Ransomware-Vorfall gefunden.';
  const R = c.rd[idx];
  const choice = String(b.choice || 'rebuild');
  const atk = cyAccOf(R.from);

  if (choice === 'pay') {
    const cover = c.inv.ins ? r2(R.demand * CY_LIMITS.insCoverRatio) : 0;
    const pay = r2(Math.max(0, R.demand - cover));
    if (availCash(A) < pay) return `Nicht genug Guthaben (${fmtE(pay, 0)} nach Versicherung).`;
    A.cash = r2(A.cash - pay);
    book(A, 'cyber', -pay, `Ransomware-Zahlung (${R.tgtNm})`);
    if (atk) {
      atk.cash = r2(atk.cash + R.demand);
      book(atk, 'cyber', R.demand, `Ransomware-Erlös (${R.tgtNm})`);
      ENV.note(atk, `Ransomware bezahlt: +${fmtE(R.demand, 0)} von ${R.tgtNm}.`, 'up', 'info');
      ENV.dirty(atk);
    }
    c.rd.splice(idx, 1);
    ENV.note(A, `Systeme sofort wiederhergestellt (−${fmtE(pay, 0)}${cover ? `, Versicherung zahlte ${fmtE(cover, 0)}` : ''}).`, '', 'info');
    ENV.dirty(A);
    return null;
  }

  if (choice === 'negotiate') {
    const blue = cySquadStats(A, 'blue');
    const chance = clamp(0.38 + blue.def / 260, 0.35, 0.78);
    if (Math.random() < chance) {
      const reduced = r2(R.demand * 0.45);
      if (availCash(A) >= reduced) {
        A.cash = r2(A.cash - reduced);
        book(A, 'cyber', -reduced, `Ransomware-Vergleich (${R.tgtNm})`);
        if (atk) { atk.cash = r2(atk.cash + reduced); book(atk, 'cyber', reduced, `Ransomware-Vergleich`); ENV.dirty(atk); }
        c.rd.splice(idx, 1);
        ENV.note(A, `Verhandlung erfolgreich: Forderung um 55 % auf ${fmtE(reduced, 0)} gedrückt!`, 'up', 'info');
        ENV.dirty(A);
        return null;
      }
    }
    // Gescheiterte Verhandlung → fällt auf Rebuild zurück
  }

  // Rebuild: kein Cash an Angreifer, aber kleiner temporärer Malus
  if (A.venture) A.venture.quality = clamp((A.venture.quality || 10) - 3, 5, 100);
  if (A.bk && !A.bk.dead) A.bk.rep = clamp((A.bk.rep || 50) - 3, 5, 100);
  cyberRepAdj(A, -2, 'Ransomware-Rebuild');
  c.rd.splice(idx, 1);
  ENV.note(A, `Rebuild abgeschlossen: Kein Lösegeld gezahlt, leichter kurzfristiger Produktivitäts-/PR-Dämpfer.`, '', 'info');
  ENV.dirty(A);
  return null;
}

/* ---------- Forensik: False-Flag entlarven & Dementi ---------- */
export function cyForensic(A, b) {
  const C = cyState(), S = cySec(), c = cyAcct(A);
  const inc = C.log.find(l => l.id === String(b.incId || ''));
  if (!inc) return 'Vorfall nicht mehr im aktuellen Protokoll.';
  if (inc.forensicDone) return 'Dieser Vorfall wurde bereits forensisch aufgeklärt.';
  const cost = CY_LIMITS.forensicCost;
  if (availCash(A) < cost) return `Forensik-Untersuchung kostet ${fmtE(cost, 0)}.`;
  A.cash = r2(A.cash - cost);
  book(A, 'cyber', -cost, `Cyber-Forensik (${inc.tgtNm})`);
  ENV.fee(cost);

  const blue = cySquadStats(A, 'blue');
  const siemBonus = (c.inv.infra.siem_ids || 0) * 0.12;
  const chance = clamp(0.45 + blue.def / 280 + siemBonus, 0.45, 0.92);
  const hit = Math.random() < chance;
  inc.forensicDone = 1;

  const secret = S.trueAtk[inc.id];
  if (hit && secret && !secret.uncovered) {
    secret.uncovered = 1;
    inc.by = secret.name + ' (entlarvt)';
    const realAtk = cyAccOf(secret.uid);
    if (realAtk) {
      cyApplyHeat(realAtk, 32, null, 'False-Flag entlarvt');
      cyberRepAdj(realAtk, -10, 'False-Flag durch Forensik entlarvt');
      ENV.note(realAtk, `Forensik-Alarm! Deine False-Flag-Operation bei ${inc.tgtNm} wurde von ${A.name} entlarvt (+32 Heat, Ruf −10).`, 'dn', 'risk');
      ENV.dirty(realAtk);
    }
    cyberPost(`[FORENSIK] False-Flag bei ${inc.tgtNm} aufgeflogen! Wahrer Urheber: ${secret.name}.`, { s: 0 });
    ENV.note(A, `Volltreffer! Forensik entlarvt ${secret.name} hinter der False-Flag-Aktion.`, 'up', 'info');
  } else if (hit) {
    cyberRepAdj(A, 2, `Offizielles Cyber-Dementi (${inc.tgtNm})`);
    cyberPost(`[DEMENTI] Forensik bestätigt: Vorfall bei ${inc.tgtNm} eingedämmt, Systeme stabil.`, { s: 1 });
    ENV.note(A, `Forensik abgeschlossen: Dementi auf NOVEX Pulse veröffentlicht (+2 Glaubwürdigkeit).`, 'up', 'info');
  } else {
    ENV.note(A, `Forensik ohne eindeutige Spur abgeschlossen (erhöhe SIEM/IDS oder Blue Team).`, '', 'info');
  }
  cyBump(); ENV.dirty(A);
  return null;
}

/* ---------- Lifecycle-Hooks (O(1) je Spieler/Tag, 0 Kosten im 5-Sekunden-Tick) ---------- */
hook('init', () => {
  cyState();
  if (ENV.srv) {
    cySec();
    if (!M.cy.market.length) cyRotateMarket(true);
    if (!M.cy.ev) cyRotateEvent(true);
  }
});

hook('open', () => {
  if (!ENV.srv) return;
  const C = cyState();
  cyRotateMarket(false);
  cyRotateEvent(false);
  // Abgelaufene Shields aufräumen
  for (const k in C.sh) if (C.sh[k] <= M.t) delete C.sh[k];
  // Abgelaufene Transfer-Listings (7 Tage)
  C.pmkt = C.pmkt.filter(l => M.t - l.t < 7 * DAY);

  for (const A of ENV.accounts()) {
    if (!A || A.kind === 'hold' || !A.cy) continue;
    const c = cyAcct(A);
    let ch = false;

    // 1) Compute aufladen
    const maxC = cyMaxCompute(A);
    if (c.compute < maxC) { c.compute = Math.min(maxC, c.compute + CY_LIMITS.computePerDay); ch = true; }

    // 2) Heat-Abbau
    if (c.heat > 0) { c.heat = Math.max(0, r2(c.heat - CY_LIMITS.heatDecayPerDay)); ch = true; }

    // 3) Gehälter (Upkeep) & Bug-Hunter-Prämien & Zero-Day-Forschung
    let upkeep = 0, bountyEarn = 0, researchChance = (c.inv.infra.zd_vault || 0) * 0.08;
    for (const op of c.ops) {
      upkeep += op.upkeep || 0;
      if (op.role === 'exploit') researchChance += 0.06;
      if (op.tr === 'bug_hunter') bountyEarn += cyMoney(120);
      if (op.loy < 90) op.loy = Math.min(90, op.loy + 2);
    }
    if (upkeep > 0) {
      if (A.cash >= upkeep) {
        A.cash = r2(A.cash - upkeep);
        book(A, 'cyber', -upkeep, 'Cyber-Team Gehälter');
        ENV.fee(upkeep);
      } else {
        for (const op of c.ops) op.loy = clamp((op.loy || 70) - 12, 10, 100);
        ENV.note(A, `Cyber-Team: Guthaben reicht nicht für Gehälter (${fmtE(upkeep, 0)}) — Loyalty sinkt!`, 'dn', 'risk');
      }
      ch = true;
    }
    if (bountyEarn > 0) {
      A.cash = r2(A.cash + bountyEarn);
      book(A, 'cyber', bountyEarn, 'Bug-Hunter Prämien');
      c.stats.bounties = (c.stats.bounties || 0) + 1;
      ch = true;
    }
    if (researchChance > 0 && (c.inv.zd || 0) < cyMaxZeroDays(A) && Math.random() < Math.min(0.45, researchChance)) {
      c.inv.zd = (c.inv.zd || 0) + 1;
      ENV.note(A, `Zero-Day-Vault: Dein Team hat einen neuen Zero-Day entdeckt (${c.inv.zd}/${cyMaxZeroDays(A)}).`, 'up', 'info');
      ch = true;
    }

    // 4) Cyber-Versicherung Prämie
    if (c.inv.ins) {
      const prem = CY_LIMITS.insPremiumDay;
      if (A.cash >= prem) { A.cash = r2(A.cash - prem); book(A, 'cyber', -prem, 'Cyber-Versicherung'); ENV.fee(prem); }
      else { c.inv.ins = 0; ENV.note(A, 'Cyber-Versicherung wegen fehlender Deckung beendet.', 'dn', 'info'); }
      ch = true;
    }

    // 5) Bug-Bounty Reputation-Bonus
    if ((c.inv.bounty || 0) >= cyMoney(5000) && Math.random() < 0.2) {
      cyberRepAdj(A, 1, 'Aktives Bug-Bounty-Programm');
      ch = true;
    }

    // 6) Abgelaufene Ransomware-Dilemmata → Auto-Rebuild
    for (let i = c.rd.length - 1; i >= 0; i--) {
      if (c.rd[i].until <= M.t) {
        if (A.venture) A.venture.quality = clamp((A.venture.quality || 10) - 3, 5, 100);
        c.rd.splice(i, 1);
        ENV.note(A, 'Ransomware-Frist abgelaufen: Automatischer Rebuild durchgeführt.', 'dn', 'risk');
        ch = true;
      }
    }

    // 7) Abgelaufene Poach-Angebote → automatisch verloren
    for (let i = c.pr.length - 1; i >= 0; i--) {
      if (c.pr[i].until <= M.t) {
        cyCounterPoach(A, { id: c.pr[i].id, retain: false });
        ch = true;
      }
    }

    if (ch) ENV.dirty(A);
  }
  cyBump();
});

hook('mark', A => {
  if (!ENV.srv || !A || A.kind === 'hold' || !A.cy) return;
  const c = cyAcct(A), maxC = cyMaxCompute(A);
  if (c.compute < maxC) {
    c.compute = Math.min(maxC, Math.round((c.compute + 2) * 10) / 10);
  }
});
