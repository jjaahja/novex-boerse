// NOVEX – Cyber Ops: Deterministischer Kern für das Skill-Minigame „Live Breach Override“.
// Läuft bit-genau identisch im Browser und im Cloudflare Worker (nur Ganzzahlen, xoshiro128**, kein sin/exp).
// Ziel: 4–6 Signal-Knoten in der vorgegebenen Zielsequenz treffen, bevor die Zeit abläuft, ohne Trace-Knoten zu berühren.

export const CYMGC = {
  grid: 6,
  targetMin: 4,
  targetMax: 6,
  maxSec: 28,
  minSec: 2.2,
  maxBonus: 0.16,
  penaltyTrace: 0.18,
  penaltyMiss: 0.08
};

const rotl = (x, k) => (x << k) | (x >>> (32 - k));
function next(r) {
  const res = Math.imul(rotl(Math.imul(r[1], 5), 7), 9) >>> 0, t = r[1] << 9;
  r[2] ^= r[0]; r[3] ^= r[1]; r[1] ^= r[2]; r[0] ^= r[3]; r[2] ^= t; r[3] = rotl(r[3], 11);
  return res;
}
function seedState(hex) {
  const r = [0, 0, 0, 0];
  for (let i = 0; i < 4; i++) r[i] = (parseInt(String(hex).slice(i * 8, i * 8 + 8), 16) ^ Math.imul(i + 11, 0x9e3779b1)) >>> 0;
  if (!(r[0] | r[1] | r[2] | r[3])) r[0] = 0x517cc1b7;
  for (let i = 0; i < 8; i++) next(r);
  return r;
}

/**
 * Erzeugt die deterministische Challenge aus dem Server-Seed.
 * diff: 0 (leicht) .. 2 (schwer, z. B. gegen starke Defense).
 */
export function genChallenge(seedHex, diff = 1) {
  const r = seedState(seedHex), n = CYMGC.grid, total = n * n;
  const need = Math.min(CYMGC.targetMax, Math.max(CYMGC.targetMin, 4 + (diff >= 1 ? 1 : 0) + (diff >= 2 ? 1 : 0)));
  const traceCount = Math.min(9, 4 + Math.max(0, diff) * 2);
  const used = new Set(), targets = [], traces = [], codes = [];
  const hexDig = '0123456789ABCDEF';
  while (targets.length < need) {
    const idx = next(r) % total;
    if (used.has(idx)) continue;
    used.add(idx);
    targets.push(idx);
  }
  while (traces.length < traceCount) {
    const idx = next(r) % total;
    if (used.has(idx)) continue;
    used.add(idx);
    traces.push(idx);
  }
  for (let i = 0; i < total; i++) {
    codes.push(hexDig[next(r) & 15] + hexDig[(next(r) >>> 4) & 15]);
  }
  const timeSec = Math.max(18, CYMGC.maxSec - diff * 3);
  return { n, need, targets, traces, codes, timeSec, diff };
}

/**
 * Bewertet eine Sequenz aus Knoten-Klicks [[tMs, idx], ...] deterministisch.
 * Liefert { score (0..1), bonus (0..maxBonus), hits, misses, traceHits, durSec }.
 */
export function evalChallenge(ch, moves) {
  if (!ch || !Array.isArray(moves)) return { ok: false, err: 'Ungültige Zugliste.' };
  const total = ch.n * ch.n, maxMs = (ch.timeSec + 2) * 1000;
  let step = 0, hits = 0, misses = 0, traceHits = 0, lastT = -1;
  const traceSet = new Set(ch.traces);
  for (const mv of moves.slice(0, 32)) {
    if (!Array.isArray(mv) || mv.length < 2) return { ok: false, err: 'Ungültiger Zug.' };
    const tMs = Math.round(Number(mv[0])), idx = Number(mv[1]);
    if (!Number.isFinite(tMs) || tMs < 0 || tMs > maxMs || tMs < lastT) return { ok: false, err: 'Ungültige Zeitstempel.' };
    if (!Number.isInteger(idx) || idx < 0 || idx >= total) return { ok: false, err: 'Ungültiger Knoten.' };
    lastT = tMs;
    if (step >= ch.targets.length) break;
    if (traceSet.has(idx)) { traceHits++; continue; }
    if (idx === ch.targets[step]) { hits++; step++; }
    else misses++;
  }
  const done = step >= ch.targets.length;
  const base = hits / Math.max(1, ch.targets.length);
  const speedF = done ? Math.max(0, Math.min(1, (ch.timeSec * 1000 - Math.max(0, lastT)) / (ch.timeSec * 1000))) : 0;
  const raw = Math.max(0, Math.min(1, base * 0.78 + speedF * 0.22 - misses * CYMGC.penaltyMiss - traceHits * CYMGC.penaltyTrace));
  const bonus = Math.round(raw * CYMGC.maxBonus * 1000) / 1000;
  return { ok: true, done, hits, misses, traceHits, durSec: Math.max(0, lastT) / 1000, score: Math.round(raw * 1000) / 1000, bonus };
}
