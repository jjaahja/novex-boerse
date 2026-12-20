// NOVEX – Cyber Ops View: War Room, Talent Market, My Squads, Operations & Targets, Defense & Forensics, Event Feed.
import { S, E, $, esc, act, actions, changes, refresh } from '../store.js';

const {
  fmt, fmtE, fmtBig, fTime, clamp,
  CY_LIMITS, CY_TIERS, CY_ROLES, CY_TRAITS, CY_INFRA, CY_OPS, CY_OP_ORDER,
  cyState, cyAcct, cyMaxZeroDays, cyMaxCompute, cyTechProfile, cySquadStats,
  cyDefenseFactor, cyTargets, cyQuoteOp
} = E;

const SUBS = [
  ['war', 'War Room'],
  ['mkt', 'Talent Market'],
  ['sq', 'My Squads'],
  ['ops', 'Operations'],
  ['def', 'Defense & Forensik'],
  ['ev', 'Event Feed']
];

function ui() {
  if (!S.UI.cy) S.UI.cy = { sub: 'war', flt: 'all', op: 'TECH_STEAL', tgt: 's:MVDA', zd: 1, frameUid: '' };
  return S.UI.cy;
}

const statBar = (lbl, v) => `<div class="cy-bar"><span>${lbl}</span><i><b style="width:${clamp(v || 0, 0, 100)}%"></b></i><b>${v || 0}</b></div>`;
const tierBadge = t => `<span class="cy-badge t-${esc(t)}">${esc((CY_TIERS[t] && CY_TIERS[t].badge) || t)}</span>`;
const timeLeft = until => {
  const ms = Math.max(0, (until || 0) - E.M.t);
  const h = Math.floor(ms / 3600000), m = Math.floor((ms % 3600000) / 60000);
  return h > 0 ? `${h} h ${m} m` : `${m} m`;
};

function renderHeader(A, c, red, blue) {
  const C = cyState();
  const maxC = cyMaxCompute(A), maxZ = cyMaxZeroDays(A);
  const heatTone = c.heat >= CY_LIMITS.heatFineAt ? 'dn' : c.heat >= 40 ? 'warn' : '';
  const evBanner = C.ev ? `<div class="cy-card hi"><div class="cy-top"><b>World-Event: ${esc(C.ev.name)}</b><span class="cy-badge">noch ${timeLeft(C.ev.until)}</span></div><span class="small fg2">${esc(C.ev.desc)}</span></div>` : '';
  const freezeBar = c.freezeUntil > E.M.t ? `<div class="cy-card dn"><b>Operations-Stopp durch Aufsicht</b><span class="small">Aktive Sperre noch ${timeLeft(c.freezeUntil)}.</span></div>` : '';
  return `<div class="stack" style="gap:12px">
    <div style="display:flex;justify-content:space-between;align-items:baseline;gap:12px;flex-wrap:wrap">
      <div><h1 class="h1">Cyber Ops</h1><p class="lead">Hacker-Teams, Talent-Recruiting, Industriespionage &amp; Defense — rein fiktionale High-Stakes-Simulation.</p></div>
      <div class="seg">${SUBS.map(([k, l]) => `<button data-a="cysub" data-v="${k}" class="${ui().sub === k ? 'on' : ''}">${l}</button>`).join('')}</div>
    </div>
    ${freezeBar}${evBanner}
    <div class="kv">
      <div><span>Red Team Power</span><b>${red.atk} (${red.count}/${CY_LIMITS.maxSquadSize})</b></div>
      <div><span>Blue Team Defense</span><b>${Math.round(cyDefenseFactor(blue.def) * 100)} % (${blue.count}/${CY_LIMITS.maxSquadSize})</b></div>
      <div><span>Compute</span><b>${Math.round(c.compute)} / ${maxC}</b></div>
      <div><span>Zero-Days · Blueprints</span><b>${c.inv.zd || 0}/${maxZ} · ${c.inv.bp.length}</b></div>
      <div><span>Heat (Aufsicht)</span><b class="${heatTone}">${Math.round(c.heat)} / ${CY_LIMITS.heatCap}</b></div>
      <div><span>Tech-/AI-Bonus</span><b>+${Math.round((red.tech.offenseMult - 1) * 100)} % (${esc(red.tech.source)})</b></div>
    </div>
  </div>`;
}

function renderWarRoom(A, c, red, blue) {
  const ransoms = (c.rd || []).map(r => `<div class="cy-card dn">
    <div class="cy-top"><b>Ransomware-Alarm: ${esc(r.tgtNm)}</b><span class="cy-badge">Frist ${timeLeft(r.until)}</span></div>
    <p class="small" style="margin:0">Forderung: <b>${fmtE(r.demand, 0)}</b>${c.inv.ins ? ` (Versicherung deckt ${Math.round(CY_LIMITS.insCoverRatio * 100)} %)` : ''} · Spur: ${esc(r.fromNm)}</p>
    <div class="btns">
      <button class="btn sm" data-a="cyransom" data-id="${esc(r.id)}" data-c="pay">Zahlen</button>
      <button class="btn sm ghost" data-a="cyransom" data-id="${esc(r.id)}" data-c="negotiate">Verhandeln</button>
      <button class="btn sm ghost" data-a="cyransom" data-id="${esc(r.id)}" data-c="rebuild">Rebuild (kein Cash)</button>
    </div>
  </div>`).join('');

  const poaches = (c.pr || []).map(p => `<div class="cy-card warn">
    <div class="cy-top"><b>Abwerbeversuch: ${esc(p.opNm)}</b><span class="cy-badge">${timeLeft(p.until)}</span></div>
    <p class="small" style="margin:0">${esc(p.fromNm)} bietet <b>${fmtE(p.offer, 0)}</b>. Kontere mit Retention-Bonus oder nimm die Ablöse an.</p>
    <div class="btns">
      <button class="btn sm" data-a="cycounter" data-id="${esc(p.id)}" data-r="1">Kontern (behalten)</button>
      <button class="btn sm ghost" data-a="cycounter" data-id="${esc(p.id)}" data-r="0">Ziehen lassen</button>
    </div>
  </div>`).join('');

  const bps = c.inv.bp.length ? `<div class="cy-card">
    <div class="cy-top"><b>Gestohlene Blueprints (${c.inv.bp.length})</b><span class="small fg2">Nächster: ${esc(c.inv.bp[0].src)} (×${fmt(c.inv.bp[0].mult || 1, 2)})</span></div>
    <div class="btns">
      <button class="btn sm" data-a="cybp" data-m="apply">In eigenes Startup einbauen</button>
      <button class="btn sm ghost" data-a="cybp" data-m="sell">Auf Schwarzmarkt verkaufen (+8 Heat)</button>
    </div>
  </div>` : '';

  const syns = [...red.syns, ...blue.syns];
  const hist = (c.hist || []).slice(0, 6).map(h => `<div class="r noav" style="cursor:default">
    <span><span class="nm" style="display:block">${esc(CY_OPS[h.kind] ? CY_OPS[h.kind].short : h.kind)} → ${esc(h.tgtNm)}</span><span class="sub" style="display:block">${esc(h.txt)}</span></span>
    <span class="cy-badge">${h.trap ? 'TRAP' : h.ok ? 'HIT' : 'BLOCK'}</span>
    <span class="val"><small class="fg2">${fTime(h.t)}</small></span>
  </div>`).join('');

  return `<div class="stack" style="gap:16px">
    ${ransoms}${poaches}${bps}
    <div class="cy-grid">
      <div class="cy-card">
        <b>Tech- &amp; AI-Status</b>
        <span class="small fg2">Tech-Level: <b>${red.tech.techLevel}/100</b> · ${red.tech.isAi ? 'AI-/Tech-Sektor-Vorteil aktiv (+18 %)' : 'Kein AI-Sektor — über Kapital, Zero-Days &amp; Talente ausgleichbar'}</span>
        <span class="small fg2">Trade-off: Ziel-Attraktivität ×${fmt(red.tech.targetValueMult, 2)} · Gehälter/Tag: ${fmtE(red.upkeepDay, 0)}</span>
      </div>
      <div class="cy-card">
        <b>Aktive Squad-Synergien (${syns.length})</b>
        ${syns.length ? syns.map(s => `<span class="small"><b>${esc(s.name)}</b> — ${esc(s.desc)}</span>`).join('') : '<span class="small fg2">Kombiniere Rollen im Red/Blue Team (z. B. Exploit + Exfil oder Social + Infra).</span>'}
      </div>
      <div class="cy-card">
        <b>Aufsicht &amp; Statistik</b>
        <span class="small fg2">Operationen: ${c.stats.ops || 0} (${c.stats.wins || 0} erfolgreich) · Blueprints: ${c.stats.stolen || 0}</span>
        <span class="small fg2">Schwellen: Bußgeld ab ${CY_LIMITS.heatFineAt} · Short-Clawback ab ${CY_LIMITS.heatClawbackAt} · Freeze ab ${CY_LIMITS.heatFreezeAt}</span>
      </div>
    </div>
    <section class="sec"><h2>Letzte eigene Operationen</h2>${hist || '<p class="small fg2">Noch keine Operationen ausgeführt. Rekrutiere im Talent Market und starte unter Operations.</p>'}</section>
  </div>`;
}

function renderTalentMarket(A, c, red) {
  const C = cyState();
  const cards = (C.market || []).map(o => {
    const role = CY_ROLES[o.role] || { name: o.role, short: o.role };
    const tr = o.tr ? CY_TRAITS[o.tr] : null;
    const aiSyn = (o.role === 'ai' || o.tr === 'ai_whisperer') && red.tech.isAi ? `<span class="cy-badge t-principal">+AI-Synergie</span>` : '';
    return `<div class="cy-card">
      <div class="cy-top"><div><b>${esc(o.name)}</b> <small class="fg2">@${esc(o.handle)}</small></div>${tierBadge(o.tier)}</div>
      <div class="cy-top"><span class="small fg2">${esc(role.name)}</span>${aiSyn}</div>
      <div class="cy-bars">${statBar('ATK', o.st.atk)}${statBar('DEF', o.st.def)}${statBar('STL', o.st.stealth)}${statBar('IMP', o.st.impact)}</div>
      ${tr ? `<span class="small"><b>${esc(tr.name)}:</b> <span class="fg2">${esc(tr.desc)}</span></span>` : ''}
      <div class="cy-top" style="margin-top:auto;padding-top:6px;border-top:1px solid var(--line)">
        <span class="small"><b>${fmtE(o.price, 0)}</b> <span class="fg2">· ${fmtE(o.upkeep, 0)}/T</span></span>
        <button class="btn sm" data-a="cybuy" data-id="${esc(o.id)}" ${c.ops.length >= CY_LIMITS.maxOperatives ? 'disabled' : ''}>Rekrutieren</button>
      </div>
    </div>`;
  }).join('');

  const pmkt = (C.pmkt || []).map(l => `<div class="cy-card">
    <div class="cy-top"><b>${esc(l.op.name)}</b>${tierBadge(l.op.tier)}</div>
    <span class="small fg2">${esc(CY_ROLES[l.op.role].name)} · Lvl ${l.op.lvl || 1} · Verkäufer: ${esc(l.seller)}</span>
    <div class="cy-top"><b>${fmtE(l.price, 0)}</b><button class="btn sm ghost" data-a="cybuyl" data-lid="${esc(l.lid)}">${l.uid === A.uid ? 'Zurückziehen' : 'Kaufen'}</button></div>
  </div>`).join('');

  return `<div class="stack" style="gap:18px">
    <div class="cy-top"><span class="small fg2">Team: <b>${c.ops.length}/${CY_LIMITS.maxOperatives}</b> · Nächste Markt-Rotation in ${timeLeft(C.rotAt)}</span></div>
    <div class="cy-grid">${cards || '<p class="small fg2">Aktuell keine freien Spezialisten gelistet.</p>'}</div>
    ${pmkt ? `<section class="sec"><h2>Spieler-Transfermarkt</h2><div class="cy-grid">${pmkt}</div></section>` : ''}
  </div>`;
}

function renderSquads(A, c) {
  const ops = c.ops.map(o => {
    const role = CY_ROLES[o.role] || { name: o.role };
    const tr = o.tr ? CY_TRAITS[o.tr] : null;
    return `<div class="cy-card">
      <div class="cy-top"><div><b>${esc(o.name)}</b> <small class="fg2">Lvl ${o.lvl || 1}</small></div>${tierBadge(o.tier)}</div>
      <span class="small fg2">${esc(role.name)} · Loyalty <b class="${o.loy < CY_LIMITS.poachMaxLoyalty ? 'dn' : ''}">${o.loy} %</b> · ${fmtE(o.upkeep, 0)}/Tag</span>
      <div class="cy-bars">${statBar('ATK', o.st.atk)}${statBar('DEF', o.st.def)}${statBar('STL', o.st.stealth)}${statBar('IMP', o.st.impact)}</div>
      ${tr ? `<span class="small fg2">Perk: <b>${esc(tr.name)}</b></span>` : ''}
      <div class="seg" style="align-self:flex-start">
        <button data-a="cysq" data-id="${esc(o.id)}" data-sq="red" class="${o.sq === 'red' ? 'on' : ''}">Red</button>
        <button data-a="cysq" data-id="${esc(o.id)}" data-sq="blue" class="${o.sq === 'blue' ? 'on' : ''}">Blue</button>
        <button data-a="cysq" data-id="${esc(o.id)}" data-sq="bench" class="${o.sq === 'bench' ? 'on' : ''}">Bank</button>
      </div>
      <div class="cy-top">
        <button class="btn xs ghost" data-a="cylist" data-id="${esc(o.id)}" data-p="${Math.round(o.price * 0.9)}">Transfer listen</button>
        <button class="btn xs ghost dn" data-a="cyfire" data-id="${esc(o.id)}">Entlassen</button>
      </div>
    </div>`;
  }).join('');

  const infra = Object.values(CY_INFRA).map(d => {
    const lvl = (c.inv.infra && c.inv.infra[d.id]) || 0, nextCost = d.cost[lvl];
    return `<div class="cy-card">
      <div class="cy-top"><b>${esc(d.name)}</b><span class="cy-badge">Stufe ${lvl}/${d.max}</span></div>
      <span class="small fg2">${esc(d.desc)}</span>
      <div class="cy-top">
        <span class="small">${lvl < d.max ? fmtE(nextCost, 0) : 'Maximalstufe'}</span>
        <button class="btn sm ghost" data-a="cyup" data-k="${esc(d.id)}" ${lvl >= d.max ? 'disabled' : ''}>Ausbauen</button>
      </div>
    </div>`;
  }).join('');

  return `<div class="stack" style="gap:18px">
    <section class="sec"><h2>Deine Operatives (${c.ops.length}/${CY_LIMITS.maxOperatives})</h2><div class="cy-grid">${ops || '<p class="small fg2">Noch keine Spezialisten im Team — schau im Talent Market vorbei.</p>'}</div></section>
    <section class="sec">
      <div class="sh"><span>Infrastruktur &amp; Arsenal</span><span class="sp"></span><button class="btn sm" data-a="cyup" data-k="buy_zd">Zero-Day kaufen (${fmtE(CY_LIMITS.zdMarketPrice, 0)})</button></div>
      <div class="cy-grid">${infra}</div>
    </section>
  </div>`;
}

function renderOperations(A) {
  const U = ui();
  const targets = cyTargets(A);
  const filtered = targets.filter(t => {
    if (U.flt === 'ai') return t.isAi;
    if (U.flt === 'bank') return t.isBank;
    if (U.flt === 'pvp') return !t.npc;
    return true;
  }).slice(0, 36);

  if (!targets.some(t => t.key === U.tgt) && filtered.length) U.tgt = filtered[0].key;
  const q = cyQuoteOp(A, { tgt: U.tgt, kind: U.op, zd: U.zd, frameUid: U.frameUid });

  const opBtns = CY_OP_ORDER.map(k => `<button class="chip ${U.op === k ? 'on' : ''}" data-a="cyop" data-v="${k}">${esc(CY_OPS[k].short)}</button>`).join('');
  const tgtRows = filtered.map(t => `<button class="r noav ${U.tgt === t.key ? 'tone-up' : ''}" data-a="cytgt" data-v="${esc(t.key)}">
    <span><span class="nm" style="display:block">${esc(t.name)}</span><span class="sub" style="display:block">Tech ${t.techLevel} · Def ${t.def}${t.isAi ? ' · AI-Target (×1,45)' : ''}${t.shielded ? ` · Shield (${timeLeft(t.shieldUntil)})` : ''}</span></span>
    <span class="cy-badge">${t.npc ? 'NPC' : 'PvP'}</span>
    <span class="val"><b>${t.id || (t.isBank ? 'BANK' : 'SU')}</b></span>
  </button>`).join('');

  const rivals = (S.BOARD || []).filter(r => r.name !== S.ME.name).slice(0, 15);
  const frameSel = U.op === 'FALSE_FLAG' ? `<label class="field"><span>Sündenbock (False Flag)</span><select class="inp" id="cy-frame"><option value="">Automatisch / Unbekannt</option>${rivals.map((r, i) => `<option value="${i + 1}" ${String(U.frameUid) === String(i + 1) ? 'selected' : ''}>${esc(r.name)}</option>`).join('')}</select></label>` : '';

  const preflight = q.op ? `<div class="cy-card hi side-sticky">
    <div class="cy-top"><b>Pre-Flight Summary</b><span class="cy-badge">${esc(q.op.short)}</span></div>
    <span class="small fg2">Ziel: <b>${esc(q.target.name)}</b></span>
    <span class="small fg2">${esc(q.op.desc)}</span>
    ${frameSel}
    <div class="cy-break">
      <div><span>Basis-Chance</span><b>${q.factors.base} %</b></div>
      <div><span>Red Team &amp; Synergien</span><b class="up">+${q.factors.squad} %</b></div>
      <div><span>AI-/Tech-Vorteil</span><b class="up">+${q.factors.ai} %</b></div>
      <div><span>Zero-Days (${q.zd})</span><b class="up">+${q.factors.zd} %</b></div>
      ${q.factors.bank ? `<div><span>Ex-Quant Bank-Bonus</span><b class="up">+${q.factors.bank} %</b></div>` : ''}
      ${q.factors.event ? `<div><span>World-Event</span><b class="${q.factors.event >= 0 ? 'up' : 'dn'}">${q.factors.event >= 0 ? '+' : ''}${q.factors.event} %</b></div>` : ''}
      <div><span>Ziel-Defense (Sättigung)</span><b class="dn">${q.factors.defense} %</b></div>
      <div style="border-top:1px solid var(--line2);padding-top:4px;margin-top:2px"><b>Erfolgschance (Auto)</b><b>${Math.round(q.odds * 100)} %</b></div>
    </div>
    <div class="kv">
      <div><span>Kosten</span><b>${fmtE(q.cost, 0)} · ${q.compute} C · ${q.zd} ZD</b></div>
      <div><span>Erwarteter Impact</span><b>${fmt(q.estImpact * 100, 1)} %</b></div>
      <div><span>Geschätzter Heat</span><b class="${q.shortConflict.conflict ? 'dn' : ''}">+${q.estHeat}</b></div>
      <div><span>Honeypot-Risiko</span><b>${q.trapRisk} %</b></div>
    </div>
    ${q.shortConflict.conflict ? `<div class="cy-card dn" style="padding:10px"><b class="small">Short-Konflikt erkannt!</b><span class="small">Du hältst Short-/Put-Exposure (${fmtE(q.shortConflict.exposure, 0)}) auf dieses Ziel — Heat ×${q.shortConflict.heatMult} &amp; SEC-Clawback-Risiko!</span></div>` : ''}
    ${q.error ? `<p class="err small" style="margin:0">${esc(q.error)}</p>` : ''}
    <div class="btns">
      <button class="btn sm" data-a="cylaunch" ${q.error ? 'disabled' : ''}>Auto-Execute</button>
      <button class="btn sm ghost" data-a="cymgopen" ${q.error ? 'disabled' : ''}>Live Breach Override (+16 %)</button>
    </div>
  </div>` : `<div class="cy-card"><p class="small fg2">${esc(q.error || 'Wähle ein Ziel.')}</p></div>`;

  return `<div class="stack" style="gap:14px">
    <div class="chips">${opBtns}</div>
    <div class="grid2">
      <div class="stack">
        <div class="chips">
          ${[['all', 'Alle Ziele'], ['ai', 'AI & Tech'], ['bank', 'Banken'], ['pvp', 'Spieler (PvP)']].map(([k, l]) => `<button class="chip ${U.flt === k ? 'on' : ''}" data-a="cyflt" data-v="${k}">${l}</button>`).join('')}
        </div>
        <div class="rows">${tgtRows || '<p class="small fg2">Keine Ziele in diesem Filter.</p>'}</div>
      </div>
      <div>${preflight}</div>
    </div>
  </div>`;
}

function renderDefense(A, c, blue) {
  const C = cyState();
  const bountyDef = Math.min(CY_LIMITS.bountyMaxDef, ((c.inv.bounty || 0) / CY_LIMITS.bountyDivisor) * 3);
  const log = (C.log || []).slice(0, 14).map(l => `<div class="r noav" style="cursor:default">
    <span><span class="nm" style="display:block">${esc(l.tgtNm)} · ${esc(CY_OPS[l.kind] ? CY_OPS[l.kind].short : l.kind)}</span><span class="sub" style="display:block">${esc(l.txt)} · Spur: ${esc(l.by || 'Unbekannt')}</span></span>
    <span></span>
    <span class="val">${l.canForensic && !l.forensicDone ? `<button class="btn xs ghost" data-a="cyforensic" data-id="${esc(l.id)}">Forensik (${fmtE(CY_LIMITS.forensicCost, 0)})</button>` : `<span class="cy-badge">${l.forensicDone ? 'GEKLÄRT' : 'LOG'}</span>`}</span>
  </div>`).join('');

  return `<div class="stack" style="gap:16px">
    <div class="cy-grid">
      <div class="cy-card">
        <b>Blue Team &amp; Firewall</b>
        <span class="small fg2">Effektive Defense: <b>${Math.round(cyDefenseFactor(blue.def + bountyDef) * 100)} %</b> (Diminishing Returns)</span>
        <span class="small fg2">Honeypot-Falle: <b>${Math.round(blue.trapChance * 100)} %</b> · SIEM/IDS: St. ${c.inv.infra.siem_ids || 0}</span>
      </div>
      <div class="cy-card">
        <div class="cy-top"><b>Bug-Bounty-Programm</b><span class="cy-badge">+${Math.round(bountyDef)} Def</span></div>
        <span class="small fg2">Budget: <b>${fmtE(c.inv.bounty || 0, 0)}</b> — senkt gegnerische Chancen &amp; stärkt Pulse-Ruf.</span>
        <div class="btns">
          <button class="btn xs ghost" data-a="cybounty" data-v="0">Aus</button>
          <button class="btn xs ghost" data-a="cybounty" data-v="${E.cyMoney(5000)}">${fmtBig(E.cyMoney(5000))} €</button>
          <button class="btn xs ghost" data-a="cybounty" data-v="${E.cyMoney(15000)}">${fmtBig(E.cyMoney(15000))} €</button>
        </div>
      </div>
      <div class="cy-card">
        <div class="cy-top"><b>Cyber-Versicherung</b><span class="cy-badge">${c.inv.ins ? 'AKTIV' : 'AUS'}</span></div>
        <span class="small fg2">Prämie ${fmtE(CY_LIMITS.insPremiumDay, 0)}/Tag · deckt ${Math.round(CY_LIMITS.insCoverRatio * 100)} % bei Bank- &amp; Ransomware-Schäden.</span>
        <button class="btn sm ghost" data-a="cyins" data-v="${c.inv.ins ? 0 : 1}">${c.inv.ins ? 'Police kündigen' : 'Versicherung aktivieren'}</button>
      </div>
    </div>
    <section class="sec"><h2>Forensik &amp; False-Flag-Aufklärung</h2><div class="rows">${log || '<p class="small fg2">Keine aktuellen Vorfälle im Protokoll.</p>'}</div></section>
  </div>`;
}

function renderEvents() {
  const C = cyState();
  const rows = (C.log || []).map(l => `<div class="r noav" style="cursor:default">
    <span><span class="nm" style="display:block">${esc(l.tgtNm)} — ${esc(CY_OPS[l.kind] ? CY_OPS[l.kind].name : l.kind)}</span><span class="sub" style="display:block">${esc(l.txt)} · Attribution: ${esc(l.by || 'Unbekannt')}</span></span>
    <span class="cy-badge">${l.trap ? 'HONEYPOT' : l.ok ? 'BREACH' : 'BLOCKED'}</span>
    <span class="val"><small class="fg2">${fTime(l.t)}</small></span>
  </div>`).join('');
  return `<div class="stack" style="gap:14px"><section class="sec"><h2>Globaler Cyber-Incident-Feed</h2><div class="rows">${rows || '<p class="small fg2">Noch keine gemeldeten Cyber-Vorfälle.</p>'}</div></section></div>`;
}

export function render() { return '<div id="cy-root" class="stack" style="gap:18px"></div>'; }
export function update() {
  const root = $('#cy-root'); if (!root || !S.A) return;
  const A = S.A, c = cyAcct(A), red = cySquadStats(A, 'red'), blue = cySquadStats(A, 'blue');
  const sub = ui().sub;
  const body = sub === 'mkt' ? renderTalentMarket(A, c, red)
    : sub === 'sq' ? renderSquads(A, c)
    : sub === 'ops' ? renderOperations(A)
    : sub === 'def' ? renderDefense(A, c, blue)
    : sub === 'ev' ? renderEvents()
    : renderWarRoom(A, c, red, blue);
  root.innerHTML = renderHeader(A, c, red, blue) + body;
}

/* ---------- Interaktionen ---------- */
actions.cysub = el => { ui().sub = el.dataset.v; update(); };
actions.cyflt = el => { ui().flt = el.dataset.v; update(); };
actions.cyop = el => { ui().op = el.dataset.v; update(); };
actions.cytgt = el => { ui().tgt = el.dataset.v; update(); };
changes['cy-frame'] = el => { ui().frameUid = el.value; update(); };

actions.cybuy = el => act({ type: 'cybuy', id: el.dataset.id, idem: 'buy_' + el.dataset.id + '_' + Date.now() });
actions.cyfire = el => act({ type: 'cyfire', id: el.dataset.id });
actions.cysq = el => act({ type: 'cysq', id: el.dataset.id, sq: el.dataset.sq });
actions.cylist = el => act({ type: 'cylist', id: el.dataset.id, price: Number(el.dataset.p) });
actions.cybuyl = el => act({ type: 'cybuyl', lid: el.dataset.lid, idem: 'buyl_' + el.dataset.lid });
actions.cycounter = el => act({ type: 'cycounter', id: el.dataset.id, retain: el.dataset.r === '1' });
actions.cyup = el => act({ type: 'cyup', k: el.dataset.k, idem: 'up_' + el.dataset.k + '_' + Date.now() });
actions.cybounty = el => act({ type: 'cybounty', amt: Number(el.dataset.v) });
actions.cyins = el => act({ type: 'cyins', on: el.dataset.v === '1' });
actions.cybp = el => act({ type: 'cybp', mode: el.dataset.m, idem: 'bp_' + Date.now() });
actions.cylaunch = () => {
  const U = ui();
  act({ type: 'cylaunch', tgt: U.tgt, kind: U.op, zd: U.zd, frameUid: U.frameUid || 0, idem: 'op_' + Date.now() });
};
actions.cyransom = el => act({ type: 'cyransom', id: el.dataset.id, choice: el.dataset.c });
actions.cyforensic = el => act({ type: 'cyforensic', incId: el.dataset.id });
