// NOVEX Pulse: Feed, Composer und Profil. Der Feed rendert nur, wenn neue Posts sichtbar werden (Versionsvergleich) –
// Kurs-Ticks aktualisieren höchstens die Profilzahlen und die Wirkungs-Vorschau im Composer.
import { S, E, esc, act, actions, inputs, changes, $ } from '../store.js';
import { info } from '../glossary.js';
const { fmt, fmtE, fmtBig } = E;

const cache = new Map(); // n → HTML der Karte (Posts sind unveränderlich)
const last = { feed: '', prof: '', prev: '' };
const pc = () => S.UI.pc || (S.UI.pc = { id: '', s: 0, ver: false, it: false, tx: '' });
const ago = t => { const m = Math.max(0, Math.round((E.M.t - t) / 6e4)); return m < 1 ? 'jetzt' : m < 60 ? `${m} Min.` : m < 1440 ? `${Math.round(m / 60)} Std.` : E.fDate(t).slice(0, 5); };
const STANCE = { 1: ['Bullish', 'ok'], '-1': ['Bearish', 'crit'], 0: ['Beobachte', 'n'] };

/* ---------- Karten ---------- */
// $TICKER als Link: im Text verlinken, sonst vorn anstellen
function tickerText(p, x) {
  const t = esc(p.tx); if (!x) return t; const tag = '$' + esc(x.id), link = `<button class="link ptk" data-go="i-${esc(x.id)}">${tag}</button>`;
  return t.includes(tag) ? t.split(tag).join(link) : `${link} ${t}`;
}
function card(p, reply) {
  let h = cache.get(p.n); if (h) return h;
  const st = STANCE[p.s] || STANCE[0], me = S.A && p.a === 'u' + S.A.uid, x = p.id ? E.I(p.id) : null;
  const badge = p.b === 'player' ? (p.cw >= 0.12 ? E.cloutTier(p.cw) : 'Spieler') : E.BADGE[p.b];
  const tags = [p.id && p.s ? `<span class="pill ${st[1]}">${st[0]}</span>` : '', p.ver ? `<span class="pill ok" title="Echte Position, vom System geprüft">✓ Position ${fmtBig(p.ver.v)} € · ${fmt(p.ver.p * 100, 1)} % vom Vermögen</span>` : '', p.it ? `<span class="pill warn">${p.it > 0 ? 'Kündigt Kauf an' : 'Kündigt Verkauf an'}</span>` : ''].filter(Boolean).join('');
  const imp = Math.abs(p.imp) >= 0.002 && x ? `<span class="small ${p.imp > 0 ? 'up' : 'dn'}">Impuls ${p.imp > 0 ? '+' : '−'}${fmt(Math.abs(p.imp) * 100, 1)} % auf ${esc(x.id)}</span>` : '';
  h = `<article class="pcard${reply ? ' re' : ''}${me ? ' mine' : ''}"><span class="pav b-${p.b}" aria-hidden="true">${esc(p.nm.replace(/[^A-Za-zÄÖÜäöü ]/g, '').trim().split(/\s+/).slice(0, 2).map(w => w[0] || '').join('').toUpperCase() || '?')}</span>
    <div class="pbody"><div class="phead"><b>${esc(p.nm)}</b><span class="pbadge b-${p.b}">${esc(badge)}</span><span class="small fg2">@${esc(p.h)} · <span data-pt="${p.t}">${ago(p.t)}</span></span></div>
      <p class="ptx">${tickerText(p, x)}</p>
      ${tags || imp ? `<div class="ptags">${tags}${imp}</div>` : ''}
      <span class="small fg2">♥ ${fmt(p.lk, 0)}${p.b === 'player' ? ` · Glaubwürdigkeit ${fmt(p.cr, 0)} %` : ''}</span></div></article>`;
  cache.set(p.n, h); if (cache.size > 200) cache.delete(cache.keys().next().value); return h;
}
// Feed: Hauptposts neu → alt, Antworten darunter (nur sichtbare, also t ≤ Marktzeit)
function feedHTML(filter, id) {
  const vis = E.visiblePosts(), heads = vis.filter(p => p.re === null && (!id || p.id === id) && (filter !== 'mine' || (p.id && S.A.pos[p.id])) && (filter !== 'players' || p.b === 'player')).reverse();
  if (!heads.length) return `<p class="empty">${id ? `Noch keine Posts zu $${esc(id)} – sei der Erste.` : 'Noch keine Posts.'}</p>`;
  const kids = new Map(); for (const p of vis) if (p.re !== null) { const l = kids.get(p.re) || []; l.push(p); kids.set(p.re, l); }
  return heads.slice(0, id ? 12 : 40).map(p => card(p) + (kids.get(p.n) || []).map(r => card(r, true)).join('')).join('');
}
function feedSig(filter, id) { const P = E.M.pulse; if (!P) return ''; const vis = E.visiblePosts(); return `${filter}|${id || ''}|${vis.length}|${vis.length ? vis[vis.length - 1].n : 0}|${P.seq}`; }
function renderFeed(box, filter, id) {
  if (!box) return; const sig = feedSig(filter, id);
  if (box.dataset.sig !== sig) { box.innerHTML = feedHTML(filter, id); box.dataset.sig = sig; }
  else for (const el of box.querySelectorAll('[data-pt]')) { const a = ago(+el.dataset.pt); if (el.textContent !== a) el.textContent = a; } // nur Zeitangaben
}

/* ---------- Profil ---------- */
function profileHTML() {
  const A = S.A, P = A.pu || { cred: 60, fol: 0, sec: 0, ban: 0 }, nw = Math.max(0, E.totals(A).total), c = E.cloutOf(A, nw), cl = E.credLabel(P.cred), sl = E.secLabel(P.sec || 0);
  return `<div class="pprof"><div><span class="label">Market Clout ${info('clout')}</span><b>${E.cloutTier(c)}</b><div class="meter"><i style="width:${(c * 100).toFixed(0)}%"></i></div><span class="small fg2">${fmt(c * 100, 0)} / 100 · Vermögen ${fmtBig(nw)} €</span></div>
    <div><span class="label">Glaubwürdigkeit ${info('cred')}</span><b class="${cl[1]}">${fmt(P.cred, 0)} % · ${cl[0]}</b><div class="meter"><i style="width:${P.cred}%"></i></div><span class="small fg2">${fmt(P.fol, 0)} Follower</span></div>
    <div><span class="label">Finanzaufsicht ${info('aufsicht')}</span><b class="${sl[1]}">${sl[0]}</b><div class="meter"><i style="width:${Math.min(100, P.sec || 0)}%;background:var(--${(P.sec || 0) >= 70 ? 'dn' : (P.sec || 0) >= 35 ? 'warn' : 'up'})"></i></div><span class="small fg2">${P.ban > E.M.t ? `Postingsperre bis ${E.fDate(P.ban).slice(0, 5)}` : A.halt > E.M.t ? `Handelsstopp bis ${E.fDate(A.halt).slice(0, 5)}` : 'Pump & Dump wird verfolgt'}</span></div></div>`;
}

/* ---------- Composer ---------- */
function composerHTML(fixedId) {
  const c = pc(); if (fixedId) c.id = fixedId;
  const stocks = fixedId ? [] : E.byCls('stock').filter(x => !x.delisted).sort((a, b) => a.name.localeCompare(b.name));
  return `<div class="pcomp">
    <textarea id="pc-tx" class="inp" maxlength="${E.PULSE.len}" rows="2" placeholder="${fixedId ? `Deine These zu $${esc(fixedId)} …` : 'Was bewegt den Markt? Deine These …'}" aria-label="Kommentar">${esc(c.tx)}</textarea>
    <div class="pcrow">${fixedId ? `<span class="chip on">$${esc(fixedId)}</span>` : `<select id="pc-id" class="inp sel" aria-label="Aktie"><option value="">Ohne Aktie</option>${stocks.map(x => `<option value="${x.id}" ${c.id === x.id ? 'selected' : ''}>$${x.id} · ${esc(x.name)}</option>`).join('')}</select>`}
      <span class="chips" role="group" aria-label="Haltung">${[[1, 'Bullish'], [-1, 'Bearish'], [0, 'Beobachte']].map(([v, l]) => `<button class="chip ${c.s === v ? 'on' : ''}" data-a="pcs" data-v="${v}" aria-pressed="${c.s === v}">${l}</button>`).join('')}</span></div>
    <div class="pcrow"><label class="ptog"><input type="checkbox" id="pc-ver" ${c.ver ? 'checked' : ''}> Position verifizieren</label><label class="ptog"><input type="checkbox" id="pc-it" ${c.it ? 'checked' : ''}> Investitionsabsicht ankündigen</label><span class="sp"></span><span class="small fg2" id="pc-n">${c.tx.length}/${E.PULSE.len}</span></div>
    <p class="small" id="pc-prev" style="margin:0"></p>
    <div class="btns"><button class="btn sm" data-a="ppost">Posten</button></div></div>`;
}
function preview() {
  const box = $('#pc-prev'); if (!box) return; const c = pc(), x = c.id ? E.I(c.id) : null, A = S.A;
  let h = '';
  if (x && c.s) {
    const e = E.exposure(A, x.id, E.derivValue), okVer = Math.sign(e) === c.s && Math.abs(e) >= 1, im = E.impactOf(A, x, { s: c.s, ver: c.ver && okVer, it: c.it ? c.s : 0 });
    h = Math.abs(im.amp) < 0.0005 ? `<span class="fg2">Mit deinem Clout ignoriert der Markt diesen Post weitgehend – ab rund 250.000 € Vermögen hört man dir zu.</span>`
      : `Erwartete Wirkung: <b class="${im.amp > 0 ? 'up' : 'dn'}">~${im.amp > 0 ? '+' : '−'}${fmt(Math.abs(im.amp) * 100, 1)} %</b> auf ${esc(x.id)} (davon ${fmt(Math.abs(im.now) * 100, 1)} % sofort), danach klingt der Effekt ab.`;
    if (c.ver && !okVer) h += ` <span class="amb">Zum Verifizieren fehlt eine passende ${c.s > 0 ? 'Long' : 'Short'}-Position.</span>`;
    if (c.it) h += ` <span class="amb">Achtung: Der Markt kauft dir vor – deine eigene Order wird teurer.</span>`;
    if (Math.abs(im.amp) >= 0.002) h += ` <span class="fg2">Wer kurz nach dem Post gegen die eigene These handelt, riskiert Bußgeld und Sperre.</span>`;
  }
  if (h !== last.prev) { box.innerHTML = h; last.prev = h; }
}
inputs['pc-tx'] = el => { pc().tx = el.value; const n = $('#pc-n'); if (n) n.textContent = `${el.value.length}/${E.PULSE.len}`; };
changes['pc-id'] = el => { pc().id = el.value; preview(); };
changes['pc-ver'] = el => { pc().ver = el.checked; preview(); };
changes['pc-it'] = el => { pc().it = el.checked; preview(); };
actions.pcs = el => { const c = pc(); c.s = +el.dataset.v; el.parentElement.querySelectorAll('button').forEach(b => { const on = +b.dataset.v === c.s; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); preview(); };
actions.ppost = async el => {
  const c = pc(); el.disabled = true;
  const r = await act({ type: 'ppost', id: c.id || null, s: c.id ? c.s : 0, tx: c.tx, ver: !!(c.id && c.ver), it: !!(c.id && c.it) });
  el.disabled = false; if (r.ok) { c.tx = ''; c.ver = false; c.it = false; const t = $('#pc-tx'); if (t) t.value = ''; const n = $('#pc-n'); if (n) n.textContent = `0/${E.PULSE.len}`; for (const k of ['pc-ver', 'pc-it']) { const b = $('#' + k); if (b) b.checked = false; } preview(); }
};
actions.pfilt = el => { S.UI.pf = el.dataset.v; el.parentElement.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === el)); const box = $('#p-feed'); if (box) { box.dataset.sig = ''; renderFeed(box, S.UI.pf, null); } };

/* ---------- Ansicht „Pulse“ ---------- */
export function render() {
  const f = S.UI.pf || 'all'; last.prof = ''; last.prev = '';
  return `<div class="grid2"><div class="stack" style="gap:16px">
    <div style="display:flex;justify-content:space-between;align-items:flex-end;gap:16px;flex-wrap:wrap"><h1 class="h1">Pulse ${info('pulse')}</h1>
      <div class="seg"><button data-go="news">Nachrichten</button><button class="on">Pulse</button></div></div>
    <section class="sec" style="border-top:0;padding-top:0">${composerHTML(null)}</section>
    <div class="chips" role="tablist">${[['all', 'Alle'], ['mine', 'Meine Werte'], ['players', 'Spieler']].map(([k, l]) => `<button class="chip ${f === k ? 'on' : ''}" data-a="pfilt" data-v="${k}">${l}</button>`).join('')}</div>
    <div id="p-feed" class="pfeed"></div>
  </div><aside class="stack side-sticky"><section class="sec" style="border-top:0;padding-top:0"><h2>Dein Profil</h2><div id="p-prof"></div></section>
    <section class="sec"><h2>So funktioniert Pulse</h2><p class="note">Ab rund 250.000 € Vermögen bewegen deine Posts kleinere Werte, ab einigen Millionen bist du ein Market Mover. Verifizierte Positionen wirken stärker, angekündigte Orders preist der Markt sofort ein. Richtige Calls steigern Glaubwürdigkeit und Follower – wer in die eigene Rally verkauft, wird entlarvt.</p></section></aside></div>`;
}
export function update() {
  const pr = $('#p-prof'); if (pr) { const h = profileHTML(); if (h !== last.prof) { pr.innerHTML = h; last.prof = h; } }
  renderFeed($('#p-feed'), S.UI.pf || 'all', null); preview();
}
/* ---------- Abschnitt in der Aktien-Detailansicht ---------- */
export const detailHTML = id => `<section class="sec"><h2>Pulse zu $${esc(id)} ${info('pulse')}</h2>${composerHTML(id)}<div id="d-pulse" class="pfeed" style="margin-top:12px"></div></section>`;
export function detailUpdate(id) { if (pc().id !== id) { pc().id = id; } renderFeed($('#d-pulse'), 'all', id); preview(); }
