// Turning what the National Weather Service and Wintergreen publish into the two small files the site reads
// (api/weather.json and api/ski.json). Pure functions: tools/fetch-live.mjs does the fetching, tools/live.test.mjs the tests.
// Nothing here estimates: a value that was not published is left out.
const F = (c) => Math.round(c * 9 / 5 + 32);
/** NWS forecast periods (two a day) as one entry per day: high, low, the daytime condition and the chance of rain or snow. */
export function nwsDays(periods = []) { const days = new Map();
  for (const p of periods) { const date = String(p.startTime).slice(0, 10); if (!days.has(date)) days.set(date, { date });
    const d = days.get(date), pop = p.probabilityOfPrecipitation?.value;
    if (p.isDaytime) { d.hi = p.temperature; d.text = p.shortForecast; } else { d.lo = p.temperature; d.text ??= p.shortForecast; }
    if (typeof pop === 'number') d.pop = Math.max(d.pop ?? 0, pop); }
  return [...days.values()].filter((d) => d.text && (d.hi != null || d.lo != null)).slice(0, 7); }
/** The latest station observation: temperature in °F, the condition as NWS words it, and when it was observed. */
export function nwsNow(obs) { const p = obs?.properties, c = p?.temperature?.value; if (typeof c !== 'number' || !p.timestamp) return null;
  return { temp: p.temperature.unitCode?.includes('degF') ? Math.round(c) : F(c), text: p.textDescription || '', at: p.timestamp }; }
export const weatherFile = ({ forecast, obs, station, now = new Date() }) => ({ updated: now.toISOString(), source: 'National Weather Service', ...(station ? { station } : {}), now: nwsNow(obs), days: nwsDays(forecast?.properties?.periods) });

/** Wintergreen's mountain report page, read as published: lifts and trails open out of the total, the base depth as
 *  written, the surface most open trails report, and night skiing only when an open trail is marked for it. */
export function parseSki(html, { now = new Date(), url = '' } = {}) {
  const text = (s) => s.replace(/<[^>]+>/g, ' ').replace(/&nbsp;|&#160;/g, ' ').replace(/&amp;/g, '&').replace(/&#8221;|&rdquo;|”|″/g, '"').replace(/&#8211;|&ndash;|–/g, '-').replace(/\s+/g, ' ').trim();
  const rows = [...html.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)].map((m) => Object.fromEntries([...m[1].matchAll(/<td[^>]*data-title="([^"]*)"([^>]*)>([\s\S]*?)<\/td>/g)].map((c) => [c[1], { cls: (c[2].match(/class="([^"]*)"/) ?? [])[1] ?? '', html: c[3], text: text(c[3]) }])));
  const lifts = rows.filter((r) => r['Lift Name']), runs = rows.filter((r) => r['Run Name']); if (!lifts.length || !runs.length) return null;   // the page changed: keep the last good file
  const open = (r) => /\bopen\b/i.test(r.Status?.cls ?? '') || /^open$/i.test(r.Status?.text ?? ''), openRuns = runs.filter(open);
  const base = (() => { const m = html.match(/<h6>\s*Current Base\s*<\/h6>\s*<h3>([\s\S]*?)<\/h3>/i), t = m ? text(m[1]).replace(/"/g, '').trim() : ''; return /\d/.test(t) ? t : null; })();
  const tally = new Map(); for (const r of openRuns) { const c = r.Conditions?.text; if (c) tally.set(c, (tally.get(c) ?? 0) + 1); }
  const surface = [...tally.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  // night skiing counts only when an open trail's cell says yes or shows a tick; anything else is left unsaid
  const lit = (r) => { const c = r['Night Skiing']; return !!c && (/^(yes|open)$/i.test(c.text) || /<img[^>]*(check|tick|yes)/i.test(c.html)); };
  const liftsOpen = lifts.filter(open).length;
  return { updated: now.toISOString(), source: 'Wintergreen Resort', url, open: liftsOpen > 0 && openRuns.length > 0, lifts: { open: liftsOpen, total: lifts.length }, trails: { open: openRuns.length, total: runs.length }, base, surface, night: openRuns.some(lit) ? true : null }; }
