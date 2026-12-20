// Ventures: das eigene Startup – Strategy War Room mit Prognose-Korridoren, Firmen-Puls, Gründer-Sprints, Markt-Duell, Verhandlungen, Börsengang, CEO
// Alle Regler, Vorschauen und Verhandlungen rechnen lokal im Browser (gleiches Modul wie im Worker). Erst „Kurs setzen“ bzw. „Starten“ schickt eine Aktion.
import { S, E, esc, sc, pctS, signE, parseNum, act, actions, inputs, changes, $ } from '../store.js';
import { info, tip } from '../glossary.js';
import { drawBars } from '../chart.js';
import { openReview, refreshReview } from './order.js';
const { fmt, fmtE, fmtBig, BIZ_MODELS, VENTURE_STAGES, VENTURE_MIN, EXECS, EXEC_PAY, EXEC_ESOP, CAMPAIGNS, SECTORS } = E;
const pctx = (v, d = 0) => fmt(v * 100, d) + ' %';
const big = v => Math.abs(v) >= 1e7 ? fmtBig(v) + ' €' : fmtE(v, 0); // große Beträge kompakt
const kE = v => Math.abs(v) >= 1e6 ? fmtBig(v) + ' €' : Math.abs(v) >= 1e4 ? fmt(v / 1000, 0) + 'k €' : fmtE(v, 0);
const sgn = (x, d = 0) => (x > 0 ? '+' : x < 0 ? '−' : '±') + fmt(Math.abs(x) * 100, d) + ' %';
const pp = x => (x > 0 ? '+' : x < 0 ? '−' : '±') + fmt(Math.abs(x) * 100, Math.abs(x) < 0.01 ? 1 : 0) + ' Pkt.';
const phi = z => 1 / (1 + Math.exp(-1.702 * z)); // Normalverteilung (Näherung) für Beat-Chancen

const VXSEC = `<section class="sec vx-sec"><h2>Startup-Börse ${info('vx')}</h2><div id="vx"></div></section>`;
const modeOf = v => !v || v.status === 'failed' || v.status === 'exited' ? 'found' : v.status === 'public_listed' ? 'ceo' : 'run';
export function render() {
  const v = S.A.venture; S.vMode = modeOf(v); S.UI.vd = null;
  if (!v || v.status === 'failed' || v.status === 'exited') return foundHTML(v) + VXSEC;
  if (v.status === 'public_listed') return ceoHTML(v) + VXSEC;
  const tab = S.UI.vTab || 'cockpit', T = (k, html) => `<div data-vtab="${k}" ${tab === k ? '' : 'hidden'}>${html}</div>`;
  return `<div id="v-head"></div>
    <div class="vtabs" role="tablist">${[['cockpit', 'Cockpit & Produkt'], ['market', 'Markt & Rivalen'], ['team', 'Team, Cap Table & Finanzen']].map(([k, l]) => `<button role="tab" data-a="vtab" data-v="${k}" class="${tab === k ? 'on' : ''}" aria-selected="${tab === k}">${l}</button>`).join('')}</div>
    ${T('cockpit', `<div class="grid2"><div class="stack" style="gap:0">
      <section class="sec" style="border-top:0"><h2>Deep Work · Lastspitze ${info('deepwork')}</h2><div id="v-dw"></div></section>
      <section class="sec"><h2>Heute zu tun ${info('todo')}</h2><div id="v-todo"></div></section>
      <section class="sec"><h2>Wochen-Agenda ${info('okr')}</h2><div id="v-okr"></div></section>
      <section class="sec"><h2>Nächster Launch ${info('release')}</h2><div id="v-rel"></div></section>
      <section class="sec"><h2>Betrieb & Wachstum ${info('ops')}</h2><div id="v-ops"></div></section>
      <section class="sec"><h2>Laufende Maßnahmen ${info('sprint')}</h2><div id="v-clk"></div></section>
      <section class="sec"><h2>Fokusbaum ${info('ptree')}</h2><div id="v-tree"></div></section>
      <section class="sec"><h2>Strategy War Room ${info('fcconf')}</h2><div class="vwar" id="v-war"></div></section>
      <section class="sec"><h2>Board-Berichte · Plan vs. Ist ${info('planist')}</h2><canvas class="bars" id="v-bars" aria-label="ARR je Quartal"></canvas><div class="tbl vq" id="v-q" style="margin-top:8px"></div></section>
    </div><aside class="stack">
      <section class="sec" style="border-top:0;padding-top:0"><h2>Product-Market Fit ${info('pmf')}</h2><div id="v-pmf"></div></section>
      <section class="sec"><h2>Hintergrund & Risiken ${info('cyc')}</h2><div id="v-cyc"></div></section>
      <section class="sec"><h2>Firmen-Puls</h2><div id="v-pulse"></div></section>
      <section class="sec"><h2>Unit Economics</h2><div class="lines" id="v-unit"></div></section>
      <section class="sec"><h2>Firmen-Ticker</h2><ul class="vtick" id="v-tick"></ul></section>
    </aside></div>`)}
    ${T('market', `<div class="grid2"><div class="stack" style="gap:0">
      <section class="sec" style="border-top:0"><h2>Markt-Duell ${info('segment')}</h2><div id="v-duel"></div></section>
      <section class="sec"><h2>Marktgröße & Durchbruch ${info('breakout')}</h2><div id="v-cat"></div></section>
    </div><aside class="stack"><section class="sec" style="border-top:0;padding-top:0"><h2>Taktische Züge ${info('focus')}</h2><div id="v-spr"></div></section><section class="sec"><h2>Expansion ${info('expand')}</h2><div id="v-exp"></div></section><section class="sec"><h2>Gerüchteküche ${info('rumor')}</h2><div id="v-leak"></div></section><section class="sec"><h2>Strategische Beteiligungen ${info('stake')}</h2><div id="v-stake"></div></section></aside></div>`)}
    ${T('team', `<div class="grid2"><div class="stack" style="gap:0">
      <section class="sec" style="border-top:0"><h2 id="v-inbox-h">Entscheidungen</h2><div id="v-inbox"></div></section>
      <section class="sec"><h2>Führungsteam</h2><div id="v-exec"></div></section>
      <section class="sec"><h2>Büro ${info('office')}</h2><div id="v-off"></div></section>
    </div><aside class="stack">
      <section class="sec" style="border-top:0;padding-top:0"><h2>Board & Finanzierung ${info('mandate')}</h2><div id="v-fund"></div></section>
      <section class="sec"><h2>Bankkredit ${info('ventureloan')}</h2><div id="v-loan"></div></section>
      <section class="sec"><h2>Cap Table ${info('captable')}</h2><div id="v-cap"></div></section>
      <section class="sec" id="v-ipo-sec" hidden><h2>Börsengang ${info('ipo')}</h2><div id="v-ipo"></div></section>
    </aside></div>`)}${VXSEC}`;
}
actions.vtab = el => { S.UI.vTab = el.dataset.v; document.querySelectorAll('[data-vtab]').forEach(d => { d.hidden = d.dataset.vtab !== el.dataset.v; }); document.querySelectorAll('.vtabs button').forEach(b => { const on = b.dataset.v === el.dataset.v; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); }); update(); };

/* ---------- Fokus-Leiste (mit Vorschau beim Hovern über eine Aktion) ---------- */
const focusBar = v => { const fm = E.focusMax(v), f = v.focus || 0, n = Math.max(fm, Math.ceil(f - 1e-9)); return `<div class="vfoc" id="v-focus"><span>Fokus ${info('focus')}</span><span class="segs">${Array.from({ length: n }, (_, i) => `<i class="${i < f ? 'on' : ''}${i >= fm ? ' ot' : ''}"></i>`).join('')}</span><b>${fmt(f, f % 1 ? 1 : 0)} / ${fm}</b><span class="small">${f > fm ? `+${fmt(f - fm, (f - fm) % 1 ? 1 : 0)} Überstunden · ` : ''}+${fmt(E.focusRegen(v), E.focusRegen(v) % 1 ? 1 : 0)} je Handelstag</span></div>`; };
// Product-Market Fit: Stand, Ziel, Decke, Tempo, Engpass und die nächsten PMF-Projekte (nur bei Änderung neu zeichnen)
const pt = x => fmt(x * 100, 1).replace(/,0$/, '');
function pmfUpdate(v) {
  const box = $('#v-pmf'); if (!box) return; const I = E.pmfInfo(v), k = JSON.stringify([I, v.quality, v.focus, (v.clk || []).length, Object.keys(v.nodes || {}).length, (v.radar || []).join()]); if (box.dataset.k === k) return; box.dataset.k = k;
  const T = E.treeOf(v), next = T.lanes.flatMap(L => L.nodes).filter(N => { const st = nodeState(v, N); return (st === 'av' || st === 'wait' || st === 'run') && E.nodePmf(v, N).key; })
    .map(N => { const p = E.nodePmf(v, N); return { N, p, st: nodeState(v, N), w: p.cap + 1.5 * p.now }; }).sort((a, b) => b.w - a.w).slice(0, 3);
  const nx = next.length ? `<div class="lines pmf-next">${next.map(({ N, p, st }) => `<div><span><button class="link" data-a="vtnode" data-v="${N.id}">${esc(N.name)}</button><small class="fg2" style="display:block">${st === 'wait' ? 'fertig – launchen' : st === 'run' ? 'in Entwicklung' : 'startbar'}</small></span><b class="up">${[p.now ? `+${pt(p.now)} PMF` : '', p.cap > 0.02 ? `Decke +${pt(p.cap)}` : ''].filter(Boolean).join(' · ')}</b></div>`).join('')}</div>` : '';
  const show = `<button class="btn sm ghost" data-a="pmftree">Im Fokusbaum zeigen</button>`, fundB = I.lim === 'rd' && I.rdMiss > 0 && I.rdRate > 0 ? `<button class="btn sm" data-a="pmffund" data-v="${Math.ceil(I.rdMiss / I.rdRate / 1000) * 1000}">Kapital einlegen</button>` : '';
  if (I.trial) { box.innerHTML = `<div class="pmf-hd"><b class="num">${pctx(I.pmf)}</b><span class="small fg2">Studienphase ${I.phase} von 4</span></div><div class="pmfbar"><i style="width:${(I.pmf * 100).toFixed(1)}%"></i></div>
    <p class="small fg2" style="margin:8px 0">Bei Biotech wächst der PMF nicht über F&E, sondern sprunghaft: jede bestandene Studienphase +12, jedes fertige Projekt +3, Radar-Treffer +5. Eine gescheiterte Studie kostet −20.</p>${nx ? `<b class="small">Nächste PMF-Projekte</b>${nx}` : ''}<div class="vbtns" style="justify-content:flex-start">${show}</div>`; return; }
  const dpd = I.day * 100, trend = Math.abs(dpd) < 0.005 ? 'stabil' : `${dpd > 0 ? '+' : '−'}${fmt(Math.abs(dpd), Math.abs(dpd) < 0.1 ? 2 : 1)} Pkt. je Tag`;
  const dd = I.rdDay > 0 ? I.rdMiss / I.rdDay : Infinity, inj = I.rdRate > 0 ? Math.ceil(I.rdMiss / I.rdRate / 1000) * 1000 : 0;
  const lim = I.lim === 'rd' ? `<b>Engpass F&E:</b> Die F&E-Reife (${pctx(I.pT)}) liegt unter der Decke – höher als F&E-Reife × Qualität kann das Ziel nicht liegen. Launch-Schübe und Radar-Treffer heben den PMF darum nur kurz, danach sinkt er aufs Ziel zurück.
    Bis ${pctx(I.rdGoal)} F&E-Reife fehlen noch rund <b>${kE(I.rdMiss)}</b> F&E-Ausgaben${isFinite(dd) && dd > 0.5 ? ` – beim aktuellen Tempo (${kE(I.rdDay)} je Tag) etwa ${fmt(Math.ceil(dd), 0)} Tage` : ''}.
    ${I.rdMax ? 'Dein F&E-Regler steht schon am Maximum: F&E ist ein Anteil der Kasse, schneller geht es also nur mit mehr Geld im Unternehmen' : 'Schneller geht es mit einem höheren F&E-Anteil im „Kurs setzen“ oder mit mehr Geld im Unternehmen'}${inj ? ` – eine Einlage von rund ${kE(inj)} reicht bei deinem F&E-Anteil für ein Quartal` : ''}.`
    : `<b>Engpass Decke:</b> Die F&E-Reife reicht – jetzt hebt nur eine höhere Decke den PMF: Produkt-Projekte launchen${I.core < 3 ? ` (noch ${3 - I.core} × +17)` : ''}, Radar-Treffer${I.hits < 4 ? ` (noch ${4 - I.hits} × +5)` : ''}, jedes weitere aktive Projekt +1,5.`;
  const ql = I.qf < 0.97 ? `<p class="small" style="margin:6px 0 0"><b>Qualität ${pctx(v.quality)}</b> drückt das Ziel um ${fmt((1 - I.qf) * 100, 0)} % – Produkt-Sprint, Support-Tickets oder weniger Tech Debt helfen.</p>` : '';
  const mk = (x, c, l) => `<b class="${c}" style="left:${Math.min(100, x * 100).toFixed(1)}%" title="${l}"></b>`;
  box.innerHTML = `<div class="pmf-hd"><b class="num">${pctx(I.pmf)}</b><span class="small ${I.day > 0.00005 ? 'up' : I.day < -0.00005 ? 'dn' : 'fg2'}">${trend} → Ziel ${pctx(I.target)}</span></div>
    <div class="pmfbar" role="img" aria-label="PMF ${pctx(I.pmf)}, Ziel ${pctx(I.target)}, Decke ${pctx(I.cap)}"><i style="width:${(I.pmf * 100).toFixed(1)}%"></i>${mk(I.target, 'tg', 'Ziel')}${mk(I.cap, 'cp', 'Decke')}</div>
    <div class="pmf-leg small fg2"><span><i class="f"></i>PMF</span><span><i class="tg"></i>Ziel ${pctx(I.target)}</span><span><i class="cp"></i>Decke ${pctx(I.cap)}</span><span>F&E-Reife ${pctx(I.pT)}</span></div>
    <p class="small" style="margin:8px 0 0">${lim}</p>${ql}
    <details class="pmf-det"><summary class="small">Woraus die Decke besteht</summary><div class="lines">${I.parts.map(([l, x]) => `<div><span>${esc(l)}</span><b>${x > 0 ? '+' : ''}${pt(x)} Pkt.</b></div>`).join('')}<div><span><b>Decke</b> (höchstens 100)</span><b>${pctx(I.cap)}</b></div></div><p class="small fg2" style="margin:6px 0 0">Ziel = kleinerer Wert aus F&E-Reife und Decke × Qualitätsfaktor (${fmt(I.qf * 100, 0)} %). Der PMF zieht jeden Tag ein Stück zum Ziel nach – nach oben wie nach unten.</p></details>
    ${nx ? `<b class="small" style="display:block;margin-top:10px">Nächste PMF-Projekte</b>${nx}` : ''}<div class="vbtns" style="justify-content:flex-start;margin-top:8px">${fundB}${show}</div>`;
}
// Einlage vorbereiten: in den Finanzen-Tab, Betrag vorbelegen (bestätigt wird wie gewohnt über „Einlegen“)
actions.pmffund = el => { const b = document.querySelector('[data-a="vtab"][data-v="team"]'); if (b) b.click(); const i = $('#v-amt'); if (i) { i.value = fmt(Number(el.dataset.v) || 0, 0); i.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' }); i.focus({ preventScroll: true }); } };
actions.pmftree = () => { S.UI.vtF = 'pmf'; if (S.UI.vTab && S.UI.vTab !== 'cockpit') { const b = document.querySelector('[data-a="vtab"][data-v="cockpit"]'); if (b) b.click(); } treeUpdate(S.A.venture); const t = $('#v-tree'); if (t) t.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }); };
// Deep Work: Tagesstand und Einstieg ins Minigame (nur bei Änderung neu zeichnen)
function dwUpdate(v) {
  const box = $('#v-dw'); if (!box) return; const t = E.mgToday(v), k = [t.e, t.we, t.b, t.best, v.focus, E.focusMax(v)].join('|'); if (box.dataset.k === k) return; box.dataset.k = k;
  const M = { digital: 'Serverlast', fintech: 'Transaktions-Last', deeptech: 'Lieferkette', cleantech: 'Netzlast', biotech: 'Studienzentren' }[E.mgModel(v)], full = (v.focus || 0) >= E.focusCap(v);
  box.innerHTML = `<div class="dw"><div class="dw-t"><b>Halte die ${M} im Griff – und erspiel dir Fokus.</b><small>30–75 Sekunden aktives Spiel. Heute ${fmt(t.e / 10, 1)} von 5 Fokus · Woche ${fmt(t.we / 10, 1)} / 25 · Splitter ${fmt(t.b, 1)} / 10${t.best ? ` · Bestwert ${fmt(t.best, 0)}` : ''}</small>
    <span class="meter"><i style="width:${Math.min(100, t.e / 50 * 100).toFixed(0)}%"></i></span>${full ? '<small class="amb">Fokus ist voll – erst etwas einsetzen, sonst verfällt die Ausbeute.</small>' : ''}</div>
    <button class="btn" data-a="mgopen">Schicht starten</button></div>`;
}
function focusPreview(cost) {
  const box = $("#v-focus"), v = S.A && S.A.venture; if (!box || !v) return; const segs = box.querySelectorAll('.segs i'), f = v.focus || 0;
  segs.forEach((el, i) => { el.classList.toggle('pv', cost > 0 && i < f && i >= f - cost); el.classList.toggle('miss', cost > f && i >= f && i < cost); });
}
document.addEventListener('mouseover', ev => { const t = ev.target.closest && ev.target.closest('[data-fc]'); focusPreview(t ? +t.dataset.fc : 0); const c = ev.target.closest && ev.target.closest('[data-cp]'); document.querySelectorAll('.vclk.hov').forEach(x => { if (!c || x.id !== 'clk-' + c.dataset.cp) x.classList.remove('hov'); }); if (c) { const el = document.getElementById('clk-' + c.dataset.cp); if (el) el.classList.add('hov'); } });
/* ---------- Nächster sinnvoller Schritt (verschwindet, sobald man im Flow ist) ---------- */
function nextStep(v) {
  if (S.UI.vNextOff || (v.flow || 0) >= 3) return '';
  const u = E.unit(v), rw = E.runway(v), node = (v.clk || []).some(c => c.k === 'node'), free = E.projRunning(v) < E.projSlots(v), lau = (v.bl || []).some(b => b.ln === 'p'), neg = v.inbox.find(i => i.k === 'vc' || i.k === 'deal');
  let t = '';
  if (v.cash < 0) t = 'Die Kasse ist im Minus: Lege Kapital ein oder nimm eine Finanzierung an (Tab „Team, Cap Table & Finanzen“).';
  else if (neg) t = `Offene Verhandlung: ${neg.title} – im Tab „Team, Cap Table & Finanzen“ in drei Runden verhandeln.`;
  else if ((v.debt || 0) > 0.5) t = `Technische Schuld bei ${pctx(v.debt)}: Ein Refactoring (1 Fokus) senkt Ausfälle und Fixkosten.`;
  else if (lau && v.ship === 'hold' && v.pmf < E.pmfCap(v) + 0.01) t = `PMF stößt an die Decke von ${pctx(E.pmfCap(v))}, und ein fertiges Produkt-Feature liegt im Launch-Backlog: Erst der Launch hebt die Decke.`;
  else if (free && E.treeFx(v).core < 3 && v.pmf < E.pmfCap(v) + 0.01) t = `PMF liegt bei ${pctx(v.pmf)} und stößt an die Decke von ${pctx(E.pmfCap(v))}: Starte im Fokusbaum ein Projekt im Bereich „${E.laneList(v)[0].name}“, bevor du Marketing erhöhst.`;
  else if (free && (v.focus || 0) >= 3) t = `${E.projSlots(v) - E.projRunning(v)} von ${E.projSlots(v)} Projekt-Slots sind frei: Starte im Fokusbaum weitere Projekte – parallel geht es deutlich schneller.`;
  else if (rw < 6) t = 'Runway unter 6 Monaten: Senke im War Room Vertrieb oder Effizienz-Kosten oder plane eine Finanzierung.';
  else if (node && (v.focus || 0) >= 4) t = 'Fokus angespart: Beschleunige die laufende Entwicklung mit „+1 Schritt“.';
  return t ? `<div class="vnext" role="note"><span><b>Nächster Schritt:</b> ${esc(t)}</span><button data-a="vnextx" aria-label="Hinweis ausblenden">×</button></div>` : '';
}
actions.vnextx = () => { S.UI.vNextOff = 1; update(); };

// Kompakte Kennzahl mit Balken und Veränderung seit dem letzten Board-Meeting
const pmfLine = v => { const w = E.pmfWhy(v); if (!w) return ''; const a = w.dir === 'up' ? '↗' : w.dir === 'dn' ? '↘' : '→';
  return `<small class="${w.dir === 'dn' ? 'dn' : 'fg2'}" style="display:block">${a} Ziel ${pctx(w.target)} · ${esc(w.why)} ${tip('Warum ändert sich PMF?', w.tip, 'Einmalige Abzüge (Leak, Klon, Kopie, gescheiterte Keynote) stehen im Firmen-Ticker.')}</small>`; };
// Fortschritt zur nächsten Phase: ARR-Schwelle (und bei der Börsenreife die Quartale), geprüft beim Board-Meeting
const stageLine = v => { const n = E.stageNext(v); if (!n) return '';
  return `<div class="vstg"><small>${esc(n.name.split(' ')[0])}: <b class="num">${big(n.have)}</b> / ${big(n.need)} ARR${n.q ? ` · ${Math.min(n.q.have, n.q.need)} / ${n.q.need} Quartale` : ''} ${tip('Nächste Phase', `Die Phase wechselt beim Board-Meeting: ab ${big(n.need)} ARR${n.q ? ` und ${n.q.need} abgeschlossenen Quartalen` : ''} erreichst du „${n.name}“${n.alt ? ` (${n.alt})` : ''}.`, 'Fällt der ARR bei einem Board-Meeting unter die Schwelle der aktuellen Phase, rutscht das Startup zurück. Neue Phasen schalten Projekte im Fokusbaum frei.')}</small>
    <span class="meter"><i class="${n.p >= 1 ? 'ok' : ''}" style="width:${(n.p * 100).toFixed(0)}%"></i></span>${n.drop ? `<small class="amb">ARR unter der Schwelle – Rückfall auf „${esc(n.drop)}“ beim nächsten Board möglich</small>` : ''}</div>`; };
function kpi(name, term, val, prev, tone, extra = '') {
  const d = prev === null || prev === undefined ? null : val - prev;
  return `<div><span>${name} ${term ? info(term) : ''}</span><b class="num">${pctx(val)}</b><span class="meter" style="display:block;margin:4px 0 2px"><i class="${tone}" style="width:${(Math.max(0, Math.min(1, val)) * 100).toFixed(0)}%"></i></span><small class="${d === null || Math.abs(d) < 0.005 ? '' : d > 0 ? 'up' : 'dn'}">${d === null ? '&nbsp;' : Math.abs(d) < 0.005 ? '± 0 Pkt. seit Board' : `${d > 0 ? '▲' : '▼'} ${fmt(Math.abs(d) * 100, 0)} Pkt. seit Board`}</small>${extra}</div>`;
}
/* ---------- Trend-Badges: Veränderung seit dem letzten Board-Meeting mit Haupttreiber ---------- */
function trend(now, prev, driver) {
  if (!(prev > 0) || !isFinite(now)) return '';
  const d = now / prev - 1; if (Math.abs(d) < 0.005) return `<span class="trend">± 0 % · ${esc(driver)}</span>`;
  return `<span class="trend ${d > 0 ? 'up' : 'dn'}">${d > 0 ? '▲' : '▼'} ${fmt(Math.abs(d) * 100, Math.abs(d) < 0.1 ? 1 : 0)} % · ${esc(driver)}</span>`;
}

export function update() {
  const v = S.A.venture;
  if (modeOf(v) !== S.vMode) { S.rebuild(); return; } // Gründung, Börsengang, Exit oder Insolvenz: andere Ansicht
  vxUpdate();
  if (!v || v.status !== 'private_startup') { if (v && v.status === 'public_listed') ceoUpdate(v); else foundUpdate(); return; }
  const m = E.vm(v), u = E.unit(v), st = E.vstage(v), V = E.valuation(v), rw = E.runway(v), mine = E.founderPct(v) * V;
  const left = Math.max(0, E.qDays(v) - v.day), last = v.q[v.q.length - 1], c = v.cur;
  const arrDrv = c.newC > c.churnC * 1.4 ? 'Neukunden' : c.churnC > c.newC ? 'Abwanderung' : 'Bestand';
  const cashDrv = last && v.cash > last.cash ? (v.rounds.length && last.cash < v.cash * 0.5 ? 'Finanzierung' : 'Überschuss') : 'Burn';
  $('#v-head').innerHTML = `<div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;align-items:flex-end;margin-bottom:14px"><div><span class="label">${esc(m.name)} · ${esc(SECTORS[m.sector])}</span><h1 class="h1" style="margin:2px 0 0">${esc(v.name)}</h1>${vchips(v)}${E.ownerHold(S.A, 'v') ? `<div class="small fg2" style="margin-top:4px">gehört ${esc(E.ownerHold(S.A, 'v').name)} – Gehalt, Einlagen und Erlöse laufen über die Holding</div>` : ''}</div>
      <div style="text-align:right"><span class="pill ${v.stage >= 3 ? 'ok' : 'n'}">${esc(st.name)}</span><div class="small fg2" style="margin-top:4px">Board-Meeting in ${left} Tag${left === 1 ? '' : 'en'} · ${m.hyper ? 'hyperscale-fähig' : 'wächst über CapEx'}</div>${stageLine(v)}</div></div>
    <div class="figs"><div><span class="label">ARR ${info('arr')}</span><b class="num">${big(v.arr)}</b>${trend(v.arr, last && last.arr, arrDrv) || `<span class="small fg2">MRR ${big(v.arr / 12)}</span>`}</div>
      <div><span class="label">Firmenkasse ${info('runway')}</span><b class="num ${v.cash < 0 ? 'dn' : ''}">${big(v.cash)}</b><span class="small ${rw < 6 ? 'dn' : 'fg2'}">${isFinite(rw) ? `Runway ${fmt(rw, 0)} Monate` : 'profitabel'}</span>${trend(v.cash, last && last.cash, cashDrv)}</div>
      <div><span class="label">Bewertung</span><b class="num">${big(V)}</b>${trend(V, last && last.val, v.pmf > (last ? last.pmf : 0) ? 'PMF & Wachstum' : 'Multiple')}<span class="small fg2">dein Anteil ${pctx(E.founderPct(v), 1)}</span></div>
      <div><span class="label">Im Nettovermögen ${info('liqdisc')}</span><b class="num">${big(mine * st.liq)}</b><span class="small fg2">${pctx(st.liq)} angerechnet</span></div></div>
    <div class="vkpi">${kpi('Product-Market Fit', 'pmf', v.pmf, last && last.pmf, v.pmf >= 0.8 ? 'ok' : v.pmf >= 0.5 ? 'warn' : 'crit', pmfLine(v))}${kpi('Produktqualität', '', Math.min(1, v.quality), null, v.quality >= 0.9 ? 'ok' : v.quality >= 0.75 ? 'warn' : 'crit')}
      <div><span>LTV / CAC ${info('ltvcac')}</span><b class="num ${u.ratio >= 3 ? 'up' : u.ratio >= 1 ? 'amb' : 'dn'}">${fmt(u.ratio, 1)}</b><small>${u.ratio >= 3 ? 'gesund' : u.ratio >= 1 ? 'knapp' : 'verbrennt Geld'}</small></div>
      <div><span>Abwanderung ${info('churn')}</span><b class="num ${u.churn > 0.12 ? 'dn' : ''}">${pctx(u.churn, 1)}</b><small>pro Quartal</small></div></div>
    <div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;align-items:center;margin-top:12px">${focusBar(v)}${ambient(v)}</div>${benchLine(v)}${nextStep(v)}
    ${v.cash < 0 ? `<div class="alert" style="margin-top:14px"><div class="t"><b>Die Kasse ist leer</b>Lege Kapital ein, nimm eine Finanzierung an oder senke im War Room die Ausgaben – nach drei Quartalen im Minus ist ${esc(v.name)} insolvent.</div></div>` : rw < 6 ? `<div class="alert amb" style="margin-top:14px"><div class="t"><b>Runway unter 6 Monaten</b>Plane die nächste Finanzierung oder senke im War Room das Tempo.</div></div>` : ''}`;
  pulseUpdate(v); warUpdate(v); tacticsUpdate(v); duelUpdate(v, u); clocksUpdate(v); cycUpdate(v, u); treeUpdate(v); pmfUpdate(v); relUpdate(v); todoUpdate(v); dwUpdate(v); pmfUpdate(v); okrUpdate(v); opsUpdate(v); expUpdate(v); catUpdate(v); leakUpdate(v); stakeUpdate(v); officeUpdate(v);
  const ltvTone = u.ratio >= 3 ? 'up' : u.ratio >= 1 ? 'amb' : 'dn';
  $('#v-unit').innerHTML = `<div><span>Kunden</span><b class="num">${fmt(v.customers, v.customers < 100 ? 1 : 0)}</b></div>
    <div><span>Kundenakquisekosten (CAC) ${info('cac')}</span><b class="num">${fmtE(u.cac, 0)}</b></div>
    <div><span>Kundenwert (LTV) ${info('ltv')}</span><b class="num">${fmtE(u.ltv, 0)}</b></div>
    <div><span>Bruttomarge ${info('margcost')}</span><b class="num">${pctx(u.gm)}</b></div>
    <div><span>Burn Rate ${info('burn')}</span><b class="num">${E.burnM(v) > 0 ? fmtE(E.burnM(v), 0) + ' / Monat' : 'kein Burn'}</b></div>
    ${v.trial ? `<div><span>Studie</span><b>${v.trial.phase >= 4 ? 'zugelassen' : `${esc(E.TRIAL[v.trial.phase].name)} · ${pctx(Math.min(1, v.trial.prog))}`}</b></div>` : ''}
    ${v.cap ? `<div><span>Kapazität (Stufe ${v.cap.level}) ${info('capex')}</span><b class="num">${fmt(v.customers, 0)} / ${fmt(E.capacity(v), 0)}${v.cap.building ? ' · Ausbau läuft' : ''}</b></div>` : ''}`;
  // Board-Berichte mit Prognose-Korridor
  const q = v.q.slice(-8);
  drawBars($('#v-bars'), q.map((r, i) => ({ label: r.q.replace(' J', '/'), a: r.plan ? r.plan[1] / 1e3 : i ? q[i - 1].arr / 1e3 : r.arr / 1e3, b: r.arr / 1e3, good: r.plan ? r.arr >= r.plan[0] : !i || r.arr >= q[i - 1].arr })), { fmt: x => x >= 1000 ? fmt(x / 1000, 1) + 'M' : fmt(x, 0) + 'k' });
  // Plan vs. Ist: im Korridor = im Plan (neutral), nur außerhalb rot bzw. grün; Wachstum gegenüber dem Vorquartal daneben
  const prevOf = i => { const j = v.q.length - q.length + i - 1; return j >= 0 ? v.q[j].arr : null; };
  $('#v-q').innerHTML = q.length ? `<table><thead><tr><th>Quartal</th><th>Plan (Korridor)</th><th>Ist ARR</th><th>Wachstum</th><th>Abw.</th><th class="hide-m">Begründung</th><th class="hide-m">EBIT</th></tr></thead><tbody>${q.map((r, i) => { const d = r.plan && r.plan[1] > 0 ? r.arr / r.plan[1] - 1 : null, out = r.plan ? (r.arr < r.plan[0] ? -1 : r.arr > r.plan[2] ? 1 : 0) : 0, p = prevOf(i), g = p > 0 ? r.arr / p - 1 : null;
    return `<tr><td>${esc(r.q)}</td><td>${r.plan ? `${kE(r.plan[0])} – ${kE(r.plan[2])}` : '–'}</td><td>${kE(r.arr)}</td><td class="${g === null ? '' : sc(g)}">${g === null ? '–' : sgn(g)}</td><td class="${out ? sc(out) : ''}">${d === null ? '–' : sgn(d)}${out ? ' ·' : ''}</td><td class="hide-m small">${d === null ? '' : out ? esc(r.why || '') : 'im Plan'}</td><td class="hide-m ${sc(r.ebit)}">${kE(r.ebit)}</td></tr>`; }).reverse().join('')}</tbody></table><p class="small fg2" style="margin:6px 0 0">Balken: hell = Basisplan, dunkel = Ist. Innerhalb des Korridors gilt der Plan als erfüllt, „·“ = außerhalb. Der Plan ist eine Prognose ohne Spielwirkung – Board-Stimmung, Autorität und Mandat hängen am echten Wachstum.</p>` : '<p class="note">Das erste Board-Meeting kommt nach dem ersten Quartal.</p>';
  inboxUpdate(v); tickUpdate(v); fundUpdate(v); loanUpdate(v); capUpdate(v); execUpdate(v); ipoUpdate(v);
}

/* ---------- Firmen-Puls: laufendes Quartal gegen den Prognose-Korridor ---------- */
function pulseUpdate(v) {
  const qd = E.qDays(v), c = v.cur, P = v.plan, prog = Math.min(1, v.day / qd);
  let band = '';
  if (P && P.hi > P.lo) {
    const lo = Math.min(P.lo, v.arr) * 0.97, hi = Math.max(P.hi, v.arr) * 1.03, x = a => ((a - lo) / (hi - lo) * 100).toFixed(1) + '%';
    const tone = v.arr > P.hi ? 'up' : v.arr < P.lo * (0.6 + 0.4 * prog) ? 'dn' : '';
    band = `<div class="vband" title="Prognose-Korridor bis zum Board-Meeting"><div class="rail"></div><div class="cor" style="left:${x(P.lo)};width:calc(${x(P.hi)} - ${x(P.lo)})"></div><div class="base" style="left:${x(P.base)}"></div><div class="now ${tone}" style="left:${x(v.arr)}"></div></div>
      <div class="small fg2" style="display:flex;justify-content:space-between;font-variant-numeric:tabular-nums"><span>Plan ${kE(P.lo)} – ${kE(P.hi)} (Basis ${kE(P.base)})</span><span>jetzt ${kE(v.arr)}</span></div>`;
  }
  $('#v-pulse').innerHTML = `<div class="vlive"><span class="dot on"></span>Quartal läuft · Tag ${Math.min(v.day, qd)} von ${qd} · Zahlen laufen stündlich, Projekte und Fokus zur Eröffnung</div>
    <div class="vprog" role="progressbar" aria-valuemin="0" aria-valuemax="${qd}" aria-valuenow="${v.day}"><i style="width:${(prog * 100).toFixed(0)}%"></i></div>
    <div class="vmini"><div><span>Neukunden</span><b>+${fmt(c.newC, c.newC < 100 ? 1 : 0)}</b></div><div><span>Abgewandert</span><b>−${fmt(c.churnC, c.churnC < 100 ? 1 : 0)}</b></div><div><span>Umsatz</span><b>${kE(c.rev)}</b></div><div><span>Ausgaben</span><b>${kE(c.opex + c.mkt + c.rd + c.capex)}</b></div></div>${band}`;
}
function tickUpdate(v) {
  const L = Array.isArray(v.log) ? v.log : [];
  $('#v-tick').innerHTML = L.length ? L.map(e => `<li class="${esc(e.k)}"><span>Tag ${e.d}</span><b>${esc(e.m)}</b></li>`).join('') : '<li><span></span><b class="fg2">Noch keine Ereignisse – der erste Handelstag kommt zur Börseneröffnung.</b></li>';
}

/* ---------- Strategy War Room: Entwurf lokal, Prognose-Bandbreiten sofort, „Kurs setzen“ = eine Aktion ---------- */
const PRESETS = {
  freemium: { name: 'Freemium-Wachstum', sR: 0.30, rR: 0.12, eff: 0.35, pl: 0.85, why: 'Viel Vertrieb, günstige Preise, großzügiges Team: maximale Reichweite, dafür hoher Burn.' },
  enterprise: { name: 'Enterprise-Fokus', sR: 0.22, rR: 0.14, eff: 0.5, pl: 1.2, why: 'Weniger, dafür zahlungskräftige Kunden mit höheren Preisen. Braucht guten Product-Market Fit.' },
  margin: { name: 'Margen-Optimierung', sR: 0.08, rR: 0.07, eff: 0.85, pl: 1.1, why: 'Kosten runter, Preise leicht rauf: längere Runway, langsameres Wachstum.' }
};
const draft0 = v => { const r = E.ratesOf(v); return { sR: r.s, rR: r.r, eff: v.eff ?? 0.5, pl: E.plOf(v), salary: v.salary || 0, hyper: !!(v.hyper && v.hyper.on), capex: false }; };
const draftOf = v => S.UI.vd || draft0(v);
const changed = (v, d) => { const o = draft0(v); return Object.keys(o).some(k => typeof o[k] === 'number' ? Math.abs(o[k] - d[k]) > 1e-6 : o[k] !== d[k]); };
const SL = [
  ['sR', 'Vertrieb', 0, 0.5, 0.01, x => pctx(x) + ' / Q', 'Anteil der Firmenkasse, der je Quartal in Marketing und Vertrieb fließt. Bringt Neukunden – über 25 % der Kasse (Vertrieb + F&E) werden Ausgaben fest verplant.', 'Mehr Neukunden und schnelleres ARR-Wachstum, aber höherer Burn.'],
  ['rR', 'F&E', 0, 0.5, 0.01, x => pctx(x) + ' / Q', 'Anteil der Firmenkasse für Produktentwicklung (bei Biotech: Studien). Steigert Product-Market Fit und Qualität.', 'PMF und Qualität steigen – das senkt die Kundenkosten und die Abwanderung, wirkt aber mit Verzögerung.'],
  ['eff', 'Effizienz', 0, 1, 0.05, x => pctx(x), 'Wie schlank die Organisation geführt wird.', 'Hohe Effizienz senkt die Fixkosten bis −15 %, kostet aber Vertriebskraft und langsam Produktqualität.'],
  ['pl', 'Preisniveau', 0.8, 1.3, 0.01, x => pctx(x), '100 % = Marktpreis.', 'Höherer Preis: mehr Umsatz je Kunde, weniger Abschlüsse, etwas mehr Kündigungen.'],
];
function warUpdate(v) {
  const box = $('#v-war'); if (!box) return;
  const busy = box.contains(document.activeElement) && document.activeElement.tagName === 'INPUT';
  if (!busy) box.innerHTML = warHTML(v);
  fcUpdate(v);
}
function warHTML(v) {
  const d = draftOf(v), m = E.vm(v), smax = E.SAL_MAX[Math.min(v.stage, 3)];
  return `<div class="vpills">${Object.entries(PRESETS).map(([k, p]) => `<button type="button" data-a="vpre" data-v="${k}" title="${esc(p.why)}">${esc(p.name)}</button>`).join('')}</div>
    ${SL.map(([k, n, lo, hi, step, f, d1, fx]) => `<label class="vsl"><span>${n} ${tip(n, d1, fx)}</span><input type="range" id="vw-${k}" min="${lo}" max="${hi}" step="${step}" value="${d[k]}" aria-label="${n}"><b id="vw-${k}-v">${f(d[k])}</b></label>`).join('')}
    <label class="vsl"><span>Gründergehalt ${tip('Gründergehalt', `Dein Gehalt je Quartal aus der Firmenkasse aufs Verrechnungskonto. Maximal ${fmtE(smax, 0)} in dieser Phase – mehr akzeptieren die Investoren nicht.`, 'Mehr Geld für dich, kürzere Runway für die Firma.')}</span><input type="range" id="vw-salary" min="0" max="${smax}" step="${Math.max(50, Math.round(smax / 40))}" value="${Math.min(d.salary, smax)}" aria-label="Gründergehalt"><b id="vw-salary-v">${fmtE(Math.min(d.salary, smax), 0)}</b></label>
    ${m.hyper ? `<div class="vtog"><span><b>Hyperscaling</b> ${info('hyper')}<small>${E.hyperReady(v) ? 'Voraussetzungen erfüllt (PMF ≥ 80 %, LTV/CAC ≥ 3)' : `Noch nicht bereit: PMF ${pctx(v.pmf)} · LTV/CAC ${fmt(E.unit(v).ratio, 1)} – Gefahr von Premature Scaling`}</small></span><button type="button" class="toggle ${d.hyper ? 'on' : ''}" data-a="vwhyper" aria-pressed="${d.hyper}" aria-label="Hyperscaling"></button></div>` : ''}
    ${v.cap ? `<div class="vtog"><span><b>Kapazität ausbauen</b> ${info('capex')}<small>${v.cap.building ? `Ausbau läuft (${v.cap.qLeft} Quartal${v.cap.qLeft > 1 ? 'e' : ''})` : `${fmtE(E.capCost(v), 0)} einmalig, danach ${fmtE(E.capCost(v) * 0.05, 0)} laufende Kosten je Quartal · Auslastung ${pctx(Math.min(1, v.customers / E.capacity(v)))}`}</small></span><button type="button" class="toggle ${d.capex ? 'on' : ''}" data-a="vwcap" aria-pressed="${d.capex}" aria-label="Kapazität ausbauen" ${v.cap.building ? 'disabled' : ''}></button></div>${lotsHTML(v, d.capex)}` : ''}
    <div class="vfc" id="v-fc"></div>
    <div class="vbtns"><button type="button" class="btn sm ghost" data-a="vwreset" id="vw-reset">Zurücksetzen</button><button type="button" class="btn sm" data-a="vwset" id="vw-set">Kurs setzen</button></div>`;
}
// Runway-Uhr: Monate bis die Kasse leer ist (Mitte des Prognose-Korridors), Bogen bis 24 Monate. Läuft beim Ziehen der Regler mit.
function rwClock(qLo, qHi) {
  const inf = !isFinite(qLo), lo = qLo * 3, hi = isFinite(qHi) ? qHi * 3 : lo, mo = inf ? 99 : (lo + hi) / 2, f = Math.min(1, mo / 24);
  const tone = mo < 3 ? 'dn' : mo < 6 ? 'warn' : 'sys-ven', txt = inf ? '∞' : mo >= 36 ? '36+' : fmt(mo, mo < 10 ? 1 : 0);
  const msg = inf ? 'Profitabel: Die Kasse wächst, keine Runde nötig.' : mo < 3 ? '<b class="dn">Kritisch.</b> Ohne Finanzierung oder Kostenbremse ist die Kasse bald leer.' : mo < 6 ? '<b class="amb">Knapp.</b> Jetzt eine Finanzierungsrunde vorbereiten, Verhandlungen brauchen Zeit.' : `Etwa ${fmt(lo, 0)} – ${isFinite(hi) ? fmt(hi, 0) : '∞'} Monate Luft. Genug Zeit für die nächsten Board-Perioden.`;
  return `<div class="rwc"><svg viewBox="0 0 120 120" role="img" aria-label="Runway etwa ${txt} Monate"><circle cx="60" cy="60" r="48" fill="none" stroke="var(--bg2)" stroke-width="11"/><circle cx="60" cy="60" r="48" fill="none" stroke="var(--${tone})" stroke-width="11" stroke-linecap="round" transform="rotate(-90 60 60)" pathLength="100" stroke-dasharray="100" style="stroke-dashoffset:${(100 * (1 - f)).toFixed(1)}"/><text x="60" y="60" text-anchor="middle" class="rwn">${txt}</text><text x="60" y="78" text-anchor="middle" class="rwl">Monate Runway</text></svg><p class="small" style="margin:0">${msg}</p></div>`;
}
function fcUpdate(v) {
  const box = $('#v-fc'); if (!box) return;
  const d = draftOf(v), f = E.forecast(v, d), b = f.band, isNew = changed(v, d);
  const g = f.g === null ? null : f.g, rqLo = f.burnHi > 0 ? Math.max(0, f.cash) / (f.burnHi * 3) : Infinity, rqHi = f.burnLo > 0 ? Math.max(0, f.cash) / (f.burnLo * 3) : Infinity;
  const rq = x => isFinite(x) ? fmt(x, x < 10 ? 1 : 0) : '∞', warn = [];
  if (f.prem) warn.push(`Premature Scaling ${info('premature')}: Kunden springen schnell wieder ab, die Runway schmilzt.`);
  if (f.quality < -0.02) warn.push('Die Produktqualität sinkt – Abwanderung steigt mit Verzögerung.');
  if (rqLo < 2) warn.push('Runway unter 2 Quartalen – Finanzierung oder Kostenbremse einplanen.');
  if (d.capex && v.cash < E.capCost(v)) warn.push(`Für den Ausbau fehlen ${fmtE(E.capCost(v) - v.cash, 0)} in der Firmenkasse.`);
  box.innerHTML = `<div class="head"><span>Prognose bis zum Board-Meeting (${f.days} Tag${f.days === 1 ? '' : 'e'})${isNew ? ' · Entwurf' : ''}</span><span class="pill ${b > 0.22 ? 'warn' : b > 0.13 ? 'n' : 'ok'}">Genauigkeit ${E.confLabel(b)} ±${fmt(b * 100, 0)} %</span></div>
    ${rwClock(rqLo, rqHi)}
    <div class="lines">
      <div><span>ARR-Wachstum</span><b>${g === null ? `${kE(f.lo)} – ${kE(f.hi)} ARR` : `${sgn(f.gLo)} bis ${sgn(f.gHi)} <span class="fg2" style="font-weight:400">(Basis ${sgn(g)})</span>`}</b></div>
      <div><span>Burn Rate ${info('burn')}</span><b>${f.burn > 0 ? `~${kE(f.burnLo)} – ${kE(f.burnHi)} / Monat` : 'kein Burn'}</b></div>
      <div><span>Cash Runway</span><b class="${rqLo < 2 ? 'dn' : ''}">${isFinite(rqLo) ? `~${rq(rqLo)} – ${rq(rqHi)} Quartale` : 'profitabel'}</b></div>
      <div><span>Product-Market Fit</span><b class="${sc(f.pmf)}">${pp(f.pmf)}</b></div>
      <div><span>Produktqualität</span><b class="${sc(f.quality)}">${pp(f.quality)}</b></div>
      <div><span>Marktanteil</span><b class="${sc(f.share)}">${pp(f.share)}</b></div>
    </div>${warn.map(w => `<p class="warn" style="margin:8px 0 0">${w}</p>`).join('')}`;
  const set = $('#vw-set'), rs = $('#vw-reset'); if (set) set.disabled = !isNew; if (rs) rs.disabled = !isNew;
}
function warInput(k, el) {
  const v = S.A.venture; if (!v) return; const d = S.UI.vd = Object.assign({}, draftOf(v), { [k]: +el.value });
  const L = SL.find(x => x[0] === k), lab = $(`#vw-${k}-v`); if (lab) lab.textContent = L ? L[5](d[k]) : fmtE(d[k], 0);
  fcUpdate(v); // nur lokal – kein Request beim Schieben
}
for (const k of ['sR', 'rR', 'eff', 'pl', 'salary']) inputs['vw-' + k] = el => warInput(k, el);
actions.vpre = el => { const v = S.A.venture, p = PRESETS[el.dataset.v]; S.UI.vd = Object.assign({}, draftOf(v), { sR: p.sR, rR: p.rR, eff: p.eff, pl: p.pl }); $('#v-war').innerHTML = warHTML(v); fcUpdate(v); };
actions.vwhyper = () => { const v = S.A.venture, d = draftOf(v); S.UI.vd = Object.assign({}, d, { hyper: !d.hyper }); $('#v-war').innerHTML = warHTML(v); fcUpdate(v); };
actions.vwcap = () => { const v = S.A.venture, d = draftOf(v); S.UI.vd = Object.assign({}, d, { capex: !d.capex }); $('#v-war').innerHTML = warHTML(v); fcUpdate(v); };
actions.vwreset = () => { S.UI.vd = null; const v = S.A.venture; $('#v-war').innerHTML = warHTML(v); fcUpdate(v); };
actions.vwset = async el => {
  const v = S.A.venture, d = draftOf(v); el.disabled = true;
  const go = async () => { const r = await act({ type: 'vslider', sR: d.sR, rR: d.rR, eff: d.eff, pl: d.pl, salary: d.salary, hyper: d.hyper, capex: d.capex }, true); if (r.ok) { S.UI.vd = null; S.toast('Kurs gesetzt – neuer Prognose-Korridor bis zum Board-Meeting.', 'up'); } else S.toast(r.error || 'Das hat nicht geklappt.', 'dn'); const w = $('#v-war'); if (w) { w.innerHTML = warHTML(S.A.venture); fcUpdate(S.A.venture); } return r; };
  if (d.hyper && !(v.hyper && v.hyper.on) && !E.hyperReady(v)) { openReview({ title: 'Hyperscaling trotzdem zünden?', lines: [['PMF', pctx(v.pmf)], ['LTV / CAC', fmt(E.unit(v).ratio, 1)]], warn: 'Die Voraussetzungen (PMF ≥ 80 %, LTV/CAC ≥ 3) sind nicht erfüllt. Das ist Premature Scaling: Die gewonnenen Kunden springen schnell wieder ab, die Kasse leert sich.', confirm: 'Trotzdem Kurs setzen', run: go }); el.disabled = false; return; }
  await go();
};

/* ---------- Gründer vs. Markt (passiver Index) und Compliance ---------- */
function benchLine(v) {
  const b = E.benchmark(v.bm), nw = E.totals(S.A).total, c = E.complianceLabel(v.cpl || 0);
  return `<div class="vamb" style="margin-top:8px">${b ? `<span>Gründer vs. Markt ${info('bench')}: <b class="${nw >= b ? 'up' : 'dn'}">${big(nw)}</b> statt <b>${big(b)}</b> im Index (${nw / b >= 10 ? `×${fmt(nw / b, 0)}` : sgn(nw / b - 1)})</span>` : '<span></span>'}<span>Compliance ${info('compliance')}: <span class="pill ${c[1]}">${c[0]}</span>${S.A.halt > E.M.t ? ' · <b class="dn">Handelsstopp</b>' : ''}</span></div>`;
}
/* ---------- Release-Fenster und Launch-Day-Ticker ---------- */
function relUpdate(v) {
  const box = $('#v-rel'); if (!box) return; const R = v.rel || { n: 0, next: 8 }, it = v.inbox.find(i => i.k === 'release'), ag = v.age || 0;
  if (it) { const left = Math.max(0, E.RELEASE.window - (ag - it.data.d0)), x = E.I(it.data.r);
    box.innerHTML = `<div class="vclk"><div class="t"><b style="font-weight:600">${esc(it.title)}</b><small>Standard-Launch in ${left} Tag${left === 1 ? '' : 'en'}</small></div><div class="bar"><i class="warn" style="width:${((E.RELEASE.window - left) / E.RELEASE.window * 100).toFixed(0)}%"></i></div>
      <span class="fx">${(it.data.feat || []).length ? `Mit ${it.data.feat.map(f => { const N = E.nodeDef(v, f.ln || 'p', f.k); return esc(N ? N.name : f.k); }).join(', ')} – Wirkung ×${fmt(E.shipQuote(v, (v.bl || []).filter(b => it.data.feat.some(f => f.ln === b.ln && f.k === b.k))).w, 2)} plus Hype. ` : ''}${it.data.major ? 'Major-Launch: Wirkung ×1,5. ' : ''}Ziel: ${x ? esc(x.name) : 'der Markt'} – ein guter Launch kostet den Rivalen Marktanteile und Kurs. Wer vorher auf fallende Kurse setzt, riskiert Insider-Verdacht.</span>
      ${tipFounder(it, x)}<div class="vbtns" style="justify-content:flex-start"><button class="btn sm" data-a="vrelopen" data-id="${it.id}">Launch planen</button>${x && !it.data.tip ? '<button class="btn sm ghost" data-a="vtipshare">Launch-Tipp teilen</button>' : ''}</div></div>${tipsHTML()}`; return; }
  const d = Math.max(0, R.next - ag), span = 17;
  box.innerHTML = `<div class="vclk"><div class="t"><b style="font-weight:500">Release ${R.n + 1}${R.major ? ' · Major-Launch' : ''}</b><small>Fenster öffnet in ${d} Tag${d === 1 ? '' : 'en'} · bisher ${R.n} Launch${R.n === 1 ? '' : 'es'}</small></div><div class="bar"><i style="width:${(Math.max(0, 1 - d / span) * 100).toFixed(0)}%"></i></div>
    <span class="fx">Alle 2–3 Wochen ein Release. Fertige Features aus dem Launch-Backlog machen es zum Major-Launch${v.ship === 'hold' ? ' – du sammelst gerade und launchst selbst' : ' und holen es vor'}.</span></div>${tipsHTML()}`;
}
/* ---------- Launch-Tipps: eigene Ankündigung (Gründer) und Tipps anderer Gründer (Short auf deren Ziel-Rivalen) ---------- */
function tipFounder(it, x) {
  const T = it.data.tip; if (!T) return '';
  return `<p class="small" style="margin:6px 0 0"><span class="pill n">Launch-Tipp</span> an ${T.to} Startup-Spieler · <b>${T.j}</b> gehen mit${T.sum ? ` (${kE(T.sum)} Short auf ${x ? esc(x.name) : 'den Rivalen'})` : ''} · deine Beteiligung ${pctx(T.sh)} am Gewinn</p>`;
}
const TIPST = { open: ['offen', 'n'], in: ['Short läuft', 'warn'], done: ['abgerechnet', ''], gone: ['verpasst', 'n'] };
function tipsHTML() {
  const L = S.A.tips || []; if (!L.length) return '';
  return `<div class="vtips"><p class="small fg2" style="margin:10px 0 4px">Launch-Tipps anderer Gründer ${info('ltip')}</p>${L.map(t => { const x = E.I(t.r), st = TIPST[t.st] || TIPST.done, pnl = E.tipPnl(t), left = Math.max(0, E.TIP.max - Math.floor((E.M.t - t.t) / 864e5));
    return `<div class="vtip"><div class="t"><b>${esc(t.vn)}</b> <small class="fg2">von ${esc(t.fn)}</small> <span class="pill ${st[1]}">${st[0]}</span></div>
      <span class="fx">Launch gegen <b>${x ? esc(x.name) : esc(t.r)}</b>${x ? ` · Kurs ${fmtE(x.price)}` : ''} · ${pctx(t.sh)} vom Gewinn an ${esc(t.fn)}${t.st === 'open' ? ` · verfällt in ${left} Tag${left === 1 ? '' : 'en'}` : ''}</span>
      ${t.st === 'in' || t.st === 'done' ? `<span class="fx">Einsatz ${kE(t.amt)} · Einstieg ${fmtE(t.p0)}${t.st === 'done' ? ` · Ausstieg ${fmtE(t.p1)}` : ''} · ${t.st === 'done' ? 'Ergebnis' : 'aktuell'} <b class="${sc(pnl)}">${signE(pnl)}</b>${t.fee ? ` (davon ${fmtE(t.fee, 0)} an ${esc(t.fn)})` : ''}</span>` : ''}
      ${t.st === 'open' ? `<div class="vbtns" style="justify-content:flex-start"><button class="btn sm" data-a="vtipjoin" data-n="${esc(t.n)}">Short mitgehen</button></div>` : t.st === 'in' ? `<div class="vbtns" style="justify-content:flex-start"><button class="btn sm ghost" data-a="vtipclose" data-n="${esc(t.n)}">Vorzeitig schließen</button></div>` : ''}</div>`; }).join('')}</div>`;
}
actions.vtipshare = () => {
  const v = S.A.venture, it = v && v.inbox.find(i => i.k === 'release'); if (!it) return; const x = E.I(it.data.r), L = { sh: 0.2 };
  const body = () => `<p class="note" style="margin:0 0 8px">Alle anderen Startup-Spieler erfahren, dass ${esc(v.name)} bald gegen <b>${x ? esc(x.name) : 'den Rivalen'}</b> launcht. Wer mitgeht, setzt per Launch-Short auf fallende Kurse – abgerechnet wird direkt nach deinem Launch. Von ihren Gewinnen bekommst du deinen Anteil.</p>
    <div class="mv">${E.TIP.sh.map(s => `<button class="btn sm ${L.sh === s ? '' : 'ghost'}" data-a="vtipsh" data-v="${s}">${pctx(s)} Beteiligung</button>`).join('')}</div>`;
  const redraw = () => { const b = $('#sh-tip'); if (b) b.innerHTML = body(); refreshReview(); };
  actions.vtipsh = e => { L.sh = +e.dataset.v; redraw(); };
  openReview({ title: 'Launch-Tipp teilen', sub: it.title, body: `<div class="vneg" id="sh-tip">${body()}</div>`, lines: () => [['Ziel-Rivale', x ? esc(x.name) : '–'], ['Deine Gewinnbeteiligung', pctx(L.sh)], ['Compliance', `+${E.TIP.cpl} Punkte Insider-Verdacht`]], totalLast: false,
    warn: 'Insider-Tipps fallen der Finanzaufsicht auf: Dein Compliance-Wert steigt. Ein schwacher Launch bewegt den Kurs kaum – dann verdienen weder deine Mitspieler noch du.', confirm: 'Tipp teilen', run: () => act({ type: 'vtip', sh: L.sh }, true) });
};
actions.vtipjoin = el => {
  const t = (S.A.tips || []).find(z => z.n === el.dataset.n); if (!t) return; const x = E.I(t.r), room = E.tipRoom(S.A), amt = () => Math.min(room, Math.max(0, parseNum(($('#tip-amt') || {}).value) || 0));
  inputs['tip-amt'] = () => refreshReview();
  openReview({ title: 'Launch-Short mitgehen', sub: `${esc(t.vn)} gegen ${x ? esc(x.name) : esc(t.r)}`, body: `<label class="field"><span>Einsatz (höchstens ${fmtE(room, 0)})</span><input class="inp" id="tip-amt" inputmode="decimal" value="${Math.min(room, 10000)}"></label>`,
    lines: () => { const a = amt(); return [['Einstieg', x ? fmtE(x.price) : '–'], ['Fällt der Kurs um 5 %', `${signE(a * 0.05 * (1 - t.sh))} für dich, ${fmtE(a * 0.05 * t.sh, 0)} an ${esc(t.fn)}`], ['Höchster Verlust', fmtE(-a, 0)]]; }, totalLast: false,
    warn: `Abgerechnet wird automatisch direkt nach dem Launch, sonst nach spätestens ${E.TIP.max} Tagen. Steigt der Kurs, trägst du den Verlust allein (bis zur Höhe des Einsatzes).`, confirm: 'Short eröffnen', run: () => act({ type: 'vtipjoin', n: t.n, amt: amt() }, true) });
};
actions.vtipclose = el => { const t = (S.A.tips || []).find(z => z.n === el.dataset.n); if (!t) return; const p = E.tipPnl(t);
  openReview({ title: 'Launch-Short schließen', lines: [['Aktuelles Ergebnis', signE(p)], [`Anteil an ${esc(t.fn)}`, fmtE(p > 0 ? p * t.sh : 0, 0)]], warn: 'Vor dem Launch geschlossen – der Kursrutsch durch den Launch fehlt dann.', confirm: 'Schließen', run: () => act({ type: 'vtipclose', n: t.n }, true) }); };
actions.vrelopen = el => {
  const v = S.A.venture, it = v.inbox.find(i => i.id === +el.dataset.id); if (!it) return;
  const L = { a: { q: 2, s: 2, h: 2 }, r: [], step: 0, shown: 0 }, P = E.RELEASE.points, seed = E.releaseSeed(v, it.id), major = !!it.data.major, x = E.I(it.data.r);
  const sb = E.srvBonus(v), used = () => L.a.q + L.a.s + L.a.h, res = () => E.launchResolve(v.model, L.a, L.r, seed, major, sb);
  const body = () => { if (L.step === 0) return `<p class="note" style="margin:0 0 8px">Engpass in deiner Branche: <b>${esc(E.BOTTLENECK[v.model])}</b>. Noch <b>${P - used()}</b> von ${P} Punkten frei.</p>${E.ALLOC.map(([k, n, d]) => `<div class="nb" style="grid-template-columns:130px 1fr auto"><span>${n} ${tip(n, d, '')}</span><span class="bar"><i style="width:${(L.a[k] / P * 100).toFixed(0)}%;background:var(--fg)"></i></span><span style="display:flex;gap:4px;align-items:center"><button class="btn sm ghost" data-a="lpt" data-k="${k}" data-d="-1" ${L.a[k] ? '' : 'disabled'}>−</button><b style="min-width:16px;text-align:center">${L.a[k]}</b><button class="btn sm ghost" data-a="lpt" data-k="${k}" data-d="1" ${used() < P ? '' : 'disabled'}>+</button></span></div>`).join('')}
      <div class="vbtns"><button class="btn sm" data-a="lgo">Launch-Tag starten</button></div>`;
    const imp = E.launchImpulses(v.model, L.a, seed, major, sb);
    return `<div class="vtick" style="list-style:none">${imp.slice(0, L.shown).map((i, n) => `<div class="vclk"><div class="t"><b style="font-weight:500" class="${i.ok ? 'up' : 'dn'}">${n + 1}. ${esc(i.t)}</b><small>${i.ok ? 'positiv' : 'Problem'}</small></div></div>`).join('')}${L.shown < 3 ? '<p class="note">Signale laufen ein …</p>' : ''}</div>
      ${L.shown >= 1 ? `<p class="small fg2" style="margin:8px 0 4px">Reagiere (höchstens ${E.RELEASE.maxReact}):</p><div class="mv">${Object.entries(E.REACTIONS).map(([k, R]) => `<button class="btn sm ${L.r.includes(k) ? '' : 'ghost'}" data-a="lrx" data-v="${k}" ${!L.r.includes(k) && L.r.length >= E.RELEASE.maxReact ? 'disabled' : ''} title="${esc(R.desc)}">${esc(R.name)} · ${fmt(R.cost * 100, 0)} % Kasse</button>`).join('')}</div>` : ''}`; };
  const lines = () => { if (L.step === 0) return [['Wirkung', major ? 'Major-Launch (×1,5)' : 'Feature-Release'], ['Ziel-Rivale', x ? esc(x.name) : '–']]; const r = res(); return [['Launch-Ergebnis', r.score >= 1 ? 'voller Erfolg' : r.score > 0.2 ? 'gelungen' : r.score > -0.3 ? 'durchwachsen' : 'Fehlstart'], ['Neue Kunden', `+${fmt(r.cust * 100, 1)} % sofort, Abschlüsse ${r.score >= 0 ? '+' : ''}${fmt(25 * Math.max(-0.6, r.score), 0)} % bis zum Board`], ['Kosten der Reaktionen', fmtE(r.cost * Math.max(0, v.cash), 0)], ['Rivale verliert', x && r.hit > 0 ? `${esc(x.name)}: Gewinn −${fmt(r.hit * 100, 1)} %, Kurs ≈ −${fmt(r.hit * 200, 1)} %` : '–']]; };
  const redraw = () => { const b = $('#sh-neg'); if (b) b.innerHTML = body(); refreshReview(); const c = document.querySelector('[data-a="rconfirm"]'); if (c) c.disabled = L.step === 0 || L.shown < 3; };
  actions.lpt = e => { const k = e.dataset.k, d = +e.dataset.d; if (d > 0 && used() >= P) return; L.a[k] = Math.max(0, L.a[k] + d); redraw(); };
  actions.lgo = () => { L.step = 1; L.shown = 0; redraw(); const tick = () => { L.shown++; redraw(); if (L.shown < 3) setTimeout(tick, 1100); }; setTimeout(tick, 700); };
  actions.lrx = e => { const k = e.dataset.v; L.r = L.r.includes(k) ? L.r.filter(z => z !== k) : L.r.concat(k).slice(0, E.RELEASE.maxReact); redraw(); };
  openReview({ title: it.title, sub: 'Pre-Launch-Fokus verteilen, dann live reagieren', body: `<div class="vneg" id="sh-neg">${body()}</div>`, lines, totalLast: false, warn: () => L.step === 0 ? 'Die Verteilung bestimmt, welche Signale am Launch-Tag kommen.' : 'Erst wenn alle drei Signale da sind, kannst du abschließen. Der Server rechnet mit demselben Ablauf.', confirm: 'Launch abschließen', run: () => act({ type: 'vlaunch', id: it.id, a: L.a, r: L.r }, true) });
  redraw();
};
/* ---------- Strategische Beteiligungen über das Depot ---------- */
function stakeUpdate(v) {
  const box = $('#v-stake'); if (!box) return; const sup = E.SUPPLY[v.model] || [], sb = v.sb || { ids: [], calm: [] };
  const held = sb.ids.map(id => { const x = E.I(id); return x ? `<div><span>${esc(x.name)} <small class="fg2">${v.rivals.includes(id) ? '· Rivale' : '· Zulieferer'}</small></span><b class="num">${pctx(S.A.pos[id] ? S.A.pos[id].qty / x.shares : 0, 1)}</b></div>` : ''; }).join('');
  box.innerHTML = `<p class="note" style="margin:0 0 8px">Ab ${fmt(E.STAKE_MIN * 100, 0)} % an einem Unternehmen aus ${sup.map(k => esc(E.SECTORS[k])).join(' oder ')}: Kapazitätsausbau 15 % günstiger, Entwicklung 20 % schneller. Ab 5 % an einem Rivalen greift er dich seltener an.</p>
    ${held ? `<div class="lines">${held}</div>` : '<p class="small fg2" style="margin:0">Noch keine qualifizierende Beteiligung im Depot.</p>'}
    <div class="vbtns" style="justify-content:flex-start"><button class="btn sm ghost" data-go="markt">Zum Markt</button></div>`;
}
/* ---------- Büro-Stufen ---------- */
function officeUpdate(v) {
  const box = $('#v-off'); if (!box) return; const cur = E.OFFICE[v.off || 0], nx = E.OFFICE[(v.off || 0) + 1];
  box.innerHTML = `<div class="vamb" style="margin-bottom:8px">${E.OFFICE.map((o, i) => `<span class="${i <= (v.off || 0) ? '' : 'fg2'}">${i <= (v.off || 0) ? '<b>' : ''}${esc(o.name)}${i <= (v.off || 0) ? '</b>' : ''}</span>`).join(' → ')}</div>
    <div class="lines"><div><span>Jetzt</span><b>${esc(cur.name)} · Tempo ×${fmt(cur.speed, 2)}</b></div>${nx ? `<div><span>Nächste Stufe</span><b>${esc(nx.name)}: ${fmtE(nx.cost, 0)}, +${fmtE(nx.opex, 0)} Fixkosten/Q</b></div><div><span>Bonus</span><b>Entwicklung ×${fmt(nx.speed, 2)}, Abschlüsse +${fmt((nx.conv - 1) * 100, 0)} %, Gehälter −${fmt((1 - nx.talent) * 100, 0)} %</b></div>` : ''}</div>
    ${nx ? `<div class="vbtns" style="justify-content:flex-start"><button class="btn sm ${v.stage >= nx.stage && v.cash >= nx.cost ? '' : 'ghost'}" data-a="voff" ${v.stage >= nx.stage && v.cash >= nx.cost ? '' : 'disabled'}>${v.stage < nx.stage ? `ab Phase „${esc(E.VENTURE_STAGES[nx.stage].name)}“` : `Umziehen · ${fmtE(nx.cost, 0)}`}</button></div>` : ''}`;
}
actions.voff = el => { el.disabled = true; act({ type: 'voffice' }); };
/* ---------- Betrieb & Wachstum: je Geschäftsmodell eigene Steuerung ---------- */
function opsUpdate(v) {
  const box = $('#v-ops'); if (!box) return; const parts = [], ag = v.age || 0, f = v.focus || 0;
  if (v.pipe) parts.push(`<p class="small fg2" style="margin:0 0 6px">Vertriebs-Pipeline ${tip('Vertriebs-Pipeline', 'Benannte Großkunden durchlaufen Lead → Pilot → Vertrag. Am Stichtag entscheidet die Chance; der Cash-Burn-Disruptor unterbietet gern.', 'Demo (1 Fokus) und Pilot (Kosten) erhöhen die Chance, Rabatt kostet Umsatz.')}: alle 4 Tage ein neuer Lead.</p>` + (v.pipe.length ? v.pipe.map(L => `<div class="vclk"><div class="t"><b style="font-weight:500">${esc(L.n)} <span class="pill n">${E.LEAD_STAGES[L.s]}</span></b><small>${kE(L.arr * (1 - (L.d || 0)))} ARR · Entscheidung in ${Math.max(0, L.due - ag)} T.</small></div><div class="bar"><i class="${L.c >= 0.6 ? 'ok' : L.c >= 0.35 ? 'warn' : 'crit'}" style="width:${(L.c * 100).toFixed(0)}%"></i></div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center"><span class="fx">Chance ${fmt(L.c * 100, 0)} %${L.d ? ` · ${fmt(L.d * 100, 0)} % Rabatt` : ''}</span>${Object.entries(E.LEAD_OPS).map(([k, O]) => `<button class="btn sm ghost" data-a="vlead" data-i="${L.i}" data-v="${k}" ${O.focus ? `data-fc="${O.focus}"` : ''} ${f < O.focus ? 'disabled' : ''} title="${esc(O.desc)}">${O.name}${O.focus ? ` · ${O.focus} F` : O.cash ? ` · ${kE(L.arr * O.cash)}` : ''}</button>`).join('')}</div></div>`).join('') : '<p class="note" style="margin:0">Noch keine Leads – der nächste kommt in wenigen Tagen.</p>'));
  if (v.mix) { const d = S.UI.vMixD || v.mix;
    parts.push(`<p class="small fg2" style="margin:0 0 6px">Kanal-Mix ${tip('Kanal-Mix', 'Jeder Kanal hat eigene Kundenkosten. Wer einen Kanal stark nutzt, ermüdet ihn – die Kosten steigen. Pausierte Kanäle erholen sich.', 'Rotieren lohnt sich. Viral wirkt nur mit hohem PMF.')}: Kundenkosten jetzt ×${fmt(E.mixCac(v.mix, v.fat, v.pmf), 2)}</p>${Object.entries(E.CHANNELS).map(([k, C]) => `<label class="vsl"><span>${C.name} <small class="fg2">×${fmt(E.chanCac(k, (v.fat || {})[k], v.pmf), 2)}</small></span><input type="range" id="vmix-${k}" min="0" max="100" step="5" value="${Math.round((d[k] || 0) * 100)}"><b>${Math.round((d[k] || 0) * 100)}</b></label>`).join('')}<div class="vbtns"><button class="btn sm" data-a="vmixset">Mix setzen</button></div>`); }
  if (v.model === 'biotech') parts.push(`<div class="lines"><div><span>Studienzentren ${tip('Studienzentren', 'Mehr Zentren rekrutieren schneller Patienten: Die Mindestdauer jeder Studienphase sinkt.', 'Jedes Zentrum kostet einmalig und laufend.')}</span><b>${v.sites || 1} von ${E.SITES.max} · Tempo ×${fmt(1 / E.siteFactor(v.sites), 2)}</b></div></div><div class="vbtns" style="justify-content:flex-start"><button class="btn sm ghost" data-a="vsite" data-v="-1">− Zentrum</button><button class="btn sm" data-a="vsite" data-v="1">+ Zentrum · ${kE(E.SITES.cost * (1 + v.stage))}</button></div>`);
  if (E.needsParts(v)) { const o = v.ops, cmd = E.I(E.SUPPLY_CMD[v.model]), wd = Math.max(2, (v.cur.days ? v.cur.newC / v.cur.days : 0.5) * 7), pc = E.partCost(v), onWay = (o.ord || []).reduce((s, z) => s + z.q, 0);
    parts.push(`<div class="lines"><div><span>Bauteile-Lager ${tip('Bauteile', `Jeder neue Kunde braucht eine Einheit Bauteile. Fehlen sie, müssen Kunden warten. Lieferzeit: ${E.ORDER.lead[v.model]} Handelstag${E.ORDER.lead[v.model] === 1 ? '' : 'e'}. Der Preis hängt am Kupferpreis an der Börse und an Importzöllen.`, 'Long im Rohstoff im Depot sichert dich gegen steigende Bauteilkosten ab.')}</span><b class="${o.inv < wd ? 'dn' : ''}">${fmt(o.inv, 0)} Einheiten · reicht ~${fmt(o.inv / wd * 7, 0)} Tage</b></div>
      <div><span>Unterwegs</span><b>${onWay ? (o.ord || []).map(z => `${fmt(z.q, 0)} in ${Math.max(0, z.at - ag)} T.`).join(', ') : '–'}</b></div>
      <div><span>Preis je Einheit</span><b>${fmtE(pc, 0)}${cmd ? ` <button class="link" data-go="i-${cmd.id}" style="font-size:12px">${esc(cmd.name)} ${pctS(E.chg(cmd))}</button>` : ''}</b></div></div>
      <div class="vbtns" style="justify-content:flex-start;flex-wrap:wrap"><button class="btn sm" data-a="vorder" data-v="${Math.ceil(wd * 2)}">2 Wochen bestellen · ${kE(Math.ceil(wd * 2) * pc)}</button><button class="btn sm ghost" data-a="vorder" data-v="${Math.ceil(wd * 4)}">4 Wochen · ${kE(Math.ceil(wd * 4) * pc)}</button><label class="small" style="display:flex;gap:6px;align-items:center">Autobestellung (+5 %) <button class="toggle ${o.auto ? 'on' : ''}" data-a="vauto" aria-pressed="${!!o.auto}" aria-label="Autobestellung"></button></label></div>`); }
  if (E.vm(v).hyper && v.ops) parts.push(`<div><span class="label">Server-Vertrag ${tip('Server-Vertrag', 'Reserviert ist günstiger (Marge +3 Pkt.), läuft 21 Tage und verkraftet Launch-Spikes schlechter. On-Demand hält jeden Ansturm aus.', '')}</span><div class="seg" style="margin-top:6px">${Object.entries(E.SRV).map(([k, R]) => `<button data-a="vsrv" data-v="${k}" class="${v.ops.srv === k ? 'on' : ''}">${R.name}</button>`).join('')}</div>${(v.ops.lock || 0) > ag ? `<small class="fg2" style="display:block;margin-top:4px">Gebunden noch ${v.ops.lock - ag} Tage</small>` : ''}</div>`);
  box.innerHTML = parts.join('<div style="height:10px"></div>') || '<p class="note" style="margin:0">–</p>';
}
actions.vlead = el => { el.disabled = true; act({ type: 'vlead', i: +el.dataset.i, op: el.dataset.v }); };
for (const k of ['paid', 'viral', 'infl', 'store']) inputs['vmix-' + k] = el => { S.UI.vMixD = Object.assign({}, S.UI.vMixD || S.A.venture.mix, { [k]: +el.value / 100 }); el.nextElementSibling.textContent = el.value; };
actions.vmixset = () => { const d = S.UI.vMixD || S.A.venture.mix; S.UI.vMixD = null; act(Object.assign({ type: 'vmix' }, d)); };
actions.vsite = el => act({ type: 'vsite', d: +el.dataset.v });
actions.vorder = el => { el.disabled = true; act({ type: 'vorder', q: +el.dataset.v }); };
actions.vauto = () => act({ type: 'vorder', auto: !S.A.venture.ops.auto });
actions.vsrv = el => act({ type: 'vsrv', m: el.dataset.v });
/* ---------- Expansion & Gerüchteküche ---------- */
/* ---------- Kategorie-Durchbrüche ---------- */
function catUpdate(v) {
  const box = $('#v-cat'); if (!box) return; const C = E.CATS, cat = v.cat || 0, next = C[cat + 1], run = (v.clk || []).find(c => c.k === 'cat'), sh = E.vShare(v);
  const ladder = `<ol class="catl">${C.map((c, i) => `<li class="${i < cat ? 'done' : i === cat ? 'on' : ''}"><span>${esc(c.name)}</span> ${tip(c.name, c.desc, `Marktvolumen ×${fmt(c.mult, 0)} gegenüber der Start-Nische.`)}</li>`).join('')}</ol>`;
  const lines = `<div class="lines"><div><span>Adressierbarer Markt (Umsatz)</span><b class="num">${fmtBig(E.segTAM(v))} €</b></div><div><span>Euer Anteil daran</span><b class="num">${pctx(sh, 1)}</b></div><div><span>Bewertung (Modell)</span><b class="num">${big(E.valuation(v))}</b></div></div>`;
  if (!next) { box.innerHTML = ladder + lines + '<p class="note">Höchste Stufe: Ab jetzt begrenzt nur noch die Kartellgrenze (40 % des Sektor-Umsatzes) euer Wachstum.</p>'; return; }
  const req = E.catReq(v, sh), ok = req.every(r => r[1]);
  box.innerHTML = ladder + lines + `<p class="small" style="margin:12px 0 6px"><b>Nächste Stufe: ${esc(next.name)}</b> <span class="fg2">– Markt ×${fmt(next.mult / C[cat].mult, 0)}. ${esc(next.desc)}</span></p>
    <ul class="catr">${req.map(r => `<li class="${r[1] ? 'ok' : ''}"><span aria-hidden="true">${r[1] ? '✓' : '○'}</span> ${esc(r[0])}</li>`).join('')}</ul>
    ${run ? `<p class="small" style="margin:8px 0 0">Durchbruch läuft – noch ${Math.ceil(run.S - run.s)} Tage.</p>` : `<p class="note" style="margin:8px 0 0">${ok ? 'Alle Bedingungen erfüllt – der Durchbruch kommt in der nächsten Spielstunde. Kostenlos.' : 'Passiert sofort und kostenlos, sobald alle Bedingungen erfüllt sind.'}</p>`}`;
}
function expUpdate(v) {
  const box = $('#v-exp'); if (!box) return; const open = E.regionOpen(v), run = (v.clk || []).find(c => c.k === 'reg'), done = v.reg2 || [], cost = E.regionCost(v);
  box.innerHTML = `<div class="vspr" style="grid-template-columns:1fr">${Object.entries(E.REGIONS).map(([k, R]) => { const d = done.includes(k), r = run && run.r === k, dis = !open || d || !!run || (v.focus || 0) < 2 || v.cash < cost;
    return `<div><b style="font-size:14px;padding-right:22px">${esc(R.name)}</b>${tip(R.name, `Marktvolumen +${fmt(R.tam * 100, 0)} %, dazu ein neuer Rivale aus der Region.`, R.risk)}<span class="num">${d ? 'erschlossen' : r ? `läuft – noch ${Math.ceil(run.S - run.s)} Tage` : `2 Fokus · ${kE(cost)} · ${R.days} Tage`}</span><small>${esc(R.risk)}</small>${d || r ? '' : `<button class="btn sm ${dis ? 'ghost' : ''}" style="margin-top:6px" data-a="vexp" data-v="${k}" data-fc="2" ${dis ? 'disabled' : ''}>${open ? 'Expandieren' : 'ab Scale-Up oder Baumstufe 3'}</button>`}</div>`; }).join('')}</div>`;
}
actions.vexp = el => { el.disabled = true; act({ type: 'vexpand', r: el.dataset.v }); };
function leakUpdate(v) {
  const box = $('#v-leak'); if (!box) return; const cool = (v.leakD ?? -9) >= (v.age || 0) - 3, neg = v.rum && v.rum.neg && v.rum.until >= (v.age || 0);
  box.innerHTML = `${neg ? `<div class="alert amb" style="margin-bottom:8px"><div class="t"><b>Negatives Gerücht über euch</b>Abschlüsse leiden. <button class="link" data-a="vleak" data-v="deny" data-fc="1">Dementieren · 1 Fokus</button></div></div>` : ''}<div class="vspr" style="grid-template-columns:1fr">${Object.entries(E.LEAKS).map(([k, L]) => `<div><b style="font-size:14px;padding-right:22px">${esc(L.name)}</b>${tip(L.name, L.desc, L.fx)}<span class="num">1 Fokus · Risiko ${fmt(L.p * 100, 0)} %</span><small>${esc(L.fx)}</small><button class="btn sm ghost" style="margin-top:6px" data-a="vleak" data-v="${k}" data-fc="1" ${cool || (v.focus || 0) < 1 ? 'disabled' : ''}>${cool ? 'Erst in ein paar Tagen wieder' : 'Streuen'}</button></div>`).join('')}</div>`;
}
actions.vleak = el => { el.disabled = true; act({ type: 'vleak', k: el.dataset.v }); };
/* ---------- Gründer-Alltag: immer etwas zu tun ---------- */
function todoUpdate(v) {
  const box = $('#v-todo'); if (!box) return; const d = v.td && v.td.d === (v.age || 0) ? v.td : { n: 0, x: 0, f: 0, pmf: 0, c: 0 }, T = v.todo || [];
  const row = t => { const D = E.taskDef(v, t.k); if (!D) return ''; const e = E.capEffect(E.taskEffect(v, t.k), d, v.customers);
    return `<div class="vclk" style="padding:8px 0"><div class="t"><span><b style="font-weight:500">${esc(D.name)}</b> ${tip(D.name, D.desc, E.effectText(e))}<small style="display:block;color:var(--fg2)">${esc(E.effectText(e))}</small></span><button class="btn sm ghost" data-a="vtask" data-v="${t.i}">Erledigen</button></div></div>`; };
  const kinds = (E.TASKS[E.taskPhase(v)] || []), nx = Math.pow(E.TODO.extraDecay, d.x + 1);
  box.innerHTML = `<div class="vamb" style="margin-bottom:6px"><span><b>${d.n}</b> erledigt heute · noch ${T.length} offen · Team-Moral <b>${pctx(v.moral ?? 0.9)}</b>${E.moralBoost(v) > 1 ? ` ${tip('Motiviertes Team', 'Ab 90 % Team-Moral wirken alle Aufgaben um 15 % stärker.', 'Teamevents halten die Moral oben.')}` : ''}</span><span>Fokus durch Aufgaben heute: <b>${d.f} / ${E.TODO.maxFocus}</b> <span class="meter" style="width:60px;display:inline-block;vertical-align:middle"><i style="width:${(Math.min(1, ((d.n % E.TODO.perFocus) / E.TODO.perFocus)) * 100).toFixed(0)}%"></i></span></span></div>
    ${T.length ? T.map(row).join('') : '<p class="note" style="margin:4px 0">Alles erledigt – morgen kommen neue Aufgaben. Wer weitermachen will: Extra-Schicht.</p>'}
    <div class="vamb" style="margin-top:8px;align-items:center"><span>Extra-Schicht ${tip('Extra-Schicht', 'Unbegrenzt möglich, aber jede weitere Schicht am selben Tag wirkt schwächer und kostet etwas Team-Moral.', `Nächste Schicht wirkt noch zu ${Math.round(nx * 100)} %, Moral −2 Pkt.`)}: wirkt zu ${Math.round(nx * 100)} %</span><span style="display:flex;gap:6px;flex-wrap:wrap">${kinds.filter(k => !k.fx.moral).map(k => `<button class="btn sm ghost" data-a="vextra" data-v="${k.k}">${esc(k.name)}</button>`).join('')}</span></div>
    <p class="small fg2" style="margin:6px 0 0">Tagesdeckel: PMF ${fmt((d.pmf || 0) * 100, 1)} / ${fmt(E.DAY_CAP.pmf * 100, 1)} Pkt. · Kunden +${fmt(d.c || 0, (d.c || 0) < 10 ? 1 : 0)}. Je ${E.TODO.perFocus} Aufgaben +1 Fokus (höchstens ${E.TODO.maxFocus} am Tag).</p>`;
}
actions.vtask = el => { el.disabled = true; act({ type: 'vtask', i: +el.dataset.v }); };
actions.vextra = el => { el.disabled = true; act({ type: 'vtask', extra: 1, k: el.dataset.v }).then(() => { el.disabled = false; }); };
/* ---------- Wochen-Agenda ---------- */
function okrUpdate(v) {
  const box = $('#v-okr'); if (!box) return; const o = v.okr; if (!o) { box.innerHTML = '<p class="note" style="margin:0">Die erste Agenda kommt zum nächsten Handelstag.</p>'; return; }
  const view = Object.assign({}, v, { share: E.vShare(v) });
  if (o.p !== null && o.p !== undefined) { const c = o.c[o.p], pr = E.okrProgress(view, c, o.b), left = Math.max(0, (o.u || 0) - (v.age || 0));
    box.innerHTML = `<div class="vclk"><div class="t"><b style="font-weight:600">${esc(E.okrText(c))}</b><small>noch ${left} Tag${left === 1 ? '' : 'e'}</small></div><div class="bar"><i class="${pr >= 1 ? 'ok' : ''}" style="width:${(pr * 100).toFixed(0)}%"></i></div><span class="fx">${pr >= 1 ? 'Ziel erreicht – Belohnung zum Ablauf: +2 Fokus, Autorität +3.' : `${fmt(pr * 100, 0)} % geschafft · ${esc(E.OKR[c.k].desc)}`}</span></div>`; return; }
  box.innerHTML = `<p class="note" style="margin:0 0 8px">Wähle ein Ziel für die nächsten 7 Tage (1 Fokus). Erreicht: +2 Fokus, Autorität +3 und ein Bonus. Verfehlt: Autorität −3.</p><div class="vopts">${o.c.map((c, i) => `<div class="vopt" role="button" tabindex="0" data-a="vokr" data-v="${i}" data-fc="1">${tip(E.OKR[c.k].name, E.OKR[c.k].desc, 'Belohnung bei Erfolg: +2 Fokus, Autorität +3' + (c.k === 'cust' || c.k === 'share' ? ', eine Woche +8 % Abschlüsse' : c.k === 'pmf' || c.k === 'quality' ? ', PMF +1' : c.k === 'burn' ? ', Kostenrückerstattung' : ''))}<b>${esc(E.OKR[c.k].name)}</b><small>${esc(E.okrText(c))}</small></div>`).join('')}</div>`;
}
actions.vokr = el => act({ type: 'vokr', i: +el.dataset.v });
// Earnings-Duell: Countdown bis zu den Zahlen des Rivalen und die Belastung durch eigene Angriffe
function earnTag(v, x) {
  if (!x.fin || !x.fin.next) return ''; const d = Math.max(0, Math.ceil((x.fin.next - E.M.t) / 864e5)), dm = (v.dmg || {})[x.id] || 0, hot = d <= 7;
  return `<small class="${hot ? 'amb' : 'fg2'}" style="display:block;font-weight:400">Zahlen in ${d} T.${hot ? ' · Angriffe ×1,3' : ''}${dm ? ` · belastet −${fmt(dm * 100, 1)} %` : ''}</small>`;
}
/* ---------- Ambient-Puls: letzter Handelstag in Klartext + Uhr bis zum nächsten Tag ---------- */
function ambient(v) {
  const L = v.last || [0, 0, 0], nx = E.nextOpenFrom(E.M.t), prog = Math.max(0, Math.min(1, 1 - (nx - E.M.t) / 864e5));
  return `<div class="vamb" style="flex:1;min-width:240px;justify-content:flex-end"><span>Tag ${v.age || 0} aktiv · <b>${L[0] >= 0 ? '+' : ''}${fmt(L[0], L[0] < 10 ? 1 : 0)} Kunden</b>, <b>${L[1] >= 0 ? '+' : '−'}${kE(Math.abs(L[1]))} ARR</b>, <b class="${L[2] < 0 ? 'dn' : 'up'}">${L[2] >= 0 ? '+' : '−'}${kE(Math.abs(L[2]))} Kasse</b></span>
    <span style="display:flex;align-items:center;gap:6px">nächster Handelstag <span class="meter" style="width:70px;display:inline-block"><i style="width:${(prog * 100).toFixed(0)}%"></i></span></span></div>`;
}
/* ---------- Step Clocks: laufende Maßnahmen mit Restschritten, Effekt-Vorschau und „+1,5 Schritte“ ---------- */
function clockName(v, c) {
  if (c.k === 'node') { const ln = c.ln || 'p', N = E.nodeDef(v, ln, c.n), L = E.laneList(v).find(l => l.k === ln), rd = E.rdCover(v); return [`${L ? L.name : 'Projekt'}: ${N ? N.name : ''}${c.up ? (N && N.rep ? ` – Meisterstufe ${c.up}` : ` – Ausbaustufe ${E.ROMAN[c.up]}`) : ''}`, `${c.m === 'mvp' ? 'MVP (Tech Debt +15 %)' : 'Saubere Architektur'} · ${N && N.ship ? 'danach ins Launch-Backlog' : 'wirkt sofort nach Abschluss'}${ln === 'p' && E.treeFx(v).core < 3 ? ' · PMF-Decke +17 Pkt.' : ''}${N && N.tags.some(t => (v.radar || []).includes(t)) ? ' · Radar-Treffer (PMF +5)' : ''}${rd.full < rd.n ? ` · F&E reicht für ${rd.full} von ${rd.n} Projekten voll` : ''}`]; }
  if (c.k === 'cap') return ['Kapazitätsausbau', `Danach Stufe ${v.cap.level + 1} – mehr Kunden möglich${v.model === 'cleantech' && E.synergy(v) ? `, Förder-Synergie Stufe ${E.synergy(v)}` : ''}`];
  if (c.k === 'atk') return [`${CAMPAIGNS[c.sub] ? CAMPAIGNS[c.sub].name : 'Attacke'} gegen ${E.I(c.r) ? E.I(c.r).name : 'Rivalen'}`, `Erfolgschance ~${fmt((c.p || 0) * 100, 0)} % – bei Misserfolg halbe Wirkung`];
  if (c.k === 'audit') return ['Kosten- & Effizienz-Audit', `Chance ~${fmt((c.p || 0) * 100, 0)} %: Fixkosten dauerhaft −3 %`];
  if (c.k === 'cat') { const C = E.CATS[c.n]; return [`Durchbruch: ${C ? C.name : ''}`, `Danach Marktvolumen ×${fmt(C ? C.mult : 1, 0)} gegenüber der Nische. Kurzer Wachstumsschmerz: Qualität −4 Pkt.`]; }
  if (c.k === 'reg') return [`Expansion: ${E.REGIONS[c.r] ? E.REGIONS[c.r].name : ''}`, `Danach Marktvolumen +${fmt((E.REGIONS[c.r] || { tam: 0 }).tam * 100, 0)} % und ein neuer Rivale. Aufgabe „Expansion vorbereiten“ beschleunigt.`];
  if (c.k === 'int') return ['Post-Merger-Integration', 'Tech Debt +15 %, Fixkosten +10 % bis zum Abschluss'];
  return [c.k, ''];
}
function clocksUpdate(v) {
  const box = $('#v-clk'); if (!box) return; const C = v.clk || [];
  box.innerHTML = C.length ? C.map(c => { const [n, fx] = clockName(v, c), w = c.s / c.S * 100, pv = Math.min(100, (c.s + E.PUSH) / c.S * 100), canPush = c.k !== 'int';
    return `<div class="vclk" id="clk-${c.i}"><div class="t"><b style="font-weight:500">${esc(n)}</b><small>${fmt(c.s, c.s % 1 ? 1 : 0)} / ${c.S} Schritte · noch ~${Math.ceil(c.S - c.s)} Tag${Math.ceil(c.S - c.s) === 1 ? '' : 'e'}</small></div>
      <div class="bar"><i class="pv" style="width:${pv.toFixed(0)}%"></i><i style="width:${w.toFixed(0)}%"></i></div>
      <div style="display:flex;justify-content:space-between;gap:8px;align-items:center"><span class="fx">${esc(fx)}</span>${canPush ? `<button class="btn sm ghost" data-a="vpush" data-v="${c.i}" data-fc="${E.FOCUS.cost.push}" data-cp="${c.i}" ${(v.focus || 0) < E.FOCUS.cost.push ? 'disabled' : ''}>+1,5 Schritte · ${E.FOCUS.cost.push} Fokus</button>` : ''}</div></div>`; }).join('')
    : '<p class="note" style="margin:0">Gerade läuft keine Maßnahme. Starte ein Projekt im Fokusbaum oder eine Attacke im Tab „Markt & Rivalen“.</p>';
}
actions.vpush = el => fact({ op: 'push', i: +el.dataset.v }, el);
async function fact(b, el) { if (el) el.disabled = true; await act(Object.assign({ type: 'vfocus' }, b)); }
/* ---------- Cycle Clocks: Hintergrund- und Risiko-Uhren ---------- */
function cycUpdate(v, u) {
  const box = $('#v-cyc'); if (!box) return; const qd = E.qDays(v), rows = [], bar = (name, val, tone, txt, fx) => rows.push(`<div class="vclk"><div class="t"><b style="font-weight:500">${name}</b><small>${txt}</small></div><div class="bar"><i class="${tone}" style="width:${(Math.max(0, Math.min(1, val)) * 100).toFixed(0)}%"></i></div>${fx ? `<span class="fx">${fx}</span>` : ''}</div>`);
  bar('Nächstes Board-Meeting', v.day / qd, '', `Tag ${v.day} von ${qd}`, v.mand ? `Mandat: ${kE(v.mand.arr)} ARR bis Quartal ${v.mand.q + 1} (jetzt ${pctx(Math.min(1, v.arr / v.mand.arr))})` : 'Bericht mit Plan vs. Ist');
  const copy = Math.min(0.95, v.rivals.reduce((s, id) => { const x = E.I(id); if (!x) return s; const pr = E.rivalProfile(x); return s + (0.03 + 1.6 * u.share + (v.lost[id] || 0) * 2) * pr.aggr * 0.25; }, 0));
  bar('Rivalen-Kopie', copy, copy > 0.3 ? 'crit' : copy > 0.12 ? 'warn' : 'ok', `~${fmt(copy * 100, 0)} % je Board-Meeting`, 'Ein Rivale baut eure Funktionen nach (PMF −5). Neue Produktstufen und Patente halten den Vorsprung.');
  if (E.vm(v).hyper) bar('Kartellprüfung', u.share / 0.4, u.share > 0.32 ? 'crit' : u.share > 0.2 ? 'warn' : 'ok', `${pctx(u.share, 1)} von 40 % Marktanteil`, 'Ab 40 % prüfen Behörden die Marktmacht.');
  if (v.cash < 0) bar('Insolvenz-Rettungsfrist', (v.fail || 0) / 3, 'crit', `${3 - (v.fail || 0)} Board-Meeting${3 - (v.fail || 0) === 1 ? '' : 's'} bleiben`, 'Kapital einlegen oder Finanzierung annehmen.');
  if ((v.debt || 0) > 0) bar('Technische Schuld', v.debt, v.debt > 0.5 ? 'crit' : v.debt > 0.25 ? 'warn' : 'ok', pctx(v.debt), `Fixkosten +${fmt(v.debt * 30, 0)} %${v.debt > 0.5 ? ', Fokus nur +1 je Tag' : ''}${v.hyper && v.hyper.on ? ', Ausfallrisiko im Hyperscaling' : ''}`);
  if ((v.moral ?? 1) < 0.8) bar('Team-Moral', v.moral, v.moral < 0.4 ? 'crit' : 'warn', pctx(v.moral), 'Dauer-Hyperscaling und Extra-Schichten zehren am Team, Teamevents im Gründer-Alltag bauen es wieder auf. Unter 40 % lädt sich Fokus nur +1 je Tag auf, ab 90 % wirken Aufgaben um 15 % stärker.');
  for (const c of v.cp || []) { const x = E.I(c.r), left = Math.max(0, c.at - (v.age || 0)); bar(`Fast-Follower: ${x ? esc(x.name) : 'Rivale'}`, 1 - left / 28, left < 7 ? 'crit' : 'warn', `Kopie in ~${left} Tagen`, 'Ein Patent oder saubere Architektur mit Qualität über 95 % blockiert die Kopie.'); }
  if (v.crisis) { const C = E.CRISES[v.crisis.k], due = v.crisis.at; bar(`Krise: ${esc(C.name)}`, due === null ? 1 : 1 - Math.max(0, due - (v.age || 0)) / 10, 'crit', due === null ? 'Entscheidung offen' : `Eskalation in ${Math.max(0, due - (v.age || 0))} Tagen`, 'Mehrstufige Krise – jede Entscheidung bestimmt, ob und wie sie weitergeht.'); }
  if (v.bomb) bar('Vertuschte Sicherheitslücke', 0.5, 'crit', 'Leak-Risiko aktiv', 'Ein Whistleblower kann sich jederzeit melden – womöglich kurz vor dem Börsengang.');
  if ((v.cpl || 0) > 0) { const c = E.complianceLabel(v.cpl); bar('Compliance', v.cpl / 100, c[1], c[0], 'Steigt, wenn du vor eigenen Launches oder Attacken gegen den Ziel-Rivalen wettest. Baut sich langsam ab.'); }
  for (const p of v.pat || []) bar(`Patent: ${esc(p.n)}`, p.d / p.D, p.d / p.D < 0.25 ? 'warn' : 'ok', `noch ${p.d} Tage`, `Bewertung +${kE(p.v * p.d / p.D)} · Erstanmelder, nicht verlängerbar`);
  if (v.model === 'cleantech') bar('Förder-Synergie', E.synergy(v) / 3, E.synergy(v) ? 'ok' : '', `Stufe ${E.synergy(v)} von 3`, 'Energie-/Konjunktur-Storylines: Baukosten −10 % und Marge +2 Pkt. je Stufe.');
  if (v.model === 'deeptech' && v.cap) bar('Anlagen-Verschleiß', (v.cap.wear || 0) / 0.2, (v.cap.wear || 0) > 0.1 ? 'warn' : 'ok', `−${pctx(v.cap.wear || 0)} Kapazität`, E.complexity(v) ? `Komplexität ohne Plattform: Marge −${fmt(E.complexity(v) * 100, 0)} Pkt.` : 'Ein neuer Ausbau setzt den Verschleiß zurück.');
  box.innerHTML = rows.join('');
}
/* ---------- Fokusbaum 2.0: radialer Baum – Nabe = Unternehmen, vier Bereiche als Äste, Querverbindungen gestrichelt ---------- */
const dp = x => Math.abs(Math.round(x * 1000) / 10 % 1) > 0.04 ? 1 : 0, sg = x => sgn(x - 1, dp(x - 1));
const FXT = (v, N, fx = N.fx) => Object.entries(fx).map(([k, x]) => ({ cac: `Kundenkosten ${sg(x)}`, arpu: `Umsatz/Kunde ${sg(x)}`, churn: `Abwanderung ${sg(x)}`, conv: `Abschlüsse ${sg(x)}`, gm: `Marge ${x > 0 ? '+' : '−'}${fmt(Math.abs(x) * 100, dp(x))} Pkt.`, net: `Netzwerkeffekt +${fmt(x * 100, 0)}`, capU: `Kapazität ${sg(x)}`, opex: `Fixkosten ${sg(x)}`, plat: 'keine Komplexitätsstrafe', pat: `Patent ${kE(x * (1 + v.stage))}`, trial: `Studientempo ${sg(x)}`, pmf: `PMF-Decke +${fmt(x * 100, dp(x))} Pkt.`,
  fmax: `Fokus-Maximum +${fmt(x, x % 1 ? 1 : 0)}`, freg: `Fokus +${fmt(x, 2)} je Tag`, slot: `+${fmt(x, 0)} Projekt-Slot`, speed: `Projekttempo ${sg(x)}`, ipo: `IPO-Schwelle −${fmt(x * 100, 0)} %` }[k])).filter(Boolean).join(' · ');
// Filter „Was verbessert das Projekt?“: Gruppen von Effekt-Schlüsseln; PMF umfasst auch Decke durch Produkt-Launches und Radar-Treffer
const VTF = [['pmf', 'PMF'], ['cac', 'Kundenkosten', ['cac']], ['arpu', 'Umsatz je Kunde', ['arpu']], ['churn', 'Abwanderung', ['churn']], ['conv', 'Abschlüsse', ['conv']], ['gm', 'Marge', ['gm']], ['net', 'Netzwerkeffekt', ['net']], ['capU', 'Kapazität', ['capU', 'plat']], ['opex', 'Fixkosten', ['opex']], ['trial', 'Studientempo', ['trial']], ['focus', 'Fokus', ['fmax', 'freg']], ['slot', 'Slots & Tempo', ['slot', 'speed']], ['ipo', 'Börsengang', ['ipo']], ['pat', 'Patente', ['pat']]];
// PMF-relevant: Radar-Treffer, eigener PMF-Effekt, Biotech-Bonus überall; „eines der ersten drei Produkt-Projekte“ nur, wenn gerade erreichbar (startbar, in Arbeit, wartet auf Launch)
const pmfKey = (v, N, st = nodeState(v, N)) => { if (st === 'fk' || st === 'act') return false; /* aktive Projekte wirken schon, abgewählte Gabeln gar nicht */ const p = E.nodePmf(v, N); return p.now > 0 || !!N.fx.pmf || (p.cap >= E.PMF_CORE - 1e-9 && (st === 'av' || st === 'run' || st === 'wait')); };
const vtMatch = (v, N, f) => { if (!f) return true; if (f === 'pmf') return pmfKey(v, N) || !!(N.fx.pmf && nodeState(v, N) === 'act'); const g = VTF.find(x => x[0] === f); return !!g && g[2].some(k => N.fx[k] !== undefined && E.fxGood(k, N.fx[k])); };
const vtFilters = v => { const all = E.treeOf(v).lanes.flatMap(L => L.nodes); return VTF.filter(([k]) => k === 'pmf' || all.some(N => vtMatch(v, N, k))); };
const nodeWhy = (v, N) => { if (!pmfKey(v, N)) return ''; return E.nodePmf(v, N).why.join(' · '); };
const TL = {}, TR0 = 72, TW = 620, RING_AT = [0.2, 0.8, 0.38, 0.64, 0.5]; // Ring 7 (a, b), Ring 8, Ring 9, Meister: Anteil am Bogen des Bereichs // Layout je Modell: Radius der Nabe, Abstand je Tiefe, halbe Canvas-Breite
function treeLayout(v) {
  if (TL[v.model]) return TL[v.model];
  const T = E.treeOf(v), pos = {}, n = T.lanes.length, sec = 2 * Math.PI / n, gap = 0.16, CORE = 58, TDR = (TW - 66 - TR0 - 6 * CORE) / 4, rad = d => TR0 + CORE * Math.min(d, 6) + TDR * Math.max(0, d - 6); pos.rad = rad;
  T.lanes.forEach((L, li) => {
    const kids = {}, roots = [], par = N => N.req.find(r => r.startsWith(L.k + ':')), core = L.nodes.filter(N => !N.ring);
    for (const N of core) { const p = par(N); if (p) (kids[p] = kids[p] || []).push(N); else roots.push(N); }
    const leaves = N => (kids[N.id] || []).reduce((s, c) => s + leaves(c), 0) || 1, tot = roots.reduce((s, N) => s + leaves(N), 0), a0 = -Math.PI / 2 + li * sec - sec / 2 + gap / 2, span = sec - gap;
    const place = (N, lo, hi) => { const a = (lo + hi) / 2, r = rad(N.d); pos[N.id] = { x: r * Math.cos(a), y: r * Math.sin(a), a, li }; let c = lo; for (const K of kids[N.id] || []) { const w = (hi - lo) * leaves(K) / leaves(N); place(K, c, c + w); c += w; } };
    let acc = a0; for (const N of roots) { const w = span * leaves(N) / tot; place(N, acc, acc + w); acc += w; }
    L.nodes.filter(N => N.ring).forEach((N, i) => { const a = a0 + span * (RING_AT[i] ?? 0.5), r = rad(N.d); pos[N.id] = { x: r * Math.cos(a), y: r * Math.sin(a), a, li }; }); // äußere Ringe und Meister fest verteilt
    pos['@' + L.k] = { a: a0 + span / 2, li };
  });
  return TL[v.model] = pos;
}
const nodeState = (v, N) => { const st = (v.nodes || {})[N.id]; if (st && st.d) return N.ship && !N.rep && st.l === 0 ? 'wait' : 'act'; const lk = E.nodeLock(v, N); return lk === 'run' ? 'run' : lk === 'fork' ? 'fk' : lk === 'req' ? 'lk' : 'av'; };
const ST_NAME = { act: 'aktiv', wait: 'fertig · wartet auf Launch', run: 'in Entwicklung', av: 'startbar', lk: 'Voraussetzung fehlt', fk: 'anderer Weg gewählt' };
const r1 = x => Math.round(x * 10) / 10;
function treeSVG(v) {
  const flt = S.UI.vtF || '', T = E.treeOf(v), P = treeLayout(v), all = T.lanes.flatMap(L => L.nodes), done = all.filter(N => ((v.nodes || {})[N.id] || {}).d).length, edges = [], nodes = [];
  const at = (a, r) => `${r1(r * Math.cos(a))},${r1(r * Math.sin(a))}`;
  for (const N of all) {
    const p = P[N.id], st = nodeState(v, N), inl = N.req.filter(r => r.startsWith(N.ln + ':'));
    if (!inl.length && !N.req.some(r => r.startsWith(N.ln + '@'))) edges.push(`<path class="te${st === 'lk' || st === 'fk' ? '' : ' on'}" style="--c:var(--t${p.li})" data-e="${N.id}" d="M${at(p.a, TR0 - 18)}L${r1(p.x)},${r1(p.y)}"/>`);
    for (const r of N.req) {
      const ok = !E.nodeMiss(v, { req: [r] }).length;
      if (r.includes('@')) { const ln = r.split('@')[0], q = P['@' + ln]; if (!q) continue; const same = ln === N.ln;
        edges.push(`<path class="te ${same ? '' : 'x'}${ok ? ' on' : ''}" style="--c:var(--t${q.li})" data-e="${N.id}" d="M${at(q.a, TR0 - 18)}Q${at((q.a + p.a) / 2, same ? TR0 : TR0 * 0.6)} ${r1(p.x)},${r1(p.y)}"/>`); continue; }
      const q = P[r]; if (!q) continue; const same = r.startsWith(N.ln + ':'), mx = (q.x + p.x) / 2, my = (q.y + p.y) / 2;
      edges.push(same ? `<path class="te${ok ? ' on' : ''}" style="--c:var(--t${p.li})" data-e="${N.id}" data-f="${r}" d="M${r1(q.x)},${r1(q.y)}L${r1(p.x)},${r1(p.y)}"/>`
        : `<path class="te x${ok ? ' on' : ''}" style="--c:var(--t${q.li})" data-e="${N.id}" data-f="${r}" d="M${r1(q.x)},${r1(q.y)}Q${r1(mx * 0.55)},${r1(my * 0.55)} ${r1(p.x)},${r1(p.y)}"/>`);
    }
    const run = (v.clk || []).find(c => c.k === 'node' && c.ln === N.ln && c.n === N.k), s = 17, hit = N.tags.some(t => (v.radar || []).includes(t)) && st !== 'act' && st !== 'wait';
    const rk = E.nodeRank(v, N), sv = (v.nodes || {})[N.id] || {}, upOk = rk && !run && !E.nodeUp(v, N), wt = st === 'wait' || sv.rp, pw = st === 'fk' ? '' : nodeWhy(v, N), fo = flt && !vtMatch(v, N, flt);
    const badge = N.rep ? `<text class="tr" x="${r1(p.x)}" y="${r1(p.y + s + 12)}">∞ ${rk}</text>` : rk > 1 || sv.rp ? `<text class="tr" x="${r1(p.x)}" y="${r1(p.y + s + 12)}">${E.ROMAN[rk]}${sv.rp ? '→' + E.ROMAN[sv.rp] : ''}</text>` : '';
    const shape = N.rep ? `<circle class="ts" cx="${r1(p.x)}" cy="${r1(p.y)}" r="${s + 1}"/>` : N.ship ? `<path class="ts" d="M${r1(p.x)},${r1(p.y - s - 1)}l${r1(s * 0.92)},${s / 2}v${s}l${-r1(s * 0.92)},${s / 2}l${-r1(s * 0.92)},${-s / 2}v${-s}z"/>` : `<rect class="ts" x="${r1(p.x - s + 2)}" y="${r1(p.y - s + 2)}" width="${2 * s - 4}" height="${2 * s - 4}" rx="5"/>`;
    const prog = run ? `<circle class="tp" cx="${r1(p.x)}" cy="${r1(p.y)}" r="${s + 5}" pathLength="100" stroke-dasharray="${r1(run.s / run.S * 100)} 100" transform="rotate(-90 ${r1(p.x)} ${r1(p.y)})"/>` : '';
    nodes.push(`<g class="tn ${st}${run && st !== 'run' ? ' run' : ''}${N.rep ? ' tm' : ''}${fo ? ' fo' : ''}${flt && !fo ? ' fm' : ''}" style="--c:var(--t${p.li})" data-a="vtnode" data-v="${N.id}" tabindex="0" role="button" aria-label="${esc(N.name)}: ${ST_NAME[st]}${rk ? `, ${N.rep ? `Meisterstufe ${rk}` : `Stufe ${E.ROMAN[rk]}`}` : ''}"><title>${esc(N.name)} – ${ST_NAME[st]}${rk ? ` · ${N.rep ? `Meisterstufe ${rk}` : `Ausbaustufe ${E.ROMAN[rk]}`}` : ''}${upOk ? ' · ausbaubar' : ''}${pw ? ' · PMF: ' + esc(pw) : ''}</title>${prog}${shape}<text x="${r1(p.x)}" y="${r1(p.y + 3.5)}">${esc(N.ic)}</text>${badge}${wt ? `<circle class="tw" cx="${r1(p.x + s - 2)}" cy="${r1(p.y - s + 2)}" r="4.5"/>` : upOk ? `<g class="tu"><circle cx="${r1(p.x + s - 2)}" cy="${r1(p.y - s + 2)}" r="6"/><text x="${r1(p.x + s - 2)}" y="${r1(p.y - s + 5.5)}">↑</text></g>` : ''}${hit ? `<circle class="th" cx="${r1(p.x - s + 2)}" cy="${r1(p.y + s - 2)}" r="4"/>` : ''}${pw ? `<g class="tpf"><circle cx="${r1(p.x - s + 2)}" cy="${r1(p.y - s + 2)}" r="6.5"/><text x="${r1(p.x - s + 2)}" y="${r1(p.y - s + 5.5)}">P</text></g>` : ''}</g>`);
  }
  const labels = T.lanes.map((L, li) => { const a = P['@' + L.k].a, r = TW - 22, x = r * Math.cos(a), y = r * Math.sin(a) - (Math.abs(Math.cos(a)) > 0.3 ? 40 : 0), n = E.laneDone(v, L.k); // seitlich über dem Meisterknoten
    return `<text class="tl" style="--c:var(--t${li})" x="${r1(x)}" y="${r1(y)}" text-anchor="${Math.abs(Math.cos(a)) < 0.3 ? 'middle' : Math.cos(a) > 0 ? 'end' : 'start'}">${esc(L.name)} · ${n}/${L.nodes.length}</text>`; }).join('');
  const ga = -Math.PI / 2 - Math.PI / T.lanes.length, RG = [[6.5, '$scale', 'ab Scale-Up'], [7.5, '$ipo', 'ab Börsengang'], [8.5, '$cat3', 'ab „Plattform“'], [9.5, '', 'Meister']];
  const rings = RG.map(([d, k, t]) => { const r = P.rad(d), on = !k || !E.nodeMiss(v, { req: [k] }).length; return `<g class="trg${on ? '' : ' lk'}"><circle r="${r1(r)}"/><text x="${r1(r * Math.cos(ga))}" y="${r1(r * Math.sin(ga) - 4)}">${on ? '' : '🔒 '}${t}</text></g>`; }).join('');
  const nm = (v.name || 'Startup').slice(0, 16), runN = E.projRunning(v), sl = E.projSlots(v);
  const hub = `<g class="thub"><circle r="${TR0 - 18}"/><text y="-12" class="b">${esc(nm)}</text><text y="6">${done} / ${all.length} · ${fmt(done / all.length * 100, 0)} %</text><text y="22" class="s">${runN} / ${sl} Slots</text></g>`;
  const z = S.UI.vtZ || { z: 1, x: 0, y: 0 }, w = 2 * TW / z.z;
  return `<svg class="vtsvg${flt ? ' flt' : ''}" viewBox="${r1(z.x - w / 2)} ${r1(z.y - w / 2)} ${r1(w)} ${r1(w)}" role="group" aria-label="Fokusbaum">${rings}${edges.join('')}${hub}${nodes.join('')}${labels}</svg>`;
}
function treeList(v) {
  const T = E.treeOf(v), flt = S.UI.vtF || '';
  return `<div class="vtlist">${T.lanes.map((L, li) => { const ns = L.nodes.filter(N => vtMatch(v, N, flt)); if (flt && !ns.length) return ''; return `<details ${flt || [].concat(S.UI.vtOpen || []).includes(L.k) ? 'open' : ''} data-ln="${L.k}"><summary style="--c:var(--t${li})"><i></i><b>${esc(L.name)}</b><small>${flt ? `${ns.length} passend · ` : ''}${E.laneDone(v, L.k)} / ${L.nodes.length}</small></summary>
    ${[...ns].sort((a, b) => a.d - b.d).map(N => { const st = nodeState(v, N), pw = st === 'fk' ? '' : nodeWhy(v, N); return `<button class="vtrow ${st}" data-a="vtnode" data-v="${N.id}" style="--c:var(--t${li})"><span class="ic">${esc(N.ic)}</span><span><b>${esc(N.name)}${E.nodeRank(v, N) ? ` <small class="fg2">${N.rep ? `∞ Stufe ${E.nodeRank(v, N)}` : E.ROMAN[E.nodeRank(v, N)]}</small>` : ''}</b><small>${ST_NAME[st]}${E.nodeRank(v, N) && !E.nodeUp(v, N) ? ' · ausbaubar ↑' : ''} · ${N.rep ? 'Meisterprojekt' : `Tiefe ${N.d}`}${N.ring && !N.rep ? ` · Ring ${E.RING_NAME[N.ring]}` : ''}${N.ship && !N.rep ? ' · Feature' : ' · intern'}</small>${flt ? `<small class="vtfx">${esc(flt === 'pmf' ? pw || FXT(v, N, { pmf: N.fx.pmf || 0 }) : FXT(v, N))}</small>` : pw ? `<small class="vtfx pf">PMF: ${esc(pw)}</small>` : ''}</span></button>`; }).join('')}</details>`; }).join('') || '<p class="note">Kein Projekt verbessert diesen Wert.</p>'}</div>`;
}
function treeUpdate(v) {
  const box = $('#v-tree'); if (!box) return; const R = v.radar || [], T = E.treeOf(v);
  if (box.querySelector('.vtlist')) S.UI.vtOpen = [...box.querySelectorAll('.vtlist details[open]')].map(d => d.dataset.ln); // aufgeklappte Bereiche behalten (Neuaufbau bei Takt und toggle)
  const runs = (v.clk || []).filter(c => c.k === 'node'), slots = E.projSlots(v), rd = E.rdCover(v), list = !!S.UI.vtList;
  const slotBar = `<div class="vslots"><span>Projekte ${info('focustree')}</span><span class="segs">${Array.from({ length: slots }, (_, i) => `<i class="${i < runs.length ? 'on' : ''}"></i>`).join('')}</span><b>${runs.length} / ${slots} Slots</b><small class="fg2">${runs.length ? `F&E-Budget deckt ${rd.full} von ${rd.n} Projekt${rd.n === 1 ? '' : 'en'} voll${rd.full < rd.n ? ` · Ø ${pctx(rd.avg)} Tempo – höherer F&E-Anteil im War Room beschleunigt` : ''}` : 'Mehr Slots: nächste Phase, CTO, COO oder Engineering-Hubs'}</small></div>`;
  const legend = `<div class="vtleg">${T.lanes.map((L, li) => `<button data-a="vtlane" data-v="${li}" style="--c:var(--t${li})"><i></i>${esc(L.name)} <small>${E.laneDone(v, L.k)}/${L.nodes.length}</small></button>`).join('')}</div>`;
  const tools = `<div class="vttools"><div class="seg" style="margin:0"><button data-a="vtview" data-v="" class="${list ? '' : 'on'}">Baum</button><button data-a="vtview" data-v="1" class="${list ? 'on' : ''}">Liste</button></div>${list ? '' : '<span class="zb"><button class="btn sm ghost" data-a="vtzoom" data-v="1" aria-label="Vergrößern">+</button><button class="btn sm ghost" data-a="vtzoom" data-v="-1" aria-label="Verkleinern">−</button><button class="btn sm ghost" data-a="vtzoom" data-v="0">Ganz</button></span>'}</div>`;
  const key = '<p class="vtkey small fg2"><span><i class="hx"></i>Feature (Launch nötig)</span><span><i class="sq"></i>intern (wirkt sofort)</span><span><i class="ln"></i>Querverbindung</span><span><i class="wt"></i>wartet auf Launch</span><span><i class="ht"></i>Radar-Treffer</span><span><i class="pf">P</i>erhöht PMF</span><span><b class="up">↑</b> ausbaubar</span><span>II–V Ausbaustufe · ∞ Meister</span><span>Bereich oben antippen = heranzoomen, gezoomt ziehen = verschieben</span></p>';
  const html = `<div class="vradar">${R.map(k => `<span title="${esc(E.RADAR[k].desc)}">${esc(E.RADAR[k].name)}</span>`).join('')}<small class="fg2" style="align-self:center">Kunden-Radar ${info('radar')}</small></div>${slotBar}${tools}${fltBar(v)}${list ? treeList(v) : `${legend}<div class="vtwrap${(S.UI.vtZ || {}).z > 1 ? ' zm' : ''}" id="vt-wrap">${treeSVG(v)}</div>${key}`}
    <p class="small fg2" style="margin:8px 0 0">${(v.hits || 0) + (v.miss || 0) ? `<b>Radar-Trefferquote: ${v.hits || 0} von ${(v.hits || 0) + (v.miss || 0)} Projekten am Markt</b>. ` : ''}Die ersten drei gelaunchten Projekte in „${esc(T.lanes[0].name)}“ heben die PMF-Decke um je 17 Pkt., jedes weitere aktive Projekt um 1,5 Pkt. (jetzt ${pctx(E.pmfCap(v))}) und die Abschlussquote um 1,5 % je aktiver Stufe (bis 30). Fertige Projekte lassen sich in Ausbaustufen bis V verstärken (↑), die äußeren Ringe öffnen sich mit Scale-Up, Börsengang und „Plattform“, Meisterprojekte (∞) laufen endlos. Tippe einen Knoten an für Details. ${info('rank')} ${info('ring')} ${info('master')} ${info('crosslink')} ${info('orgbranch')}</p>${backlogHTML(v)}`;
  if (box._h !== html) { box.innerHTML = html; box._h = html; } // nur bei Änderung neu bauen: Scroll, Fokus und Aufklappen bleiben erhalten
  treePanBind();
}
// Zoom und Verschieben (Maus ziehen, Finger wischen, zwei Finger zoomen)
const vtZ = () => S.UI.vtZ || (S.UI.vtZ = { z: 1, x: 0, y: 0 });
function vtApply() { const svg = document.querySelector('#vt-wrap svg'); if (!svg) return; const z = vtZ(), w = 2 * TW / z.z; svg.setAttribute('viewBox', `${r1(z.x - w / 2)} ${r1(z.y - w / 2)} ${r1(w)} ${r1(w)}`); svg.parentNode.classList.toggle('zm', z.z > 1); }
const vtClamp = () => { const z = vtZ(); z.z = Math.max(1, Math.min(4, z.z)); const lim = TW * (1 - 1 / z.z); z.x = Math.max(-lim, Math.min(lim, z.x)); z.y = Math.max(-lim, Math.min(lim, z.y)); };
let vtDrag = null, vtMoved = 0;
function treePanBind() {
  const wrap = $('#vt-wrap'); if (!wrap || wrap.dataset.b) return; wrap.dataset.b = 1; const pts = new Map();
  wrap.addEventListener('pointerdown', e => { pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); vtDrag = { z: Object.assign({}, vtZ()), p: [...pts.values()].map(p => Object.assign({}, p)) }; vtMoved = 0; });
  wrap.addEventListener('pointermove', e => { if (!pts.has(e.pointerId) || !vtDrag) return; pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); const P = [...pts.values()], k = 2 * TW / vtDrag.z.z / wrap.clientWidth, z = vtZ();
    if (P.length >= 2 && vtDrag.p.length >= 2) { const d0 = Math.hypot(vtDrag.p[0].x - vtDrag.p[1].x, vtDrag.p[0].y - vtDrag.p[1].y), d1 = Math.hypot(P[0].x - P[1].x, P[0].y - P[1].y); z.z = vtDrag.z.z * d1 / Math.max(1, d0); vtMoved = 9; }
    else { const dx = P[0].x - vtDrag.p[0].x, dy = P[0].y - vtDrag.p[0].y; vtMoved = Math.max(vtMoved, Math.hypot(dx, dy)); if (vtMoved < 6 || vtDrag.z.z <= 1) return; z.x = vtDrag.z.x - dx * k; z.y = vtDrag.z.y - dy * k; }
    vtClamp(); vtApply(); if (e.cancelable) e.preventDefault(); });
  const up = e => { pts.delete(e.pointerId); if (!pts.size) vtDrag = null; else vtDrag = { z: Object.assign({}, vtZ()), p: [...pts.values()].map(p => Object.assign({}, p)) }; };
  wrap.addEventListener('pointerup', up); wrap.addEventListener('pointercancel', up); wrap.addEventListener('pointerleave', up);
  // Klick nach einem Wisch nicht als Knoten-Tipp werten
  wrap.addEventListener('click', e => { if (vtMoved >= 6) { e.stopPropagation(); e.preventDefault(); vtMoved = 0; } }, true);
  // Hover: Pfad zur Nabe hervorheben
  wrap.addEventListener('mouseover', e => { const g = e.target.closest && e.target.closest('.tn'); wrap.querySelectorAll('.hl').forEach(x => x.classList.remove('hl')); if (!g) return; const v = S.A.venture, by = E.treeOf(v).by, seen = new Set(), st = [g.dataset.v];
    while (st.length) { const id = st.pop(); if (seen.has(id)) continue; seen.add(id); const N = by[id]; if (N) for (const r of N.req) if (by[r]) st.push(r); }
    wrap.querySelectorAll('[data-e]').forEach(p => { if (seen.has(p.dataset.e) && (!p.dataset.f || seen.has(p.dataset.f))) p.classList.add('hl'); }); wrap.querySelectorAll('.tn').forEach(n => { if (seen.has(n.dataset.v)) n.classList.add('hl'); }); });
}
actions.vtzoom = el => { const z = vtZ(), d = +el.dataset.v; if (!d) { z.z = 1; z.x = 0; z.y = 0; } else z.z *= d > 0 ? 1.5 : 1 / 1.5; vtClamp(); vtApply(); };
actions.vtlane = el => { const v = S.A.venture, P = treeLayout(v), L = E.treeOf(v).lanes[+el.dataset.v], a = P['@' + L.k].a, z = vtZ(); if (S.UI.vtL === L.k && z.z > 1) { z.z = 1; z.x = 0; z.y = 0; S.UI.vtL = null; } else { z.z = 1.9; z.x = Math.cos(a) * TW * 0.5; z.y = Math.sin(a) * TW * 0.5; S.UI.vtL = L.k; } vtClamp(); vtApply(); };
// Filter-Leiste: welche Projekte verbessern welchen Wert
function fltBar(v) {
  const f = S.UI.vtF || '', all = E.treeOf(v).lanes.flatMap(L => L.nodes), n = f ? all.filter(N => vtMatch(v, N, f) && nodeState(v, N) !== 'fk').length : 0;
  return `<div class="vtflt"><span class="small fg2">Verbessert:</span><div class="chips" role="group" aria-label="Projekte nach Wirkung filtern"><button class="chip${f ? '' : ' on'}" aria-pressed="${!f}" data-a="vtflt" data-v="">Alle</button>${vtFilters(v).map(([k, l]) => `<button class="chip${f === k ? ' on' : ''}${k === 'pmf' ? ' pmf' : ''}" aria-pressed="${f === k}" data-a="vtflt" data-v="${k}">${esc(l)}</button>`).join('')}</div>${f ? `<span class="small fg2">${n} Projekt${n === 1 ? '' : 'e'}</span>` : ''}</div>`;
}
actions.vtflt = el => { S.UI.vtF = el.dataset.v || ''; treeUpdate(S.A.venture); };
actions.vtview = el => { S.UI.vtList = !!el.dataset.v; treeUpdate(S.A.venture); };
// Detailblatt eines Knotens: Wirkung, Voraussetzungen, Dauer/Budget, Start (Sauber/MVP) bzw. Umbau an einer Gabel
actions.vtnode = el => {
  const v = S.A.venture, T = E.treeOf(v), N = T.by[el.dataset.v]; if (!N) return; const L = T.lanes.find(l => l.k === N.ln), st = nodeState(v, N), C = E.FOCUS.cost;
  const reqs = N.req.map(r => { const ok = !E.nodeMiss(v, { req: [r] }).length, cross = !r.startsWith(N.ln + ':') && !r.startsWith(N.ln + '@'), ln = r.split(/[:@]/)[0], LL = T.lanes.find(l => l.k === ln);
    return `<li class="${ok ? 'up' : 'dn'}">${ok ? '✓' : '✗'} ${esc(E.reqName(v, r))}${cross && LL ? ` <small class="fg2">(Querverbindung aus „${esc(LL.name)}“)</small>` : ''}</li>`; }).join('');
  const sib = N.x ? L.nodes.filter(O => O !== N && O.x === N.x) : [], run = (v.clk || []).find(c => c.k === 'node' && c.ln === N.ln && c.n === N.k), free = E.projRunning(v) < E.projSlots(v);
  const rk = E.nodeRank(v, N), why = rk ? E.nodeUp(v, N) : null, up = rk && !why, go = st === 'av' || up, stg = r => N.rep ? `Meisterstufe ${r}` : `Ausbaustufe ${E.ROMAN[r]}`;
  const fxNow = rk ? FXT(v, N, E.nodeFxAt(N, rk)) : FXT(v, N), fxNext = rk && (N.rep || rk < (N.max || 5)) ? FXT(v, N, E.nodeFxAt(N, rk + 1)) : '';
  const body = `<p class="small" style="margin:0 0 6px">${esc(N.desc)}</p><p class="small" style="margin:0 0 6px">${rk ? `${stg(rk)}: ` : ''}<b>${esc(fxNow || '–')}</b>${fxNext ? `<br><span class="fg2">${stg(rk + 1)}:</span> <b class="up">${esc(fxNext)}</b>${why && why !== 'run' ? ` <small class="fg2">(${esc(E.upText(v, N, why))})</small>` : ''}` : rk && !N.rep ? ' <small class="fg2">· höchste Stufe</small>' : ''}</p>
    ${nodeWhy(v, N) ? `<p class="small" style="margin:0 0 6px"><span class="pftag">PMF</span> ${esc(nodeWhy(v, N))}${N.ship && !N.rep && !E.vm(v).trial ? ' <span class="fg2">(Decke erst nach dem Launch)</span>' : ''}</p>` : ''}
    <p class="small fg2" style="margin:0 0 6px">${esc(L.name)} · ${N.rep ? 'Meisterprojekt (endlos)' : `Tiefe ${N.d}${N.max === 1 ? ' · nicht ausbaubar' : ''}`} · ${N.ship && !N.rep ? 'Feature: wirkt erst nach dem Launch (auch jede neue Stufe)' : 'intern: wirkt sofort nach Fertigstellung'} · ${N.tags.map(t => `<span class="${(v.radar || []).includes(t) ? 'up' : ''}">${esc(E.RADAR[t].name)}</span>`).join(', ')}</p>
    ${reqs ? `<ul class="vtreq">${reqs}</ul>` : ''}${sib.length ? `<p class="small fg2" style="margin:0 0 6px">Gabelung: schließt ${sib.map(O => `„${esc(O.name)}“`).join(', ')} aus – Umbauen öffnet sie wieder.</p>` : ''}
    ${up && N.x ? `<p class="small" style="margin:0 0 6px"><button class="btn sm ghost" data-a="vtrepath" data-v="${N.id}">Stattdessen umbauen …</button></p>` : ''}
    ${go ? `<div class="seg" style="margin:6px 0"><button data-a="vtm" data-v="clean" class="${S.UI.vtM === 'mvp' ? '' : 'on'}">Saubere Architektur</button><button data-a="vtm" data-v="mvp" class="${S.UI.vtM === 'mvp' ? 'on' : ''}">MVP (schneller, Tech Debt)</button></div>` : ''}`;
  const base = { title: N.name, sub: `${L.name} · ${ST_NAME[st]}${rk ? ` · ${N.rep ? `Meisterstufe ${rk}` : `Stufe ${E.ROMAN[rk]}`}` : ''}`, body };
  if (go) {
    const q = () => E.focusQuote(v, { op: 'node', ln: N.ln, n: N.k, m: S.UI.vtM === 'mvp' ? 'mvp' : 'clean' });
    return openReview(Object.assign(base, { lines: () => { const x = q(); return [...(rk ? [['Ausbau', N.rep ? `Stufe ${rk} → ${rk + 1}` : `${E.ROMAN[rk]} → ${E.ROMAN[rk + 1]}`]] : []), ['Dauer', `${x.S} Schritte (~${x.S} Handelstage bei voller F&E)`], ['Entwicklungsbudget', kE(x.budget)], ['Technische Schuld', x.debt ? '+15 %' : 'keine'], ['Slots', `${E.projRunning(v)} von ${E.projSlots(v)} belegt`], ['Fokus', `${x.f} von ${fmt(v.focus || 0, 0)}`]]; },
      warn: () => !free ? 'Alle Projekt-Slots sind belegt.' : (v.focus || 0) < q().f ? `Zu wenig Fokus – ${q().f} nötig.` : '', confirm: rk ? `${stg(rk + 1)} starten` : 'Projekt starten', run: () => act({ type: 'vfocus', op: 'node', ln: N.ln, n: N.k, m: S.UI.vtM === 'mvp' ? 'mvp' : 'clean' }, true) }));
  }
  if ((st === 'act' || st === 'wait') && N.x) return repathSheet(v, N, base);
  const info2 = st === 'run' && run ? [['Fortschritt', `${fmt(run.s, run.s % 1 ? 1 : 0)} / ${run.S} Schritte`], ['Variante', run.m === 'mvp' ? 'MVP' : 'Saubere Architektur']] : run ? [['Ausbau läuft', `${fmt(run.s, run.s % 1 ? 1 : 0)} / ${run.S} Schritte → ${stg(run.up)}`]] : st === 'lk' ? [['Fehlt', E.nodeMiss(v, N).map(r => E.reqName(v, r)).join(', ')]] : st === 'fk' ? [['Gesperrt', 'Anderer Weg der Gabel gewählt']] : [['Status', ST_NAME[st]], ...(why ? [['Ausbau', E.upText(v, N, why)]] : [])];
  openReview(Object.assign(base, { lines: info2, totalLast: false }));
};
function repathSheet(v, N, base) { const T = E.treeOf(v), C = E.FOCUS.cost; { const q = E.focusQuote(v, { op: 'repath', ln: N.ln, n: N.k }), drop = q.drop.map(id => T.by[id]).filter(Boolean);
    return openReview(Object.assign(base, { lines: [['Fokus', String(q.f)], ['Kosten', fmtE(q.cost, 0)], ['Technische Schuld', '+10 %'], ['Wird zurückgebaut', drop.map(D => D.name).join(', ')]], warn: 'Umbauen: Die Effekte dieser Projekte entfallen, danach ist der andere Weg der Gabel wieder offen.', confirm: `Umbauen · ${C.repath} Fokus`, run: () => act({ type: 'vfocus', op: 'repath', ln: N.ln, n: N.k }, true) })); }
}
actions.vtrepath = el => { const v = S.A.venture, N = E.treeOf(v).by[el.dataset.v]; if (!N) return; const L = E.treeOf(v).lanes.find(l => l.k === N.ln); repathSheet(v, N, { title: `${N.name} umbauen`, sub: L.name, body: `<p class="small" style="margin:0 0 6px">${esc(N.desc)}</p>` }); };
actions.vtm = el => { S.UI.vtM = el.dataset.v; document.querySelectorAll('[data-a="vtm"]').forEach(b => b.classList.toggle('on', b.dataset.v === el.dataset.v)); refreshReview(); };
// Launch-Backlog: sofort launchen oder sammeln und als großes Update bringen
function backlogHTML(v) {
  const bl = v.bl || [], hold = v.ship === 'hold', ag = v.age || 0, sel = (S.UI.vBl || []).filter(k => bl.some(b => `${b.ln}:${b.k}` === k)), open = v.inbox.find(i => i.k === 'release');
  const pick = sel.length ? bl.filter(b => sel.includes(`${b.ln}:${b.k}`)) : bl, q = E.shipQuote(v, pick), boost = q.w * (1 + q.hype), first = q.first;
  const mode = `<div class="seg" style="margin:0"><button data-a="vshipm" data-v="auto" class="${hold ? '' : 'on'}">Sofort launchen</button><button data-a="vshipm" data-v="hold" class="${hold ? 'on' : ''}">Sammeln & bündeln</button></div>`;
  const rows = bl.map(b => { const N = E.nodeDef(v, b.ln, b.k), k = `${b.ln}:${b.k}`, d = Math.max(0, ag - b.d0), h = E.featHype(v, b), L = E.laneList(v).find(l => l.k === b.ln), inRel = open && (open.data.feat || []).some(f => f.ln === b.ln && f.k === b.k);
    return `<div class="vbl ${sel.includes(k) ? 'on' : ''}"><label><input type="checkbox" data-a="vblsel" data-v="${k}" ${sel.includes(k) ? 'checked' : ''} ${inRel ? 'disabled' : ''}><span><b>${esc(N ? N.name : b.k)}</b><small class="fg2">${esc(L ? L.name : '')} · seit ${d} Tag${d === 1 ? '' : 'en'}${(b.ha || []).length ? ' · ' + b.ha.map(o => esc(E.HYPE_OPS[o].name)).join(', ') : ''}</small></span></label>
      <span class="meter" title="Hype +${fmt(h * 100, 0)} %"><i class="${h >= E.SHIP.hypeMax ? 'ok' : 'warn'}" style="width:${Math.min(100, h / HYPE_FULL * 100).toFixed(0)}%"></i></span><small class="${d > E.SHIP.board ? 'dn' : 'fg2'}">${inRel ? 'im Release' : `Hype +${fmt(h * 100, 0)} %`}</small>${inRel ? '' : `<button class="btn sm ghost" data-a="vshipone" data-v="${k}">Jetzt launchen</button>`}</div>`; }).join('');
  const prev = bl.length ? `<div class="lines" style="margin-top:8px"><div><span>${sel.length ? `Auswahl (${pick.length})` : `Alles (${pick.length})`} als ${pick.length > 1 ? 'großes Update' : 'Feature-Launch'}</span><b>Wirkung ×${fmt(boost, 2)}</b></div><div><span>Bündel · Hype</span><b>×${fmt(q.w, 2)} · +${fmt(q.hype * 100, 0)} %</b></div><div><span>Risiko: Rivale kommt zuvor</span><b class="${first > 0.2 ? 'dn' : ''}">${fmt(first * 100, 0)} % (Wirkung −25 %)</b></div>${hold ? `<div><span>Leak-Risiko je Tag</span><b>${fmt(q.leak * 100, 1)} %</b></div>` : ''}</div>
    ${hypeOpsHTML(v, pick, sel.length)}
    <div class="vbtns" style="justify-content:flex-start"><button class="btn sm" data-a="vshipsel" ${pick.length ? '' : 'disabled'}>${pick.length > 1 ? `Als großes Update launchen (${pick.length})` : 'Launchen'}</button>${sel.length ? '<button class="btn sm ghost" data-a="vblclr">Auswahl aufheben</button>' : ''}</div>` : '';
  return `<div class="vblbox"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap"><b>Launch-Backlog ${info('backlog')}</b>${mode}</div>
    <p class="small fg2" style="margin:6px 0 8px">${hold ? `Fertige Features warten, bis du sie launchst. Jeder Tag bringt +1 % Hype (höchstens +30 %), Hype-Aktionen bis zu +26 % mehr, jedes weitere Feature im Bündel +35 % Wirkung ${info('bundle')}. Aber: ${fmt(E.SHIP.leak * 100, 1)} % Leak-Risiko je Feature und Tag, nach ${E.SHIP.board} Tagen drängt das Board.` : 'Jedes fertige Feature geht automatisch im nächsten Release-Fenster raus. Wechsle auf „Sammeln & bündeln“, um mehrere Features als großes Update zu bringen.'}</p>
    ${rows || '<p class="note" style="margin:0">Keine fertigen Features im Backlog. Kundensichtbare Projekte landen hier, interne wirken sofort.</p>'}${prev}</div>`;
}
// Hype aktiv aufbauen: Teaser (Geld), Closed Beta (Fokus), Keynote (Fokus, warnt Rivalen) – je Feature einmal
const HYPE_FULL = 0.56;
function hypeOpsHTML(v, pick, isSel) {
  if (!pick.length) return '';
  const btns = Object.entries(E.HYPE_OPS).map(([k, H]) => { const c = E.hypeCost(v, k), n = pick.filter(b => !(b.ha || []).includes(k)).length, cost = [c.f ? `${c.f} Fokus` : '', c.cash ? fmtE(c.cash, 0) : ''].filter(Boolean).join(' · '), lack = (v.focus || 0) < c.f || (c.cash && v.cash < c.cash);
    return `<button class="btn sm ghost" data-a="vhype" data-v="${k}" title="${esc(H.desc)}" ${!n || lack ? 'disabled' : ''}>${esc(H.name)} <small class="fg2">+${fmt(H.h * 100, 0)} %${H.ri ? ' · Risiko +10' : ''} · ${n ? cost : 'läuft'}</small></button>`; }).join('');
  return `<div style="margin-top:10px"><b class="small">Hype aufbauen ${info('hypeops')}</b><span class="small fg2"> · für ${isSel ? 'die Auswahl' : 'alle Features im Backlog'}, Kosten je Aktion statt je Feature</span><div class="vbtns" style="justify-content:flex-start;flex-wrap:wrap;margin-top:6px">${btns}</div></div>`;
}
actions.vhype = el => { const v = S.A.venture, sel = (S.UI.vBl || []).filter(k => (v.bl || []).some(b => `${b.ln}:${b.k}` === k)); el.disabled = true; act({ type: 'vhype', op: el.dataset.v, keys: sel.length ? sel : undefined }); };
actions.vblsel = el => { const k = el.dataset.v, s = new Set(S.UI.vBl || []); if (s.has(k)) s.delete(k); else s.add(k); S.UI.vBl = [...s]; treeUpdate(S.A.venture); };
actions.vblclr = () => { S.UI.vBl = []; treeUpdate(S.A.venture); };
actions.vshipm = el => act({ type: 'vship', mode: el.dataset.v });
actions.vshipone = el => { el.disabled = true; act({ type: 'vship', keys: [el.dataset.v] }); };
actions.vshipsel = el => { const v = S.A.venture, sel = (S.UI.vBl || []).filter(k => (v.bl || []).some(b => `${b.ln}:${b.k}` === k)), keys = sel.length ? sel : (v.bl || []).map(b => `${b.ln}:${b.k}`); el.disabled = true; S.UI.vBl = []; act({ type: 'vship', keys }); };
/* ---------- Taktische Züge (Markt-Tab): A/B-Test, Audit, Refactoring ---------- */
function tacticsUpdate(v) {
  const box = $('#v-spr'); if (!box) return; const busy = k => (v.clk || []).some(c => c.k === k);
  const cards = [['ab', 'A/B-Test Vertriebskanal', 'Zwei Kanäle gegeneinander testen.', 'Bei Erfolg (~65 %) Kundengewinnung 5 % günstiger bis zum Board-Meeting.'], ['audit', 'Kosten- & Effizienz-Audit', 'Alle Verträge auf den Prüfstand.', 'Läuft 3 Tage. Bei Erfolg Fixkosten dauerhaft −3 % (max. −15 %), ein Quartal etwas weniger Abschlüsse.'], ['refactor', 'Refactoring', 'Code und Infrastruktur aufräumen.', `Tech Debt −15 Pkt. (jetzt ${pctx(v.debt || 0)}), Qualität +2.`]];
  box.innerHTML = `<div class="vspr" style="grid-template-columns:1fr">${cards.map(([k, n, d, fx]) => { const q = E.focusQuote(v, { op: k }), dis = (v.focus || 0) < q.f || (q.cost && v.cash < q.cost) || (k === 'audit' && busy('audit')) || (k === 'refactor' && !(v.debt > 0));
    return `<div><b style="font-size:14px;padding-right:22px">${n}</b>${tip(n, d, fx)}<span class="num">${q.f} Fokus${q.cost ? ` · ${fmtE(q.cost, 0)}` : ''}</span><small>${esc(fx)}</small><button class="btn sm ${dis ? 'ghost' : ''}" style="margin-top:6px" data-a="vtac" data-v="${k}" data-fc="${q.f}" ${dis ? 'disabled' : ''}>${k === 'audit' && busy('audit') ? 'Läuft' : 'Ausführen'}</button></div>`; }).join('')}</div>
    <p class="small fg2" style="margin:8px 0 0">Attacken auf Rivalen startest du links über das Profil eines Rivalen (2 Fokus).</p>`;
}
actions.vtac = el => fact({ op: el.dataset.v }, el);

/* ---------- Markt-Duell: TAM-Balken, Rivalen-Profile, gezielte Attacken ---------- */
const RIVC = ['var(--fg2)', 'var(--line2)', 'var(--mute)'];
function duelUpdate(v, u) {
  const T = E.segTAM(v), riv = v.rivals.map(id => E.I(id)).filter(Boolean), open = S.UI.vRiv;
  const seg = [[`${esc(v.name)}`, u.share, 'var(--up)'], ...riv.map((x, i) => [esc(x.name), (1 - u.share) * (v.w[x.id] || 0) * 0.6, RIVC[i % 3]])], rest = Math.max(0, 1 - seg.reduce((s, r) => s + r[1], 0));
  const fa = E.FOCUS.cost.attack;
  const rows = riv.map((x, i) => { const pr = E.rivalProfile(x), arc = E.ARCH[E.archetype(pr.k)], sh = (1 - u.share) * (v.w[x.id] || 0) * 0.6, isO = open === x.id;
    return `<button type="button" class="vriv" data-a="vriv" data-v="${x.id}" aria-expanded="${isO}"><span><span class="sw" style="background:${RIVC[i % 3]}"></span>${esc(x.name)} <small class="fg2">· ${esc(arc.name)}</small></span><b>${pctx(sh, 1)}${v.lost[x.id] ? ` <small class="up" style="font-weight:400">−${fmt(v.lost[x.id] * 100, 1)} Pp</small>` : ''}${earnTag(v, x)}</b></button>
      ${isO ? `<div class="vprof"><p class="small" style="margin:0 0 8px"><b>${esc(arc.name)}:</b> ${esc(arc.desc)}${v.sb && v.sb.calm.includes(x.id) ? ' <span class="up">Deine Beteiligung dämpft seine Angriffe.</span>' : ''}</p><div class="lines"><div><span>Aktie</span><b>${fmt(x.price, 2)} € <span class="${sc(E.chg(x))}" style="font-weight:400">${pctS(E.chg(x))}</span></b></div><div><span>Quartalsumsatz</span><b>${fmtBig(x.fin ? x.fin.rev : 0)} €</b></div></div>
        <div class="vspr" style="margin-top:10px">${Object.entries(CAMPAIGNS).map(([k, C]) => { const q = E.sprintQuote(v, 'attack', k), dis = (v.focus || 0) < fa || v.cash < q.cost;
          return `<div><b style="font-size:13px;padding-right:22px">${esc(C.name)}</b>${tip(C.name, C.desc, `Wirkt sofort nach Bestätigung. Erfolgschance ~${fmt(q.p * 100, 0)} % – bei Misserfolg halbe Wirkung.`)}<span class="num">${fa} Fokus · ${fmtE(q.cost, 0)} · ~${fmt(q.p * 100, 0)} %</span><button class="btn sm ghost" data-a="vatk" data-r="${x.id}" data-v="${k}" data-fc="${fa}" ${dis ? 'disabled' : ''}>Angreifen</button></div>`; }).join('')}</div>
        <button class="btn sm ghost" style="margin-top:10px" data-go="i-${x.id}">Zur Aktie ${esc(x.id)}</button></div>` : ''}`; }).join('');
  $('#v-duel').innerHTML = `<div class="lines"><div><span>Marktsegment (TAM)</span><b class="num">${big(T)}</b></div><div><span><b>${esc(v.name)}</b></span><b class="up num">${pctx(u.share, 2)}</b></div></div>
    <div class="vtam" role="img" aria-label="Marktanteile im Segment">${seg.map(r => `<i style="width:${Math.max(r[1] > 0 ? 0.6 : 0, r[1] * 100).toFixed(2)}%;background:${r[2]}" title="${r[0]}: ${pctx(r[1], 1)}"></i>`).join('')}<i style="width:${(rest * 100).toFixed(2)}%;background:var(--bg2)" title="Übrige Anbieter"></i></div>${rows}
    <p class="small fg2" style="margin:8px 0 0">Tippe auf einen Rivalen für sein Profil und gezielte Attacken. Gewonnene Anteile kosten ihn echten Umsatz in den nächsten Quartalszahlen.</p>`;
}
actions.vriv = el => { S.UI.vRiv = S.UI.vRiv === el.dataset.v ? null : el.dataset.v; duelUpdate(S.A.venture, E.unit(S.A.venture)); };
// Angreifen → bestätigen → wirkt sofort
actions.vatk = el => {
  const v = S.A.venture, sub = el.dataset.v, rival = el.dataset.r, C = CAMPAIGNS[sub], x = E.I(rival), q = E.sprintQuote(v, 'attack', sub); if (!C || !q) return;
  openReview({ title: `${C.name} gegen ${x ? x.name : rival}?`, sub: C.desc,
    lines: [['Fokus', String(E.FOCUS.cost.attack)], ['Erfolgschance', `~${fmt(q.p * 100, 0)} %`], ['Kosten aus der Firmenkasse', fmtE(q.cost, 0)]],
    warn: 'Wirkt sofort: Die Aktie des Rivalen gibt nach, die Kampagne wirkt rund zwei Quartale. Bei Misserfolg gibt es nur die halbe Wirkung.', confirm: 'Jetzt angreifen', doneTitle: 'Attacke ausgeführt',
    run: () => act({ type: 'vfocus', op: 'attack', sub, rival }, true) });
};

/* ---------- Inbox: Optionen mit Erklärbutton und Vorschau, Term-Sheet-Nachverhandlung ---------- */
function explain(v, it, o) {
  const u = E.unit(v), cash = Math.max(0, v.cash), d = it.data || {}, cto = !!(v.execs && v.execs.cto);
  const T = {
    vc: { hi: ['Shark-VC', 'Viel Kapital bei hoher Bewertung – mit hartem Wachstums-Covenant.', `Verfehlst du ${fmtE(d.tgt || 0, 0)} ARR in 4 Quartalen: 5 % Straf-Verwässerung an den Investor, Autorität −20, Down Round.`],
      lo: ['Smart-Money-VC', 'Weniger Geld, mehr Anteile abgeben – dafür Netzwerk und Kunden.', 'Sofort +8 % Kunden, zwei Quartale 10 % günstigere Kundengewinnung, nur ein weiches Ziel.'],
      no: ['Ablehnen', 'Bootstrapping: Du behältst alle Anteile und wächst aus eigener Kasse.', 'Die nächste Gelegenheit kommt, wenn die Kennzahlen wieder passen.'] },
    buyout: { accept: ['Verkaufen (Exit)', 'Dein Anteil wird sofort in bar ausgezahlt, das Startup gehört danach dem Käufer.', `Du erhältst ${fmtE((d.price || 0) * E.founderPct(v), 0)} und kannst neu gründen.`], reject: ['Ablehnen', 'Du bleibst unabhängig.', 'Der Weg zum eigenen Börsengang bleibt offen – mit Risiko.'] },
    pricewar: { match: ['Preiskampf mitgehen', 'Du senkst die Preise wie der Rivale.', `Marge: Umsatz je Kunde −10 % für 3 Quartale (≈ ${kE(v.arr * 0.1)} ARR) · Marktanteil: hält · PMF: unverändert.`],
      diff: ['Qualitäts-Konter via CTO', `Du antwortest mit Produkt statt Preis${cto ? ' – dein CTO verstärkt den Effekt' : ''}.`, `Kostet ~${kE(Math.max(1000, cash * 0.08))} · PMF +${cto ? 7 : 4} Punkte, Qualität +3 · Marktanteil: leichter Verlust möglich.`],
      hold: ['Nische verteidigen', 'Preise halten, auf treue Kernkunden setzen.', `Marge: unverändert · Marktanteil: −8 % Kunden sofort (≈ ${fmt(v.customers * 0.08, 0)}) · danach 3 Quartale 15 % weniger Kündigungen.`] },
    lobby: { counter: ['Gegenlobby', 'Eigene Lobbyarbeit in Berlin und Brüssel.', `Kostet 5 % der Kasse (~${kE(cash * 0.05)}) – dafür keine neuen Auflagen.`], wait: ['Abwarten', 'Kostet nichts.', 'Mit 50 % Wahrscheinlichkeit kommen Auflagen: 4 Quartale lang −4 Punkte Bruttomarge.'] },
    antitrust: { concede: ['Zugeständnisse', 'Du kommst der Behörde entgegen.', '4 Quartale gebremstes organisches Wachstum (−30 %), Preise −5 % und Auflagen auf die Marge – aber kein Risiko einer Strafe.'], fight: ['Vor Gericht kämpfen', 'Du lässt es auf einen Prozess ankommen.', `Prozesskosten 5 % der Kasse. 45 % Risiko: Strafe von 10 % des ARR (≈ ${kE(v.arr * 0.1)}) und 4 Quartale Preise −10 %. Sonst Freispruch.`] },
    grant: { yes: ['Zuschuss annehmen', 'Geld von der Förderbank – ohne Anteile abzugeben.', `+${kE(d.g || 0)} in die Firmenkasse. Höchstens vier Zuschüsse insgesamt.`], no: ['Ablehnen', 'Du verzichtest auf die Förderung.', 'Ein neues Angebot kommt frühestens in 4 Quartalen.'] },
    deal: { yes: ['Großkunde annehmen', 'Ein Konzern kauft in großem Stil – mit Rabatt.', `+${fmt(d.n || 0, 0)} Kunden sofort, aber 4 Quartale lang 7 % weniger Umsatz je Kunde.`], no: ['Ablehnen', 'Kein Rabatt, keine Sonderwünsche.', 'Es ändert sich nichts.'] },
    tariff: { move: ['Lieferkette verlagern', 'Eigene Fertigung in Europa.', `Einmalig ~${kE(Math.max(2000, v.arr * 0.15))}, danach treffen dich Zölle kaum noch.`], price: ['Preise erhöhen', 'Die Zölle werden an die Kunden weitergegeben.', 'Keine Kosten, aber 3 Quartale lang 15 % weniger Abschlüsse.'] },
    launch: { silent: ['Silent Beta', 'Leiser Start mit ausgewählten Kunden.', 'Sicher: +8 % Abschlüsse bis zum Board-Meeting.'], keynote: ['Keynote-Launch', 'Große Bühne, Presse, Live-Demo.', `Bei hoher Qualität +30 % Abschlüsse. Risiko eines Shitstorms: ~${fmt(80 * (v.debt || 0), 0)} % (steigt mit der Tech Debt).`] },
    crisis: Object.fromEntries((((E.CRISES[(it.data || {}).c] || { st: [] }).st[(it.data || {}).st] || { o: [] }).o).map(z => [z.k, [z.l, (E.CRISES[it.data.c] || {}).name || 'Krise', z.next ? `Kann eskalieren (Wahrscheinlichkeit ${fmt(z.next[2] * 100, 0)} %, in ${z.next[1]} Tagen).` : 'Beendet die Krise.']])),
    activist: { div: ['Sonderdividende', 'Gibt dem Aktivisten, was er will.', '3 % der Kasse gehen an alle Aktionäre, Kurs +4 %.'], cut: ['Sparprogramm', 'Effizienz auf mindestens 85 %.', 'Kurs +3 %, aber der Vertrieb wird schlanker.'], fight: ['Dagegenhalten', 'Du vertraust auf dein Board.', 'Mit Board-Mehrheit und Autorität ≥ 50: Kurs +1 %. Sonst −5 %.'] },
    analyst: { bold: ['Ambitioniert', 'Hohe Ziele verkünden.', 'Kurs jetzt +3 %, aber die Erwartung für die nächsten Zahlen steigt um 6 % – Miss-Risiko!'], cons: ['Vorsichtig', 'Erwartungen dämpfen.', 'Kurs −1 %, dafür liegt die Messlatte 5 % tiefer – Beat wahrscheinlicher.'], skip: ['Absagen', 'Keine Aussagen.', 'Nichts ändert sich.'] },
    lockup: { hold: ['Halteprogramm', 'Bonus fürs Halten der Aktien.', 'Kostet 1 % der Kasse, kein Kursdruck.'], orderly: ['Geordnete Platzierung', 'Banken verkaufen die Aktien gebündelt.', 'Kurs −3 %.'], none: ['Nichts tun', 'Jeder verkauft, wann er will.', 'Kurs −8 %.'] },
    release: { go: ['Standard-Launch', 'Je 2 Punkte auf Qualität, Skalierung und Hype, keine Reaktionen.', 'Solide, aber verschenkt Potenzial – „Launch planen“ holt mehr heraus.'] },
    bomb: { fix: ['Sofort beheben', 'Transparenz statt Risiko.', `Kostet ~${kE(d.c || 0)} und wirft die laufende Entwicklung 2 Schritte zurück.`], cover: ['Stillschweigend weitermachen', 'Das Wachstum läuft ungebremst weiter.', 'In 4–7 Wochen meldet sich mit 70 % Wahrscheinlichkeit ein Whistleblower: Bewertung −30 %, Board −20, Kündigungswelle – womöglich kurz vor dem Börsengang.'] },
    talent: { esop: ['0,6 % ESOP geben', 'Sie bleibt und das Tempo auch.', 'Dein Gründeranteil sinkt um 0,6 Punkte.'], let: ['Gehen lassen', 'Keine Verwässerung.', 'Drei Wochen lang 30 % langsamere Entwicklung.'] },
    partner: { yes: ['Kooperation annehmen', 'Ein Partner verkauft mit.', '+25 % Abschlüsse, aber 10 Punkte weniger Bruttomarge – zwei Quartale lang.'], no: ['Ablehnen', 'Volle Marge.', 'Es ändert sich nichts.'] },
    suit: { settle: ['Vergleich', 'Zahlen und weitermachen.', `Kostet ${kE(d.c || 0)}, kein weiteres Risiko.`], fight: ['Prozess führen', 'Du hältst dagegen.', `60 % Sieg. Bei Niederlage ${kE((d.c || 0) * 1.8)} und die Entwicklung wird 3 Schritte zurückgeworfen.`] },
    poach: { retain: ['Halteprämie', '0,5 % Anteile aus deinem Gründeranteil.', 'Die Führungskraft bleibt.'], let: ['Gehen lassen', 'Keine Verwässerung.', 'Die Position ist frei, Board −3.'] },
    bridge: { yes: ['Brückenfinanzierung annehmen', 'Bestandsinvestoren retten die Kasse.', `+${kE(d.amt || 0)}, du gibst ${fmt((d.dil || 0) * 100, 1)} % ab, Bewertung −15 %, Board −5. Nächste Brücke frühestens in 4 Quartalen.`], no: ['Ablehnen', 'Du suchst selbst nach Geld.', 'Bleibt die Kasse drei Quartale im Minus, ist das Startup insolvent.'] }
  };
  return (T[it.k] && T[it.k][o.k]) || [o.label, o.desc || '', ''];
}
function inboxUpdate(v) {
  const n = v.inbox.filter(i => i.opts).length; const h = $('#v-inbox-h'); if (h) h.innerHTML = `Entscheidungen${n ? ` <span class="pill warn">${n} offen</span>` : ''}`;
  const ib = $('#v-inbox'); if (!ib) return; const ik = v.inbox.map(i => i.id + ':' + (i.def ?? '')).join(',') + '|' + (v.focus || 0) + '|' + v.inbox.length; if (ib.dataset.k === ik) return; ib.dataset.k = ik; // nur bei Änderung neu bauen (Wischen bleibt flüssig)
  const old = ib.querySelector('.vdeck'), keep = old ? old.scrollLeft : 0;
  ib.innerHTML = v.inbox.length ? (v.inbox.length > 1 ? `<div class="vdeck-top"><span class="small fg2">${v.inbox.length} Entscheidungen · seitlich wischen</span><span class="vdeck-btns"><button class="btn xs ghost" data-a="vdeck" data-v="-1" aria-label="Vorherige Entscheidung">←</button><button class="btn xs ghost" data-a="vdeck" data-v="1" aria-label="Nächste Entscheidung">→</button></span></div>` : '') + `<div class="${v.inbox.length > 1 ? 'vdeck' : ''}" tabindex="${v.inbox.length > 1 ? 0 : -1}">` + v.inbox.map(it => `<div class="vdec"><b>${esc(it.title)}</b><p class="note" style="margin:4px 0 10px">${esc(it.text)}</p>
      ${it.opts ? `<div class="vopts">${it.opts.map(o => { const [t, d, fx] = explain(v, it, o);
        return `<div class="vopt" role="button" tabindex="0" data-a="vdec" data-id="${it.id}" data-v="${o.k}">${tip(t, d, fx)}<b>${esc(o.label)}</b>${o.desc ? `<small>${esc(o.desc)}</small>` : ''}${fx ? `<small>${esc(fx)}</small>` : ''}</div>`; }).join('')}</div>
      ${it.k === 'vc' || it.k === 'deal' ? `<div class="vbtns" style="justify-content:flex-start"><button class="btn sm" data-a="vnegopen" data-id="${it.id}" data-fc="${E.FOCUS.cost.neg}" ${(v.focus || 0) < E.FOCUS.cost.neg ? 'disabled' : ''}>In 3 Runden verhandeln · ${E.FOCUS.cost.neg} Fokus</button></div>` : ''}
      <p class="small fg2" style="margin:8px 0 0">Ohne Antwort gilt nach zwei Quartalen: ${esc(it.opts[it.def].label)}</p>` : `<button class="btn sm ghost" data-a="vdec" data-id="${it.id}" data-v="">Gelesen</button>`}</div>`).join('')
+ '</div>' : '<p class="note" style="margin:0">Keine offenen Entscheidungen. Das Tagesgeschäft läuft auf Autopilot.</p>';
  const dk = ib.querySelector('.vdeck'); if (dk && keep) dk.scrollLeft = keep;
}
actions.vdeck = el => { const dk = $('#v-inbox .vdeck'); if (dk) dk.scrollBy({ left: +el.dataset.v * dk.clientWidth, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); };
actions.vdec = el => act({ type: 'vdecide', id: +el.dataset.id, opt: el.dataset.v });

function fundUpdate(v) {
  const next = E.VC_ROUNDS.find(r => !v.rounds.includes(r.k));
  $('#v-fund').innerHTML = `<div class="lines"><div><span>Eingelegt</span><b class="num">${fmtE(v.invested, 0)}</b></div><div><span>Finanzierungsrunden</span><b>${v.rounds.length ? v.rounds.map(r => E.VC_ROUNDS.find(x => x.k === r).name).join(', ') : 'keine'}</b></div>
    ${next ? `<div><span>Nächste Runde (${next.name}) ${info('termsheet')}</span><b>${E.vm(v).trial ? 'nach Studienfortschritt' : `ab ${fmtE(next.arr * (E.vm(v).hyper ? 1 : 0.6), 0)} ARR`}</b></div>` : ''}
    <div><span>Board-Autorität ${info('mandate')}</span><b class="num ${(v.auth ?? 50) >= 60 ? 'up' : (v.auth ?? 50) < 40 ? 'dn' : ''}">${fmt(v.auth ?? 50, 0)} / 100</b></div>
    ${v.mand ? `<div><span>Board-Mandat</span><b class="amb">${fmtE(v.mand.arr, 0)} ARR bis Quartal ${v.mand.q + 1} · ${pctx(Math.min(1, v.arr / v.mand.arr))}</b></div>` : '<div><span>Board-Mandat</span><b class="fg2">keins</b></div>'}</div>
    <div class="row2" style="margin-top:10px"><label class="field"><span>Kapital einlegen ${info('credit')}</span><input class="inp" id="v-amt" inputmode="decimal" placeholder="z. B. 2.000"></label><span style="display:flex;align-items:flex-end"><button class="btn sm" data-a="vfund">Einlegen</button></span></div>${payoutHTML(v)}`;
}
// Ausschüttung aus der Firmenkasse (nur privates Startup)
function payoutHTML(v) {
  const P = E.payoutInfo(v); if (!P) return '';
  const others = P.f < 1 ? ` Die übrigen Gesellschafter (${pctx(1 - P.f, 1)}) erhalten im selben Verhältnis, die Kasse sinkt also um mehr als deine Auszahlung.` : '';
  return `<div class="row2" style="margin-top:10px"><label class="field"><span>Aus der Firmenkasse auszahlen ${tip('Ausschüttung', `Geld aus der Firmenkasse aufs Privatkonto. In der Kasse bleibt eine Reserve: offene Bankkredite, das verplante Quartalsbudget und zwei Quartale Fixkosten.${others}${v.capt.inv.length ? ' Mit Investoren im Board braucht es eine Mehrheit.' : ''}`, 'Mehr Geld für dich, kürzere Runway für die Firma.')}</span><input class="inp" id="v-draw" inputmode="decimal" placeholder="${P.max >= 100 ? 'bis ' + fmtE(Math.floor(P.max), 0) : 'nichts frei'}"></label><span style="display:flex;align-items:flex-end"><button class="btn sm ghost" data-a="vdraw" ${P.max >= 100 ? '' : 'disabled'}>Auszahlen</button></span></div>
    <p class="small fg2" style="margin:6px 0 0">Frei für dich: <b class="num">${fmtE(Math.floor(P.max), 0)}</b> · Reserve ${fmtE(P.reserve, 0)}${P.drawn > 0 ? ` · bisher ausgezahlt ${fmtE(P.drawn, 0)}` : ''}</p>`;
}
function capUpdate(v) {
  const rows = [['Du (Gründer)', v.capt.founder], ['Mitarbeiter (ESOP) ' + info('esop'), v.capt.esop], ...v.capt.inv.map(i => [`${esc(i.name)} · ${esc(i.round)} <small class="fg2">${i.pref === 'eff' ? '· will Effizienz' : '· will Wachstum'}</small>`, i.pct]), ...(v.capt.pl || []).map(h => [`${esc(h.name)} <small class="fg2">· Mitspieler</small>`, h.pct])].filter(r => r[1] > 0);
  const votes = Object.keys(E.MOVES).map(k => { const r = E.boardVote(v, k, v.age || 0), tot = r.yes + r.no || 1; return `<div class="vclk" style="padding:6px 0"><div class="t"><span style="font-size:13px">${esc(E.MOVES[k].name)}</span><small class="${r.ok ? 'up' : 'dn'}">${r.ok ? 'Mehrheit' : 'keine Mehrheit'}</small></div><div class="bar"><i class="${r.ok ? 'ok' : 'crit'}" style="width:${(r.yes / tot * 100).toFixed(0)}%"></i></div>${r.ok ? '' : `<button class="link" style="font-size:12px" data-a="vmemo" data-v="${k}" data-fc="1">Board-Memo schicken · 1 Fokus</button>`}</div>`; }).join('');
  $('#v-cap').innerHTML = `<div class="lines">${rows.map(([n, p]) => `<div><span>${n}</span><b class="num">${pctx(p, 1)}</b></div>`).join('')}</div><div class="meter" style="margin-top:8px;display:flex;overflow:hidden">${rows.map(([, p], i) => `<i style="width:${(p * 100).toFixed(1)}%;border-radius:0;background:${i === 0 ? 'var(--fg)' : i === 1 ? 'var(--fg2)' : 'var(--line2)'}"></i>`).join('')}</div>
    ${v.capt.inv.length ? `<p class="small fg2" style="margin:10px 0 4px">Board-Abstimmungen ${tip('Board-Abstimmungen', 'Große Züge brauchen eine Mehrheit. Du stimmst mit deinem Anteil plus Autorität, Investoren nach ihrer Präferenz.', 'Ein Board-Memo (1 Fokus) erhöht eine Woche lang die Zustimmung.')}</p>${votes}` : ''}
    ${v.ceoOff > (v.age || 0) ? `<div class="alert" style="margin-top:10px"><div class="t"><b>Als CEO abberufen</b>Noch ${v.ceoOff - (v.age || 0)} Tage führt ein Interims-CEO. Danach bekommst du eine zweite Chance.</div></div>` : ''}
    ${v.secWin && v.secWin.until >= (v.age || 0) ? secHTML(v) : ''}<p class="note" style="margin-top:8px">Verwässerung ${info('dilution')}: Jede Runde gibt Anteile ab – dafür wächst die Bewertung.</p>${vxCapHTML(v)}`;
}
const secHTML = v => { const p = S.UI.vSec ?? 0.05, q = E.secondaryQuote(v, p); return `<div class="vclk" style="border:1px solid var(--line2);border-radius:12px;padding:10px 12px;margin-top:10px"><div class="t"><b>Secondary-Verkauf ${tip('Secondary', 'Kurz nach einer Finanzierungsrunde kannst du bis zu 10 % deiner Anteile mit 20 % Abschlag an den neuen Investor verkaufen. Das Geld landet sofort auf deinem Konto.', 'Weniger Anteil, Autorität −5 – und das Board muss zustimmen.')}</b><small>noch ${v.secWin.until - (v.age || 0)} Tage</small></div>
  <label class="vsl"><span>Anteil deiner Aktien</span><input type="range" id="vsec-p" min="0.01" max="0.1" step="0.01" value="${p}"><b id="vsec-v">${pctx(p)}</b></label><div class="lines"><div><span>Du verkaufst</span><b>${pctx(q.share, 2)} der Firma</b></div><div><span>Geld aufs Konto</span><b class="up">${fmtE(q.cash, 0)}</b></div></div><div class="vbtns"><button class="btn sm" data-a="vsec">Verkaufen</button></div></div>`; };
inputs['vsec-p'] = el => { S.UI.vSec = +el.value; const v = S.A.venture, q = E.secondaryQuote(v, +el.value); $('#vsec-v').textContent = pctx(+el.value); el.closest('.vclk').querySelector('.lines').innerHTML = `<div><span>Du verkaufst</span><b>${pctx(q.share, 2)} der Firma</b></div><div><span>Geld aufs Konto</span><b class="up">${fmtE(q.cash, 0)}</b></div>`; };
actions.vsec = () => act({ type: 'vsec', p: S.UI.vSec ?? 0.05 });
actions.vmemo = el => act({ type: 'vmemo', m: el.dataset.v });
/* ---------- Führungsteam: Einstellung als Verhandlung (Gehalt ↔ Mitarbeiteranteile) ---------- */
function execUpdate(v) {
  const pay = EXEC_PAY[Math.min(v.stage, 3)];
  $('#v-exec').innerHTML = Object.entries(EXECS).map(([role, R]) => { const e = v.execs[role], a = e && R.a.find(x => x.k === e.k), mix = e ? (e.mix ?? (e.esop ? 1 : 0)) : 0;
    return `<div style="padding:10px 0;border-bottom:1px solid var(--line)"><span class="label">${esc(R.name)}</span>${a ? `<div style="display:flex;justify-content:space-between;gap:8px;align-items:center"><span><b>${esc(a.name)}</b><small class="fg2" style="display:block">${esc(a.desc)} · ${mix < 1 ? `${fmtE(pay * a.pay * (1 - mix), 0)} / Quartal` : ''}${mix > 0 && mix < 1 ? ' + ' : ''}${mix > 0 ? `${fmt(EXEC_ESOP * mix * 100, 1)} % ESOP` : ''}</small></span><button class="btn sm ghost" data-a="vfire" data-v="${role}">Entlassen</button></div>`
      : `<div class="stack" style="gap:6px;margin-top:4px">${R.a.map(x => `<div style="display:flex;gap:8px;align-items:center"><span style="flex:1;min-width:0"><b style="font-weight:500">${esc(x.name)}</b> ${tip(x.name, x.desc, role === 'cfo' ? `Prognose-Genauigkeit: Abweichung ${x.k === 'eff' ? '−60 %' : '−50 %'}.` : '')}<small class="fg2" style="display:block">${esc(x.desc)}</small></span><button class="btn sm ghost" data-a="vhire" data-r="${role}" data-v="${x.k}" data-fc="${E.FOCUS.cost.neg}">Verhandeln · ${E.FOCUS.cost.neg} Fokus</button></div>`).join('')}</div>`}</div>`; }).join('');
}
/* ---------- 3-Runden-Verhandlung: Balken für Interesse, Geduld, Stress; Züge rechnen lokal, Abschluss = 1 Request ---------- */
function openNeg(kind, title, sub, ctxExtra, seedSalt, terms, send) {
  const v = S.A.venture, ctx = Object.assign(E.negCtx(v), ctxExtra || {}), seed = E.negSeed(v, seedSalt), N = { moves: [] }, MV = E.NEG_MOVES[kind];
  const st = () => E.negPlay(kind, ctx, seed, N.moves);
  const nb = (n, val, col, txt) => `<div class="nb"><span>${n}</span><span class="bar"><i style="width:${Math.max(0, Math.min(100, val)).toFixed(0)}%;background:${col}"></i></span><b>${txt}</b></div>`;
  const body = () => { const S0 = st(); return `${nb('Interesse', S0.int, 'var(--up)', fmt(S0.int, 0))}${nb('Geduld', S0.pat / 3 * 100, 'var(--fg)', `${Math.max(0, S0.pat)}/3`)}${nb('Stress', S0.str, 'var(--dn)', fmt(S0.str, 0))}
    <div class="att">${esc(S0.att)}${S0.done ? ` · <b class="${S0.ok ? 'up' : 'dn'}">${S0.ok ? 'Einigung möglich' : esc(S0.why || 'kein Abschluss')}</b>` : ` · Runde ${S0.r + 1} von 3`}</div>
    ${N.moves.length ? `<div class="hist">Bisher: ${N.moves.map(m => esc(MV[m])).join(' → ')}</div>` : ''}
    <div class="mv">${Object.entries(MV).filter(([k]) => k !== 'fix').map(([k, l]) => `<button class="btn sm ghost" data-a="nmv" data-v="${k}" ${S0.done ? 'disabled' : ''}>${esc(l)}</button>`).join('')}</div>`; };
  actions.nmv = el => { N.moves.push(el.dataset.v); const b = $('#sh-neg'); if (b) b.innerHTML = body(); refreshReview(); };
  openReview({ title, sub, body: `<div class="vneg" id="sh-neg">${body()}</div>`, lines: () => terms(st()), totalLast: false,
    warn: () => { const S0 = st(); return S0.done && !S0.ok ? 'So kommt kein Abschluss zustande – der Fokus-Punkt ist trotzdem verbraucht.' : 'Die Gegenseite reagiert auf jeden Zug. „Abschließen“ sendet das Ergebnis – der Server spielt die Züge mit demselben Ausgang nach.'; },
    confirm: 'Abschließen', run: () => send(N.moves) });
}
actions.vnegopen = el => {
  const v = S.A.venture, it = v.inbox.find(i => i.id === +el.dataset.id); if (!it) return;
  if (it.k === 'vc') openNeg('vc', it.title, esc(it.data.inv), {}, it.id, S0 => { const T = E.negTermsOf('vc', S0, it.data); return [['Bewertung vor Geld', fmtE(T.pre, 0)], ['Frisches Kapital', fmtE(T.raise, 0)], ['Verwässerung', pctx(T.dil, 1), 'dilution'], ['Board-Mandat (4 Quartale)', `${fmtE(T.tgt, 0)} ARR`, 'mandate']]; }, moves => act({ type: 'vdecide', id: it.id, opt: 'neg', moves }, true));
  else openNeg('deal', it.title, 'Enterprise-Großdeal', {}, it.id, S0 => { const T = E.negTermsOf('deal', S0, it.data); return [['Neue Kunden', fmt(T.n, 0)], ['Rabatt', pctx(T.disc)], ['Laufzeit-Bindung', T.lock ? 'ja – weniger Kündigungen' : 'nein']]; }, moves => act({ type: 'vdecide', id: it.id, opt: 'neg', moves }, true));
};
actions.vhire = el => {
  const v = S.A.venture, role = el.dataset.r, R = EXECS[role], a = R.a.find(x => x.k === el.dataset.v), pay = EXEC_PAY[Math.min(v.stage, 3)] * a.pay;
  if ((v.focus || 0) < E.FOCUS.cost.neg) { S.toast(`Eine Verhandlung kostet ${E.FOCUS.cost.neg} Fokus.`, 'dn'); return; }
  openNeg('exec', `${a.name} als ${R.name}`, esc(a.desc), { rival: E.execRival(v) }, E.hashS(role + a.k), S0 => { const T = E.negTermsOf('exec', S0), w = JSON.parse(JSON.stringify(v)); w.execs = Object.assign({}, w.execs, { [role]: { k: a.k, mix: T.mix, pf: T.pay } });
    const rw0 = E.runway(v), rw1 = E.runway(w); return [['Gehalt je Quartal', fmtE(pay * T.pay * (1 - T.mix), 0)], ['Mitarbeiteranteile', fmt(EXEC_ESOP * T.mix * 100, 1) + ' %', 'esop'], ['Runway', `${isFinite(rw0) ? fmt(rw0, 1) : '∞'} → ${isFinite(rw1) ? fmt(rw1, 1) : '∞'} Monate`], ...(role === 'cfo' ? [['Prognose-Genauigkeit', `±${fmt(E.confBand(v) * 100, 0)} % → ±${fmt(E.confBand(w) * 100, 0)} %`, 'fcconf']] : [])]; },
    moves => act({ type: 'vexec', role, k: a.k, moves }, true));
};
actions.vfire = el => act({ type: 'vfire', role: el.dataset.v });
function ipoUpdate(v) {
  const sec = $('#v-ipo-sec'); sec.hidden = v.stage < 3; if (sec.hidden) return;
  const U = S.UI, band = U.vBand || 'fair', float = U.vFloat ?? 0.25, lock = U.vLock ?? 60, q = E.vIpoQuote(v, E.BANDS[band].disc, float);
  const busy = document.activeElement && sec.contains(document.activeElement) && document.activeElement.tagName === 'INPUT';
  if (busy) { $('#v-ipo-prev').innerHTML = ipoLines(q, float); return; }
  const ix = E.M.inst.WELTIX, mkt = ix && ix.cD && ix.cD.length > 20 ? ix.price / ix.cD[ix.cD.length - 20][4] - 1 : 0, dem = E.bookDemand({ pmf: v.pmf, auth: v.auth, mkt, hype: 0.03 * Math.min(5, (v.rel && v.rel.n) || 0) });
  $('#v-ipo').innerHTML = `<p class="note" style="margin:0 0 8px">${esc(v.name)} ist börsenreif. Erwartete Nachfrage der Investoren: <b>${dem >= 1.1 ? 'stark' : dem >= 0.9 ? 'ordentlich' : 'schwach'}</b> (PMF, Autorität, Launches, Marktlage).</p>
    <div class="vopts">${Object.entries(E.BANDS).map(([k, B]) => `<div class="vopt ${band === k ? 'on' : ''}" role="button" tabindex="0" data-a="vband" data-v="${k}">${tip(B.name, B.desc, k === 'aggr' ? 'Bei schwacher Nachfrage: Teil-Zeichnung, weniger Erlös und Kurssturz am ersten Tag.' : '')}<b>${B.name}</b><small>${B.disc >= 0 ? `${fmt(B.disc * 100, 0)} % Abschlag` : `${fmt(-B.disc * 100, 0)} % Aufschlag`}</small><small>${esc(B.desc)}</small></div>`).join('')}</div>
    <label class="field" style="margin-top:10px"><span>Free Float (neue Aktien): <b id="v-fv">${pctx(float)}</b></span><input type="range" id="v-float" min="15" max="40" value="${Math.round(float * 100)}"></label>
    <div><span class="label">Lock-up ${info('lockup')}</span><div class="seg" style="margin-top:6px">${[30, 60, 90].map(d => `<button data-a="vlock" data-v="${d}" class="${lock === d ? 'on' : ''}">${d} Tage</button>`).join('')}</div></div>
    <div class="lines" id="v-ipo-prev" style="margin-top:10px">${ipoLines(q, float)}</div><button class="btn" style="margin-top:10px" data-a="vipo">Bookbuilding starten</button>`;
}
actions.vband = el => { S.UI.vBand = el.dataset.v; ipoUpdate(S.A.venture); };
const ipoLines = (q) => `<div><span>Emissionspreis</span><b>${fmt(q.P, 2)} €</b></div><div><span>Börsenwert</span><b>${fmtE(q.P * q.shares, 0)}</b></div><div><span>Erlös für die Firmenkasse</span><b>${fmtE(q.raise, 0)}</b></div><div><span>Deine Aktien</span><b>${fmtE(q.after, 0)}</b></div><div><span>Neubewertung im Nettovermögen ${info('liqdisc')}</span><b class="${sc(q.reval)}">${signE(q.reval, 0)}</b></div>`;
function ipoRefresh() { const U = S.UI; U.vFloat = +$('#v-float').value / 100; $('#v-fv').textContent = pctx(U.vFloat); $('#v-ipo-prev').innerHTML = ipoLines(E.vIpoQuote(S.A.venture, E.BANDS[U.vBand || 'fair'].disc, U.vFloat)); }
inputs['v-float'] = ipoRefresh;

/* ---------- Gründung ---------- */
function foundHTML(v) {
  const prev = v ? (v.status === 'failed' ? `<div class="alert" style="margin-bottom:16px"><div class="t"><b>${esc(v.name)} ist insolvent</b>Die Beteiligung ist verloren, Schulden bleiben dir nicht. Gründe neu – mit dem Wissen von heute.</div></div>` : `<div class="alert amb" style="margin-bottom:16px"><div class="t"><b>${esc(v.name)} wurde verkauft</b>Exit für ${fmtE(v.exitPrice || 0, 0)} – dein Anteil: ${fmtE(v.exitMine || 0, 0)}.</div></div>`) : '';
  return `<div class="stack" style="gap:16px"><div><h1 class="h1">Ventures</h1><p class="lead" style="margin:6px 0 0">Gründe dein eigenes Startup, kämpfe um Marktanteile gegen die Börsenkonzerne und bring es an die Börse. Den Rest deines Geldes handelst du parallel weiter.</p></div>${prev}
    <div class="mgrid" id="v-models"></div>
    <div class="grid2"><div class="stack"><div class="row2"><label class="field"><span>Name deines Startups</span><input class="inp" id="v-name" maxlength="28" placeholder="z. B. Nimbus AI"></label><label class="field"><span>Startkapital (ab ${fmtE(VENTURE_MIN, 0)})</span><input class="inp" id="v-start" inputmode="decimal" value="4000"></label></div>
      <div class="lines" id="v-fprev"></div><button class="btn" data-a="vfound">Gründung prüfen</button></div>
      <aside><p class="note">Im Nettovermögen zählt dein Startup mit Abschlag ${info('liqdisc')}: 60 % in der Garage, 75 % in der Traction-Phase, 85 % im Scale-Up – erst nach dem Börsengang voll. Empfehlung: 3.000–5.000 € gründen, den Rest weiter an der Börse anlegen.</p></aside></div></div>`;
}
// Typische Dauer bis zur Börsenreife bei gutem Spiel (Simulation, Handelstage in Echtzeit)
const ROAD = { b2c: 'schnell, ca. 3–4 Monate', fintech: 'schnell, ca. 3–4 Monate', saas: 'mittel, ca. 4–5 Monate', deeptech: 'länger, ca. 5–7 Monate', cleantech: 'lang, ca. 6–8 Monate', biotech: 'lang und riskant, ca. 7–10 Monate' };
function foundUpdate() {
  const sel = S.UI.vModel || 'saas';
  $('#v-models').innerHTML = Object.entries(BIZ_MODELS).map(([k, m]) => `<div style="cursor:pointer;${sel === k ? 'outline:2px solid var(--fg);outline-offset:-2px;border-radius:10px;padding-left:12px' : ''}" data-a="vmodel" data-v="${k}" role="button" tabindex="0" aria-pressed="${sel === k}">
      <span class="label">${esc(SECTORS[m.sector])} · <span class="pill ${m.hyper ? 'ok' : 'n'}">${m.hyper ? 'Hyperscaling möglich' : 'wächst über CapEx'}</span></span><b style="font-size:16px">${esc(m.name)}</b><span class="small fg2">${esc(m.sub)}</span>
      <span class="small" style="margin-top:6px"><span class="up">+</span> ${esc(m.pro)}</span><span class="small"><span class="dn">−</span> ${esc(m.con)}</span><span class="small fg2" style="margin-top:4px">${esc(m.why)}</span>
      <span class="small" style="margin-top:4px">Weg zur Börse: <b>${ROAD[k] || ''}</b></span><span class="small fg2" style="margin-top:4px">Gegner: ${E.rivalsOf(m.sector).map(x => esc(x.name)).join(', ')}</span></div>`).join('');
  const amt = parseNum(($('#v-start') || {}).value), av = E.availCash(S.A, undefined, true);
  if ($('#v-fprev')) $('#v-fprev').innerHTML = `<div><span>Verfügbares Guthaben</span><b>${fmtE(av, 0)}</b></div><div><span>Bleibt zum Handeln</span><b class="${av - amt < 0 ? 'dn' : ''}">${fmtE(av - (amt || 0), 0)}</b></div><div><span>Anrechnung im Nettovermögen anfangs</span><b>${fmtE((amt || 0) * 0.6, 0)} (60 %)</b></div>`;
}
inputs['v-start'] = () => foundUpdate();
actions.vmodel = el => { S.UI.vModel = el.dataset.v; foundUpdate(); };
actions.vfound = () => {
  const model = S.UI.vModel || 'saas', m = BIZ_MODELS[model], name = ($('#v-name').value || '').trim(), amt = parseNum($('#v-start').value);
  if (name.length < 2) { S.toast('Bitte gib deinem Startup einen Namen.', 'dn'); return; }
  const reset = S.A.venture ? () => act({ type: 'vreset' }, true) : () => Promise.resolve({ ok: true });
  openReview({ title: `${name} gründen`, lines: [['Geschäftsmodell', esc(m.name)], ['Hyperscaling', m.hyper ? 'möglich' : 'nein – Wachstum über Kapazität'], ['Startkapital', fmtE(amt, 0)], ['Anfangs im Nettovermögen', fmtE(amt * 0.6, 0) + ' (60 %)']], warn: `Das Geld wandert vom Verrechnungskonto in die Firmenkasse. Bis zum Börsengang ist es nicht frei verfügbar. ${m.why}`, confirm: 'Gründen', run: async () => { const r = await reset(); if (!r.ok) return r; return act({ type: 'vfound', model, name, amt }, true); } });
};

/* ---------- Aktionen im laufenden Betrieb ---------- */
actions.vdraw = () => { const v = S.A.venture, P = E.payoutInfo(v); if (!P) return; let amt = parseNum($('#v-draw').value); if (!(amt > 0)) { S.toast('Bitte einen Betrag eingeben.', 'dn'); return; }
  if (amt > P.max) { S.toast(`Höchstens ${fmtE(Math.floor(P.max), 0)} möglich.`, 'dn'); return; }
  const out = amt / P.f, w = Object.assign({}, v, { cash: v.cash - out }), rw0 = E.runway(v), rw1 = E.runway(w), H = E.ownerHold && E.ownerHold(S.A, 'v');
  openReview({ title: 'Aus der Firmenkasse auszahlen', lines: [[H ? `Auszahlung an ${esc(H.name)}` : 'Auszahlung an dich', fmtE(amt, 0)], ...(P.f < 1 ? [['An die übrigen Gesellschafter', fmtE(out - amt, 0)]] : []), ['Firmenkasse', `${fmtE(v.cash, 0)} → ${fmtE(v.cash - out, 0)}`], ['Runway', `${isFinite(rw0) ? fmt(rw0, 1) : '∞'} → ${isFinite(rw1) ? fmt(rw1, 1) : '∞'} Monate`]],
    warn: 'Weniger Kasse heißt weniger Budget für Vertrieb und F&E ab dem nächsten Board-Meeting.' + (v.capt.inv.length ? ' Die Investoren stimmen darüber ab.' : ''), confirm: 'Auszahlen', run: () => act({ type: 'vdraw', amt }, true) }); };
actions.vfund = () => { const amt = parseNum($('#v-amt').value); if (!(amt > 0)) { S.toast('Bitte einen Betrag eingeben.', 'dn'); return; } const own = Math.max(0, S.A.cash); openReview({ title: 'Kapital einlegen', lines: [['Betrag', fmtE(amt, 0)], ['Aus Guthaben', fmtE(Math.min(own, amt), 0)], ['Über Wertpapierkredit', fmtE(Math.max(0, amt - own), 0)]], warn: amt > own ? 'Ein Teil wird über deinen Wertpapierkredit finanziert. Fallen deine Aktien, droht ein Margin Call.' : 'Keine Verwässerung – du behältst alle Anteile.', confirm: 'Einlegen', run: () => act({ type: 'vfund', amt }, true) }); };
actions.vlock = el => { S.UI.vLock = +el.dataset.v; el.parentElement.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === el)); };
actions.vipo = () => { const v = S.A.venture, U = S.UI, band = U.vBand || 'fair', B = E.BANDS[band], float = U.vFloat ?? 0.25, lock = U.vLock ?? 60, q = E.vIpoQuote(v, B.disc, float);
  openReview({ title: `Bookbuilding ${v.name}`, lines: [['Preisspanne', B.name], ['Emissionspreis', fmt(q.P, 2) + ' €'], ['Free Float', pctx(float)], ['Lock-up', lock + ' Tage'], ['Erlös bei voller Zeichnung', fmtE(q.raise, 0)], ['Deine Aktien zum Emissionspreis', fmtE(q.after, 0)]], warn: `${B.desc} Danach ist dein Unternehmen eine normale Aktie mit Chart, Quartalszahlen und Beleihung (55 %). Während des Lock-ups kannst du nicht verkaufen.`, confirm: 'Börsenglocke läuten', run: () => act({ type: 'vipo', band, float, lock }, true) }); };

// Fortschritt-Chips in der Ventures-Kennfarbe: nur vorhandene Felder, keine Server-Anfrage
function vchips(v) {
  const c = [];
  if (v.status === 'public_listed') c.push(['Börsennotiert', v.listedId]);
  if (v.cap) c.push(['Fabrik', `Stufe ${v.cap.level}`]);
  if (v.rel && v.rel.n) c.push(['Launches', v.rel.n]);
  if ((v.rounds || []).length) c.push(['Runden', v.rounds.length]);
  return c.length ? `<div class="vchips">${c.map(([k, x]) => `<span class="vchip">${k} <b>${esc(String(x))}</b></span>`).join('')}</div>` : '';
}
/* ---------- Nach dem Börsengang: CEO mit Guidance-Risiko ---------- */
function ceoHTML(v) {
  return `<div class="grid2"><div class="stack" style="gap:0"><div id="c-head"></div>
    <section class="sec"><h2>Nächste Quartalszahlen ${info('beatmiss')}</h2><div id="c-guid"></div></section>
    <section class="sec"><h2>Geschäft</h2><div class="lines" id="c-biz"></div></section>
    <section class="sec"><h2>Fokus & Projekte ${info('focustree')}</h2><div id="c-foc"></div><div id="v-clk" style="margin-top:10px"></div></section>
    <section class="sec"><h2>Deep Work · Lastspitze ${info('deepwork')}</h2><div id="v-dw"></div></section>
    <section class="sec"><h2>Heute zu tun ${info('todo')}</h2><div id="v-todo"></div></section>
    <section class="sec"><h2>Wochen-Agenda ${info('okr')}</h2><div id="v-okr"></div></section>
    <section class="sec"><h2>Nächster Launch ${info('release')}</h2><div id="v-rel"></div></section>
    <section class="sec"><h2>Gerüchteküche ${info('rumor')}</h2><div id="v-leak"></div></section>
    <section class="sec"><h2>Firmen-Ticker</h2><ul class="vtick" id="v-tick"></ul></section>
  </div><aside class="stack"><section class="sec" style="border-top:0;padding-top:0"><h2>Product-Market Fit ${info('pmf')}</h2><div id="v-pmf"></div></section><section class="sec"><h2>Kapital an Aktionäre</h2><div id="c-cap"></div></section>
    <section class="sec"><h2 id="v-inbox-h">Entscheidungen</h2><div id="v-inbox"></div></section>
    <section class="sec"><h2>Marktgröße & Durchbruch ${info('breakout')}</h2><div id="v-cat"></div></section>
    <section class="sec"><h2>Expansion ${info('expand')}</h2><div id="v-exp"></div></section>
    ${v.cap ? `<section class="sec"><h2>Kapazität ${info('capex')}</h2><div id="c-capx"></div></section>` : ''}</aside></div>
  <section class="sec"><h2>Fokusbaum ${info('focustree')}</h2><div id="v-tree"></div></section>`;
}
// Quartalsprognose der gelisteten Firma: bisher verbucht + Vorschau bis zum Berichtstermin, Streuung wie im Startup
function ceoFc(v, x) {
  const days = Math.max(1, Math.round((x.fin.next - E.M.t) / 864e5)), f = E.forecast(v, {}, days), u = E.unit(v);
  const sRev = Math.max(1, (f.qrev - v.cur.rev) * f.band / 2), eps = f.qebit * 0.75 / x.shares, sEps = Math.max(1e-6, sRev * u.gm * 0.75 / x.shares);
  return { days, rev: f.qrev, eps, sRev, sEps, band: f.band };
}
function ceoUpdate(v) {
  const x = E.I(v.listedId); if (!x) return; const p = S.A.pos[x.id], u = E.unit(v);
  $('#c-head').innerHTML = `<span class="label">CEO · börsennotiert als ${esc(x.id)}</span><h1 class="h1" style="margin:2px 0 12px">${esc(v.name)}</h1>${vchips(v)}
    <div class="figs"><div><span class="label">Aktienkurs</span><b class="num">${fmt(x.price, 2)} €</b><span class="small ${sc(E.chg(x))}">${pctS(E.chg(x))} heute</span></div><div><span class="label">Börsenwert</span><b class="num">${big(x.price * x.shares)}</b><span class="small fg2">${fmt(x.shares / 1e6, 1)} Mio. Aktien</span></div>
      <div><span class="label">Deine Aktien</span><b class="num">${p ? big(p.qty * x.price) : '–'}</b><span class="small fg2">${p ? pctx(p.qty / x.shares, 1) : ''}${p && p.lock > E.M.t ? ` · Lock-up bis ${E.fDate(p.lock)}` : ''}</span></div><div><span class="label">Firmenkasse</span><b class="num">${big(v.cash)}</b></div></div>
    <div class="btns" style="margin-top:12px"><button class="btn sm ghost" data-go="i-${x.id}">Zur Aktie (Chart, Zahlen, Stop-Orders)</button></div>`;
  const busy = document.activeElement && ['c-buf', 'c-bb', 'c-dv'].includes(document.activeElement.id);
  if (!busy) {
    $('#c-guid').innerHTML = `<div class="lines"><div><span>Termin</span><b>${E.fDate(x.fin.next, true)}</b></div>${v.guid ? `<div><span>Deine Guidance</span><b class="num">${fmtBig(v.guid.rev)} € · ${fmt(v.guid.eps, 3)} € je Aktie</b></div>` : '<div><span>Deine Guidance</span><b class="amb">noch keine – es zählt die Analystenerwartung</b></div>'}</div>
      <label class="vsl" style="margin-top:10px"><span>Sicherheitspuffer ${tip('Sicherheitspuffer', 'Wie weit deine Guidance unter der Basisprognose liegt.', 'Mehr Puffer = höhere Chance auf einen Earnings Beat. Ohne Puffer oder darüber droht ein Miss mit Kursrücksetzer.')}</span><input type="range" id="c-buf" min="-10" max="20" step="1" value="${S.UI.cBuf ?? 5}" aria-label="Sicherheitspuffer"><b id="c-buf-v">${fmt(S.UI.cBuf ?? 5, 0)} %</b></label>
      <div class="lines" id="c-gl"></div>
      <div class="vbtns"><button class="btn sm" data-a="cguid">Guidance veröffentlichen</button></div>`;
    $('#c-cap').innerHTML = `<label class="field"><span>Aktienrückkauf aus der Firmenkasse</span><input class="inp" id="c-bb" inputmode="decimal" placeholder="Betrag"></label><button class="btn sm ghost" style="margin-top:6px" data-a="cbb">Zurückkaufen</button>
      <label class="field" style="margin-top:12px"><span>Sonderdividende</span><input class="inp" id="c-dv" inputmode="decimal" placeholder="Betrag"></label><button class="btn sm ghost" style="margin-top:6px" data-a="cdv">Ausschütten</button>
      <p class="note" style="margin-top:10px">Rivalen übernehmen: Kaufe 5 % an der Börse und gib in der Detailansicht ein Übernahmeangebot ab.</p>`;
  }
  guidLines(v, x);
  $('#c-biz').innerHTML = `<div><span>ARR</span><b class="num">${fmtE(v.arr, 0)}</b></div><div><span>Kunden</span><b class="num">${fmt(v.customers, 0)}</b></div><div><span>Marktanteil</span><b class="num">${pctx(u.share, 1)}</b></div><div><span>LTV / CAC</span><b class="num">${fmt(u.ratio, 1)}</b></div><div><span>Bruttomarge</span><b class="num">${pctx(u.gm)}</b></div>${v.cap ? `<div><span>Kunden / Kapazität</span><b class="num">${fmt(v.customers, 0)} / ${fmt(E.capacity(v), 0)}</b></div>` : ''}`;
  capxUpdate(v);
  { const fb = $('#c-foc'); if (fb) fb.innerHTML = focusBar(v); } clocksUpdate(v); treeUpdate(v); // Fokusbaum läuft als AG weiter
  inboxUpdate(v); tickUpdate(v); todoUpdate(v); dwUpdate(v); okrUpdate(v); relUpdate(v); leakUpdate(v); catUpdate(v); expUpdate(v);
}
// Fabrik-Bauplatz: jede Kapazitätsstufe ein Grundstück. Gebaut = gefüllt, im Bau = Füllstand nach Baufortschritt, geplant = gestrichelt.
// Nur Markup aus vorhandenen Feldern (Stufe, Bau-Uhr); der Füllstand ändert sich höchstens einmal je Takt.
const FAB = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M2 21V10l6 3V10l6 3V6h3V3h3v18z"/></svg>';
export function lotsHTML(v, plan) {
  if (!v.cap) return ''; const L = v.cap.level, ck = (v.clk || []).find(c => c.k === 'cap'), b = v.cap.building;
  const prog = b ? (ck && ck.S > 0 ? Math.min(1, Math.max(0.04, ck.s / ck.S)) : 0.5) : 0, n = Math.max(6, L + (b ? 1 : 0) + 2);
  const per = l => E.capacity(v) / (L * Math.pow(1.6, L - 1)) * l * Math.pow(1.6, l - 1);
  const cells = Array.from({ length: n }, (_, i) => {
    const l = i + 1, on = l <= L, bld = b && l === L + 1, pl = !b && plan && l === L + 1, cls = on ? 'on' : bld ? 'bld' : pl ? 'plan' : '';
    const t = on ? `Stufe ${l} gebaut` : bld ? `Stufe ${l} im Bau (${Math.round(prog * 100)} %)` : pl ? `Stufe ${l} geplant` : `Stufe ${l} frei`;
    return `<li class="lot ${cls}" title="${t} · ${fmt(per(l), 0)} Kunden"><span class="lf"${bld ? ` style="transform:scaleY(${prog.toFixed(3)})"` : ''}></span>${on || bld || pl ? FAB : ''}<span class="ln">${l}</span><span class="sr">${t}</span></li>`;
  }).join('');
  const cap = E.capacity(v), use = cap > 0 && isFinite(cap) ? Math.min(1, v.customers / cap) : 0;
  return `<div class="fab"><ul class="lots" aria-label="Fabrik-Bauplatz">${cells}</ul><div class="fab-use"><span>Auslastung <b class="num ${use >= 0.85 ? 'amb' : ''}">${pctx(use)}</b></span><i style="--u:${use.toFixed(3)}"></i><span class="num fg2">${fmt(v.customers, 0)} / ${fmt(cap, 0)}</span></div></div>`;
}
// Kapazitätsausbau nach dem Börsengang (Fabriken, Anlagen, Labore): feste Bauzeit statt Board-Periode
function capxUpdate(v) {
  const box = $('#c-capx'); if (!box || !v.cap) return; const cap = E.capacity(v), cost = E.capCost(v), ck = (v.clk || []).find(c => c.k === 'cap');
  const left = ck ? Math.max(0, Math.ceil(ck.S - ck.s)) : 0, use = cap > 0 ? Math.min(1, v.customers / cap) : 0;
  box.innerHTML = `${lotsHTML(v, true)}<div class="lines"><div><span>Stufe</span><b class="num">${v.cap.level}</b></div><div><span>Auslastung</span><b class="num ${use >= 0.85 ? 'amb' : ''}">${pctx(use)}</b></div>
    <div><span>Ausbau</span><b class="num">${fmtE(cost, 0)} einmalig · +${fmtE(cost * 0.05, 0)} je Quartal</b></div><div><span>Bauzeit</span><b>${v.cap.building ? `läuft – noch ${left} Tag${left === 1 ? '' : 'e'}` : `${E.CAP_DAYS_LISTED} Tage`}</b></div></div>
    <div class="vbtns"><button class="btn sm" data-a="cvcap" ${v.cap.building || v.cash < cost ? 'disabled' : ''}>${v.cap.building ? 'Ausbau läuft' : v.cash < cost ? 'Firmenkasse reicht nicht' : 'Kapazität ausbauen'}</button></div>`;
}
actions.cvcap = () => { const v = S.A.venture; if (!v || !v.cap) return; const cost = E.capCost(v);
  openReview({ title: 'Kapazität ausbauen', lines: [['Kosten', fmtE(cost, 0)], ['Laufende Kosten', fmtE(cost * 0.05, 0) + ' je Quartal'], ['Bauzeit', E.CAP_DAYS_LISTED + ' Tage'], ['Danach', `Stufe ${v.cap.level + 1}`]], warn: 'Das Geld kommt aus der Firmenkasse. Mehr Kapazität lohnt sich, wenn die Auslastung hoch ist.', confirm: 'Ausbauen', run: () => act({ type: 'vcap' }, true) }); };
function guidLines(v, x) {
  const box = $('#c-gl'); if (!box) return; const g = ceoFc(v, x), buf = (S.UI.cBuf ?? 5) / 100, rev = g.rev * (1 - buf), eps = g.eps - Math.abs(g.eps) * buf * 1.5 - (g.eps < 0 ? 0 : 0);
  const pBeat = phi((g.eps - eps) / g.sEps - 0.02 * Math.abs(g.eps) / g.sEps), pMiss = 1 - phi((g.eps - eps) / g.sEps + 0.02 * Math.abs(g.eps) / g.sEps);
  S.UI.cG = { rev, eps };
  box.innerHTML = `<div><span>Basisprognose Umsatz</span><b class="num">${fmtBig(g.rev)} € <span class="fg2" style="font-weight:400">±${fmt(g.band * 50, 0)} %</span></b></div><div><span>Basisprognose Gewinn je Aktie</span><b class="num">${fmt(g.eps, 3)} €</b></div>
    <div><span>Deine Guidance</span><b class="num">${fmtBig(rev)} € · ${fmt(eps, 3)} €</b></div>
    <div><span>Chance auf Beat</span><b class="num ${pBeat > 0.6 ? 'up' : ''}">~${fmt(pBeat * 100, 0)} %</b></div><div><span>Risiko eines Miss</span><b class="num ${pMiss > 0.35 ? 'dn' : ''}">~${fmt(pMiss * 100, 0)} %</b></div>`;
}
inputs['c-buf'] = el => { S.UI.cBuf = +el.value; $('#c-buf-v').textContent = el.value + ' %'; const v = S.A.venture; guidLines(v, E.I(v.listedId)); };
actions.cguid = () => { const g = S.UI.cG; if (!g) return; act({ type: 'vguid', rev: g.rev, eps: g.eps }); };
actions.cbb = () => { const amt = parseNum($('#c-bb').value); openReview({ title: 'Aktienrückkauf', lines: [['Betrag', fmtE(amt, 0)]], warn: 'Weniger Aktien, mehr Gewinn je Aktie. Der Kauf bewegt den Kurs.', confirm: 'Zurückkaufen', run: () => act({ type: 'vbuyback', amt }, true) }); };
actions.cdv = () => { const amt = parseNum($('#c-dv').value); openReview({ title: 'Sonderdividende', lines: [['Betrag', fmtE(amt, 0)]], warn: 'Alle Aktionäre – auch du – erhalten ihren Anteil. Die Firmenkasse sinkt.', confirm: 'Ausschütten', run: () => act({ type: 'vdiv', amt }, true) }); };

/* ---------- Startup-Börse: Anteile an Startups von Mitspielern (public/vx.js) ---------- */
const vxList = () => (E.M.vx && E.M.vx.list) || [];
const vxKpi = k => k ? `ARR ${kE(k.arr)}${k.g !== null && k.g !== undefined ? ` · ${sgn(k.g, 0)} QoQ` : ''} · PMF ${pctx(k.pmf)} · ${esc(k.st)} · ${k.rw >= 99 ? 'profitabel' : `Runway ${fmt(k.rw, 0)} Mon.`}` : '';
const same = (a, b) => String(a) === String(b);
function vxUpdate() {
  const box = $('#vx'); if (!box) return; const A = S.A, L = vxList(), H = A.vh || [];
  const hold = H.length ? `<span class="label">Meine Beteiligungen</span><div class="vx-list">${H.map(e => { const w = e.pct * e.val, g = w - e.cost;
    return `<div class="vx-card"><div class="vx-t"><b>${esc(e.co)}</b><span class="pill n">${pctx(e.pct, 2)}</span></div><small class="fg2">${esc(E.vxModelName(e.model))} · Gründer ${esc(e.on || '')}</small>
      <div class="lines"><div><span>Anteil</span><b class="num">${pctx(e.pct, 2)}</b></div><div><span>Einstand</span><b class="num">${fmtE(e.cost, 0)}</b></div><div><span>Wert zur Bewertung</span><b class="num">${fmtE(w, 0)} <small class="${sc(g)}">${g >= 0 ? '+' : '−'}${fmtE(Math.abs(g), 0)}</small></b></div><div><span>Im Nettovermögen ${info('liqdisc')}</span><b class="num">${fmtE(w * e.liq, 0)}</b></div></div>
      <div class="vbtns"><button class="btn sm ghost" data-a="vxres" data-v="${esc(String(e.o))}">Weiterverkaufen</button></div></div>`; }).join('')}</div>` : '';
  const offers = L.length ? `<div class="vx-list">${L.map(o => { const me = same(o.s, A.uid), founder = same(o.o, A.uid), p1 = E.vxPrice(o.kind, 0.01, o.val);
    return `<div class="vx-card${me ? ' mine' : ''}"><div class="vx-t"><b>${esc(o.co)}</b><span class="pill ${o.kind === 'new' ? 'ok' : 'n'}">${esc(E.VX_KIND[o.kind])}</span></div>
      <small class="fg2">${esc(E.vxModelName(o.model))} · Gründer ${esc(o.on)}${o.kind === 'res' ? ` · Verkäufer ${esc(o.sn)}` : ''}</small>
      <div class="lines"><div><span>Angeboten</span><b class="num">${pctx(o.pct, 2)}</b></div><div><span>Bewertung</span><b class="num">${big(o.val)} <small class="fg2">${o.kpi && o.kpi.V ? `${sgn(o.val / o.kpi.V - 1, 0)} ggü. Spielwert` : ''}</small></b></div><div><span>Preis je 1 %</span><b class="num">${fmtE(p1, 0)}</b></div><div><span>Gültig bis</span><b>${E.fDate(o.exp)}</b></div></div>
      <small class="fg2 vx-kpi">${vxKpi(o.kpi)}</small>
      <div class="vbtns">${me ? `<button class="btn sm ghost" data-a="vxcancel" data-v="${esc(o.id)}">Zurückziehen</button>` : founder ? '<small class="fg2">Dein Startup</small>' : `<button class="btn sm" data-a="vxbuy" data-v="${esc(o.id)}">Kaufen</button>`}</div></div>`; }).join('')}</div>`
    : `<p class="note">Gerade bietet niemand Anteile an. Gründer bieten im Tab „Team, Cap Table &amp; Finanzen“ Anteile ihres Startups an – neue Anteile (Geld in die Firmenkasse) oder eigene (Geld aufs Privatkonto).</p>`;
  const h = `${hold}${hold ? '<span class="label" style="margin-top:14px;display:block">Angebote</span>' : ''}${offers}`;
  if (box._h !== h) { box._h = h; box.innerHTML = h; }
}
function vxCapHTML(v) {
  const mine = vxList().filter(o => same(o.o, S.A.uid));
  return `<div class="vx-own"><span class="label">An Mitspieler anbieten ${info('vx')}</span>
    ${mine.length ? `<div class="lines">${mine.map(o => `<div><span>${esc(E.VX_KIND[o.kind])}${o.kind === 'res' ? ` (${esc(o.sn)})` : ''} · ${pctx(o.pct, 2)} zu ${big(o.val)}</span><b>${same(o.s, S.A.uid) ? `<button class="link" data-a="vxcancel" data-v="${esc(o.id)}">Zurückziehen</button>` : '<small class="fg2">offen</small>'}</b></div>`).join('')}</div>` : ''}
    <div class="vbtns" style="justify-content:flex-start"><button class="btn sm ghost" data-a="vxoffer">Anteile anbieten</button></div></div>`;
}
// Angebotsblatt: Art, Anteil und Bewertung mit Live-Vorschau
function vxOfferSheet(kind, o) {
  const A = S.A, res = kind === 'res', e = res ? (A.vh || []).find(x => same(x.o, o)) : null, v = res ? null : A.venture;
  const V = res ? e.val : E.valuation(v), D = S.UI.vxD = { kind, o, p: 0.05, f: 1 };
  const room = () => E.vxRoom(A, D.kind, D.o), clampP = () => { D.p = Math.min(Math.max(E.VX.min, D.p), Math.max(E.VX.min, room())); };
  clampP();
  const lines = () => { const val = V * D.f, P = E.vxPrice(D.kind, D.p, val), r = room();
    const L = [['Art', E.VX_KIND[D.kind]], ['Anteil', pctx(D.p, 1)], ['Bewertung', `${fmtE(val, 0)} (${fmt(D.f * 100, 0)} % vom Spielwert)`]];
    if (D.kind === 'new') L.push(['Gründeranteil danach', pctx(v.capt.founder * (1 - D.p), 1)], ['Verwässerung aller', pctx(D.p, 1)], ['In die Firmenkasse', fmtE(P, 0)]);
    else if (D.kind === 'own') L.push(['Gründeranteil danach', pctx(v.capt.founder - D.p, 1)], ['Aufs Privatkonto', fmtE(P, 0)]);
    else L.push(['Einstand dieses Anteils', fmtE(e.cost * D.p / e.pct, 0)], ['Erlös', fmtE(P, 0)]);
    if (r < D.p - 1e-9) L.push(['Spielraum', `<span class="dn">höchstens ${pctx(Math.max(0, r), 1)}</span>`]);
    return L; };
  const kinds = res ? '' : `<div class="seg" role="group" style="margin-bottom:10px">${['new', 'own'].map(k => `<button class="${D.kind === k ? 'on' : ''}" data-a="vxkind" data-v="${k}">${E.VX_KIND[k]}</button>`).join('')}</div>`;
  openReview({ title: res ? `${e.co}: Anteile weiterverkaufen` : `${v.name}: Anteile an Mitspieler`, sub: 'Startup-Börse',
    body: `${kinds}<label class="vsl"><span>Anteil</span><input type="range" id="vx-p" min="${E.VX.min}" max="${E.VX.max}" step="0.005" value="${D.p}"><b id="vx-pv">${pctx(D.p, 1)}</b></label>
      <label class="vsl"><span>Bewertung</span><input type="range" id="vx-f" min="${E.VX.lo}" max="${E.VX.hi}" step="0.05" value="1"><b id="vx-fv">${big(V)}</b></label>`,
    lines, totalLast: false,
    warn: () => D.kind === 'new' ? 'Neue Anteile verwässern alle bisherigen Eigentümer. Das Geld stärkt die Firmenkasse.' : D.kind === 'own' ? `Das Geld geht auf dein Konto. Du behältst mindestens ${pctx(E.VX.keep)}.` : 'Der Käufer übernimmt deinen Anteil zum angebotenen Preis.',
    confirm: 'Angebot einstellen', run: () => { if (room() < D.p - 1e-9) return Promise.resolve({ ok: false, error: `Höchstens ${pctx(Math.max(0, room()), 1)} möglich.` }); return act({ type: 'vxoffer', kind: D.kind, pct: +D.p.toFixed(4), val: Math.round(V * D.f), o: res ? o : undefined }, true); } });
}
inputs['vx-p'] = el => { const D = S.UI.vxD; if (!D) return; D.p = +el.value; $('#vx-pv').textContent = pctx(D.p, 1); refreshReview(); };
inputs['vx-f'] = el => { const D = S.UI.vxD; if (!D) return; D.f = +el.value; const A = S.A, V = D.kind === 'res' ? ((A.vh || []).find(x => same(x.o, D.o)) || {}).val || 0 : E.valuation(A.venture); $('#vx-fv').textContent = big(V * D.f); refreshReview(); };
actions.vxkind = el => { const D = S.UI.vxD; if (!D) return; D.kind = el.dataset.v; el.parentElement.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === el)); refreshReview(); };
actions.vxoffer = () => { const v = S.A.venture; if (!v || v.status !== 'private_startup') return; vxOfferSheet('new'); };
actions.vxres = el => vxOfferSheet('res', el.dataset.v);
actions.vxcancel = el => { el.disabled = true; act({ type: 'vxcancel', id: el.dataset.v }); };
actions.vxbuy = el => {
  const o = vxList().find(x => x.id === el.dataset.v); if (!o) return; const D = S.UI.vxB = { id: o.id, p: o.pct };
  const lines = () => { const P = E.vxPrice(o.kind, D.p, o.val), av = E.availCash(S.A, undefined, true), liq = E.VENTURE_STAGES.find(s => s.name === (o.kpi && o.kpi.st));
    return [['Startup', `${esc(o.co)} · ${esc(E.VX_KIND[o.kind])}`], ['Anteil', pctx(D.p, 2)], ['Bewertung', fmtE(o.val, 0)], ['Im Nettovermögen anfangs', liq && o.kpi ? `${fmtE(D.p * o.kpi.V * liq.liq, 0)} (Spielwert, ${pctx(liq.liq)} angerechnet)` : '–'], ['Verfügbares Guthaben', `<span class="${av < P ? 'dn' : ''}">${fmtE(av, 0)}</span>`], ['Preis', fmtE(P, 0)]]; };
  openReview({ title: `${o.co}: Anteile kaufen`, sub: `${E.vxModelName(o.model)} · Gründer ${o.on}`,
    body: `<p class="small fg2" style="margin:0 0 8px">${vxKpi(o.kpi)}</p>${o.pct > E.VX.min * 2 ? `<label class="vsl"><span>Anteil</span><input type="range" id="vx-b" min="${E.VX.min}" max="${o.pct}" step="0.0025" value="${o.pct}"><b id="vx-bv">${pctx(o.pct, 2)}</b></label>` : ''}`,
    lines, warn: 'Startup-Anteile sind riskant: Bei Insolvenz ist der Einsatz verloren, Finanzierungsrunden verwässern dich. Beim Börsengang werden sie zu Aktien (gleicher Lock-up wie der Gründer), beim Exit wird anteilig ausgezahlt.',
    confirm: 'Kaufen', run: () => act({ type: 'vxbuy', id: o.id, pct: +D.p.toFixed(5) }, true) });
};
inputs['vx-b'] = el => { const D = S.UI.vxB; if (!D) return; D.p = +el.value; $('#vx-bv').textContent = pctx(D.p, 2); refreshReview(); };

/* ---------- Bankkredit: Anfragen an Spielerbanken (public/vloan.js) ---------- */
const vlData = () => E.M.vl || { list: [], banks: [] };
const rP = r => fmt(r * 100, 2) + ' %';
function loanUpdate(v) {
  const box = $('#v-loan'); if (!box) return; const D = vlData(), mine = D.list.filter(o => same(o.f, S.A.uid)), L = v.loans || [], room = E.vlRoom(v), debt = E.debtOf(v);
  const loans = L.length ? `<div class="lines">${L.map(l => `<div><span><b>${esc(l.bn)}</b> · ${rP(l.r + (l.od ? E.VL.od : 0))}${l.od ? ' <small class="dn">überfällig</small>' : ` <small class="fg2">fällig in ${Math.max(0, l.due - v.qi)} Quartal${l.due - v.qi === 1 ? '' : 'en'}</small>`}</span><b class="num">${fmtE(l.amt, 0)} <button class="link" data-a="vlrepay" data-v="${esc(l.id)}">Tilgen</button></b></div>`).join('')}</div>` : '';
  const reqs = mine.length ? `<span class="label" style="margin-top:10px;display:block">Offene Anfragen</span><div class="lines">${mine.map(o => `<div><span>${esc(o.bn)} · ${fmtE(o.amt, 0)} · ${o.q} Quartale · bis ${rP(o.rmax)}</span><b><button class="link" data-a="vlcancel" data-v="${esc(o.id)}">Zurückziehen</button></b></div>`).join('')}</div>` : '';
  const can = v.stage >= E.VL.minStage, banks = D.banks || [];
  const h = `<div class="lines"><div><span>Bankschulden</span><b class="num">${fmtE(debt, 0)}</b></div><div><span>Kreditrahmen frei ${info('ventureloan')}</span><b class="num">${can ? fmtE(room, 0) : '–'}</b></div></div>${loans}${reqs}
    ${!can ? '<p class="note" style="margin-top:8px">Banken leihen erst ab der Phase „Traction“.</p>' : !banks.length ? '<p class="note" style="margin-top:8px">Noch hat kein Spieler eine Bank gegründet.</p>' : room < E.VL.minAmt ? '<p class="note" style="margin-top:8px">Der Kreditrahmen ist ausgeschöpft.</p>' : '<div class="vbtns" style="justify-content:flex-start;margin-top:8px"><button class="btn sm ghost" data-a="vlreq">Kredit anfragen</button></div>'}`;
  if (box._h !== h) { box._h = h; box.innerHTML = h; }
}
actions.vlreq = () => {
  const v = S.A.venture; if (!v || v.status !== 'private_startup') return; const banks = vlData().banks || []; if (!banks.length) return;
  const R = E.rateBand(), room = E.vlRoom(v), D = S.UI.vlD = { b: banks[0].uid, amt: Math.max(E.VL.minAmt, Math.round(Math.min(room, Math.max(v.arr * 0.25, E.VL.minAmt)) / 1000) * 1000), q: 4, r: Math.min(R.hi, R.lo + 0.06) };
  const bank = () => banks.find(b => same(b.uid, D.b)) || banks[0];
  openReview({ title: `${v.name}: Bankkredit anfragen`, sub: 'Die Bank entscheidet über deine Anfrage',
    body: `<span class="label">Bank</span><div class="seg" role="group" style="margin:4px 0 10px;flex-wrap:wrap">${banks.map(b => `<button class="${same(b.uid, D.b) ? 'on' : ''}" data-a="vlbank" data-v="${esc(String(b.uid))}">${esc(b.nm)}${same(b.uid, S.A.uid) ? ' (deine)' : ''}</button>`).join('')}</div>
      <label class="field"><span>Betrag (höchstens ${fmtE(room, 0)})</span><input class="inp" id="vl-amt" inputmode="decimal" value="${fmt(D.amt, 0)}"></label>
      <span class="label">Laufzeit</span><div class="seg" role="group" style="margin:4px 0 10px">${E.VL.terms.map(q => `<button class="${D.q === q ? 'on' : ''}" data-a="vlterm" data-v="${q}">${q} Quartale</button>`).join('')}</div>
      <label class="vsl"><span>Höchstzins</span><input type="range" id="vl-r" min="${R.lo}" max="${R.hi}" step="0.0025" value="${D.r}"><b id="vl-rv">${rP(D.r)}</b></label>`,
    lines: () => { const b = bank(), int = E.vlInt(D.amt, D.r, v); return [['Bank', `${esc(b.nm)} · ${esc(b.rt ? b.rt[0] : '')} · CET1 ${pctx(b.cet1, 1)}`], ['Betrag', D.amt > room + 1 ? `<span class="dn">${fmtE(D.amt, 0)} – über dem Rahmen</span>` : fmtE(D.amt, 0)], ['Laufzeit', `${D.q} Startup-Quartale (je ${E.qDays(v)} Handelstage)`], ['Zinsen je Quartal höchstens', fmtE(int, 0)], ['Rückzahlung', 'am Ende der Laufzeit aus der Firmenkasse']]; },
    warn: 'Die Bank kann annehmen (zu deinem Höchstzins oder günstiger) oder ablehnen. Zinsen gehen jedes Quartal von der Firmenkasse ab. Kann das Startup bei Fälligkeit nicht zahlen, wird der Rest teurer. Bei Insolvenz haftest du nicht persönlich. Börsengang und Exit tilgen automatisch.',
    confirm: 'Anfrage senden', run: () => act({ type: 'vlreq', b: D.b, amt: D.amt, q: D.q, rmax: +D.r.toFixed(4) }, true) });
};
inputs['vl-amt'] = el => { const D = S.UI.vlD; if (!D) return; D.amt = Math.round(parseNum(el.value) || 0); refreshReview(); };
inputs['vl-r'] = el => { const D = S.UI.vlD; if (!D) return; D.r = +el.value; $('#vl-rv').textContent = rP(D.r); refreshReview(); };
actions.vlbank = el => { const D = S.UI.vlD; if (!D) return; D.b = el.dataset.v; el.parentElement.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === el)); refreshReview(); };
actions.vlterm = el => { const D = S.UI.vlD; if (!D) return; D.q = +el.dataset.v; el.parentElement.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === el)); refreshReview(); };
actions.vlcancel = el => { el.disabled = true; act({ type: 'vlcancel', id: el.dataset.v }); };
actions.vlrepay = el => {
  const v = S.A.venture, l = v && (v.loans || []).find(x => x.id === el.dataset.v); if (!l) return; const amt = Math.min(l.amt, Math.max(0, v.cash));
  openReview({ title: `Kredit bei ${l.bn} tilgen`, lines: [['Offen', fmtE(l.amt, 0)], ['Firmenkasse', fmtE(v.cash, 0)], ['Tilgung', amt < l.amt ? `${fmtE(amt, 0)} (Teiltilgung)` : fmtE(amt, 0)]], warn: amt < l.amt ? 'Die Firmenkasse reicht nicht für die volle Tilgung – lege vorher Kapital ein, um alles zurückzuzahlen.' : 'Der Kredit ist danach erledigt, es fallen keine weiteren Zinsen an.', confirm: 'Tilgen', run: () => amt > 0 ? act({ type: 'vlrepay', id: l.id, amt }, true) : Promise.resolve({ ok: false, error: 'Die Firmenkasse ist leer.' }) });
};
