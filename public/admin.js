// NOVEX – Admin-Konsole: reine Eingriffsfunktionen (Konten, Startups, Banken, Markt). Aufgerufen nur vom Worker nach Admin-Prüfung.
import { M, ENV, I, posValue, extFlow, clamp, fmt, fmtE, addNews, setWhy, recomputeDerived, normalizeAccount, book, pct, byCls } from './engine.js';
import { shockStocks, startRegime, cbSet } from './events.js';
import { REGIMES, VENTURE_STAGES } from './data.js';
import { CRISES } from './venture-ops.js';
import { adminCrisis } from './venture.js';
import { BANK, SLIDERS, assets, liabs, cet1Ratio, stress } from './bank.js';
import { issuer } from './issuers.js';
import { pulseMod } from './pulse.js';
import { vxDrop } from './vx.js';

const BAD = new Set(['__proto__', 'constructor', 'prototype']);
const LOCK = new Set(['uid', 'name']);

/* ---------- Aufräumen beim Zurücksetzen oder Löschen eines Spielers ---------- */
export function dropPlayer(uid) {
  const id = 'b' + uid, X = M.dx;
  if (X) { const n = X.prod.length; X.prod = X.prod.filter(p => p.iss !== id); if (X.iss) delete X.iss[id]; if (X.prod.length !== n) M.dxDirty = 1; }
  vxDrop(uid); // Startup-Börse: Angebote weg, Beteiligungen wertlos bzw. zurück an den Gründer
  if (M.ipo && M.ipo.list) for (const d of M.ipo.list) d.bids = (d.bids || []).filter(q => q.b !== 'u' + uid);
}

/* ---------- Beliebiges Feld eines Kontos setzen ---------- */
// path z. B. "venture.pmf", "bk.rep", "pos.MVDA.qty"; Typ muss gleich bleiben, Objekte werden nie ersetzt.
export function adminSet(A, path, value) {
  const seg = String(path || '').split('.');
  if (!seg.length || seg.some(s => !/^[A-Za-z0-9_]{1,40}$/.test(s) || BAD.has(s))) return { err: 'Ungültiger Pfad.' };
  if (seg.length === 1 && LOCK.has(seg[0])) return { err: 'Dieses Feld ist gesperrt.' };
  let o = A; for (let i = 0; i < seg.length - 1; i++) { if (!o || typeof o !== 'object' || !Object.prototype.hasOwnProperty.call(o, seg[i])) return { err: `Pfad ${seg.slice(0, i + 1).join('.')} existiert nicht.` }; o = o[seg[i]]; }
  const k = seg[seg.length - 1]; if (!o || typeof o !== 'object') return { err: 'Ziel ist kein Objekt.' };
  if (!Object.prototype.hasOwnProperty.call(o, k)) return { err: 'Feld existiert nicht (neue Positionen über „Position setzen“).' };
  const old = o[k], t = typeof old;
  if (old !== null && t === 'object') return { err: 'Ganze Objekte lassen sich nicht ersetzen – einzelne Felder bearbeiten.' };
  let v = value;
  if (t === 'number' || old === null) { v = Number(value); if (!isFinite(v)) return { err: 'Bitte eine endliche Zahl eingeben.' }; if (Math.abs(v) > 1e15) return { err: 'Betrag zu groß.' }; }
  else if (t === 'boolean') v = value === true || value === 'true' || value === 1 || value === '1';
  else if (t === 'string') { v = String(value); if (v.length > 200) return { err: 'Text zu lang (höchstens 200 Zeichen).' }; }
  else return { err: 'Dieser Feldtyp ist nicht editierbar.' };
  o[k] = v; normalizeAccount(A); return { old, v };
}

/* ---------- Position setzen ---------- */
export function adminPos(A, id, qty) {
  const x = I(id); if (!x || x.cls === 'index') return 'Unbekanntes Wertpapier.'; qty = Number(qty); if (!isFinite(qty) || qty < 0 || qty > 1e12) return 'Ungültige Stückzahl.';
  const before = A.pos[x.id] ? posValue(x.id, A.pos[x.id]) : 0;
  if (qty === 0) delete A.pos[x.id];
  else { const p = A.pos[x.id] || (A.pos[x.id] = { qty: 0, cost: 0, t0: M.t }), avg = p.qty > 0 ? p.cost / p.qty : x.price; p.qty = qty; p.cost = qty * avg; }
  // Wertänderung wie eine Einzahlung/Entnahme behandeln, sonst springen Rendite (unitNav) und Wochenliga
  const d = (qty ? posValue(x.id, A.pos[x.id]) : 0) - before;
  if (A.tw && isFinite(d) && Math.abs(d) > 0.005) { extFlow(A, d); if (A.week) A.week.flow += d; }
  return null;
}

/* ---------- Startup ---------- */
export const VFIELDS = { cash: [-1e12, 1e13], pmf: [0, 1], quality: [0.3, 1.15], customers: [0, 1e10], focus: [0, 6], moral: [0.1, 1], auth: [0, 100], debt: [0, 1], hype: [0, 1] };
export function adminVenture(A, op, b = {}) {
  const v = A.venture; if (!v) return 'Der Spieler hat kein Startup.';
  if (op === 'set') {
    const r = VFIELDS[b.f]; if (!r) return 'Unbekanntes Feld.'; const val = Number(b.val); if (!isFinite(val)) return 'Ungültiger Wert.';
    v[b.f] = clamp(val, r[0], r[1]); return null;
  }
  if (op === 'stage') {
    const s = Math.round(Number(b.stage)); if (!(s >= 0 && s < VENTURE_STAGES.length)) return 'Ungültige Phase.';
    v.stage = s; v.arr = Math.max(v.arr || 0, VENTURE_STAGES[s].min); return null; // ARR mitziehen, sonst setzt das Board die Phase zurück
  }
  if (op === 'crisis') {
    if (v.status !== 'private_startup' && v.status !== 'public_listed') return 'Das Startup ist nicht aktiv.';
    return adminCrisis(A, String(b.k || ''));
  }
  if (op === 'kill') {
    if (v.status !== 'private_startup') return 'Nur nicht börsennotierte Startups lassen sich schließen.';
    v.status = 'failed'; v.failedT = M.t; book(A, 'venture', 0, `${v.name} vom Betreiber geschlossen`);
    addNews(`${v.name} stellt den Betrieb ein`, -1, [], { cat: 'company' }); return null;
  }
  return 'Unbekannte Startup-Aktion.';
}

/* ---------- Bank ---------- */
const BKPOS = ['ig', 'hy', 'gov', 'dep', 'repo', 'cet1'];
export function adminBank(A, op, b = {}) {
  const k = A.bk; if (!k) return 'Der Spieler hat keine Bank.';
  if (op === 'stress') return { res: stress(k) };
  if (k.dead) return 'Die Bank ist bereits abgewickelt.';
  if (op === 'set') {
    const f = String(b.f || ''), val = Number(b.val); if (!isFinite(val)) return 'Ungültiger Wert.';
    if (f === 'rep' || f === 'rr') k[f] = clamp(val, 0, 100);
    else if (f === 'cpl') k.cpl = clamp(val, 0, 100);
    else if (SLIDERS[f]) { const S = SLIDERS[f]; k.set[f] = clamp(val, S.min, S.max); }
    else if (BKPOS.includes(f)) { // Gegenbuchung über die Zentralbank-Reserve hält Aktiva = Passiva
      const nv = Math.max(0, val), d = nv - (k[f] || 0), asset = f === 'ig' || f === 'hy' || f === 'gov'; k[f] = nv; k.cbRes += asset ? -d : d;
      if (k.cbRes < 0) { k.repo += -k.cbRes; k.cbRes = 0; }
    } else return 'Unbekanntes Feld.';
    const i = issuer('b' + A.uid); if (i) i.cet1 = cet1Ratio(k) * 0.9; return null;
  }
  if (op === 'run') {
    const out = k.dep * 0.25; k.dep -= out; k.cbRes -= out; k.run = 3;
    if (k.cbRes < 0) { const sell = Math.min(k.gov, -k.cbRes / 0.97); k.gov -= sell; k.cet1 -= sell * 0.03; k.cbRes += sell * 0.97; if (k.cbRes < 0) { k.repo += -k.cbRes; k.cbRes = 0; } }
    addNews(`Bank Run: Kunden stürmen ${k.nm}`, -1, [], { cat: 'macro', sub: `${fmtE(out, 0)} Einlagen abgezogen.` }); if (ENV.bankRunHit) ENV.bankRunHit(A, k, out); return null;
  }
  if (op === 'fail') { // Bankpleite sofort auslösen (Test der Einlagensicherung): Kernkapital weg, Abwicklung mit Kundenentschädigung
    k.cet1 = Math.min(k.cet1, 0) - 1; k.dead = M.t; if (M.dx && M.dx.iss['b' + A.uid]) M.dx.iss['b' + A.uid].off = 1; if (ENV.bankFail) ENV.bankFail(A, k);
    addNews(`${k.nm} wird abgewickelt`, -1, [], { cat: 'macro', sub: 'Die Bankenaufsicht übernimmt (Betreiber-Eingriff).' }); return null;
  }
  if (op === 'close') {
    if (ENV.bankFail) ENV.bankFail(A, k, true); const rest = Math.max(0, k.cet1); A.cash += rest; book(A, 'bank', rest, `${k.nm} abgewickelt – Restkapital`);
    k.dead = M.t; dropPlayer(A.uid); addNews(`${k.nm} wird abgewickelt`, -1, [], { cat: 'macro' }); return { rest };
  }
  return 'Unbekannte Bank-Aktion.';
}
export const bankCheck = k => Math.abs(assets(k) - liabs(k));

/* ---------- Markt ---------- */
export function adminMarket(op, b = {}) {
  if (op === 'shock') {
    const x = I(String(b.id || '')); if (!x || x.cls === 'index' || x.cls === 'etf' || x.cls === 'fund') return 'Bitte eine Aktie, einen Rohstoff, eine Anleihe oder eine Währung wählen.';
    const p = clamp(Number(b.pct), -0.5, 0.5); if (!isFinite(p) || !p) return 'Bitte eine Veränderung zwischen −50 und +50 % angeben.';
    const j = Math.log(1 + p); x.f *= Math.exp(j); x.price = x.f * Math.exp(x.tr || 0); setWhy(x, `${pct(j, 1)} – Sondermeldung`, j); recomputeDerived();
    if (b.news) addNews(String(b.news).slice(0, 160), p > 0 ? 1 : -1, [x.id], { cat: 'company', eff: j }); return null;
  }
  if (op === 'crash' || op === 'rally') {
    const p = clamp(Math.abs(Number(b.pct)) || 0.1, 0.01, 0.4), j = op === 'crash' ? Math.log(1 - p) : Math.log(1 + p);
    shockStocks(j, op === 'crash' ? 'im Börsencrash' : 'in der Rally'); recomputeDerived();
    addNews(op === 'crash' ? `Börsencrash: Aktien brechen auf breiter Front ein` : `Kursfeuerwerk: Aktien steigen auf breiter Front`, op === 'crash' ? -1 : 1, ['WELTIX'], { cat: 'macro', eff: j }); return null;
  }
  if (op === 'news') {
    const txt = String(b.txt || '').trim().slice(0, 160); if (txt.length < 5) return 'Bitte eine Schlagzeile (mind. 5 Zeichen) eingeben.';
    const ids = (Array.isArray(b.ids) ? b.ids : []).map(String).filter(id => I(id)).slice(0, 4), tone = clamp(Math.round(Number(b.tone) || 0), -1, 1);
    addNews(txt, tone, ids, { cat: ids.length ? 'company' : 'macro', sub: String(b.sub || '').slice(0, 400) }); return null;
  }
  // Nachträglich bearbeiten: News (Schlagzeile, Text, Ton) und Pulse-Beiträge (Text, entfernen). M.nver markiert geänderte News zum Speichern
  if (op === 'nedit' || op === 'ndel') {
    const i = M.news.findIndex(x => x.n === Number(b.n)); if (i < 0) return 'Diese Meldung gibt es nicht mehr.';
    if (op === 'ndel') { M.news.splice(i, 1); M.nver = (M.nver || 0) + 1; return null; }
    const x = M.news[i], txt = String(b.txt || '').trim().slice(0, 160); if (txt.length < 5) return 'Bitte eine Schlagzeile (mind. 5 Zeichen) eingeben.';
    x.txt = txt; if (b.sub !== undefined) x.sub = String(b.sub || '').trim().slice(0, 400); if (b.tone !== undefined) x.tone = clamp(Math.round(Number(b.tone) || 0), -1, 1); x.ed = 1;
    M.nver = (M.nver || 0) + 1; return null;
  }
  if (op === 'pedit' || op === 'pdel') return pulseMod(op, b);
  if (op === 'rate') return cbSet(Number(b.lz));
  if (op === 'regime') { if (!REGIMES[b.k]) return 'Unbekannte Marktphase.'; startRegime(b.k); return null; }
  if (op === 'halt') { M.halt = !!b.on || undefined; addNews(b.on ? 'Handelsstopp: Die Börse setzt den Handel vorübergehend aus' : 'Der Handel wird wieder aufgenommen', 0, [], { cat: 'macro' }); return null; }
  return 'Unbekannte Markt-Aktion.';
}
export const REGIME_LIST = () => Object.entries(REGIMES).map(([k, r]) => ({ k, name: r.name }));
export const CRISIS_LIST = () => Object.entries(CRISES).map(([k, c]) => ({ k, name: c.name }));
