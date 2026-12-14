// Events, read once and shared by every builder: the home page's "This weekend" card, /whats-on/ and the event pages.
import { readFileSync } from 'node:fs';
import { esc, cfg } from './chrome.mjs';
const ROOT = new URL('..', import.meta.url).pathname, J = (p) => JSON.parse(readFileSync(ROOT + p, 'utf8'));
const raw = J('api/events.json');
export const UPDATED = raw.updated;
export const places = J('api/places.json'), placeBy = Object.fromEntries(places.map((p) => [p.id, p]));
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

export const CATS = [['music', 'Music'], ['wine', 'Wine'], ['beer-cider', 'Beer & cider'], ['food', 'Food'], ['market', 'Markets'], ['outdoors', 'Outdoors'], ['family', 'Family'], ['class', 'Classes'], ['festival', 'Festivals']];
const CAT_NAME = { ...Object.fromEntries(CATS), scenic: 'Outdoors' };
export const noTime = (e) => (e.flags ?? []).includes('no start time') || e.time === 'TBA';
const hm = (iso) => { const h = +iso.slice(11, 13), m = iso.slice(14, 16); return `${h % 12 || 12}${m === '00' ? '' : ':' + m} ${h < 12 ? 'AM' : 'PM'}`; };
/** The short time for a row: "1 PM", "All day" or "TBA". Never a made-up time. */
export const clock = (e) => (noTime(e) ? 'TBA' : e.allDay ? 'All day' : hm(e.start));
/** The time range for an event page: "1 to 4 PM". */
export const hours = (e) => { if (noTime(e) || e.allDay) return ''; if (!e.end) return hm(e.start); const a = hm(e.start), b = hm(e.end); return a.slice(-2) === b.slice(-2) ? `${a.slice(0, -3)} to ${b}` : `${a} to ${b}`; };
export const price = (e) => (e.free === true ? 'Free' : e.price ? String(e.price) : null);
export const slug = (e) => e.seriesId ?? e.id;
export const url = (e) => `/whats-on/e/${slug(e)}/`;
/** Who the listing comes from, as shown to visitors: always the venue (never the forwarding inbox). */
export const sourceOf = (e) => { const own = e.sources.find((s) => s.id !== 'forwarded'), p = placeBy[e.placeId]; return { name: own?.name ?? p?.name ?? e.venueName, url: own?.url ?? e.sources.find((s) => s.url)?.url ?? p?.url ?? null, seen: e.sources.map((s) => s.lastSeen).sort().pop() }; };
export const evening = (e) => !noTime(e) && !e.allDay && +e.start.slice(11, 13) >= 17;

const all = raw.events.filter((e) => e.status === 'published' || !e.status).map((e) => ({ ...e, day: e.start.slice(0, 10) })).sort((a, b) => a.start.localeCompare(b.start));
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
/** Day order: timed events by start, then all-day, then the ones with no time. Picks do not jump the order here. */
const rank = (e) => (noTime(e) ? 2 : e.allDay ? 1 : 0);
export const byDay = (list) => [...list].sort((a, b) => a.day.localeCompare(b.day) || rank(a) - rank(b) || a.start.localeCompare(b.start) || a.title.localeCompare(b.title));

const catBits = (e) => [...new Set(e.categories.map((c) => (c === 'scenic' ? 'outdoors' : c)))].slice(0, 2).map((c) => `<span class="cat"><i class="dot dot--${c}"></i>${esc(CAT_NAME[c] ?? c)}</span>`).join('');
/** The compact row. `prefix` puts a small day label over the time (FRI, SAT, SUN) where a list spans days. */
export const eventRow = (e, { prefix = false, pick = true, add = true } = {}) => { const m = mins(e), pr = price(e), cats = [...new Set(e.categories.map((c) => (c === 'scenic' ? 'outdoors' : c)))];
  return `<li class="ev" data-id="${esc(e.id)}" data-day="${e.day}" data-cats="${cats.join(' ')}"${m != null ? ` data-mins="${m}"` : ''}${e.free === true ? ' data-free' : ''}${e.familyFriendly === true ? ' data-kid' : ''}${evening(e) ? ' data-eve' : ''}${e.lat ? ` data-ll="${e.lat},${e.lng}"` : ''}>
<span class="ev__t">${ongoing(e) ? `<small>${esc(runLabel(e).split(' ')[0].toUpperCase())}</small>to ${dayShort(e.through)}` : `${prefix === 'date' ? `<small>${fmt(e.day, { month: 'short', day: 'numeric' }).toUpperCase()}</small>` : prefix ? `<small>${fmt(e.day, { weekday: 'short' }).toUpperCase()}</small>` : ''}${clock(e)}`}</span>
<div><h3><a href="${url(e)}">${esc(e.title)}</a>${pick && e.ownerPick ? '<span class="pick">PICK</span>' : ''}</h3><p class="ev__m">${[esc(e.venueName), e.area ? esc(e.area) : '', m != null ? `${m} min` : '', pr ? esc(pr) : ''].filter(Boolean).join(' · ')}${catBits(e)}</p></div>
${add ? `<button type="button" class="addb" data-add="event" data-id="${esc(key(e))}" aria-pressed="false" aria-label="Add ${esc(e.title)} to my weekend">+ Add</button>` : ''}</li>`; };
