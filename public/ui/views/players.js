// Spieler: öffentliche Kennzahlen der Mitspieler – Vermögen, Rendite, Stufe, Erfolge, Startup, Pulse.
// Daten kommen mit der Rangliste (ws 'board', alle 30 s) – keine eigene Anfrage an den Server.
import { S, E, esc, sc, pctS, act, actions, inputs, $, toast, parseNum } from '../store.js';
import { info } from '../glossary.js';
import { pavatar, titleOf } from '../profile.js';
import { tableHTML } from '../table.js';
const { fmt, fmtE, fmtBig, fDate, TIERS, BIZ_MODELS, VENTURE_STAGES, LUX } = E;

const big = v => Math.abs(v) >= 1e7 ? fmtBig(v) + ' €' : fmtE(v, 0);
const SORT = [['total', 'Vermögen'], ['perf', 'Woche'], ['ls', 'Liga-Score'], ['tr', 'Gesamtrendite'], ['pp', 'Prestige'], ['cred', 'Glaubwürdigkeit']];
const key = (p, k) => k === 'cred' ? (p.pu ? p.pu[0] : -1) : k === 'ls' ? (p.trades >= 3 && p.perf > 0 ? p.ls : p.perf - 1e3) : p[k] ?? -Infinity;

export function render() {
  return `<div class="stack" style="gap:0">
    <section class="sec" style="border-top:0;padding-top:0"><h1 class="h1" style="margin-bottom:6px">Spieler</h1>
      <p class="note" style="margin:0 0 12px">Öffentliche Kennzahlen aller Mitspieler. Depotinhalte, Kasse und Zahlen privater Startups bleiben privat.</p>
      <div class="plbar"><input class="inp" id="pl-q" type="search" aria-label="Spieler oder Startup suchen" placeholder="Spieler oder Startup suchen …" value="${esc(S.UI.plQ || '')}" autocomplete="off">
        <div class="seg" role="group" aria-label="Darstellung"><button data-a="plview" data-v="cards" class="${S.UI.plV === 'table' ? '' : 'on'}">Karten</button><button data-a="plview" data-v="table" class="${S.UI.plV === 'table' ? 'on' : ''}">Tabelle</button></div><div class="seg" role="group" aria-label="Sortierung">${SORT.map(([k, l]) => `<button data-a="plsort" data-v="${k}" class="${(S.UI.plS || 'total') === k ? 'on' : ''}" aria-pressed="${(S.UI.plS || 'total') === k}">${l}</button>`).join('')}</div></div>
      <div id="pl-sum" class="plsum"></div>
      <div class="pldu"><h2 style="margin:14px 0 6px">Duelle ${info('duel')}</h2><div id="pl-du"></div>
        <div class="row2" style="margin-top:8px"><label class="field"><span>Gegner</span><input class="inp" id="du-to" list="du-names" placeholder="Name" autocomplete="off"></label><label class="field"><span>Einsatz (€)</span><input class="inp" id="du-s" inputmode="decimal" placeholder="z. B. 1.000"></label></div>
        <datalist id="du-names"></datalist><button class="btn sm" data-a="duelgo" style="margin-top:6px">Herausfordern (7 Tage)</button></div>
      <div class="pldu"><h2 style="margin:14px 0 6px">Überweisen ${info('xfer')}</h2>
        <div class="row2"><label class="field"><span>Empfänger</span><input class="inp" id="xf-to" list="du-names" placeholder="Name" autocomplete="off"></label><label class="field"><span>Betrag (€)</span><input class="inp" id="xf-amt" inputmode="decimal" placeholder="z. B. 1.000" autocomplete="off"></label></div>
        <label class="field" style="margin-top:8px"><span>Verwendungszweck (optional)</span><input class="inp" id="xf-memo" maxlength="60" placeholder="z. B. Danke für den Tipp" autocomplete="off"></label>
        <p class="note" id="xf-info" style="margin:6px 0 0"></p><button class="btn sm" data-a="xfgo" id="xf-go" style="margin-top:6px">Überweisen</button></div>
      <div id="pl-list" class="pllist"></div></section></div>`;
}

function card(p, rank) {
  const tier = TIERS[p.tm || 0] || TIERS[0], pr = E.prestigeRank(p.pp || 0), mine = p.name === S.ME.name;
  const lux = LUX.filter(it => p.lux && p.lux[it.id]).map(it => `<span class="tag">${esc(it.name)}</span>`).join('');
  let ven = '<span class="fg2">kein Startup</span>';
  if (p.v) { const [nm, m, st, tk, rel] = p.v, x = tk ? E.I(tk) : null;
    ven = `<b>${esc(nm)}</b> <span class="fg2">· ${esc((BIZ_MODELS[m] || {}).name || m)}</span><br><span class="small">${x ? `Börsennotiert <button class="plt" data-go="i-${esc(x.id)}">${esc(x.id)}</button> · ${fmtE(x.price)} <span class="${sc(E.chg(x))}">${pctS(E.chg(x))}</span> · Börsenwert ${big(x.price * x.shares)}` : `Phase „${esc((VENTURE_STAGES[st] || {}).name || '–')}“`} · ${rel} Launch${rel === 1 ? '' : 'es'}</span>`; }
  let pu = '<span class="fg2">noch nicht aktiv</span>';
  if (p.pu) { const [c, f, h, n] = p.pu, L = E.credLabel(c), F = E.FAME[E.fameTier(f)];
    pu = `Glaubwürdigkeit <b>${c}</b> <span class="pill ${L[1] === 'up' ? 'ok' : L[1] === 'dn' ? 'crit' : L[1] === 'amb' ? 'warn' : 'n'}">${L[0]}</span><br><span class="small">${fmt(f, 0)} Follower · ${esc(F.name)}${n ? ` · Treffer ${h}/${n} (${fmt(h / n * 100, 0)} %)` : ''}</span>`; }
  return `<article class="plc${mine ? ' mine' : ''} ${S.tierFrame ? S.tierFrame(p.tm || 0) : ''}">
    <div class="plh"><span class="plr">${rank}</span>${pavatar(p, 40)}<div class="pln"><b>${esc(p.name)}</b>${titleOf(p) ? `<span class="pl-title">${esc(titleOf(p))}</span>` : ''}${mine ? ' <span class="tag">du</span>' : ''}<small class="fg2">${esc(tier.name)} · ${esc(pr.name)}${p.cr ? ` · dabei seit ${fDate(p.cr)}` : ''}</small></div><b class="num plv">${big(p.total)}</b></div>
    <div class="plk">
      <div><span>Woche</span><b class="num ${sc(p.perf)}">${pctS(p.perf)}</b></div>
      <div><span>Liga-Score ${info('lscore')}</span><b class="num">${p.ls === undefined ? '–' : p.perf > 0 ? fmt(p.ls, 2) : '–'} <small class="fg2">(Rückgang ${(p.dd || 0) > 0.0005 ? '−' : ''}${fmt((p.dd || 0) * 100, 1)} %)</small></b></div>
      <div><span>Gesamtrendite ${info('twr')}</span><b class="num ${p.tr === undefined ? '' : sc(p.tr)}">${p.tr === undefined ? '–' : pctS(p.tr)}</b></div>
      <div><span>Trades</span><b class="num">${fmt(p.nt ?? 0, 0)} <small class="fg2">(${p.trades} diese Woche)</small></b></div>
      <div><span>Erfolge · Prestige</span><b class="num">${p.ach} · ${fmt(p.pp || 0, 0)}</b></div>
      <div><span>Lizenz</span><b>${esc((E.LIC[p.lic || 0] || E.LIC[0]).name)}</b></div>
      <div><span>Wochenliga-Siege</span><b class="num">${p.lw || 0}</b></div>
      ${p.ho ? `<div><span>Holdings</span><b class="num">${p.ho}</b></div>` : ''}
      <div><span>Saisonpunkte · Duellsiege</span><b class="num">${p.sp || 0} · ${p.sw || 0}</b>${mine ? '' : `<button class="link small" data-a="duelpick" data-v="${esc(p.name)}">Duell</button> <button class="link small" data-a="xfpick" data-v="${esc(p.name)}">Überweisen</button>`}</div>
    </div>
    <div class="plx"><div><span class="label">Startup</span><div>${ven}</div></div><div><span class="label">Pulse</span><div>${pu}</div></div></div>
    ${lux ? `<div class="pll">${lux}</div>` : ''}
  </article>`;
}

function duHTML() {
  const L = ((E.M.du && E.M.du.list) || []).filter(d => d.an === S.ME.name || d.bn === S.ME.name), me = S.ME.name;
  if (!L.length) return '<p class="note" style="margin:0">Keine offenen Duelle. Fordere einen Mitspieler heraus: Wer in 7 Tagen die bessere zeitgewichtete Rendite schafft, gewinnt beide Einsätze (abzüglich 2 %).</p>';
  return `<div class="lines">${L.map(d => { const other = d.an === me ? d.bn : d.an;
    if (d.st === 'open') return `<div><span>${d.an === me ? `Herausforderung an <b>${esc(other)}</b> · wartet auf Antwort` : `<b>${esc(other)}</b> fordert dich heraus`} · Einsatz ${E.fmtE(d.s, 0)}</span><b>${d.bn === me ? `<button class="btn sm" data-a="duelans" data-v="${d.id}" data-ok="1">Annehmen</button> <button class="btn sm ghost" data-a="duelans" data-v="${d.id}">Ablehnen</button>` : `<button class="btn sm ghost" data-a="duelans" data-v="${d.id}">Zurückziehen</button>`}</b></div>`;
    const P = S.BOARD || [], pa = P.find(p => p.name === d.an), pb = P.find(p => p.name === d.bn), ra = pa ? (1 + pa.tr) * 100 / d.ua - 1 : null, rb = pb ? (1 + pb.tr) * 100 / d.ub - 1 : null;
    const mr = d.an === me ? ra : rb, orr = d.an === me ? rb : ra;
    return `<div><span>Duell gegen <b>${esc(other)}</b> · Einsatz ${E.fmtE(d.s, 0)} · bis ${E.fDate(d.t1).slice(0, 6)}</span><b>${mr === null || orr === null ? '–' : `<span class="${sc(mr)}">${pctS(mr, 2)}</span> : <span class="${sc(orr)}">${pctS(orr, 2)}</span>`}</b></div>`; }).join('')}</div>`;
}
export function update() {
  const L = S.BOARD || [], k = S.UI.plS || 'total', q = (S.UI.plQ || '').trim().toLowerCase();
  const rank = new Map([...L].sort((a, b) => b.total - a.total).map((p, i) => [p.name, i + 1]));
  const list = [...L].sort((a, b) => key(b, k) - key(a, k)).filter(p => !q || p.name.toLowerCase().includes(q) || (p.v && String(p.v[0]).toLowerCase().includes(q)));
  const tot = L.reduce((s, p) => s + p.total, 0), ven = L.filter(p => p.v).length, lst = L.filter(p => p.v && p.v[3]).length;
  const sum = `<div><span>Spieler</span><b class="num">${L.length}</b></div><div><span>Vermögen gesamt</span><b class="num">${big(tot)}</b></div><div><span>Startups</span><b class="num">${ven}${lst ? ` <small class="fg2">(${lst} an der Börse)</small>` : ''}</b></div>`;
  const s = $('#pl-sum'); if (s && s.dataset.h !== sum) { s.dataset.h = sum; s.innerHTML = sum; }
  const tv = S.UI.plV === 'table', h = tv ? tableHTML({ id: 'pl-t', def: { k: 'total', dir: -1 }, rows: list, empty: '<p class="empty">Kein Spieler gefunden.</p>', cols: [
    { k: 'name', label: 'Spieler', sort: p => p.name, html: p => `<span class="plt-n">${pavatar(p, 28)}<b>${esc(p.name)}</b></span>` },
    { k: 'total', label: 'Vermögen', num: true, sort: p => p.total, html: p => big(p.total) },
    { k: 'perf', label: 'Woche', num: true, sort: p => p.perf, html: p => `<span class="${sc(p.perf)}">${pctS(p.perf)}</span>` },
    { k: 'tr', label: 'Gesamtrendite', num: true, sort: p => p.tr ?? -1e9, html: p => p.tr === undefined ? '–' : `<span class="${sc(p.tr)}">${pctS(p.tr)}</span>` },
    { k: 'tm', label: 'Stufe', sort: p => p.tm || 0, html: p => esc((TIERS[p.tm || 0] || TIERS[0]).name) },
    { k: 'pp', label: 'Prestige', num: true, sort: p => p.pp || 0, html: p => fmt(p.pp || 0, 0) }] })
    : list.length ? list.map(p => card(p, rank.get(p.name))).join('') : '<p class="empty">Kein Spieler gefunden.</p>';
  const el = $('#pl-list'); if (el && el.dataset.h !== h) { el.dataset.h = h; el.innerHTML = h; }
  { const d = duHTML(), b = $('#pl-du'); if (b && b.dataset.h !== d) { b.dataset.h = d; b.innerHTML = d; } }
  xfInfo();
  { const dl = $('#du-names'), o = L.filter(p => p.name !== S.ME.name).map(p => `<option value="${esc(p.name)}">`).join(''); if (dl && dl.dataset.h !== o) { dl.dataset.h = o; dl.innerHTML = o; } }
}
actions.plsort = el => { S.UI.plS = el.dataset.v; document.querySelectorAll('[data-a="plsort"]').forEach(b => { b.classList.toggle('on', b === el); b.setAttribute('aria-pressed', String(b === el)); }); update(); };
inputs['pl-q'] = el => { S.UI.plQ = el.value; update(); };
actions.duelpick = el => { const i = $('#du-to'); if (i) { i.value = el.dataset.v; i.scrollIntoView({ block: 'center' }); $('#du-s').focus(); } };
actions.duelgo = async () => { const to = ($('#du-to') || {}).value, v = parseNum(($('#du-s') || {}).value || '');
  if (!to || !(v > 0)) return toast('Bitte Gegner und Einsatz angeben.', 'dn'); await act({ type: 'duel', to, s: v }); update(); };
actions.duelans = async el => { el.disabled = true; await act({ type: 'duelans', id: +el.dataset.v, ok: el.dataset.ok === '1' }); update(); };

// Überweisen: Spielraum lokal aus dem eigenen Konto (keine Anfrage), zweistufige Bestätigung
function xfInfo() {
  const el = $('#xf-info'); if (!el) return; const c = E.xferCap(S.A), v = parseNum(($('#xf-amt') || {}).value || ''), X = E.XFER;
  const t = !c.ready ? `Überweisungen sind ab ${fDate(c.readyAt).slice(0, 6)} möglich (${X.age} Tage nach Kontoeröffnung).`
    : c.n >= X.n ? `Heute schon ${X.n} Überweisungen – morgen geht es weiter.`
    : `Heute noch ${fmtE(Math.max(0, c.cap - c.used), 0)} möglich (${c.n} von ${X.n} genutzt) · frei verfügbar ${fmtE(c.free, 0)}${v > 0 ? ` · Gebühr ${fmtE(v * X.fee)} (${fmt(X.fee * 100, 0)} %)` : ''}. Nicht rückholbar.`;
  if (el.textContent !== t) el.textContent = t;
  const go = $('#xf-go'); if (go) { const to = (($('#xf-to') || {}).value || '').trim(), k = to.toLowerCase() + '|' + v; if (S.xfOk && S.xfOk !== k) S.xfOk = null;
    const lbl = S.xfOk ? `Wirklich ${fmtE(v)} an ${to} senden?` : 'Überweisen'; if (go.textContent !== lbl) go.textContent = lbl; go.disabled = !c.ready || c.n >= X.n; }
}
inputs['xf-amt'] = () => xfInfo(); inputs['xf-to'] = () => xfInfo();
actions.xfpick = el => { const i = $('#xf-to'); if (i) { i.value = el.dataset.v; i.scrollIntoView({ block: 'center' }); $('#xf-amt').focus(); xfInfo(); } };
actions.xfgo = async el => {
  const to = (($('#xf-to') || {}).value || '').trim(), v = parseNum(($('#xf-amt') || {}).value || ''), memo = ($('#xf-memo') || {}).value || '';
  if (!to || !(v > 0)) return toast('Bitte Empfänger und Betrag angeben.', 'dn');
  S.xfOk = null; el.disabled = true; // Bestätigung übernimmt der allgemeine Prüfschritt (ui/numinput.js) const r = await act({ type: 'xfer', to, amt: v, memo }); el.disabled = false;
  if (r.ok) { $('#xf-amt').value = ''; $('#xf-memo').value = ''; } xfInfo();
};

actions.plview = el => { S.UI.plV = el.dataset.v; S.rebuild && S.rebuild(); };
