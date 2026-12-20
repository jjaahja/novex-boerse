// NOVEX Börse – Rating-Agenturen: Ratings für Staaten (Anleihen), Unternehmen (Aktien, Firmenanleihen) und eigene Firmen der Spieler (A.pe).
// Einmal je Handelstag zur Eröffnung geprüft (open-Hook, ein paar tausend Rechenschritte, nichts je Tick). Herauf- und Herabstufungen kommen als Nachricht,
// wirken auf Kurs (klein), Anleihe-Rating samt Spread, Beleihungsquote (engine.js ltvOf) und die Bonität der Spieler (credit.js bonity über ENV.rtMalus).
// Öffentlicher Zustand in M.x2.rt (Aktien: Index in RT_SCALE), M.x2.rl (Verlauf), M.x2.ro (Ausblick). Bonds tragen ihr Rating weiter in b.rating.
import { M, ENV, hook, byCls, addNews, setWhy, clamp, pct, fmt, fmtBig, dayStart, DAY } from './engine.js';
import { SECTORS } from './data.js';

export const RT_SCALE = ['AAA', 'AA+', 'AA', 'AA-', 'A+', 'A', 'A-', 'BBB+', 'BBB', 'BBB-', 'BB+', 'BB', 'BB-', 'B+', 'B', 'B-', 'CCC', 'D'];
export const RT_AGENCIES = ['Standard & Poorer', 'Moody Blues Ratings', 'Fitzgerald Ratings'];
export const rtIdx = r => { const i = RT_SCALE.indexOf(r); return i < 0 ? 8 : i; };
export const rtName = i => RT_SCALE[clamp(Math.round(i), 0, RT_SCALE.length - 1)];
export const rtGrade = i => i <= 9 ? 'Investment Grade' : i <= 15 ? 'Spekulativ (High Yield)' : 'Ausfallgefährdet';
export const rtTone = i => i <= 6 ? 'ok' : i <= 9 ? 'n' : 'warn';
const ISSUER_KEY = { 'Bundesrepublik Teutonien': 'S:TEUT', 'Königreich Hispalia': 'S:HISP', 'Republik Lombardia': 'S:LOMB' };
export const SOV_NAMES = { 'S:TEUT': 'Teutonien', 'S:HISP': 'Hispalia', 'S:LOMB': 'Lombardia' };
const SOV_BASE = { 'S:TEUT': 0, 'S:HISP': 5, 'S:LOMB': 8 }; // Staatsverschuldung und Wirtschaftskraft: Grundniveau
const SOV_DEBT_K = { 'S:TEUT': 0.05, 'S:HISP': 0.12, 'S:LOMB': 0.16 }; // Empfindlichkeit gegenüber höheren Staatsschulden
// Beleihungsquote nach Rating (Multiplikator auf die Grundquote, engine.js ltvOf)
export const RT_LTV = [1, 1, 1, 1, 1, 1, 1, 0.95, 0.9, 0.85, 0.75, 0.7, 0.6, 0.5, 0.45, 0.35, 0.2, 0];
const listed = () => byCls('stock').filter(x => !x.delisted);
const agency = id => RT_AGENCIES[[...String(id)].reduce((h, c) => h + c.charCodeAt(0), 0) % RT_AGENCIES.length];

hook('init', () => {
  if (!M.x2) M.x2 = {};
  const X = M.x2; if (!X.rt) X.rt = {}; if (!X.rl) X.rl = []; if (!X.ro) X.ro = {}; if (!(X.cs >= 1)) X.cs = 1;
  if (!M.sec) M.sec = {}; if (!M.sec.rt) M.sec.rt = { last: {}, day: 0, sh: {} }; // letzte Änderung je Subjekt, Tag der Prüfung, Zusatzlast (Krisen)
  // Anleihen: Grundspread merken (die Krisen-Ebene setzt sprBase = sb0 × Faktor)
  for (const b of byCls('bond')) if (b.sb0 === undefined) b.sb0 = b.sprBase;
  for (const b of byCls('bond')) { const k = ISSUER_KEY[b.issuer]; if (k && X.rt[k] === undefined) X.rt[k] = rtIdx(b.rating); }
  for (const x of listed()) if (X.rt[x.id] === undefined) X.rt[x.id] = Math.round(initScore(x));
});

/* ---------- Bewertungsmodell der Aktien (Kapitalstärke, Schwankung, Gewinn, Wachstum, Rückgang vom Hoch) ---------- */
function bondOf(x) { return byCls('bond').find(b => b.linked === x.id && !b.matured); }
function modelScore(x) {
  const cap = Math.max(1e8, x.shares * x.price);
  let s = 9 - 1.6 * Math.log10(cap / 1e10);
  s += clamp(8 * (x.vol - 0.28), -2, 3);
  if (!(x.eps > 0)) s += 3;
  if (x.fin) s -= clamp(5 * (x.fin.g - 0.05), -1.5, 1.5);
  if (x.dy > 0.01) s -= 0.5;
  const cD = x.cD || []; let hi = x.price; for (let i = Math.max(0, cD.length - 120); i < cD.length; i++) if (cD[i][2] > hi) hi = cD[i][2];
  s += clamp(8 * Math.max(0, (1 - x.price / hi) - 0.15), 0, 3);
  const sh = M.sec && M.sec.rt && M.sec.rt.sh[x.sector]; if (sh) s += sh; // Branchenlast durch Krisen
  return clamp(s, 0, 16.4);
}
function initScore(x) { const b = bondOf(x); return clamp(b ? 0.6 * rtIdx(b.rating) + 0.4 * modelScore(x) : modelScore(x), 0, 16); }
const targetOf = x => { const b = bondOf(x); return clamp(b && b.rt0 !== undefined ? 0.6 * b.rt0 + 0.4 * modelScore(x) : modelScore(x), 0, 16.4); };

/* ---------- Anleihe-Spread-Ebene: Rating-Grundspread × Krisen-Aufschlag ---------- */
const crisisK = b => (b.linked ? (rtIdx(b.rating) >= 10 ? 1.6 : 0.8) : (ISSUER_KEY[b.issuer] === 'S:TEUT' ? 0 : 1.7));
export function rtLayer() {
  const cs = M.x2 ? M.x2.cs : 1;
  for (const b of byCls('bond')) { if (b.matured) continue; if (b.sb0 === undefined) b.sb0 = b.sprBase; b.sprBase = b.sb0 * (1 + (cs - 1) * crisisK(b)); }
}
// Herauf-/Herabstufung einer Anleihe: Rating-String und Grundspread (je Stufe rund 22 % mehr/weniger)
function setBondRating(b, idx, from) {
  if (b.rt0 === undefined) b.rt0 = rtIdx(b.rating);
  const d = idx - from; b.rating = rtName(idx); b.sb0 = Math.max(b.sb0 || 0.0005, 0.0005) * Math.pow(1.22, d);
}

/* ---------- Meldung ---------- */
function announce(id, name, from, to, kind, ids, why) {
  const X = M.x2, down = to > from, n = Math.abs(to - from);
  X.rl.unshift({ t: M.t, id, n: name, a: from, b: to, k: kind }); if (X.rl.length > 20) X.rl.length = 20;
  const ag = agency(id + dayStart(M.t)), cross = from <= 9 && to > 9 ? 'Verlust des Investment-Grade-Status' : from > 9 && to <= 9 ? 'Rückkehr in den Investment-Grade-Bereich' : '';
  const txt = `${ag} ${down ? 'stuft' : 'hebt'} ${name} ${down ? 'herab' : 'hoch'}: ${RT_SCALE[from]} → ${RT_SCALE[to]}`;
  addNews(txt, down ? -1 : 1, ids, { cat: 'macro', eff: null, sub: `${n > 1 ? `Gleich ${n} Stufen. ` : ''}${why || (down ? 'Verschuldung, Schwankung oder Geschäftsentwicklung haben sich verschlechtert.' : 'Solidere Zahlen und ein stabiles Geschäft werden belohnt.')} ${cross ? cross + '. ' : ''}Das Rating beeinflusst Anleihespreads und die Beleihungsquote bei Kreditaufnahme.` });
}

/* ---------- Tägliche Prüfung ---------- */
hook('open', () => {
  const X = M.x2, S = M.sec.rt, today = dayStart(M.t); if (!X || S.day === today) return; S.day = today;
  // Aktien
  for (const x of listed()) {
    const cur = X.rt[x.id] === undefined ? Math.round(initScore(x)) : X.rt[x.id], tg = targetOf(x), diff = tg - cur, last = S.last[x.id] || 0;
    if (Math.abs(diff) > 0.45) X.ro[x.id] = diff > 0 ? -1 : 1; else if (X.ro[x.id]) delete X.ro[x.id]; // Ausblick vor der Entscheidung
    if (Math.abs(diff) < 0.9 || today - last < 5 * DAY) continue;
    const step = clamp(Math.round(diff * 0.7), -2, 2) || Math.sign(diff), to = clamp(cur + step, 0, 17);
    X.rt[x.id] = to; S.last[x.id] = today; delete X.ro[x.id];
    const b = bondOf(x); if (b) setBondRating(b, to, cur);
    const j = (to > cur ? -1 : 1) * 0.008 * Math.abs(step) * Math.sqrt(x.vol / 0.3); // Herabstufung: kleiner Kursabschlag, Heraufstufung: kleiner Aufschlag (großteils eingepreist)
    x.f *= Math.exp(j); x.price = x.f * Math.exp(x.tr); setWhy(x, `${pct(j, 1)} – Rating ${RT_SCALE[cur]} → ${RT_SCALE[to]}`, j);
    if (!S.quiet) announce(x.id, x.name, cur, to, 'c', [x.id].concat(b ? [b.id] : []));
  }
  // Staaten
  const debt = M.mac ? M.mac.debt : 64;
  for (const k in SOV_BASE) {
    const cur = X.rt[k], tg = clamp(SOV_BASE[k] + SOV_DEBT_K[k] * (debt - 64) + (S.sh[k] || 0), 0, 16.4), last = S.last[k] || 0;
    if (cur === undefined || Math.abs(tg - cur) < 0.9 || today - last < 20 * DAY) continue;
    const to = clamp(cur + Math.sign(tg - cur), 0, 17); X.rt[k] = to; S.last[k] = today;
    for (const b of byCls('bond')) if (ISSUER_KEY[b.issuer] === k && !b.matured) setBondRating(b, to, cur);
    announce(k, 'Staat ' + SOV_NAMES[k], cur, to, 's', byCls('bond').filter(b => ISSUER_KEY[b.issuer] === k && !b.matured).slice(0, 2).map(b => b.id));
  }
  // Spieler-Firmen (A.pe der Spieler und Holdings)
  for (const A of ENV.accounts()) for (const co of A.pe || []) {
    const ebit = co.rev * co.m, lev = co.debt > 0 ? co.debt / Math.max(1, ebit) : 0, cov = co.debt > 0 ? ebit / Math.max(1, co.debt * (co.rate || 0.05)) : 99;
    let idx = lev <= 0.5 ? 2 : lev < 1 ? 4 : lev < 2 ? 6 : lev < 3 ? 8 : lev < 4.5 ? 11 : lev < 6 ? 14 : 16;
    if (ebit <= 0) idx = Math.max(idx, 15); if (cov < 2) idx = Math.min(17, idx + 1);
    if (co.rt === undefined) { co.rt = idx; continue; }
    if (idx !== co.rt && today - (co.rtT || 0) >= 7 * DAY) {
      const from = co.rt, to = clamp(from + Math.sign(idx - from) * Math.min(2, Math.abs(idx - from)), 0, 17); co.rt = to; co.rtT = today;
      ENV.note(A, `${agency(co.id)} ${to > from ? 'stuft' : 'hebt'} ${co.name} ${to > from ? 'herab' : 'hoch'}: ${RT_SCALE[from]} → ${RT_SCALE[to]}${to > from && to >= 10 ? ' – Kreditgeber verlangen mehr Zinsen' : ''}`, to > from ? 'dn' : 'up', 'risk'); ENV.dirty(A);
    }
  }
  rtLayer();
});

// Krisen-Eingriffe (crisis.js): Staat oder Branche abwerten
export function rtShock(key, notches, why) {
  const X = M.x2, S = M.sec.rt; if (!X || X.rt[key] === undefined || !notches) return;
  const cur = X.rt[key], to = clamp(cur + notches, 0, 17); if (to === cur) return; X.rt[key] = to; S.last[key] = dayStart(M.t);
  for (const b of byCls('bond')) if (ISSUER_KEY[b.issuer] === key && !b.matured) setBondRating(b, to, cur);
  announce(key, 'Staat ' + (SOV_NAMES[key] || key), cur, to, 's', byCls('bond').filter(b => ISSUER_KEY[b.issuer] === key).slice(0, 2).map(b => b.id), why);
  rtLayer();
}
// Branchenlast: verschiebt das Modell-Rating einer Branche (positiv = schlechter), klingt täglich ab
export function rtSector(sec, add) { const S = M.sec.rt.sh; S[sec] = clamp((S[sec] || 0) + add, 0, 4); }
hook('open', () => { const S = M.sec && M.sec.rt && M.sec.rt.sh; if (S) for (const k in S) { S[k] *= 0.93; if (S[k] < 0.05) delete S[k]; } });

// Bonität der Spieler (credit.js bonity): schlechte Firmen-Ratings kosten Stufen
ENV.rtMalus = A => { let w = 0; for (const co of A.pe || []) if (co.rt !== undefined && co.rt > w) w = co.rt; return w >= 13 ? 2 : w >= 10 ? 1 : 0; };
export const rtOf = id => (M.x2 && M.x2.rt && M.x2.rt[id] !== undefined) ? M.x2.rt[id] : null;
// Admin: Rating setzen (Aktie, Staat 'S:HISP' oder eigene Firma über Konto nicht erreichbar)
export function rtAdminSet(id, name) {
  const to = RT_SCALE.indexOf(name); if (to < 0) return 'Unbekanntes Rating.'; const X = M.x2;
  if (X.rt[id] === undefined) return 'Unbekannter Schuldner.'; const cur = X.rt[id];
  if (to === cur) return null; X.rt[id] = to; M.sec.rt.last[id] = dayStart(M.t);
  const b = M.inst[id] ? bondOf(M.inst[id]) : null; if (b) setBondRating(b, to, cur); for (const bb of byCls('bond')) if (ISSUER_KEY[bb.issuer] === id) setBondRating(bb, to, cur);
  announce(id, SOV_NAMES[id] ? 'Staat ' + SOV_NAMES[id] : (M.inst[id] ? M.inst[id].name : id), cur, to, M.inst[id] ? 'c' : 's', M.inst[id] ? [id] : [], 'Außerplanmäßige Überprüfung.'); rtLayer(); return null;
}
