// Machtspiele: Übernahme-Abwehr, Aufsicht & Whistleblower, Aktivisten & Spionage, spielbare Zentralbank (Logik: defense.js, watch.js, activism.js, cb-play.js).
import { S, E, esc, parseNum, act, actions, $ } from '../store.js';
import { openReview } from './order.js';
const { fmt, fmtE, fmtBig, DEF, WATCH, ACT, SPY, CBP } = E;

const TABS = [['abwehr', 'Abwehr'], ['aufsicht', 'Aufsicht'], ['aktivisten', 'Aktivisten & Spionage'], ['zb', 'Zentralbank']];
const big = v => Math.abs(v) >= 1e6 ? fmtBig(v) + ' €' : fmtE(v, 0);
const last = {};
const put = (id, h) => {
  const el = $('#' + id); if (!el || last[id] === h) return; const a = document.activeElement;
  if (a && el.contains(a) && /INPUT|SELECT|TEXTAREA/.test(a.tagName)) return;
  const keep = {}; for (const f of el.querySelectorAll('input[id],select[id]')) keep[f.id] = f.value;
  el.innerHTML = h; last[id] = h; for (const k in keep) { const f = document.getElementById(k); if (f && (f.tagName !== 'SELECT' || [...f.options].some(o => o.value === keep[k]))) f.value = keep[k]; }
};
const val = id => (($('#' + id) || {}).value || '').trim();
const dt = t => E.fDate(t);
const mp = () => E.M.mp || {};
const tab = () => S.UI.pw || 'abwehr';
const lines = rows => `<div class="lines">${rows.join('')}</div>`;
const row = (a, b) => `<div><span>${a}</span><b>${b}</b></div>`;
const bar = (v, c) => `<div class="meter"><i style="width:${Math.min(100, v)}%${c ? ';background:var(--' + c + ')' : ''}"></i></div>`;

export function render() {
  for (const k in last) delete last[k];
  return `<div class="stack" style="gap:20px"><div><h1 class="h1">Machtspiele</h1><p class="lead" style="margin:6px 0 0">Übernahmen abwehren, die Aufsicht im Blick behalten, Aktivisten und Spione – und für ganz Große: die Zentralbank.</p></div>
    <div class="seg" id="pw-tabs"></div><div id="pw-body"></div></div>`;
}
export function update() {
  if (!S.A) return;
  put('pw-tabs', TABS.map(([k, l]) => `<button class="${tab() === k ? 'on' : ''}" data-a="pwtab" data-k="${k}">${l}</button>`).join(''));
  put('pw-body', { abwehr, aufsicht, aktivisten, zb }[tab()](S.A));
}
actions.pwtab = el => { S.UI.pw = el.dataset.k; for (const k in last) delete last[k]; update(); };

/* ---------- Abwehr ---------- */
function abwehr(A) {
  const D = mp().df || { pill: {}, kn: {}, np: {}, ho: [], pp: {}, pe: [] }, my = Object.keys(A.pos).map(E.I).filter(x => x && x.cls === 'stock' && E.isDefender(A, x));
  const myBid = (E.M.ma.bids || []).find(b => String(b.uid) === String(A.uid));
  const ask = Object.entries(D.kn).filter(([, k]) => k.st === 'inv' && k.k === A.uid && E.M.t < k.t1);
  const targets = my.map(x => { const bid = (E.M.ma.bids || []).find(b => b.id === x.id), p = E.pillOn(x.id), k = D.kn[x.id];
    return `<div class="sec" style="padding-block:12px"><div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center"><b>${esc(x.name)}</b><span class="small fg2">Anteil ${fmt(E.dfStake(A, x) * 100, 1)} %${bid ? ` · <b class="dn">Angebot von ${esc(bid.name)}: ${fmt(bid.P, 2)} €</b>` : ''}${D.np[x.id] ? ` · Gegenbieter ${esc(D.np[x.id].nm)}` : ''}</span></div>
      <div class="lines">${row('Giftpille', p ? `aktiv bis ${dt(p.t1)}` : `<button class="btn sm" data-a="pwpill" data-id="${x.id}">Aktivieren</button>`)}${row('Weißer Ritter', k && k.st === 'on' ? `${esc(k.kn)} bis ${dt(k.t1)}` : k ? `Anfrage an ${esc(k.kn)}` : `<input class="inp" id="pw-kn-${x.id}" placeholder="Spieler" style="width:110px"> <input class="inp" id="pw-kf-${x.id}" placeholder="Prämie" style="width:90px"> <button class="btn sm ghost" data-a="pwknight" data-id="${x.id}">Anfragen</button>`)}
      ${row('Eigenanteil-Rückkauf', `<input class="inp" id="pw-by-${x.id}" placeholder="% (0,5–5)" style="width:90px"> <button class="btn sm ghost" data-a="pwbuy" data-id="${x.id}">Kaufen</button>`)}</div></div>`; }).join('');
  const inc = (D.ho || []).filter(o => o.t === A.uid), out = (D.ho || []).filter(o => o.f === A.uid);
  const mine = (A.pe || []);
  const others = (D.pe || []).filter(r => r[0] !== A.name);
  return `<section class="sec" style="border-top:0;padding-top:0"><h2>Abwehr börsennotierter Ziele</h2>
    ${ask.map(([id, k]) => `<div class="alert"><div class="t"><b>Weißer Ritter gesucht: ${esc((E.I(id) || {}).name || id)}</b>${esc(k.dn)} bietet ${fmtE(k.fee, 0)}; du hältst ${E.DEF.knDays} Tage still.</div><div class="btns"><button class="btn sm" data-a="pwkans" data-id="${id}" data-ok="1">Annehmen</button><button class="btn sm ghost" data-a="pwkans" data-id="${id}" data-ok="0">Ablehnen</button></div></div>`).join('')}
    ${myBid ? `<div class="alert"><div class="t"><b>Dein Angebot für ${esc((E.I(myBid.id) || {}).name)}</b>${fmt(myBid.P, 2)} € (+${fmt(myBid.prem * 100, 0)} %)${D.np[myBid.id] ? ` – Gegenbieter ${esc(D.np[myBid.id].nm)} erwägt ${fmt(D.np[myBid.id].P, 2)} €!` : ''}</div><div class="row2"><input class="inp" id="pw-rs" placeholder="neue Prämie %"><button class="btn sm" data-a="pwraise" data-id="${myBid.id}">Nachbessern</button></div></div>` : ''}
    ${targets || '<p class="note">Du hältst an keiner Aktie mindestens 5 % (Voraussetzung für die Verteidigung).</p>'}
    <p class="note">Giftpille: ${fmt(DEF.pillAdd * 100, 0)} Prozentpunkte höhere Mindestprämie für ${DEF.pillDays} Tage. Weißer Ritter hält still und stützt. Rückkauf: Streubesitz mit ${fmt(DEF.buyPrem * 100, 0)} % Aufschlag wegkaufen, nur in der Abwehr. Ein KI-Gegenbieter kann ein Angebot kippen – der Bieter kann nachbessern.</p></section>
  <section class="sec"><h2>Feindliche Angebote auf Spielerfirmen</h2>
    ${inc.map(o => `<div class="alert"><div class="t"><b>${esc(o.fn)} bietet ${fmtE(o.P, 0)} für ${esc(o.cn)}</b>+${fmt(o.prem * 100, 0)} % auf den Firmenwert ${fmtE(o.V, 0)} · Frist bis ${dt(o.t1)}</div><div class="btns"><button class="btn sm" data-a="pwhans" data-id="${o.id}" data-ok="1">Annehmen</button><button class="btn sm ghost" data-a="pwhans" data-id="${o.id}" data-ok="0">Ablehnen</button></div></div>`).join('')}
    ${out.map(o => `<div class="lines">${row(`Dein Angebot: ${esc(o.cn)} (${esc(o.tn)})`, `${fmtE(o.P, 0)} · bis ${dt(o.t1)}`)}</div><div class="row2"><input class="inp" id="pw-hu-${o.id}" placeholder="neue Prämie %"><div class="btns"><button class="btn sm" data-a="pwhup" data-id="${o.id}">Nachbessern (${o.up}/${DEF.hoUp})</button><button class="btn sm ghost" data-a="pwhwd" data-id="${o.id}">Zurückziehen</button></div></div>`).join('')}
    ${mine.length ? `<h3 class="sh">Deine Firmen</h3>${lines(mine.map(c => row(`${esc(c.name)} <span class="small fg2">Wert ${big(E.coValue(c))}</span>`, E.hoPillOn(A, c.id) ? `Giftpille bis ${dt(E.hoPillOn(A, c.id))}` : `<button class="btn sm ghost" data-a="pwhpill" data-co="${esc(c.id)}">Giftpille</button>`)))}` : ''}
    <h3 class="sh">Angebot abgeben</h3>${others.length ? `<div class="row2"><label class="field"><span>Firma</span><select class="inp" id="pw-ho-c">${others.map(r => `<option value="${esc(r[0])}|${esc(r[1])}">${esc(r[2])} (${esc(r[0])}, ${big(r[4])})</option>`).join('')}</select></label><label class="field"><span>Prämie %</span><input class="inp" id="pw-ho-p" value="20"></label><div class="btns" style="align-self:end"><button class="btn sm" data-a="pwhoff">Anbieten</button></div></div>` : '<p class="note">Aktuell besitzen keine Mitspieler übernommenen Firmen.</p>'}
    <p class="note">Frist ${DEF.hoDays} Tage, mindestens ${fmt(DEF.hoMin * 100, 0)} % Prämie (mit Giftpille ${fmt(DEF.hoPill * 100, 0)} %), ${fmt(DEF.hoFee * 100, 1)} % Beratungskosten, bis ${DEF.hoUp} Nachbesserungen. Bezahlt wird erst bei Annahme.</p></section>`;
}
const num = id => parseNum(val(id));
actions.pwpill = el => openReview({ title: 'Giftpille', lines: [['Unternehmen', esc((E.I(el.dataset.id) || {}).name)], ['Wirkung', `+${fmt(DEF.pillAdd * 100, 0)} Prozentpunkte Mindestprämie, ${DEF.pillDays} Tage`], ['Kosten', 'ca. 0,5 % deines Pakets, mind. ' + fmtE(DEF.pillFloor, 0)]], confirm: 'Aktivieren', run: () => act({ type: 'dfpill', id: el.dataset.id }, true) });
actions.pwknight = el => { const id = el.dataset.id; act({ type: 'dfkinv', id, name: val('pw-kn-' + id), fee: num('pw-kf-' + id) || 0 }); };
actions.pwkans = el => act({ type: 'dfkans', id: el.dataset.id, ok: el.dataset.ok === '1' });
actions.pwbuy = el => { const id = el.dataset.id, pct = num('pw-by-' + id); openReview({ title: 'Eigenanteil-Rückkauf', lines: [['Unternehmen', esc((E.I(id) || {}).name)], ['Anteil', fmt(pct, 1) + ' % der Aktien'], ['Aufschlag', fmt(DEF.buyPrem * 100, 0) + ' % auf den Kurs']], confirm: 'Kaufen', run: () => act({ type: 'dfbuy', id, pct }, true) }); };
actions.pwraise = el => act({ type: 'dfraise', id: el.dataset.id, prem: num('pw-rs') });
actions.pwhans = el => act({ type: 'dfhans', id: +el.dataset.id, ok: el.dataset.ok === '1' });
actions.pwhup = el => act({ type: 'dfhup', id: +el.dataset.id, prem: num('pw-hu-' + el.dataset.id) });
actions.pwhwd = el => act({ type: 'dfhwd', id: +el.dataset.id });
actions.pwhpill = el => openReview({ title: 'Giftpille für deine Firma', lines: [['Wirkung', `Angebote brauchen ${fmt(DEF.hoPill * 100, 0)} % Prämie, ${DEF.hoPillDays} Tage`], ['Kosten', `${fmt(DEF.hoPillPct * 100, 0)} % des Firmenwerts, mind. ${fmtE(DEF.hoPillFloor, 0)}`]], confirm: 'Aktivieren', run: () => act({ type: 'dfhpill', co: el.dataset.co }, true) });
actions.pwhoff = () => { const [to, co] = val('pw-ho-c').split('|'), prem = num('pw-ho-p'); openReview({ title: 'Feindliches Angebot', lines: [['Eigentümer', esc(to)], ['Prämie', fmt(prem, 0) + ' % auf den Firmenwert'], ['Beratung', fmt(DEF.hoFee * 100, 1) + ' % des Angebots']], warn: 'Gezahlt wird nur, wenn der Eigentümer annimmt und du dann genug freies Guthaben hast.', confirm: 'Anbieten', run: () => act({ type: 'dfhoff', to, co, prem }, true) }); };

/* ---------- Aufsicht ---------- */
function aufsicht(A) {
  const W = (A.mx && A.mx.w) || { s: 0, c: [], f: 0, fr: 0, ban: 0 }, st = E.secState(W.s), open = W.c.filter(c => c.st === 0), done = W.c.filter(c => c.st > 0);
  return `<section class="sec" style="border-top:0;padding-top:0"><h2>Dein Aufsichts-Score</h2>${lines([row('Status', `<span class="${st[1]}">${st[0]}</span> (${fmt(W.s, 0)} / 120)`), row('Bußgelder bisher', fmtE(W.f, 0)), row('Meldungen unbegründet', `${W.fr || 0}${W.ban > E.M.t ? ' · gesperrt bis ' + dt(W.ban) : ''}`)])}${bar(W.s / 1.2, W.s >= WATCH.s1 ? 'dn' : 'warn')}
    <p class="note">Große Orders in einer Aktie kurz vor einer Ankündigung (Quartalszahlen, Politik, Übernahmen) in genau diese Richtung fallen der Aufsicht auf. Großaktionäre ab 3 % gelten als Insider und wiegen schwerer (Meldeschwellen 3/5/10/25 %). Ab ${WATCH.s1} Punkten droht ein Bußgeld, ab ${WATCH.s2} zusätzlich ${WATCH.halt / 86400000} Tage Handelsstopp. Der Score sinkt täglich um ${WATCH.decay}.</p>
    ${open.length ? `<h3 class="sh">Auffällige Orders (noch nicht entdeckt)</h3>${lines(open.map(c => row(esc(c.nm), `${big(c.a)} vor ${E.fDate(c.t)} · ${fmt(c.e * 100, 1)} %`)))}<p class="note">Die Aufsicht entdeckt Fälle nur mit Wahrscheinlichkeit – ein Mitspieler kann sie aber melden.</p>` : ''}
    ${done.length ? `<h3 class="sh">Bearbeitete Fälle</h3>${lines(done.map(c => row(esc(c.nm), E.fDate(c.t))))}` : ''}</section>
  <section class="sec"><h2>Whistleblower</h2><div class="row2"><label class="field"><span>Spieler</span><input class="inp" id="pw-wb-n" placeholder="Name"></label><label class="field"><span>Aktie (Kürzel)</span><input class="inp" id="pw-wb-i" placeholder="z. B. QNTX"></label><div class="btns" style="align-self:end"><button class="btn sm" data-a="pwwb">Melden</button></div></div>
    <p class="note">Pfand ${fmtE(WATCH.bondMin, 0)} (mind.; ${fmt(WATCH.bond * 100, 1)} % deines Vermögens). Stimmt der Verdacht, bekommst du ${fmt(WATCH.rewardPct * 100, 0)} % des Bußgelds. Stimmt er nicht, ist das Pfand weg – drei Fehlmeldungen sperren dich für eine Woche. Eine Meldung pro Tag.</p></section>`;
}
actions.pwwb = () => { const name = val('pw-wb-n'), id = val('pw-wb-i').toUpperCase(); if (!name || !id) { S.toast('Bitte Spieler und Aktie angeben.', 'dn'); return; } openReview({ title: 'Hinweis an die Aufsicht', lines: [['Spieler', esc(name)], ['Aktie', esc(id)], ['Pfand', 'verfällt bei falschem Verdacht']], confirm: 'Melden', run: () => act({ type: 'wbrep', name, id }, true) }); };

/* ---------- Aktivisten & Spionage ---------- */
function aktivisten(A) {
  const C = (mp().ac || { camps: [] }).camps, mx = A.mx || { cl: 0, spy: [], intel: null }, stocks = Object.keys(A.pos).map(E.I).filter(x => x && x.cls === 'stock' && E.shareOf(A, x) >= ACT.minShare);
  const targets = (S.BOARD || []).filter(p => p.v && p.name !== A.name);
  const it = mx.intel;
  return `<section class="sec" style="border-top:0;padding-top:0"><h2>Aktivisten-Kampagnen</h2>
    ${C.length ? lines(C.map(c => { const x = E.I(c.id), ch = x ? E.campChance(c, x) : 0; return row(`${esc(x ? x.name : c.id)} <span class="small fg2">${esc(c.bn)}: ${esc(ACT.kinds[c.k])} · ${c.sup.length} Mitstreiter · Chance ${fmt(ch * 100, 0)} %</span>`, `bis ${dt(c.t1)} ${c.by !== A.uid && !c.sup.includes(A.uid) ? `<button class="btn sm ghost" data-a="pwjoin" data-n="${c.n}">Anschließen</button>` : ''}`); })) : '<p class="note">Zurzeit läuft keine Kampagne.</p>'}
    ${stocks.length ? `<div class="row2"><label class="field"><span>Aktie (≥ ${fmt(ACT.minShare * 100, 0)} %)</span><select class="inp" id="pw-ac-i">${stocks.map(x => `<option value="${x.id}">${esc(x.name)} (${fmt(E.shareOf(A, x) * 100, 1)} %)</option>`).join('')}</select></label><label class="field"><span>Forderung</span><select class="inp" id="pw-ac-k">${Object.entries(ACT.kinds).map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select></label><div class="btns" style="align-self:end"><button class="btn sm" data-a="pwcamp">Starten</button></div></div>` : '<p class="note">Du brauchst mindestens 1 % an einer Aktie, um eine Kampagne zu starten.</p>'}
    <p class="note">Kosten ab ${fmtE(ACT.costFloor, 0)}, Dauer ${ACT.days} Tage, höchstens ${ACT.max} Kampagnen. Je größer der gemeinsame Anteil, desto besser die Chance; bei Misserfolg fällt der Kurs. Eine Giftpille senkt die Chance.</p></section>
  <section class="sec"><h2>Wirtschaftsspionage</h2>
    ${targets.length ? `<div class="row2"><label class="field"><span>Ziel (Startup)</span><select class="inp" id="pw-sp-t">${targets.map(p => `<option value="${esc(p.name)}">${esc(p.name)} – ${esc(p.v[0])}</option>`).join('')}</select></label><label class="field"><span>Operation</span><select class="inp" id="pw-sp-k">${Object.entries(SPY).filter(([, v]) => v && v.nm).map(([k, v]) => `<option value="${k}">${v.nm} (${fmtE(E.spyCost(A, k), 0)})</option>`).join('')}</select></label><div class="btns" style="align-self:end"><button class="btn sm" data-a="pwspy">Starten</button></div></div>` : '<p class="note">Kein Mitspieler führt ein Startup.</p>'}
    <p class="note">Risiko: Wird die Operation erwischt, zahlst du eine Strafe in Höhe der Kosten, dein Aufsichts-Score steigt, und das Ziel erfährt deinen Namen. Selbst bei Erfolg kann sie später auffliegen. Eine Operation pro Tag, höchstens ${SPY.perTarget} pro Woche und Ziel.</p>
    ${it ? `<h3 class="sh">Letzter Einblick: ${esc(it.v)} (${esc(it.nm)}, ${dt(it.t)})</h3>${lines([row('Umsatz (ARR)', fmtE(it.arr, 0)), row('Kasse', fmtE(it.cash, 0)), row('Kunden', fmt(it.cu, 0)), row('Product-Market-Fit', fmt(it.pmf * 100, 0) + ' %'), row('Qualität', fmt(it.q, 2))])}` : ''}
    <h3 class="sh">Compliance-Abteilung (Gegenmittel)</h3>${lines([row('Stufe', `${mx.cl} / ${SPY.lvMax}`), row('Wirkung', `−${fmt(SPY.perLvP * mx.cl * 100, 0)} Prozentpunkte Spionage-Erfolg, +${fmt(SPY.perLvC * mx.cl * 100, 0)} Entdeckung`)])}${mx.cl < SPY.lvMax ? `<div class="btns" style="margin-top:8px"><button class="btn sm" data-a="pwcomp">Stufe ${mx.cl + 1} ausbauen (${fmtE(SPY.lv[mx.cl], 0)})</button></div>` : ''}</section>`;
}
actions.pwjoin = el => act({ type: 'ajoin', n: +el.dataset.n });
actions.pwcamp = () => { const id = val('pw-ac-i'), k = val('pw-ac-k'); openReview({ title: 'Aktivisten-Kampagne', lines: [['Unternehmen', esc((E.I(id) || {}).name)], ['Forderung', esc(ACT.kinds[k])], ['Kosten', 'ab ' + fmtE(ACT.costFloor, 0)]], warn: 'Bei Misserfolg fällt der Kurs – und du bist Aktionär.', confirm: 'Starten', run: () => act({ type: 'acamp', id, k }, true) }); };
actions.pwspy = () => { const to = val('pw-sp-t'), k = val('pw-sp-k'); openReview({ title: 'Wirtschaftsspionage', lines: [['Ziel', esc(to)], ['Operation', SPY[k].nm], ['Kosten', fmtE(E.spyCost(S.A, k), 0)]], warn: 'Wird die Operation erwischt, zahlst du dieselbe Summe als Strafe und dein Aufsichts-Score steigt.', confirm: 'Durchführen', run: () => act({ type: 'aspy', to, k }, true) }); };
actions.pwcomp = () => act({ type: 'acomp' });

/* ---------- Zentralbank ---------- */
function zb(A) {
  const C = mp().cbl || { acts: [], last: null }, el = E.eligible(A), next = E.M.cb && E.M.cb.next, cur = C.t === next ? C.acts : [];
  const btn = (k, d, l) => `<button class="btn sm ${k === 'lobby' ? '' : 'ghost'}" data-a="pwcb" data-k="${k}" data-d="${d}">${l}</button>`;
  return `<section class="sec" style="border-top:0;padding-top:0"><h2>Zentralbank-Sitzung ${next ? `am ${E.fDate(next)}` : ''}</h2>
    ${lines([row('Erwartung des Marktes', E.M.cb && E.M.cb.p ? `↑ ${fmt(E.M.cb.p.up * 100, 0)} % · = ${fmt(E.M.cb.p.hold * 100, 0)} % · ↓ ${fmt(E.M.cb.p.down * 100, 0)} %` : '–'), row('Einfluss der Systembanken', `${fmt(E.netShift({ acts: cur }) * 100, 0)} Prozentpunkte (max. ±${fmt(CBP.cap * 100, 0)})`)])}
    ${cur.length ? `<h3 class="sh">Anhörungen und Lobbying</h3>${lines(cur.map(a => row(`${esc(a.nm)} <span class="small fg2">${CBP[a.k].nm}</span>`, `${{ up: 'für höhere Zinsen', down: 'für niedrigere Zinsen', hold: 'für Halten' }[a.d]}${a.out ? ' · aufgeflogen' : ''}`)))}` : '<p class="note">In dieser Sitzung gab es noch keine Einflussnahme.</p>'}
    ${C.last ? `<p class="note">Letzte Sitzung: ${C.last.d > 0 ? 'Erhöhung' : C.last.d < 0 ? 'Senkung' : 'unverändert'}, Einfluss ${fmt(C.last.s * 100, 0)} Prozentpunkte.</p>` : ''}</section>
  <section class="sec"><h2>Deine Stimme</h2>${el ? `${lines([row('Anhörung', fmtE(E.costOf(A, 'hear'), 0)), row('Lobbying', fmtE(E.costOf(A, 'lobby'), 0))])}<h3 class="sh">Anhörung (${fmt(CBP.hear.w * 100, 0)} Pkt.)</h3><div class="btns">${btn('hear', 'up', 'Erhöhung')}${btn('hear', 'hold', 'Halten')}${btn('hear', 'down', 'Senkung')}</div><h3 class="sh">Lobbying (${fmt(CBP.lobby.w * 100, 0)} Pkt., ${fmt(CBP.lobby.caught * 100, 0)} % Risiko aufzufliegen)</h3><div class="btns">${btn('lobby', 'up', 'Erhöhung')}${btn('lobby', 'hold', 'Halten')}${btn('lobby', 'down', 'Senkung')}</div>` : '<p class="note">Nur Inhaber einer Bank im Rang „Systembank“ dürfen vorsprechen.</p>'}
    <p class="note">Die Wirkung verschiebt die tatsächliche Entscheidung, nicht die Erwartung – der Markt kann überrascht werden. Jede weitere Aktion in derselben Sitzung kostet ${fmt(CBP.step * 100, 0)} % mehr. Wird Lobbying entdeckt, ist es wirkungslos, kostet ein dreifaches Bußgeld und ${CBP.lobby.rep} Ruf.</p></section>`;
}
actions.pwcb = el => { const k = el.dataset.k, d = el.dataset.d; openReview({ title: CBP[k].nm, lines: [['Richtung', { up: 'Erhöhung', hold: 'Halten', down: 'Senkung' }[d]], ['Kosten', fmtE(E.costOf(S.A, k), 0)]], confirm: 'Einreichen', run: () => act({ type: k === 'hear' ? 'cbhear' : 'cblobby', d }, true) }); };
