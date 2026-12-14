/* Marks the tab for the section being read. Plain links still work without it. */
(function () {
  var links = Array.prototype.slice.call(document.querySelectorAll('.site-nav a[href^="#"]'));
  if (!links.length || !('IntersectionObserver' in window)) return;
  var targets = links.map(function (a) { return document.getElementById(a.getAttribute('href').slice(1)); });
  function mark(i) {
    links.forEach(function (a, j) {
      if (j === i) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
    });
    if (links[i]) {
      var box = links[i].parentNode;
      var l = links[i].offsetLeft, w = links[i].offsetWidth;
      if (l < box.scrollLeft || l + w > box.scrollLeft + box.clientWidth) box.scrollLeft = l - 16;
    }
  }
  function update() {
    var line = 120, cur = 0;
    targets.forEach(function (t, i) { if (t && t.getBoundingClientRect().top <= line) cur = i; });
    mark(cur);
  }
  var tick = false;
  window.addEventListener('scroll', function () {
    if (tick) return;
    tick = true;
    requestAnimationFrame(function () { tick = false; update(); });
  }, { passive: true });
  window.addEventListener('resize', update);
  update();
})();
