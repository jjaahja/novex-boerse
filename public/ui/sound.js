// Sounds: opt-in (Standard AUS), reine WebAudio-Töne ohne Dateien. Schalter unter Fortschritt → Darstellung.
// Spielt nur nach einer Nutzeraktion (Browser-Regel) und nie, wenn der Tab im Hintergrund ist.
import { S, actions, lsGet, lsSet } from './store.js';
let ctx = null, on = lsGet('sound', 0) === 1;
const TONES = { // [Frequenz Hz, Dauer s, Verzögerung s]
  click: [[660, 0.04, 0]], up: [[523, 0.09, 0], [784, 0.12, 0.08]], dn: [[392, 0.1, 0], [294, 0.14, 0.09]],
  tier: [[523, 0.12, 0], [659, 0.12, 0.11], [784, 0.12, 0.22], [1047, 0.3, 0.33]], ath: [[784, 0.1, 0], [988, 0.1, 0.09], [1319, 0.25, 0.18]], bad: [[220, 0.2, 0]]
};
export function play(kind) {
  if (!on || document.hidden || !TONES[kind]) return;
  try {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === 'suspended') ctx.resume();
    const t0 = ctx.currentTime;
    for (const [f, d, at] of TONES[kind]) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = f; o.connect(g); g.connect(ctx.destination); g.gain.setValueAtTime(0.0001, t0 + at); g.gain.exponentialRampToValueAtTime(0.12, t0 + at + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t0 + at + d); o.start(t0 + at); o.stop(t0 + at + d + 0.02); }
  } catch { }
}
S.sfx = tone => play(tone === 'tier' ? 'tier' : tone === 'ath' ? 'ath' : tone === 'dn' ? 'dn' : tone === 'up' ? 'up' : 'click');
S.setSound = v => { on = !!v; lsSet('sound', on ? 1 : null); if (on) play('up'); };
S.soundHTML = () => `<div class="setting"><div class="t"><b>Sounds</b><small>Kurze Töne bei Erfolgen, Stufenaufstieg und Meldungen. Standardmäßig aus.</small></div><div class="seg" role="group" aria-label="Sounds">${[['0', 'Aus'], ['1', 'An']].map(([v, l]) => `<button data-a="pref" data-k="sound" data-v="${v}" class="${(on ? '1' : '0') === v ? 'on' : ''}" aria-pressed="${(on ? '1' : '0') === v}">${l}</button>`).join('')}</div></div>`;
