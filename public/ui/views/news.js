// Nachrichten mit Filtern und Terminkalender
import { S, E, esc, actions, changes, $ } from '../store.js';
import { info } from '../glossary.js';
import { newsItem, holdingIds, upcoming } from '../parts.js';
const { fDate, fTime, dayStart, DAY, SECTORS, weekStart } = E;
const CATS = [['all', 'Alle'], ['mine', 'Mein Portfolio'], ['earn', 'Quartalszahlen'], ['politics', 'Politik & Zölle'], ['macro', 'Makro & Zentralbank'], ['ma', 'M&A & Übernahmen']];

export function render() {
  const U = S.UI;
  return `<div class="grid2"><div class="stack" style="gap:16px">
    <div style="display:flex;justify-content:space-between;align-items:flex-end;gap:16px;flex-wrap:wrap"><h1 class="h1">${U.newsView === 'cal' ? 'Termine' : 'Nachrichten'}</h1>
    <div class="seg"><button data-a="nview" data-v="feed" class="${U.newsView === 'feed' ? 'on' : ''}">Nachrichten</button><button data-a="nview" data-v="beam" class="${U.newsView === 'beam' ? 'on' : ''}">Strahl</button><button data-a="nview" data-v="cal" class="${U.newsView === 'cal' ? 'on' : ''}">Kalender</button><button data-go="pulse">Pulse</button></div></div>
    ${U.newsView === 'beam' ? `<p class="lead" style="margin:0">Der Börsentag als Zeitstrahl: oberhalb der Linie stieg der Kurs nach der Meldung, unterhalb fiel er. Je größer der Punkt, desto stärker die Wirkung.</p><label class="small" style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="bm-mine" ${U.beamMine ? 'checked' : ''}> Nur mein Depot</label><div class="beam" id="n-beam" role="list" aria-label="Meldungen mit Kurswirkung heute"></div><div id="n-beamt" class="beamt" aria-live="polite"><span class="fg2">Punkt antippen für die Schlagzeile.</span></div>` : U.newsView === 'feed' ? `<div class="chips" role="tablist">${CATS.map(c => `<button class="chip ${U.newsCat === c[0] ? 'on' : ''}" data-a="ncat" data-v="${c[0]}">${c[1]}</button>`).join('')}</div><div id="n-list"></div>`
      : `<p class="lead" style="margin:0">Was in den nächsten Wochen ansteht. Bereite dein Depot vor: Vor Quartalszahlen und Zinsentscheiden schwanken die Kurse stärker.</p><div id="n-cal"></div>`}
  </div><aside class="stack"><section class="sec"><h2>So liest du die Nachrichten</h2>
    <div class="lines"><div><span>Kursreaktion</span><b><span class="eff up">+2,1 %</span></b></div><div><span>Gerücht ${info('rumor')}</span><b><span class="rumor">unbestätigt</span></b></div><div><span>Politik ${info('polprob')}</span><b><span class="rumor">60 % Wahrscheinlichkeit</span></b></div><div><span>Kürzel antippen</span><b>öffnet den Wert</b></div></div>
    <p class="note" style="margin-top:10px">Fakten bewegen den Kurs sofort. Bei Gerüchten und Gesetzentwürfen ist nur ein Teil eingepreist – je wahrscheinlicher, desto mehr. Kommt es anders, dreht der Kurs.</p></section></aside></div>`;
}
export function update() {
  const U = S.UI;
  if (U.newsView === 'beam') { beam(); return; }
  if (U.newsView === 'feed') {
    const mine = holdingIds(S.A);
    const own = U.newsCat === 'all' || U.newsCat === 'mine' ? (S.A.feed || []) : [];
    const list = own.concat(E.M.news.filter(n => U.newsCat === 'all' ? true : U.newsCat === 'mine' ? (n.ids || [n.id]).some(id => mine.has(id)) : n.cat === U.newsCat || (U.newsCat === 'macro' && n.cat === 'market'))).sort((a, b) => b.t - a.t).slice(0, 80);
    $('#n-list').innerHTML = list.length ? list.map(newsItem).join('') : `<p class="empty">${U.newsCat === 'mine' ? 'Zu deinen Werten gibt es gerade keine Meldungen.' : 'Keine Meldungen in dieser Kategorie.'}</p>`;
  } else {
    const ev = upcoming(35), byDay = new Map();
    for (const e of ev) { const d = dayStart(e.t); if (!byDay.has(d)) byDay.set(d, []); byDay.get(d).push(e); }
    // Tech-Earnings-Wochen markieren (mind. 3 Tech-/Halbleiter-Berichte in einer Woche)
    const weeks = {}; for (const e of ev) if (e.kind === 'Zahlen' && (e.sector === 'tech' || e.sector === 'semi')) { const w = weekStart(e.t); weeks[w] = (weeks[w] || 0) + 1; }
    $('#n-cal').innerHTML = byDay.size ? [...byDay.entries()].map(([d, items]) => {
      const tw = weeks[weekStart(d)] >= 3 && new Date(d).getUTCDay() === 1 ? `<div class="cal-item"><span class="k">Woche</span><b>Tech-Earnings-Woche</b><span class="fg2 small">${weeks[weekStart(d)]} Tech-Konzerne berichten – erhöhte Schwankung erwartet</span></div>` : '';
      return `<div class="cal-day"><div class="d">${fDate(d, true).slice(0, 9)}<small>${d === dayStart(E.M.t) ? 'heute' : ''}</small></div><div>${tw}${items.map(e => `<div class="cal-item"><span class="k">${e.kind === 'Zahlen' ? 'vorbörslich' : e.kind === 'Quartal' ? 'Quartal' : fTime(e.t)}</span><span style="flex:1;min-width:0">${e.id ? `<button class="link" data-go="i-${e.id}">${esc(e.txt)}</button>` : `<b style="font-weight:500">${esc(e.txt)}</b>`}${e.sub ? `<br><span class="small fg2">${esc(e.sub)}</span>` : ''}</span>${e.mine && e.id ? '<span class="tag">im Depot</span>' : ''}</div>`).join('')}</div></div>`;
    }).join('') : '<p class="empty">Keine Termine in den nächsten Wochen.</p>';
  }
}
// Wirkungsstrahl: Meldungen von heute (bzw. vom letzten Handelstag) mit Kurswirkung. Neu gezeichnet nur, wenn neue Meldungen dazukommen.
const OPEN = 8, CLOSE = 22; let beamKey = '';
function beam() {
  const box = $('#n-beam'); if (!box) return;
  const mine = holdingIds(S.A), last = E.M.news.find(n => n.eff !== null && n.eff !== undefined), d0 = last ? dayStart(last.t) : dayStart(E.M.t);
  const L = E.M.news.filter(n => n.t >= d0 && n.eff !== null && n.eff !== undefined && isFinite(n.eff) && Math.abs(n.eff) >= 0.002).slice(0, 60);
  const key = d0 + ':' + (L[0] ? L[0].n : 0) + ':' + L.length + ':' + box.clientWidth; if (key === beamKey && box.firstChild) return; beamKey = key;
  const hr = t => { const h = new Date(t).getUTCHours() + new Date(t).getUTCMinutes() / 60, b = (t - dayStart(t)) / 3600000; return isFinite(b) ? b : h; };
  box.innerHTML = '<div class="axis"></div>' + (L.length ? L.map(n => { const e = n.eff, ids = n.ids || (n.id ? [n.id] : []), my = ids.some(id => mine.has(id)), z = Math.min(26, 10 + Math.abs(e) * 260), x = Math.max(2, Math.min(98, (hr(n.t) - OPEN) / (CLOSE - OPEN) * 100)), y = Math.max(14, Math.min(86, 50 - Math.sign(e) * Math.min(36, 8 + Math.abs(e) * 600)));
    return `<button class="bub ${e >= 0 ? 'up' : 'dn'}${S.UI.beamMine && !my ? ' dim' : ''}" role="listitem" data-a="nbub" data-n="${n.n}" data-mine="${my ? 1 : 0}" style="left:${x.toFixed(1)}%;top:${y.toFixed(1)}%;width:${z.toFixed(0)}px;height:${z.toFixed(0)}px" aria-label="${fTime(n.t)}: ${esc(n.txt)}, ${(e >= 0 ? '+' : '−') + (Math.abs(e) * 100).toFixed(1).replace('.', ',')} %"></button>`; }).join('') : '<p class="empty" style="position:relative;margin:48px 0;text-align:center">Heute noch keine Meldungen mit Kurswirkung.</p>')
    + '<span class="bt bt-l">08:00</span><span class="bt bt-m">15:00</span><span class="bt bt-r">22:00</span>';
}
actions.nbub = el => { const n = E.M.news.find(z => z.n === +el.dataset.n); if (!n) return; el.parentElement.querySelectorAll('.bub.sel').forEach(b => b.classList.remove('sel')); el.classList.add('sel');
  const ids = (n.ids || (n.id ? [n.id] : [])).filter(id => E.M.inst[id]);
  $('#n-beamt').innerHTML = `<span class="num fg2">${fTime(n.t)}</span> <b>${esc(n.txt)}</b> <span class="eff ${n.eff >= 0 ? 'up' : 'dn'}">${(n.eff >= 0 ? '+' : '−') + (Math.abs(n.eff) * 100).toFixed(1).replace('.', ',')} %</span>${ids.length ? `<div class="tags" style="margin-top:6px">${ids.map(id => `<button class="tag" data-go="i-${id}">${esc(id)}</button>`).join('')}</div>` : ''}`; };
changes['bm-mine'] = el => { S.UI.beamMine = el.checked; document.querySelectorAll('#n-beam .bub').forEach(b => b.classList.toggle('dim', el.checked && b.dataset.mine !== '1')); };
actions.nview = el => { S.UI.newsView = el.dataset.v; beamKey = ''; S.rebuild(); };
actions.ncat = el => { S.UI.newsCat = el.dataset.v; el.parentElement.querySelectorAll('.chip').forEach(b => b.classList.toggle('on', b === el)); update(); };
