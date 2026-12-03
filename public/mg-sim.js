// Deep Work „Lastspitze“: gemeinsamer Simulationskern für das Spiel im Browser und das Nachspielen auf dem Server.
// Deterministisch: fester 60-Hz-Schritt, nur + − × ÷, sqrt, min/max/abs/floor und 32-Bit-Ganzzahlen – kein sin/exp,
// damit jeder Browser und der Worker bit-genau dasselbe rechnen. Zufall kommt aus dem Server-Seed; die Zeitpunkte der
// Störungen hängen zusätzlich von einer laufenden Prüfsumme der Eingaben ab (ein vorab berechneter Lauf passt nicht mehr).
export const MGC = {
  hz: 60, W: 1000, H: 600, maxT: 75, countdown: 3,
  hitX: 900, scrubX: 870, relX: 170, relHold: 30, minX: 40, maxX: 860,
  incMax: 3, crashKeep: 0.25, down: 180, cool: 0.22, heatPk: 0.040, heatRed: 0.30,
  tiers: [[0, 1], [20, 1.3], [35, 1.6], [50, 2]]
};
// Geschäftsmodell → Engpass-Variante: Bezeichnungen und leicht andere Physik
export const MG_MODELS = {
  digital: { name: 'Serverlast', rack: 'Server', pk: 'Anfragen', red: 'DDoS', scrub: 'Scrubber', k: 70, vx: 650, ddos: 1, maint: 1 },
  fintech: { name: 'Transaktions-Last', rack: 'Cluster', pk: 'Transaktionen', red: 'Betrug', scrub: 'Betrugsprüfung', k: 80, vx: 690, ddos: 0.8, maint: 1 },
  deeptech: { name: 'Lieferkette', rack: 'Werk', pk: 'Bauteile', red: 'Fehlteile', scrub: 'Qualitätskontrolle', k: 48, vx: 600, ddos: 1, maint: 0.9 },
  cleantech: { name: 'Netzlast', rack: 'Netzknoten', pk: 'Strom', red: 'Spannungsspitze', scrub: 'Netzpuffer', k: 52, vx: 620, ddos: 1, maint: 1 },
  biotech: { name: 'Studienzentren', rack: 'Zentrum', pk: 'Patienten', red: 'Abbrecher', scrub: 'Screening', k: 62, vx: 540, ddos: 1.1, maint: 0.8 }
};
export const mgModelOf = model => model === 'deeptech' || model === 'cleantech' || model === 'biotech' || model === 'fintech' ? model : 'digital';

/* ---------- Zufall: xoshiro128** (32-Bit, deterministisch) ---------- */
const rotl = (x, k) => (x << k) | (x >>> (32 - k));
function next(r) {
  const res = Math.imul(rotl(Math.imul(r[1], 5), 7), 9) >>> 0, t = r[1] << 9;
  r[2] ^= r[0]; r[3] ^= r[1]; r[1] ^= r[2]; r[0] ^= r[3]; r[2] ^= t; r[3] = rotl(r[3], 11);
  return res;
}
const u01 = r => next(r) / 4294967296;
const range = (r, a, b) => a + (b - a) * u01(r);
function seedState(hex, salt) {
  const r = [0, 0, 0, 0]; for (let i = 0; i < 4; i++) r[i] = (parseInt(String(hex).slice(i * 8, i * 8 + 8), 16) ^ Math.imul(salt + i + 1, 0x9e3779b1)) >>> 0;
  if (!(r[0] | r[1] | r[2] | r[3])) r[0] = 1; for (let i = 0; i < 8; i++) next(r); return r;
}

/* ---------- Start ---------- */
export function init(seedHex, model) {
  const M = MG_MODELS[mgModelOf(model)], r = seedState(seedHex, 0), er = seedState(seedHex, 7);
  const sp = range(r, 0.88, 1.12), n = 5, gap = 8, hs = []; let tot = 0;
  for (let i = 0; i < n; i++) { const h = range(r, 0.92, 1.08); hs.push(h); tot += h; }
  const racks = []; let y = 0; const avail = MGC.H - gap * (n - 1);
  for (let i = 0; i < n; i++) { const h = avail * hs[i] / tot; racks.push({ y0: y, y1: y + h, cap: range(r, 0.92, 1.08), heat: 0, down: 0, warn: 0, mt: 0 }); y += h + gap; }
  const wind = []; for (let i = 0; i < 40; i++) wind.push(range(r, -1, 1));
  return {
    v: 1, model: mgModelOf(model), M, r, er, ih: 0x811c9dc5, step: 0, sp,
    head: { x: 260, y: MGC.H / 2, vx: 0, vy: 0 }, tgt: { x: 260, y: MGC.H / 2 },
    racks, pk: [], obs: [], acc: 0, wind,
    score: 0, streak: 0, inc: 0, deliv: 0, lost: 0, scrubbed: 0, rel: 0,
    ddos: { warn: 0, until: 0, y0: 0, y1: 0 }, burst: 0,
    nx: { ddos: 8 * MGC.hz, maint: 10 * MGC.hz, burst: 18 * MGC.hz, obs: 12 * MGC.hz },
    evs: [], end: 0, reason: ''
  };
}
// Zeitpunkt der nächsten Störung: Ereignis-Zufall wird mit der Eingabe-Prüfsumme gemischt
function sched(s, a, b) { s.er[0] = (s.er[0] ^ s.ih) >>> 0; return s.step + Math.floor(range(s.er, a, b) * MGC.hz); }
export const tsec = s => s.step / MGC.hz;
export const multOf = s => { const st = s.streak / MGC.hz; let m = 1; for (const [t, k] of MGC.tiers) if (st >= t) m = k; return m; };
export const nextTier = s => { const st = s.streak / MGC.hz; for (const [t] of MGC.tiers) if (st < t) return t - st; return 0; };
function windAt(s) { const t = s.step / (2 * MGC.hz), i = Math.floor(t), f = t - i, a = s.wind[i % 40], b = s.wind[(i + 1) % 40]; return (a + (b - a) * f) * (60 + 3.2 * tsec(s)); }
const rackAt = (s, y) => { for (const k of s.racks) if (y >= k.y0 && y <= k.y1) return k; return null; };
const clampN = (v, a, b) => v < a ? a : v > b ? b : v;

/* ---------- Ein Schritt (1/60 s); inp = { x, y } in Spielfeld-Einheiten (ganzzahlig) ---------- */
export function step(s, inp) {
  if (s.end) return s;
  const H = MGC.hz, dt = 1 / H, t = tsec(s), M = s.M;
  // Eingabe-Prüfsumme (FNV-1a über die quantisierte Zielposition)
  s.tgt.x = clampN(inp.x | 0, 0, MGC.W); s.tgt.y = clampN(inp.y | 0, 0, MGC.H);
  s.ih = Math.imul((s.ih ^ (s.tgt.x | (s.tgt.y << 11))) >>> 0, 0x01000193) >>> 0;
  // Router-Kopf: Feder-Dämpfer zur Zielposition (unterkritisch gedämpft → Nachschwingen)
  const h = s.head, k = M.k, c = Math.sqrt(k);
  h.vx += (k * (s.tgt.x - h.x) - c * h.vx) * dt; h.vy += (k * (s.tgt.y - h.y) - c * h.vy) * dt;
  h.x += h.vx * dt; h.y += h.vy * dt;
  if (h.x < MGC.minX) { h.x = MGC.minX; h.vx = 0; } if (h.x > MGC.maxX) { h.x = MGC.maxX; h.vx = 0; }
  if (h.y < 10) { h.y = 10; h.vy = 0; } if (h.y > MGC.H - 10) { h.y = MGC.H - 10; h.vy = 0; }
  // Störungen planen und auslösen
  if (s.step >= s.nx.ddos && !s.ddos.warn && !s.ddos.until) {
    const hh = 70 * range(s.r, 0.92, 1.08), cy = range(s.r, 50, MGC.H - 50);
    s.ddos = { warn: s.step + Math.floor(range(s.r, 0.5, 0.8) * H), until: 0, y0: cy - hh / 2, y1: cy + hh / 2 };
    s.evs.push({ k: 'ddos', s: s.step, y: cy });
  }
  if (s.ddos.warn && s.step >= s.ddos.warn) { s.ddos.until = s.step + Math.floor(range(s.r, 1.2, 2.0) * H); s.ddos.warn = 0; }
  if (s.ddos.until && s.step >= s.ddos.until) { s.ddos.until = 0; s.nx.ddos = sched(s, 5.5 * M.ddos, 9 * M.ddos); }
  if (s.step >= s.nx.maint) {
    const free = s.racks.filter(q => !q.down && !q.warn && !q.mt); if (free.length > 2) { const q = free[Math.floor(u01(s.r) * free.length)]; q.warn = s.step + Math.floor(range(s.r, 0.6, 1.2) * H); q.mtD = Math.floor(range(s.r, 2, 3.5) * H); s.evs.push({ k: 'maint', s: s.step, i: s.racks.indexOf(q) }); }
    s.nx.maint = sched(s, 6 / M.maint, 10 / M.maint);
  }
  if (s.step >= s.nx.burst) { s.burst = s.step + 2 * H; s.nx.burst = sched(s, 8, 12); s.evs.push({ k: 'burst', s: s.step }); }
  if (s.step >= s.nx.obs) {
    if (s.obs.length < 3) { const oh = range(s.r, 70, 130); s.obs.push({ x: range(s.r, 430, 800), y: range(s.r, 0, MGC.H - oh), w: 36, h: oh, vy: (u01(s.r) < 0.5 ? -1 : 1) * range(s.r, 60, 130), until: s.step + Math.floor(range(s.r, 12, 18) * H) }); }
    s.nx.obs = sched(s, 7, 11);
  }
  for (const q of s.racks) {
    if (q.warn && s.step >= q.warn) { q.warn = 0; q.mt = s.step + q.mtD; }
    if (q.mt && s.step >= q.mt) q.mt = 0;
    if (q.down && s.step >= q.down) q.down = 0;
    q.heat = Math.max(0, q.heat - MGC.cool * q.cap * dt);
  }
  for (let i = s.obs.length - 1; i >= 0; i--) { const o = s.obs[i]; o.y += o.vy * dt; if (o.y < 0) { o.y = 0; o.vy = -o.vy; } if (o.y + o.h > MGC.H) { o.y = MGC.H - o.h; o.vy = -o.vy; } if (s.step >= o.until) s.obs.splice(i, 1); }
  // Pakete ausstoßen: Rate steigt mit der Zeit, Lastspitzen ×1,8
  const lam = (5 + 0.14 * t) * s.sp * (s.step < s.burst ? 1.8 : 1);
  s.acc += lam * dt;
  while (s.acc >= 1) { s.acc -= 1; s.pk.push({ x: h.x + 12, y: h.y, vy: h.vy * 0.15, red: s.ddos.until ? 1 : 0 }); }
  // Pakete bewegen und treffen lassen
  const wa = windAt(s), vx = M.vx * s.sp, m = multOf(s);
  for (let i = s.pk.length - 1; i >= 0; i--) {
    const p = s.pk[i], px0 = p.x; p.vy += wa * dt; p.x += vx * dt; p.y += p.vy * dt;
    let gone = false;
    if (p.y < 0 || p.y > MGC.H) { s.lost++; gone = true; }
    if (!gone) for (const o of s.obs) if (p.x >= o.x && px0 <= o.x + o.w && p.y >= o.y && p.y <= o.y + o.h) { s.lost++; gone = true; break; }
    if (!gone && s.ddos.until && px0 < MGC.scrubX && p.x >= MGC.scrubX && p.y >= s.ddos.y0 && p.y <= s.ddos.y1) { if (p.red) { s.score += 3 * m; s.scrubbed++; } else s.lost++; gone = true; }
    if (!gone && p.x >= MGC.hitX) {
      gone = true; const q = rackAt(s, p.y);
      if (!q || q.down || q.mt) { if (!p.red) s.lost++; }
      else if (p.red) q.heat += MGC.heatRed / q.cap;
      else { q.heat += MGC.heatPk / q.cap; s.score += m; s.deliv++; }
      if (q && !q.down && !q.mt && q.heat >= 1) { q.down = s.step + MGC.down; q.heat = 0.5; s.inc++; s.streak = 0; s.evs.push({ k: 'inc', s: s.step }); }
    }
    if (gone) s.pk.splice(i, 1);
  }
  s.streak++;
  // Ende: drei Ausfälle (Crash), Release-Zone gehalten (Auszahlen) oder Schichtende
  s.rel = h.x < MGC.relX && t >= 3 ? s.rel + 1 : 0;
  s.step++;
  if (s.inc >= MGC.incMax) { s.end = 1; s.reason = 'crash'; }
  else if (s.rel >= MGC.relHold) { s.end = 1; s.reason = 'cash'; }
  else if (s.step >= MGC.maxT * H) { s.end = 1; s.reason = 'time'; }
  return s;
}
export const finalScore = s => Math.floor(s.reason === 'crash' ? s.score * MGC.crashKeep : s.score);

/* ---------- Eingabe-Log: je Schritt dx, dy (Zickzack-Varint) und Bit „Finger aufgesetzt“ → Base64 ---------- */
export function encodeLog(steps) { // steps: [[x, y, down], ...]
  const b = []; let px = 0, py = 0;
  const put = v => { let z = v >= 0 ? v * 2 : -v * 2 - 1; while (z >= 128) { b.push((z & 127) | 128); z = Math.floor(z / 128); } b.push(z); };
  for (const [x, y, d] of steps) { put((x - px) * 2 + (d ? 1 : 0)); put(y - py); px = x; py = y; }
  let s = ''; for (let i = 0; i < b.length; i += 4096) s += String.fromCharCode.apply(null, b.slice(i, i + 4096));
  return btoa(s);
}
export function decodeLog(str, max) {
  let raw; try { raw = atob(String(str)); } catch { return null; }
  const out = []; let i = 0, px = 0, py = 0;
  const get = () => { let z = 0, m = 1, c; do { if (i >= raw.length) return null; c = raw.charCodeAt(i++); z += (c & 127) * m; m *= 128; } while (c & 128 && m < 2 ** 35); return z & 1 ? -(z + 1) / 2 : z / 2; };
  while (i < raw.length) {
    const a = get(), dy = get(); if (a === null || dy === null) return null;
    const d = ((a % 2) + 2) % 2, dx = (a - d) / 2; px += dx; py += dy; out.push([px, py, d]);
    if (out.length > max) return null;
  }
  return out;
}
