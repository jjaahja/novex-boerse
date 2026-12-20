// Zahlenfelder überall: Eingaben überleben das Neuzeichnen, große Zahlen in Kurzform („1 Bio.“), einmal bestätigen.
// 1) Viele Ansichten bauen ihre Abschnitte bei jedem Kurstakt per innerHTML neu auf. Dabei gingen getippte Werte, Fokus
//    und Cursor verloren (die Zahl „sprang raus“). Hier werden Felder, in die der Spieler getippt hat, nach jedem
//    innerHTML-Wechsel mit gleicher id wiederhergestellt – samt Fokus und Cursorposition. Erst eine erfolgreiche Aktion
//    (act) gibt sie wieder frei, damit die Ansicht ihre Felder danach neu füllen darf.
// 2) Unter Zahlenfeldern steht, wie die Eingabe gelesen wird („= 1.000.000.000.000 (1 Bio.)“).
// 3) Eine Aktion, zu der ausgefüllte Zahlenfelder gehören und die noch keinen Prüfschritt hatte, öffnet vorher eine
//    Bestätigung mit den eingegebenen Werten (siehe act in store.js).
import { S, E, esc, parseNum, isNumField } from './store.js';
import { openReview } from './views/order.js';
const { fmt, fmtBig } = E;

/* ---------- 1) Eingaben beim Neuzeichnen behalten ---------- */
const dirty = new Set(); // Felder (Elemente), in die seit der letzten erfolgreichen Aktion getippt wurde
const KEEP = el => el && el.id && (el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || (el.tagName === 'INPUT' && !/^(checkbox|radio|hidden|button|submit|file)$/.test(el.type)));
const inSheet = el => !!(el.closest && el.closest('#sheet')); // Order-/Prüf-Sheets führen ihren Zustand selbst (cur)
document.addEventListener('input', ev => { const t = ev.target; if (KEEP(t) && !inSheet(t)) dirty.add(t); if (isNumField(t)) hint(t); }, true);
document.addEventListener('change', ev => { const t = ev.target; if (KEEP(t) && !inSheet(t)) dirty.add(t); }, true);
S.inputsDone = () => { const ae = document.activeElement; for (const el of dirty) if (el !== ae) dirty.delete(el); };

const D = Object.getOwnPropertyDescriptor(Element.prototype, 'innerHTML');
Object.defineProperty(Element.prototype, 'innerHTML', {
  configurable: true, enumerable: D.enumerable, get: D.get,
  set(html) {
    const ae = document.activeElement, focusIn = ae && ae !== document.body && KEEP(ae) && this.contains(ae) && !inSheet(this);
    let keep = null;
    if (dirty.size && !inSheet(this)) for (const el of dirty) {
      if (!el.isConnected) { dirty.delete(el); continue; }
      if (this.contains(el)) (keep || (keep = [])).push([el.id, el.value]);
    }
    let sel = null;
    if (focusIn) { sel = [ae.id, null, null]; try { sel[1] = ae.selectionStart; sel[2] = ae.selectionEnd; } catch { } }
    D.set.call(this, html);
    if (keep) for (const [id, v] of keep) {
      const n = document.getElementById(id); if (!n || !KEEP(n)) continue;
      if (n.tagName === 'SELECT' && ![...n.options].some(o => o.value === v)) continue;
      if (n.value !== v) n.value = v;
      dirty.add(n); if (isNumField(n)) hint(n);
    }
    if (sel) {
      const n = document.getElementById(sel[0]);
      if (n && n !== document.activeElement && KEEP(n)) { try { n.focus({ preventScroll: true }); if (sel[1] !== null) n.setSelectionRange(sel[1], sel[2]); } catch { } }
    }
  }
});

/* ---------- 2) Lesart der Eingabe unter dem Feld ---------- */
const nf = v => fmt(v, Math.abs(v) >= 1000 || Number.isInteger(v) ? (Number.isInteger(v) ? 0 : 2) : Math.min(6, (String(v).split('.')[1] || '').length));
function hint(el) {
  if (el.classList.contains('amount')) return; // Order-Sheet zeigt die Vorschau selbst
  const lab = el.parentElement; if (!lab || !lab.classList.contains('field')) return; // nur unter normalen Feldern, nicht in Inline-Feldern
  let h = lab.querySelector(':scope > .numhint');
  const raw = el.value.trim(), v = parseNum(raw);
  const show = raw && (!isFinite(v) || /[a-zäöü]/i.test(raw) || Math.abs(v) >= 1e4);
  if (!show) { if (h) h.remove(); return; }
  if (!h) { h = document.createElement('small'); h.className = 'numhint'; h.setAttribute('aria-live', 'polite'); lab.appendChild(h); }
  h.classList.toggle('bad', !isFinite(v));
  h.textContent = isFinite(v) ? `= ${nf(v)}${Math.abs(v) >= 1e6 ? ` (${fmtBig(v)})` : ''}` : 'Keine gültige Zahl – z. B. 1.500, 2,5 Mio., 1 Bio.';
}

/* ---------- 3) Einmal bestätigen ---------- */
// Beim Klick merken, welche ausgefüllten Felder zur Schaltfläche gehören (nächster gemeinsamer Abschnitt)
const STOP = '.card, section, article, details, form, .sheet, #view, #sheet, body';
const visible = el => !!(el.offsetParent || el.getClientRects().length);
function labelOf(el) {
  const lab = el.closest('label');
  let t = '';
  if (lab) { const c = lab.cloneNode(true); c.querySelectorAll('input,select,textarea,button,.numhint').forEach(n => n.remove()); t = c.textContent; }
  t = (t || el.getAttribute('aria-label') || el.getAttribute('placeholder') || '').replace(/\s+/g, ' ').trim();
  return t;
}
function unitOf(el, label) {
  const u = el.parentElement && el.parentElement.querySelector(':scope > .unit');
  const s = (label + ' ' + (u ? u.textContent : '') + ' ' + ((el.closest('label') || {}).textContent || '')).toLowerCase();
  if (/%/.test(s)) return '%';
  if (/€|betrag|einsatz|kapital|volumen|preis|gebot|kasse|budget|sparrate|summe|margin|sicherheit|kurs|stop|ziel|limit|gewinn|kredit/.test(s)) return '€';
  if (u && u.textContent.trim()) return u.textContent.trim();
  return '';
}
function showVal(raw, unit) {
  const v = parseNum(raw);
  if (!isFinite(v)) return `<span class="dn">„${esc(raw)}“ – keine gültige Zahl</span>`;
  const u = unit === '%' ? ' %' : unit ? ' ' + esc(unit) : '';
  return `${nf(v)}${u}${Math.abs(v) >= 1e6 && unit !== '%' ? ` <span class="fg2">(${fmtBig(v)}${u})</span>` : ''}`;
}
function snapshot(btn) {
  let box = btn.parentElement;
  for (let i = 0; box && i < 5; i++, box = box.parentElement) {
    const nums = [...box.querySelectorAll('input')].filter(f => isNumField(f) && f.value.trim() && visible(f) && !f.closest('#sheet .lines'));
    if (nums.length) {
      const lines = [];
      for (const f of box.querySelectorAll('input, select')) {
        if (!visible(f) || f.type === 'hidden' || f.type === 'checkbox' || f.type === 'radio' || f.type === 'range') continue;
        const label = labelOf(f).replace(/\s*\(.*?\)\s*/g, ' ').trim();
        if (isNumField(f)) { if (f.value.trim()) lines.push([esc(label || 'Wert'), showVal(f.value.trim(), unitOf(f, labelOf(f)))]); }
        else if (label && f.tagName === 'SELECT' && f.selectedOptions[0]) lines.push([esc(label), esc(f.selectedOptions[0].textContent.trim())]);
        else if (label && f.tagName === 'INPUT' && f.value.trim()) lines.push([esc(label), esc(f.value.trim())]);
      }
      const bad = nums.some(f => !isFinite(parseNum(f.value)));
      return { at: Date.now(), title: (btn.textContent || '').replace(/\s+/g, ' ').trim() || 'Aktion ausführen', lines, bad };
    }
    if (box.matches(STOP)) break;
  }
  return null;
}
let snap = null;
document.addEventListener('click', ev => {
  const t = ev.target.closest && ev.target.closest('[data-a]');
  snap = t && !t.closest('#sheet .btns') ? snapshot(t) : null; // Schaltflächen eines Prüfschritts bestätigen schon selbst
}, true);
S.confirmAct = () => {
  const s = snap; snap = null;
  if (!s || Date.now() - s.at > 20000 || !s.lines.length) return null;
  return new Promise(res => openReview({
    title: s.title, sub: 'Bitte die Eingaben prüfen', lines: s.lines, totalLast: false, confirm: s.title.length <= 28 ? s.title : 'Bestätigen',
    warn: s.bad ? 'Mindestens ein Feld enthält keine gültige Zahl. Erlaubt sind z. B. 1.500, 2,5 Mio., 3 Mrd. oder 1 Bio.' : '',
    direct: true, run: () => res(true), onClose: () => res(false)
  }));
};
