// Holdings: Gründung (hohe Hürden), Übersicht je Holding mit Depot, Firmen, Startup/Bank, Orders, Einlage/Entnahme, Einbringen/Zurückholen, Auflösung.
// Gehandelt wird über das normale Order-Sheet – dort wählt man das Depot („Privat“ oder eine Holding).
import { S, E, esc, sc, pctS, signE, parseNum, act, actions, $, myHolds } from '../store.js';
import { openReview } from './order.js';
const { fmt, fmtE, fmtBig, fDate, fmtQty, HOLD, HOLD_TIER } = E;

export const showHold = () => !!S.A && (myHolds().length > 0 || (S.A.tierMax || 0) >= HOLD_TIER);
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
    <div id="ho-as"></div><div id="ho-list"></div><div id="ho-found"></div>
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
      <div><span>Durchgriff auf dich</span><b>EK-Quote zum Monatsstichtag unter ${fmt(HOLD.pierce * 100, 0)} %</b></div></div>
      <p class="note">Wird eine Holding überschuldet, verwertet der Insolvenzverwalter alles (Wertpapiere mit ${fmt((1 - HOLD.haircut) * 100, 0)} %, Firmen, Startup und Bank mit ${fmt((1 - HOLD.peHaircut) * 100, 0)} % Abschlag). Startup und Bank bekommst du zurück, zahlst aber ihren Verwertungswert. Danach: vier Wochen Gründungssperre und ein Jahr Ratingmalus.</p>
      <p class="note">Liquide heißt: freies Euro-Guthaben. Wertpapiere, Kreditrahmen, Festgeld, Fremdwährung sowie Startup-, Bank- und Firmenwerte zählen nicht.</p></section>
    <section class="sec"><h2>So handelst du als Holding</h2><p class="note">Öffne ein Wertpapier und wähle im Order-Sheet oben das Depot der Holding. Käufe zahlt die Holding aus ihrem Guthaben, Erlöse und Dividenden fließen an sie. Dein Anteil zählt mit seinem Eigenkapitalwert zu deinem Vermögen.</p>
      <p class="note">Mit „Als Holding handeln“ gelten auch Übernahmeangebote, Abstimmungen, Strategien und Börsengänge eigener Firmen für die Holding. Die Kartellgrenze zählt deinen ganzen Konzern.</p></section>
    <section class="sec"><h2>Einbringen</h2><p class="note">Wertpapiere, übernommene Firmen, dein privates Startup und deine Bank kannst du in eine Holding einbringen – ohne Gebühr und ohne Kursbewegung. Startup und Bank steuerst du weiter selbst, Gehalt, Erlöse und Dividenden fließen an die Holding.</p></section>
  </aside></div>`;
}

export function update() {
  const A = S.A, list = Object.values(S.H).filter(H => !H.dead);
  const as = S.UI.as && S.H[S.UI.as];
  put('ho-as', as ? `<div class="alert"><div class="t"><b>Order-Depot: ${esc(as.name)}</b>Neue Orders gehen an diese Holding, bis du auf „Privat“ zurückschaltest.</div><button class="btn sm ghost" data-a="hoas" data-h="">Privat handeln</button></div>` : '');
  put('ho-list', list.map(H => cardHTML(A, H)).join(''));
  put('ho-found', foundHTML(A, list.length));
}

function cardHTML(A, H) {
  const T = E.totals(H), nav = Math.max(0, T.total), free = Math.max(0, E.availCash(H, null, true)), s = E.stakeOf(H, A), gf = H.gf === A.uid;
  const perf = E.unitNav(H, T) / 100 - 1, low = nav < HOLD.minRun;
  const pos = Object.entries(H.pos).map(([id, p]) => { const x = E.I(id); return x ? { x, p, v: E.posValue(id, p) } : null; }).filter(Boolean).sort((a, b) => b.v - a.v);
  const ords = H.orders.filter(E.isOpen);
  return `<section class="sec" style="border-top:0;padding-top:0">
    <div style="display:flex;align-items:center;gap:12px;margin-bottom:12px;flex-wrap:wrap"><div style="min-width:0;flex:1"><h2 style="margin:0">${esc(H.name)}</h2><span class="small fg2">gegründet ${fDate(H.cr)} · ${gf ? 'du bist Geschäftsführer' : 'Gesellschafter'} · Anteil ${fmt(s * 100, s < 1 ? 2 : 0)} %</span></div>
      ${gf ? `<button class="btn sm${S.UI.as === H.hid ? ' ghost' : ''}" data-a="hoas" data-h="${S.UI.as === H.hid ? '' : H.hid}">${S.UI.as === H.hid ? 'Wieder privat handeln' : 'Als Holding handeln'}</button>` : ''}</div>
    ${low ? `<div class="alert amb"><div class="t"><b>Unterkapitalisiert</b>Eigenkapital unter ${big(HOLD.minRun)}: Die Holding darf nur noch verkaufen. Lege Kapital ein, um wieder zu kaufen.</div></div>` : ''}
    <div class="figs"><div><span class="label">Eigenkapital</span><b>${big(nav)}</b><span class="small fg2">dein Anteil ${big(nav * s)}</span></div>
      <div><span class="label">Freies Guthaben</span><b>${big(free)}</b><span class="small fg2">Wertpapiere ${big(T.sec)}</span></div>
      <div><span class="label">Rendite seit Gründung</span><b class="${sc(perf)}">${pctS(perf)}</b><span class="small fg2">zeitgewichtet</span></div>
      <div><span class="label">Gebühren bisher</span><b>${big(Math.abs(H.agg.fee || 0))}</b><span class="small fg2">nächste Verwaltung ca. ${big(E.mgmtFee(H))}</span></div></div>
    <h3 class="sh" style="margin-top:16px">Depot der Holding</h3>
    ${pos.length ? `<div class="tbl"><table><thead><tr><th>Wert</th><th>Menge</th><th>Kurswert</th><th>G/V</th>${gf ? '<th></th>' : ''}</tr></thead><tbody>${pos.map(r => `<tr><td style="text-align:left"><button class="link" data-go="i-${r.x.id}">${esc(r.x.name)}</button></td><td>${fmtQty(r.x, r.p.qty)}</td><td>${big(r.v)}</td><td class="${sc(r.v - r.p.cost)}">${signE(r.v - r.p.cost, 0)}</td>${gf ? `<td><button class="btn sm ghost" data-a="hotake" data-h="${H.hid}" data-id="${r.x.id}">Zurückholen</button></td>` : ''}</tr>`).join('')}</tbody></table></div>` : '<p class="empty">Noch keine Positionen. Wähle „Als Holding handeln“ und öffne ein Wertpapier.</p>'}
    ${ownedHTML(A, H, gf)}
    ${ords.length ? `<h3 class="sh" style="margin-top:16px">Offene Orders</h3><div class="lines">${ords.map(o => { const x = E.I(o.iid); return `<div><span>${E.SIDE_LBL[o.side] || o.side} ${x ? esc(x.name) : o.iid} · ${fmt(o.qty - o.filled, 4)}${o.limit ? ` · Limit ${fmt(o.limit, 2)}` : ''}${o.stop ? ` · Stop ${fmt(o.stop, 2)}` : ''}</span><b>${gf ? `<button class="btn sm ghost" data-a="hocancel" data-h="${H.hid}" data-id="${o.id}">Streichen</button>` : esc(o.status)}</b></div>`; }).join('')}</div>` : ''}
    ${gf ? `<h3 class="sh" style="margin-top:16px">Kapital</h3>
    <div class="row2"><label class="field"><span>Betrag</span><input class="inp" id="ho-amt-${H.hid}" inputmode="decimal" placeholder="z. B. 10 Mio"></label><div class="btns" style="align-self:end"><button class="btn sm" data-a="hodep" data-h="${H.hid}">Einlegen</button><button class="btn sm ghost" data-a="howd" data-h="${H.hid}">Entnehmen</button></div></div>
    <p class="note">Einlagen kommen aus deinem freien Guthaben. Entnahmen zahlen ${fmt(HOLD.outFee * 100, 0)} % Ausschüttungsgebühr und gehen nur bis ${big(HOLD.minRun)} Eigenkapital – darunter bleibt nur die Auflösung.</p>
    ${riskHTML(H)}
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
  if (H.own.length !== 1 || H.own[0].o !== 'u' + A.uid) return '';
  const pos = Object.entries(A.pos).map(([id, p]) => { const x = E.I(id); return x ? { x, p, v: E.posValue(id, p) } : null; }).filter(Boolean).sort((a, b) => b.v - a.v);
  const v = A.venture, bk = A.bk, vOk = v && v.status === 'private_startup' && E.payee(A, 'v') === A && !E.linkAcct(H, 'v'), bOk = bk && !bk.dead && E.payee(A, 'b') === A && !E.linkAcct(H, 'b');
  const parts = [];
  if (pos.length) parts.push(`<div class="row2"><label class="field"><span>Wertpapier aus deinem Depot</span><select class="inp" id="ho-ps-${H.hid}">${pos.map(r => `<option value="${r.x.id}">${esc(r.x.name)} · ${fmtQty(r.x, r.p.qty)} · ${big(r.v)}</option>`).join('')}</select></label><label class="field"><span>Menge (leer = alles)</span><input class="inp" id="ho-pq-${H.hid}" inputmode="decimal" placeholder="alles"></label></div>
    <div class="btns"><button class="btn sm" data-a="hoput" data-h="${H.hid}">In die Holding übertragen</button></div>`);
  const more = (A.pe || []).map(co => `<div><span>${esc(co.name)} <span class="small fg2">eigene Firma</span></span><b>${big(E.coValue(co))} <button class="btn sm ghost" data-a="hoputpe" data-h="${H.hid}" data-co="${esc(co.id)}">Einbringen</button></b></div>`);
  if (vOk) more.push(`<div><span>${esc(v.name)} <span class="small fg2">dein Startup</span></span><b>${big(E.totals(A).vent - E.vxHoldValue(A))} <button class="btn sm ghost" data-a="hoputl" data-h="${H.hid}" data-k="v">Einbringen</button></b></div>`);
  if (bOk) more.push(`<div><span>${esc(bk.nm)} <span class="small fg2">deine Bank</span></span><b>${big(E.totals(A).bank)} <button class="btn sm ghost" data-a="hoputl" data-h="${H.hid}" data-k="b">Einbringen</button></b></div>`);
  if (more.length) parts.push(`<div class="lines" style="margin-top:8px">${more.join('')}</div>`);
  if (!parts.length) return '';
  return `<h3 class="sh" style="margin-top:16px">Einbringen</h3>${parts.join('')}<p class="note">Ohne Gebühr und ohne Kursbewegung; Einstand und Sperrfristen wandern mit. In offenen Verkaufsorders reservierte Stücke bleiben im Privatdepot.</p>`;
}

function foundHTML(A, n) {
  const R = E.holdReqs(A), ok = R.every(r => r.ok), fee = E.holdFee(A);
  return `<section class="sec"${n ? '' : ' style="border-top:0;padding-top:0"'}><h2>${n ? 'Weitere Holding gründen' : 'Holding gründen'}</h2>
    <div class="lines">${R.map(r => `<div><span>${esc(r.t)}</span><b class="${r.ok ? 'up' : 'dn'}">${esc(r.v)} ${r.ok ? '✓' : '✗'}</b></div>`).join('')}</div>
    ${ok ? `<label class="field"><span>Name der Holding</span><input class="inp" id="ho-nm" maxlength="${HOLD.nameMax}" placeholder="z. B. Nordlicht Beteiligungs-AG"></label>
      <label class="field"><span>Stammkapital (mindestens ${big(HOLD.minCap)}, aus freiem Guthaben)</span><input class="inp" id="ho-cap" inputmode="decimal" value="${HOLD.minCap}"></label>
      <div class="btns"><button class="btn" data-a="hofound">Holding gründen</button></div>`
    : `<p class="note">Sobald alle Bedingungen erfüllt sind, kannst du hier gründen. Gründungsgebühr derzeit ${big(fee)}.</p>`}</section>`;
}

actions.hofound = () => {
  const name = ($('#ho-nm') || {}).value || '', cap = parseNum(($('#ho-cap') || {}).value || ''), fee = E.holdFee(S.A);
  openReview({ title: 'Holding gründen', lines: [['Name', esc(name)], ['Stammkapital aus deinem Guthaben', fmtE(cap, 0)], ['Gründungsgebühr an die Zentralbank', fmtE(fee, 0)], ['Zusammen', fmtE(cap + fee, 0)]],
    warn: `Die Gebühr ist verloren. Danach kostet die Holding monatlich ${fmt(HOLD.mFee * 100, 1)} % ihres Eigenkapitals, Entnahmen ${fmt(HOLD.outFee * 100, 0)} %.`, confirm: 'Gründen', run: () => act({ type: 'hfound', name, cap }, true) });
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
  const H = hOf(el); if (!H) return; const id = ($('#ho-ps-' + H.hid) || {}).value, x = id && E.I(id), p = x && S.A.pos[id]; if (!p) return;
  const raw = (($('#ho-pq-' + H.hid) || {}).value || '').trim(), qty = raw ? Math.min(parseNum(raw), p.qty) : p.qty;
  if (!(qty > 0)) { S.toast('Bitte eine Menge angeben.', 'dn'); return; }
  openReview({ title: 'Wertpapier einbringen', lines: [['Holding', esc(H.name)], ['Wertpapier', esc(x.name)], ['Menge', fmtQty(x, qty)], ['Kurswert', fmtE(E.posValue(id, { qty }), 0)], ['Gebühr', '0 €']], warn: `Zurückholen kostet später ${fmt(HOLD.backFee * 100, 0)} % vom dann aktuellen Kurswert.`, confirm: 'Übertragen', run: () => act({ type: 'hput', hid: H.hid, id, qty }, true) });
};
actions.hotake = el => {
  const H = hOf(el); if (!H) return; const id = el.dataset.id, x = E.I(id), p = H.pos[id]; if (!x || !p) return; const v = E.posValue(id, p);
  openReview({ title: 'Wertpapier zurückholen', lines: [['Aus', esc(H.name)], ['Wertpapier', esc(x.name)], ['Menge', fmtQty(x, p.qty)], ['Kurswert', fmtE(v, 0)], [`Gebühr ${fmt(HOLD.backFee * 100, 0)} % (zahlt die Holding)`, fee2(v)]], confirm: 'Zurückholen', run: () => act({ type: 'htake', hid: H.hid, id, qty: p.qty }, true) });
};
actions.hoputpe = el => {
  const H = hOf(el), co = (S.A.pe || []).find(c => c.id === el.dataset.co); if (!H || !co) return;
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
