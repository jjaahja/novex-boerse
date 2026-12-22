// Gemeinsamer Client-Zustand, Server-Aufrufe und kleine Helfer
import * as E from '../market.js';
import { burst } from './fx.js';
export { E };

export const S = {
  A: null, H: {}, ins: { hints: [], phase: null }, BANK: null, BOARD: [], ME: null, // H: Holdings, an denen der Spieler beteiligt ist (id → Holding)
  lastTick: 0, booted: false, wsOk: false, paused: '',
  UI: {
    route: 'home', back: 'home', mkt: 'stock', sort: 'cap', q: '', newsCat: 'all', newsView: 'feed', range: '1T', pRange: 'Max', cmp: false, candle: false, earn: 'eps', acct: 'cash', authMode: 'login',
    dv: { und: 'WELTIX', kind: 'ko', dir: 1, lev: 5, fac: 3, cp: 'C', exp: 1, strike: 4, cfdLev: 2, budget: '500', margin: '500' }
  }
};
// Holdings im Browser: Bewertung über ENV.hold (holding.js), gleiche Rechnung wie auf dem Server
E.ENV.hold = id => S.H[id] || null;
E.ENV.holds = () => Object.values(S.H);
E.ENV.acct = uid => S.A && S.A.uid === uid ? S.A : null; // eigenes Konto (Startup/Bank im Eigentum einer Holding)
export function setHolds(list) { const H = {}; for (const h of list || []) H[h.hid] = E.normalizeHolding(h); S.H = H; if (S.UI.as && !H[S.UI.as]) S.UI.as = null; }
export function putHold(m) { if (m.del) { delete S.H[m.del]; if (S.UI.as === m.del) S.UI.as = null; } else if (m.hold) S.H[m.hold.hid] = E.normalizeHolding(m.hold); }
// Depot, mit dem gerade gehandelt wird: privat oder eine Holding, deren Geschäftsführer man ist
export const myHolds = () => S.A ? Object.values(S.H).filter(H => H.gf === S.A.uid && !H.dead) : [];
// Registrierte Handler der Ansichten (Ereignis-Delegation in app.js)
export const actions = {}, inputs = {}, changes = {};
let refreshFn = () => { };
export const setRefresh = fn => { refreshFn = fn; };
export const refresh = () => refreshFn();

export const $ = (s, r = document) => r.querySelector(s);
export const esc = s => String(s === undefined || s === null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const sc = n => n > 1e-9 ? 'up' : n < -1e-9 ? 'dn' : '';
export const signE = (n, d = 2) => (n > 0 ? '+' : n < 0 ? '−' : '') + E.fmt(Math.abs(n), d) + ' €';
// Ab 1 Mio. € Kurzform („76,80 Mrd. €“); der genaue Betrag steht im Titel und erscheint beim Antippen.
// mny ist eine eigene Tippfläche – in Zeilen, die selbst Knöpfe sind, stattdessen shortE nehmen.
export const shortE = (n, d = 2) => E.fmtMoney(n, d, 1e6);
export const shortS = (n, d = 2) => (n > 0 ? '+' : n < 0 ? '−' : '') + shortE(Math.abs(n), d);
export const mny = (n, d = 2, sign = false) => { const t = sign ? shortS(n, d) : shortE(n, d); return Math.abs(n) >= 1e6 ? `<span class="mny" data-a="mny" title="${sign ? signE(n) : E.fmtE(n)}">${t}</span>` : t; };
actions.mny = el => S.toast(el.title, '');
export const pctS = (n, d = 2) => isFinite(n) ? (n > 0 ? '+' : n < 0 ? '−' : '') + E.fmt(Math.abs(n) * 100, d) + ' %' : '–';
export const initials = s => String(s).replace(/[^A-Za-zÄÖÜäöü ]/g, ' ').trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase() || '·';
// Zahleneingabe lesen (deutsch): „1.000“, „1.234,56“, „1,5 Mio.“, „2 Mrd“, „1 Bio.“, „3 Billionen“, „250k“, „−5“, „1e9“.
// Ein einzelner Punkt mit genau drei Ziffern danach ist ein Tausenderpunkt („1.000“ = 1000), sonst ein Dezimalpunkt („1.5“ = 1,5).
const NUM_UNITS = [
  [/^(trillionen|trillion|trio)$/, 1e18], [/^(billiarden|billiarde|brd)$/, 1e15], [/^(billionen|billion|bio|bn)$/, 1e12],
  [/^(milliarden|milliarde|mrd|md)$/, 1e9], [/^(millionen|million|mio|mi|m)$/, 1e6], [/^(tausend|tsd|t|k)$/, 1e3]
];
export function parseNum(s) {
  if (s === null || s === undefined) return NaN;
  if (typeof s === 'number') return isFinite(s) ? s : NaN;
  s = String(s).trim().toLowerCase().replace(/[\s\u00a0\u202f'’_%]|€|\$|eur(o)?$/g, '').replace(/[−–]/g, '-'); if (!s) return NaN;
  let mult = 1; const m = s.match(/^([+-]?[\d.,]*\d[\d.,]*(?:e[+-]?\d+)?)\.?([a-zäöü]+)\.?$/);
  if (m) { const u = NUM_UNITS.find(([re]) => re.test(m[2])); if (!u) return NaN; mult = u[1]; s = m[1]; }
  s = s.replace(/\.$/, '');
  if (!/^[+-]?(\d|[.,]\d)/.test(s) || /[^\d.,e+-]/.test(s)) return NaN;
  const dots = (s.match(/\./g) || []).length, commas = (s.match(/,/g) || []).length;
  if (dots && commas) { if (s.lastIndexOf(',') > s.lastIndexOf('.')) s = s.replace(/\./g, '').replace(',', '.'); else s = s.replace(/,/g, ''); } // 1.234,5 bzw. 1,234.5
  else if (commas > 1) s = s.replace(/,/g, ''); // 1,000,000
  else if (commas === 1) s = s.replace(',', '.');
  else if (dots > 1) s = s.replace(/\./g, ''); // 1.000.000
  else if (dots === 1 && /^[+-]?[1-9]\d{0,2}\.\d{3}$/.test(s)) s = s.replace('.', ''); // 1.000 → Tausenderpunkt
  const v = Number(s); return isFinite(v) ? v * mult : NaN;
}
// Ist ein Feld ein Zahlenfeld? (Text mit inputmode decimal/numeric oder type=number, keine Regler)
export const isNumField = el => !!el && el.tagName === 'INPUT' && (el.type === 'number' || ((el.type === 'text' || !el.getAttribute('type')) && /^(decimal|numeric)$/.test(el.getAttribute('inputmode') || '')));
// Bestätigung: Aktionen mit eingegebenen Zahlen laufen einmal über einen Prüfschritt (siehe ui/numinput.js)
let confirmDepth = 0;
export async function confirmed(fn) { confirmDepth++; try { return await fn(); } finally { confirmDepth--; } }
export const inConfirm = () => confirmDepth > 0;
const BF = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
export function berlinNow() { const n = Date.now(), p = {}; for (const x of BF.formatToParts(new Date(n))) p[x.type] = x.value; return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second); }

/* ---------- Server ---------- */
export async function getJSON(path) { try { const r = await fetch(path, { credentials: 'same-origin', cache: 'no-store' }); let d = {}; try { d = await r.json(); } catch { } return { status: r.status, data: d }; } catch { return { status: 0, data: {} }; } }
export async function post(path, body) {
  try { const r = await fetch(path, { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }); let d = {}; try { d = await r.json(); } catch { } return { status: r.status, data: d }; }
  catch { return { status: 0, data: { error: 'Keine Verbindung zum Server.' } }; }
}
// Aktion ausführen. quiet: Meldungen nicht als Toast zeigen (z. B. weil das Order-Sheet sie selbst anzeigt)
// Aktionen mit eingegebenen Zahlen, die noch keinen Prüfschritt hatten, gehen vorher über S.confirmAct (ui/numinput.js).
export async function act(body, quiet) {
  if (S.spy) { toast('Spieler-Ansicht: nur lesen. Oben „Zurück zur Konsole“.', 'dn'); return { ok: false, error: 'Nur-Lese-Ansicht.', notes: [] }; }
  if (!inConfirm() && S.confirmAct) { const c = S.confirmAct(body); if (c) return c.then(ok => ok ? confirmed(() => act(body, quiet)) : { ok: false, cancelled: true, error: 'Abgebrochen.', notes: [] }); }
  const r = await post('/api/action', body);
  if (r.status === 401) { location.reload(); return { ok: false, error: 'Bitte neu anmelden.' }; }
  const d = r.data || {};
  if (d.holds) setHolds(d.holds);
  if (d.acct) S.A = E.normalizeAccount(d.acct);
  if (d.ins) S.ins = d.ins;
  if (d.bank) S.BANK = d.bank;
  if (d.ok && S.inputsDone) S.inputsDone(); // erfolgreiche Aktion: gemerkte Eingaben freigeben, die Ansicht darf ihre Felder wieder neu füllen
  if (d.error === 'Unbekannte Aktion.') d.error = 'Der Server läuft noch mit einer älteren Version und kennt diese Funktion nicht. Bitte die neue Version hochladen (2-aktualisieren.bat) und die Seite neu laden.';
  if (!quiet) { for (const n of d.notes || []) toast(n.msg, n.tone); if (!d.ok) toast(d.error || 'Das hat nicht geklappt.', 'dn'); }
  refresh();
  return { ok: !!d.ok, error: d.error, notes: d.notes || [] };
}

/* ---------- Rückmeldungen ---------- */
export function toast(msg, tone) {
  const box = $('#toasts'); if (!box) return;
  const el = document.createElement('div'); el.className = 'toast ' + (tone || '');
  el.innerHTML = `<span class="m"></span><span>${esc(msg)}</span>`; box.appendChild(el);
  while (box.children.length > 3) box.firstChild.remove();
  try { S.sfx && S.sfx(tone); } catch { }
  setTimeout(() => el.remove(), tone === 'tier' || tone === 'ath' ? 7000 : 5000);
  if (tone === 'tier' || tone === 'ath') { S.celebrate = { msg, tone, t: Date.now() }; burst(); }
}

/* ---------- Lokale Einstellungen (Redesign): kleine Helfer für localStorage ---------- */
// Alles rein im Browser; Fehler (Privatmodus, voller Speicher) werden verschluckt.
export const lsGet = (k, d = null) => { try { const v = localStorage.getItem('novex-' + k); return v === null ? d : JSON.parse(v); } catch { return d; } };
export const lsSet = (k, v) => { try { if (v === null || v === undefined) localStorage.removeItem('novex-' + k); else localStorage.setItem('novex-' + k, JSON.stringify(v)); } catch { } };
// Zuletzt besuchte Ansichten (für den Hub „Mehr“ und die Befehlspalette)
export function noteVisit(key) { const L = lsGet('recent', []).filter(k => k !== key); L.unshift(key); lsSet('recent', L.slice(0, 8)); }
export const recentViews = () => lsGet('recent', []);
