// NOVEX – Cyber Ops Core: Zustand, Delta-Sync, AI-/Tech-Vorteil, Talent-Marktplatz, Squads, Poaching & Infrastruktur.
import { M, ENV, I, book, clamp, pick, fmt, fmtE, fmtBig, r2, DAY, availCash } from './engine.js';
import {
  CY_LIMITS, TECH_CFG, CY_TIERS, CY_TIER_ORDER, CY_ROLES, CY_TRAITS,
  CY_SYNERGIES, CY_INFRA, CY_NAMES_FIRST, CY_NAMES_LAST, CY_HANDLES, cyMoney
} from './cyber-config.js';

/* ---------- Gemeinsamer Marktzustand (M.cy) & Geheimnisse (M.sec.cy) ---------- */
export function cyState() {
  if (!M.cy || typeof M.cy !== 'object') {
    M.cy = { seq: 1, market: [], rotAt: 0, pmkt: [], ev: null, mod: {}, sh: {}, log: [], opSeq: 1 };
  }
  const C = M.cy;
  if (!Array.isArray(C.market)) C.market = [];
  if (!Array.isArray(C.pmkt)) C.pmkt = [];
  if (!C.mod) C.mod = {};
  if (!C.sh) C.sh = {};
  if (!Array.isArray(C.log)) C.log = [];
  if (!C.opSeq) C.opSeq = 1;
  return C;
}

export function cySec() {
  if (!M.sec) M.sec = {};
  if (!M.sec.cy) M.sec.cy = { trueAtk: {}, idems: {}, shortSnap: {} };
  const S = M.sec.cy;
  if (!S.trueAtk) S.trueAtk = {};
  if (!S.idems) S.idems = {};
  if (!S.shortSnap) S.shortSnap = {};
  return S;
}

export function cyBump() {
  const C = cyState();
  C.seq = (C.seq || 0) + 1;
  return C;
}

export function cyDelta(lastSeq) {
  const C = M && M.cy;
  if (!C || (C.seq || 0) <= (lastSeq || 0)) return null;
  return C;
}

export function cyMerge(d) {
  if (!d || typeof d !== 'object') return;
  M.cy = d;
}

/* ---------- Spieler-Cyber-Zustand (A.cy) ---------- */
export function cyAcct(A) {
  if (!A.cy || typeof A.cy !== 'object') {
    A.cy = {
      ops: [],
      inv: { zd: 1, bp: [], infra: { zd_vault: 0, proxy_cluster: 0, compute_cluster: 0, siem_ids: 0, honeypot: 0, legal_pr: 0 }, ins: 0, bounty: 0 },
      heat: 0,
      freezeUntil: 0,
      compute: CY_LIMITS.baseCompute,
      computeT: M ? M.t : 0,
      rd: [],
      pr: [],
      hist: [],
      stats: { ops: 0, wins: 0, stolen: 0, bounties: 0, caught: 0 },
      cd: {}
    };
  }
  const c = A.cy;
  if (!Array.isArray(c.ops)) c.ops = [];
  if (!c.inv) c.inv = { zd: 1, bp: [], infra: {}, ins: 0, bounty: 0 };
  if (!c.inv.infra) c.inv.infra = {};
  for (const k in CY_INFRA) if (c.inv.infra[k] === undefined) c.inv.infra[k] = 0;
  if (!Array.isArray(c.inv.bp)) c.inv.bp = [];
  if (!Array.isArray(c.rd)) c.rd = [];
  if (!Array.isArray(c.pr)) c.pr = [];
  if (!Array.isArray(c.hist)) c.hist = [];
  if (!c.stats) c.stats = { ops: 0, wins: 0, stolen: 0, bounties: 0, caught: 0 };
  if (!c.cd) c.cd = {};
  if (!Number.isFinite(c.heat)) c.heat = 0;
  if (!Number.isFinite(c.compute)) c.compute = CY_LIMITS.baseCompute;
  return c;
}

export function cyMaxZeroDays(A) {
  const c = cyAcct(A);
  return CY_LIMITS.maxZeroDays + (c.inv.infra.zd_vault || 0) * 2;
}

export function cyMaxCompute(A) {
  const c = cyAcct(A);
  return CY_LIMITS.baseCompute + (c.inv.infra.compute_cluster || 0) * 35;
}

export function cyAccOf(uid) {
  if (ENV.acct) {
    const direct = ENV.acct(uid);
    if (direct) return direct;
  }
  for (const B of ENV.accounts()) if (B.uid === uid && B.kind !== 'hold') return B;
  return null;
}

/* ---------- Idempotenz-Helfer (Server) ---------- */
export function cyCheckIdem(A, idem) {
  if (!idem) return false;
  const k = A.uid + ':' + String(idem).slice(0, 48);
  const S = cySec();
  if (S.idems[k]) return true;
  S.idems[k] = M.t;
  const keys = Object.keys(S.idems);
  if (keys.length > 400) {
    for (const old of keys.slice(0, keys.length - 300)) delete S.idems[old];
  }
  return false;
}

/* ---------- AI- & Tech-Vorteil ---------- */
export function cyTechProfile(A) {
  const c = cyAcct(A);
  let techLevel = 12;
  let isAi = false;
  let source = 'Basis-Setup';
  const v = A && A.venture;
  if (v && (v.status === 'private_startup' || v.status === 'public_listed')) {
    const modelTech = TECH_CFG.TECH_MODELS.includes(v.model);
    const stagePts = (v.stage || 0) * 14;
    const qualPts = clamp(v.quality || 0, 0, 100) * 0.25;
    const pmfPts = clamp(v.pmf || 0, 0, 100) * 0.15;
    const treePts = Math.min(20, Object.keys(v.tree || {}).length * 1.5);
    techLevel = clamp(Math.round((modelTech ? 22 : 10) + stagePts + qualPts + pmfPts + treePts), 10, 100);
    isAi = modelTech;
    source = `${v.name} (${v.model.toUpperCase()})`;
  } else if (A && A.pos) {
    // Beteiligungen an Tech-/AI-Konzernen geben einen kleinen Tech-Transfer-Bonus
    let aiVal = 0, totVal = 0;
    for (const id in A.pos) {
      const x = I(id); if (!x || x.cls !== 'stock') continue;
      const val = (A.pos[id].qty || 0) * x.price;
      totVal += val;
      if (TECH_CFG.AI_TICKERS.includes(id) || TECH_CFG.TECH_SECTORS.includes(x.sector)) aiVal += val;
    }
    if (totVal > 0 && aiVal / totVal >= 0.35) {
      techLevel = clamp(Math.round(18 + (aiVal / totVal) * 28), 18, 46);
      isAi = aiVal / totVal >= 0.55;
      source = 'Tech-Portfolio';
    }
  }
  const compLvl = c.inv.infra.compute_cluster || 0;
  techLevel = clamp(techLevel + compLvl * 6, 0, 100);
  const offenseMult = 1 + techLevel * TECH_CFG.TECH_OFFENSE_MULT + (isAi ? TECH_CFG.AI_SECTOR_BONUS : 0) + compLvl * 0.06;
  const defenseBase = techLevel * TECH_CFG.TECH_DEFENSE_MULT * 55 + (isAi ? 10 : 0);
  const targetValueMult = isAi ? TECH_CFG.AI_TARGET_VALUE_MULT : 1;
  return {
    techLevel,
    isAi,
    source,
    offenseMult: Math.round(offenseMult * 1000) / 1000,
    defenseBase: Math.round(defenseBase * 10) / 10,
    targetValueMult
  };
}

export function cyStockTechProfile(x) {
  if (!x) return { techLevel: 30, isAi: false, targetValueMult: 1, defenseBase: 28 };
  const isAi = TECH_CFG.AI_TICKERS.includes(x.id) || TECH_CFG.TECH_SECTORS.includes(x.sector);
  const cap = (x.price || 1) * (x.shares || 1);
  const sizePts = clamp(Math.log10(Math.max(1e6, cap)) * 8 - 40, 8, 38);
  const techLevel = clamp(Math.round((isAi ? 45 : 22) + sizePts), 15, 95);
  const defenseBase = Math.round(techLevel * 0.62 + (x.sector === 'fin' ? 14 : 0));
  return {
    techLevel,
    isAi,
    defenseBase,
    targetValueMult: isAi ? TECH_CFG.AI_TARGET_VALUE_MULT : (x.sector === 'fin' ? 1.25 : 1)
  };
}

/* ---------- Squad-Stats & Synergien ---------- */
export function cyActiveSynergies(ops, sq) {
  const list = ops.filter(o => o.sq === sq);
  const counts = {};
  for (const o of list) counts[o.role] = (counts[o.role] || 0) + 1;
  const active = [];
  for (const s of CY_SYNERGIES) {
    if (s.sq !== sq) continue;
    let ok = true;
    if (s.need) for (const r of s.need) if (!counts[r]) ok = false;
    if (s.needCount) for (const r in s.needCount) if ((counts[r] || 0) < s.needCount[r]) ok = false;
    if (ok) active.push(s);
  }
  return active;
}

export function cySquadStats(A, sq = 'red') {
  const c = cyAcct(A);
  const list = c.ops.filter(o => o.sq === sq);
  const tech = cyTechProfile(A);
  const syns = cyActiveSynergies(c.ops, sq);
  let atk = 0, def = 0, stealth = 0, impact = 0, techPow = 0;
  let costMult = 1, heatMult = 1, lootMult = 1, impactMult = 1, trapBonus = 0, bankBonus = 0, aiExtra = 0;

  for (const o of list) {
    const loyF = clamp(0.65 + (o.loy / 100) * 0.45, 0.65, 1.10);
    const lvlF = 1 + Math.max(0, (o.lvl || 1) - 1) * 0.08;
    const m = loyF * lvlF;
    atk += (o.st.atk || 0) * m;
    def += (o.st.def || 0) * m;
    stealth += (o.st.stealth || 0) * m;
    impact += (o.st.impact || 0) * m;
    if (o.role === 'ai') techPow += (o.st.atk + o.st.def) * 0.5 * m * (tech.isAi ? 1.35 : 1.0);
    if (o.tr === 'ghost') heatMult *= 0.78;
    if (o.tr === 'loose_lips') heatMult *= 1.18;
    if (o.tr === 'night_owl') costMult *= 0.85;
    if (o.tr === 'ex_quant') bankBonus += 0.14;
    if (o.tr === 'ai_whisperer' && tech.isAi) aiExtra += 0.15;
  }

  for (const s of syns) {
    if (s.atk) atk *= 1 + s.atk;
    if (s.def) def *= 1 + s.def;
    if (s.loot) lootMult *= 1 + s.loot;
    if (s.heat) heatMult *= Math.max(0.4, 1 + s.heat);
    if (s.impact) impactMult *= 1 + s.impact;
    if (s.cost) costMult *= Math.max(0.5, 1 + s.cost);
    if (s.trap) trapBonus += s.trap;
  }

  // Infrastruktur
  const infra = c.inv.infra || {};
  heatMult *= Math.max(0.5, 1 - (infra.proxy_cluster || 0) * 0.10);
  def += (infra.siem_ids || 0) * 14;
  trapBonus += (infra.honeypot || 0) * 0.12;
  if (sq === 'red') atk = (atk + techPow * 0.35) * (1 + aiExtra);
  if (sq === 'blue') def = (def + techPow * 0.25 + tech.defenseBase) * (1 + aiExtra * 0.5);

  const upkeepDay = c.ops.reduce((s, o) => s + (o.upkeep || 0), 0);
  return {
    count: list.length,
    atk: Math.round(atk),
    def: Math.round(def),
    stealth: Math.round(stealth),
    impact: Math.round(impact),
    syns,
    costMult: Math.round(costMult * 100) / 100,
    heatMult: Math.round(heatMult * 100) / 100,
    lootMult: Math.round(lootMult * 100) / 100,
    impactMult: Math.round(impactMult * 100) / 100,
    trapChance: clamp(trapBonus, 0, 0.45),
    bankBonus: Math.min(0.35, bankBonus),
    upkeepDay,
    tech
  };
}

/** Diminishing-Returns-Kurve für Defense: erreicht nie 100 %. */
export function cyDefenseFactor(rawDef) {
  return clamp(1 - Math.exp(-TECH_CFG.DEFENSE_DIMINISHING_K * Math.max(0, rawDef)), 0, 0.78);
}

/* ---------- Talent-Generator & Marktplatz ---------- */
function pickTier(forceHigh = false) {
  if (forceHigh) return Math.random() < 0.3 ? 'mythic' : 'principal';
  const sum = CY_TIER_ORDER.reduce((s, k) => s + CY_TIERS[k].w, 0);
  let r = Math.random() * sum;
  for (const k of CY_TIER_ORDER) {
    r -= CY_TIERS[k].w;
    if (r <= 0) return k;
  }
  return 'junior';
}

const ri = (a, b) => a + Math.floor(Math.random() * (b - a + 1));

export function cyGenOperative(tierOverride, roleOverride) {
  const C = cyState();
  const tierId = tierOverride && CY_TIERS[tierOverride] ? tierOverride : pickTier(false);
  const T = CY_TIERS[tierId];
  const roleKeys = Object.keys(CY_ROLES);
  const roleId = roleOverride && CY_ROLES[roleOverride] ? roleOverride : pick(roleKeys);
  const R = CY_ROLES[roleId];
  const traitId = Math.random() < 0.72 ? pick(Object.keys(CY_TRAITS)) : null;
  const lo = T.stat[0], hi = T.stat[1];
  const base = () => ri(lo, hi);
  const st = {
    atk: clamp(base() + (R.primary === 'atk' || R.primary === 'tech' ? 10 : -5), 10, 99),
    def: clamp(base() + (R.primary === 'def' ? 14 : -6), 10, 99),
    stealth: clamp(base() + (R.primary === 'stealth' ? 12 : -4), 10, 99),
    impact: clamp(base() + (R.primary === 'impact' ? 12 : -4), 10, 99)
  };
  const disc = traitId === 'loose_lips' ? 0.75 : 1;
  const jitter = 0.88 + Math.random() * 0.24;
  const price = Math.max(cyMoney(300), Math.round(T.price * disc * jitter));
  const upkeep = Math.max(cyMoney(15), Math.round(T.upkeep * disc * jitter));
  const id = 'op' + (C.opSeq++);
  return {
    id,
    name: `${pick(CY_NAMES_FIRST)} ${pick(CY_NAMES_LAST)}`,
    handle: pick(CY_HANDLES) + ri(10, 99),
    tier: tierId,
    role: roleId,
    tr: traitId,
    st,
    price,
    upkeep,
    lvl: 1,
    xp: 0,
    loy: ri(76, 94),
    sq: R.sq
  };
}

export function cyRotateMarket(force = false) {
  const C = cyState();
  if (!force && C.market.length >= CY_LIMITS.marketSize && M.t < (C.rotAt || 0)) return false;
  const list = [];
  const roles = Object.keys(CY_ROLES);
  // Sicherstellen, dass jede Rolle mindestens einmal vorkommt
  for (const r of roles) list.push(cyGenOperative(null, r));
  while (list.length < CY_LIMITS.marketSize) {
    const hi = C.ev && C.ev.id === 'black_auction' && list.length === CY_LIMITS.marketSize - 1;
    list.push(cyGenOperative(hi ? pickTier(true) : null, null));
  }
  C.market = list;
  C.rotAt = M.t + CY_LIMITS.marketRotateMs;
  cyBump();
  return true;
}

/* ---------- Talent kaufen, feuern, Squad zuordnen ---------- */
export function cyBuyOperative(A, b) {
  if (cyCheckIdem(A, b.idem)) return null;
  const C = cyState(), c = cyAcct(A);
  if (c.ops.length >= CY_LIMITS.maxOperatives) return `Maximal ${CY_LIMITS.maxOperatives} Spezialisten gleichzeitig im Team.`;
  const idx = C.market.findIndex(o => o.id === String(b.id || ''));
  if (idx < 0) return 'Dieser Spezialist ist nicht mehr auf dem Marktplatz verfügbar.';
  const op = C.market[idx];
  if (availCash(A) < op.price) return `Nicht genug Guthaben (${fmtE(op.price, 0)} benötigt).`;
  A.cash = r2(A.cash - op.price);
  book(A, 'cyber', -op.price, `Recruiting ${op.name} (${CY_TIERS[op.tier].name})`);
  ENV.fee(op.price);
  C.market.splice(idx, 1);
  // Ziel-Squad prüfen (maxSquadSize)
  const targetSq = CY_ROLES[op.role].sq;
  const countInSq = c.ops.filter(o => o.sq === targetSq).length;
  op.sq = countInSq < CY_LIMITS.maxSquadSize ? targetSq : 'bench';
  op.hiredAt = M.t;
  c.ops.push(op);
  cyBump();
  ENV.note(A, `Rekrutiert: ${op.name} (${CY_ROLES[op.role].short}, ${CY_TIERS[op.tier].name}) für ${fmtE(op.price, 0)}.`, 'up', 'info');
  ENV.dirty(A);
  return null;
}

export function cyFireOperative(A, b) {
  const c = cyAcct(A);
  const idx = c.ops.findIndex(o => o.id === String(b.id || ''));
  if (idx < 0) return 'Spezialist nicht gefunden.';
  const [op] = c.ops.splice(idx, 1);
  // Eventuelles Markt-Listing entfernen
  const C = cyState();
  C.pmkt = C.pmkt.filter(l => !(l.uid === A.uid && l.op.id === op.id));
  cyBump();
  ENV.note(A, `${op.name} wurde aus dem Team entlassen (spart ${fmtE(op.upkeep, 0)}/Tag).`, '', 'info');
  ENV.dirty(A);
  return null;
}

export function cySetSquad(A, b) {
  const c = cyAcct(A);
  const op = c.ops.find(o => o.id === String(b.id || ''));
  if (!op) return 'Spezialist nicht gefunden.';
  const sq = ['red', 'blue', 'bench'].includes(b.sq) ? b.sq : 'bench';
  if (sq !== 'bench' && op.sq !== sq && c.ops.filter(o => o.sq === sq).length >= CY_LIMITS.maxSquadSize) {
    return `Im ${sq === 'red' ? 'Red Team' : 'Blue Team'} sind maximal ${CY_LIMITS.maxSquadSize} Plätze frei.`;
  }
  op.sq = sq;
  ENV.dirty(A);
  return null;
}

/* ---------- Spieler-Transfermarkt ---------- */
export function cyListOperative(A, b) {
  const C = cyState(), c = cyAcct(A);
  const op = c.ops.find(o => o.id === String(b.id || ''));
  if (!op) return 'Spezialist nicht gefunden.';
  const price = r2(Number(b.price));
  if (!Number.isFinite(price) || price < cyMoney(200) || price > cyMoney(5e6)) return 'Ungültiger Transferpreis.';
  C.pmkt = C.pmkt.filter(l => !(l.uid === A.uid && l.op.id === op.id));
  if (C.pmkt.length >= CY_LIMITS.maxPlayerListings) return 'Der Transfermarkt ist voll.';
  C.pmkt.push({ lid: 'pl' + (C.opSeq++), uid: A.uid, seller: A.name, price, t: M.t, op: Object.assign({}, op) });
  cyBump();
  ENV.note(A, `${op.name} für ${fmtE(price, 0)} auf dem Transfermarkt gelistet.`, '', 'info');
  ENV.dirty(A);
  return null;
}

export function cyBuyPlayerListing(A, b) {
  if (cyCheckIdem(A, b.idem)) return null;
  const C = cyState(), c = cyAcct(A);
  if (c.ops.length >= CY_LIMITS.maxOperatives) return `Maximal ${CY_LIMITS.maxOperatives} Spezialisten im Team.`;
  const idx = C.pmkt.findIndex(l => l.lid === String(b.lid || ''));
  if (idx < 0) return 'Angebot nicht mehr verfügbar.';
  const L = C.pmkt[idx];
  if (L.uid === A.uid) { C.pmkt.splice(idx, 1); cyBump(); return null; }
  const S = cyAccOf(L.uid);
  if (!S) { C.pmkt.splice(idx, 1); cyBump(); return 'Verkäufer nicht gefunden.'; }
  const sc = cyAcct(S), sIdx = sc.ops.findIndex(o => o.id === L.op.id);
  if (sIdx < 0) { C.pmkt.splice(idx, 1); cyBump(); return 'Spezialist gehört dem Verkäufer nicht mehr.'; }
  if (availCash(A) < L.price) return `Nicht genug Guthaben (${fmtE(L.price, 0)}).`;
  const fee = r2(L.price * 0.05), net = r2(L.price - fee);
  A.cash = r2(A.cash - L.price);
  S.cash = r2(S.cash + net);
  book(A, 'cyber', -L.price, `Transfer ${L.op.name} von ${S.name}`);
  book(S, 'cyber', net, `Transfer-Erlös ${L.op.name} an ${A.name}`);
  ENV.fee(fee);
  const [op] = sc.ops.splice(sIdx, 1);
  op.sq = c.ops.filter(o => o.sq === CY_ROLES[op.role].sq).length < CY_LIMITS.maxSquadSize ? CY_ROLES[op.role].sq : 'bench';
  op.loy = clamp(op.loy + 10, 65, 95);
  c.ops.push(op);
  C.pmkt.splice(idx, 1);
  cyBump();
  ENV.note(A, `Transfer abgeschlossen: ${op.name} wechselt in dein Team.`, 'up', 'info');
  ENV.note(S, `Transfer: ${A.name} hat ${op.name} für ${fmtE(net, 0)} netto übernommen.`, 'up', 'info');
  ENV.dirty(A); ENV.dirty(S);
  return null;
}

/* ---------- Poaching (Abwerben) mit Counter-Retention ---------- */
export function cyPoach(A, b) {
  if (cyCheckIdem(A, b.idem)) return null;
  const c = cyAcct(A);
  if (c.ops.length >= CY_LIMITS.maxOperatives) return `Maximal ${CY_LIMITS.maxOperatives} Spezialisten im Team.`;
  const T = cyAccOf(Number(b.uid));
  if (!T || T.uid === A.uid) return 'Zielspieler nicht gefunden.';
  const tc = cyAcct(T);
  const op = tc.ops.find(o => o.id === String(b.opId || ''));
  if (!op) return 'Spezialist beim Ziel nicht gefunden.';
  const minOffer = Math.round(op.price * (op.loy < CY_LIMITS.poachMaxLoyalty ? 1.15 : 1.65));
  const offer = r2(Number(b.offer));
  if (!Number.isFinite(offer) || offer < minOffer) {
    return `Abwerbe-Gebot zu niedrig (mindestens ${fmtE(minOffer, 0)}${op.loy >= CY_LIMITS.poachMaxLoyalty ? ' wegen hoher Loyalty' : ''}).`;
  }
  if (availCash(A) < offer) return `Nicht genug Guthaben (${fmtE(offer, 0)}).`;
  if (tc.pr.length >= CY_LIMITS.maxPendingPoach) return 'Bei diesem Spieler laufen bereits zu viele Abwerbeversuche.';
  if (tc.pr.some(p => p.opId === op.id)) return 'Für diesen Spezialisten läuft bereits ein Abwerbeangebot.';
  A.cash = r2(A.cash - offer);
  book(A, 'cyber', -offer, `Abwerbe-Escrow für ${op.name}`);
  const pid = 'po' + (cyState().opSeq++);
  tc.pr.push({ id: pid, from: A.uid, fromNm: A.name, opId: op.id, opNm: op.name, offer, until: M.t + CY_LIMITS.poachExpireMs });
  ENV.note(A, `Abwerbeangebot (${fmtE(offer, 0)}) für ${op.name} an ${T.name} gesendet.`, '', 'info');
  ENV.note(T, `Abwerbeversuch! ${A.name} bietet ${fmtE(offer, 0)} für ${op.name}. Kontere innerhalb von 24 h im Cyber-Ops-Tab!`, 'dn', 'risk');
  ENV.dirty(A); ENV.dirty(T);
  return null;
}

export function cyCounterPoach(A, b) {
  const c = cyAcct(A);
  const idx = c.pr.findIndex(p => p.id === String(b.id || ''));
  if (idx < 0) return 'Abwerbeangebot nicht gefunden.';
  const P = c.pr[idx];
  const B = cyAccOf(P.from);
  const opIdx = c.ops.findIndex(o => o.id === P.opId);
  if (opIdx < 0) { c.pr.splice(idx, 1); ENV.dirty(A); return 'Spezialist nicht mehr im Team.'; }
  const op = c.ops[opIdx];
  if (b.retain) {
    const cost = r2(P.offer * 0.45 * CY_LIMITS.poachCounterMult);
    if (availCash(A) < cost) return `Retention-Bonus kostet ${fmtE(cost, 0)}.`;
    A.cash = r2(A.cash - cost);
    book(A, 'cyber', -cost, `Retention-Bonus ${op.name}`);
    ENV.fee(cost);
    op.loy = clamp(op.loy + 22, 0, 100);
    if (B) { B.cash = r2(B.cash + P.offer); book(B, 'cyber', P.offer, `Abwerbe-Escrow zurück (${op.name})`); ENV.note(B, `${A.name} hat dein Abwerbeangebot für ${op.name} gekontert.`, '', 'info'); ENV.dirty(B); }
    c.pr.splice(idx, 1);
    ENV.note(A, `${op.name} bleibt im Team (Loyalty ${op.loy} %).`, 'up', 'info');
    ENV.dirty(A);
    return null;
  }
  // Akzeptieren / ziehen lassen
  c.pr.splice(idx, 1);
  const comp = r2(P.offer * 0.75);
  A.cash = r2(A.cash + comp);
  book(A, 'cyber', comp, `Ablöse für ${op.name}`);
  ENV.fee(r2(P.offer - comp));
  c.ops.splice(opIdx, 1);
  if (B) {
    const bc = cyAcct(B);
    if (bc.ops.length < CY_LIMITS.maxOperatives) {
      op.sq = bc.ops.filter(o => o.sq === CY_ROLES[op.role].sq).length < CY_LIMITS.maxSquadSize ? CY_ROLES[op.role].sq : 'bench';
      op.loy = 82;
      bc.ops.push(op);
      ENV.note(B, `Abwerbung erfolgreich: ${op.name} arbeitet jetzt für dein Team!`, 'up', 'info');
    } else {
      B.cash = r2(B.cash + P.offer);
      book(B, 'cyber', P.offer, `Abwerbung abgebrochen (Team voll)`);
    }
    ENV.dirty(B);
  }
  ENV.dirty(A);
  return null;
}

/* ---------- Infrastruktur, Zero-Days, Bug-Bounty, Versicherung, Blueprints ---------- */
export function cyUpgrade(A, b) {
  if (cyCheckIdem(A, b.idem)) return null;
  const c = cyAcct(A), k = String(b.k || '');
  if (k === 'buy_zd') {
    const maxZd = cyMaxZeroDays(A);
    if ((c.inv.zd || 0) >= maxZd) return `Zero-Day-Vault ist voll (${maxZd}).`;
    const cost = CY_LIMITS.zdMarketPrice;
    if (availCash(A) < cost) return `Ein Zero-Day kostet ${fmtE(cost, 0)}.`;
    A.cash = r2(A.cash - cost);
    book(A, 'cyber', -cost, 'Schwarzmarkt Zero-Day');
    ENV.fee(cost);
    c.inv.zd = (c.inv.zd || 0) + 1;
    ENV.note(A, `Zero-Day erworben (Bestand: ${c.inv.zd}/${maxZd}).`, 'up', 'info');
    ENV.dirty(A);
    return null;
  }
  const def = CY_INFRA[k];
  if (!def) return 'Unbekanntes Upgrade.';
  const cur = c.inv.infra[k] || 0;
  if (cur >= def.max) return `${def.name} ist bereits auf Maximalstufe.`;
  const cost = def.cost[cur];
  if (availCash(A) < cost) return `${def.name} Stufe ${cur + 1} kostet ${fmtE(cost, 0)}.`;
  A.cash = r2(A.cash - cost);
  book(A, 'cyber', -cost, `Cyber-Ausbau ${def.name} St. ${cur + 1}`);
  ENV.fee(cost);
  c.inv.infra[k] = cur + 1;
  ENV.note(A, `${def.name} auf Stufe ${cur + 1} ausgebaut.`, 'up', 'info');
  ENV.dirty(A);
  return null;
}

export function cySetBounty(A, b) {
  const c = cyAcct(A), amt = r2(Number(b.amt));
  if (!Number.isFinite(amt) || amt < 0 || amt > CY_LIMITS.bountyMax) {
    return `Bug-Bounty-Budget: 0 bis ${fmtE(CY_LIMITS.bountyMax, 0)}.`;
  }
  const diff = r2(amt - (c.inv.bounty || 0));
  if (diff > 0 && availCash(A) < diff) return `Nicht genug Guthaben (${fmtE(diff, 0)} benötigt).`;
  A.cash = r2(A.cash - diff);
  if (diff !== 0) book(A, 'cyber', -diff, diff > 0 ? 'Bug-Bounty-Budget aufgestockt' : 'Bug-Bounty-Budget gesenkt');
  c.inv.bounty = amt;
  ENV.dirty(A);
  return null;
}

export function cySetInsurance(A, b) {
  const c = cyAcct(A);
  c.inv.ins = b.on ? 1 : 0;
  ENV.note(A, c.inv.ins ? `Cyber-Versicherung aktiv (${fmtE(CY_LIMITS.insPremiumDay, 0)}/Tag, ${Math.round(CY_LIMITS.insCoverRatio * 100)} % Deckung).` : 'Cyber-Versicherung gekündigt.', '', 'info');
  ENV.dirty(A);
  return null;
}

export function cyUseBlueprint(A, b) {
  if (cyCheckIdem(A, b.idem)) return null;
  const c = cyAcct(A);
  if (!c.inv.bp.length) return 'Keine Blueprint-Tokens vorhanden.';
  const mode = b.mode === 'sell' ? 'sell' : 'apply';
  const bp = c.inv.bp.shift();
  if (mode === 'sell') {
    const val = r2(CY_LIMITS.bpSellBase * (bp.mult || 1));
    A.cash = r2(A.cash + val);
    book(A, 'cyber', val, `Blueprint-Verkauf (${bp.src})`);
    c.heat = clamp(c.heat + 8, 0, CY_LIMITS.heatCap);
    ENV.note(A, `Blueprint aus ${bp.src} für ${fmtE(val, 0)} verkauft (+8 Heat).`, 'up', 'info');
    ENV.dirty(A);
    return null;
  }
  const v = A.venture;
  if (!v || (v.status !== 'private_startup' && v.status !== 'public_listed')) {
    c.inv.bp.unshift(bp);
    return 'Du brauchst ein aktives Startup, um einen Blueprint einzubauen (alternativ auf dem Schwarzmarkt verkaufen).';
  }
  v.pmf = clamp((v.pmf || 0) + CY_LIMITS.bpBoostPmf * (bp.mult || 1), 0, 100);
  v.quality = clamp((v.quality || 0) + CY_LIMITS.bpBoostQual * (bp.mult || 1), 0, 100);
  ENV.note(A, `Blueprint (${bp.src}) integriert: PMF +${fmt(CY_LIMITS.bpBoostPmf * (bp.mult || 1), 1)}, Qualität +${fmt(CY_LIMITS.bpBoostQual * (bp.mult || 1), 1)}.`, 'up', 'info');
  ENV.dirty(A);
  return null;
}
