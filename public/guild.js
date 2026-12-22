// NOVEX Börse – Gilden: Spieler schließen sich zu Gilden zusammen (bis 12 Mitglieder).
// Gemeinsame Kasse (Einzahlen für alle, Auszahlen nach Rolle), Gilden-Punkte neben den Saisonpunkten, drei gemeinsame Wochenziele.
// Einladungen funktionieren wie bei den Holdings (A.ginv beim Eingeladenen, G.inv bei der Gilde).
// Öffentlich: M.mp.gd = { seq, list: [Gilde] }. Gilde = { id, nm, tg, tx, t, cash, gp, gs, sp, pts, lead, mem: [{u, nm, r, c, t}], inv: [{u, nm, by, t}],
//   wk, wg: [{k, tg, v, done}], wp: { tr, dep, sp0 }, log: [[t, Text]] }. Rollen: 'L' Leiter, 'O' Offizier, 'M' Mitglied.
// Die eigene Einlage zählt zum Vermögen des Mitglieds: Einzahlungen sind neutrale Flüsse, Auszahlungen über den eigenen Anteil hinaus laufen
// durch das Überweisungslimit (5 % des Vermögens je Tag, 1 % Gebühr) – die Kasse ist kein Weg, Geld an Mitspieler zu verschieben.
import { M, ENV, hook, weekStart, dayStart, DAY, r2, fmt, fmtE, totals, extFlow } from './engine.js';
import { seasonOf, spOf, XFER } from './season.js';
import { MP_ACTS, mpPub, byName, byUid, isPlayer, neutral, charge, scaled, can, free, xfDay, logTo } from './mp.js';

export const GUILD = { max: 12, found: 250000, foundPct: 0.002, inviteTtl: 7 * DAY, nm: [3, 22], tg: [2, 4], minDep: 1000, offDay: 0.1, goalGP: 10, allGP: 5, tr: 6, dep: 25000, depPct: 0.002, log: 24, tx: 160 };
const GD = () => { const m = mpPub(); if (!m.gd) m.gd = { seq: 1, list: [] }; return m.gd; };
export const guildById = id => (M.mp && M.mp.gd ? M.mp.gd.list : []).find(g => g.id === Number(id)) || null;
export const guildOf = A => { const g = A && A.gd ? guildById(A.gd) : null; return g && g.mem.some(m => String(m.u) === String(A.uid)) ? g : null; }; // veraltete Verweise (gelöschte Gilde) zählen nicht
export const guildOfUid = uid => { const k = String(uid); for (const g of (M.mp && M.mp.gd ? M.mp.gd.list : [])) if (g.mem.some(m => String(m.u) === k)) return g; return null; };
export const memberOf = (g, uid) => g ? g.mem.find(m => String(m.u) === String(uid)) || null : null;
export const ROLE = { L: 'Leiter', O: 'Offizier', M: 'Mitglied' };
const isLead = (g, A) => (memberOf(g, A.uid) || {}).r === 'L';
const isOff = (g, A) => ['L', 'O'].includes((memberOf(g, A.uid) || {}).r);
const clean = (s, n) => String(s || '').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
const invOk = i => i && M.t - i.t < GUILD.inviteTtl;
const note = (A, msg, tone) => { if (A) { ENV.note(A, msg, tone || '', 'info'); ENV.dirty(A); } };
const gnote = (g, msg, except, tone) => { for (const m of g.mem) if (String(m.u) !== String(except)) note(byUid(m.u), msg, tone); };
const touch = g => { g.pts = g.gp + g.sp; };
// Gilden-Punkte = eigene Ziel-Punkte dieser Saison + Saisonpunkte aller Mitglieder (nur gelesen: season.js addSP bleibt unverändert)
function refreshPts(g) {
  const sn = seasonOf(M.t); if (g.gs !== sn) { g.gs = sn; g.gp = 0; }
  let sp = 0; for (const m of g.mem) { const A = byUid(m.u); if (A) sp += spOf(A, sn).p; } g.sp = sp; touch(g);
}
const spSum = g => { let s = 0; for (const m of g.mem) { const A = byUid(m.u); if (A) s += spOf(A).p; } return s; };

/* ---------- Eigener Anteil an der Kasse ---------- */
// Die Einlage zählt zum Vermögen (m.v = 1). Reicht die Kasse nicht für alle Einlagen, zählt der anteilige Betrag.
const shareVal = (g, m) => { const c = Math.max(0, m.c); if (!(c > 0)) return 0; const sum = g.mem.reduce((s, k) => s + Math.max(0, k.c), 0); return g.cash >= sum ? c : g.cash * c / sum; };
ENV.gdVal = A => { if (!A || !A.gd) return 0; const g = guildOf(A), m = g && memberOf(g, A.uid); return m && m.v ? shareVal(g, m) : 0; };
// Änderungen an der Kasse sind keine Rendite: Der geänderte Anteil jedes Mitglieds zählt als neutraler Fluss. fn darf keine Konten buchen.
function flow(g, fn) {
  const L = g.mem.map(m => [m, byUid(m.u), m.v ? shareVal(g, m) : 0]); fn();
  for (const [m, B, v0] of L) { m.v = 1; const d = shareVal(g, m) - v0; if (B && Math.abs(d) > 0.005) { if (B.week) B.week.flow += d; extFlow(B, d); ENV.dirty(B); } }
}

/* ---------- Wochenziele ---------- */
function newGoals(g) {
  const n = g.mem.length; let W = 0; for (const m of g.mem) { const A = byUid(m.u); if (A) W += Math.max(0, totals(A).total); }
  g.wk = weekStart(M.t); g.wp = { tr: 0, dep: 0, sp0: spSum(g) };
  g.wg = [{ k: 'tr', tg: Math.max(12, GUILD.tr * n), v: 0, done: 0 }, { k: 'dep', tg: r2(Math.max(GUILD.dep * n, GUILD.depPct * W)), v: 0, done: 0 }, { k: 'sp', tg: Math.max(2, n), v: 0, done: 0 }];
}
export const GOAL_TXT = { tr: 'Gemeinsam Wertpapier-Orders ausführen', dep: 'Gemeinsam in die Gildenkasse einzahlen (Entnahmen zählen dagegen)', sp: 'Gemeinsam Saisonpunkte sammeln' };
function goalProgress(g) { const p = g.wp; for (const q of g.wg) q.v = q.k === 'tr' ? p.tr : q.k === 'dep' ? Math.max(0, p.dep) : Math.max(0, spSum(g) - p.sp0); }
function checkGoals(g) {
  goalProgress(g); let all = true;
  for (const q of g.wg) {
    if (!q.done && q.v >= q.tg) { q.done = 1; g.gp += GUILD.goalGP; logTo(g.log, `Wochenziel erreicht: ${GOAL_TXT[q.k]} (+${GUILD.goalGP} Gilden-Punkte)`, GUILD.log); gnote(g, `Gilde ${g.nm}: Wochenziel erreicht – ${GOAL_TXT[q.k]} (+${GUILD.goalGP} Gilden-Punkte).`, 0, 'up'); }
    if (!q.done) all = false;
  }
  if (all && !g.allDone) { g.allDone = 1; g.gp += GUILD.allGP; logTo(g.log, `Alle drei Wochenziele geschafft (+${GUILD.allGP} Bonus-Punkte)`, GUILD.log); gnote(g, `Gilde ${g.nm}: Alle Wochenziele geschafft – +${GUILD.allGP} Bonus-Punkte!`, 0, 'tier'); }
  touch(g);
}
// Täglich zur Börseneröffnung (billig): Wochenwechsel, Ziele, Punkte, abgelaufene Einladungen
hook('open', () => {
  const D = M.mp && M.mp.gd; if (!D || !D.list.length) return;
  for (const g of D.list) {
    if (g.mem.some(m => !m.v)) flow(g, () => { }); // Altstand: Einlage ab jetzt zum Vermögen zählen
    if (g.wk !== weekStart(M.t)) { g.allDone = 0; newGoals(g); }
    refreshPts(g); checkGoals(g);
    g.inv = g.inv.filter(invOk);
    for (const m of g.mem) { const A = byUid(m.u); if (A && A.name !== m.nm) m.nm = A.name; }
  }
  for (const A of ENV.accounts()) if (isPlayer(A) && A.ginv && A.ginv.length) { const k = A.ginv.filter(invOk); if (k.length !== A.ginv.length) { A.ginv = k; ENV.dirty(A); } }
});
// Orders der Mitglieder zählen für das Wochenziel (nur Server)
hook('trade', A => { if (!ENV.srv || !A || !A.gd) return; const g = guildOf(A); if (g && g.wp) g.wp.tr++; });

/* ---------- Gründung, Einladung, Beitritt ---------- */
function foundGuild(A, b) {
  if (!isPlayer(A)) return 'Nur Spieler gründen Gilden.';
  if (guildOf(A)) return 'Du bist schon in einer Gilde.';
  const nm = clean(b.nm, GUILD.nm[1]), tg = clean(b.tg, 8).toUpperCase().replace(/[^A-Z0-9ÄÖÜ]/g, '');
  if (nm.length < GUILD.nm[0]) return `Der Gildenname braucht mindestens ${GUILD.nm[0]} Zeichen.`;
  if (tg.length < GUILD.tg[0] || tg.length > GUILD.tg[1]) return `Das Kürzel hat ${GUILD.tg[0]}–${GUILD.tg[1]} Buchstaben oder Ziffern.`;
  const D = GD(); if (D.list.some(g => g.nm.toLowerCase() === nm.toLowerCase() || g.tg === tg)) return 'Name oder Kürzel sind schon vergeben.';
  const fee = scaled(A, GUILD.foundPct, GUILD.found, GUILD.found * 8); if (!can(A, fee)) return `Die Gründung kostet ${fmtE(fee, 0)} (Verwaltung, Register).`;
  charge(A, fee, 'fee', `Gildengründung ${nm}`);
  const g = { id: D.seq++, nm, tg, tx: '', t: M.t, cash: 0, gp: 0, gs: seasonOf(M.t), sp: 0, pts: 0, lead: A.uid, mem: [{ u: A.uid, nm: A.name, r: 'L', c: 0, v: 1, t: M.t }], inv: [], log: [], allDone: 0 };
  newGoals(g); logTo(g.log, `${A.name} gründet die Gilde`, GUILD.log); D.list.push(g); A.gd = g.id; A.ginv = []; refreshPts(g); checkGoals(g);
  note(A, `Gilde „${nm}“ [${tg}] gegründet (Gebühr ${fmtE(fee, 0)}). Lade Mitspieler ein und setze gemeinsam die Wochenziele um.`, 'tier'); return null;
}
function invite(A, b) {
  const g = guildOf(A); if (!g || !isOff(g, A)) return 'Einladen dürfen Leiter und Offiziere.';
  const B = byName(b.name); if (!B) return 'Diesen Spieler gibt es nicht.';
  if (B.uid === A.uid) return 'Dich selbst kannst du nicht einladen.';
  if (guildOf(B)) return `${B.name} ist schon in einer Gilde.`;
  if (g.mem.length + g.inv.filter(invOk).length >= GUILD.max) return `Eine Gilde hat höchstens ${GUILD.max} Mitglieder (inklusive offener Einladungen).`;
  g.inv = g.inv.filter(i => invOk(i) && i.u !== B.uid).concat({ u: B.uid, nm: B.name, by: A.name, t: M.t });
  B.ginv = (B.ginv || []).filter(i => invOk(i) && i.g !== g.id).concat({ g: g.id, nm: g.nm, tg: g.tg, by: A.name, t: M.t }).slice(-5);
  note(B, `${A.name} lädt dich in die Gilde „${g.nm}“ [${g.tg}] ein. Annehmen unter „Gilden“ – gültig eine Woche.`, 'up'); note(A, `Einladung an ${B.name} verschickt.`); return null;
}
function uninvite(A, b) {
  const g = guildOf(A); if (!g || !isOff(g, A)) return 'Nur Leiter und Offiziere.'; const u = Number(b.u);
  g.inv = g.inv.filter(i => i.u !== u); const B = byUid(u); if (B) { B.ginv = (B.ginv || []).filter(i => i.g !== g.id); ENV.dirty(B); } return null;
}
function decline(A, b) { A.ginv = (A.ginv || []).filter(i => i.g !== Number(b.g)); const g = guildById(b.g); if (g) g.inv = g.inv.filter(i => i.u !== A.uid); ENV.dirty(A); return null; }
function join(A, b) {
  if (!isPlayer(A)) return 'Nur Spieler treten Gilden bei.'; if (guildOf(A)) return 'Du bist schon in einer Gilde.';
  const g = guildById(b.g), i = g && g.inv.find(k => k.u === A.uid);
  if (!g || !invOk(i)) { A.ginv = (A.ginv || []).filter(k => k.g !== Number(b.g)); ENV.dirty(A); return 'Diese Einladung gilt nicht mehr.'; }
  if (g.mem.length >= GUILD.max) return 'Die Gilde ist voll.';
  g.inv = g.inv.filter(k => k.u !== A.uid); g.mem.push({ u: A.uid, nm: A.name, r: 'M', c: 0, v: 1, t: M.t }); A.gd = g.id; A.ginv = [];
  logTo(g.log, `${A.name} tritt bei`, GUILD.log); gnote(g, `${A.name} ist der Gilde „${g.nm}“ beigetreten.`, A.uid, 'up'); g.wp.sp0 += spOf(A).p; refreshPts(g);
  note(A, `Willkommen in der Gilde „${g.nm}“ [${g.tg}]!`, 'tier'); return null;
}

/* ---------- Austritt, Rauswurf, Rollen, Auflösung ---------- */
// Einlage bei Austritt und Rauswurf auszahlen: volle Einzahlung; reicht die Kasse nicht für alle, anteilig (wie bei der Auflösung)
function refund(g, m) {
  const c = Math.max(0, m.c), sum = g.mem.reduce((s, k) => s + Math.max(0, k.c), 0), X = sum > 0 ? r2(Math.min(g.cash, g.cash >= sum ? c : g.cash * c / sum)) : 0, B = byUid(m.u);
  if (!B || !(X > 0.005)) return 0;
  flow(g, () => { g.cash = r2(g.cash - X); m.c = 0; }); g.wp.dep = r2(g.wp.dep - X); neutral(B, X, 'guild', `Gildenkasse ${g.nm}: Einlage zurück`); logTo(g.log, `${m.nm} erhält die Einlage zurück (${fmtE(X, 0)})`, GUILD.log); return X;
}
function removeMember(g, u) {
  g.mem = g.mem.filter(m => String(m.u) !== String(u)); const B = byUid(u); if (B) { B.gd = 0; ENV.dirty(B); }
  if (g.mem.length && !g.mem.some(m => m.r === 'L')) { const n = g.mem.slice().sort((a, b) => (a.r === 'O' ? 0 : 1) - (b.r === 'O' ? 0 : 1) || b.c - a.c || a.t - b.t)[0]; n.r = 'L'; g.lead = n.u; logTo(g.log, `${n.nm} übernimmt die Leitung`, GUILD.log); note(byUid(n.u), `Du leitest jetzt die Gilde „${g.nm}“.`, 'tier'); }
  g.wp.sp0 = Math.min(g.wp.sp0, spSum(g));
}
function leave(A) {
  const g = guildOf(A); if (!g) { A.gd = 0; return 'Du bist in keiner Gilde.'; }
  if (g.mem.length === 1) return disband(A);
  const X = refund(g, memberOf(g, A.uid)); removeMember(g, A.uid); logTo(g.log, `${A.name} verlässt die Gilde`, GUILD.log); gnote(g, `${A.name} hat die Gilde „${g.nm}“ verlassen.`, A.uid); refreshPts(g);
  note(A, `Du hast die Gilde „${g.nm}“ verlassen.${X > 0 ? ` Deine Einlage von ${fmtE(X, 0)} ist zurück auf deinem Konto.` : ''}`); return null;
}
function kick(A, b) {
  const g = guildOf(A); if (!g || !isOff(g, A)) return 'Nur Leiter und Offiziere.'; const m = memberOf(g, b.u); if (!m) return 'Mitglied nicht gefunden.';
  if (m.r === 'L' || (m.r === 'O' && !isLead(g, A))) return 'Dieses Mitglied kannst du nicht entfernen.';
  const nm = m.nm, X = refund(g, m); removeMember(g, m.u); logTo(g.log, `${nm} wird von ${A.name} entfernt`, GUILD.log); note(byUid(b.u), `Du wurdest aus der Gilde „${g.nm}“ entfernt.${X > 0 ? ` Deine Einlage von ${fmtE(X, 0)} ist zurück auf deinem Konto.` : ''}`, 'dn'); refreshPts(g); return null;
}
function role(A, b) {
  const g = guildOf(A); if (!g || !isLead(g, A)) return 'Nur der Leiter vergibt Rollen.'; const m = memberOf(g, b.u); if (!m || m.u === A.uid) return 'Mitglied nicht gefunden.';
  const r = String(b.r); if (!['O', 'M', 'L'].includes(r)) return 'Ungültige Rolle.';
  if (r === 'L') { const me = memberOf(g, A.uid); me.r = 'O'; m.r = 'L'; g.lead = m.u; logTo(g.log, `${A.name} übergibt die Leitung an ${m.nm}`, GUILD.log); note(byUid(m.u), `Du leitest jetzt die Gilde „${g.nm}“.`, 'tier'); }
  else { m.r = r; logTo(g.log, `${m.nm} ist jetzt ${ROLE[r]}`, GUILD.log); note(byUid(m.u), `Du bist jetzt ${ROLE[r]} der Gilde „${g.nm}“.`, 'up'); }
  return null;
}
function setText(A, b) { const g = guildOf(A); if (!g || !isOff(g, A)) return 'Nur Leiter und Offiziere.'; g.tx = clean(b.tx, GUILD.tx); return null; }
function disband(A) {
  const g = guildOf(A); if (!g || !isLead(g, A)) return 'Nur der Leiter löst die Gilde auf.';
  // Kasse nach Einzahlungen an die Mitglieder zurück (Rest gleichmäßig); neutrale Flüsse
  const pos = g.mem.map(m => Math.max(0, m.c)), sum = pos.reduce((s, v) => s + v, 0), cash = g.cash; flow(g, () => { g.cash = 0; for (const m of g.mem) m.c = 0; });
  g.mem.forEach((m, i) => { const sh = sum > 0 ? (cash >= sum ? pos[i] + (cash - sum) / g.mem.length : pos[i] * cash / sum) : cash / g.mem.length, B = byUid(m.u); if (B && sh > 0.005) { neutral(B, r2(sh), 'guild', `Gildenkasse ${g.nm}: Auflösung`); ENV.note(B, `Die Gilde „${g.nm}“ wurde aufgelöst. Dein Anteil an der Kasse: ${fmtE(sh, 0)}.`, '', 'info'); } if (B) { B.gd = 0; ENV.dirty(B); } });
  for (const i of g.inv) { const B = byUid(i.u); if (B) { B.ginv = (B.ginv || []).filter(k => k.g !== g.id); ENV.dirty(B); } }
  const D = GD(); D.list = D.list.filter(k => k !== g); return null;
}

/* ---------- Kasse ---------- */
function deposit(A, b) {
  const g = guildOf(A); if (!g) return 'Du bist in keiner Gilde.'; const amt = r2(Number(b.amt));
  if (!(amt >= GUILD.minDep)) return `Mindestens ${fmtE(GUILD.minDep, 0)}.`; if (!can(A, amt)) return 'Nicht genug freies Guthaben.';
  neutral(A, -amt, 'guild', `Einzahlung Gildenkasse ${g.nm}`); const m = memberOf(g, A.uid); flow(g, () => { g.cash = r2(g.cash + amt); m.c = r2(m.c + amt); }); g.wp.dep = r2(g.wp.dep + amt);
  logTo(g.log, `${A.name} zahlt ${fmtE(amt, 0)} ein`, GUILD.log); checkGoals(g); ENV.dirty(A); return null;
}
// Auszahlungslimit: Mitglieder bis zu ihrem eigenen Guthaben, Offiziere zusätzlich 10 % der Kasse je Tag, der Leiter alles.
// Alles über das eigene Guthaben hinaus („Fremdgeld“) zählt zum Überweisungslimit des Empfängers und kostet 1 % Gebühr.
export function wdLimit(g, A) {
  const m = memberOf(g, A.uid); if (!m) return { max: 0, own: 0 };
  const own = Math.max(0, Math.min(m.c, g.cash)); let ext = 0;
  if (m.r === 'L') ext = g.cash - own; else if (m.r === 'O') { const d = dayStart(M.t), used = g.od && g.od.d === d ? g.od.s : 0; ext = Math.max(0, Math.min(g.cash - own, GUILD.offDay * g.cash - used)); }
  const f = xfDay(A), cap = r2(Math.max(XFER.min, totals(A).total * XFER.cap)), left = Math.max(0, Math.min(cap - f.sum, f.n >= XFER.n ? 0 : Infinity));
  return { own, ext: Math.min(ext, left), max: own + Math.min(ext, left), left };
}
function withdraw(A, b) {
  const g = guildOf(A); if (!g) return 'Du bist in keiner Gilde.'; const m = memberOf(g, A.uid), amt = r2(Number(b.amt));
  if (!(amt > 0)) return 'Ungültiger Betrag.'; if (amt > g.cash + 1e-6) return 'So viel liegt nicht in der Kasse.';
  const L = wdLimit(g, A); if (amt > L.max + 1e-6) return `Du darfst höchstens ${fmtE(L.max, 0)} entnehmen (dein Guthaben ${fmtE(L.own, 0)}${m.r === 'M' ? '' : `, dazu ${fmtE(L.ext, 0)} Fremdgeld`}).`;
  const own = Math.min(amt, L.own), ext = r2(amt - own), fee = r2(ext * XFER.fee);
  if (ext > 0) { const f = xfDay(A); f.sum = r2(f.sum + ext); f.n++; if (m.r === 'O') { const d = dayStart(M.t); g.od = g.od && g.od.d === d ? g.od : { d, s: 0 }; g.od.s = r2(g.od.s + ext); } }
  flow(g, () => { g.cash = r2(g.cash - amt); m.c = r2(m.c - own); }); g.wp.dep = r2(g.wp.dep - own); neutral(A, r2(amt - fee), 'guild', `Entnahme Gildenkasse ${g.nm}`); if (fee > 0 && ENV.collect) ENV.collect(fee);
  logTo(g.log, `${A.name} entnimmt ${fmtE(amt, 0)}${ext > 0 ? ` (davon ${fmtE(ext, 0)} Fremdgeld)` : ''}`, GUILD.log); ENV.dirty(A); return null;
}

Object.assign(MP_ACTS, { gfound: foundGuild, ginv: invite, guninv: uninvite, gdecl: decline, gjoin: join, gleave: leave, gkick: kick, grole: role, gtext: setText, gdis: disband, gdep: deposit, gwd: withdraw });
export const guildRank = () => (M.mp && M.mp.gd ? M.mp.gd.list : []).slice().sort((a, b) => b.pts - a.pts || b.cash - a.cash);
// Kleines Profil-Abzeichen für Pulse: Gilde mit Punkten und Aufsichts-Status (nur Anzeige, HTML bereits maskiert)
const ESC = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export function mpBadge(A) {
  const g = guildOf(A), w = A && A.mx && A.mx.w; if (!g && !(w && w.s >= 15)) return '';
  return `<p class="small fg2" style="margin:8px 0 0">${g ? `Gilde <b>${ESC(g.nm)}</b> [${ESC(g.tg)}] · ${Math.round(g.pts)} Gilden-Punkte` : ''}${g && w && w.s >= 15 ? ' · ' : ''}${w && w.s >= 15 ? `Insider-Aufsicht: ${w.s >= 40 ? 'im Visier' : 'erhöht'}` : ''}</p>`;
}
