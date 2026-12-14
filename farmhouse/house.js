// The house page: the floor plan and the photo lightbox. Everything works without it (the plan, the list and the
// photos are all on the page); this only adds the tapping.
(function () {
  // ---- the plan: tapping a room or its number highlights it and shows its photo and line; the list does the same
  var wrap = document.querySelector('[data-plan]');
  if (wrap) {
    var svg = wrap.querySelector('svg'), panel = wrap.querySelector('[data-panel]'), buttons = wrap.querySelectorAll('.lay__key button');
    var pick = function (n, from) {
      svg.querySelectorAll('.is-on').forEach(function (e) { e.classList.remove('is-on'); });
      svg.querySelectorAll('[data-n="' + n + '"]').forEach(function (e) { e.classList.add('is-on'); });
      var b = null; buttons.forEach(function (x) { var on = x.dataset.n === String(n); x.setAttribute('aria-pressed', on); if (on) b = x; });
      if (!b) return;
      var img = panel.querySelector('img');
      if (b.dataset.img) { img.src = b.dataset.img; img.alt = b.dataset.alt || ''; img.hidden = false; } else { img.hidden = true; img.removeAttribute('src'); }
      panel.querySelector('h3').textContent = n + '. ' + b.querySelector('span').textContent;
      panel.querySelector('p').textContent = b.dataset.line;
      panel.hidden = false; wrap.dataset.picked = n;
      // on a phone the panel is below the plan (tapped the plan) or the plan is above the list (tapped the list): bring the other into view
      if (matchMedia('(max-width: 899px)').matches) (from === 'list' ? wrap.querySelector('.lay__plan') : panel).scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: from === 'list' ? 'start' : 'nearest' });
    };
    svg.querySelectorAll('[data-n]').forEach(function (g) {
      g.setAttribute('tabindex', g.closest('.nums') ? '0' : '-1'); if (g.closest('.nums')) { g.setAttribute('role', 'button'); g.setAttribute('aria-label', 'Show number ' + g.dataset.n); }
      g.addEventListener('click', function () { pick(g.dataset.n, 'plan'); });
      g.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(g.dataset.n, 'plan'); } });
    });
    buttons.forEach(function (b) { b.addEventListener('click', function () { pick(b.dataset.n, 'list'); }); });
    var full = document.querySelector('[data-full-dialog]'), open = wrap.querySelector('[data-full]');
    if (full && open && full.showModal) open.addEventListener('click', function () { full.showModal(); var sc = full.querySelector('.lay__scroll'); sc.scrollLeft = (sc.scrollWidth - sc.clientWidth) / 2; }); else if (open) open.hidden = true;
    if (full) full.addEventListener('click', function (e) { if (e.target === full) full.close(); });
  }
  // ---- photos: tap one to see it large; arrows and swipes move through its group
  var lb = document.querySelector('[data-lightbox]');
  if (lb && lb.showModal) {
    var set = [], at = 0, big = lb.querySelector('img'), cap = lb.querySelector('figcaption');
    var show = function (i) { at = (i + set.length) % set.length; var b = set[at]; big.src = b.dataset.lb; big.alt = b.querySelector('img').alt; cap.textContent = b.closest('figure').querySelector('figcaption').textContent + ' (' + (at + 1) + ' of ' + set.length + ')'; };
    document.querySelectorAll('[data-lb]').forEach(function (b) { b.addEventListener('click', function () { set = [].slice.call(b.closest('[data-gallery]').querySelectorAll('[data-lb]')); show(set.indexOf(b)); lb.showModal(); }); });
    lb.querySelector('[data-prev]').addEventListener('click', function () { show(at - 1); });
    lb.querySelector('[data-next]').addEventListener('click', function () { show(at + 1); });
    lb.addEventListener('keydown', function (e) { if (e.key === 'ArrowLeft') show(at - 1); if (e.key === 'ArrowRight') show(at + 1); });
    lb.addEventListener('click', function (e) { if (e.target === lb) lb.close(); });
    var x0 = null; lb.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; }, { passive: true });
    lb.addEventListener('touchend', function (e) { if (x0 == null) return; var dx = e.changedTouches[0].clientX - x0; x0 = null; if (Math.abs(dx) > 50) show(at + (dx < 0 ? 1 : -1)); }, { passive: true });
  }
})();
