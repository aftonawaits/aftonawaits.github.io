// Events, read once and shared by every builder: the home page's "This weekend" card, /whats-on/ and the event pages.
import { readFileSync, existsSync } from 'node:fs';
import { save, esc, cfg } from './chrome.mjs';
import { ranker, stem as stemOf } from './ranking.mjs';
const ROOT = new URL('..', import.meta.url).pathname, J = (p) => JSON.parse(readFileSync(ROOT + p, 'utf8'));
const raw = J('api/events.json');
export const UPDATED = raw.updated;
export const places = J('api/places.json'), placeBy = Object.fromEntries(places.map((p) => [p.id, p]));
// The owner's own lines (regional/data/blurbs.json) replace a place's blurb everywhere: one source for every page.
try { const blurbs = J('../regional/data/blurbs.json'); for (const p of places) { const b = typeof blurbs[p.id] === 'string' ? blurbs[p.id].trim() : ''; if (b) p.notes = b; } } catch { /* no file: the data's own lines stand */ }
// Photos (regional/data/place-photos.json): only with an image, a credit and a license, and only when both sizes are on disk.
try { const photos = J('../regional/data/place-photos.json'); for (const p of places) { const x = photos[p.id]; if (x && typeof x === 'object') for (const k of ['image', 'imageAlt', 'imageCredit', 'imageCreditUrl', 'imageLicense', 'imageLicenseUrl']) if (typeof x[k] === 'string' && x[k].trim()) p[k] = x[k].trim(); } } catch { /* no file: no photos */ }
export const photoOf = (p) => { if (!p.image || !p.imageCredit || !p.imageLicense || !/^[a-z0-9-]+$/.test(p.image)) return null; const f = (w) => `img/places/${p.image}-${w}.webp`;
  if (!existsSync(new URL('../' + f(800), import.meta.url)) || !existsSync(new URL('../' + f(400), import.meta.url))) return null; if (!p.imageAlt) throw new Error(`place photo for ${p.id}: imageAlt is missing (describe the scene)`);
  return { src400: '/' + f(400), src800: '/' + f(800), alt: p.imageAlt, credit: p.imageCredit, creditUrl: p.imageCreditUrl ?? '', license: p.imageLicense, licenseUrl: p.imageLicenseUrl ?? '' }; };
/** A place's blurb when it says something of its own; '' for a placeholder ("A winery in Afton.", "Mexican."). */
const THIN = /^(An? )?[^.]{2,40} in [A-Z][A-Za-z’' ]+\.$/;
export const thin = (p) => { const t = (p.notes ?? '').trim(); return !p.more && (t.length < 30 || THIN.test(t)); };
export const blurb = (p) => (thin(p) ? '' : p.notes.trim());
/** The guide's chips. Events use the first nine; the Places view adds the rest. A chip with nothing in it is hidden. */
export const CHIPS = [['music', 'Music'], ['shows', 'Shows'], ['wine', 'Wine'], ['beer-cider', 'Beer & cider'], ['food', 'Food'], ['market', 'Markets'], ['outdoors', 'Outdoors'], ['family', 'Family'], ['sports', 'UVA sports'], ['farms', 'Farms & orchards'], ['resorts', 'Resorts & spa'], ['hikes', 'Hikes'], ['overlooks', 'Overlooks'], ['groceries', 'Groceries'], ['sights', 'Sights']];
const PCAT = { winery: 'wine', brewery: 'beer-cider', cidery: 'beer-cider', distillery: 'beer-cider', restaurant: 'food', cafe: 'food', pizza: 'food', bbq: 'food', deli: 'food', bakery: 'food', 'ice-cream': 'food', bar: 'food', trail: 'hikes', park: 'hikes', overlook: 'overlooks',
  grocery: 'groceries', 'general-store': 'groceries', 'wine-shop': 'groceries', essentials: 'groceries', market: 'farms', orchard: 'farms', resort: 'resorts', spa: 'resorts', golf: 'resorts', historic: 'sights', town: 'sights', studio: 'sights', venue: 'sights' };
export const KIND = { studio: 'Studio or gallery', winery: 'Winery', brewery: 'Brewery', cidery: 'Cidery', distillery: 'Distillery', trail: 'Hike', overlook: 'Overlook', park: 'Park', orchard: 'Orchard', resort: 'Resort', golf: 'Golf course', town: 'Town', restaurant: 'Restaurant', cafe: 'Café', market: 'Farm market',
  pizza: 'Pizza', bbq: 'Barbecue', deli: 'Deli', bakery: 'Bakery', 'ice-cream': 'Ice cream', bar: 'Bar', 'wine-shop': 'Liquor store', historic: 'Historic site', spa: 'Spa', venue: 'Venue', grocery: 'Grocery', 'general-store': 'Country store', essentials: 'Essentials' };
/** A place's kind as a label, or '' when its name already says it ("Cardinal Point Winery" needs no "Winery"). */
const plainText = (t) => t.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '');
const SAME = { winery: ['vineyard', 'cellars'], brewery: ['brewing', 'beer co', 'brewpub'], cidery: ['cider'], distillery: ['distill', 'spirits'], trail: ['trail', 'hike'], cafe: ['coffee'], bakery: ['bake'], market: ['farm', 'market'], grocery: ['grocer', 'market', 'food lion', 'kroger'], 'general-store': ['store'], restaurant: ['grill', 'kitchen', 'bistro', 'tavern', 'diner', 'eatery'], historic: ['historic'], golf: ['golf'], studio: ['studio', 'gallery', 'glass'] };
export const kindLabel = (p) => { const k = KIND[p.kind] ?? 'Place', name = plainText(p.name ?? ''); return [...plainText(k).split(/\s+/).filter((w) => w.length >= 3 && w !== 'and'), ...(SAME[p.kind] ?? [])].some((w) => new RegExp(`\\b${w}`).test(name)) ? '' : k; };
/** A time stamp as an Eastern date (2026-12-15), so an evening build never shows tomorrow's date. */
export const etDay = (iso) => (String(iso).length <= 10 ? String(iso) : new Date(iso).toLocaleDateString('en-CA', { timeZone: 'America/New_York' }));
export const placeCat = (p) => PCAT[p.kind] ?? 'sights';
const roads = J('api/drive.json'), roadIndex = new Map(roads.ids.map((id, i) => [id, i]));
const miles = (a, b) => { const R = 3958.8, r = Math.PI / 180, x = (b.lat - a.lat) * r, y = (b.lng - a.lng) * r, h = Math.sin(x / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(y / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)) * 1.4; };
/** Minutes' drive from the house: the road time for a known place, otherwise an estimate from the coordinates. */
export const mins = (e) => { if (e.mins != null) return e.mins; const i = roadIndex.get(e.placeId ?? e.id); if (i != null && roads.minutes[0][i] != null) return Math.max(1, roads.minutes[0][i]); return e.lat ? Math.max(1, Math.round(miles(cfg.origin, e) / 34 * 60 + 3)) : null; };

export const TODAY = process.env.BUILD_DATE ?? new Date().toLocaleDateString('en-CA', { timeZone: 'America/New_York' });
export const addDays = (d, n) => { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const dow = (d) => new Date(d + 'T12:00:00Z').getUTCDay();
/** The weekend (Friday to Sunday) that is on now or coming next, and the one after it. */
export const weekend = (from = TODAY, skip = 0) => { const w = dow(from), fri = addDays(from, w === 0 ? -2 : w === 6 ? -1 : 5 - w); const f = addDays(fri, 7 * skip); return [f, addDays(f, 2)]; };
export const fmt = (d, o) => new Date(d.slice(0, 10) + 'T12:00:00Z').toLocaleDateString('en-US', { timeZone: 'UTC', ...o });
export const dayLong = (d) => fmt(d, { weekday: 'long', month: 'long', day: 'numeric' });
export const dayShort = (d) => fmt(d, { month: 'short', day: 'numeric' });
/** "Dec 18–20" style ranges are written with "to": no dashes in copy. */
export const span = (a, b) => (a.slice(0, 7) === b.slice(0, 7) ? `${fmt(a, { month: 'short' })} ${+a.slice(8)} to ${+b.slice(8)}` : `${dayShort(a)} to ${dayShort(b)}`);

export const CATS = [['music', 'Music'], ['shows', 'Shows'], ['wine', 'Wine'], ['beer-cider', 'Beer & cider'], ['food', 'Food'], ['market', 'Markets'], ['outdoors', 'Outdoors'], ['family', 'Family'], ['class', 'Classes & clubs'], ['sports', 'UVA sports'], ['festival', 'Festivals']];
export const CAT_NAME = { ...Object.fromEntries(CATS), scenic: 'Outdoors', farms: 'Farms & orchards', resorts: 'Resorts & spa' };
export const noTime = (e) => (e.flags ?? []).includes('no start time');
const hm = (iso) => { const h = +iso.slice(11, 13), m = iso.slice(14, 16); return `${h % 12 || 12}${m === '00' ? '' : ':' + m} ${h < 12 ? 'AM' : 'PM'}`; };
/** The short time for a row: "1 PM" or "All day"; empty when the venue has not listed a time. Never a made-up time. */
export const clock = (e) => (noTime(e) ? '' : e.allDay ? 'All day' : hm(e.start));
/** The time range for an event page: "1 to 4 PM". */
export const hours = (e) => { if (noTime(e) || e.allDay) return ''; if (!e.end) return hm(e.start); const a = hm(e.start), b = hm(e.end); return a.slice(-2) === b.slice(-2) ? `${a.slice(0, -3)} to ${b}` : `${a} to ${b}`; };
export const price = (e) => (e.free === true ? 'Free' : e.price ? String(e.price) : null);
export const slug = (e) => e.seriesId ?? e.id;
export const url = (e) => `/whats-on/e/${slug(e)}/`;
/** Who the listing comes from, as shown to visitors: always the venue (never the forwarding inbox). */
export const sourceOf = (e) => { const own = e.sources.find((s) => s.id !== 'forwarded'), p = placeBy[e.placeId]; return { name: own?.name ?? p?.name ?? e.venueName, url: own?.url ?? e.sources.find((s) => s.url)?.url ?? p?.url ?? null, seen: e.sources.map((s) => s.lastSeen).sort().pop() }; };
export const evening = (e) => !noTime(e) && !e.allDay && +e.start.slice(11, 13) >= 17;

// The feed holds a run once (eventSchedule) and gives a no-time event its date only. The builders work day by day,
// so a run is laid out here, one entry per day from today, and a date-only start is held at noon Eastern (never shown).
const noon = (d) => `${d}T12:00:00${new Date(d + 'T17:00:00Z').toLocaleString('en-US', { timeZone: 'America/New_York', hour: 'numeric', hour12: false }) === '13' ? '-04:00' : '-05:00'}`;
const laid = raw.events.flatMap((e) => { const s = e.eventSchedule;
  if (!s) return [e.start.length === 10 ? { ...e, start: noon(e.start) } : e];
  const days = []; for (let d = s.startDate > TODAY ? s.startDate : TODAY; d <= s.endDate; d = addDays(d, 1)) { const t = s.times?.[d];
    days.push({ ...e, id: `${e.id}-${d}`, start: t?.start ?? (e.start.length === 10 ? noon(d) : `${d}${e.start.slice(10)}`), end: t?.end ?? null, ...(t ? { allDay: false, flags: (e.flags ?? []).filter((f) => f !== 'no start time') } : {}) }); }
  return days; });
export const all = laid.filter((e) => e.status === 'published' || !e.status).map((e) => ({ ...e, title: e.title.replace(/\s+-\s+/g, ': '), day: e.start.slice(0, 10) })).sort((a, b) => a.start.localeCompare(b.start));
/** Every dated listing from today on (a season-long event has one entry per day it runs). */
export const upcoming = all.filter((e) => e.day >= TODAY);
/** A season-long or multi-day event, once: its next day, with the day it runs through. */
export const once = (list) => { const seen = new Set(); return list.filter((e) => !e.seriesId || (!seen.has(e.seriesId) && seen.add(e.seriesId))); };
export const ongoing = (e) => !!e.seriesId && !!e.through;
/** What "Add" saves: a run is saved once, under its series, so it never turns into the day it was added on. */
export const key = (e) => (ongoing(e) ? e.seriesId : e.id);
/** "Nightly through Dec 26" for a run. */
export const runLabel = (e) => e.seriesLabel ?? `Daily through ${dayShort(e.through)}`;
/** The one count used everywhere: events between two days, a run counted once. */
export const countFor = (a, b) => once(upcoming.filter((e) => (ongoing(e) ? (e.seriesStart ?? e.day) <= b && e.through >= a && e.day >= a && e.day <= b : e.day >= a && e.day <= b))).length;
export const inRange = (a, b) => upcoming.filter((e) => e.day >= a && e.day <= b);
// ---------- ranking: how worth planning around an event is (lib/ranking.mjs; the weights are regional/config/event-ranking.json) ----------
const RC = J('../regional/config/event-ranking.json'), RANK = ranker({ config: RC, boost: (() => { try { return J('../regional/data/owner-picks.json').boost ?? {}; } catch { return {}; } })(), events: upcoming, mins: (e) => mins(e), today: TODAY });
/** The score, and the signals behind it ("owner pick +40 · one of a kind +25 · 11 min +8"). The reasons go in the owner's report only. */
export const score = RANK.score, why = RANK.why, stem = RANK.family;
/** A short list of n: the best by score with the variety rules, shown in day and time order. `gameDay` lifts sports. */
export const top = (list, n, o) => RANK.top(list, n, o);
/** Everything in score order, a run once: the order search engines are given. */
export const ranked = (list, o) => once([...list].sort((a, b) => a.start.localeCompare(b.start))).sort((a, b) => score(b, o) - score(a, o) || a.start.localeCompare(b.start));
/** "Worth planning around": the owner's picks first, then whatever scores well enough to show, best first. The guide
 *  carries this pool as cards and shows the first three that fit the dates and filters (worthPick here, the same rule in whatson.js). */
export const worthPool = (list) => ranked(list).filter((e) => e.ownerPick || score(e) >= RC.shortList.worthShowing).sort((a, b) => (b.ownerPick ? 1 : 0) - (a.ownerPick ? 1 : 0));
export const venueKey = (e) => e.placeId ?? e.venueName ?? '';
export const worthPick = (pool, n = 3) => { const out = []; for (const e of pool) { if (out.length >= n) break; if (out.filter((x) => venueKey(x) === venueKey(e)).length < RC.shortList.perVenue && !out.some((x) => stem(x) === stem(e))) out.push(e); } return out; };
// ---------- the home page's planner band: one sentence that names the best one or two things on a weekend ----------
const SHORT = (() => { try { return J('../regional/data/short-names.json'); } catch { return {}; } })();
/** "Veritas Vineyard and Winery" is "Veritas" in a sentence: the place's venueShort (places.seed.json), else the owner's
 *  entry in short-names.json, else the name without its kind. */
export const venueShort = (e) => { const name = typeof e === 'string' ? e : e.venueName ?? ''; return (typeof e === 'object' && placeBy[e.placeId]?.venueShort) || SHORT.venues?.[name] || name.replace(/\s+(Vineyards? (and|&) (Winery|Brewery)|Farm and Winery|Farm Brewery|Vineyards?|Winery|Brewery|Brewing|Beer Co\.?|Hard Cider|Cidery|Distillery|Resort|Studios?|Basecamp Brewpub)$/i, '').trim() || name; };
export const shortName = (e) => e.shortName ?? Object.entries(SHORT.events ?? {}).find(([k]) => e.title.toLowerCase().includes(k.toLowerCase()))?.[1] ?? e.title;
/** Every event is written the same way: "the Holiday Drone Show at King Family". */
const named = (e) => { const t = shortName(e), v = venueShort(e); return v && !t.toLowerCase().includes(v.toLowerCase()) ? `${t} at ${v}` : t; };
/** The band's events: the ones with a date this weekend come first, best first (the ranking's top()), as long as they
 *  are worth naming; a nightly or multi-day run only fills a gap, and never more than one, so the sentence changes from
 *  one weekend to the next. On a weekend with nothing else worth naming, the best of what is on is named. */
export const bandEvents = (a, b) => { const list = inRange(a < TODAY ? TODAY : a, b), good = (e) => score(e) >= RC.shortList.worthShowing;
  const dated = top(list.filter((e) => !ongoing(e)), 2, { byScore: true }).filter(good), out = dated.length < 2 ? [...dated, ...top(list.filter(ongoing), 1, { byScore: true })] : dated;
  return out.length ? out : top(list, 1, { byScore: true }); };
/** "This weekend: the Holiday Drone Show at King Family, The Nutcracker at Veritas and 15 more." Two events; one when two
 *  would run past `max` characters (a phone always gets one: `only: 1`); a standing line when nothing is on. Plain text. */
export const weekendLine = (a, b, label = 'This weekend', { max = 95, only = 2 } = {}) => { const n = countFor(a, b), best = bandEvents(a, b);
  if (!best.length) return 'Plan a weekend around Afton: wineries, breweries, trails and more.';
  const say = (k) => { const rest = n - k, names = best.slice(0, k).map(named); return `${label}: ${rest > 0 ? `${names.join(', ')} and ${rest} more` : names.join(' and ')}.`; };
  const two = best.length > 1 && only > 1 ? say(2) : ''; return two && two.length <= max ? two : say(1); };
/** The band's rotating slides: the weekend's top five by the ranking's top() that have a time, at most one nightly or
 *  multi-day run, the static sentence's first event first, then "Plus N more" with the real count of what is left.
 *  Each slide is its parts, joined by a dot on the page: event · venue · day and time. No articles ("Holiday Drone Show";
 *  "The Nutcracker" keeps the "The" of its title). The venue is left out when the name has it, and its words never split
 *  across lines. A run says how long it runs. An event with no listed time is skipped: a slide never ends on a bare day. */
export const bandSlides = (a, b) => { const list = inRange(a < TODAY ? TODAY : a, b), n = countFor(a, b), first = bandEvents(a, b)[0];
  if (!first) return [];
  const pool = [...list.filter((e) => !ongoing(e) && !noTime(e) && !e.allDay), ...top(list.filter(ongoing), 1, { byScore: true })];
  const bare = (e) => { const t = shortName(e).replace(/^(the|an?) (?=\S)/, ''); return t[0].toUpperCase() + t.slice(1); };
  const parts = (e) => { const t = bare(e), v = venueShort(e); return [t, ...(v && !t.toLowerCase().includes(v.toLowerCase()) ? [v.replace(/ /g, '\u00a0')] : []), ongoing(e) ? runLabel(e) : `${fmt(e.day, { weekday: 'short' })} ${clock(e)}`]; };
  // a slide has to fit two lines on a phone: one that runs past 58 characters gives way to the next ranked event
  const five = top(pool, 9, { byScore: true }).filter((e) => parts(e).join(' · ').length <= 58).sort((x, y) => score(y) - score(x)).slice(0, 5).sort((x, y) => (key(y) === key(first)) - (key(x) === key(first)));
  const rest = n - five.length;
  return [...five.map(parts), ...(rest > 0 ? [[`Plus ${rest} more`]] : [])]; };
/** Day order: timed events by start, then all-day, then the ones with no time. Inside those last two the better event
 *  comes first (by score); timed events never leave clock order. */
const rank = (e) => (noTime(e) ? 2 : e.allDay ? 1 : 0);
export const byDay = (list) => [...list].sort((a, b) => a.day.localeCompare(b.day) || rank(a) - rank(b) || (rank(a) ? score(b) - score(a) : 0) || a.start.localeCompare(b.start) || a.title.localeCompare(b.title));

/** An event's chips: its own categories, plus Farms or Resorts when it is held at one. */
export const catsOf = (e) => { const c = new Set(e.categories.map((x) => (x === 'scenic' ? 'outdoors' : x))), v = placeBy[e.placeId], k = v && PCAT[v.kind]; if (k === 'farms' || k === 'resorts') c.add(k); return [...c]; };
const catBits = (e) => [...new Set(e.categories.map((c) => (c === 'scenic' ? 'outdoors' : c)))].slice(0, 2).map((c) => `<span class="cat"><i class="dot dot--${c}"></i>${esc(CAT_NAME[c] ?? c)}</span>`).join('');
/** The compact row, used on every list: the whole row is one link to the event's page, and Save sits above it.
 *  `venue: false` leaves out the venue and the drive (a venue's own page). `prefix` puts a small day label over the time (FRI, or DEC 19) where a list spans days. `add: false` leaves Save off. */
export const eventRow = (e, { prefix = false, pick = true, add = true, venue = true } = {}) => { const m = mins(e), cats = catsOf(e);
  const day = prefix === 'date' ? fmt(e.day, { month: 'short', day: 'numeric' }) : prefix ? fmt(e.day, { weekday: 'short' }) : '', t = clock(e);
  return `<li class="ev" data-id="${esc(e.id)}" data-key="${esc(key(e))}" data-day="${e.day}" data-cats="${cats.join(' ')}"${m != null ? ` data-mins="${m}"` : ''}${e.free === true ? ' data-free' : ''}${e.familyFriendly === true ? ' data-kid' : ''}${evening(e) ? ' data-eve' : ''}${e.lat ? ` data-ll="${e.lat},${e.lng}"` : ''}>
<a class="ev__a" href="${url(e)}"><span class="ev__t">${ongoing(e) ? `<small>${esc(runLabel(e).split(' ')[0])}</small>to ${dayShort(e.through)}` : `${day ? `<small>${day}</small>` : `<small class="ev__wd">${fmt(e.day, { weekday: 'short' })}</small>`}${t ? `<span class="ev__c">${t}</span>` : ''}`}</span>
<span class="ev__b"><span class="ev__h">${esc(e.title)}</span>${pick && e.ownerPick ? '<span class="vh">, </span><span class="pick">Our pick</span>' : ''}<span class="ev__m">${[venue ? esc(e.venueName) : '', /^In /.test(e.area ?? '') ? esc(e.area) : '', venue && m != null ? `${m} min` : '', esc(CAT_NAME[cats[0]] ?? '')].filter(Boolean).join(' · ')}</span></span></a>
${add ? save('event', key(e), e.title, e.through ?? e.day) : ''}</li>`; };

/** Where the address of an event that is over goes: the venue's place page, else that month's page while it is still built,
 *  else the current month. Never the guide's front page. */
export const expiredTo = (id, day, placeId) => { const led = (() => { try { return J('whats-on/past.json')[id]; } catch { return null; } })(), pid = placeId ?? led?.placeId, m = (day ?? led?.day ?? '').slice(0, 7);
  if (pid && placeBy[pid]) return `/explore/places/${pid}/`;
  const months = new Set(upcoming.map((e) => e.day.slice(0, 7))); return `/whats-on/${months.has(m) ? m : [...months][0] ?? TODAY.slice(0, 7)}/`; };

// ---------- the planner's own introduction (spec v1.2): a panel that explains the tool, and a real example plan ----------
/** Minutes' drive between two places on the list (the road times in api/drive.json); null when either is not on it. */
export const between = (a, b) => { const x = roadIndex.get(a), y = roadIndex.get(b); return x != null && y != null && a !== b && roads.minutes[x][y] != null ? Math.max(1, Math.round(roads.minutes[x][y])) : null; };
/** The example weekend: two timed events on the coming weekend (or the one after) and two places with lines of their own,
 *  both placed on the second event's day. Null when the calendar cannot fill it. Rebuilt with the site every day. */
export const EXAMPLE = (() => { for (const skip of [0, 1, 2]) { const [fri, sun] = weekend(TODAY, skip), from = fri < TODAY ? TODAY : fri;
    const ok = upcoming.filter((e) => e.day >= from && e.day <= sun && !noTime(e) && !e.allDay && !ongoing(e) && e.placeId && placeBy[e.placeId] && mins(e) <= 30).sort((a, b) => (b.ownerPick ? 1 : 0) - (a.ownerPick ? 1 : 0) || a.start.localeCompare(b.start));
    const first = ok[0], second = first && (ok.find((e) => e.day !== first.day && e.placeId !== first.placeId) ?? ok.find((e) => e.id !== first.id && e.placeId !== first.placeId)); if (!second) continue;
    const [a, b] = [first, second].sort((x, y) => x.start.localeCompare(y.start)), near = (p) => between(b.placeId, p.id) ?? 99;
    const spots = places.filter((p) => p.lat && !thin(p) && ['winery', 'brewery', 'cidery', 'restaurant', 'trail', 'orchard', 'market'].includes(p.kind) && p.id !== a.placeId && p.id !== b.placeId && mins(p) <= 20 && between(b.placeId, p.id) != null).sort((x, y) => near(x) - near(y)).slice(0, 2);
    if (spots.length < 2) continue; const stay = [addDays(from, 0), sun > b.day ? sun : addDays(b.day, 1)], k = Math.round((Date.parse(b.day) - Date.parse(stay[0])) / 864e5);
    return { a, b, spots, from: stay[0], to: stay[1], query: `b=e~${a.id},e~${b.id},p~${spots[0].id}~${k},p~${spots[1].id}~${k}&from=${stay[0]}&to=${stay[1]}` }; } return null; })();
const ICON = (d) => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
/** The small picture of a finished plan: two days, three stops with the drive between them, and a map with numbered pins.
 *  Drawn from the example's real items. No photographs. */
const preview = () => { const X = EXAMPLE; if (!X) return ''; const stops = [[X.a, X.a.title, clock(X.a)], [X.b, X.b.title, clock(X.b)], [X.spots[0], X.spots[0].name, '']];
  const hop = between(X.b.placeId, X.spots[0].id), pts = [cfg.origin, ...stops.map(([s]) => ({ lat: s.lat, lng: s.lng }))], lats = pts.map((p) => p.lat), lngs = pts.map((p) => p.lng);
  const w = 280, h = 120, pad = 22, sx = (v) => pad + (w - 2 * pad) * (v - Math.min(...lngs)) / ((Math.max(...lngs) - Math.min(...lngs)) || 1), sy = (v) => h - pad - (h - 2 * pad) * (v - Math.min(...lats)) / ((Math.max(...lats) - Math.min(...lats)) || 1);
  const row = ([s, name, time], n) => `<li><b>${n}</b><span class="pp__time">${esc(time)}</span><span class="pp__name">${esc(name)}</span></li>`;
  return `<figure class="pp__eg" role="img" aria-label="An example plan: two days, three stops, the drive between two of them, a map with numbered pins and the Share with your group button."><figcaption class="t-label">Example</figcaption>
<p class="pp__day">${esc(fmt(X.a.day, { weekday: 'long', month: 'long', day: 'numeric' }))}</p><ul>${row(stops[0], 1)}</ul>
${X.b.day !== X.a.day ? `<p class="pp__day">${esc(fmt(X.b.day, { weekday: 'long', month: 'long', day: 'numeric' }))}</p>` : ''}<ul>${row(stops[1], 2)}${hop != null ? `<li class="pp__hop">↓ ${hop} min drive</li>` : ''}${row(stops[2], 3)}</ul>
<svg class="pp__map" viewBox="0 0 ${w} ${h}" aria-hidden="true"><rect width="${w}" height="${h}" rx="10" fill="var(--map-land)"/><path d="M-5 ${h * .72} C ${w * .25} ${h * .5}, ${w * .45} ${h * .85}, ${w + 5} ${h * .3} M ${w * .3} -5 C ${w * .38} ${h * .4}, ${w * .2} ${h * .7}, ${w * .34} ${h + 5}" fill="none" stroke="var(--paper)" stroke-width="5" stroke-linecap="round"/>
<circle cx="${sx(cfg.origin.lng).toFixed(1)}" cy="${sy(cfg.origin.lat).toFixed(1)}" r="6" fill="var(--alert)" stroke="var(--paper)" stroke-width="2"/>${stops.map(([s], i) => `<g transform="translate(${(sx(s.lng) + i * 3).toFixed(1)} ${(sy(s.lat) - i * 3).toFixed(1)})"><circle r="10" fill="var(--ink)" stroke="var(--paper)" stroke-width="2"/><text y="4" text-anchor="middle" font-size="11" font-weight="600" fill="var(--paper)" font-family="sans-serif">${i + 1}</text></g>`).join('')}</svg>
<p class="pp__share"><span class="pp__sharebtn">Share with your group</span><span>Email it to me</span><span>Add to calendar</span></p></figure>`; };
/** The feature panel. On the guide it folds to one bar once something is saved ("How the planner works" opens it again);
 *  on the empty plan page it is always the full panel. `buttons` are the links under it. */
export const plannerPanel = ({ mini = true, browse = '<a class="btn btn--ghost" href="#list" data-howto-step="browse">Start browsing <span aria-hidden="true">↓</span></a>' } = {}) => `<section class="pp" data-pp aria-label="How the planner works">
${mini ? `<p class="pp__mini" data-pp-mini hidden><span data-pp-n>${esc(cfg.labels.weekend)}: 0 saved</span> <span aria-hidden="true">·</span> <a class="btn" href="/plan/" data-howto-step="plan">Plan and share <span aria-hidden="true">→</span></a> <button type="button" class="pp__more" data-pp-more aria-expanded="false" aria-controls="pp-full">How the planner works</button></p>` : ''}
<div class="pp__full" id="pp-full" data-pp-full><div class="pp__text">
<ol class="pp__steps"><li>${ICON('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>')}<span><b>Find</b> events by date, or places by kind.</span></li><li>${ICON('<path d="M6 3h12v18l-6-4.5L6 21Z"/>')}<span><b>Save</b> anything that looks good. Your list stays on this phone or computer, with no account needed.</span></li><li>${ICON('<path d="M4 12v7h16v-7M12 15V3M8 7l4-4 4 4"/>')}<span><b>Plan and share.</b> Lay it out by day with drive times, then send one link to your group, email it to yourself, or add it to your calendar.</span></li></ol>
<p class="pp__free">Free, no sign-up, whether you’re staying with us or somewhere else nearby.</p></div>
${preview()}
<p class="pp__btns">${EXAMPLE ? '<a class="btn" href="/plan/?example=1" data-howto-step="example">See an example weekend</a>' : ''}${browse}</p></div></section>${mini ? `<script>(function(){try{var b=JSON.parse(localStorage.getItem('afton-plan')||'{}').basket||[],t=new Date().toLocaleDateString('en-CA',{timeZone:'America/New_York'}),n=b.filter(function(x){return !x.end||x.end>=t}).length;if(n){var h=document.currentScript.previousElementSibling,m=h.querySelector('[data-pp-mini]');h.querySelector('[data-pp-full]').hidden=true;m.hidden=false;m.firstElementChild.textContent=${JSON.stringify(cfg.labels.weekend)}+': '+n+' saved'}}catch(e){}})()</script>` : ''}`;
