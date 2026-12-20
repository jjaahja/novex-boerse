// Läuft blockierend im <head> (vor dem ersten Zeichnen), damit kein Hell/Dunkel-Aufblitzen entsteht.
// Setzt NUR Attribute am <html>-Element; die Logik zum Umschalten steht in theme.js.
// data-theme = immer aufgelöst ('light' | 'dark'), data-contrast="hi", data-oled="1", data-fs="115|130", data-season="0..3"
(function () {
  var d = document.documentElement, g = function (k) { try { return localStorage.getItem('novex-' + k); } catch (e) { return null; } };
  var m = g('theme'), dark = m === 'dark' || (m !== 'light' && window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches);
  d.setAttribute('data-theme', dark ? 'dark' : 'light');
  if (g('contrast') === '1') d.setAttribute('data-contrast', 'hi');
  if (g('oled') === '1') d.setAttribute('data-oled', '1');
  var fs = g('fs'); if (fs === '115' || fs === '130') d.setAttribute('data-fs', fs);
  var se = g('seasonlook'), si = g('seasonidx'); if (se === '1' && si !== null) d.setAttribute('data-season', si);
  if (g('calm') === '1') d.setAttribute('data-calm', '1');
})();
