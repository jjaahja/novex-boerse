// NOVEX – verbriefte Derivate von Emittenten (NPC-Investmentbanken, später die eigene Bank).
// Katalog M.dx.prod (≤ 36 aktive Produkte), Bewertung nur bei Bedarf (priceDerivative), Bonität je Emittent,
// Delta-Hedging über das Orderbuch, Gamma-Rückkopplung als gebündeltes Nachsichern im Tages-Hook.
import { M, hook, ENV, DX, I, byCls, clamp, pick, fmt, fmtE, fmtPx, fDate, r2, DAY, MIN, YR, FUND_CUT, q2e, bs, ncdf, undVol, undR, undQ, optIV, eventIV, ratioFor, sig, strikeList, facMark, FAC_PX, FAC_SPR, applyTrade, avgRatio, marginal, maxQ, isUnd, logHist, dayStart, addNews } from './engine.js';

/**
 * @typedef {{ id:string, nm:string, base:number, cet1:number, spr:number, fin:number, levs:number[], kinds:string[], own?:string }} DerivativeIssuer
 * @typedef {{ id:string, iss:string, und:string, kind:'ko'|'opt'|'fac'|'disc'|'bonus', dir?:1|-1, cp?:'C'|'P', K?:number, F?:number, cap?:number, B?:number, bar?:number, exp?:number, r:number, t:number }} DxProduct
 */
export const DXCFG = { max: 36, perIss: 12, hyperDays: 3, gammaCap: 0.02, gammaImp: 3, npcFlow: 0.002 }; // npcFlow: Hebel-Nachfrage der Kleinanleger je Hype-Punkt (Anteil am Tagesumsatz)
export const ISSUERS = {
  ncm: { nm: 'Novadex Capital Markets', base: 0.16, spr: 0.0015, fin: 0.025, levs: [2, 3, 5, 8], kinds: ['ko', 'ko', 'opt', 'disc', 'bonus', 'fac'] },
  rmi: { nm: 'RheinMain Investment', base: 0.135, spr: 0.003, fin: 0.03, levs: [3, 5, 10], kinds: ['ko', 'opt', 'opt', 'disc', 'bonus', 'fac'] },
  nqb: { nm: 'Nordic Quant Bank', base: 0.11, spr: 0.005, fin: 0.035, levs: [5, 10, 15, 20], kinds: ['ko', 'ko', 'ko', 'opt', 'fac', 'fac'] }
};
// Rating aus der harten Kernkapitalquote; Abschlag = Bonitätsrisiko im Preis
export const RATINGS = [['AAA', 0.18, 0], ['AA', 0.15, 0.002], ['A', 0.13, 0.005], ['BBB', 0.11, 0.01], ['BB', 0.09, 0.03], ['B', 0.075, 0.07], ['CCC', -1, 0.15]];
export const ratingOf = cet1 => RATINGS.find(r => cet1 >= r[1]) || RATINGS[RATINGS.length - 1];
export const KIND_NAME = { ko: 'Knock-Out', opt: 'Optionsschein', fac: 'Faktor', disc: 'Discount', bonus: 'Bonus' };
const HORIZON = [28, 56, 84];

/* ---------- Zustand ---------- */
function dx() {
  if (!M.dx) M.dx = { iss: {}, prod: [], seq: 1, hd: {}, def: [] };
  for (const k in ISSUERS) if (!M.dx.iss[k]) { const s = ISSUERS[k]; M.dx.iss[k] = { id: k, nm: s.nm, base: s.base, cet1: s.base, spr: s.spr, fin: s.fin, levs: s.levs, kinds: s.kinds }; }
  return M.dx;
}
export const issuer = id => dx().iss[id] || null;
export const issRating = id => { const i = issuer(id); return i ? ratingOf(i.cet1) : RATINGS[0]; };
export const productById = id => dx().prod.find(p => p.id === id) || null;
export const productsOf = und => dx().prod.filter(p => p.und === und);

/* ---------- Bewertung (rein, nur bei Bedarf) ---------- */
const volOf = (p, u) => p.kind === 'opt' ? optIV(u, p.K, p.exp) : eventIV(Math.max(0.05, undVol(u) * Math.sqrt(Math.exp(M.lv || 0))), u, p.exp); // inkl. Aufschlag vor Quartalszahlen
// Wahrscheinlichkeit, die Barriere bis zur Fälligkeit zu berühren (Spiegelungsprinzip, driftfrei)
const touch = (S, H, v, T) => T > 0 && v > 0 ? clamp(2 * ncdf(Math.log(H / S) / (v * Math.sqrt(T))), 0, 1) : S <= H ? 1 : 0;
/** Fairer Wert je Zertifikat in € – Knock-Out (innerer Wert), Optionsschein (Black-Scholes), Discount (S − Call auf Cap), Bonus (Discount + Put auf Bonuslevel × Überlebenswahrscheinlichkeit), Faktor (täglich neu gehebelt). */
export function priceDerivative(p, S, vol, t) {
  const u = I(p.und); if (!u) return 0; const q = q2e(u), T = p.exp ? Math.max(0, (p.exp - t) / YR) : 0, r = undR(u), dq = undQ(u);
  if (p.kind === 'ko') return Math.max(0, p.dir * (S - p.K)) * p.r * q;
  if (p.kind === 'opt') return bs(p.cp, S, p.K, T, r, dq, vol) * p.r * q;
  if (p.kind === 'fac') return facMark(p, S);
  const disc = Math.max(0, S * Math.exp(-dq * T) - bs('C', S, p.cap, T, r, dq, vol));
  if (p.kind === 'disc') return disc * p.r * q;
  if (p.kind === 'bonus') { if (p.hit || S <= p.bar) return disc * p.r * q; return Math.max(0, disc + bs('P', S, p.B, T, r, dq, vol) * (1 - touch(S, p.bar, vol, T))) * p.r * q; }
  return 0;
}
// Auszahlung bei Fälligkeit je Zertifikat
function settle(p, S) { const u = I(p.und), q = q2e(u); if (p.kind === 'disc') return Math.min(S, p.cap) * p.r * q; if (p.kind === 'bonus') return (p.hit ? Math.min(S, p.cap) : Math.min(Math.max(S, p.B), p.cap)) * p.r * q; return 0; }
// Delta je Zertifikat (in Stück Basiswert, mit Vorzeichen) – numerisch, für Hedging und Gamma
export function deltaOf(p, S) { const u = I(p.und), v = volOf(p, u), h = S * 0.002; return (priceDerivative(p, S + h, v, M.t) - priceDerivative(p, S - h, v, M.t)) / (2 * h) / q2e(u); }
const multOf = p => (1 - (p.iss ? issRating(p.iss)[2] : 0)) * (1 - (p.hc || 0)); // Bonitätsabschlag und Haircut nach Ausfall
const sprOf = p => { const i = p.iss ? issuer(p.iss) : null; return i ? i.spr * (p.kind === 'ko' || p.kind === 'fac' ? 1 : 2) : 0.004; };
/** Handelskurs: Kauf (side 1) mit Spread, Verkauf (−1) mit Spread, Bonitätsabschlag und Haircut. Der Emittent sichert per Delta-Hedge im Orderbuch ab. */
export function dxQuote(p, n, side, hedgeUnits) {
  const u = I(p.und), S = u.price, d0 = deltaOf(p, S), hu = hedgeUnits !== undefined ? hedgeUnits : Math.abs(d0) * n, hd = side * (Math.sign(d0) || 1), Q = hu * S * q2e(u);
  const Se = S * (Q > 0 ? avgRatio(u, hd, Q) : marginal(u, hd, 0)), fair = priceDerivative(p, Se, volOf(p, u), M.t), spr = sprOf(p);
  const px = side > 0 ? fair * (1 + spr) / (1 - (p.iss ? issRating(p.iss)[2] : 0)) * multOf(p) + 0.001 : Math.max(0, fair * (1 - spr) * multOf(p) - 0.001);
  return { px, Se, Q, hd, hu, fair };
}
DX.quote = dxQuote;
DX.value = (p, multOnly, S, atExpiry) => {
  if (multOnly) return multOf(p);
  const u = I(p.und); if (!u) return 0; const s = S ?? u.price;
  if (atExpiry) return p.n * settle(p, s) * multOf(p);
  if (p.kind === 'fac') return p.n * facMark(p, s) * (1 - FAC_SPR) * multOf(p);
  return p.n * Math.max(0, priceDerivative(p, s, volOf(p, u), M.t) * (1 - sprOf(p)) * multOf(p));
};
DX.lev = p => { const u = I(p.und), v = priceDerivative(p, u.price, volOf(p, u), M.t); return v > 0 ? Math.abs(deltaOf(p, u.price)) * u.price * q2e(u) / v : 0; };
DX.name = p => { const u = I(p.und); return p.kind === 'disc' ? `Discount ${u.name} · Cap ${fmtPx(u, p.cap)} · ${fDate(p.exp)}` : `Bonus ${u.name} · ${fmtPx(u, p.B)} / Barriere ${fmtPx(u, p.bar)} · ${fDate(p.exp)}`; };
export function productName(p) {
  const u = I(p.und); if (!u) return '';
  if (p.kind === 'ko') return `Turbo ${p.dir > 0 ? 'Long' : 'Short'} ${u.name} · KO ${fmtPx(u, p.K)}`;
  if (p.kind === 'opt') return `${p.cp === 'C' ? 'Call' : 'Put'} ${u.name} ${fmtPx(u, p.K)} · ${fDate(p.exp)}`;
  if (p.kind === 'fac') return `Faktor ${p.F}× ${p.dir > 0 ? 'Long' : 'Short'} ${u.name}`;
  return DX.name(p);
}
// Kennzahlen für die Produktkarte (nur für sichtbare Produkte berechnet)
export function productCard(p) {
  const u = I(p.und), S = u.price, v = volOf(p, u), fair = priceDerivative(p, S, v, M.t), q = dxQuote(p, 1, 1), lev = fair > 0 ? Math.abs(deltaOf(p, S)) * S * q2e(u) / fair : 0;
  const lvl = p.kind === 'ko' ? p.K : p.kind === 'bonus' ? p.bar : p.kind === 'disc' ? p.cap : p.kind === 'opt' ? p.K : null;
  const dist = lvl ? (S - lvl) / S * (p.kind === 'ko' ? p.dir : 1) : null, bid = Math.max(0, fair * (1 - sprOf(p)) * multOf(p));
  return { ask: q.px, bid, spr: q.px > 0 ? (q.px - bid) / q.px : 0, lev, dist, rating: issRating(p.iss)[0], side: p.kind === 'opt' ? (p.cp === 'C' ? 1 : -1) : p.kind === 'disc' || p.kind === 'bonus' ? 1 : p.dir };
}

/* ---------- Kauf eines Katalogprodukts ---------- */
DX.open = (A, d, L, av) => { const p = productById(String(d.prod)); if (!p) return 'Dieses Produkt ist nicht mehr im Angebot.'; return buy(A, p, d, L, av); };
// Hebel auf Anfrage: Turbo/Faktor/Option nach Wunsch-Parametern, ausgegeben von einer gewählten Bank (NPC-Emittent oder Spielerbank).
// Das Produkt kommt nicht in den Katalog – die Position trägt iss/fin und wird danach wie ein Katalogprodukt bewertet, abgesichert und abgewickelt.
DX.openSpec = (A, spec, d, L, av) => {
  const i = issuer(String(d.iss || '')); if (!i) return 'Bitte eine Bank (Emittent) wählen.';
  if (!levIssuers(spec.und, spec.kind).some(x => x.id === i.id)) return `${i.nm} bietet dieses Produkt gerade nicht an.`;
  const p = Object.assign({ id: null, iss: i.id, t: M.t }, spec); if (p.kind === 'fac') Object.assign(p, { val: FAC_PX, ref: I(spec.und).price });
  return buy(A, p, d, L, av);
};
// Welche Banken bieten Hebel (ko/opt/fac) auf diesen Basiswert an? NPC-Emittenten und alle lebenden Spielerbanken
export function levIssuers(und, kind) {
  const out = []; for (const k in dx().iss) { const i = dx().iss[k], rt = ratingOf(i.cet1);
    if (i.own ? i.off : !i.kinds.includes(kind)) continue; // Spielerbanken: alle Basiswerte und Arten
    out.push({ id: i.id, nm: i.nm, rating: rt[0], disc: rt[2], spr: i.spr, fin: i.fin, own: i.own || null }); }
  return out.sort((a, b) => (a.spr + a.disc) - (b.spr + b.disc));
}
// Vorschau für eine gewählte Bank: Stückzahl, Preis je Zertifikat, Spanne, Hebel
export function dxEst(spec, iss, budget) {
  const i = issuer(iss), u = I(spec.und); if (!i || !u || !(budget > 0)) return null; const p = Object.assign({ iss, t: M.t }, spec);
  if (p.kind === 'fac') { const unit = FAC_PX * (1 + FAC_SPR + i.spr), n = Math.floor(budget / unit + 1e-9); return { n, px: unit, cost: n * unit, spr: FAC_SPR + i.spr, lev: p.F }; }
  const q1 = dxQuote(p, 1, 1); if (!(q1.px > 0)) return null; let n = Math.floor(budget / q1.px); const cap = maxQ(u) / Math.max(1e-6, Math.abs(deltaOf(p, u.price)) * u.price * q2e(u)); n = Math.min(n, Math.floor(cap));
  let q = n > 0 ? dxQuote(p, n, 1) : q1; while (n > 0 && n * q.px > budget + 1e-6) { n = Math.floor(n * 0.97); q = dxQuote(p, Math.max(1, n), 1); }
  const fair = priceDerivative(p, u.price, volOf(p, u), M.t), bid = Math.max(0, fair * (1 - sprOf(p)) * multOf(p));
  return { n, px: q.px, cost: n * q.px, spr: q.px > 0 ? (q.px - bid) / q.px : 0, lev: fair > 0 ? Math.abs(deltaOf(p, u.price)) * u.price * q2e(u) / fair : 0 };
}
function buy(A, p, d, L, av) {
  const u = I(p.und); if (!isUnd(u)) return 'Ungültiger Basiswert.';
  if (!(d.budget > 0)) return 'Bitte einen Anlagebetrag eingeben.'; if (d.budget > av + 1e-6) return `Nicht genug Guthaben (verfügbar ${fmtE(av)}).`;
  if (p.kind === 'ko') { const lev = u.price / Math.abs(u.price - p.K); if (lev > L.ko) return `Hebel ${fmt(lev, 1)} braucht eine höhere Lizenz (deine: ${L.name}, max. ${L.ko}).`; }
  if (p.kind === 'opt' && !L.opt) return 'Optionsscheine brauchen die Derivate-Lizenz (Bank → Lizenzen).';
  if (p.kind === 'fac' && p.F > (L.fac || 3)) return `Faktor ${p.F} braucht eine höhere Lizenz (deine: ${L.name}, max. ${L.fac || 3}).`;
  const own = p.iss && p.iss[0] === 'b' && DX.own; // Produkt einer Spielerbank: Risikolimit und Spread-Ertrag
  if (p.kind === 'fac') {
    const unit = FAC_PX * (1 + FAC_SPR + issuer(p.iss).spr), n = Math.floor(d.budget / unit + 1e-9); if (n < 1) return `Ein Faktor-Zertifikat kostet ${fmtE(unit)}.`;
    if (own) { const e = DX.own(p, 0, p.dir * p.F * n * FAC_PX); if (e) return e; }
    const Q = p.F * n * FAC_PX, Se = u.price * avgRatio(u, p.dir, Q); applyTrade(u, p.dir, Q, true); A.cash -= n * unit;
    const pos = { pid: A.seq++, kind: 'fac', und: u.id, dir: p.dir, F: p.F, n, val: FAC_PX, ref: Se, cost: r2(n * unit), t: M.t, entryPx: unit, S0: Se, iss: p.iss, fin: issuer(p.iss).fin }; if (p.id) pos.pr = p.id;
    A.derivs.push(pos); booked(A, pos, n, unit); gammaPush(u, p.dir * Q); if (own) DX.own(p, n * FAC_PX * issuer(p.iss).spr); return null;
  }
  // Stückzahl so, dass der Betrag inklusive Hedge-Slippage reicht
  let n = Math.floor(d.budget / Math.max(1e-6, dxQuote(p, 1, 1).px)); const cap = maxQ(u) / Math.max(1e-6, Math.abs(deltaOf(p, u.price)) * u.price * q2e(u)); n = Math.min(n, Math.floor(cap));
  while (n > 0 && n * dxQuote(p, n, 1).px > d.budget + 1e-6) n = Math.floor(n * 0.97);
  if (n < 1) return 'Betrag reicht nicht für ein Zertifikat.';
  const q = dxQuote(p, n, 1), cost = n * q.px; if (cost > av + 1e-6) return 'Nicht genug Guthaben.';
  if (own) { const e = DX.own(p, 0, deltaOf(p, u.price) * n * u.price * q2e(u)); if (e) return e; }
  applyTrade(u, q.hd, q.Q, true); A.cash -= cost;
  const spec = { kind: p.kind, und: u.id, r: p.r, iss: p.iss }; if (p.id) spec.pr = p.id;
  for (const k of ['dir', 'cp', 'K', 'cap', 'B', 'bar', 'exp']) if (p[k] !== undefined) spec[k] = p[k];
  if (p.kind === 'ko') spec.fin = issuer(p.iss).fin;
  const pos = Object.assign({ pid: A.seq++, n, cost: r2(cost), t: M.t, entryPx: q.px, S0: u.price, hu: q.hu }, spec);
  A.derivs.push(pos); booked(A, pos, n, q.px); gammaPush(u, q.hd * q.Q); if (own) DX.own(p, n * Math.max(0, q.px - q.fair)); return null;
}
function booked(A, pos, n, px) {
  logHist(A, { t: M.t, id: pos.und, nm: productName(pos) + ' · ' + issuer(pos.iss).nm, side: 'Kauf', q: n, px, amt: r2(n * px), fee: 0, pnl: null });
  ENV.note(A, `Gekauft: ${fmt(n, 0)} × ${productName(pos)} (${issuer(pos.iss).nm}) zu ${fmtE(px)}`, 'up');
}
// Gamma-Rückkopplung beim Kauf: Wird das Kunden-Delta im Verhältnis zum Tagesumsatz groß, sichern die Emittenten im Basiswert nach – zusätzlicher Kursdruck in Kaufrichtung (gedeckelt, als abklingender Impuls)
function gammaPush(u, eur, npc) {
  const X = dx(); if (!npc) X.hd[u.id] = (X.hd[u.id] || 0) + eur; if (u.cls !== 'stock' || !M.pi) return;
  const adv = Math.max(1, (u.advPct || 0.006) * u.shares * u.price), share = (npc ? eur : X.hd[u.id]) / adv, imp = clamp(share * DXCFG.gammaImp, -DXCFG.gammaCap, DXCFG.gammaCap);
  if (Math.abs(imp) > 0.002) { const cur = M.pi[u.id] ? M.pi[u.id][0] : 0; M.pi[u.id] = [clamp(cur + imp * (npc ? 1 : 0.5), -0.15, 0.15), 1 / 30]; }
}

/* ---------- Katalog: Schwellen für den Tick-Index, Knock-outs der Produkte ---------- */
DX.prodLevels = get => { for (const p of dx().prod) { const u = I(p.und); if (!u) continue; const l = get(p.und);
  if (p.kind === 'ko') { if (p.dir > 0) { if (p.K > l[0]) l[0] = p.K; } else if (p.K < l[1]) l[1] = p.K; }
  if (p.kind === 'bonus' && !p.hit && p.bar > l[0]) l[0] = p.bar;
  if (p.exp && p.exp < M.dxNext) M.dxNext = p.exp; } };
DX.prodHit = only => { const X = dx(); X.prod = X.prod.filter(p => { if (only && !only.has(p.und)) return true; const u = I(p.und); if (!u || u.delisted) return false; const S = u.price;
  if (p.exp && M.t >= p.exp) return false; if (p.kind === 'ko' && p.dir * (S - p.K) <= 0) return false; if (p.kind === 'bonus' && S <= p.bar) return false; return true; }); };

/* ---------- Täglich: Bonität, Finanzierung, Nachsichern (Gamma), Katalog auffüllen ---------- */
function hype() { // Pulse-Calls der letzten Tage je Aktie
  const P = M.pulse, h = {}; if (!P || !P.byId) return h;
  for (const n of P.ids || []) { const p = P.byId[n]; if (p && p.id && p.s && p.t > M.t - DXCFG.hyperDays * DAY) h[p.id] = (h[p.id] || 0) + 1 + (p.cw || 0) * 3; }
  return h;
}
// Richtung des Hypes: überwiegen Bullish- oder Bearish-Calls?
function pulseBias(id) { const P = M.pulse; let b = 0; if (!P || !P.byId) return 0; for (const n of P.ids || []) { const p = P.byId[n]; if (p && p.id === id && p.s && p.t > M.t - DXCFG.hyperDays * DAY) b += p.s; } return Math.sign(b); }
export const hypeList = () => Object.entries(hype()).sort((a, b) => b[1] - a[1]).slice(0, 5).map(e => e[0]).filter(id => I(id) && I(id).cls === 'stock');
export const ISS_NOTICE = 3 * DAY; // so lange nach der Herabstufung auf CCC ist eine KI-Bank noch frei zugänglich
function newProduct(iss, u) {
  const X = dx(), k = pick(iss.kinds), S = u.price, t0 = dayStart(M.t), exp = t0 + pick(HORIZON) * DAY + FUND_CUT * MIN, r = ratioFor(u);
  const p = { id: 'D' + X.seq++, iss: iss.id, und: u.id, kind: k, r, t: M.t };
  if (k === 'ko') { const lev = pick(iss.levs.filter(l => l <= 20)), dir = Math.random() < 0.6 ? 1 : -1; Object.assign(p, { dir, K: sig(S * (1 - dir / lev)) }); }
  else if (k === 'opt') { const ks = strikeList(u), cp = Math.random() < 0.6 ? 'C' : 'P'; Object.assign(p, { cp, K: pick(ks.slice(2, 7)), exp }); }
  else if (k === 'fac') Object.assign(p, { F: pick(iss.levs.includes(20) ? [3, 5] : [3, 5]), dir: Math.random() < 0.6 ? 1 : -1, val: FAC_PX, ref: S });
  else if (k === 'disc') Object.assign(p, { cap: sig(S * (0.92 + Math.random() * 0.12)), exp });
  else if (k === 'bonus') { const B = sig(S * (1.06 + Math.random() * 0.08)); Object.assign(p, { B, cap: sig(B * 1.08), bar: sig(S * (0.72 + Math.random() * 0.12)), exp: t0 + 84 * DAY + FUND_CUT * MIN }); }
  return p;
}
hook('init', () => { const X = dx(); if (!X.prod.length && M.ids && M.ids.length) refill(); M.dxDirty = 1; }); // nach dem Laden Schwellen-Index neu aufbauen
hook('open', () => {
  const X = dx(), m = M.mac || { gdp: 1.5, unemp: 5 };
  // Kernkapital der NPC-Banken folgt der Konjunktur (Rezession → Ausfälle → schlechteres Rating)
  for (const k in X.iss) { const i = X.iss[k]; if (i.own) continue; i.cet1 = clamp(i.cet1 + 0.05 * (i.base - i.cet1) + 0.002 * (m.gdp - 1.5) - 0.0015 * (m.unemp - 5) + 0.002 * (Math.random() - 0.5), 0.04, 0.25);
    if (ratingOf(i.cet1)[0] !== 'CCC') delete i.ccc; else if (!i.ccc) i.ccc = M.t; // Vorlaufzeit: frühestens nach ISS_NOTICE Pleite möglich, bis dahin können Kunden wechseln (deposit.js)
    else if (M.t - i.ccc >= ISS_NOTICE && Math.random() < 0.03) defaultIssuer(i); }
  // Gamma: tägliches Nachsichern auf das aktuelle Kunden-Delta (aggregiert je Basiswert)
  const net = {}; for (const A of ENV.accounts()) for (const p of A.derivs) if (p.iss && p.kind !== 'fac') { const u = I(p.und); if (u) net[p.und] = (net[p.und] || 0) + deltaOf(p, u.price) * p.n * u.price * q2e(u); }
  for (const id in net) { const u = I(id), d = net[id] - (X.hd[id] || 0); if (u && Math.abs(d) > 100) { applyTrade(u, Math.sign(d), Math.min(Math.abs(d), maxQ(u) * DXCFG.gammaCap), false); } X.hd[id] = net[id]; }
  for (const id in X.hd) if (!(id in net)) delete X.hd[id];
  // Kleinanleger kaufen bei Pulse-Hype Calls und Long-Turbos – die Emittenten sichern im Basiswert ab (Gamma-Squeeze)
  const H = hype(); for (const id in H) { const u = I(id); if (!u || u.cls !== 'stock') continue; const sgn = pulseBias(id) || 1, adv = Math.max(1, (u.advPct || 0.006) * u.shares * u.price), flow = sgn * adv * DXCFG.npcFlow * Math.min(5, H[id]);
    applyTrade(u, sgn, Math.min(Math.abs(flow), maxQ(u) * DXCFG.gammaCap), false); gammaPush(u, flow, true); }
  // Produkte der Katalog-Ko: Finanzierungsdrift der Schwelle; abgelaufene/ausgeknockte raus; auffüllen
  for (const p of X.prod) if (p.kind === 'ko') { const u = I(p.und), c = u ? (u.cls === 'cmd' ? undR(u) : M.r) : 0, f = issuer(p.iss) ? issuer(p.iss).fin : 0.03; p.K = sig(p.K * (1 + (p.dir > 0 ? c + f : c - f) / 360)); }
  DX.prodHit(null); refill();
  M.dxDirty = 1;
});
function refill() {
  const X = dx(); const pool = byCls('stock').filter(u => !u.delisted && !u.player).sort((a, b) => b.price * b.shares * (b.advPct || 0.006) - a.price * a.shares * (a.advPct || 0.006)).slice(0, 14), hot = hypeList().map(I);
  for (const k in X.iss) { const i = X.iss[k]; if (i.own) continue; let have = X.prod.filter(p => p.iss === k).length, guard = 0;
    const cap = Math.min(DXCFG.max, 40 - X.prod.filter(p => p.iss[0] === 'b').length);
    while (have < DXCFG.perIss && X.prod.length < cap && guard++ < 40) { const u = hot.length && Math.random() < 0.35 ? pick(hot) : Math.random() < 0.15 && I('WELTIX') ? I('WELTIX') : pick(pool); if (!u) break; X.prod.push(newProduct(i, u)); have++; } }
}
// Emittent fällt aus: Haircut auf alle seine Zertifikate, danach Rettung mit frischem Kapital
function defaultIssuer(i) { delete i.ccc;
  const hc = 0.6; let n = 0;
  for (const A of ENV.accounts()) for (const p of A.derivs) if (p.iss === i.id) { p.hc = clamp((p.hc || 0) + hc * (1 - (p.hc || 0)), 0, 0.95); n++; ENV.note(A, `Emittent ${i.nm} ist ausgefallen: ${productName(p)} verliert ${Math.round(hc * 100)} % seines Werts (Emittentenrisiko).`, 'dn', 'risk'); ENV.dirty(A); }
  if (ENV.npcBankFail) ENV.npcBankFail(i); // Kundeneinlagen und Einlagensicherung (deposit.js)
  dx().prod = dx().prod.filter(p => p.iss !== i.id); i.cet1 = i.base * 0.8; dx().def.unshift({ t: M.t, id: i.id }); if (dx().def.length > 5) dx().def.length = 5;
  addNews(`${i.nm} zahlungsunfähig – Zertifikate-Anleger verlieren ${Math.round(hc * 100)} %`, -1, [], { cat: 'macro', sub: `${n} Kundenpositionen betroffen. Die Bank wird mit frischem Kapital gerettet und emittiert wieder.` });
}
