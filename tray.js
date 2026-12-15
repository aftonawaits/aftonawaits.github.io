// "Your weekend": Save on every page, and the sheet that lists what has been saved. Saved things are kept in this
// browser only (localStorage). On a phone the sheet rises from a bar at the bottom (peek, half, full); on a desktop it is
// a drawer on the right that leaves the page usable. A shared link (/plan/?b=…) opens the sheet on someone else's list
// without touching this browser's own. build-static.mjs stamps the booking settings into the last line.
(function (C) {
  var KEY = 'afton-plan', doc = document, $ = function (s, r) { return (r || doc).querySelector(s); }, $$ = function (s, r) { return [].slice.call((r || doc).querySelectorAll(s)); };
  var read = function () { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { return {}; } };
  var write = function (s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* private mode */ } };
  var esc = function (s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'); };
  // Analytics: one place. Sends nothing unless a Google Analytics tag is on the page, and never any personal data.
  var track = window.aaTrack = function (name, params) { try { if (typeof window.gtag === 'function') window.gtag('event', name, params || {}); } catch (e) { /* no analytics */ } };
  var pageType = (doc.body && doc.body.dataset.page) || 'page';

  var next = function (d, n) { var x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + (n == null ? 1 : n)); return x.toISOString().slice(0, 10); };
  var today = new Date().toLocaleDateString('en-CA', { timeZone: 'America/New_York' }), dow = function (d) { return new Date(d + 'T12:00:00Z').getUTCDay(); };
  var okDay = function (d) { return /^\d{4}-\d\d-\d\d$/.test(d || ''); };
  var fmt = function (d, o) { o.timeZone = 'UTC'; return new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', o); };
  // Every booking link carries the party of six. With dates it never starts on a day with no check-in (Christmas Day moves
  // to the day before); if that has gone by, the link carries no dates.
  var plain = (function () { var u = new URL(C.url), k; for (k in C.extra) u.searchParams.set(k, C.extra[k]); return u.toString(); })();
  var bookLink = window.aaBookLink = function (from, to) { if (!okDay(from) || !okDay(to)) return plain; if (C.noCheckIn.indexOf(from) >= 0) from = next(from, -1); if (!(from < to) || from < today || C.noCheckIn.indexOf(from) >= 0) return plain; var u = new URL(plain); u.searchParams.set(C.start, from); u.searchParams.set(C.end, to); return u.toString(); };
  // The stay around a day or a run of days: Friday to Sunday when it falls on a weekend, never fewer than two nights.
  var stay = window.aaStay = function (a, z) { z = z && z > a ? z : a; var w = dow(a), from = w === 0 ? next(a, -2) : w === 6 ? next(a, -1) : a, v = dow(z), to = v === 5 ? next(z, 2) : v === 0 ? z : next(z, 1);
    if (from < today) from = today; if (!(next(from, 1) < to)) to = next(from, 2); return [from, to]; };
  var runStay = function (start, through) { var a = start > today ? start : today; if (through < a) return null; var w = dow(a), fri = w === 5 || w === 6 || w === 0 ? a : next(a, 5 - w); return stay(fri <= through ? fri : a); };
  // Is the house open for a stay? true when every night is on the owners' open list, false when it is not and the dates
  // are inside the span the owners have filled in, null when we don't know.
  var openNights = (function () { var n = {}, mark = function (a, z) { for (var x = a; x <= z; x = next(x)) n[x] = 1; }; (C.open || []).forEach(function (o) { mark(o.from, next(o.to, -1)); }); (C.midweek || []).forEach(function (r) { mark(r[0], r[1]); }); return n; })();
  var isOpen = window.aaOpen = function (from, to) { if (!okDay(from) || !okDay(to) || !(from < to)) return null; if (C.noCheckIn.indexOf(from) >= 0) from = next(from, -1); var all = true; for (var x = from; x < to; x = next(x)) if (!openNights[x]) all = false; if (all) return true; return C.known && next(to, -1) <= C.known ? false : null; };
  // Weather and ski lines are stamped into the page at build time with the time their data was read. Past their limit
  // (data-max, in hours) they are hidden here, and a plain link beside them (data-else) is shown instead. No requests.
  var old = function (at, max) { return !at || (Date.now() - new Date(at).getTime()) / 36e5 > Number(max); };
  var wx = window.aaWx = function (day) { var w = C.wx; return w && !old(w.at, w.max) && w.days[day] || ''; };
  var fresh = window.aaLive = function () { $$('[data-at][data-max]').forEach(function (el) { if (!old(el.dataset.at, el.dataset.max)) return; el.hidden = true; var n = el.nextElementSibling; while (n && n.hasAttribute('data-else')) { n.hidden = false; n = n.nextElementSibling; } }); };
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', fresh); else fresh();
  // every booking link on the page carries the party size (and keeps any campaign tags the visitor arrived with)
  var utm = (function () { var p = new URLSearchParams(location.search), o = {}; p.forEach(function (v, k) { if (/^utm_/.test(k)) o[k] = v; }); return o; })();
  var dress = function () { $$('a[data-book]').forEach(function (a) { try { var u = new URL(a.href), k; for (k in C.extra) if (!u.searchParams.has(k)) u.searchParams.set(k, C.extra[k]); for (k in utm) u.searchParams.set(k, utm[k]); a.href = u.toString(); } catch (e) { /* leave it */ } }); };

  // ---- the saved list ----
  var basket = function () { return read().basket || []; };
  var alive = function (b) { return !b.end || b.end >= today; };   // past items don't count
  var count = function () { return basket().filter(alive).length; };
  var has = function (t, id) { return basket().some(function (b) { return b.type === t && b.id === id; }); };
  var things = function (n) { return n + (n === 1 ? ' thing' : ' things'); };
  var live, say = function (t) { if (!live) { live = doc.createElement('p'); live.className = 'vh'; live.setAttribute('aria-live', 'polite'); live.setAttribute('role', 'status'); doc.body.appendChild(live); } live.textContent = ''; setTimeout(function () { live.textContent = t; }, 60); };
  var toggle = function (t, id, end) { var s = read(), b = s.basket || [], i = -1, before = b.filter(alive).length; b.forEach(function (x, k) { if (x.type === t && x.id === id) i = k; });
    if (i >= 0) b.splice(i, 1); else { var it = { type: t, id: id }; if (end) it.end = end; b.push(it); track('save_item', { item_type: t, page_type: pageType }); }
    s.basket = b; var first = i < 0 && before === 0 && !s.peeked; if (first) s.peeked = 1; write(s); paint(); say((i < 0 ? 'Saved. ' : 'Removed. ') + things(b.filter(alive).length) + ' in your weekend.'); if (first) peek(); };

  var bar, dlg, data, shared = null, banner = true, wide = matchMedia('(min-width: 900px)'), opener = null;
  var paint = window.aaPaint = function () { var n = count(), pill = $('#jump'), c = $('#count');
    if (pill) { pill.hidden = !n; if (c) c.textContent = n; }
    if (!bar) { bar = doc.createElement('button'); bar.type = 'button'; bar.className = 'wkbar'; bar.setAttribute('data-tray-open', ''); doc.body.appendChild(bar); }
    bar.hidden = !n; bar.innerHTML = '<span>' + esc(C.label) + ' · ' + n + '</span><b>Open</b>'; doc.documentElement.classList.toggle('has-wkbar', !bar.hidden);
    $$('button[data-add]').forEach(function (b) { var on = has(b.dataset.add, b.dataset.id); b.setAttribute('aria-pressed', on ? 'true' : 'false'); var l = b.querySelector('span'); if (l) l.textContent = on ? 'Saved' : 'Save'; });
    if (dlg && dlg.open && !shared) list(); };

  var load = function () { return data || (data = Promise.all(['/api/events.json', '/api/places.json', '/api/mins.json'].map(function (u) { return fetch(u).then(function (r) { return r.json(); }); })).then(function (r) { var E = {}, P = {};
    (r[0].events || r[0]).slice().sort(function (a, b) { return a.start < b.start ? -1 : 1; }).forEach(function (e) { E[e.id] = e; if (e.seriesId && (!E[e.seriesId] || E[e.seriesId].start.slice(0, 10) < today)) E[e.seriesId] = e; }); r[1].forEach(function (p) { P[p.slug] = p; }); return { E: E, P: P, M: r[2] || {} }; })); };
  var noTime = function (e) { return e.start.length === 10 || (e.flags || []).indexOf('no start time') >= 0; };
  var clock = function (e) { if (noTime(e)) return ''; if (e.allDay) return 'All day'; return new Date(e.start).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'America/New_York' }).replace(':00', ''); };
  var dayName = function (d) { return fmt(d, { weekday: 'long', month: 'long', day: 'numeric' }); }, dayShort = function (d) { return fmt(d, { weekday: 'short', month: 'short', day: 'numeric' }).replace(',', ''); };
  var isRun = function (e) { return !!(e.seriesId && e.through); }, runLabel = function (e) { return e.seriesLabel || 'Daily through ' + fmt(e.through, { month: 'short', day: 'numeric' }); };
  var dayOf = function (e) { return e.start.slice(0, 10); }, title = function (e) { return e.title.replace(/\s+-\s+/g, ': '); };
  // what is on the list: dated events (still to come), and the things with no day of their own (places and runs), which can be put on a day
  var items = function (D, b) { var ev = [], any = [], gone = 0; b.forEach(function (x) { var e = x.type === 'event' ? D.E[x.id] : null, p = x.type === 'place' ? D.P[x.id] : null;
      if (e && isRun(e)) { if (e.through >= today) any.push({ b: x, e: e, name: title(e), url: '/whats-on/e/' + e.seriesId + '/', meta: [e.venueName, runLabel(e).replace(/^[A-Z]/, function (c) { return c.toLowerCase(); })], place: e.placeId, ll: e.lat && [e.lat, e.lng] }); else gone++; }
      else if (e) { if (dayOf(e) >= today) ev.push({ b: x, e: e, name: title(e), url: '/whats-on/e/' + e.id + '/', meta: [e.venueName], place: e.placeId, ll: e.lat && [e.lat, e.lng] }); else gone++; }
      else if (p) any.push({ b: x, p: p, name: p.name, url: '/explore/places/' + p.slug + '/', meta: [], place: p.slug, ll: p.lat && [p.lat, p.lng] }); else gone++; });
    ev.sort(function (a, z) { return a.e.start < z.e.start ? -1 : 1; }); ev.concat(any).forEach(function (i) { var m = D.M[i.place]; if (m != null) i.meta.push(m + ' min'); i.meta = i.meta.filter(Boolean).join(' · '); }); return { ev: ev, any: any, gone: gone }; };
  // the dates: the ones the visitor set, otherwise the stay that covers what is saved
  var auto = function (it) { if (it.ev.length) return stay(dayOf(it.ev[0].e), dayOf(it.ev[it.ev.length - 1].e)); var r = it.any.filter(function (i) { return i.e; })[0]; return r ? runStay(r.e.seriesStart || dayOf(r.e), r.e.through) : null; };
  var dates = function (it) { if (shared) return shared.from && shared.to ? [shared.from, shared.to] : auto(it); var d = read().dates; return d && okDay(d.from) && okDay(d.to) && d.from < d.to && d.to >= today ? [d.from, d.to] : auto(it); };
  var current = function () { return shared ? shared.basket : basket(); };

  var row = function (i, time, extra) { return '<li><span class="sheet__t">' + esc(time) + '</span><span class="sheet__b"><a href="' + esc(i.url) + '">' + esc(i.name) + '</a>' + (i.meta ? '<small>' + esc(i.meta) + '</small>' : '') + (extra || '') + '</span>' + (shared ? '' : '<button type="button" class="sheet__rm" data-drop="' + i.b.type + '" data-id="' + esc(i.b.id) + '" aria-label="Remove ' + esc(i.name) + '">Remove</button>') + '</li>'; };
  var list = function () { load().then(function (D) { var it = items(D, current()), r = dates(it), h = '', days = [], d, n = it.ev.length + it.any.length;
    if (r) for (d = r[0]; d <= r[1] && days.length < 8; d = next(d)) days.push(d); it.ev.forEach(function (i) { if (days.indexOf(dayOf(i.e)) < 0) days.push(dayOf(i.e)); }); days.sort();
    var on = function (i) { return i.b.on && days.indexOf(i.b.on) >= 0 ? i.b.on : ''; }, loose = it.any.filter(function (i) { return !on(i); });
    var put = function (i) { if (shared || !r || days.length > 5) return ''; return '<span class="sheet__put" role="group" aria-label="Put ' + esc(i.name) + ' on a day">Put on ' + days.map(function (x) { return '<button type="button" data-put="' + x + '" data-type="' + i.b.type + '" data-id="' + esc(i.b.id) + '" aria-pressed="' + (on(i) === x) + '">' + fmt(x, { weekday: 'short' }) + '</button>'; }).join('') + '</span>'; };
    if (n) days.forEach(function (x) { var w = wx(x), rows = it.ev.filter(function (i) { return dayOf(i.e) === x; }), timed = rows.filter(function (i) { return !noTime(i.e); }), rest = rows.filter(function (i) { return noTime(i.e); }), placed = it.any.filter(function (i) { return on(i) === x; });
      h += '<section class="sheet__day"><h3>' + esc(dayName(x)) + '</h3>' + (w ? '<p class="sheet__wx">' + esc(w) + '</p>' : '') + (rows.length + placed.length ? '<ul>' + timed.map(function (i) { return row(i, clock(i.e)); }).join('') + rest.map(function (i) { return row(i, '', '<small>Time not listed</small>'); }).join('') + placed.map(function (i) { return row(i, '', put(i)); }).join('') + '</ul>' : '') + '</section>'; });
    if (loose.length) h += '<section class="sheet__day"><h3>Anytime</h3><ul>' + loose.map(function (i) { return row(i, '', put(i)); }).join('') + '</ul></section>';
    if (!n) h = '<p class="sheet__empty">' + (shared ? 'Nothing on this shared weekend is still coming up.' : 'Nothing saved yet. Tap Save on any event or place and it shows up here by day.') + '</p>';
    $('.sheet__list', dlg).innerHTML = h;
    // dates and booking
    var dz = $('.sheet__dates', dlg); dz.hidden = !r; if (r) { $('[data-dates-label]', dz).textContent = dayShort(r[0]) + ' → ' + dayShort(r[1]); $('[data-d-from]', dz).value = r[0]; $('[data-d-to]', dz).value = r[1]; $('[data-d-from]', dz).min = today; $('[data-dates-edit]', dz).hidden = !!shared; }
    var bk = $('.sheet__book', dlg), o = r ? isOpen(r[0], r[1]) : null; bk.innerHTML = o === false ? 'We’re booked those dates.' : '<a class="btn" data-book data-place="sheet" target="_blank" rel="noopener" href="' + esc(r ? bookLink(r[0], r[1]) : plain) + '">Check these dates<span class="vh"> (opens in a new tab)</span></a>'; dress();
    $('.sheet__acts', dlg).hidden = !n || !!shared;
    var sb = $('.sheet__shared', dlg); sb.hidden = !shared; if (shared) { $('[data-shared-n]', sb).textContent = 'A shared weekend: ' + things(n) + '.'; $('[data-shared-gone]', sb).hidden = !it.gone; $('.sheet__sbtns', sb).hidden = !banner || !n; }
    drawMap(it); dlg._text = function () { return text(it, r); }; dlg._ics = function () { return ics(it); }; dlg._r = r; }); };

  // a small map of the saved things only, loaded when the sheet is opened with something on it
  var map, marks = [], mapLib;
  var drawMap = function (it) { var pts = it.ev.concat(it.any).filter(function (i) { return i.ll; }), box = $('.sheet__map', dlg); box.hidden = !pts.length; if (!pts.length) return;
    var draw = function () { if (!map) { map = new maplibregl.Map({ container: box, style: 'https://tiles.openfreemap.org/styles/bright', center: [C.at[1], C.at[0]], zoom: 9.5, interactive: true, attributionControl: { compact: true } }); var h = doc.createElement('div'); h.className = 'pin pin--house'; h.title = 'The house (approximate)'; new maplibregl.Marker({ element: h }).setLngLat([C.at[1], C.at[0]]).addTo(map); }
      marks.forEach(function (m) { m.remove(); }); marks = []; var bb = new maplibregl.LngLatBounds([C.at[1], C.at[0]], [C.at[1], C.at[0]]);
      pts.forEach(function (i) { var el = doc.createElement('div'); el.className = 'pin'; el.title = i.name; marks.push(new maplibregl.Marker({ element: el }).setLngLat([i.ll[1], i.ll[0]]).addTo(map)); bb.extend([i.ll[1], i.ll[0]]); });
      map.resize(); map.fitBounds(bb, { padding: 36, maxZoom: 12, duration: 0 }); };
    if (window.maplibregl) return draw(); if (mapLib) return void mapLib.push(draw); mapLib = [draw];
    var l = doc.createElement('link'); l.rel = 'stylesheet'; l.href = '/plan/vendor/maplibre-gl.css'; doc.head.appendChild(l);
    var s = doc.createElement('script'); s.src = '/plan/vendor/maplibre-gl.js'; s.onload = function () { mapLib.pop()(); }; doc.head.appendChild(s); };

  var code = function (b) { return b.map(function (x) { return (x.type === 'event' ? 'e' : 'p') + '~' + encodeURIComponent(x.id); }).join(','); };
  var shareUrl = function (r) { return location.origin + '/plan/?b=' + code(basket().filter(alive)) + (r ? '&from=' + r[0] + '&to=' + r[1] : ''); };
  var text = function (it, r) { var out = ['Your weekend around Afton', ''], day = ''; it.ev.forEach(function (i) { var d = dayOf(i.e); if (d !== day) { day = d; out.push(dayName(d)); } out.push('  ' + [clock(i.e), i.name].filter(Boolean).join('  ') + (i.e.venueName ? ', ' + i.e.venueName : '')); });
    if (it.any.length) { out.push('', 'Anytime'); it.any.forEach(function (i) { out.push('  ' + i.name + (i.e ? ' (' + runLabel(i.e) + ')' : '')); }); } out.push('', shareUrl(r)); return out.join('\n'); };
  var ics = function (it) { var z = function (s) { return String(s).replace(/([,;\\])/g, '\\$1').replace(/\n/g, '\\n'); }, st = function (d) { return d.toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z'; }, L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Afton Awaits//Your weekend//EN'];
    it.any.forEach(function (i) { var e = i.e; if (!e) return; var a = e.seriesStart && e.seriesStart > today ? e.seriesStart : today; L.push('BEGIN:VEVENT', 'UID:' + e.seriesId + '@aftonawaits.com', 'DTSTAMP:' + st(new Date()), 'DTSTART;VALUE=DATE:' + a.replace(/-/g, ''), 'DTEND;VALUE=DATE:' + next(e.through).replace(/-/g, ''), 'SUMMARY:' + z(i.name + ' (' + runLabel(e) + ')'), 'LOCATION:' + z([e.venueName, e.address].filter(Boolean).join(', ')), 'URL:' + location.origin + i.url, 'END:VEVENT'); });
    it.ev.forEach(function (i) { var e = i.e, d = dayOf(e).replace(/-/g, ''); L.push('BEGIN:VEVENT', 'UID:' + e.id + '@aftonawaits.com', 'DTSTAMP:' + st(new Date())); if (noTime(e) || e.allDay) L.push('DTSTART;VALUE=DATE:' + d); else { L.push('DTSTART:' + st(new Date(e.start))); if (e.end) L.push('DTEND:' + st(new Date(e.end))); } L.push('SUMMARY:' + z(i.name), 'LOCATION:' + z([e.venueName, e.address].filter(Boolean).join(', ')), 'URL:' + location.origin + i.url, 'END:VEVENT'); });
    L.push('END:VCALENDAR'); return L.join('\r\n'); };
  var toast = function (t) { var el = $('.sheet__toast', dlg); el.textContent = t; el.hidden = false; setTimeout(function () { el.hidden = true; }, 2200); };

  var build = function () { dlg = doc.createElement('dialog'); dlg.className = 'sheet'; dlg.setAttribute('aria-labelledby', 'sheet-h');
    dlg.innerHTML = '<button type="button" class="sheet__grab" data-grab aria-label="Make the sheet taller or shorter"><i></i></button><div class="sheet__in"><div class="sheet__top"><h2 id="sheet-h">' + esc(C.label) + '</h2><button type="button" class="sheet__x" data-sheet-close>Close</button></div>' +
      '<div class="sheet__shared" hidden><p><span data-shared-n></span> <span data-shared-gone hidden>Some of these have already happened.</span></p><p class="sheet__sbtns"><button type="button" class="chip" data-shared-save>Save to yours</button><button type="button" class="chip" data-shared-look>Just look</button></p></div>' +
      '<div class="sheet__dates" hidden><p><b data-dates-label></b> <button type="button" data-dates-edit aria-expanded="false">Change dates</button></p><form data-dates-form hidden novalidate><label>From <input type="date" data-d-from></label><label>To <input type="date" data-d-to></label><button type="submit" class="chip">Set dates</button><button type="button" data-dates-auto>Match what’s saved</button><p class="pop__err" role="alert" data-d-err hidden></p></form></div>' +
      '<div class="sheet__list"></div><div class="sheet__map" hidden></div>' +
      '<p class="sheet__acts" hidden><button type="button" data-act="share">Share</button><button type="button" data-act="mail">Email it to me</button><button type="button" data-act="ics">Add to calendar</button></p><p class="sheet__toast" role="status" hidden></p>' +
      '<p class="sheet__book"></p><p class="bridge"><a href="' + esc(C.house) + '">Staying nearby? The farmhouse is minutes from Route 151 →</a></p></div>';
    doc.body.appendChild(dlg);
    dlg.addEventListener('close', function () { doc.documentElement.classList.remove('has-sheet'); if (shared) { shared = null; if (location.pathname === '/plan/') history.replaceState(null, '', '/whats-on/'); } if (opener && opener.focus && doc.contains(opener)) opener.focus(); opener = null; });
    dlg.addEventListener('submit', function (e) { var f = e.target.closest('[data-dates-form]'); if (!f) return; e.preventDefault(); var a = $('[data-d-from]', f).value, z = $('[data-d-to]', f).value, er = $('[data-d-err]', f), msg = !a || !z ? 'Choose both dates.' : !(a < z) ? 'The To date has to be after the From date.' : ''; er.textContent = msg; er.hidden = !msg; if (msg) return; var s = read(); s.dates = { from: a, to: z }; write(s); f.hidden = true; $('[data-dates-edit]', dlg).setAttribute('aria-expanded', 'false'); list(); });
    dlg.addEventListener('click', function (e) { var t = e.target;
      if (t === dlg && dlg.matches(':modal')) return dlg.close(); if (t.closest('[data-sheet-close]')) return dlg.close();
      if (t.closest('[data-grab]')) { if (!moved) snap(dlg.dataset.snap === 'full' ? 'half' : 'full'); return; }
      if (dlg.dataset.snap === 'peek') return snap('half');
      var d = t.closest('[data-drop]'); if (d) return void toggle(d.dataset.drop, d.dataset.id);
      var p = t.closest('[data-put]'); if (p) { var s = read(); (s.basket || []).forEach(function (b) { if (b.type === p.dataset.type && b.id === p.dataset.id) { if (b.on === p.dataset.put) delete b.on; else b.on = p.dataset.put; } }); write(s); return list(); }
      if (t.closest('[data-dates-edit]')) { var f = $('[data-dates-form]', dlg); f.hidden = !f.hidden; t.closest('[data-dates-edit]').setAttribute('aria-expanded', f.hidden ? 'false' : 'true'); return; }
      if (t.closest('[data-dates-auto]')) { var s2 = read(); delete s2.dates; write(s2); $('[data-dates-form]', dlg).hidden = true; return list(); }
      if (t.closest('[data-shared-save]')) { var s3 = read(), b3 = s3.basket || []; shared.basket.forEach(function (x) { if (!b3.some(function (y) { return y.type === x.type && y.id === x.id; })) b3.push(x); }); s3.basket = b3; write(s3); shared = null; history.replaceState(null, '', '/whats-on/'); paint(); list(); return say('Saved. ' + things(count()) + ' in your weekend.'); }
      if (t.closest('[data-shared-look]')) { banner = false; return list(); }
      var a = t.closest('[data-act]'); if (!a) return; var act = a.dataset.act;
      if (act === 'mail') { track('email_weekend', {}); location.href = 'mailto:?subject=' + encodeURIComponent('Your weekend around Afton') + '&body=' + encodeURIComponent(dlg._text()); }
      if (act === 'ics') { track('add_to_calendar', {}); var l = doc.createElement('a'); l.href = URL.createObjectURL(new Blob([dlg._ics()], { type: 'text/calendar' })); l.download = 'your-weekend-afton.ics'; l.click(); }
      if (act === 'share') { track('share_weekend', {}); var u = shareUrl(dlg._r); if (navigator.share) navigator.share({ title: 'Your weekend around Afton', url: u }).catch(function () {}); else if (navigator.clipboard) navigator.clipboard.writeText(u).then(function () { toast('Link copied'); }); else toast(u); } });
    // the drag handle: a swipe down makes the sheet shorter or closes it, a swipe up makes it taller
    var y0 = null, moved = false, top = function (e) { return e.target.closest('[data-grab], .sheet__top'); };
    dlg.addEventListener('pointerdown', function (e) { if (wide.matches || !top(e)) return; y0 = e.clientY; moved = false; });
    dlg.addEventListener('pointerup', function (e) { if (y0 == null) return; var dy = e.clientY - y0, s = dlg.dataset.snap; y0 = null; if (Math.abs(dy) < 40) return; moved = true; setTimeout(function () { moved = false; }, 50);
      if (dy > 0) { if (s === 'full') snap('half'); else dlg.close(); } else snap(s === 'peek' ? 'half' : 'full'); }); };
  // peek is a glance (not modal, the page stays usable); half and full are a modal dialog on a phone. On a desktop the sheet is a drawer and never modal.
  var snap = function (to) { if (!dlg) build(); var modal = !wide.matches && to !== 'peek'; if (dlg.open && dlg.matches(':modal') !== modal) { var keep = opener; opener = null; dlg.close(); opener = keep; }
    dlg.dataset.snap = wide.matches ? 'side' : to; if (!dlg.open) { if (modal) dlg.showModal(); else dlg.show(); } doc.documentElement.classList.add('has-sheet'); list(); };
  var open = function (to) { opener = doc.activeElement; snap(to || 'half'); track('open_weekend', { page_type: pageType }); };
  var peek = function () { if (wide.matches || (dlg && dlg.open)) return; opener = null; snap('peek'); setTimeout(function () { if (dlg.open && dlg.dataset.snap === 'peek') dlg.close(); }, 4000); };

  doc.addEventListener('click', function (e) { var t = e.target.closest && e.target.closest('button[data-add], [data-tray-open], a[data-book], a[data-out]'); if (!t) return;
    if (t.matches('[data-tray-open]')) { e.preventDefault(); if (dlg && dlg.open && dlg.dataset.snap !== 'peek') return dlg.close(); return open('half'); }
    if (t.matches('button[data-add]')) { e.preventDefault(); e.stopPropagation(); return void toggle(t.dataset.add, t.dataset.id, t.dataset.end); }
    if (t.matches('a[data-book]')) track('book_click', { page_type: pageType, placement: t.dataset.place || (t.closest('.hd') ? 'header' : 'body') });
    if (t.matches('a[data-out]')) track('event_outbound', { page_type: pageType, link_type: t.dataset.out }); }, true);
  addEventListener('storage', function (e) { if (e.key === KEY) paint(); });
  // Escape closes the drawer or the peek (a modal sheet closes by itself) and the phone menu; a tap elsewhere closes the menu
  var menu = $('.hd__menu');
  doc.addEventListener('keydown', function (e) { if (e.key !== 'Escape') return; if (menu && menu.open) { menu.open = false; return $('summary', menu).focus(); } if (dlg && dlg.open && !dlg.matches(':modal') && !doc.querySelector('dialog:modal')) dlg.close(); });
  if (menu) doc.addEventListener('click', function (e) { if (menu.open && !menu.contains(e.target)) menu.open = false; });
  var hd = $('.hd'); if (hd) { var sh = function () { hd.classList.toggle('is-scrolled', scrollY > 8); }; addEventListener('scroll', sh, { passive: true }); sh(); }
  paint(); dress();

  // A shared weekend: /plan/?b=e~id,p~slug&from=…&to=… opens the sheet on that list. This browser's own list is left alone
  // unless "Save to yours" is tapped. /plan/ with nothing to show goes to the guide.
  if (location.pathname === '/plan/') { var q = new URLSearchParams(location.search), b = (q.get('b') || '').split(',').map(function (x) { var m = x.match(/^([ep])~(.+)$/); return m ? { type: m[1] === 'e' ? 'event' : 'place', id: decodeURIComponent(m[2]) } : null; }).filter(Boolean);
    if (!b.length) location.replace('/whats-on/'); else { var f = q.get('from'), z = q.get('to'); shared = { basket: b, from: okDay(f) && okDay(z) && f < z ? f : '', to: okDay(f) && okDay(z) && f < z ? z : '' }; opener = null; snap('full'); } }
})({"wx":{"at":"2026-12-15T13:04:57.884Z","max":24,"days":{"2026-12-15":"Rain showers, high 64°, low 30°, 79% chance of rain","2026-12-16":"Sunny, high 43°, low 23°","2026-12-17":"Sunny, high 44°, low 30°","2026-12-18":"Sunny, high 48°, low 26°","2026-12-19":"Mostly sunny, high 44°, low 26°","2026-12-20":"Mostly sunny, high 50°, low 33°","2026-12-21":"Sunny, high 55°, low 35°"}},"url":"https://partners.eviivo.com/BeStillGetaways/p/united-states/virginia/afton/afton-awaits/aftonawaits22920?refresh_all=true","start":"startdate","end":"enddate","extra":{"adults1":"6","children1":"0"},"noCheckIn":["2026-12-25"],"open":[{"from":"2026-12-18","to":"2026-12-20"},{"from":"2026-12-23","to":"2026-12-26"},{"from":"2027-01-15","to":"2027-01-17"},{"from":"2027-02-12","to":"2027-02-14"}],"midweek":[["2026-12-01","2026-12-10"],["2026-12-13","2026-12-24"],["2026-12-26","2026-12-26"]],"known":"2026-12-31","house":"/farmhouse/","label":"Your weekend","at":[37.94,-78.84]});
