// Benachrichtigungen: Glocke mit Verlauf, Zusammenfassung nach der Abwesenheit, Systembenachrichtigungen im Hintergrund-Tab
import { S, E, $, esc, sc, pctS, act, actions, toast } from './store.js';
import { upcoming } from './parts.js';

const KEY = 'novex-nf'; // 'off' | 'risk' | 'all'
export function pref() { try { return localStorage.getItem(KEY) || 'off'; } catch { return 'off'; } }
function setPref(v) { try { localStorage.setItem(KEY, v); } catch { } }
const TITLE = { risk: 'Risiko-Warnung', order: 'Order', money: 'Ertrag', venture: 'Startup', info: 'NOVEX' };
const ICON = '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>';
let isOpen = false, filt = 'all', seen = 0, baseTitle = '', seq = 0, lastSig = '';

const unread = () => (S.A ? E.nfUnread(S.A) : 0);
const unreadRisk = () => (S.A && S.A.nf || []).filter(n => n.t > (S.A.nfr || 0) && n.k === 'risk').length;
// Offene Hebel- oder Kreditrisiken: dann bleibt die Live-Verbindung im Hintergrund länger aktiv
export const hasRisk = A => !!A && (A.cash < 0 || (A.derivs || []).some(p => p.kind === 'ko' || p.kind === 'cfd' || p.kind === 'fac'));
export const hiddenDelay = () => pref() !== 'off' && hasRisk(S.A) ? 30 * 60e3 : 120e3;

export function bellHTML() {
  const n = unread(), r = unreadRisk();
  return `<button class="bell${r ? ' risk' : ''}" data-a="nfopen" aria-label="Benachrichtigungen${n ? `, ${n} ungelesen` : ''}" title="Benachrichtigungen"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON}</svg>${n ? `<span class="cnt">${n > 9 ? '9+' : n}</span>` : ''}</button>`;
}
export function syncTitle() {
  if (!baseTitle) baseTitle = document.title.replace(/^\(\d+\+?\)\s*/, '');
  const n = unread(); document.title = (n ? `(${n > 9 ? '9+' : n}) ` : '') + baseTitle;
  const L = S.A && S.A.nf || [], sig = L.length + ':' + (L[0] ? L[0].t : 0);
  if (isOpen && sig !== lastSig && $('#nf-t')) render(); lastSig = sig;
  if (!isOpen && S.A && wlChecked && wlChecked !== E.weekStart(E.M.t)) weekLetter();
}

/* ---------- Verlauf ---------- */
function ago(t) {
  const d = Math.max(0, E.M.t - t), m = Math.round(d / 60e3);
  if (m < 1) return 'gerade eben'; if (m < 60) return `vor ${m} Min.`; if (m < 24 * 60) return `vor ${Math.round(m / 60)} Std.`;
  return E.fDate(t) + ' · ' + E.fTime(t);
}
function host() { let h = $('#nfsheet'); if (!h) { h = document.createElement('div'); h.id = 'nfsheet'; document.body.appendChild(h); } return h; }
function permText() {
  if (!('Notification' in window)) return 'Dein Browser unterstützt keine Systembenachrichtigungen.';
  if (Notification.permission === 'denied') return 'Im Browser blockiert – erlaube Benachrichtigungen in den Website-Einstellungen.';
  return 'Erscheinen, solange NOVEX im Hintergrund offen ist. Mit offenem Kredit oder Hebelprodukten bleibt die Verbindung dann bis zu 30 Minuten aktiv. Ist die Seite geschlossen, ruht die Börse für dich – alles Verpasste findest du beim nächsten Besuch hier.';
}
function render() {
  const L = S.A && S.A.nf || [], kinds = Object.keys(E.NF_KINDS).filter(k => L.some(n => n.k === k)), list = L.filter(n => filt === 'all' || n.k === filt), p = pref();
  host().innerHTML = `<div class="scrim" data-a="nfbg"><div class="sheet nfs" role="dialog" aria-modal="true" aria-labelledby="nf-t">
    <div class="top"><div><h3 id="nf-t">Benachrichtigungen</h3><span class="small fg2">${L.length ? `${L.filter(n => n.t > seen).length} neu · die letzten ${L.length}` : 'Noch nichts passiert'}</span></div><button class="x" data-a="nfx" aria-label="Schließen">×</button></div>
    ${kinds.length > 1 ? `<div class="ranges" style="margin-top:0">${['all', ...kinds].map(k => `<button data-a="nffilt" data-v="${k}" class="${filt === k ? 'on' : ''}">${k === 'all' ? 'Alle' : E.NF_KINDS[k]}</button>`).join('')}</div>` : ''}
    ${list.length ? `<ul class="nfl">${list.map(n => `<li class="${n.t > seen ? 'new' : ''}"><span class="d ${n.k === 'risk' ? 'risk' : n.o === 'up' || n.o === 'div' || n.o === 'tier' || n.o === 'ath' ? 'up' : n.o === 'dn' ? 'dn' : ''}"></span><div><span class="small fg2">${esc(E.NF_KINDS[n.k] || '')} · ${ago(n.t)}</span><p>${esc(n.m)}</p></div></li>`).join('')}</ul>` : '<p class="note">Hier landen Margin Calls, Knock-outs, ausgeführte Orders, Dividenden und Startup-Entscheidungen – alles, was passiert, während du nicht hinschaust.</p>'}
    <div class="nfset"><span class="label">Systembenachrichtigungen</span>
      <div class="ranges" style="margin-top:6px">${[['off', 'Aus'], ['risk', 'Nur Risiko'], ['all', 'Alles']].map(([k, l]) => `<button data-a="nfpref" data-v="${k}" class="${p === k ? 'on' : ''}" aria-pressed="${p === k}">${l}</button>`).join('')}${p !== 'off' && 'Notification' in window && Notification.permission === 'granted' ? '<span class="sp"></span><button data-a="nftest">Test</button>' : ''}</div>
      <p class="small fg2" style="margin:6px 0 0">${permText()}</p></div>
  </div></div>`;
}
export function openNf() {
  if (!S.A) return; isOpen = true; seen = S.A.nfr || 0; filt = 'all'; render(); document.body.style.overflow = 'hidden';
  if (unread()) act({ type: 'nfread' }, true).then(syncTitle);
}
function closeNf() { isOpen = false; host().innerHTML = ''; document.body.style.overflow = ''; }
export const nfOpen = () => isOpen;
actions.nfopen = () => openNf();
actions.nfx = () => closeNf();
actions.nfbg = (el, ev) => { if (ev.target === el) closeNf(); };
actions.nffilt = el => { filt = el.dataset.v; render(); };
actions.nfpref = async el => {
  const v = el.dataset.v;
  if (v !== 'off' && 'Notification' in window && Notification.permission === 'default') { try { await Notification.requestPermission(); } catch { } }
  if (v !== 'off' && (!('Notification' in window) || Notification.permission !== 'granted')) { setPref('off'); toast('Der Browser hat Benachrichtigungen nicht erlaubt.', 'dn'); render(); return; }
  setPref(v); if (v !== 'off') registerSW(); render();
};
actions.nftest = () => sysNotify({ k: 'risk', msg: 'So sieht eine Warnung aus – zum Beispiel, wenn ein Hebelprodukt kurz vor dem Knock-out steht.' });
document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && isOpen) closeNf(); });

/* ---------- Systembenachrichtigungen ---------- */
let swReg = null;
export function registerSW() {
  if (swReg || !('serviceWorker' in navigator) || pref() === 'off') return;
  navigator.serviceWorker.register('/sw.js').then(r => { swReg = r; }).catch(() => { });
}
if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', ev => { if (ev.data === 'nfopen') openNf(); });
async function sysNotify(n) {
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  const title = 'NOVEX · ' + (TITLE[n.k] || 'Meldung'), opt = { body: n.msg, tag: 'novex-' + (n.k === 'risk' ? 'risk-' + seq++ : n.k), renotify: true, requireInteraction: n.k === 'risk' };
  try { if (swReg) { await swReg.showNotification(title, opt); return; } } catch { }
  try { const w = new Notification(title, opt); w.onclick = () => { window.focus(); openNf(); w.close(); }; } catch { }
}
// Live eintreffende Meldungen: Toast immer, Systembenachrichtigung nur wenn der Tab nicht im Blick ist
export function onNotes(notes) {
  const p = pref(), away = document.hidden || !document.hasFocus();
  for (const n of notes || []) if (p !== 'off' && away && n.nf && (p === 'all' || n.k === 'risk')) sysNotify(n);
  syncTitle();
}
/* ---------- Wochenbrief: montags (bzw. beim ersten Besuch der Woche) einmal – nur im Browser aus vorhandenen Daten ---------- */
const WL = 'novex-wl';
let wlChecked = 0;
export function weekLetterData(A, wk) {
  const W = 7 * E.DAY, from = wk - W, eq = (A.eq || []).filter(e => e[0] >= from - 15 * 60e3 && e[0] < wk && e[2] > 0);
  if (eq.length < 2) return null;
  const a = eq[0], b = eq[eq.length - 1], r = b[2] / a[2] - 1, ix = a[3] > 0 && b[3] > 0 ? b[3] / a[3] - 1 : null;
  let pk = 0, dd = 0; for (const e of eq) { if (e[2] > pk) pk = e[2]; else dd = Math.max(dd, 1 - e[2] / pk); }
  const tr = (A.hist || []).filter(h => h.t >= from && h.t < wk), pnl = tr.reduce((s, h) => s + (h.pnl || 0), 0), cost = tr.reduce((s, h) => s + (h.fee || 0) + (h.spr || 0) + (h.imp || 0), 0);
  const best = tr.filter(h => h.pnl > 0).sort((x, y) => y.pnl - x.pnl)[0], worst = tr.filter(h => h.pnl < 0).sort((x, y) => x.pnl - y.pnl)[0];
  return { r, ix, dd, val: b[1], n: tr.length, pnl, cost, best, worst };
}
export function weekLetter(force) {
  const A = S.A; if (!A || S.spy) return; const wk = E.weekStart(E.M.t), key = WL + (S.ME && S.ME.uid ? '-' + S.ME.uid : '');
  if (!force) { if (wlChecked === wk) return; wlChecked = wk; let last = 0; try { last = +localStorage.getItem(key) || 0; } catch { }
    if (last >= wk) return; if (!last) { try { localStorage.setItem(key, String(wk)); } catch { } return; } } // erster Besuch überhaupt: kein Brief, nur merken
  try { localStorage.setItem(key, String(wk)); } catch { }
  const d = weekLetterData(A, wk); if (!d) return;
  const L = (S.BANK && S.BANK.league || []).find(l => l.week === wk - 7 * E.DAY || l.week === E.weekStart(wk - E.DAY)), me = S.ME && S.ME.name, pl = L ? L.results.findIndex(x => x.name === me) : -1;
  const up = upcoming(7, true).slice(0, 5), fE = v => E.fmtE(v, 0);
  host().innerHTML = `<div class="scrim" data-a="nfbg"><div class="sheet nfs" role="dialog" aria-modal="true" aria-labelledby="wl-t">
    <div class="top"><div><h3 id="wl-t">Dein Wochenbrief</h3><span class="small fg2">Woche ab ${E.fDate(wk - 7 * E.DAY).slice(0, 6)}</span></div><button class="x" data-a="nfx" aria-label="Schließen">×</button></div>
    <div class="lines">
      <div><span>Deine Rendite</span><b class="${sc(d.r)}">${pctS(d.r, 2)}</b></div>
      ${d.ix !== null ? `<div><span>WELTIX zum Vergleich</span><b class="${sc(d.ix)}">${pctS(d.ix, 2)}</b></div>` : ''}
      <div><span>Größter Rückgang</span><b>${d.dd > 0.00005 ? '−' : ''}${E.fmt(d.dd * 100, 2)} %</b></div>
      <div><span>Vermögen zum Wochenschluss</span><b>${fE(d.val)}</b></div>
      <div><span>Trades · realisiert</span><b>${d.n} · <span class="${sc(d.pnl)}">${fE(d.pnl)}</span></b></div>
      <div><span>Handelskosten</span><b>${fE(d.cost)}</b></div>
      ${d.best ? `<div><span>Bester Abschluss</span><b class="up">${esc(d.best.nm)} +${fE(d.best.pnl)}</b></div>` : ''}
      ${d.worst ? `<div><span>Schwächster Abschluss</span><b class="dn">${esc(d.worst.nm)} ${fE(d.worst.pnl)}</b></div>` : ''}
      ${L ? `<div><span>Wochenliga</span><b>${pl >= 0 ? `Platz ${pl + 1} · +${fE(L.results[pl].prize)}` : L.results.length ? `Sieg: ${esc(L.results[0].name)}` : 'kein Gewinner'}</b></div>` : ''}
    </div>
    ${up.length ? `<p class="label" style="margin:14px 0 4px">Diese Woche wichtig für dich</p><div class="lines">${up.map(e => `<div><span>${E.fDate(e.t, true).slice(0, 9)} · ${esc(e.kind)}</span><b style="font-weight:500;text-align:right">${esc(e.txt)}</b></div>`).join('')}</div>` : ''}
    <p class="small fg2" style="margin:12px 0 0">${d.r > (d.ix ?? 0) ? 'Stark – du hast den Markt geschlagen.' : d.ix !== null ? 'Der Markt war diese Woche besser. Ein Blick auf Kosten und Rückgang lohnt sich.' : ''}</p>
  </div></div>`;
  isOpen = true; document.body.style.overflow = 'hidden';
}
actions.wlopen = () => weekLetter(true);
// Nach dem Login: Was ist passiert, während du weg warst?
export function catchUp() {
  registerSW(); syncTitle();
  const n = unread(), r = unreadRisk();
  if (r) { openNf(); return; }
  if (n && (S.A.nf || []).some(x => x.t > (S.A.nfr || 0) && E.M.t - x.t > 120e3)) toast(`Während du weg warst: ${n} neue Benachrichtigung${n > 1 ? 'en' : ''} – siehe Glocke oben.`, '');
  setTimeout(() => { if (!isOpen) weekLetter(); }, 1500);
}
