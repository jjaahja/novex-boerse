// NOVEX Pulse – FinTwit-Feed mit Whale-Effekt. Strukturierte Posts (keine Textanalyse), kapital- und
// reputationsgewichtete Kursimpulse mit exponentiellem Abklingen, NPC-Reaktionen nur bei Ereignissen, Aufsicht gegen Pump & Dump.
import { M, hook, ENV, I, addNews, setWhy, book, totals, derivValue, clamp, pick, fmt, fmtE, r2, MIN, DAY } from './engine.js';
import { exposure } from './venture-play.js';

/**
 * @typedef {{ n:number, t:number, a:string, nm:string, h:string, b:'player'|'whale'|'retail'|'media'|'ceo', id:string|null, s:-1|0|1,
 *   tx:string, ver:{v:number,p:number}|null, it:-1|0|1, cw:number, cr:number, re:number|null, lk:number, imp:number }} Post
 * @typedef {{ cred:number, fol:number, last:number, dn:[number,number], calls:Call[], sec:number, ban:number }} PulseProfile
 * @typedef {{ n:number, id:string, s:-1|0|1, it:-1|0|1, p0:number, t:number, cw:number, q0:number, e0:number, ful?:1, ev?:1, ex?:1, dump?:1 }} Call
 */
export const PULSE = { max: 80, len: 240, gap: 5 * MIN, perDay: 20, cap: 0.15, k: 1 / 20, dumpDays: 3, evalDays: 5, intentDays: 3 };
export const BADGE = { player: 'Spieler', whale: 'Fonds', retail: 'Retail', media: 'Medien', ceo: 'CEO / Analyst' };
export const NPCS = {
  nord: { nm: 'Nordlicht Capital', h: 'nordlicht_cap', b: 'whale' }, helv: { nm: 'Helvetia Global Fund', h: 'helvetia_gf', b: 'whale' },
  kev: { nm: 'Kevin | Diamond Hands', h: 'tothemoon_kev', b: 'retail' }, lisa: { nm: 'Lisa Lombard', h: 'lisa_tradet', b: 'retail' }, didi: { nm: 'Dividenden-Didi', h: 'divididi', b: 'retail' },
  tick: { nm: 'Börsenticker Breaking', h: 'ticker_breaking', b: 'media' }, blick: { nm: 'FinanzBlick', h: 'finanzblick', b: 'media' },
  petra: { nm: 'Dr. Petra Brandt · Research', h: 'petra_research', b: 'ceo' }
};
// Vorlagen: {T} Ticker, {N} Firmenname, {P} Spielername, {X} Prozent
const TPL = {
  hypeBull: ['{T} – wenn {P} kauft, bin ich dabei. 🚀', 'Hab {T} gerade nachgekauft. Danke für den Call, {P}!', '{T} Breakout incoming? {P} ist sich sicher.', 'Ok {P}, ich vertrau dir. {T} ist im Depot.'],
  hypeBear: ['{T} shorten, weil {P} es sagt? Mutig.', 'Puh, {P} gegen {T} – ich steige lieber aus.', 'Wenn {P} recht hat, wird es bei {T} hässlich.'],
  doubt: ['Wieder so ein Call von {P}… letzte Woche lag er auch daneben.', 'Erst mal sehen, ob {P} wirklich drin ist.', 'Keine Position verifiziert, keine Meinung. Next.'],
  whale: ['Wir beobachten die Positionierung von {P} in {T} genau. Bewertung bleibt ambitioniert.', 'Großer Spieler, große Wette: {P} bewegt {T}. Wir bleiben diszipliniert.', 'Liquidität in {T} zieht an – institutionelle Desks reagieren auf {P}.'],
  media: ['EILMELDUNG: Star-Investor {P} {D} – Kurs reagiert sofort', 'Markt hört zu: {P} äußert sich zu {N}, {T} mit erhöhtem Volumen'],
  ceo: ['Wir respektieren jede Meinung, aber {P} unterschätzt {N}. Unsere Pipeline spricht für sich.', 'Die Zahlen von {N} sind solide. Shortseller kommen und gehen.', 'Analystensicht: Die Bear-These von {P} zu {T} ignoriert die Margenentwicklung.'],
  dump: ['Moment mal: {P} hat {T} gestern noch gepusht und jetzt verkauft? Klassischer Pump & Dump. 🚩', 'Screenshot gesichert. {P} verkauft in die eigene Rally. Die Aufsicht schaut hoffentlich hin.', 'Gerade die Bags von {P} gekauft. Danke für nichts. 🤡'],
  bigUp: ['{T} +{X} heute! Wer hat das kommen sehen? 🔥', '{T} geht ab – Gewinne laufen lassen oder mitnehmen?', 'Was für ein Tag für {T}-Aktionäre.'],
  bigDn: ['{T} −{X}… Nachkaufen oder Messer fangen?', 'Autsch, {T}. Stop-Loss hat mich gerettet.', '{T} im freien Fall. Wer hält noch?'],
  newsUp: ['{N}: deutlicher Kurssprung, {T} +{X}.', 'Marktbewegung: {T} legt {X} zu.'], newsDn: ['{N}: deutlicher Kursrutsch, {T} −{X}.', 'Marktbewegung: {T} verliert {X}.'],
  macro: ['Makro schlägt Mikro: Wir passen die Gewichtungen an.', 'Diese Nachricht ändert unser Bild für die nächsten Wochen. Risiko runter, Qualität rauf.', 'Zinsen, Zölle, Politik – genau jetzt trennt sich Spreu von Weizen.'],
  mile: ['{N} ({T}) macht Schlagzeilen – Gründer {P} liefert.', 'Neuer Player an der Börse: {N}. Wir schauen genau hin.']
};
let busy = false; // eigene Schlagzeilen lösen keine NPC-Kettenreaktion aus
const fill = (s, c) => s.replace(/\{(\w)\}/g, (_, k) => c[k] ?? '');

/* ---------- Profil und Kennzahlen ---------- */
/** @returns {PulseProfile} */
export function pu(A) { if (!A.pu) A.pu = { cred: 60, fol: 0, last: 0, dn: [0, 0], calls: [], sec: 0, ban: 0 }; return A.pu; }
export const netWorth = A => Math.max(0, totals(A).total);
const smooth = u => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
// Market Clout 0–1: logarithmisch im Nettovermögen (100.000 € → 0, 10 Mio. € → 1), Follower bis +0,15
export function cloutOf(A, nw) { const w = nw ?? netWorth(A), f = (A.pu && A.pu.fol) || 0; return clamp(smooth((Math.log10(Math.max(1, w)) - 5) / 2) + 0.15 * smooth(Math.log10(1 + f) / 4), 0, 1); }
export const cloutTier = c => c >= 0.75 ? 'Star-Investor' : c >= 0.45 ? 'Whale' : c >= 0.12 ? 'Bekannter Trader' : 'Retail';
export const credLabel = c => c >= 75 ? ['hoch', 'up'] : c >= 45 ? ['solide', ''] : c >= 25 ? ['angeschlagen', 'amb'] : ['verbrannt', 'dn'];
export const secLabel = s => s >= 70 ? ['im Visier der Aufsicht', 'dn'] : s >= 35 ? ['erhöht', 'amb'] : ['unauffällig', 'up'];
// Kursimpuls eines Posts (Log-Rendite): sofort eingepreister Teil + Drift über die nächsten Minuten
export function impactOf(A, x, b) {
  if (!x || x.cls !== 'stock' || !b.s) return { now: 0, drift: 0, amp: 0, vol: 1 };
  const c = cloutOf(A), cr = pu(A).cred, credF = 0.3 + cr / 100, cap = x.price * x.shares, sizeF = clamp(Math.pow(5e9 / Math.max(1e6, cap), 0.3), 0.2, 2);
  const nw = Math.max(1, netWorth(A)), e = Math.abs(exposure(A, x.id, derivValue)), sig = (b.ver ? 1 + Math.min(1, 2 * e / nw) : 0.7) * (b.it ? 1.2 : 1);
  const amp = b.s * 0.06 * Math.pow(c, 1.5) * credF * sizeF * sig, nowF = b.it ? 0.4 : 0.15;
  return { now: amp * nowF, drift: amp * (1 - nowF), amp, vol: 1 + 3 * c };
}

/* ---------- Feed (Ringpuffer) ---------- */
function state() { if (!M.pulse) M.pulse = { seq: 1, posts: [], cd: {} }; if (!M.pi) M.pi = {}; return M.pulse; }
/** @returns {Post} */
function push(p) {
  const P = state(); p.n = P.seq++; P.posts.push(p); if (P.posts.length > PULSE.max) P.posts.splice(0, P.posts.length - PULSE.max); return p;
}
function npcPost(key, tx, o = {}) { const N = NPCS[key]; return push({ t: M.t + (o.dt || 0), a: key, nm: N.nm, h: N.h, b: N.b, id: o.id || null, s: o.s || 0, tx, ver: null, it: 0, cw: 0, cr: 0, re: o.re ?? null, lk: Math.round(5 + Math.random() * (o.lk || 60)), imp: 0 }); }
function ceoPost(x, tx, o = {}) { return push({ t: M.t + (o.dt || 0), a: 'ceo:' + x.id, nm: `CEO · ${x.name}`, h: x.id.toLowerCase() + '_ir', b: 'ceo', id: x.id, s: 1, tx, ver: null, it: 0, cw: 0, cr: 0, re: o.re ?? null, lk: Math.round(20 + Math.random() * 200), imp: 0 }); }
const cool = (k, ms) => { const P = state(); if ((P.cd[k] || 0) > M.t) return false; P.cd[k] = M.t + ms; return true; };
const minutes = (a, b) => (a + Math.random() * (b - a)) * MIN;

/* ---------- Spieler-Post ---------- */
export function postPulse(A, b) {
  const P = pu(A), tx = String(b.tx || '').replace(/\s+/g, ' ').trim().slice(0, PULSE.len), s = [-1, 0, 1].includes(Number(b.s)) ? Number(b.s) : 0, id = b.id ? String(b.id) : null, x = id ? I(id) : null;
  if (P.ban > M.t) return `Postingsperre der Finanzaufsicht bis ${new Date(P.ban).toISOString().slice(8, 10)}.${new Date(P.ban).toISOString().slice(5, 7)}.`;
  if (tx.length < 3) return 'Bitte einen kurzen Kommentar schreiben (mindestens 3 Zeichen).';
  if (id && (!x || x.cls !== 'stock' || x.delisted)) return 'Pulse-Posts gehen nur zu börsennotierten Aktien.';
  if (!id && (s || b.ver || b.it)) return 'Für Stance, Verifizierung oder Absicht bitte eine Aktie wählen.';
  if (M.t - P.last < PULSE.gap) return `Nicht so schnell – nächster Post in ${Math.ceil((PULSE.gap - (M.t - P.last)) / MIN)} Min.`;
  const day = Math.floor(M.t / DAY); if (P.dn[0] !== day) P.dn = [day, 0]; if (P.dn[1] >= PULSE.perDay) return `Höchstens ${PULSE.perDay} Posts am Tag.`;
  const it = b.it && s ? s : 0, nw = netWorth(A), e = x ? exposure(A, x.id, derivValue) : 0;
  if (b.ver && (!s || Math.sign(e) !== s || Math.abs(e) < 1)) return s > 0 ? 'Verifizieren geht nur mit einer Long-Position in dieser Aktie.' : s < 0 ? 'Verifizieren geht nur mit einer Short-Position (z. B. Turbo Short) in dieser Aktie.' : 'Für die Verifizierung bitte Bullish oder Bearish wählen.';
  const c = cloutOf(A, nw), imp = x ? impactOf(A, x, { s, ver: !!b.ver, it }) : { now: 0, drift: 0, amp: 0, vol: 1 };
  P.last = M.t; P.dn[1]++;
  const name = A.name, post = push({ t: M.t, a: 'u' + A.uid, nm: name, h: name.toLowerCase().replace(/[^a-z0-9_]/g, '') || 'trader', b: 'player', id, s, tx, ver: b.ver ? { v: r2(Math.abs(e)), p: Math.round(Math.abs(e) / Math.max(1, nw) * 1000) / 1000 } : null, it, cw: Math.round(c * 100) / 100, cr: Math.round(P.cred), re: null, lk: Math.round(P.fol * 0.04 * (0.5 + P.cred / 100) + c * 300 * Math.random()), imp: Math.round(imp.amp * 1e4) / 1e4 });
  if (x && s) {
    const pPre = x.price;
    // Fall A/B: Teil sofort eingepreist (Frontrunning bei Absicht), Rest als abklingende Drift – je Aktie ein kombinierter Impuls
    if (Math.abs(imp.amp) > 1e-5) {
      x.tr += imp.now; x.price = x.f * Math.exp(x.tr);
      const cur = M.pi[x.id] ? M.pi[x.id][0] : 0, room = Math.max(0, 1 - Math.abs(cur) / PULSE.cap) * (Math.sign(cur) === -Math.sign(imp.drift) ? 1.5 : 1);
      M.pi[x.id] = [clamp(cur + imp.drift * Math.min(1, room), -PULSE.cap, PULSE.cap), PULSE.k];
      x.vb = Math.max(x.vb || 1, imp.vol);
      if (Math.abs(imp.amp) >= 0.002) setWhy(x, `${imp.amp > 0 ? '+' : '−'}${fmt(Math.abs(imp.amp) * 100, 1)} % Impuls – Pulse-Post von ${name}${it ? ' (angekündigte Order)' : ''}`, imp.amp);
    }
    P.calls.push({ n: post.n, id: x.id, s, it, p0: pPre, t: M.t, cw: post.cw, q0: A.pos[x.id] ? A.pos[x.id].qty : 0, e0: r2(e) }); if (P.calls.length > 10) P.calls.shift();
    reactTo(A, post, x, c);
  }
  ENV.dirty(A); return null;
}
// NPC-Reaktionen auf einen Spieler-Post (zeitversetzt sichtbar)
function reactTo(A, post, x, c) {
  const ctx = { T: '$' + x.id, N: x.name, P: A.name, D: post.s > 0 ? `setzt auf ${x.name}` : `wettet gegen ${x.name}` }, cr = pu(A).cred;
  if (c >= 0.15) { const n = c >= 0.6 ? 3 : c >= 0.35 ? 2 : 1; const keys = ['kev', 'lisa', 'didi'].sort(() => Math.random() - 0.5);
    for (let i = 0; i < n; i++) npcPost(keys[i], fill(pick(cr < 40 || !post.ver && Math.random() < 0.3 ? TPL.doubt : post.s > 0 ? TPL.hypeBull : TPL.hypeBear), ctx), { re: post.n, id: x.id, s: post.s, dt: minutes(1, 12), lk: 40 }); }
  if (c >= 0.5) npcPost(pick(['nord', 'helv']), fill(pick(TPL.whale), ctx), { re: post.n, id: x.id, dt: minutes(5, 25), lk: 150 });
  if (c >= 0.6 && cool('med:' + A.uid, 2 * 3600e3)) {
    npcPost(pick(['tick', 'blick']), fill(pick(TPL.media), ctx), { id: x.id, s: post.s, dt: minutes(2, 8), lk: 400 });
    busy = true; addNews(`${A.name} ${post.s > 0 ? 'setzt öffentlich auf' : 'wettet öffentlich gegen'} ${x.name}`, post.s, [x.id], { cat: 'company', eff: post.imp, sub: `${cloutTier(c)} mit ${fmt(pu(A).fol, 0)} Followern${post.ver ? `, verifizierte Position ${fmtE(post.ver.v, 0)}` : ''}${post.it ? ', kündigt weitere Order an' : ''}. Der Markt reagiert.` }); busy = false;
  }
  if (post.s < 0 && c >= 0.1) ceoPost(x, fill(pick(TPL.ceo), ctx), { re: post.n, dt: minutes(10, 40) });
}

/* ---------- Kursimpulse im Tick: nur aktive Einträge, exponentielles Abklingen ---------- */
hook('init', () => { state(); });
hook('step', dtMs => {
  const pi = M.pi; if (!pi) return; const dm = dtMs / MIN;
  for (const id in pi) {
    const x = M.inst[id], e = pi[id]; if (!x || x.delisted) { delete pi[id]; continue; }
    const d = e[0] * (1 - Math.exp(-e[1] * dm)); x.tr += d; x.price = x.f * Math.exp(x.tr); e[0] -= d;
    if (Math.abs(e[0]) < 1e-4) delete pi[id];
  }
});

/* ---------- Trades: Pump & Dump erkennen, Absichten erfüllen ---------- */
hook('trade', (A, x, side, qty, px, amt) => {
  if (!A.pu || !A.pu.calls.length || x.cls !== 'stock') return; const P = A.pu, dir = side === 'buy' ? 1 : -1;
  for (const c of P.calls) {
    if (c.id !== x.id || M.t - c.t > PULSE.dumpDays * DAY) continue;
    if (c.it && !c.ful && dir === c.it) { c.ful = 1; P.cred = clamp(P.cred + 3, 0, 100); }
    if (c.dump || c.cw < 0.15 || dir === c.s) continue;
    const moved = c.s * (px / c.p0 - 1), big = c.s > 0 ? c.q0 > 0 && qty >= 0.3 * c.q0 : amt >= 0.01 * netWorth(A);
    if (moved > 0.005 && big) dumped(A, x, c, amt * moved);
  }
});
function dumped(A, x, c, gain) {
  const P = A.pu, nw = Math.max(1, netWorth(A)); c.dump = 1;
  P.cred = clamp(P.cred - 25, 0, 100); P.sec = clamp(P.sec + 35 + Math.min(30, gain / nw * 1000), 0, 120);
  npcPost(pick(['kev', 'lisa', 'didi']), fill(pick(TPL.dump), { T: '$' + x.id, P: A.name }), { re: c.n, id: x.id, s: -c.s, dt: minutes(1, 6), lk: 300 });
  let txt = `${c.s > 0 ? 'Verkauf kurz nach deinem Bullish-Post' : 'Kauf kurz nach deinem Bearish-Post'} zu ${x.name}: Glaubwürdigkeit −25, die Finanzaufsicht wird aufmerksam.`;
  if (P.sec >= 70) { const fine = r2(Math.max(0.1 * gain, 0.005 * nw)); A.cash -= fine; book(A, 'fee', -fine, 'Bußgeld Marktmanipulation'); ENV.fee(fine); txt += ` Bußgeld wegen Marktmanipulation: ${fmtE(fine, 0)}.`; }
  if (P.sec >= 100) { A.halt = M.t + 3 * DAY; A.haltWhy = 'Marktmanipulation'; P.ban = M.t + 7 * DAY; P.sec = 60; txt += ' Handelsstopp für 3 Tage und Postingsperre für 7 Tage.'; }
  ENV.note(A, 'Warnung Aufsicht: ' + txt, 'dn', 'risk'); ENV.dirty(A);
}

/* ---------- Täglich: Calls auswerten, Follower, Aufsicht klingt ab ---------- */
hook('open', () => {
  const P0 = state(); for (const k in P0.cd) if (P0.cd[k] < M.t - DAY) delete P0.cd[k];
  for (const A of ENV.accounts()) {
    const P = A.pu; if (!P) continue; let ch = 0;
    if (P.sec > 0) { P.sec = Math.max(0, P.sec - 3); ch = 1; }
    for (const c of P.calls) {
      const x = I(c.id); if (!x) { c.ev = 1; continue; }
      if (c.it && !c.ful && !c.ex && M.t - c.t > PULSE.intentDays * DAY) { c.ex = 1; P.cred = clamp(P.cred - 8, 0, 100); ch = 1; }
      if (!c.ev && M.t - c.t >= PULSE.evalDays * DAY) {
        c.ev = 1; ch = 1; const r = c.s * (x.price / c.p0 - 1), held = Math.sign(exposure(A, c.id, derivValue)) === c.s;
        if (r > 0.01) { P.cred = clamp(P.cred + 4 + (held && !c.dump ? 2 : 0), 0, 100); P.fol += Math.round(5 + 60 * c.cw); ENV.note(A, `Pulse: Dein Call zu ${x.name} lag richtig (${fmt(r * 100, 1)} %). Glaubwürdigkeit steigt.`, 'up', 'info'); }
        else if (r < -0.02) P.cred = clamp(P.cred - 6, 0, 100);
      }
    }
    if (P.calls.length && P.calls.every(c => c.ev) && M.t - P.calls[P.calls.length - 1].t > 6 * DAY) { P.calls = []; ch = 1; }
    if (P.last > M.t - 7 * DAY) { const g = Math.round(cloutOf(A) * 25 * (P.cred / 60)); if (g) { P.fol += g; ch = 1; } }
    if (ch) ENV.dirty(A);
  }
});

/* ---------- NPCs reagieren auf Nachrichten (nur bei Ereignissen, mit Cooldowns) ---------- */
hook('news', n => {
  if (!M.pulse || busy) return; const id = n.ids && n.ids[0], x = id ? I(id) : null, eff = n.eff || 0;
  if (x && x.player && cool('mile:' + id, 6 * 3600e3)) { npcPost(pick(['tick', 'blick']), fill(pick(TPL.mile), { T: '$' + id, N: x.name, P: 'das Gründerteam' }), { id, s: 1, dt: minutes(1, 5), lk: 300 }); return; }
  if (x && x.cls === 'stock' && Math.abs(eff) >= 0.04) {
    const ctx = { T: '$' + id, N: x.name, X: fmt(Math.abs(eff) * 100, 1) + ' %' };
    if (cool('r:' + id, 6 * 3600e3)) npcPost(pick(['kev', 'lisa', 'didi']), fill(pick(eff > 0 ? TPL.bigUp : TPL.bigDn), ctx), { id, s: Math.sign(eff), dt: minutes(1, 10) });
    if (Math.abs(eff) >= 0.07 && cool('m:' + id, 6 * 3600e3)) npcPost(pick(['tick', 'blick']), fill(pick(eff > 0 ? TPL.newsUp : TPL.newsDn), ctx), { id, s: Math.sign(eff), dt: minutes(0, 3), lk: 200 });
    return;
  }
  if ((n.cat === 'macro' || n.cat === 'politics') && n.tone && cool('w', 3 * 3600e3)) npcPost(pick(['nord', 'helv', 'petra']), pick(TPL.macro), { dt: minutes(2, 20), lk: 120 });
});

// Sichtbare Posts (Antworten erscheinen zeitversetzt)
export const visiblePosts = () => (M && M.pulse ? M.pulse.posts.filter(p => p.t <= M.t) : []);
