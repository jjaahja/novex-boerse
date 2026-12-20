// Onboarding: 5-Schritt-Tour, Checkliste „Erste Schritte“, „Neu im Update“-Banner, Leerzustände mit Handlungsaufforderung.
// Nur Browser-Zustand (localStorage); keine Serveranfragen.
import { S, E, esc, actions, lsGet, lsSet, recentViews } from './store.js';

export const UPDATE_ID = 'u2026-12-redesign'; // bei jedem großen Update ändern → Banner erscheint erneut
const NEWS = ['Neue Navigation nach Spielsystem (Markt, Ventures, Bank, Makro & News, Community, Spiel)', 'Anpassbares Cockpit mit „Nächste Aktion“ und Vermögen nach Quelle', 'Neue Themes: Kontrast hoch, OLED, Saison-Look, Schriftgröße', 'Befehlspalette mit Rechenmodus (Strg+K), sortierbare Tabellen, Teilen-Karte'];

/* ---------- Leerzustand ---------- */
export const emptyHTML = (title, text, label, route) => `<div class="emptyx"><b>${esc(title)}</b><p>${esc(text)}</p>${label ? `<button class="btn sm" data-go="${route}">${esc(label)}</button>` : ''}</div>`;

/* ---------- Banner + Checkliste (Übersicht) ---------- */
const STEPS = [
  ['Tagesbonus abholen', A => A.bonus && A.bonus.streak > 0, 'fortschritt'],
  ['Erstes Wertpapier kaufen', A => Object.keys(A.pos).length > 0 || (A.hist && A.hist.length > 0), 'markt'],
  ['Ein Wertpapier merken (☆)', A => (A.watch || []).length > 0, 'markt'],
  ['Befehlspalette öffnen (Strg+K)', () => !!lsGet('paluse'), null, 'pal'],
  ['Fortschritt und Stufen ansehen', () => recentViews().includes('fortschritt'), 'fortschritt'],
  ['Cockpit anpassen', () => lsGet('homew') !== null, null, 'hcfg']
];
export function homeHTML(A) {
  let h = '';
  if (lsGet('seenupd') !== UPDATE_ID) h += `<section class="upd" aria-label="Neu im Update"><div><b>Neu im Update</b><ul>${NEWS.map(n => `<li>${esc(n)}</li>`).join('')}</ul></div><span class="upd-b"><button class="btn sm ghost" data-a="tour">Tour starten</button><button class="btn sm" data-a="updclose">Verstanden</button></span></section>`;
  if (!lsGet('checkoff')) {
    const done = STEPS.map(s => { try { return !!s[1](A); } catch { return false; } }), n = done.filter(Boolean).length;
    if (n < STEPS.length) h += `<section class="chk" aria-label="Erste Schritte"><div class="chk-h"><b>Erste Schritte</b><span class="small fg2">${n} von ${STEPS.length}</span><span class="sp"></span><button class="link small" data-a="chkoff">Ausblenden</button></div><div class="meter" role="progressbar" aria-valuenow="${n}" aria-valuemax="${STEPS.length}"><i style="width:${n / STEPS.length * 100}%"></i></div><ul>${STEPS.map((s, i) => `<li class="${done[i] ? 'ok' : ''}"><span aria-hidden="true">${done[i] ? '✓' : '○'}</span>${done[i] ? esc(s[0]) : s[2] ? `<button class="link" data-go="${s[2]}">${esc(s[0])}</button>` : `<button class="link" data-a="${s[3]}">${esc(s[0])}</button>`}</li>`).join('')}</ul></section>`;
  }
  return h;
}
actions.updclose = () => { lsSet('seenupd', UPDATE_ID); S.redraw && S.redraw(); };
actions.chkoff = () => { lsSet('checkoff', 1); S.redraw && S.redraw(); };

/* ---------- Tour ---------- */
const TOUR = [
  ['Willkommen bei NOVEX', 'Ein gemeinsamer Markt mit erfundenen Unternehmen. Du startest mit Kapital auf dem Verrechnungskonto – baue daraus ein Vermögen.', '.hero'],
  ['Navigation nach Spielsystem', 'Oben (am Handy: „Mehr“) findest du die Bereiche gruppiert: Markt, Ventures, Bank, Makro & News, Community und Spiel. Gruppen mit Pfeil öffnen ein Menü.', '#tabs'],
  ['Kaufen und Verkaufen', 'Unter Markt öffnest du ein Wertpapier und tippst auf Kaufen. Ein Sparplan auf den WELTIX-ETF ist ein ruhiger Start.', null],
  ['Befehlspalette', 'Mit Strg+K (oder „/“) suchst du alles: Ansichten, Wertpapiere, Aktionen – und sie rechnet auch („5 % von 12000“).', '.kbtn'],
  ['Fortschritt und Cockpit', 'Unter Spiel → Fortschritt siehst du Stufen, Erfolge und die Rangliste. Die Übersicht kannst du über „Cockpit anpassen“ umbauen.', null]
];
let step = -1, box = null;
function clearHl() { document.querySelectorAll('.tour-hl').forEach(e => e.classList.remove('tour-hl')); }
function draw() {
  if (!box) { box = document.createElement('div'); box.className = 'tour'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'false'); box.setAttribute('aria-label', 'Einführung'); document.body.appendChild(box); }
  const [t, d, sel] = TOUR[step]; clearHl(); const el = sel && document.querySelector(sel); if (el && el.offsetParent !== null) el.classList.add('tour-hl');
  box.innerHTML = `<div class="tour-c"><span class="small fg2">Schritt ${step + 1} von ${TOUR.length}</span><b>${esc(t)}</b><p>${esc(d)}</p><div class="tour-b"><button class="btn sm ghost" data-a="tourend">Überspringen</button><span class="sp"></span>${step > 0 ? '<button class="btn sm ghost" data-a="tourprev">Zurück</button>' : ''}<button class="btn sm" data-a="tournext">${step === TOUR.length - 1 ? 'Fertig' : 'Weiter'}</button></div></div>`;
  const b = box.querySelector('.btn:last-child'); if (b) b.focus();
}
export function startTour() { step = 0; draw(); }
function endTour() { step = -1; clearHl(); if (box) { box.remove(); box = null; } lsSet('tourdone', 1); lsSet('seenupd', UPDATE_ID); S.redraw && S.redraw(); }
actions.tour = () => startTour();
actions.tournext = () => { if (step >= TOUR.length - 1) endTour(); else { step++; draw(); } };
actions.tourprev = () => { if (step > 0) { step--; draw(); } };
actions.tourend = () => endTour();
document.addEventListener('keydown', e => { if (e.key === 'Escape' && box) endTour(); });
// Nach dem Start: neue Spieler (kaum Verlauf, Tour nie gesehen) bekommen die Tour einmal automatisch
export function afterBoot() { if (!lsGet('tourdone') && S.A && !(S.A.hist && S.A.hist.length) && !Object.keys(S.A.pos).length) setTimeout(() => { if (step < 0 && !document.querySelector('.scrim,.pal-scrim')) startTour(); }, 1200); }
