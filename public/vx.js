// NOVEX – Startup-Börse: Spieler kaufen Anteile an den Startups ihrer Mitspieler, wenn der Gründer (oder ein Mitinhaber) sie anbietet.
// Angebote liegen gemeinsam in M.vx (gehen an alle), Beteiligungen im Cap Table des Startups (v.capt.pl) und als Abbild beim Käufer (A.vh).
// Der Server hält beides zusammen: bei Kauf, Verwässerung (Runden, Bridge), Börsengang, Exit, Insolvenz und zur Eröffnung.
import { M, ENV, hook, book, availCash, fmt, fmtE, r2, clamp, totals, extFlow, DAY } from './engine.js';
import { addTradingDays } from './events.js';
import { valuation, vstage, runway, vm } from './venture.js';

export const VX = { min: 0.005, max: 0.2, lo: 0.5, hi: 1.5, keep: 0.25, cap: 0.49, open: 3, days: 7 };
// Fairness zwischen zwei festen Handelspartnern: ab dem 2. Deal in 14 Tagen nur noch 85–115 % der fairen Bewertung, mindestens 24 h Abstand.
// Admin-Hinweis ab 3 Deals im Fenster oder > 10 % Abweichung. Daten liegen in M.vxp (wird nicht an die Browser gesendet).
export const VXF = { win: 14 * DAY, n: 1, lo: 0.85, hi: 1.15, cool: DAY, flagN: 3, flagDev: 0.1, keep: 30 };
const XP = () => M.vxp || (M.vxp = { pr: {}, fl: [] });
const pkey = (a, b) => String(a) < String(b) ? a + ':' + b : b + ':' + a;
export function vxPair(a, b) { // [Deals im Fenster, letzter Deal] – veraltete Einträge werden dabei entfernt
  const P = XP().pr, k = pkey(a, b), e = P[k]; if (e && M.t - e[1] > VXF.win) { delete P[k]; return [0, 0]; } return e || [0, 0]; }
// Prüft das Paar-Band und den Cooldown (null = erlaubt)
export function vxPairCheck(a, b, val, V) {
  const [n, t] = vxPair(a, b); if (n < VXF.n) return null;
  if (M.t - t < VXF.cool) { const h = Math.ceil((VXF.cool - (M.t - t)) / 3600000); return `Ihr habt gerade erst gehandelt – nächster Deal zwischen euch in ${h} Std. möglich.`; }
  if (val < V * VXF.lo * 0.99 || val > V * VXF.hi * 1.01) return `Wiederholter Deal zwischen denselben Spielern: Bewertung nur ${fmtE(V * VXF.lo, 0)} bis ${fmtE(V * VXF.hi, 0)} (85–115 % von ${fmtE(V, 0)}).`;
  return null;
}
export const VX_KIND = { new: 'Neue Anteile', own: 'Gründeranteile', res: 'Weiterverkauf' };

const X = () => M.vx || (M.vx = { v: 0, seq: 1, list: [] });
const bump = () => { X().v++; };
const acct = uid => { const k = String(uid); for (const A of ENV.accounts()) if (String(A.uid) === k) return A; return null; };
const priv = v => v && v.status === 'private_startup' ? v : null;
const bkH = h => !!(ENV.plIsBk && ENV.plIsBk(h.uid) && ENV.plVx);
const plOf = v => (v.capt.pl = v.capt.pl || []);
export const plSum = v => (v && v.capt && v.capt.pl || []).reduce((s, h) => s + h.pct, 0);
// Preis: neue Anteile zur Bewertung vor dem Geld (wie eine Finanzierungsrunde), bestehende Anteile zum Anteil an der Bewertung
export const vxPrice = (kind, pct, val) => r2(kind === 'new' ? val * pct / (1 - pct) : val * pct);
export const vxBand = v => { const V = valuation(v); return { V, lo: V * VX.lo, hi: V * VX.hi }; };
const kpiOf = v => { const l = v.q[v.q.length - 1], p = v.q[v.q.length - 2], rw = runway(v);
  return { arr: Math.round(v.arr), g: l && p && p.arr > 0 ? +(l.arr / p.arr - 1).toFixed(3) : null, pmf: +v.pmf.toFixed(2), st: vstage(v).name, rw: isFinite(rw) ? +rw.toFixed(1) : 99, V: Math.round(valuation(v)), cash: Math.round(v.cash), qn: v.q.length }; };
// reserviert: in offenen Angeboten gebundene Anteile (nicht doppelt anbietbar)
const held = (o, s, kind) => X().list.filter(x => x.o === o && x.s === s && x.kind === kind).reduce((a, x) => a + x.pct, 0);
const offeredNew = o => X().list.filter(x => x.o === o && x.kind !== 'res').reduce((a, x) => a + x.pct, 0);

export function vxOffer(A, b) {
  const L = X().list, kind = VX_KIND[b.kind] ? b.kind : null; if (!kind) return 'Unbekannte Angebotsart.';
  const pct = Number(b.pct), val = Number(b.val);
  if (!(pct >= VX.min - 1e-9 && pct <= VX.max + 1e-9)) return `Anteil: ${fmt(VX.min * 100, 1)} bis ${fmt(VX.max * 100, 0)} %.`;
  let F, v;
  if (kind === 'res') { F = acct(String(b.o || '')); v = F && priv(F.venture); if (!v) return 'Dieses Startup ist nicht mehr privat.'; }
  else { F = A; v = priv(A.venture); if (!v) return 'Anteile anbieten kannst du nur für dein eigenes, nicht börsennotiertes Startup.'; }
  if (L.filter(x => x.o === F.uid).length >= VX.open) return `Höchstens ${VX.open} offene Angebote je Startup.`;
  const B = vxBand(v); if (!(val >= B.lo * 0.99 && val <= B.hi * 1.01)) return `Bewertung: ${fmtE(B.lo, 0)} bis ${fmtE(B.hi, 0)} (50–150 % von ${fmtE(B.V, 0)}).`;
  if (kind === 'own' && v.capt.founder - held(F.uid, A.uid, 'own') - pct < VX.keep - 1e-9) return `Du musst mindestens ${fmt(VX.keep * 100, 0)} % behalten (frei: ${fmt(Math.max(0, v.capt.founder - held(F.uid, A.uid, 'own') - VX.keep) * 100, 1)} %).`;
  if (kind !== 'res' && plSum(v) + offeredNew(F.uid) + pct > VX.cap + 1e-9) return `Mitspieler dürfen zusammen höchstens ${fmt(VX.cap * 100, 0)} % halten (frei: ${fmt(Math.max(0, VX.cap - plSum(v) - offeredNew(F.uid)) * 100, 1)} %).`;
  if (kind === 'res') { const h = plOf(v).find(x => x.uid === A.uid), free = (h ? h.pct : 0) - held(F.uid, A.uid, 'res'); if (pct > free + 1e-9) return `Du hältst nur ${fmt(Math.max(0, free) * 100, 2)} % frei verfügbar.`; }
  const D = X(), o = { id: 'X' + D.seq++, s: A.uid, sn: A.name, o: F.uid, on: F.name, co: v.name, model: v.model, kind, pct: +pct.toFixed(5), val: Math.round(val), t: M.t, exp: addTradingDays(M.t, VX.days) + 22 * 3600000, kpi: kpiOf(v) };
  D.list.push(o); bump();
  ENV.note(A, `Angebot an der Startup-Börse: ${fmt(pct * 100, 1)} % ${v.name} zu ${fmtE(val, 0)} Bewertung (${VX_KIND[kind]}).`, '', 'venture'); return null;
}
export function vxCancel(A, b) {
  const D = X(), i = D.list.findIndex(x => x.id === String(b.id)); if (i < 0) return 'Angebot nicht gefunden.';
  if (D.list[i].s !== A.uid) return 'Nur der Anbieter kann zurückziehen.';
  D.list.splice(i, 1); bump(); return null;
}
// Käufer-Abbild nachziehen (der Browser sieht fremde Konten nicht)
function syncH(F, v) {
  const live = priv(v), V = live ? valuation(v) : 0, liq = live ? vstage(v).liq : 0;
  for (const h of live ? plOf(v) : []) { const nx = { co: v.name, model: v.model, on: F.name, pct: +h.pct.toFixed(6), val: Math.round(V), liq };
    if (bkH(h)) { ENV.plVx(h, F, v, 'sync', nx); continue; } // gepfändete Beteiligung im Bankeigentum (ploan.js)
    const H = acct(h.uid); if (!H) continue; H.vh = H.vh || [];
    let e = H.vh.find(x => x.o === F.uid); if (!e) H.vh.push(e = { o: F.uid, cost: 0, t: M.t });
    if (e.pct !== nx.pct || e.val !== nx.val || e.co !== nx.co || e.liq !== nx.liq) { Object.assign(e, nx); ENV.dirty(H); } }
}
ENV.vxSync = syncH;

export function vxBuy(A, b) {
  const D = X(), o = D.list.find(x => x.id === String(b.id)); if (!o) return 'Angebot nicht mehr verfügbar.';
  if (o.s === A.uid || o.o === A.uid) return 'Eigene Angebote bzw. Anteile am eigenen Startup kannst du nicht kaufen.';
  const F = acct(o.o), v = F && priv(F.venture), S = o.s === o.o ? F : acct(o.s);
  const drop = msg => { D.list.splice(D.list.indexOf(o), 1); bump(); return msg; };
  if (!v || !S) return drop('Das Startup ist nicht mehr privat – Angebot erloschen.');
  const B = vxBand(v); if (o.val < B.lo * 0.99 || o.val > B.hi * 1.01) return drop('Die Bewertung hat sich zu stark verändert – das Angebot ist erloschen.');
  const pe = vxPairCheck(A.uid, S.uid, o.val, B.V); if (pe) return pe;
  let q = Number(b.pct); if (!(q > 0)) q = o.pct; q = Math.min(q, o.pct);
  if (q < VX.min - 1e-9 && o.pct - q > 1e-9) return `Mindestens ${fmt(VX.min * 100, 1)} % (oder der Rest des Angebots).`;
  const P = vxPrice(o.kind, q, o.val); if (P > availCash(A, null, true) + 1e-6) return `Nicht genug Guthaben: nötig ${fmtE(P)}.`;
  const L = plOf(v); let h = L.find(x => x.uid === A.uid);
  // Vorher-Stände aller Betroffenen (Käufer, Verkäufer, Gründer, Mitinhaber): die Bewertungsänderung durch den Deal selbst wird
  // danach als neutraler Fluss gebucht – Auf-/Abschläge verschieben weder Wochenliga noch Gesamtrendite, und es entsteht kein künstlicher Rückgang.
  const pt = new Map(); for (const H of [A, S, F, ...L.map(x => acct(x.uid))]) if (H && !pt.has(H)) pt.set(H, totals(H).total);
  const fair = vxPrice(o.kind, q, B.V);
  if (o.kind === 'new') {
    if (plSum(v) * (1 - q) + q > VX.cap + 1e-9) return drop('Die Grenze für Mitspieler-Anteile ist erreicht.');
    for (const k of ['founder', 'esop']) v.capt[k] *= 1 - q; for (const i of v.capt.inv) i.pct *= 1 - q; for (const i of L) i.pct *= 1 - q;
    v.cash += P;
  } else if (o.kind === 'own') {
    if (v.capt.founder - q < VX.keep - 1e-9) return drop('Der Gründer hält nicht mehr genug Anteile.');
    v.capt.founder -= q; S.cash += P; book(S, 'venture', P, `Anteilsverkauf ${v.name} an ${A.name}`);
  } else {
    const s = L.find(x => x.uid === S.uid), e = (S.vh || []).find(x => x.o === F.uid); if (!s || s.pct < q - 1e-9) return drop('Der Verkäufer hält nicht mehr genug Anteile.');
    const part = e ? e.cost * q / s.pct : 0; s.pct -= q; if (e) e.cost = r2(e.cost - part);
    S.cash += P; S.realized += r2(P - part); book(S, 'venture', P, `Weiterverkauf ${v.name} an ${A.name}`);
    if (s.pct < 1e-6) { L.splice(L.indexOf(s), 1); S.vh = (S.vh || []).filter(x => x.o !== F.uid); }
  }
  if (!h) L.push(h = { uid: A.uid, name: A.name, pct: 0 }); h.pct += q; h.name = A.name;
  A.cash -= P; book(A, 'venture', -P, `Beteiligung ${v.name}: ${fmt(q * 100, 2)} %`);
  A.vh = A.vh || []; let e = A.vh.find(x => x.o === F.uid); if (!e) A.vh.push(e = { o: F.uid, cost: 0, t: M.t }); e.cost = r2(e.cost + P);
  o.pct = +(o.pct - q).toFixed(6); if (o.pct < 1e-4) D.list.splice(D.list.indexOf(o), 1); bump();
  syncH(F, v);
  for (const [H, T0] of pt) { const d = r2(totals(H).total - T0); if (d) { if (H.week) H.week.flow += d; extFlow(H, d); } }
  const XX = XP(), k = pkey(A.uid, S.uid), pr = vxPair(A.uid, S.uid), nn = pr[0] + 1; XX.pr[k] = [nn, M.t];
  const dev = B.V > 0 ? o.val / B.V - 1 : 0;
  if (nn >= VXF.flagN || Math.abs(dev) > VXF.flagDev) { XX.fl.unshift({ t: M.t, b: A.name, s: S.name, co: v.name, P: Math.round(P), fair: Math.round(fair), dev: +dev.toFixed(3), n: nn }); if (XX.fl.length > VXF.keep) XX.fl.length = VXF.keep; }
  const msg = o.kind === 'new' ? `${A.name} steigt mit ${fmt(q * 100, 2)} % bei ${v.name} ein – ${fmtE(P, 0)} fließen in die Firmenkasse.` : `${A.name} kauft ${fmt(q * 100, 2)} % ${v.name} von dir für ${fmtE(P, 0)}.`;
  ENV.note(S, msg, 'up', 'venture'); if (S !== F) ENV.note(F, `${A.name} übernimmt ${fmt(q * 100, 2)} % ${v.name} von ${S.name}.`, '', 'venture');
  ENV.note(A, `Beteiligung gekauft: ${fmt(q * 100, 2)} % an ${v.name} für ${fmtE(P, 0)}.`, 'up', 'venture');
  ENV.dirty(A); ENV.dirty(F); ENV.dirty(S); return null;
}

/* ---------- Lebenszyklus ---------- */
const clearOffers = uid => { const D = X(), n = D.list.length; D.list = D.list.filter(x => x.o !== uid); if (D.list.length !== n) bump(); };
// Börsengang: Spieler-Anteile werden zu Aktien (gleicher Lock-up wie der Gründer)
ENV.vxIpo = (F, v, id, N) => {
  for (const h of plOf(v)) { if (bkH(h)) { ENV.plVx(h, F, v, 'ipo', { id, N }); continue; } const H = acct(h.uid); if (!H) continue; const e = (H.vh || []).find(x => x.o === F.uid), qty = h.pct * N, before = e ? e.pct * e.val * e.liq : 0, x = M.inst[id];
    const p = H.pos[id] || (H.pos[id] = { qty: 0, cost: 0, t0: M.t }); p.qty += qty; p.cost = r2((p.cost || 0) + (e ? e.cost : 0)); p.lock = v.lockUntil;
    H.vh = (H.vh || []).filter(x => x.o !== F.uid);
    if (x) book(H, 'reval', r2(qty * x.price - before), `Neubewertung durch Börsengang ${v.name}`);
    ENV.note(H, `${v.name} geht an die Börse: deine ${fmt(h.pct * 100, 2)} % werden zu ${fmt(qty, 0)} Aktien ${id} (Lock-up wie der Gründer).`, 'tier', 'venture'); ENV.dirty(H); }
  v.capt.pl = []; clearOffers(F.uid);
};
// Exit: Auszahlung anteilig zum Kaufpreis
ENV.vxExit = (F, v, price) => {
  for (const h of plOf(v)) { if (bkH(h)) { ENV.plVx(h, F, v, 'exit', { price }); continue; } const H = acct(h.uid); if (!H) continue; const e = (H.vh || []).find(x => x.o === F.uid), amt = r2(price * h.pct);
    H.cash += amt; H.realized += r2(amt - (e ? e.cost : 0)); book(H, 'venture', amt, `Exit ${v.name}: Auszahlung deiner ${fmt(h.pct * 100, 2)} %`);
    H.vh = (H.vh || []).filter(x => x.o !== F.uid); ENV.note(H, `Exit bei ${v.name}: Du erhältst ${fmtE(amt, 0)} für deine ${fmt(h.pct * 100, 2)} %.`, 'tier', 'venture'); ENV.dirty(H); }
  v.capt.pl = []; clearOffers(F.uid);
};
// Ausschüttung aus der Firmenkasse (venture.js vDraw): jede Mitspieler-Beteiligung erhält ihren Anteil an out bar, der Einstand sinkt entsprechend
ENV.vxDist = (F, v, out) => {
  for (const h of plOf(v)) { const amt = r2(out * h.pct); if (!(amt > 0)) continue; if (bkH(h)) { ENV.plVx(h, F, v, 'dist', { amt }); continue; } const H = acct(h.uid); if (!H) continue; const e = (H.vh || []).find(x => x.o === F.uid);
    H.cash += amt; if (e) { const c = e.cost || 0; if (amt > c) H.realized += r2(amt - c); e.cost = r2(Math.max(0, c - amt)); }
    book(H, 'venture', amt, `Ausschüttung ${v.name}: Anteil deiner ${fmt(h.pct * 100, 2)} %`); ENV.note(H, `${v.name} schüttet aus: Du erhältst ${fmtE(amt, 0)} für deine ${fmt(h.pct * 100, 2)} %.`, 'up', 'venture'); ENV.dirty(H); }
  syncH(F, v);
};
// Insolvenz: Beteiligungen sind wertlos
ENV.vxFail = (F, v) => {
  for (const h of v && v.capt ? plOf(v) : []) { if (bkH(h)) { ENV.plVx(h, F, v, 'fail', {}); continue; } const H = acct(h.uid); if (!H) continue; const e = (H.vh || []).find(x => x.o === F.uid);
    if (e) H.realized -= e.cost; H.vh = (H.vh || []).filter(x => x.o !== F.uid); book(H, 'venture', 0, `${v.name} insolvent – Beteiligung verloren`);
    ENV.note(H, `${v.name} ist insolvent – deine Beteiligung (${fmt(h.pct * 100, 2)} %) ist wertlos.`, 'dn', 'venture'); ENV.dirty(H); }
  if (v && v.capt) v.capt.pl = []; clearOffers(F.uid);
};
// Spieler wird gelöscht oder zurückgesetzt
export function vxDrop(uid) {
  const F = acct(uid); if (F && F.venture && F.venture.capt) ENV.vxFail(F, F.venture);
  for (const G of ENV.accounts()) { const v = priv(G.venture); if (!v || !v.capt.pl) continue; const h = v.capt.pl.find(x => x.uid === uid); if (!h) continue;
    v.capt.founder += h.pct; v.capt.pl = v.capt.pl.filter(x => x !== h); ENV.dirty(G); } // Anteil fällt an den Gründer zurück
  const D = X(), n = D.list.length; D.list = D.list.filter(x => x.s !== uid && x.o !== uid); if (D.list.length !== n) bump();
}
// Zur Eröffnung: abgelaufene Angebote entfernen, Kennzahlen und Käufer-Abbilder auffrischen, verwaiste Einträge aufräumen
hook('open', () => {
  const D = X(), n = D.list.length, by = new Map(); for (const A of ENV.accounts()) by.set(A.uid, A);
  D.list = D.list.filter(x => { const F = by.get(x.o), v = F && priv(F.venture); if (!v || x.exp <= M.t || !by.get(x.s)) { const S = by.get(x.s); if (S && x.exp <= M.t) ENV.note(S, `Dein Angebot über ${fmt(x.pct * 100, 2)} % ${x.co} ist abgelaufen.`, '', 'venture'); return false; } x.kpi = kpiOf(v); return true; });
  if (D.list.length !== n || D.list.length) bump();
  for (const F of by.values()) { const v = priv(F.venture); if (v && v.capt && v.capt.pl && v.capt.pl.length) syncH(F, v); }
  for (const H of by.values()) if (H.vh && H.vh.length) { const k = H.vh.length; H.vh = H.vh.filter(e => { const F = by.get(e.o), v = F && priv(F.venture); return v && (v.capt.pl || []).some(h => h.uid === H.uid); }); if (H.vh.length !== k) ENV.dirty(H); }
});
// zum Börsenschluss: Abbild mit dem Tagesergebnis nachziehen (Startups rechnen stündlich)
hook('close', () => { for (const F of ENV.accounts()) { const v = priv(F.venture); if (v && v.capt && v.capt.pl && v.capt.pl.length) syncH(F, v); } });
export const vxModelName = m => (vm({ model: m }) || {}).name || m;
// Höchstmenge für ein neues Angebot (die Oberfläche zeigt den Spielraum vor dem Absenden)
export function vxRoom(A, kind, o) {
  const L = (M.vx && M.vx.list) || [], mine = (k, s, f) => L.filter(x => x.o === f && x.s === s && x.kind === k).reduce((a, x) => a + x.pct, 0);
  if (kind === 'res') { const e = (A.vh || []).find(x => String(x.o) === String(o)); return e ? Math.min(VX.max, e.pct - mine('res', A.uid, e.o)) : 0; }
  const v = priv(A.venture); if (!v) return 0; const nw = L.filter(x => x.o === A.uid && x.kind !== 'res').reduce((a, x) => a + x.pct, 0), cap = VX.cap - plSum(v) - nw;
  return Math.max(0, Math.min(VX.max, cap, kind === 'own' ? v.capt.founder - mine('own', A.uid, A.uid) - VX.keep : 1));
}
