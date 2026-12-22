// NOVEX Börse – Cloudflare Worker + Durable Object
// Ein einziges Durable Object („Exchange“) hält den gemeinsamen Markt, alle Konten, Sitzungen und die Zentralbank.
//
// Sparsam für den Cloudflare-Free-Plan:
// - WebSockets im Hibernation-Modus: offene Tabs halten das Objekt nicht wach, Pings beantwortet Cloudflare selbst.
// - Live-Takt nur zu Börsenzeiten (täglich 08–22 Uhr) und nur, wenn jemand online ist. Nachts schläft das Objekt bis zur Eröffnung.
// - Gespeichert wird nur, was sich geändert hat; Kerzen in wenigen großen Zeilen statt einer pro Wertpapier.
// - Ein Nutzungszähler (Anfragen, geschriebene Zeilen) drosselt Takt und Speicherhäufigkeit, bevor ein Tageslimit erreicht wird.
import { DurableObject } from 'cloudflare:workers';
import * as E from '../public/market.js';
import { verify as mgVerify } from './mgcheck.js';
import { BUILD } from '../public/version.js';
import { packSeries, unpackSeries } from '../public/pack.js';

const TICK_MS = 5000;               // Live-Takt bei offener Börse
const HOT_SAVE_MS = 120000;         // Marktzustand sichern (nach Trades spätestens nach TOUCH_SAVE_MS, vor dem Einschlafen immer)
const CANDLE_SAVE_MS = 30 * 60000;  // Kerzenhistorie sichern (zusätzlich zum Börsenschluss und vor dem Einschlafen)
const LAZY_SAVE_MS = 15 * 60000;    // Vermögensverlauf der Konten sichern
const IDLE_SAVE_MS = 60000;         // Ohne Verbindungen: Restliches nach 1 Minute sichern, dann schlafen
const MAX_TABS = 3;                 // gleichzeitige Verbindungen je Spieler
const CHUNK = 10;                   // Wertpapiere je Kerzen-Zeile
const SESSION_DAYS = 30;
const DAY = 86400000;
// Tageskontingent des Free-Plans (Durable Objects, setzt um 00:00 UTC zurück) – Annahme, siehe README
export const BUDGET = { req: 100000, wr: 100000, gbs: 13000 };
const MEM_GB = 0.125;               // abgerechneter Arbeitsspeicher je aktivem Durable Object (128 MB)
const ROW_MAX = 1.5e6;              // Sicherheitsgrenze je Zeile (Cloudflare: höchstens 2 MB je Wert)
const TOUCH_SAVE_MS = 10000;        // nach Trades: Marktzustand spätestens nach 10 s sichern

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname.startsWith('/api/')) return env.EXCHANGE.get(env.EXCHANGE.idFromName('novex')).fetch(req);
    return env.ASSETS.fetch(req);
  }
};

/* ---------- Hilfen ---------- */
const json = (data, status = 200, headers = {}) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers } });
const num = (v, d) => { const n = Number(v); return isFinite(n) && n >= 0 ? n : d; };
const enc = new TextEncoder();
const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
const b64url = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
async function sha256(s) { return hex(await crypto.subtle.digest('SHA-256', enc.encode(s))); }
async function pbkdf2(pw, saltHex) {
  const key = await crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveBits']);
  const salt = new Uint8Array(saltHex.match(/../g).map(h => parseInt(h, 16)));
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 100000 }, key, 256));
}
function eqStr(a, b) { if (a.length !== b.length) return false; let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i); return r === 0; }
async function safeEq(a, b) { return eqStr(await sha256(a), await sha256(b)); }
const BERLIN = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
function berlinNow() {
  const now = Date.now(), p = {};
  for (const x of BERLIN.formatToParts(new Date(now))) p[x.type] = x.value;
  return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) + now % 1000;
}
// 9 Stellen reichen für Kurse und Quoten, würden bei Beträgen ab ~1 Mio. € aber Cent und später Euro abschneiden: große Werte behalten 16 Stellen (Cent exakt bis ~9e13 €).
const round9 = (k, v) => typeof v === 'number' && !Number.isInteger(v) ? +v.toPrecision(Math.abs(v) >= 1e6 ? 16 : 9) : v;
const ADM_CASH_MAX = 9e13; // 16 Stellen: bis hier bleiben Cent beim Speichern erhalten
const round7 = (k, v) => typeof v === 'number' && !Number.isInteger(v) ? +v.toPrecision(7) : v;
const round8 = (k, v) => typeof v === 'number' && !Number.isInteger(v) ? +v.toPrecision(8) : v;
const utcDay = () => Math.floor(Date.now() / DAY);
const tag = uid => 'u' + uid;

export class Exchange extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.env = env; this.sql = ctx.storage.sql;
    this.accts = new Map(); this.holds = new Map(); this.hdirty = new Set(); this.hlazy = new Set(); this.hseq = 0; this.lastHLazy = Date.now(); this.dirty = new Set(); this.lazy = new Set(); this.inbox = new Map(); this.fails = new Map();
    this.bank = null; this.bankDirty = false; this.adm = { ban: [] }; this.admlog = []; this.admDirty = false; this.hotDirty = false; this.candlesDirty = false; this.touched = false; this.legacy = false;
    this.lastHot = Date.now(); this.lastCandles = Date.now(); this.lastLazy = Date.now(); this.lastBoard = 0; this.savedClose = 0; this.resync = false; this.wasOpen = null;
    this.usage = { day: utcDay(), req: 0, wr: 0, awake: 0, wb: 0 }; this.lastAct = 0; this.ccKeys = null; this.ccOld = false; this.feedSig = '';
    try { ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong')); } catch { }
    ctx.blockConcurrencyWhile(async () => this.boot());
  }
  cfg() {
    const e = this.env;
    const o = this.adm || {}, v = (k, d) => o[k] !== undefined && o[k] !== null ? o[k] : d;
    return { start: v('start', num(e.START_CAPITAL, 1000000)), reserve: num(e.BANK_RESERVE, 100000000), bonus: v('bonus', num(e.DAILY_BONUS, 25000)), relief: v('relief', num(e.RELIEF_AMOUNT, 200000)), maxUsers: v('maxUsers', num(e.MAX_USERS, 30)), leagueShare: Math.min(0.2, v('leagueShare', num(e.LEAGUE_SHARE, 0.01))), reg: o.reg !== false, invite: String(o.invite || e.INVITE_CODE || '').trim() };
  }

  /* ---------- Nutzung & Drosselung ---------- */
  bump(kind, n = 1) { const d = utcDay(); if (this.usage.day !== d) this.usage = { day: d, req: 0, wr: 0, awake: 0, wb: 0 }; this.usage[kind] = (this.usage[kind] || 0) + n; }
  // Laufzeit schätzen: Zeit seit der letzten Aktivität, höchstens 10 s je Abstand (so lange bleibt ein Objekt ohne Arbeit wach)
  awake() { const now = Date.now(); if (this.lastAct) this.bump('awake', Math.min(now - this.lastAct, 10000) / 1000); this.lastAct = now; }
  pressure() { this.bump('req', 0); return Math.max(this.usage.req / BUDGET.req, this.usage.wr / BUDGET.wr, (this.usage.awake || 0) * MEM_GB / BUDGET.gbs); }
  tickMs() { const p = this.pressure(); return p < 0.5 ? TICK_MS : p < 0.7 ? 15000 : p < 0.85 ? 60000 : 300000; }
  saveFactor() { const p = this.pressure(); return p < 0.5 ? 1 : p < 0.7 ? 3 : 10; }
  usageInfo() { return { day: new Date(this.usage.day * DAY).toISOString().slice(0, 10), req: this.usage.req, wr: this.usage.wr, gbs: Math.round((this.usage.awake || 0) * MEM_GB), mbWritten: Math.round((this.usage.wb || 0) / 1048576), budget: BUDGET, tickMs: this.tickMs(), online: this.ctx.getWebSockets().length }; }

  /* ---------- Laden ---------- */
  boot() {
    const s = this.sql;
    s.exec(`CREATE TABLE IF NOT EXISTS blob (k TEXT PRIMARY KEY, v TEXT NOT NULL)`);
    s.exec(`CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL UNIQUE COLLATE NOCASE, hash TEXT NOT NULL, salt TEXT NOT NULL, created INTEGER NOT NULL)`);
    s.exec(`CREATE TABLE IF NOT EXISTS sessions (tok TEXT PRIMARY KEY, uid INTEGER NOT NULL, exp INTEGER NOT NULL)`);
    s.exec(`CREATE TABLE IF NOT EXISTS accounts (uid INTEGER PRIMARY KEY, v TEXT NOT NULL)`);
    s.exec(`CREATE TABLE IF NOT EXISTS holdings (id INTEGER PRIMARY KEY, v TEXT NOT NULL)`); // Holdings der Spieler (public/holding.js)
    const get = k => { const r = s.exec('SELECT v FROM blob WHERE k = ?', k).toArray(); return r.length ? r[0].v : null; };
    let m = null; const raw = get('market');
    if (raw) { try { m = JSON.parse(raw); } catch { m = null; } if (m && m.v !== E.VERSION) m = null; }
    if (m) {
      if (m._usage && m._usage.day === utcDay()) this.usage = m._usage;
      delete m._usage;
      for (const id in m.inst) { const x = m.inst[id]; x.c1 = []; x.cH = []; x.cD = []; x.ts = []; } // auch von der Börse genommene Werte
      const cc2 = s.exec("SELECT k, v FROM blob WHERE k LIKE 'cc2:%'").toArray(); this.ccKeys = new Set(cc2.map(r => r.k));
      for (const r of cc2) { try { const o = JSON.parse(r.v); for (const id in o) { const x = m.inst[id]; if (!x) continue; const c = o[id]; x.c1 = unpackSeries(c.c1); x.cH = unpackSeries(c.cH); x.cD = unpackSeries(c.cD); x.ts = c.ts || []; } } catch { } }
      if (!cc2.length) for (const r of s.exec("SELECT v FROM blob WHERE k LIKE 'cc:%'").toArray()) { this.ccOld = true; try { const o = JSON.parse(r.v); for (const id in o) if (m.inst[id]) Object.assign(m.inst[id], o[id]); } catch { } } // altes Format → einmalig umschreiben
      const fd = get('feed'); if (fd) { try { const f = JSON.parse(fd); if (f.news) m.news = f.news; if (f.nseq) m.nseq = f.nseq; if (f.pulse) m.pulse = f.pulse; } catch { } }
      for (const r of s.exec("SELECT k, v FROM blob WHERE k LIKE 'c:%'").toArray()) { // ältere Speicherform: eine Zeile je Wertpapier
        this.legacy = true; const id = r.k.slice(2); if (m.inst[id] && !m.inst[id].c1.length) { try { Object.assign(m.inst[id], JSON.parse(r.v)); } catch { } }
      }
      E.setMarket(m);
      if (this.legacy || this.ccOld) this.candlesDirty = true;
    } else { E.createWorld(berlinNow()); this.hotDirty = true; this.candlesDirty = true; }
    this.savedClose = E.M.lastClose;
    try { this.adm = JSON.parse(get('admcfg') || '{}'); } catch { this.adm = {}; } this.adm.ban = this.adm.ban || [];
    try { this.admlog = JSON.parse(get('admlog') || '[]'); } catch { this.admlog = []; }
    const cfg = this.cfg(), b = get('bank');
    if (b) this.bank = JSON.parse(b);
    else { this.bank = { mig: 1, initial: cfg.reserve, reserve: cfg.reserve, escrow: 0, minted: 0, paid: 0, fees: 0, lux: Object.fromEntries(E.LUX.map(i => [i.id, i.supply])), league: [] }; this.bankDirty = true; }
    for (const it of E.LUX) if (this.bank.lux[it.id] === undefined) { this.bank.lux[it.id] = it.supply; this.bankDirty = true; }
    for (const r of s.exec('SELECT uid, v FROM accounts').toArray()) { try { this.accts.set(r.uid, E.normalizeAccount(JSON.parse(r.v))); } catch { } }
    for (const r of s.exec('SELECT id, v FROM holdings').toArray()) { try { const H = E.normalizeHolding(JSON.parse(r.v)); H.hid = r.id; H.uid = 'h' + r.id; this.holds.set(r.id, H); } catch { } this.hseq = Math.max(this.hseq, r.id); }
    this.hseq = Math.max(this.hseq, this.bank.hseq || 0);
    E.setEnv({
      srv: true, // Aktionärsregister exakt aus allen Konten (holders.js)
      accounts: () => this.allAccts(), // Spieler und Holdings (Holdings sind kontoähnlich, siehe public/holding.js)
      note: (A, msg, tone, k) => this.note(A, msg, tone, k),
      dirty: A => this.mark(A),
      hold: id => this.holds.get(id), holds: () => this.holds.values(),
      addHold: H => { H.hid = ++this.hseq; H.uid = 'h' + H.hid; this.holds.set(H.hid, H); this.hdirty.add(H.hid); this.bank.hseq = this.hseq; this.bankDirty = true; },
      dropHold: H => this.dropHold(H),
      fee: amt => { if (amt > 0) { this.bank.reserve += amt; this.bank.fees += amt; this.bankDirty = true; } },
      event: (A, type, data) => this.onEvent(A, type, data),
      week: w => this.settleLeague(w),
      pay: (A, amt, cat, label) => this.credit(A, amt, label, cat, false, true), // Zinsen und Creator-Einkommen: Geldschöpfung (bank.minted), NICHT aus der Reserve – sonst leert ein reicher Spieler sie mit einem Zinslauf
      reward: (A, amt, label) => this.credit(A, amt, label, 'prize', true), // Prämie aus der Reserve (z. B. Wochen-Challenge) – zählt nicht als Rendite
      collect: amt => { if (amt > 0) { this.bank.reserve += amt; this.bank.fees += amt; this.bankDirty = true; } },
      loss: amt => { if (amt > 0) { this.bank.reserve = Math.max(0, this.bank.reserve - amt); this.bank.losses = (this.bank.losses || 0) + amt; this.bankDirty = true; } }, // Ausfall einer insolventen Holding trägt die Reserve
      acct: uid => this.accts.get(uid),
      reserve: () => this.bank.reserve,
      bankroll: () => this.bankroll(), // Casino: Bankroll des Hauses folgt dem Gesamtvermögen der Spieler
      house: d => { const c = this.bank.cas || (this.bank.cas = { tot: 0, day: 0, dk: 0 }), dk = Math.floor(Date.now() / DAY); if (c.dk !== dk) { c.dk = dk; c.day = 0; } this.bank.reserve = Math.max(0, this.bank.reserve + d); c.tot = E.r2(c.tot + d); c.day = E.r2(c.day + d); this.bankDirty = true; } // Casino: Haus gegen Spieler
    });
    // Einmalige Geld-Migration ×100 (public/scale.js, versioniert): Zentralbank, Markt (Duell-Treuhand), Konten und Holdings
    if (E.migrateBank(this.bank)) this.bankDirty = true; if (E.migrateMarket()) this.hotDirty = true;
    for (const A of this.accts.values()) if (E.migrateAccount(A)) this.dirty.add(A.uid);
    for (const H of this.holds.values()) if (E.migrateAccount(H)) this.hdirty.add(H.hid);
    for (const A of this.accts.values()) if (A.cas && A.cas.es > 0 && E.casRecover(A)) this.dirty.add(A.uid); // Tische leben nur im Speicher: offene Einsätze nach Neustart erstatten
    for (const A of this.accts.values()) { try { if (A.venture && E.blRepair(A.venture)) this.dirty.add(A.uid); if (A.venture && E.atkFlush(A)) this.dirty.add(A.uid); if (A.pu && !A.pu.cv && E.pulseComp(A)) this.dirty.add(A.uid); } catch { } } // einmalige Backlog-Reparatur gleich beim Laden
    this.advance();
    this.wasOpen = E.M.isOpen;
    this.flush(true, true);
  }

  /* ---------- Speichern (nur Geändertes) ---------- */
  put(k, v) { this.sql.exec('INSERT INTO blob (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v', k, v); this.bump('wr'); this.bump('wb', v.length); }
  saveHot() {
    const M = E.M, inst = {};
    for (const id in M.inst) { const { c1, cH, cD, ts, ...rest } = M.inst[id]; inst[id] = rest; }
    // News und Pulse in eigener Zeile – nur schreiben, wenn sich dort etwas geändert hat
    const sig = M.nseq + ':' + (M.nver || 0) + ':' + (M.pulse && M.pulse.useq || 0);
    if (sig !== this.feedSig) { this.put('feed', JSON.stringify({ news: M.news, nseq: M.nseq, pulse: M.pulse }, round9)); this.feedSig = sig; }
    this.put('market', JSON.stringify(Object.assign({}, M, { inst, news: [], pulse: undefined, _usage: this.usage }), round9));
    this.lastHot = Date.now(); this.hotDirty = false; this.touched = false;
  }
  // Kerzen kompakt (public/pack.js): ~3× kleiner. Zeilen über ROW_MAX werden geteilt, verwaiste Zeilen gelöscht.
  saveCandles() {
    const ids = E.M.ids, keys = new Set(); let n = 0;
    const write = list => {
      const o = {}; for (const id of list) { const x = E.M.inst[id], dec = E.dig(x) + 1; o[id] = { c1: packSeries(x.c1, dec), cH: packSeries(x.cH, dec), cD: packSeries(x.cD, dec), ts: x.ts }; }
      const v = JSON.stringify(o, round8);
      if (v.length > ROW_MAX && list.length > 1) { const h = Math.ceil(list.length / 2); write(list.slice(0, h)); write(list.slice(h)); return; }
      const k = 'cc2:' + n++; this.put(k, v); keys.add(k);
    };
    for (let i = 0; i < ids.length; i += CHUNK) write(ids.slice(i, i + CHUNK));
    const stale = this.ccKeys ? [...this.ccKeys].filter(k => !keys.has(k)) : []; for (const k of stale) { this.sql.exec('DELETE FROM blob WHERE k = ?', k); this.bump('wr'); }
    this.ccKeys = keys;
    if (this.ccOld) { const c = this.sql.exec("SELECT COUNT(*) AS n FROM blob WHERE k LIKE 'cc:%'").one().n; this.sql.exec("DELETE FROM blob WHERE k LIKE 'cc:%'"); this.bump('wr', c); this.ccOld = false; }
    if (this.legacy) { const n = this.sql.exec("SELECT COUNT(*) AS n FROM blob WHERE k LIKE 'c:%'").one().n; this.sql.exec("DELETE FROM blob WHERE k LIKE 'c:%'"); this.bump('wr', n); this.legacy = false; }
    this.lastCandles = Date.now(); this.candlesDirty = false; this.savedClose = E.M.lastClose;
  }
  saveAcct(A) { const v = JSON.stringify(A, round9); this.sql.exec('INSERT INTO accounts (uid, v) VALUES (?, ?) ON CONFLICT(uid) DO UPDATE SET v = excluded.v', A.uid, v); this.bump('wr'); this.bump('wb', v.length); this.lazy.delete(A.uid); }
  saveBank() { this.put('bank', JSON.stringify(this.bank)); this.bankDirty = false; }
  /* ---------- Holdings: eigene Tabelle, Push an alle beteiligten Spieler ---------- */
  allAccts() { const a = this.accts, h = this.holds; return (function* () { yield* a.values(); for (const H of h.values()) if (!H.dead) yield H; })(); }
  mark(A) { if (!A) return; if (A.kind === 'hold') this.hdirty.add(A.hid); else this.dirty.add(A.uid); }
  // Holdings eines Spielers samt aller Töchter (der Browser bewertet verschachtelte Anteile selbst)
  holdsFor(A) { const out = [], seen = new Set(), go = ids => { for (const id of ids || []) { const H = this.holds.get(id); if (!H || H.dead || seen.has(id)) continue; seen.add(id); out.push(H); go(H.hs); } }; go(A.hs); return out; }
  saveHold(H) { const v = JSON.stringify(H, round9); this.sql.exec('INSERT INTO holdings (id, v) VALUES (?, ?) ON CONFLICT(id) DO UPDATE SET v = excluded.v', H.hid, v); this.bump('wr'); this.bump('wb', v.length); this.hlazy.delete(H.hid); }
  pushHold(H, msg) { for (const u of E.holdPeople(H)) this.sendTo(u, msg || { type: 'hold', hold: H }); }
  dropHold(H) { H.dead = true; this.holds.delete(H.hid); this.hdirty.delete(H.hid); this.hlazy.delete(H.hid); this.sql.exec('DELETE FROM holdings WHERE id = ?', H.hid); this.bump('wr'); this.pushHold(H, { type: 'hold', del: H.hid }); }
  // force: alles Ungespeicherte jetzt schreiben (vor dem Einschlafen).
  // boot: beim Aufwachen die Kerzen nur schreiben, wenn beim Nachholen ein Börsenschluss lag oder das Format migriert wird – sonst im normalen Rhythmus.
  flush(force, boot) {
    for (const uid of this.dirty) {
      const A = this.accts.get(uid); if (!A) continue;
      this.saveAcct(A);
      const notes = this.inbox.get(uid) || []; this.inbox.delete(uid);
      this.sendTo(uid, { type: 'acct', acct: A, notes, ins: E.insightsFor(A) });
    }
    this.dirty.clear();
    for (const hid of this.hdirty) { const H = this.holds.get(hid); if (!H) continue; this.saveHold(H); this.pushHold(H); }
    this.hdirty.clear();
    if (this.bankDirty) this.saveBank();
    if (this.admDirty) { this.put('admcfg', JSON.stringify(this.adm)); this.put('admlog', JSON.stringify(this.admlog)); this.admDirty = false; }
    const now = Date.now(), f = this.saveFactor();
    if (this.hotDirty && (force || (this.touched && now - this.lastHot >= TOUCH_SAVE_MS) || now - this.lastHot >= HOT_SAVE_MS * f)) this.saveHot();
    if (this.candlesDirty && ((force && !boot) || this.legacy || this.ccOld || this.savedClose !== E.M.lastClose || now - this.lastCandles >= CANDLE_SAVE_MS * f)) this.saveCandles();
    if (this.hlazy.size && (force || now - this.lastHLazy >= LAZY_SAVE_MS * f)) { for (const hid of [...this.hlazy]) { const H = this.holds.get(hid); if (H) this.saveHold(H); } this.hlazy.clear(); this.lastHLazy = now; }
    if (this.lazy.size && (force || now - this.lastLazy >= LAZY_SAVE_MS * f)) { for (const uid of [...this.lazy]) { const A = this.accts.get(uid); if (A) this.saveAcct(A); } this.lazy.clear(); this.lastLazy = now; }
  }
  unsaved() { return this.admDirty || this.hotDirty || this.candlesDirty || this.bankDirty || this.lazy.size > 0 || this.dirty.size > 0 || this.hdirty.size > 0 || this.hlazy.size > 0; }

  /* ---------- Markt fortschreiben & verteilen ---------- */
  advance() { const steps = E.advanceTo(berlinNow()); if (steps) { this.hotDirty = true; this.candlesDirty = true; if (steps > 3) this.resync = true; } }
  send(ws, s) { try { ws.send(s); } catch { } }
  sendTo(uid, msg) { const l = this.ctx.getWebSockets(tag(uid)); if (!l.length) return; const s = JSON.stringify(msg, round9); for (const ws of l) this.send(ws, s); }
  broadcast(msg) { const l = this.ctx.getWebSockets(); if (!l.length) return; const s = JSON.stringify(msg, msg.type === 'tick' ? round7 : round9); for (const ws of l) this.send(ws, s); }
  // Live-Takt im Kompaktformat: je Wertpapier nur Kurs, Tagesumsatz und laufende Minutenkerze.
  // Selten Geändertes (Eröffnung, Hoch/Tief, Begründung, Quartalszahlen, Termine …) nur, wenn es sich geändert hat.
  // seq: fortlaufende Nummer – verpasst der Browser einen Takt, lädt er den Stand neu.
  tickMsg() {
    const M = E.M, d = {}, xs = {}, c = this.tc || (this.tc = { k: {}, s: {}, ts: {}, comp: {}, g: {} }), seq = (this.seq || 0) + 1, full = seq % 6 === 0;
    const ix = M.inst.WELTIX, kb = ix && ix.c1.length ? ix.c1[ix.c1.length - 1][0] : 0; // gemeinsame Minute aller Kerzen
    for (const id of M.ids) {
      const x = M.inst[id], k = x.c1[x.c1.length - 1], ex = {};
      d[id] = k && k[0] === kb ? [x.price, Math.round(x.dv), Math.round(x.dt), k[1], k[2], k[3], Math.round(k[5])] : [x.price, Math.round(x.dv), Math.round(x.dt)];
      if (k && k[0] !== kb) ex.k = k;
      if (k && c.k[id] !== undefined && c.k[id] !== k[0] && x.c1.length > 1) ex.k0 = x.c1[x.c1.length - 2]; // gerade abgeschlossene Minute
      if (k) c.k[id] = k[0];
      const slow = [x.do, x.pc, x.hi, x.lo, Math.round(x.liq * 100), Math.round(((x.os || 0) + (x.oq || 0)) * 100), +(x.nz || 0).toPrecision(2), x.why ? x.why.t : 0, x.eps, x.cD.length ? x.cD[x.cD.length - 1][0] : 0, x.halt || 0].join('|');
      if (c.s[id] !== slow) { c.s[id] = slow; Object.assign(ex, { do: x.do, pc: x.pc, hi: x.hi, lo: x.lo, lq: x.liq, os: x.os, oq: x.oq, nz: x.nz, why: x.why, eps: x.eps, cd: x.cD[x.cD.length - 1], halt: x.halt || 0 }); }
      // Umsätze: nur die seit dem letzten Takt neuen (meist einer)
      const lastT = c.ts[id] || 0, nt = []; for (const t of x.ts) { if (t[0] <= lastT || nt.length >= 4) break; nt.push(t); } if (x.ts.length) c.ts[id] = x.ts[0][0];
      if (nt.length) ex.tn = nt;
      if (x.cls === 'bond') { Object.assign(ex, { acc: x.acc, ytm: x.ytm, dirty: x.dirty }); if (full) Object.assign(ex, { mdur: x.mdur, tri: x.tri, spr: x.spr, idio: x.idio, matured: x.matured, ci: x.ci }); }
      else if (x.cls === 'etf') { Object.assign(ex, { nav: x.nav, prem: x.prem }); if (full) ex.ff = x.ff; }
      else if (x.cls === 'fund') { ex.nav = x.nav; if (full) ex.ff = x.ff; }
      if (x.comp && (x.cls === 'etf' || x.cls === 'fund')) { const cs = x.comp.map(q => q.id + q.c.toPrecision(6)).join(); if (c.comp[id] !== cs) { c.comp[id] = cs; ex.comp = x.comp; } }
      if (x.fin && (this.sentFv || (this.sentFv = {}))[id] !== x.fin.fv) { ex.fin = x.fin; this.sentFv[id] = x.fin.fv; }
      for (const q in ex) { xs[id] = ex; break; }
    }
    const news = M.news.filter(n => n.n > (this.newsN || 0)); if (M.news.length) this.newsN = Math.max(this.newsN || 0, M.news[0].n);
    const pp = E.pulseDelta(this.pulseU || 0); if (pp) this.pulseU = pp.u; // nur wenn sich im Feed etwas geändert hat
    const msg = { type: 'tick', pulse: pp || undefined, b: BUILD, seq: this.seq = seq, kb, t: M.t, isOpen: M.isOpen, lv: M.lv, r: M.r, slope: M.slope, U: M.U, week: M.week, lastClose: M.lastClose, eqMark: M.eqMark, d, x: xs, news, resync: this.resync, tickMs: this.tickMs() };
    const g = { bank: this.publicBank(), lz: M.lz, infl: M.infl, reg: M.reg, rp: M.rp, cb: M.cb, cpi: M.cpi, events: M.events, mac: this.macMsg(), fr: M.fr, pol: M.pol, ma: M.ma, idsV: M.idsV, dx: M.dx, ipo: M.ipo, vx: M.vx, vl: M.vl || null, pl: M.pl || null, sh: M.sh || {}, ds: M.ds || null, bkLg: M.bkLg || null, halt: !!M.halt, ch: E.challenges(), du: M.du ? M.du.list : [], co: M.co ? M.co.list : [], sl: M.sl || {}, x2: M.x2 || null, mp: M.mp || null }; // Emittenten-Katalog und Emissionen: nur bei Änderung
    Object.assign(g, E.p3Pub()); // Phase 3: Immobilien, Auktionshaus, Teams, Casino-Pools
    for (const key in g) { const j = JSON.stringify(g[key]); if (c.g[key] !== j || key === 'mac' && g.mac && g.mac.h) { c.g[key] = j; msg[key] = g[key]; } }
    this.resync = false;
    return msg;
  }
  // Makrodaten: Verlauf nur einmal je Handelstag mitschicken (spart Datenvolumen)
  macMsg() { const m = E.M.mac; if (!m) return undefined; const { h, ...rest } = m; if (this.sentMacDay !== m.day) { this.sentMacDay = m.day; rest.h = h; } return rest; }
  marketForClient() {
    const M = E.M, inst = {};
    // lange Verläufe lädt die Detailansicht bei Bedarf (/api/hist); die kurzen Reihen gehen kompakt mit (public/pack.js, der Browser entpackt)
    for (const id in M.inst) { const x = M.inst[id], dec = E.dig(x) + 1; inst[id] = Object.assign({}, x, { c1: packSeries(x.c1.slice(-120), dec), cH: [], cD: packSeries(x.cD.slice(-30), dec), ts: x.ts.slice(0, 8) }); }
    return Object.assign({}, M, { inst, sec: undefined, vxp: undefined, du: M.du ? { list: M.du.list } : undefined, seq: this.seq || 0 }); // Geheimnisse (Überraschungen, Gerüchte, nächste Phase) bleiben auf dem Server
  }
  broadcastBoard() { this.lastBoard = Date.now(); this.broadcast({ type: 'board', board: this.board(), bank: this.publicBank() }); }
  // Nächsten Wecker setzen: Live-Takt nur bei offener Börse mit Zuschauern; sonst zur Eröffnung oder gar nicht.
  async schedule() {
    const now = Date.now(), online = this.ctx.getWebSockets().length > 0;
    let at = Infinity;
    if (online) at = E.M.isOpen ? now + this.tickMs() : now + Math.max(60000, E.nextOpenFrom(E.M.t) - berlinNow() + 1000);
    if (this.unsaved()) at = Math.min(at, now + IDLE_SAVE_MS);
    const cn = E.casNext(); if (isFinite(cn)) at = Math.min(at, Math.max(now + 200, cn + 20)); // Casino: nur solange eine Runde läuft
    if (!isFinite(at)) return;
    const cur = await this.ctx.storage.getAlarm();
    if (cur == null || cur <= now || cur > at + 1000) { await this.ctx.storage.setAlarm(at); this.bump('wr'); } // abgelaufene Wecker gelten als nicht gesetzt
  }
  async alarm() { this.acting = null; this.awake();
    this.bump('req');
    this.advance(); E.CAS.paused = this.pressure() >= 0.7; this.casTick(Date.now());
    const online = this.ctx.getWebSockets().length > 0, open = E.M.isOpen;
    if (online && (open || this.wasOpen)) { this.broadcast(this.tickMsg()); if (Date.now() - this.lastBoard > 30000) this.broadcastBoard(); }
    this.wasOpen = open;
    this.flush(!online || !open); // niemand online oder Börse zu → alles sichern, danach darf das Objekt schlafen
    await this.schedule();
  }
  async webSocketMessage(ws, msg) { this.bump('req'); this.awake(); if (msg === 'ping') this.send(ws, 'pong'); }
  async webSocketClose(ws, code) { this.bump('req'); this.casGone(ws); try { ws.close(code === 1005 || code === 1006 || !code ? 1000 : code, 'Verbindung beendet'); } catch { } await this.schedule(); }
  async webSocketError(ws) { try { ws.close(1011, 'Fehler'); } catch { } }

  /* ---------- Zentralbank & Ökonomie ---------- */
  scarcity() { return Math.max(0, Math.min(1, this.bank.reserve / this.bank.initial)); }
  // Der Tagesbonus wächst mit dem Medianvermögen der Spieler (Wurzel, höchstens ×10): wachsen alle, wächst auch die Prämie – bleibt aber durch Reserve und Knappheit begrenzt
  growth() { const med = E.M.wt && E.M.wt.med || 0; return Math.min(10, Math.max(1, Math.sqrt(med / Math.max(1, this.cfg().start)))); }
  bonusAmount(streak) { return E.r2(Math.min(this.bank.reserve, this.cfg().bonus * this.growth() * this.scarcity() * (1 + 0.15 * (Math.min(streak, 7) - 1)))); }
  bankroll() {
    const n = Date.now(); if (!this._bw || n - this._bw.t > 120000) { let s = 0; for (const A of this.accts.values()) s += Math.max(0, E.totals(A).total); this._bw = { t: n, s }; }
    return Math.max(Math.max(0, this.bank.reserve) * E.CASINO.resv, this._bw.s * E.CASINO.bankW);
  }
  publicBank() {
    const b = this.bank, cfg = this.cfg();
    let cash = 0; for (const A of this.accts.values()) cash += A.cash;
    return { reserve: b.reserve, initial: b.initial, escrow: b.escrow, minted: b.minted, paid: b.paid, fees: b.fees, lux: b.lux, league: b.league.slice(0, 6), hof: (b.hof || []).slice(0, 8), rec: b.rec || {}, scarcity: this.scarcity(), bonusBase: this.bonusAmount(1), prizePool: E.r2(b.reserve * cfg.leagueShare), leagueShare: cfg.leagueShare, players: this.accts.size, maxUsers: cfg.maxUsers, start: cfg.start, relief: cfg.relief, cash };
  }
  // Meldungen: sofort als Toast; was ohne eigenes Zutun passiert (Ticks, Börsenöffnung, Nachholen), zusätzlich dauerhaft in A.nf
  note(A, msg, tone, k) { k = k || E.noteKind(msg, tone);
    if (A.kind === 'hold') { E.pushNf(A, msg, tone, k); this.hdirty.add(A.hid); const G = this.accts.get(A.gf); if (G) this.note(G, `${A.name}: ${msg}`, tone, k); return; } // Holding: Verlauf in der Holding, Meldung an den Geschäftsführer
    if (this.acting !== A.uid) E.pushNf(A, msg, tone, k); const l = this.inbox.get(A.uid) || []; l.push({ msg, tone: tone || '', k, nf: this.acting !== A.uid ? 1 : 0 }); if (l.length > 12) l.splice(0, l.length - 12); this.inbox.set(A.uid, l); this.dirty.add(A.uid); }
  // Auszahlung aus der Reserve. flow = true: Prämie (Einzahlung, zählt nicht als Rendite); false: Zinsen (Rendite)
  credit(A, amt, label, cat = 'prize', flow = true, mint = false) {
    amt = E.r2(mint ? amt : Math.min(amt, this.bank.reserve)); if (!(amt > 0)) return 0;
    if (mint) this.bank.minted += amt; else { this.bank.reserve -= amt; this.bank.paid += amt; } this.bankDirty = true; // mint: neu geschaffenes Geld (Zinsen), Reserve bleibt unberührt
    A.cash += amt; E.book(A, cat, amt, label);
    if (flow) { A.week.flow += amt; E.extFlow(A, amt); }
    A.hist.unshift({ t: E.M.t, id: '', nm: label, side: cat === 'int' ? 'Zinsen' : 'Gutschrift', q: 1, px: amt, amt, fee: 0, pnl: null }); if (A.hist.length > 300) A.hist.length = 300;
    this.note(A, `${label}: +${E.fmtE(amt)}`, cat === 'int' ? 'div' : 'up'); this.mark(A);
    return amt;
  }
  award(A, id) {
    if (A.ach[id]) return; const def = E.achDef(id); if (!def) return;
    A.ach[id] = E.M.t; this.dirty.add(A.uid);
    const tag = `Erfolg „${def.name}“ (+${def.pts} Prestige)`;
    if (!(def.reward > 0)) this.note(A, `${tag} freigeschaltet.`, 'tier');
    else if (!this.credit(A, def.reward, tag)) this.note(A, `${tag} freigeschaltet – die Zentralbank ist leer, daher ohne Prämie.`, '');
  }
  onEvent(A, type, data) {
    if (A.kind === 'hold') { // Holdings: keine Erfolge, Stufen oder Statistiken – Übernahme und Börsengang zählen für den Geschäftsführer
      if (type === 'equity') { this.hlazy.add(A.hid); E.snapExt(A); }
      else if (type === 'takeover' || type === 'ipo') { const G = this.accts.get(A.gf); if (G) this.onEvent(G, type, data); }
      return;
    }
    if (type === 'trade' || type === 'deriv' || type === 'fund') { A.stats.trades++; A.week.trades++; }
    if (type === 'ach' && data && data.key) this.award(A, data.key);
    if (type === 'trade') { this.award(A, 'first'); if (data && data.limit) { A.stats.limitFills++; if (A.stats.limitFills >= 10) this.award(A, 'limit'); } }
    if (type === 'trade' || type === 'fund') { const cls = new Set(Object.keys(A.pos).map(id => E.M.inst[id] && E.M.inst[id].cls)); if (['stock', 'etf', 'fund', 'bond'].every(c => cls.has(c))) this.award(A, 'divers'); }
    if (type === 'deriv' && data && data.cls === 'fx') this.award(A, 'fx');
    if ((type === 'deriv' && data && data.cls === 'cmd') || (type === 'trade' && data && data.cmd)) this.award(A, 'cmd');
    if (type === 'derivClose' && data && data.cost > 0 && data.pnl / data.cost >= 0.5) this.award(A, 'lever');
    if (type === 'coupon') this.award(A, 'coupon');
    if (type === 'fund') this.award(A, 'fund');
    if (type === 'tier') { const t = E.TIERS[data.tier]; if (t) { this.note(A, `Aufgestiegen: ${t.name}! Neu freigeschaltet: ${t.perks.join(', ')}`, 'tier'); const r = E.TIER_REWARD[data.tier] || 0; if (r) this.credit(A, r, `Aufstieg zum ${t.name}`); } }
    if (type === 'ath') this.note(A, 'Neues Allzeithoch deines Portfolios', 'ath');
    if (['crisis', 'tenbagger', 'owner', 'passive100', 'drip', 'takeover', 'ipo', 'founder', 'pmf', 'arr1m', 'unicorn', 'ownipo', 'exit', 'beatmkt'].includes(type)) this.award(A, type);
    if (type === 'plan' && (A.stats.plans || 0) >= 5) this.award(A, 'plan');
    if (type === 'fx') this.award(A, 'fx');
    if (type === 'equity') { // nur Verlaufspunkt: später gesammelt speichern; Faktor-Zertifikate ändern ihren Wert laufend → Konto mitschicken
      if (A.derivs.some(p => p.kind === 'fac')) this.dirty.add(A.uid); else this.lazy.add(A.uid);
      if (E.totals(A).total >= 1e8) this.award(A, 'million');
    }
  }
  settleLeague(weekKey) {
    // Rangfolge nach Liga-Score (Rendite ÷ größter Wochen-Rückgang, mind. 2 %) – belohnt Ertrag pro eingegangenem Risiko statt reinem Zocken
    const rows = [...this.accts.values()].map(A => { const T = E.totals(A).total; return { A, perf: E.weekPerf(A, T), dd: E.weekDD(A, T), s: E.leagueScore(A, T), ok: A.week.trades >= 3 }; });
    const ranked = rows.filter(r => r.ok && r.perf > 0).sort((a, b) => b.s - a.s).slice(0, 3);
    const pool = E.r2(this.bank.reserve * this.cfg().leagueShare), share = [0.5, 0.3, 0.2];
    const results = ranked.map((r, i) => { const prize = this.credit(r.A, pool * share[i], `Wochenliga Platz ${i + 1}`); if (i === 0) { r.A.stats.leagueWins = (r.A.stats.leagueWins || (r.A.ach.league ? 1 : 0)) + 1; this.award(r.A, 'league'); } return { name: r.A.name, perf: r.perf, dd: +r.dd.toFixed(4), s: +r.s.toFixed(3), prize }; });
    // Prognose-Liga: bester Pulse-Analyst der Woche (mind. 3 gewertete Calls, positive Summe) – 20 % des Ligatopfs extra aus der Reserve
    let an = null; for (const A of this.accts.values()) { const a = E.analystOf(A, weekKey); if (a && a.s > 0 && (!an || a.s > an.a.s || (a.s === an.a.s && a.h > an.a.h))) an = { A, a }; }
    if (an) { const prize = this.credit(an.A, pool * E.ANALYST.share, 'Analyst der Woche'); E.analystWin(an.A); an = { name: an.A.name, n: an.a.n, h: an.a.h, s: an.a.s, prize }; }
    // Saison: Punkte nach Platz im Liga-Score (alle gewerteten Spieler), Analyst +3; Rekorde; nach 8 Wochen Ruhmeshalle
    rows.filter(r => r.ok && r.perf > 0).sort((a, b) => b.s - a.s).forEach((r, i) => { if (E.SEASON.league[i]) E.addSP(r.A, E.SEASON.league[i], weekKey); });
    if (an) { const W = [...this.accts.values()].find(A => A.name === an.name); if (W) E.addSP(W, E.SEASON.analyst, weekKey); }
    const rec = this.bank.rec || (this.bank.rec = {}), top = ranked[0];
    if (top && (!rec.wk || top.perf > rec.wk.v)) rec.wk = { name: top.A.name, v: top.perf, w: weekKey };
    if (top && (!rec.sc || top.s > rec.sc.v)) rec.sc = { name: top.A.name, v: top.s, w: weekKey };
    for (const A of this.accts.values()) { const T = E.totals(A).total; if (!rec.nw || T > rec.nw.v) rec.nw = { name: A.name, v: E.r2(T), w: weekKey }; }
    const sn = E.seasonOf(weekKey); if (E.seasonOf(weekKey + 7 * 86400000) !== sn) this.settleSeason(sn, pool);
    if (rows.length) { this.bank.league.unshift({ week: weekKey, pool, results, an }); if (this.bank.league.length > 20) this.bank.league.length = 20; this.bankDirty = true; }
    for (const A of this.accts.values()) { const T = E.totals(A).total; A.week = { k: E.M.week, start: E.r2(T), flow: 0, trades: 0, u0: E.unitNav(A, T), pk: +E.unitNav(A, T).toFixed(4), dd: 0 }; this.dirty.add(A.uid); }
  }
  settleSeason(sn, pool) {
    const L = [...this.accts.values()].map(A => ({ A, sp: E.spOf(A, sn) })).filter(r => r.sp.p > 0).sort((a, b) => b.sp.p - a.sp.p).slice(0, E.SEASON.hof);
    const top = L.map((r, i) => { const prize = this.credit(r.A, pool * E.SEASON.share[i], `Saison ${sn + 1}: Platz ${i + 1}`); r.A.hof = (r.A.hof || 0) + (i === 0 ? 1 : 0); this.note(r.A, `Saison ${sn + 1} beendet – du stehst auf Platz ${i + 1} in der Ruhmeshalle!`, 'tier'); return { name: r.A.name, p: r.sp.p, w: r.sp.w || 0, c: r.sp.c || 0, prize }; });
    const H = this.bank.hof || (this.bank.hof = []); H.unshift({ n: sn, t0: E.seasonStart(sn), top }); if (H.length > 20) H.length = 20;
    const rec = this.bank.rec || (this.bank.rec = {}); if (top[0] && (!rec.sp || top[0].p > rec.sp.v)) rec.sp = { name: top[0].name, v: top[0].p, w: sn };
    this.bankDirty = true;
  }
  board() {
    return [...this.accts.values()].map(A => {
      const T = E.totals(A).total;
      // Öffentliche Kennzahlen für den Tab „Spieler“ (kompakt, kommt mit der Rangliste – keine zusätzliche Anfrage)
      const v = A.venture, P = A.pu, live = v && (v.status === 'private_startup' || v.status === 'public_listed');
      return { name: A.name, total: T, perf: E.weekPerf(A, T), dd: +E.weekDD(A, T).toFixed(4), ls: +E.leagueScore(A, T).toFixed(3), trades: A.week.trades, lic: A.lic, lux: A.lux, ach: Object.keys(A.ach).length, pp: E.prestige(A),
        tr: E.unitNav(A, T) / 100 - 1, sp: E.spOf(A).p, sw: E.spOf(A).w, tm: A.tierMax || 0, nt: A.stats.trades || 0, ho: this.holdsFor(A).length, lw: A.stats.leagueWins || 0, cr: A.created || 0,
        pu: P ? [Math.round(P.cred), Math.round(P.fol || 0), P.hit || 0, P.tot || 0, ...(P.aw && P.aw.k === E.M.week ? [P.aw.n, P.aw.h, P.aw.s] : [0, 0, 0])] : null,
        v: live ? [v.name, v.model, v.stage, v.status === 'public_listed' ? v.listedId || '' : '', (v.rel && v.rel.n) || 0] : null };
    }).sort((a, b) => b.total - a.total);
  }
  economy(A, b) {
    const M = E.M, bank = this.bank, cfg = this.cfg();
    if (b.type === 'bonus') {
      const today = E.dayStart(M.t);
      if (A.bonus.day === today) return 'Den Tagesbonus hast du heute schon abgeholt. Ab Mitternacht gibt es den nächsten.';
      const streak = A.bonus.day === today - DAY ? A.bonus.streak + 1 : 1, amt = this.bonusAmount(streak);
      if (!(amt >= 0.01)) return 'Die Zentralbank ist leer. Erst wenn Gebühren zurückfließen, gibt es wieder Boni.';
      A.bonus = { day: today, streak }; this.credit(A, amt, `Tagesbonus (Tag ${streak} in Folge)`);
      if (streak >= 7) this.award(A, 'streak');
      return null;
    }
    if (b.type === 'relief') {
      const T = E.totals(A).total;
      if (T >= 100000) return 'Insolvenzhilfe gibt es nur bei einem Gesamtvermögen unter 100.000 €.';
      if (A.derivs.length) return 'Schließe zuerst alle Hebelpositionen.';
      if (M.t - (A.reliefT || 0) < 7 * DAY) return 'Insolvenzhilfe gibt es höchstens einmal pro Woche.';
      if (!this.credit(A, cfg.relief, 'Insolvenzhilfe')) return 'Die Zentralbank ist leer.';
      A.reliefT = M.t; return null;
    }
    if (b.type === 'license') {
      const lv = Number(b.level), L = E.LIC[lv];
      if (!L || lv <= (A.lic || 0)) return 'Diese Lizenz hast du schon.';
      if (E.availCash(A) < L.price) return `Die ${L.name} kostet ${E.fmtE(L.price)}. Verfügbar: ${E.fmtE(E.availCash(A))}.`;
      A.cash -= L.price; A.week.flow -= L.price; A.lic = lv; E.book(A, 'spend', -L.price, L.name); E.extFlow(A, -L.price);
      bank.reserve += L.price; bank.fees += L.price; this.bankDirty = true;
      A.hist.unshift({ t: M.t, id: '', nm: L.name, side: 'Lizenz', q: 1, px: L.price, amt: L.price, fee: 0, pnl: null });
      this.note(A, `${L.name} erworben`, 'up'); this.dirty.add(A.uid); return null;
    }
    if (b.type === 'luxbuy' || b.type === 'luxsell') {
      const it = E.LUX.find(i => i.id === b.id); if (!it) return 'Unbekannter Gegenstand.';
      const back = E.r2(it.price * E.LUX_BUYBACK);
      if (b.type === 'luxbuy') {
        if (!(bank.lux[it.id] > 0)) return `${it.name} ist ausverkauft. Warte, bis jemand eins zurückgibt.`;
        if (E.availCash(A) < it.price) return `${it.name} kostet ${E.fmtE(it.price, 0)}. Verfügbar: ${E.fmtE(E.availCash(A))}.`;
        A.cash -= it.price; A.lux[it.id] = (A.lux[it.id] || 0) + 1; A.week.flow -= it.price - back; E.book(A, 'spend', -(it.price - back), it.name); E.extFlow(A, -(it.price - back));
        bank.lux[it.id]--; bank.escrow += back; bank.reserve += it.price - back; bank.fees += it.price - back;
        A.hist.unshift({ t: M.t, id: '', nm: it.name, side: 'Luxuskauf', q: 1, px: it.price, amt: it.price, fee: 0, pnl: null });
        this.note(A, `${it.name} gehört jetzt dir`, 'up');
      } else {
        if (!(A.lux[it.id] > 0)) return 'Den Gegenstand besitzt du nicht.';
        A.lux[it.id]--; if (!A.lux[it.id]) delete A.lux[it.id]; A.cash += back;
        bank.lux[it.id]++; bank.escrow -= back;
        A.hist.unshift({ t: M.t, id: '', nm: it.name, side: 'Luxusverkauf', q: 1, px: back, amt: back, fee: 0, pnl: null });
        this.note(A, `${it.name} an die Bank zurückverkauft: +${E.fmtE(back)}`, '');
      }
      if (A.hist.length > 300) A.hist.length = 300;
      this.bankDirty = true; this.dirty.add(A.uid); return null;
    }
    return 'Unbekannte Aktion.';
  }

  // Phase 5 (public/mp.js): geänderten gemeinsamen Zustand sichern, Mitspieler mit geänderten Konten sofort versorgen, M.mp an alle senden
  mpAfter() {
    this.hotDirty = true; this.touched = true; this.saveHot(); // seltene Aktionen: gemeinsamen Zustand (M.mp) sofort sichern, falls das Objekt danach schläft
    for (const uid of [...this.dirty]) { if (uid === this.acting) continue; const B = this.accts.get(uid); if (!B) continue; this.saveAcct(B); this.dirty.delete(uid); const nb = this.inbox.get(uid) || []; this.inbox.delete(uid); this.sendTo(uid, { type: 'acct', acct: B, notes: nb, ins: E.insightsFor(B) }); }
    if (this.ctx.getWebSockets().length) this.broadcast({ type: 'mp', mp: E.M.mp });
  }

  /* ---------- Sitzungen ---------- */
  async auth(req) {
    const m = (req.headers.get('Cookie') || '').match(/(?:^|;\s*)sid=([A-Za-z0-9_-]{30,})/); if (!m) return null;
    const r = this.sql.exec('SELECT uid, exp FROM sessions WHERE tok = ?', await sha256(m[1])).toArray();
    if (!r.length || r[0].exp < Date.now() || this.adm.ban.includes(r[0].uid)) return null;
    return this.accts.get(r[0].uid) || null;
  }
  async newSession(uid) {
    const tok = b64url(crypto.getRandomValues(new Uint8Array(32)));
    const del = this.sql.exec('DELETE FROM sessions WHERE exp < ?', Date.now()).rowsWritten || 0;
    this.sql.exec('INSERT INTO sessions (tok, uid, exp) VALUES (?, ?, ?)', await sha256(tok), uid, Date.now() + SESSION_DAYS * DAY);
    this.bump('wr', 1 + del);
    return `sid=${tok}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${SESSION_DAYS * 86400}`;
  }
  annNow() { const a = this.adm.ann; return a && a.until > Date.now() ? a : null; }
  isAdmin(A) { const a = this.env.ADMIN_USER; return !!(a && A && A.name.toLowerCase() === String(a).toLowerCase()); }

  /* ---------- Admin-Konsole (nur nach isAdmin) ---------- */
  admLog(what) { this.admlog.unshift({ t: Date.now(), what: String(what).slice(0, 300) }); if (this.admlog.length > 100) this.admlog.length = 100; this.admDirty = true; }
  kick(uid, why) { for (const ws of this.ctx.getWebSockets(tag(uid))) { try { ws.close(4001, why); } catch { } } }
  playerInfo(row) {
    const V = this.accts.get(row.id), T = V ? E.totals(V) : null, last = this.sql.exec('SELECT MAX(exp) AS e FROM sessions WHERE uid = ?', row.id).one().e;
    return { id: row.id, name: row.name, created: row.created, last: last ? last - SESSION_DAYS * DAY : null, banned: this.adm.ban.includes(row.id), online: this.ctx.getWebSockets(tag(row.id)).length,
      cash: V ? V.cash : 0, total: T ? T.total : 0, pos: V ? Object.keys(V.pos).length : 0, derivs: V ? V.derivs.length : 0,
      venture: V && V.venture ? { name: V.venture.name, status: V.venture.status, stage: V.venture.stage } : null, bank: V && V.bk ? { nm: V.bk.nm, dead: !!V.bk.dead } : null };
  }
  async admin(A, b) {
    const t = String(b.type || ''), M = E.M, n = v => (v === null || v === undefined || v === '') ? NaN : Number(v);
    const find = () => { const row = this.sql.exec('SELECT id, name, created FROM users WHERE name = ?', String(b.name || '')).toArray()[0]; return row ? { row, V: this.accts.get(row.id) } : null; };
    const ok = (what, extra = {}) => { this.admLog(what); return json({ ok: true, ...extra }); };
    const bad = (e, code = 400) => json({ error: e }, code);
    const touchMarket = () => { this.hotDirty = true; this.candlesDirty = true; this.touched = true; if (this.ctx.getWebSockets().length) this.broadcast(this.tickMsg()); };
    const touchAcct = V => { E.normalizeAccount(V); this.saveAcct(V); this.dirty.delete(V.uid); const notes = this.inbox.get(V.uid) || []; this.inbox.delete(V.uid); this.sendTo(V.uid, { type: 'acct', acct: V, notes, ins: E.insightsFor(V) }); };
    // Übersicht
    // Holdings (Phase 3): Übersicht, Felder setzen, Positionen, Insolvenz, Zwangsauflösung
    if (t === 'holds') return new Response(JSON.stringify({ holds: [...this.holds.values()].filter(H => !H.dead).map(H => { const T = E.totals(H), F = this.accts.get(H.fd), G = this.accts.get(H.gf); return { hid: H.hid, name: H.name, fd: F ? F.name : '#' + H.fd, gf: G ? G.name : '#' + H.gf, cr: H.cr, nav: T.total, gross: T.gross, cash: H.cash, loans: T.loans, lomb: T.lomb, ekq: E.ekQuote(H, T), ekS: H.ekq ? H.ekq.q : 1, mc: !!H.mc, credit: !!H.credit, pos: Object.keys(H.pos).length, pe: (H.pe || []).length, lnk: H.lnk || null }; }) }, round9), { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
    if (['hold', 'hset', 'hpos', 'hins', 'hdrop'].includes(t)) {
      const H = this.holds.get(n(b.hid)); if (!H || H.dead) return bad('Holding nicht gefunden.', 404);
      if (t === 'hold') return new Response(JSON.stringify({ hold: H }, round9), { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
      if (t === 'hset') { const r = E.adminSet(H, b.path, b.value); if (r.err) return bad(r.err); E.normalizeHolding(H); this.mark(H); return ok(`${H.name}.${String(b.path)}: ${JSON.stringify(r.old)} → ${JSON.stringify(r.v)}`, { v: r.v }); }
      if (t === 'hpos') { const e = E.adminPos(H, String(b.id || ''), n(b.qty)); if (e) return bad(e); this.mark(H); return ok(`${H.name}: Position ${b.id} = ${b.qty}`); }
      const nm = H.name, e = t === 'hins' ? E.holdInsolvency(H, 'vom Betreiber eingeleitet') : E.holdForceClose(H); if (e) return bad(e);
      this.touched = true; return ok(`${nm}: ${t === 'hins' ? 'Insolvenz eingeleitet' : 'zwangsweise aufgelöst'}`);
    }
    // Welt & Events (Phase 4): Ereignisse, Krisen, Ratings, Krypto-Regulierung auslösen; Laufzeit-Kontrolle
    if (t === 'x2') {
      const op = String(b.op || ''); let err = null;
      if (op === 'info') return json({ events: E.X2_KEYS(), crises: E.CRISIS_KEYS(), usage: this.usageInfo(), x2: M.x2 });
      else if (op === 'event') err = E.x2Fire(b.k ? String(b.k) : '');
      else if (op === 'crisis') err = b.k === 'end' ? E.crisisEnd() : E.crisisStart(String(b.k || ''));
      else if (op === 'rating') err = E.rtAdminSet(String(b.id || ''), String(b.rating || ''));
      else if (op === 'crypto') err = E.cyAdmin(String(b.what || ''));
      else err = 'Unbekannte Operation.';
      if (err) return bad(err);
      touchMarket(); return ok(`Welt: ${op} ${b.k || b.id || b.what || ''}`);
    }
    if (t === 'users') return json({ users: this.sql.exec('SELECT id, name, created FROM users ORDER BY id').toArray().map(r => this.playerInfo(r)), usage: this.usageInfo() });
    if (t === 'meta') return json({ cfg: Object.assign(this.cfg(), { reserve: this.bank.reserve }), env: { start: num(this.env.START_CAPITAL, 1000000), bonus: num(this.env.DAILY_BONUS, 25000), relief: num(this.env.RELIEF_AMOUNT, 200000), maxUsers: num(this.env.MAX_USERS, 30), reserve: num(this.env.BANK_RESERVE, 100000000), leagueShare: num(this.env.LEAGUE_SHARE, 0.01) }, wt: E.M.wt || null, ann: this.adm.ann || null, regimes: E.REGIME_LIST(), crises: E.CRISIS_LIST(), vfields: E.VFIELDS, sliders: E.SLIDERS, halt: !!M.halt, lz: M.lz, reg: M.reg });
    if (t === 'ventures') { // Startup-Monitor: alle Spieler-Startups mit Verlauf (nur lesen)
      const list = [];
      for (const V of this.accts.values()) {
        const v = V.venture; if (!v) continue; const x = v.listedId ? M.inst[v.listedId] : null, listed = v.status === 'public_listed';
        const val = listed && x ? x.price * x.shares : E.valuation(v), rw = E.runway(v);
        list.push({ owner: V.name, name: v.name, model: v.model, sector: v.sector, status: v.status, stage: v.stage, arr: v.arr, cash: v.cash, runway: isFinite(rw) ? rw : null, pmf: v.pmf, quality: v.quality, cust: v.customers, moral: v.moral ?? null, board: v.board, founder: E.founderPct(v), val, tk: x ? x.id : null, px: x ? x.price : null, shares: x ? x.shares : null, qd: E.qDays(v), now: M.t, hist: v.q || [] });
      }
      return new Response(JSON.stringify({ list }, round9), { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
    }
    if (t === 'monitor') {
      const socks = this.ctx.getWebSockets(), on = new Set(); for (const ws of socks) for (const g of this.ctx.getTags(ws)) on.add(+g.slice(1));
      const names = Object.fromEntries([...this.accts.values()].map(V => [V.uid, V.name]));
      const sizes = [...this.accts.values()].map(V => ({ name: V.name, b: JSON.stringify(V, round9).length })).sort((a, c) => c.b - a.b);
      const inst = {}; for (const id in M.inst) { const { c1, cH, cD, ts, ...rest } = M.inst[id]; inst[id] = rest; }
      return json({ usage: this.usageInfo(), cas: this.bank.cas || null, sockets: socks.length, online: [...on].map(u => names[u] || ('#' + u)), market: JSON.stringify(Object.assign({}, M, { inst, news: [], pulse: undefined }), round9).length, feed: JSON.stringify({ news: M.news, pulse: M.pulse }).length, accts: sizes.reduce((s, x) => s + x.b, 0), top: sizes.slice(0, 5), inst: M.ids.length, players: this.accts.size, bank: this.publicBank(), vxfl: (M.vxp && M.vxp.fl) || [], lastHot: this.lastHot, lastCandles: this.lastCandles, log: this.admlog });
    }
    // Einstellungen & Ankündigung
    if (t === 'cfg') {
      const ch = [];
      for (const k of ['start', 'bonus', 'relief', 'maxUsers']) if (b[k] !== undefined) { if (b[k] === null || b[k] === '') { delete this.adm[k]; ch.push(k + '=Standard'); continue; } const v = n(b[k]); if (!(v >= 0 && v <= (k === 'maxUsers' ? 10000 : ADM_CASH_MAX))) return bad(`Ungültiger Wert für ${k}.`); this.adm[k] = k === 'maxUsers' ? Math.round(v) : v; ch.push(`${k}=${v}`); }
      // Zentralbank-Reserve und Ligapool: Reserve wird sofort gesetzt (und als Bezugsgröße für die Knappheit übernommen), Ligaanteil = Anteil der Reserve je Woche
      if (b.reserve !== undefined && b.reserve !== null && b.reserve !== '') { const v = n(b.reserve); if (!(v >= 0 && v <= ADM_CASH_MAX)) return bad('Ungültiger Wert für die Reserve.'); this.bank.reserve = v; this.bank.initial = Math.max(1, v); this.bankDirty = true; ch.push(`Reserve=${v}`); }
      if (b.leagueShare !== undefined) { if (b.leagueShare === null || b.leagueShare === '') { delete this.adm.leagueShare; ch.push('Ligaanteil=Standard'); } else { const v = n(b.leagueShare); if (!(v >= 0 && v <= 0.2)) return bad('Ligaanteil: 0 bis 0,2 (20 % der Reserve).'); this.adm.leagueShare = v; ch.push(`Ligaanteil=${v}`); } }
      if (b.reg !== undefined) { this.adm.reg = !!b.reg; ch.push('Registrierung ' + (b.reg ? 'offen' : 'geschlossen')); }
      if (b.invite !== undefined) { const c = String(b.invite || '').trim().slice(0, 60); if (c) this.adm.invite = c; else delete this.adm.invite; ch.push('Einladungscode ' + (c ? 'geändert' : 'zurückgesetzt')); }
      this.admDirty = true; return ok('Einstellungen: ' + (ch.join(', ') || 'keine Änderung'), { cfg: Object.assign(this.cfg(), { reserve: this.bank.reserve }) });
    }
    if (t === 'ann') {
      const txt = String(b.txt || '').trim().slice(0, 300), h = Math.min(24 * 14, Math.max(1, n(b.hours) || 24));
      this.adm.ann = txt ? { txt, until: Date.now() + h * 3600000, t: Date.now() } : null; this.admDirty = true;
      this.broadcast({ type: 'ann', ann: this.adm.ann }); return ok(txt ? `Ankündigung (${h} h): ${txt}` : 'Ankündigung entfernt');
    }
    // Markt
    if (t === 'market') {
      const op = String(b.op || '');
      if (op === 'vcatch') { const r = E.ventCatchUp(); touchMarket(); const msg = r.s ? `Startups: ${r.s} Teilschritt${r.s === 1 ? '' : 'e'} bei ${r.n} Startup${r.n === 1 ? '' : 's'} nachgeholt` : 'Startups: nichts ausstehend'; return ok(msg, { msg, ...r }); }
      const err = E.adminMarket(op, b); if (err) return bad(err);
      if (op === 'nedit' || op === 'ndel') { const it = M.news.find(x => x.n === Number(b.n)); this.broadcast({ type: 'news', n: Number(b.n), item: it || null }); this.hotDirty = true; this.touched = true; return ok(`News ${op === 'ndel' ? 'gelöscht' : 'bearbeitet'} #${b.n}${it ? `: ${it.txt}` : ''}`.slice(0, 200)); }
      if (op === 'pedit' || op === 'pdel') { touchMarket(); return ok(`Pulse ${op === 'pdel' ? 'entfernt' : 'bearbeitet'} #${b.n}`); }
      touchMarket(); return ok(`Markt: ${op} ${JSON.stringify({ id: b.id, pct: b.pct, lz: b.lz, k: b.k, on: b.on, txt: b.txt }).slice(0, 200)}`, { halt: !!M.halt, lz: M.lz });
    }
    // Spieler
    const P = find(); if (!P) return bad('Spieler nicht gefunden.', 404); const { row, V } = P;
    if (t === 'player') return json({ info: this.playerInfo(row) });
    if (t === 'acct') return new Response(JSON.stringify({ acct: V || null, info: this.playerInfo(row) }, round9), { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
    if (t === 'delete') {
      if (row.id === A.uid) return bad('Du kannst dich nicht selbst löschen.');
      if (V) for (const [id, c] of Object.entries(V.lux || {})) { const it = E.LUX.find(i => i.id === id); if (it) { this.bank.lux[id] += c; this.bank.escrow -= c * it.price * E.LUX_BUYBACK; this.bank.reserve += c * it.price * E.LUX_BUYBACK; } }
      if (E.ENV.aucPurge) E.ENV.aucPurge(row.id);
      E.holdLeave(row.id);
      E.dropPlayer(row.id); this.hotDirty = true;
      this.accts.delete(row.id); this.dirty.delete(row.id); this.lazy.delete(row.id); this.bankDirty = true;
      this.sql.exec('DELETE FROM users WHERE id = ?', row.id); this.sql.exec('DELETE FROM sessions WHERE uid = ?', row.id); this.sql.exec('DELETE FROM accounts WHERE uid = ?', row.id); this.bump('wr', 3);
      this.adm.ban = this.adm.ban.filter(u => u !== row.id); this.kick(row.id, 'Konto gelöscht');
      return ok(`${row.name} gelöscht`);
    }
    if (t === 'ban' || t === 'unban') {
      if (row.id === A.uid) return bad('Du kannst dich nicht selbst sperren.');
      this.adm.ban = this.adm.ban.filter(u => u !== row.id); if (t === 'ban') { this.adm.ban.push(row.id); this.kick(row.id, 'Konto gesperrt'); }
      this.admDirty = true; return ok(`${row.name} ${t === 'ban' ? 'gesperrt' : 'entsperrt'}`);
    }
    if (t === 'pw') {
      const pw = String(b.pw || ''); if (pw.length < 8 || pw.length > 200) return bad('Passwort: mindestens 8 Zeichen.');
      const salt = hex(crypto.getRandomValues(new Uint8Array(16))), hash = await pbkdf2(pw, salt);
      this.sql.exec('UPDATE users SET hash = ?, salt = ? WHERE id = ?', hash, salt, row.id); this.sql.exec('DELETE FROM sessions WHERE uid = ?', row.id); this.bump('wr', 2);
      if (row.id !== A.uid) this.kick(row.id, 'Passwort geändert'); return ok(`Passwort von ${row.name} zurückgesetzt`);
    }
    if (!V) return bad('Zu diesem Spieler gibt es kein Konto.');
    const moneyBook = (V, amt, why) => { // saubere Admin-Buchung: Rendite, Wochenfluss und Geldschöpfung bleiben konsistent
      V.cash = E.r2(V.cash + amt); E.book(V, 'adm', amt, String(why || 'Korrektur durch den Betreiber').slice(0, 80)); this.bank.minted += amt; this.bankDirty = true; V.week.flow += amt; E.extFlow(V, amt);
      V.hist.unshift({ t: M.t, id: '', nm: 'Betreiber', side: amt > 0 ? 'Gutschrift' : 'Belastung', q: 1, px: Math.abs(amt), amt: Math.abs(amt), fee: 0, pnl: null }); if (V.hist.length > 300) V.hist.length = 300;
      this.note(V, `${amt > 0 ? 'Gutschrift' : 'Belastung'} durch den Betreiber: ${amt > 0 ? '+' : ''}${E.fmtBig(amt)} €`, amt > 0 ? 'up' : 'dn');
    };
    if (t === 'money') {
      const amt = E.r2(n(b.amt)); if (!isFinite(amt) || !amt || Math.abs(amt) > ADM_CASH_MAX) return bad(`Betrag: ungleich 0, höchstens ±${E.fmtBig(ADM_CASH_MAX)} € je Buchung.`);
      if (V.cash + amt > ADM_CASH_MAX) return bad(`Bargeld darf ${E.fmtBig(ADM_CASH_MAX)} € nicht übersteigen (darüber sind Zahlen nicht mehr centgenau). Höchstens noch +${E.fmtBig(Math.max(0, ADM_CASH_MAX - V.cash))} € möglich.`);
      moneyBook(V, amt, b.why);
      touchAcct(V); return ok(`${row.name}: ${amt > 0 ? '+' : ''}${amt} € (Bargeld jetzt ${V.cash} €)`, { cash: V.cash });
    }
    if (t === 'reset') {
      const cfg = this.cfg(); E.holdLeave(row.id); E.dropPlayer(row.id); this.hotDirty = true;
      const N = E.newAccount(row.id, row.name, cfg.start); N.week.k = M.week; E.book(N, 'start', cfg.start, 'Startkapital (Neustart durch den Betreiber)');
      this.accts.set(row.id, N); this.bank.minted += cfg.start; this.bankDirty = true; this.note(N, `Dein Konto wurde vom Betreiber zurückgesetzt. Startkapital: ${E.fmtE(cfg.start)}`, '');
      touchAcct(N); return ok(`${row.name} zurückgesetzt`);
    }
    if (t === 'set') {
      if (String(b.path) === 'cash') { // Bargeld nie roh überschreiben, sondern als Buchung (sonst verzerrt es Rendite und Liga)
        const to = E.r2(n(b.value)); if (!isFinite(to) || to < 0 || to > ADM_CASH_MAX) return bad(`Bargeld: 0 bis ${E.fmtBig(ADM_CASH_MAX)} €.`);
        const d = E.r2(to - V.cash); if (d) moneyBook(V, d, 'Bargeld gesetzt durch den Betreiber');
        touchAcct(V); return ok(`${row.name}.cash: → ${to}`, { v: V.cash });
      }
      const r = E.adminSet(V, b.path, b.value); if (r.err) return bad(r.err);
      touchAcct(V); return ok(`${row.name}.${String(b.path)}: ${JSON.stringify(r.old)} → ${JSON.stringify(r.v)}`, { v: r.v });
    }
    if (t === 'pos') { const e = E.adminPos(V, String(b.id || ''), n(b.qty)); if (e) return bad(e); touchAcct(V); return ok(`${row.name}: Position ${b.id} = ${b.qty}`); }
    if (t === 'venture') {
      const op = String(b.op || '');
      if (op === 'ipo') {
        const v = V.venture; if (!v || v.status !== 'private_startup') return bad('Kein privates Startup.');
        v.stage = 3; v.arr = Math.max(v.arr || 0, 60000000); const prev = this.acting; this.acting = V.uid; const e = E.vIpo(V, { band: 'fair', float: 0.25, lock: 60 }); this.acting = prev; if (e) return bad(e);
        touchMarket(); touchAcct(V); return ok(`${row.name}: Börsengang von ${v.name} ausgelöst`);
      }
      const e = E.adminVenture(V, op, b); if (e) return bad(e); if (op === 'kill') touchMarket();
      touchAcct(V); return ok(`${row.name}: Startup ${op} ${b.f || b.k || b.stage || ''} ${b.val ?? ''}`);
    }
    if (t === 'dep') { // Hausbank & Einlagensicherung: Tagesabrechnung auslösen, NPC-Bank fallen lassen, Fonds setzen
      const op = String(b.op || ''), D = E.ds();
      if (op === 'sweep') E.sweep(Math.max(0.1, Math.min(30, n(b.days) || 1)));
      else if (op === 'npcfail') { const i = E.issuer(String(b.id || '')); if (!i || !E.DEP.npc[i.id]) return bad('Unbekannte KI-Bank.'); E.M.dx.iss[i.id].cet1 = 0.05; E.ENV.npcBankFail(i); }
      else if (op === 'fund') { if (!isFinite(n(b.val))) return bad('Ungültiger Wert.'); D.fund = n(b.val); }
      else if (op === 'info') return json({ ds: D });
      else return bad('Unbekannte Aktion.');
      this.hotDirty = true; this.touched = true; for (const A of this.accts.values()) this.dirty.add(A.uid); return ok(`Einlagensicherung: ${op} ${b.id || b.val || ''}`);
    }
    if (t === 'bank') {
      const op = String(b.op || ''), r = E.adminBank(V, op, b); if (typeof r === 'string') return bad(r);
      if (op === 'stress') return json({ ok: true, res: r.res });
      if (op === 'close' || op === 'run' || op === 'fail') this.hotDirty = true;
      touchAcct(V); return ok(`${row.name}: Bank ${op} ${b.f || ''} ${b.val ?? ''}`);
    }
    return bad('Unbekannte Admin-Aktion.');
  }

  /* ---------- Deep Work (Minigame): Runde nur im Speicher, Gutschrift nur nach Nachspielen auf dem Server ----------
     start: Seed und Runden-ID, keine Schreiboperation. end: Zeitprüfung, Nachspielen, Telemetrie, Gutschrift (ein Konto-Schreiben).
     Geht das Objekt zwischendurch schlafen, verfällt die Runde – gewollt. Höchstens alle 20 s ein Start, 30 Starts je Stunde. */
  /* ---------- Casino (Tische nur im Speicher, Push an Sitzende und Zuschauer) ---------- */
  casWatch() { return this.casW || (this.casW = new Map()); } // uid → { id, t }
  casPush(id) {
    const v = E.casView(id), now = Date.now(), to = new Set(E.casMembers(id));
    for (const [uid, w] of this.casWatch()) { if (now - w.t > 30 * 60000) this.casWatch().delete(uid); else if (w.id === id) to.add(uid); }
    for (const uid of to) { const A = this.accts.get(uid); if (A) this.sendTo(uid, { type: 'cas', t: v, now, cash: A.cash, cas: A.cas }); }
  }
  casTick(now) { for (const id of E.casStep(now)) this.casPush(id); }
  casGone(ws) { // letzte Verbindung eines Spielers zu: Zuschauer abmelden, Platz räumen (laufende Hand: automatisch Stand)
    let uid = 0; for (const g of this.ctx.getTags(ws)) uid = +g.slice(1); if (!uid) return;
    if (this.ctx.getWebSockets(tag(uid)).some(w => w !== ws)) return;
    this.casWatch().delete(uid); const A = this.accts.get(uid); if (!A) return; const now = Date.now();
    for (const t of E.TABLES) if (t.k === 'B' && E.casMembers(t.id).includes(uid)) { E.casLeave(A, t.id, now); this.casPush(t.id); }
  }
  async casino(A, b) {
    const now = Date.now(), rl = this.casRl || (this.casRl = new Map()), r = rl.get(A.uid) || { t: 0, h: now, n: 0 };
    if (now - r.h > 3600000) { r.h = now; r.n = 0; }
    const nav = b.op === 'lobby' || b.op === 'watch' || b.op === 'leave'; // Navigation zählt nur zum Stundenlimit
    if ((!nav && now - r.t < 150) || r.n >= 900) return json({ error: 'Langsamer bitte.' }, 429); if (!nav) r.t = now; r.n++; rl.set(A.uid, r);
    E.CAS.paused = this.pressure() >= 0.7; this.casTick(now);
    const op = String(b.op || ''), id = String(b.id || ''), T = E.TABLES.find(t => t.id === id); let err = null;
    this.acting = A.uid;
    if (op === 'lobby') { this.acting = null; return json({ ok: true, lobby: E.casLobby(), now, paused: E.CAS.paused, cas: A.cas || null }); }
    if (!T) err = 'Tisch nicht gefunden.';
    else if (op === 'watch') { this.casWatch().set(A.uid, { id, t: now }); }
    else if (op === 'leave') { this.casWatch().delete(A.uid); err = E.casLeave(A, id, now); }
    else if (op === 'bet') err = E.casBet(A, id, { key: String(b.key || '').slice(0, 12), a: Number(b.a) }, now);
    else if (op === 'multi') err = E.casBetMulti(A, id, Array.isArray(b.list) ? b.list.slice(0, 21) : null, now);
    else if (op === 'clear') err = E.casClear(A, id);
    else if (op === 'go') err = E.casGo(A, id, now);
    else if (['hit', 'stand', 'double', 'split'].includes(op)) err = E.casPlay(A, id, op, now);
    else err = 'Unbekannte Aktion.';
    this.acting = null;
    if (!err && op !== 'watch') { if (!this.dirty.has(A.uid)) this.lazy.add(A.uid); this.casPush(id); } // Einsätze: mit dem nächsten Sammel-Speichern; Abrechnung: dirty (einmal je Runde)
    await this.schedule();
    return json({ ok: !err, error: err || undefined, t: T ? E.casView(id) : null, now, paused: E.CAS.paused, cash: A.cash, cas: A.cas || null, lim: T ? E.casLimit(A, E.casTable(id)) : null }, err ? 400 : 200);
  }
  async deepWork(A, b) {
    const now = Date.now(), mg = this.mgRun || (this.mgRun = new Map()), st = this.mgStarts || (this.mgStarts = new Map());
    if (b.op === 'start') {
      const err = E.mgCanStart(A); if (err) return json({ error: err }, 400);
      const list = (st.get(A.uid) || []).filter(t => now - t < 3600000), last = list[list.length - 1] || 0;
      if (now - last < 20000) return json({ error: `Kurz durchatmen: neue Schicht in ${Math.ceil((20000 - (now - last)) / 1000)} s.`, wait: 20000 - (now - last) }, 429);
      if (list.length >= 30) return json({ error: 'Genug Deep Work für diese Stunde – später geht es weiter.' }, 429);
      list.push(now); st.set(A.uid, list);
      const seed = hex(crypto.getRandomValues(new Uint8Array(16))), sid = hex(crypto.getRandomValues(new Uint8Array(12))), model = E.mgModel(A.venture);
      mg.set(A.uid, { sid, seed, t0: now, model });
      return json({ ok: true, sid, seed, model, today: E.mgToday(A.venture) });
    }
    if (b.op === 'end') {
      const run = mg.get(A.uid); if (!run || run.sid !== String(b.sid || '')) return json({ error: 'Diese Schicht ist abgelaufen. Starte eine neue.' }, 400);
      mg.delete(A.uid); // jede Runde nur einmal einlösbar
      const r = mgVerify(run, b, now);
      if (r.err) {
        console.log('deepwork', A.name, r.flag || '', r.err);
        if (r.flag && A.venture) { const m = A.venture.mg || (A.venture.mg = {}); m.fl = (m.fl || []).concat({ t: now, s: 0, tr: 0, why: [r.err] }).slice(-10); m.flags = (m.flags || 0) + 1; this.saveAcct(A); } // nur bei Manipulationsverdacht wird geschrieben
        return json({ error: r.err }, 400);
      }
      if (Number.isFinite(+b.sc) && +b.sc !== r.score) console.log('deepwork Abweichung', A.name, +b.sc, r.score);
      this.acting = A.uid; const res = E.mgApply(A, r); this.acting = null;
      const notes = this.inbox.get(A.uid) || []; this.inbox.delete(A.uid);
      this.saveAcct(A); this.dirty.delete(A.uid);
      return json({ ok: true, res, rt: r.rt, acct: A, notes, ins: E.insightsFor(A), bank: this.publicBank() });
    }
    return json({ error: 'Unbekannte Aktion.' }, 400);
  }

  /* ---------- HTTP ---------- */
  async fetch(req) {
    this.bump('req'); this.awake();
    let res;
    try { this.advance(); res = await this.handle(req); }
    catch (err) { console.error(err && err.stack || err); res = json({ error: 'Interner Fehler. Bitte noch einmal versuchen.' }, 500); }
    try { this.flush(false); await this.schedule(); } catch (err) { console.error(err && err.stack || err); }
    return res;
  }
  async handle(req) {
    const url = new URL(req.url), path = url.pathname, origin = req.headers.get('Origin');
    if (path === '/api/ws') {
      if (req.headers.get('Upgrade') !== 'websocket') return new Response('WebSocket erwartet', { status: 426 });
      if (origin && origin !== url.origin) return new Response('Ungültige Herkunft', { status: 403 });
      const A = await this.auth(req); if (!A) return new Response('Nicht angemeldet', { status: 401 });
      const mine = this.ctx.getWebSockets(tag(A.uid));
      for (let i = 0; i <= mine.length - MAX_TABS; i++) { try { mine[i].close(4002, 'Zu viele offene Tabs'); } catch { } }
      const [client, server] = Object.values(new WebSocketPair());
      this.ctx.acceptWebSocket(server, [tag(A.uid)]);
      return new Response(null, { status: 101, webSocket: client });
    }
    if (req.method === 'GET') {
      if (path === '/api/session') { const A = await this.auth(req); return json({ user: A ? { name: A.name, admin: this.isAdmin(A) } : null, registration: !!this.cfg().invite && this.cfg().reg }); }
      const A = await this.auth(req); if (!A) return json({ error: 'Bitte anmelden.' }, 401);
      if (path === '/api/state') { // Markt mit 7 gültigen Stellen (wie der Live-Takt), Konto mit 9 (Geldbeträge bleiben centgenau)
        if (A.venture && E.blRepair(A.venture)) this.dirty.add(A.uid); // fertige Features ohne Backlog-Eintrag nachtragen (Fehlerkorrektur)
        const head = JSON.stringify({ b: BUILD, ann: this.annNow(), me: { name: A.name, uid: A.uid, admin: this.isAdmin(A) }, ins: E.insightsFor(A), bank: this.publicBank(), board: this.board(), tickMs: this.tickMs() }, round8);
        return new Response(head.slice(0, -1) + ',"M":' + JSON.stringify(this.marketForClient(), round7) + ',"acct":' + JSON.stringify(A, round9) + ',"holds":' + JSON.stringify(this.holdsFor(A), round9) + '}', { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
      }
      if (path === '/api/board') return json({ board: this.board(), bank: this.publicBank() });
      if (path === '/api/hist') { const x = E.M.inst[String(url.searchParams.get('id') || '')]; if (!x) return json({ error: 'Nicht gefunden.' }, 404); return new Response(JSON.stringify({ id: x.id, c1: x.c1, cH: x.cH || [], cD: x.cD.slice(-260) }, round8), { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } }); } // lange Kursverläufe nur bei Bedarf
      return json({ error: 'Nicht gefunden.' }, 404);
    }
    if (req.method !== 'POST') return json({ error: 'Methode nicht erlaubt.' }, 405);
    if (origin && origin !== url.origin) return json({ error: 'Ungültige Herkunft.' }, 403);
    if (!(req.headers.get('content-type') || '').includes('application/json')) return json({ error: 'JSON erwartet.' }, 415);
    if (+(req.headers.get('content-length') || 0) > 65536) return json({ error: 'Anfrage zu groß.' }, 413);
    let b; try { b = await req.json(); } catch { return json({ error: 'Ungültige Anfrage.' }, 400); }
    if (!b || typeof b !== 'object') return json({ error: 'Ungültige Anfrage.' }, 400);

    if (path === '/api/register') {
      const norm = v => String(v || '').trim().toLowerCase(); // Leerzeichen und Groß-/Kleinschreibung egal
      const code = norm(this.cfg().invite);
      if (!code) return json({ error: 'Registrierung gesperrt: Der Betreiber hat keinen Einladungscode (INVITE_CODE) gesetzt.' }, 403);
      if (!this.cfg().reg) return json({ error: 'Die Registrierung ist derzeit geschlossen.' }, 403);
      const { name, pw, invite } = b;
      if (typeof name !== 'string' || !/^[A-Za-z0-9_-]{3,20}$/.test(name)) return json({ error: 'Name: 3–20 Zeichen, nur Buchstaben, Ziffern, _ und -.' }, 400);
      if (typeof pw !== 'string' || pw.length < 8 || pw.length > 200) return json({ error: 'Passwort: mindestens 8 Zeichen.' }, 400);
      if (typeof invite !== 'string' || !(await safeEq(norm(invite), code) || (this.env.ADMIN_CODE && await safeEq(norm(invite), norm(this.env.ADMIN_CODE))))) return json({ error: 'Der Einladungscode stimmt nicht.' }, 403);
      // Der Name aus ADMIN_USER bekommt die Admin-Konsole: Nur das allererste Konto oder wer das Secret ADMIN_CODE als Einladungscode eingibt, darf ihn nehmen
      const cfg = this.cfg(), adm = norm(this.env.ADMIN_USER), ac = norm(this.env.ADMIN_CODE);
      if (adm && norm(name) === adm && (ac ? !(await safeEq(norm(invite), ac)) : this.accts.size > 0)) return json({ error: 'Dieser Name ist für den Betreiber reserviert.' }, 403);
      if (this.accts.size >= cfg.maxUsers) return json({ error: `Die Börse ist voll (${cfg.maxUsers} Spieler).` }, 403);
      if (this.sql.exec('SELECT id FROM users WHERE name = ?', name).toArray().length) return json({ error: 'Dieser Name ist schon vergeben.' }, 409);
      const salt = hex(crypto.getRandomValues(new Uint8Array(16))), hash = await pbkdf2(pw, salt);
      let uid;
      try { uid = this.sql.exec('INSERT INTO users (name, hash, salt, created) VALUES (?, ?, ?, ?) RETURNING id', name, hash, salt, Date.now()).one().id; this.bump('wr', 2); }
      catch { return json({ error: 'Dieser Name ist schon vergeben.' }, 409); }
      const A = E.newAccount(uid, name, cfg.start); A.week.k = E.M.week; E.book(A, 'start', cfg.start, 'Startkapital');
      this.accts.set(uid, A); this.bank.minted += cfg.start; this.bankDirty = true; this.dirty.add(uid);
      this.note(A, `Willkommen bei NOVEX! Dein Startkapital: ${E.fmtE(cfg.start)}`, 'up');
      E.syncTier(A); // Startkapital kann schon über der ersten Stufe liegen
      return json({ ok: true }, 200, { 'Set-Cookie': await this.newSession(uid) });
    }
    if (path === '/api/login') {
      const name = typeof b.name === 'string' ? b.name.slice(0, 40) : '', pw = typeof b.pw === 'string' ? b.pw.slice(0, 200) : '';
      // Sperre je Name und Verbindung: Fremde Fehlversuche sperren den Besitzer nicht aus. Zusätzlich je Verbindung (alle Namen) und,
      // bei sehr vielen Versuchen auf einen Namen, für alle Verbindungen, die selbst schon einmal falsch lagen.
      const ip = req.headers.get('CF-Connecting-IP') || '-', key = name.toLowerCase() + '|' + ip, kIp = '|' + ip, kNm = name.toLowerCase() + '|', now = Date.now(), WIN = 10 * 60000;
      if (this.fails.size > 5000) for (const [k, v] of this.fails) if (now - v.t >= WIN) this.fails.delete(k);
      const cnt = k => { const e = this.fails.get(k); return e && now - e.t < WIN ? e.n : 0; };
      if (cnt(key) >= 8 || cnt(kIp) >= 40 || (cnt(kNm) >= 100 && cnt(key) >= 1)) return json({ error: 'Zu viele Fehlversuche. Bitte in 10 Minuten erneut versuchen.' }, 429);
      const row = this.sql.exec('SELECT id, hash, salt FROM users WHERE name = ?', name).toArray()[0];
      const h = await pbkdf2(pw, row ? row.salt : '00'.repeat(16));
      if (!row || !eqStr(h, row.hash) || !this.accts.has(row.id)) {
        for (const k of [key, kIp, kNm]) { const n = cnt(k); this.fails.set(k, { n: n + 1, t: n ? this.fails.get(k).t : now }); }
        return json({ error: 'Name oder Passwort ist falsch.' }, 401);
      }
      this.fails.delete(key);
      if (this.adm.ban.includes(row.id)) return json({ error: 'Dieses Konto ist gesperrt. Wende dich an den Betreiber.' }, 403);
      return json({ ok: true }, 200, { 'Set-Cookie': await this.newSession(row.id) });
    }
    if (path === '/api/logout') {
      const m = (req.headers.get('Cookie') || '').match(/(?:^|;\s*)sid=([A-Za-z0-9_-]{30,})/);
      if (m) { this.sql.exec('DELETE FROM sessions WHERE tok = ?', await sha256(m[1])); this.bump('wr'); }
      return json({ ok: true }, 200, { 'Set-Cookie': 'sid=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0' });
    }
    const A = await this.auth(req); if (!A) return json({ error: 'Bitte anmelden.' }, 401);
    if (path === '/api/action') {
      const t = b.type, n = v => (v === null || v === undefined || v === '') ? NaN : Number(v); let err;
      this.acting = A.uid;
      let X = A; // handelnde Einheit: der Spieler selbst oder – mit „as“ – eine Holding, deren Geschäftsführer er ist
      if (b.as !== undefined && b.as !== null && b.as !== '') { const H = this.holds.get(n(b.as)); err = E.canAct(A, H) || (E.HOLD_ACTS.includes(t) ? null : 'Diese Aktion ist für Holdings nicht möglich.') || E.holdOrderCheck(H, t, b.side, b.iid !== undefined ? b.iid : b.id); if (!err) X = H; }
      if (err) { }
      else if (t === 'nfread') { A.nfr = Math.max(A.nfr || 0, E.M.t); this.dirty.add(A.uid); }
      else if (t === 'order') err = E.placeOrder(X, { iid: String(b.iid), side: b.side, type: b.otype, qty: n(b.qty), limit: n(b.limit), stop: n(b.stop), val: b.val });
      else if (t === 'fund') err = E.placeFundOrder(X, String(b.iid), b.side, n(b.val));
      else if (t === 'cancel') err = E.cancelOrder(X, n(b.id));
      else if (t === 'deriv') err = E.openDeriv(A, { prod: b.prod ? String(b.prod) : undefined, kind: b.kind, und: String(b.und), dir: n(b.dir), lev: n(b.lev), cp: b.cp, exp: n(b.exp), K: n(b.K), cfdLev: n(b.cfdLev), fac: n(b.fac), budget: n(b.budget), margin: n(b.margin), sl: n(b.sl), tp: n(b.tp), iss: b.iss ? String(b.iss).slice(0, 24) : undefined });
      else if (t === 'close') err = E.M.isOpen ? E.closeDeriv(A, n(b.pid), n(b.frac)) : 'Hebelprodukte sind nur zu Börsenzeiten handelbar (täglich 08:00–22:00).';
      else if (t === 'watch') err = E.watchSet(X, String(b.id || '').slice(0, 16), !!b.on);
      else if (t === 'drip') err = E.setDrip(A, !!b.on);
      else if (t === 'credit') err = E.setCredit(X, !!b.on);
      else if (t === 'plan') err = E.addPlan(A, { iid: String(b.iid), amt: n(b.amt), freq: b.freq, day: n(b.day) });
      else if (t === 'unplan') err = E.delPlan(A, n(b.id));
      else if (t === 'deposit') err = E.openDeposit(A, n(b.months), n(b.amt));
      else if (t === 'exchange') err = E.exchange(A, String(b.from), String(b.to), n(b.amt));
      else if (t === 'loan') err = E.drawLoan(X, n(b.amt));
      else if (t === 'repay') err = E.repayLoan(X, n(b.id), n(b.amt));
      else if (t === 'breakdep') err = E.breakDeposit(A, n(b.id));
      else if (t === 'bid') err = E.placeBid(X, { id: String(b.id), prem: n(b.prem), lbo: n(b.lbo) || 0 });
      else if (t === 'mtake') err = E.takeOverFull(X, String(b.id));
      else if (t === 'vote') err = E.vote(X, String(b.id), String(b.v));
      else if (t === 'strat') err = E.setStrategy(X, String(b.co), String(b.k));
      else if (t === 'ipo') err = E.ipo(X, String(b.co), n(b.frac));
      else if (t === 'tender') err = E.tender(X, { id: String(b.id), qty: n(b.qty) });
      else if (t === 'pkoffer') err = E.pkOffer(X, { id: String(b.id), to: String(b.to), qty: n(b.qty), px: n(b.px), side: b.side === 'sell' ? 'sell' : 'buy' });
      else if (t === 'pkacc') err = E.pkAccept(X, { pid: String(b.pid) });
      else if (t === 'pkdec') err = E.pkDecline(X, { pid: String(b.pid) });
      else if (t === 'pkctr') err = E.pkCounter(X, { pid: String(b.pid), px: n(b.px) });
      else if (t === 'acqpref') err = E.setAcqPref(A, String(b.b || ''));
      else if (t === 'peact') err = E.peAct(X, { co: String(b.co), k: String(b.k), v: b.v === undefined ? undefined : (['dir', 'proj'].includes(String(b.k)) ? String(b.v) : n(b.v)) });
      else if (t === 'auto') err = E.setAuto(A, { id: n(b.id) || 0, tg: String(b.tg), ref: String(b.ref), k: String(b.k), f: n(b.f), oco: !!b.oco, trig: n(b.trig), tm: String(b.tm), dist: n(b.dist) });
      else if (t === 'autodel') err = E.delAuto(A, n(b.id));
      else if (t === 'vfound') err = E.found(A, { model: String(b.model), name: String(b.name || ''), amt: n(b.amt) });
      else if (t === 'vfund') err = E.fund(A, n(b.amt));
      else if (t === 'vdraw') err = E.vDraw(A, n(b.amt));
      else if (t === 'vset') err = E.vSetStrategy(A, { growth: b.growth, price: b.price, rd: b.rd === undefined ? undefined : n(b.rd), salary: b.salary === undefined ? undefined : n(b.salary) });
      else if (t === 'vhyper') err = E.setHyper(A, !!b.on);
      else if (t === 'vcap') err = E.buildCapacity(A);
      else if (t === 'vhire' || t === 'vexec') err = E.hire(A, { role: String(b.role), k: String(b.k), esop: !!b.esop, mix: b.mix === undefined ? undefined : n(b.mix), moves: Array.isArray(b.moves) ? b.moves.slice(0, 4).map(String) : undefined });
      else if (t === 'vfire') err = E.fire(A, String(b.role));
      else if (t === 'vcamp') err = E.campaign(A, { k: String(b.k), rival: String(b.rival) });
      else if (t === 'vdecide') err = E.decide(A, n(b.id), String(b.opt), { ask: b.ask === undefined ? undefined : n(b.ask), moves: Array.isArray(b.moves) ? b.moves.slice(0, 4).map(String) : undefined });
      else if (t === 'vhype') err = E.vHype(A, { op: String(b.op || ''), keys: Array.isArray(b.keys) ? b.keys.slice(0, 15).map(String) : undefined });
      else if (t === 'vship') err = E.vShip(A, { mode: b.mode === 'hold' || b.mode === 'auto' ? b.mode : undefined, keys: Array.isArray(b.keys) ? b.keys.slice(0, 15).map(String) : undefined });
      else if (t === 'vfocus') err = E.vFocus(A, { op: String(b.op || ''), ln: b.ln === undefined ? undefined : String(b.ln).slice(0, 12), n: b.n === undefined ? undefined : String(b.n), m: b.m === 'mvp' ? 'mvp' : 'clean', i: b.i === undefined ? undefined : n(b.i), sub: b.sub === undefined ? undefined : String(b.sub), rival: b.rival === undefined ? undefined : String(b.rival) });
      else if (t === 'vslider') err = E.vSlider(A, { sR: b.sR, rR: b.rR, eff: b.eff, pl: b.pl, salary: b.salary, hyper: b.hyper === undefined ? undefined : !!b.hyper, capex: !!b.capex });
      else if (t === 'vsprint') err = E.vSprint(A, { k: String(b.k || ''), sub: b.sub === undefined ? undefined : String(b.sub), rival: b.rival === undefined ? undefined : String(b.rival) });
      else if (t === 'vipo') err = E.vIpo(A, { disc: n(b.disc), float: n(b.float), lock: n(b.lock), band: b.band === undefined ? undefined : String(b.band) });
      else if (t === 'vlaunch') err = E.vLaunch(A, { id: n(b.id), a: b.a && typeof b.a === 'object' ? { q: n(b.a.q), s: n(b.a.s), h: n(b.a.h) } : null, r: Array.isArray(b.r) ? b.r.slice(0, 2).map(String) : [] });
      else if (t === 'voffice') err = E.vOffice(A);
      else if (t === 'vtip') err = E.vTipShare(A, { sh: n(b.sh) });
      else if (t === 'vtipjoin') err = E.vTipJoin(A, { n: String(b.n || '').slice(0, 40), amt: n(b.amt) });
      else if (t === 'vtipclose') err = E.vTipClose(A, { n: String(b.n || '').slice(0, 40) });
      else if (t === 'vtask') err = E.vTask(A, { i: n(b.i), extra: !!b.extra, k: b.k === undefined ? undefined : String(b.k) });
      else if (t === 'vokr') err = E.vOkr(A, { i: n(b.i) });
      else if (t === 'vlead') err = E.vLead(A, { i: n(b.i), op: String(b.op || '') });
      else if (t === 'vmix') err = E.vMix(A, { paid: n(b.paid), viral: n(b.viral), infl: n(b.infl), store: n(b.store) });
      else if (t === 'vsite') err = E.vSite(A, { d: n(b.d) });
      else if (t === 'vorder') err = E.vOrder(A, { q: n(b.q), auto: b.auto === undefined ? undefined : !!b.auto });
      else if (t === 'vsrv') err = E.vSrv(A, { m: String(b.m || '') });
      else if (t === 'vmemo') err = E.vMemo(A, { m: String(b.m || '') });
      else if (t === 'vsec') err = E.vSecondary(A, { p: n(b.p) });
      else if (t === 'vxoffer') err = E.vxOffer(A, { kind: String(b.kind || ''), pct: n(b.pct), val: n(b.val), o: b.o === undefined ? undefined : String(b.o) });
      else if (t === 'vxcancel') err = E.vxCancel(A, { id: String(b.id || '') });
      else if (t === 'vxbuy') err = E.vxBuy(A, { id: String(b.id || ''), pct: n(b.pct) });
      else if (t === 'vlreq') err = E.vlRequest(A, { b: String(b.b || ''), amt: n(b.amt), q: n(b.q), rmax: n(b.rmax) });
      else if (t === 'vlcancel') err = E.vlCancel(A, { id: String(b.id || '') });
      else if (t === 'vlacc') err = E.vlAccept(A, { id: String(b.id || ''), r: b.r === undefined ? undefined : n(b.r) });
      else if (t === 'vldec') err = E.vlDecline(A, { id: String(b.id || '') });
      else if (t === 'plreq') err = E.plRequest(A, { b: String(b.b || ''), amt: n(b.amt), d: n(b.d), rmax: n(b.rmax), why: String(b.why || '') });
      else if (t === 'plcancel') err = E.plCancel(A, { id: String(b.id || '') });
      else if (t === 'placc') err = E.plAccept(A, { id: String(b.id || ''), r: b.r === undefined ? undefined : n(b.r) });
      else if (t === 'pldec') err = E.plDecline(A, { id: String(b.id || '') });
      else if (t === 'plown') err = E.plOwn(A, { amt: n(b.amt), d: n(b.d), r: n(b.r) });
      else if (t === 'plrepay') err = E.plRepay(A, { id: String(b.id || ''), amt: b.amt === undefined ? undefined : n(b.amt) });
      else if (t === 'plsell') err = E.plOwnSell(A, { k: String(b.k || ''), id: String(b.id || '') });
      else if (t === 'pltake') err = E.plOwnTake(A, { k: String(b.k || ''), id: String(b.id || '') });
      else if (t === 'vlrepay') err = E.vlRepay(A, { id: String(b.id || ''), amt: b.amt === undefined ? undefined : n(b.amt) });
      else if (t === 'corp') err = E.corpAct(X, { o: n(b.o), q: n(b.q) });
      else if (t === 'duel') err = E.duelCreate(A, { to: String(b.to || '').slice(0, 40), s: n(b.s) });
      else if (t === 'duelans') err = E.duelAnswer(A, { id: n(b.id), ok: !!b.ok });
      else if (t === 'xfer') err = E.xferSend(A, { to: String(b.to || '').slice(0, 40), amt: n(b.amt), memo: String(b.memo || '').slice(0, 200) });
      else if (t === 'vexpand') err = E.vExpand(A, { r: String(b.r || '') });
      else if (t === 'ppost') err = E.postPulse(A, { id: b.id ? String(b.id) : null, s: n(b.s), tx: String(b.tx || ''), ver: !!b.ver, it: !!b.it, h: n(b.h), q: b.q === undefined || b.q === null ? null : n(b.q) });
      else if (t === 'bfound') err = E.foundBank(A, { nm: String(b.nm || ''), amt: n(b.amt) });
      else if (t === 'bset') err = E.setBank(A, { dr: b.dr === undefined ? undefined : n(b.dr), ls: b.ls === undefined ? undefined : n(b.ls), risk: b.risk === undefined ? undefined : n(b.risk), bq: b.bq === undefined ? undefined : n(b.bq) });
      else if (t === 'bcap') err = E.bankCapital(A, { dir: b.dir === 'out' ? 'out' : 'in', amt: n(b.amt) });
      else if (t === 'brate') err = E.publishRating(A, { id: String(b.id || ''), rt: n(b.rt), pt: n(b.pt), h: n(b.h), tag: b.tag ? String(b.tag) : null });
      else if (t === 'betf') err = E.createEtf(A, { tk: String(b.tk || ''), nm: String(b.nm || ''), ter: n(b.ter), comp: Array.isArray(b.comp) ? b.comp.slice(0, 8).map(c => ({ id: String(c && c.id || ''), w: n(c && c.w) })) : [] });
      else if (t === 'bbond') err = E.issueBond(A, { yrs: n(b.yrs), amt: n(b.amt), cpn: n(b.cpn) });
      else if (t === 'bbid') err = E.bidMandate(A, { id: String(b.id || ''), fee: n(b.fee), band: String(b.band || '') });
      else if (t === 'hbset') err = E.hbSet(A, { id: String(b.id || ''), who: b.who === 'v' ? 'v' : 'a' });
      else if (t === 'blic') err = E.licBuy(A, { k: String(b.k || ''), drop: !!b.drop });
      else if (t === 'blease') err = E.leaseSet(A, { x: n(b.x) });
      else if (t === 'bsup') err = E.supTest(A);
      else if (t === 'bpbid') err = E.bondBid(A, { id: String(b.id || ''), fee: n(b.fee) });
      else if (t === 'bwm') err = E.setWealth(A, { k: String(b.k || ''), on: !!b.on });
      else if (t === 'bdx') err = E.issueDerivative(A, { und: String(b.und || ''), kind: String(b.kind || ''), dir: n(b.dir), lev: n(b.lev), mny: n(b.mny), h: n(b.h), spr: n(b.spr), fin: n(b.fin) });
      else if (t === 'bev') err = E.bankDecide(A, { i: n(b.i), o: n(b.o) });
      else if (t === 'bdxset') err = E.setDesk(A, { hedge: b.hedge === undefined ? undefined : n(b.hedge), lim: b.lim === undefined ? undefined : n(b.lim), spr: n(b.spr), fin: n(b.fin) });
      else if (t === 'pvote') err = E.pulseVote(A, { n: n(b.n), v: n(b.v) });
      else if (t === 'preply') err = E.pulseReply(A, { n: n(b.n), tx: String(b.tx || ''), s: n(b.s) });
      else if (t === 'pedit') err = E.pulseEdit(A, { n: n(b.n), tx: String(b.tx || ''), s: n(b.s) });
      else if (t === 'pdel') err = E.pulseRetract(A, { n: n(b.n) });
      else if (t === 'pfollow') err = E.pulseFollow(A, { id: String(b.id || ''), on: !!b.on });
      else if (t === 'pread') err = E.pulseRead(A);
      else if (t === 'vbreak') err = E.vBreak(A);
      else if (t === 'vleak') err = E.vLeak(A, { k: String(b.k || '') });
      else if (t === 'vguid') err = E.setGuidance(A, { rev: n(b.rev), eps: n(b.eps) });
      else if (t === 'vbuyback') err = E.buyback(A, n(b.amt));
      else if (t === 'vdiv') err = E.dividend(A, n(b.amt));
      else if (t === 'vreset') err = E.ventureReset(A);
      else if (t === 'hfound') err = E.holdFound(A, { name: String(b.name || '').slice(0, 80), cap: n(b.cap), parent: X !== A ? X : null });
      else if (t === 'hinv') err = E.holdInvite(A, this.holds.get(n(b.hid)), String(b.name || '').slice(0, 40), n(b.amt));
      else if (t === 'huninv') err = E.holdUninvite(A, this.holds.get(n(b.hid)), n(b.u));
      else if (t === 'hjoin') err = E.holdJoin(A, n(b.hid));
      else if (t === 'hdecl') err = E.holdDecline(A, n(b.hid));
      else if (t === 'hexit') err = E.holdExit(A, this.holds.get(n(b.hid)));
      else if (t === 'hipo') err = E.holdIpo(A, this.holds.get(n(b.hid)), { float: n(b.float), disc: n(b.disc) });
      else if (t === 'hdep') err = E.holdDeposit(A, this.holds.get(n(b.hid)), n(b.amt));
      else if (t === 'hwd') err = E.holdWithdraw(A, this.holds.get(n(b.hid)), n(b.amt));
      else if (t === 'hclose') err = E.holdClose(A, this.holds.get(n(b.hid)));
      else if (t === 'hname') err = E.holdRename(A, this.holds.get(n(b.hid)), String(b.name || '').slice(0, 80));
      else if (t === 'hdrip') err = E.holdDrip(A, this.holds.get(n(b.hid)), !!b.on);
      else if (t === 'hput') err = E.holdPutPos(A, this.holds.get(n(b.hid)), String(b.id || ''), n(b.qty));
      else if (t === 'htake') err = E.holdTakePos(A, this.holds.get(n(b.hid)), String(b.id || ''), n(b.qty));
      else if (t === 'hputpe') err = E.holdPutPe(A, this.holds.get(n(b.hid)), String(b.co || ''));
      else if (t === 'htakepe') err = E.holdTakePe(A, this.holds.get(n(b.hid)), String(b.co || ''));
      else if (t === 'hputl') err = E.holdPutLink(A, this.holds.get(n(b.hid)), String(b.k || ''));
      else if (t === 'htakel') err = E.holdTakeLink(A, this.holds.get(n(b.hid)), String(b.k || ''));
      else if (t === 'ostrat') err = E.osOpen(A, { kind: String(b.kind || ''), und: String(b.und || ''), exp: n(b.exp), budget: n(b.budget) });
      else if (E.P3_ACTS.includes(t)) { err = E.p3Act(A, b); if (!err) { this.hotDirty = true; this.touched = true; this.candlesDirty = this.candlesDirty || t === 'blk'; } } // Phase 3: Immobilien, Auktionen, Teams, Broker, Lotterie (public/p3.js)
      else if (E.MP_ACTS[t]) { err = E.MP_ACTS[t](A, b, X); if (!err) this.mpAfter(); } // Phase 5: Gilden, Abwehr, Aufsicht, Aktivisten, Zentralbank (public/mp.js)
      else err = this.economy(A, b);
      if (X !== A) E.cleanAuto(X);
      if (!err) E.syncTier(A); // Stufe sofort nachziehen (z. B. nach Tagesbonus oder Verkauf am Abend)
      this.acting = null;
      E.cleanAuto(A); // Auto-Orders verkaufter Positionen sofort entfernen
      E.checkAch(A, E.totals(A).total); // neue Erfolgsstufen sofort statt erst beim nächsten Takt
      const trade = ['hbset', 'blic', 'bpbid', 'order', 'cancel', 'deriv', 'ostrat', 'close', 'exchange', 'bid', 'mtake', 'ipo', 'vote', 'vipo', 'hipo', 'vbuyback', 'vdiv', 'vfound', 'vcamp', 'ppost', 'brate', 'betf', 'bdx', 'pvote', 'preply', 'pedit', 'pdel', 'pfollow', 'vxoffer', 'vxcancel', 'vxbuy', 'vlreq', 'vlcancel', 'vlacc', 'vldec', 'vlrepay', 'plreq', 'plcancel', 'placc', 'pldec', 'plrepay', 'plsell', 'pltake', 'plown', 'corp', 'tender', 'pkoffer', 'pkacc', 'pkdec', 'pkctr', 'peact'].includes(t), online = this.ctx.getWebSockets().length > 0;
      if (trade && !err) { this.hotDirty = true; this.candlesDirty = true; this.touched = true; } // Kursimpakt sofort sichern
      if ((t === 'vxbuy' || ['vlreq', 'vlcancel', 'vlacc', 'vldec', 'vlrepay', 'plreq', 'plcancel', 'placc', 'pldec', 'plrepay', 'pltake', 'pkoffer', 'pkacc', 'pkdec', 'pkctr'].includes(t) || t === 'duel' || t === 'duelans' || t === 'xfer') && !err) for (const uid of [...this.dirty]) { const B = uid !== A.uid && this.accts.get(uid); if (!B) continue; this.saveAcct(B); this.dirty.delete(uid); const nb = this.inbox.get(uid) || []; this.inbox.delete(uid); this.sendTo(uid, { type: 'acct', acct: B, notes: nb, ins: E.insightsFor(B) }); } // Gegenseite sofort buchen und benachrichtigen
      const notes = this.inbox.get(A.uid) || []; this.inbox.delete(A.uid);
      if (this.dirty.has(A.uid) || !err) { this.saveAcct(A); this.dirty.delete(A.uid); }
      if (online && trade && !err) this.broadcast(this.tickMsg());
      if (online && !trade && !err) this.broadcastBoard();
      return json({ ok: !err, error: err || undefined, acct: A, holds: this.holdsFor(A), notes, ins: E.insightsFor(A), bank: this.publicBank() }, err ? 400 : 200);
    }
    if (path === '/api/mg') return this.deepWork(A, b);
    if (path === '/api/cas') return this.casino(A, b);
    if (path === '/api/admin') {
      if (!this.isAdmin(A)) return json({ error: 'Nur für den Administrator.' }, 403);
      return await this.admin(A, b);
    }
    return json({ error: 'Nicht gefunden.' }, 404);
  }
}
