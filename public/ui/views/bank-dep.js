// Bank-Tabs „Kunden & Sicherung“ und „Lizenzen & Aufsicht“ (Hausbank-Modell, Einlagensicherung, Lizenzen, Leasing, Anleihen, LCR).
import { S, E, esc, sc, parseNum, act, actions, inputs, $ } from '../store.js';
import { TAB_HTML, TAB_UPD, TABS } from './bank.js';
const { fmt, fmtE, fmtBig, fDate } = E;
const pct = (v, d = 1) => fmt(v * 100, d) + ' %', big = v => Math.abs(v) >= 1e6 ? fmtBig(v) + ' €' : fmtE(v, 0);
const D = () => E.M.ds, put = (id, h) => { const el = $('#' + id); if (el && el.__h !== h) { el.innerHTML = h; el.__h = h; } };
TABS.splice(5, 0, ['dep', 'Kunden & Sicherung'], ['lic', 'Lizenzen & Aufsicht']);

/* ---------- Kunden & Sicherung ---------- */
TAB_HTML.dep = () => `<div class="grid2"><div class="stack" style="gap:0"><section class="sec" style="border-top:0"><h2>Deine Kunden</h2><div id="bd-cust"></div></section>
  <section class="sec"><h2>Banken im Vergleich</h2><div id="bd-cmp"></div></section></div>
  <aside class="stack"><section class="sec" style="border-top:0;padding-top:0"><h2>Einlagensicherungsfonds</h2><div id="bd-fund"></div></section>
  <section class="sec"><h2>So funktioniert's</h2><p class="note">Spieler und Startups wählen eine Hausbank. Ihr Guthaben ist dort Einlage und steht in deiner Bilanz (Kundeneinlagen). Du zahlst den Einlagenzins (Regler „Einlagenzins“) und eine Umlage in den Fonds. Fällst du aus, entschädigt der Fonds Kunden bis zur Grenze; darüber verlieren sie. Bei einem Bank Run gilt Auszahlungsstopp für nicht gesicherte Beträge.</p></section></aside></div>`;
TAB_UPD.dep = b => {
  const d = D(); if (!d) return; const me = 'u' + S.A.uid, g = d.bk[me], r = E.rates(b), mine = d.bk[me] || {};
  put('bd-cust', `${b.run ? `<div class="alert"><div class="t"><b>Bank Run – Auszahlungsstopp aktiv</b>Deine Kunden wurden gewarnt; nicht gesicherte Beträge sind gesperrt, bis sich die Lage beruhigt.</div></div>` : ''}<div class="lines"><div><span>Kundeneinlagen (Hausbank-Kunden)</span><b>${big(b.cust || 0)}</b></div><div><span>Kunden (Konten + Startups)</span><b>${b.cn || 0}</b></div><div><span>Übrige Einlagen (anonyme Kundschaft)</span><b>${big(b.dep)}</b></div>
    <div><span>Einlagenzins für Kunden</span><b>${pct(r.dep, 2)}</b></div><div><span>Ertrag aus Kundeneinlagen (kumuliert)</span><b class="up">${big(b.depInc || 0)}</b></div><div><span>Umlage in den Fonds (kumuliert)</span><b class="dn">${big(b.levy || 0)}</b></div>
    <div><span>Zahlungsverkehrs-Erträge</span><b>${b.lic && b.lic.pay ? big(b.payInc || 0) : 'ohne Lizenz nein'}</b></div></div>`);
  put('bd-fund', `<div class="lines"><div><span>Fondsstand</span><b class="${d.fund < 0 ? 'dn' : ''}">${big(d.fund)}</b></div><div><span>Zielgröße (2 % der gesicherten Einlagen)</span><b>${big(d.cov * 0.02)}</b></div><div><span>Sicherungsgrenze je Kunde</span><b>${fmtE(d.lim, 0)}</b></div><div><span>Medianvermögen</span><b>${d.med ? big(d.med) : '–'}</b></div><div><span>Gesicherte Einlagen gesamt</span><b>${big(d.cov)}</b></div></div>
    <div class="meter"><i style="width:${Math.max(0, Math.min(100, d.cov ? d.fund / (d.cov * 0.02) * 50 : 100))}%"></i></div>
    ${(d.ev || []).length ? `<h3 class="small" style="margin:12px 0 4px">Letzte Bankpleiten</h3><div class="lines">${d.ev.map(e => `<div><span>${esc(e.nm)} <span class="small fg2">${fDate(e.t)} · ${e.n} Kunden · Quote ${fmt(e.rho * 100, 0)} %</span></span><b>Fonds ${big(e.paid)} · Verlust ${big(e.lost)}</b></div>`).join('')}</div>` : '<p class="note">Bisher musste der Fonds nicht eingreifen.</p>'}`);
  put('bd-cmp', `<div class="lines">${Object.entries(d.bk).sort((a, b2) => b2[1].c - a[1].c).map(([id, x]) => `<div><span>${id === me ? '<b>Du: </b>' : ''}${esc(x.nm)} <span class="small fg2">${x.npc ? 'KI-Bank' : 'Spielerbank'} · Rating ${x.rt} · CET1 ${pct(x.r)} · Zins ${pct(x.cr, 2)}${x.gt ? ' · <span class="dn">Auszahlungsstopp</span>' : x.run ? ' · <span class="dn">Bank Run</span>' : ''}</span></span><b>${big(x.c)}</b></div>`).join('')}</div>`);
};

/* ---------- Lizenzen & Aufsicht ---------- */
const SU = () => S.UI.bks || (S.UI.bks = { fee: 0.8, ls: null });
TAB_HTML.lic = () => `<div class="grid2"><div class="stack" style="gap:0"><section class="sec" style="border-top:0"><h2>Lizenzen</h2><div id="bl-lic"></div></section>
  <section class="sec"><h2>Leasing</h2><div id="bl-lease"></div></section></div>
  <aside class="stack"><section class="sec" style="border-top:0;padding-top:0"><h2>Aufsicht (LCR & Stresstest)</h2><div id="bl-sup"></div></section>
  <section class="sec"><h2>Anleihen-Platzierung</h2><div id="bl-bond"></div></section></aside></div>`;
TAB_UPD.lic = b => {
  const L = E.licOf(b), rk = E.rankIdx(b);
  put('bl-lic', `<div class="rows">${Object.entries(E.BLIC).map(([k, x]) => { const h = L[k], need = rk < x.rank;
    return `<div class="rrow" style="grid-template-columns:1fr auto"><span><b>${x.nm}</b> ${h ? `<span class="small up">erteilt${h.gf ? ' (Bestandsschutz)' : ''}</span>` : ''}<br><span class="small fg2">${x.desc} Kosten ${pct(x.fee)} des Kernkapitals, bindet ${fmt(x.rw * 100, 0)} % des Kernkapitals an Risikoaktiva, Unterhalt ${pct(x.up, 2)} p. a. · ab Rang ${E.RANKS[x.rank].nm}</span></span>
      ${h ? `<button class="btn sm ghost" data-a="bklic" data-v="${k}" data-d="1">Zurückgeben</button>` : `<button class="btn sm" data-a="bklic" data-v="${k}" ${need ? `disabled title="Ab Rang ${E.RANKS[x.rank].nm}"` : ''}>Beantragen</button>`}</div>`; }).join('')}</div>`);
  const ls = SU().ls ?? (b.lsT || 0), lim = E.LEASE.cap;
  put('bl-lease', rk < E.LEASE.rank ? `<p class="note">Leasing gibt es ab dem Rang ${E.RANKS[E.LEASE.rank].nm}.</p>` : `<div class="lines"><div><span>Leasing-Bestand (Bilanz)</span><b>${big(b.lease || 0)}</b></div><div><span>Ertrag nach Ausfällen (kumuliert)</span><b class="${sc(b.leaseInc || 0)}">${big(b.leaseInc || 0)}</b></div></div>
    <label class="vsl"><span>Zielvolumen</span><input type="range" id="bl-ls" min="0" max="${lim}" step="0.05" value="${ls}"><b id="bl-ls-v">${fmt(ls, 2)} × Kernkapital</b></label><div class="btns"><button class="btn sm" data-a="bklease">Übernehmen</button></div>
    <p class="note">Leasing bringt Leitzins + 3,2 % Marge, trägt aber Restwert-Verluste (steigen in der Rezession) und bindet 75 % Risikogewicht.</p>`);
  const s = b.sup || {}, l = E.lcr(b);
  put('bl-sup', `<div class="lines"><div><span>Liquiditätsquote (LCR, Minimum 100 %)</span><b class="${l < 1 ? 'dn' : 'up'}">${fmt(l * 100, 0)} %</b></div><div><span>Letzter Aufsichts-Stresstest</span><b class="${s.last ? (s.pass ? 'up' : 'dn') : ''}">${s.last ? `${s.pass ? 'bestanden' : 'durchgefallen'} · CET1 ${pct(s.res || 0)} (${fDate(s.last)})` : 'noch keiner'}</b></div><div><span>Nächster Test fällig</span><b class="${s.next && s.next < E.M.t ? 'dn' : ''}">${s.next ? fDate(s.next) : '–'}</b></div></div>
    ${b.nogrow ? '<div class="alert"><div class="t"><b>Aufsichtsauflage</b>Keine neuen Kredite und keine Ausschüttungen, bis LCR und Stresstest wieder stimmen.</div></div>' : ''}
    <div class="btns"><button class="btn sm" data-a="bksup" ${s.retry > E.M.t ? 'disabled' : ''}>Stresstest durchführen</button></div><p class="note">Alle 4 Wochen ist ein Stresstest Pflicht (Kosten 0,05 % des Kernkapitals). Überfällig = Bußgeld und Ruf −5; durchgefallen = Kreditstopp.</p>`);
  const bm = (D() && D().bm.list) || [], me = 'u' + S.A.uid, has = !!L.ib;
  put('bl-bond', !has ? '<p class="note">Anleihen-Platzierungen gehören zur Lizenz „Konsortialführung“.</p>' : bm.length ? bm.map(d => { const mine = d.bids.find(q => q.b === me);
    return `<div class="dxc" style="margin-bottom:8px"><div class="dxh"><b>Anleihe ${esc(d.nm)}</b><span class="sp"></span><span class="small fg2">Abschluss ${fDate(d.close)}</span></div><span class="small fg2">Volumen ${big(d.raise)} · ${d.bids.length} Gebot${d.bids.length === 1 ? '' : 'e'}</span>${mine ? `<span class="small">Dein Gebot: ${fmt(mine.fee * 100, 2)} %</span>` : ''}
      <div class="pcrow"><label class="ptog">Gebühr <input class="inp" style="width:70px" id="blb-${d.id}" inputmode="decimal" value="${fmt(SU().fee, 1)}"> %</label><button class="btn sm" data-a="bkbp" data-v="${d.id}">Bieten</button></div></div>`; }).join('') : '<p class="note">Gerade keine Anleihe zu platzieren (etwa alle 2–4 Wochen).</p>');
};
inputs['bl-ls'] = el => { SU().ls = +el.value; const v = $('#bl-ls-v'); if (v) v.textContent = `${fmt(+el.value, 2)} × Kernkapital`; };
actions.bklic = el => { const k = el.dataset.v, drop = !!el.dataset.d, x = E.BLIC[k];
  act({ type: 'blic', k, drop }); };
actions.bklease = () => act({ type: 'blease', x: SU().ls ?? 0 });
actions.bksup = () => act({ type: 'bsup' });
actions.bkbp = el => { const id = el.dataset.v, fee = parseNum(($('#blb-' + id) || {}).value || '0,8'); SU().fee = fee; act({ type: 'bpbid', id, fee: fee / 100 }); };
