// Befehlspalette: Strg/⌘ + K oder „/“. Springt zu Ansichten und Wertpapieren und versteht „kaufe 10 mvda“.
// Rein im Browser, durchsucht nur die schon geladenen Kurse – keine Anfrage an den Server.
import { S, E, esc, sc, pctS, actions } from './store.js';
const { chg, fmtE } = E;
let cfg = null, items = [], sel = 0, box = null, last = null;
const norm = s => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const CLS = ['stock', 'etf', 'cmd', 'fund', 'bond', 'fx'];
const insts = () => CLS.flatMap(c => E.byCls(c)).filter(x => !x.matured);
function find(q) { const n = norm(q.trim()), L = insts(); return L.find(x => norm(x.id) === n) || L.find(x => norm(x.name).startsWith(n)) || L.find(x => norm(x.name).includes(n)); }
function build(q) {
  const out = [], nq = norm(q.trim()), m = nq.match(/^(kaufe?n?|verkaufe?n?|buy|sell)\s+(\d+(?:[.,]\d+)?)?\s*(.+)$/);
  if (m) { const x = find(m[3]); if (x) { const n = m[2] ? +m[2].replace(',', '.') : 0, buy = m[1].startsWith('k') || m[1] === 'buy'; out.push({ k: 'go', ic: buy ? 'KAUF' : 'VERK', t: `${n ? n + ' × ' : ''}${x.name} ${buy ? 'kaufen' : 'verkaufen'}`, s: `Order-Sheet öffnen · ${x.id}`, r: n ? fmtE(n * x.price) : '', run: () => cfg.order(x.id, buy ? 'buy' : 'sell', n ? { qty: n } : null) }); } }
  if (!m) {
    let c = 0; for (const x of insts()) { if (c >= 6) break; if (nq && !norm(x.id).includes(nq) && !norm(x.name).includes(nq)) continue; if (!nq && !(S.A.pos[x.id])) continue; c++;
      out.push({ k: 'st', ic: esc(x.id.slice(0, 4)), t: esc(x.name), s: esc(x.id) + (S.A.pos[x.id] ? ' · im Depot' : ''), r: `<span class="${sc(chg(x))}">${pctS(chg(x))}</span>`, run: () => cfg.go('i-' + x.id) }); }
    for (const [r, n] of cfg.nav) if (!nq || norm(n).includes(nq)) out.push({ k: 'nav', ic: '→', t: n, s: 'Ansicht', r: '', run: () => cfg.go(r) });
    const ACT = [['Tagesbonus abholen', 'Fortschritt', () => { cfg.go('fortschritt'); }], ['Hebelprodukte', 'Markt', () => cfg.go('hebel')], ['Hell / Dunkel umschalten', 'Darstellung', () => { const d = document.documentElement, dark = d.dataset.theme ? d.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches; d.setAttribute('data-theme', dark ? 'light' : 'dark'); try { localStorage.setItem('novex-theme', dark ? 'light' : 'dark'); } catch { } }], ['Profi-Modus umschalten', 'Darstellung', () => S.setPro && S.setPro(!S.pro)]];
    for (const [n, s, run] of ACT) if (nq && norm(n).includes(nq)) out.push({ k: 'act', ic: '⚡', t: n, s, r: '', run });
  }
  return out.slice(0, 9);
}
function draw() {
  const inp = box.querySelector('input'), ul = box.querySelector('ul');
  items = build(inp.value); sel = Math.min(sel, Math.max(0, items.length - 1));
  ul.innerHTML = items.length ? items.map((it, i) => `<li id="pal-${i}" role="option" class="${it.k}" aria-selected="${i === sel}" data-i="${i}"><span class="ic">${it.ic}</span><span style="min-width:0"><span class="pt">${it.t}</span><span class="ps">${it.s}</span></span><span class="pr">${it.r}</span></li>`).join('')
    : '<li class="none">Nichts gefunden. Probiere „kaufe 10 ' + esc(norm((insts()[0] || { id: 'weltix' }).id)) + '“.</li>';
  inp.setAttribute('aria-activedescendant', items.length ? 'pal-' + sel : '');
  const a = ul.querySelector('[aria-selected="true"]'); if (a) a.scrollIntoView({ block: 'nearest' });
}
export function open() {
  if (!cfg || !S.booted || box) return;
  last = document.activeElement;
  box = document.createElement('div'); box.className = 'pal-scrim';
  box.innerHTML = `<div class="pal" role="dialog" aria-modal="true" aria-label="Befehlspalette"><input type="text" role="combobox" aria-expanded="true" aria-controls="pal-l" aria-autocomplete="list" placeholder="Suchen oder Befehl, z. B. „kaufe 5 weltix“" autocomplete="off" spellcheck="false"><ul id="pal-l" role="listbox"></ul><div class="pal-hint"><span><kbd>↑</kbd><kbd>↓</kbd> wählen</span><span><kbd>Enter</kbd> öffnen</span><span><kbd>Esc</kbd> schließen</span></div></div>`;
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
function run(i) { const it = items[i]; if (!it) return; close(true); it.run(); }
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
