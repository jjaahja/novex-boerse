// Holdings: Gründung (hohe Hürden), Übersicht je Holding mit Depot, Orders, Einlage/Entnahme, Auflösung.
// Gehandelt wird über das normale Order-Sheet – dort wählt man das Depot („Privat“ oder eine Holding).
import { S, E, esc, sc, pctS, signE, parseNum, act, actions, $, myHolds } from '../store.js';
import { openReview } from './order.js';
const { fmt, fmtE, fmtBig, fDate, fmtQty, HOLD, HOLD_TIER } = E;

export const showHold = () => !!S.A && (myHolds().length > 0 || (S.A.tierMax || 0) >= HOLD_TIER);
const big = v => Math.abs(v) >= 1e6 ? fmtBig(v) + ' €' : fmtE(v, 0);
const last = {};
const put = (id, h) => { const el = $('#' + id); if (el && last[id] !== h) { el.innerHTML = h; last[id] = h; } };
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
      <div><span>Höchstens</span><b>${HOLD.max} Holdings, 4 Wochen Abstand</b></div></div>
      <p class="note">Liquide heißt: freies Euro-Guthaben. Wertpapiere, Kreditrahmen, Festgeld, Fremdwährung sowie Startup-, Bank- und Firmenwerte zählen nicht.</p></section>
    <section class="sec"><h2>So handelst du als Holding</h2><p class="note">Öffne ein Wertpapier und wähle im Order-Sheet oben das Depot der Holding. Käufe zahlt die Holding aus ihrem Guthaben, Erlöse und Dividenden fließen an sie. Dein Anteil zählt mit seinem Eigenkapitalwert zu deinem Vermögen.</p></section>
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
    ${pos.length ? `<div class="tbl"><table><thead><tr><th>Wert</th><th>Menge</th><th>Kurswert</th><th>G/V</th></tr></thead><tbody>${pos.map(r => `<tr><td style="text-align:left"><button class="link" data-go="i-${r.x.id}">${esc(r.x.name)}</button></td><td>${fmtQty(r.x, r.p.qty)}</td><td>${big(r.v)}</td><td class="${sc(r.v - r.p.cost)}">${signE(r.v - r.p.cost, 0)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="empty">Noch keine Positionen. Wähle „Als Holding handeln“ und öffne ein Wertpapier.</p>'}
    ${ords.length ? `<h3 class="sh" style="margin-top:16px">Offene Orders</h3><div class="lines">${ords.map(o => { const x = E.I(o.iid); return `<div><span>${E.SIDE_LBL[o.side] || o.side} ${x ? esc(x.name) : o.iid} · ${fmt(o.qty - o.filled, 4)}${o.limit ? ` · Limit ${fmt(o.limit, 2)}` : ''}${o.stop ? ` · Stop ${fmt(o.stop, 2)}` : ''}</span><b>${gf ? `<button class="btn sm ghost" data-a="hocancel" data-h="${H.hid}" data-id="${o.id}">Streichen</button>` : esc(o.status)}</b></div>`; }).join('')}</div>` : ''}
    ${gf ? `<h3 class="sh" style="margin-top:16px">Kapital</h3>
    <div class="row2"><label class="field"><span>Betrag</span><input class="inp" id="ho-amt-${H.hid}" inputmode="decimal" placeholder="z. B. 10 Mio"></label><div class="btns" style="align-self:end"><button class="btn sm" data-a="hodep" data-h="${H.hid}">Einlegen</button><button class="btn sm ghost" data-a="howd" data-h="${H.hid}">Entnehmen</button></div></div>
    <p class="note">Einlagen kommen aus deinem freien Guthaben. Entnahmen zahlen ${fmt(HOLD.outFee * 100, 0)} % Ausschüttungsgebühr und gehen nur bis ${big(HOLD.minRun)} Eigenkapital – darunter bleibt nur die Auflösung.</p>
    <h3 class="sh" style="margin-top:16px">Verwaltung</h3>
    <div class="row2"><label class="field"><span>Name</span><input class="inp" id="ho-rn-${H.hid}" maxlength="${HOLD.nameMax}" value="${esc(H.name)}"></label><div class="btns" style="align-self:end"><button class="btn sm ghost" data-a="horen" data-h="${H.hid}">Umbenennen</button></div></div>
    <div class="btns" style="margin-top:8px"><button class="btn sm ghost" data-a="hodrip" data-h="${H.hid}">Dividenden-Wiederanlage: ${H.drip ? 'an' : 'aus'}</button><button class="btn sm ghost" data-a="hoclose" data-h="${H.hid}">Auflösen</button></div>` : ''}
  </section>`;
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
