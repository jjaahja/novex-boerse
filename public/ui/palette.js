// Befehlspalette: Strg/⌘ + K oder „/“. Springt zu Ansichten und Wertpapieren und versteht „kaufe 10 mvda“.
// Rein im Browser, durchsucht nur die schon geladenen Kurse – keine Anfrage an den Server.
import { S, E, esc, sc, pctS, actions, act, lsGet, lsSet } from './store.js';
const { chg, fmtE } = E;
let cfg = null, items = [], sel = 0, box = null, last = null;
const norm = s => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const CLS = ['stock', 'etf', 'cmd', 'fund', 'bond', 'fx'];
const insts = () => CLS.flatMap(c => E.byCls(c)).filter(x => !x.matured);
function find(q) { const n = norm(q.trim()), L = insts(); return L.find(x => norm(x.id) === n) || L.find(x => norm(x.name).startsWith(n)) || L.find(x => norm(x.name).includes(n)); }
/* ---------- Rechenmodus: „=12*3“, „5% von 12000“, „1,5k*4“ – sicherer Mini-Parser, kein eval ---------- */
function calc(q) {
  let t = q.trim().toLowerCase().replace(/^=/, '').replace(/(\d+(?:[.,]\d+)?)\s*%\s*(?:von|of)\s*([\d.,]+\s*(?:k|m|mio|mrd|tsd)?)/g, (_, p, n) => `(${p}/100)*(${n})`).replace(/×|x(?=\s*\d)/g, '*').replace(/÷/g, '/');
  if (!/^[\d\s.,+\-*/^()%kmiortsdbg]+$/.test(t) || !/\d/.test(t) || !/[+\-*/^%]/.test(t.replace(/^-/, ''))) return null;
  const tok = t.match(/\d[\d.,]*\s*(?:mrd|mio|tsd|bio|k|m)?|[+\-*/^()]|%/g); if (!tok || tok.join('').replace(/\s/g, '').length < t.replace(/\s/g, '').length) return null;
  let i = 0;
  const parseNum = s => { s = s.replace(/\s/g, ''); const m = s.match(/(mrd|mio|tsd|bio|k|m)$/); const mult = m ? { mrd: 1e9, mio: 1e6, m: 1e6, tsd: 1e3, k: 1e3, bio: 1e12 }[m[1]] : 1; if (m) s = s.slice(0, -m[1].length); s = s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : (s.match(/\./g) || []).length > 1 ? s.replace(/\./g, '') : s; return parseFloat(s) * mult; };
  const prim = () => { const x = tok[i++]; if (x === undefined) throw 0; if (x === '(') { const v = add(); if (tok[i++] !== ')') throw 0; return v; } if (x === '-') return -prim(); if (/^\d/.test(x)) { let v = parseNum(x); if (tok[i] === '%') { i++; v /= 100; } return v; } throw 0; };
  const pow = () => { let v = prim(); while (tok[i] === '^') { i++; v = Math.pow(v, prim()); } return v; };
  const mul = () => { let v = pow(); while (tok[i] === '*' || tok[i] === '/') { const o = tok[i++], r = pow(); v = o === '*' ? v * r : v / r; } return v; };
  const add = () => { let v = mul(); while (tok[i] === '+' || tok[i] === '-') { const o = tok[i++], r = mul(); v = o === '+' ? v + r : v - r; } return v; };
  try { const v = add(); return i === tok.length && isFinite(v) ? v : null; } catch { return null; }
}
const RK = 'palrecent';
const usedIds = () => lsGet(RK, []);
const markUsed = id => { const L = usedIds().filter(x => x !== id); L.unshift(id); lsSet(RK, L.slice(0, 6)); lsSet('paluse', 1); };
function actionsList() {
  const A = [
    ['a:bonus', 'Tagesbonus abholen', 'Fortschritt', () => act({ type: 'bonus' })],
    ['a:hebel', 'Hebelprodukte', 'Markt', () => cfg.go('hebel')],
    ['a:theme', 'Hell / Dunkel umschalten', 'Darstellung', () => S.toggleTheme && S.toggleTheme()],
    ['a:pro', 'Profi-Modus umschalten', 'Darstellung', () => S.setPro && S.setPro(!S.pro)],
    ['a:cockpit', 'Cockpit anpassen', 'Übersicht', () => { S.UI.hcfg = true; cfg.go('home'); S.rebuild && S.rebuild(); }],
    ['a:share', 'Karte „Mein Vermögen“ teilen', 'Teilen', () => actions.sharecard && actions.sharecard()],
    ['a:tour', 'Einführungstour starten', 'Hilfe', () => actions.tour && actions.tour()],
    ['a:hist', 'Zahlen im Verlauf als Tabelle zeigen', 'Barrierefreiheit', () => { cfg.go('home'); setTimeout(() => actions.charttbl && actions.charttbl({ dataset: { v: 'pchart' } }), 50); }],
    ['a:contrast', 'Kontrast hoch umschalten', 'Darstellung', () => S.prefToggle && S.prefToggle('contrast')],
    ['a:oled', 'OLED-Schwarz umschalten', 'Darstellung', () => S.prefToggle && S.prefToggle('oled')],
    ['a:logout', 'Abmelden', 'Konto', () => actions.logout && actions.logout()]
  ];
  return A;
}
function build(q) {
  const out = [], nq = norm(q.trim()), m = nq.match(/^(kaufe?n?|verkaufe?n?|buy|sell)\s+(\d+(?:[.,]\d+)?)?\s*(.+)$/);
  const cv = q.trim() ? calc(q) : null;
  if (cv !== null) out.push({ g: 'Rechner', k: 'calc', ic: '=', t: esc((E.fmt ? E.fmt(cv, Math.abs(cv) < 100 ? 4 : 2) : String(cv))), s: 'Rechenmodus · Enter kopiert das Ergebnis', r: '', run: () => { try { navigator.clipboard.writeText(String(cv).replace('.', ',')); S.toast && S.toast('Ergebnis kopiert.', ''); } catch { } } });
  if (m) { const x = find(m[3]); if (x) { const n = m[2] ? +m[2].replace(',', '.') : 0, buy = m[1].startsWith('k') || m[1] === 'buy'; out.push({ g: 'Handel', k: 'go', ic: buy ? 'KAUF' : 'VERK', t: `${n ? n + ' × ' : ''}${x.name} ${buy ? 'kaufen' : 'verkaufen'}`, s: `Order-Sheet öffnen · ${x.id}`, r: n ? fmtE(n * x.price) : '', run: () => cfg.order(x.id, buy ? 'buy' : 'sell', n ? { qty: n } : null) }); } }
  if (!m) {
    const navs = typeof cfg.nav === 'function' ? cfg.nav() : cfg.nav, acts = actionsList();
    if (!nq) { // leer: zuletzt benutzt, dann Depotwerte
      const rec = usedIds().map(id => id.startsWith('n:') ? (() => { const n = navs.find(x => 'n:' + x[0] === id); return n && { g: 'Zuletzt benutzt', id, k: 'nav', ic: '→', t: esc(n[1]), s: esc(n[3] || 'Ansicht'), r: '', run: () => cfg.go(n[0]) }; })() : (() => { const a = acts.find(x => x[0] === id); return a && { g: 'Zuletzt benutzt', id, k: 'act', ic: '⚡', t: a[1], s: a[2], r: '', run: a[3] }; })()).filter(Boolean);
      out.push(...rec);
    }
    let c = 0; for (const x of insts()) { if (c >= 6) break; if (nq && !norm(x.id).includes(nq) && !norm(x.name).includes(nq)) continue; if (!nq && !(S.A.pos[x.id])) continue; c++;
      out.push({ g: nq ? 'Wertpapiere' : 'Dein Depot', k: 'st', ic: esc(x.id.slice(0, 4)), t: esc(x.name), s: esc(x.id) + (S.A.pos[x.id] ? ' · im Depot' : ''), r: `<span class="${sc(chg(x))}">${pctS(chg(x))}</span>`, run: () => cfg.go('i-' + x.id) }); }
    for (const [r, n, d, grp] of navs) if (!nq || norm(n).includes(nq) || norm(d || '').includes(nq) || norm(grp || '').includes(nq)) out.push({ g: 'Ansichten', id: 'n:' + r, k: 'nav', ic: '→', t: esc(n), s: esc(d || grp || 'Ansicht'), r: '', run: () => cfg.go(r) });
    for (const [id, n, s2, run] of acts) if (nq ? norm(n).includes(nq) || norm(s2).includes(nq) : false) out.push({ g: 'Aktionen', id, k: 'act', ic: '⚡', t: n, s: s2, r: '', run });
    if (!nq) for (const [id, n, s2, run] of acts.slice(0, 4)) if (!out.some(o => o.id === id)) out.push({ g: 'Aktionen', id, k: 'act', ic: '⚡', t: n, s: s2, r: '', run });
  }
  return out.slice(0, 14);
}
function draw() {
  const inp = box.querySelector('input'), ul = box.querySelector('ul');
  items = build(inp.value); sel = Math.min(sel, Math.max(0, items.length - 1));
  let lastG = '';
  ul.innerHTML = items.length ? items.map((it, i) => { const hd = it.g !== lastG ? `<li class="pal-g" role="presentation">${esc(it.g)}</li>` : ''; lastG = it.g; return `${hd}<li id="pal-${i}" role="option" class="${it.k}" aria-selected="${i === sel}" data-i="${i}"><span class="ic">${it.ic}</span><span style="min-width:0"><span class="pt">${it.t}</span><span class="ps">${it.s}</span></span><span class="pr">${it.r}</span></li>`; }).join('')
    : '<li class="none">Nichts gefunden. Probiere „kaufe 10 ' + esc(norm((insts()[0] || { id: 'weltix' }).id)) + '“ oder eine Rechnung wie „5% von 12000“.</li>';
  inp.setAttribute('aria-activedescendant', items.length ? 'pal-' + sel : '');
  const a = ul.querySelector('[aria-selected="true"]'); if (a) a.scrollIntoView({ block: 'nearest' });
}
export function open() {
  if (!cfg || !S.booted || box) return;
  last = document.activeElement;
  box = document.createElement('div'); box.className = 'pal-scrim';
  box.innerHTML = `<div class="pal" role="dialog" aria-modal="true" aria-label="Befehlspalette"><input type="text" role="combobox" aria-expanded="true" aria-controls="pal-l" aria-autocomplete="list" placeholder="Suchen, Befehl oder Rechnung – z. B. „kaufe 5 weltix“ oder „5% von 12000“" autocomplete="off" spellcheck="false"><ul id="pal-l" role="listbox"></ul><div class="pal-hint"><span><kbd>↑</kbd><kbd>↓</kbd> wählen</span><span><kbd>Enter</kbd> öffnen</span><span><kbd>Esc</kbd> schließen</span></div></div>`;
  document.body.appendChild(box);
  const inp = box.querySelector('input');
  inp.addEventListener('input', () => { sel = 0; draw(); });
  inp.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown') { e.preventDefault(); sel = Math.min(items.length - 1, sel + 1); draw(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); sel = Math.max(0, sel - 1); draw(); }
    else if (e.key === 'Enter') { e.preventDefault(); run(sel); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); }
    else if (e.key === 'Tab') e.preventDefault();
  });
  box.addEventListener('click', e => { const li = e.target.closest('li[data-i]'); if (li) { run(+li.dataset.i); return; } if (e.target === box) close(); });
  sel = 0; draw(); inp.focus();
}
function run(i) { const it = items[i]; if (!it) return; if (it.id) markUsed(it.id); else lsSet('paluse', 1); close(true); it.run(); }
export function close(keepFocus) { if (!box) return; box.remove(); box = null; if (!keepFocus && last && last.focus) last.focus(); }
export function init(c) {
  cfg = c;
  document.addEventListener('keydown', e => {
    const t = document.activeElement, typing = t && (/INPUT|TEXTAREA|SELECT/.test(t.tagName) || t.isContentEditable);
    if ((e.key === 'k' || e.key === 'K') && (e.ctrlKey || e.metaKey) && !S.mgOpen) { e.preventDefault(); box ? close() : open(); }
    else if (e.key === '/' && !typing && !box && !document.querySelector('.scrim,.mg-scrim')) { e.preventDefault(); open(); }
  });
}
actions.pal = () => open();
