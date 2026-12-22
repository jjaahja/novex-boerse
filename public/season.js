// NOVEX – Wettbewerb: Wochen-Challenges (L3), 1-gegen-1-Duelle (L1) und Saisonpunkte (L2).
// Alles hängt an bestehenden Takten: Challenges und Duell-Abrechnung am mark-Hook (alle 15 Spielminuten je Konto, nur Feldzugriffe),
// Saisonwertung im Wochenwechsel (worker settleLeague). Geld fließt nur über die Reserve (Prämien) bzw. als Treuhand zwischen zwei Spielern.
import { M, ENV, hook, I, book, extFlow, availCash, totals, unitNav, posValue, weekStart, dayStart, clamp, r2, fmt, fmtE, DAY, MIN, SECTORS, REGIMES } from './engine.js';

/* ---------- Saisonpunkte ---------- */
export const SEASON = { weeks: 8, epoch: Date.UTC(2026, 0, 5), league: [10, 8, 6, 5, 4, 3, 2, 1], analyst: 3, chal: 1, duel: 2, hof: 3, share: [1, 0.5, 0.25] };
export const seasonOf = t => Math.floor((weekStart(t) - SEASON.epoch) / (SEASON.weeks * 7 * DAY));
export const seasonWeek = t => Math.floor((weekStart(t) - SEASON.epoch) / (7 * DAY)) - seasonOf(t) * SEASON.weeks + 1;
export const seasonStart = n => SEASON.epoch + n * SEASON.weeks * 7 * DAY;
// Punkte gutschreiben (je Konto: { n: Saison, p: Punkte, w: Duellsiege, c: Challenges })
export function addSP(A, pts, t = M.t, k) {
  const n = seasonOf(t); if (!A.sp || A.sp.n !== n) A.sp = { n, p: 0, w: 0, c: 0 };
  A.sp.p += pts; if (k) A.sp[k] = (A.sp[k] || 0) + 1; ENV.dirty(A);
}
export const spOf = (A, n = seasonOf(M.t)) => A.sp && A.sp.n === n ? A.sp : { n, p: 0, w: 0, c: 0 };

/* ---------- Wochen-Challenges ---------- */
// Drei Aufgaben je Woche, abgeleitet aus Marktphase (M.reg/M.rp) und Politik (offene Abstimmungen). Prämie in Prozent des Startkapitals.
export const CHAL = { pz: [0.01, 0.015, 0.02] };
const hash = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
export function challenges() {
  if (M.ch && M.ch.k === M.week) return M.ch;
  const tilt = (M.rp && M.rp.tilt) || {}, secs = Object.keys(SECTORS).filter(k => tilt[k] !== undefined).sort((a, b) => tilt[b] - tilt[a]);
  const reg = M.reg ? M.reg.k : 'side', h = hash(M.week), list = [];
  list.push({ id: 'beat', t: 'beat', v: 0.01, txt: 'Schlage den WELTIX diese Woche um mindestens 1 Prozentpunkt (im Schnitt mindestens 50 % deines Geldes investiert)', pz: CHAL.pz[1] });
  const sec = secs.length ? secs[h % Math.min(2, secs.length)] : Object.keys(SECTORS)[h % Object.keys(SECTORS).length];
  list.push({ id: 'sec', t: 'sec', s: sec, v: 0.15, txt: `Halte mindestens 15 % deines Vermögens in ${SECTORS[sec]}${tilt[sec] > 0 ? ` – profitiert in der Phase „${(REGIMES[reg] || {}).name || reg}“` : ''}`, pz: CHAL.pz[0] });
  const pol = (M.events || []).find(e => e.kind === 'policy' && !e.done && e.ids && e.ids.length && e.t > M.t);
  if (pol) list.push({ id: 'pol', t: 'pol', ids: pol.ids.slice(0, 8), txt: `Positioniere dich vor der Entscheidung „${pol.title || 'Politik'}“: halte eine der betroffenen Aktien`, pz: CHAL.pz[1] });
  else if (reg === 'rec' || reg === 'hike' || reg === 'infl') list.push({ id: 'def', t: 'def', v: 0.2, txt: 'Sichere dich ab: mindestens 20 % deines Vermögens in Anleihen oder Festgeld', pz: CHAL.pz[1] });
  else list.push({ id: 'div', t: 'div', v: 6, txt: 'Streue breit: mindestens 6 verschiedene Aktien, keine über 25 % deiner Aktien', pz: CHAL.pz[2] });
  M.ch = { k: M.week, list }; return M.ch;
}
// Fortschritt 0…1 (1 = geschafft) – nur Feldzugriffe, eine Schleife über die Positionen
export function chalProgress(A, c, T) {
  const tot = T || totals(A).total; if (!(tot > 0)) return 0;
  if (c.t === 'beat') { const s = A.chs; if (!s || !(s.u0 > 0) || !(s.i0 > 0)) return 0; const r = unitNav(A, tot) / s.u0 - 1, ix = M.inst.WELTIX ? M.inst.WELTIX.price / s.i0 - 1 : 0; return beatIn(s) < 0.5 ? clamp((r - ix) / c.v, 0, 0.99) : clamp((r - ix) / c.v, 0, 1); }
  if (c.t === 'sec') { let v = 0; for (const id in A.pos) { const x = I(id); if (x && x.cls === 'stock' && x.sector === c.s) v += posValue(id, A.pos[id]); } return clamp(v / tot / c.v, 0, 1); }
  if (c.t === 'pol') return c.ids.some(id => A.pos[id] && A.pos[id].qty > 0) ? 1 : 0;
  if (c.t === 'def') { let v = 0; for (const id in A.pos) { const x = I(id); if (x && x.cls === 'bond') v += posValue(id, A.pos[id]); } for (const d of A.deps || []) v += d.amt; return clamp(v / tot / c.v, 0, 1); }
  if (c.t === 'div') { const st = []; let all = 0; for (const id in A.pos) { const x = I(id); if (x && x.cls === 'stock') { const v = posValue(id, A.pos[id]); st.push(v); all += v; } }
    if (!all) return 0; const ok = st.filter(v => v > all * 0.02).length; return Math.max(...st) / all > 0.25 ? Math.min(0.99, ok / c.v) : clamp(ok / c.v, 0, 1); }
  return 0;
}
// Anteil des frei anlegbaren Geldes, der seit Wochenbeginn im Schnitt investiert war
const beatIn = s => s.n > 0 ? s.iv / s.n : 0;
function chalMark(A, T) {
  const C = challenges(); let s = A.chs;
  if (!s || s.k !== C.k) { s = A.chs = { k: C.k, u0: +unitNav(A, T).toFixed(4), i0: M.inst.WELTIX ? M.inst.WELTIX.price : 0, d: [] }; ENV.dirty(A); }
  { const t = totals(A), all = t.invested + t.pend + Math.max(0, t.cash) + t.dep + t.fxv; s.n = (s.n || 0) + 1; s.iv = +((s.iv || 0) + (all > 0 ? (t.invested + t.pend) / all : 0)).toFixed(4); }
  for (const c of C.list) {
    if (s.d.includes(c.id) || chalProgress(A, c, T) < 1) continue;
    s.d.push(c.id); const amt = r2((A.start || 1000000) * c.pz);
    ENV.reward ? ENV.reward(A, amt, `Wochen-Challenge: ${c.txt}`) : null; addSP(A, SEASON.chal, M.t, 'c');
    ENV.note(A, `Challenge geschafft: ${c.txt} (+${fmtE(amt, 0)}, +${SEASON.chal} Saisonpunkt)`, 'tier', 'info'); ENV.dirty(A);
  }
}

/* ---------- Duelle (7 Tage, 1 gegen 1, Einsatz in Treuhand) ---------- */
// Gewertet wird die zeitgewichtete Rendite (unitNav) beider Spieler über die Laufzeit. Einsätze und Gewinne sind neutrale Flüsse:
// Sie zählen weder in der Wochenliga noch in der Gesamtrendite. Gegen Geldverschiebung: Einsatz höchstens 5 % des kleineren Vermögens,
// ein Duell je Paar in 14 Tagen, höchstens 2 offene Duelle je Spieler, 2 % Gebühr an die Reserve.
export const DUEL = { days: 7, wait: 2, min: 10000, cap: 0.05, fee: 0.02, open: 2, pair: 14 };
const DU = () => M.du || (M.du = { seq: 1, list: [], log: [] });
const acct = uid => { for (const A of ENV.accounts()) if (A.uid === uid) return A; return null; };
const byName = nm => { const k = String(nm || '').trim().toLowerCase(); for (const A of ENV.accounts()) if (A.kind !== 'hold' && A.name.toLowerCase() === k) return A; return null; };
const neutral = (A, X, cat, txt) => { A.cash += X; book(A, cat, X, txt); if (A.week) A.week.flow += X; extFlow(A, X); };
export const duelsOf = uid => DU().list.filter(d => d.a === uid || d.b === uid);
export const duelCap = (A, B) => r2(DUEL.cap * Math.min(totals(A).total, B ? totals(B).total : Infinity));
export function duelCreate(A, b) {
  const B = byName(b.to), s = r2(Number(b.s)); if (!B || B === A) return 'Mitspieler nicht gefunden.';
  if (!(s >= DUEL.min)) return `Einsatz mindestens ${fmtE(DUEL.min, 0)}.`;
  const cap = duelCap(A, B); if (s > cap) return `Einsatz höchstens ${fmtE(cap, 0)} (5 % des kleineren Vermögens).`;
  if (s > availCash(A, null, true) + 1e-6) return 'Nicht genug freies Guthaben.';
  const D = DU(); if (duelsOf(A.uid).length >= DUEL.open) return `Höchstens ${DUEL.open} offene Duelle gleichzeitig.`;
  if (duelsOf(B.uid).length >= DUEL.open) return `${B.name} hat schon ${DUEL.open} offene Duelle.`;
  if (D.log.some(l => ((l[0] === A.uid && l[1] === B.uid) || (l[0] === B.uid && l[1] === A.uid)) && M.t - l[2] < DUEL.pair * DAY) || D.list.some(d => (d.a === A.uid && d.b === B.uid) || (d.a === B.uid && d.b === A.uid))) return `Gegen ${B.name} kannst du erst 14 Tage nach dem letzten Duell wieder antreten.`;
  neutral(A, -s, 'duel', `Duell-Einsatz gegen ${B.name} (Treuhand)`);
  const d = { id: D.seq++, a: A.uid, an: A.name, b: B.uid, bn: B.name, s, st: 'open', t: M.t }; D.list.push(d); D.log.push([A.uid, B.uid, M.t]); if (D.log.length > 400) D.log.splice(0, D.log.length - 400);
  ENV.note(B, `${A.name} fordert dich zum Duell: ${DUEL.days} Tage, Einsatz ${fmtE(s, 0)}. Annehmen unter Spieler → Duelle.`, 'tier', 'info'); ENV.dirty(A); ENV.dirty(B); return null;
}
export function duelAnswer(A, b) {
  const D = DU(), d = D.list.find(x => x.id === Number(b.id)); if (!d) return 'Duell nicht gefunden.';
  const X = acct(d.a), Y = acct(d.b); if (!X || !Y) return 'Mitspieler nicht gefunden.';
  if (b.ok) {
    if (d.st !== 'open' || d.b !== A.uid) return 'Nur der Herausgeforderte kann annehmen.';
    if (d.s > availCash(A, null, true) + 1e-6) return 'Nicht genug freies Guthaben für den Einsatz.';
    neutral(A, -d.s, 'duel', `Duell-Einsatz gegen ${d.an} (Treuhand)`);
    Object.assign(d, { st: 'run', t0: M.t, t1: M.t + DUEL.days * DAY, ua: +unitNav(X).toFixed(4), ub: +unitNav(Y).toFixed(4) });
    ENV.note(X, `${A.name} nimmt dein Duell an – Abrechnung am ${new Date(d.t1).toISOString().slice(8, 10)}.${new Date(d.t1).toISOString().slice(5, 7)}.`, 'tier', 'info');
  } else {
    if (d.st !== 'open' || (d.a !== A.uid && d.b !== A.uid)) return 'Laufende Duelle lassen sich nicht abbrechen.';
    D.list.splice(D.list.indexOf(d), 1); neutral(X, d.s, 'duel', `Duell-Einsatz zurück (${d.a === A.uid ? 'zurückgezogen' : 'abgelehnt'})`);
    ENV.note(d.a === A.uid ? Y : X, `Duell ${d.a === A.uid ? 'zurückgezogen' : 'abgelehnt'}: ${d.an} gegen ${d.bn}.`, '', 'info');
  }
  ENV.dirty(X); ENV.dirty(Y); return null;
}
/* ---------- Überweisungen zwischen Spielern ----------
   Sofort, nicht rückholbar. Neutrale Flüsse (wie Duelle/Casino): Rendite seit Start, Wochenliga und Duelle bleiben unberührt –
   Vermögen, Stufe und Rangliste zählen das Geld normal. Je Tag höchstens 5 % des eigenen Vermögens (mind. 100.000 €, höchstens 1 Mrd. €) und 3 Überweisungen,
   1 % Gebühr an die Zentralbank, nur aus freiem Guthaben (kein Kredit), erst ab 3 Tagen Kontoalter. Tageszähler A.xf setzt sich beim Lesen zurück. */
export const XFER = { cap: 0.05, min: 100000, abs: 1e9, n: 3, fee: 0.01, age: 3, minAmt: 1000, memo: 60 };
const xfDay = A => { const d = dayStart(M.t); if (!A.xf || A.xf.day !== d) A.xf = { day: d, sum: 0, n: 0 }; return A.xf; };
export function xferCap(A) {
  const f = A.xf && A.xf.day === dayStart(M.t) ? A.xf : { sum: 0, n: 0 }, cap = r2(Math.min(XFER.abs, Math.max(XFER.min, totals(A).total * XFER.cap)));
  const free = Math.max(0, availCash(A, null, true)) / (1 + XFER.fee), ready = M.t - (A.created || 0) >= XFER.age * DAY;
  return { cap, used: f.sum, n: f.n, left: Math.max(0, Math.min(cap - f.sum, free)), free, ready, readyAt: (A.created || 0) + XFER.age * DAY };
}
export const xferMemo = m => String(m || '').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, XFER.memo);
export function xferSend(A, b) {
  const B = byName(b.to), amt = r2(Number(b.amt)), memo = xferMemo(b.memo);
  if (!B) return 'Mitspieler nicht gefunden.'; if (B === A) return 'Du kannst dir nicht selbst Geld überweisen.';
  const c = xferCap(A);
  if (!c.ready) return `Überweisungen sind erst ${XFER.age} Tage nach der Kontoeröffnung möglich.`;
  if (A.mc) return 'Während eines Margin Calls sind keine Überweisungen möglich.';
  if (!(amt >= XFER.minAmt)) return `Mindestens ${fmtE(XFER.minAmt, 0)}.`;
  if (c.n >= XFER.n) return `Höchstens ${XFER.n} Überweisungen pro Tag.`;
  if (amt > c.cap - c.used + 1e-6) return `Tageslimit: noch ${fmtE(Math.max(0, c.cap - c.used))} (5 % deines Vermögens, mind. ${fmtE(XFER.min, 0)}, höchstens ${fmtE(XFER.abs, 0)} pro Tag).`;
  const fee = r2(amt * XFER.fee);
  if (amt + fee > availCash(A, null, true) + 1e-6) return 'Nicht genug freies Guthaben (Überweisungen nur ohne Kredit).';
  const f = xfDay(A); f.sum = r2(f.sum + amt); f.n++;
  const why = memo ? ` – „${memo}“` : '';
  neutral(A, -amt, 'xfer', `Überweisung an ${B.name}${why}`); neutral(A, -fee, 'fee', `Überweisungsgebühr (${fmt(XFER.fee * 100, 0)} %)`);
  neutral(B, amt, 'xfer', `Überweisung von ${A.name}${why}`);
  const h = (X, nm, a) => { X.hist.unshift({ t: M.t, id: '', nm, side: 'Überweisung', q: 1, px: Math.abs(a), amt: a, fee: X === A ? fee : 0, pnl: null }); if (X.hist.length > 300) X.hist.length = 300; };
  h(A, `an ${B.name}`, -amt); h(B, `von ${A.name}`, amt);
  if (ENV.collect) ENV.collect(ENV.payFee ? ENV.payFee(A, fee, 'xfer') : fee); // Hausbank mit Zahlungsverkehrslizenz bekommt ihren Anteil (deposit.js)
  ENV.note(A, `${fmtE(amt)} an ${B.name} überwiesen (Gebühr ${fmtE(fee)}).`, '', 'info');
  ENV.note(B, `${A.name} hat dir ${fmtE(amt)} überwiesen${why}.`, 'up', 'info');
  ENV.dirty(A); ENV.dirty(B); return null;
}
export const duelScore = (d, X, Y) => [unitNav(X) / d.ua - 1, unitNav(Y) / d.ub - 1];
function duelSettle(d) {
  const D = DU(), X = acct(d.a), Y = acct(d.b); D.list.splice(D.list.indexOf(d), 1);
  if (!X || !Y) { if (X) neutral(X, d.s, 'duel', 'Duell-Einsatz zurück'); if (Y && d.st === 'run') neutral(Y, d.s, 'duel', 'Duell-Einsatz zurück'); return; }
  if (d.st === 'open') { neutral(X, d.s, 'duel', `Duell-Einsatz zurück (${d.bn} hat nicht reagiert)`); ENV.dirty(X); return; }
  const [rx, ry] = duelScore(d, X, Y), pot = 2 * d.s, fee = r2(pot * DUEL.fee);
  if (Math.abs(rx - ry) < 1e-5) { neutral(X, d.s - fee / 2, 'duel', `Duell unentschieden gegen ${d.bn}`); neutral(Y, d.s - fee / 2, 'duel', `Duell unentschieden gegen ${d.an}`); }
  else { const W = rx > ry ? X : Y, L = W === X ? Y : X; neutral(W, pot - fee, 'duel', `Duell gewonnen gegen ${L.name}`); addSP(W, SEASON.duel, M.t, 'w'); W.duelW = (W.duelW || 0) + 1;
    ENV.note(W, `Duell gewonnen gegen ${L.name}: ${fmt(Math.max(rx, ry) * 100, 2)} % gegen ${fmt(Math.min(rx, ry) * 100, 2)} % → +${fmtE(pot - fee, 0)}`, 'up', 'info');
    ENV.note(L, `Duell verloren gegen ${W.name}: ${fmt(Math.min(rx, ry) * 100, 2)} % gegen ${fmt(Math.max(rx, ry) * 100, 2)} %. Einsatz ${fmtE(d.s, 0)} geht an ${W.name}.`, 'dn', 'info'); }
  if (ENV.collect) ENV.collect(fee); ENV.dirty(X); ENV.dirty(Y);
}
// Abrechnung fälliger Duelle und verfallener Herausforderungen (am mark-Hook, nur wenn es überhaupt Duelle gibt)
function duelMark(A) {
  const D = M.du; if (!D || !D.list.length) return;
  for (const d of D.list.slice()) if (d.a === A.uid && ((d.st === 'run' && M.t >= d.t1) || (d.st === 'open' && M.t - d.t >= DUEL.wait * DAY))) duelSettle(d);
}

hook('mark', (A, T) => { if (!A.agg) return; chalMark(A, T); duelMark(A); });
