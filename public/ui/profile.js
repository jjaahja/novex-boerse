// Avatare und Profile: Farbe je Name, Symbol je Prestige-Rang, Rahmen je Vermögensstufe (Gold/Platin), Titel aus Erfolgen.
// Alles aus öffentlichen Board-Feldern (p.name, p.tm = Stufe, p.pp = Prestige, p.lw = Ligasiege, p.sw = Duellsiege, p.v = Startup, p.ho = Holdings, p.ach).
import { S, E, esc, initials } from './store.js';

const HUES = [210, 160, 28, 280, 340, 190, 95, 12];
const hash = s => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
// Prestige-Rang (0–4) → Symbol (Neuling · Trader · Profi · Legende · Ikone)
const SYM = ['', '▲', '◆', '★', '♛'];
export const rankIdx = pp => [0, 100, 400, 1200, 3000].reduce((r, m, i) => (pp || 0) >= m ? i : r, 0); // wie PRESTIGE in achievements.js
// Titel: der anspruchsvollste erfüllte Erfolg zählt
export function titleOf(p) {
  if (!p) return '';
  if (p.v && p.v[3]) return 'Gründer an der Börse';
  if ((p.lw || 0) >= 3) return 'Ligameister';
  if ((p.sw || 0) >= 5) return 'Duellant';
  if (p.ho >= 2) return 'Holding-Baron';
  if (p.v) return 'Gründer';
  if ((p.ach || 0) >= 15) return 'Sammler';
  if ((p.nt || 0) >= 100) return 'Vieltrader';
  return '';
}
export function pavatar(p, size = 40) {
  const hue = HUES[hash(p.name) % HUES.length], ri = rankIdx(p.pp), fr = S.tierFrame ? S.tierFrame(p.tm || 0) : '';
  return `<span class="avp ${fr}" style="--h:${hue};width:${size}px;height:${size}px;font-size:${Math.round(size * 0.38)}px" aria-hidden="true">${esc(initials(p.name))}${ri ? `<i class="avp-r" title="${esc(E.prestigeRank(p.pp || 0).name)}">${SYM[ri]}</i>` : ''}</span>`;
}
