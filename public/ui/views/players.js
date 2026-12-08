// Spieler: öffentliche Kennzahlen der Mitspieler – Vermögen, Rendite, Stufe, Erfolge, Startup, Pulse.
// Daten kommen mit der Rangliste (ws 'board', alle 30 s) – keine eigene Anfrage an den Server.
import { S, E, esc, sc, pctS, actions, inputs, $ } from '../store.js';
import { info } from '../glossary.js';
const { fmt, fmtE, fmtBig, fDate, TIERS, BIZ_MODELS, VENTURE_STAGES, LUX } = E;

const big = v => Math.abs(v) >= 1e7 ? fmtBig(v) + ' €' : fmtE(v, 0);
const SORT = [['total', 'Vermögen'], ['perf', 'Woche'], ['ls', 'Liga-Score'], ['tr', 'Gesamtrendite'], ['pp', 'Prestige'], ['cred', 'Glaubwürdigkeit']];
const key = (p, k) => k === 'cred' ? (p.pu ? p.pu[0] : -1) : k === 'ls' ? (p.trades >= 3 && p.perf > 0 ? p.ls : p.perf - 1e3) : p[k] ?? -Infinity;

export function render() {
  return `<div class="stack" style="gap:0">
    <section class="sec" style="border-top:0;padding-top:0"><h1 class="h1" style="margin-bottom:6px">Spieler</h1>
      <p class="note" style="margin:0 0 12px">Öffentliche Kennzahlen aller Mitspieler. Depotinhalte, Kasse und Zahlen privater Startups bleiben privat.</p>
      <div class="plbar"><input class="inp" id="pl-q" placeholder="Spieler oder Startup suchen …" value="${esc(S.UI.plQ || '')}" autocomplete="off">
        <div class="seg" role="group" aria-label="Sortierung">${SORT.map(([k, l]) => `<button data-a="plsort" data-v="${k}" class="${(S.UI.plS || 'total') === k ? 'on' : ''}" aria-pressed="${(S.UI.plS || 'total') === k}">${l}</button>`).join('')}</div></div>
      <div id="pl-sum" class="plsum"></div>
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
  return `<article class="plc${mine ? ' mine' : ''}">
    <div class="plh"><span class="plr">${rank}</span><div class="pln"><b>${esc(p.name)}</b>${mine ? ' <span class="tag">du</span>' : ''}<small class="fg2">${esc(tier.name)} · ${esc(pr.name)}${p.cr ? ` · dabei seit ${fDate(p.cr)}` : ''}</small></div><b class="num plv">${big(p.total)}</b></div>
    <div class="plk">
      <div><span>Woche</span><b class="num ${sc(p.perf)}">${pctS(p.perf)}</b></div>
      <div><span>Liga-Score ${info('lscore')}</span><b class="num">${p.ls === undefined ? '–' : p.perf > 0 ? fmt(p.ls, 2) : '–'} <small class="fg2">(Rückgang ${(p.dd || 0) > 0.0005 ? '−' : ''}${fmt((p.dd || 0) * 100, 1)} %)</small></b></div>
      <div><span>Gesamtrendite ${info('twr')}</span><b class="num ${p.tr === undefined ? '' : sc(p.tr)}">${p.tr === undefined ? '–' : pctS(p.tr)}</b></div>
      <div><span>Trades</span><b class="num">${fmt(p.nt ?? 0, 0)} <small class="fg2">(${p.trades} diese Woche)</small></b></div>
      <div><span>Erfolge · Prestige</span><b class="num">${p.ach} · ${fmt(p.pp || 0, 0)}</b></div>
      <div><span>Lizenz</span><b>${esc((E.LIC[p.lic || 0] || E.LIC[0]).name)}</b></div>
      <div><span>Wochenliga-Siege</span><b class="num">${p.lw || 0}</b></div>
    </div>
    <div class="plx"><div><span class="label">Startup</span><div>${ven}</div></div><div><span class="label">Pulse</span><div>${pu}</div></div></div>
    ${lux ? `<div class="pll">${lux}</div>` : ''}
  </article>`;
}

export function update() {
  const L = S.BOARD || [], k = S.UI.plS || 'total', q = (S.UI.plQ || '').trim().toLowerCase();
  const rank = new Map([...L].sort((a, b) => b.total - a.total).map((p, i) => [p.name, i + 1]));
  const list = [...L].sort((a, b) => key(b, k) - key(a, k)).filter(p => !q || p.name.toLowerCase().includes(q) || (p.v && String(p.v[0]).toLowerCase().includes(q)));
  const tot = L.reduce((s, p) => s + p.total, 0), ven = L.filter(p => p.v).length, lst = L.filter(p => p.v && p.v[3]).length;
  const sum = `<div><span>Spieler</span><b class="num">${L.length}</b></div><div><span>Vermögen gesamt</span><b class="num">${big(tot)}</b></div><div><span>Startups</span><b class="num">${ven}${lst ? ` <small class="fg2">(${lst} an der Börse)</small>` : ''}</b></div>`;
  const s = $('#pl-sum'); if (s && s.dataset.h !== sum) { s.dataset.h = sum; s.innerHTML = sum; }
  const h = list.length ? list.map(p => card(p, rank.get(p.name))).join('') : '<p class="empty">Kein Spieler gefunden.</p>';
  const el = $('#pl-list'); if (el && el.dataset.h !== h) { el.dataset.h = h; el.innerHTML = h; }
}
actions.plsort = el => { S.UI.plS = el.dataset.v; document.querySelectorAll('[data-a="plsort"]').forEach(b => { b.classList.toggle('on', b === el); b.setAttribute('aria-pressed', String(b === el)); }); update(); };
inputs['pl-q'] = el => { S.UI.plQ = el.value; update(); };
