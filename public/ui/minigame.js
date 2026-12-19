// Deep Work „Lastspitze“: aktives Minigame im Canvas-Overlay. Verteile die Last auf die Server, weiche Störungen aus und
// zahle rechtzeitig aus. Der Browser zeichnet nur und zeichnet die Eingaben auf; Score und Fokus berechnet der Server neu.
// Lebenszyklus: requestAnimationFrame läuft nur bei offenem Overlay; Schließen räumt Schleife, Listener und Canvas komplett ab.
import { S, E, esc, post, toast, refresh, actions } from './store.js';
import * as G from '../mg-sim.js';
const { MGC } = G, STEP = 1 / MGC.hz;
const RM = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
let R = null; // aktive Sitzung im Browser

const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const rgb = c => { const m = /^#([0-9a-f]{6})$/i.exec(c) || /^#([0-9a-f]{3})$/i.exec(c); if (!m) return [128, 128, 128]; let h = m[1]; if (h.length === 3) h = [...h].map(x => x + x).join(''); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)); };
const mix = (a, b, t) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(',')})`;
const fmt1 = v => E.fmt(v, v % 1 ? 1 : 0);

export function open() {
  const v = S.A && S.A.venture; if (!v || R) return;
  const scrim = document.createElement('div'); scrim.className = 'mg-scrim';
  scrim.innerHTML = `<div class="mg" role="dialog" aria-modal="true" aria-labelledby="mg-t">
    <div class="mg-hd"><div><b id="mg-t">Deep Work · Lastspitze</b><small id="mg-sub"></small></div><button class="x" data-mg="close" aria-label="Schließen">×</button></div>
    <div class="mg-stage"><canvas class="mg-cv" aria-label="Spielfeld: Router-Kopf mit Maus oder Finger steuern"></canvas><div class="mg-panel" id="mg-panel"></div></div>
  </div>`;
  document.body.appendChild(scrim); document.body.style.overflow = 'hidden';
  const cv = scrim.querySelector('canvas');
  R = { scrim, cv, g: cv.getContext('2d'), phase: 'intro', raf: 0, s: null, log: [], ev: [], lastEv: 0, ptr: { x: 260, y: 300, down: 0 }, acc: 0, last: 0, lag: 0, t0: 0, sid: '', next: 0, lf: { reduce: !!(RM && RM.matches) } };
  R.col = { bg: css('--bg'), bg2: css('--bg2'), fg: css('--fg'), fg2: css('--fg2'), mute: css('--mute'), line: css('--line'), up: css('--up'), dn: css('--dn'), warn: css('--warn'), acc: css('--sys-ven') || css('--fg'), fn: css('--fn') || 'monospace' };
  R.c3 = { up: rgb(R.col.up), warn: rgb(R.col.warn), dn: rgb(R.col.dn) };
  R.on = [
    [cv, 'pointermove', onMove], [cv, 'pointerdown', onDown], [window, 'resize', resized],
    [document, 'visibilitychange', () => { if (document.hidden && (R.phase === 'run' || R.phase === 'count')) abort('Tab verlassen – diese Schicht zählt nicht.'); }],
    [document, 'keydown', e => { if (e.key === 'Escape') { e.preventDefault(); close(); } }],
    [scrim, 'click', e => { const b = e.target.closest('[data-mg]'); if (!b) return; const k = b.dataset.mg; if (k === 'close') close(); else if (k === 'start') start(); }]
  ];
  for (const [t, ev, fn] of R.on) t.addEventListener(ev, fn);
  // Die Bühne kann sich auch ohne Fenster-Resize ändern (Kopfzeile bricht um, Handy dreht, Adressleiste) – dann neu vermessen
  if (typeof ResizeObserver === 'function') { R.ro = new ResizeObserver(resized); R.ro.observe(cv.parentElement); }
  S.mgOpen = true; intro(); size(); drawIdle();
}
export function close() {
  if (!R) return; const r = R; R = null;
  cancelAnimationFrame(r.raf); if (r.ro) r.ro.disconnect(); for (const [t, ev, fn] of r.on) t.removeEventListener(ev, fn);
  r.scrim.remove(); document.body.style.overflow = ''; S.mgOpen = false;
  refresh(); // Ansicht nach der Pause einmal aktualisieren
}
actions.mgopen = () => open();

/* ---------- Eingabe: nur echte (vertrauenswürdige) Zeiger-Ereignisse steuern ---------- */
function toField(e) {
  const r = R.cv.getBoundingClientRect(), px = e.clientX - r.left - R.ox, py = e.clientY - r.top - R.oy;
  return R.rot ? { x: py / R.sc, y: px / R.sc } : { x: px / R.sc, y: py / R.sc };
}
function onMove(e) {
  if (!R || !e.isTrusted) return; const p = toField(e); R.ptr.x = p.x; R.ptr.y = p.y;
  if (R.phase === 'run' && R.ev.length < 300) { if (R.lastEv) R.ev.push(Math.round((e.timeStamp - R.lastEv) * 10)); R.lastEv = e.timeStamp; }
}
function onDown(e) { if (!R || !e.isTrusted) return; const p = toField(e); R.ptr.x = p.x; R.ptr.y = p.y; R.ptr.down = 1; try { R.cv.setPointerCapture(e.pointerId); } catch { } }

/* ---------- Größe: Querformat 1000 × 600, am Handy hochkant gedreht (Server rechts → unten) ---------- */
function resized() { if (!R) return; size(); if (!R.raf) { if (R.s) draw(); else drawIdle(); } }
function size() {
  if (!R) return; const box = R.cv.parentElement, w = Math.max(1, box.clientWidth), h = Math.max(1, box.clientHeight), d = Math.min(2, devicePixelRatio || 1);
  if (w === R.w && h === R.h && d === R.d) return; R.d = d;
  R.cv.width = Math.round(w * d); R.cv.height = Math.round(h * d); R.g.setTransform(d, 0, 0, d, 0, 0);
  R.rot = h > w * 1.15; const fw = R.rot ? MGC.H : MGC.W, fh = R.rot ? MGC.W : MGC.H;
  R.sc = Math.min(w / fw, h / fh); R.ox = (w - fw * R.sc) / 2; R.oy = (h - fh * R.sc) / 2; R.w = w; R.h = h;
}
// Rechteck in Spielfeld-Koordinaten zeichnen (dreht im Hochformat)
function rect(x, y, w, h) { const g = R.g, s = R.sc; if (R.rot) g.rect(R.ox + y * s, R.oy + x * s, h * s, w * s); else g.rect(R.ox + x * s, R.oy + y * s, w * s, h * s); }
const P = (x, y) => R.rot ? [R.ox + y * R.sc, R.oy + x * R.sc] : [R.ox + x * R.sc, R.oy + y * R.sc];

/* ---------- Ablauf ---------- */
function panel(html) { const p = R.scrim.querySelector('#mg-panel'); p.innerHTML = html; p.hidden = !html; p.scrollTop = 0; const b = p.querySelector('button.btn'); if (b) b.focus({ preventScroll: true }); }
function todayHTML(t) {
  const e = t.e / 10, we = t.we / 10;
  return `<div class="mg-stats"><div><span>Heute erspielt</span><b>${fmt1(Math.round(e * 10) / 10)} / 5 Fokus</b><i class="meter"><i style="width:${Math.min(100, t.e / 50 * 100).toFixed(0)}%"></i></i></div>
    <div><span>Diese Woche</span><b>${fmt1(Math.round(we * 10) / 10)} / 25 Fokus</b></div><div><span>Splitter bis zum nächsten Fokus</span><b>${fmt1(Math.round(t.b * 10) / 10)} / 10</b></div>${t.best ? `<div><span>Bester Score</span><b>${E.fmt(t.best, 0)}</b></div>` : ''}</div>`;
}
function intro(msg) {
  const v = S.A.venture, M = G.MG_MODELS[E.mgModel(v)], t = E.mgToday(v);
  R.scrim.querySelector('#mg-sub').textContent = `${M.name} · ${esc(v.name)}`;
  R.phase = 'intro';
  panel(`<h3>Halte die ${esc(M.name)} im Griff</h3>
    <ul class="mg-how"><li><b>Steuern:</b> Maus oder Finger zieht den Router-Kopf – mit Schwung, er schwingt nach.</li>
    <li><b>Verteilen:</b> Jeder Strahl heizt den getroffenen ${esc(M.rack)} auf. Wechsle, bevor er glüht – drei Ausfälle sind ein Crash.</li>
    <li><b>Störungen:</b> Leuchtet der ${esc(M.scrub)} auf, gehören die roten ${esc(M.red)}-Pakete dort hinein. Wartungen und Firewalls kommen dazwischen.</li>
    <li><b>Auszahlen:</b> Fahre in die Release-Zone links und halte kurz. Je länger ohne Ausfall, desto höher der Multiplikator – ein Crash behält nur 25 %.</li></ul>
    ${todayHTML(t)}${msg ? `<p class="mg-msg">${msg}</p>` : ''}
    <div class="mg-btns"><button class="btn" data-mg="start">Schicht starten</button><button class="btn ghost" data-mg="close">Schließen</button></div>
    <p class="note">Gutschrift nur nach Prüfung auf dem Server. Je mehr du heute schon erspielt hast, desto weniger bringt die nächste Runde.</p>`);
}
async function start() {
  if (!R || R.phase === 'wait' || R.phase === 'count' || R.phase === 'run') return;
  R.phase = 'wait'; panel('<p class="mg-msg">Schicht wird vorbereitet …</p>');
  const r = await post('/api/mg', { op: 'start' }); if (!R) return;
  if (r.status === 401) { location.reload(); return; }
  if (!r.data || !r.data.ok) { intro(esc((r.data && r.data.error) || 'Das hat nicht geklappt.')); if (r.data && r.data.wait) cooldown(r.data.wait); return; }
  const d = r.data; R.sid = d.sid; R.s = G.init(d.seed, d.model); R.log = []; R.ev = []; R.lastEv = 0; R.ptr.down = 0; R.lag = 0;
  R.phase = 'count'; R.t0 = performance.now(); panel(''); cancelAnimationFrame(R.raf); R.raf = requestAnimationFrame(frame);
}
function cooldown(ms) { const b = R && R.scrim.querySelector('[data-mg="start"]'); if (!b) return; const end = Date.now() + ms; b.disabled = true; const tick = () => { if (!R || !b.isConnected) return; const left = Math.ceil((end - Date.now()) / 1000); if (left <= 0) { b.disabled = false; b.textContent = 'Neue Schicht'; return; } b.textContent = `Neue Schicht in ${left} s`; setTimeout(tick, 250); }; tick(); }
function abort(msg) { if (!R) return; cancelAnimationFrame(R.raf); R.raf = 0; R.s = null; drawIdle(); intro(esc(msg)); }

function frame(now) {
  if (!R) return; R.raf = requestAnimationFrame(frame);
  if (R.phase === 'count' && now - R.t0 >= MGC.countdown * 1000) { R.phase = 'run'; R.last = now; R.acc = 0; }
  if (R.phase === 'run') {
    let dt = (now - R.last) / 1000; R.last = now;
    if (dt > 0.25) { R.lag += dt - 0.25; dt = 0.25; if (R.lag > 1) { abort('Die Schicht ist ins Stocken geraten (Gerät ausgelastet) – sie zählt nicht.'); return; } }
    R.acc += dt; const s = R.s;
    while (R.acc >= STEP && !s.end) {
      R.acc -= STEP;
      const x = Math.round(Math.max(0, Math.min(MGC.W, R.ptr.x))), y = Math.round(Math.max(0, Math.min(MGC.H, R.ptr.y)));
      R.log.push([x, y, R.ptr.down]); R.ptr.down = 0; G.step(s, { x, y });
    }
    if (s.end) { draw(); finish(); return; }
  }
  if (R.s) draw();
}
async function finish() {
  const s = R.s, sc = G.finalScore(s); R.phase = 'check'; cancelAnimationFrame(R.raf); R.raf = 0;
  panel(`<p class="mg-msg">${s.reason === 'crash' ? 'Crash!' : 'Ausgezahlt.'} Ergebnis wird auf dem Server geprüft …</p>`);
  const r = await post('/api/mg', { op: 'end', sid: R.sid, log: G.encodeLog(R.log), ev: R.ev, sc }); if (!R) return;
  const d = r.data || {};
  if (d.acct) S.A = E.normalizeAccount(d.acct); if (d.ins) S.ins = d.ins; if (d.bank) S.BANK = d.bank;
  for (const n of d.notes || []) toast(n.msg, n.tone);
  R.s = null;
  if (!d.ok) { intro(esc(d.error || 'Die Schicht konnte nicht gewertet werden.')); cooldown(20000 - (performance.now() - R.t0)); return; }
  result(d.res, d.rt);
}
function result(x, rt) {
  const t = E.mgToday(S.A.venture), why = x.reason === 'crash' ? `Crash nach drei Ausfällen in ${x.sec} s – 25 % behalten` : x.reason === 'time' ? 'Schichtende nach 75 s' : `Ausgezahlt nach ${x.sec} s`;
  panel(`<div class="mg-res"><span class="label">${esc(why)}</span><b class="mg-score num">${E.fmt(x.score, 0)}</b>
    <p>${x.cr > 0 ? `<b class="up">+${fmt1(x.cr)} Splitter</b>${x.add ? ` → <b class="up">+${x.add} Fokus</b>` : ''}` : '<b>Keine Splitter</b>'}${x.raw > x.cr && x.tf === 1 ? ` <span class="fg2">(Rohwert ${fmt1(x.raw)}, abnehmend über den Tag)</span>` : ''}</p>
    ${x.lost ? `<p class="mg-msg">Fokus ist voll (${fmt1(x.focus)} / ${x.cap}) – ${x.lost} Fokus verfallen. Setze erst Fokus ein.</p>` : ''}
    ${x.tf < 1 ? `<p class="mg-msg">${x.tf ? 'Nur halbe Gutschrift' : 'Keine Gutschrift'}: ${esc(x.why.join(' · ') || 'Auffälligkeiten in der Prüfung')}.${x.strict ? ' Wer heute schon viel gespielt hat, wird strenger geprüft.' : ''}</p>` : ''}
    ${rt ? `<p class="small fg2">Deine Reaktion auf Überlast: Ø ${rt} ms</p>` : ''}</div>
    ${todayHTML(t)}
    <div class="mg-btns"><button class="btn" data-mg="start">Neue Schicht</button><button class="btn ghost" data-mg="close">Schließen</button></div>`);
  cooldown(Math.max(0, 20000 - (performance.now() - R.t0)));
}

/* ---------- Zeichnen ---------- */
function drawIdle() { const g = R.g; g.fillStyle = R.col.bg2; g.fillRect(0, 0, R.w, R.h); }
function draw() {
  const g = R.g, s = R.s, C = R.col, now = performance.now(), blink = R.lf.reduce ? 1 : (Math.floor(now / 160) % 2 ? 1 : 0.45);
  g.fillStyle = C.bg2; g.fillRect(0, 0, R.w, R.h);
  g.fillStyle = C.bg; g.beginPath(); rect(0, 0, MGC.W, MGC.H); g.fill();
  g.strokeStyle = C.line; g.lineWidth = 1; g.beginPath(); for (let x = 100; x < MGC.W; x += 100) { const [a, b] = P(x, 0), [c, d] = P(x, MGC.H); g.moveTo(a, b); g.lineTo(c, d); } for (let y = 100; y < MGC.H; y += 100) { const [a, b] = P(0, y), [c, d] = P(MGC.W, y); g.moveTo(a, b); g.lineTo(c, d); } g.stroke();
  // Release-Zone
  g.globalAlpha = 0.1 + 0.25 * (s.rel / MGC.relHold); g.fillStyle = C.up; g.beginPath(); rect(0, 0, MGC.relX, MGC.H); g.fill(); g.globalAlpha = 1;
  if (s.rel) { g.fillStyle = C.up; g.beginPath(); rect(0, MGC.H * (1 - s.rel / MGC.relHold), 8, MGC.H * s.rel / MGC.relHold); g.fill(); }
  label('RELEASE', MGC.relX / 2, MGC.H / 2, C.up, 13, true);
  // Server
  for (const q of s.racks) {
    const off = q.down || q.mt; g.fillStyle = C.bg2; g.beginPath(); rect(MGC.hitX, q.y0, 90, q.y1 - q.y0); g.fill();
    if (!off) { const h = Math.min(1, q.heat), c = h < 0.6 ? mix(R.c3.up, R.c3.warn, h / 0.6) : mix(R.c3.warn, R.c3.dn, (h - 0.6) / 0.4); g.fillStyle = c; g.beginPath(); rect(MGC.hitX, q.y0, 90 * Math.max(0.04, h), q.y1 - q.y0); g.fill(); }
    g.strokeStyle = q.warn ? C.warn : off ? C.mute : C.fg2; g.globalAlpha = q.warn ? blink : 1; g.lineWidth = q.warn ? 3 : 1.2; g.beginPath(); rect(MGC.hitX, q.y0, 90, q.y1 - q.y0); g.stroke(); g.globalAlpha = 1;
    if (off) label(q.down ? 'AUSFALL' : 'WARTUNG', MGC.hitX + 45, (q.y0 + q.y1) / 2, q.down ? C.dn : C.mute, 11, true);
  }
  // Scrubber
  if (s.ddos.warn || s.ddos.until) { g.fillStyle = C.dn; g.globalAlpha = s.ddos.until ? 0.85 : 0.3 * blink + 0.2; g.beginPath(); rect(MGC.scrubX - 14, s.ddos.y0, 22, s.ddos.y1 - s.ddos.y0); g.fill(); g.globalAlpha = 1; label(s.M.scrub.toUpperCase(), MGC.scrubX - 50, (s.ddos.y0 + s.ddos.y1) / 2, C.dn, 10, true); }
  // Firewalls
  g.fillStyle = C.fg2; g.globalAlpha = 0.28; g.beginPath(); for (const o of s.obs) rect(o.x, o.y, o.w, o.h); g.fill(); g.globalAlpha = 1;
  // Pakete (zwei Pfade: normal und rot)
  for (const red of [0, 1]) { g.fillStyle = red ? C.dn : C.fg; g.beginPath(); for (const p of s.pk) if (p.red === red) rect(p.x - 3, p.y - 3, 6, 6); g.fill(); }
  // Ziel und Router-Kopf
  const h = s.head, [hx, hy] = P(h.x, h.y), [tx, ty] = P(s.tgt.x, s.tgt.y), r = 14 * R.sc + 2;
  g.strokeStyle = C.mute; g.lineWidth = 1; g.beginPath(); g.moveTo(tx - 6, ty); g.lineTo(tx + 6, ty); g.moveTo(tx, ty - 6); g.lineTo(tx, ty + 6); g.stroke();
  g.setLineDash([4, 6]); g.strokeStyle = C.line; g.beginPath(); const [ax, ay] = P(MGC.hitX, h.y); g.moveTo(hx, hy); g.lineTo(ax, ay); g.stroke(); g.setLineDash([]);
  g.fillStyle = C.acc; g.beginPath(); g.arc(hx, hy, r, 0, 6.2832); g.fill();
  if (s.ddos.warn || s.ddos.until) { g.strokeStyle = C.dn; g.lineWidth = 3; g.globalAlpha = blink; g.beginPath(); g.arc(hx, hy, r + 5, 0, 6.2832); g.stroke(); g.globalAlpha = 1; }
  // Anzeige
  const m = G.multOf(s), nt = G.nextTier(s), sec = G.tsec(s);
  hud(`${E.fmt(Math.floor(s.score), 0)}`, `×${E.fmt(m, 1)}${nt ? ` · nächste Stufe in ${Math.ceil(nt)} s` : ''}`, `${'●'.repeat(s.inc)}${'○'.repeat(MGC.incMax - s.inc)} · ${Math.floor(sec)} s`);
  if (R.phase === 'count') { const n = Math.ceil(MGC.countdown - (now - R.t0) / 1000); g.fillStyle = C.fg; g.font = `600 ${Math.round(64 * Math.max(0.6, R.sc))}px ${R.col.fn}`; g.textAlign = 'center'; g.textBaseline = 'middle'; const [cx, cy] = P(MGC.W / 2, MGC.H / 2); g.fillText(String(Math.max(1, n)), cx, cy); }
}
function label(t, x, y, c, px, center) { const g = R.g, [a, b] = P(x, y); g.fillStyle = c; g.font = `600 ${px}px ${R.col.fn}`; g.textAlign = center ? 'center' : 'left'; g.textBaseline = 'middle'; g.fillText(t, a, b); }
function hud(score, mult, inc) {
  const g = R.g, C = R.col, x = R.ox + 10 + (R.rot ? 0 : MGC.relX * R.sc), y = R.oy + 10 + (R.rot ? MGC.relX * R.sc : 0); g.textAlign = 'left'; g.textBaseline = 'top';
  g.fillStyle = C.fg; g.font = `600 20px ${R.col.fn}`; g.fillText(score, x, y);
  g.fillStyle = C.fg2; g.font = `500 12px ${R.col.fn}`; g.fillText(mult, x, y + 26); g.fillStyle = C.dn; g.fillText(inc, x, y + 44);
}
