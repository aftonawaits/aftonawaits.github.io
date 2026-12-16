// How worth planning a weekend around an event is: a number anyone can follow, and the short lists picked from it.
// The weights and word lists are the owner's (regional/config/event-ranking.json); nothing here reads a file, so the
// tests (regional/tests/ranking.test.mjs) run it on made-up events.
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** Whole words only: "class" is not in "Classics", "lights" is not in "highlights". A plural s is allowed ("markets"). */
export const hasWord = (text, word) => new RegExp(`(^|[^a-z0-9])${esc(word.toLowerCase()).replace(/\\?['’]/g, "['’]")}s?($|[^a-z0-9])`).test(String(text ?? '').toLowerCase());
const firstWord = (text, words) => words.find((w) => hasWord(text, w));
/** The title up to its first ":" or " - ": "Live Music: Greg Ward" and "Live Music: Jon Spear" share the stem "live music". */
export const stem = (e) => String(e.title ?? '').split(/:| - /)[0].trim().toLowerCase();
const stemKey = (e) => `${stem(e)}|${e.placeId ?? e.venueName ?? ''}`;
const seriesKey = (e) => e.seriesId ?? e.id;
const isRun = (e) => !!(e.seriesId && (e.through || e.eventSchedule));
const dayOf = (e) => String(e.day ?? e.start).slice(0, 10), dow = (d) => new Date(d + 'T12:00:00Z').getUTCDay();
const addDays = (d, n) => { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const noTime = (e) => (e.flags ?? []).includes('no start time');
const hourOf = (e) => (noTime(e) || e.allDay || String(e.start).length < 13 ? null : +String(e.start).slice(11, 13));
/** Friday from 5 PM, any time Saturday, Sunday before 4 PM. An event with no time counts on the day alone. */
const inSlot = (e) => { const w = dow(dayOf(e)), h = hourOf(e); return w === 6 || (w === 5 && (h == null || h >= 17)) || (w === 0 && (h == null || h < 16)); };
const signed = (n) => (n > 0 ? '+' : '−') + Math.abs(n);

/** `events` is everything coming up (used to see what repeats), `mins` gives the drive from the house, `boost` is the
 *  owner's own words and points (owner-picks.json). Returns score, why, top and parts. */
export const ranker = ({ config: C, boost = {}, events = [], mins = (e) => e.mins ?? null, today = new Date().toISOString().slice(0, 10) }) => {
  // "Winter Wander Trail of Lights" and "Winter Wander: SPCA Night" are one family: a title that starts with another
  // event's stem shares it, so a short list shows one of them.
  const heads = [...new Set(events.map(stem))].filter((h) => h.length >= 8), family = (e) => { const s = stem(e); return heads.filter((h) => h !== s && s.startsWith(h + ' ')).sort((x, y) => x.length - y.length)[0] ?? s; };
  const P = C.points, L = C.shortList, until = addDays(today, C.repeatWindowDays ?? 60);
  // how often a stem comes up at one venue in the window; a run of nights is one thing, counted once
  const seen = new Set(), counts = new Map();
  for (const e of events) { const d = dayOf(e); if (d < today || d > until || seen.has(seriesKey(e))) continue; seen.add(seriesKey(e)); counts.set(stemKey(e), (counts.get(stemKey(e)) ?? 0) + 1); }
  const cache = new Map();
  /** The signals that applied, as [label, points]. A run is scored once, as a run: the same number every night. */
  const parts = (e, { gameDay = false } = {}) => { const k = seriesKey(e) + (gameDay ? '|g' : '') + (isRun(e) ? '' : '|' + e.start); if (cache.has(k)) return cache.get(k);
    const out = [], add = (label, n) => { if (n) out.push([label, n]); }, title = e.title ?? '', text = `${title}. ${e.description ?? ''}`, cats = e.categories ?? [], run = isRun(e);
    if (e.ownerPick) add('owner pick', P.ownerPick);
    const plain = (C.notSignature ?? []).reduce((t, w) => t.toLowerCase().split(w).join(' '), text), sig = firstWord(title, C.signature) ?? firstWord(plain, C.signature); if (sig) add(`one of a kind (${sig})`, P.signature);
    const sea = firstWord(text, C.seasonal); if (sea) add(`seasonal (${sea})`, P.seasonal);
    const rou = firstWord(title, C.routine); if (rou) add(`routine (${rou})`, P.routine);
    const n = counts.get(stemKey(e)) ?? 1; if (!run && n >= (C.repeatsAt ?? 3)) add(`repeats (${n} times)`, P.repeats); else if (n <= 1) add('only once', P.onlyOnce);
    const fit = cats.find((c) => C.audienceCategories.includes(c)); if (fit) add(`audience fit (${fit})`, P.audienceFit);
    if (cats.includes('sports')) add(gameDay ? 'sports on game day' : 'sports', gameDay ? P.sportsOnGameDay : P.sports);
    if ((e.description ?? '').trim()) add('has a description', P.description);
    if (noTime(e) && !(run && (e.eventSchedule?.startTime || e.eventSchedule?.times))) add('no start time', P.noStartTime);
    if (e.ticketUrl || e.price || e.free === true) add(e.free === true ? 'free' : e.price ? 'has a price' : 'has tickets', P.ticketsOrPrice);
    if (e.confidence != null && e.confidence < (C.lowConfidenceBelow ?? 0.7)) add('low confidence', P.lowConfidence);
    const m = mins(e); if (m != null) add(`${m} min`, m <= 15 ? P.drive['15'] : m <= 25 ? P.drive['25'] : m <= 35 ? P.drive['35'] : P.drive.more);
    if (run) add('runs through the weekend', P.weekendSlot); else if (inSlot(e)) add('weekend slot', P.weekendSlot); else if (dow(dayOf(e)) >= 1 && dow(dayOf(e)) <= 4) add('weekday', P.weekday);
    for (const [words, pts] of Object.entries(boost ?? {})) if (hasWord(title, words)) add(`owner boost (${words})`, pts);
    cache.set(k, out); return out; };
  const score = (e, o) => parts(e, o).reduce((n, [, p]) => n + p, 0);
  const why = (e, o) => parts(e, o).map(([label, p]) => `${label} ${signed(p)}`).join(' · ');

  /** A short list: the best by score, with no venue, title or category crowding it, then put back in day and time order.
   *  Below `worthShowing` nothing is added once `atLeast` are in, so a thin weekend gives a short list, not routine nights. */
  const top = (list, n, o = {}) => { const first = new Map(); for (const e of [...list].sort((a, b) => String(a.start).localeCompare(String(b.start)))) if (!first.has(seriesKey(e))) first.set(seriesKey(e), e);
    const pool = [...first.values()].sort((a, b) => score(b, o) - score(a, o) || String(a.start).localeCompare(String(b.start))), chosen = [];
    const count = (f, v) => chosen.filter((x) => f(x) === v).length, venue = (e) => e.placeId ?? e.venueName ?? '', cat = (e) => (e.categories ?? [])[0] ?? '';
    const fits = (e, loose) => count(venue, venue(e)) < L.perVenue && count(family, family(e)) < L.perStem && (loose || count(cat, cat(e)) < L.perCategory);
    const want = (e) => chosen.length < Math.min(L.atLeast, n) || score(e, o) >= L.worthShowing;
    for (const loose of [false, true]) for (const e of pool) { if (chosen.length >= n) break; if (!chosen.includes(e) && fits(e, loose) && want(e)) chosen.push(e); }
    // a list that covers a few days has something on each of them, when the day has anything
    const days = [...new Set(list.map(dayOf))].sort(), on = (e, d) => (isRun(e) ? dayOf(e) <= d && (e.through ?? dayOf(e)) >= d : dayOf(e) === d);
    if (days.length > 1 && days.length <= n && chosen.length === n) for (const d of days) { if (chosen.some((e) => on(e, d))) continue;
      const cand = pool.find((e) => !chosen.includes(e) && on(e, d)); if (!cand) continue;
      const out = [...chosen].reverse().find((x) => days.every((y) => y === d || !on(x, y) || chosen.some((z) => z !== x && on(z, y)))); if (out) chosen[chosen.indexOf(out)] = cand; }
    const order = (e) => (isRun(e) ? 1 : 0);
    return o.byScore ? chosen : chosen.sort((a, b) => (o.runsLast ? order(a) - order(b) : 0) || dayOf(a).localeCompare(dayOf(b)) || (noTime(a) || a.allDay ? 1 : 0) - (noTime(b) || b.allDay ? 1 : 0) || String(a.start).localeCompare(String(b.start))); };
  return { score, why, top, family, parts };
};
