// Casino: Roulette und Blackjack an gemeinsamen Tischen. Kein Polling – der Server schickt Tisch-Änderungen per WebSocket ('cas'),
// Countdown und Balken laufen lokal ab der Deadline des Servers. Einsätze und Gewinne sind neutral (zählen nicht als Rendite).
import { S, E, esc, sc, signE, actions, $, toast, post, refresh } from '../store.js';
import { info } from '../glossary.js';
const { fmt, fmtE, hVal, cRank, rNums, rColor, RED } = E;

const C = { id: null, t: null, lobby: null, lim: null, off: 0, mode: 'n', chip: 10, sel: null, busy: false, paused: false, tm: 0, loading: false };
const CHIPS = [10, 50, 100, 500, 1000, 5000, 25000, 100000, 500000];
const PH = { idle: 'Bereit – der erste Einsatz startet die Runde', bet: 'Einsätze bitte', play: 'Am Zug', res: 'Ergebnis' };
const now = () => Date.now() + C.off;
const BL = { red: 'Rot', blk: 'Schwarz', evn: 'Gerade', odd: 'Ungerade', lo: '1–18', hi: '19–36' };
export const betLabel = k => BL[k] || (k[0] === 'n' ? k.slice(1) : k[0] === 's' ? 'Split ' + k.slice(1).replace('-', '/') : k[0] === 'c' ? `Ecke ${(rNums(k) || []).join('/')}` : k[0] === 'd' ? `${k[1]}. Dutzend` : k[0] === 'k' ? `${k[1]}. Kolonne` : k);
const fmtK = v => v >= 1e6 ? fmt(v / 1e6, v % 1e6 ? 1 : 0) + ' Mio.' : v >= 1e3 ? fmt(v / 1e3, v % 1e3 ? 1 : 0) + ' Tsd.' : fmt(v, 0);

async function cas(body) {
  if (S.spy) { toast('Spieler-Ansicht: nur lesen.', 'dn'); return null; }
  const r = await post('/api/cas', body); if (r.status === 401) { location.reload(); return null; }
  const d = r.data || {}; if (d.now) C.off = d.now - Date.now(); if ('paused' in d) C.paused = d.paused;
  if (S.A && d.cash !== undefined) { S.A.cash = d.cash; S.A.cas = d.cas; }
  if (d.t && d.t.id === C.id) C.t = d.t; if (d.lim) C.lim = d.lim; if (d.lobby) C.lobby = d.lobby;
  if (!d.ok && d.error) toast(d.error, 'dn'); return d;
}
// WebSocket-Nachricht vom Server (app.js)
export function onMsg(m) {
  if (m.now) C.off = m.now - Date.now(); if (S.A && m.cash !== undefined) { S.A.cash = m.cash; S.A.cas = m.cas; }
  if (m.t && m.t.id === C.id) { C.t = m.t; if (S.UI.route === 'casino') update(); }
}

export function render() {
  return `<div class="stack" style="gap:14px"><div class="cs-head"><h1 class="h1">Casino ${info('casino')}</h1><span class="sp"></span><span id="cs-bal" class="small fg2"></span></div>
    <div id="cs-main"></div><p class="note" id="cs-foot"></p></div>`;
}
const card = c => { if (!c) return '<span class="cs-card back" aria-label="verdeckte Karte"></span>'; const r = cRank(c), s = Math.floor((c - 1) / 13) % 4;
  return `<span class="cs-card${s === 1 || s === 2 ? ' red' : ''}">${['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'B', 'D', 'K'][r - 1]}<small>${'♠♥♦♣'[s]}</small></span>`; };
const hv = (cs, done) => { const h = hVal(cs.filter(Boolean)); return h.soft && h.v < 21 && !done ? `${h.v - 10}/${h.v}` : String(h.v); }; // fertige Hände: nur der Endwert
const ball = z => `<span class="cs-ball ${rColor(z)}">${z}</span>`;
function timer(t) {
  if (!t || t.ph === 'idle' || !t.d) return '<div class="cs-bar"></div>';
  const tot = t.k === 'R' ? (t.ph === 'bet' ? 15000 : 8000) : (t.ph === 'bet' ? 12000 : t.ph === 'play' ? 15000 : 8000), left = Math.max(0, t.d - now());
  return `<div class="cs-bar"><i style="transform:scaleX(${(left / tot).toFixed(3)});animation-duration:${left}ms"></i></div>`;
}
function chips() {
  const L = C.lim, list = CHIPS.filter(v => !L || (v >= L.min && v <= Math.max(L.min, L.max))); if (list.length && !list.includes(C.chip)) C.chip = list[0];
  return `<div class="seg sm" role="group" aria-label="Chip">${list.map(v => `<button data-a="cschip" data-v="${v}" class="${C.chip === v ? 'on' : ''}" aria-pressed="${C.chip === v}">${fmtK(v)}</button>`).join('')}</div>`;
}
function lobbyHTML() {
  const L = C.lobby; if (L === false) return '<p class="note">Tische gerade nicht erreichbar. <button class="link" data-a="cslobby">Erneut laden</button></p>'; if (!L) return '<p class="note">Lade Tische …</p>'; const tier = (S.A && S.A.tier) || 0;
  return `<div class="cs-lobby">${L.map(t => { const lock = tier < t.tier;
    return `<button class="cs-tb card" data-a="csopen" data-v="${t.id}" ${lock ? 'disabled' : ''}><b>${esc(t.nm)}</b><span class="small fg2">${t.k === 'R' ? 'Europäisch · eine Null · bis 35:1' : '6 Decks · Dealer steht auf Soft 17 · Blackjack 3:2'}</span>
      <span class="small">Mindesteinsatz ${fmtE(t.min, 0)}${lock ? ` · ab Stufe ${t.tier + 1}` : ''}</span>
      <span class="small fg2">${t.p ? `${t.p} Spieler am Tisch` : 'Tisch frei'}${t.ph !== 'idle' ? ' · Runde läuft' : ''}</span>${t.n && t.n.length ? `<span class="cs-hist">${t.n.map(ball).join('')}</span>` : ''}</button>`; }).join('')}</div>`;
}
// Roulette-Feld: 0 links, drei Reihen (oben 3, 6 … 36), rechts Kolonnen, darunter Dutzende und einfache Chancen
function rBoard(t) {
  const sum = {}, mine = {}; for (const b of t.b) { for (const n of rNums(b[1]) || []) { if (b[1][0] === 'n' || b[1][0] === 's' || b[1][0] === 'c') sum[n] = (sum[n] || 0) + b[2]; } if (b[0] === S.A.name) mine[b[1]] = (mine[b[1]] || 0) + b[2]; }
  const allKey = {}; for (const b of t.b) allKey[b[1]] = (allKey[b[1]] || 0) + b[2];
  const z = t.ph === 'res' ? t.z : null, hit = k => z !== null && (rNums(k) || []).includes(z);
  const cell = (k, lbl, cls, style) => `<button class="cs-c ${cls || ''}${hit(k) ? ' hit' : ''}${mine[k] ? ' mine' : ''}${C.sel === k ? ' sel' : ''}" data-a="csr" data-v="${k}" style="${style || ''}">${lbl}${allKey[k] || (k[0] === 'n' && sum[+k.slice(1)]) ? `<i class="chip">${fmtK(allKey[k] || sum[+k.slice(1)])}</i>` : ''}</button>`;
  let h = cell('n0', '0', 'g', 'grid-row:1/4;grid-column:1');
  for (let r = 0; r < 3; r++) for (let c = 0; c < 12; c++) { const n = 3 * c + 3 - r; h += cell('n' + n, n, RED.has(n) ? 'r' : 'b', `grid-row:${r + 1};grid-column:${c + 2}`); }
  for (let r = 0; r < 3; r++) h += cell('k' + (3 - r), '2:1', 'o', `grid-row:${r + 1};grid-column:14`);
  for (let d = 1; d <= 3; d++) h += cell('d' + d, `${12 * d - 11}–${12 * d}`, 'o', `grid-row:4;grid-column:${4 * d - 2}/span 4`);
  [['lo', '1–18'], ['evn', 'Gerade'], ['red', 'Rot'], ['blk', 'Schwarz'], ['odd', 'Ungerade'], ['hi', '19–36']].forEach(([k, l], i) => { h += cell(k, l, 'o' + (k === 'red' ? ' r' : k === 'blk' ? ' b' : ''), `grid-row:5;grid-column:${2 * i + 2}/span 2`); });
  return `<div class="cs-board" role="grid" aria-label="Roulette-Feld">${h}</div>`;
}
function rouletteHTML(t) {
  const me = S.A.name, my = t.b.filter(b => b[0] === me), others = {}; for (const b of t.b) if (b[0] !== me) (others[b[0]] || (others[b[0]] = [])).push(b);
  const myS = my.reduce((s, b) => s + b[2], 0), myP = my.reduce((s, b) => s + (b[3] || 0), 0);
  const res = t.ph === 'res' && t.z !== null ? `<div class="cs-res" aria-live="polite">${ball(t.z)}<span><b>${t.z} ${rColor(t.z) === 'r' ? 'Rot' : rColor(t.z) === 'b' ? 'Schwarz' : 'Zero'}</b><br>${my.length ? `<span class="${sc(myP - myS)}">${myP - myS >= 0 ? 'Gewinn' : 'Verlust'} ${signE(myP - myS, 0)}</span>` : '<span class="fg2">Du hast nicht gesetzt.</span>'}</span></div>` : '';
  const canBet = t.ph === 'idle' || t.ph === 'bet';
  return `${res}<div class="cs-ctl"><div class="seg sm" role="group" aria-label="Wettart">${[['n', 'Zahl'], ['s', 'Split'], ['c', 'Ecke']].map(([k, l]) => `<button data-a="csmode" data-v="${k}" class="${C.mode === k ? 'on' : ''}" aria-pressed="${C.mode === k}">${l}</button>`).join('')}</div>${chips()}</div>
    <p class="small fg2" style="margin:0">${C.mode === 's' ? (C.sel ? `Split: jetzt eine Nachbarzahl von ${C.sel.slice(1)} antippen (17:1)` : 'Split: zwei benachbarte Zahlen nacheinander antippen (17:1)') : C.mode === 'c' ? 'Ecke: eine Zahl antippen – gesetzt wird auf den 2×2-Block (8:1)' : 'Zahl 35:1 · Dutzend/Kolonne 2:1 · einfache Chancen 1:1 (bei 0 verloren)'}</p>
    ${rBoard(t)}
    <div class="cs-ctl">${canBet && my.length ? `<button class="btn sm ghost" data-a="csclear">Einsätze zurück (${fmtE(myS, 0)})</button>` : ''}<span class="sp"></span><span class="cs-hist" aria-label="Letzte Zahlen">${t.n.map(ball).join('')}</span></div>
    <section class="sec"><h2>Am Tisch</h2><div class="lines">${my.length ? `<div><span><b>Du</b> · ${my.map(b => `${betLabel(b[1])} ${fmtK(b[2])}`).join(', ')}</span><b>${fmtE(myS, 0)}</b></div>` : ''}${Object.entries(others).map(([n, l]) => { const s = l.reduce((a, b) => a + b[2], 0), p = l.reduce((a, b) => a + (b[3] || 0), 0);
      return `<div><span>${esc(n)} · ${l.slice(0, 6).map(b => `${betLabel(b[1])} ${fmtK(b[2])}`).join(', ')}${l.length > 6 ? ' …' : ''}</span><b>${t.ph === 'res' ? `<span class="${sc(p - s)}">${signE(p - s, 0)}</span>` : fmtE(s, 0)}</b></div>`; }).join('') || (!my.length ? '<p class="note" style="margin:0">Noch keine Einsätze in dieser Runde.</p>' : '')}</div></section>`;
}
function blackjackHTML(t) {
  const me = S.A.name, mi = t.s.findIndex(s => s && s.n === me), mine = mi >= 0 ? t.s[mi] : null, turn = t.ph === 'play' && t.cur && t.cur[0] === mi;
  const h = turn ? mine.h[t.cur[1]] : null, cs = h ? h[0] : [];
  const dl = t.dl.length ? `<div class="cs-hand">${t.dl.map(card).join('')}<b class="cs-v">${t.dl.includes(0) ? hv([t.dl[0]]) : hv(t.dl, true)}</b></div>` : '<p class="small fg2" style="margin:0">Wartet auf Einsätze</p>';
  const seats = t.s.map((s, i) => { if (!s) return `<div class="cs-seat empty"><span class="small fg2">Platz ${i + 1} frei</span></div>`;
    const act = t.ph === 'play' && t.cur && t.cur[0] === i;
    return `<div class="cs-seat${s.n === me ? ' me' : ''}${act ? ' act' : ''}"><span class="small"><b>${esc(s.n === me ? 'Du' : s.n)}</b>${s.bet ? ` · Einsatz ${fmtE(s.bet, 0)}${s.go ? ' ✓' : ''}` : ''}</span>
      ${s.h.map((x, j) => `<div class="cs-hand${act && t.cur[1] === j ? ' on' : ''}">${x[0].map(card).join('')}<b class="cs-v">${hv(x[0], x[2] !== 'play' || t.ph === 'res')}</b><span class="small fg2">${fmtE(x[1], 0)}${x[2] === 'bj' ? ' · Blackjack' : x[2] === 'bust' ? ' · über 21' : x[2] === 'dbl' ? ' · verdoppelt' : ''}${x[3] !== undefined && t.ph === 'res' ? ` · <span class="${sc(x[3] - x[1])}">${signE(x[3] - x[1], 0)}</span>` : ''}</span></div>`).join('')}</div>`; }).join('');
  let ctl = '';
  if (turn) { const two = cs.length === 2, pair = two && cRank(cs[0]) === cRank(cs[1]) && mine.h.length < 2;
    ctl = `<div class="cs-ctl" aria-live="polite"><b>Du bist dran (${hv(cs)})</b><span class="sp"></span><button class="btn sm" data-a="csp" data-v="hit">Karte</button><button class="btn sm" data-a="csp" data-v="stand">Stehen</button>${two ? `<button class="btn sm ghost" data-a="csp" data-v="double">Verdoppeln</button>` : ''}${pair ? `<button class="btn sm ghost" data-a="csp" data-v="split">Teilen</button>` : ''}</div>`; }
  else if (t.ph === 'idle' || t.ph === 'bet') ctl = `<div class="cs-ctl">${chips()}<span class="sp"></span><button class="btn sm" data-a="csbj">Setzen</button>${mine && mine.bet ? `<button class="btn sm ghost" data-a="csgo" ${mine.go ? 'disabled' : ''}>${mine.go ? 'Bereit' : 'Austeilen'}</button><button class="btn sm ghost" data-a="csclear">Zurück</button>` : ''}</div>`;
  else if (t.ph === 'play') ctl = `<p class="small fg2" style="margin:0">${esc(t.s[t.cur[0]] ? t.s[t.cur[0]].n : '')} ist am Zug – nach 15 s steht die Hand automatisch.</p>`;
  return `<div class="cs-felt"><div class="cs-dealer"><span class="label">Dealer</span>${dl}</div><div class="cs-seats">${seats}</div></div>${ctl}<p class="small fg2" style="margin:0">Schuh: noch ${t.sh} Karten · neu gemischt bei unter 25 %</p>`;
}
export function update() {
  const A = S.A; if (!A) return; const c = A.cas && A.cas.day === E.dayStart(E.M.t) ? A.cas : null;
  $('#cs-bal').innerHTML = `Guthaben <b>${fmtE(A.cash, 0)}</b>${c ? ` · heute <span class="${sc(c.net)}">${signE(c.net, 0)}</span>` : ''}`;
  const main = $('#cs-main'), t = C.id ? C.t : null;
  if (!C.id) { delete main.dataset.tb; if (C.lobby === null && !C.loading) loadLobby(); main.innerHTML = lobbyHTML(); }
  else if (t) {
    if (main.dataset.tb !== C.id) { main.dataset.tb = C.id; main.innerHTML = '<div class="cs-top" id="cs-top"></div><div id="cs-barw"></div><div id="cs-pause"></div><div class="stack" style="gap:12px" id="cs-body"></div>'; }
    $('#cs-top').innerHTML = `<button class="link" data-a="csback">‹ Alle Tische</button><b>${esc(t.nm)}</b><span class="sp"></span><span class="small" id="cs-ph">${PH[t.ph]}</span><b class="cs-sec" id="cs-sec"></b>`;
    const bw = $('#cs-barw'), bk = t.ph + t.d; if (bw.dataset.k !== bk) { bw.dataset.k = bk; bw.innerHTML = timer(t); const i = bw.querySelector('i'); if (i) requestAnimationFrame(() => requestAnimationFrame(() => i.classList.add('run'))); } // Balken nur bei neuer Deadline neu starten
    $('#cs-pause').innerHTML = C.paused ? '<div class="alert amb"><div class="t">Das Casino pausiert neue Runden wegen hoher Serverlast.</div></div>' : '';
    $('#cs-body').innerHTML = t.k === 'R' ? rouletteHTML(t) : blackjackHTML(t);
    tick();
  } else { delete main.dataset.tb; main.innerHTML = '<p class="note">Lade Tisch …</p>'; }
  const L = C.lim; $('#cs-foot').innerHTML = `${L ? `Spielraum je Runde ${fmtE(L.min, 0)}–${fmtE(Math.max(0, L.max), 0)} · Tageslimit für Verluste ${fmtE(L.lim, 0)} (noch ${fmtE(L.left, 0)}). ` : ''}Casino-Gewinne und -Verluste zählen nicht in Wochenliga und Rendite. Das Haus ist die Zentralbank – Geld kann hier nicht zwischen Spielern wandern.`;
}
// Sekundenanzeige: lokaler Timer, läuft nur in dieser Ansicht und nur während einer Phase
function tick() {
  clearTimeout(C.tm); const t = C.t, el = $('#cs-sec'); if (!el || !t || t.ph === 'idle' || S.UI.route !== 'casino') { if (el) el.textContent = ''; return; }
  const left = Math.max(0, Math.ceil((t.d - now()) / 1000)); el.textContent = left + ' s'; if (left > 0) C.tm = setTimeout(tick, 1000 - (now() % 1000));
}
// Lobby: genau eine Anfrage beim Öffnen; bei Fehlern kein automatischer Neuversuch (sonst entstünde Polling)
function loadLobby() { C.loading = true; cas({ op: 'lobby' }).then(d => { C.loading = false; if (!d || !d.ok) C.lobby = false; if (S.UI.route === 'casino') update(); }); }
actions.cslobby = () => { C.lobby = null; update(); };
actions.csopen = async el => { C.id = el.dataset.v; C.t = null; C.sel = null; update(); const d = await cas({ op: 'watch', id: C.id }); if (!d || !d.ok) { C.id = null; } update(); };
actions.csback = async () => { const id = C.id; C.id = null; C.t = null; C.lobby = undefined; update(); if (id) await cas({ op: 'leave', id }); C.lobby = null; update(); }; // erst verlassen, dann Lobby laden
actions.cschip = el => { C.chip = +el.dataset.v; update(); };
actions.csmode = el => { C.mode = el.dataset.v; C.sel = null; update(); };
const busy = async body => { if (C.busy) return; C.busy = true; try { await cas({ id: C.id, ...body }); } finally { C.busy = false; } update(); };
actions.csr = el => {
  let k = el.dataset.v; const n = k[0] === 'n' ? +k.slice(1) : null;
  if (n !== null && C.mode === 's') { if (!C.sel) { C.sel = k; update(); return; } const a = +C.sel.slice(1); C.sel = null; if (a === n) { update(); return; } k = `s${Math.min(a, n)}-${Math.max(a, n)}`; if (!rNums(k)) { toast('Split nur zwischen benachbarten Zahlen.', 'dn'); update(); return; } }
  else if (n !== null && C.mode === 'c') { const a = [n, n - 1, n - 3, n - 4].find(x => rNums('c' + x)); if (!a) { toast('Für diese Zahl gibt es keine Ecke.', 'dn'); return; } k = 'c' + a; }
  busy({ op: 'bet', key: k, a: C.chip });
};
actions.csclear = () => busy({ op: 'clear' });
actions.csbj = () => busy({ op: 'bet', a: C.chip });
actions.csgo = () => busy({ op: 'go' });
actions.csp = el => busy({ op: el.dataset.v });
export function redraw() { update(); }
export const casinoLeave = () => { if (C.id) { const id = C.id; C.id = null; C.t = null; post('/api/cas', { op: 'leave', id }); } }; // beim Verlassen der Ansicht
