// NOVEX – kompaktes Speicherformat für Kerzenreihen [t, open, high, low, close, volume].
// Zeit als Startwert plus Abstände in einer gemeinsamen Einheit, Preise als ganze Zahlen mit fester Skala
// (eine Nachkommastelle mehr als angezeigt) und kleinen Differenzen; Volumen mit 3 gültigen Stellen.
// Format: { u: Zeiteinheit (ms), e: Dezimalstellen, t: [t0/u, Δ…], p: [o, h−max(o,c), min(o,c)−l, c−o je Kerze; o als Differenz zum Vor-Close], v: [Volumen…] }

const DIG = 8;
const unitOf = rows => { for (const u of [86400000, 3600000, 60000, 1000]) if (rows.every(r => r[0] % u === 0)) return u; return 1; };
const vol = v => Math.abs(v) >= 1000 ? Math.round(+v.toPrecision(3)) : Number.isInteger(v) ? v : +v.toPrecision(3); // Volumenbalken: 3 gültige Stellen genügen

/** @param {number[][]} rows */
export function packSeries(rows, dec) {
  if (!Array.isArray(rows) || !rows.length) return { t: [] };
  for (const r of rows) for (let i = 0; i < 6; i++) if (typeof r[i] !== 'number' || !isFinite(r[i])) return { raw: rows }; // nicht packbar → unverändert
  const u = unitOf(rows), ref = Math.max(...rows.map(r => Math.abs(r[4]))) || 1, e = dec ?? Math.max(0, DIG - Math.ceil(Math.log10(ref + 1e-12))); // dec: Nachkommastellen (Anzeige + 1)
  const k = Math.pow(10, e), q = x => Math.round(x * k), t = [], p = [], v = [];
  let pt = 0, pc = null;
  for (const r of rows) {
    const tt = r[0] / u, o = q(r[1]), h = q(r[2]), l = q(r[3]), c = q(r[4]);
    t.push(t.length ? tt - pt : tt); pt = tt;
    p.push(pc === null ? o : o - pc, h - Math.max(o, c), Math.min(o, c) - l, c - o); pc = c;
    v.push(vol(r[5]));
  }
  return { u, e, t, p, v };
}
/** @returns {number[][]} */
export function unpackSeries(s) {
  if (!s) return []; if (Array.isArray(s)) return s; if (s.raw) return s.raw; if (!s.t || !s.t.length) return [];
  const k = Math.pow(10, s.e), out = []; let tt = 0, pc = null;
  for (let i = 0; i < s.t.length; i++) {
    tt = i ? tt + s.t[i] : s.t[i];
    const j = i * 4, o = pc === null ? s.p[j] : pc + s.p[j], c = o + s.p[j + 3], h = Math.max(o, c) + s.p[j + 1], l = Math.min(o, c) - s.p[j + 2]; pc = c;
    out.push([tt * s.u, o / k, h / k, l / k, c / k, s.v[i]]);
  }
  return out;
}
