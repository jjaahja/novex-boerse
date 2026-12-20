// NOVEX Börse – Akquisitionsfinanzierung durch eine Spielerbank (Phase 2.2).
// Der LBO-Teil eines Übernahmeangebots kam bisher „aus dem Nichts“. Wählt der Bieter eine Spielerbank als Finanzierer (A.acqPref, gesetzt unter
// „Unternehmen“), trägt diese den Kredit: Er steht im Kreditbuch der Bank (Pool k.pl, Risikogewicht 100 %), die Zinsen fließen quartalsweise in ihr
// Ergebnis, bei Insolvenz der Firma schreibt sie den Verlust (LGD) ab. ma.js ruft nur die ENV-Haken auf; Bank-Bilanzlogik bleibt in bank.js.
// Die Forderung folgt co.lend = { uid, nm, amt } und wird nie größer als die Schulden der Firma. Bankfinanzierung greift beim vollständigen Delisting
// (complete() in ma.js); bleibt die Aktie notiert (Mitspieler halten Anteile), läuft der LBO-Teil wie bisher als regulärer Akquisitionskredit.
import { M, ENV, fmt, fmtE, r2, clamp } from './engine.js';
import { BANK, cet1Ratio, rebal } from './bank.js';

export const ACQ = { cet1Min: 0.095, spreadAdd: 0.03, maxShare: 0.25 }; // Mindest-CET1 nach der Kreditvergabe, Zinsaufschlag auf den Kredit-Spread der Bank, Klumpenrisiko (Anteil an der Bilanzsumme je Kredit)
const acct = uid => { const k = String(uid); for (const A of ENV.accounts()) if (String(A.uid) === k) return A; return null; };
const bankAcct = uid => { const B = acct(uid); return B && B.bk && !B.bk.dead ? B : null; };
// Zins der Akquisitionskredite dieser Bank: Leitzins + Kredit-Spread der Bank (Regler) + Aufschlag
export const acqSpread = k => clamp((k.set ? k.set.ls : 0.025) + ACQ.spreadAdd, 0.02, 0.12);
export function acqCanLend(k, amt) {
  if (!k || k.dead) return 'Die Bank existiert nicht mehr.';
  if (k.run) return 'Während eines Bank Runs vergibt die Bank keine neuen Kredite.';
  if (cet1Ratio(Object.assign({}, k, { pl: (k.pl || 0) + amt })) < ACQ.cet1Min) return `Die CET1-Quote fiele unter ${fmt(ACQ.cet1Min * 100, 1)} %.`;
  const bs = k.cbRes + k.gov + k.ig + k.hy + k.mrg + (k.sec || 0) + (k.vl || 0) + (k.pl || 0) + (k.ownV || 0);
  if (amt > ACQ.maxShare * bs) return `Der Kredit wäre mit über ${fmt(ACQ.maxShare * 100, 0)} % der Bilanzsumme ein Klumpenrisiko.`;
  return null;
}
const same = (A, B) => { if (String(A.uid) === String(B.uid)) return true; const g = ENV.group ? ENV.group(A) : [A]; return g.some(x => x === B || String(x.uid) === String(B.uid)); };

// Beim Angebot: Finanzierer wählen (explizit oder gespeicherte Vorliebe). Gibt { uid, nm, spread } oder null (dann anonymer Kreditmarkt) zurück.
ENV.acqPick = (A, x, amt, lenderId) => {
  const id = lenderId !== undefined && lenderId !== null && lenderId !== '' ? String(lenderId) : A.acqPref ? String(A.acqPref) : ''; if (!id) return null;
  const B = bankAcct(id), why = !B ? 'Die Bank gibt es nicht mehr.' : same(A, B) ? 'Die eigene Bank finanziert keine eigenen Übernahmen.' : acqCanLend(B.bk, amt);
  if (why) { ENV.note(A, `Bankfinanzierung für ${x.name} nicht möglich: ${why} Der LBO-Teil kommt vom normalen Kreditmarkt.`, 'dn', 'info'); return null; }
  return { uid: B.uid, nm: B.bk.nm, spread: acqSpread(B.bk) };
};
// Bei der Übernahme: Kredit tatsächlich ausreichen (die Bank kann sich zwischenzeitlich geändert haben)
ENV.acqDraw = (A, x, amt, uid) => {
  const B = bankAcct(uid), why = !B ? 'Die Bank gibt es nicht mehr.' : acqCanLend(B.bk, amt); const k = B && B.bk;
  if (why) { ENV.note(A, `Die Bankzusage für ${x.name} ist hinfällig (${why}) – der LBO-Teil kommt vom normalen Kreditmarkt.`, 'dn', 'info'); if (B) ENV.note(B, `Akquisitionskredit für ${x.name} an ${A.name} nicht ausgereicht: ${why}`, 'dn', 'info'); return null; }
  const sp = acqSpread(k); k.pl = r2((k.pl || 0) + amt); rebal(k); ENV.dirty(B);
  ENV.note(B, `${k.nm} finanziert die Übernahme von ${x.name} durch ${A.name}: Akquisitionskredit ${fmtE(amt, 0)}, Leitzins + ${fmt(sp * 100, 2)} %. CET1-Quote jetzt ${fmt(cet1Ratio(k) * 100, 1)} %. Zinsen kommen quartalsweise, fällt die Firma aus, trägst du den Verlust.`, 'up', 'info');
  ENV.note(A, `${k.nm} finanziert den LBO-Teil von ${x.name} (${fmtE(amt, 0)}, Leitzins + ${fmt(sp * 100, 2)} %).`, 'up', 'info');
  return { uid: B.uid, nm: k.nm, spread: sp };
};
const gain = (k, x) => { k.cet1 += x; k.wk.p += x; };
// Quartalsende der Firma: Zinsen auf die Forderung an die Bank, danach folgt die Forderung den (getilgten) Schulden
ENV.acqSync = (A, co) => {
  const l = co.lend; if (!l) return; const B = bankAcct(l.uid); if (!B) { co.lend = null; return; } const k = B.bk;
  const int = r2(l.amt * (co.rate || 0) / 4); if (int > 0) gain(k, int);
  const now = r2(Math.min(l.amt, co.debt)), dec = r2(l.amt - now);
  if (dec > 0) { k.pl = r2(Math.max(0, (k.pl || 0) - dec)); l.amt = now; ENV.note(B, `${co.name} hat ${fmtE(dec, 0)} des Akquisitionskredits bei ${k.nm} getilgt, Zinsen ${fmtE(int, 0)}.`, 'up', 'info'); }
  if (!(l.amt > 0.01)) co.lend = null;
  rebal(k); ENV.dirty(B);
};
// Börsengang: Die Schulden verschwinden mit der Firma aus dem Depot des Eigentümers – die Bank wird ausgezahlt
ENV.acqRepaid = (A, co) => {
  const l = co.lend; if (!l) return; const B = bankAcct(l.uid); co.lend = null; if (!B) return; const k = B.bk;
  k.pl = r2(Math.max(0, (k.pl || 0) - l.amt)); rebal(k); ENV.note(B, `${co.name} geht an die Börse: Der Akquisitionskredit über ${fmtE(l.amt, 0)} wurde zurückgezahlt.`, 'up', 'info'); ENV.dirty(B);
};
// Insolvenz der Firma: Die Bank schreibt den Ausfall ab (Verlust = Forderung × LGD, der Rest ist Verwertungserlös)
ENV.acqDefault = (A, co) => {
  const l = co.lend; if (!l) return; const B = bankAcct(l.uid); co.lend = null; if (!B) return; const k = B.bk, loss = r2(l.amt * BANK.lgd);
  k.pl = r2(Math.max(0, (k.pl || 0) - l.amt)); k.cet1 -= loss; k.wk.p -= loss; k.rep = clamp((k.rep || 50) - 2, 0, 100); rebal(k);
  ENV.note(B, `Ausfall: ${co.name} (Eigentümer ${A.name}) ist insolvent. ${k.nm} schreibt ${fmtE(loss, 0)} auf den Akquisitionskredit ab (Forderung ${fmtE(l.amt, 0)}). CET1-Quote jetzt ${fmt(cet1Ratio(k) * 100, 1)} %.`, 'dn', 'risk'); ENV.dirty(B);
};

// Vorliebe des Bieters: welche Spielerbank künftige LBO-Teile finanziert ('' = anonymer Kreditmarkt)
export function setAcqPref(A, uid) {
  uid = String(uid || ''); if (!uid) { A.acqPref = ''; ENV.dirty(A); return null; }
  const B = bankAcct(uid); if (!B) return 'Diese Bank gibt es nicht (mehr).'; if (same(A, B)) return 'Die eigene Bank finanziert keine eigenen Übernahmen.';
  A.acqPref = String(B.uid); ENV.note(A, `Übernahmen finanziert künftig ${B.bk.nm} (Leitzins + ${fmt(acqSpread(B.bk) * 100, 2)} %), sofern die Bank zusagen kann.`, 'up', 'info'); ENV.dirty(A); return null;
}
