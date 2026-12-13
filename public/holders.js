// NOVEX Börse – Aktionärsregister: Welche Spieler, Holdings und Spielerbanken halten wie viele Aktien eines Unternehmens?
// Daraus folgt die Kaufgrenze an der Börse (Anteile der Mitspieler kann man nicht über die Börse kaufen, nur per Paket oder Übernahmeangebot)
// und die Stimmrechtsmitteilungen (Meldeschwellen 3/5/10/25/50/75 %).
// M.sh = { iid: [[uid, Name, Stück], …] } – gemeinsamer Stand für alle Browser (nur Aktien mit Spieler-Beteiligung).
import { M, hook, ENV, addNews, fmt } from './engine.js';

export const MS_LEVELS = [0.03, 0.05, 0.1, 0.25, 0.5, 0.75];
const stockOk = x => x && x.cls === 'stock' && !x.delisted && x.shares > 0;
const BKP = 'bk:';
const holderName = A => A.name || (A.kind === 'hold' ? 'Holding' : 'Spieler');

// Alle Halter eines Werts auf dem Server zählen (Spieler, Holdings, Bankeigentum aus Pfändungen)
function scan() {
  const m = {};
  const add = (id, uid, nm, q) => { if (!(q > 1e-9)) return; const x = M.inst[id]; if (!stockOk(x)) return; (m[id] || (m[id] = [])).push([uid, nm, +q.toFixed(6)]); };
  for (const A of ENV.accounts()) {
    for (const id in A.pos || {}) add(id, A.uid, holderName(A), A.pos[id].qty);
    const k = A.bk; if (k && !k.dead && k.own && k.own.pos) for (const id in k.own.pos) add(id, BKP + A.uid, k.nm || 'Bank', k.own.pos[id].qty);
  }
  for (const id in m) m[id].sort((a, b) => b[2] - a[2]);
  return m;
}
// Stimmrechtsmitteilungen: Schwelle über- oder unterschritten → Meldung im Newsfeed. Beim ersten Lauf nur still merken.
function thresholds(m) {
  for (const A of ENV.accounts()) {
    const first = A.ms === undefined, ms = A.ms || (A.ms = {}); let ch = false;
    const ids = new Set([...Object.keys(ms), ...Object.keys(A.pos || {})]);
    for (const id of ids) {
      const x = M.inst[id]; if (!stockOk(x)) { if (ms[id] !== undefined) { delete ms[id]; ch = true; } continue; }
      const s = A.pos[id] ? A.pos[id].qty / x.shares : 0; let lv = -1; for (let i = 0; i < MS_LEVELS.length; i++) if (s >= MS_LEVELS[i] - 1e-9) lv = i;
      const old = ms[id] === undefined ? -1 : ms[id]; if (lv === old) continue;
      if (lv < 0) delete ms[id]; else ms[id] = lv; ch = true;
      if (first) continue;
      const up = lv > old, th = MS_LEVELS[up ? lv : old];
      addNews(`Stimmrechtsmitteilung: ${holderName(A)} ${up ? 'überschreitet' : 'unterschreitet'} ${fmt(th * 100, 0)} % an ${x.name}`, 0, [x.id], { cat: 'ma', sub: `${holderName(A)} hält jetzt ${fmt(s * 100, 2)} % der Aktien.${up && lv >= 3 ? ' Ab 25 % besteht eine Sperrminorität, ab 50 % die Kontrolle.' : ''}` });
    }
    if (ch) ENV.dirty(A);
  }
}
let sig = '';
export function refreshHolders() {
  const m = scan(), s = JSON.stringify(m);
  if (s !== sig) { sig = s; M.sh = m; thresholds(m); }
  // Beherrschung endet, wenn der Mehrheitsaktionär unter 50 % fällt oder die Aktie die Börse verlässt
  if (M.ma && M.ma.ctrl) for (const id in M.ma.ctrl) { const c = M.ma.ctrl[id], x = M.inst[id], e = (m[id] || []).find(r => String(r[0]) === String(c.uid)); if (!stockOk(x) || !e || e[2] / x.shares < 0.5) delete M.ma.ctrl[id]; }
}
hook('init', () => { if (!M.sh) M.sh = {}; });
hook('step', () => { if (ENV.srv) refreshHolders(); });

/* ---------- Abfragen (Browser: aus M.sh, Server: exakt aus den Konten) ---------- */
// Alle Halter außer A: [{uid, name, q, B (Konto, nur Server), bank}]
export function holdersOf(x, A) {
  const me = A ? String(A.uid) : null;
  if (ENV.srv) {
    const L = [];
    for (const B of ENV.accounts()) {
      if (String(B.uid) !== me && B.pos && B.pos[x.id] && B.pos[x.id].qty > 1e-9) L.push({ uid: B.uid, name: holderName(B), q: B.pos[x.id].qty, B });
      const k = B.bk; if (k && !k.dead && k.own && k.own.pos && k.own.pos[x.id] && k.own.pos[x.id].qty > 1e-9) L.push({ uid: BKP + B.uid, name: k.nm || 'Bank', q: k.own.pos[x.id].qty, B, bank: true });
    }
    return L.sort((a, b) => b.q - a.q);
  }
  return ((M.sh || {})[x.id] || []).filter(r => String(r[0]) !== me).map(r => ({ uid: r[0], name: r[1], q: r[2], bank: String(r[0]).startsWith(BKP) }));
}
export const othersQty = (A, x) => stockOk(x) ? holdersOf(x, A).reduce((s, h) => s + h.q, 0) : 0;
// Freie Aktien im Streubesitz (nicht bei Spielern, Holdings oder Spielerbanken)
export const npcFloat = x => stockOk(x) ? Math.max(0, x.shares - holdersOf(x, null).reduce((s, h) => s + h.q, 0)) : 0;
export const ctrlOf = x => x && M.ma && M.ma.ctrl ? M.ma.ctrl[x.id] || null : null;
ENV.othersQty = othersQty;
