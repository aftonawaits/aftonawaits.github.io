// The home page's planner band: the middle line shows one event at a time. Inlined into the home page by build-static.mjs
// (comments and line breaks are stripped, so every statement ends with a semicolon and comments sit on their own lines).
// Without this script, or with reduced motion, the static sentence stays. Screen readers always get the static sentence.
(function () {
  var band = document.querySelector('.wk'), rot = band && band.querySelector('.wk__rot'), pre = band && band.querySelector('.wk__pre'), btn = band && band.querySelector('.wk__pp'), slides, mq;
  if (!rot || !btn || !window.IntersectionObserver) return;
  try { slides = JSON.parse(rot.dataset.slides); mq = matchMedia('(prefers-reduced-motion: reduce)'); } catch (e) { return; }
  if (!slides || slides.length < 2 || mq.matches) return;
  var SHOW = 5000, LOOPS = 2, i = 0, shown = 0, timer = 0, userPaused = false, done = false, seen = false, hover = false, focus = false, cur;
  // a slide: an unseen copy of the fixed words (so the text wraps as if it followed them), then the parts with a dot between
  var el = function (cls, text) { var s = document.createElement('span'); s.className = cls; s.textContent = text; return s; };
  var make = function (n, cls) { var s = el('wk__slide' + (cls ? ' ' + cls : ''), ''); s.dataset.i = n; s.appendChild(el('wk__ghost', rot.dataset.pre || ''));
    slides[n].forEach(function (t, k) { if (k) { s.appendChild(el('wk__sep', '\u00b7')); s.appendChild(document.createTextNode('\u200b')); } s.appendChild(document.createTextNode(t)); }); return s; };
  var running = function () { return seen && !userPaused && !done && !hover && !focus && !document.hidden; };
  var label = function () { var on = !userPaused && !done; btn.setAttribute('aria-label', on ? 'Pause events' : 'Play events'); btn.classList.toggle('is-paused', !on); };
  var go = function (n) {
    var old = cur; i = n; cur = make(i, 'is-in'); rot.appendChild(cur);
    // reading the size makes the browser register the starting position before the move begins
    void cur.offsetWidth; cur.classList.remove('is-in');
    if (old) { old.classList.add('is-out'); setTimeout(function () { old.remove(); }, 700); }
  };
  var tick = function () {
    timer = 0; shown += 1;
    if (shown >= slides.length * LOOPS) { done = true; go(0); label(); return; }
    go((i + 1) % slides.length); sync();
  };
  var sync = function () { clearTimeout(timer); timer = running() ? setTimeout(tick, SHOW) : 0; };
  var off = function () { clearTimeout(timer); band.classList.remove('wk--on'); rot.hidden = true; btn.hidden = true; if (pre) pre.hidden = true; done = true; };
  cur = make(0); rot.appendChild(cur); rot.hidden = false; btn.hidden = false; if (pre) pre.hidden = false; band.classList.add('wk--on');
  btn.addEventListener('click', function () {
    if (done) { done = false; shown = 0; userPaused = false; } else userPaused = !userPaused;
    // pressing Play from the keyboard plays even though the button has focus
    if (!userPaused) focus = false;
    label(); sync();
  });
  band.addEventListener('mouseenter', function () { hover = true; sync(); });
  band.addEventListener('mouseleave', function () { hover = false; sync(); });
  band.addEventListener('focusin', function (e) { var k = false; try { k = e.target.matches(':focus-visible'); } catch (x) { k = true; } if (k) { focus = true; sync(); } });
  band.addEventListener('focusout', function () { focus = false; sync(); });
  document.addEventListener('visibilitychange', sync);
  new IntersectionObserver(function (es) { seen = es[es.length - 1].isIntersecting; sync(); }, { threshold: 0.6 }).observe(band);
  var quiet = function () { if (mq.matches) off(); };
  if (mq.addEventListener) mq.addEventListener('change', quiet); else if (mq.addListener) mq.addListener(quiet);
})();
