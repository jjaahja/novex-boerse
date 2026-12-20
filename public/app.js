// NOVEX Börse – Browser-Einstieg: Anmeldung, Live-Verbindung, Navigation, Ereignisse
import { BUILD } from './version.js';
import { unpackSeries } from './pack.js';
import { S, E, $, esc, toast, getJSON, post, actions, inputs, changes, setRefresh, berlinNow, act, setHolds, putHold } from './ui/store.js';
import { togglePop, hidePop } from './ui/glossary.js';
import { hover } from './ui/chart.js';
import * as Palette from './ui/palette.js';
import * as Home from './ui/views/home.js';
import * as Markets from './ui/views/markets.js';
import * as Detail from './ui/views/detail.js';
import * as News from './ui/views/news.js';
import * as Account from './ui/views/account.js';
import * as Progress from './ui/views/progress.js';
import * as Order from './ui/views/order.js';
import * as Macro from './ui/views/macro.js';
import * as Companies from './ui/views/companies.js';
import * as DerivPos from './ui/views/derivpos.js';
import * as Venture from './ui/views/venture.js';
import * as Notify from './ui/notify.js';
import * as Pulse from './ui/views/pulse.js';
import * as Bank from './ui/views/bank.js';
import './ui/views/bank-dep.js'; // Tabs „Kunden & Sicherung“, „Lizenzen & Aufsicht“
import * as Admin from './ui/views/admin.js';
import * as Players from './ui/views/players.js';
import * as Casino from './ui/views/casino.js';
import * as Holdings from './ui/views/holding.js';
import * as WorldX2 from './ui/views/x2.js';
import { P3 } from './ui/views/p3.js'; // Phase 3: Immobilien, Auktionshaus, Besitz, Broker, High Roller
import * as Guild from './ui/views/guild.js';
import * as Power from './ui/views/power.js';
import './ui/minigame.js'; // Deep Work: registriert actions.mgopen
const { fDate, fTime, dayStart, nextOpenFrom, MIN } = E;

S.toast = toast; S.berlin = berlinNow;
const More = {
  render: () => `<div class="stack" style="gap:16px"><h1 class="h1">Mehr</h1><div class="rows">${[['pulse', 'Pulse', 'Thesen, Calls und Whale-Moves – der Social Feed der Börse'], ['ventures', 'Ventures', 'Dein eigenes Startup – von der Garage bis zur Börse'], ['bank', 'Meine Bank', 'Geschäftsbank, Research, eigene ETFs und Zertifikate, Investment Banking'], ['makro', 'Makro', 'Konjunktur, Inflation, Zinsen, Zölle und Politik'], ['firmen', 'Unternehmen', 'Beteiligungen, Übernahmen und eigene Firmen'], ['holding', 'Holdings', 'Eigene Holding-Gesellschaften mit eigenem Depot – ab Stufe Börsenlegende'], ['spieler', 'Spieler', 'Kennzahlen der Mitspieler: Vermögen, Rendite, Startups, Pulse'], ['fortschritt', 'Fortschritt', 'Stufen, Erfolge, Rangliste, Lizenzen'], ['casino', 'Casino', 'Roulette und Blackjack mit Mitspielern – zählt nicht in Liga und Rendite'], ...P3.nav, ...(Admin.showAdmin() ? [['admin', 'Admin-Konsole', 'Spieler, Startups, Banken, Markt, Monitoring, Einstellungen']] : [])].map(([k, l, d]) => `<button class="r noav" data-go="${k}"><span><span class="nm" style="display:block">${l}</span><span class="sub" style="display:block">${d}</span></span><span></span><span class="val">›</span></button>`).join('')}</div></div>`,
  update() { }
};
const VIEWS = { home: Home, markt: Markets, ventures: Venture, makro: Macro, news: News, pulse: Pulse, bank: Bank, admin: Admin, konto: Account, firmen: Companies, holding: Holdings, welt: WorldX2, fortschritt: Progress, spieler: Players, casino: Casino, mehr: More };
const ICON = {
  home: '<path d="M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6h-6v6H5a1 1 0 0 1-1-1z"/>',
  markt: '<path d="M4 18l5-6 4 3 7-9"/><path d="M15 6h5v5"/>',
  news: '<path d="M5 5h11v14H6a1 1 0 0 1-1-1z"/><path d="M16 9h3v9a1 1 0 0 1-1 1h-2M8 9h5M8 12h5M8 15h3"/>',
  konto: '<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18M16 15h2"/>',
  fortschritt: '<path d="M6 20V10M12 20V4M18 20v-7"/>',
  mehr: '<circle cx="5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="19" cy="12" r="1.4"/>'
};
const NAV = [['home', 'Übersicht'], ['markt', 'Markt'], ['ventures', 'Ventures'], ['makro', 'Makro'], ['news', 'News'], ['pulse', 'Pulse'], ['konto', 'Konto'], ['firmen', 'Unternehmen'], ['holding', 'Holdings'], ['welt', 'Welt'], ['bank', 'Bank'], ['spieler', 'Spieler'], ['fortschritt', 'Fortschritt'], ['casino', 'Casino'], ['admin', 'Admin']];
// Phase 5 (Mehrspieler-Tiefe): Gilden und Machtspiele – eigene Zeilen, unabhängig von der Navigationsgruppierung
NAV.push(['gilde', 'Gilden'], ['macht', 'Machtspiele']); Object.assign(VIEWS, { gilde: Guild, macht: Power });
{ const r = More.render, rows = [['gilde', 'Gilden', 'Gemeinsame Kasse, Wochenziele und Gilden-Punkte'], ['macht', 'Machtspiele', 'Übernahme-Abwehr, Aufsicht, Aktivisten, Spionage, Zentralbank']].map(([k, l, d]) => `<button class="r noav" data-go="${k}"><span><span class="nm" style="display:block">${l}</span><span class="sub" style="display:block">${d}</span></span><span></span><span class="val">›</span></button>`).join(''); More.render = () => r().replace(/<\/div><\/div>\s*$/, () => rows + '</div></div>'); }
const SYS = { markt: 'mkt', ventures: 'ven', bank: 'bank', makro: 'mac', pulse: 'pulse' }; // Kennfarbe je Spielsystem (Punkt in der Navigation)
Object.assign(VIEWS, P3.views); // Phase 3 (Gruppe „Spiel“)
NAV.splice(NAV.length - 1, 0, ...P3.nav.map(([k, l]) => [k, l]));
const BNAV = [['home', 'Übersicht'], ['markt', 'Markt'], ['news', 'News'], ['konto', 'Konto'], ['mehr', 'Mehr']];
let WS = null, wsRetry = 1000, hideTimer = null, loading = false;

/* ---------- Navigation ---------- */
const isDetail = r => r.startsWith('i-') || r.startsWith('p-'); // Wertpapier- oder Hebelposition
const validRoute = r => !!r && (VIEWS[r] || r === 'hebel' || (r.startsWith('i-') && E.M && E.M.inst[r.slice(2)]) || /^p-\d+$/.test(r));
export function go(route) {
  if (!validRoute(route)) route = 'home';
  if (route === 'hebel') { S.UI.mkt = 'lever'; route = 'markt'; }
  const from = S.UI.route; (S.scrollPos || (S.scrollPos = {}))[from] = window.scrollY; // Scroll-Position merken
  if (!isDetail(route) && route !== S.UI.route) S.UI.back = route;
  if (isDetail(route) && !isDetail(S.UI.route)) S.UI.back = S.UI.route;
  if (from === 'casino' && route !== 'casino') Casino.casinoLeave(); // Tisch verlassen (laufende Hand: automatisch Stand)
  S.UI.route = route; hover.id = null; hover.a = null; hidePop(); S.qa = null;
  // Detailansichten bekommen einen eigenen Verlaufseintrag: „Zurück“ im Browser oder am Handy führt zur Liste zurück
  try { if (location.hash.slice(1) !== route) { if (isDetail(route) && !isDetail(from)) history.pushState(null, '', '#' + route); else history.replaceState(null, '', '#' + route); } } catch { }
  buildView();
  const back = isDetail(from) && !isDetail(route) && S.scrollPos[route] !== undefined;
  window.scrollTo(0, back ? S.scrollPos[route] : 0);
}
S.go = go;
function navHTML(bottom) {
  const r = S.UI.route, act0 = isDetail(r) ? S.UI.back : r, badge = S.A && S.A.bonus.day !== dayStart(berlinNow()), pn = E.inboxUnread(S.A);
  const active = bottom && ['ventures', 'makro', 'firmen', 'holding', 'spieler', 'fortschritt', 'casino', 'bank', 'admin', ...P3.keys].includes(act0) ? 'mehr' : bottom && act0 === 'pulse' ? 'news' : act0;
  return (bottom ? BNAV : NAV).filter(([k]) => (k !== 'bank' || Bank.showBank(S.A)) && (k !== 'holding' || Holdings.showHold()) && (k !== 'admin' || Admin.showAdmin())).map(([k, l]) => `<button data-go="${k}" class="${active === k ? 'on' : ''}" ${!bottom && SYS[k] ? `data-sys="${SYS[k]}" ` : ''}${active === k ? 'aria-current="page"' : ''}>${bottom ? `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[k]}</svg>` : ''}${l}${(k === 'fortschritt' || (bottom && k === 'mehr')) && badge ? '<span class="badge" aria-label="Tagesbonus verfügbar"></span>' : ''}${(k === 'pulse' || (bottom && k === 'news')) && pn ? `<span class="pcnt" aria-label="${pn} neue Interaktionen">+${pn > 9 ? '9' : pn}</span>` : ''}</button>`).join('');
}
function buildNav() { $('#tabs').innerHTML = navHTML(false); $('#bnav').innerHTML = navHTML(true); }
// Zone je Spielsystem (Broker Plus): tönt Kopfband, aktiven Reiter und Umschalter; Fortschritt bekommt den Spielbrett-Stil
const ZONE = { markt: 'mkt', ventures: 'ven', bank: 'bank', makro: 'mac', pulse: 'pulse', firmen: 'ven', holding: 'ven', fortschritt: 'game', spieler: 'game', casino: 'game', immo: 'game', auktion: 'game', besitz: 'game', handel: 'game', highroller: 'game' };
const zoneOf = r => r.startsWith('i-') || r.startsWith('p-') ? 'mkt' : ZONE[r] || '';
function buildView() {
  buildNav(); const r = S.UI.route, v = $('#view'), z = zoneOf(r), de = document.documentElement;
  if ((de.dataset.zone || '') !== z) { if (z) de.dataset.zone = z; else delete de.dataset.zone; }
  v.innerHTML = r.startsWith('i-') ? Detail.render(r.slice(2)) : r.startsWith('p-') ? DerivPos.render(r.slice(2)) : VIEWS[r].render();
  update();
}
S.rebuild = buildView;
function updateView() { const r = S.UI.route; try { if (r.startsWith('i-')) Detail.update(r.slice(2)); else if (r.startsWith('p-')) DerivPos.update(r.slice(2)); else VIEWS[r].update(); } catch (e) { console.error(e); } }
S.redraw = updateView;
function update() {
  if (!S.booted) return;
  updateStatus(); updateTopbar(); updateView(); Order.updateOrder(); Notify.syncTitle();
  setMood();
  const badge = S.A.bonus.day !== dayStart(berlinNow()), pn = E.inboxUnread(S.A); if (badge !== !!$('#tabs .badge') || pn !== S.navPn) { S.navPn = pn; buildNav(); }
}
setRefresh(update);
// Marktstimmung: Fläche und Kopflinie folgen der Tagesveränderung des Depots. Nur bei einem Wechsel wird das DOM angefasst.
function setMood() {
  if (S.moodKey === S.lastTick && S.moodA === S.A) return; S.moodKey = S.lastTick; S.moodA = S.A; // einmal je Takt bzw. neuem Kontostand
  let m = 'flat'; try { const r = Home.todayDelta(S.A).rel; m = r > 0.003 ? 'good' : r < -0.003 ? 'bad' : 'flat'; } catch { }
  if (document.documentElement.dataset.mood !== m) document.documentElement.dataset.mood = m;
}
function updateTopbar() {
  const a = S.ann && S.ann.until > Date.now() && S.annHide !== S.ann.t ? S.ann : null;
  const h = Admin.spyBar() + (E.M && E.M.halt ? '<div class="ann-bar halt wrap"><span><b>Handelsstopp:</b> Der Betreiber hat den Handel vorübergehend ausgesetzt. Kurse stehen, Orders werden abgelehnt.</span></div>' : '') + (a ? `<div class="ann-bar wrap"><span><b>Ankündigung:</b> ${esc(a.txt)}</span><button class="btn sm ghost" data-a="annhide">Ausblenden</button></div>` : '');
  const box = $('#topbar'); if (box && box.dataset.h !== h) { box.dataset.h = h; box.innerHTML = h; }
}
actions.annhide = () => { S.annHide = S.ann && S.ann.t; update(); };
function updateStatus() {
  const M = E.M, now = berlinNow(), open = M.isOpen;
  const st = open ? `<span title="Börse offen"><span class="dot on"></span><span class="stl">Börse offen</span></span>` : `<span title="Geschlossen"><span class="dot"></span><span class="stl">Geschlossen</span><span class="hide-m stl"> · ab ${dayStart(nextOpenFrom(M.t)) === dayStart(now) ? '' : fDate(nextOpenFrom(M.t), true).slice(0, 2) + ' '}08:00</span></span>`;
  $('#status').innerHTML = `${st}<span class="clk">${fTime(now)}</span><span class="clk" title="Verbindung">${S.wsOk ? '' : S.paused === 'tabs' ? 'in anderem Tab aktiv' : 'offline'}</span><button class="kbtn" data-a="pal" aria-label="Suchen und Befehle (Strg+K)" title="Suchen und Befehle (Strg+K)"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><kbd class="hide-m">Strg K</kbd></button>${Notify.bellHTML()}<button class="me" data-a="logout" title="Abmelden">${esc(S.ME.name)} · Abmelden</button>`;
}

/* ---------- Daten & Live-Verbindung ---------- */
async function loadState() {
  if (loading) return; loading = true;
  try {
    const r = await getJSON('/api/state');
    if (r.status === 401) { showAuth(); return; }
    if (r.status !== 200) { toast('Server nicht erreichbar.', 'dn'); return; }
    if (checkBuild(r.data.b)) return;
    for (const id in r.data.M.inst) { const x = r.data.M.inst[id]; x.c1 = unpackSeries(x.c1); x.cD = unpackSeries(x.cD); } // kompakt übertragene Kerzen
    E.setMarket(r.data.M); S.seq = r.data.M.seq || 0; if (!S.spy) setHolds(r.data.holds); if (S.spy) S.ownA = E.normalizeAccount(r.data.acct); else S.A = E.normalizeAccount(r.data.acct); S.ann = r.data.ann || null; S.ins = r.data.ins || { hints: [] }; S.BANK = r.data.bank; S.BOARD = r.data.board; S.ME = r.data.me; S.lastTick = Date.now();
  } finally { loading = false; }
}
function connectWS() {
  if (WS) { const o = WS; WS = null; try { o.close(1000); } catch { } }
  S.paused = '';
  const ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/api/ws'); WS = ws;
  ws.onopen = () => { S.wsOk = true; wsRetry = 1000; if (S.booted) updateStatus(); };
  ws.onmessage = ev => {
    if (ev.data === 'pong') return; let m; try { m = JSON.parse(ev.data); } catch { return; }
    if (m.type === 'tick') applyTick(m);
    else if (m.type === 'ann') { S.ann = m.ann; update(); }
    else if (m.type === 'news' && E.M) { const i = E.M.news.findIndex(x => x.n === m.n); if (i >= 0) { if (m.item) E.M.news[i] = m.item; else E.M.news.splice(i, 1); } update(); } // Admin hat eine Meldung bearbeitet oder gelöscht
    else if (m.type === 'acct') { if (S.spy) { S.ownA = E.normalizeAccount(m.acct); return; } S.A = E.normalizeAccount(m.acct); if (m.ins) S.ins = m.ins; for (const n of m.notes || []) toast(n.msg, n.tone); update(); Notify.onNotes(m.notes); }
    else if (m.type === 'mp' && E.M) { E.M.mp = m.mp; update(); } // Phase 5: Gilden, Abwehr usw.
    else if (m.type === 'hold') { if (S.spy) return; putHold(m); update(); }
    else if (m.type === 'cas') Casino.onMsg(m);
    else if (m.type === 'board') { S.BOARD = m.board; S.BANK = m.bank; if (S.UI.route === 'fortschritt' || S.UI.route === 'spieler' || S.UI.route === 'pulse') updateView(); }
  };
  ws.onclose = ev => {
    if (WS !== ws) return; S.wsOk = false; if (S.booted) updateStatus();
    if (ev.code === 4001) { showAuth(); return; }
    if (ev.code === 4002) { S.paused = 'tabs'; WS = null; if (S.booted) updateStatus(); return; }
    setTimeout(() => { if (WS === ws && S.ME && !S.paused) connectWS(); }, wsRetry); wsRetry = Math.min(30000, wsRetry * 2);
  };
}
function pauseWS(reason) { S.paused = reason; if (WS) { const w = WS; WS = null; try { w.close(1000, 'pausiert'); } catch { } } S.wsOk = false; if (S.booted) updateStatus(); }
async function resumeWS() { if (!S.booted || (WS && WS.readyState <= 1)) return; if (Date.now() - S.lastTick > 15000) { await loadState(); update(); } connectWS(); }
setInterval(() => { if (WS && WS.readyState === 1 && !document.hidden) WS.send('ping'); }, 50000);
const HOUR = 3600000;
function putCandle(arr, k, max) { const l = arr[arr.length - 1]; if (l && l[0] === k[0]) arr[arr.length - 1] = k; else if (!l || k[0] > l[0]) { arr.push(k); if (arr.length > max) arr.shift(); } }
// Stundenkerzen (für „1W“) laufend aus den Minutenkerzen fortschreiben
function feedHour(x, k) {
  if (!x.cH || !x.histT) return; const hb = Math.floor(k[0] / HOUR) * HOUR, l = x.cH[x.cH.length - 1];
  if (l && l[0] === hb) { l[2] = Math.max(l[2], k[2]); l[3] = Math.min(l[3], k[3]); l[4] = k[4]; } else if (!l || hb > l[0]) { x.cH.push([hb, k[1], k[2], k[3], k[4], k[5]]); if (x.cH.length > 120) x.cH.shift(); }
}
// Neue Version auf dem Server (Deploy, während der Tab offen war) → einmal neu laden, statt mit altem Code weiterzurechnen
function checkBuild(b) {
  if (!b || b === BUILD) return false;
  let n = 0; try { n = +sessionStorage.getItem('novex-reload-' + b) || 0; sessionStorage.setItem('novex-reload-' + b, n + 1); } catch { }
  if (n < 2) { location.reload(); return true; }
  return false;
}
async function applyTick(m) {
  if (checkBuild(m.b)) return;
  try { await applyTickInner(m); } catch (e) { console.error(e); await loadState(); update(); } // unlesbarer Takt → vollständigen Stand laden
}
async function applyTickInner(m) {
  const M = E.M; if (!M) return;
  const gap = S.seq && m.seq && m.seq !== S.seq + 1; // verpasster Takt → Stand neu laden
  if (m.resync || gap || (M.isOpen && m.t - M.t > 3 * MIN)) { await loadState(); update(); return; }
  S.seq = m.seq;
  Object.assign(M, { t: m.t, isOpen: m.isOpen, lv: m.lv, r: m.r, slope: m.slope, U: m.U, week: m.week, lastClose: m.lastClose, eqMark: m.eqMark });
  if (m.idsV !== undefined && M.idsV !== undefined && m.idsV !== M.idsV) { await loadState(); update(); return; } // Börsengang oder Delisting
  for (const k of E.P3_KEYS) if (m[k] !== undefined) M[k] = m[k]; // Phase 3 (p3.js)
  for (const k of ['lz', 'infl', 'reg', 'rp', 'cb', 'cpi', 'events', 'fr', 'pol', 'ma', 'dx', 'ipo', 'vx', 'vl', 'pl', 'sh', 'ds', 'bkLg', 'halt', 'ch', 'sl', 'x2', 'mp']) if (m[k] !== undefined) M[k] = m[k];
  if (m.du !== undefined) M.du = Object.assign(M.du || { seq: 0, log: [] }, { list: m.du }); if (m.co !== undefined) M.co = Object.assign(M.co || { seq: 0 }, { list: m.co });
  if (m.mac) M.mac = m.mac.h ? m.mac : Object.assign({}, m.mac, { h: (M.mac && M.mac.h) || [] });
  if (m.bank) S.BANK = m.bank;
  for (const id in m.d) {
    const x = M.inst[id], a = m.d[id]; if (!x) continue;
    const p = a[0]; x.price = p; x.lc = p; x.dv = a[1]; x.dt = a[2];
    const ex = m.x[id], k = a.length > 3 ? [m.kb, a[3], a[4], a[5], p, a[6]] : ex && ex.k;
    if (ex) {
      for (const key of ['do', 'pc', 'hi', 'lo', 'halt', 'why', 'eps', 'fin', 'comp', 'ts', 'dirty', 'acc', 'mdur', 'ytm', 'tri', 'spr', 'idio', 'matured', 'ci', 'nav', 'prem', 'ff']) if (key in ex) x[key] = ex[key];
      if (ex.tn) { x.ts = ex.tn.concat(x.ts || []).slice(0, 8); }
      if ('lq' in ex) x.liq = ex.lq;
      if (ex.k0) { putCandle(x.c1, ex.k0, 900); feedHour(x, ex.k0); }
      if (ex.cd) putCandle(x.cD, ex.cd, 400);
    }
    if (k) { putCandle(x.c1, k, 900); feedHour(x, k); x.hi = Math.max(x.hi, k[2]); x.lo = Math.min(x.lo, k[3]); }
  }
  for (const n of (m.news || []).slice().reverse()) if (!M.news.some(o => o.n === n.n)) M.news.unshift(n);
  M.news.sort((a, b) => b.n - a.n); if (M.news.length > 300) M.news.length = 300;
  if (m.pulse) { E.pulseMerge(m.pulse); S.pulseV = (S.pulseV || 0) + 1; }
  S.lastTick = Date.now();
  // Sparmodus: nur jeden dritten Takt neu zeichnen (Status immer), außer ein Order-Sheet ist offen
  if (S.mgOpen) { updateStatus(); return; } // Minigame offen: Daten kommen an, die Ansicht wird erst beim Schließen neu gezeichnet
  if (S.save && !Order.isOpenSheet() && ((S.saveN = (S.saveN || 0) + 1) % 3)) { updateStatus(); return; }
  update();
}
// Lange Kursverläufe (Minuten des Tages, Stunden, ein Jahr Tageskerzen) erst laden, wenn ein Chart sie braucht
const histLoading = new Set();
export async function ensureHist(id) {
  const x = E.M && E.M.inst[id]; if (!x || x.histT || histLoading.has(id)) return;
  histLoading.add(id);
  try { const r = await getJSON('/api/hist?id=' + encodeURIComponent(id)); if (r.status === 200 && r.data.c1) { const h = r.data; const last = x.c1[x.c1.length - 1]; x.c1 = h.c1; if (last) putCandle(x.c1, last, 900); x.cH = h.cH; x.cD = h.cD; x.histT = Date.now(); S.redraw && S.redraw(); } }
  finally { histLoading.delete(id); }
}
S.ensureHist = ensureHist;
Palette.init({ nav: NAV.filter(n => n[0] !== 'admin'), go: r => { if (Order.isOpenSheet()) Order.close(); go(r); }, order: (id, side, pre) => Order.openOrder(id, side, pre) });

/* ---------- Anmeldung ---------- */
function showAuth() {
  S.ME = null; S.booted = false; if (WS) { const w = WS; WS = null; try { w.close(); } catch { } }
  $('#tabs').hidden = true; $('#bnav').hidden = true; $('#status').innerHTML = '';
  const mode = S.UI.authMode;
  $('#view').innerHTML = `<div class="auth"><div><span class="label">Börsenspiel für Freunde</span><h1 class="h1">NOVEX</h1><p class="lead">Ein gemeinsamer Markt mit erfundenen Unternehmen, echten Wirtschaftszyklen und Quartalszahlen. Starte klein, lerne den Markt kennen und bau dein Vermögen auf.</p></div>
    <div class="seg"><button data-a="authmode" data-v="login" class="${mode === 'login' ? 'on' : ''}">Anmelden</button><button data-a="authmode" data-v="register" class="${mode === 'register' ? 'on' : ''}">Registrieren</button></div>
    <form id="authform" class="stack" novalidate>
      <label class="field"><span>Spielername</span><input class="inp" id="au-name" autocomplete="username" maxlength="20" required></label>
      <label class="field"><span>Passwort</span><input class="inp" id="au-pw" type="password" autocomplete="${mode === 'login' ? 'current-password' : 'new-password'}" minlength="8" required></label>
      ${mode === 'register' ? `<label class="field"><span>Einladungscode</span><input class="inp" id="au-inv" autocomplete="off" required></label><p class="note">Den Code bekommst du von der Person, die die Börse betreibt. Name: 3–20 Zeichen (Buchstaben, Ziffern, _ und -), Passwort ab 8 Zeichen.</p>` : ''}
      <button class="btn full" type="submit">${mode === 'login' ? 'Anmelden' : 'Konto eröffnen'}</button><p class="err" id="au-msg" role="status"></p></form></div>`;
  $('#authform').addEventListener('submit', async ev => {
    ev.preventDefault(); const body = { name: $('#au-name').value.trim(), pw: $('#au-pw').value }; if (mode === 'register') body.invite = $('#au-inv').value;
    const msg = $('#au-msg'); msg.className = 'note'; msg.textContent = 'Einen Moment …';
    const r = await post(mode === 'login' ? '/api/login' : '/api/register', body);
    if (!r.data.ok) { msg.className = 'err'; msg.textContent = r.data.error || 'Fehler.'; return; }
    await start();
  });
}
actions.authmode = el => { S.UI.authMode = el.dataset.v; showAuth(); };
actions.logout = async () => { await post('/api/logout', {}); S.UI.authMode = 'login'; Order.close(); showAuth(); };

/* ---------- Ereignisse ---------- */
document.addEventListener('click', ev => {
  const term = ev.target.closest('[data-term]'); if (term) { ev.preventDefault(); togglePop(term); return; }
  if (!ev.target.closest('.pop')) hidePop();
  const t = ev.target.closest('[data-go],[data-a]'); if (!t) return;
  if (t.dataset.go) { ev.preventDefault(); if (Order.isOpenSheet()) Order.close(); go(t.dataset.go); return; }
  const fn = actions[t.dataset.a]; if (fn) { if (t.tagName === 'BUTTON' || t.tagName === 'A') ev.preventDefault(); fn(t, ev); }
});
document.addEventListener('input', ev => { const f = inputs[ev.target.id]; if (f) f(ev.target, ev); });
document.addEventListener('change', ev => { const f = changes[ev.target.id]; if (f) f(ev.target, ev); });
document.addEventListener('toggle', () => updateView(), true);
let raf = 0;
document.addEventListener('pointermove', ev => {
  const cv = ev.target;
  if (!(cv instanceof HTMLCanvasElement) || !cv.classList.contains('chart')) { if (hover.id && hover.a === null) { hover.id = null; if (!raf) raf = requestAnimationFrame(() => { raf = 0; updateView(); }); } return; }
  const r = cv.getBoundingClientRect(); hover.id = cv.id; hover.x = ev.clientX - r.left;
  if (!raf) raf = requestAnimationFrame(() => { raf = 0; updateView(); });
});
// Chart-Zeitreise: gedrückt halten und ziehen misst die Spanne (nur Zeichnen im Browser, keine Anfrage)
document.addEventListener('pointerdown', ev => {
  const cv = ev.target; if (!(cv instanceof HTMLCanvasElement) || !cv.classList.contains('chart') || ev.button > 0) return;
  const r = cv.getBoundingClientRect(); hover.id = cv.id; hover.x = hover.a = ev.clientX - r.left;
  if (!raf) raf = requestAnimationFrame(() => { raf = 0; updateView(); });
});
const endSpan = () => { if (hover.a === null) return; hover.a = null; if (!raf) raf = requestAnimationFrame(() => { raf = 0; updateView(); }); };
document.addEventListener('pointerup', endSpan); document.addEventListener('pointercancel', endSpan);
document.addEventListener('keydown', ev => { if (ev.key === 'Escape') { hidePop(); if (Order.isOpenSheet()) Order.close(); } });
window.addEventListener('resize', () => { if (S.booted) updateView(); });
window.addEventListener('hashchange', () => { const r = location.hash.slice(1); if (S.booted && r && r !== S.UI.route && validRoute(r)) go(r); });
document.addEventListener('visibilitychange', () => { clearTimeout(hideTimer); if (document.hidden) { if (S.booted) hideTimer = setTimeout(() => pauseWS('hidden'), Notify.hiddenDelay()); } else resumeWS(); });
window.addEventListener('focus', () => { if (S.paused) resumeWS(); });
setInterval(() => { if (S.booted) updateStatus(); }, 15000);

// Sparmodus (Akku/Datenvolumen): weniger Rendern, keine Sparklines und Blinker. Automatisch bei „Datensparen“ des Browsers.
export function setSave() {
  let v = null; try { v = localStorage.getItem('novex-save'); } catch { }
  const auto = !!(navigator.connection && navigator.connection.saveData);
  S.save = v === '1' || (v === null && auto); S.saveMode = v === '1' ? 'on' : v === '0' ? 'off' : 'auto';
  document.documentElement.classList.toggle('save', S.save);
}
S.setSave = setSave;
// Profi-Modus (Handelsraum): dichter, Mono-Beschriftung, Bernstein als Signalfarbe, Tastenkürzel. Umschaltbar wie Hell/Dunkel.
export function setPro(on) {
  if (on !== undefined) try { if (on) localStorage.setItem('novex-pro', '1'); else localStorage.removeItem('novex-pro'); } catch { }
  let v = null; try { v = localStorage.getItem('novex-pro'); } catch { }
  S.pro = v === '1'; document.documentElement.classList.toggle('pro', S.pro);
}
S.setPro = setPro;
const PROKEY = { 1: 'home', 2: 'markt', 3: 'ventures', 4: 'makro', 5: 'news', 6: 'pulse', 7: 'konto', 8: 'fortschritt' };
document.addEventListener('keydown', e => {
  if (!S.pro || !S.booted || e.ctrlKey || e.metaKey || e.altKey) return;
  const t = document.activeElement; if (t && (/INPUT|TEXTAREA|SELECT/.test(t.tagName) || t.isContentEditable)) return;
  if (document.querySelector('.scrim,.pal-scrim,.mg-scrim') || Order.isOpenSheet()) return;
  const r = S.UI.route, k = e.key.toLowerCase();
  if (PROKEY[k]) { e.preventDefault(); go(PROKEY[k]); }
  else if ((k === 'b' || k === 's') && r.startsWith('i-')) { e.preventDefault(); Order.openOrder(r.slice(2), k === 'b' ? 'buy' : 'sell'); }
  else if (k === 'h') { e.preventDefault(); S.UI.mkt = 'stock'; S.UI.mview = S.UI.route === 'markt' && S.UI.mview === 'map' ? 'list' : 'map'; if (S.UI.route === 'markt') buildView(); else go('markt'); }
});
/* ---------- Start ---------- */
async function start() {
  await loadState(); if (!E.M || !S.A) return;
  S.booted = true; $('#tabs').hidden = false; $('#bnav').hidden = false;
  connectWS();
  const h = location.hash.slice(1); go(validRoute(h) ? h : 'home');
  Notify.catchUp();
}
(async function init() {
  setSave(); setPro(); try { const th = localStorage.getItem('novex-theme'); if (th === 'dark' || th === 'light') document.documentElement.setAttribute('data-theme', th); } catch { }
  const r = await getJSON('/api/session');
  if (r.status !== 200) { $('#view').innerHTML = '<div class="auth"><h1 class="h1">NOVEX</h1><p class="err">Der Server ist gerade nicht erreichbar. Bitte später noch einmal versuchen.</p></div>'; return; }
  if (!r.data.user) { showAuth(); return; }
  await start();
})();
