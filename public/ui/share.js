// Share-Cards: zeichnet eine Karte (Vermögen, Stufe, Rendite) auf ein Canvas und teilt sie als PNG
// (Web-Share mit Datei, sonst Download). Rein im Browser; enthält nur öffentliche Kennzahlen.
import { S, E, actions } from './store.js';
const { fmt, totals, unitNav, TIERS } = E;
const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
export function drawCard(cv) {
  const A = S.A, T = totals(A), W = cv.width = 1080, H = cv.height = 1080, g = cv.getContext('2d'), f = css('--f') || 'sans-serif', fn = css('--fn') || 'monospace';
  const nav = unitNav(A, T.total) / 100 - 1, tier = TIERS[A.tierMax || A.tier || 0], dark = document.documentElement.dataset.theme === 'dark';
  g.fillStyle = css('--bg') || '#fff'; g.fillRect(0, 0, W, H);
  const gr = g.createLinearGradient(0, 0, W, H); gr.addColorStop(0, css('--acc') || '#0e6b70'); gr.addColorStop(1, css('--sys-mkt') || '#0e6b70'); g.globalAlpha = dark ? 0.35 : 0.14; g.fillStyle = gr; g.fillRect(0, 0, W, H); g.globalAlpha = 1;
  g.strokeStyle = css('--line2'); g.lineWidth = 3; g.strokeRect(40, 40, W - 80, H - 80);
  g.fillStyle = css('--fg'); g.font = `700 44px ${f}`; g.fillText('NOVEX', 90, 130);
  g.fillStyle = css('--fg2'); g.font = `500 34px ${f}`; g.fillText(S.ME.name, 90, 200);
  g.font = `600 30px ${f}`; g.fillStyle = css('--fg2'); g.fillText('NETTOVERMÖGEN', 90, 470);
  const money = (E.fmtMoney || E.fmtE)(T.total, 0); let size = 130; g.fillStyle = css('--fg'); do { g.font = `700 ${size}px ${fn}`; size -= 6; } while (g.measureText(money).width > W - 180 && size > 40);
  g.fillText(money, 90, 600);
  g.font = `600 56px ${fn}`; g.fillStyle = nav >= 0 ? css('--up') : css('--dn'); g.fillText((nav >= 0 ? '+' : '−') + fmt(Math.abs(nav) * 100, 2) + ' % seit Start', 90, 700);
  g.fillStyle = css('--fg'); g.font = `600 44px ${f}`; g.fillText('Stufe: ' + tier.name, 90, 830);
  g.fillStyle = css('--mute'); g.font = `500 28px ${f}`; g.fillText(new Date().toLocaleDateString('de-DE'), 90, 960);
}
export async function shareCard() {
  const cv = document.createElement('canvas'); drawCard(cv);
  const blob = await new Promise(r => cv.toBlob(r, 'image/png')); if (!blob) return;
  const file = new File([blob], 'novex-vermoegen.png', { type: 'image/png' });
  try { if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: 'Mein NOVEX-Depot' }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'novex-vermoegen.png'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  S.toast && S.toast('Karte als Bild gespeichert.', '');
}
actions.sharecard = () => shareCard();
