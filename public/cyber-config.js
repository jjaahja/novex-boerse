// NOVEX – Cyber Ops: Zentrale Balancing-Konfiguration (alle Koeffizienten an einem Ort).
// SCALE = 1 für das aktuelle main-Niveau (Startkapital 10.000 €, Reserve 1 Mio. €).
// Für das geplante ×100-Update („Kapital“, Phase 1) genügt SCALE = 100.

export const CY_SCALE = 1;
export const cyMoney = v => Math.round(v * CY_SCALE);

export const CY_LIMITS = {
  marketSize: 12,
  marketRotateMs: 4 * 3600000,    // NPC-Talentpool rotiert alle 4 Stunden
  maxOperatives: 10,
  maxSquadSize: 5,
  maxZeroDays: 12,
  maxBlueprints: 20,
  maxActiveOps: 3,
  maxOpsLog: 50,
  maxPlayerOpsHist: 24,
  maxPendingPoach: 4,
  maxPendingRansom: 3,
  maxPlayerListings: 24,
  baseCompute: 100,
  computePerDay: 45,
  newbieProtectMs: 7 * 86400000,  // Schutz für junge Spieler-Startups (7 Tage)
  smallCapProtect: cyMoney(5e6),  // Schutz für kleine Börsenwerte (< 5 Mio. €)
  shieldMs: {
    TECH_STEAL: 8 * 3600000,
    MARKET_SHOCK: 10 * 3600000,
    BANK_DISRUPTION: 12 * 3600000,
    RANSOMWARE: 12 * 3600000,
    PULSE_HIJACK: 6 * 3600000,
    FALSE_FLAG: 4 * 3600000
  },
  poachMaxLoyalty: 75,            // Abwerbung nur bei Loyalty < 75 % (oder Aufschlag)
  poachExpireMs: 24 * 3600000,
  ransomExpireMs: 24 * 3600000,
  eventMinMs: 2 * 86400000,
  eventMaxMs: 5 * 86400000,
  heatCap: 150,
  heatDecayPerDay: 6,
  heatFineAt: 70,
  heatClawbackAt: 80,
  heatFreezeAt: 100,
  freezeMs: 2 * 86400000,
  shortConflictHours: 48,
  mgMaxBonus: 0.16,               // Skill-Minigame: max. +16 % (nie garantierter Sieg)
  mgCooldownMs: 15000,
  mgPerHour: 30,
  zdMarketPrice: cyMoney(1800),   // Schwarzmarkt-Zero-Day
  bpSellBase: cyMoney(4500),      // Schwarzmarkt-Verkaufspreis eines Blueprints
  bpBoostPmf: 2.5,
  bpBoostQual: 2.0,
  forensicCost: cyMoney(1500),
  insPremiumDay: cyMoney(250),    // Cyber-Versicherung: Tagesprämie (Basis)
  insCoverRatio: 0.45,            // 45 % Schadenserstattung
  bountyMax: cyMoney(50000),
  bountyDivisor: cyMoney(2500),   // je 2.500 € Budget steigender Schutz (gedeckelt)
  bountyMaxDef: 24,
  poachCounterMult: 1.15          // Retention-Kosten: 115 % des Gebotsanteils
};

/* ---------- AI- & Tech-Vorteil (zentral konfigurierbar) ---------- */
export const TECH_CFG = {
  TECH_OFFENSE_MULT: 0.008,       // je Tech-Level-Punkt (0–100) → bis +80 % roh
  TECH_DEFENSE_MULT: 0.007,
  AI_SECTOR_BONUS: 0.18,          // +18 % für AI/Tech/Semi-Unternehmen & AI-Startups
  AI_TARGET_VALUE_MULT: 1.45,     // High-Value-Target Trade-off (mehr Loot & Attraktivität)
  DEFENSE_DIMINISHING_K: 0.018,   // Sigmoid/Sättigung: Verteidigung erreicht nie 100 %
  OP_CHANCE_MIN: 0.08,
  OP_CHANCE_MAX: 0.88,
  AI_TICKERS: ['MVDA', 'QNTX', 'SRVN', 'SNWF', 'OKRL', 'ABET', 'MHRD', 'PEAR', 'AMDX', 'ASMR', 'TSMK', 'INTL', 'ATLS', 'ADOB'],
  BANK_TICKERS: ['DBNK', 'JPMG', 'GSAC', 'CBZE', 'PAYP', 'ADYN', 'KLRN', 'SQRB', 'RVLT', 'VIZZ', 'ALNX', 'BRKS', 'MCHR'],
  TECH_SECTORS: ['tech', 'semi'],
  TECH_MODELS: ['saas', 'fintech', 'deeptech']
};

/* ---------- Spezialisten-Tiers ---------- */
export const CY_TIERS = {
  junior:    { id: 'junior',    name: 'Junior',    w: 40, stat: [22, 42], price: cyMoney(900),   upkeep: cyMoney(45),  xpNeed: 80,  badge: 'JNR' },
  mid:       { id: 'mid',       name: 'Mid',       w: 32, stat: [40, 62], price: cyMoney(2400),  upkeep: cyMoney(110), xpNeed: 130, badge: 'MID' },
  senior:    { id: 'senior',    name: 'Senior',    w: 18, stat: [60, 78], price: cyMoney(6200),  upkeep: cyMoney(260), xpNeed: 200, badge: 'SNR' },
  principal: { id: 'principal', name: 'Principal', w: 8,  stat: [75, 90], price: cyMoney(16500), upkeep: cyMoney(640), xpNeed: 300, badge: 'PRC' },
  mythic:    { id: 'mythic',    name: 'Mythic',    w: 2,  stat: [88, 99], price: cyMoney(42000), upkeep: cyMoney(1450),xpNeed: 450, badge: 'MYT' }
};
export const CY_TIER_ORDER = ['junior', 'mid', 'senior', 'principal', 'mythic'];

/* ---------- Rollen ---------- */
export const CY_ROLES = {
  exploit: { id: 'exploit', name: 'Exploit Researcher', short: 'Exploit', sq: 'red',  primary: 'atk', desc: 'Erhöht Durchschlagskraft & generiert Zero-Days.' },
  ai:      { id: 'ai',      name: 'AI / Algo Specialist', short: 'AI/Algo', sq: 'red',  primary: 'tech', desc: 'Skaliert stark mit AI-/Tech-Unternehmen, senkt Ops-Kosten.' },
  social:  { id: 'social',  name: 'Social Engineer', short: 'Social', sq: 'red',  primary: 'stealth', desc: 'Stärkt Pulse-Hijacks, Ransomware-Verhandlung & Täuschung.' },
  infra:   { id: 'infra',   name: 'Infra Operator', short: 'Infra', sq: 'red',  primary: 'impact', desc: 'Maximiert Dauer & Stärke von Kurs-/Liquiditätsschocks.' },
  exfil:   { id: 'exfil',   name: 'Data Exfiltrator', short: 'Exfil', sq: 'red',  primary: 'stealth', desc: 'Verbessert IP-/Blueprint-Loot & Spurenverwischung.' },
  blue:    { id: 'blue',    name: 'Blue-Team Architect', short: 'Blue Team', sq: 'blue', primary: 'def', desc: 'Passiver Firewall-, Erkennungs- & Honeypot-Spezialist.' }
};

/* ---------- Traits / Perks ---------- */
export const CY_TRAITS = {
  ex_quant:     { id: 'ex_quant',     name: 'Ex-Quant',       desc: '+14 % Wirkung gegen Banken & Finanz-Ziele.' },
  ghost:        { id: 'ghost',        name: 'Ghost Protocol', desc: '−22 % Attribution- & Heat-Risiko.' },
  night_owl:    { id: 'night_owl',    name: 'Night Owl',      desc: '−15 % Compute-Kosten & schnellerer Cooldown.' },
  loose_lips:   { id: 'loose_lips',   name: 'Loose Lips',     desc: '−25 % Preis & Gehalt, aber +18 % Entdeckungsrisiko.' },
  bug_hunter:   { id: 'bug_hunter',   name: 'Bug Hunter',     desc: 'Passive Bug-Bounty-Einnahmen im Tageslauf.' },
  ai_whisperer: { id: 'ai_whisperer', name: 'AI Whisperer',   desc: '+15 % Extra-Bonus in AI-/Tech-Startups.' }
};

/* ---------- Squad-Synergien ---------- */
export const CY_SYNERGIES = [
  { id: 'silent_extraction', name: 'Silent Extraction', sq: 'red',  need: ['exploit', 'exfil'], loot: 0.18, heat: -0.20, desc: '+18 % Loot, −20 % Entdeckungsrisiko' },
  { id: 'panic_cascade',     name: 'Panic Cascade',     sq: 'red',  need: ['social', 'infra'],  impact: 0.22, atk: 0.04, desc: '+22 % Schock-Wirkung, +4 % Erfolg' },
  { id: 'ai_swarm',          name: 'AI Swarm',          sq: 'red',  need: ['ai', 'exploit'],    atk: 0.10, cost: -0.15, desc: '+10 % Angriff, −15 % Ops-Kosten' },
  { id: 'iron_dome',         name: 'Iron Dome',         sq: 'blue', need: ['blue', 'ai'],       def: 0.20, desc: '+20 % Verteidigung & Forensik' },
  { id: 'layered_defense',   name: 'Layered Defense',   sq: 'blue', needCount: { blue: 2 },     def: 0.18, trap: 0.10, desc: '+18 % Defense, +10 % Honeypot-Chance' }
];

/* ---------- Infrastruktur & Tech-Stack (Level 0–3) ---------- */
export const CY_INFRA = {
  zd_vault:        { id: 'zd_vault',        name: 'Zero-Day-Vault',      max: 3, cost: [2000, 5500, 14000].map(cyMoney),  desc: '+2 max. Zero-Days & schnellere Eigenentwicklung je Stufe.' },
  proxy_cluster:   { id: 'proxy_cluster',   name: 'Proxy-Cluster',       max: 3, cost: [1800, 4800, 12000].map(cyMoney),  desc: '−10 % Heat & Attribution je Stufe.' },
  compute_cluster: { id: 'compute_cluster', name: 'Compute-Cluster (AI)',max: 3, cost: [2500, 6800, 18000].map(cyMoney),  desc: '+35 max. Compute & +6 % AI-Ops-Bonus je Stufe.' },
  siem_ids:        { id: 'siem_ids',        name: 'Auto SIEM / IDS',     max: 3, cost: [2200, 6000, 15000].map(cyMoney),  desc: '+14 Defense & +12 % Forensik-Chance je Stufe.' },
  honeypot:        { id: 'honeypot',        name: 'Honeypot-Decoys',     max: 3, cost: [1900, 5200, 13000].map(cyMoney),  desc: '+12 % Falle: enttarnt Angreifer & stoppt den Angriff sofort.' },
  legal_pr:        { id: 'legal_pr',        name: 'Legal / PR Retainer', max: 3, cost: [2000, 5600, 14500].map(cyMoney),  desc: '−15 % Heat-Strafen & schnellere Pulse-Dementis je Stufe.' }
};

/* ---------- Operations-Katalog ---------- */
export const CY_OPS = {
  TECH_STEAL: {
    id: 'TECH_STEAL', name: 'IP- / Tech-Diebstahl', short: 'Tech Steal',
    cost: cyMoney(1200), zd: 1, compute: 28, heatBase: 14, baseOdds: 0.44,
    maxImpact: 0.03, targets: ['stock', 'venture'],
    desc: 'Stiehlt einen gekappten Blueprint-Token oder Sprint-Fortschritt (lukrativ bei AI-/Tech-Zielen).'
  },
  MARKET_SHOCK: {
    id: 'MARKET_SHOCK', name: 'Infrastruktur- / Kurs-Schock', short: 'Market Shock',
    cost: cyMoney(1800), zd: 1, compute: 35, heatBase: 20, baseOdds: 0.40,
    maxImpact: 0.065, targets: ['stock'],
    desc: 'Löst einen temporären Ausfall mit gedeckeltem Kurs-Schock & Erholungskurve aus.'
  },
  BANK_DISRUPTION: {
    id: 'BANK_DISRUPTION', name: 'Bank-Liquiditäts-Schock', short: 'Bank Strike',
    cost: cyMoney(2800), zd: 2, compute: 44, heatBase: 28, baseOdds: 0.34,
    maxImpact: 0.055, targets: ['bank', 'stock_bank'],
    desc: 'Drückt Bank-Reputation / Liquidität (Mini-Run) mit kleiner gedeckelter Fee-Beute.'
  },
  RANSOMWARE: {
    id: 'RANSOMWARE', name: 'Ransomware / Erpressung', short: 'Ransomware',
    cost: cyMoney(1500), zd: 1, compute: 32, heatBase: 22, baseOdds: 0.42,
    maxImpact: 0.04, targets: ['venture', 'bank', 'stock'],
    desc: 'Zwingt das Ziel in ein Dilemma: Zahlen, Verhandeln oder temporärer Rebuild-Malus.'
  },
  PULSE_HIJACK: {
    id: 'PULSE_HIJACK', name: 'Pulse-Hijack & Disinfo', short: 'Pulse Hijack',
    cost: cyMoney(900), zd: 0, compute: 22, heatBase: 16, baseOdds: 0.50,
    maxImpact: 0.038, targets: ['stock', 'bank', 'venture'],
    desc: 'Veröffentlicht einen simulierten Fake-Leak auf NOVEX Pulse (Dementi per PR/Forensik möglich).'
  },
  FALSE_FLAG: {
    id: 'FALSE_FLAG', name: 'False-Flag-Operation', short: 'False Flag',
    cost: cyMoney(2100), zd: 1, compute: 38, heatBase: 10, baseOdds: 0.38,
    maxImpact: 0.03, targets: ['stock', 'venture', 'bank'],
    desc: 'Leitet die öffentliche Spur auf einen Rivalen um — riskant, falls Forensik die Lüge entlarvt.'
  }
};
export const CY_OP_ORDER = Object.keys(CY_OPS);

/* ---------- Globale / Sektorale Cyber-World-Events ---------- */
export const CY_EVENTS = [
  { id: 'zd_leak_sector', name: 'Zero-Day-Leak im Tech-Sektor', sectors: ['tech', 'semi'], mod: { atk: 0.12, def: -0.08, heat: 1.0, cost: 1.0, loot: 1.15 }, desc: 'Öffentliche Schwachstelle: +12 % Angriff, +15 % Loot auf Tech & Halbleiter.' },
  { id: 'cloud_outage',   name: 'Globaler Cloud-Ausfall',        sectors: ['tech', 'semi', 'fin'], mod: { atk: 0.08, def: -0.14, heat: 0.9, cost: 1.0, loot: 1.05 }, desc: 'Überlastete Rechenzentren senken die Defense abhängiger Firmen.' },
  { id: 'ai_open_weight', name: 'Open-Weight AI Rush',           sectors: ['tech', 'semi'], mod: { atk: 0.05, def: 0.0, heat: 1.0, cost: 0.85, loot: 1.35 }, desc: 'AI-Modelle boomen: −15 % Ops-Kosten, +35 % Tech-/Blueprint-Loot.' },
  { id: 'sec_crackdown',  name: 'Aufsichts-Razzia (SEC Sweep)',  sectors: [], mod: { atk: -0.05, def: 0.08, heat: 2.0, cost: 1.1, loot: 1.0 }, desc: 'Doppelter Heat-Zuwachs bei Angriffen — Vorsicht bei Short-Kombos!' },
  { id: 'whistleblower',  name: 'Whistleblower-Saison',          sectors: ['fin', 'tech', 'cons'], mod: { atk: 0.09, def: -0.04, heat: 0.85, cost: 0.80, loot: 1.1 }, desc: 'Günstigere Social-Engineering- & Pulse-Hijack-Operationen.' },
  { id: 'black_auction',  name: 'Schwarzmarkt-Auktion',          sectors: [], mod: { atk: 0.04, def: 0.0, heat: 1.1, cost: 1.0, loot: 1.2 }, desc: 'Ein seltener Principal/Mythic-Spezialist & Zero-Day-Kit stehen bereit.' }
];

/* ---------- Realistische Namen (kein Matrix-Kitsch) ---------- */
export const CY_NAMES_FIRST = ['Elena', 'Marcus', 'Sora', 'Viktor', 'Nadia', 'Tomasz', 'Lina', 'Henrik', 'Amina', 'Julian', 'Mei', 'Dario', 'Klara', 'Rafael', 'Yuki', 'Samir', 'Petra', 'Devon', 'Maren', 'Tariq'];
export const CY_NAMES_LAST  = ['Kowalski', 'Vogel', 'Chen', 'Lindner', 'Okafor', 'Bauer', 'Novak', 'Richter', 'Takahashi', 'Keller', 'Alvarez', 'Hahn', 'Berger', 'Santos', 'Weber', 'Kranz', 'Patel', 'Sato', 'Moser', 'Falk'];
export const CY_HANDLES     = ['kestrel', 'velvet', 'ashford', 'marrow', 'cipher', 'bramble', 'cobalt', 'vesper', 'quartz', 'monarch', 'drift', 'meridian', 'sable', 'vector', 'nullbyte', 'ledger', 'prism', 'arc'];
