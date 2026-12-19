// NOVEX – Cyber Ops: Serverseitige Anti-Cheat-Prüfung für das „Live Breach Override“-Minigame.
// Nur im Worker – Client-Scores werden nie akzeptiert.
import { CYMGC, genChallenge, evalChallenge } from '../public/cyber-sim.js';

export function cyberVerify(sess, body, now) {
  if (!sess || !sess.seed || !sess.t0) return { err: 'Keine aktive Breach-Sitzung.' };
  const wallSec = (now - sess.t0) / 1000;
  if (wallSec > (sess.timeSec || CYMGC.maxSec) + 8) return { err: 'Die Breach-Sitzung ist abgelaufen.', flag: 'timeout' };
  const moves = body && Array.isArray(body.moves) ? body.moves : null;
  if (!moves || !moves.length) return { err: 'Keine Eingaben übermittelt.' };
  if (moves.length > 32) return { err: 'Zu viele Eingaben.', flag: 'spam' };
  const ch = genChallenge(sess.seed, sess.diff || 1);
  const res = evalChallenge(ch, moves);
  if (!res.ok) return { err: res.err, flag: 'invalid' };
  if (res.done && wallSec < CYMGC.minSec) return { err: 'Die Sequenz wurde schneller als menschlich möglich gelöst.', flag: 'zeit' };
  if (res.durSec > wallSec + 1.5) return { err: 'Zeitabweichung zwischen Client und Server.', flag: 'zeit' };
  const bonus = Math.max(0, Math.min(CYMGC.maxBonus, res.bonus));
  return { ok: true, bonus, score: res.score, hits: res.hits, misses: res.misses, traceHits: res.traceHits, done: res.done, wallSec: Math.round(wallSec * 10) / 10 };
}
