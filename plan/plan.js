// The "Your weekend" page (/plan/): put what was saved on the days of the stay, see it on a map, share it.
// Everything lives in this browser (localStorage, through tray.js). A shared link (/plan/?b=…&from=…&to=…) opens
// read-only and never touches this browser's own list unless "Make a copy" is chosen.
(function () {
  var A = window.aa, doc = document; if (!A) return;
  var $ = A.$, $$ = A.$$, esc = A.esc, today = A.today, next = A.next, fmt = A.fmt, track = A.track, say = A.say;
  var root = $('[data-plan]'); if (!root) return;
  var house = A.C.at, wide = matchMedia('(min-width: 900px)');

  // ---- a shared link ----
  var parse = function (s) { return (s || '').split(',').map(function (x) { var m = x.match(/^([ep])~(.+?)(?:~(\d+))?$/); return m ? { type: m[1] === 'e' ? 'event' : 'place', id: decodeURIComponent(m[2]), k: m[3] } : null; }).filter(Boolean); };
  var example = /[?&]example=1/.test(location.search) && !!root.dataset.example;
  var shared = (function () { var q = new URLSearchParams(example ? root.dataset.example : location.search), b = parse(q.get('b')); if (!b.length) return null;
    var f = q.get('from'), z = q.get('to'), ok = A.okDay(f) && A.okDay(z) && f < z;
    b.forEach(function (x) { if (x.k != null && ok) x.on = next(f, +x.k); delete x.k; }); return { basket: b, from: ok ? f : '', to: ok ? z : '' }; })();
  var looking = false, ro = function () { return !!shared; };
  var cur = function () { return shared ? shared.basket : A.basket(); };
  var range = function (it) { if (shared) return shared.from ? [shared.from, shared.to] : A.auto(it); return A.dates(it); };

  var want = '', steps = false, badDates = false;   // badDates: the date fields hold something wrong, so they are left as typed   // want: the day the tray is showing things for; steps: the finished guide is open again
  var guideLink = function (a, z) { return '/whats-on/?when=dates&from=' + a + '&to=' + z; };
  var D = null, drive = null, viewed = false, mapDay = '', V = null;   // V: what is on the page now (days, placed, loose)
  var short = function (d) { return fmt(d, { weekday: 'short' }); }, long = function (d) { return fmt(d, { weekday: 'long' }); };
  var span = function (a, z) { var m = function (d) { return fmt(d, { month: 'short' }); }; return a.slice(0, 7) === z.slice(0, 7) ? m(a) + ' ' + +a.slice(8) + ' to ' + +z.slice(8) : m(a) + ' ' + +a.slice(8) + ' to ' + m(z) + ' ' + +z.slice(8); };
  var key = function (i) { return i.b.type + '|' + i.b.id; };
  var movable = function (i) { return !!i.p || A.isRun(i.e); };
  var runsOn = function (i, d) { return !i.e || ((i.e.seriesStart || A.dayOf(i.e)) <= d && i.e.through >= d); };
  var between = function (a, z) { if (!drive || !a.place || !z.place || a.place === z.place) return null; var x = drive.at[a.place], y = drive.at[z.place]; if (x == null || y == null) return null; var m = drive.minutes[x][y]; return m == null ? null : Math.max(1, Math.round(m)); };

  // ---- lay the list out: which things are on which day, and which are on no day ----
  var layout = function () { var it = A.items(D, cur()), r = range(it), days = [], d;
    if (r) for (d = r[0]; d <= r[1] && days.length < 15; d = next(d)) days.push(d);   // up to 14 nights
    var by = {}, loose = [], out = 0; days.forEach(function (x) { by[x] = { timed: [], rest: [], put: [] }; });
    it.ev.forEach(function (i) { var x = A.dayOf(i.e); if (by[x]) by[x][A.noTime(i.e) ? 'rest' : 'timed'].push(i); else { i.outside = true; out++; loose.push(i); } });
    it.any.forEach(function (i) { var x = i.b.on; if (x && by[x] && runsOn(i, x)) by[x].put.push(i); else { if (x && r) { i.outside = true; out++; } loose.push(i); } });
    var n = 0; days.forEach(function (x) { by[x].all = by[x].timed.concat(by[x].rest, by[x].put); by[x].all.forEach(function (i) { if (i.ll) i.n = ++n; }); });
    return { it: it, r: r, days: days, by: by, loose: loose, out: out, n: it.ev.length + it.any.length }; };

  var moveMenu = function (i, v) { if (ro() || !movable(i)) return '';
    var on = i.b.on && v.by[i.b.on] ? i.b.on : '', opts = v.days.filter(function (d) { return d !== on && runsOn(i, d); }).map(function (d) { return '<li role="none"><button type="button" role="menuitem" tabindex="-1" data-move="' + d + '">' + esc(long(d)) + '</button></li>'; }).join('');
    if (on) { var put = v.by[on].put, k = put.indexOf(i); if (k > 0) opts += '<li role="none"><button type="button" role="menuitem" tabindex="-1" data-nudge="-1">Earlier in the day</button></li>'; if (k < put.length - 1) opts += '<li role="none"><button type="button" role="menuitem" tabindex="-1" data-nudge="1">Later in the day</button></li>';
      opts += '<li role="none"><button type="button" role="menuitem" tabindex="-1" data-move="">Not on a day yet</button></li>'; }
    if (!opts) return '';
    return '<span class="mv"><button type="button" class="mv__b" aria-haspopup="menu" aria-expanded="false" aria-label="Move ' + esc(i.name) + ' to another day">Move to…</button><ul class="mv__m" role="menu" hidden>' + opts + '</ul></span>'; };
  var item = function (i, v, time, note) { var m = D.M[i.place], meta = [i.e ? i.e.venueName : '', m != null ? m + ' min from the house' : '', note || ''].filter(Boolean).join(' · ');
    var chips = !ro() && movable(i) && !(i.b.on && v.by[i.b.on]) && v.days.length && v.days.length <= 7 ? '<span class="pi__chips" role="group" aria-label="Put ' + esc(i.name) + ' on a day">' + v.days.filter(function (d) { return runsOn(i, d); }).map(function (d) { return '<button type="button" class="chip' + (d === want ? ' is-want' : '') + '" data-move="' + d + '">' + esc(short(d)) + '</button>'; }).join('') + '</span>' : '';
    return '<li class="pi" data-type="' + i.b.type + '" data-id="' + esc(i.b.id) + '"' + (!ro() && movable(i) ? ' draggable="true"' : '') + '><span class="pi__t">' + (i.n ? '<b class="pi__n" aria-hidden="true">' + i.n + '</b>' : '') + esc(time || '') + '</span><span class="pi__b"><a href="' + esc(i.url) + '">' + esc(i.name) + '</a>' + (meta ? '<small>' + esc(meta) + '</small>' : '') + chips + (addrOf(i) || phoneOf(i) ? '<small class="pi__addr">' + esc([addrOf(i), phoneOf(i)].filter(Boolean).join(' · ')) + '</small>' : '') + '</span><span class="pi__c">' + moveMenu(i, v) + calMenu(i, v) + (ro() ? '' : '<button type="button" class="pi__rm" data-drop aria-label="Remove ' + esc(i.name) + '">Remove</button>') + '</span></li>'; };

  // a shared weekend: the events on it that are over are listed, not dropped without a word (names from the ledger of past events)
  var past = null, askedPast = false, drawGone = function (v) { var box = $('[data-gone]', root), lost = shared && !example ? v.it.lost : []; box.hidden = !lost.length; if (!lost.length) return;
    if (!past && !askedPast) { askedPast = true; fetch('/whats-on/past.json').then(function (r) { return r.json(); }).then(function (j) { past = j; draw(); }).catch(function () { past = {}; draw(); }); }
    $('ul', box).innerHTML = lost.map(function (x) { var id = x.id, was = past && (past[id] || past[id.replace(/-\d{4}-\d\d-\d\d$/, '')]), key = was && past[id] ? id : id.replace(/-\d{4}-\d\d-\d\d$/, '');
      if (x.e) return '<li><span>' + esc(x.e.title) + '</span><small>' + esc([A.dayShort(x.e.through || A.dayOf(x.e)), x.e.venueName].filter(Boolean).join(' · ')) + '</small></li>';
      if (was) return '<li><a href="/whats-on/e/' + esc(key) + '/">' + esc(was.title) + '</a><small>' + esc([A.dayShort(was.through || was.day), was.venue].filter(Boolean).join(' · ')) + '</small></li>';
      return '<li><span>An event that is no longer listed</span></li>'; }).join(''); };
  var draw = window.aaPlanDraw = function () { if (!D) return; var v = V = layout(), r = v.r, h = '';
    $('[data-empty]', root).hidden = !!v.n || ro(); $('[data-body]', root).hidden = !v.n;
    // the shared banner
    var sb = $('[data-shared]', root); sb.hidden = !shared; if (shared) { $('[data-shared-gone]', sb).hidden = example || !v.it.gone; $('[data-shared-btns]', sb).hidden = example || looking || !v.n; var xb = $('[data-example-btns]', sb); xb.hidden = !example; if (example && !xb.firstChild) xb.innerHTML = '<a class="btn" href="/whats-on/">Start your own</a>'; if (example) $('[data-shared-msg]', sb).textContent = 'This is an example.'; if (!v.n && !example) $('[data-shared-msg]', sb).textContent = 'Nothing on this shared weekend is still coming up.'; }
    drawGone(v);
    if (!v.n) return;
    // the three steps, and the way back to the guide with the dates kept
    var S = A.read(), gd = $('[data-guide]', root), ad = $('[data-add-more]', root); gd.hidden = ro(); ad.parentNode.hidden = ro(); ad.href = r ? guideLink(r[0], r[1]) : '/whats-on/';
    if (!ro()) { var done = [!!r, !v.loose.length, !!S.sent], all = done[0] && done[1] && done[2];
      gd.innerHTML = (all ? '<p>Plan complete. <button type="button" data-steps aria-expanded="' + steps + '">' + (steps ? 'Hide steps' : 'Show steps') + '</button></p>' : '') + (all && !steps ? '' : '<ol aria-label="Three steps">' + ['Set your dates', 'Put places on a day', 'Share it with your group'].map(function (t, k) { return '<li' + (done[k] ? ' class="is-done"' : '') + '>' + t + (done[k] ? '<span class="vh"> (done)</span>' : '') + '</li>'; }).join('') + '</ol>'); }
    var dh = $('[data-draghint]', root); dh.hidden = ro() || S.dragOff || v.n < 2;
    if (want && (v.days.indexOf(want) < 0 || !v.loose.some(function (i) { return movable(i) && runsOn(i, want); }))) want = '';
    // dates
    var f = $('[data-from]', root), z = $('[data-to]', root); if (!badDates && doc.activeElement !== f && doc.activeElement !== z) { f.value = r ? r[0] : ''; z.value = r ? r[1] : ''; } f.min = today; f.disabled = z.disabled = ro();
    var o = $('[data-out]', root); o.hidden = !v.out; if (v.out) o.innerHTML = esc(A.things(v.out) + (v.out === 1 ? ' is' : ' are') + ' outside these dates.') + ' <button type="button" data-show-out>Show ' + (v.out === 1 ? 'it' : 'them') + '</button>';
    // the days
    v.days.forEach(function (d) { var g = v.by[d], w = A.wx(d), rows = '', prev = null;
      g.all.forEach(function (i) { var hop = prev && between(prev, i); if (hop != null) rows += '<li class="pi__drive">' + hop + ' min drive</li>';
        rows += item(i, v, g.timed.indexOf(i) >= 0 ? A.clock(i.e) : '', i.e && A.isRun(i.e) ? A.runLabel(i.e) : g.rest.indexOf(i) >= 0 ? 'Time not listed' : ''); prev = i; });
      h += '<section class="pd" data-drop-day="' + d + '" aria-labelledby="pd-' + d + '"><h2 id="pd-' + d + '">' + esc(A.dayName(d)) + '</h2>' + (w ? '<p class="pd__wx">' + esc(w) + '</p>' : '') + (rows ? '<ul>' + rows + '</ul>' : '<p class="pd__none"><span>Nothing on ' + esc(long(d)) + ' yet.</span>' + (ro() ? '' : (v.loose.some(function (i) { return movable(i) && runsOn(i, d); }) ? ' <button type="button" data-from-saved="' + d + '">Add from your saved places</button>' : '') + ' <a href="' + guideLink(d, d) + '">Find something for ' + esc(long(d)) + '</a>') + '</p>') + '</section>'; });
    $('[data-days]', root).innerHTML = h;
    var tray = $('[data-tray]', root), shown = want ? v.loose.filter(function (i) { return movable(i) && runsOn(i, want); }) : v.loose; tray.hidden = !v.loose.length && ro();
    var tl = $('[data-tray-line]', tray); tl.innerHTML = !v.loose.length ? 'Everything has a day.' : want ? 'Saved places that can go on ' + esc(long(want)) + '. <button type="button" data-from-saved="">Show all ' + v.loose.length + '</button>' : ro() ? '' : 'Choose a day for each.'; tl.hidden = !tl.innerHTML;
    // only a dated event that falls outside the dates is marked, with its date
    $('ul', tray).innerHTML = shown.map(function (i) { return item(i, v, '', i.e ? (A.isRun(i.e) ? A.runLabel(i.e) : A.dayShort(A.dayOf(i.e)) + (r ? ' · outside ' + (ro() ? 'these' : 'your') + ' dates' : '')) : ''); }).join('');
    $('[data-acts]', root).hidden = ro(); $('[data-acts-note]', root).hidden = ro();
    var mb = $('[data-menu="mail"]', root), mc = $('[data-mail-change]', root), how0 = wide.matches && S.mail; mc.hidden = !how0; if (how0) mb.removeAttribute('aria-haspopup'); else mb.setAttribute('aria-haspopup', 'menu'); mb.title = how0 && MAIL[how0] ? 'Opens ' + MAIL[how0][0] : '';
    drawPrint(v);
    // where to stay: one line
    var st = $('[data-stay]', root), first = null; v.days.some(function (d) { return (first = v.by[d].all[0]); });
    st.hidden = !r; if (r) { var open = A.isOpen(r[0], r[1]), m = first && D.M[first.place];
      // a dated link only when the owners' calendar says every night is open; booked says so; unknown asks without dates
      $('[data-stay-text]', st).innerHTML = open === false ? 'Afton Awaits is booked those dates.' : 'Need somewhere to stay those nights? ' + (m != null ? 'Afton Awaits is ' + m + (m === 1 ? ' minute' : ' minutes') + ' from your first stop. ' : '') + '<a data-book data-place="plan" target="_blank" rel="noopener" href="' + esc(open ? A.bookLink(r[0], r[1]) : A.bookLink()) + '">' + (open ? 'Check ' + esc(span(r[0], r[1])) : 'Check dates at Afton Awaits') + ' <span aria-hidden="true">→</span><span class="vh"> (opens in a new tab)</span></a>'; A.dress(); }
    // the map's day chips
    var mc = $('[data-mapdays]', root); if (mapDay && v.days.indexOf(mapDay) < 0) mapDay = '';
    mc.innerHTML = v.days.length > 1 ? ['<button type="button" class="chip" data-mapday="" aria-pressed="' + !mapDay + '">All days</button>'].concat(v.days.map(function (d) { return '<button type="button" class="chip" data-mapday="' + d + '" aria-pressed="' + (mapDay === d) + '">' + esc(short(d)) + '</button>'; })).join('') : '';
    if (wide.matches || root.dataset.tab === 'map') drawMap();
    if (!viewed) { viewed = true; track('plan_view', { items: v.n, shared: shared ? 1 : 0 }); } };

  // ---- the map: the saved things, numbered in day order, and the house ----
  var map, marks = [], mapLib;
  var drawMap = function () { var v = V; if (!v) return; var pts = [];
    if (mapDay) pts = v.by[mapDay].all; else { v.days.forEach(function (d) { pts = pts.concat(v.by[d].all); }); pts = pts.concat(v.loose); }
    pts = pts.filter(function (i) { return i.ll; });
    var go = function () { if (!map) { map = new maplibregl.Map({ container: 'pl-map', style: 'https://tiles.openfreemap.org/styles/bright', center: [house[1], house[0]], zoom: 9.5, attributionControl: { compact: true } }); map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right'); var hm = doc.createElement('div'); hm.className = 'pin pin--house'; hm.title = 'The house (approximate)'; new maplibregl.Marker({ element: hm }).setLngLat([house[1], house[0]]).addTo(map); }
      marks.forEach(function (m) { m.remove(); }); marks = []; var bb = new maplibregl.LngLatBounds([house[1], house[0]], [house[1], house[0]]);
      pts.forEach(function (i) { var el = doc.createElement('div'); el.className = 'pin' + (i.n ? ' pin--n' : ''); el.title = i.name; if (i.n) el.textContent = i.n; marks.push(new maplibregl.Marker({ element: el }).setLngLat([i.ll[1], i.ll[0]]).addTo(map)); bb.extend([i.ll[1], i.ll[0]]); });
      map.resize(); map.fitBounds(bb, { padding: 48, maxZoom: 12, duration: 0 }); };
    if (window.maplibregl) return go(); if (mapLib) { mapLib = go; return; } mapLib = go;
    var l = doc.createElement('link'); l.rel = 'stylesheet'; l.href = '/plan/vendor/maplibre-gl.css'; doc.head.appendChild(l);
    var s = doc.createElement('script'); s.src = '/plan/vendor/maplibre-gl.js'; s.onload = function () { mapLib(); }; doc.head.appendChild(s); };

  // ---- changing the list (this browser's own only) ----
  var find = function (b, t, id) { for (var k = 0; k < b.length; k++) if (b[k].type === t && b[k].id === id) return k; return -1; };
  var move = function (t, id, day, before) { if (ro()) return; var s = A.read(), b = s.basket || [], k = find(b, t, id); if (k < 0) return; var x = b.splice(k, 1)[0], from = x.on || '';
    if (day) x.on = day; else delete x.on; var at = before ? find(b, before[0], before[1]) : -1; if (at >= 0) b.splice(at, 0, x); else b.push(x);
    s.basket = b; A.write(s); draw(); say(day ? 'Moved to ' + long(day) + '.' : 'Moved to Not on a day yet.'); if (from !== (day || '')) track('plan_move_item', { to: day ? 'day' : 'none' }); refocus(t, id); };
  var nudge = function (t, id, dir) { var s = A.read(), b = s.basket || [], k = find(b, t, id); if (k < 0 || !V) return; var put = (V.by[b[k].on] || { put: [] }).put, at = -1; put.forEach(function (i, n) { if (i.b.type === t && i.b.id === id) at = n; }); var other = put[at + dir]; if (!other) return;
    var j = find(b, other.b.type, other.b.id), tmp = b[k]; b[k] = b[j]; b[j] = tmp; s.basket = b; A.write(s); draw(); say(dir < 0 ? 'Moved earlier.' : 'Moved later.'); refocus(t, id); };
  var refocus = function (t, id) { var li = $$('.pi', root).filter(function (x) { return x.dataset.type === t && x.dataset.id === id; })[0], b = li && ($('.mv__b', li) || $('.pi__rm', li)); if (b) b.focus(); };
  var closeMenus = function (focus) { $$('.mv__m', root).forEach(function (m) { if (m.hidden) return; m.hidden = true; var b = m.previousElementSibling; b.setAttribute('aria-expanded', 'false'); if (focus) b.focus(); }); };

  // ---- share, text, email, calendar, print ----
  var TITLE = 'Our weekend around Afton';
  var ordered = function (v) { var o = []; v.days.forEach(function (d) { o = o.concat(v.by[d].all); }); return o.concat(v.loose); };
  var shareUrl = function (v) { var r = v.r; return location.origin + '/plan/?b=' + ordered(v).map(function (i) { var k = r && i.b.on && v.by[i.b.on] && movable(i) ? Math.round((Date.parse(i.b.on) - Date.parse(r[0])) / 864e5) : null; return (i.b.type === 'event' ? 'e' : 'p') + '~' + encodeURIComponent(i.b.id) + (k != null ? '~' + k : ''); }).join(',') + (r ? '&from=' + r[0] + '&to=' + r[1] : ''); };
  var heading = function (v) { return TITLE + (v.r ? ', ' + span(v.r[0], v.r[1]) : ''); };
  var addrOf = function (i) { return (i.e ? i.e.address : i.p && i.p.address) || ''; };
  var phoneOf = function (i) { return (i.p && i.p.phone) || ''; };
  var venueOf = function (i) { return i.e && i.e.venueName && i.e.venueName !== i.name ? i.e.venueName : ''; };
  var dirOf = function (i) { return i.ll ? 'https://www.google.com/maps/dir/?api=1&destination=' + i.ll[0] + ',' + i.ll[1] : ''; };
  var nightly = function (i) { return !!i.e && A.isRun(i.e) && /^nightly/i.test(A.runLabel(i.e)); };
  // the word for when: its time, "Nightly" or "Daily" for a run, "All day", or the place's hours when the list has them
  var timeWord = function (i, g) { if (g && g.timed.indexOf(i) >= 0) return A.clock(i.e); if (i.e && A.isRun(i.e)) return nightly(i) ? 'Nightly' : 'Daily'; if (i.p && typeof i.p.hours === 'string') return i.p.hours; return ''; };
  // one line for a text or a group chat: under 200 characters, "and 3 more" when the list runs longer
  var summary = function (v, max) { max = max || 200; var head = heading(v) + ': ', parts = [], total = v.loose.length;
    v.days.forEach(function (d) { var g = v.by[d]; g.all.forEach(function (i, k) { var w = g.timed.indexOf(i) >= 0 ? A.clock(i.e) : ''; total++;
      parts.push({ first: k === 0, t: (k === 0 ? short(d) + ' ' : '') + [w, i.name.replace(/^live music:\s*/i, '')].filter(Boolean).join(' ') + (w && venueOf(i) ? ' at ' + venueOf(i) : '') }); }); });
    var out = '', n = 0; for (var k = 0; k < parts.length; k++) { var nx = out + (!k ? '' : parts[k].first ? ' · ' : ', ') + parts[k].t, left = total - (k + 1); if (k && (head + nx + (left ? ' and ' + left + ' more' : '')).length >= max) break; out = nx; n = k + 1; }
    return head + out + (total - n ? (out ? ' and ' : '') + (total - n) + ' more' : ''); };
  // the email: by day, each thing with its time, address and a directions link, the drive between two, then the link.
  // `lean` drops detail (1 the directions, 2 the addresses, 3 the drives) for a mail app that cuts a long link short.
  var text = function (v, lean) { lean = lean || 0; var out = [heading(v), ''];
    v.days.forEach(function (d) { var g = v.by[d]; if (!g.all.length) return; out.push(A.dayName(d));
      g.all.forEach(function (i, k) { var hop = k && lean < 3 ? between(g.all[k - 1], i) : null; if (hop != null) out.push('  (' + hop + ' min drive)');
        out.push([timeWord(i, g), i.name + (venueOf(i) ? ', ' + venueOf(i) : '')].filter(Boolean).join('  '));
        if (lean < 2 && addrOf(i)) out.push('  ' + addrOf(i)); if (lean < 1 && dirOf(i)) out.push('  Directions: ' + dirOf(i)); }); out.push(''); });
    if (v.loose.length) { out.push('Not on a day yet'); v.loose.forEach(function (i) { out.push(i.name); if (lean < 2 && addrOf(i)) out.push('  ' + addrOf(i)); }); out.push(''); }
    out.push('The plan: ' + shareUrl(v), '', 'Planned with the free weekend planner at aftonawaits.com'); return out.join('\n'); };
  var enc = encodeURIComponent;
  // some Windows mail apps cut a mailto link at about 2,000 characters: the lines get shorter until the plan's link fits
  var mailto = function (v) { var u = ''; for (var l = 0; l < 4; l++) { u = 'mailto:?subject=' + enc(heading(v)) + '&body=' + enc(text(v, l)); if (u.length <= 1800) break; } return u; };
  var MAIL = { gmail: ['Gmail', function (v) { return 'https://mail.google.com/mail/?view=cm&fs=1&su=' + enc(heading(v)) + '&body=' + enc(text(v)); }],
    outlook: ['Outlook.com', function (v) { return 'https://outlook.live.com/mail/0/deeplink/compose?subject=' + enc(heading(v)) + '&body=' + enc(text(v)); }],
    office: ['Outlook (work or school)', function (v) { return 'https://outlook.office.com/mail/deeplink/compose?subject=' + enc(heading(v)) + '&body=' + enc(text(v)); }],
    app: ['Mail app', mailto] };
  var copyText = function (t, done) { if (navigator.clipboard) navigator.clipboard.writeText(t).then(function () { toast(done); }, function () { prompt('Copy this', t); }); else prompt('Copy this', t); };
  var sendMail = function (how) { track('email_weekend', { how: how }); if (how === 'copy') return copyText(text(V), 'Copied. Paste it into an email.'); var u = MAIL[how][1](V); if (how === 'app') location.href = u; else window.open(u, '_blank', 'noopener'); };

  // a wall-clock time in Virginia on a given day, as a moment
  var east = function (d, hm) { var t = Date.parse(d + 'T' + hm + ':00Z'), c; for (var k = 5; k >= 4; k--) { c = new Date(t + k * 36e5); if (c.toLocaleTimeString('en-GB', { timeZone: 'America/New_York', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).slice(0, 5) === hm) return c; } return new Date(t + 5 * 36e5); };
  // When a thing sits in a calendar. A timed event keeps its hours. A nightly run and a place never take the whole day:
  // they use their own hours when the data has them, otherwise a two-hour slot (evening for a nightly run; 1 PM, then 3 PM, for places).
  var two = function (a) { return new Date(+a + 2 * 36e5); };
  var slot = function (i, d, g) { var e = i.e, a, sch = e && e.eventSchedule;
    if (e && g.timed.indexOf(i) >= 0 && !e.allDay) { a = new Date(e.start); return { a: a, z: e.end ? new Date(e.end) : two(a) }; }
    if (e && !A.isRun(e)) return { day: d };   // a dated event with no time listed stays on its day without a time
    if (e) { var own = sch && sch.times && sch.times[d]; if (own) { a = new Date(own.start); return { a: a, z: own.end ? new Date(own.end) : two(a) }; }
      if (sch && sch.startTime) { a = east(d, sch.startTime.slice(0, 5)); return { a: a, z: sch.endTime ? east(d, sch.endTime.slice(0, 5)) : two(a) }; }
      a = east(d, nightly(i) ? '18:00' : '13:00'); return { a: a, z: two(a), note: 'The venue lists no hours for this, so the time here only holds its place. Check before you go.' }; }
    var k = Math.max(0, g.put.filter(function (x) { return !x.e; }).indexOf(i)); a = east(d, ('0' + Math.min(13 + 2 * k, 19)).slice(-2) + ':00');
    return { a: a, z: two(a), note: 'A two-hour slot to hold this in your day. Check the opening hours before you go.' }; };
  var calOf = function (i, d, v) { var g = v.by[d], e = i.e, s = slot(i, d, g), blurb = e ? e.description : (i.p && (i.p.blurb || '')), dir = dirOf(i);
    return { i: i, d: d, s: s, title: i.name, loc: [e ? e.venueName : i.p.name, addrOf(i)].filter(Boolean).join(', '),
      desc: [blurb, s.note, addrOf(i), dir ? 'Directions: ' + dir : '', 'The plan: ' + shareUrl(v)].filter(Boolean).join('\n\n'), url: location.origin + i.url }; };
  var calAll = function (v) { var o = []; v.days.forEach(function (d) { v.by[d].all.forEach(function (i) { o.push(calOf(i, d, v)); }); }); return o; };
  var utc = function (t) { return t.toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z'; }, ymd = function (d) { return d.replace(/-/g, ''); };
  // RFC 5545: no line over 75 octets; a longer one continues on the next line after a space
  var fold = function (l) { var out = '', n = 0; for (var k = 0; k < l.length; k++) { var ch = l.charAt(k), c = l.charCodeAt(k); if (c >= 0xd800 && c <= 0xdbff) ch += l.charAt(++k); var w = unescape(enc(ch)).length; if (n + w > 75) { out += '\r\n '; n = 1; } out += ch; n += w; } return out; };
  var ics = function (list) { var z = function (s) { return String(s).replace(/([,;\\])/g, '\\$1').replace(/\r?\n/g, '\\n'); }, now = utc(new Date());
    var L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Afton Awaits//Your weekend//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:' + TITLE, 'X-WR-TIMEZONE:America/New_York'];
    list.forEach(function (c) { L.push('BEGIN:VEVENT', 'UID:' + c.i.b.id + '-' + c.d + '@aftonawaits.com', 'DTSTAMP:' + now);
      if (c.s.day) L.push('DTSTART;VALUE=DATE:' + ymd(c.s.day), 'DTEND;VALUE=DATE:' + ymd(next(c.s.day))); else L.push('DTSTART:' + utc(c.s.a), 'DTEND:' + utc(c.s.z));
      L.push('SUMMARY:' + z(c.title), 'LOCATION:' + z(c.loc), 'DESCRIPTION:' + z(c.desc), 'URL:' + c.url, 'END:VEVENT'); });
    L.push('END:VCALENDAR'); return L.map(fold).join('\r\n') + '\r\n'; };
  var gcal = function (c) { return 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + enc(c.title) + '&dates=' + (c.s.day ? ymd(c.s.day) + '/' + ymd(next(c.s.day)) : utc(c.s.a) + '/' + utc(c.s.z)) + '&location=' + enc(c.loc) + '&details=' + enc(c.desc); };
  var ocal = function (c) { var iso = function (t) { return t.toISOString().slice(0, 19) + 'Z'; };
    return 'https://outlook.live.com/calendar/0/deeplink/compose?path=%2Fcalendar%2Faction%2Fcompose&rru=addevent&subject=' + enc(c.title) + (c.s.day ? '&allday=true&startdt=' + c.s.day + '&enddt=' + next(c.s.day) : '&startdt=' + enc(iso(c.s.a)) + '&enddt=' + enc(iso(c.s.z))) + '&location=' + enc(c.loc) + '&body=' + enc(c.desc); };
  var download = function (list, name) { var l = doc.createElement('a'); l.href = URL.createObjectURL(new Blob([ics(list)], { type: 'text/calendar' })); l.download = name; l.click(); };
  var calWhen = function (c) { return short(c.d) + (c.s.day ? '' : ' ' + c.s.a.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'America/New_York' }).replace(':00', '')); };
  // each thing on a day has its own "Add to calendar": the file for Apple Calendar or the Outlook app, or a link for Google Calendar or Outlook.com
  var calMenu = function (i, v) { if (ro()) return ''; var d = i.e && !A.isRun(i.e) ? A.dayOf(i.e) : i.b.on; if (!d || !v.by[d] || v.by[d].all.indexOf(i) < 0) return ''; var c = calOf(i, d, v);
    return '<span class="mv"><button type="button" class="mv__b" aria-haspopup="menu" aria-expanded="false" aria-label="Add ' + esc(i.name) + ' to your calendar">Add to calendar</button><ul class="mv__m" role="menu" hidden><li role="none"><button type="button" role="menuitem" tabindex="-1" data-cal1="' + d + '">Apple Calendar or Outlook app</button></li><li role="none"><a role="menuitem" tabindex="-1" target="_blank" rel="noopener" href="' + esc(gcal(c)) + '">Google Calendar</a></li><li role="none"><a role="menuitem" tabindex="-1" target="_blank" rel="noopener" href="' + esc(ocal(c)) + '">Outlook.com</a></li></ul></span>'; };
  var toastT = 0, toast = function (t) { var el = $('[data-toast]', root); el.textContent = t; el.hidden = false; say(t); clearTimeout(toastT); toastT = setTimeout(function () { el.hidden = true; }, 4000); };
  // print: the dates as words, and a QR code of the shared link (plan/qr.js, loaded once the page has drawn)
  var qrAsked = false, drawPrint = function (v) { var pd = $('[data-pdates]', root); if (pd) pd.textContent = v.r ? A.dayShort(v.r[0]) + ' to ' + A.dayShort(v.r[1]) : '';
    var box = $('[data-qr]', root); if (!box) return; if (!window.qrcode) { if (!qrAsked) { qrAsked = true; var sc = doc.createElement('script'); sc.src = '/plan/qr.js'; sc.onload = function () { if (V) drawPrint(V); }; doc.head.appendChild(sc); } return; }
    try { var q = window.qrcode(0, 'L'); q.addData(shareUrl(v)); q.make(); box.innerHTML = q.createSvgTag({ cellSize: 2, margin: 0, scalable: true }); } catch (err) { box.innerHTML = ''; } };

  // ---- a shared weekend: copy it into this browser's own, or just look ----
  var liveShared = function () { return V ? ordered(V).map(function (i) { return i.b; }) : []; };
  var copy = function () { if (example) return; var s = A.read(), b = s.basket || []; liveShared().forEach(function (x) { if (find(b, x.type, x.id) < 0) b.push(x.on ? { type: x.type, id: x.id, on: x.on } : { type: x.type, id: x.id }); });
    s.basket = b; if (!s.dates && shared.from) s.dates = { from: shared.from, to: shared.to }; A.write(s); track('plan_copy', { items: shared.basket.length }); shared = null; history.replaceState(null, '', '/plan/'); A.paint(); say('Copied. ' + A.things(A.count()) + ' in your weekend.'); };

  root.addEventListener('click', function (e) { var t = e.target, li = t.closest('.pi'), b;
    // Email the plan: on a phone it opens the mail app; on a computer it asks which mail once, then remembers
    if ((b = t.closest('[data-menu="mail"]')) && V) { var sm = A.read(); if (!sm.sent && !ro()) { sm.sent = 1; A.write(sm); setTimeout(draw, 0); } if (!wide.matches) return sendMail('app'); if (sm.mail && (MAIL[sm.mail] || sm.mail === 'copy')) return sendMail(sm.mail); }
    if (t.closest('[data-mail-change]')) { b = $('[data-menu="mail"]', root); var mm = b.nextElementSibling; closeMenus(); mm.hidden = false; b.setAttribute('aria-expanded', 'true'); return $('[role=menuitem]', mm).focus(); }
    if ((b = t.closest('[data-mail]')) && V) { var sv = A.read(); sv.mail = b.dataset.mail; A.write(sv); closeMenus(); sendMail(b.dataset.mail); return draw(); }
    if ((b = t.closest('[data-cal]')) && V) { var how = b.dataset.cal, list = calAll(V), lo = V.loose.length; closeMenus(); track('add_to_calendar', { how: how }); var co = $('[data-calout]', root);
      if (how === 'ics') { co.hidden = true; download(list, 'our-weekend-afton.ics'); return toast('Added ' + list.length + '.' + (lo ? ' ' + lo + ' saved ' + (lo === 1 ? (V.loose[0].p ? 'place has' : 'event has') : 'things have') + ' no day yet.' : '')); }
      co.innerHTML = '<p>' + (how === 'google' ? 'Google Calendar' : 'Outlook.com') + ' takes one at a time. Each link opens it with the details filled in.' + (lo ? ' ' + lo + ' saved ' + (lo === 1 ? 'thing has' : 'things have') + ' no day yet.' : '') + '</p><ul>' + list.map(function (c) { return '<li><a target="_blank" rel="noopener" href="' + esc(how === 'google' ? gcal(c) : ocal(c)) + '">' + esc(calWhen(c) + ' · ' + c.title) + '<span class="vh"> (opens in a new tab)</span></a></li>'; }).join('') + '</ul>'; co.hidden = false; return $('a', co).focus(); }
    if ((b = t.closest('[data-cal1]')) && li && V) { var it1 = ordered(V).filter(function (x) { return x.b.type === li.dataset.type && x.b.id === li.dataset.id; })[0]; closeMenus(); if (!it1) return; track('add_to_calendar', { how: 'ics-one' }); download([calOf(it1, b.dataset.cal1, V)], it1.b.id.slice(0, 40) + '.ics'); return toast('Added 1.'); }
    if (t.closest('.mv__m a')) return void setTimeout(closeMenus, 0);
    if ((b = t.closest('.mv__b'))) { var m = b.nextElementSibling, was = m.hidden; closeMenus(); if (was) { m.hidden = false; b.setAttribute('aria-expanded', 'true'); $('[role=menuitem]', m).focus(); } return; }
    if ((b = t.closest('[data-move]')) && li) return move(li.dataset.type, li.dataset.id, b.dataset.move);
    if ((b = t.closest('[data-nudge]')) && li) return nudge(li.dataset.type, li.dataset.id, +b.dataset.nudge);
    if (t.closest('[data-drop]') && li) { var name = $('a', li).textContent; A.toggle(li.dataset.type, li.dataset.id); return void say('Removed ' + name + '.'); }
    if ((b = t.closest('[data-from-saved]'))) { want = b.dataset.fromSaved; draw(); var th = $('#tray-h', root); th.setAttribute('tabindex', '-1'); th.focus(); if (want) th.scrollIntoView({ block: 'start', behavior: 'smooth' }); return void say(want ? 'Showing saved places that can go on ' + long(want) + '.' : 'Showing everything not on a day yet.'); }
    if (t.closest('[data-steps]')) { steps = !steps; draw(); return void $('[data-steps]', root).focus(); }
    if (t.closest('[data-draghint-x]')) { var s1 = A.read(); s1.dragOff = 1; A.write(s1); return draw(); }
    if (t.closest('[data-show-out]')) { var h = $('#tray-h', root); h.setAttribute('tabindex', '-1'); h.focus(); return h.scrollIntoView({ block: 'start', behavior: 'smooth' }); }
    if ((b = t.closest('[data-mapday]'))) { mapDay = b.dataset.mapday; $$('[data-mapday]', root).forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); }); return drawMap(); }
    if ((b = t.closest('[role=tab]'))) return tab(b.dataset.tab, true);
    if (t.closest('[data-look]')) { looking = true; draw(); return say('Just looking. Nothing of yours has changed.'); }
    if (t.closest('[data-copy]')) { var mine = A.count(); if (!mine) return copy(); var own = A.basket(), all = liveShared(), fresh = all.filter(function (x) { return find(own, x.type, x.id) < 0; }).length, dup = all.length - fresh;
      $('[data-shared-btns]', root).hidden = true; var ask = $('[data-shared-ask]', root), yes = $('[data-copy-yes]', ask), no = $('[data-copy-no]', ask); ask.hidden = false; yes.hidden = !fresh; no.textContent = fresh ? 'Cancel' : 'OK';
      $('[data-ask-text]', ask).textContent = !fresh ? 'You already have everything in this plan.' : !dup ? 'Add these ' + fresh + ' to your ' + mine + '?' : 'Add ' + fresh + (fresh === 1 ? ' new one' : ' new ones') + ' to your weekend? ' + dup + (dup === 1 ? ' is' : ' are') + ' already in it.';
      return (fresh ? yes : no).focus(); }
    if (t.closest('[data-copy-yes]')) { $('[data-shared-ask]', root).hidden = true; return copy(); }
    if (t.closest('[data-copy-no]')) { $('[data-shared-ask]', root).hidden = true; $('[data-shared-btns]', root).hidden = false; return $('[data-copy]', root).focus(); }
    if (t.closest('a[data-place="plan"]')) return track('plan_book_click', {});
    var a = t.closest('[data-act]'); if (!a || !V) return; var act = a.dataset.act;
    if (act === 'share') { var s2 = A.read(); if (!s2.sent && !ro()) { s2.sent = 1; A.write(s2); setTimeout(draw, 0); } }
    if (act === 'share') { track('plan_share', { items: V.n }); var u = shareUrl(V), sum = summary(V); if (navigator.share && !wide.matches) navigator.share({ title: TITLE, text: sum, url: u }).catch(function () {}); else copyText(sum + '\n' + u, 'Copied. Paste it into a text or group chat.'); }
    if (act === 'print') print(); });
  doc.addEventListener('click', function (e) { if (!e.target.closest('.mv, [data-mail-change]')) closeMenus(); });
  // the Move menu: arrow keys walk it, Escape closes it and gives focus back to its button
  root.addEventListener('keydown', function (e) { var m = e.target.closest('.mv__m'); if (!m) return; var its = $$('[role=menuitem]', m), k = its.indexOf(doc.activeElement);
    if (e.key === 'ArrowDown') { e.preventDefault(); its[(k + 1) % its.length].focus(); } else if (e.key === 'ArrowUp') { e.preventDefault(); its[(k - 1 + its.length) % its.length].focus(); }
    else if (e.key === 'Home') { e.preventDefault(); its[0].focus(); } else if (e.key === 'End') { e.preventDefault(); its[its.length - 1].focus(); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeMenus(true); } else if (e.key === 'Tab') closeMenus(); });

  // dates: the days follow as soon as both are set
  $('[data-dates]', root).addEventListener('submit', function (e) { e.preventDefault(); });
  $('[data-dates]', root).addEventListener('change', function () { if (ro()) return; var f = $('[data-from]', root), t = $('[data-to]', root), a = f.value, z = t.value, er = $('[data-err]', root), md = function (d) { return fmt(d, { month: 'short', day: 'numeric' }); };
    var msg = !a || !z ? '' : a < today || z < today ? 'Pick dates from today on.' : z < a ? 'Leave is before Arrive. Pick a leave date on or after ' + md(next(a)) + '.' : z === a ? 'Leave is the same day as Arrive. Pick a leave date on or after ' + md(next(a)) + '.' : (Date.parse(z) - Date.parse(a)) / 864e5 > 14 ? 'Plans can be up to 14 nights.' : '';
    er.textContent = msg; er.hidden = !msg; badDates = !!msg || !a || !z; [f, t].forEach(function (x) { if (msg) x.setAttribute('aria-invalid', 'true'); else x.removeAttribute('aria-invalid'); });
    if (badDates) return; var s = A.read(); s.dates = { from: a, to: z }; A.write(s); draw(); track('plan_dates_set', {}); say('Dates changed.' + (V.out ? ' ' + A.things(V.out) + (V.out === 1 ? ' is' : ' are') + ' outside these dates.' : '')); });

  // drag and drop between days (desktop); the Move menu does the same everywhere
  var drag = null;
  root.addEventListener('dragstart', function (e) { var li = e.target.closest && e.target.closest('.pi[draggable]'); if (!li) return; drag = [li.dataset.type, li.dataset.id]; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', drag.join('|')); li.classList.add('is-drag'); });
  root.addEventListener('dragend', function () { drag = null; $$('.is-drag, .is-over', root).forEach(function (x) { x.classList.remove('is-drag', 'is-over'); }); });
  root.addEventListener('dragover', function (e) { var z = drag && e.target.closest('[data-drop-day]'); if (!z) return; e.preventDefault(); e.dataTransfer.dropEffect = 'move'; $$('.is-over', root).forEach(function (x) { if (x !== z) x.classList.remove('is-over'); }); z.classList.add('is-over'); });
  root.addEventListener('drop', function (e) { var z = drag && e.target.closest('[data-drop-day]'); if (!z) return; e.preventDefault(); var d = z.dataset.dropDay, it = V && ordered(V).filter(function (i) { return i.b.type === drag[0] && i.b.id === drag[1]; })[0]; if (!it || (d && !runsOn(it, d))) return;
    var over = e.target.closest('.pi[draggable]'), before = over && !(over.dataset.type === drag[0] && over.dataset.id === drag[1]) ? [over.dataset.type, over.dataset.id] : null; var s3 = A.read(); if (!s3.dragOff) { s3.dragOff = 1; A.write(s3); } move(drag[0], drag[1], d, before); });

  // Plan | Map on a phone: two tabs, two panels
  var tab = function (to, focus) { root.dataset.tab = to; $$('[role=tab]', root).forEach(function (b) { var on = b.dataset.tab === to; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; if (on && focus) b.focus(); }); if (to === 'map') drawMap(); };
  $('[role=tablist]', root).addEventListener('keydown', function (e) { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); tab(root.dataset.tab === 'map' ? 'plan' : 'map', true); } });
  wide.addEventListener('change', function () { if (wide.matches && V && V.n) drawMap(); });

  A.load().then(function (d) { D = d; draw(); });
  fetch('/api/drive.json').then(function (r) { return r.json(); }).then(function (j) { var at = {}; j.ids.forEach(function (id, k) { at[id] = k; }); drive = { at: at, minutes: j.minutes }; draw(); }).catch(function () { /* no drive times: the lines are left out */ });
})();
