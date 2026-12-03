// Deep Work: Prüfung einer Minigame-Runde auf dem Server (nur hier, nicht im Browser – die Schwellen bleiben verborgen).
// 1. Zeitprüfung: Echtzeit seit dem Start muss zur simulierten Dauer passen (kein Beschleunigen, keine Zeitlupe).
// 2. Nachspielen: dieselbe Simulation mit Seed und Eingabe-Log; nur dieser Score zählt.
// 3. Telemetrie: Reaktionszeiten, Bewegungsbahn, Ereignis-Takt → Vertrauen 0..1 mit Begründungen.
import * as G from '../public/mg-sim.js';

const H = G.MGC.hz, MAXN = G.MGC.maxT * H + 2;
const med = a => { const b = [...a].sort((x, y) => x - y); return b.length ? b[b.length >> 1] : 0; };

export function verify(sess, body, now) {
  const log = G.decodeLog(body && body.log, MAXN);
  if (!log || log.length < H) return { err: 'Das Eingabe-Protokoll ist unvollständig.' };
  for (const [x, y] of log) if (!(x >= 0 && x <= G.MGC.W && y >= 0 && y <= G.MGC.H)) return { err: 'Das Eingabe-Protokoll ist ungültig.' };
  const simSec = log.length / H, wall = (now - sess.t0) / 1000, why = [];
  if (wall < simSec + G.MGC.countdown - 1.5) return { err: 'Die Runde lief schneller als die echte Zeit.', flag: 'zeit' };
  let trust = 1;
  if (wall > simSec * 1.08 + G.MGC.countdown + 25) { trust = 0; why.push('Runde lief deutlich langsamer als die echte Zeit'); }
  // Nachspielen
  const s = G.init(sess.seed, sess.model); let endAt = -1;
  for (let i = 0; i < log.length; i++) { G.step(s, { x: log[i][0], y: log[i][1] }); if (s.end) { endAt = i; break; } }
  if (endAt !== log.length - 1) return { err: 'Der Rundenablauf passt nicht zum Protokoll.', flag: 'ablauf' };
  const score = G.finalScore(s);
  // Telemetrie: Reaktion auf Überlast-Warnungen (Scrubber erscheint → erste deutliche Bewegung dorthin)
  const rts = [];
  for (const e of s.evs) {
    if (e.k !== 'ddos' || e.s >= log.length) continue;
    const d0 = Math.abs(log[e.s][1] - e.y); if (d0 < 70 || e.s < 8) continue;
    // nur eindeutige Fälle: Zeiger bewegt sich beim Aufleuchten nicht schon zufällig in Richtung Scrubber
    const pre = Math.abs(log[e.s - 8][1] - e.y) - d0; if (pre > 3) continue;
    for (let j = e.s + 1; j < Math.min(log.length, e.s + 1.2 * H); j++) if (Math.abs(log[j][1] - e.y) <= d0 - 30) { rts.push((j - e.s) * 1000 / H); break; }
  }
  if (rts.length >= 3) {
    const m = med(rts), fast = rts.filter(r => r <= 100).length / rts.length; // einzelne Zufallstreffer (Zeiger war zufällig schon unterwegs) zählen nicht
    if (m < 150 || (rts.length >= 4 && fast > 0.5)) { trust *= 0.5; why.push(`Reaktionszeit unmenschlich schnell (Median ${Math.round(m)} ms)`); }
    else if (m < 190) { trust *= 0.8; why.push('Sehr schnelle Reaktionen'); }
  }
  // Bewegungsbahn: gleichförmige Geraden (exakt gleiche Schritte bei schneller Bewegung) und Sprünge ohne Aufsetzen
  let fastN = 0, same = 0, jumps = 0, moving = 0;
  for (let i = 1; i < log.length; i++) {
    const dx = log[i][0] - log[i - 1][0], dy = log[i][1] - log[i - 1][1], sp = Math.abs(dx) + Math.abs(dy);
    if (sp) moving++;
    if (sp > 200 && !log[i][2]) jumps++;
    if (sp >= 6 && i > 1) { fastN++; if (dx === log[i - 1][0] - log[i - 2][0] && dy === log[i - 1][1] - log[i - 2][1]) same++; }
  }
  if (fastN >= 40 && same / fastN > 0.5) { trust *= 0.35; why.push('Bewegungen wie mit dem Lineal gezogen'); }
  if (jumps > 5) { trust *= 0.5; why.push('Sprünge des Zeigers ohne Aufsetzen'); }
  // Echte Zeiger-Ereignisse: ohne sie (oder in exakt gleichem Takt) kommt die Bewegung nicht von einer Hand
  const ev = Array.isArray(body.ev) ? body.ev.slice(0, 400).map(Number).filter(x => isFinite(x) && x >= 0) : [];
  if (moving > 60 && ev.length < 10) { trust *= 0.3; why.push('Bewegung ohne echte Zeiger-Ereignisse'); }
  if (ev.length >= 100) {
    const mean = ev.reduce((a, b) => a + b, 0) / ev.length, sd = Math.sqrt(ev.reduce((a, b) => a + (b - mean) * (b - mean), 0) / ev.length);
    if (mean > 20 && sd < 2) { trust *= 0.6; why.push('Zeiger-Ereignisse in maschinengenauem Takt'); } // Einheit 0,1 ms
  }
  return { score, trust: Math.max(0, Math.min(1, trust)), why, reason: s.reason, sec: Math.round(simSec), deliv: s.deliv, inc: s.inc, rt: rts.length ? Math.round(med(rts)) : null };
}
