// Navigation nach Spielsystem – zentrale Konfiguration (Redesign Phase 6).
//
// WIE ERGÄNZE ICH EINE ANSICHT? (für andere Module/Agenten)
//   import { registerView } from './ui/nav.js';
//   registerView('meinekey', { label: 'Meine Ansicht', desc: 'Kurzbeschreibung (Hub, Menü, Befehlspalette)',
//     group: 'ventures',            // Gruppen-ID, siehe GROUPS unten (oder eigene per registerGroup)
//     mod: MeinModul,               // { render(), update() } wie die Dateien unter ui/views/
//     show: () => true,             // optional: Sichtbarkeit (Freischaltung)
//     badge: () => 0,               // optional: Zahl (>0) oder true = Punkt
//     zone: 'ven', sys: 'ven' });   // optional: Zonenfarbe (Kopfband) / Kennfarbe
//   S.navRefresh && S.navRefresh(); // Navigation neu aufbauen, falls nach dem Start registriert
// Routen-Schlüssel sind ein Vertrag (Hash-URLs, Profi-Tasten, Palette) – nie umbenennen, nur umgruppieren.
//
// ZUORDNUNG (Entscheidung): Übersicht steht allein. Markt = Handel + eigenes Konto/Depot. Ventures = alles Unternehmerische
// (Startup, Beteiligungen, Holdings). Bank steht allein (nur sichtbar mit eigener Bank). Makro & News = Lage und Nachrichten.
// Community = Pulse und Spieler. Spiel = Fortschritt, Casino, Admin.
import { S, esc, actions, recentViews } from './store.js';

export const GROUPS = [
  { id: 'home', label: 'Übersicht' },
  { id: 'markt', label: 'Markt', sys: 'mkt', desc: 'Handel, Konto und Depot' },
  { id: 'ventures', label: 'Ventures', sys: 'ven', desc: 'Startup, Beteiligungen, Holdings' },
  { id: 'bank', label: 'Bank', sys: 'bank', desc: 'Deine Bank und ihre Geschäfte' },
  { id: 'macro', label: 'Makro & News', sys: 'mac', desc: 'Konjunktur, Politik, Nachrichten' },
  { id: 'social', label: 'Community', sys: 'pulse', desc: 'Pulse, Thesen und Mitspieler' },
  { id: 'game', label: 'Spiel', sys: 'game', desc: 'Fortschritt, Casino, Verwaltung' }
];
export const registerGroup = g => { if (!GROUPS.some(x => x.id === g.id)) GROUPS.push(g); };

const REG = new Map(); // key → Definition
export const registerView = (key, def) => { REG.set(key, Object.assign({ key, label: key, group: 'game' }, def)); };
export const hasView = k => REG.has(k);
export const defOf = k => REG.get(k);
export const viewMod = k => REG.get(k) && REG.get(k).mod;
export const viewKeys = () => [...REG.keys()];
const shown = d => !d.hidden && (!d.show || d.show());
export const zoneOf = k => { const d = REG.get(k); return d ? d.zone || '' : ''; };

// Wohin gehört die Route für die Hervorhebung? Detailansichten gehören zum Markt.
export const isDetail = r => r.startsWith('i-') || r.startsWith('p-');
export function groupOfRoute(r, back) {
  const k = isDetail(r) ? back : r; const d = REG.get(k); return d ? d.group : isDetail(r) ? 'markt' : '';
}
// sichtbare Gruppen mit sichtbaren Einträgen (leere Gruppen entfallen)
export function visibleGroups() {
  return GROUPS.map(g => ({ ...g, items: [...REG.values()].filter(d => d.group === g.id && shown(d)) })).filter(g => g.items.length);
}
// Plain-Liste für die Befehlspalette: [Schlüssel, Name, Beschreibung, Gruppenname]
export function navList(withAdmin) {
  const out = []; for (const g of visibleGroups()) for (const d of g.items) if (withAdmin || d.key !== 'admin') out.push([d.key, d.label, d.desc || '', g.label]);
  return out;
}

/* ---------- Badges ---------- */
const badgeOf = d => { try { return d.badge ? d.badge() : 0; } catch { return 0; } };
const dotOrCnt = b => b === true ? '<span class="badge" aria-label="Neu"></span>' : (b > 0 ? `<span class="pcnt" aria-label="${b} neu">+${b > 9 ? '9' : b}</span>` : '');

/* ---------- Desktop: Top-Leiste mit Gruppen-Dropdowns ---------- */
let openGrp = '';
export const closeMenus = () => { if (!openGrp) return; openGrp = ''; syncMenus(); };
function syncMenus() {
  document.querySelectorAll('#tabs .ng').forEach(el => {
    const on = el.dataset.grp === openGrp; el.classList.toggle('open', on);
    const b = el.querySelector('.ng-btn'); if (b) b.setAttribute('aria-expanded', String(on));
  });
}
export function topHTML() {
  const act = groupOfRoute(S.UI.route, S.UI.back);
  return visibleGroups().map(g => {
    const sys = g.sys && g.sys !== 'game' ? ` data-sys="${g.sys}"` : '';
    if (g.items.length === 1) { const d = g.items[0], on = act === g.id; return `<div class="ng single"><button data-go="${d.key}" class="ng-btn${on ? ' on' : ''}"${sys}${on ? ' aria-current="page"' : ''}>${esc(g.id === 'home' ? d.label : g.label === d.label ? d.label : g.label)}${dotOrCnt(badgeOf(d))}</button></div>`; }
    const sum = g.items.reduce((s, d) => { const b = badgeOf(d); return s + (b === true ? 0 : +b || 0); }, 0), dot = g.items.some(d => badgeOf(d) === true);
    return `<div class="ng${openGrp === g.id ? ' open' : ''}" data-grp="${g.id}"><button class="ng-btn${act === g.id ? ' on' : ''}"${sys} data-a="navgrp" data-v="${g.id}" aria-haspopup="true" aria-expanded="${openGrp === g.id}" aria-controls="ngm-${g.id}">${esc(g.label)}<svg class="chev" viewBox="0 0 10 6" width="9" height="6" aria-hidden="true"><path d="M1 1l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>${sum ? `<span class="pcnt">+${sum > 9 ? '9' : sum}</span>` : dot ? '<span class="badge"></span>' : ''}</button>
      <div class="ng-menu" id="ngm-${g.id}" role="menu"${sys}>${g.items.map(d => `<button role="menuitem" data-go="${d.key}" class="${S.UI.route === d.key || (isDetail(S.UI.route) && S.UI.back === d.key) ? 'on' : ''}"><span class="ng-t"><b>${esc(d.label)}</b>${d.desc ? `<small>${esc(d.desc)}</small>` : ''}</span>${dotOrCnt(badgeOf(d))}</button>`).join('')}</div></div>`;
  }).join('');
}
actions.navgrp = el => { const g = el.dataset.v; openGrp = openGrp === g ? '' : g; syncMenus(); if (openGrp) { const f = document.querySelector(`#ngm-${g} button`); if (f && f.matches(':focus-visible, :focus')) { } } };
document.addEventListener('click', ev => { if (openGrp && !ev.target.closest('.ng')) closeMenus(); });
document.addEventListener('keydown', ev => {
  if (!openGrp) { if ((ev.key === 'ArrowDown') && ev.target.closest && ev.target.closest('.ng-btn[data-a="navgrp"]')) { ev.preventDefault(); openGrp = ev.target.closest('.ng').dataset.grp; syncMenus(); const f = document.querySelector(`#ngm-${openGrp} button`); if (f) f.focus(); } return; }
  const items = [...document.querySelectorAll(`#ngm-${openGrp} button`)], i = items.indexOf(document.activeElement);
  if (ev.key === 'Escape') { const b = document.querySelector(`.ng[data-grp="${openGrp}"] .ng-btn`); closeMenus(); if (b) b.focus(); }
  else if (ev.key === 'ArrowDown') { ev.preventDefault(); (items[i + 1] || items[0]).focus(); }
  else if (ev.key === 'ArrowUp') { ev.preventDefault(); (items[i - 1] || items[items.length - 1]).focus(); }
});

/* ---------- Mobil: untere Leiste + Hub „Mehr“ ---------- */
const BNAV = [['home', 'Übersicht'], ['markt', 'Markt'], ['news', 'News'], ['konto', 'Konto'], ['mehr', 'Mehr']];
const ICON = {
  home: '<path d="M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6h-6v6H5a1 1 0 0 1-1-1z"/>',
  markt: '<path d="M4 18l5-6 4 3 7-9"/><path d="M15 6h5v5"/>',
  news: '<path d="M5 5h11v14H6a1 1 0 0 1-1-1z"/><path d="M16 9h3v9a1 1 0 0 1-1 1h-2M8 9h5M8 12h5M8 15h3"/>',
  konto: '<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18M16 15h2"/>',
  mehr: '<circle cx="5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="19" cy="12" r="1.4"/>'
};
export function bottomHTML() {
  const r = S.UI.route, k = isDetail(r) ? S.UI.back : r;
  const active = BNAV.some(b => b[0] === k) ? k : k === 'pulse' ? 'news' : 'mehr';
  const moreBadge = [...REG.values()].some(d => !['home', 'markt', 'news', 'konto'].includes(d.key) && shown(d) && badgeOf(d));
  return BNAV.map(([key, l]) => { const d = REG.get(key), b = d ? badgeOf(d) : 0;
    return `<button data-go="${key}" class="${active === key ? 'on' : ''}" ${active === key ? 'aria-current="page"' : ''}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[key]}</svg>${l}${key === 'mehr' ? (moreBadge ? '<span class="badge" aria-label="Neues"></span>' : '') : dotOrCnt(b)}</button>`; }).join('');
}
// Kachel-Hub nach Spielsystem
export function hubHTML() {
  const rec = recentViews().map(k => REG.get(k)).filter(d => d && shown(d) && d.key !== 'mehr').slice(0, 4);
  const tile = d => `<button class="hub-t" data-go="${d.key}"${d.sys ? ` data-sys="${d.sys}"` : ''}><span class="hub-n">${esc(d.label)}</span><span class="hub-d">${esc(d.desc || '')}</span>${dotOrCnt(badgeOf(d))}</button>`;
  return `<div class="stack hub"><h1 class="h1">Mehr</h1>
    ${rec.length ? `<section><h2 class="hub-h">Zuletzt besucht</h2><div class="hub-grid">${rec.map(tile).join('')}</div></section>` : ''}
    ${visibleGroups().filter(g => g.id !== 'home').map(g => `<section><h2 class="hub-h"${g.sys && g.sys !== 'game' ? ` data-sys="${g.sys}"` : ''}><i></i>${esc(g.label)}</h2><div class="hub-grid">${g.items.map(d => tile({ ...d, sys: d.sys || (g.sys !== 'game' ? g.sys : '') })).join('')}</div></section>`).join('')}</div>`;
}
