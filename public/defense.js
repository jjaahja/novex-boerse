// NOVEX Börse – Übernahme-Abwehr. Zwei Schauplätze:
// 1) Börsennotierte Ziele: Wer mindestens 5 % hält (oder das Unternehmen beherrscht), kann sich gegen ein laufendes Angebot wehren:
//    Giftpille (hebt die geheime Mindestprämie), Weißer Ritter (Mitspieler hält still und stützt), Eigenanteil-Rückkauf (kauft Streubesitz weg, mit Aufschlag).
//    Dazu taucht manchmal ein KI-Gegenbieter auf – der Bieter kann nachbessern (Aufschlag), sonst scheitert das Angebot.
//    Eingriffe in ma.js sind klein und laufen über ENV.defense (bid/onBid/settle/noTender).
// 2) Firmen in Spielerhand (A.pe): feindliches Angebot eines Mitspielers mit Frist (3 Tage) und Aufschlag (bis zu 2 Nachbesserungen).
//    Der Eigentümer nimmt an, lehnt ab oder aktiviert eine Giftpille für die Firma (Angebote unter 30 % Prämie scheitern dann).
// Öffentlich: M.mp.df = { seq, pill, kn, np, ho, pp, cd, log }.
import { M, ENV, hook, I, addNews, book, logHist, coValue, roundQty, buyRoom, fmt, fmtE, fmtQty, DAY, r2, clamp, setWhy, recomputeDerived } from './engine.js';
import { holdersOf, npcFloat, ctrlOf } from './holders.js';
import { quoteBid, shareOf, sectorControl, SECTOR_CAP } from './ma.js';
import { BID_MIN_SHARE } from './data.js';
import { MP_ACTS, mpPub, mpSec, byName, byUid, isPlayer, neutral, charge, scaled, can, logTo } from './mp.js';

export const DEF = { minShare: BID_MIN_SHARE, pillDays: 14, pillCool: 30 * DAY, pillAdd: 0.12, pillPct: 0.005, pillFloor: 200000, pillCap: 5e7,
  knInv: 7 * DAY, knDays: 14, knBase: 0.03, knMax: 0.08, knFeePct: 0.01, buyMin: 0.005, buyMax: 0.05, buyPrem: 0.05, buyFee: 0.001, npcP: [0.4, 0.22], npcUp: [0.02, 0.1],
  hoDays: 3, hoMin: 0.1, hoMax: 1, hoFee: 0.005, hoUp: 2, hoCool: 7 * DAY, hoPill: 0.3, hoPillPct: 0.01, hoPillFloor: 100000, hoPillDays: 14, hoSale: 0.01 };
export const NPC_RIVALS = ['Nordkap Capital', 'Helvetia Equity', 'Orion Partners', 'Sundgau Holding', 'Bosporus Invest', 'Adler Kapital'];
const DF = () => { const m = mpPub(); if (!m.df) m.df = {}; const d = m.df; if (!d.seq) d.seq = 1; for (const k of ['pill', 'kn', 'np', 'pp', 'cd']) if (!d[k]) d[k] = {}; if (!d.ho) d.ho = []; if (!d.log) d.log = []; return d; };
hook('init', () => { DF(); });
const listed = x => !!x && x.cls === 'stock' && !x.delisted && M.ids.includes(x.id) && (x.hold === undefined || x.hold === null);
const grp = A => (ENV.group ? ENV.group(A) : [A]);
export const dfStake = (A, x) => { let q = 0; for (const B of grp(A)) if (B.pos && B.pos[x.id]) q += B.pos[x.id].qty; return x.shares > 0 ? q / x.shares : 0; };
export const isDefender = (A, x) => !!A && !!x && (dfStake(A, x) >= DEF.minShare - 1e-9 || (ctrlOf(x) && String(ctrlOf(x).uid) === String(A.uid)));
export const bidOn = x => (M.ma && M.ma.bids || []).find(b => b.id === x.id) || null;
const note = (A, msg, tone) => { if (A) { ENV.note(A, msg, tone || '', 'info'); ENV.dirty(A); } };
export const pillOn = id => { const p = DF().pill[id]; return p && M.t < p.t1 ? p : null; };
export const knightOn = id => { const k = DF().kn[id]; return k && k.st === 'on' && M.t < k.t1 ? k : null; };
export const dfLevel = x => { const p = pillOn(x.id), k = knightOn(x.id); let add = p ? DEF.pillAdd : 0; if (k) { const K = byUid(k.k); add += DEF.knBase + (K ? Math.min(DEF.knMax - DEF.knBase, 2.5 * shareOf(K, x)) : 0); } return add; };

/* ---------- Börsennotierte Ziele ---------- */
function pillAct(A, b) {
  const x = I(String(b.id)), D = DF(); if (!listed(x)) return 'Dieses Unternehmen ist nicht (mehr) an der Börse.';
  if (!isDefender(A, x)) return `Dafür brauchst du mindestens ${fmt(DEF.minShare * 100, 0)} % der Aktien oder die Kontrolle über ${x.name}.`;
  if (pillOn(x.id)) return 'Für dieses Unternehmen läuft schon eine Giftpille.';
  if (D.cd['p' + x.id] > M.t) return 'Nach einer Giftpille gilt eine Sperre von 30 Tagen.';
  const stakeV = dfStake(A, x) * x.shares * x.price, cost = r2(Math.min(DEF.pillCap, Math.max(DEF.pillFloor, DEF.pillPct * stakeV)));
  if (!can(A, cost)) return `Die Giftpille kostet ${fmtE(cost, 0)} (Anwälte, Hauptversammlung).`;
  charge(A, cost, 'fee', `Giftpille ${x.name}`);
  D.pill[x.id] = { by: A.uid, nm: A.name, t0: M.t, t1: M.t + DEF.pillDays * DAY, cost }; D.cd['p' + x.id] = M.t + DEF.pillCool;
  logTo(D.log, `Giftpille bei ${x.name} (${A.name})`);
  addNews(`Giftpille bei ${x.name}: Großaktionär ${A.name} wehrt sich vorsorglich`, 0, [x.id], { cat: 'ma', sub: `Neue Aktien zu Vorzugskonditionen würden einen Bieter verwässern. Ein Übernahmeangebot muss in den nächsten ${DEF.pillDays} Tagen deutlich höher ausfallen, damit die Aktionäre zustimmen.` });
  note(A, `Giftpille für ${x.name} aktiv (${DEF.pillDays} Tage, Kosten ${fmtE(cost, 0)}). Die Mindestprämie eines Bieters steigt um etwa ${fmt(DEF.pillAdd * 100, 0)} Prozentpunkte.`, 'up'); return null;
}
function knightInvite(A, b) {
  const x = I(String(b.id)), D = DF(); if (!listed(x)) return 'Dieses Unternehmen ist nicht (mehr) an der Börse.';
  if (!isDefender(A, x)) return `Dafür brauchst du mindestens ${fmt(DEF.minShare * 100, 0)} % der Aktien oder die Kontrolle über ${x.name}.`;
  const B = byName(b.name); if (!B || B.uid === A.uid) return 'Mitspieler nicht gefunden.';
  const k = D.kn[x.id]; if (k && ((k.st === 'inv' && M.t < k.t1) || knightOn(x.id))) return 'Für dieses Unternehmen gibt es schon einen Weißen Ritter (oder eine offene Anfrage).';
  const bid = bidOn(x); if (bid && String(bid.uid) === String(B.uid)) return 'Der Bieter kann nicht dein Weißer Ritter sein.';
  const stakeV = dfStake(A, x) * x.shares * x.price, fee = r2(Number(b.fee) || 0);
  if (fee < 0 || fee > DEF.knFeePct * stakeV) return `Die Prämie für den Ritter darf höchstens ${fmtE(DEF.knFeePct * stakeV, 0)} betragen (1 % deines Pakets).`;
  D.kn[x.id] = { d: A.uid, dn: A.name, k: B.uid, kn: B.name, fee, st: 'inv', t0: M.t, t1: M.t + DEF.knInv };
  note(B, `${A.name} bittet dich, bei ${x.name} als Weißer Ritter zu helfen: Du hältst deine Aktien ${DEF.knDays} Tage still (kein Andienen) und erhältst ${fmtE(fee, 0)}. Antwort unter „Machtspiele → Abwehr“.`, 'up'); note(A, `Anfrage an ${B.name} verschickt.`); return null;
}
function knightAnswer(A, b) {
  const x = I(String(b.id)), D = DF(), k = D.kn[String(b.id)]; if (!k || k.st !== 'inv' || String(k.k) !== String(A.uid) || M.t >= k.t1) return 'Diese Anfrage gibt es nicht mehr.';
  const Def = byUid(k.d);
  if (!b.ok) { delete D.kn[k.d && String(b.id)]; note(Def, `${A.name} lehnt die Rolle als Weißer Ritter bei ${x ? x.name : b.id} ab.`); return null; }
  if (!Def || !can(Def, k.fee)) { delete D.kn[String(b.id)]; return 'Der Aktionär kann die Prämie nicht mehr zahlen – die Anfrage ist erloschen.'; }
  if (k.fee > 0) { const f = r2(k.fee * 0.01); neutral(Def, -k.fee, 'ma', `Prämie Weißer Ritter ${x ? x.name : ''}`); neutral(A, r2(k.fee - f), 'ma', `Prämie als Weißer Ritter ${x ? x.name : ''}`); if (ENV.collect) ENV.collect(f); }
  k.st = 'on'; k.t1 = M.t + DEF.knDays * DAY; k.q0 = A.pos[x.id] ? A.pos[x.id].qty : 0; logTo(D.log, `Weißer Ritter ${A.name} für ${x.name}`);
  addNews(`Weißer Ritter bei ${x.name}: ${A.name} stellt sich an die Seite von ${k.dn}`, 0, [x.id], { cat: 'ma', sub: `Beide Aktionäre halten still. Ein Bieter braucht mehr Prämie, um die übrigen Aktionäre zu überzeugen.` });
  note(Def, `${A.name} ist jetzt dein Weißer Ritter bei ${x.name}.`, 'up'); note(A, `Du bist Weißer Ritter bei ${x.name}: ${DEF.knDays} Tage kein Andienen.`, 'up'); return null;
}
function buyback(A, b) {
  const x = I(String(b.id)); if (!listed(x)) return 'Dieses Unternehmen ist nicht (mehr) an der Börse.';
  if (!M.isOpen) return 'Aktienrückkäufe gehen zu Börsenzeiten.';
  if (!isDefender(A, x)) return `Dafür brauchst du mindestens ${fmt(DEF.minShare * 100, 0)} % der Aktien oder die Kontrolle über ${x.name}.`;
  if (!bidOn(x) && !pillOn(x.id)) return 'Ein Eigenanteil-Rückkauf ist nur in der Abwehr erlaubt: bei einem laufenden Angebot oder mit aktiver Giftpille.';
  const pct = Number(b.pct) / 100; if (!(pct >= DEF.buyMin - 1e-9 && pct <= DEF.buyMax + 1e-9)) return `Kaufe ${fmt(DEF.buyMin * 100, 1)} bis ${fmt(DEF.buyMax * 100, 0)} % der Aktien.`;
  const fl = npcFloat(x), q = roundQty(x, pct * x.shares); if (!(q > 0)) return 'Zu wenig Stückzahl.';
  if (q > 0.5 * fl) return `Im Streubesitz sind nur ${fmtQty(x, fl)} Aktien frei – höchstens die Hälfte davon lässt sich aufkaufen.`;
  if (q > buyRoom(A, x)) return 'So viele Aktien sind für dich nicht mehr kaufbar.';
  const px = r2(x.price * (1 + DEF.buyPrem)), amt = r2(q * px), fee = r2(amt * DEF.buyFee);
  if (!can(A, amt + fee)) return `Der Rückkauf kostet ${fmtE(amt + fee, 0)} (Kurs plus ${fmt(DEF.buyPrem * 100, 0)} % Aufschlag).`;
  A.cash -= amt; book(A, 'ma', -amt, `Abwehrkauf ${x.name}`); charge(A, fee, 'fee', `Gebühr Abwehrkauf ${x.name}`);
  const p = A.pos[x.id] || (A.pos[x.id] = { qty: 0, cost: 0, t0: M.t }); p.qty = +(p.qty + q).toFixed(6); p.cost += amt + fee;
  const j = Math.min(0.03, 0.6 * pct); x.f *= Math.exp(j); x.price = x.f * Math.exp(x.tr || 0); setWhy(x, `+${fmt(j * 100, 1)} % durch Abwehrkäufe von ${A.name}`, j); recomputeDerived();
  logHist(A, { t: M.t, id: x.id, nm: x.name, side: 'Abwehrkauf', q, px, amt, fee, pnl: null });
  addNews(`${x.name}: ${A.name} stockt auf ${fmt(shareOf(A, x) * 100, 1)} % auf`, 0, [x.id], { cat: 'ma', sub: `Kauf von ${fmt(pct * 100, 1)} % der Aktien mit ${fmt(DEF.buyPrem * 100, 0)} % Aufschlag – der Streubesitz schrumpft, ein Angebot hat weniger Aktien zum Einsammeln.` });
  note(A, `${fmtQty(x, q)} ${x.name} zu ${fmt(px, 2)} € gekauft (${fmtE(amt, 0)}). Du hältst jetzt ${fmt(shareOf(A, x) * 100, 2)} %.`, 'up'); ENV.dirty(A); return null;
}
// Bieter: Angebot nachbessern (Aufschlag), z. B. gegen einen KI-Gegenbieter
function raise(A, b) {
  const x = I(String(b.id)), bid = x && (M.ma.bids || []).find(k => k.id === x.id && String(k.uid) === String(A.uid)); if (!bid) return 'Du hast kein laufendes Angebot für dieses Unternehmen.';
  const prem = Number(b.prem) / 100; if (!(prem > bid.prem + 1e-6 && prem <= 0.8)) return `Neue Prämie: mehr als ${fmt(bid.prem * 100, 1)} % und höchstens 80 %.`;
  const q = quoteBid(A, x, prem, bid.lbo); if (!q.ok) return `Finanzierung reicht nicht: Du brauchst ${fmtE(q.need, 0)}.`;
  const D = DF(), np = D.np[x.id]; bid.prem = prem; bid.P = q.P; bid.lbo = q.lbo;
  addNews(`${A.name} erhöht das Angebot für ${x.name} auf ${fmt(q.P, 2)} € je Aktie`, 1, [x.id], { cat: 'ma', sub: `Nachbesserung auf ${fmt(prem * 100, 0)} % Prämie.${np && q.P >= np.P ? ` Damit liegt das Angebot vor dem Gegenbieter ${np.nm}.` : ''}` });
  if (np && q.P >= np.P) delete D.np[x.id];
  for (const h of holdersOf(x, A)) if (h.B && !h.bank) note(h.B, `${A.name} bessert das Angebot für ${x.name} auf ${fmt(q.P, 2)} € nach.`, 'up');
  note(A, `Angebot für ${x.name} auf ${fmt(q.P, 2)} € (+${fmt(prem * 100, 0)} %) erhöht.`, 'up'); return null;
}

/* ---------- Hooks für ma.js (ENV.defense) ---------- */
const exempt = (id, uid) => { const w = mpSec().wx || (mpSec().wx = {}); (w[id] = w[id] || []).push(String(uid)); };
ENV.defense = {
  // beim Abgeben eines Angebots (vor der Nachricht): Bieter ist für die Aufsicht ausgenommen, Verteidiger erfahren davon, KI-Gegenbieter möglich
  onBid(A, x, P, prem) {
    if (ENV.srv) exempt(x.id, A.uid);
    const D = DF(); let txt = '';
    if (pillOn(x.id)) txt += ` Achtung: Hier läuft eine Giftpille (+${fmt(DEF.pillAdd * 100, 0)} Prozentpunkte Mindestprämie).`;
    if (knightOn(x.id)) txt += ' Ein Weißer Ritter stützt die Verteidiger.';
    if (txt) ENV.note(A, `Übernahme ${x.name}:${txt}`, '', 'info');
    for (const h of holdersOf(x, A)) if (h.B && !h.bank && isDefender(h.B, x)) note(h.B, `Verteidigungsfenster: ${A.name} bietet ${fmt(P, 2)} € (+${fmt(prem * 100, 0)} %) für ${x.name}. Du hältst ${fmt(dfStake(h.B, x) * 100, 1)} % – bis zur nächsten Börseneröffnung kannst du dich unter „Machtspiele → Abwehr“ wehren.`, 'dn');
    delete D.np[x.id];
    const pr = prem < 0.2 ? DEF.npcP[0] : DEF.npcP[1];
    if (Math.random() < pr + (pillOn(x.id) ? 0.1 : 0)) {
      const np = { P: r2(P * (1 + DEF.npcUp[0] + Math.random() * (DEF.npcUp[1] - DEF.npcUp[0]))), nm: NPC_RIVALS[Math.floor(Math.random() * NPC_RIVALS.length)], t: M.t }; D.np[x.id] = np;
      addNews(`${np.nm} erwägt Gegenangebot für ${x.name}`, 0, [x.id], { cat: 'ma', sub: `Marktteilnehmer rechnen mit etwa ${fmt(np.P, 2)} € je Aktie. Der Bieter kann nachbessern, sonst scheitert sein Angebot.` });
      ENV.note(A, `Konkurrenz bei ${x.name}: ${np.nm} erwägt etwa ${fmt(np.P, 2)} € je Aktie. Besser nach („Machtspiele → Abwehr“), sonst scheitert dein Angebot.`, 'dn', 'info'); ENV.dirty(A);
    }
  },
  // bei der Auswertung zur Börseneröffnung: Aufschlag auf die geheime Mindestprämie oder Abbruch durch einen Gegenbieter
  settle(b, x) {
    const D = DF(), np = D.np[x.id]; delete D.np[x.id];
    const add = dfLevel(x);
    if (np && np.P > b.P * 1.0001) return { add, block: `${np.nm} hat mit ${fmt(np.P, 2)} € je Aktie überboten (Angebot: ${fmt(b.P, 2)} €). Die Aktionäre entscheiden sich für das höhere Angebot.` };
    return { add, block: null };
  },
  // Weißer Ritter darf nicht andienen
  noTender(B, x) { const k = knightOn(x.id); return k && String(k.k) === String(B.uid) ? `Du bist Weißer Ritter bei ${x.name} und hast Stillhalten zugesagt (bis ${new Date(k.t1).toISOString().slice(8, 10)}.${new Date(k.t1).toISOString().slice(5, 7)}.).` : null; },
  pillOn
};

/* ---------- Firmen in Spielerhand (A.pe): feindliches Angebot ---------- */
export const hoKey = (uid, id) => uid + ':' + id;
export const hoPillOn = (T, id) => { const t = DF().pp[hoKey(T.uid, id)]; return t && M.t < t ? t : 0; };
const hoNeedPrem = (T, id) => hoPillOn(T, id) ? DEF.hoPill : DEF.hoMin;
function hoOffer(A, b) {
  if (!isPlayer(A)) return 'Nur Spieler bieten für Firmen.';
  const D = DF(), T = byName(b.to); if (!T || T.uid === A.uid) return 'Mitspieler nicht gefunden.';
  const co = (T.pe || []).find(c => c.id === String(b.co)); if (!co) return 'Diese Firma gehört dem Mitspieler nicht.';
  const prem = Number(b.prem) / 100; if (!(prem >= DEF.hoMin - 1e-9 && prem <= DEF.hoMax + 1e-9)) return `Prämie: ${fmt(DEF.hoMin * 100, 0)} bis ${fmt(DEF.hoMax * 100, 0)} % auf den Firmenwert.`;
  const need = hoNeedPrem(T, co.id); if (prem < need - 1e-9) return `${T.name} hat eine Giftpille für ${co.name}: mindestens ${fmt(need * 100, 0)} % Prämie nötig.`;
  if (D.ho.some(o => o.f === A.uid)) return 'Du hast schon ein laufendes feindliches Angebot.'; if (D.ho.some(o => o.t === T.uid && o.c === co.id)) return 'Für diese Firma läuft schon ein Angebot.';
  if (D.cd[hoKey(A.uid, co.id)] > M.t) return 'Nach einer Ablehnung musst du eine Woche warten.';
  const V = coValue(co); if (!(V > 0)) return 'Die Firma hat keinen positiven Wert.';
  if (sectorControl(A, co.sector, co.rev) > SECTOR_CAP) return `Kartellgrenze: Mit ${co.name} würdest du mehr als ${fmt(SECTOR_CAP * 100, 0)} % des Sektorumsatzes kontrollieren.`;
  const P = r2(V * (1 + prem)), fee = r2(P * DEF.hoFee); if (!can(A, P + fee)) return `Du brauchst ${fmtE(P + fee, 0)} freies Guthaben (Preis ${fmtE(P, 0)} plus ${fmt(DEF.hoFee * 100, 1)} % Beratung).`;
  charge(A, fee, 'fee', `Beratung Übernahmeangebot ${co.name}`);
  D.ho.push({ id: D.seq++, f: A.uid, fn: A.name, t: T.uid, tn: T.name, c: co.id, cn: co.name, V: r2(V), P, prem, t0: M.t, t1: M.t + DEF.hoDays * DAY, up: 0 });
  note(T, `Feindliches Angebot: ${A.name} bietet ${fmtE(P, 0)} (+${fmt(prem * 100, 0)} % auf den Firmenwert ${fmtE(V, 0)}) für ${co.name}. Frist ${DEF.hoDays} Tage – annehmen, ablehnen oder Giftpille unter „Machtspiele → Abwehr“.`, 'dn');
  note(A, `Angebot für ${co.name} (${T.name}) abgegeben: ${fmtE(P, 0)}, Frist ${DEF.hoDays} Tage.`, 'up'); return null;
}
function hoDrop(o, why, notify) { const D = DF(); D.ho = D.ho.filter(k => k !== o); if (notify) { note(byUid(o.f), `Angebot für ${o.cn}: ${why}`, ''); note(byUid(o.t), `Angebot von ${o.fn} für ${o.cn}: ${why}`, ''); } }
function hoUp(A, b) {
  const D = DF(), o = D.ho.find(k => k.id === Number(b.id) && k.f === A.uid); if (!o) return 'Angebot nicht gefunden.'; const T = byUid(o.t), co = T && (T.pe || []).find(c => c.id === o.c); if (!co) { hoDrop(o, 'Die Firma gibt es nicht mehr.', true); return null; }
  if (o.up >= DEF.hoUp) return `Höchstens ${DEF.hoUp} Nachbesserungen.`; const prem = Number(b.prem) / 100; if (!(prem > o.prem + 1e-6 && prem <= DEF.hoMax)) return `Neue Prämie: mehr als ${fmt(o.prem * 100, 0)} % und höchstens ${fmt(DEF.hoMax * 100, 0)} %.`;
  const V = coValue(co), P = r2(V * (1 + prem)); if (!can(A, P)) return `Du brauchst ${fmtE(P, 0)} freies Guthaben.`;
  Object.assign(o, { prem, P, V: r2(V), up: o.up + 1, t1: Math.min(o.t1 + DAY, o.t0 + (DEF.hoDays + DEF.hoUp) * DAY) });
  note(T, `${A.name} erhöht das Angebot für ${co.name} auf ${fmtE(P, 0)} (+${fmt(prem * 100, 0)} %). Frist verlängert.`, 'dn'); note(A, `Angebot auf ${fmtE(P, 0)} erhöht.`, 'up'); return null;
}
function hoWithdraw(A, b) { const o = DF().ho.find(k => k.id === Number(b.id) && k.f === A.uid); if (!o) return 'Angebot nicht gefunden.'; hoDrop(o, 'Der Bieter hat das Angebot zurückgezogen.', true); return null; }
function hoAnswer(A, b) {
  const D = DF(), o = D.ho.find(k => k.id === Number(b.id) && k.t === A.uid); if (!o) return 'Angebot nicht gefunden.'; if (M.t >= o.t1) { hoDrop(o, 'Die Frist ist abgelaufen.', true); return 'Die Frist ist abgelaufen.'; }
  const F = byUid(o.f), co = (A.pe || []).find(c => c.id === o.c); if (!F || !co) { hoDrop(o, 'Die Firma oder der Bieter gibt es nicht mehr.', true); return null; }
  if (!b.ok) { D.cd[hoKey(F.uid, co.id)] = M.t + DEF.hoCool; hoDrop(o, `${A.name} lehnt ab.`, true); return null; }
  const P = o.P; if (!can(F, P)) { D.cd[hoKey(F.uid, co.id)] = M.t + DEF.hoCool; hoDrop(o, 'Der Bieter kann nicht mehr zahlen – das Angebot erlischt.', true); return null; }
  if (sectorControl(F, co.sector, co.rev) > SECTOR_CAP) { hoDrop(o, 'Die Kartellbehörde untersagt den Kauf.', true); return null; }
  const fee = r2(P * DEF.hoSale), net = r2(P - fee), pnl = r2(net - (co.cost || 0));
  A.pe.splice(A.pe.indexOf(co), 1); A.cash += net; A.realized += pnl; book(A, 'pnl', pnl, `Verkauf ${co.name} an ${F.name}`); if (ENV.fee) ENV.fee(fee);
  F.cash -= P; book(F, 'ma', -P, `Kauf ${co.name} von ${A.name}`); co.cost = P; co.P = P / co.shares; F.pe.push(co);
  for (const [X, nm, s, a] of [[A, co.name, 'Firmenverkauf', net], [F, co.name, 'Firmenkauf', -P]]) logHist(X, { t: M.t, id: co.id, nm, side: s, q: 1, px: Math.abs(a), amt: a, fee: X === A ? fee : 0, pnl: X === A ? pnl : null });
  logTo(D.log, `${co.name}: ${A.name} → ${F.name} (${fmtE(P, 0)})`); hoDrop(o, 'angenommen', false);
  addNews(`${F.name} übernimmt ${co.name} von ${A.name}`, 0, [], { cat: 'ma', sub: `Feindliches Angebot mit ${fmt(o.prem * 100, 0)} % Prämie: ${fmtE(P, 0)} für eine Firma mit Wert ${fmtE(o.V, 0)}.` });
  note(A, `${co.name} verkauft an ${F.name}: ${fmtE(net, 0)} (nach ${fmt(DEF.hoSale * 100, 0)} % Gebühr).`, 'up'); note(F, `Übernahme geglückt: ${co.name} gehört jetzt dir (${fmtE(P, 0)}).`, 'tier'); ENV.event(F, 'takeover', { id: co.id }); return null;
}
function hoPillAct(A, b) {
  const D = DF(), co = (A.pe || []).find(c => c.id === String(b.co)); if (!co) return 'Firma nicht gefunden.'; if (hoPillOn(A, co.id)) return 'Die Giftpille läuft schon.';
  const cost = scaled(A, 0, Math.max(DEF.hoPillFloor, DEF.hoPillPct * coValue(co)), DEF.pillCap); if (!can(A, cost)) return `Die Giftpille kostet ${fmtE(cost, 0)}.`;
  charge(A, cost, 'fee', `Giftpille ${co.name}`); D.pp[hoKey(A.uid, co.id)] = M.t + DEF.hoPillDays * DAY;
  for (const o of [...D.ho]) if (o.t === A.uid && o.c === co.id && o.prem < DEF.hoPill) hoDrop(o, `Giftpille: Mindestprämie ${fmt(DEF.hoPill * 100, 0)} %.`, true);
  note(A, `Giftpille für ${co.name} (${DEF.hoPillDays} Tage): Angebote brauchen mindestens ${fmt(DEF.hoPill * 100, 0)} % Prämie.`, 'up'); return null;
}
// Täglich: abgelaufene Angebote, Pillen, Ritter, Gegenbieter
hook('open', () => {
  const D = M.mp && M.mp.df; if (!D) return;
  if (ENV.srv) D.pe = []; if (ENV.srv) for (const P of ENV.accounts()) if (isPlayer(P)) for (const co of P.pe || []) D.pe.push([P.name, co.id, co.name, co.sector, Math.round(coValue(co))]); // öffentliches Verzeichnis der Spielerfirmen
  for (const o of [...D.ho]) if (M.t >= o.t1) hoDrop(o, 'Die Frist ist abgelaufen – das Angebot verfällt.', true);
  for (const id in D.pill) if (M.t >= D.pill[id].t1) delete D.pill[id];
  for (const id in D.kn) if (M.t >= D.kn[id].t1) { const k = D.kn[id]; if (k.st === 'on') note(byUid(k.d), `Weißer Ritter ${k.kn}: Die Vereinbarung bei ${(M.inst[id] || {}).name || id} ist ausgelaufen.`); delete D.kn[id]; }
  for (const id in D.np) if (!(M.ma.bids || []).some(k => k.id === id)) delete D.np[id];
  for (const k in D.pp) if (M.t >= D.pp[k]) delete D.pp[k];
  for (const k in D.cd) if (D.cd[k] <= M.t) delete D.cd[k];
  const w = M.sec && M.sec.mp && M.sec.mp.wx; if (w) for (const id in w) if (!(M.ma.bids || []).some(k => k.id === id)) delete w[id];
});
Object.assign(MP_ACTS, { dfpill: pillAct, dfkinv: knightInvite, dfkans: knightAnswer, dfbuy: buyback, dfraise: raise, dfhoff: hoOffer, dfhup: hoUp, dfhwd: hoWithdraw, dfhans: hoAnswer, dfhpill: hoPillAct });
