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
  var bookLink = window.aaBookLink = function (from, to) { if (!from || !to || !(from < to) || C.noCheckIn.indexOf(from) >= 0) return C.url; var u = new URL(C.url), k; u.searchParams.set(C.start, from); u.searchParams.set(C.end, to); for (k in C.extra) u.searchParams.set(k, C.extra[k]); return u.toString(); };
  var next = function (d, n) { var x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + (n || 1)); return x.toISOString().slice(0, 10); };

  var toggle = function (t, id) { var s = read(), b = s.basket || [], i = -1; b.forEach(function (x, k) { if (x.type === t && x.id === id) i = k; }); if (i >= 0) b.splice(i, 1); else { b.push({ type: t, id: id }); track('add_to_weekend', { item_type: t, item_id: id, page_type: pageType }); } s.basket = b; write(s); paint(); return i < 0; };

  var bar, dlg, data;
  var paint = function () {
    var n = basket().length, pill = $('#jump'), count = $('#count');
    if (pill && pill.hasAttribute('data-tray-open')) { pill.hidden = !n; if (count) count.textContent = n; }
    if (!bar) { bar = doc.createElement('button'); bar.type = 'button'; bar.className = 'traybar'; bar.setAttribute('data-tray-open', ''); doc.body.appendChild(bar); }
    bar.hidden = !n || !!doc.body.dataset.notray; bar.innerHTML = '<span>' + n + (n === 1 ? ' thing' : ' things') + ' in your weekend</span><b>View</b>'; doc.documentElement.classList.toggle('has-traybar', !bar.hidden);
    $$('[data-add]').forEach(function (b) { if (b.tagName !== 'BUTTON') return; var on = has(b.dataset.add, b.dataset.id); b.setAttribute('aria-pressed', on ? 'true' : 'false'); b.textContent = on ? '✓ Added' : '+ Add'; });
    if (dlg && dlg.open) list();
  };

  var load = function () { return data || (data = Promise.all([fetch('/api/events.json').then(function (r) { return r.json(); }), fetch('/api/places.json').then(function (r) { return r.json(); })]).then(function (r) { var E = {}, P = {}; (r[0].events || r[0]).forEach(function (e) { E[e.id] = e; }); r[1].forEach(function (p) { P[p.slug] = p; }); return { E: E, P: P }; })); };
  var noTime = function (e) { return e.allDay || (e.flags || []).indexOf('no start time') >= 0; };
  var clock = function (e) { if (e.allDay && e.through) return 'All day'; if (noTime(e)) return 'TBA'; return new Date(e.start).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'America/New_York' }).replace(':00', ''); };
  var dayName = function (d) { return new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' }); };
  var items = function (D) { var ev = [], pl = []; basket().forEach(function (b) { if (b.type === 'event' && D.E[b.id]) ev.push(D.E[b.id]); else if (b.type === 'place' && D.P[b.id]) pl.push(D.P[b.id]); }); ev.sort(function (a, b) { return a.start < b.start ? -1 : 1; }); return { ev: ev, pl: pl }; };
  var range = function (ev) { if (!ev.length) return null; var a = ev[0].start.slice(0, 10), z = ev[ev.length - 1].start.slice(0, 10); return [a, next(z > a ? z : a, z > a ? 0 : 1)]; };

  var list = function () { load().then(function (D) { var it = items(D), h = '', day = '';
    it.ev.forEach(function (e) { var d = e.start.slice(0, 10); if (d !== day) { if (day) h += '</ul>'; day = d; h += '<h3 class="t-label">' + esc(dayName(d)) + '</h3><ul>'; }
      h += '<li><span class="tray__t">' + esc(clock(e)) + '</span><a href="/whats-on/e/' + esc(e.seriesId || e.id) + '/">' + esc(e.title) + '<small>' + esc(e.venueName || '') + '</small></a><button type="button" data-drop="event" data-id="' + esc(e.id) + '" aria-label="Remove ' + esc(e.title) + '">Remove</button></li>'; });
    if (day) h += '</ul>';
    if (it.pl.length) { h += '<h3 class="t-label">Any time</h3><ul>'; it.pl.forEach(function (p) { h += '<li><span class="tray__t"></span><a href="/explore/places/' + esc(p.slug) + '/">' + esc(p.name) + '</a><button type="button" data-drop="place" data-id="' + esc(p.slug) + '" aria-label="Remove ' + esc(p.name) + '">Remove</button></li>'; }); h += '</ul>'; }
    if (!it.ev.length && !it.pl.length) h = '<p class="tray__empty">Your weekend is empty. Add things from <a href="/whats-on/">What’s on</a> or <a href="/explore/">Places</a> and they’ll show up here in order.</p>';
    $('.tray__list', dlg).innerHTML = h; var r = range(it.ev), a = $('[data-tray-book]', dlg); a.href = r ? bookLink(r[0], r[1]) : C.url; $('.tray__acts', dlg).hidden = !(it.ev.length || it.pl.length); }); };

  var text = function (D) { var it = items(D), out = ['My weekend around Afton', ''], day = ''; it.ev.forEach(function (e) { var d = e.start.slice(0, 10); if (d !== day) { day = d; out.push(dayName(d)); } out.push('  ' + clock(e) + '  ' + e.title + (e.venueName ? ', ' + e.venueName : '')); }); if (it.pl.length) { out.push('', 'Any time'); it.pl.forEach(function (p) { out.push('  ' + p.name); }); } out.push('', location.origin + shareUrl()); return out.join('\n'); };
  var shareUrl = function () { return '/plan/?b=' + basket().map(function (b) { return (b.type === 'event' ? 'e' : 'p') + '~' + encodeURIComponent(b.id); }).join(','); };
  var ics = function (D) { var z = function (s) { return String(s).replace(/([,;\\])/g, '\\$1').replace(/\n/g, '\\n'); }, st = function (d) { return d.toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z'; }, L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Afton Awaits//My weekend//EN'];
    items(D).ev.forEach(function (e) { var d = e.start.slice(0, 10).replace(/-/g, ''); L.push('BEGIN:VEVENT', 'UID:' + e.id + '@aftonawaits.com', 'DTSTAMP:' + st(new Date())); if (noTime(e)) L.push('DTSTART;VALUE=DATE:' + d); else { L.push('DTSTART:' + st(new Date(e.start))); if (e.end) L.push('DTEND:' + st(new Date(e.end))); } L.push('SUMMARY:' + z(e.title), 'LOCATION:' + z([e.venueName, e.address].filter(Boolean).join(', ')), 'URL:' + location.origin + '/whats-on/e/' + (e.seriesId || e.id) + '/', 'END:VEVENT'); });
    L.push('END:VCALENDAR'); return L.join('\r\n'); };

  var open = function () {
    if (!dlg) { dlg = doc.createElement('dialog'); dlg.className = 'tray'; dlg.setAttribute('aria-labelledby', 'tray-h');
      dlg.innerHTML = '<div class="tray__in"><div class="tray__top"><h2 id="tray-h">My weekend</h2><button type="button" class="tray__x" data-tray-close aria-label="Close">Close</button></div><div class="tray__list"></div>' +
        '<p class="tray__acts"><a href="#" data-tray-mail>Email it to me</a><a href="#" data-tray-ics>Add to calendar</a><a href="#" data-tray-share>Share</a><a href="/plan/">Open the full plan</a></p>' +
        '<div class="hc hc--tray" data-mood="evening"><h3>Staying the weekend?</h3><p>Afton Awaits is a three-bedroom farmhouse for six, minutes from Route 151.</p><p><a class="btn" data-tray-book data-book target="_blank" rel="noopener" href="' + esc(C.url) + '">Check these dates</a></p><p class="proof">' + esc(C.proof) + '</p></div></div>';
      doc.body.appendChild(dlg);
      dlg.addEventListener('click', function (e) { var t = e.target; if (t === dlg || t.closest('[data-tray-close]')) return dlg.close(); var d = t.closest('[data-drop]'); if (d) return void toggle(d.dataset.drop, d.dataset.id);
        if (t.closest('[data-tray-mail]')) { e.preventDefault(); load().then(function (D) { location.href = 'mailto:?subject=' + encodeURIComponent('My weekend around Afton') + '&body=' + encodeURIComponent(text(D)); }); }
        if (t.closest('[data-tray-ics]')) { e.preventDefault(); load().then(function (D) { var a = doc.createElement('a'); a.href = URL.createObjectURL(new Blob([ics(D)], { type: 'text/calendar' })); a.download = 'my-weekend-afton.ics'; a.click(); }); }
        if (t.closest('[data-tray-share]')) { e.preventDefault(); var u = location.origin + shareUrl(), a = t.closest('a'); if (navigator.share) navigator.share({ title: 'My weekend around Afton', url: u }).catch(function () {}); else if (navigator.clipboard) navigator.clipboard.writeText(u).then(function () { a.textContent = 'Link copied'; setTimeout(function () { a.textContent = 'Share'; }, 2000); }); } }); }
    list(); if (!dlg.open) dlg.showModal(); };

  doc.addEventListener('click', function (e) { var t = e.target.closest && e.target.closest('button[data-add], [data-tray-open], a[data-book], a[data-out]'); if (!t) return;
    if (t.matches('[data-tray-open]')) { if (doc.body.dataset.notray) { var tr = doc.getElementById('trip'); if (tr) tr.scrollIntoView(); return; } e.preventDefault(); return open(); }
    if (t.matches('button[data-add]')) { if (doc.body.dataset.notray) return; e.preventDefault(); e.stopPropagation(); return void toggle(t.dataset.add, t.dataset.id); }
    if (t.matches('a[data-book]')) track('book_click', { page_type: pageType });
    if (t.matches('a[data-out]')) track('event_outbound', { page_type: pageType, link_type: t.dataset.out }); }, true);
  addEventListener('storage', function (e) { if (e.key === KEY) paint(); });
  var hd = $('.hd'); if (hd) { var sh = function () { hd.classList.toggle('is-scrolled', scrollY > 8); }; addEventListener('scroll', sh, { passive: true }); sh(); }
  paint();
})({"url":"https://partners.eviivo.com/BeStillGetaways/p/united-states/virginia/afton/afton-awaits/aftonawaits22920?refresh_all=true","start":"startdate","end":"enddate","extra":{"adults1":"2","children1":"0"},"noCheckIn":["2026-12-25"],"proof":"5.0 ★ from 52 stays · Guest Favorite (top 5% on Airbnb) · Superhost"});
