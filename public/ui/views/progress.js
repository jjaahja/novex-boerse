// Fortschritt: Vermögensstufen, Tagesbonus, Erfolge, Wochenliga, Rangliste, Lizenzen, Luxusgüter, Zentralbank, Einstellungen
import { S, E, esc, sc, pctS, act, actions, post, $ } from '../store.js';
import { info } from '../glossary.js';
import { openReview } from './order.js';
const { fmt, fmtE, fDate, dayStart, DAY, totals, TIERS, TIER_REWARD, ACH, LIC, LUX, LUX_BUYBACK, availCash } = E;

export function render() {
  return `<div class="grid2"><div class="stack" style="gap:0">
    <section class="sec" style="border-top:0;padding-top:0"><h1 class="h1" style="margin-bottom:18px">Fortschritt</h1><div id="p-tier"></div></section>
    <section class="sec"><h2>Erfolge</h2><div id="p-ach"></div></section>
    <section class="sec"><h2>Rangliste</h2><div id="p-board"></div></section>
    <section class="sec"><h2>Handelslizenzen ${info('lever')}</h2><div class="items" id="p-lic"></div></section>
    <section class="sec"><h2>Luxusgüter · limitierte Auflage</h2><p class="note" style="margin:-6px 0 6px">Jedes Stück gibt es nur so oft wie angegeben. Die Bank kauft es jederzeit für 80 % zurück – erst dann kann es jemand anderes kaufen.</p><div class="items" id="p-lux"></div></section>
  </div><aside class="stack" style="gap:0">
    <section class="sec" style="border-top:0;padding-top:0"><h2>Tagesbonus</h2><div id="p-bonus"></div></section>
    <section class="sec"><h2>Wochen-Challenges</h2><div id="p-chal"></div></section>
    <section class="sec"><h2>Wochenliga</h2><div id="p-league"></div></section>
    <section class="sec"><h2>Saison ${info('season')}</h2><div id="p-season"></div></section>
    <section class="sec"><h2>Zentralbank ${info('zentral')}</h2><div id="p-bank"></div></section>
    <section class="sec"><h2>Darstellung</h2><div class="seg"><button data-a="theme" data-v="auto">System</button><button data-a="theme" data-v="light">Hell</button><button data-a="theme" data-v="dark">Dunkel</button></div>
      <div class="setting" style="margin-top:14px"><div class="t"><b>Sparmodus</b><small>Für Akku und Datenvolumen: Kurse werden nur alle 15 statt 5 Sekunden neu gezeichnet, ohne Sparklines und Blink-Effekte. „Automatisch“ folgt der Datensparen-Einstellung des Browsers.</small></div>
      <div class="seg" role="group" aria-label="Sparmodus">${[['auto', 'Automatisch'], ['on', 'An'], ['off', 'Aus']].map(([k, l]) => `<button data-a="savemode" data-v="${k}" class="${(S.saveMode || 'auto') === k ? 'on' : ''}" aria-pressed="${(S.saveMode || 'auto') === k}">${l}</button>`).join('')}</div></div>
      <div class="setting"><div class="t"><b>Profi-Modus</b><small>Handelsraum-Look für Vielspieler: dichter, Zahlen und Beschriftungen in Mono, Bernstein als Signalfarbe. Tasten: 1–8 Ansichten, B/S Kaufen/Verkaufen in der Aktie, H Heatmap, / Suche.</small></div>
      <div class="seg" role="group" aria-label="Profi-Modus">${[['0', 'Standard'], ['1', 'Profi']].map(([k, l]) => `<button data-a="promode" data-v="${k}" class="${(S.pro ? '1' : '0') === k ? 'on' : ''}" aria-pressed="${(S.pro ? '1' : '0') === k}">${l}</button>`).join('')}</div></div></section>
    ${S.ME.admin ? `<section class="sec"><h2>Verwaltung</h2><p class="note">Spieler, Startups, Banken, Markt und Einstellungen verwaltest du in der <button class="btn sm ghost" data-go="admin">Admin-Konsole</button>.</p></section>` : ''}
  </aside></div>`;
}
function chalHTML(A, T) {
  const C = E.challenges(), d = (A.chs && A.chs.k === C.k && A.chs.d) || [];
  return `<div class="lines">${C.list.map(c => { const ok = d.includes(c.id), p = ok ? 1 : E.chalProgress(A, c, T); return `<div><span style="white-space:normal">${ok ? '✓ ' : ''}${esc(c.txt)}<div class="meter" style="margin-top:4px"><i style="width:${(p * 100).toFixed(0)}%"></i></div></span><b class="${ok ? 'up' : ''}">${ok ? 'geschafft' : '+' + fmtE((A.start || 0) * c.pz, 0)}</b></div>`; }).join('')}</div>
    <p class="note" style="margin-top:8px">Neue Aufgaben jeden Montag – passend zur Marktphase und Politik. Geprüft alle 15 Minuten, Prämie sofort aus der Reserve, +${E.SEASON.chal} Saisonpunkt je Challenge.</p>`;
}
function seasonHTML(A) {
  const n = E.seasonOf(E.M.t), w = E.seasonWeek(E.M.t), me = E.spOf(A, n), b = S.BANK || {}, L = (S.BOARD || []).filter(p => p.sp > 0).sort((a, c) => c.sp - a.sp).slice(0, 5), H = b.hof || [], R = b.rec || {};
  const rec = [[R.wk, 'Beste Woche', v => pctS(v, 1)], [R.sc, 'Höchster Liga-Score', v => fmt(v, 2)], [R.sp, 'Meiste Saisonpunkte', v => fmt(v, 0)], [R.nw, 'Größtes Vermögen', v => fmtE(v, 0)]].filter(r => r[0]);
  return `<div class="lines"><div><span>Saison ${n + 1} · Woche ${w} von ${E.SEASON.weeks}</span><b>${me.p} Punkte</b></div><div><span class="small fg2">Liga-Plätze 1–8: 10–1 Punkte · Analyst ${E.SEASON.analyst} · Duellsieg ${E.SEASON.duel} · Challenge ${E.SEASON.chal}</span></div></div>
    ${L.length ? `<p class="label" style="margin:12px 0 4px">Stand</p><div class="lines">${L.map((p, i) => `<div><span>${i + 1}. ${esc(p.name)}${p.name === S.ME.name ? ' <span class="tag">du</span>' : ''}</span><b>${p.sp}</b></div>`).join('')}</div>` : ''}
    <p class="label" style="margin:12px 0 4px">Ruhmeshalle</p>${H.length ? `<div class="lines">${H.slice(0, 4).map(h => `<div><span>Saison ${h.n + 1}</span><b style="font-weight:500">${h.top.map((t, i) => `${['🥇', '🥈', '🥉'][i]} ${esc(t.name)} (${t.p})`).join(' · ') || '–'}</b></div>`).join('')}</div>` : '<p class="note" style="margin:0">Noch keine Saison abgeschlossen.</p>'}
    ${rec.length ? `<p class="label" style="margin:12px 0 4px">Rekorde</p><div class="lines">${rec.map(r => `<div><span>${r[1]}</span><b>${esc(r[0].name)} · ${r[2](r[0].v)}</b></div>`).join('')}</div>` : ''}
    <p class="note" style="margin-top:8px">Nach ${E.SEASON.weeks} Wochen kommen die besten drei in die Ruhmeshalle und erhalten das 1-, 0,5- bzw. 0,25-Fache des Ligatopfs.</p>`;
}
export function update() {
  const A = S.A, T = totals(A).total, b = S.BANK, t = A.tier || 0, nx = TIERS[t + 1];
  $('#p-tier').innerHTML = `<div class="hero"><span class="label">Deine Stufe ${info('tier')}</span><span class="big" style="font-size:32px">${esc(TIERS[t].name)}</span>
    ${nx ? `<span class="fg2">${T >= nx.min && nx.req && !E.tierReq(A, t + 1) ? `Vermögen für ${esc(nx.name)} erreicht – es fehlt noch: ${esc(nx.req)}.` : T >= nx.min ? `Schwelle für ${esc(nx.name)} erreicht – der Aufstieg wird beim nächsten Abgleich gutgeschrieben.` : `Noch ${fmtE(nx.min - T, 0)} bis ${esc(nx.name)}`}</span><div class="meter" style="margin-top:6px"><i style="width:${Math.min(100, Math.max(2, (T - TIERS[t].min) / (nx.min - TIERS[t].min) * 100)).toFixed(1)}%"></i></div>` : '<span class="fg2">Höchste Stufe erreicht.</span>'}</div>
    <div class="tiers">${TIERS.map((x, i) => `<div class="tierrow ${i <= (A.tierMax || 0) ? 'got' : ''}"><span class="n">${i + 1}</span><span><b>${esc(x.name)}</b> <span class="fg2 small">ab ${fmtE(x.min, 0)}${x.req ? ` · plus ${esc(x.req)}${E.tierReq(A, i) ? ' ✓' : ''}` : ''}</span><ul>${x.perks.map(p => `<li>${esc(p)}</li>`).join('')}</ul></span><span class="small fg2">${TIER_REWARD[i] ? '+' + fmtE(TIER_REWARD[i], 0) : ''}</span></div>`).join('')}</div>`;
  { const h = achHTML(A, T), el = $('#p-ach'); if (el.dataset.h !== h) { el.dataset.h = h; el.innerHTML = h; } }
  $('#p-board').innerHTML = `<div class="tbl"><table><thead><tr><th>#</th><th style="text-align:left">Spieler</th><th>Vermögen</th><th>Woche</th><th>Prestige</th><th>Stufe</th></tr></thead><tbody>${S.BOARD.map((p, i) => `<tr class="${p.name === S.ME.name ? 'mine' : ''}"><td>${i + 1}</td><td style="text-align:left">${esc(p.name)}${LUX.filter(it => p.lux && p.lux[it.id]).map(it => ` <span class="tag">${esc(it.name)}</span>`).join('')}</td><td>${fmtE(p.total, 0)}</td><td class="${sc(p.perf)}">${pctS(p.perf)}</td><td>${fmt(p.pp || 0, 0)}</td><td>${esc(TIERS[E.tierOf(p.total)].name)}</td></tr>`).join('')}</tbody></table></div>`;
  $('#p-lic').innerHTML = LIC.map((L, i) => `<div class="item"><div class="hd"><b>${esc(L.name)}</b>${i === (A.lic || 0) ? '<span class="tag">aktiv</span>' : ''}</div><p>${esc(L.desc)}</p><div class="hd"><span>${L.price ? fmtE(L.price, 0) : 'gratis'}</span>${i > (A.lic || 0) ? `<button class="btn sm" data-a="lic" data-v="${i}" ${availCash(A, undefined, true) < L.price ? 'disabled' : ''}>Freischalten</button>` : ''}</div></div>`).join('');
  $('#p-lux').innerHTML = LUX.map(it => { const own = A.lux[it.id] || 0, left = b.lux[it.id]; return `<div class="item"><div class="hd"><b>${esc(it.name)}</b>${own ? `<span class="tag">${own}× deins</span>` : ''}</div><p>${esc(it.desc)}</p><div class="hd"><span>${fmtE(it.price, 0)} <span class="fg2 small">· ${left} von ${it.supply} frei</span></span><span class="btns" style="flex-wrap:nowrap">${own ? `<button class="btn sm ghost" data-a="luxsell" data-v="${it.id}">Für ${fmtE(it.price * LUX_BUYBACK, 0)} zurückgeben</button>` : ''}<button class="btn sm" data-a="luxbuy" data-v="${it.id}" ${left > 0 && availCash(A, undefined, true) >= it.price ? '' : 'disabled'}>Kaufen</button></span></div></div>`; }).join('');
  const today = dayStart(S.berlin()), claimed = A.bonus.day === today, streak = claimed ? A.bonus.streak : (A.bonus.day === today - DAY ? A.bonus.streak + 1 : 1), amt = Math.min(b.reserve, b.bonusBase * (1 + 0.15 * (Math.min(streak, 7) - 1)));
  $('#p-bonus').innerHTML = `<div class="setting" style="border:0;padding:0 0 10px"><div class="t"><b>${claimed ? 'Heute schon abgeholt' : `+${fmtE(amt)} warten auf dich`}</b><small>Serie: ${claimed ? A.bonus.streak : streak - 1} ${claimed ? '' : '→ ' + streak} Tage. Ab Tag 7 gibt es das 1,9-Fache.</small></div><button class="btn sm" data-a="bonus" ${claimed ? 'disabled' : ''}>${claimed ? 'Morgen wieder' : 'Abholen'}</button></div><div class="alloc">${[1, 2, 3, 4, 5, 6, 7].map(i => `<i style="flex:1;background:${i <= Math.min(7, claimed ? A.bonus.streak : streak - 1) ? 'var(--fg)' : 'var(--bg2)'}"></i>`).join('')}</div>`;
  { const h = chalHTML(A, T), el = $('#p-chal'); if (el && el.dataset.h !== h) { el.dataset.h = h; el.innerHTML = h; } }
  { const h = seasonHTML(A), el = $('#p-season'); if (el && el.dataset.h !== h) { el.dataset.h = h; el.innerHTML = h; } }
  const me = S.BOARD.find(p => p.name === S.ME.name), L = b.league || [];
  $('#p-league').innerHTML = `<div class="lines"><div><span>Preisgeld diese Woche</span><b>${fmtE(b.prizePool, 0)}</b></div><div><span>Deine Rendite seit Montag</span><b class="${me ? sc(me.perf) : ''}">${me ? pctS(me.perf) : '–'}</b></div><div><span>Größter Rückgang diese Woche</span><b class="${me && me.dd > 0.0005 ? 'dn' : ''}">${me && me.dd !== undefined ? (me.dd > 0.00005 ? '−' : '') + fmt(me.dd * 100, 2) + ' %' : '–'}</b></div><div><span>Dein Liga-Score ${info('lscore')}</span><b>${me && me.ls !== undefined ? (me.perf > 0 ? fmt(me.ls, 2) : 'keine Wertung') : '–'}</b></div><div><span>Deine Trades (mind. 3)</span><b>${me ? me.trades : 0}</b></div></div><p class="note" style="margin-top:8px">Abrechnung montags 0:00 Uhr: 50 / 30 / 20 % an die drei besten Liga-Scores (positive Rendite ÷ größter Rückgang der Woche, mindestens 2 %). Wer ruhig gewinnt, schlägt den, der mit Riesenhebel zockt. Boni, Prämien und Startup-Deals zählen nicht mit. <button class="link" data-a="wlopen">Letzten Wochenbrief ansehen</button></p>` + (L.length ? `<div class="lines" style="margin-top:10px">${L.slice(0, 3).map(w => `<div><span>Woche ab ${fDate(w.week).slice(0, 6)}</span><b>${w.results.length ? esc(w.results[0].name) + ' ' + pctS(w.results[0].perf, 1) + (w.results[0].dd !== undefined ? ` <small class="fg2">· Rückgang −${fmt(w.results[0].dd * 100, 1)} %</small>` : '') : 'kein Gewinner'}${w.an ? `<br><small class="fg2">Analyst der Woche: ${esc(w.an.name)} (${w.an.h}/${w.an.n} Treffer)</small>` : ''}</b></div>`).join('')}</div>` : '');
  $('#p-bank').innerHTML = `<div class="lines"><div><span>Reserve</span><b>${fmtE(b.reserve, 0)}</b></div><div><span>Füllstand (bestimmt alle Prämien)</span><b>${fmt(b.scarcity * 100, 1)} %</b></div><div><span>Ausgeschüttet</span><b>${fmtE(b.paid, 0)}</b></div><div><span>Zurückgeflossen</span><b>${fmtE(b.fees, 0)}</b></div><div><span>Spieler</span><b>${b.players} von ${b.maxUsers}</b></div></div><div class="meter" style="margin-top:6px"><i style="width:${(b.scarcity * 100).toFixed(1)}%"></i></div>`;
}
actions.bonus = async el => { el.disabled = true; await act({ type: 'bonus' }); };
actions.lic = el => { const L = LIC[+el.dataset.v]; openReview({ title: L.name, lines: [['Schaltet frei', L.desc], ['Preis', fmtE(L.price, 0)]], warn: 'Der Preis fließt in die Reserve der Zentralbank. Die Lizenz gilt dauerhaft.', confirm: 'Freischalten', run: () => act({ type: 'license', level: +el.dataset.v }, true) }); };
actions.luxbuy = el => { const it = LUX.find(i => i.id === el.dataset.v); openReview({ title: it.name, lines: [['Preis', fmtE(it.price, 0)], ['Rückkaufwert', fmtE(it.price * LUX_BUYBACK, 0)]], warn: 'Luxusgüter zählen mit 80 % zu deinem Vermögen und stehen in der Rangliste neben deinem Namen.', confirm: 'Kaufen', run: () => act({ type: 'luxbuy', id: it.id }, true) }); };
actions.luxsell = async el => { el.disabled = true; await act({ type: 'luxsell', id: el.dataset.v }); };
actions.savemode = el => { const v = el.dataset.v; try { if (v === 'auto') localStorage.removeItem('novex-save'); else localStorage.setItem('novex-save', v === 'on' ? '1' : '0'); } catch { } S.setSave && S.setSave(); el.parentElement.querySelectorAll('button').forEach(b => { b.classList.toggle('on', b === el); b.setAttribute('aria-pressed', String(b === el)); }); };
actions.promode = el => { S.setPro && S.setPro(el.dataset.v === '1'); el.parentElement.querySelectorAll('button').forEach(b => { b.classList.toggle('on', b === el); b.setAttribute('aria-pressed', String(b === el)); }); };
actions.theme = el => { const v = el.dataset.v; if (v === 'auto') document.documentElement.removeAttribute('data-theme'); else document.documentElement.setAttribute('data-theme', v); try { localStorage.setItem('novex-theme', v); } catch { } S.redraw(); };

/* ---------- Erfolge: Kategorien mit Stufen, Prestige-Punkte ---------- */
const TIER_CLS = { bronze: 'tb', silber: 'ts', gold: 'tg', platin: 'tp', diamant: 'td' };
const num = (v, u) => u === '€' ? (Math.abs(v) >= 1e4 ? E.fmtBig(v) + ' €' : fmtE(v, 0)) : u === '%' ? fmt(v, 0) + ' %' : u === 'Tage' ? fmt(v, 0) + ' Tage' : fmt(v, 0);
function achHTML(A, T) {
  const pp = E.prestige(A), rk = E.prestigeRank(pp), nx = E.PRESTIGE.find(x => x.min > pp), P = E.achProgress(A, T), open = S.UI.achOpen;
  const tierChip = (t, done, label) => `<span class="achip ${TIER_CLS[t]} ${done ? 'on' : ''}" title="${esc(E.TIER[t].name + ' · ' + label)}">${done ? '✓ ' : ''}${esc(label)}</span>`;
  const head = `<div class="ach-head"><div><span class="label">Prestige ${info('prestige')}</span><span class="big" style="font-size:28px">${fmt(pp, 0)}</span><span class="fg2"> · ${esc(rk.name)}</span></div>
    ${nx ? `<div style="flex:1;min-width:160px"><span class="small fg2">Noch ${fmt(nx.min - pp, 0)} Punkte bis „${esc(nx.name)}“</span><div class="meter"><i style="width:${Math.min(100, (pp - rk.min) / (nx.min - rk.min) * 100).toFixed(1)}%"></i></div></div>` : ''}
    <label class="small"><input type="checkbox" data-a="achopen" ${open ? 'checked' : ''}> Nur offene</label></div>
    <p class="note" style="margin:4px 0 10px">Bronze 10 · Silber 25 · Gold 60 · Platin 150 · Diamant 400 Punkte. Prämien (25.000 €–250.000 € bzw. bisherige Beträge) zahlt die Zentralbank einmal aus, solange ihre Reserve reicht; Platin und Diamant zählen nur für das Prestige.</p>`;
  const cats = E.ACH_CATS.map(([c, name]) => {
    const steps = P.filter(p => p.s.cat === c && (!open || p.next)), ones = E.ACH_ONE.filter(o => o.cat === c && (!open || !A.ach[o.id]));
    if (!steps.length && !ones.length) return '';
    const rows = steps.map(p => { const st = p.next, prev = p.k > 0 ? p.s.steps[p.k - 1][0] : 0, f = st ? Math.max(0, Math.min(1, (p.v - prev) / Math.max(1e-9, st[0] - prev))) : 1;
      return `<div class="achs"><div class="hd"><b>${esc(p.s.name)}</b><span class="small fg2">${num(p.v, p.s.unit)}</span></div>
        <div class="achips">${p.s.steps.map((x, i) => tierChip(x[1], p.done[i], x[2])).join('')}</div>
        ${st ? `<div class="meter" style="margin-top:6px"><i style="width:${(f * 100).toFixed(1)}%"></i></div><small class="fg2">Nächste Stufe: ${esc(st[2])} (${E.TIER[st[1]].name}, +${E.TIER[st[1]].pts} Punkte${E.TIER[st[1]].reward && !st[3] ? `, +${fmtE(E.TIER[st[1]].reward, 0)}` : ''})</small>` : '<small class="up">Alle Stufen erreicht</small>'}</div>`; }).join('');
    const one = ones.map(o => `<div class="ach ${A.ach[o.id] ? 'done' : ''}"><span class="c">${A.ach[o.id] ? '✓' : ''}</span><b style="font-weight:500">${esc(o.name)} <span class="achip ${TIER_CLS[o.tier]} on mini">${E.TIER[o.tier].name}</span></b><span class="rw">+${fmtE(o.reward, 0)}</span><small>${esc(o.desc)}${A.ach[o.id] ? ` · erreicht ${fDate(A.ach[o.id]).slice(0, 10)}` : ''}</small></div>`).join('');
    return `<div class="ach-cat"><h3>${esc(name)}</h3>${rows}${one}</div>`;
  }).join('');
  return head + (cats || '<p class="empty">Alles erreicht – Respekt!</p>');
}
actions.achopen = el => { S.UI.achOpen = el.checked; update(); };
