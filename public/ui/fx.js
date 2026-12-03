// Interaktive Effekte, rein im Browser: Konfetti (einmalig), Wischen zum Bestätigen, Treemap-Layout.
// Keine Timer im Dauerbetrieb, nur transform/opacity bzw. ein kurzer Canvas-Lauf; reduzierte Bewegung wird respektiert.
const RM = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
export const calm = () => (RM && RM.matches) || document.hidden;
const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();

/* ---------- Konfetti: 1,6 s, danach ist der Canvas weg ---------- */
let burstRaf = 0;
export function burst(cx, cy) {
  if (calm()) return;
  cancelAnimationFrame(burstRaf); document.querySelectorAll('canvas.confetti').forEach(c => c.remove());
  const W = innerWidth, H = innerHeight, d = Math.min(2, devicePixelRatio || 1), cv = document.createElement('canvas');
  cv.className = 'confetti'; cv.width = W * d; cv.height = H * d; cv.setAttribute('aria-hidden', 'true'); document.body.appendChild(cv);
  const g = cv.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0);
  const x0 = cx ?? W / 2, y0 = cy ?? H * 0.3, cols = [css('--up'), css('--sys-ven'), css('--sys-mac'), css('--sys-mkt'), css('--fg')];
  const P = Array.from({ length: 110 }, () => ({ x: x0, y: y0, vx: (Math.random() - 0.5) * 11, vy: -Math.random() * 10 - 2, s: 5 + Math.random() * 4, a: Math.random() * 6, va: (Math.random() - 0.5) * 0.4, c: cols[Math.floor(Math.random() * cols.length)] }));
  const t0 = performance.now();
  const step = t => {
    const k = (t - t0) / 1600; g.clearRect(0, 0, W, H);
    if (k >= 1 || document.hidden) { cv.remove(); burstRaf = 0; return; }
    g.globalAlpha = 1 - k * k;
    for (const p of P) { p.vy += 0.3; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.a += p.va; g.save(); g.translate(p.x, p.y); g.rotate(p.a); g.fillStyle = p.c; g.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); g.restore(); }
    burstRaf = requestAnimationFrame(step);
  };
  burstRaf = requestAnimationFrame(step);
}

// Haptik: kurzes Vibrieren, wo der Browser es kann (Android); sonst nichts
export const buzz = p => { try { if (navigator.vibrate && !(RM && RM.matches)) navigator.vibrate(p); } catch { } };
/* ---------- Wischen zum Bestätigen ---------- */
const ARROW = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
export const swipeHTML = (label, action, tone = 'up') =>
  `<div class="swipe ${tone}" data-sw="${action}"><div class="sw-fill"></div><div class="sw-lab">${label}</div><button type="button" class="sw-th" role="slider" aria-label="${label}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" aria-describedby="sw-hint">${ARROW}</button></div><p class="note sw-hint" id="sw-hint">Nach rechts ziehen · Tastatur: Pfeil rechts oder Enter</p>`;
export function bindSwipe(sw, onDone) {
  const th = sw.querySelector('.sw-th'), fill = sw.querySelector('.sw-fill'); if (!th) return;
  let x = 0, sx = 0, drag = false, done = false;
  const max = () => Math.max(1, sw.clientWidth - th.offsetWidth - 8);
  const set = v => { x = Math.max(0, Math.min(max(), v)); th.style.transform = `translateX(${x}px)`; fill.style.transform = `scaleX(${(x + th.offsetWidth + 4) / sw.clientWidth})`; th.setAttribute('aria-valuenow', String(Math.round(x / max() * 100))); };
  const back = () => { sw.classList.add('back'); set(0); setTimeout(() => sw.classList.remove('back'), 380); };
  const fire = () => { if (done) return; done = true; set(max()); sw.classList.add('done'); th.disabled = true; buzz(12); onDone(); };
  const release = () => x >= max() * 0.9 ? fire() : back();
  th.addEventListener('pointerdown', e => { if (done) return; drag = true; sx = e.clientX - x; th.setPointerCapture(e.pointerId); sw.classList.remove('back'); });
  th.addEventListener('pointermove', e => { if (drag) set(e.clientX - sx); });
  th.addEventListener('pointerup', () => { if (!drag) return; drag = false; release(); });
  th.addEventListener('pointercancel', () => { if (!drag) return; drag = false; back(); });
  th.addEventListener('keydown', e => {
    if (done) return;
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fire(); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); set(x + max() / 5); if (x >= max() * 0.9) fire(); }
    else if (e.key === 'ArrowLeft' || e.key === 'Home') { e.preventDefault(); set(0); }
  });
  set(0);
}

/* ---------- Fallblatt-Zahl: nur geänderte Ziffern klappen um ---------- */
// Je Takt wird nur der Text geänderter Ziffern gesetzt; die Klappe ist eine einmalige transform-Animation (0,36 s).
// Zwei gleiche Keyframes (f1/f2) im Wechsel starten die Animation neu, ohne Reflow. Ändert sich die Länge, wird neu aufgebaut.
const tile = c => /\d/.test(c) ? `<i>${c}</i>` : `<i class="s">${c === ' ' || c === ' ' ? '&nbsp;' : c}</i>`;
export function flap(el, txt) {
  if (!el || el.dataset.t === txt) return; const old = el.dataset.t, run = old !== undefined && !calm() && !document.documentElement.classList.contains('save'); el.dataset.t = txt;
  if (!el.classList.contains('flap') || !old || old.length !== txt.length) { el.classList.add('flap'); el.innerHTML = `<span class="vh">${txt}</span><span class="fl" aria-hidden="true">${[...txt].map(tile).join('')}</span>`; return; }
  el.firstChild.textContent = txt; const t = el.lastChild.children;
  for (let i = 0; i < txt.length; i++) if (old[i] !== txt[i]) { const s = t[i]; if (!s) continue; s.textContent = txt[i]; if (run && !s.classList.contains('s')) s.className = s.className === 'f1' ? 'f2' : 'f1'; }
}

/* ---------- Squarified Treemap (Bruls et al.): Rechtecke für Gewichte ---------- */
export function squarify(items, x, y, w, h) {
  const out = [], tot = items.reduce((a, b) => a + b.w, 0); if (!tot || w <= 0 || h <= 0) return out;
  const sc = w * h / tot, rest = items.map(it => ({ it, a: it.w * sc })).sort((a, b) => b.a - a.a);
  let row = [], X = x, Y = y, W = w, H = h;
  const worst = (r, s) => { let sum = 0, mx = 0, mn = Infinity; for (const z of r) { sum += z.a; if (z.a > mx) mx = z.a; if (z.a < mn) mn = z.a; } return Math.max(s * s * mx / (sum * sum), sum * sum / (s * s * mn)); };
  const lay = r => {
    const sum = r.reduce((a, b) => a + b.a, 0);
    if (W >= H) { const cw = sum / H; let yy = Y; for (const z of r) { const ch = z.a / cw; out.push({ it: z.it, x: X, y: yy, w: cw, h: ch }); yy += ch; } X += cw; W -= cw; }
    else { const ch = sum / W; let xx = X; for (const z of r) { const cw = z.a / ch; out.push({ it: z.it, x: xx, y: Y, w: cw, h: ch }); xx += cw; } Y += ch; H -= ch; }
  };
  while (rest.length) { const s = Math.min(W, H), z = rest[0]; if (!row.length || worst(row.concat(z), s) <= worst(row, s)) { row.push(z); rest.shift(); } else { lay(row); row = []; } }
  if (row.length) lay(row);
  return out;
}
