// The weather and ski lines the builders stamp into pages, from api/weather.json and api/ski.json (tools/fetch-live.mjs).
// Everything is static HTML. Each piece carries the time its data was read (data-at) and how many hours it may be
// shown for (data-max); tray.js hides it past that, so an old build never shows old weather as current.
// The <!--live--> marks let tools/lastmod.mjs leave these lines out when it decides whether a page changed.
import { readFileSync, existsSync } from 'node:fs';
const ROOT = new URL('..', import.meta.url).pathname, read = (f) => (existsSync(ROOT + f) ? JSON.parse(readFileSync(ROOT + f, 'utf8')) : null);
const cfg = read('config/property.json'), L = cfg.live ?? {}, SKI = L.ski ?? {};
const NOW = process.env.BUILD_NOW ? new Date(process.env.BUILD_NOW) : new Date(), hoursOld = (iso) => (NOW - new Date(iso)) / 36e5;
const TODAY = process.env.BUILD_DATE ?? NOW.toLocaleDateString('en-CA', { timeZone: 'America/New_York' });
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
export const LIMIT = { now: 3, days: 24, ski: 36 };
const W = read('api/weather.json'), S = read('api/ski.json');
const days = W && hoursOld(W.updated) <= LIMIT.days ? W.days.filter((d) => d.date >= TODAY) : [], byDate = new Map(days.map((d) => [d.date, d]));
export const hasWeather = days.length > 0;

// Six glyphs, drawn here. They sit beside the words, so they are hidden from screen readers.
const G = { clear: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4"/>',
  partly: '<circle cx="8" cy="8" r="3"/><path d="M8 2v1.5M2 8h1.5M3.8 3.8l1 1M12.2 3.8l-1 1"/><path d="M9 20h8a3.5 3.5 0 0 0 .5-7 5 5 0 0 0-9.4 1.3A3 3 0 0 0 9 20Z"/>',
  cloudy: '<path d="M7 19h10a4 4 0 0 0 .6-8 6 6 0 0 0-11.3 1.6A3.3 3.3 0 0 0 7 19Z"/>',
  rain: '<path d="M7 15h10a4 4 0 0 0 .6-8A6 6 0 0 0 6.3 8.6 3.3 3.3 0 0 0 7 15Z"/><path d="m8 18-1 3M12 18l-1 3M16 18l-1 3"/>',
  snow: '<path d="M7 14h10a4 4 0 0 0 .6-8A6 6 0 0 0 6.3 7.6 3.3 3.3 0 0 0 7 14Z"/><path d="M8 18h.01M12 18h.01M16 18h.01M10 21h.01M14 21h.01"/>',
  storm: '<path d="M7 14h10a4 4 0 0 0 .6-8A6 6 0 0 0 6.3 7.6 3.3 3.3 0 0 0 7 14Z"/><path d="m12.5 15-2.5 3.5h3L11 22"/>' };
const kind = (t) => (/thunder|t-storm/i.test(t) ? 'storm' : /snow|flurr|sleet|wintry|ice|freezing/i.test(t) ? 'snow' : /rain|shower|drizzle/i.test(t) ? 'rain' : /partly|mostly sunny|mostly clear/i.test(t) ? 'partly' : /cloud|overcast|fog|haz/i.test(t) ? 'cloudy' : 'clear');
const glyph = (t) => `<svg class="wx__g" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${G[kind(t)]}</svg>`;
// The condition as NWS words it, first part only ("Sunny then Chance Rain" reads "Sunny"), in sentence case.
const cond = (t) => { const s = String(t).split(/ then /i)[0].trim().toLowerCase(); return s.charAt(0).toUpperCase() + s.slice(1); };
const temps = (d) => (d.hi != null && d.lo != null ? `${d.hi}° / ${d.lo}°` : d.hi != null ? `High ${d.hi}°` : `Low ${d.lo}°`);
const wet = (d) => (/snow|flurr|sleet|wintry/i.test(d.text) ? (/rain|shower/i.test(d.text) ? 'rain or snow' : 'snow') : 'rain');
const live = (html) => `<!--live-->${html}<!--/live-->`, stamp = (at, max) => `data-at="${at}" data-max="${max}"`;
const clock = (iso) => new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'America/New_York' });

const rain = (d, from = 30) => (d.pop >= from ? `, ${d.pop}% chance of ${wet(d)}` : '');
const hilo = (d) => [d.hi != null ? `high ${d.hi}°` : '', d.lo != null ? `low ${d.lo}°` : ''].filter(Boolean).join(', ');
/** "Sunny, high 48°, low 26°" for a date inside the forecast, as plain text ('' when there is none). Rain is added from 30%. */
export const dayText = (date) => { const d = byDate.get(date); return d ? `${cond(d.text)}, ${hilo(d)}${rain(d)}` : ''; };
/** The forecast beside a day heading on the guide. */
export const dayLine = (date) => { const d = byDate.get(date); return d ? live(`<p class="wx t-meta" ${stamp(W.updated, LIMIT.days)}>${glyph(d.text)}${esc(dayText(date))}</p>`) : ''; };
/** A weekend in one line for the home card: "Sunny, highs in the 40s". Only when every day of it is in the forecast. */
export const rangeText = (a, b) => { const ds = days.filter((d) => d.date >= a && d.date <= b && d.hi != null); if (!ds.length || ds.length < Math.round((new Date(b) - new Date(a < TODAY ? TODAY : a)) / 864e5) + 1) return '';
  const lo = Math.min(...ds.map((d) => d.hi)), hi = Math.max(...ds.map((d) => d.hi));
  // one condition for the whole stretch: the most common one. On a tie between plain sky conditions it is the middle
  // one ("Sunny", "Partly sunny" and "Mostly sunny" read "Mostly sunny"); on any other tie, the first.
  const SKY = ['sunny', 'clear', 'mostly sunny', 'mostly clear', 'partly sunny', 'partly cloudy', 'mostly cloudy', 'cloudy'];
  const seen = ds.map((d) => cond(d.text)), n = (k) => seen.filter((x) => x === k).length, top = Math.max(...seen.map(n)), tied = [...new Set(seen.filter((k) => n(k) === top))];
  const sky = tied.length > 1 && tied.every((k) => SKY.includes(k.toLowerCase())) ? [...tied].sort((x, y) => SKY.indexOf(x.toLowerCase()) - SKY.indexOf(y.toLowerCase()))[Math.floor((tied.length - 1) / 2)] : tied[0];
  return `${sky}, ${Math.floor(lo / 10) === Math.floor(hi / 10) ? `highs in the ${Math.floor(lo / 10) * 10}s` : `highs ${lo}° to ${hi}°`}`; };
export const rangeLine = (a, b) => { const t = rangeText(a, b); return t ? live(`<span class="wk__wx" ${stamp(W.updated, LIMIT.days)}>${esc(t)}</span>`) : ''; };
/** The ski status in a few words, only while Wintergreen is open: "4 of 6 lifts open". Closed or not yet open, there is no line; it comes back with the first hourly reading that says open. */
export const skiText = () => (!inSeason || !SKI.live || !S || hoursOld(S.updated) > LIMIT.ski ? '' : S.open ? `${S.lifts.open} of ${S.lifts.total} lifts open` : '');
export const skiLine = () => { const t = skiText(); return t ? live(`<span class="wk__ski" ${stamp(S.updated, LIMIT.ski)}>${esc(t)}</span>`) : ''; };
/** "51° in Afton now", while the reading is under three hours old. */
export const nowLine = () => (W?.now && hoursOld(W.now.at) <= LIMIT.now ? live(`<span class="wx__now" ${stamp(W.now.at, LIMIT.now)}>${W.now.temp}° in Afton now</span>`) : '');
/** The weather line under an event's date: "Sunny, high 48°, low 26°"; outdoor events add the chance of rain from 30%. */
export const eventLine = (date, outdoor) => { const d = byDate.get(date); return d ? live(`<p class="evp__wx t-meta" ${stamp(W.updated, LIMIT.days)}>${esc(`${cond(d.text)}, ${hilo(d)}${outdoor ? rain(d) : ''}`)}</p>`) : ''; };
export const nowItem = () => '';   // retired with the home page's drive-time row
/** What tray.js and the planner need to put the same forecast on their day headings. */
export const forTray = () => (hasWeather ? { at: W.updated, max: LIMIT.days, days: Object.fromEntries(days.map((d) => [d.date, dayText(d.date)])) } : null);
export const credit = () => (hasWeather ? 'Forecast from the <a href="https://www.weather.gov/" rel="noopener">National Weather Service</a>.' : '');

// Skiing shows from December 1 to March 31, while the owners have the season marked open.
const md = TODAY.slice(5), inSeason = (md >= '12-01' || md <= '03-31') && SKI.seasonOpen === true;
const report = inSeason && SKI.live && S && S.open && hoursOld(S.updated) <= LIMIT.ski ? S : null, url = esc(SKI.url ?? 'https://www.wintergreenresort.com/');
const out = (text, cls = '') => `<a${cls ? ` class="${cls}"` : ''} href="${url}" rel="noopener" target="_blank" data-out="wintergreen">${text}<span class="vh"> (opens in a new tab)</span></a>`;
const base = (b) => { const t = String(b).replace(/\s*(in\.?|inches|")\s*$/i, '').replace(/(\d)\s*-\s*(\d)/, '$1–$2'); return `${t} in. base`; };
export const skiOn = inSeason;
/** Home page, beside the Wintergreen drive time: "18 of 27 trails open", or a plain link when there is nothing current. */
export const skiItem = () => '';
/** The card for the ski page, Wintergreen's place page and the Wintergreen calendar. */
export const skiCard = () => { if (!inSeason) return '';
  const link = `<p class="ski ski--link t-meta"${report ? ' data-else hidden' : ''}>${out(SKI.live ? 'Wintergreen conditions →' : 'Wintergreen conditions and webcams →')}${!SKI.live && SKI.season ? ` <span>${esc(SKI.season)}</span>` : ''}</p>`;
  if (!report) return live(link);
  const three = days.slice(0, 3), line2 = [report.surface && cond(report.surface), report.night === true ? 'Night skiing tonight' : ''].filter(Boolean).join(' · ');
  return live(`<aside class="ski" aria-labelledby="ski-h" ${stamp(S.updated, LIMIT.ski)}><div class="ski__r"><h2 class="ski__k t-label" id="ski-h">Wintergreen today</h2>
<p class="ski__n">${[`${report.trails.open} of ${report.trails.total} trails`, `${report.lifts.open} of ${report.lifts.total} lifts`, report.base ? esc(base(report.base)) : ''].filter(Boolean).join(' · ')}</p>${line2 ? `\n<p class="ski__s">${esc(line2)}</p>` : ''}
<p class="ski__f t-meta">From Wintergreen’s snow report, read at ${clock(S.updated)}. ${out('Conditions and webcams →')}</p></div>${three.length ? `
<div class="ski__w" ${stamp(W.updated, LIMIT.days)}><h3 class="t-label">Afton, next ${three.length === 3 ? 'three days' : 'days'}</h3>${nowLine() ? `<p class="ski__now t-meta">${nowLine()}</p>` : ''}<ul>${three.map((d) => `<li>${glyph(d.text)}<b>${new Date(d.date + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' })}</b> <span>${esc(`${cond(d.text)}, ${hilo(d)}`)}</span></li>`).join('')}</ul></div>` : ''}</aside>${link}`); };
