// The calendar's filters. The page is complete without this script (every listing is in the HTML); it adds the date
// range, the category chips, "More", the picks, the map and the links that remember a view.
(function () {
  var root = document.querySelector('.wo'); if (!root) return;
  var $ = function (s, r) { return (r || root).querySelector(s); }, $$ = function (s, r) { return [].slice.call((r || root).querySelectorAll(s)); };
  var iso = function (d) { return d.toISOString().slice(0, 10); }, add = function (day, n) { var x = new Date(day + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return iso(x); };
  var today = new Date().toLocaleDateString('en-CA', { timeZone: 'America/New_York' }); if (today < root.dataset.today) today = root.dataset.today;
  var horizon = root.dataset.horizon, fixed = root.dataset.fixed ? root.dataset.fixed.split(',') : null;
  var weekend = function (skip) { var w = new Date(today + 'T12:00:00Z').getUTCDay(), fri = add(today, w === 0 ? -2 : w === 6 ? -1 : 5 - w); fri = add(fri, 7 * (skip || 0)); return [fri < today ? today : fri, add(fri, 2)]; };
  var q = new URLSearchParams(location.search);
  var S = { when: fixed ? 'fixed' : ({ weekend: 1, next: 1, 30: 1, dates: 1 }[q.get('when')] ? q.get('when') : 'weekend'), from: q.get('from') || '', to: q.get('to') || '', cats: new Set((q.get('cat') || '').split(',').filter(Boolean)), flags: new Set((q.get('f') || '').split(',').filter(Boolean)), view: q.get('view') === 'map' ? 'map' : 'list' };
  var range = function () { if (fixed) return [fixed[0] < today ? today : fixed[0], fixed[1]]; if (S.when === 'next') return weekend(1); if (S.when === '30') return [today, add(today, 30)]; if (S.when === 'dates' && S.from && S.to && S.from <= S.to) return [S.from < today ? today : S.from, S.to]; if (S.when === 'dates') return [today, horizon]; return weekend(0); };
  var rows = $$('.days .ev'), dayEls = $$('.day'), subs = $$('[data-sub]'), chips = $$('[data-cat]'), flags = $$('[data-flag]'), ongoing = $$('.ongoing li'), cards = $$('.fc');
  var okFlags = function (el) { var d = el.dataset; if (S.flags.has('free') && !('free' in d)) return false; if (S.flags.has('near') && !(+d.mins <= 15)) return false; if (S.flags.has('kid') && !('kid' in d)) return false; if (S.flags.has('eve') && !('eve' in d)) return false; return true; };
  var okCats = function (el) { if (!S.cats.size) return true; return (el.dataset.cats || '').split(' ').some(function (c) { return S.cats.has(c); }); };
  var inRange = function (el, r) { var a = el.dataset.day, b = el.dataset.through || a; return a <= r[1] && b >= r[0]; };
  var fmt = function (d) { return new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }); };

  var apply = function (push) { var r = range(), n = 0, per = {}, any = 0;
    rows.forEach(function (el) { var inR = inRange(el, r), f = inR && okFlags(el); if (inR) any++; if (f) (el.dataset.cats || '').split(' ').forEach(function (c) { per[c] = (per[c] || 0) + 1; }); var show = f && okCats(el); el.hidden = !show; if (show) n++; });
    ongoing.forEach(function (el) { var inR = inRange(el, r), f = inR && okFlags(el) && !S.flags.has('eve'); if (inR) any++; if (f) (el.dataset.cats || '').split(' ').forEach(function (c) { per[c] = (per[c] || 0) + 1; }); var show = f && okCats(el); el.hidden = !show; if (show) n++; });
    var og = $('[data-ongoing]'); if (og) og.hidden = !ongoing.some(function (el) { return !el.hidden; });
    dayEls.forEach(function (d) { d.hidden = !$$('.ev', d).some(function (el) { return !el.hidden; }); });
    subs.forEach(function (s) { var x = s.nextElementSibling, live = false; while (x && !x.hasAttribute('data-sub')) { if (!x.hidden) live = true; x = x.nextElementSibling; } s.hidden = !live; });
    chips.forEach(function (c) { var k = per[c.dataset.cat] || 0, on = S.cats.has(c.dataset.cat); $('[data-n]', c).textContent = k; c.setAttribute('aria-pressed', on ? 'true' : 'false'); c.disabled = !k && !on; });
    flags.forEach(function (c) { c.setAttribute('aria-pressed', S.flags.has(c.dataset.flag) ? 'true' : 'false'); });
    var mn = $('[data-more-n]'); if (mn) { mn.hidden = !S.flags.size; mn.textContent = S.flags.size; }
    // picks: only for a week or less; the owners' picks first, then whatever matches the filters
    var pk = $('[data-picks]'), shown = 0, week = (Date.parse(r[1]) - Date.parse(r[0])) / 864e5 <= 7;
    cards.sort(function (a, b) { return ('pick' in b.dataset) - ('pick' in a.dataset); }).forEach(function (c) { var ok = week && shown < 3 && inRange(c, r) && okFlags(c) && okCats(c); c.hidden = !ok; if (ok) shown++; }); if (pk) pk.hidden = !shown;
    $('[data-count]').textContent = n + (n === 1 ? ' event' : ' events') + (fixed ? '' : ' · ' + (r[0] === r[1] ? fmt(r[0]) : fmt(r[0]) + ' to ' + fmt(r[1])));
    $('[data-empty="filters"]').hidden = !(n === 0 && any > 0); $('[data-empty="range"]').hidden = !(n === 0 && any === 0);
    $$('[data-when]').forEach(function (b) { var on = b.dataset.when === S.when; b.setAttribute('aria-selected', on ? 'true' : 'false'); b.tabIndex = on ? 0 : -1; });
    var dp = $('[data-dates]'); if (dp) { dp.hidden = S.when !== 'dates'; $('[data-from]', dp).value = S.from; $('[data-to]', dp).value = S.to; }
    $$('[data-view]').forEach(function (b) { if (b.hasAttribute('aria-pressed')) b.setAttribute('aria-pressed', b.dataset.view === S.view ? 'true' : 'false'); });
    // the house card asks about the dates on screen (a weekend or picked dates; never a 30-day span)
    var bk = document.querySelector('[data-book-dates]'); if (bk && window.aaBookLink) { var nights = (Date.parse(r[1]) - Date.parse(r[0])) / 864e5; bk.href = !fixed && S.when !== '30' && nights >= 1 && nights <= 14 ? window.aaBookLink(r[0], r[1]) : window.aaBookLink(); }
    if (push !== false) { var p = new URLSearchParams(); if (!fixed && S.when !== 'weekend') p.set('when', S.when); if (S.when === 'dates' && S.from) { p.set('from', S.from); p.set('to', S.to); } if (S.cats.size) p.set('cat', Array.from(S.cats).join(',')); if (S.flags.size) p.set('f', Array.from(S.flags).join(',')); if (S.view === 'map') p.set('view', 'map'); var s = p.toString(); history.replaceState(null, '', location.pathname + (s ? '?' + s : '')); }
    size(); if (S.view === 'map') drawPins(); };
  var bar = $('[data-when-bar]'), size = function () { document.documentElement.style.setProperty('--when-h', bar.offsetHeight + 'px'); }; addEventListener('resize', size);

  root.addEventListener('click', function (e) { var t = e.target.closest('button'); if (!t) return;
    if (t.dataset.when) { S.when = t.dataset.when; return apply(); }
    if (t.dataset.cat) { S.cats.has(t.dataset.cat) ? S.cats.delete(t.dataset.cat) : S.cats.add(t.dataset.cat); return apply(); }
    if (t.dataset.flag) { S.flags.has(t.dataset.flag) ? S.flags.delete(t.dataset.flag) : S.flags.add(t.dataset.flag); return apply(); }
    if ('more' in t.dataset) { var p = $('#more-panel'); p.hidden = !p.hidden; t.setAttribute('aria-expanded', p.hidden ? 'false' : 'true'); return; }
    if ('clear' in t.dataset) { S.cats.clear(); S.flags.clear(); return apply(); }
    if (t.dataset.go) { S.when = t.dataset.go; S.cats.clear(); S.flags.clear(); return apply(); }
    if (t.dataset.view) { S.view = t.dataset.view; setView(); return apply(); } });
  document.addEventListener('click', function (e) { var p = $('#more-panel'); if (p && !p.hidden && !e.target.closest('.more')) { p.hidden = true; $('[data-more]').setAttribute('aria-expanded', 'false'); }
    var a = e.target.closest('[data-ics]'); if (a) { if (window.aaTrack) window.aaTrack('ics_subscribe', { page_type: 'calendar' }); if (/iPhone|iPad|Macintosh/.test(navigator.userAgent)) { e.preventDefault(); location.href = a.href.replace(/^https?:/, 'webcal:'); } } });
  var seg = $('.seg'); if (seg) seg.addEventListener('keydown', function (e) { var b = $$('[data-when]'), i = b.indexOf(document.activeElement); if (i < 0 || (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft')) return; e.preventDefault(); var n = b[(i + (e.key === 'ArrowRight' ? 1 : b.length - 1)) % b.length]; n.focus(); S.when = n.dataset.when; apply(); });
  $$('[data-from], [data-to]').forEach(function (i) { i.addEventListener('change', function () { S.from = $('[data-from]').value; S.to = $('[data-to]').value; if (S.from && (!S.to || S.to < S.from)) S.to = add(S.from, 2) > horizon ? horizon : add(S.from, 2); apply(); }); });
  var form = document.querySelector('[data-email-form]'); if (form) form.addEventListener('submit', function (e) { e.preventDefault(); fetch(form.action, { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' } }).then(function (r) { if (!r.ok) throw 0; form.querySelector('.wl2__row').hidden = true; form.querySelector('.wl2__done').hidden = false; if (window.aaTrack) window.aaTrack('email_signup', { list: 'this-weekend' }); }).catch(function () { form.submit(); }); });

  // ---- the map: loaded only when asked for ----
  var map, pins = [], lib;
  var setView = function () { var on = S.view === 'map'; root.classList.toggle('is-map', on); $('[data-map]').hidden = !on; if (on) loadMap(); };
  var loadMap = function () { if (map) return map.resize(); if (lib) return; lib = 1;
    var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = '/plan/vendor/maplibre-gl.css'; document.head.appendChild(l);
    var s = document.createElement('script'); s.src = '/plan/vendor/maplibre-gl.js'; s.onload = function () { var h = root.dataset.house.split(',');
      map = new maplibregl.Map({ container: 'wo-map', style: 'https://tiles.openfreemap.org/styles/bright', center: [+h[1], +h[0]], zoom: 10, minZoom: 8, maxZoom: 16, attributionControl: { compact: true } });
      map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
      var el = document.createElement('div'); el.className = 'pin pin--house'; el.title = 'The house (approximate)'; new maplibregl.Marker({ element: el }).setLngLat([+h[1], +h[0]]).addTo(map); drawPins(); }; document.head.appendChild(s); };
  var drawPins = function () { if (!map) return; pins.forEach(function (p) { p.m.remove(); }); pins = []; var by = {};
    rows.concat(ongoing).forEach(function (el) { if (el.hidden || !el.dataset.ll) return; (by[el.dataset.ll] = by[el.dataset.ll] || []).push(el); });
    Object.keys(by).forEach(function (ll) { var c = ll.split(','), el = document.createElement('button'); el.type = 'button'; el.className = 'pin'; var first = by[ll][0], name = (first.querySelector('.ev__m') || first).textContent.split(' · ')[0]; el.setAttribute('aria-label', name + ': ' + by[ll].length + (by[ll].length === 1 ? ' event' : ' events')); el.title = name;
      el.addEventListener('click', function () { if (matchMedia('(max-width: 899px)').matches) { S.view = 'list'; setView(); apply(); } first.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); first.classList.add('is-hot'); setTimeout(function () { first.classList.remove('is-hot'); }, 1600); });
      pins.push({ ll: ll, el: el, m: new maplibregl.Marker({ element: el }).setLngLat([+c[1], +c[0]]).addTo(map) }); }); };
  root.addEventListener('mouseover', function (e) { var r = e.target.closest('.ev'); pins.forEach(function (p) { p.el.classList.toggle('is-hot', !!r && r.dataset.ll === p.ll); }); });

  setView(); apply(false);
})();
