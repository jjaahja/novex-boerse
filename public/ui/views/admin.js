// Admin-Konsole: Spieler (inkl. Startup, Bank, kompletter Datenbaum, Spieler-Ansicht), Markt, Monitoring, Einstellungen.
// Lädt Daten nur auf Knopfdruck bzw. beim Öffnen; gerendert wird nur der aktive Tab und nur bei Änderung (Versionszähler).
import { S, E, esc, parseNum, post, actions, inputs, $, toast } from '../store.js';
import { openReview } from './order.js';
import { drawFan } from '../chart.js';
import { info } from '../glossary.js';

const { fmt, fmtE, fDate } = E;
const AD = S.AD = S.AD || { tab: 'pl', users: null, sel: null, acct: null, info: null, mon: null, meta: null, q: '', tq: '', v: 1, sv: 0, stress: null, mid: 'WELTIX' };
const TABS = [['pl', 'Spieler'], ['ho', 'Holdings'], ['vs', 'Startups'], ['mk', 'Markt'], ['ct', 'Inhalte'], ['mo', 'Monitoring'], ['cf', 'Einstellungen']];
const bump = () => { AD.v++; update(); };
const num = id => parseNum(($('#' + id) || {}).value);
const val = id => (($('#' + id) || {}).value || '').trim();
const dt = t => t ? new Date(t).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' }) : '–';
const kb = b => fmt(b / 1024, b < 10240 ? 1 : 0) + ' KB';

async function api(body, quiet) {
  const r = await post('/api/admin', body), d = r.data || {};
  if (!quiet) toast(d.ok ? 'Erledigt' : (d.error || 'Fehler'), d.ok ? '' : 'dn');
  return { ok: !!d.ok || (r.status === 200 && !d.error), error: d.error, data: d };
}
async function loadUsers() { const r = await api({ type: 'users' }, true); if (r.data.users) AD.users = r.data.users; }
async function loadMeta() { const r = await api({ type: 'meta' }, true); if (r.data.cfg) AD.meta = r.data; }
async function loadAcct() { if (!AD.sel) return; const r = await api({ type: 'acct', name: AD.sel }, true); if (r.data.info) { AD.acct = r.data.acct; AD.info = r.data.info; } }
async function loadMon() { const r = await api({ type: 'monitor' }, true); if (r.data.usage) AD.mon = r.data; }
// Aktion an einem Spieler ausführen und danach Konto + Liste neu laden
async function pAct(body, quiet) { const r = await api(Object.assign({ name: AD.sel }, body), quiet); await Promise.all([loadAcct(), loadUsers()]); bump(); return r; }
const confirmRun = (title, lines, warn, body) => openReview({ title, lines, warn, confirm: 'Ausführen', run: () => pAct(body, true) });

export const showAdmin = () => !!(S.ME && S.ME.admin);

/* ---------- Rahmen ---------- */
export function render() {
  if (!showAdmin()) return '<p class="empty">Nur für den Administrator.</p>';
  if (!AD.meta) loadMeta().then(bump); if (!AD.users) loadUsers().then(bump);
  AD.sv = 0;
  return `<div class="stack" style="gap:16px"><div class="adm-hd"><h1 class="h1">Admin-Konsole</h1><div class="seg" role="tablist">${TABS.map(([k, l]) => `<button data-a="adtab" data-v="${k}" class="${AD.tab === k ? 'on' : ''}">${l}</button>`).join('')}</div></div><div id="ad-body"></div></div>`;
}
export function update() {
  const box = $('#ad-body'); if (!box) return;
  if (AD.sv !== AD.v) { AD.sv = AD.v; box.innerHTML = ({ pl: plHTML, ho: hoHTML, vs: vsHTML, mk: mkHTML, ct: ctHTML, mo: moHTML, cf: cfHTML }[AD.tab])(); }
  if (AD.tab === 'vs') { drawVs(); drawTop(); }
  const px = $('#ad-mpx'), x = E.M.inst[AD.mid]; if (px && x) px.textContent = E.fmtPx(x, x.price);
  const hs = $('#ad-halt'); if (hs) hs.textContent = E.M.halt ? 'Handel ausgesetzt' : 'Handel läuft';
}
actions.adtab = el => { AD.tab = el.dataset.v; if (AD.tab === 'mo' && !AD.mon) loadMon().then(bump); if (AD.tab === 'vs' && !AD.vs) loadVs().then(bump); if (AD.tab === 'ho') loadHolds().then(bump); document.querySelectorAll('[data-a=adtab]').forEach(b => b.classList.toggle('on', b === el)); bump(); };

/* ---------- Spieler ---------- */
function plHTML() {
  const U = (AD.users || []).filter(u => !AD.q || u.name.toLowerCase().includes(AD.q.toLowerCase()));
  const list = AD.users ? `<div class="adm-list">${U.map(u => `<button class="adm-u ${AD.sel === u.name ? 'on' : ''}" data-a="adsel" data-v="${esc(u.name)}"><span><b>${esc(u.name)}</b>${u.online ? ' <span class="dot on"></span>' : ''}${u.banned ? ' <span class="tag dn">gesperrt</span>' : ''}<small>${u.venture ? 'Startup · ' : ''}${u.bank && !u.bank.dead ? 'Bank · ' : ''}${u.pos} Pos.</small></span><b class="num">${fmtE(u.total, 0)}</b></button>`).join('') || '<p class="note">Keine Treffer.</p>'}</div>` : '<p class="note">Lade …</p>';
  return `<div class="adm-grid"><aside class="stack"><input class="inp" id="ad-q" aria-label="Spieler suchen …" placeholder="Spieler suchen …" value="${esc(AD.q)}"><div class="small fg2">${(AD.users || []).length} Spieler</div>${list}</aside><div class="stack" style="gap:18px">${AD.sel ? detailHTML() : '<p class="empty">Spieler links auswählen.</p>'}</div></div>`;
}
inputs['ad-q'] = el => { AD.q = el.value; const pos = el.selectionStart; bump(); const n = $('#ad-q'); if (n) { n.focus(); n.setSelectionRange(pos, pos); } };
actions.adsel = async el => { AD.sel = el.dataset.v; AD.acct = null; AD.info = null; AD.stress = null; AD.tq = ''; bump(); await loadAcct(); bump(); };

function detailHTML() {
  const i = AD.info, A = AD.acct; if (!i) return '<p class="note">Lade Konto …</p>';
  const me = S.ME && i.name.toLowerCase() === S.ME.name.toLowerCase();
  return `<section class="sec" style="border-top:0;padding-top:0"><h2>${esc(i.name)} ${i.banned ? '<span class="tag dn">gesperrt</span>' : ''}</h2>
    <div class="lines"><div><span>Nettovermögen</span><b>${E.fmtMoney(i.total, 0, 1e10)}</b></div><div><span>Bargeld</span><b>${E.fmtMoney(i.cash, 2, 1e10)}</b></div><div><span>Positionen / Hebel</span><b>${i.pos} / ${i.derivs}</b></div><div><span>Registriert</span><b>${dt(i.created)}</b></div><div><span>Letzte Anmeldung</span><b>${dt(i.last)}</b></div><div><span>Online</span><b>${i.online ? i.online + ' Tab(s)' : 'nein'}</b></div></div>
    <div class="adm-acts">
      <span class="adm-f"><input class="inp" id="ad-amt" aria-label="Betrag" placeholder="Betrag, z. B. 10k, 3 Mrd, 5e12 oder -500"><button class="btn sm" data-a="admoney">Gutschreiben / Abziehen</button></span>
      <span class="adm-f" role="group" aria-label="Schnellwahl Betrag"><button class="btn sm ghost" data-a="adq" data-v="1e6">+1 Mio.</button><button class="btn sm ghost" data-a="adq" data-v="1e9">+1 Mrd.</button><button class="btn sm ghost" data-a="adq" data-v="1e12">+1 Bio.</button><button class="btn sm ghost" data-a="adq" data-v="max">Max</button><span class="small fg2" id="ad-prev" aria-live="polite"></span></span>
      <span class="adm-f"><input class="inp" id="ad-pw" aria-label="Neues Passwort " type="text" placeholder="Neues Passwort (mind. 8)" autocomplete="off"><button class="btn sm ghost" data-a="adpw">Passwort setzen</button></span>
      <span class="adm-f"><button class="btn sm ghost" data-a="adspy" ${A ? '' : 'disabled'}>Als Spieler ansehen</button>${me ? '' : `<button class="btn sm ghost" data-a="adban">${i.banned ? 'Entsperren' : 'Sperren'}</button><button class="btn sm ghost" data-a="adreset">Zurücksetzen</button><button class="btn sm ghost dn" data-a="addel">Löschen</button>`}</span>
    </div></section>
    ${A && A.venture ? ventHTML(A.venture) : ''}${A && A.bk ? bankHTML(A.bk) : ''}${A ? treeHTML(A) : ''}`;
}
const ADM_MAX = 9e13; // Server begrenzt identisch: bis hier bleiben Cent beim Speichern erhalten
actions.adq = el => { const inp = $('#ad-amt'); if (!inp) return; const cash = AD.info ? AD.info.cash : 0, v = el.dataset.v === 'max' ? Math.max(0, ADM_MAX - cash) : Number(el.dataset.v); inp.value = String(Math.round(v * 100) / 100).replace('.', ','); prevAmt(); };
const prevAmt = () => { const p = $('#ad-prev'), a = num('ad-amt'); if (p) p.textContent = isFinite(a) && a ? `= ${a > 0 ? '+' : '−'}${E.fmtBig(Math.abs(a))} €${AD.info && AD.info.cash + a > ADM_MAX ? ' · über dem Limit' : ''}` : ''; };
inputs['ad-amt'] = prevAmt;
actions.admoney = () => { const a = num('ad-amt'); if (!isFinite(a) || !a) return toast('Bitte einen Betrag eingeben.', 'dn'); confirmRun(a > 0 ? 'Gutschrift' : 'Belastung', [['Spieler', esc(AD.sel)], ['Betrag', fmtE(a, 2)]], 'Wird als Buchung „Korrektur durch den Betreiber“ verbucht und dem Spieler gemeldet.', { type: 'money', amt: a }); };
actions.adpw = () => { const pw = val('ad-pw'); if (pw.length < 8) return toast('Passwort: mindestens 8 Zeichen.', 'dn'); confirmRun('Passwort zurücksetzen', [['Spieler', esc(AD.sel)]], 'Alle Sitzungen des Spielers werden beendet.', { type: 'pw', pw }); };
actions.adban = () => { const b = AD.info.banned; confirmRun(b ? 'Entsperren' : 'Sperren', [['Spieler', esc(AD.sel)]], b ? 'Der Spieler kann sich wieder anmelden.' : 'Der Spieler wird sofort abgemeldet und kann sich nicht mehr anmelden.', { type: b ? 'unban' : 'ban' }); };
actions.adreset = () => confirmRun('Konto zurücksetzen', [['Spieler', esc(AD.sel)], ['Neues Startkapital', fmtE(AD.meta ? AD.meta.cfg.start : 0, 0)]], 'Depot, Startup, Bank und Verlauf werden gelöscht. Name und Passwort bleiben. Nicht rückgängig zu machen.', { type: 'reset' });
actions.addel = () => openReview({ title: 'Spieler löschen', lines: [['Spieler', esc(AD.sel)]], warn: 'Konto, Anmeldung und alle Daten werden endgültig gelöscht.', confirm: 'Endgültig löschen', run: async () => { const r = await api({ type: 'delete', name: AD.sel }, true); AD.sel = null; AD.acct = null; AD.info = null; await loadUsers(); bump(); return r; } });

/* Startup */
const STAGES = ['Garage', 'Traction', 'Scale-Up', 'Börsenreif'];
function ventHTML(v) {
  const F = AD.meta ? AD.meta.vfields : {}, cr = AD.meta ? AD.meta.crises : [], act = v.status === 'private_startup' || v.status === 'public_listed';
  return `<section class="sec"><h2>Startup: ${esc(v.name)} <span class="tag">${esc(v.status)}</span></h2>
    <div class="adm-kv">${Object.keys(F).map(f => `<label><span>${f}</span><input class="inp" id="ad-v-${f}" value="${esc(v[f] ?? '')}"><button class="btn xs ghost" data-a="advset" data-v="${f}">Setzen</button></label>`).join('')}
      <label><span>Phase</span><select class="inp" id="ad-vstage">${STAGES.map((s, i) => `<option value="${i}" ${v.stage === i ? 'selected' : ''}>${i} · ${s}</option>`).join('')}</select><button class="btn xs ghost" data-a="advstage">Setzen</button></label></div>
    ${act ? `<div class="adm-acts"><span class="adm-f"><select class="inp" id="ad-vcr">${cr.map(c => `<option value="${c.k}">${esc(c.name)}</option>`).join('')}</select><button class="btn sm ghost" data-a="advcrisis">Krise auslösen</button></span>
      <span class="adm-f">${v.status === 'private_startup' ? `<button class="btn sm ghost" data-a="advipo">Börsengang auslösen</button><button class="btn sm ghost dn" data-a="advkill">Schließen</button>` : ''}</span></div>` : ''}${dwHTML(v.mg)}</section>`;
}
// Deep Work: Runden, Bestwert und Auffälligkeiten der Server-Prüfung (Vertrauen < 1 mit Begründung)
function dwHTML(m) {
  if (!m || !m.runs) return '';
  const fl = (m.fl || []).slice().reverse();
  return `<h3>Deep Work</h3><div class="lines"><div><span>Runden gesamt</span><b>${m.runs}</b></div><div><span>Bestwert</span><b>${m.best || 0}</b></div><div><span>Auffällige Runden</span><b>${m.flags || 0}</b></div></div>
    ${fl.length ? `<ul class="adm-warn">${fl.map(f => `<li>${dt(f.t)} · Score ${f.s} · Vertrauen ${Math.round(f.tr * 100)} %: ${f.why.map(esc).join('; ')}</li>`).join('')}</ul>` : ''}`;
}
actions.advset = el => { const f = el.dataset.v, x = num('ad-v-' + f); if (!isFinite(x)) return toast('Ungültiger Wert.', 'dn'); pAct({ type: 'venture', op: 'set', f, val: x }); };
actions.advstage = () => pAct({ type: 'venture', op: 'stage', stage: +val('ad-vstage') });
actions.advcrisis = () => pAct({ type: 'venture', op: 'crisis', k: val('ad-vcr') });
actions.advipo = () => confirmRun('Börsengang auslösen', [['Startup', esc(AD.acct.venture.name)]], 'Das Startup wird sofort mit marktgerechter Spanne an die Börse gebracht (nur zu Börsenzeiten).', { type: 'venture', op: 'ipo' });
actions.advkill = () => confirmRun('Startup schließen', [['Startup', esc(AD.acct.venture.name)]], 'Das Startup gilt als gescheitert. Nicht rückgängig zu machen.', { type: 'venture', op: 'kill' });

/* Bank */
const BKF = [['cbRes', 'Zentralbank-Reserve', 0], ['gov', 'Staatsanleihen', 1], ['ig', 'Kredite IG', 1], ['hy', 'Kredite HY', 1], ['mrg', 'Margin', 0], ['sec', 'Eigenbestand', 0], ['dep', 'Einlagen', 1], ['repo', 'Repo', 1], ['bnd', 'Anleihen', 0], ['cet1', 'Kernkapital', 1]];
function bankHTML(k) {
  const sl = AD.meta ? AD.meta.sliders : {}, ratio = E.cet1Ratio(k), st = AD.stress;
  return `<section class="sec"><h2>Bank: ${esc(k.nm)} ${k.dead ? '<span class="tag dn">abgewickelt</span>' : `<span class="tag">CET1 ${fmt(ratio * 100, 1)} %</span>`}</h2>
    <div class="adm-kv">${BKF.map(([f, l, ed]) => `<label><span>${l}</span>${ed && !k.dead ? `<input class="inp" id="ad-b-${f}" value="${Math.round(k[f] || 0)}"><button class="btn xs ghost" data-a="adbset" data-v="${f}">Setzen</button>` : `<b class="num">${fmtE(k[f] || 0, 0)}</b>`}</label>`).join('')}
      ${['rep', 'rr', 'cpl'].map(f => `<label><span>${{ rep: 'Ruf', rr: 'Research-Ruf', cpl: 'Compliance' }[f]}</span><input class="inp" id="ad-b-${f}" value="${fmt(k[f] ?? 0, 0)}"><button class="btn xs ghost" data-a="adbset" data-v="${f}">Setzen</button></label>`).join('')}
      ${Object.keys(sl).map(f => `<label><span>${esc(sl[f].name)}</span><input class="inp" id="ad-b-${f}" value="${k.set ? k.set[f] : ''}"><button class="btn xs ghost" data-a="adbset" data-v="${f}">Setzen</button></label>`).join('')}</div>
    <p class="small fg2">Änderungen an Aktiva/Passiva werden gegen die Zentralbank-Reserve gebucht, die Bilanz bleibt ausgeglichen.</p>
    ${k.dead ? '' : `<div class="adm-acts"><span class="adm-f"><button class="btn sm ghost" data-a="adbstress">Stresstest</button><button class="btn sm ghost" data-a="adbrun">Bank Run auslösen</button><button class="btn sm ghost dn" data-a="adbclose">Abwickeln</button></span></div>`}
    ${st ? `<div class="lines"><div><span>Stresstest: Anleiheverlust</span><b>${fmtE(st.bondLoss, 0)}</b></div><div><span>Kreditverlust</span><b>${fmtE(st.credLoss, 0)}</b></div><div><span>CET1 danach</span><b class="${st.pass ? 'up' : 'dn'}">${fmt(st.ratio * 100, 1)} % · ${st.pass ? 'bestanden' : 'durchgefallen'}</b></div></div>` : ''}</section>`;
}
actions.adbset = el => { const f = el.dataset.v, x = num('ad-b-' + f); if (!isFinite(x)) return toast('Ungültiger Wert.', 'dn'); pAct({ type: 'bank', op: 'set', f, val: x }); };
actions.adbstress = async () => { const r = await api({ type: 'bank', op: 'stress', name: AD.sel }, true); AD.stress = r.data.res || null; bump(); };
actions.adbrun = () => confirmRun('Bank Run auslösen', [['Bank', esc(AD.acct.bk.nm)]], '25 % der Einlagen werden sofort abgezogen.', { type: 'bank', op: 'run' });
actions.adbclose = () => confirmRun('Bank abwickeln', [['Bank', esc(AD.acct.bk.nm)], ['Restkapital ans Konto', fmtE(Math.max(0, AD.acct.bk.cet1), 0)]], 'Eigene Derivate verschwinden aus dem Katalog. Nicht rückgängig zu machen.', { type: 'bank', op: 'close' });

/* Datenbaum */
const MAXARR = 40;
function node(v, path, key, depth) {
  const p = path ? path + '.' + key : String(key), q = AD.tq.toLowerCase();
  if (v !== null && typeof v === 'object') {
    const isArr = Array.isArray(v), keys = Object.keys(v), shown = isArr ? keys.slice(0, MAXARR) : keys;
    const inner = shown.map(k => node(v[k], p, k, depth + 1)).join('') + (isArr && keys.length > MAXARR ? `<div class="small fg2">… ${keys.length - MAXARR} weitere Einträge</div>` : '');
    if (q && !inner && !String(key).toLowerCase().includes(q)) return '';
    return `<details ${depth < 1 || q ? 'open' : ''}><summary><b>${esc(key)}</b> <small class="fg2">${isArr ? `[${keys.length}]` : `{${keys.length}}`}</small></summary><div class="adm-tree-in">${inner}</div></details>`;
  }
  if (q && !String(key).toLowerCase().includes(q) && !p.toLowerCase().includes(q)) return '';
  const inArr = /\.\d+(\.|$)/.test(p), edit = !inArr && p !== 'uid' && p !== 'name' && (typeof v === 'number' || typeof v === 'boolean' || typeof v === 'string');
  const ctl = !edit ? `<code>${esc(JSON.stringify(v))}</code>` : typeof v === 'boolean' ? `<select class="inp xs" data-p="${esc(p)}" data-t="b"><option ${v ? 'selected' : ''}>true</option><option ${v ? '' : 'selected'}>false</option></select>` : `<input class="inp xs" data-p="${esc(p)}" data-t="${typeof v === 'number' ? 'n' : 's'}" value="${esc(v)}">`;
  return `<div class="adm-leaf"><span>${esc(key)}</span>${ctl}</div>`;
}
function treeHTML(A) {
  return `<section class="sec"><h2>Alle Daten</h2><div class="adm-acts"><input class="inp" id="ad-tq" aria-label="Feld suchen" placeholder="Feld suchen, z. B. pmf, cash, MVDA …" value="${esc(AD.tq)}"><span class="adm-f"><input class="inp" id="ad-pid" aria-label="Wertpapier" placeholder="Wertpapier, z. B. MVDA" style="max-width:150px"><input class="inp" id="ad-pq" placeholder="Stück" style="max-width:100px"><button class="btn sm ghost" data-a="adpos">Position setzen</button></span></div>
    <p class="small fg2">Werte direkt ändern und mit Enter oder Verlassen des Felds speichern. Listen (Verlauf, Buchungen) sind nur lesbar.</p>
    <div class="adm-tree">${Object.keys(A).map(k => node(A[k], '', k, 0)).join('')}</div></section>`;
}
inputs['ad-tq'] = el => { AD.tq = el.value; const pos = el.selectionStart; bump(); const n = $('#ad-tq'); if (n) { n.focus(); n.setSelectionRange(pos, pos); } };
actions.adpos = () => { const id = val('ad-pid').toUpperCase(), q = num('ad-pq'); if (!E.M.inst[id]) return toast('Unbekanntes Wertpapier.', 'dn'); if (!(q >= 0)) return toast('Ungültige Stückzahl.', 'dn'); pAct({ type: 'pos', id, qty: q }); };
document.addEventListener('change', ev => {
  const el = ev.target; if (!el.dataset || !el.dataset.p || !el.closest('.adm-tree')) return;
  const t = el.dataset.t, raw = el.value, value = t === 'n' ? parseNum(raw) : t === 'b' ? raw === 'true' : raw;
  if (t === 'n' && !isFinite(value)) { toast('Bitte eine Zahl eingeben.', 'dn'); return; }
  pAct({ type: 'set', path: el.dataset.p, value });
});

/* Spieler-Ansicht (nur lesen) */
actions.adspy = () => { if (!AD.acct) return; S.spy = { name: AD.info.name }; S.ownA = S.A; S.A = E.normalizeAccount(JSON.parse(JSON.stringify(AD.acct))); S.go('home'); };
export function spyBar() { return S.spy ? `<div class="adm-spy wrap"><span>Ansicht als <b>${esc(S.spy.name)}</b> – nur lesen</span><button class="btn sm" data-a="adspyend">Zurück zur Konsole</button></div>` : ''; }
actions.adspyend = () => { if (!S.spy) return; S.A = S.ownA || S.A; S.ownA = null; S.spy = null; S.go('admin'); };

/* ---------- Markt ---------- */
function mkHTML() {
  const ids = E.M.ids.filter(id => { const x = E.M.inst[id]; return x && !x.delisted && x.cls !== 'index' && x.cls !== 'etf' && x.cls !== 'fund'; }), m = AD.meta;
  return `<div class="adm-cards">
    <section class="card"><h2>Kurs eines Werts</h2><label class="field"><span>Wertpapier</span><select class="inp" id="ad-mid">${ids.map(id => `<option value="${id}" ${AD.mid === id ? 'selected' : ''}>${id} · ${esc(E.M.inst[id].name)}</option>`).join('')}</select></label>
      <div class="small fg2">Aktuell: <b id="ad-mpx"></b></div><label class="field"><span>Veränderung in % (−50 … +50)</span><input class="inp" id="ad-mpct" placeholder="z. B. -15"></label>
      <label class="field"><span>Schlagzeile (optional)</span><input class="inp" id="ad-mnews" maxlength="160"></label><button class="btn" data-a="adshock">Kurs bewegen</button></section>
    <section class="card"><h2>Gesamtmarkt</h2><label class="field"><span>Stärke in % (1–40)</span><input class="inp" id="ad-cpct" value="10"></label>
      <div class="adm-acts"><button class="btn ghost dn" data-a="admkt" data-v="crash">Crash auslösen</button><button class="btn ghost" data-a="admkt" data-v="rally">Rally auslösen</button></div>
      <label class="field"><span>Marktphase${m && E.M.reg ? ` (jetzt: ${esc((m.regimes.find(r => r.k === E.M.reg.k) || {}).name || E.M.reg.k)})` : ''}</span><select class="inp" id="ad-reg">${(m ? m.regimes : []).map(r => `<option value="${r.k}">${esc(r.name)}</option>`).join('')}</select></label><button class="btn ghost" data-a="adregime">Phase starten</button></section>
    <section class="card"><h2>Zentralbank</h2><div class="small fg2">Leitzins jetzt: <b>${fmt((E.M.lz ?? 0) * 100, 2)} %</b></div><label class="field"><span>Neuer Leitzins in % (0–8)</span><input class="inp" id="ad-lz" placeholder="z. B. 3,5"></label><button class="btn" data-a="adrate">Leitzins setzen</button>
      <h2 style="margin-top:18px">Handelsstopp</h2><div class="small fg2">Status: <b id="ad-halt"></b></div><div class="adm-acts"><button class="btn ghost dn" data-a="adhalt" data-v="1">Handel aussetzen</button><button class="btn ghost" data-a="adhalt" data-v="0">Handel freigeben</button></div>
      <p class="small fg2">Während des Stopps stehen alle Kurse, Orders und Hebelprodukte werden abgelehnt. Zinsen und Tagesabläufe laufen weiter.</p>
      <h2 style="margin-top:18px">Startups</h2><div class="adm-acts"><button class="btn ghost" data-a="advcatch">Ausstehendes jetzt nachholen</button></div>
      <p class="small fg2">Startups rechnen stündlich in Teilschritten. Der Knopf holt alle bis jetzt fälligen Teilschritte sofort nach (z. B. nach einem Handelsstopp) – nichts Zusätzliches.</p></section>
    <section class="card"><h2>Eigene Breaking News</h2><label class="field"><span>Schlagzeile</span><input class="inp" id="ad-ntx" maxlength="160"></label><label class="field"><span>Text (optional)</span><textarea class="inp" id="ad-nsub" rows="3" maxlength="400"></textarea></label>
      <label class="field"><span>Betroffene Kürzel (optional, Komma)</span><input class="inp" id="ad-nids" placeholder="MVDA, WELTIX"></label><label class="field"><span>Ton</span><select class="inp" id="ad-ntone"><option value="1">positiv</option><option value="0" selected>neutral</option><option value="-1">negativ</option></select></label><button class="btn" data-a="adnews">Veröffentlichen</button></section></div>`;
}
const mAct = async (body, title, warn, lines = []) => openReview({ title, lines, warn, confirm: 'Ausführen', run: async () => { const r = await api(Object.assign({ type: 'market' }, body), true); await loadMeta(); bump(); return r; } });
document.addEventListener('change', ev => { if (ev.target.id === 'ad-mid') { AD.mid = ev.target.value; update(); } });
actions.adshock = () => { const p = num('ad-mpct'); if (!isFinite(p) || !p || Math.abs(p) > 50) return toast('Bitte −50 bis +50 % eingeben.', 'dn'); AD.mid = val('ad-mid'); mAct({ op: 'shock', id: AD.mid, pct: p / 100, news: val('ad-mnews') || undefined }, 'Kurs bewegen', 'Wirkt sofort für alle Spieler.', [['Wert', esc(AD.mid)], ['Veränderung', fmt(p, 1) + ' %']]); };
actions.admkt = el => { const p = num('ad-cpct'); if (!(p >= 1 && p <= 40)) return toast('Stärke 1–40 %.', 'dn'); mAct({ op: el.dataset.v, pct: p / 100 }, el.dataset.v === 'crash' ? 'Crash auslösen' : 'Rally auslösen', 'Alle Aktien bewegen sich nach ihrem Beta. Wirkt sofort für alle Spieler.', [['Stärke', fmt(p, 0) + ' %']]); };
actions.adregime = () => mAct({ op: 'regime', k: val('ad-reg') }, 'Marktphase starten', 'Die neue Phase ändert Drift, Schwankung und Sektor-Tendenzen für die nächsten Wochen.', [['Phase', esc(($('#ad-reg').selectedOptions[0] || {}).textContent || '')]]);
actions.adrate = () => { const p = num('ad-lz'); if (!(p >= 0 && p <= 8)) return toast('Leitzins 0–8 %.', 'dn'); mAct({ op: 'rate', lz: p / 100 }, 'Leitzins setzen', 'Wirkt wie eine überraschende Zinsentscheidung: Aktien, Anleihen, Gold und Euro reagieren sofort.', [['Neuer Leitzins', fmt(p, 2) + ' %']]); };
actions.advcatch = () => openReview({ title: 'Startups aktualisieren', lines: [], warn: 'Rechnet alle bis jetzt fälligen Stunden-Teilschritte aller Startups sofort – nichts Zusätzliches.', confirm: 'Ausführen', run: async () => { const r = await api({ type: 'market', op: 'vcatch' }, true); if (r.ok) toast(r.data.msg || 'Erledigt'); bump(); return r; } });
actions.adhalt = el => mAct({ op: 'halt', on: el.dataset.v === '1' }, el.dataset.v === '1' ? 'Handel aussetzen' : 'Handel freigeben', 'Alle Spieler sehen eine Meldung im Newsfeed.');
actions.adnews = () => { const txt = val('ad-ntx'); if (txt.length < 5) return toast('Schlagzeile: mindestens 5 Zeichen.', 'dn'); const ids = val('ad-nids').split(/[,\s]+/).map(s => s.toUpperCase()).filter(id => E.M.inst[id]); mAct({ op: 'news', txt, sub: val('ad-nsub'), ids, tone: +val('ad-ntone') }, 'News veröffentlichen', 'Erscheint sofort im Newsfeed aller Spieler.', [['Schlagzeile', esc(txt)]]); };

/* ---------- Inhalte: News und Pulse nachträglich bearbeiten ---------- */
const TONE = [['1', 'positiv'], ['0', 'neutral'], ['-1', 'negativ']];
const hit = (q, ...xs) => !q || xs.some(x => String(x || '').toLowerCase().includes(q));
function ctHTML() {
  const nq = (AD.nq || '').toLowerCase(), pq = (AD.pq || '').toLowerCase();
  const news = E.M.news.filter(n => hit(nq, n.txt, n.sub, (n.ids || []).join(' '))).slice(0, 25), ne = AD.ne !== undefined ? E.M.news.find(n => n.n === AD.ne) : null;
  const P = E.M.pulse && E.M.pulse.byId ? E.M.pulse.byId : {}, posts = Object.values(P).filter(p => hit(pq, p.tx, p.nm, p.h, p.id)).sort((a, b) => b.t - a.t).slice(0, 25), pe = AD.pe !== undefined ? P[AD.pe] : null;
  const row = (sel, a, v, t, main, meta) => `<button class="adm-ct${sel ? ' on' : ''}" data-a="${a}" data-v="${v}"><span class="small fg2">${dt(t)}${meta ? ' · ' + meta : ''}</span><span>${main}</span></button>`;
  const nForm = ne ? `<div class="adm-ed"><label class="field"><span>Schlagzeile</span><input class="inp" id="ad-ne-tx" maxlength="160" value="${esc(ne.txt)}"></label>
      <label class="field"><span>Text</span><textarea class="inp" id="ad-ne-sub" rows="3" maxlength="400">${esc(ne.sub || '')}</textarea></label>
      <label class="field"><span>Ton</span><select class="inp" id="ad-ne-tone">${TONE.map(([v, l]) => `<option value="${v}" ${String(ne.tone || 0) === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <div class="adm-acts"><button class="btn" data-a="adnsave">Speichern</button><button class="btn ghost dn" data-a="adndel">Löschen</button><button class="btn ghost" data-a="adnx">Abbrechen</button></div>
      <p class="small fg2">Kurswirkung und betroffene Werte bleiben unverändert – nur Text und Ton ändern sich, bei allen Spielern sofort.</p></div>` : '';
  const pForm = pe ? `<div class="adm-ed"><div class="small fg2">${esc(pe.nm)} (@${esc(pe.h)})${pe.id ? ` · $${esc(pe.id)}` : ''}${pe.del ? ' · entfernt' : ''}</div>
      <label class="field"><span>Text</span><textarea class="inp" id="ad-pe-tx" rows="3" maxlength="${E.PULSE.len}">${esc(pe.tx)}</textarea></label>
      <div class="adm-acts"><button class="btn" data-a="adpsave">Speichern</button>${pe.del ? '' : '<button class="btn ghost dn" data-a="adpdel">Entfernen</button>'}<button class="btn ghost" data-a="adpx">Abbrechen</button></div>
      <p class="small fg2">Bearbeitete Beiträge tragen die Marke „Moderiert“. Wertung, Votes und Kurswirkung bleiben unverändert.</p></div>` : '';
  return `<div class="adm-cards">
    <section class="card"><h2>News bearbeiten</h2><input class="inp" id="ad-nq" placeholder="Schlagzeile, Text oder Kürzel suchen …" value="${esc(AD.nq || '')}">${nForm}
      <div class="adm-cts">${news.length ? news.map(n => row(ne && ne.n === n.n, 'adnsel', n.n, n.t, esc(n.txt), [n.tone > 0 ? '<span class="up">positiv</span>' : n.tone < 0 ? '<span class="dn">negativ</span>' : 'neutral', (n.ids || []).slice(0, 3).join(', '), n.ed ? 'bearbeitet' : ''].filter(Boolean).join(' · '))).join('') : '<p class="small fg2">Keine Meldung gefunden.</p>'}</div></section>
    <section class="card"><h2>Pulse moderieren</h2><input class="inp" id="ad-pq" placeholder="Text, Name oder Kürzel suchen …" value="${esc(AD.pq || '')}">${pForm}
      <div class="adm-cts">${posts.length ? posts.map(p => row(pe && pe.n === p.n, 'adpsel', p.n, p.t, esc(p.tx), [esc(p.nm), p.id ? '$' + esc(p.id) : '', p.re !== null && p.re !== undefined ? 'Antwort' : '', p.del ? 'entfernt' : p.mod ? 'moderiert' : ''].filter(Boolean).join(' · '))).join('') : '<p class="small fg2">Kein Beitrag gefunden.</p>'}</div></section></div>`;
}
const keepFocus = (id, el) => { const pos = el.selectionStart; bump(); const n = $('#' + id); if (n) { n.focus(); n.setSelectionRange(pos, pos); } };
inputs['ad-nq'] = el => { AD.nq = el.value; keepFocus('ad-nq', el); };
inputs['ad-pq'] = el => { AD.pq = el.value; keepFocus('ad-pq', el); };
actions.adnsel = el => { AD.ne = Number(el.dataset.v); bump(); const f = $('#ad-ne-tx'); if (f) f.focus(); };
actions.adpsel = el => { AD.pe = Number(el.dataset.v); bump(); const f = $('#ad-pe-tx'); if (f) f.focus(); };
actions.adnx = () => { AD.ne = undefined; bump(); };
actions.adpx = () => { AD.pe = undefined; bump(); };
const cAct = async (body, msg) => { const r = await api(Object.assign({ type: 'market' }, body), true); if (!r.ok) { toast(r.error || 'Fehler', 'dn'); return r; } toast(msg); return r; };
actions.adnsave = async () => { const txt = val('ad-ne-tx'); if (txt.length < 5) return toast('Schlagzeile: mindestens 5 Zeichen.', 'dn'); const n = AD.ne, r = await cAct({ op: 'nedit', n, txt, sub: val('ad-ne-sub'), tone: +val('ad-ne-tone') }, 'Meldung aktualisiert'); if (r.ok) { const x = E.M.news.find(k => k.n === n); if (x) Object.assign(x, { txt, sub: val('ad-ne-sub'), tone: +val('ad-ne-tone'), ed: 1 }); AD.ne = undefined; bump(); } };
actions.adndel = () => { const n = AD.ne, x = E.M.news.find(k => k.n === n); if (!x) return; openReview({ title: 'Meldung löschen', lines: [['Schlagzeile', esc(x.txt)]], warn: 'Die Meldung verschwindet bei allen Spielern aus dem Newsfeed. Bereits eingetretene Kurswirkungen bleiben.', confirm: 'Löschen', run: async () => { const r = await cAct({ op: 'ndel', n }, 'Meldung gelöscht'); if (r.ok) { const i = E.M.news.findIndex(k => k.n === n); if (i >= 0) E.M.news.splice(i, 1); AD.ne = undefined; bump(); } return r; } }); };
actions.adpsave = async () => { const tx = val('ad-pe-tx'); if (tx.length < 3) return toast('Bitte einen Text eingeben.', 'dn'); const r = await cAct({ op: 'pedit', n: AD.pe, tx }, 'Beitrag aktualisiert'); if (r.ok) { AD.pe = undefined; bump(); } };
actions.adpdel = () => { const n = AD.pe, p = (E.M.pulse.byId || {})[n]; if (!p) return; openReview({ title: 'Beitrag entfernen', lines: [['Autor', esc(p.nm)], ['Text', esc(p.tx.slice(0, 120))]], warn: 'Der Beitrag wird für alle Spieler durch „[Beitrag von der Moderation entfernt]“ ersetzt.', confirm: 'Entfernen', run: async () => { const r = await cAct({ op: 'pdel', n }, 'Beitrag entfernt'); if (r.ok) { AD.pe = undefined; bump(); } return r; } }); };

/* ---------- Monitoring ---------- */
function moHTML() {
  const m = AD.mon; if (!m) return '<p class="note">Lade …</p>';
  const u = m.usage, bar = (v, max) => `<div class="meter" style="margin:4px 0 10px"><i style="width:${Math.min(100, v / max * 100).toFixed(1)}%;${v / max > 0.7 ? 'background:var(--dn)' : ''}"></i></div>`;
  return `<div class="adm-acts"><button class="btn sm ghost" data-a="admon">Aktualisieren</button></div><div class="adm-cards">
    <section class="card"><h2>Cloudflare heute (${esc(u.day)})</h2><div class="lines"><div><span>Anfragen</span><b>${fmt(u.req, 0)} / ${fmt(u.budget.req, 0)}</b></div></div>${bar(u.req, u.budget.req)}<div class="lines"><div><span>Geschriebene Zeilen</span><b>${fmt(u.wr, 0)} / ${fmt(u.budget.wr, 0)}</b></div></div>${bar(u.wr, u.budget.wr)}<div class="lines"><div><span>Laufzeit (GB-s)</span><b>${fmt(u.gbs, 0)} / ${fmt(u.budget.gbs, 0)}</b></div></div>${bar(u.gbs, u.budget.gbs)}<div class="lines"><div><span>Geschrieben</span><b>${fmt(u.mbWritten, 0)} MB</b></div><div><span>Takt</span><b>${fmt((u.tickMs || 0) / 1000, 0)} s</b></div></div></section>
    <section class="card"><h2>Spieler & Verbindungen</h2><div class="lines"><div><span>Spieler</span><b>${m.players}</b></div><div><span>Offene Verbindungen</span><b>${m.sockets}</b></div><div><span>Online</span><b>${m.online.map(esc).join(', ') || '–'}</b></div><div><span>Zentralbank-Reserve</span><b>${fmtE(m.bank.reserve, 0)}</b></div></div></section>
    <section class="card"><h2>Zustandsgrößen</h2><div class="lines"><div><span>Marktzustand</span><b>${kb(m.market)}</b></div><div><span>News & Pulse</span><b>${kb(m.feed)}</b></div><div><span>Alle Konten</span><b>${kb(m.accts)}</b></div><div><span>Wertpapiere</span><b>${m.inst}</b></div>${m.top.map(x => `<div><span>Konto ${esc(x.name)}</span><b>${kb(x.b)}</b></div>`).join('')}<div><span>Zuletzt gesichert</span><b>${dt(m.lastHot)}</b></div></div></section>
    <section class="card"><h2>Casino (Haus)</h2><div class="lines"><div><span>Saldo heute</span><b class="${m.cas ? (m.cas.day >= 0 ? 'up' : 'dn') : ''}">${m.cas ? fmtE(m.cas.day, 0) : '–'}</b></div><div><span>Saldo gesamt</span><b>${m.cas ? fmtE(m.cas.tot, 0) : '–'}</b></div></div><p class="note">Positiv = das Haus (Reserve) hat gewonnen.</p></section>
    <section class="card"><h2>Auffällige Startup-Deals</h2>${(m.vxfl || []).length ? `<div class="adm-log">${m.vxfl.map(f => `<div><small class="fg2">${dt(f.t)}</small> ${esc(f.b)} ← ${esc(f.s)} · ${esc(f.co)} · ${fmtE(f.P, 0)} <small class="fg2">(fair ${fmtE(f.fair, 0)}, ${f.dev >= 0 ? '+' : ''}${fmt(f.dev * 100, 0)} %, ${f.n}. Deal in 14 Tagen)</small></div>`).join('')}</div>` : '<p class="note">Keine Auffälligkeiten. Markiert werden Deals mit mehr als 10 % Abweichung von der fairen Bewertung oder ab dem 3. Deal desselben Paars in 14 Tagen.</p>'}</section>
    <section class="card"><h2>Admin-Protokoll</h2><div class="adm-log">${(m.log || []).map(l => `<div><small class="fg2">${dt(l.t)}</small> ${esc(l.what)}</div>`).join('') || '<p class="note">Noch keine Eingriffe.</p>'}</div></section></div>`;
}
actions.admon = async () => { await loadMon(); bump(); };

/* ---------- Einstellungen ---------- */
function cfHTML() {
  const m = AD.meta; if (!m) return '<p class="note">Lade …</p>';
  const c = m.cfg, e = m.env, row = (k, l, unit) => `<label class="field"><span>${l} <small class="fg2">(Standard ${fmt(e[k], k === 'leagueShare' ? 2 : 0)}${unit})</small></span><input class="inp" id="ad-c-${k}" value="${c[k]}"></label>`;
  const a = m.ann && m.ann.until > Date.now() ? m.ann : null;
  return `<div class="adm-cards"><section class="card"><h2>Spiel-Einstellungen</h2>${row('start', 'Startkapital neuer Konten', ' €')}${row('bonus', 'Tagesbonus', ' €')}${row('relief', 'Insolvenzhilfe', ' €')}${row('maxUsers', 'Maximale Spielerzahl', '')}${row('reserve', 'Zentralbank-Reserve (setzt sofort den Bestand)', ' €')}${row('leagueShare', 'Ligapool (Anteil der Reserve je Woche, 0–0,2)', '')}
      <label class="field"><span>Registrierung</span><select class="inp" id="ad-c-reg"><option value="1" ${c.reg ? 'selected' : ''}>offen</option><option value="0" ${c.reg ? '' : 'selected'}>geschlossen</option></select></label>
      <label class="field"><span>Neuer Einladungscode (leer = unverändert)</span><input class="inp" id="ad-c-inv" autocomplete="off"></label>
      <div class="adm-acts"><button class="btn" data-a="adcfg">Speichern</button><button class="btn ghost" data-a="adcfgdef">Auf Standard zurücksetzen</button></div><p class="small fg2">Gilt sofort, ohne neuen Deploy. Bestehende Konten behalten ihr Geld. Die Reserve wird beim Speichern direkt auf den eingegebenen Betrag gesetzt (nicht auf „Standard“ zurückgesetzt); Zinsen auf Festgeld und Guthaben kommen nicht mehr aus der Reserve.</p></section>
    <section class="card"><h2>Ankündigung an alle</h2>${a ? `<p class="note">Aktiv bis ${dt(a.until)}: „${esc(a.txt)}“</p>` : ''}<label class="field"><span>Text</span><textarea class="inp" id="ad-ann" rows="3" maxlength="300">${a ? esc(a.txt) : ''}</textarea></label><label class="field"><span>Dauer in Stunden</span><input class="inp" id="ad-annh" value="24"></label>
      <div class="adm-acts"><button class="btn" data-a="adann">Senden</button>${a ? '<button class="btn ghost" data-a="adannoff">Entfernen</button>' : ''}</div></section></div>`;
}
actions.adcfg = async () => { const b = { type: 'cfg', reg: val('ad-c-reg') === '1' }; for (const k of ['start', 'bonus', 'relief', 'maxUsers', 'reserve', 'leagueShare']) { const x = num('ad-c-' + k); if (!isFinite(x) || x < 0) return toast(`Ungültiger Wert: ${k}`, 'dn'); b[k] = x; } const inv = val('ad-c-inv'); if (inv) b.invite = inv; await api(b); await loadMeta(); bump(); };
actions.adcfgdef = async () => { await api({ type: 'cfg', start: null, bonus: null, relief: null, maxUsers: null, leagueShare: null, reg: true, invite: '' }); await loadMeta(); bump(); };
actions.adann = async () => { const txt = val('ad-ann'); if (txt.length < 3) return toast('Bitte einen Text eingeben.', 'dn'); await api({ type: 'ann', txt, hours: num('ad-annh') || 24 }); await loadMeta(); bump(); };
actions.adannoff = async () => { await api({ type: 'ann', txt: '' }); await loadMeta(); bump(); };

/* ---------- Startup-Monitor mit Prognose ---------- */
const VK = { val: 'Bewertung / Marktkap.', arr: 'ARR', rev: 'Umsatz', ebit: 'EBIT', cash: 'Kasse', cust: 'Kunden', pmf: 'PMF', share: 'Marktanteil', moral: 'Moral' };
const ST = { private_startup: 'privat', public_listed: 'börsennotiert', failed: 'gescheitert', sold: 'verkauft' };
const STG = ['Garage', 'Traction', 'Scale-Up', 'Börsenreif'];
const big = x => !isFinite(x) ? '–' : Math.abs(x) >= 1e4 ? E.fmtBig(x) + ' €' : fmtE(x, 0);
const short = x => { const a = Math.abs(x); return a >= 1e12 ? fmt(x / 1e12, 1) + ' Bio.' : a >= 1e9 ? fmt(x / 1e9, 1) + ' Mrd.' : a >= 1e6 ? fmt(x / 1e6, 1) + ' Mio.' : a >= 1e4 ? fmt(x / 1e3, 0) + ' Tsd.' : fmt(x, 0); };
const fmtK = k => k === 'cust' ? short : ['pmf', 'share', 'moral'].includes(k) ? (x => fmt(x * 100, k === 'share' ? 1 : 0) + ' %') : short;
const dShort = t => new Date(t).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' });
async function loadVs() { const r = await api({ type: 'ventures' }, true); if (r.data.list) { AD.vs = r.data.list; if (AD.vsel && !AD.vs.some(s => s.owner === AD.vsel)) AD.vsel = null; } }
const growth = s => { const h = s.hist || []; return h.length > 1 && h[h.length - 2].arr > 0 ? h[h.length - 1].arr / h[h.length - 2].arr - 1 : null; };
function vsHTML() {
  if (!AD.vs) return '<p class="note">Lade …</p>';
  const so = AD.vsort || 'val', L = AD.vs.slice().sort((a, b) => so === 'g' ? (growth(b) ?? -9) - (growth(a) ?? -9) : (b[so] || 0) - (a[so] || 0));
  const th = (k, l) => `<th><button class="adm-th ${so === k ? 'on' : ''}" data-a="advsort" data-v="${k}">${l}</button></th>`;
  const table = L.length ? `<div class="tbl"><table class="adm-vt"><thead><tr><th>Startup</th><th>Status</th>${th('val', 'Bewertung')}${th('arr', 'ARR')}${th('g', 'Wachstum')}<th>EBIT</th><th>Kasse</th><th>Runway</th><th>PMF</th><th>Kunden</th></tr></thead><tbody>${L.map(s => { const h = s.hist || [], q = h[h.length - 1], g = growth(s);
    return `<tr class="${AD.vsel === s.owner ? 'on' : ''}" data-a="advsel" data-v="${esc(s.owner)}"><td><b>${esc(s.name)}</b><small class="fg2" style="display:block">${esc(s.owner)} · ${esc(s.model || '')}</small></td><td>${ST[s.status] || esc(s.status)}${s.status === 'private_startup' ? ' · ' + STG[s.stage] : s.tk ? ' · ' + esc(s.tk) : ''}</td><td class="num">${big(s.val)}</td><td class="num">${big(s.arr)}</td><td class="num ${g === null ? '' : g >= 0 ? 'up' : 'dn'}">${g === null ? '–' : (g >= 0 ? '+' : '') + fmt(g * 100, 1) + ' %'}</td><td class="num ${q && q.ebit < 0 ? 'dn' : ''}">${q ? big(q.ebit) : '–'}</td><td class="num">${big(s.cash)}</td><td class="num">${s.runway === null ? '∞' : fmt(s.runway, 1) + ' M.'}</td><td class="num">${fmt((s.pmf || 0) * 100, 0)} %</td><td class="num">${fmt(s.cust || 0, 0)}</td></tr>`; }).join('')}</tbody></table></div>` : '<p class="empty">Noch hat kein Spieler ein Startup gegründet.</p>';
  return `<div class="adm-acts"><button class="btn sm ghost" data-a="advsload">Aktualisieren</button><span class="small fg2">${AD.vs.length} Startups · Klick auf eine Zeile zeigt Verlauf und Prognose</span></div>${table}${AD.vsel ? vsDetail() : ''}`;
}
function driversHTML(d) {
  if (!d) return '<p class="note">Lade Geschäftsmodell …</p>';
  const pc = (x, n = 0) => fmt(x * 100, n) + ' %', warn = [];
  if (d.hyper && d.ready === false) warn.push(`Hyperscaling verfrüht: ${d.pmf < 0.8 ? `PMF ${pc(d.pmf)} < 80 %` : ''}${d.pmf < 0.8 && d.ratio < 3 ? ', ' : ''}${d.ratio < 3 ? `LTV/CAC ${fmt(d.ratio, 1)} < 3` : ''} – Churn ×2,6`);
  if (d.hyperOk && !d.hyper && d.ready) warn.push('Bereit für Hyperscaling (PMF ≥ 80 %, LTV/CAC ≥ 3)');
  if (d.capUse !== null && d.capUse > 0.9) warn.push(`Kapazität zu ${pc(d.capUse)} ausgelastet${d.capBuild ? ' – Ausbau läuft' : ' – ohne Ausbau kein weiteres Wachstum'}`);
  if (d.share > 0.3) warn.push(`Marktanteil ${pc(d.share)} – Sättigung bremst Neukunden`);
  if (d.bl && d.blHype >= 0.3) warn.push(`Launch-Backlog: Hype ausgereizt – längeres Halten bringt nur noch Leak-Risiko und Board-Druck`);
  if (d.trial && d.trial.phase < 4) warn.push(`Studie: ${d.trial.name}, ${pc(Math.min(1, d.trial.prog))} – Umsatz erst nach Zulassung`);
  const rows = [['Geschäftsmodell', esc(d.model)], ['Hyperscaling', d.hyperOk ? (d.hyper ? (d.ready ? 'an · bereit' : 'an · verfrüht') : (d.ready ? 'aus · bereit' : 'aus · nicht bereit')) : 'nicht möglich'], ['LTV/CAC', fmt(d.ratio, 1)], ['Churn je Quartal', pc(d.churn, 1)], ['Bruttomarge', pc(d.gm)], ['CAC / ARPU', `${fmtE(d.cac, 0)} / ${fmtE(d.arpu, 0)}`],
    ['Marktanteil', `${pc(d.share, 1)} · Grenze ${big(d.lim)}`], ...(d.cap !== null ? [['Kapazität', isFinite(d.cap) ? `Stufe ${d.capLvl} · ${fmt(d.cap, 0)} Kunden · ${pc(d.capUse || 0)}` : '–']] : []), ...(d.trial ? [['Studie', `${esc(d.trial.name)} · ${pc(Math.min(1, d.trial.prog))}`]] : []),
    ...(d.slots ? [['Fokusbaum', `${d.lanes.map(l => `${esc(l.name)} ${l.n}/${l.N}${l.rk > l.n - (l.ms ? 1 : 0) ? ` (${l.rk} Stufen)` : ''}${l.ms ? ` · ∞ ${l.ms}` : ''}`).join(' · ')}`], ['Projekte / PMF-Decke', `${d.proj} von ${d.slots} Slots · ${pc(d.pmfCap)}`], ['Fokus', `max ${fmt(d.fmax, 0)} · +${fmt(d.freg, 1)}/Tag${d.ipoCut ? ` · IPO-Schwelle −${pc(d.ipoCut)}` : ''}`], ['F&E-Auslastung', d.rd && d.rd.n ? `deckt ${d.rd.full} von ${d.rd.n} Projekten · Ø ${pc(d.rd.avg)} Tempo` : 'kein Projekt'], ['Launch-Backlog', d.bl ? `${d.bl} Feature${d.bl > 1 ? 's' : ''} · Hype +${pc(d.blHype)} · ${d.ship === 'hold' ? 'sammeln' : 'automatisch'}` : (d.ship === 'hold' ? 'leer · sammeln' : 'leer')]] : []),
    ['IPO-Schwelle', big(d.ipoArr) + ' ARR'], ['Budget je Quartal', big(d.budget)], ['Vertrieb / F&E', `${pc(d.rates.s)} / ${pc(d.rates.r)} der Kasse`],
    ['Kategorie', `${esc(d.catName)} (Stufe ${d.cat} von 4)`], ['Regionen', d.regs.length ? d.regs.map(r => ({ eu: 'EU', us: 'USA', asia: 'Asien' }[r] || r)).join(', ') : 'nur Heimatmarkt'],
    ['Bewertungsdecke heute', `${big(d.ceilNow.lo)} – ${big(d.ceilNow.hi)}`], ['Decke bei Weltstandard', `${big(d.ceilTop.lo)} – ${big(d.ceilTop.hi)}`]];
  const req = d.catReq ? `<div class="small" style="margin-top:8px"><b>Nächster Durchbruch: ${esc(d.catNext)}</b> ${info('vcat')}<div class="adm-req">${d.catReq.map(r => `<span class="${r[1] ? 'up' : 'dn'}">${r[1] ? '✓' : '✗'} ${esc(r[0])}</span>`).join('')}</div></div>` : '<div class="small up" style="margin-top:8px">Höchste Kategorie erreicht.</div>';
  return `<div class="adm-drv"><div class="adm-kpi">${rows.map(([l, v]) => `<div><span>${l}</span><b>${v}</b></div>`).join('')}</div>${req}${warn.length ? `<ul class="adm-warn">${warn.map(w => `<li>${w}</li>`).join('')}</ul>` : ''}</div>`;
}
function optHTML(op, f, ip) {
  if (!op) return ''; const p = op.pol, fc = op.fc, n = f.n - 1, pc = x => fmt(x * 100, 0) + ' %', q = r => r && r.q50 ? `${r.q50} Q` : r && r.listed ? 'börsennotiert' : '–';
  const row = (l, a, b, fmtF, better = (x, y) => y > x) => `<tr><td>${l}</td><td class="num">${fmtF(a)}</td><td class="num"><b class="${better(a, b) ? 'up' : ''}">${fmtF(b)}</b></td></tr>`;
  const set = [['Vertrieb', pc(p.sR) + ' der Kasse je Quartal'], ['F&E', pc(p.rR) + ' der Kasse je Quartal'], ['Preisniveau', fmt(p.pl * 100, 0) + ' %'], ['Effizienz', pc(p.eff)], ...(p.hyper ? [['Hyperscaling', p.hyper === 'auto' ? 'automatisch (an, sobald bereit und finanziert)' : 'aus']] : []), ...(p.cap ? [['Kapazität', p.cap === 'auto' ? 'bei ≥ 85 % Auslastung ausbauen' : 'nicht ausbauen']] : []), ['VC-Runden', AD.vvc === false ? 'ablehnen' : 'Smart Money annehmen']];
  return `<div class="adm-opt"><h3 class="adm-h3" style="margin-top:0">Optimale Strategie ${info('voptimal')}</h3><div class="adm-kpi">${set.map(([l, v]) => `<div><span>${l}</span><b>${v}</b></div>`).join('')}</div>
    <div class="tbl"><table><thead><tr><th>Nach ${f.n} Quartalen (Median)</th><th class="num">Aktueller Kurs</th><th class="num">Optimal</th></tr></thead><tbody>
      ${row('Wert des Gründeranteils', fc.k.own.p50[n], f.k.own.p50[n], big)}${row('Bewertung', fc.k.val.p50[n], f.k.val.p50[n], big)}${row('ARR', fc.k.arr.p50[n], f.k.arr.p50[n], big)}${row('Kasse', fc.k.cash.p50[n], f.k.cash.p50[n], big)}
      ${row('Insolvenzrisiko', fc.sum.fail, f.sum.fail, pc, (x, y) => y < x)}<tr><td>Börsengang</td><td class="num">${q(op.ipc)}</td><td class="num"><b class="${ip && op.ipc && ip.q50 && (!op.ipc.q50 || ip.q50 < op.ipc.q50) ? 'up' : ''}">${q(ip)}</b></td></tr></tbody></table></div>
    <p class="small fg2">${op.tried} Strategien mit je ${op.runs} Verläufen über ${op.horizon} Quartale verglichen; Ziel: höchster Wert des Gründeranteils bei höchstens 10 % Insolvenzrisiko.</p></div>`;
}
function ipoHTML(ip, s) {
  if (s.status !== 'private_startup') return `<div class="adm-ipo"><b>${s.status === 'public_listed' ? 'Bereits börsennotiert' : 'Kein aktives Startup'}</b></div>`;
  if (!ip) return '';
  const q = n => `${n} ${n === 1 ? 'Quartal' : 'Quartalen'}`, d = t => t ? dShort(t) : '–';
  return `<div class="adm-ipo"><span class="small fg2">Börsengang realistisch ${info('vipo')}</span>${ip.q50 ? `<b class="adm-ipo-big">in ${q(ip.q50)}</b><span>Median, etwa ${d(ip.t50)} · Spanne ${ip.q10}–${ip.q90} Quartale (${d(ip.t10)} bis ${d(ip.t90)})</span>` : `<b class="adm-ipo-big">nicht in Sicht</b><span>in keinem simulierten Verlauf innerhalb von ${ip.maxQ} Quartalen</span>`}
    <span class="small fg2">Chance innerhalb von ${ip.maxQ} Quartalen: <b>${fmt(ip.p * 100, 0)} %</b>${ip.fail > 0.01 ? ` · vorher insolvent: ${fmt(ip.fail * 100, 0)} %` : ''}${ip.need ? ` · mindestens noch ${q(ip.need)} bis zur Mindest-Historie` : ''} · 1 Quartal = ${ip.qd} Tage (Board-Periode)</span></div>`;
}
function vsDetail() {
  const s = AD.vs.find(z => z.owner === AD.vsel); if (!s) return ''; const k = AD.vk || 'val', fc = AD.vfc && AD.vfc.owner === s.owner ? AD.vfc.f : null, ip = AD.vfc && AD.vfc.owner === s.owner ? AD.vfc.ip : null, listed = s.status === 'public_listed';
  const full = AD.vfull && AD.vfull.owner === s.owner ? AD.vfull.v : null, drv = full ? E.ventureDrivers(full) : null, scs = full ? E.simScenarios(full) : ['cur'], sc = scs.includes(AD.vscen) ? AD.vscen : 'cur';
  const kpi = [[listed ? 'Marktkapitalisierung' : 'Bewertung', big(s.val)], ['ARR', big(s.arr)], ['Kasse', big(s.cash)], ['Runway', s.runway === null ? 'unbegrenzt' : fmt(s.runway, 1) + ' Monate'], ['Gründeranteil', fmt((s.founder || 0) * 100, 1) + ' %'], ['Board', fmt(s.board || 0, 0)], ['Moral', s.moral === null ? '–' : fmt(s.moral * 100, 0) + ' %'], ['Quartale', `${(s.hist || []).length} × ${s.qd} Tage`]];
  const keys = Object.keys(VK).filter(x => fc || !['share', 'moral'].includes(x)), S = fc ? fc.sum : null, n = AD.vn || 8, job = AD.vjob && AD.vjob.owner === s.owner ? AD.vjob : null;
  const end = fc ? `<div class="tbl"><table><thead><tr><th>Kennzahl in ${n} Quartalen (${dShort(fc.t[fc.n - 1])})</th><th class="num">Pessimistisch (P10)</th><th class="num">Median</th><th class="num">Optimistisch (P90)</th></tr></thead><tbody>${Object.entries(E.FC_KEYS).map(([key, l]) => { const a = fc.k[key], f = key === 'cust' ? (x => fmt(x, 0)) : ['pmf', 'share', 'moral'].includes(key) ? fmtK(key) : big; return `<tr><td>${l}</td><td class="num">${f(a.p10[fc.n - 1])}</td><td class="num"><b>${f(a.p50[fc.n - 1])}</b></td><td class="num">${f(a.p90[fc.n - 1])}</td></tr>`; }).join('')}</tbody></table></div>
    <div class="lines"><div><span>Insolvenzrisiko im Zeitraum</span><b class="${S.fail > 0.2 ? 'dn' : ''}">${fmt(S.fail * 100, 0)} %</b></div>${S.ipoP === null ? '' : `<div><span>Börsenreif innerhalb von ${n} Quartalen</span><b>${fmt(S.ipoP * 100, 0)} %</b></div>`}<div><span>Wahrscheinliche Phase am Ende</span><b>${S.stage < 0 ? 'insolvent' : STG[S.stage] || '–'}</b></div>
      ${S.prem > 0.05 ? `<div><span>Quartale mit verfrühtem Hyperscaling</span><b class="dn">${fmt(S.prem * 100, 0)} %</b></div>` : ''}${S.capHit > 0.05 ? `<div><span>Kapazitätsgrenze erreicht</span><b>${fmt(S.capHit * 100, 0)} % der Verläufe</b></div>` : ''}${S.tamHit > 0.05 ? `<div><span>Markt- bzw. Kartellgrenze erreicht</span><b>${fmt(S.tamHit * 100, 0)} % der Verläufe</b></div>` : ''}
      ${S.vc ? `<div><span>Angenommene VC-Runden je Verlauf</span><b>${fmt(S.rounds, 1)}</b></div>` : ''}${S.caps ? `<div><span>Kapazitätsausbauten (Median)</span><b>${fmt(S.caps, 0)}</b></div>` : ''}<div><span>Produkt-Releases (Median)</span><b>${fmt(S.rels || 0, 0)}</b></div>${S.bridge > 0.05 ? `<div><span>Brückenfinanzierung nötig</span><b>${fmt(S.bridge * 100, 0)} %</b></div>` : ''}</div>
    <p class="small fg2">Gerechnet mit dem echten Spielmodell (${fc.runs} Verläufe, Tagesschritte inkl. Hyperscaling, Unit Economics, Kapazität und Ausbau, Studien, B2B-Pipeline, Produkt-Releases, Bauteile, Markt- und Kartellgrenzen). Szenario: ${esc(AD.vfc && AD.vfc.opt ? 'Optimal' : E.SIM_SCEN[fc.scen])}${S.vc ? ', angebotene VC-Runden werden angenommen' : ', ohne neue VC-Runden'}. Nicht enthalten sind Zufallsereignisse mit Entscheidung (Krisen, Ereignis-Deck, Rivalen-Angriffe, Kartellverfahren) – sie können einen Verlauf im Spiel deutlich verschlechtern.</p>` : '';
  return `<section class="sec"><h2>${esc(s.name)} <span class="tag">${esc(s.owner)}</span> <span class="tag">${ST[s.status] || esc(s.status)}</span></h2>
    <div class="adm-kpi">${kpi.map(([l, v]) => `<div><span>${l}</span><b>${v}</b></div>`).join('')}</div>
    <h3 class="adm-h3">Treiber des Geschäftsmodells</h3>${driversHTML(drv)}
    <div class="adm-acts"><div class="seg">${keys.map(x => `<button data-a="advk" data-v="${x}" class="${k === x ? 'on' : ''}">${VK[x]}</button>`).join('')}</div></div>
    <canvas class="chart adm-fan" id="ad-fan"></canvas>
    <div class="adm-acts"><span class="adm-f"><span class="small fg2">Horizont</span><div class="seg">${[4, 8, 12].map(x => `<button data-a="advn" data-v="${x}" class="${n === x ? 'on' : ''}">${x} Quartale</button>`).join('')}</div></span>
      <span class="adm-f"><span class="small fg2">Szenario</span><div class="seg">${scs.map(x => `<button data-a="advscen" data-v="${x}" class="${sc === x ? 'on' : ''}">${E.SIM_SCEN[x]}</button>`).join('')}</div></span>
      ${listed ? '' : `<label class="adm-f small"><input type="checkbox" id="ad-vvc" ${AD.vvc === false ? '' : 'checked'}> VC-Runden annehmen</label>`}
      <button class="btn sm" data-a="advfc" ${full && !job ? '' : 'disabled'}>${job ? `Rechne … ${fmt(job.p * 100, 0)} %` : fc ? 'Neu berechnen' : 'Prognose berechnen'}</button>${info('vforecast')}</div>
    ${dayHTML(s, AD.vfull && AD.vfull.owner === s.owner ? AD.vfull : null)}
    ${topHTML(s, full)}
    ${AD.vfc && AD.vfc.owner === s.owner ? optHTML(AD.vfc.opt, fc, ip) : ''}${ipoHTML(ip, s)}${end}
    ${(s.hist || []).length ? `<details><summary class="small">Bisherige Quartale (${s.hist.length})</summary><div class="tbl"><table><thead><tr><th>Quartal</th><th class="num">ARR</th><th class="num">Umsatz</th><th class="num">EBIT</th><th class="num">Kasse</th><th class="num">Kunden</th><th class="num">${listed ? 'Marktkap.' : 'Bewertung'}</th></tr></thead><tbody>${s.hist.slice().reverse().map(q => `<tr><td>${esc(q.q || dShort(q.t))}</td><td class="num">${big(q.arr)}</td><td class="num">${big(q.rev)}</td><td class="num ${q.ebit < 0 ? 'dn' : ''}">${big(q.ebit)}</td><td class="num">${big(q.cash)}</td><td class="num">${fmt(q.cust || 0, 0)}</td><td class="num">${big(q.val)}</td></tr>`).join('')}</tbody></table></div></details>` : ''}</section>`;
}
function drawVs() {
  const cv = $('#ad-fan'), s = AD.vs && AD.vs.find(z => z.owner === AD.vsel); if (!cv || !s) return;
  const k = AD.vk || 'val', fc = AD.vfc && AD.vfc.owner === s.owner ? AD.vfc.f : null, hist = (s.hist || []).filter(q => isFinite(q[k])).map(q => [q.t, q[k]]);
  drawFan(cv, hist, fc && fc.k[k] ? Object.assign({ t: fc.t }, fc.k[k]) : null, { fmt: fmtK(k) });
}
async function loadFull(owner) { const r = await api({ type: 'acct', name: owner }, true); const v = r.data.acct && r.data.acct.venture; if (v && AD.vsel === owner) { AD.vfull = { owner, v, A: r.data.acct }; bump(); } }
actions.advsload = async () => { await loadVs(); AD.vfc = null; AD.vfull = null; if (AD.vsel) loadFull(AD.vsel); bump(); };
actions.advsort = el => { AD.vsort = el.dataset.v; bump(); };
actions.advsel = el => { AD.vsel = AD.vsel === el.dataset.v ? null : el.dataset.v; AD.vscen = 'cur'; if (AD.vsel && !(AD.vfull && AD.vfull.owner === AD.vsel)) loadFull(AD.vsel); bump(); };
actions.advk = el => { AD.vk = el.dataset.v; bump(); };
actions.advn = el => { AD.vn = +el.dataset.v; if (AD.vfc) actions.advfc(); else bump(); };
actions.advscen = el => { AD.vscen = el.dataset.v; if (AD.vfc) actions.advfc(); else bump(); };
document.addEventListener('change', ev => { if (ev.target.id === 'ad-vvc') { AD.vvc = ev.target.checked; if (AD.vfc) actions.advfc(); } });
// Prognose und IPO-Schätzung in Häppchen rechnen (Seite bleibt bedienbar), Fortschritt im Knopf
// Rechnen in Häppchen (Seite bleibt bedienbar). Optimal: erst Strategiesuche, dann beste Strategie und aktueller Kurs zum Vergleich.
actions.advfc = () => {
  const s = AD.vs.find(z => z.owner === AD.vsel), full = AD.vfull && AD.vfull.owner === AD.vsel ? AD.vfull.v : null; if (!s || !full || (AD.vjob && AD.vjob.owner === s.owner)) return;
  const sc = E.simScenarios(full).includes(AD.vscen) ? AD.vscen : 'cur', o = { periods: AD.vn || 8, scen: sc === 'optimal' ? 'cur' : sc, vc: AD.vvc !== false, now: Math.max(E.M.t, ((s.hist || [])[(s.hist || []).length - 1] || {}).t || 0) };
  const job = AD.vjob = { owner: s.owner, p: 0 }, out = {};
  const phases = sc === 'optimal'
    ? [['opt', () => E.optimizeJob(full, o), 3], ['f', () => E.forecastJob(full, Object.assign({}, o, { pol: out.opt.pol })), 1], ['ip', () => E.ipoJob(full, Object.assign({}, o, { pol: out.opt.pol })), 1], ['fc', () => E.forecastJob(full, o), 1], ['ipc', () => E.ipoJob(full, o), 1]]
    : [['f', () => E.forecastJob(full, o), 1], ['ip', () => E.ipoJob(full, o), 1]];
  const W = phases.reduce((a, p) => a + p[2], 0); let k = 0, cur = null, doneW = 0;
  const tick = () => {
    if (AD.vjob !== job) return; const t0 = performance.now();
    while (performance.now() - t0 < 30 && k < phases.length) {
      if (!cur) cur = phases[k][1](); cur.step(5);
      if (cur.done) { out[phases[k][0]] = cur.result(); doneW += phases[k][2]; k++; cur = null; }
    }
    job.p = (doneW + (cur ? cur.progress * phases[k][2] : 0)) / W;
    const b = document.querySelector('[data-a=advfc]'); if (b) b.textContent = `${sc === 'optimal' && k === 0 ? 'Suche Strategie' : 'Rechne'} … ${fmt(job.p * 100, 0)} %`;
    if (k >= phases.length) { AD.vjob = null; AD.vfc = { owner: s.owner, f: out.f, ip: out.ip, opt: out.opt ? Object.assign(out.opt, { fc: out.fc, ipc: out.ipc }) : null }; if (['pmf', 'share', 'moral'].includes(AD.vk) && !AD.vfc.f.k[AD.vk]) AD.vk = 'val'; bump(); } else setTimeout(tick, 0);
  };
  bump(); setTimeout(tick, 0);
};

/* ---------- Tagesberater: perfekte Entscheidungen für den heutigen Handelstag ---------- */
function dayHTML(s, full) {
  if (s.status !== 'private_startup' && s.status !== 'public_listed') return '';
  const D = AD.vday && AD.vday.owner === s.owner ? AD.vday : null, r = D && D.r, job = AD.vdjob && AD.vdjob.owner === s.owner ? AD.vdjob : null;
  const btn = `<button class="btn sm" data-a="advday" ${full && full.A && !job ? '' : 'disabled'}>${job ? `${job.lbl} … ${fmt(job.p * 100, 0)} %` : r ? 'Neu berechnen' : 'Perfekte Entscheidungen heute'}</button>`;
  if (!r) return `<div class="adm-day"><div class="adm-acts" style="margin:0"><b>Tagesplan</b>${btn}${info('vday')}</div><p class="small fg2" style="margin:4px 0 0">Prüft jede heute mögliche Entscheidung im echten Spielmodell und stellt den besten Plan im Rahmen des verfügbaren Fokus zusammen.</p></div>`;
  const P = r.plan, d = x => `${x >= 0 ? '+' : '−'}${big(Math.abs(x))}`, cls = x => x > 0 ? 'up' : x < 0 ? 'dn' : '';
  const step = (b, i) => { const c = b.best; return `<li><div class="adm-step"><span class="tag">${esc(c.cat)}</span><span>${esc(c.label)}</span><b class="num ${cls(c.gain)}">${Math.abs(c.gain) < 1 ? '±0' : d(c.gain)}</b>${c.f ? `<span class="small fg2">${c.f} Fokus</span>` : ''}</div>
    ${b.tie ? `<div class="small fg2">Kein messbarer Unterschied zu den Alternativen – Standard-Option.</div>` : ''}${b.alts.length ? `<details class="small"><summary>Alternativen</summary>${b.alts.map(a => `<div class="adm-alt"><span>${esc(a.label)}</span><span class="num ${cls(a.gain - c.gain)}">${d(a.gain - c.gain)} gegenüber Empfehlung</span></div>`).join('')}</details>` : ''}</li>`; };
  return `<div class="adm-day"><div class="adm-acts" style="margin:0"><b>Tagesplan für heute</b>${btn}${info('vday')}</div>
    <div class="lines"><div><span>Gründerwert in ${r.H} Quartalen – heute nichts tun</span><b>${big(r.base.total)}</b></div><div><span>mit diesem Plan</span><b class="up">${big(P.total.total)} (${d(P.gain)})</b></div><div><span>Insolvenzrisiko</span><b>${fmt(r.base.fail * 100, 0)} % → ${fmt(P.total.fail * 100, 0)} %</b></div><div><span>Fokus heute</span><b>${P.steps.reduce((a, b) => a + (b.best.f || 0), 0)} von ${fmt(r.focus, 0)} eingesetzt</b></div></div>
    <ol class="adm-steps">${P.steps.map(step).join('')}</ol>
    ${P.skipped.length ? `<details class="small"><summary>Geprüft, aber nicht empfohlen (${P.skipped.length})</summary>${P.skipped.map(b => `<div class="adm-alt"><span>${esc(b.best.label)}</span><span class="num ${cls(b.best.gain)}">${Math.abs(b.best.gain) < 1 ? '±0' : d(b.best.gain)}</span></div>`).join('')}</details>` : ''}
    <p class="small fg2">${r.cands.length} Entscheidungen einzeln geprüft (je ${r.R} Verläufe über ${r.H} Quartale, mit denselben Zufallszahlen wie „nichts tun“), danach der Plan als Ganzes. Δ = Veränderung des erwarteten Gründerwerts plus Privatvermögen. Berücksichtigt: Inbox und Verhandlungen, Release, Fokus-Züge mit laufenden Uhren, Leads, Aufgaben und Extra-Schichten, Regler, Hyperscaling, Kapazität, Betrieb, Personal, Expansion, verzögerte Folgen (Krisen, Whistleblower, Covenants, automatische Entscheidungen). Nicht bewertbar: der Wert von Fokus für spätere Tage und Wochenziele.</p></div>`;
}
actions.advday = () => {
  const s = AD.vs.find(z => z.owner === AD.vsel), full = AD.vfull && AD.vfull.owner === AD.vsel ? AD.vfull : null; if (!s || !full || !full.A || (AD.vdjob && AD.vdjob.owner === s.owner)) return;
  const A = E.normalizeAccount(JSON.parse(JSON.stringify(full.A))), have = AD.vfc && AD.vfc.owner === s.owner && AD.vfc.opt ? AD.vfc.opt.pol : null;
  const job = AD.vdjob = { owner: s.owner, p: 0, lbl: 'Prüfe' }; let opt = have ? null : E.optimizeJob(A.venture, { periods: 6 }), adv = null;
  const tick = () => {
    if (AD.vdjob !== job) return; const t0 = performance.now();
    while (performance.now() - t0 < 40) {
      if (opt && !opt.done) { opt.step(5); job.lbl = 'Suche Strategie'; job.p = opt.progress * 0.35; continue; }
      if (!adv) adv = E.advisorJob(A, { periods: Math.min(AD.vn || 8, 6), pol: have || (opt && opt.result().pol), vc: AD.vvc !== false });
      adv.step(1); job.lbl = 'Prüfe Entscheidungen'; job.p = (have ? 0 : 0.35) + adv.progress * (have ? 1 : 0.65); if (adv.done) break;
    }
    const b = document.querySelector('[data-a=advday]'); if (b) b.textContent = `${job.lbl} … ${fmt(job.p * 100, 0)} %`;
    if (adv && adv.done) { AD.vdjob = null; AD.vday = { owner: s.owner, r: adv.result() }; bump(); } else setTimeout(tick, 0);
  };
  bump(); setTimeout(tick, 0);
};

/* ---------- Weg zur Spitze: wann erreicht das Startup die Bewertung des wertvollsten Konzerns? ---------- */
const topList = () => E.M.ids.map(id => E.M.inst[id]).filter(x => x && x.cls === 'stock' && !x.delisted && !x.player).sort((a, b) => b.price * b.shares - a.price * a.shares).slice(0, 6);
function topHTML(s, full) {
  if (s.status !== 'private_startup' && s.status !== 'public_listed') return '';
  const T = AD.vtop && AD.vtop.owner === s.owner ? AD.vtop : null, r = T && T.r, job = AD.vtjob && AD.vtjob.owner === s.owner ? AD.vtjob : null, L = topList(), sel = AD.vgoal || (L[0] && L[0].id) || 'own';
  const btn = `<button class="btn sm" data-a="advtop" ${full && !job ? '' : 'disabled'}>${job ? `Rechne … ${fmt(job.p * 100, 0)} %` : r ? 'Neu berechnen' : 'Weg berechnen'}</button>`;
  const head = `<div class="adm-acts" style="margin:0"><b>Weg zur Spitze</b><span class="adm-f"><span class="small fg2">Ziel</span><select class="inp" id="ad-goal">${L.map(x => `<option value="${x.id}" ${sel === x.id ? 'selected' : ''}>${esc(x.name)} (${big(x.price * x.shares)})</option>`).join('')}<option value="own" ${sel === 'own' ? 'selected' : ''}>Eigener Betrag …</option></select>${sel === 'own' ? `<input class="inp" id="ad-goalv" placeholder="z. B. 1 Bio." value="${esc(AD.vgoalv || '')}" style="max-width:130px">` : ''}</span>${btn}${info('vtop')}</div>`;
  if (!r) return `<div class="adm-day">${head}<p class="small fg2" style="margin:4px 0 0">Spielt das Startup bis zu drei Jahre mit der besten Strategie weiter – inklusive Fokusbaum, Expansion, Kategorie-Durchbrüchen und Börsengang – und zeigt, ob und wann es das Ziel erreicht.</p></div>`;
  const nm = { cat1: 'Durchbruch Segment', cat2: 'Durchbruch Neue Kategorie', cat3: 'Durchbruch Plattform', cat4: 'Durchbruch Weltstandard', ipo: 'Börsengang', reg_us: 'Expansion USA', reg_asia: 'Expansion Asien', reg_eu: 'Expansion EU' };
  const day = d => d === null ? '–' : `Tag ${d} (${dShort(r.t0 + d * 864e5)})`;
  return `<div class="adm-day">${head}
    <div class="adm-ipo" style="margin:0"><span class="small fg2">${esc(T.label)} (${big(r.goal)})</span>${r.p > 0 ? `<b class="adm-ipo-big">${r.p >= 0.5 ? 'erreichbar' : 'möglich'}: ${fmt(r.p * 100, 0)} % der Verläufe</b><span>Median nach ${r.d50} Tagen (${r.q50} Quartale), etwa ${dShort(r.t0 + r.d50 * 864e5)} · Spanne ${r.d10}–${r.d90} Tage</span>` : `<b class="adm-ipo-big">in ${fmt(r.maxDays / 365, 0)} Jahren nicht erreicht</b><span>Bewertung am Ende im Median ${big(r.endVal)} – ${fmt(r.endVal / r.goal * 100, 1)} % des Ziels</span>`}
      ${r.fail > 0.01 ? `<span class="small dn">Insolvent vorher: ${fmt(r.fail * 100, 0)} %</span>` : ''}</div>
    <canvas class="chart adm-fan" id="ad-top"></canvas>
    <div class="tbl"><table><thead><tr><th>Meilenstein</th><th class="num">Erreicht in</th><th class="num">Median</th></tr></thead><tbody>${r.ms.map(m => `<tr><td>${nm[m.k] || m.k}</td><td class="num">${fmt(m.p * 100, 0)} %</td><td class="num">${day(m.d50)}</td></tr>`).join('')}</tbody></table></div>
    ${r.unmet.length ? `<div class="small"><b>Engpässe</b> (Tage, an denen die Bedingung für den nächsten Durchbruch fehlte, je Verlauf): ${r.unmet.map(u => `${esc(u.k)} – ${fmt(u.days, 0)} Tage`).join(' · ')}</div>` : ''}
    <p class="small fg2">${r.runs} Verläufe mit ${T.pol ? 'der optimalen Strategie' : 'den aktuellen Reglern'} und Wachstumspfad (Fokusbaum mit parallelen Projekten, Features gebündelt bis 2 Stück oder 21 Tage, Kapazität vor dem Börsengang, Expansion USA → Asien → EU, Durchbrüche sobald die Bedingungen erfüllt sind, Börsengang bei Börsenreife). Nach dem Börsengang folgt der Kurs wie im Spiel nur schrittweise mit jedem Quartalsbericht. Das Ziel ist die heutige Bewertung; der Konzern selbst wächst im Spiel weiter. Nicht enthalten: Kartellverfahren, Rivalen-Angriffe und Krisen.</p></div>`;
}
function drawTop() {
  const cv = $('#ad-top'), T = AD.vtop && AD.vtop.owner === AD.vsel ? AD.vtop : null; if (!cv || !T || !T.r) return;
  drawFan(cv, [], Object.assign({ t: T.r.fan.t }, T.r.fan), { fmt: short, lines: [{ v: T.r.goal, label: T.label }] });
}
document.addEventListener('change', ev => { if (ev.target.id === 'ad-goal') { AD.vgoal = ev.target.value; bump(); } if (ev.target.id === 'ad-goalv') AD.vgoalv = ev.target.value; });
actions.advtop = () => {
  const s = AD.vs.find(z => z.owner === AD.vsel), full = AD.vfull && AD.vfull.owner === AD.vsel ? AD.vfull.v : null; if (!s || !full || (AD.vtjob && AD.vtjob.owner === s.owner)) return;
  const L = topList(), sel = AD.vgoal || (L[0] && L[0].id); let goal, label;
  if (sel === 'own') { goal = parseNum(val('ad-goalv') || AD.vgoalv); label = 'Eigenes Ziel'; if (!(goal > 0)) return toast('Bitte einen Zielbetrag eingeben, z. B. 1 Bio.', 'dn'); }
  else { const x = E.M.inst[sel]; goal = x.price * x.shares; label = x.name; }
  const pol = AD.vfc && AD.vfc.owner === s.owner && AD.vfc.opt ? AD.vfc.opt.pol : null, t0 = Math.max(E.M.t, ((s.hist || [])[(s.hist || []).length - 1] || {}).t || 0);
  const j = E.goalJob(full, { goal, maxDays: 1095, pol: pol ? Object.assign({}, pol, { path: 'auto' }) : { path: 'auto' }, vc: AD.vvc !== false, now: t0 }), job = AD.vtjob = { owner: s.owner, p: 0 };
  const tick = () => { if (AD.vtjob !== job) return; const a = performance.now(); while (performance.now() - a < 40 && !j.done) j.step(1); job.p = j.progress; const b = document.querySelector('[data-a=advtop]'); if (b) b.textContent = `Rechne … ${fmt(job.p * 100, 0)} %`;
    if (j.done) { AD.vtjob = null; AD.vtop = { owner: s.owner, r: Object.assign(j.result(), { t0 }), label, pol: !!pol }; bump(); } else setTimeout(tick, 0); };
  bump(); setTimeout(tick, 0);
};

/* ---------- Holdings ---------- */
async function loadHolds() { const r = await api({ type: 'holds' }, true); AD.holds = r.data.holds || []; if (AD.hsel) await loadHold(); }
async function loadHold() { const r = await api({ type: 'hold', hid: AD.hsel }, true); AD.hold = r.data.hold || null; if (!AD.hold) AD.hsel = null; }
async function hAct(body, quiet) { const r = await api(Object.assign({ hid: AD.hsel }, body), quiet); await loadHolds(); bump(); return r; }
const pc = q => fmt(q * 100, 1) + ' %';
function hoHTML() {
  if (!AD.holds) return '<p class="note">Lade …</p>';
  const L = AD.holds, H = AD.hold;
  const list = L.length ? `<div class="tbl"><table><thead><tr><th>Holding</th><th>Gründer / GF</th><th>Eigenkapital</th><th>Kredite</th><th>EK-Quote (Stichtag)</th><th></th></tr></thead><tbody>${L.map(h => `<tr class="${AD.hsel === h.hid ? 'on' : ''}"><td style="text-align:left"><b>${esc(h.name)}</b><br><span class="small fg2">#${h.hid} · ${h.pos} Pos. · ${h.pe} Firmen${h.lnk && h.lnk.v ? ' · Startup' : ''}${h.lnk && h.lnk.b ? ' · Bank' : ''}</span></td><td>${esc(h.fd)} / ${esc(h.gf)}</td><td class="num ${h.nav < 0 ? 'dn' : ''}">${fmtE(h.nav, 0)}</td><td class="num">${fmtE(h.loans + h.lomb, 0)}${h.mc ? ' <span class="tag dn">Margin Call</span>' : ''}</td><td class="${h.ekS < E.HOLD.pierce ? 'dn' : ''}">${pc(h.ekq)} (${pc(h.ekS)})</td><td><button class="btn xs ghost" data-a="adhsel" data-v="${h.hid}">Öffnen</button></td></tr>`).join('')}</tbody></table></div>` : '<p class="note">Keine Holdings.</p>';
  let det = '';
  if (H) {
    const T = E.totals(H), F = ['cash', 'credit', 'drip', 'feeM', 'ekq.q', 'ekq.t'];
    det = `<section class="sec"><h2>${esc(H.name)} <span class="small fg2">#${H.hid}</span></h2>
      <div class="lines"><div><span>Eigenkapital / Brutto</span><b>${fmtE(T.total, 0)} / ${fmtE(T.gross, 0)}</b></div><div><span>Guthaben</span><b>${fmtE(H.cash, 0)}</b></div><div><span>Unternehmenskredite</span><b>${fmtE(T.loans, 0)}</b></div><div><span>EK-Quote heute / Stichtag</span><b>${pc(E.ekQuote(H, T))} / ${pc(H.ekq ? H.ekq.q : 1)}</b></div><div><span>Durchgriff bei Insolvenz</span><b class="${E.pierced(H) ? 'dn' : 'up'}">${E.pierced(H) ? 'ja' : 'nein'}</b></div></div>
      <div class="adm-kv">${F.map(f => { const v = f.split('.').reduce((o, k) => o && o[k], H); return `<label><span>${f}</span><input class="inp" id="ad-h-${f.replace('.', '_')}" value="${esc(v ?? '')}"><button class="btn xs ghost" data-a="adhset" data-v="${f}">Setzen</button></label>`; }).join('')}</div>
      <div class="adm-acts"><span class="adm-f"><input class="inp" id="ad-hpid" placeholder="Wertpapier" style="max-width:150px"><input class="inp" id="ad-hpq" placeholder="Stück" style="max-width:100px"><button class="btn sm ghost" data-a="adhpos">Position setzen</button></span>
        <span class="adm-f"><button class="btn sm ghost dn" data-a="adhins">Insolvenz auslösen</button><button class="btn sm ghost" data-a="adhdrop">Zwangsauflösen</button></span></div>
      <details class="more"><summary>Alle Daten</summary><pre class="small" style="white-space:pre-wrap;max-height:360px;overflow:auto">${esc(JSON.stringify(Object.assign({}, H, { hist: `[${H.hist.length}]`, flows: `[${H.flows.length}]`, eq: `[${(H.eq || []).length}]`, nf: `[${(H.nf || []).length}]` }), null, 1))}</pre></details></section>`;
  }
  return `<section class="sec" style="border-top:0;padding-top:0"><div class="adm-acts"><button class="btn sm ghost" data-a="adhload">Neu laden</button></div>${list}</section>${det}`;
}
actions.adhload = () => loadHolds().then(bump);
actions.adhsel = async el => { AD.hsel = +el.dataset.v; AD.hold = null; await loadHold(); bump(); };
actions.adhset = el => { const f = el.dataset.v, v = val('ad-h-' + f.replace('.', '_')); hAct({ type: 'hset', path: f, value: v }).then(() => loadHold()).then(bump); };
actions.adhpos = () => { const id = val('ad-hpid'), q = num('ad-hpq'); if (!id || !isFinite(q)) return toast('Wertpapier und Stückzahl angeben.', 'dn'); hAct({ type: 'hpos', id, qty: q }).then(() => loadHold()).then(bump); };
const hConfirm = (title, warn, body) => openReview({ title, lines: [['Holding', esc(AD.hold.name)], ['Eigenkapital', fmtE(E.totals(AD.hold).total, 0)]], warn, confirm: 'Ausführen', run: async () => { const r = await hAct(body, true); AD.hsel = null; AD.hold = null; bump(); return r; } });
actions.adhins = () => hConfirm('Insolvenz auslösen', `Alle Werte werden verwertet. Ein Fehlbetrag trifft ${E.pierced(AD.hold) ? 'den Geschäftsführer (Durchgriff, EK-Quote zum Stichtag unter ' + fmt(E.HOLD.pierce * 100, 0) + ' %)' : 'die Zentralbankreserve'}. Gründer: Sperrfrist und Ratingmalus.`, { type: 'hins' });
actions.adhdrop = () => hConfirm('Holding zwangsweise auflösen', 'Alle Werte werden verwertet, der Rest geht an die Gesellschafter. Ohne Durchgriff und ohne Malus.', { type: 'hdrop' });
