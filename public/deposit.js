// NOVEX – Hausbank, Kundeneinlagen und Einlagensicherung (Update „Kapital“, Phase 2.3).
// Modell: Das Verrechnungskonto (A.cash) und die Kasse eines Startups (A.venture.cash) bleiben die Wahrheit. Jede Bank – KI-Bank oder Spielerbank –
// führt die Kunden als Einlage (Spiegel k.cust, nur auf dem Server, täglich neu gerechnet; in bank.js Teil der Passiva).
// Fällt eine Bank, zahlt der Sicherungsfonds bis zur Grenze je Kunde (Vielfaches des Medianvermögens), darüber trägt der Kunde den Verlust.
// Alles Teure läuft nur auf dem Server und höchstens täglich; der Browser liest nur die Zusammenfassung M.ds.
import { M, hook, ENV, clamp, fmt, fmtE, fmtBig, fDate, r2, DAY, book, addNews, totals } from './engine.js';
import { CASH_RATE_CAP } from './data.js';
import { issuer, ratingOf, ISS_NOTICE } from './issuers.js';
import { rates, cet1Ratio, lzNow, bankRating, BANK } from './bank.js';

export const DEP = {
  npc: { ncm: { dr: -0.001, rho: 0.5 }, rmi: { dr: 0, rho: 0.45 }, nqb: { dr: 0.003, rho: 0.4 } }, // Einlagenzins relativ zum Leitzins, Quote der Insolvenzmasse (nur NPC-Banken)
  def: 'rmi',                    // Standard-Hausbank (zahlt den Leitzins – für Bestandskonten ändert sich der Zins nicht)
  wait: 7 * DAY,                 // Wartezeit zwischen zwei Wechseln (die erste bewusste Wahl ist frei)
  levy: 0.001, tgt: 0.02,        // Umlage p. a. auf die Kundeneinlagen; Ziel-Fondsgröße (Anteil der gesicherten Einlagen)
  seed: 2e7,                     // Anschubfinanzierung des Fonds (×100-Niveau)
  limMult: 1, limFloor: 5e5,     // Sicherungsgrenze je Kunde = Medianvermögen × Faktor, mindestens Boden (×100-Niveau)
  gateDays: 2,                   // Auszahlungsstopp für nicht gesicherte Beträge nach Bank-Run-Beginn
  margin: 0.004,                 // Ertrag der Bank aus Kundeneinlagen (Refinanzierungsvorteil) p. a.
  fxFee: 0.001,                  // Wechselgebühr
  lvRt: { AAA: 0.7, AA: 0.8, A: 1, BBB: 1.3, BB: 1.8, B: 2.5, CCC: 3.5 } // Risikoaufschlag auf die Umlage
};
const player = A => !!A && A.kind !== 'hold' && typeof A.uid === 'number' && !!A.agg;
const accOf = uid => ENV.acct ? ENV.acct(uid) : null;
const bankAcc = id => { if (typeof id !== 'string' || id[0] !== 'u') return null; const B = accOf(+id.slice(1)); return B && B.bk && !B.bk.dead ? B : null; };
const live = A => !!(A && A.bk && !A.bk.dead);

/* ---------- Zustand (M.ds, vom Server an alle Clients gesendet) ---------- */
// fund: Fondsstand, lim: Grenze je Kunde, med: Medianvermögen, bk: Bankverzeichnis, ev: letzte Pleiten, nc: Kundeneinlagen der KI-Banken, lt: Start des Systems (für Bestandsschutz)
export const ds = () => M.ds || (M.ds = { fund: DEP.seed, lim: DEP.limFloor, med: 0, cov: 0, bk: {}, ev: [], nc: {}, lt: M.t, bm: { next: 0, seq: 1, list: [] }, paid: 0, levy: 0 });
export const limit = () => (M.ds && M.ds.lim) || DEP.limFloor;
export const fundTarget = () => { const D = ds(); return D.cov * DEP.tgt; };

/* ---------- Migration (normalizeAccount) ---------- */
ENV.normAcct = A => { if (player(A) || (A && A.kind !== 'hold' && typeof A.uid === 'number')) { if (A.hb === undefined) { A.hb = DEP.def; A.hbT = 0; A.hbC = 0; } } };

/* ---------- Kunden ---------- */
// Alle Kunden: Spielerkonten (Verrechnungskonto) und Startup-Kassen. raw = Hausbank-Kennung ungeprüft.
function custList(onlyBank) {
  const out = [];
  for (const A of ENV.accounts()) {
    if (!player(A)) continue;
    if (A.hb === undefined) ENV.normAcct(A);
    if (A.cash > 0 && (!onlyBank || A.hb === onlyBank)) out.push({ A, v: null, id: A.hb, bal: A.cash });
    const v = A.venture;
    if (v && v.status !== 'failed' && v.cash > 0) { if (v.hb === undefined) { v.hb = A.hb; v.hbT = 0; v.hbC = 0; } if (!onlyBank || v.hb === onlyBank) out.push({ A, v, id: v.hb, bal: v.cash }); }
  }
  return out;
}
const balOf = c => c.v ? c.v.cash : c.A.cash;
const who = c => c.v ? `Startup „${c.v.name}“` : 'Dein Verrechnungskonto';

/* ---------- Verzeichnis, Median, Grenze ---------- */
const snap = {}; // uid → { nw, sec } (Speicher, nicht gespeichert; tägliche Momentaufnahme für Median und Custody)
export const custSec = id => { let s = 0; for (const c of custList(id)) if (!c.v && snap[c.A.uid]) s += snap[c.A.uid].sec; return s; };
function medianNow() {
  const L = []; for (const A of ENV.accounts()) if (player(A)) { const T = totals(A); snap[A.uid] = { nw: T.total, sec: Math.max(0, T.sec + T.der) }; L.push(T.total); }
  if (L.length < 3) return 0; L.sort((a, b) => a - b); const m = L.length >> 1; return L.length % 2 ? L[m] : (L[m - 1] + L[m]) / 2;
}
export function refreshDir() {
  const D = ds(), lz = lzNow(), bk = {};
  for (const id in DEP.npc) { const i = issuer(id); if (!i) continue; const rt = ratingOf(i.cet1)[0], bad = rt === 'CCC', gate = bad && (!i.ccc || M.t - i.ccc >= ISS_NOTICE); bk[id] = { nm: i.nm, npc: 1, rt, cr: Math.max(0, lz + DEP.npc[id].dr), c: D.nc[id] || 0, r: i.cet1, rep: 60, run: bad ? 1 : 0, gt: gate ? 1 : 0, gu: bad && !gate ? i.ccc + ISS_NOTICE : 0 }; }
  for (const A of ENV.accounts()) if (player(A) && live(A)) { const k = A.bk, gt = k.run && (k.gate || 0) > M.t ? 1 : 0;
    bk['u' + A.uid] = { nm: k.nm, own: A.uid, owner: A.name, rt: bankRating(k)[0], cr: rates(k).dep, c: k.cust || 0, n: k.cn || 0, r: cet1Ratio(k), rep: Math.round(k.rep), run: k.run ? 1 : 0, gt, lic: Object.keys(k.lic || {}).length }; }
  D.bk = bk; return D;
}
// Grenze, Median und Deckungsvolumen (täglich)
function limits() {
  const D = ds(), med = medianNow(); D.med = r2(med); D.lim = Math.max(DEP.limFloor, Math.round(med * DEP.limMult / 1000) * 1000);
  let cov = 0; for (const c of custList()) cov += Math.min(c.bal, D.lim); D.cov = r2(cov);
}
/** Ist die Bank eine gültige Hausbank für dieses Konto? (nur Server) */
const hbOk = (id, A) => !!DEP.npc[id] || !!(bankAcc(id) && bankAcc(id) !== A);
function reassign(c, why) {
  const X = c.v || c.A; X.hb = DEP.def; X.hbT = M.t - DEP.wait; X.hbC = 0;
  if (why) ENV.note(c.A, `${who(c)}: ${why} Neue Hausbank: ${(issuer(DEP.def) || { nm: DEP.def }).nm}. Du kannst jederzeit wechseln (Konto → Hausbank).`, '', 'info');
  ENV.dirty(c.A);
}

/* ---------- Zinsen, Gebühren ---------- */
// Guthabenzins nach Hausbank: KI-Banken zahlen Leitzins + festen Aufschlag, Spielerbanken ihren Einlagenzins (Regler dr)
ENV.cashRate = (A, lz) => {
  const id = A.hb, n = DEP.npc[id]; if (n) return lz + n.dr;
  const B = bankAcc(id); return B ? rates(B.bk).dep : lz;
};
// Zahlungsverkehrsgebühr: nur mit Zahlungsverkehrslizenz bekommt die Hausbank den Betrag; Rückgabe = Rest für die Reserve
ENV.payFee = (A, fee) => {
  const B = bankAcc(A.hb); if (!B || !(B.bk.lic && B.bk.lic.pay)) return fee; const k = B.bk, x = r2(fee);
  k.cet1 += x; k.cbRes += x; k.wk.p += x; k.payInc = (k.payInc || 0) + x; ENV.dirty(B); return 0;
};
ENV.fxFee = (A, eur) => {
  if (!player(A)) return; const fee = r2(Math.min(eur * DEP.fxFee, Math.max(0, A.cash))); if (!(fee >= 0.01)) return;
  A.cash -= fee; book(A, 'fee', -fee, 'Wechselgebühr Hausbank'); const rest = ENV.payFee(A, fee); if (rest > 0 && ENV.collect) ENV.collect(rest);
};
// Auszahlungsstopp: Bei Bank Run oder Rating CCC der Hausbank ist der nicht gesicherte Teil des Guthabens gesperrt
ENV.hbLock = A => { const D = M.ds; if (!D || !A || !(A.cash > D.lim)) return 0; const g = D.bk[A.hb]; return g && g.gt ? A.cash - D.lim : 0; };

/* ---------- Hausbank wählen ---------- */
export function hbSet(A, b) {
  if (!player(A)) return 'Nur für Spielerkonten.';
  const X = b.who === 'v' ? A.venture : A, id = String(b.id || ''); if (!X || (b.who === 'v' && X.status === 'failed')) return 'Du hast kein Startup.';
  const D = refreshDir(), e = D.bk[id]; if (!e) return 'Diese Bank gibt es nicht (mehr).';
  if (X.hb === id) return 'Das ist bereits die Hausbank.';
  if (e.own === A.uid) return 'Deine eigene Bank kann nicht deine Hausbank sein: Einlagen beim eigenen Institut wären nicht abgesichert (Interessenkonflikt).';
  if (e.gt || e.run) return `${e.nm} steht unter Aufsicht (Bank Run oder Rating CCC) – dorthin ist kein Wechsel möglich.`;
  const cur = D.bk[X.hb]; if (cur && cur.gt) return `Auszahlungsstopp bei ${cur.nm}: Ein Wechsel ist gesperrt, bis die Lage sich beruhigt hat.`;
  if (X.hbC && !(cur && cur.gu) && M.t - (X.hbT || 0) < DEP.wait) return `Nächster Wechsel frühestens am ${fDate(X.hbT + DEP.wait, true)} (Wartezeit 7 Tage).`;
  X.hb = id; X.hbT = M.t; X.hbC = 1;
  ENV.note(A, `${b.who === 'v' ? `Startup „${X.name}“` : 'Dein Verrechnungskonto'}: Hausbank ist jetzt ${e.nm} (Rating ${e.rt}, Einlagenzins ${fmt(e.cr * 100, 2)} %).`, 'up', 'info'); ENV.dirty(A); return null;
}

/* ---------- Pleite, Bank Run, Einlagensicherung ---------- */
// Verwertungsquote der Insolvenzmasse einer Spielerbank (Notverkaufsabschläge, Repo und Anleihen sind vorrangig)
export function recovery(k, custTot) {
  const est = Math.max(0, k.cbRes) * 0.97 + k.gov * 0.9 + k.ig * 0.8 + k.hy * 0.6 + ((k.mrg || 0) + (k.sec || 0) + (k.vl || 0) + (k.pl || 0) + (k.ownV || 0)) * 0.5 + (k.lease || 0) * 0.6 - k.repo - k.bnd;
  return clamp(est / Math.max(1, k.dep + custTot), 0, 0.97);
}
// Entschädigung: gesicherter Teil bleibt unangetastet (der Fonds trägt die Lücke), nicht gesicherter Teil verliert (1 − Quote)
function resolve(id, nm, cs, rho, keep) {
  const D = ds(), L = D.lim; let pay = 0, lost = 0, n = 0;
  for (const c of cs) {
    const bal = balOf(c); if (!(bal > 0)) { if (!keep) reassign(c); continue; }
    const cov = Math.min(bal, L), un = bal - cov, loss = r2(un * (1 - rho)), fp = r2(cov * (1 - rho)); pay += fp; lost += loss; n++;
    if (loss > 0) { if (c.v) c.v.cash = Math.max(0, c.v.cash - loss); else { c.A.cash -= loss; book(c.A, 'bank', -loss, `Bankpleite ${nm}: nicht gesicherte Einlagen`); } }
    ENV.note(c.A, `${nm} ist zahlungsunfähig. ${who(c)}: ${fmtE(cov, 0)} sind durch die Einlagensicherung geschützt${un > 0 ? `, von den übrigen ${fmtE(un, 0)} gehen ${fmtE(loss, 0)} verloren (Insolvenzquote ${fmt(rho * 100, 0)} %)` : ''}.${keep ? ' Die Bank wird gerettet, dein Konto bleibt dort.' : ' Du hast eine neue Hausbank bekommen.'}`, 'dn', 'risk');
    if (!keep) reassign(c); ENV.dirty(c.A);
  }
  const take = Math.min(Math.max(0, D.fund), pay); D.fund = r2(D.fund - take); D.paid = r2((D.paid || 0) + pay);
  if (pay > take) { D.fund = r2(D.fund - (pay - take)); if (ENV.loss) ENV.loss(pay - take); } // Fonds überzogen: die Zentralbank-Reserve springt ein, die Umlage füllt später auf
  D.ev.unshift({ t: M.t, id, nm, n, paid: r2(pay), lost: r2(lost), rho: +rho.toFixed(3) }); if (D.ev.length > 5) D.ev.length = 5;
  if (n) addNews(`Einlagensicherung greift bei ${nm}`, -1, [], { cat: 'macro', sub: `${n} Kunden. Entschädigung aus dem Fonds ${fmtBig(pay)} €, nicht gesicherte Verluste ${fmtBig(lost)} €.` });
  refreshDir(); return { pay, lost, n };
}
function contagion(srcId) {
  for (const A of ENV.accounts()) { const k = A.bk; if (!player(A) || !live(A) || 'u' + A.uid === srcId) continue;
    if (cet1Ratio(k) < 0.13 && (!k.rumor || k.rumor < M.t) && Math.random() < 0.35) { k.rumor = M.t + DAY; ENV.note(A, `Gerücht: Nach dem Zusammenbruch einer Bank stellen Kunden auch ${k.nm} infrage. Bank-Run-Gefahr für einen Tag.`, 'dn', 'risk'); ENV.dirty(A); } }
  for (const id in DEP.npc) if ('' + id !== srcId) { const i = issuer(id); if (i) i.cet1 = Math.max(0.04, i.cet1 - 0.002); }
}
// Bank Run beginnt: Auszahlungsstopp, Kunden werden benachrichtigt, Ansteckung auf schwache Banken
ENV.bankRunHit = (A, k) => {
  if (!ENV.srv) return; k.gate = M.t + DEP.gateDays * DAY; const id = 'u' + A.uid; ds();
  for (const c of custList(id)) { const bal = balOf(c), L = limit(); ENV.note(c.A, `ACHTUNG: Bank Run bei deiner Hausbank ${k.nm}! Auszahlungsstopp: ${bal > L ? `${fmtE(bal - L, 0)} deines Guthabens (über der Sicherungsgrenze von ${fmtE(L, 0)}) sind gesperrt` : 'dein Guthaben ist durch die Einlagensicherung geschützt'}. Ein Wechsel der Hausbank ist gesperrt.`, 'dn', 'risk'); ENV.dirty(c.A); }
  contagion(id); refreshDir();
};
ENV.bankFail = (A, k, orderly) => {
  if (!ENV.srv || k.fz) return; k.fz = M.t; const id = 'u' + A.uid, cs = custList(id); ds();
  let tot = 0; for (const c of cs) tot += balOf(c);
  const rho = orderly ? 1 : recovery(k, tot); resolve(id, k.nm, cs, rho, false); if (!orderly) contagion(id);
};
ENV.npcBankFail = i => {
  if (!ENV.srv || !DEP.npc[i.id]) return; ds(); const cs = custList(i.id); resolve(i.id, i.nm, cs, DEP.npc[i.id].rho, true); contagion(i.id);
};

/* ---------- Tagesrechnung (nur Server) ---------- */
const lvFactor = (rt, fund, tgt) => (DEP.lvRt[rt] || 1) * (fund < 0 ? 3 : fund < tgt ? 1 : fund < tgt * 1.5 ? 0.4 : 0.1);
export function sweep(days) {
  const D = ds(), lz = lzNow(); if (!D.nc) D.nc = {};
  // 1. Pleiten, die ohne unseren Aufruf passiert sind (Löschung, Altlasten): einmalig abwickeln
  for (const A of ENV.accounts()) if (player(A) && A.bk && A.bk.dead && !A.bk.fz) ENV.bankFail(A, A.bk, true);
  // 2. Hausbank prüfen: verschwundene Bank, eigene Bank oder fehlende Wahl → Standardbank
  for (const c of custList()) { const id = c.id; if (!hbOk(id, c.A)) reassign(c, 'Deine Hausbank gibt es nicht mehr.'); }
  limits();
  // 3. Kunden je Bank
  const per = {}, npcN = {}; for (const c of custList()) { const e = per[c.id] || (per[c.id] = { bal: 0, n: 0, int: 0 }); e.bal += c.bal; e.n++; if (!c.v) e.int += Math.min(c.bal, CASH_RATE_CAP); }
  D.nc = {}; for (const id in DEP.npc) D.nc[id] = r2((per[id] || { bal: 0 }).bal);
  const tgt = fundTarget(); let lvyNpc = 0, lvyP = 0;
  for (const A of ENV.accounts()) { const k = A.bk; if (!player(A) || !live(A)) continue; const e = per['u' + A.uid] || { bal: 0, n: 0, int: 0 }; k.cust = r2(e.bal); k.cn = e.n;
    // Zinsen an Kunden (die Reserve zahlt monatlich aus, die Bank erstattet sie täglich) und Umlage; Ertrag aus der Refinanzierung
    const f = days / 365, intr = r2(e.int * rates(k).dep * f), lev = r2(e.bal * DEP.levy * lvFactor(bankRating(k)[0], D.fund, tgt) * f), inc = r2(e.bal * DEP.margin * f), net = inc - intr - lev;
    k.cet1 += net; k.cbRes += net; k.wk.p += net; k.levy = r2((k.levy || 0) + lev); k.depInc = r2((k.depInc || 0) + inc); lvyP += lev;
    if (intr > 0 && ENV.collect) ENV.collect(intr);
    if (k.run && cet1Ratio(k) < BANK.minCET1) k.gate = M.t + DEP.gateDays * DAY; // solange die Kapitalquote nicht reicht, bleibt der Stopp
    ENV.dirty(A); }
  for (const id in DEP.npc) lvyNpc += (D.nc[id] || 0) * DEP.levy * lvFactor((issuer(id) ? ratingOf(issuer(id).cet1)[0] : 'A'), D.fund, tgt) * days / 365;
  D.fund = r2(D.fund + lvyP + lvyNpc); D.levy = r2((D.levy || 0) + lvyP + lvyNpc);
  // 4. KI-Banken: Warnung bei Rating-Verschlechterung
  D.w = D.w || {}; for (const id in DEP.npc) { const i = issuer(id); if (!i) continue; const rt = ratingOf(i.cet1)[0], bad = rt === 'B' || rt === 'CCC';
    if (bad && D.w[id] !== rt) { D.w[id] = rt; for (const c of custList(id)) { ENV.note(c.A, `Warnung: Deine Hausbank ${i.nm} wurde auf ${rt} herabgestuft${rt === 'CCC' ? ' und kann pleitegehen. Wechsle innerhalb von 3 Tagen, danach gilt ein Auszahlungsstopp' : ''}. Gesichert sind ${fmtE(D.lim, 0)}${balOf(c) > D.lim ? `, ${fmtE(balOf(c) - D.lim, 0)} von dir (${c.v ? 'Startup' : 'Verrechnungskonto'}) sind es nicht` : ''}. Wechseln: Konto → Hausbank.`, 'dn', 'risk'); ENV.dirty(c.A); } }
    else if (!bad) delete D.w[id]; }
  refreshDir(); ENV.dirty && 0;
}
hook('open', days => { if (!ENV.srv) return; sweep(days); });
hook('close', () => { if (!ENV.srv || !M.ds) return; refreshDir(); }); // Auszahlungsstopp läuft ab

/* ---------- Hooks für andere Systeme ---------- */
/** Kreditanfrage der Firmen-/Übernahme-Finanzierung an die Hausbank: Zinssatz und Spielraum (ohne Buchung). */
ENV.bankLend = (A, amt) => {
  const id = A.hb, n = DEP.npc[id]; if (n) return { ok: true, bank: id, nm: (issuer(id) || {}).nm, rate: lzNow() + 0.03 + (n.dr > 0 ? 0.004 : 0), room: Infinity, npc: 1 };
  const B = bankAcc(id); if (!B) return { ok: false, err: 'Keine Hausbank.' }; const k = B.bk;
  const room = Math.max(0, k.cet1 / (BANK.minCET1 + 0.02) - (k.ig + k.hy)); const ok = amt <= room && !k.run && !k.nogrow;
  return { ok, bank: id, nm: k.nm, rate: lzNow() + k.set.ls + 0.005, room, err: ok ? null : (k.run || k.nogrow ? 'Die Hausbank vergibt derzeit keine Kredite.' : 'Die Hausbank hat dafür nicht genug Kapital.') };
};
/** Bucht einen ausgezahlten Kredit auf die Bilanz der Hausbank (Kreditbuch IG, Zentralbankgeld sinkt). Das Gutschreiben beim Kreditnehmer erledigt der Aufrufer. */
ENV.bankLendBook = (A, amt) => { const B = bankAcc(A.hb); if (B && amt > 0) { B.bk.ig += amt; B.bk.cbRes -= amt; ENV.dirty(B); } };

/** Zinssatz fürs Konto (auch im Browser): KI-Bank fest, Spielerbank aus dem Verzeichnis. */
export const cashRateOf = (A, lz) => { const n = DEP.npc[A.hb]; if (n) return Math.max(0, lz + n.dr); const g = M.ds && M.ds.bk[A.hb]; return g ? g.cr : lz; };
