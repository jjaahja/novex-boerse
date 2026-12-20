// Konfigurierbare Cockpit-Widgets (Übersicht): Ein-/Ausblenden und Reihenfolge, gespeichert im Browser (store.js → localStorage).
// Widgets behalten ihre Spalte (main/side); ihre Inhalte werden weiter von den update()-Funktionen der Ansicht befüllt –
// ausgeblendete Widgets bleiben im DOM (hidden), damit sich nichts doppelt rendern muss.
import { S, esc, lsGet, lsSet } from './store.js';

// Neue Widgets hier eintragen: { id, label, col: 'main' | 'side', desc }
export const WIDGETS = [
  { id: 'net', label: 'Vermögen & Verlauf', col: 'main', desc: 'Nettovermögen, Chart, Kennzahlen' },
  { id: 'src', label: 'Vermögen nach Quelle', col: 'main', desc: 'Woraus sich dein Vermögen zusammensetzt' },
  { id: 'depot', label: 'Depot & Leerverkäufe', col: 'main', desc: 'Positionen mit Schnellaktionen' },
  { id: 'der', label: 'Hebelprodukte', col: 'main', desc: 'Offene Hebelpositionen (nur wenn vorhanden)' },
  { id: 'watch', label: 'Merkliste', col: 'side', desc: 'Beobachtete Wertpapiere' },
  { id: 'up', label: 'Demnächst', col: 'side', desc: 'Termine der nächsten Tage' },
  { id: 'an', label: 'Depot unter der Lupe', col: 'side', desc: 'Aufteilung und Risiko' },
  { id: 'mkt', label: 'Markt heute', col: 'side', desc: 'Leitindex, Phase, Zinsen' }
];
const cfg = () => { const c = lsGet('homew', {}); return { hide: Array.isArray(c.hide) ? c.hide : [], order: Array.isArray(c.order) ? c.order : [] }; };
export const isHidden = id => cfg().hide.includes(id);
export function orderOf(id) { const c = cfg(), i = c.order.indexOf(id); return i < 0 ? WIDGETS.findIndex(w => w.id === id) : i; }
// Reihenfolge einer Spalte (mit Standard für nicht gespeicherte)
const sorted = col => WIDGETS.filter(w => w.col === col).sort((a, b) => orderOf(a.id) - orderOf(b.id));
export const wd = (id, html) => { const w = WIDGETS.find(x => x.id === id); return `<div class="wd" data-w="${id}" style="order:${orderOf(id)}"${isHidden(id) ? ' hidden' : ''}>${html}</div>`; };
// nach Änderung Stil/Sichtbarkeit am bestehenden DOM nachziehen (kein Neuaufbau nötig)
export function applyLayout(root = document) {
  for (const w of WIDGETS) { const el = root.querySelector(`[data-w="${w.id}"]`); if (!el) continue; el.style.order = orderOf(w.id); el.hidden = isHidden(w.id) || el.dataset.empty === '1'; }
}
export function toggle(id) { const c = cfg(), i = c.hide.indexOf(id); if (i >= 0) c.hide.splice(i, 1); else c.hide.push(id); lsSet('homew', c); }
export function move(id, d) {
  const w = WIDGETS.find(x => x.id === id), list = sorted(w.col).map(x => x.id), i = list.indexOf(id), j = i + d; if (j < 0 || j >= list.length) return;
  [list[i], list[j]] = [list[j], list[i]];
  // Gesamtreihenfolge: Spalten nacheinander, Index = Position (Spalten sind getrennt, daher reicht die Reihenfolge je Spalte)
  const c = cfg(), all = WIDGETS.filter(x => x.col !== w.col).sort((a, b) => orderOf(a.id) - orderOf(b.id)).map(x => x.id).concat(list);
  c.order = all; lsSet('homew', c);
}
export const reset = () => lsSet('homew', null);
export function editorHTML() {
  const col = (c, t) => `<div><h3 class="wcfg-h">${t}</h3>${sorted(c).map((w, i, a) => `<div class="wcfg-r"><label><input type="checkbox" data-a="wtoggle" data-v="${w.id}" ${isHidden(w.id) ? '' : 'checked'}> <span><b>${esc(w.label)}</b><small>${esc(w.desc)}</small></span></label><span class="wcfg-mv"><button class="btn sm ghost" data-a="wmove" data-v="${w.id}" data-d="-1" ${i === 0 ? 'disabled' : ''} aria-label="${esc(w.label)} nach oben">↑</button><button class="btn sm ghost" data-a="wmove" data-v="${w.id}" data-d="1" ${i === a.length - 1 ? 'disabled' : ''} aria-label="${esc(w.label)} nach unten">↓</button></span></div>`).join('')}</div>`;
  return `<section class="wcfg" aria-label="Cockpit anpassen"><div class="wcfg-top"><b>Cockpit anpassen</b><span class="small fg2">Wird nur in diesem Browser gespeichert.</span><span class="sp"></span><button class="btn sm ghost" data-a="wreset">Zurücksetzen</button><button class="btn sm" data-a="hcfg">Fertig</button></div><div class="wcfg-g">${col('main', 'Hauptspalte')}${col('side', 'Seitenspalte')}</div></section>`;
}
