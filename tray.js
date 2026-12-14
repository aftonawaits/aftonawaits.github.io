// "My weekend": the tray on every page. Things added anywhere on the site are kept in this browser (localStorage,
// the same record the planner reads), counted in the header on a desktop and in a slim bar on a phone, and listed in a
// drawer (desktop) or a bottom sheet (phone). build-static.mjs stamps the booking settings into the last line.
(function (C) {
  var KEY = 'afton-plan', doc = document, $ = function (s, r) { return (r || doc).querySelector(s); }, $$ = function (s, r) { return [].slice.call((r || doc).querySelectorAll(s)); };
  var read = function () { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { return {}; } };
  var write = function (s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* private mode */ } };
  var basket = function () { return read().basket || []; };
  var has = function (t, id) { return basket().some(function (b) { return b.type === t && b.id === id; }); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'); };
  // Analytics: one place. Sends nothing unless a Google Analytics tag is on the page, and never any personal data.
  var track = window.aaTrack = function (name, params) { try { if (typeof window.gtag === 'function') window.gtag('event', name, params || {}); } catch (e) { /* no analytics */ } };
  var pageType = (doc.body && doc.body.dataset.page) || 'page';

  // A booking link for a date range. Never starts on a day with no check-in; without dates it is the plain link.
  var next = function (d, n) { var x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + (n == null ? 1 : n)); return x.toISOString().slice(0, 10); };
  var today = new Date().toLocaleDateString('en-CA', { timeZone: 'America/New_York' }), dow = function (d) { return new Date(d + 'T12:00:00Z').getUTCDay(); };
  var okDay = function (d) { return /^\d{4}-\d\d-\d\d$/.test(d || ''); };
  // An arrival on a no-check-in day (Christmas Day) moves to the day before; if that has gone by, the link carries no dates.
  var bookLink = window.aaBookLink = function (from, to) { if (!okDay(from) || !okDay(to)) return C.url; if (C.noCheckIn.indexOf(from) >= 0) from = next(from, -1); if (!(from < to) || from < today || C.noCheckIn.indexOf(from) >= 0) return C.url; var u = new URL(C.url), k; u.searchParams.set(C.start, from); u.searchParams.set(C.end, to); for (k in C.extra) u.searchParams.set(k, C.extra[k]); return u.toString(); };
  // The stay around a day or a run of days: Friday to Sunday when it falls on a weekend, never fewer than two nights.
  var stay = window.aaStay = function (a, z) { z = z && z > a ? z : a; var w = dow(a), from = w === 0 ? next(a, -2) : w === 6 ? next(a, -1) : a, v = dow(z), to = v === 5 ? next(z, 2) : v === 0 ? z : next(z, 1);
    if (from < today) from = today; if (!(next(from, 1) < to)) to = next(from, 2); return [from, to]; };
  // An ongoing run (lights every night through Dec 26): the first weekend still inside it.
  var runStay = function (start, through) { var a = start > today ? start : today; if (through < a) return null; var w = dow(a), fri = w === 5 || w === 6 || w === 0 ? a : next(a, 5 - w); return stay(fri <= through ? fri : a); };
  // Is the house open for a stay? true or false inside the dates the owners have listed, null when we don't know.
  var openNights = (function () { var n = {}, mark = function (a, z) { for (var x = a; x <= z; x = next(x)) n[x] = 1; }; (C.open || []).forEach(function (o) { mark(o.from, next(o.to, -1)); }); (C.midweek || []).forEach(function (r) { mark(r[0], r[1]); }); return n; })();
  var isOpen = window.aaOpen = function (from, to) { if (!okDay(from) || !okDay(to) || !C.known || next(to, -1) > C.known) return null; if (C.noCheckIn.indexOf(from) >= 0) from = next(from, -1); for (var x = from; x < to; x = next(x)) if (!openNights[x]) return false; return true; };
  var thisWeekend = function () { var w = dow(today); return w === 0 ? next(today, -2) : w === 6 ? next(today, -1) : next(today, 5 - w); };
  // Every "Check these dates" button: the dates come from the page (an event's day, a run, or the dates on screen).
  // Weather and ski lines are stamped into the page at build time with the time their data was read. Past their limit
  // (data-max, in hours) they are hidden here, and a plain link beside them (data-else) is shown instead. No requests.
  var old = function (at, max) { return !at || (Date.now() - new Date(at).getTime()) / 36e5 > Number(max); };
  window.aaWx = function (day) { var w = C.wx; return w && !old(w.at, w.max) && w.days[day] || ''; };
  var fresh = window.aaLive = function () { $$('[data-at][data-max]').forEach(function (el) { if (!old(el.dataset.at, el.dataset.max)) return; el.hidden = true; var n = el.nextElementSibling; while (n && n.hasAttribute('data-else')) { n.hidden = false; n = n.nextElementSibling; } }); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fresh); else fresh();
  var house = window.aaHouse = function () { $$('a[data-book-dates]').forEach(function (a) { var d = a.dataset, r = d.from && d.to ? [d.from, d.to] : d.run ? runStay(d.day, d.run) : d.day ? stay(d.day) : null;
    a.href = r ? bookLink(r[0], r[1]) : C.url; var box = a.closest('.hc') || doc, st = $('[data-open-status]', box); if (!st) return; var o = r ? isOpen(r[0], r[1]) : null;
    st.hidden = o == null; if (o === true) st.textContent = r[0] === thisWeekend() || (r[0] === today && r[0] > thisWeekend()) ? 'This weekend is open.' : 'Those dates are open.'; else if (o === false) st.innerHTML = 'We’re booked those dates. <a href="' + C.house + '#open">See open weekends</a>.'; }); };

  var toggle = function (t, id) { var s = read(), b = s.basket || [], i = -1, added = false; b.forEach(function (x, k) { if (x.type === t && x.id === id) i = k; }); if (i >= 0) b.splice(i, 1); else { b.push({ type: t, id: id }); added = true; track('add_to_weekend', { item_type: t, item_id: id, page_type: pageType }); } s.basket = b; write(s); paint(); say((added ? 'Added. ' : 'Removed. ') + b.length + (b.length === 1 ? ' thing' : ' things') + ' in your weekend.'); return i < 0; };
  var live, say = function (t) { if (!live) { live = doc.createElement('p'); live.className = 'wl__sr'; live.setAttribute('aria-live', 'polite'); live.setAttribute('role', 'status'); doc.body.appendChild(live); } live.textContent = ''; setTimeout(function () { live.textContent = t; }, 60); };

  var bar, dlg, data;
  var paint = function () {
    var n = basket().length, pill = $('#jump'), count = $('#count');
    if (pill && pill.hasAttribute('data-tray-open')) { pill.hidden = !n; if (count) count.textContent = n; }
    if (!bar) { bar = doc.createElement('button'); bar.type = 'button'; bar.className = 'traybar'; bar.setAttribute('data-tray-open', ''); doc.body.appendChild(bar); }
    bar.hidden = !n || !!doc.body.dataset.notray; bar.innerHTML = '<span>' + n + (n === 1 ? ' thing' : ' things') + ' in your weekend</span><b>View</b>'; doc.documentElement.classList.toggle('has-traybar', !bar.hidden);
    $$('[data-add]').forEach(function (b) { if (b.tagName !== 'BUTTON') return; var on = has(b.dataset.add, b.dataset.id); b.setAttribute('aria-pressed', on ? 'true' : 'false'); b.textContent = on ? '✓ Added' : '+ Add'; });
    if (dlg && dlg.open) list();
  };

  var load = function () { return data || (data = Promise.all([fetch('/api/events.json').then(function (r) { return r.json(); }), fetch('/api/places.json').then(function (r) { return r.json(); })]).then(function (r) { var E = {}, P = {}; (r[0].events || r[0]).slice().sort(function (a, b) { return a.start < b.start ? -1 : 1; }).forEach(function (e) { E[e.id] = e; if (e.seriesId && (!E[e.seriesId] || E[e.seriesId].start.slice(0, 10) < today)) E[e.seriesId] = e; }); r[1].forEach(function (p) { P[p.slug] = p; }); return { E: E, P: P }; })); };
  var noTime = function (e) { return e.allDay || (e.flags || []).indexOf('no start time') >= 0; };
  var clock = function (e) { if (e.allDay && e.through) return 'All day'; if (noTime(e)) return 'TBA'; return new Date(e.start).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'America/New_York' }).replace(':00', ''); };
  var dayName = function (d) { return new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' }); };
  var isRun = function (e) { return !!(e.seriesId && e.through); }, runLabel = function (e) { return e.seriesLabel || 'Daily through ' + new Date(e.through + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }); }, key = function (e) { return isRun(e) ? e.seriesId : e.id; };
  var items = function (D) { var ev = [], pl = []; basket().forEach(function (b) { if (b.type === 'event' && D.E[b.id]) ev.push(D.E[b.id]); else if (b.type === 'place' && D.P[b.id]) pl.push(D.P[b.id]); }); ev.sort(function (a, b) { return a.start < b.start ? -1 : 1; }); return { ev: ev.filter(function (e) { return !isRun(e); }), run: ev.filter(isRun), pl: pl }; };
  var range = function (it) { var ev = it.ev.filter(function (e) { return e.start.slice(0, 10) >= today; }); if (ev.length) return stay(ev[0].start.slice(0, 10), ev[ev.length - 1].start.slice(0, 10)); if (it.run.length) return runStay(it.run[0].seriesStart || it.run[0].start.slice(0, 10), it.run[0].through); return null; };

  var list = function () { load().then(function (D) { var it = items(D), h = '', day = '';
    it.ev.forEach(function (e) { var d = e.start.slice(0, 10); if (d !== day) { if (day) h += '</ul>'; day = d; h += '<h3 class="t-label">' + esc(dayName(d)) + (window.aaWx(d) ? '<small>' + esc(window.aaWx(d)) + '</small>' : '') + '</h3><ul>'; }
      h += '<li><span class="tray__t">' + esc(clock(e)) + '</span><a href="/whats-on/e/' + esc(e.seriesId || e.id) + '/">' + esc(e.title) + '<small>' + esc(e.venueName || '') + '</small></a><button type="button" data-drop="event" data-id="' + esc(e.id) + '" aria-label="Remove ' + esc(e.title) + '">Remove</button></li>'; });
    if (day) h += '</ul>';
    if (it.run.length) { h += '<h3 class="t-label">On all week</h3><ul>'; it.run.forEach(function (e) { h += '<li><span class="tray__t"></span><a href="/whats-on/e/' + esc(e.seriesId) + '/">' + esc(e.title) + '<small>' + esc([e.venueName, runLabel(e)].filter(Boolean).join(' · ')) + '</small></a><button type="button" data-drop="event" data-id="' + esc(e.seriesId) + '" aria-label="Remove ' + esc(e.title) + '">Remove</button></li>'; }); h += '</ul>'; }
    if (it.pl.length) { h += '<h3 class="t-label">Any time</h3><ul>'; it.pl.forEach(function (p) { h += '<li><span class="tray__t"></span><a href="/explore/places/' + esc(p.slug) + '/">' + esc(p.name) + '</a><button type="button" data-drop="place" data-id="' + esc(p.slug) + '" aria-label="Remove ' + esc(p.name) + '">Remove</button></li>'; }); h += '</ul>'; }
    if (!it.ev.length && !it.run.length && !it.pl.length) h = '<p class="tray__empty">Your weekend is empty. Add things from <a href="/whats-on/">What’s on</a> or <a href="/explore/">Places</a> and they’ll show up here in order.</p>';
    $('.tray__list', dlg).innerHTML = h; var r = range(it), a = $('[data-tray-book]', dlg); if (r) { a.dataset.from = r[0]; a.dataset.to = r[1]; } else { delete a.dataset.from; delete a.dataset.to; } house(); $('[data-tray-plan]', dlg).href = planUrl(r); $('.tray__acts', dlg).hidden = !(it.ev.length || it.run.length || it.pl.length); }); };
  // the link "Send this to the group" shares: the house, with the weekend's dates and what has been saved
  window.aaShare = function () { return load().then(function (D) { var r = range(items(D)), b = basket(), p = []; if (r) p.push('from=' + r[0], 'to=' + r[1]); if (b.length) p.push('b=' + b.map(function (x) { return (x.type === 'event' ? 'e' : 'p') + '~' + encodeURIComponent(x.id); }).join(',')); return location.origin + '/share/' + (p.length ? '?' + p.join('&') : ''); }); };
  var planUrl = function (r) { return '/plan/' + (r ? '?from=' + r[0] + '&to=' + r[1] : ''); };

  var text = function (D) { var it = items(D), out = ['My weekend around Afton', ''], day = ''; it.ev.forEach(function (e) { var d = e.start.slice(0, 10); if (d !== day) { day = d; out.push(dayName(d)); } out.push('  ' + clock(e) + '  ' + e.title + (e.venueName ? ', ' + e.venueName : '')); }); if (it.run.length) { out.push('', 'On all week'); it.run.forEach(function (e) { out.push('  ' + e.title + (e.venueName ? ', ' + e.venueName : '') + ' (' + runLabel(e) + ')'); }); } if (it.pl.length) { out.push('', 'Any time'); it.pl.forEach(function (p) { out.push('  ' + p.name); }); } out.push('', location.origin + shareUrl(range(it))); return out.join('\n'); };
  var shareUrl = function (r) { return '/plan/?' + (r ? 'from=' + r[0] + '&to=' + r[1] + '&' : '') + 'b=' + basket().map(function (b) { return (b.type === 'event' ? 'e' : 'p') + '~' + encodeURIComponent(b.id); }).join(','); };
  var ics = function (D) { var z = function (s) { return String(s).replace(/([,;\\])/g, '\\$1').replace(/\n/g, '\\n'); }, st = function (d) { return d.toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z'; }, L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Afton Awaits//My weekend//EN'];
    var it = items(D); it.run.forEach(function (e) { var a = e.seriesStart && e.seriesStart > today ? e.seriesStart : today; L.push('BEGIN:VEVENT', 'UID:' + e.seriesId + '@aftonawaits.com', 'DTSTAMP:' + st(new Date()), 'DTSTART;VALUE=DATE:' + a.replace(/-/g, ''), 'DTEND;VALUE=DATE:' + next(e.through).replace(/-/g, ''), 'SUMMARY:' + z(e.title + ' (' + runLabel(e).toLowerCase() + ')'), 'LOCATION:' + z([e.venueName, e.address].filter(Boolean).join(', ')), 'URL:' + location.origin + '/whats-on/e/' + e.seriesId + '/', 'END:VEVENT'); });
    it.ev.forEach(function (e) { var d = e.start.slice(0, 10).replace(/-/g, ''); L.push('BEGIN:VEVENT', 'UID:' + e.id + '@aftonawaits.com', 'DTSTAMP:' + st(new Date())); if (noTime(e)) L.push('DTSTART;VALUE=DATE:' + d); else { L.push('DTSTART:' + st(new Date(e.start))); if (e.end) L.push('DTEND:' + st(new Date(e.end))); } L.push('SUMMARY:' + z(e.title), 'LOCATION:' + z([e.venueName, e.address].filter(Boolean).join(', ')), 'URL:' + location.origin + '/whats-on/e/' + (e.seriesId || e.id) + '/', 'END:VEVENT'); });
    L.push('END:VCALENDAR'); return L.join('\r\n'); };

  var open = function () {
    if (!dlg) { dlg = doc.createElement('dialog'); dlg.className = 'tray'; dlg.setAttribute('aria-labelledby', 'tray-h');
      dlg.innerHTML = '<div class="tray__in"><div class="tray__top"><h2 id="tray-h">My weekend</h2><button type="button" class="tray__x" data-tray-close aria-label="Close">Close</button></div><div class="tray__list"></div>' +
        '<p class="tray__acts"><button type="button" data-tray-mail>Email it to me</button><button type="button" data-tray-ics>Add to calendar</button><button type="button" data-tray-share>Share</button><a href="/plan/" data-tray-plan>Open the full plan</a></p>' +
        '<div class="hc hc--tray" data-mood="evening"><h3>Staying the weekend?</h3><p>Afton Awaits is a three-bedroom farmhouse for six, minutes from Route 151.</p><p><a class="btn" data-tray-book data-book data-book-dates target="_blank" rel="noopener" href="' + esc(C.url) + '">Check these dates</a></p><p class="hc__open" data-open-status hidden></p><p class="proof">' + esc(C.proof) + '</p></div></div>';
      doc.body.appendChild(dlg);
      dlg.addEventListener('click', function (e) { var t = e.target; if (t === dlg || t.closest('[data-tray-close]')) return dlg.close(); var d = t.closest('[data-drop]'); if (d) return void toggle(d.dataset.drop, d.dataset.id);
        if (t.closest('[data-tray-mail]')) { e.preventDefault(); load().then(function (D) { location.href = 'mailto:?subject=' + encodeURIComponent('My weekend around Afton') + '&body=' + encodeURIComponent(text(D)); }); }
        if (t.closest('[data-tray-ics]')) { e.preventDefault(); load().then(function (D) { var a = doc.createElement('a'); a.href = URL.createObjectURL(new Blob([ics(D)], { type: 'text/calendar' })); a.download = 'my-weekend-afton.ics'; a.click(); }); }
        if (t.closest('[data-tray-share]')) { e.preventDefault(); var a = t.closest('[data-tray-share]'); load().then(function (D) { var u = location.origin + shareUrl(range(items(D))); if (navigator.share) navigator.share({ title: 'My weekend around Afton', url: u }).catch(function () {}); else if (navigator.clipboard) navigator.clipboard.writeText(u).then(function () { a.textContent = 'Link copied'; setTimeout(function () { a.textContent = 'Share'; }, 2000); }); }); } }); }
    list(); if (!dlg.open) dlg.showModal(); };

  doc.addEventListener('click', function (e) { var t = e.target.closest && e.target.closest('button[data-add], [data-tray-open], a[data-book], a[data-out]'); if (!t) return;
    if (t.matches('[data-tray-open]')) { if (doc.body.dataset.notray) { var tr = doc.getElementById('trip'); if (tr) tr.scrollIntoView(); return; } e.preventDefault(); return open(); }
    if (t.matches('button[data-add]')) { if (doc.body.dataset.notray) return; e.preventDefault(); e.stopPropagation(); return void toggle(t.dataset.add, t.dataset.id); }
    if (t.matches('a[data-book]')) track('book_click', { page_type: pageType });
    if (t.matches('a[data-out]')) track('event_outbound', { page_type: pageType, link_type: t.dataset.out }); }, true);
  addEventListener('storage', function (e) { if (e.key === KEY) paint(); });
  // the phone menu closes on Escape (focus goes back to its button) and on a tap anywhere else
  var menu = $('.hd__menu'); if (menu) { doc.addEventListener('keydown', function (e) { if (e.key === 'Escape' && menu.open) { menu.open = false; $('summary', menu).focus(); } }); doc.addEventListener('click', function (e) { if (menu.open && !menu.contains(e.target)) menu.open = false; }); }
  var hd = $('.hd'); if (hd) { var sh = function () { hd.classList.toggle('is-scrolled', scrollY > 8); }; addEventListener('scroll', sh, { passive: true }); sh(); }
  paint(); house();
})({"wx":{"at":"2026-12-14T23:31:38.979Z","max":24,"days":{"2026-12-14":"Low 56° · Patchy fog · 32% rain","2026-12-15":"64° / 30° · Chance light rain · 74% rain","2026-12-16":"43° / 24° · Sunny","2026-12-17":"45° / 29° · Sunny","2026-12-18":"48° / 24° · Sunny","2026-12-19":"45° / 25° · Mostly sunny","2026-12-20":"50° / 32° · Mostly sunny"}},"url":"https://partners.eviivo.com/BeStillGetaways/p/united-states/virginia/afton/afton-awaits/aftonawaits22920?refresh_all=true","start":"startdate","end":"enddate","extra":{"adults1":"6","children1":"0"},"noCheckIn":["2026-12-25"],"open":[{"from":"2026-12-04","to":"2026-12-06"},{"from":"2026-12-18","to":"2026-12-20"},{"from":"2026-12-23","to":"2026-12-26"}],"midweek":[["2026-12-01","2026-12-10"],["2026-12-13","2026-12-24"],["2026-12-26","2026-12-26"]],"known":"2026-12-31","house":"https://aftonawaits.com/farmhouse/","proof":"5.0 ★ from 52 stays · Guest Favorite (top 5% on Airbnb) · Superhost"});
