// Holdings: Gründung (hohe Hürden), Übersicht je Holding mit Depot, Firmen, Startup/Bank, Orders, Einlage/Entnahme, Einbringen/Zurückholen, Auflösung,
// Mitgesellschafter (Einladung, Beitritt, Austritt), Tochter-Holdings und Börsengang.
// Gehandelt wird über das normale Order-Sheet – dort wählt man das Depot („Privat“ oder eine Holding).
import { S, E, esc, sc, pctS, signE, parseNum, act, actions, $, myHolds } from '../store.js';
import { openReview } from './order.js';
const { fmt, fmtE, fmtBig, fDate, fmtQty, HOLD, HOLD_TIER } = E;

const invs = () => S.A && S.A.hinv ? S.A.hinv.filter(i => E.M.t - i.t < HOLD.invTtl) : [];
export const showHold = () => !!S.A && (Object.keys(S.H).length > 0 || invs().length > 0 || (S.A.tierMax || 0) >= HOLD_TIER);
const big = v => Math.abs(v) >= 1e6 ? fmtBig(v) + ' €' : fmtE(v, 0);
const last = {};
// Neu zeichnen ohne Eingaben zu verlieren: nicht während getippt wird, Feldinhalte bleiben erhalten
const put = (id, h) => {
  const el = $('#' + id); if (!el || last[id] === h) return; const a = document.activeElement;
  if (a && el.contains(a) && /INPUT|SELECT|TEXTAREA/.test(a.tagName)) return;
  const keep = {}; for (const f of el.querySelectorAll('input[id],select[id]')) keep[f.id] = f.value;
  el.innerHTML = h; last[id] = h;
  for (const k in keep) { const f = document.getElementById(k); if (f && (f.tagName !== 'SELECT' || [...f.options].some(o => o.value === keep[k]))) f.value = keep[k]; }
};
const hOf = el => S.H[+el.dataset.h];

export function render() {
  for (const k in last) delete last[k];
  return `<div class="grid2"><div class="stack" style="gap:20px">
    <div><h1 class="h1">Holdings</h1><p class="lead" style="margin:6px 0 0">Eine eigene Gesellschaft mit eigenem Depot: Sie kauft und verkauft Wertpapiere in ihrem Namen, kassiert Dividenden und Zinsen – getrennt von deinem Privatvermögen.</p></div>
    <div id="ho-as"></div><div id="ho-inv"></div><div id="ho-list"></div><div id="ho-found"></div>
  </div><aside class="stack">
    <section class="sec" style="border-top:0;padding-top:0"><h2>Regeln</h2><div class="lines">
      <div><span>Mindestkapital</span><b>${big(HOLD.minCap)} liquide</b></div>
      <div><span>Gründungsgebühr</span><b>${big(HOLD.fee)}, verdoppelt je weiterer Holding</b></div>
      <div><span>Verwaltung</span><b>${fmt(HOLD.mFee * 100, 1)} % des Eigenkapitals je Monat</b></div>
      <div><span>Entnahme / Auflösung</span><b>${fmt(HOLD.outFee * 100, 0)} % Ausschüttungsgebühr</b></div>
      <div><span>Unter ${big(HOLD.minRun)} Eigenkapital</span><b>keine neuen Käufe</b></div>
      <div><span>Höchstens</span><b>${HOLD.max} Holdings, 4 Wochen Abstand</b></div>
      <div><span>Steuer auf Firmengewinne</span><b>${fmt(E.PE_TAX_HOLD * 100, 0)} % statt ${fmt(E.PE_TAX * 100, 0)} %</b></div>
      <div><span>Zurückholen eingebrachter Werte</span><b>${fmt(HOLD.backFee * 100, 0)} % vom aktuellen Wert</b></div>
      <div><span>Haftung</span><b>nur das Kapital der Holding</b></div>
      <div><span>Durchgriff auf dich</span><b>EK-Quote zum Monatsstichtag unter ${fmt(HOLD.pierce * 100, 0)} %</b></div>
      <div><span>Mitgesellschafter</span><b>Beitritt zum Eigenkapitalwert, ab ${big(HOLD.joinMin)}</b></div>
      <div><span>Austritt</span><b>Eigenkapitalwert minus ${fmt(HOLD.exitDisc * 100, 0)} %</b></div>
      <div><span>Geschäftsführer</span><b>größter Gesellschafter</b></div>
      <div><span>Tochter-Holdings</span><b>bis ${HOLD.depth} Ebenen, zählen zu deinen ${HOLD.max}</b></div>
      <div><span>Börsengang</span><b>ab ${big(HOLD.ipoMin)} Eigenkapital, ${fmt(HOLD.ipoFee * 100, 0)} % Emissionsgebühr</b></div></div>
      <p class="note">Wird eine Holding überschuldet, verwertet der Insolvenzverwalter alles (Wertpapiere mit ${fmt((1 - HOLD.haircut) * 100, 0)} %, Firmen, Startup und Bank mit ${fmt((1 - HOLD.peHaircut) * 100, 0)} % Abschlag). Startup und Bank bekommst du zurück, zahlst aber ihren Verwertungswert. Danach: vier Wochen Gründungssperre und ein Jahr Ratingmalus.</p>
      <p class="note">Liquide heißt: freies Euro-Guthaben. Wertpapiere, Kreditrahmen, Festgeld, Fremdwährung sowie Startup-, Bank- und Firmenwerte zählen nicht.</p></section>
    <section class="sec"><h2>So handelst du als Holding</h2><p class="note">Öffne ein Wertpapier und wähle im Order-Sheet oben das Depot der Holding. Käufe zahlt die Holding aus ihrem Guthaben, Erlöse und Dividenden fließen an sie. Dein Anteil zählt mit seinem Eigenkapitalwert zu deinem Vermögen.</p>
      <p class="note">Mit „Als Holding handeln“ gelten auch Übernahmeangebote, Abstimmungen, Strategien und Börsengänge eigener Firmen für die Holding. Die Kartellgrenze zählt deinen ganzen Konzern.</p></section>
    <section class="sec"><h2>Gemeinsam und verschachtelt</h2><p class="note">Als Geschäftsführer lädst du andere Spieler mit einem Betrag ein. Wer annimmt, zahlt ein und erhält Anteile zum aktuellen Eigenkapitalwert – niemand wird verwässert. Geschäftsführer ist immer der größte Gesellschafter. Eine Holding kann Töchter gründen; deren Kapital kommt aus der Mutter, und bei einem Durchgriff haftet zuerst die Mutter.</p>
      <p class="note">Nach dem Börsengang erhalten alle Gesellschafter Aktien (mit Lock-up), neue Aktien bringen frisches Kapital. Der Kurs orientiert sich am Eigenkapital je Aktie; wer die meisten Aktien hält, führt die Holding. Übernahmeangebote sind ausgeschlossen.</p></section>
    <section class="sec"><h2>Einbringen</h2><p class="note">Wertpapiere, übernommene Firmen, dein privates Startup und deine Bank kannst du in eine Holding einbringen – ohne Gebühr und ohne Kursbewegung. Startup und Bank steuerst du weiter selbst, Gehalt, Erlöse und Dividenden fließen an die Holding.</p></section>
  </aside></div>`;
}

export function update() {
  const A = S.A, list = Object.values(S.H).filter(H => !H.dead);
  const as = S.UI.as && S.H[S.UI.as];
  put('ho-as', as ? `<div class="alert"><div class="t"><b>Order-Depot: ${esc(as.name)}</b>Neue Orders gehen an diese Holding, bis du auf „Privat“ zurückschaltest.</div><button class="btn sm ghost" data-a="hoas" data-h="">Privat handeln</button></div>` : '');
  put('ho-inv', invHTML());
  const mine = list.filter(H => H.gf === A.uid || E.stakeOf(H, A) > 0 || E.seatOf(A, H)).sort((a, b) => (a.parent ? 1 : 0) - (b.parent ? 1 : 0) || a.hid - b.hid);
  put('ho-list', mine.map(H => cardHTML(A, H)).join(''));
  put('ho-found', foundHTML(A, mine.length));
}

function cardHTML(A, H) {
  const T = E.totals(H), nav = Math.max(0, T.total), free = Math.max(0, E.availCash(H, null, true)), gf = H.gf === A.uid, x = H.listed && E.I(H.listed), listed = E.isListed(H);
  const seat = E.seatOf(A, H), s = listed ? ((A.pos[x.id] || {}).qty || 0) / x.shares : E.stakeOf(H, A), par = H.parent && S.H[H.parent];
  const role = [gf ? 'du bist Geschäftsführer' : s > 0 ? 'Gesellschafter' : seat ? `über ${esc(seat.name)}` : '', par ? `Tochter von ${esc(par.name)}` : '', listed ? `börsennotiert als ${esc(x.id)}` : ''].filter(Boolean).join(' · ');
  const perf = E.unitNav(H, T) / 100 - 1, low = nav < HOLD.minRun;
  const pos = Object.entries(H.pos).map(([id, p]) => { const x = E.I(id); return x ? { x, p, v: E.posValue(id, p) } : null; }).filter(Boolean).sort((a, b) => b.v - a.v);
  const ords = H.orders.filter(E.isOpen);
  return `<section class="sec" style="border-top:0;padding-top:0">
    <div style="display:flex;align-items:center;gap:12px;margin-bottom:12px;flex-wrap:wrap"><div style="min-width:0;flex:1"><h2 style="margin:0">${esc(H.name)}</h2><span class="small fg2">gegründet ${fDate(H.cr)} · ${role}${s > 0 ? ` · Anteil ${fmt(s * 100, s < 1 ? 2 : 0)} %` : ''}</span></div>
      ${gf ? `<button class="btn sm${S.UI.as === H.hid ? ' ghost' : ''}" data-a="hoas" data-h="${S.UI.as === H.hid ? '' : H.hid}">${S.UI.as === H.hid ? 'Wieder privat handeln' : 'Als Holding handeln'}</button>` : ''}</div>
    ${low ? `<div class="alert amb"><div class="t"><b>Unterkapitalisiert</b>Eigenkapital unter ${big(HOLD.minRun)}: Die Holding darf nur noch verkaufen. Lege Kapital ein, um wieder zu kaufen.</div></div>` : ''}
    <div class="figs"><div><span class="label">Eigenkapital</span><b>${big(nav)}</b><span class="small fg2">dein Anteil ${big(nav * s)}</span></div>
      <div><span class="label">Freies Guthaben</span><b>${big(free)}</b><span class="small fg2">Wertpapiere ${big(T.sec)}</span></div>
      <div><span class="label">Rendite seit Gründung</span><b class="${sc(perf)}">${pctS(perf)}</b><span class="small fg2">zeitgewichtet</span></div>
      <div><span class="label">Gebühren bisher</span><b>${big(Math.abs(H.agg.fee || 0))}</b><span class="small fg2">nächste Verwaltung ca. ${big(E.mgmtFee(H))}</span></div></div>
    <h3 class="sh" style="margin-top:16px">Depot der Holding</h3>
    ${pos.length ? `<div class="tbl"><table><thead><tr><th>Wert</th><th>Menge</th><th>Kurswert</th><th>G/V</th>${gf ? '<th></th>' : ''}</tr></thead><tbody>${pos.map(r => `<tr><td style="text-align:left"><button class="link" data-go="i-${r.x.id}">${esc(r.x.name)}</button></td><td>${fmtQty(r.x, r.p.qty)}</td><td>${big(r.v)}</td><td class="${sc(r.v - r.p.cost)}">${signE(r.v - r.p.cost, 0)}</td>${gf ? `<td><button class="btn sm ghost" data-a="hotake" data-h="${H.hid}" data-id="${r.x.id}">Zurückholen</button></td>` : ''}</tr>`).join('')}</tbody></table></div>` : '<p class="empty">Noch keine Positionen. Wähle „Als Holding handeln“ und öffne ein Wertpapier.</p>'}
    ${ownedHTML(A, H, gf)}
    ${ownersHTML(A, H, gf, listed, x)}
    ${ords.length ? `<h3 class="sh" style="margin-top:16px">Offene Orders</h3><div class="lines">${ords.map(o => { const x = E.I(o.iid); return `<div><span>${E.SIDE_LBL[o.side] || o.side} ${x ? esc(x.name) : o.iid} · ${fmt(o.qty - o.filled, 4)}${o.limit ? ` · Limit ${fmt(o.limit, 2)}` : ''}${o.stop ? ` · Stop ${fmt(o.stop, 2)}` : ''}</span><b>${gf ? `<button class="btn sm ghost" data-a="hocancel" data-h="${H.hid}" data-id="${o.id}">Streichen</button>` : esc(o.status)}</b></div>`; }).join('')}</div>` : ''}
    ${seat && !listed ? `<h3 class="sh" style="margin-top:16px">Kapital</h3>
    <div class="row2"><label class="field"><span>Betrag</span><input class="inp" id="ho-amt-${H.hid}" inputmode="decimal" placeholder="z. B. 10 Mio"></label><div class="btns" style="align-self:end"><button class="btn sm" data-a="hodep" data-h="${H.hid}">Einlegen</button>${gf ? `<button class="btn sm ghost" data-a="howd" data-h="${H.hid}">Entnehmen</button>` : ''}</div></div>
    <p class="note">Einlagen kommen aus ${seat !== A ? `dem freien Guthaben von ${esc(seat.name)}` : 'deinem freien Guthaben'}${H.own.length > 1 ? ' und erhöhen deinen Anteil zum aktuellen Eigenkapitalwert' : ''}. ${gf ? `Entnahmen gehen anteilig an alle Gesellschafter, kosten ${fmt(HOLD.outFee * 100, 0)} % Ausschüttungsgebühr und sind nur bis ${big(HOLD.minRun)} Eigenkapital möglich.` : ''}</p>` : ''}
    ${gf ? `${riskHTML(H)}
    ${ipoHTML(H, listed)}
    ${putHTML(A, H)}
    <h3 class="sh" style="margin-top:16px">Verwaltung</h3>
    <div class="row2"><label class="field"><span>Name</span><input class="inp" id="ho-rn-${H.hid}" maxlength="${HOLD.nameMax}" value="${esc(H.name)}"></label><div class="btns" style="align-self:end"><button class="btn sm ghost" data-a="horen" data-h="${H.hid}">Umbenennen</button></div></div>
    <div class="btns" style="margin-top:8px"><button class="btn sm ghost" data-a="hodrip" data-h="${H.hid}">Dividenden-Wiederanlage: ${H.drip ? 'an' : 'aus'}</button><button class="btn sm ghost" data-a="hoclose" data-h="${H.hid}">Auflösen</button></div>` : ''}
  </section>`;
}

// Firmen, Startup und Bank im Eigentum der Holding
function ownedHTML(A, H, gf) {
  const rows = (H.pe || []).map(co => `<div><span>${esc(co.name)} <span class="small fg2">eigene Firma · Schulden ${big(co.debt)}</span></span><b>${big(E.coValue(co))}${gf ? ` <button class="btn sm ghost" data-a="hotakepe" data-h="${H.hid}" data-co="${esc(co.id)}">Zurückholen</button>` : ''}</b></div>`);
  const T = E.totals(H);
  if (E.linkAcct(H, 'v')) { const v = E.linkAcct(H, 'v').venture; rows.push(`<div><span>${esc(v.name)} <span class="small fg2">Startup</span></span><b>${big(T.vent)}${gf ? ` <button class="btn sm ghost" data-a="hotakel" data-h="${H.hid}" data-k="v">Zurückholen</button>` : ''}</b></div>`); }
  if (E.linkAcct(H, 'b')) { const k = E.linkAcct(H, 'b').bk; rows.push(`<div><span>${esc(k.nm)} <span class="small fg2">Bank</span></span><b>${big(T.bank)}${gf ? ` <button class="btn sm ghost" data-a="hotakel" data-h="${H.hid}" data-k="b">Zurückholen</button>` : ''}</b></div>`); }
  if (!rows.length) return '';
  return `<h3 class="sh" style="margin-top:16px">Beteiligungen</h3><div class="lines">${rows.join('')}</div>
    <p class="note">${(H.pe || []).length ? `Firmengewinne versteuert die Holding mit ${fmt(E.PE_TAX_HOLD * 100, 0)} % statt ${fmt(E.PE_TAX * 100, 0)} %. ` : ''}Zurückholen kostet ${fmt(HOLD.backFee * 100, 0)} % vom aktuellen Wert, bezahlt aus dem Guthaben der Holding.</p>`;
}
// Kredite und Haftung: Wertpapierkredit, Unternehmenskredit, EK-Quote mit Stichtag
function riskHTML(H) {
  const T = E.totals(H), q = E.ekQuote(H, T), qs = H.ekq ? H.ekq.q : 1, ci = E.creditInfo(H), bo = E.bonity(H), pc = v => fmt(v * 100, 1) + ' %';
  const warn = qs < HOLD.pierce ? `<div class="alert"><div class="t"><b>Durchgriffshaftung aktiv</b>Die EK-Quote lag zum letzten Stichtag bei ${pc(qs)}. Würde ${esc(H.name)} jetzt insolvent, zahlst du den Fehlbetrag aus deinem Privatvermögen. Neuer Stichtag: Monatsanfang.</div></div>`
    : q < HOLD.pierce ? `<div class="alert amb"><div class="t"><b>EK-Quote unter ${fmt(HOLD.pierce * 100, 0)} %</b>Bleibt sie bis zum Monatsstichtag so niedrig, haftest du bei einer Insolvenz persönlich. Kredite tilgen oder Kapital einlegen.</div></div>` : '';
  const mc = H.mc ? `<div class="alert"><div class="t"><b>Margin Call</b>Fehlbetrag ${big(H.mc.need)} – sonst verkauft die Bank Positionen der Holding.</div></div>` : '';
  return `<h3 class="sh" style="margin-top:16px">Kredit &amp; Risiko</h3>${mc}${warn}
    <div class="lines"><div><span>EK-Quote heute / zum Stichtag</span><b class="${q < HOLD.pierce ? 'dn' : ''}">${pc(q)} / <span class="${qs < HOLD.pierce ? 'dn' : ''}">${pc(qs)}</span></b></div>
      <div><span>Wertpapierkredit (${fmt(E.creditRate(H) * 100, 2)} % p. a.)</span><b>${H.credit ? `Rahmen ${big(ci.lv)}` : 'aus'} <button class="btn sm ghost" data-a="hocred" data-h="${H.hid}">${H.credit ? 'Ausschalten' : 'Einschalten'}</button></b></div>
      ${ci.debt > 0 ? `<div><span>Genutzt / Puffer</span><b class="${ci.status === 'ok' ? '' : 'dn'}">${big(ci.debt)} · ${pc(ci.use)} / ${pc(ci.buffer)}</b></div>` : ''}
      <div><span>Unternehmenskredit · Rating ${esc(bo.rating)}${E.ENV.insMalus && E.ENV.insMalus(H) ? ' (Malus)' : ''}</span><b>frei ${big(bo.limit)}</b></div>
      ${(H.loans || []).map(l => `<div><span>Kredit #${l.id} · ${esc(l.rating)} · seit ${fDate(l.t0)}</span><b>${big(l.amt)} <button class="btn sm ghost" data-a="horepay" data-h="${H.hid}" data-id="${l.id}">Tilgen</button></b></div>`).join('')}</div>
    <div class="row2"><label class="field"><span>Kreditbetrag</span><input class="inp" id="ho-ln-${H.hid}" inputmode="decimal" placeholder="z. B. 20 Mio"></label><div class="btns" style="align-self:end"><button class="btn sm ghost" data-a="holoan" data-h="${H.hid}">Kredit aufnehmen</button></div></div>
    <p class="note">Tilgen ohne Betrag zahlt den ganzen Kredit zurück. Zinsen und Margin Call gelten wie bei dir privat; der Wertpapierkredit kostet die Holding ${fmt(E.HOLD_CREDIT_ADD * 100, 0)} % Aufschlag.</p>`;
}
// Einbringen aus dem Privatvermögen (nur Alleingesellschafter)
function putHTML(A, H) {
  const F = E.seatOf(A, H); if (!F || H.own.length !== 1 || E.isListed(H)) return '';
  const pos = Object.entries(F.pos).map(([id, p]) => { const x = E.I(id); return x ? { x, p, v: E.posValue(id, p) } : null; }).filter(Boolean).sort((a, b) => b.v - a.v);
  const v = F === A && A.venture, bk = F === A && A.bk, vOk = v && v.status === 'private_startup' && E.payee(A, 'v') === A && !E.linkAcct(H, 'v'), bOk = bk && !bk.dead && E.payee(A, 'b') === A && !E.linkAcct(H, 'b');
  const parts = [];
  if (pos.length) parts.push(`<div class="row2"><label class="field"><span>Wertpapier aus ${F === A ? 'deinem Depot' : 'dem Depot von ' + esc(F.name)}</span><select class="inp" id="ho-ps-${H.hid}">${pos.map(r => `<option value="${r.x.id}">${esc(r.x.name)} · ${fmtQty(r.x, r.p.qty)} · ${big(r.v)}</option>`).join('')}</select></label><label class="field"><span>Menge (leer = alles)</span><input class="inp" id="ho-pq-${H.hid}" inputmode="decimal" placeholder="alles"></label></div>
    <div class="btns"><button class="btn sm" data-a="hoput" data-h="${H.hid}">In die Holding übertragen</button></div>`);
  const more = (F.pe || []).map(co => `<div><span>${esc(co.name)} <span class="small fg2">eigene Firma</span></span><b>${big(E.coValue(co))} <button class="btn sm ghost" data-a="hoputpe" data-h="${H.hid}" data-co="${esc(co.id)}">Einbringen</button></b></div>`);
  if (vOk) more.push(`<div><span>${esc(v.name)} <span class="small fg2">dein Startup</span></span><b>${big(E.totals(A).vent - E.vxHoldValue(A))} <button class="btn sm ghost" data-a="hoputl" data-h="${H.hid}" data-k="v">Einbringen</button></b></div>`);
  if (bOk) more.push(`<div><span>${esc(bk.nm)} <span class="small fg2">deine Bank</span></span><b>${big(E.totals(A).bank)} <button class="btn sm ghost" data-a="hoputl" data-h="${H.hid}" data-k="b">Einbringen</button></b></div>`);
  if (more.length) parts.push(`<div class="lines" style="margin-top:8px">${more.join('')}</div>`);
  if (!parts.length) return '';
  return `<h3 class="sh" style="margin-top:16px">Einbringen</h3>${parts.join('')}<p class="note">Ohne Gebühr und ohne Kursbewegung; Einstand und Sperrfristen wandern mit. In offenen Verkaufsorders reservierte Stücke bleiben im Privatdepot.</p>`;
}

// Offene Einladungen an mich
function invHTML() {
  const L = invs(); if (!L.length) return '';
  return `<section class="sec" style="border-top:0;padding-top:0"><h2>Einladungen</h2><div class="lines">${L.map(i => `<div><span>${esc(i.nm)} <span class="small fg2">von ${esc(i.by)} · gültig bis ${fDate(i.t + HOLD.invTtl)}</span></span><b>${big(i.amt)} <button class="btn sm" data-a="hojoin" data-h="${i.h}">Beitreten</button> <button class="btn sm ghost" data-a="hodecl" data-h="${i.h}">Ablehnen</button></b></div>`).join('')}</div>
    <p class="note">Du zahlst den Betrag aus deinem freien Guthaben ein und erhältst Anteile zum aktuellen Eigenkapitalwert. Austreten kannst du später gegen ${fmt(HOLD.exitDisc * 100, 0)} % Abschlag.</p></section>`;
}
// Gesellschafter, Einladungen, Austritt
function ownersHTML(A, H, gf, listed, x) {
  if (listed) {
    const p = A.pos[x.id], nps = Math.max(0, E.totals(H).total) / x.shares;
    return `<h3 class="sh" style="margin-top:16px">Aktie</h3><div class="lines"><div><span><button class="link" data-go="i-${x.id}">${esc(x.name)} (${esc(x.id)})</button></span><b>${fmt(x.price, 2)} €</b></div>
      <div><span>Eigenkapital je Aktie</span><b>${fmt(nps, 2)} € <span class="small fg2">(${x.price > nps ? 'Aufschlag' : 'Abschlag'} ${fmt(Math.abs(x.price / nps - 1) * 100, 1)} %)</span></b></div>
      <div><span>Deine Aktien</span><b>${p ? `${fmt(p.qty, 0)} · ${fmt(p.qty / x.shares * 100, 2)} %` : '–'}</b></div></div>
      <p class="note">Geschäftsführer ist, wer (auch über eigene Holdings) die meisten Aktien hält.</p>`;
  }
  const own = (H.own || []).slice().sort((a, b) => b.s - a.s), me = 'u' + A.uid, mine = own.find(o => o.o === me);
  const nm = o => o.o === me ? 'du' : o.o[0] === 'h' ? (S.H[+o.o.slice(1)] ? esc(S.H[+o.o.slice(1)].name) : 'Holding') : esc(o.n || 'Gesellschafter');
  const nav = Math.max(0, E.totals(H).total);
  const rows = own.map(o => `<div><span>${nm(o)}${H.gf === (o.o[0] === 'u' ? +o.o.slice(1) : null) ? ' <span class="small fg2">Geschäftsführer</span>' : ''}</span><b>${fmt(o.s * 100, 2)} % · ${big(o.s * nav)}</b></div>`);
  const inv = gf ? (H.inv || []).filter(i => E.M.t - i.t < HOLD.invTtl).map(i => `<div><span>Einladung an ${esc(i.nm)} <span class="small fg2">bis ${fDate(i.t + HOLD.invTtl)}</span></span><b>${big(i.amt)} <button class="btn sm ghost" data-a="hounv" data-h="${H.hid}" data-u="${i.u}">Zurückziehen</button></b></div>`) : [];
  if (own.length < 2 && !gf && !inv.length) return '';
  const q = mine && own.length > 1 ? E.exitQuote(H, A) : null;
  return `<h3 class="sh" style="margin-top:16px">Gesellschafter</h3><div class="lines">${rows.concat(inv).join('')}</div>
    ${gf && own.length < HOLD.maxOwn ? `<div class="row2"><label class="field"><span>Spieler einladen</span><input class="inp" id="ho-iv-${H.hid}" maxlength="40" placeholder="Spielername"></label><label class="field"><span>Betrag (ab ${big(HOLD.joinMin)})</span><input class="inp" id="ho-ia-${H.hid}" inputmode="decimal" placeholder="z. B. 25 Mio"></label></div>
      <div class="btns"><button class="btn sm ghost" data-a="hoinv" data-h="${H.hid}">Einladen</button></div>` : ''}
    ${q ? `<div class="btns" style="margin-top:8px"><button class="btn sm ghost" data-a="hoexit" data-h="${H.hid}">Austreten (Abfindung ${big(q.pay)})</button></div>` : ''}`;
}
// Börsengang: Voraussetzungen, Platzierung und Abschlag
const numIn = (id, d) => { const v = (($('#' + id) || {}).value || '').trim(), n = parseNum(v); return v === '' || !isFinite(n) ? d : n; };
const ipoIn = H => ({ fl: Math.min(40, Math.max(10, numIn('ho-fl-' + H.hid, 25))) / 100, dc: Math.min(15, Math.max(0, numIn('ho-dc-' + H.hid, 5))) / 100 });
function ipoHTML(H, listed) {
  if (listed || H.parent) return '';
  const R = E.holdIpoReqs(H), ok = R.every(r => r.ok), { fl: f0, dc: d0 } = ipoIn(H), fl = f0 * 100, dc = d0 * 100;
  const q = E.holdIpoQuote(H, f0, d0);
  return `<h3 class="sh" style="margin-top:16px">Börsengang</h3><div class="lines">${R.map(r => `<div><span>${esc(r.t)}</span><b class="${r.ok ? 'up' : 'dn'}">${esc(r.v)} ${r.ok ? '✓' : '✗'}</b></div>`).join('')}</div>
    ${ok ? `<div class="row2"><label class="field"><span>Neue Aktien (10–40 % danach)</span><input class="inp" id="ho-fl-${H.hid}" inputmode="decimal" value="${fl}"></label><label class="field"><span>Abschlag auf das Eigenkapital (0–15 %)</span><input class="inp" id="ho-dc-${H.hid}" inputmode="decimal" value="${dc}"></label></div>
      <div class="lines"><div><span>Ausgabepreis</span><b>${fmt(q.P, 2)} € je Aktie</b></div><div><span>Erlös nach ${fmt(HOLD.ipoFee * 100, 0)} % Gebühr</span><b>${big(q.raise)}</b></div></div>
      <div class="btns"><button class="btn sm" data-a="hoipo" data-h="${H.hid}">An die Börse bringen</button></div>` : ''}
    <p class="note">Alle Gesellschafter erhalten Aktien nach ihrem Anteil (Lock-up ${HOLD.ipoLock} Handelstage). Danach gibt es keine Einlagen, Entnahmen oder Beitritte mehr – Anteile wechseln über die Börse.</p>`;
}

function foundHTML(A, n) {
  const R = E.holdReqs(A), fee = E.holdFee(A), par = myHolds().filter(H => !E.isListed(H) && E.depthOf(H) < HOLD.depth), ok = R.every(r => r.ok || (r.k === 'liq' && par.length));
  return `<section class="sec"${n ? '' : ' style="border-top:0;padding-top:0"'}><h2>${n ? 'Weitere Holding gründen' : 'Holding gründen'}</h2>
    <div class="lines">${R.map(r => `<div><span>${esc(r.t)}</span><b class="${r.ok ? 'up' : 'dn'}">${esc(r.v)} ${r.ok ? '✓' : '✗'}</b></div>`).join('')}</div>
    ${ok ? `${par.length ? `<label class="field"><span>Gründen aus</span><select class="inp" id="ho-par"><option value="">deinem Privatvermögen</option>${par.map(H => `<option value="${H.hid}">${esc(H.name)} (Tochter-Holding, frei ${big(Math.max(0, E.availCash(H, null, true)))})</option>`).join('')}</select></label>` : ''}
      <label class="field"><span>Name der Holding</span><input class="inp" id="ho-nm" maxlength="${HOLD.nameMax}" placeholder="z. B. Nordlicht Beteiligungs-AG"></label>
      <label class="field"><span>Stammkapital (mindestens ${big(HOLD.minCap)}, aus freiem Guthaben${par.length ? ' – bei einer Tochter aus dem der Mutter' : ''})</span><input class="inp" id="ho-cap" inputmode="decimal" value="${HOLD.minCap}"></label>
      <div class="btns"><button class="btn" data-a="hofound">Holding gründen</button></div>`
    : `<p class="note">Sobald alle Bedingungen erfüllt sind, kannst du hier gründen. Gründungsgebühr derzeit ${big(fee)}.</p>`}</section>`;
}

actions.hofound = () => {
  const name = ($('#ho-nm') || {}).value || '', cap = parseNum(($('#ho-cap') || {}).value || ''), fee = E.holdFee(S.A), pv = ($('#ho-par') || {}).value, P = pv ? S.H[+pv] : null;
  openReview({ title: P ? 'Tochter-Holding gründen' : 'Holding gründen', lines: [['Name', esc(name)], ...(P ? [['Mutter', esc(P.name)]] : []), [`Stammkapital aus ${P ? 'dem Guthaben der Mutter' : 'deinem Guthaben'}`, fmtE(cap, 0)], ['Gründungsgebühr an die Zentralbank', fmtE(fee, 0)], ['Zusammen', fmtE(cap + fee, 0)]],
    warn: `Die Gebühr ist verloren. Danach kostet die Holding monatlich ${fmt(HOLD.mFee * 100, 1)} % ihres Eigenkapitals, Entnahmen ${fmt(HOLD.outFee * 100, 0)} %.`, confirm: 'Gründen', run: () => act(Object.assign({ type: 'hfound', name, cap }, P ? { as: P.hid } : {}), true) });
};
actions.hoas = el => { const v = el.dataset.h ? +el.dataset.h : null; S.UI.as = v; S.toast(v ? `Orders gehen jetzt an ${S.H[v].name}.` : 'Orders gehen wieder an dein Privatdepot.', ''); update(); };
actions.hocancel = el => act({ type: 'cancel', id: +el.dataset.id, as: +el.dataset.h });
const amtOf = H => parseNum(($('#ho-amt-' + H.hid) || {}).value || '');
actions.hodep = el => { const H = hOf(el), amt = amtOf(H); if (!H) return; openReview({ title: 'Kapital einlegen', lines: [['Holding', esc(H.name)], ['Einlage aus deinem Guthaben', fmtE(amt, 0)]], confirm: 'Einlegen', run: () => act({ type: 'hdep', hid: H.hid, amt }, true) }); };
actions.howd = el => { const H = hOf(el), amt = amtOf(H); if (!H) return; openReview({ title: 'Kapital entnehmen', lines: [['Holding', esc(H.name)], ['Entnahme', fmtE(amt, 0)], ['Ausschüttungsgebühr', fmtE(amt * HOLD.outFee, 0)], ['Auszahlung an dich', fmtE(amt * (1 - HOLD.outFee), 0)]], confirm: 'Entnehmen', run: () => act({ type: 'hwd', hid: H.hid, amt }, true) }); };
actions.hodrip = el => { const H = hOf(el); if (H) act({ type: 'hdrip', hid: H.hid, on: !H.drip }); };
actions.horen = el => { const H = hOf(el); if (!H) return; const nm = (($('#ho-rn-' + H.hid) || {}).value || '').trim(); if (nm && nm !== H.name) act({ type: 'hname', hid: H.hid, name: nm }); };
actions.hoclose = el => {
  const H = hOf(el); if (!H) return; const e = E.holdCloseCheck(H); if (e) { S.toast(e, 'dn'); return; }
  openReview({ title: 'Holding auflösen', lines: [['Holding', esc(H.name)], ['Restguthaben', fmtE(H.cash, 0)], ['Ausschüttungsgebühr', fmtE(H.cash * HOLD.outFee, 0)], ['Auszahlung an dich', fmtE(H.cash * (1 - HOLD.outFee), 0)]], warn: 'Die Gründungsgebühr wird nicht erstattet. Eine Neugründung ist frühestens vier Wochen nach der letzten Gründung möglich.', confirm: 'Auflösen', run: () => act({ type: 'hclose', hid: H.hid }, true) });
};

// Einbringen und Zurückholen – mit Prüfschritt
const fee2 = v => fmtE(v * HOLD.backFee, 0);
actions.hoput = el => {
  const H = hOf(el); if (!H) return; const F = E.seatOf(S.A, H) || S.A, id = ($('#ho-ps-' + H.hid) || {}).value, x = id && E.I(id), p = x && F.pos[id]; if (!p) return;
  const raw = (($('#ho-pq-' + H.hid) || {}).value || '').trim(), qty = raw ? Math.min(parseNum(raw), p.qty) : p.qty;
  if (!(qty > 0)) { S.toast('Bitte eine Menge angeben.', 'dn'); return; }
  openReview({ title: 'Wertpapier einbringen', lines: [['Holding', esc(H.name)], ['Wertpapier', esc(x.name)], ['Menge', fmtQty(x, qty)], ['Kurswert', fmtE(E.posValue(id, { qty }), 0)], ['Gebühr', '0 €']], warn: `Zurückholen kostet später ${fmt(HOLD.backFee * 100, 0)} % vom dann aktuellen Kurswert.`, confirm: 'Übertragen', run: () => act({ type: 'hput', hid: H.hid, id, qty }, true) });
};
actions.hotake = el => {
  const H = hOf(el); if (!H) return; const id = el.dataset.id, x = E.I(id), p = H.pos[id]; if (!x || !p) return; const v = E.posValue(id, p);
  openReview({ title: 'Wertpapier zurückholen', lines: [['Aus', esc(H.name)], ['Wertpapier', esc(x.name)], ['Menge', fmtQty(x, p.qty)], ['Kurswert', fmtE(v, 0)], [`Gebühr ${fmt(HOLD.backFee * 100, 0)} % (zahlt die Holding)`, fee2(v)]], confirm: 'Zurückholen', run: () => act({ type: 'htake', hid: H.hid, id, qty: p.qty }, true) });
};
actions.hoputpe = el => {
  const H = hOf(el), F = H && (E.seatOf(S.A, H) || S.A), co = F && (F.pe || []).find(c => c.id === el.dataset.co); if (!H || !co) return;
  openReview({ title: 'Firma einbringen', lines: [['Holding', esc(H.name)], ['Firma', esc(co.name)], ['Wert', fmtE(E.coValue(co), 0)], ['Steuer auf Gewinne', `${fmt(E.PE_TAX_HOLD * 100, 0)} % statt ${fmt(E.PE_TAX * 100, 0)} %`]], warn: `Ausschüttungen fließen dann an die Holding. Zurückholen kostet ${fmt(HOLD.backFee * 100, 0)} % vom Wert.`, confirm: 'Einbringen', run: () => act({ type: 'hputpe', hid: H.hid, co: co.id }, true) });
};
actions.hotakepe = el => {
  const H = hOf(el), co = H && (H.pe || []).find(c => c.id === el.dataset.co); if (!co) return; const v = E.coValue(co);
  openReview({ title: 'Firma zurückholen', lines: [['Aus', esc(H.name)], ['Firma', esc(co.name)], ['Wert', fmtE(v, 0)], [`Gebühr ${fmt(HOLD.backFee * 100, 0)} % (zahlt die Holding)`, fee2(v)]], confirm: 'Zurückholen', run: () => act({ type: 'htakepe', hid: H.hid, co: co.id }, true) });
};
actions.hoputl = el => {
  const H = hOf(el), k = el.dataset.k; if (!H) return; const T = E.totals(S.A), v = k === 'v' ? T.vent - E.vxHoldValue(S.A) : T.bank, nm = k === 'v' ? S.A.venture.name : S.A.bk.nm;
  openReview({ title: k === 'v' ? 'Startup einbringen' : 'Bank einbringen', lines: [['Holding', esc(H.name)], [k === 'v' ? 'Startup' : 'Bank', esc(nm)], ['Wert', fmtE(v, 0)]], warn: k === 'v' ? 'Du führst das Startup weiter. Gehalt, Secondary- und Exit-Erlöse sowie Einlagen laufen über die Holding; ein Börsengang legt die Aktien ins Depot der Holding.' : 'Du führst die Bank weiter. Kapitalerhöhungen zahlt die Holding, Dividenden fließen an sie.', confirm: 'Einbringen', run: () => act({ type: 'hputl', hid: H.hid, k }, true) });
};
actions.hotakel = el => {
  const H = hOf(el), k = el.dataset.k; if (!H) return; const T = E.totals(H), v = k === 'v' ? T.vent : T.bank;
  openReview({ title: k === 'v' ? 'Startup zurückholen' : 'Bank zurückholen', lines: [['Aus', esc(H.name)], ['Wert', fmtE(v, 0)], [`Gebühr ${fmt(HOLD.backFee * 100, 0)} % (zahlt die Holding)`, fee2(v)]], confirm: 'Zurückholen', run: () => act({ type: 'htakel', hid: H.hid, k }, true) });
};

// Kredite der Holding (Feld „as“)
const lnAmt = H => parseNum(($('#ho-ln-' + H.hid) || {}).value || '');
actions.hocred = el => { const H = hOf(el); if (H) act({ type: 'credit', on: !H.credit, as: H.hid }); };
actions.holoan = el => {
  const H = hOf(el), amt = H && lnAmt(H); if (!H) return; if (!(amt > 0)) { S.toast('Bitte einen Kreditbetrag eingeben.', 'dn'); return; } const bo = E.bonity(H);
  openReview({ title: 'Unternehmenskredit für die Holding', lines: [['Holding', esc(H.name)], ['Betrag', fmtE(amt, 0)], ['Rating', esc(bo.rating)], ['Zins', `Leitzins + ${fmt(bo.spread * 100, 1)} %`]], warn: `Kredite senken die EK-Quote. Unter ${fmt(HOLD.pierce * 100, 0)} % zum Monatsstichtag haftest du bei einer Insolvenz persönlich.`, confirm: 'Aufnehmen', run: () => act({ type: 'loan', amt, as: H.hid }, true) });
};
actions.horepay = el => {
  const H = hOf(el), l = H && (H.loans || []).find(k => k.id === +el.dataset.id); if (!l) return; const a = lnAmt(H), amt = a > 0 ? Math.min(a, l.amt) : l.amt;
  openReview({ title: 'Kredit tilgen', lines: [['Holding', esc(H.name)], ['Kredit', `#${l.id} (${fmtE(l.amt, 0)})`], ['Tilgung', fmtE(amt, 0)]], confirm: 'Tilgen', run: () => act({ type: 'repay', id: l.id, amt, as: H.hid }, true) });
};

// Mitgesellschafter und Börsengang
actions.hojoin = el => {
  const i = invs().find(k => k.h === +el.dataset.h); if (!i) return;
  openReview({ title: 'Holding beitreten', lines: [['Holding', esc(i.nm)], ['Eingeladen von', esc(i.by)], ['Einzahlung aus deinem Guthaben', fmtE(i.amt, 0)]], warn: `Dein Anteil richtet sich nach dem Eigenkapitalwert beim Beitritt. Austritt später mit ${fmt(HOLD.exitDisc * 100, 0)} % Abschlag, solange die Holding genug freies Guthaben hat.`, confirm: 'Beitreten', run: () => act({ type: 'hjoin', hid: i.h }, true) });
};
actions.hodecl = el => act({ type: 'hdecl', hid: +el.dataset.h });
actions.hoinv = el => {
  const H = hOf(el); if (!H) return; const name = (($('#ho-iv-' + H.hid) || {}).value || '').trim(), amt = parseNum(($('#ho-ia-' + H.hid) || {}).value || '');
  if (!name || !(amt > 0)) { S.toast('Bitte Spielername und Betrag angeben.', 'dn'); return; }
  const nav = Math.max(0, E.totals(H).total);
  openReview({ title: 'Mitgesellschafter einladen', lines: [['Holding', esc(H.name)], ['Spieler', esc(name)], ['Einzahlung', fmtE(amt, 0)], ['Anteil danach ca.', fmt(amt / (nav + amt) * 100, 2) + ' %']], warn: 'Wer mehr hält als du, wird Geschäftsführer. Die Einladung gilt eine Woche.', confirm: 'Einladen', run: () => act({ type: 'hinv', hid: H.hid, name, amt }, true) });
};
actions.hounv = el => act({ type: 'huninv', hid: +el.dataset.h, u: +el.dataset.u });
actions.hoexit = el => {
  const H = hOf(el); if (!H) return; const q = E.exitQuote(H, S.A);
  openReview({ title: 'Aus der Holding austreten', lines: [['Holding', esc(H.name)], ['Dein Anteil', fmt(q.s * 100, 2) + ' %'], ['Eigenkapitalwert', fmtE(q.v, 0)], [`Abschlag ${fmt(HOLD.exitDisc * 100, 0)} % (bleibt in der Holding)`, fmtE(q.v - q.pay, 0)], ['Abfindung', fmtE(q.pay, 0)]], confirm: 'Austreten', run: () => act({ type: 'hexit', hid: H.hid }, true) });
};
actions.hoipo = el => {
  const H = hOf(el); if (!H) return; const { fl, dc } = ipoIn(H), q = E.holdIpoQuote(H, fl, dc);
  openReview({ title: 'Börsengang der Holding', lines: [['Holding', esc(H.name)], ['Aktien gesamt', fmt(q.shares, 0)], ['Neue Aktien', `${fmt(q.n, 0)} (${fmt(fl * 100, 0)} %)`], ['Ausgabepreis', `${fmt(q.P, 2)} € (${fmt(dc * 100, 0)} % unter Eigenkapital je Aktie)`], [`Emissionsgebühr ${fmt(HOLD.ipoFee * 100, 0)} %`, fmtE(q.fee, 0)], ['Erlös für die Holding', fmtE(q.raise, 0)]],
    warn: 'Unumkehrbar. Danach führt die Holding, wer die meisten Aktien hält; Einlagen, Entnahmen und Auflösung gibt es nicht mehr.', confirm: 'Börsengang', run: () => act({ type: 'hipo', hid: H.hid, float: fl, disc: dc }, true) });
};
