// The guide's bar. The page is complete without this script (every listing is in the HTML); it adds the Events and
// Places switch, the dates, the category chips, Filters, the picks, the map, and the address that remembers the view.
(function () {
  var root = document.querySelector('.wo'); if (!root) return;
  var doc = document, $ = function (s, r) { return (r || root).querySelector(s); }, $$ = function (s, r) { return [].slice.call((r || root).querySelectorAll(s)); };
  var iso = function (d) { return d.toISOString().slice(0, 10); }, add = function (day, n) { var x = new Date(day + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return iso(x); };
  var today = new Date().toLocaleDateString('en-CA', { timeZone: 'America/New_York' }); if (today < root.dataset.today) today = root.dataset.today;
  var horizon = root.dataset.horizon, fixed = root.dataset.fixed ? root.dataset.fixed.split(',') : null, both = 'both' in root.dataset, okDay = function (d) { return /^\d{4}-\d\d-\d\d$/.test(d || ''); };
  var weekend = function (skip) { var w = new Date(today + 'T12:00:00Z').getUTCDay(), fri = add(today, w === 0 ? -2 : w === 6 ? -1 : 5 - w); fri = add(fri, 7 * (skip || 0)); return [fri < today ? today : fri, add(fri, 2)]; };
  var q = new URLSearchParams(location.search), shared = !!q.get('b');   // a shared weekend (/plan/?b=…): its from/to belong to the sheet, not to this list
  var S = { view: both ? (q.get('view') === 'places' ? 'places' : 'events') : root.dataset.view, when: fixed ? 'fixed' : ({ weekend: 1, next: 1, 30: 1, dates: 1 }[q.get('when')] ? q.get('when') : 'weekend'), from: shared ? '' : q.get('from') || '', to: shared ? '' : q.get('to') || '',
    cats: new Set(q.get('cat') ? q.get('cat').split(',').filter(Boolean) : root.dataset.cat ? [root.dataset.cat] : []), flags: new Set((q.get('f') || '').split(',').filter(Boolean)), map: q.get('map') === '1' || q.get('view') === 'map' };
  if (S.when === 'dates' && !(okDay(S.from) && okDay(S.to) && S.from <= S.to)) S.when = 'weekend';
  var range = function () { if (fixed) return [fixed[0] < today ? today : fixed[0], fixed[1]]; if (S.when === 'next') return weekend(1); if (S.when === '30') return [today, add(today, 30)]; if (S.when === 'dates') return [S.from < today ? today : S.from, S.to]; return weekend(0); };
  var pane = { events: $('[data-pane="events"]'), places: $('[data-pane="places"]') };
  var rows = pane.events ? $$('.days .ev', pane.events) : [], dayEls = pane.events ? $$('.day', pane.events) : [], subs = $$('[data-sub]'), runs = $$('.ongoing li'), cards = $$('.fc');
  var prow = pane.places ? $$('.pc', pane.places) : [], secs = pane.places ? $$('.psec', pane.places) : [], jumps = $$('[data-jump]'), jumpNav = $('[data-jumps]'), catChips = $('[data-catchips]');
  var chips = $$('[data-cat]'), flags = $$('[data-flag]');
  var okFlags = function (el) { var d = el.dataset; if (S.flags.has('free') && !('free' in d)) return false; if (S.flags.has('near') && !(+d.mins <= 15)) return false; if (S.flags.has('kid') && !('kid' in d)) return false; if (S.flags.has('eve') && !('eve' in d)) return false; return true; };
  var okPlace = function (el) { var d = el.dataset; if (S.flags.has('near') && !(+d.mins <= 15)) return false; if (S.flags.has('kid') && !('kid' in d)) return false; return true; };
  var okCats = function (el) { if (!S.cats.size) return true; return (el.dataset.cats || '').split(' ').some(function (c) { return S.cats.has(c); }); };
  var inRange = function (el, r) { var a = el.dataset.day, b = el.dataset.through || a; return a <= r[1] && b >= r[0]; };
  var fmt = function (d) { return new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }); };
  var span = function (a, b) { return a === b ? fmt(a) : a.slice(0, 7) === b.slice(0, 7) ? fmt(a) + ' to ' + (+b.slice(8)) : fmt(a) + ' to ' + fmt(b); };
  var tally = function (per, el) { (el.dataset.cats || '').split(' ').forEach(function (c) { if (c) per[c] = (per[c] || 0) + 1; }); };

  // the small line under Events: the number the list shows, in the words of the range ("17 this weekend", "32 in January",
  // "6 on your dates"); with one category on, "6 music events"; with more filters, "6 matching"
  var evSub = $('[data-evsub]'), phrase = function () { return fixed ? root.dataset.sub || 'listed' : S.when === 'next' ? 'next weekend' : S.when === '30' ? 'in the next 30 days' : S.when === 'dates' ? 'on your dates' : 'this weekend'; };
  var subLine = function (n, filtered) { if (!evSub) return; var one = S.cats.size === 1 && !S.flags.size && chips.filter(function (c) { return S.cats.has(c.dataset.cat); })[0];
    evSub.textContent = !filtered || !(S.cats.size || S.flags.size) ? n + ' ' + phrase() : one ? n + ' ' + one.firstChild.textContent.trim().replace(/^[A-Z](?![A-Z])/, function (c) { return c.toLowerCase(); }) + (n === 1 ? ' event' : ' events') : n + ' matching'; };
  var apply = function (push) { var r = range(), n = 0, per = {}, any = 0, ev = S.view === 'events';
    if (pane.events) pane.events.hidden = !ev; if (pane.places) pane.places.hidden = ev; doc.documentElement.classList.remove('v-places');
    $$('.seg [data-view]').forEach(function (a) { if (a.dataset.view === S.view) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
    if (ev) {
      // Worth planning around: the cards come in order (the owners' picks, then the best by score). The first three that fit
      // the dates and filters show, at most two from one venue and one per title. A card shown is left out of the lists below.
      var pk = $('[data-picks]'), shown = {}, k = 0, vn = {}, st = {};
      cards.forEach(function (c) { var v = c.dataset.venue, t = c.dataset.stem, ok = k < 3 && inRange(c, r) && okFlags(c) && okCats(c) && (vn[v] || 0) < 2 && !st[t]; c.hidden = !ok; if (ok) { k++; shown[c.dataset.key] = 1; vn[v] = (vn[v] || 0) + 1; st[t] = 1; } }); if (pk) pk.hidden = !k;
      rows.forEach(function (el) { var inR = inRange(el, r), f = inR && okFlags(el); if (inR) any++; if (f) tally(per, el); var match = f && okCats(el); el.hidden = !match || !!shown[el.dataset.key]; if (match) n++; });
      runs.forEach(function (el) { var inR = inRange(el, r), f = inR && okFlags(el) && !S.flags.has('eve'); if (inR) any++; if (f) tally(per, el); var match = f && okCats(el); el.hidden = !match || !!shown[el.dataset.key]; if (match) n++; });
      var og = $('[data-ongoing]'); if (og) og.hidden = !runs.some(function (el) { return !el.hidden; });
      dayEls.forEach(function (d) { d.hidden = !$$('.ev', d).some(function (el) { return !el.hidden; }); });
      subs.forEach(function (s) { var x = s.nextElementSibling, live = false; while (x) { if (!x.hidden) live = true; x = x.nextElementSibling; } s.hidden = !live; });
      $('[data-count]', pane.events).textContent = n + (n === 1 ? ' event' : ' events') + (fixed ? '' : ' · ' + span(r[0], r[1]));
      $('[data-empty="filters"]').hidden = !(n === 0 && any > 0); $('[data-empty="range"]').hidden = !(n === 0 && any === 0); subLine(n, true);
    } else {
      // each section: what matches the filters, the first six of it (none for a section that opens closed), and its "Show all"
      var left = {};
      secs.forEach(function (sec) { var k = 0, open = sec.classList.contains('is-open'), lim = sec.dataset.limit === undefined ? 1e9 : +sec.dataset.limit;
        $$('.pc', sec).forEach(function (el) { var f = okPlace(el); if (f) tally(per, el); var match = f && okCats(el); el.hidden = !match; if (match) { k++; n++; } el.classList.toggle('is-over', match && !open && k > lim); });
        sec.hidden = !k; left[sec.dataset.sec] = k; $('[data-sec-n]', sec).textContent = k + (k === 1 ? ' place' : ' places');
        var more = $('.psec__more', sec), mb = $('[data-more]', more); more.hidden = k <= lim; mb.setAttribute('aria-expanded', open ? 'true' : 'false'); mb.textContent = open ? 'Show fewer' : 'Show all ' + k + ' ' + sec.dataset.many; });
      jumps.forEach(function (a) { var k = left[a.dataset.jump] || 0; $('[data-n]', a).textContent = k; if (k) a.removeAttribute('aria-disabled'); else a.setAttribute('aria-disabled', 'true'); });
      $('[data-count]', pane.places).textContent = n + (n === 1 ? ' place' : ' places') + ', nearest first in each section'; $('[data-empty="places"]').hidden = n > 0;
      if (pane.events) subLine(rows.concat(runs).filter(function (el) { return inRange(el, r); }).length, false);
    }
    if (jumpNav) { jumpNav.hidden = ev; if (catChips) catChips.hidden = !ev; }
    chips.forEach(function (c) { var k2 = per[c.dataset.cat] || 0, on = S.cats.has(c.dataset.cat); $('[data-n]', c).textContent = k2; c.setAttribute('aria-pressed', on ? 'true' : 'false'); c.hidden = !k2 && !on; });
    flags.forEach(function (c) { c.setAttribute('aria-pressed', S.flags.has(c.dataset.flag) ? 'true' : 'false'); c.hidden = !ev && (c.dataset.flag === 'free' || c.dataset.flag === 'eve'); });
    var fn = $('[data-filters-n]'); if (fn) { fn.hidden = !S.flags.size; fn.textContent = ' ' + S.flags.size; }
    var wb = $('[data-when-open]'); if (wb) { wb.hidden = !ev; if (!fixed) $('[data-when-label]', wb).textContent = S.when === 'weekend' ? 'This weekend · ' + span(r[0], r[1]) : S.when === 'next' ? 'Next weekend · ' + span(r[0], r[1]) : S.when === '30' ? 'Next 30 days' : span(r[0], r[1]); }
    $$('[data-when]').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.when === S.when ? 'true' : 'false'); });
    $$('.mapt [data-map]').forEach(function (b) { b.setAttribute('aria-pressed', (b.dataset.map === '1') === S.map ? 'true' : 'false'); });
    if (push !== false && !shared) { var p = new URLSearchParams(); if (both && S.view === 'places') p.set('view', 'places'); if (ev && !fixed && S.when !== 'weekend') p.set('when', S.when); if (ev && S.when === 'dates') { p.set('from', S.from); p.set('to', S.to); }
      var base = root.dataset.cat || '', cs = Array.from(S.cats).join(','); if (cs !== base) p.set('cat', cs); if (S.flags.size) p.set('f', Array.from(S.flags).join(',')); if (S.map) p.set('map', '1'); var s = p.toString(), u = location.pathname + (s ? '?' + s : ''); if (push === 'step') history.pushState(null, '', u); else history.replaceState(null, '', u + (location.hash && !ev ? location.hash : '')); }
    size(); edges(); spyAt = null; spy(); if (S.map) drawPins(); };
  var bar = $('[data-bar]'), swb = $('[data-swb]'), size = function () { var st = doc.documentElement.style, sw = swb ? swb.offsetHeight : 0, stuck = getComputedStyle(bar).position === 'sticky'; st.setProperty('--sw-h', sw + 'px'); st.setProperty('--bar-h', (sw + (stuck ? bar.offsetHeight : 0)) + 'px'); }; addEventListener('resize', size);
  addEventListener('popstate', function () { if (!both) return; var v = new URLSearchParams(location.search).get('view') === 'places' ? 'places' : 'events'; if (v !== S.view) { S.view = v; S.cats.clear(); apply(false); } });

  var filters = $('#filters'), fbtn = $('[data-filters]'), closeFilters = function (focus) { if (filters.hidden) return; filters.hidden = true; fbtn.setAttribute('aria-expanded', 'false'); if (focus) fbtn.focus(); };
  var whenD = doc.getElementById('when-d'), err = whenD && $('[data-err]', whenD);
  root.addEventListener('click', function (e) { var a = e.target.closest('.seg a[data-view]');
    if (a && both) { e.preventDefault(); if (S.view !== a.dataset.view) { S.view = a.dataset.view; S.cats.clear(); if (window.aaTrack) window.aaTrack('view_switch', { view: S.view }); apply('step'); } return; }
    var j = e.target.closest('[data-jump]'); if (j) { if (j.getAttribute('aria-disabled')) e.preventDefault(); else if (window.aaTrack) window.aaTrack('places_jump', { section: j.dataset.jump }); return; }
    var t = e.target.closest('button'); if (!t) return;
    if ('whenOpen' in t.dataset) { if (err) err.hidden = true; $('[data-from]', whenD).value = S.when === 'dates' ? S.from : ''; $('[data-to]', whenD).value = S.when === 'dates' ? S.to : ''; return whenD.showModal(); }
    if ('popClose' in t.dataset) return t.closest('dialog').close();
    // on a month or list page a quick range opens the main page with that range
    if (t.dataset.when && fixed) { location.href = '/whats-on/' + (t.dataset.when === 'weekend' ? '' : '?when=' + t.dataset.when); return; }
    if (t.dataset.when) { S.when = t.dataset.when; whenD.close(); return apply(); }
    if (t.dataset.cat) { if (S.cats.has(t.dataset.cat)) S.cats.delete(t.dataset.cat); else { S.cats.add(t.dataset.cat); if (window.aaTrack) window.aaTrack('filter_category', { category: t.dataset.cat, view: S.view }); } return apply(); }
    if (t.dataset.flag) { if (S.flags.has(t.dataset.flag)) S.flags.delete(t.dataset.flag); else S.flags.add(t.dataset.flag); return apply(); }
    if ('filters' in t.dataset) { filters.hidden = !filters.hidden; t.setAttribute('aria-expanded', filters.hidden ? 'false' : 'true'); return; }
    if ('more' in t.dataset) { var sc = t.closest('.psec'), was = sc.classList.toggle('is-open'); apply(false); if (!was) sc.scrollIntoView({ block: 'start' }); else { var nx = $$('.pc', sc).filter(function (el) { return !el.hidden; })[+sc.dataset.limit]; if (nx) $('a', nx).focus({ preventScroll: true }); } if (window.aaTrack && was) window.aaTrack('places_show_all', { section: sc.dataset.sec }); return; }
    if ('clear' in t.dataset) { S.cats.clear(); S.flags.clear(); return apply(); }
    if (t.dataset.go) { S.when = t.dataset.go; S.cats.clear(); S.flags.clear(); return apply(); }
    if (t.dataset.map) { S.map = t.dataset.map === '1'; setMap(); return apply(); } });
  doc.addEventListener('click', function (e) { if (!e.target.closest('[data-filters], #filters')) closeFilters(false);
    if (whenD && e.target === whenD) whenD.close();
    var a = e.target.closest('[data-ics]'); if (a) { if (window.aaTrack) window.aaTrack('ics_subscribe', {}); if (/iPhone|iPad|Macintosh/.test(navigator.userAgent)) { e.preventDefault(); location.href = a.href.replace(/^https?:/, 'webcal:'); } } });
  doc.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeFilters(true); });
  // the From/To pair: choosing To before From says so, and nothing changes until it is put right
  var df = whenD && $('[data-dates]', whenD); if (df) df.addEventListener('submit', function (e) { e.preventDefault(); var f = $('[data-from]', df).value, t = $('[data-to]', df).value, msg = !f || !t ? 'Choose both a From and a To date.' : t < f ? 'The To date is before the From date. Choose a To date on or after ' + fmt(f) + '.' : '';
    err.textContent = msg; err.hidden = !msg; if (msg) return void $(t && f && t < f ? '[data-to]' : !f ? '[data-from]' : '[data-to]', df).focus(); if (fixed) { location.href = '/whats-on/?when=dates&from=' + f + '&to=' + (t > horizon ? horizon : t); return; } S.when = 'dates'; S.from = f; S.to = t > horizon ? horizon : t; whenD.close(); apply(); });
  var form = doc.querySelector('[data-email-form]'); if (form) form.addEventListener('submit', function (e) { e.preventDefault(); fetch(form.action, { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' } }).then(function (r) { if (!r.ok) throw 0; form.querySelector('.wl2__row').hidden = true; form.querySelector('.wl2__done').hidden = false; if (window.aaTrack) window.aaTrack('email_signup', { list: 'this-weekend' }); }).catch(function () { form.submit(); }); });

  // ---- the map: loaded only when asked for. A sticky column on a desktop; a full-screen dialog on a phone. ----
  var map, pins = [], lib, box = $('[data-mapbox]'), mapd = $('[data-mapd]'), slot = $('[data-mapslot]'), home = box.parentNode, card = $('[data-mapcard]'), phone = matchMedia('(max-width: 899px)');
  var setMap = function () { var on = S.map; card.hidden = true;
    if (on && phone.matches) { slot.appendChild(box); box.hidden = false; if (!mapd.open) mapd.showModal(); }
    else { if (mapd.open) mapd.close(); if (box.parentNode !== home) home.appendChild(box); box.hidden = !on; }
    root.classList.toggle('is-map', on && !phone.matches); if (on) loadMap(); };
  mapd.addEventListener('close', function () { if (S.map && phone.matches) { S.map = false; setMap(); apply(); } });
  phone.addEventListener('change', function () { if (S.map) setMap(); });
  var loadMap = function () { if (map) return setTimeout(function () { map.resize(); }, 0); if (lib) return; lib = 1;
    var l = doc.createElement('link'); l.rel = 'stylesheet'; l.href = '/plan/vendor/maplibre-gl.css'; doc.head.appendChild(l);
    var s = doc.createElement('script'); s.src = '/plan/vendor/maplibre-gl.js'; s.onload = function () { var h = root.dataset.house.split(',');
      map = new maplibregl.Map({ container: 'wo-map', style: 'https://tiles.openfreemap.org/styles/bright', center: [+h[1], +h[0]], zoom: 10, minZoom: 8, maxZoom: 16, attributionControl: { compact: true } });
      map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
      var el = doc.createElement('div'); el.className = 'pin pin--house'; el.title = 'The house (approximate)'; new maplibregl.Marker({ element: el }).setLngLat([+h[1], +h[0]]).addTo(map); drawPins(); }; doc.head.appendChild(s); };
  var text = function (el, s) { var x = el.querySelector(s); return x ? x.textContent : ''; };
  // a pin's mini card: up to three of the things at that spot, each one link with its own Save
  var showCard = function (list) { card.innerHTML = '<button type="button" class="mapcard__x" aria-label="Close">Close</button><ul>' + list.slice(0, 3).map(function (el) { var a = el.querySelector('a'), sv = el.querySelector('.save'), t = text(el, '.ev__t').replace(/\s+/g, ' ').trim();
      return '<li><a href="' + a.getAttribute('href') + '"><b>' + (text(el, '.ev__h') || a.textContent).replace(/</g, '&lt;') + '</b><small>' + [t, text(el, '.ev__m')].filter(Boolean).join(' · ').replace(/</g, '&lt;') + '</small></a>' + (sv ? sv.outerHTML : '') + '</li>'; }).join('') + '</ul>' + (list.length > 3 ? '<p>and ' + (list.length - 3) + ' more here</p>' : '');
    card.hidden = false; if (window.aaPaint) window.aaPaint(); };
  card.addEventListener('click', function (e) { if (e.target.closest('.mapcard__x')) card.hidden = true; });
  var drawPins = function () { if (!map) return; pins.forEach(function (p) { p.m.remove(); }); pins = []; var by = {};
    (S.view === 'events' ? rows.concat(runs) : prow).forEach(function (el) { if (el.hidden || !el.dataset.ll) return; (by[el.dataset.ll] = by[el.dataset.ll] || []).push(el); });
    Object.keys(by).forEach(function (ll) { var c = ll.split(','), el = doc.createElement('button'); el.type = 'button'; el.className = 'pin'; var first = by[ll][0], name = S.view === 'events' ? text(first, '.ev__m').split(' · ')[0] || first.textContent : text(first, '.ev__h');
      el.setAttribute('aria-label', name + (S.view === 'events' ? ', ' + by[ll].length + (by[ll].length === 1 ? ' event' : ' events') : ''));
      el.addEventListener('click', function () { pins.forEach(function (p) { p.el.classList.toggle('is-hot', p.el === el); }); showCard(by[ll]); });
      pins.push({ ll: ll, el: el, m: new maplibregl.Marker({ element: el }).setLngLat([+c[1], +c[0]]).addTo(map) }); }); };
  root.addEventListener('mouseover', function (e) { var r = e.target.closest('.ev, .pc'); if (!pins.length) return; pins.forEach(function (p) { p.el.classList.toggle('is-hot', !!r && r.dataset.ll === p.ll); }); });

  // the chip row: a fade on the side that has more, and an arrow to it on a desktop
  var sc = $('[data-chipscroll]'), nextB = $('[data-chips-next]'), calm = matchMedia('(prefers-reduced-motion: reduce)');
  var edges = function () { if (!sc) return; var more = sc.scrollWidth - sc.clientWidth - sc.scrollLeft > 8; sc.classList.toggle('can-r', more); sc.classList.toggle('can-l', sc.scrollLeft > 8); if (nextB) nextB.hidden = !more; };
  if (sc) { sc.addEventListener('scroll', edges, { passive: true }); addEventListener('resize', edges); }
  if (nextB) nextB.addEventListener('click', function () { sc.scrollBy({ left: sc.clientWidth * 0.7, behavior: calm.matches ? 'auto' : 'smooth' }); });
  // Places: the chip for the section on screen is marked, and kept in sight in the chip row
  var spyAt = null, spy = function () { if (S.view !== 'places' || !jumps.length) return; var line = (parseFloat(getComputedStyle(doc.documentElement).scrollPaddingTop) || 0) + 44, cur = '';   // where a jump lands a section, with room for the switch having shrunk since
   
    secs.forEach(function (s) { if (!s.hidden && s.getBoundingClientRect().top <= line) cur = s.dataset.sec; });
    if (cur === spyAt) return; spyAt = cur;
    jumps.forEach(function (a) { if (a.dataset.jump !== cur) return a.removeAttribute('aria-current'); a.setAttribute('aria-current', 'true');
      if (sc) { var ar = a.getBoundingClientRect(), sr = sc.getBoundingClientRect(); if (ar.left < sr.left + 16 || ar.right > sr.right - 48) sc.scrollLeft += ar.left - sr.left - 24; } }); };
  // a desktop: once the switch is stuck under the header it is one 44px row, without its small labels
  var mark = doc.createElement('div'), wideQ = matchMedia('(min-width: 900px)'); if (swb) swb.parentNode.insertBefore(mark, swb);
  var stick = function () { if (!swb) return; var hd = 64, top = mark.getBoundingClientRect().top, on = swb.classList.contains('is-stuck'), want = wideQ.matches && (on ? top < hd : top < hd - 24); if (want !== on) { swb.classList.toggle('is-stuck', want); size(); } swb.classList.toggle('is-pin', top < (wideQ.matches ? 64 : 56)); };
  var tick = 0; addEventListener('scroll', function () { if (tick) return; tick = requestAnimationFrame(function () { tick = 0; stick(); spy(); }); }, { passive: true }); addEventListener('resize', stick);

  setMap(); apply(false); stick(); addEventListener('load', function () { size(); edges(); });
  // a link straight to a section (/whats-on/?view=places#sec-wineries) lands on it once the sections have settled
  if (S.view === 'places' && /^#sec-/.test(location.hash)) { var tg = doc.getElementById(location.hash.slice(1)); if (tg) setTimeout(function () { tg.scrollIntoView({ block: 'start' }); }, 60); }
})();
