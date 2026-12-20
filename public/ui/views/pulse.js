// NOVEX Pulse 2.0 – Feed, Fame-Card, Profile, Interaktionen.
// Rendering: Threads (Post + Antworten) sind DOM-Knoten mit Versionsschlüssel; ein Update ersetzt nur geänderte Threads.
// Kurs-Ticks ändern ausschließlich die „Seit Call“-Pills. Votes, Folgen, Antworten und Bearbeiten wirken sofort (optimistisch).
import { S, E, esc, sc, pctS, act, actions, inputs, changes, $, toast } from '../store.js';
import { info } from '../glossary.js';
const { fmt, fmtE, fmtBig } = E;

const last = { prof: '', prev: '', fame: '', ib: '', calls: '', an: '' };
const pc = () => S.UI.pc || (S.UI.pc = { id: '', s: 0, ver: false, it: false, h: 5, tx: '', q: null });
const tg = d => `${d} ${d > 1 ? 'Tage' : 'Tag'}`, tgD = d => `${fmt(d, d % 1 ? 1 : 0)} ${d === 1 ? 'Tag' : 'Tagen'}`; // Nominativ / Dativ
const U = () => S.UI.pu2 || (S.UI.pu2 = { f: 'all', sort: 'new', exp: {}, rep: null, rs: 0, ed: null, es: 0, menu: null, n: 40 });
const me = () => 'u' + S.A.uid;
const fw = () => (S.A.pu && S.A.pu.fw) || {};
const ago = t => { const m = Math.max(0, Math.round((E.M.t - t) / 6e4)); return m < 1 ? 'jetzt' : m < 60 ? `${m} Min.` : m < 1440 ? `${Math.round(m / 60)} Std.` : E.fDate(t).slice(0, 5); };
const STANCE = { 1: ['Bullish', 'ok'], '-1': ['Bearish', 'crit'], 0: ['Beobachte', 'n'] };
const kfmt = n => n >= 1e6 ? fmt(n / 1e6, 1) + ' Mio.' : n >= 1e4 ? fmt(n / 1e3, 1) + ' Tsd.' : fmt(n, 0);
const initials = nm => esc(String(nm).replace(/[^A-Za-zÄÖÜäöü ]/g, '').trim().split(/\s+/).slice(0, 2).map(w => w[0] || '').join('').toUpperCase() || '?');

/* ---------- Bausteine ---------- */
function tickerText(tx, x) {
  const t = esc(tx); if (!x) return t; const tag = '$' + esc(x.id), link = `<button class="link ptk" data-go="i-${esc(x.id)}">${tag}</button>`;
  return t.includes(tag) ? t.split(tag).join(link) : `${link} ${t}`;
}
function tierOf(a) { return a && (a.b === 'player' || a.b === 'trader') ? E.FAME[E.fameTier(a.fol || 0)].name : a ? E.BADGE[a.b] : ''; }
function followBtn(id, sm) {
  if (!id || id === me()) return ''; const a = E.accById(id); if (!a) return ''; const on = !!fw()[id];
  return `<button class="pfb${on ? ' on' : ''}${sm ? ' sm' : ''}" data-a="pfol" data-v="${esc(id)}" aria-pressed="${on}">${on ? 'Gefolgt' : 'Folgen'}</button>`;
}
function quoteHTML(n) {
  const q = E.postById(n); if (!q) return '<div class="pquote fg2 small">Zitierter Beitrag nicht mehr verfügbar.</div>';
  const x = q.id ? E.I(q.id) : null;
  return `<div class="pquote"><span class="small"><b>${esc(q.nm)}</b> <span class="fg2">@${esc(q.h)}</span></span><p class="ptx small">${tickerText(q.tx.length > 140 ? q.tx.slice(0, 140) + '…' : q.tx, x)}</p></div>`;
}
function card(p, reply) {
  const a = E.accById(p.a), x = p.id ? E.I(p.id) : null, mine = p.a === me(), my = (p.vt && p.vt[S.A.uid]) || 0, u = U(), editing = u.ed === p.n;
  const badge = a && (p.b === 'player' || p.b === 'trader') ? tierOf(a) : E.BADGE[p.b] || 'Spieler', st = STANCE[p.s] || STANCE[0], nr = reply ? 0 : (E.M.pulse.rp[p.n] || []).length;
  const tags = [
    p.id && p.s && !p.del ? `<span class="pill ${st[1]}">${st[0]}</span>` : '',
    p.id && p.s && p.p0 && !p.del ? `<span class="pill n" data-p0="${p.p0}" data-id="${esc(p.id)}" data-s="${p.s}">Seit Call …</span>` : '',
    p.ver ? `<span class="pill ok" title="Echte Position, vom System geprüft">✓ ${fmtBig(p.ver.v)} € · ${fmt(p.ver.p * 100, 1)} %</span>` : '',
    p.id && p.s && p.hz && !p.del ? `<span class="pill n" title="Handelszeitraum des Calls">${tg(p.hz)}</span>` : '',
    p.it ? `<span class="pill warn">${p.it > 0 ? 'Kündigt Kauf an' : 'Kündigt Verkauf an'}</span>` : '',
    p.vir > E.M.t ? '<span class="pill warn">🔥 Viral</span>' : '', p.rat ? `<span class="pill crit" title="Deutlich mehr Dislikes als Likes">Ratio'd</span>` : '',
    p.ed !== undefined ? `<span class="pill n" title="Original: ${esc(p.ed)}">Bearbeitet</span>` : '',
    p.mod && !p.del ? '<span class="pill n" title="Von der Moderation bearbeitet">Moderiert</span>' : '',
    Math.abs(p.imp) >= 0.002 && x ? `<span class="small ${p.imp > 0 ? 'up' : 'dn'}">Impuls ${p.imp > 0 ? '+' : '−'}${fmt(Math.abs(p.imp) * 100, 1)} %</span>` : ''
  ].filter(Boolean).join('');
  const body = editing ? `<div class="pedit"><textarea id="pe-tx" class="inp" maxlength="${E.PULSE.len}" rows="2">${esc(p.tx)}</textarea>
      ${p.id ? `<span class="chips">${[[1, 'Bullish'], [-1, 'Bearish'], [0, 'Beobachte']].map(([v, l]) => `<button class="chip ${u.es === v ? 'on' : ''}" data-a="pes" data-v="${v}">${l}</button>`).join('')}</span>` : ''}
      <p class="small fg2" style="margin:0">${E.M.t - p.t < E.PULSE.grace && (!x || !p.p0 || Math.abs(x.price / p.p0 - 1) < 0.03) ? 'Noch im Korrekturfenster – die Änderung erfolgt still.' : 'Nach Kursbewegung oder einem Tag sichtbar als „Bearbeitet“. Haltung drehen kostet Glaubwürdigkeit und wird nicht rückwirkend gewertet.'}</p>
      <div class="btns"><button class="btn sm" data-a="pesave" data-v="${p.n}">Speichern</button><button class="btn sm ghost" data-a="pecancel">Abbrechen</button></div></div>`
    : `<p class="ptx${p.del ? ' fg2' : ''}">${p.del ? esc(p.tx) : tickerText(p.tx, x)}</p>`;
  return `<article class="pcard${reply ? ' re' : ''}${mine ? ' mine' : ''}"><button class="pav b-${esc(p.b)}" data-a="pprof" data-v="${esc(p.a)}" aria-label="Profil von ${esc(p.nm)}">${initials(p.nm)}</button>
    <div class="pbody"><div class="phead"><button class="link pnm" data-a="pprof" data-v="${esc(p.a)}">${esc(p.nm)}</button><span class="pbadge b-${esc(p.b)}">${esc(badge)}</span><span class="small fg2">@${esc(p.h)} · <span data-pt="${p.t}">${ago(p.t)}</span></span><span class="sp"></span>${reply ? '' : followBtn(p.a, true)}</div>
      ${body}${p.q !== null && p.q !== undefined && !p.del ? quoteHTML(p.q) : ''}
      ${tags ? `<div class="ptags">${tags}</div>` : ''}
      ${p.del ? '' : `<div class="pbar"><button class="pvb${my > 0 ? ' on' : ''}" data-a="pv" data-v="${p.n}|1" aria-pressed="${my > 0}" aria-label="Gefällt mir">👍 ${fmt(E.likesOf(p), 0)}</button><button class="pvb${my < 0 ? ' on dn' : ''}" data-a="pv" data-v="${p.n}|-1" aria-pressed="${my < 0}" aria-label="Gefällt mir nicht">👎 ${fmt(E.dislikesOf(p), 0)}</button>
        ${reply ? '' : `<button class="pvb" data-a="prep" data-v="${p.n}">💬 ${nr}</button><button class="pvb" data-a="pq" data-v="${p.n}">↻ Zitieren</button>`}
        ${mine ? `<span class="sp"></span><button class="pvb" data-a="pmenu" data-v="${p.n}" aria-label="Mehr">⋯</button>${u.menu === p.n ? `<span class="pmenu"><button data-a="pedit" data-v="${p.n}">Bearbeiten</button><button data-a="pdel" data-v="${p.n}">Zurückziehen</button></span>` : ''}` : ''}</div>`}</div></article>`;
}
// Thread = Post + (2 oder alle) Antworten + Antwortfeld
function threadKey(p) {
  const u = U(), R = E.repliesOf(p.n), f = fw();
  return [p.n, p.u, R.map(r => r.n + '.' + r.u + '.' + (r.vt && r.vt[S.A.uid] || 0)).join(','), (p.vt && p.vt[S.A.uid]) || 0, f[p.a] ? 1 : 0, u.exp[p.n] ? 1 : 0, u.rep === p.n ? 'r' + u.rs : '', u.ed, u.menu === p.n ? 1 : 0, p.vir > E.M.t ? 1 : 0].join('|');
}
function threadHTML(p) {
  const u = U(), R = E.repliesOf(p.n), show = u.exp[p.n] ? R : R.slice(0, 2);
  return `<div class="pth" data-n="${p.n}" data-k="${esc(threadKey(p))}">${card(p)}${show.map(r => card(r, true)).join('')}
    ${R.length > show.length ? `<button class="link pmore" data-a="pexp" data-v="${p.n}">Weitere ${R.length - show.length} Antworten anzeigen</button>` : ''}
    ${u.rep === p.n ? `<div class="prep"><textarea id="pr-tx" class="inp" maxlength="${E.PULSE.len}" rows="2" placeholder="Deine Antwort …"></textarea><div class="pcrow">${p.id ? `<span class="chips">${[[1, 'Bullish'], [-1, 'Bearish'], [0, 'Ohne']].map(([v, l]) => `<button class="chip ${u.rs === v ? 'on' : ''}" data-a="prs" data-v="${v}">${l}</button>`).join('')}</span>` : ''}<span class="sp"></span><button class="btn sm" data-a="prsend" data-v="${p.n}">Antworten</button></div></div>` : ''}</div>`;
}
// Feed: nur geänderte Threads ersetzen, Reihenfolge per appendChild korrigieren
function feedList(filter, id) {
  const u = U(), F = fw(), M0 = me();
  let L = E.mainPosts().filter(p => (!id || p.id === id) && (filter === 'follow' ? F[p.a] : filter === 'mine' ? p.a === M0 : filter === 'whales' ? p.b === 'whale' || p.b === 'media' : true));
  if (u.sort === 'top' && !id) L = L.slice().sort((a, b) => score(b) - score(a));
  return L.slice(0, id ? 12 : u.n);
}
const score = p => E.likesOf(p) + 2 * (E.M.pulse.rp[p.n] || []).length - E.dislikesOf(p);
function renderFeed(box, filter, id) {
  if (!box) return; const L = feedList(filter, id);
  if (!L.length) { const e = `<p class="empty">${id ? `Noch keine Posts zu $${esc(id)} – sei der Erste.` : filter === 'follow' ? 'Du folgst noch niemandem – tippe auf einen Namen und folge Tradern, Fonds oder Mitspielern.' : 'Noch keine Posts.'}</p>`; if (box.innerHTML !== e) box.innerHTML = e; return; }
  if (box.firstElementChild && box.firstElementChild.classList.contains('empty')) box.innerHTML = '';
  const have = new Map(); for (const el of box.children) have.set(el.dataset.n, el);
  const want = L.map(p => { const k = threadKey(p), el = have.get(String(p.n)); if (el && el.dataset.k === k) return el; const t = document.createElement('div'); t.innerHTML = threadHTML(p); const nel = t.firstElementChild; if (el) el.replaceWith(nel); return nel; });
  const keep = new Set(want); for (const el of [...box.children]) if (!keep.has(el)) el.remove();
  want.forEach((el, i) => { if (box.children[i] !== el) box.insertBefore(el, box.children[i] || null); });
  perfPills(box);
}
// Nur diese Werte ändern sich mit jedem Kurs-Tick
function perfPills(box) {
  for (const el of box.querySelectorAll('[data-p0]')) {
    const x = E.I(el.dataset.id); if (!x) continue; const r = (x.price / +el.dataset.p0 - 1), s = +el.dataset.s, ok = r * s, t = `Seit Call ${r >= 0 ? '+' : '−'}${fmt(Math.abs(r) * 100, 1)} %`;
    if (el.textContent !== t) { el.textContent = t; el.className = 'pill ' + (ok > 0.002 ? 'ok' : ok < -0.002 ? 'crit' : 'n'); }
  }
  for (const el of box.querySelectorAll('[data-pt]')) { const a = ago(+el.dataset.pt); if (el.textContent !== a) el.textContent = a; }
}

/* ---------- Fame-Card, Profil, Interaktionen ---------- */
function fameHTML() {
  const A = S.A, P = A.pu || {}, fol = P.fol || 0, t = E.fameTier(fol), F = E.FAME, nx = F[t + 1], wr = P.tot ? P.hit / P.tot : null, v = A.venture, vir = P.vir > E.M.t;
  const su = v && (v.status === 'private_startup' || v.status === 'public_listed') && t > 0 ? `Founder-Fame: Kundenkosten −${t * 4} %, VC-Angebote +${t * 2} %, IPO-Nachfrage +${t * 4} Pkt.` : t > 0 ? 'Founder-Fame wirkt, sobald du ein Startup gründest.' : '';
  return `<div class="pfame"><div class="pfrow"><div><span class="label">Follower ${info('fame')}</span><b class="pfnum">${fmt(fol, 0)}</b> <span class="small ${P.fd > 0 ? 'up' : P.fd < 0 ? 'dn' : 'fg2'}">${P.fd ? (P.fd > 0 ? '+' : '−') + fmt(Math.abs(P.fd), 0) + ' heute' : '±0 heute'}</span></div>
    <div><span class="label">Call-Trefferquote</span><b>${wr === null ? '–' : fmt(wr * 100, 0) + ' %'}</b> <span class="small fg2">${P.hit || 0}/${P.tot || 0}</span></div></div>
    <div class="pfrow" style="align-items:center"><span class="pbadge b-player">${esc(F[t].name)}</span>${vir ? '<span class="pill warn">🔥 Viral</span>' : ''}<span class="sp"></span><span class="small fg2">${nx ? `${kfmt(nx.min - fol)} bis „${esc(nx.name)}“` : 'Höchste Stufe'}</span></div>
    <div class="meter"><i style="width:${(E.fameProgress(fol) * 100).toFixed(0)}%"></i></div>
    ${su ? `<p class="small fg2" style="margin:0">${su}${t >= E.CREATOR.tier ? ` · Creator-Einkommen ~${fmtE(Math.min(E.CREATOR.max, fol * E.CREATOR.perFol), 0)}/Woche` : ''}</p>` : t >= E.CREATOR.tier ? `<p class="small fg2" style="margin:0">Creator-Einkommen ~${fmtE(Math.min(E.CREATOR.max, fol * E.CREATOR.perFol), 0)}/Woche</p>` : ''}</div>`;
}
function profileHTML() {
  const A = S.A, P = A.pu || { cred: 60, sec: 0, ban: 0 }, nw = Math.max(0, E.totals(A).total), c = E.cloutOf(A, nw), cl = E.credLabel(P.cred), sl = E.secLabel(P.sec || 0);
  return `<div class="pprof"><div><span class="label">Market Clout ${info('clout')}</span><b>${E.cloutTier(c)}</b><div class="meter"><i style="width:${(c * 100).toFixed(0)}%"></i></div><span class="small fg2">${fmt(c * 100, 0)} / 100 · Kapital ${fmtBig(nw)} € × Reichweite</span></div>
    <div><span class="label">Glaubwürdigkeit ${info('cred')}</span><b class="${cl[1]}">${fmt(P.cred, 0)} % · ${cl[0]}</b><div class="meter"><i style="width:${P.cred}%"></i></div></div>
    <div><span class="label">Finanzaufsicht ${info('aufsicht')}</span><b class="${sl[1]}">${sl[0]}</b><div class="meter"><i style="width:${Math.min(100, P.sec || 0)}%;background:var(--${(P.sec || 0) >= 70 ? 'dn' : (P.sec || 0) >= 35 ? 'warn' : 'up'})"></i></div><span class="small fg2">${P.ban > E.M.t ? `Postingsperre bis ${E.fDate(P.ban).slice(0, 5)}` : A.halt > E.M.t ? `Handelsstopp bis ${E.fDate(A.halt).slice(0, 5)}` : 'Pump & Dump wird verfolgt'}</span></div></div>
    ${E.mpBadge ? E.mpBadge(A) : ''}
    ${(P.cl || []).length ? `<details class="pcl"><summary class="small">Verlauf der Glaubwürdigkeit</summary><ul>${P.cl.map(e => `<li><b class="num ${e.d > 0 ? 'up' : 'dn'}">${e.d > 0 ? '+' : '−'}${fmt(Math.abs(e.d), 0)}</b><span>${esc(e.w)}</span><span class="small fg2">${ago(e.t)}</span></li>`).join('')}</ul></details>` : ''}`;
}
function inboxHTML() {
  const P = S.A.pu || {}, L = P.ib || [], r = P.ibr || 0;
  return L.length ? `<ul class="pib">${L.map(i => `<li class="${i.t > r ? 'new' : ''}">${i.a ? `<button class="link" data-a="pprof" data-v="${esc(i.a)}">` : '<span>'}${esc(i.tx)}${i.a ? '</button>' : '</span>'}<span class="small fg2">${ago(i.t)}</span></li>`).join('')}</ul>` : '<p class="note">Noch keine Interaktionen. Likes, Antworten und neue Follower erscheinen hier.</p>';
}

// Trefferbilanz live: deine Calls mit Kurs beim Posten (p0) und Richtung (s), Wirkung seit dem Call als mittiger Balken
function callsHTML() {
  const L = E.mainPosts().filter(p => p.a === me() && p.id && p.s && p.p0 && !p.del && E.I(p.id)).slice(0, 6);
  if (!L.length) return '<p class="note">Noch keine Calls. Poste eine These mit Richtung (Bullish oder Bearish) zu einem Wert, dann siehst du hier live, wie sie läuft.</p>';
  let plus = 0;
  const CL = (S.A.pu && S.A.pu.calls) || [];
  const rows = L.map(p => { const x = E.I(p.id), c = CL.find(k => k.n === p.n), r = c && c.ev && c.r !== undefined ? c.r : (x.price / p.p0 - 1) * p.s, w = Math.min(1, Math.abs(r) / 0.1); if (r > 0) plus++;
    const hz = (c && c.h) || p.hz || E.PULSE.evalDays, left = p.t + hz * E.DAY - E.M.t;
    const st = !c ? '' : c.ev ? (c.res === 1 ? ' · <b class="up">Treffer</b>' : c.res === -1 ? ' · <b class="dn">daneben</b>' : c.res === 0 ? ' · neutral' : ' · gewertet') + (c.ex2 ? ' (Ausstieg)' : '') : ` · Wertung in ${left > E.DAY ? tgD(Math.ceil(left / E.DAY)) : 'unter 1 Tag'}`;
    return `<div class="pcall"><button class="link ptk" data-go="i-${esc(x.id)}">$${esc(x.id)}</button><span class="small fg2">${p.s > 0 ? 'Bullish' : 'Bearish'} · ${ago(p.t)} · ${tg(hz)}${st}</span><span class="num ${r > 0.0005 ? 'up' : r < -0.0005 ? 'dn' : 'fg2'}">${r >= 0 ? '+' : '−'}${fmt(Math.abs(r) * 100, 1)} %</span><i class="pbar" aria-hidden="true"><b class="${r >= 0 ? 'up' : 'dn'}" style="--w:${w.toFixed(3)}"></b></i></div>`; }).join('');
  return `<div class="pcalls">${rows}</div><p class="small fg2" style="margin:8px 0 0">${plus} von ${L.length} offenen Calls liegen gerade richtig.</p>`;
}
/* ---------- Profil-Drawer ---------- */
let profId = null;
function profHost() { let h = $('#pfsheet'); if (!h) { h = document.createElement('div'); h.id = 'pfsheet'; document.body.appendChild(h); } return h; }
function renderProf() {
  const a = E.accById(profId); if (!a) { closeProf(); return; } const isMe = a.id === me(), fol = a.fol || 0, t = a.b === 'player' || a.b === 'trader' ? E.FAME[E.fameTier(fol)].name : E.BADGE[a.b];
  const posts = E.mainPosts().filter(p => p.a === a.id).slice(0, 5), wr = a.tot ? a.hit / a.tot : null, follows = a.f && a.f[me()];
  profHost().innerHTML = `<div class="scrim" data-a="pfbg"><div class="sheet" role="dialog" aria-modal="true" aria-labelledby="pf-t">
    <div class="top"><div style="display:flex;gap:12px;align-items:center"><span class="pav b-${esc(a.b)}" style="width:48px;height:48px;font-size:16px">${initials(a.nm)}</span><div><h3 id="pf-t">${esc(a.nm)}</h3><span class="small fg2">@${esc(a.h)} ${follows ? '<span class="pill n">Folgt dir</span>' : ''}</span></div></div><button class="x" data-a="pfx" aria-label="Schließen">×</button></div>
    <div class="pfrow"><span class="pbadge b-${esc(a.b)}">${esc(t)}</span>${a.real ? '<span class="pill ok">Echter Spieler</span>' : a.b === 'trader' ? '<span class="pill n">Sim-Trader</span>' : ''}${a.vir > E.M.t ? '<span class="pill warn">🔥 Viral</span>' : ''}<span class="sp"></span>${isMe ? '' : followBtn(a.id)}</div>
    <div class="lines"><div><span>Follower</span><b class="num">${fmt(fol, 0)}</b></div><div><span>Folgt</span><b class="num">${fmt(Object.keys(a.f || {}).length, 0)}</b></div>
      ${wr !== null ? `<div><span>Call-Trefferquote</span><b class="num">${fmt(wr * 100, 0)} % (${a.hit}/${a.tot})</b></div>` : ''}<div><span>Glaubwürdigkeit</span><b class="num">${fmt(a.cr || 0, 0)} %</b></div>
      ${a.top ? `<div><span>Öffentliche Top-Position</span><b><button class="link ptk" data-go="i-${esc(a.top)}">$${esc(a.top)}</button></b></div>` : ''}${a.su ? `<div><span>Startup</span><b>${esc(a.su)}</b></div>` : ''}</div>
    <div><span class="label">Letzte Beiträge</span>${posts.length ? posts.map(p => `<p class="ptx small" style="margin:8px 0 0">${tickerText(p.tx, p.id ? E.I(p.id) : null)} <span class="fg2">· ${ago(p.t)}</span></p>`).join('') : '<p class="note">Noch keine Beiträge im Feed.</p>'}</div>
  </div></div>`;
}
function openProf(id) { profId = id; renderProf(); document.body.style.overflow = 'hidden'; }
function closeProf() { profId = null; profHost().innerHTML = ''; document.body.style.overflow = ''; }
document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && profId) closeProf(); });

/* ---------- Composer ---------- */
function composerHTML(fixedId) {
  const c = pc(); if (fixedId) c.id = fixedId;
  const stocks = fixedId ? [] : E.byCls('stock').filter(x => !x.delisted).sort((a, b) => a.name.localeCompare(b.name));
  return `<div class="pcomp">
    <textarea id="pc-tx" class="inp" maxlength="${E.PULSE.len}" rows="2" placeholder="${fixedId ? `Deine These zu $${esc(fixedId)} …` : 'Was bewegt den Markt? Deine These …'}" aria-label="Kommentar">${esc(c.tx)}</textarea>
    <div id="pc-q">${c.q !== null && c.q !== undefined && !fixedId ? `<div class="pqwrap">${quoteHTML(c.q)}<button class="x sm" data-a="pqx" aria-label="Zitat entfernen">×</button></div>` : ''}</div>
    <div class="pcrow">${fixedId ? `<span class="chip on">$${esc(fixedId)}</span>` : `<select id="pc-id" class="inp sel" aria-label="Aktie"><option value="">Ohne Aktie</option>${stocks.map(x => `<option value="${x.id}" ${c.id === x.id ? 'selected' : ''}>$${x.id} · ${esc(x.name)}</option>`).join('')}</select>`}
      <span class="chips" role="group" aria-label="Haltung">${[[1, 'Bullish'], [-1, 'Bearish'], [0, 'Beobachte']].map(([v, l]) => `<button class="chip ${c.s === v ? 'on' : ''}" data-a="pcs" data-v="${v}" aria-pressed="${c.s === v}">${l}</button>`).join('')}</span>
      <label class="ptog">Zeitraum <select id="pc-h" class="inp sel" aria-label="Handelszeitraum des Calls">${E.HORIZONS.map(d => `<option value="${d}" ${(c.h || 5) === d ? 'selected' : ''}>${tg(d)}</option>`).join('')}</select></label></div>
    <div class="pcrow"><label class="ptog"><input type="checkbox" id="pc-ver" ${c.ver ? 'checked' : ''}> Position verifizieren</label><label class="ptog"><input type="checkbox" id="pc-it" ${c.it ? 'checked' : ''}> Investitionsabsicht ankündigen</label><span class="sp"></span><span class="small fg2" id="pc-n">${c.tx.length}/${E.PULSE.len}</span></div>
    <p class="small" id="pc-prev" style="margin:0"></p>
    <div class="btns"><button class="btn sm" data-a="ppost">${c.q !== null && c.q !== undefined && !fixedId ? 'Zitieren' : 'Posten'}</button></div></div>`;
}
function preview() {
  const box = $('#pc-prev'); if (!box) return; const c = pc(), x = c.id ? E.I(c.id) : null, A = S.A;
  let h = '';
  if (x && c.s) {
    const e = E.exposure(A, x.id, E.derivValue), okVer = Math.sign(e) === c.s && Math.abs(e) >= 1, im = E.impactOf(A, x, { s: c.s, ver: c.ver && okVer, it: c.it ? c.s : 0 });
    h = Math.abs(im.amp) < 0.0005 ? `<span class="fg2">Der Markt ignoriert diesen Post noch weitgehend – Kapital und Follower machen dich hörbar.</span>`
      : `Erwartete Wirkung: <b class="${im.amp > 0 ? 'up' : 'dn'}">~${im.amp > 0 ? '+' : '−'}${fmt(Math.abs(im.amp) * 100, 1)} %</b> auf ${esc(x.id)} (davon ${fmt(Math.abs(im.now) * 100, 1)} % sofort), danach klingt der Effekt ab.`;
    if (c.ver && !okVer) h += ` <span class="amb">Zum Verifizieren fehlt eine passende ${c.s > 0 ? 'Long' : 'Short'}-Position.</span>`;
    if (c.it) h += ` <span class="amb">Achtung: Der Markt kauft dir vor – deine eigene Order wird teurer.</span>`;
    const hz = c.h || 5, bar = E.callBar(hz), dw = Math.min(E.PULSE.dumpDays, hz / 2);
    h += ` <span class="fg2">Gewertet nach ${tgD(hz)} oder wenn du vorher aussteigst (zum Ausstiegskurs): Treffer ab +${fmt(bar.hit * 100, 1)} %, daneben ab −${fmt(-bar.miss * 100, 1)} %.${Math.abs(im.amp) >= 0.002 ? ` Wer in den ersten ${dw < 1 ? `${fmt(dw * 24, 0)} Stunden` : tgD(dw)} gegen die eigene These handelt, gilt als Pump & Dump.` : ''}${c.it ? ` Die angekündigte Order (Aktie oder Hebelprodukt) innerhalb von ${tgD(E.PULSE.intentDays)} ausführen, sonst −8 Glaubwürdigkeit.` : ''}</span>`;
  }
  if (h !== last.prev) { box.innerHTML = h; last.prev = h; }
}

/* ---------- Ereignisse (optimistisch) ---------- */
inputs['pc-tx'] = el => { pc().tx = el.value; const n = $('#pc-n'); if (n) n.textContent = `${el.value.length}/${E.PULSE.len}`; };
changes['pc-id'] = el => { pc().id = el.value; preview(); };
changes['pc-ver'] = el => { pc().ver = el.checked; preview(); };
changes['pc-it'] = el => { pc().it = el.checked; preview(); };
changes['pc-h'] = el => { pc().h = Number(el.value) || 5; preview(); };
actions.pcs = el => { const c = pc(); c.s = +el.dataset.v; el.parentElement.querySelectorAll('button').forEach(b => { const on = +b.dataset.v === c.s; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); preview(); };
actions.ppost = async el => {
  const c = pc(); el.disabled = true; const q = c.q !== null && c.q !== undefined && !$('#d-pulse') ? c.q : null;
  const r = await act({ type: 'ppost', id: c.id || null, s: c.id ? c.s : 0, tx: c.tx, ver: !!(c.id && c.ver), it: !!(c.id && c.it), h: c.h || 5, q });
  el.disabled = false; if (r.ok) { c.tx = ''; c.ver = false; c.it = false; c.q = null; const t = $('#pc-tx'); if (t) t.value = ''; const n = $('#pc-n'); if (n) n.textContent = `0/${E.PULSE.len}`; for (const k of ['pc-ver', 'pc-it']) { const b = $('#' + k); if (b) b.checked = false; } const qb = $('#pc-q'); if (qb) qb.innerHTML = ''; el.textContent = 'Posten'; preview(); }
};
actions.pv = async el => {
  const [n, v0] = el.dataset.v.split('|').map(Number), p = E.postById(n); if (!p) return; const k = String(S.A.uid), was = (p.vt && p.vt[k]) || 0, v = was === v0 ? 0 : v0;
  const snap = { vt: Object.assign({}, p.vt), pl: p.pl, pd: p.pd, u: p.u };
  p.vt = p.vt || {}; if (was === 1) p.pl--; else if (was === -1) p.pd--; if (v === 1) p.pl++; else if (v === -1) p.pd++; if (v) p.vt[k] = v; else delete p.vt[k]; p.u += 1e-6; redraw();
  const r = await act({ type: 'pvote', n, v }, true); if (!r.ok) { Object.assign(p, snap); redraw(); toast(r.error || 'Das hat nicht geklappt.', 'dn'); }
};
actions.pfol = async el => {
  const id = el.dataset.v, P = S.A.pu || (S.A.pu = {}), F = P.fw || (P.fw = {}), on = !F[id], a = E.accById(id); if (on) F[id] = 1; else delete F[id]; if (a) a.fol = Math.max(0, (a.fol || 0) + (on ? 1 : -1)); redraw();
  const r = await act({ type: 'pfollow', id, on }, true); if (!r.ok) { if (on) delete F[id]; else F[id] = 1; if (a) a.fol = Math.max(0, a.fol + (on ? -1 : 1)); redraw(); toast(r.error || 'Das hat nicht geklappt.', 'dn'); }
};
actions.prep = el => { const u = U(), n = +el.dataset.v; u.rep = u.rep === n ? null : n; u.rs = 0; redraw(); const t = $('#pr-tx'); if (t) t.focus(); };
actions.prs = el => { U().rs = +el.dataset.v; el.parentElement.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === el)); };
actions.prsend = async el => {
  const n = +el.dataset.v, t = $('#pr-tx'), tx = t ? t.value : '', u = U(), parent = E.postById(n); if (!parent) return; el.disabled = true;
  const P = E.P0(), tmp = { n: -Date.now(), t: E.M.t, a: me(), nm: S.A.name, h: (E.accById(me()) || {}).h || S.A.name, b: 'player', id: parent.id, s: parent.id ? u.rs : 0, tx: tx.trim(), re: n, q: null, p0: null, imp: 0, nl: 0, nd: 0, pl: 0, pd: 0, vt: {}, u: 0, cw: 0, cr: 0 };
  P.byId[tmp.n] = tmp; (P.rp[n] = P.rp[n] || []).push(tmp.n); u.rep = null; u.exp[n] = 1; redraw();
  const r = await act({ type: 'preply', n, tx, s: u.rs }, true); delete P.byId[tmp.n]; P.rp[n] = (P.rp[n] || []).filter(k => k !== tmp.n);
  if (!r.ok) { u.rep = n; toast(r.error || 'Das hat nicht geklappt.', 'dn'); } redraw();
};
actions.pexp = el => { U().exp[+el.dataset.v] = 1; redraw(); };
actions.pq = el => { const c = pc(); c.q = +el.dataset.v; const p = E.postById(c.q); if (p && p.id) c.id = p.id; if (S.UI.route !== 'pulse') { S.go('pulse'); return; } const qb = $('#pc-q'); if (qb) qb.innerHTML = `<div class="pqwrap">${quoteHTML(c.q)}<button class="x sm" data-a="pqx" aria-label="Zitat entfernen">×</button></div>`; const b = document.querySelector('[data-a=ppost]'); if (b) b.textContent = 'Zitieren'; const s = $('#pc-id'); if (s && c.id) s.value = c.id; const t = $('#pc-tx'); if (t) { t.focus(); t.scrollIntoView({ block: 'center' }); } preview(); };
actions.pqx = () => { pc().q = null; const qb = $('#pc-q'); if (qb) qb.innerHTML = ''; const b = document.querySelector('[data-a=ppost]'); if (b) b.textContent = 'Posten'; };
actions.pmenu = el => { const u = U(), n = +el.dataset.v; u.menu = u.menu === n ? null : n; redraw(); };
actions.pedit = el => { const u = U(), n = +el.dataset.v, p = E.postById(n); u.ed = n; u.es = p ? p.s : 0; u.menu = null; redraw(); const t = $('#pe-tx'); if (t) t.focus(); };
actions.pes = el => { U().es = +el.dataset.v; el.parentElement.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === el)); };
actions.pecancel = () => { U().ed = null; redraw(); };
actions.pesave = async el => {
  const n = +el.dataset.v, p = E.postById(n), t = $('#pe-tx'), tx = t ? t.value : '', u = U(); if (!p) return; const snap = { tx: p.tx, s: p.s, u: p.u };
  p.tx = tx.trim(); p.s = p.id ? u.es : p.s; p.u += 1e-6; u.ed = null; redraw();
  const r = await act({ type: 'pedit', n, tx, s: u.es }, true); if (!r.ok) { Object.assign(p, snap); redraw(); toast(r.error || 'Das hat nicht geklappt.', 'dn'); }
};
actions.pdel = async el => { const n = +el.dataset.v; U().menu = null; const r = await act({ type: 'pdel', n }, true); if (!r.ok) toast(r.error || 'Das hat nicht geklappt.', 'dn'); else toast('Beitrag zurückgezogen.', ''); redraw(); };
actions.pprof = el => openProf(el.dataset.v);
actions.pfx = () => closeProf();
actions.pfbg = (el, ev) => { if (ev.target === el) closeProf(); };
actions.pfilt = el => { U().f = el.dataset.v; el.parentElement.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === el)); redraw(); };
actions.psort = el => { U().sort = el.dataset.v; el.parentElement.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === el)); redraw(); };
actions.pibread = () => act({ type: 'pread' }, true);
actions.pmore2 = () => { U().n += 40; redraw(); };
function redraw() { renderFeed($('#p-feed'), U().f, null); const d = $('#d-pulse'); if (d) renderFeed(d, 'all', d.dataset.id); if (profId) renderProf(); }

/* ---------- Ansicht „Pulse“ ---------- */
export function render() {
  const u = U(); last.prof = ''; last.prev = ''; last.fame = ''; last.ib = ''; last.calls = '';
  return `<div class="grid2"><div class="stack" style="gap:16px">
    <div style="display:flex;justify-content:space-between;align-items:flex-end;gap:16px;flex-wrap:wrap"><h1 class="h1">Pulse ${info('pulse')}</h1>
      <div class="seg"><button data-go="news">Nachrichten</button><button class="on">Pulse</button></div></div>
    <div id="p-fame"></div>
    <section class="sec" style="border-top:0;padding-top:0">${composerHTML(null)}</section>
    <div class="pcrow"><div class="chips" role="tablist">${[['all', 'Alle'], ['follow', 'Folge ich'], ['mine', 'Meine Posts'], ['whales', 'Whales & News']].map(([k, l]) => `<button class="chip ${u.f === k ? 'on' : ''}" data-a="pfilt" data-v="${k}">${l}</button>`).join('')}</div><span class="sp"></span>
      <div class="seg">${[['new', 'Neueste'], ['top', 'Top']].map(([k, l]) => `<button class="${u.sort === k ? 'on' : ''}" data-a="psort" data-v="${k}">${l}</button>`).join('')}</div></div>
    <div id="p-feed" class="pfeed"></div>
  </div><aside class="stack side-sticky"><section class="sec" style="border-top:0;padding-top:0"><h2>Interaktionen <span class="sp"></span><button class="link small" data-a="pibread">Alle gelesen</button></h2><div id="p-ib"></div></section>
    <section class="sec"><h2>Dein Profil</h2><div id="p-prof"></div></section>
    <section class="sec"><h2>Deine Calls live</h2><div id="p-calls"></div></section>
    <section class="sec"><h2>Analyst der Woche</h2><div id="p-an"></div></section>
    <section class="sec"><h2>So funktioniert Pulse</h2><p class="note">Follower wachsen mit treffsicheren Calls, Engagement und Startup-Erfolgen – Fehl-Calls, Ratios und Pump & Dump kosten sie. Mehr Follower verstärken deine Kurswirkung, senken Kundenkosten im Startup und bringen ab „Market Voice“ Creator-Einkommen.</p></section></aside></div>`;
}
// Prognose-Liga: Rangliste der Woche aus der Rangliste (pu: [.., Calls, Treffer, Summe]) – keine eigene Anfrage
function analystHTML() {
  const L = (S.BOARD || []).filter(p => p.pu && p.pu[4] >= 1).sort((a, b) => (b.pu[4] >= 3) - (a.pu[4] >= 3) || b.pu[6] - a.pu[6]).slice(0, 5);
  const last = ((S.BANK && S.BANK.league) || []).find(l => l.an);
  return (L.length ? `<div class="lines">${L.map((p, i) => `<div><span>${i + 1}. ${esc(p.name)}${p.name === S.ME.name ? ' <span class="tag">du</span>' : ''} <small class="fg2">${p.pu[5]}/${p.pu[4]} Treffer${p.pu[4] < 3 ? ' · noch nicht gewertet' : ''}</small></span><b class="${sc(p.pu[6])}">${pctS(p.pu[6], 1)}</b></div>`).join('')}</div>` : '<p class="note" style="margin:0">Diese Woche wurde noch kein Call gewertet.</p>') +
    `<p class="note" style="margin-top:8px">Summe der Richtungsrenditen deiner gewerteten Calls (je Call höchstens ±15 %), mindestens 3 Calls. Montags gibt es für den Besten 20 % des Ligatopfs extra, +${E.ANALYST.cred} Glaubwürdigkeit und neue Follower.${last ? ` Zuletzt: <b>${esc(last.an.name)}</b> (${pctS(last.an.s, 1)}, ${last.an.h}/${last.an.n} Treffer).` : ''}</p>`;
}
export function update() {
  const fe = $('#p-fame'); if (fe) { const h = fameHTML(); if (h !== last.fame) { fe.innerHTML = h; last.fame = h; } }
  const pr = $('#p-prof'); if (pr) { const h = profileHTML(); if (h !== last.prof) { pr.innerHTML = h; last.prof = h; } }
  const cl = $('#p-calls'); if (cl) { const h = callsHTML(); if (h !== last.calls) { cl.innerHTML = h; last.calls = h; } }
  const an = $('#p-an'); if (an) { const h = analystHTML(); if (h !== last.an) { an.innerHTML = h; last.an = h; } }
  const ib = $('#p-ib'); if (ib) { const h = inboxHTML(); if (h !== last.ib) { ib.innerHTML = h; last.ib = h; } }
  renderFeed($('#p-feed'), U().f, null); preview();
}
/* ---------- Abschnitt in der Aktien-Detailansicht ---------- */
export const detailHTML = id => `<section class="sec"><h2>Pulse zu $${esc(id)} ${info('pulse')}</h2>${composerHTML(id)}<div id="d-pulse" class="pfeed" data-id="${esc(id)}" style="margin-top:12px"></div></section>`;
export function detailUpdate(id) { if (pc().id !== id) pc().id = id; renderFeed($('#d-pulse'), 'all', id); preview(); }
