// "Your weekend": Save on every page, the bar that counts what is saved, and a small preview of the list on a phone.
// Saved things are kept in this browser only (localStorage). Arranging them (dates, days, map, sharing) happens on
// /plan/ (plan/plan.js). build-static.mjs stamps the booking settings into the last line.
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
  var isOpen = window.aaOpen = function (from, to) { if (!okDay(from) || !okDay(to) || !(from < to)) return null; if (C.noCheckIn.indexOf(from) >= 0) from = next(from, -1); var all = true, taken = false; for (var x = from; x < to; x = next(x)) if (!openNights[x]) { all = false; if (C.known && x <= C.known) taken = true; } return all ? true : taken ? false : null; };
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
    s.basket = b; var first = false; if (i < 0) { s.saves = (s.saves || (s.toasted ? 1 : 0)) + 1; s.toasted = 1; first = s.saves <= 2; } write(s); paint(); say((i < 0 ? 'Saved. ' : 'Removed. ') + things(b.filter(alive).length) + ' in your weekend.'); if (first) showToast(); };

  var bar, dlg, data, opener = null, onPlan = location.pathname === '/plan/';
  var load = function () { return data || (data = Promise.all(['/api/events.json', '/api/places.json', '/api/mins.json'].map(function (u) { return fetch(u).then(function (r) { return r.json(); }); })).then(function (r) { var E = {}, P = {};
    (r[0].events || r[0]).slice().sort(function (a, b) { return a.start < b.start ? -1 : 1; }).forEach(function (e) { E[e.id] = e; if (e.seriesId && (!E[e.seriesId] || E[e.seriesId].start.slice(0, 10) < today)) E[e.seriesId] = e; }); r[1].forEach(function (p) { P[p.slug] = p; }); return { E: E, P: P, M: r[2] || {} }; })); };
  var noTime = function (e) { return e.start.length === 10 || (e.flags || []).indexOf('no start time') >= 0; };
  var clock = function (e) { if (noTime(e)) return ''; if (e.allDay) return 'All day'; return new Date(e.start).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'America/New_York' }).replace(':00', ''); };
  var dayName = function (d) { return fmt(d, { weekday: 'long', month: 'long', day: 'numeric' }); }, dayShort = function (d) { return fmt(d, { weekday: 'short', month: 'short', day: 'numeric' }).replace(',', ''); };
  var isRun = function (e) { return !!(e.seriesId && e.through); }, runLabel = function (e) { return e.seriesLabel || 'Daily through ' + fmt(e.through, { month: 'short', day: 'numeric' }); };
  var dayOf = function (e) { return e.start.slice(0, 10); }, title = function (e) { return e.title.replace(/\s+-\s+/g, ': '); };
  // what is on the list: dated events (still to come), and the things with no day of their own (places and runs), which can be put on a day
  var items = function (D, b) { var ev = [], any = [], gone = 0, lost = []; b.forEach(function (x) { var was = gone; var e = x.type === 'event' ? D.E[x.id] : null, p = x.type === 'place' ? D.P[x.id] : null;
      if (e && isRun(e)) { if (e.through >= today) any.push({ b: x, e: e, name: title(e), url: '/whats-on/e/' + e.seriesId + '/', meta: [e.venueName, runLabel(e).replace(/^[A-Z]/, function (c) { return c.toLowerCase(); })], place: e.placeId, ll: e.lat && [e.lat, e.lng] }); else gone++; }
      else if (e) { if (dayOf(e) >= today) ev.push({ b: x, e: e, name: title(e), url: '/whats-on/e/' + e.id + '/', meta: [e.venueName], place: e.placeId, ll: e.lat && [e.lat, e.lng] }); else gone++; }
      else if (p) any.push({ b: x, p: p, name: p.name, url: '/explore/places/' + p.slug + '/', meta: [], place: p.slug, ll: p.lat && [p.lat, p.lng] }); else gone++; if (gone > was && x.type === 'event') lost.push({ id: x.id, e: e }); });
    ev.sort(function (a, z) { return a.e.start < z.e.start ? -1 : 1; }); ev.concat(any).forEach(function (i) { var m = D.M[i.place]; if (m != null) i.meta.push(m + ' min'); i.meta = i.meta.filter(Boolean).join(' · '); }); return { ev: ev, any: any, gone: gone, lost: lost }; };
  // the dates: the ones the visitor set, otherwise the stay that covers what is saved
  var auto = function (it) { if (it.ev.length) return stay(dayOf(it.ev[0].e), dayOf(it.ev[it.ev.length - 1].e)); var r = it.any.filter(function (i) { return i.e; })[0]; return r ? runStay(r.e.seriesStart || dayOf(r.e), r.e.through) : null; };
  var dates = function (it) { var d = read().dates; return d && okDay(d.from) && okDay(d.to) && d.from < d.to && d.to >= today ? [d.from, d.to] : auto(it); };

  // ---- the bar, the first-save note and the preview ----
  var showToast = function () { $$('.wktoast').forEach(function (x) { x.parentNode.removeChild(x); }); var t = doc.createElement('p'); t.className = 'wktoast'; t.setAttribute('role', 'status'); t.innerHTML = 'Saved. It’s in ' + esc(C.label) + '. <a href="/plan/" data-toast-link>Plan your weekend</a>'; doc.body.appendChild(t);
    var a = $('a', t), base = parseFloat(getComputedStyle(t).bottom) || 0, dodge = function () { if (!t.parentNode) return; t.style.bottom = ''; var k = 0, hit = function () { var r = a.getBoundingClientRect(); return $$('button[data-add]').some(function (b) { var q = b.getBoundingClientRect(); return q.width && q.left < r.right + 8 && q.right > r.left - 8 && q.top < r.bottom + 8 && q.bottom > r.top - 8; }); };
      while (hit() && k++ < 6) t.style.bottom = (base + k * 52) + 'px'; };
    dodge(); addEventListener('scroll', dodge, { passive: true }); setTimeout(function () { removeEventListener('scroll', dodge); if (t.parentNode) t.parentNode.removeChild(t); }, 4000); };
  var list = function () { load().then(function (D) { var it = items(D, basket()), rows = it.ev.concat(it.any);
    $('.sheet__list', dlg).innerHTML = rows.length ? '<ul>' + rows.map(function (i) { var when = i.e && !isRun(i.e) ? dayShort(dayOf(i.e)) : i.b.on && i.b.on >= today ? dayShort(i.b.on) : 'Anytime', m = D.M[i.place];
      return '<li><span class="sheet__b"><a href="' + esc(i.url) + '">' + esc(i.name) + '</a><small>' + esc([when, m != null ? m + ' min' : ''].filter(Boolean).join(' · ')) + '</small></span><button type="button" class="sheet__rm" data-drop="' + i.b.type + '" data-id="' + esc(i.b.id) + '" aria-label="Remove ' + esc(i.name) + '">Remove</button></li>'; }).join('') + '</ul>' : '<p class="sheet__empty">Nothing saved yet.</p>'; }); };
  var build = function () { dlg = doc.createElement('dialog'); dlg.className = 'sheet'; dlg.setAttribute('aria-labelledby', 'sheet-h');
    dlg.innerHTML = '<button type="button" class="sheet__grab" data-sheet-close aria-label="Close"><i></i></button><div class="sheet__in"><div class="sheet__top"><h2 id="sheet-h">' + esc(C.label) + '</h2><button type="button" class="sheet__x" data-sheet-close>Close</button></div><div class="sheet__list"></div><p class="sheet__go"><a class="btn" href="/plan/" data-plan-link="preview">Plan your weekend <span aria-hidden="true">→</span></a></p></div>';
    doc.body.appendChild(dlg);
    dlg.addEventListener('close', function () { if (opener && opener.focus && doc.contains(opener)) opener.focus(); opener = null; });
    dlg.addEventListener('click', function (e) { var t = e.target; if (t === dlg || t.closest('[data-sheet-close]')) return dlg.close(); var d = t.closest('[data-drop]'); if (d) { toggle(d.dataset.drop, d.dataset.id); if (!count()) dlg.close(); } });
    var y0 = null; dlg.addEventListener('pointerdown', function (e) { y0 = e.target.closest('.sheet__grab, .sheet__top') ? e.clientY : null; });
    dlg.addEventListener('pointerup', function (e) { if (y0 != null && e.clientY - y0 > 40) dlg.close(); y0 = null; }); };
  var open = function () { opener = doc.activeElement; if (!dlg) build(); if (!dlg.open) dlg.showModal(); list(); track('open_weekend', { page_type: pageType }); };

  // the pointer beside the first Save in the guide's list, until the first save or its ×
  var tip = function (saves) { var old = $('.savetip'), off = saves > 0 || read().tipOff, first = off ? null : $$('.wo__pane:not([hidden]) button[data-add]').filter(function (b) { return b.offsetParent; })[0], ul = first && first.closest('ul');
    if (old && (!ul || old.nextElementSibling !== ul)) { old.parentNode.removeChild(old); old = null; }
    if (!ul) return; var t = old; if (!t) { t = doc.createElement('p'); t.className = 'savetip'; t.innerHTML = 'Save to add it to your weekend <button type="button" data-tip-x aria-label="Hide this tip">×</button>'; ul.parentNode.insertBefore(t, ul); }
    var r = first.getBoundingClientRect(), u = ul.getBoundingClientRect(), c = r.left + r.width / 2 - u.left, w = t.offsetWidth, left = Math.max(0, Math.min(u.width - w, c - w + 34)); t.style.marginLeft = left + 'px'; t.style.setProperty('--ax', (c - left) + 'px'); };
  addEventListener('resize', function () { if ($('.savetip')) tip(read().saves || 0); });
  var paint = window.aaPaint = function () { var n = count(), pill = $('#jump'), c = $('#count'), root = doc.documentElement, label = n + ' saved';
    if (pill) { pill.hidden = !n || onPlan; if (c) c.textContent = label; }
    if (!bar) { bar = doc.createElement('div'); bar.className = 'wkbar'; bar.innerHTML = '<button type="button" data-tray-open aria-haspopup="dialog"></button><a class="wkbar__go" href="/plan/" data-plan-link="bar">Plan <span aria-hidden="true">→</span></a>'; doc.body.appendChild(bar); }
    bar.hidden = !n || onPlan; bar.firstChild.textContent = C.label + ' · ' + label; root.classList.toggle('has-wkbar', !bar.hidden);
    var st = read(), saves = st.saves || (st.toasted ? 1 : 0); root.classList.toggle('saved-twice', saves >= 2);
    $$('[data-pp]').forEach(function (h) { var full = $('[data-pp-full]', h), mini = $('[data-pp-mini]', h), more = mini && $('[data-pp-more]', mini); if (!mini) return; mini.hidden = !n; $('[data-pp-n]', mini).textContent = C.label + ': ' + label; if (!n) more.setAttribute('aria-expanded', 'false'); full.hidden = n > 0 && more.getAttribute('aria-expanded') !== 'true'; });
    // a saved row says where it will land: its day for a dated event, "pick a day" for a place or a run until one is chosen
    var lands = function (t, id) { var d = t === 'event' && (id.match(/-(\d{4}-\d\d-\d\d)$/) || [])[1], b = basket().filter(function (x) { return x.type === t && x.id === id; })[0]; d = d || (b && b.on); return 'Saved · ' + (d ? fmt(d, { weekday: 'short' }) : 'pick a day'); };
    $$('button[data-add]').forEach(function (b) { var on = has(b.dataset.add, b.dataset.id); b.setAttribute('aria-pressed', on ? 'true' : 'false'); var l = b.querySelector('span'); if (l) l.textContent = on ? lands(b.dataset.add, b.dataset.id) : 'Save'; });
    tip(saves);
    if (dlg && dlg.open) list(); if (window.aaPlanDraw) window.aaPlanDraw(); };

  doc.addEventListener('click', function (e) { var t = e.target.closest && e.target.closest('button[data-add], [data-tray-open], a[data-book], a[data-out], a[data-howto-step], a[data-toast-link], [data-pp-more], [data-tip-x], .bar, .swb'); if (!t) return;
    if (t.matches('.bar, .swb')) return void setTimeout(function () { tip(read().saves || 0); }, 80);
    if (t.matches('[data-tip-x]')) { e.preventDefault(); e.stopPropagation(); var s0 = read(); s0.tipOff = 1; write(s0); return tip(0); }
    if (t.matches('[data-pp-more]')) { var ex = t.getAttribute('aria-expanded') !== 'true'; t.setAttribute('aria-expanded', String(ex)); $('[data-pp-full]', t.closest('[data-pp]')).hidden = !ex; if (ex) track('howto_step_click', { step: 'how' }); return; }
    if (t.matches('[data-tray-open]')) { e.preventDefault(); return open(); }
    if (t.matches('button[data-add]')) { e.preventDefault(); e.stopPropagation(); return void toggle(t.dataset.add, t.dataset.id, t.dataset.end); }
    if (t.matches('a[data-book]')) track('book_click', { page_type: pageType, placement: t.dataset.place || (t.closest('.hd') ? 'header' : 'body') });
    if (t.matches('a[data-out]')) track('event_outbound', { page_type: pageType, link_type: t.dataset.out });
    if (t.matches('a[data-howto-step]')) track('howto_step_click', { step: t.dataset.howtoStep });
    if (t.matches('a[data-toast-link]')) track('first_save_toast_click', {}); }, true);
  addEventListener('storage', function (e) { if (e.key === KEY) paint(); });
  // Escape closes the phone menu (the preview is a modal dialog and closes by itself); a tap elsewhere closes the menu
  var menu = $('.hd__menu');
  doc.addEventListener('keydown', function (e) { if (e.key === 'Escape' && menu && menu.open) { menu.open = false; $('summary', menu).focus(); } });
  if (menu) doc.addEventListener('click', function (e) { if (menu.open && !menu.contains(e.target)) menu.open = false; });
  var hd = $('.hd'); if (hd) { var sh = function () { hd.classList.toggle('is-scrolled', scrollY > 8); }; addEventListener('scroll', sh, { passive: true }); sh(); }
  // what the plan page (plan/plan.js) builds on
  window.aa = { C: C, $: $, $$: $$, esc: esc, read: read, write: write, basket: basket, alive: alive, count: count, toggle: toggle, load: load, items: items, dates: dates, auto: auto, today: today, next: next, okDay: okDay, fmt: fmt, dayName: dayName, dayShort: dayShort, dayOf: dayOf, noTime: noTime, clock: clock, isRun: isRun, runLabel: runLabel, stay: stay, bookLink: bookLink, isOpen: isOpen, wx: wx, track: track, say: say, dress: dress, paint: paint, things: things };
  paint(); dress();
})({"wx":{"at":"2026-12-18T19:15:15.875Z","max":24,"days":{"2026-12-18":"Mostly sunny, high 49°, low 27°","2026-12-19":"Mostly sunny, high 43°, low 26°","2026-12-20":"Sunny, high 52°, low 35°","2026-12-21":"Sunny, high 58°, low 34°","2026-12-22":"Sunny, high 58°, low 43°, 37% chance of rain","2026-12-23":"Light rain, high 65°, low 56°, 98% chance of rain","2026-12-24":"Light rain, high 64°, low 34°, 97% chance of rain"}},"url":"https://partners.eviivo.com/BeStillGetaways/p/united-states/virginia/afton/afton-awaits/aftonawaits22920?refresh_all=true","start":"startdate","end":"enddate","extra":{"adults1":"6","children1":"0"},"noCheckIn":["2026-12-25"],"open":[{"from":"2026-12-18","to":"2026-12-20"},{"from":"2026-12-23","to":"2026-12-26"},{"from":"2027-01-15","to":"2027-01-17"},{"from":"2027-02-12","to":"2027-02-14"}],"midweek":[["2026-12-01","2026-12-10"],["2026-12-13","2026-12-24"],["2026-12-26","2026-12-26"]],"known":"2026-12-31","house":"/farmhouse/","label":"Your weekend","at":[37.94,-78.84]});
