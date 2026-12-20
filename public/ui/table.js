// Sortierbare Tabelle (wiederverwendbar). Mobil (≤ 640 px) wird jede Zeile zur Karte; Beschriftung kommt aus data-l.
// Aufruf: tableHTML({ id, cols: [{ k, label, num, sort: row => Zahl|Text, html: row => HTML, first }], rows, def: { k, dir }, empty })
// Der Sortierzustand je Tabelle liegt in S.UI.tbl[id]; Klick auf die Kopfzeile löst S.redraw() aus.
import { S, esc, actions } from './store.js';
export function tableHTML(o) {
  const st = (S.UI.tbl || (S.UI.tbl = {}))[o.id] || o.def || { k: o.cols[0].k, dir: 1 }, col = o.cols.find(c => c.k === st.k) || o.cols[0];
  const rows = o.rows.slice().sort((a, b) => { const x = col.sort ? col.sort(a) : 0, y = col.sort ? col.sort(b) : 0; return (typeof x === 'string' ? x.localeCompare(y, 'de') : (x - y)) * st.dir; });
  if (!rows.length) return o.empty || '<p class="empty">Keine Einträge.</p>';
  const th = c => { const on = c.k === col.k; return `<th${c.num ? ' class="num"' : ''} aria-sort="${on ? (st.dir > 0 ? 'ascending' : 'descending') : 'none'}">${c.sort ? `<button class="th-b" data-a="tsort" data-t="${o.id}" data-v="${c.k}">${esc(c.label)}<i aria-hidden="true">${on ? (st.dir > 0 ? '▲' : '▼') : ''}</i></button>` : esc(c.label)}</th>`; };
  return `<div class="tbl stbl"><table><thead><tr>${o.cols.map(th).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${o.cols.map(c => `<td data-l="${esc(c.label)}"${c.num ? ' class="num"' : ''}>${c.html(r)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}
actions.tsort = el => {
  const t = (S.UI.tbl || (S.UI.tbl = {})), id = el.dataset.t, k = el.dataset.v, cur = t[id];
  t[id] = cur && cur.k === k ? { k, dir: -cur.dir } : { k, dir: k === 'name' ? 1 : -1 }; S.redraw && S.redraw();
};
