// Darstellung: Modus (System/Hell/Dunkel), Kontrast hoch, OLED, Saison-Look, Schriftgröße, Vermögensstufen-Rahmen.
// Alle Werte liegen in localStorage ('novex-…'); theme-boot.js setzt sie vor dem ersten Zeichnen, hier werden sie zur Laufzeit geändert.
// Es gibt GENAU EINEN Dunkel-Pfad im CSS: :root[data-theme="dark"] – data-theme ist immer aufgelöst.
import { S, E, actions, lsGet } from './store.js';
import { TIERS } from '../data.js';
import { seasonOf } from '../season.js';

const de = document.documentElement;
const raw = k => { try { return localStorage.getItem('novex-' + k); } catch { return null; } };
const put = (k, v) => { try { if (v === null) localStorage.removeItem('novex-' + k); else localStorage.setItem('novex-' + k, v); } catch { } };
const mq = window.matchMedia ? matchMedia('(prefers-color-scheme: dark)') : null;

export const SEASON_LOOKS = [
  { name: 'Frühling', acc: '#2e8b57' }, { name: 'Sommer', acc: '#d97706' }, { name: 'Herbst', acc: '#b45309' }, { name: 'Winter', acc: '#2563eb' }
];
export function prefs() {
  const m = raw('theme');
  return { mode: m === 'light' || m === 'dark' ? m : 'auto', contrast: raw('contrast') === '1', oled: raw('oled') === '1', season: raw('seasonlook') === '1', fs: raw('fs') === '115' ? '115' : raw('fs') === '130' ? '130' : '100', calm: raw('calm') === '1', sound: raw('sound') === '1' };
}
const metaColor = () => { const bg = getComputedStyle(de).getPropertyValue('--bg').trim(); document.querySelectorAll('meta[name="theme-color"]').forEach(m => { if (bg) m.setAttribute('content', bg); m.removeAttribute('media'); }); };
export function apply() {
  const p = prefs(), dark = p.mode === 'dark' || (p.mode === 'auto' && !!(mq && mq.matches));
  de.setAttribute('data-theme', dark ? 'dark' : 'light');
  const set = (a, on, v) => on ? de.setAttribute(a, v) : de.removeAttribute(a);
  set('data-contrast', p.contrast, 'hi'); set('data-oled', p.oled && dark, '1'); set('data-fs', p.fs !== '100', p.fs); set('data-calm', p.calm, '1');
  let si = null; try { si = seasonOf(E.M ? E.M.t : Date.now()) % SEASON_LOOKS.length; if (si < 0) si += 4; } catch { }
  if (si !== null) put('seasonidx', String(si));
  set('data-season', p.season && si !== null, String(si));
  metaColor();
}
export function setPref(k, v) {
  if (k === 'mode') put('theme', v === 'auto' ? null : v);
  else if (k === 'fs') put('fs', v === '100' ? null : v);
  else put(k === 'season' ? 'seasonlook' : k, v ? '1' : null);
  apply(); if (S.redraw && S.booted) S.redraw();
}
export const toggleDark = () => { const dark = de.getAttribute('data-theme') === 'dark'; setPref('mode', dark ? 'light' : 'dark'); };
if (mq && mq.addEventListener) mq.addEventListener('change', () => { if (prefs().mode === 'auto') apply(); });

/* ---------- Bedienung (Fortschritt → Darstellung, Befehlspalette) ---------- */
const seg = (key, opts, cur) => `<div class="seg" role="group" aria-label="${key}">${opts.map(([v, l]) => `<button data-a="pref" data-k="${key}" data-v="${v}" class="${cur === v ? 'on' : ''}" aria-pressed="${cur === v}">${l}</button>`).join('')}</div>`;
export function settingsHTML() {
  const p = prefs(), sl = SEASON_LOOKS[+(raw('seasonidx') || 0)] || SEASON_LOOKS[0];
  const row = (t, d, ctl) => `<div class="setting"><div class="t"><b>${t}</b><small>${d}</small></div>${ctl}</div>`;
  const on = k => seg(k, [['0', 'Aus'], ['1', 'An']], p[k] ? '1' : '0');
  return `<div class="seg" role="group" aria-label="Modus">${[['auto', 'System'], ['light', 'Hell'], ['dark', 'Dunkel']].map(([v, l]) => `<button data-a="pref" data-k="mode" data-v="${v}" class="${p.mode === v ? 'on' : ''}" aria-pressed="${p.mode === v}">${l}</button>`).join('')}</div>
    ${row('Kontrast hoch', 'Kräftigere Linien, dunklere Schrift, stärkerer Fokusrahmen.', on('contrast'))}
    ${row('OLED-Schwarz', 'Echtes Schwarz im dunklen Modus – spart Akku auf OLED-Displays.', on('oled'))}
    ${row('Saison-Look', `Tönt die Oberfläche in der Farbe der aktuellen Saison (jetzt: ${sl.name}).`, on('season'))}
    ${row('Schriftgröße', 'Skaliert die gesamte Oberfläche.', seg('fs', [['100', '100 %'], ['115', '115 %'], ['130', '130 %']], p.fs))}
    ${row('Ruhige Oberfläche', 'Keine Übergänge, kein Hochzählen von Zahlen. Folgt automatisch der Systemeinstellung „Bewegung reduzieren“.', on('calm'))}
    ${S.soundHTML ? S.soundHTML() : ''}`;
}
actions.pref = el => {
  const k = el.dataset.k, v = el.dataset.v;
  if (k === 'mode' || k === 'fs') setPref(k, v); else if (k === 'sound') { S.setSound && S.setSound(v === '1'); } else setPref(k, v === '1');
  const box = el.closest('[data-pref-box]'); if (box) box.innerHTML = settingsHTML();
};
actions.theme = el => setPref('mode', el.dataset.v); // Altlast-Kompatibilität

/* ---------- Vermögensstufen-Rahmen ---------- */
// Nur über den Rang in TIERS (nie über Eurobeträge): oberste zwei Stufen = Platin, die zwei darunter = Gold.
export function tierFrame(tier) {
  const n = TIERS.length, t = Math.max(0, Math.min(n - 1, tier || 0));
  return t >= n - 2 ? 'frame-plat' : t >= n - 4 ? 'frame-gold' : '';
}
S.prefToggle = k => { setPref(k, !prefs()[k]); }; S.tierFrame = tierFrame; S.toggleTheme = toggleDark;
apply();
