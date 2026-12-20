// NOVEX – Cyber Ops: Live Breach Override Minigame-Overlay (deterministisch, serverseitig validiert).
import { S, E, esc, post, actions, toast, refresh } from './store.js';

let box = null, sess = null, moves = [], step = 0, t0 = 0, timer = null, busy = false;

function close() {
  clearInterval(timer); timer = null;
  if (box) { box.remove(); box = null; }
  S.mgOpen = false; sess = null; moves = []; step = 0; busy = false;
  refresh();
}

function renderGrid() {
  if (!box || !sess) return;
  const ch = sess.ch, traceSet = new Set(ch.traces), doneSet = new Set(ch.targets.slice(0, step));
  const nextIdx = step < ch.targets.length ? ch.targets[step] : -1;
  const seqEl = box.querySelector('#cymg-seq');
  if (seqEl) {
    seqEl.innerHTML = ch.targets.map((idx, i) => `<span class="${i < step ? 'ok' : i === step ? 'on' : ''}">${ch.codes[idx]}</span>`).join('');
  }
  const gridEl = box.querySelector('#cymg-grid');
  if (gridEl) {
    let html = '';
    for (let i = 0; i < ch.n * ch.n; i++) {
      const cls = doneSet.has(i) ? 'done' : i === nextIdx ? 'next' : traceSet.has(i) ? 'trc' : ch.targets.includes(i) ? 'tgt' : '';
      html += `<button class="cy-node ${cls}" data-idx="${i}" ${busy ? 'disabled' : ''}>${ch.codes[i]}</button>`;
    }
    gridEl.innerHTML = html;
  }
}

async function finish() {
  if (busy || !sess) return;
  busy = true; clearInterval(timer); timer = null;
  const st = box && box.querySelector('#cymg-st');
  if (st) st.textContent = 'Server prüft Sequenz & führt Operation aus …';
  const r = await post('/api/cy', { op: 'end', sid: sess.sid, moves });
  const d = r.data || {};
  if (d.acct) S.A = E.normalizeAccount(d.acct);
  if (d.ins) S.ins = d.ins;
  if (d.bank) S.BANK = d.bank;
  for (const n of d.notes || []) toast(n.msg, n.tone);
  if (!d.ok) {
    if (st) st.textContent = d.error || 'Breach fehlgeschlagen.';
    toast(d.error || 'Breach fehlgeschlagen.', 'dn');
    setTimeout(close, 1400);
    return;
  }
  const mg = d.mg || {}, res = d.res || {};
  const bonusPct = Math.round((mg.bonus || 0) * 100);
  const msg = res.trap
    ? 'Honeypot-Falle ausgelöst! Operation gestoppt.'
    : res.success
      ? `Erfolg (+${bonusPct} % Override-Bonus): ${res.inc ? res.inc.txt : ''}`
      : `Abgewehrt (+${bonusPct} % Override-Bonus reichte nicht): ${res.inc ? res.inc.txt : ''}`;
  toast(msg, res.success ? 'up' : 'dn');
  if (st) st.textContent = msg;
  setTimeout(close, 1600);
}

export async function openBreach(params) {
  if (box || S.spy) return;
  const r = await post('/api/cy', Object.assign({ op: 'start' }, params));
  const d = r.data || {};
  if (!d.ok || !d.ch) { toast(d.error || 'Breach konnte nicht gestartet werden.', 'dn'); return; }
  sess = d; moves = []; step = 0; t0 = performance.now(); busy = false;
  S.mgOpen = true;

  box = document.createElement('div');
  box.className = 'mg-scrim';
  box.innerHTML = `<div class="mg" role="dialog" aria-modal="true" aria-label="Live Breach Override" style="max-width:620px;max-height:660px">
    <div class="mg-hd">
      <div><b>Live Breach Override</b><small>Klicke die Ziel-Hex-Knoten in Reihenfolge — meide rote Trace-Knoten (max. +16 % Bonus).</small></div>
      <div style="display:flex;align-items:center;gap:10px"><b id="cymg-t" style="font-family:var(--fn)">${d.ch.timeSec}s</b><button class="btn sm ghost" id="cymg-x">Abbrechen</button></div>
    </div>
    <div class="stack" style="padding:16px;gap:14px;overflow:auto">
      <div class="cy-seq" id="cymg-seq"></div>
      <div class="cy-mg-grid" id="cymg-grid"></div>
      <p class="small fg2" id="cymg-st" style="text-align:center;margin:0">Sequenz aktiv — präzise und zügig klicken.</p>
    </div>
  </div>`;
  document.body.appendChild(box);
  renderGrid();

  box.querySelector('#cymg-x').addEventListener('click', close);
  box.querySelector('#cymg-grid').addEventListener('click', ev => {
    const btn = ev.target.closest('button[data-idx]');
    if (!btn || busy || !sess) return;
    const idx = Number(btn.dataset.idx);
    const tMs = Math.max(0, Math.round(performance.now() - t0));
    moves.push([tMs, idx]);
    if (idx === sess.ch.targets[step]) {
      step++;
      renderGrid();
      if (step >= sess.ch.targets.length) finish();
    } else {
      btn.style.transform = 'scale(.92)';
      setTimeout(() => { if (btn) btn.style.transform = ''; }, 140);
    }
  });

  timer = setInterval(() => {
    if (!sess || !box) return;
    const left = Math.max(0, sess.ch.timeSec - (performance.now() - t0) / 1000);
    const el = box.querySelector('#cymg-t');
    if (el) el.textContent = left.toFixed(1) + 's';
    if (left <= 0) finish();
  }, 100);
}

actions.cymgopen = el => {
  const ui = S.UI.cy || {};
  openBreach({ tgt: ui.tgt || '', kind: ui.op || 'TECH_STEAL', zd: ui.zd, frameUid: ui.frameUid || 0, idem: 'mg_' + Date.now() });
};
