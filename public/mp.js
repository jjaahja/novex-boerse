// NOVEX Börse – Mehrspieler-Tiefe (Phase 5): gemeinsames Fundament für Gilden, Übernahme-Abwehr, Aufsicht, Aktivisten, Zentralbank-Lobbying.
// Alles Öffentliche liegt in M.mp (geht mit dem Takt an alle Browser), Geheimes in M.sec.mp (bleibt auf dem Server).
// Aktionen der Spieler laufen über die Tabelle MP_ACTS – der Worker braucht dafür nur eine einzige Zeile (src/worker.js).
// Kosten sind Anteile am Vermögen mit Untergrenzen für das ×100-Geldniveau (Start 1 Mio €); jede Datei hat ihre Konstanten oben.
import { M, ENV, hook, book, extFlow, availCash, totals, dayStart, r2, fmt, fmtE, DAY } from './engine.js';

export const MP_ACTS = {}; // Aktionsname → (A, body) => Fehlertext | null
export const mpPub = () => M.mp || (M.mp = {});
// Geheime Daten (nur Server): wird nie an den Browser gesendet, weil M.sec abgeschnitten wird
export const mpSec = () => { if (!M.sec) M.sec = {}; return M.sec.mp || (M.sec.mp = {}); };
hook('init', () => { if (!M.mp) M.mp = {}; });

/* ---------- Kleine Helfer ---------- */
export const isPlayer = A => !!A && A.kind !== 'hold';
export const players = () => { const out = []; for (const A of ENV.accounts()) if (isPlayer(A)) out.push(A); return out; };
export const byUid = uid => { const k = String(uid); for (const A of ENV.accounts()) if (String(A.uid) === k) return A; return null; };
export const byName = nm => { const k = String(nm || '').trim().toLowerCase(); if (!k) return null; for (const A of ENV.accounts()) if (isPlayer(A) && String(A.name).toLowerCase() === k) return A; return null; };
// Handelnde Spieler hinter einem Konto (Holdings: der Geschäftsführer)
export const ownerOf = A => A && A.kind === 'hold' ? (ENV.acct ? ENV.acct(A.gf) : byUid(A.gf)) : A;
// Mitglied-Konto einer Gilde anhand der Gilden-ID
export const mx = A => A.mx || (A.mx = { cl: 0, w: { s: 0, c: [], f: 0, fr: 0, ban: 0, d: 0 }, spy: [], intel: null });
// Zahlung ohne Renditewirkung (wie Duelle/Überweisungen): Bargeld ändert sich, Zeitgewichtung bleibt
export const neutral = (A, X, cat, txt) => { A.cash += X; book(A, cat, X, txt); if (A.week) A.week.flow += X; extFlow(A, X); };
// Gebühr / Bußgeld: echter Verlust, fließt in die Reserve der Zentralbank (Senke)
export function charge(A, amt, cat, txt) {
  amt = r2(amt); if (!(amt > 0)) return 0;
  A.cash -= amt; book(A, cat || 'fee', -amt, txt); if (ENV.fee) ENV.fee(amt); return amt;
}
// Kosten: Anteil am Gesamtvermögen, mindestens die Untergrenze (für das ×100-Geldniveau)
export const scaled = (A, frac, floor, cap = Infinity) => r2(Math.min(cap, Math.max(floor, frac * Math.max(0, totals(A).total))));
export const free = A => Math.max(0, availCash(A, null, true));
export const can = (A, amt) => amt <= availCash(A, null, true) + 1e-6;
export const fmtT = t => { const d = new Date(t); return `${String(d.getUTCDate()).padStart(2, '0')}.${String(d.getUTCMonth() + 1).padStart(2, '0')}.`; };
// Tageszähler für Überweisungs-ähnliche Auszahlungen (teilt sich das Limit mit season.js xferSend: A.xf)
export function xfDay(A) { const d = dayStart(M.t); if (!A.xf || A.xf.day !== d) A.xf = { day: d, sum: 0, n: 0 }; return A.xf; }
export const logTo = (list, txt, max = 24) => { list.unshift([M.t, String(txt).slice(0, 200)]); if (list.length > max) list.length = max; };
