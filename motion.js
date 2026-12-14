// Site-wide motion that needs a few lines of script: sections that reveal once as they scroll into view, and photos
// that fade in when they have loaded. Loaded with "defer" on every page.
// Nothing is hidden by the stylesheet: this script hides only what is still below the screen when it runs, then reveals
// it on scroll. If it never runs, or the visitor asked for reduced motion (no "mo" on <html>), every section is there.
(function () {
  var html = document.documentElement; if (!html.classList.contains('mo') || !('IntersectionObserver' in window)) return;
  html.classList.add('mo-ok');
  var below = function (el) { return el.getBoundingClientRect().top > innerHeight * 0.92; };
  // sections on trip, occasion and story pages
  var sections = [].filter.call(document.querySelectorAll('main > .sec, main > .st'), below);
  var seen = function (el) { el.classList.add('is-seen'); };
  var io = new IntersectionObserver(function (entries) { entries.forEach(function (e) { if (e.isIntersecting) { seen(e.target); io.unobserve(e.target); } }); }, { rootMargin: '0px 0px -8% 0px' });
  sections.forEach(function (s) { s.classList.add('rv'); io.observe(s); });
  // a link to a section further down shows it straight away
  addEventListener('hashchange', function () { var t = location.hash && document.querySelector(location.hash); if (t && t.classList.contains('rv')) seen(t); });
  if (location.hash) { var t0 = document.querySelector(location.hash); if (t0 && t0.classList.contains('rv')) seen(t0); }
  // photos below the first screen fade in once loaded
  [].forEach.call(document.querySelectorAll('main img[loading="lazy"]'), function (img) {
    if (img.complete || !below(img)) return; img.classList.add('rv-img');
    var done = function () { img.classList.add('is-loaded'); }; img.addEventListener('load', done); img.addEventListener('error', done);
  });
})();
