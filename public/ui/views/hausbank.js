// Konto → Hausbank: Wahl der Hausbank für Verrechnungskonto und Startup, Sicherungsgrenze, Fonds, Warnungen.
import { S, E, esc, act, actions, $ } from '../store.js';
import { openReview } from './order.js';
const { fmt, fmtE, fDate } = E, DAYMS = 86400000;
const RT = { AAA: 'up', AA: 'up', A: 'up', BBB: '', BB: 'amb', B: 'dn', CCC: 'dn' };
export const dir = () => (E.M.ds && E.M.ds.bk) || {};
export const hbName = id => (dir()[id] || { nm: id }).nm;
const pct = (v, d = 2) => fmt(v * 100, d) + ' %';
function waitInfo(X) { if ((dir()[X.hb] || {}).gu) return 0; // Bank vor der Pleite: Wechsel sofort möglich
  const w = X.hbC && X.hbT ? X.hbT + 7 * DAYMS : 0; return w > E.M.t ? w : 0; }
function warnHTML(A) {
  const out = []; for (const [X, nm] of [[A, 'Verrechnungskonto'], [A.venture && A.venture.status !== 'failed' ? A.venture : null, 'Startup']]) { if (!X) continue; const g = dir()[X.hb]; if (!g) continue;
    if (g.gt) out.push(`<div class="alert"><div class="t"><b>Auszahlungsstopp bei ${esc(g.nm)}</b>${nm}: Guthaben über der Sicherungsgrenze (${fmtE(E.M.ds.lim, 0)}) ist gesperrt, ein Bankwechsel ist nicht möglich. Gesicherte Einlagen bleiben verfügbar.</div></div>`);
    else if (g.gu) out.push(`<div class="alert"><div class="t"><b>${esc(g.nm)} droht die Pleite (Rating CCC)</b>${nm}: Wechsle bis ${fDate(g.gu, true)} die Bank. Danach ist Guthaben über ${fmtE(E.M.ds.lim, 0)} gesperrt und bei einer Pleite teilweise verloren.</div></div>`);
    else if (g.rt === 'B') out.push(`<div class="alert amb"><div class="t"><b>${esc(g.nm)} hat nur Rating B</b>Die Bank ist anfällig. Erwäge einen Wechsel (Wartezeit 7 Tage).</div></div>`); }
  return out.join('');
}
function rowsHTML(X, who) {
  const D = E.M.ds, me = S.A.uid, w = waitInfo(X);
  return Object.entries(D.bk).sort((a, b) => b[1].c - a[1].c).map(([id, g]) => { const cur = X.hb === id, block = g.own === me ? 'eigene Bank' : g.gt || g.run ? 'unter Aufsicht' : w ? 'Wartezeit' : '';
    return `<div class="rrow" style="grid-template-columns:1fr auto"><span><b>${esc(g.nm)}</b> <span class="small ${RT[g.rt] || ''}">Rating ${g.rt}</span>${g.npc ? ' <span class="small fg2">KI-Bank</span>' : ' <span class="small fg2">Spielerbank</span>'}${g.gt ? ' <span class="small dn">Auszahlungsstopp</span>' : g.run ? ' <span class="small dn">Bank Run</span>' : ''}<br><span class="small fg2">Einlagenzins ${pct(g.cr)} · CET1 ${pct(g.r, 1)} · Ruf ${g.rep} · Kundeneinlagen ${E.fmtBig(g.c)} €</span></span>
      ${cur ? '<span class="small up">Hausbank</span>' : `<button class="btn sm ghost" data-a="hbpick" data-v="${id}" data-w="${who}" ${block ? `disabled title="${block}"` : ''}>Wählen</button>`}</div>`; }).join('');
}
export function hbHTML() {
  const A = S.A, D = E.M.ds; if (!D) return '<p class="note">Die Bankdaten werden geladen …</p>'; const v = A.venture && A.venture.status !== 'failed' ? A.venture : null, g = dir()[A.hb];
  const wA = waitInfo(A), U = S.UI.hb || (S.UI.hb = { who: 'a' }), X = U.who === 'v' && v ? v : A;
  return `${warnHTML(A)}<div class="lines"><div><span>Hausbank Verrechnungskonto</span><b>${esc(hbName(A.hb))}${g ? ` · ${g.rt}` : ''}</b></div>${v ? `<div><span>Hausbank Startup „${esc(v.name)}“</span><b>${esc(hbName(v.hb))}</b></div>` : ''}
    <div><span>Einlagenzins deiner Bank</span><b>${g ? pct(g.cr) : '–'} p. a.</b></div><div><span>Einlagensicherung je Kunde</span><b>${fmtE(D.lim, 0)}</b></div>
    <div><span>Sicherungsfonds</span><b>${E.fmtBig(Math.max(0, D.fund))} € <span class="small fg2">(${D.cov * 0.02 >= 1 ? `Ziel ${E.fmtBig(D.cov * 0.02)} €` : 'noch keine Einlagen zu sichern'})</span></b></div>
    <div><span>Dein Guthaben über der Grenze</span><b class="${A.cash > D.lim ? 'amb' : ''}">${A.cash > D.lim ? fmtE(A.cash - D.lim, 0) + ' ungesichert' : 'vollständig gesichert'}</b></div></div>
    ${!A.hbC ? '<p class="note"><b>Wähle deine Hausbank:</b> Dein Guthaben liegt dort als Einlage. Bis zur ersten Wahl nutzt du die Standardbank und kannst frei wechseln.</p>' : wA ? `<p class="note">Nächster Wechsel frühestens am ${fDate(wA, true)}.</p>` : ''}
    ${v ? `<div class="seg" style="margin:10px 0"><button data-a="hbwho" data-v="a" class="${X === A ? 'on' : ''}">Verrechnungskonto</button><button data-a="hbwho" data-v="v" class="${X === v ? 'on' : ''}">Startup</button></div>` : ''}
    <div class="rows" style="margin-top:8px">${rowsHTML(X, X === A ? 'a' : 'v')}</div>
    <p class="note">Einlagen sind bis zur Grenze durch den Fonds gesichert (Umlage aller Banken). Fällt eine Bank aus, gehen darüber liegende Beträge anteilig verloren. Die eigene Bank kann nicht Hausbank sein.</p>`;
}
let last = '';
export function hbUpdate() { const el = $('#a-hb'); if (!el) return; const h = hbHTML(); if (h !== last) { el.innerHTML = h; last = h; } }
actions.hbwho = el => { (S.UI.hb || (S.UI.hb = {})).who = el.dataset.v; last = ''; hbUpdate(); };
actions.hbpick = el => { const id = el.dataset.v, who = el.dataset.w, g = dir()[id], X = who === 'v' ? S.A.venture : S.A;
  openReview({ title: 'Hausbank wechseln', lines: [['Konto', who === 'v' ? `Startup „${esc(X.name)}“` : 'Verrechnungskonto'], ['Neue Hausbank', esc(g.nm)], ['Rating', g.rt], ['Einlagenzins', pct(g.cr)], ['Sicherung je Kunde', fmtE(E.M.ds.lim, 0)]],
    warn: 'Danach gilt 7 Tage Wartezeit bis zum nächsten Wechsel. Dein Guthaben ist dort Kundeneinlage; bei einer Bankpleite sind Beträge über der Sicherungsgrenze gefährdet.', confirm: 'Bank wählen', run: () => act({ type: 'hbset', id, who }, true) }); };
