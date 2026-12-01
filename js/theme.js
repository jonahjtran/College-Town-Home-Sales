/* The light and dark toggle. The theme itself is set by a small script in index.html's head
 * (before the page paints); this file wires up the button, remembers the choice, and tells
 * the map to redraw, since the map colors are chosen in JavaScript.
 */
(function () {
  'use strict';
  var root = document.documentElement;
  var button = document.getElementById('theme-toggle');
  var text = document.getElementById('theme-text');

  function sync() {
    var dark = root.getAttribute('data-theme') === 'dark';
    button.setAttribute('aria-pressed', String(dark));
    button.setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode');
    text.textContent = dark ? 'Light mode' : 'Dark mode';
  }
  button.addEventListener('click', function () {
    var next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    root.setAttribute('data-theme', next);
    try { localStorage.setItem('theme', next); } catch (e) {}
    sync();
    window.dispatchEvent(new Event('themechange'));
  });
  sync();
})();
