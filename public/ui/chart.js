// Ruhige Charts im Neobroker-Stil: Linie mit Fläche, optional Kerzen, Vergleich mit Index, Balken für Quartalszahlen
import { E, S, actions, esc } from './store.js';
const { fmt, fDate, fTime, clamp } = E;

// hover.a: Ankerpunkt beim Gedrückthalten (Spanne messen), sonst null
export const hover = { id: null, x: 0, a: null };
const css = () => { const s = getComputedStyle(document.documentElement), g = n => s.getPropertyValue(n).trim(); return { up: g('--up'), dn: g('--dn'), fg: g('--fg'), fg2: g('--fg2'), mute: g('--mute'), line: g('--line'), line2: g('--line2'), bg: g('--bg'), f: g('--f') }; };
function prep(cv) {
  const dpr = window.devicePixelRatio || 1, W = cv.clientWidth, H = cv.clientHeight; if (!W || !H) return null;
  if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
  const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H); return { g, W, H };
}
// Achsenwerte: Kurzform mit so vielen Nachkommastellen, dass benachbarte Hilfslinien verschieden aussehen
const UNITS = [[1e18, 'Trio.'], [1e15, 'Brd.'], [1e12, 'Bio.'], [1e9, 'Mrd.'], [1e6, 'Mio.']];
const axFmt = (st, top, dd, unit) => {
  const u = UNITS.find(k => top >= k[0]); if (!u) return v => fmt(v, dd) + unit;
  const q = st / u[0]; let n = 0; while (n < 6 && Math.abs(Math.round(q * 10 ** n) / 10 ** n - q) > q * 0.01) n++;
  return v => `${fmt(v / u[0], n)} ${u[1]}${unit}`;
};
function niceStep(raw) { const p = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / p; return (f < 1.5 ? 1 : f < 3 ? 2 : f < 3.5 ? 2.5 : f < 7.5 ? 5 : 10) * p; }

// bars: [t, o, h, l, c, v]; o: { candle, cmp: [[t, v]], digits, daily, ref, pct, fmtV,
//   pins: [{ t, eff, txt }] – Nachrichten mit Kurswirkung, lines: [{ v, label, tone: 'up'|'dn'|'fg' }] – waagerechte Linien (Einstand, Stop-Loss, Take-Profit), marks: [{ t, px, buy }] – Käufe/Verkäufe }
export function drawChart(cv, bars, o = {}) {
  if (!cv) return; const P = prep(cv); if (!P) return; const { g, W, H } = P, C = css();
  g.font = `12px ${C.f}`;
  a11y(cv, bars, o);
  if (!bars.length) { g.fillStyle = C.mute; g.fillText('Noch keine Kursdaten', 4, 20); return; }
  let padR = 58; const padT = 10, padB = 22, ph = H - padT - padB, n = bars.length; let pw = W - padR;
  // Vergleichsmodus: beide Reihen in % ab Start
  const base = bars[0][4], cmp = o.cmp && o.cmp.length > 1 ? o.cmp : null, cbase = cmp ? cmp[0][1] : 1;
  // Log-Achse (nur Linie ohne Vergleich/Prozent/Kerzen): Werte werden logarithmiert, Hilfslinien liegen bei 1·2·5 je Zehnerpotenz
  const lg = !!o.log && !cmp && !o.pct && !o.candle && bars.every(b => b[4] > 0), tv = v => lg ? Math.log(v) : v;
  const yv = b => cmp || o.pct ? b[4] / base - 1 : tv(b[4]);
  let hi = -Infinity, lo = Infinity;
  for (const b of bars) { const h = o.candle && !cmp ? b[2] : yv(b), l = o.candle && !cmp ? b[3] : yv(b); if (h > hi) hi = h; if (l < lo) lo = l; }
  if (cmp) for (const c of cmp) { const v = c[1] / cbase - 1; if (v > hi) hi = v; if (v < lo) lo = v; }
  // Linien einbeziehen, wenn sie nicht allzu weit weg liegen (sonst Pfeil am Rand)
  const lines = !cmp && !o.pct && !lg && o.lines ? o.lines.filter(l => isFinite(l.v) && l.v > 0) : [];
  { const span = Math.max(hi - lo, Math.abs(hi) * 0.01); for (const l of lines) if (l.v >= lo - span * 1.5 && l.v <= hi + span * 1.5) { hi = Math.max(hi, l.v); lo = Math.min(lo, l.v); } }
  if (hi - lo < Math.abs(hi) * 1e-6 + 1e-9) { hi += Math.abs(hi) * 0.001 + 1e-6; lo -= Math.abs(lo) * 0.001 + 1e-6; }
  const pad = (hi - lo) * 0.08; hi += pad; lo -= pad;
  if (!cmp && !o.pct) { const smp = v => o.fmtV ? o.fmtV(lg ? Math.exp(v) : v) : fmt(lg ? Math.exp(v) : v, o.digits === undefined ? 2 : o.digits); padR = Math.min(W * 0.3, Math.max(58, Math.max(g.measureText(smp(hi)).width, g.measureText(smp(lo)).width) + 14)); pw = W - padR; } // Beschriftung am rechten Rand nie abschneiden (große Zahlen)
  const sp = pw / Math.max(n - 1, 1), X = i => n === 1 ? pw / 2 : i * sp, Y = v => padT + (hi - v) / (hi - lo) * ph;
  // dezente Hilfslinien
  const st = niceStep((hi - lo) / 3), dd = cmp || o.pct ? 1 : Math.max(0, Math.min(5, -Math.floor(Math.log10(st)) + 1)), ax = axFmt(st, Math.max(Math.abs(hi), Math.abs(lo)), dd, '');
  g.strokeStyle = C.line; g.lineWidth = 1; g.fillStyle = C.mute; g.textBaseline = 'middle';
  if (lg) { const e0 = Math.floor(Math.log10(Math.exp(lo))) - 1, e1 = Math.ceil(Math.log10(Math.exp(hi))) + 1, ticks = [];
    for (let e = e0; e <= e1; e++) for (const m of [1, 2, 5]) { const val = m * Math.pow(10, e), t = Math.log(val); if (t >= lo && t <= hi) ticks.push(val); }
    const every = ticks.length > 6 ? 2 : 1; ticks.forEach((val, k) => { if (k % every) return; const y = Math.round(Y(Math.log(val))) + 0.5; g.beginPath(); g.moveTo(0, y); g.lineTo(pw, y); g.stroke(); g.fillText(o.fmtV ? o.fmtV(val) : fmt(val, 0), pw + 8, y); }); }
  else for (let v = Math.ceil(lo / st) * st; v <= hi; v += st) { const y = Math.round(Y(v)) + 0.5; g.beginPath(); g.moveTo(0, y); g.lineTo(pw, y); g.stroke(); g.fillText(cmp || o.pct ? (v > 0 ? '+' : '') + fmt(v * 100, dd) + ' %' : ax(v), pw + 8, y); }
  const last = bars[n - 1][4], ref = o.ref !== undefined ? o.ref : bars[0][1] || base, col = last >= ref ? C.up : C.dn;
  if (o.candle && !cmp) {
    const bw = Math.max(1, Math.min(9, sp * 0.65));
    for (let i = 0; i < n; i++) { const b = bars[i], c = b[4] >= b[1] ? C.up : C.dn, x = X(i); g.strokeStyle = c; g.fillStyle = c; g.beginPath(); g.moveTo(Math.round(x) + 0.5, Y(b[2])); g.lineTo(Math.round(x) + 0.5, Y(b[3])); g.stroke(); const y1 = Y(Math.max(b[1], b[4])), y2 = Y(Math.min(b[1], b[4])); g.fillRect(x - bw / 2, y1, bw, Math.max(1, y2 - y1)); }
  } else {
    if (cmp) { // Index als zweite Linie
      g.beginPath(); cmp.forEach((c, i) => { const x = X(Math.round(i / Math.max(cmp.length - 1, 1) * (n - 1))), y = Y(c[1] / cbase - 1); i ? g.lineTo(x, y) : g.moveTo(x, y); });
      g.strokeStyle = C.mute; g.lineWidth = 1.5; g.setLineDash([4, 4]); g.stroke(); g.setLineDash([]);
    }
    g.beginPath(); for (let i = 0; i < n; i++) { const x = X(i), y = Y(yv(bars[i])); i ? g.lineTo(x, y) : g.moveTo(x, y); }
    g.strokeStyle = cmp ? C.fg : col; g.lineWidth = 2; g.lineJoin = 'round'; g.stroke();
    if (!cmp) { g.lineTo(X(n - 1), padT + ph); g.lineTo(X(0), padT + ph); g.closePath(); const gr = g.createLinearGradient(0, padT, 0, padT + ph); gr.addColorStop(0, col + '26'); gr.addColorStop(1, col + '00'); g.fillStyle = gr; g.fill(); }
  }
  // Trigger- und Einstandslinien mit Beschriftung im rechten Rand
  const used = [];
  for (const l of lines.slice().sort((a, b) => b.v - a.v)) {
    const out = l.v > hi ? 1 : l.v < lo ? -1 : 0, y = Math.round(out > 0 ? padT + 1 : out < 0 ? padT + ph - 1 : Y(l.v)) + 0.5;
    let ly = y; while (used.some(u => Math.abs(u - ly) < 19)) ly += out < 0 ? -19 : 19; used.push(ly); // Beschriftungen nicht übereinander, col = l.tone === 'up' ? C.up : l.tone === 'dn' ? C.dn : C.fg2;
    g.strokeStyle = col; g.lineWidth = 1; g.setLineDash(out ? [2, 4] : [5, 4]); g.beginPath(); g.moveTo(0, y); g.lineTo(pw, y); g.stroke(); g.setLineDash([]);
    const txt = (out > 0 ? '↑ ' : out < 0 ? '↓ ' : '') + l.label; g.font = `600 11px ${C.f}`; const tw = g.measureText(txt).width + 10, bx = Math.max(0, pw - tw - 4);
    g.fillStyle = C.bg; g.fillRect(bx, ly - 9, tw, 18); g.strokeStyle = col; g.strokeRect(bx + 0.5, ly - 8.5, tw - 1, 17); g.fillStyle = col; g.textBaseline = 'middle'; g.fillText(txt, bx + 5, ly + 0.5); g.font = `12px ${C.f}`;
  }
  // Käufe (gefülltes Dreieck) und Verkäufe (Umriss) auf der Zeitachse
  if (o.marks && !cmp && n > 1) for (const mk of o.marks) {
    if (mk.t < bars[0][0] || mk.t > bars[n - 1][0] + (bars[n - 1][0] - bars[n - 2][0])) continue;
    let i = 0; while (i < n - 1 && bars[i + 1][0] <= mk.t) i++;
    const x = X(i), y = Y(o.pct ? mk.px / base - 1 : mk.px), d = mk.buy ? 1 : -1;
    g.beginPath(); g.moveTo(x, y + d * 4); g.lineTo(x - 5, y + d * 12); g.lineTo(x + 5, y + d * 12); g.closePath();
    g.fillStyle = mk.buy ? C.fg : C.bg; g.strokeStyle = C.fg; g.lineWidth = 1.5; g.fill(); g.stroke();
  }
  // Nachrichten-Pins: Meldungen mit Kurswirkung oben an der Zeitachse (Farbe = Richtung, Größe = Stärke)
  const pinAt = new Map();
  if (o.pins && !cmp && n > 1) for (const pn of o.pins) {
    if (pn.t < bars[0][0] || pn.t > bars[n - 1][0] + (bars[n - 1][0] - bars[n - 2][0])) continue;
    let i = 0; while (i < n - 1 && bars[i + 1][0] <= pn.t) i++;
    const prev = pinAt.get(i); if (prev && Math.abs(prev.eff) >= Math.abs(pn.eff)) continue; pinAt.set(i, pn);
  }
  for (const [i, pn] of pinAt) {
    const x = X(i), y = Y(yv(bars[i])), r = Math.min(7, 3.5 + Math.abs(pn.eff) * 60), c = pn.eff >= 0 ? C.up : C.dn;
    g.strokeStyle = C.line2; g.lineWidth = 1; g.setLineDash([2, 3]); g.beginPath(); g.moveTo(Math.round(x) + 0.5, padT + 8 + r); g.lineTo(Math.round(x) + 0.5, y); g.stroke(); g.setLineDash([]);
    g.beginPath(); g.arc(x, padT + 6, r, 0, Math.PI * 2); g.fillStyle = c; g.fill(); g.strokeStyle = C.bg; g.lineWidth = 1.5; g.stroke();
  }
  // Termine auf der Zeitachse: vergangene Quartalszahlen als kleines „Q“ (Farbe = Kursreaktion), nächster Termin als Hinweis am rechten Rand
  if (o.evs && !cmp && n > 1) { g.font = `600 9px ${C.f}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const ev of o.evs) { if (ev.t < bars[0][0] || ev.t > bars[n - 1][0]) continue; let i = 0; while (i < n - 1 && bars[i + 1][0] <= ev.t) i++;
      const x = X(i), y = padT + ph - 7, c = ev.tone === 'up' ? C.up : ev.tone === 'dn' ? C.dn : C.fg2;
      g.fillStyle = C.bg; g.strokeStyle = c; g.lineWidth = 1; g.fillRect(x - 6, y - 6, 12, 12); g.strokeRect(x - 5.5, y - 5.5, 11, 11); g.fillStyle = c; g.fillText(ev.l, x, y + 0.5); }
    if (o.evNext && o.evNext.t > bars[n - 1][0]) { g.font = `600 10px ${C.f}`; g.textAlign = 'right'; g.fillStyle = C.fg2; g.fillText(o.evNext.label + ' →', pw - 2, padT + ph - 7); }
    g.textAlign = 'left'; g.font = `12px ${C.f}`; }
  // Achse: Anfang und Ende
  g.fillStyle = C.mute; g.textBaseline = 'alphabetic';
  const tl = t => o.daily ? fDate(t).slice(0, 6) + fDate(t).slice(8) : o.hourly ? fDate(t).slice(0, 6) + ' ' + fTime(t) : fTime(t);
  g.textAlign = 'left'; g.fillText(tl(bars[0][0]), 0, H - 5); g.textAlign = 'right'; g.fillText(tl(bars[n - 1][0]), pw, H - 5); g.textAlign = 'left';
  // Fadenkreuz
  if (hover.id === cv.id && hover.x >= 0 && hover.x <= pw) {
    const i = clamp(Math.round(hover.x / Math.max(sp, 1e-9)), 0, n - 1), b = bars[i], x = X(i), y = Y(o.candle && !cmp ? b[4] : yv(b));
    // Zeitreise: gedrückt halten und ziehen misst die Spanne zwischen zwei Zeitpunkten
    const ia = hover.a !== null && hover.a !== undefined ? clamp(Math.round(hover.a / Math.max(sp, 1e-9)), 0, n - 1) : -1;
    if (ia >= 0 && ia !== i) {
      const lo2 = Math.min(ia, i), hi2 = Math.max(ia, i), r = bars[hi2][4] / bars[lo2][4] - 1, rc = r >= 0 ? C.up : C.dn;
      g.fillStyle = rc + '1f'; g.fillRect(X(lo2), padT, X(hi2) - X(lo2), ph);
      g.strokeStyle = rc; g.lineWidth = 1; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(Math.round(X(ia)) + 0.5, padT); g.lineTo(Math.round(X(ia)) + 0.5, padT + ph); g.stroke(); g.setLineDash([]);
      g.beginPath(); g.moveTo(X(lo2), Y(yv(bars[lo2]))); for (let k = lo2 + 1; k <= hi2; k++) g.lineTo(X(k), Y(yv(bars[k]))); g.strokeStyle = rc; g.lineWidth = 3; g.stroke();
      const t1 = (r >= 0 ? '+' : '−') + fmt(Math.abs(r) * 100, 2) + ' %', t2 = `${tl(bars[lo2][0])} → ${tl(bars[hi2][0])}`;
      g.font = `600 15px ${C.f}`; const w1 = g.measureText(t1).width; g.font = `12px ${C.f}`; const w2 = g.measureText(t2).width, bw = Math.max(w1, w2) + 20, bx = clamp((X(lo2) + X(hi2)) / 2 - bw / 2, 0, pw - bw);
      g.fillStyle = C.bg; g.strokeStyle = rc; g.lineWidth = 1; g.beginPath(); g.roundRect ? g.roundRect(bx, 0, bw, 40, 8) : g.rect(bx, 0, bw, 40); g.fill(); g.stroke();
      g.fillStyle = rc; g.font = `600 15px ${C.f}`; g.textBaseline = 'alphabetic'; g.fillText(t1, bx + 10, 18); g.fillStyle = C.mute; g.font = `12px ${C.f}`; g.fillText(t2, bx + 10, 33);
      return;
    }
    g.strokeStyle = C.line2; g.beginPath(); g.moveTo(Math.round(x) + 0.5, padT); g.lineTo(Math.round(x) + 0.5, padT + ph); g.stroke();
    g.fillStyle = C.bg; g.strokeStyle = cmp ? C.fg : col; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 4, 0, Math.PI * 2); g.fill(); g.stroke();
    const vtxt = cmp ? `Du ${(b[4] / base - 1 >= 0 ? '+' : '')}${fmt((b[4] / base - 1) * 100, 2)} %` + (cmp[Math.round(i / (n - 1 || 1) * (cmp.length - 1))] ? ` · WELTIX ${(() => { const v = cmp[Math.round(i / (n - 1 || 1) * (cmp.length - 1))][1] / cbase - 1; return (v >= 0 ? '+' : '') + fmt(v * 100, 2); })()} %` : '') : (o.fmtV ? o.fmtV(b[4]) : fmt(b[4], o.digits === undefined ? 2 : o.digits)) + `  ${(b[4] / base - 1 >= 0 ? '+' : '')}${fmt((b[4] / base - 1) * 100, 2)} %`;
    const ttxt = o.daily ? fDate(b[0], true) : fDate(b[0]).slice(0, 6) + ' ' + fTime(b[0]);
    const wr = !cmp && !o.pct && i < n - 1 && b[4] > 0 ? bars[n - 1][4] / b[4] - 1 : null; // „Was wäre, wenn“: 1.000 € zu diesem Zeitpunkt
    let pin = null, pd = 9; for (const [k, pn] of pinAt) { const d = Math.abs(X(k) - hover.x); if (d < pd) { pd = d; pin = pn; } } // Pin in Reichweite (8 px)
    const wtxt = pin ? (pin.eff >= 0 ? '▲ ' : '▼ ') + (pin.txt.length > 52 ? pin.txt.slice(0, 50) + ' …' : pin.txt) : wr === null ? '' : `1.000 € hier → heute ${fmt(1000 * (1 + wr), 0)} €`;
    g.font = `600 13px ${C.f}`; const w1 = g.measureText(vtxt).width; g.font = `12px ${C.f}`; const w2 = Math.max(g.measureText(ttxt).width, wtxt ? g.measureText(wtxt).width : 0), bw = Math.max(w1, w2) + 20, bh = wtxt ? 54 : 38;
    const bx = clamp(x - bw / 2, 0, pw - bw); g.fillStyle = C.bg; g.strokeStyle = C.line2; g.lineWidth = 1; g.beginPath(); g.roundRect ? g.roundRect(bx, 0, bw, bh, 8) : g.rect(bx, 0, bw, bh); g.fill(); g.stroke();
    g.fillStyle = C.fg; g.font = `600 13px ${C.f}`; g.fillText(vtxt, bx + 10, 16); g.fillStyle = C.mute; g.font = `12px ${C.f}`; g.fillText(ttxt, bx + 10, 31);
    if (wtxt) { g.fillStyle = pin ? (pin.eff >= 0 ? C.up : C.dn) : wr >= 0 ? C.up : C.dn; g.fillText(wtxt, bx + 10, 47); }
  }
}

// Quartalszahlen: Erwartung (Umriss) gegen Ist-Wert (gefüllt, grün = übertroffen, rot = verfehlt)
export function drawBars(cv, groups, o = {}) {
  if (!cv) return; const P = prep(cv); if (!P) return; const { g, W, H } = P, C = css();
  g.font = `12px ${C.f}`;
  if (!groups.length) { g.fillStyle = C.mute; g.fillText('Noch keine Quartalszahlen', 4, 20); return; }
  const padT = 20, padB = 22, ph = H - padT - padB;
  let hi = 0, lo = 0; for (const q of groups) { hi = Math.max(hi, q.a, q.b); lo = Math.min(lo, q.a, q.b); }
  if (hi === lo) hi = lo + 1;
  const Y = v => padT + (hi - v) / (hi - lo) * ph, gw = W / groups.length, bw = Math.min(18, gw * 0.28);
  g.strokeStyle = C.line; g.beginPath(); g.moveTo(0, Math.round(Y(0)) + 0.5); g.lineTo(W, Math.round(Y(0)) + 0.5); g.stroke();
  groups.forEach((q, i) => {
    const cx = gw * i + gw / 2, y0 = Y(0);
    g.strokeStyle = C.line2; g.lineWidth = 1.5; const ya = Y(q.a); g.strokeRect(cx - bw - 2, Math.min(ya, y0), bw, Math.max(1, Math.abs(y0 - ya)));
    const yb = Y(q.b); g.fillStyle = q.good === null ? C.fg2 : q.good ? C.up : C.dn; g.fillRect(cx + 2, Math.min(yb, y0), bw, Math.max(1, Math.abs(y0 - yb)));
    g.fillStyle = C.mute; g.textAlign = 'center'; g.fillText(q.label, cx, H - 5);
    if (o.fmt) { g.fillStyle = C.fg2; g.fillText(o.fmt(q.b), cx + 2 + bw / 2, Math.min(yb, y0) - 5); }
    g.textAlign = 'left';
  });
}

// Prognose-Fächer: Historie als Linie, Prognose als gestrichelter Median mit Band P10–P90.
// hist: [[t, v]], fc: { t: [], p10: [], p50: [], p90: [] } oder null; o: { fmt }
const dd = t => new Date(t).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: '2-digit', timeZone: 'UTC' });
export function drawFan(cv, hist, fc, o = {}) {
  if (!cv) return; const P = prep(cv); if (!P) return; const { g, W, H } = P, C = css(), f = o.fmt || (v => fmt(v, 0));
  g.font = `12px ${C.f}`;
  if (!hist.length && !fc) { g.fillStyle = C.mute; g.fillText('Noch keine Perioden abgeschlossen', 4, 20); return; }
  const padR = 70, padT = 12, padB = 22, pw = W - padR, ph = H - padT - padB;
  const ts = hist.map(h => h[0]).concat(fc ? fc.t : []), t0 = ts[0], t1 = ts[ts.length - 1] > t0 ? ts[ts.length - 1] : t0 + 1;
  let hi = -Infinity, lo = Infinity; for (const h of hist) { hi = Math.max(hi, h[1]); lo = Math.min(lo, h[1]); }
  if (fc) for (let i = 0; i < fc.t.length; i++) { hi = Math.max(hi, fc.p90[i]); lo = Math.min(lo, fc.p10[i]); }
  for (const l of o.lines || []) if (isFinite(l.v)) hi = Math.max(hi, l.v);
  if (lo > 0) lo = 0; if (hi - lo < 1e-9) hi = lo + 1; hi += (hi - lo) * 0.06;
  const X = t => (t - t0) / (t1 - t0) * pw, Y = v => padT + (hi - v) / (hi - lo) * ph;
  const st = niceStep((hi - lo) / 4); g.strokeStyle = C.line; g.lineWidth = 1; g.fillStyle = C.mute; g.textBaseline = 'middle';
  for (let v = Math.ceil(lo / st) * st; v <= hi; v += st) { const y = Math.round(Y(v)) + 0.5; g.beginPath(); g.moveTo(0, y); g.lineTo(pw, y); g.stroke(); g.fillText(f(v), pw + 8, y); }
  const last = hist.length ? hist[hist.length - 1] : null;
  if (fc && fc.t.length) {
    const pts = (k) => (last ? [[last[0], last[1]]] : []).concat(fc.t.map((t, i) => [t, fc[k][i]]));
    const up = pts('p90'), dn = pts('p10').reverse();
    g.beginPath(); up.forEach(([t, v], i) => i ? g.lineTo(X(t), Y(v)) : g.moveTo(X(t), Y(v))); dn.forEach(([t, v]) => g.lineTo(X(t), Y(v))); g.closePath();
    g.fillStyle = C.up + '2e'; g.fill();
    g.beginPath(); pts('p50').forEach(([t, v], i) => i ? g.lineTo(X(t), Y(v)) : g.moveTo(X(t), Y(v))); g.strokeStyle = C.up; g.lineWidth = 2; g.setLineDash([6, 4]); g.stroke(); g.setLineDash([]);
    if (last) { const x = Math.round(X(last[0])) + 0.5; g.strokeStyle = C.line2; g.beginPath(); g.moveTo(x, padT); g.lineTo(x, padT + ph); g.stroke(); g.fillStyle = C.mute; g.textBaseline = 'alphabetic'; g.fillText('heute', Math.min(x + 4, pw - 34), padT + 10); }
  }
  for (const l of o.lines || []) { if (!isFinite(l.v)) continue; const y = Math.round(Y(l.v)) + 0.5; g.strokeStyle = C.dn; g.lineWidth = 1.5; g.setLineDash([6, 4]); g.beginPath(); g.moveTo(0, y); g.lineTo(pw, y); g.stroke(); g.setLineDash([]); g.fillStyle = C.dn; g.textBaseline = 'bottom'; g.font = `600 12px ${C.f}`; g.fillText(l.label, 4, y - 3); g.font = `12px ${C.f}`; }
  if (hist.length) { g.beginPath(); hist.forEach(([t, v], i) => i ? g.lineTo(X(t), Y(v)) : g.moveTo(X(t), Y(v))); g.strokeStyle = C.fg; g.lineWidth = 2; g.lineJoin = 'round'; g.stroke(); if (hist.length === 1) { g.fillStyle = C.fg; g.beginPath(); g.arc(X(hist[0][0]), Y(hist[0][1]), 3, 0, Math.PI * 2); g.fill(); } }
  g.fillStyle = C.mute; g.textBaseline = 'alphabetic'; g.textAlign = 'left'; g.fillText(dd(t0), 0, H - 5); g.textAlign = 'right'; g.fillText(dd(t1), pw, H - 5); g.textAlign = 'left';
  // Fadenkreuz: nächster Punkt (Historie oder Prognose)
  if (hover.id === cv.id && hover.x >= 0 && hover.x <= pw) {
    const pts = hist.map(h => ({ t: h[0], v: h[1] })).concat(fc ? fc.t.map((t, i) => ({ t, v: fc.p50[i], lo: fc.p10[i], hi: fc.p90[i] })) : []);
    let best = pts[0]; for (const p of pts) if (Math.abs(X(p.t) - hover.x) < Math.abs(X(best.t) - hover.x)) best = p;
    const x = X(best.t), y = Y(best.v); g.strokeStyle = C.line2; g.beginPath(); g.moveTo(Math.round(x) + 0.5, padT); g.lineTo(Math.round(x) + 0.5, padT + ph); g.stroke();
    g.fillStyle = C.bg; g.strokeStyle = best.lo !== undefined ? C.up : C.fg; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 4, 0, Math.PI * 2); g.fill(); g.stroke();
    const l1 = (best.lo !== undefined ? 'Median ' : '') + f(best.v), l2 = dd(best.t) + (best.lo !== undefined ? ` · ${f(best.lo)} – ${f(best.hi)}` : '');
    g.font = `600 13px ${C.f}`; const w1 = g.measureText(l1).width; g.font = `12px ${C.f}`; const w2 = g.measureText(l2).width, bw = Math.max(w1, w2) + 20, bx = clamp(x - bw / 2, 0, pw - bw);
    g.fillStyle = C.bg; g.strokeStyle = C.line2; g.lineWidth = 1; g.beginPath(); g.roundRect ? g.roundRect(bx, 0, bw, 38, 8) : g.rect(bx, 0, bw, 38); g.fill(); g.stroke();
    g.fillStyle = C.fg; g.font = `600 13px ${C.f}`; g.fillText(l1, bx + 10, 16); g.fillStyle = C.mute; g.font = `12px ${C.f}`; g.fillText(l2, bx + 10, 31);
  }
}

// Gestapelte Fläche (Vermögen nach Quelle): rows [[t, v1, v2, …]], names = CSS-Token-Klassen src0…src7 (Farben aus --src0…)
export function drawStack(cv, rows, names, o = {}) {
  if (!cv) return; const P = prep(cv); if (!P) return; const { g, W, H } = P, C = css(), cs = getComputedStyle(document.documentElement);
  g.font = `12px ${C.f}`; if (rows.length < 2) return;
  const padT = 8, padB = 20, ph = H - padT - padB, t0 = rows[0][0], t1 = rows[rows.length - 1][0] || t0 + 1;
  const sum = r => r.slice(1).reduce((s, v) => s + v, 0); let hi = 0; for (const r of rows) hi = Math.max(hi, sum(r)); hi = hi * 1.05 || 1;
  const padR = Math.min(W * 0.3, Math.max(58, g.measureText(o.fmtV ? o.fmtV(hi) : fmt(hi, 0)).width + 14)), pw = W - padR;
  const X = t => (t1 > t0 ? (t - t0) / (t1 - t0) : 0) * pw, Y = v => padT + (1 - v / hi) / 1 * ph;
  g.strokeStyle = C.line; g.fillStyle = C.mute; g.textBaseline = 'middle';
  const st = niceStep(hi / 3), ax = hi >= 1e6 ? axFmt(st, hi, 0, ' €') : o.fmtV || (v => fmt(v, 0)); for (let v = st; v < hi; v += st) { const y = Math.round(Y(v)) + 0.5; g.beginPath(); g.moveTo(0, y); g.lineTo(pw, y); g.stroke(); g.fillText(ax(v), pw + 8, y); }
  const nS = rows[0].length - 1, acc = rows.map(() => 0);
  for (let k = 0; k < nS; k++) {
    const lower = acc.slice(); rows.forEach((r, i) => { acc[i] += r[k + 1]; });
    if (!rows.some(r => r[k + 1] > 0)) continue;
    g.beginPath(); rows.forEach((r, i) => i ? g.lineTo(X(r[0]), Y(acc[i])) : g.moveTo(X(r[0]), Y(acc[i]))); for (let i = rows.length - 1; i >= 0; i--) g.lineTo(X(rows[i][0]), Y(lower[i])); g.closePath();
    g.fillStyle = cs.getPropertyValue('--' + names[k]).trim() || C.fg2; g.globalAlpha = 0.9; g.fill(); g.globalAlpha = 1;
  }
  g.fillStyle = C.mute; g.textBaseline = 'alphabetic'; g.textAlign = 'left'; g.fillText(fDate(t0).slice(0, 6), 0, H - 4); g.textAlign = 'right'; g.fillText(fDate(t1).slice(0, 6), pw, H - 4); g.textAlign = 'left';
}

/* ---------- Zugänglichkeit: Tastatur und Tabellenansicht ---------- */
// Jeder Chart ist fokussierbar; ←/→ bewegen das Fadenkreuz (Pos1/Ende springen), Esc löscht es. Die Kerzen/Punkte stehen zusätzlich als Tabelle bereit.
function a11y(cv, bars, o) {
  cv._bars = bars; cv._o = o; if (!cv.hasAttribute('tabindex')) { cv.setAttribute('tabindex', '0'); cv.setAttribute('role', 'img'); }
  if (!bars.length) return;
  const f = o.fmtV || (v => fmt(v, o.digits === undefined ? 2 : o.digits)), hi = Math.max(...bars.map(b => b[4])), lo = Math.min(...bars.map(b => b[4])), l = bars[bars.length - 1];
  cv.dataset.base = cv.dataset.base || cv.getAttribute('aria-label') || 'Chart';
  cv.setAttribute('aria-label', `${cv.dataset.base}: von ${f(bars[0][4])} auf ${f(l[4])}, Tief ${f(lo)}, Hoch ${f(hi)}. Pfeiltasten bewegen den Cursor, die Schaltfläche „Als Tabelle“ listet die Werte.`);
}
document.addEventListener('keydown', ev => {
  const cv = ev.target; if (!(cv instanceof HTMLCanvasElement) || !cv.classList.contains('chart') || !cv._bars || !cv._bars.length) return;
  const n = cv._bars.length, W = cv.clientWidth, sp = (W - 58) / Math.max(n - 1, 1); let i = hover.id === cv.id ? Math.round(hover.x / Math.max(sp, 1e-9)) : n - 1;
  if (ev.key === 'ArrowLeft') i--; else if (ev.key === 'ArrowRight') i++; else if (ev.key === 'Home') i = 0; else if (ev.key === 'End') i = n - 1; else if (ev.key === 'Escape') { hover.id = null; S.redraw && S.redraw(); return; } else return;
  ev.preventDefault(); i = clamp(i, 0, n - 1); hover.id = cv.id; hover.a = null; hover.x = i * sp; S.redraw && S.redraw();
  const b = cv._bars[i], f = cv._o.fmtV || (v => fmt(v, cv._o.digits === undefined ? 2 : cv._o.digits)); const live = document.getElementById('chart-live'); if (live) live.textContent = `${fDate(b[0]).slice(0, 6)} ${fTime(b[0])}: ${f(b[4])}`;
});
// Tabelle zum Chart (letzte 30 Punkte), Ein-/Ausblenden über die Aktion „charttbl“ (data-v = Canvas-ID)
actions.charttbl = el => {
  const id = el.dataset.v, cv = document.getElementById(id); if (!cv || !cv._bars) return; let box = document.getElementById(id + '-tbl');
  if (box) { box.remove(); return; }
  const f = cv._o.fmtV || (v => fmt(v, cv._o.digits === undefined ? 2 : cv._o.digits)), rows = cv._bars.slice(-30).reverse();
  box = document.createElement('div'); box.id = id + '-tbl'; box.className = 'tbl stbl chart-tbl';
  box.innerHTML = `<table><caption class="sr-only">Werte des Charts, neueste zuerst</caption><thead><tr><th>Zeit</th><th class="num">Wert</th></tr></thead><tbody>${rows.map(b => `<tr><td data-l="Zeit">${esc(fDate(b[0]).slice(0, 6) + ' ' + fTime(b[0]))}</td><td class="num" data-l="Wert">${esc(f(b[4]))}</td></tr>`).join('')}</tbody></table>`;
  (cv.closest('.chart-wrap') || cv).after(box);
};
