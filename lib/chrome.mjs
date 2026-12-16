// The parts every page shares: head tags (canonical, share preview, theme colour, season switch), the header,
// the footer, the two standard buttons and the proof lines. Used by build-trip, build-occasions, build-explore and
// build-static (which stamps the hand-written home and plan pages). The Long Light imports it from vite.config.js.
// All wording and numbers come from config/property.json, so they change in one place.
import { credit as wxCredit } from './live.mjs';
import { readFileSync, readdirSync } from 'node:fs';

const ROOT = new URL('..', import.meta.url).pathname;
export const cfg = JSON.parse(readFileSync(ROOT + 'config/property.json', 'utf8'));
export const SITE = cfg.siteUrl.replace(/\/$/, '');
export const esc = (s = '') => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const NIGHT = '#1c1612', LINEN = '#fffdf9';
// The logo (img/logo/). The file names carry a version because /img/ is cached for a year: a changed logo is v2.
const LOGO = '/img/logo/';
const md = (s) => +s.replace('-', '');

/** 'pool' between the configured dates, 'cool' the rest of the year. Used for anything a crawler reads (titles, share text). */
export function seasonOn(date = new Date()) {
  const forced = process.env.SEASON; if (forced === 'pool' || forced === 'cool') return forced;
  const now = (date.getMonth() + 1) * 100 + date.getDate();
  return now >= md(cfg.season.poolOpen) && now <= md(cfg.season.poolClose) ? 'pool' : 'cool';
}
export const SEASON = seasonOn();
/** Text or markup that differs by season. Both are in the page; the visitor's own date picks one (see seasonScript). */
export const S = (pool, cool) => (pool === cool ? pool : `<span class="s-pool">${pool}</span><span class="s-cool">${cool}</span>`);
/** For a title or a share tag, which cannot hold both. */
export const now = (pool, cool) => (SEASON === 'pool' ? pool : cool);
/** Ski season on the site (the winter version of the trail page): snowFrom to snowTo, wrapping the new year. */
export function snowOn(date = new Date()) { const n = (date.getMonth() + 1) * 100 + date.getDate(); return n >= md(cfg.season.snowFrom) || n <= md(cfg.season.snowTo); }
export const SNOW = process.env.SNOW ? process.env.SNOW === 'on' : snowOn(process.env.BUILD_DATE ? new Date(process.env.BUILD_DATE + 'T12:00:00') : new Date());
/** Markup that differs in ski season. Both versions are in the page; the visitor's date picks one. */
export const W = (winter, rest) => `<span class="w-on">${winter}</span><span class="w-off">${rest}</span>`;
/** Runs before the page paints. It sets the pool season (data-season) and ski season (data-snow) from the visitor's date.
 *  For checking other times of year: ?date=2026-12-01, or ?season=winter|spring|summer|fall (also pool|cool). */
export const seasonScript = () => `<script>(function(){var P=new URLSearchParams(location.search),q=P.get('season'),qd=P.get('date'),d=qd?new Date(qd+'T12:00:00'):new Date(),n=(d.getMonth()+1)*100+d.getDate(),s=q==='pool'||q==='summer'?'pool':q==='cool'||q==='winter'||q==='spring'?'cool':(n>=${md(cfg.season.poolOpen)}&&n<=${md(cfg.season.poolClose)}?'pool':'cool'),w=q==='winter'?'on':q&&!qd?'off':(n>=${md(cfg.season.snowFrom)}||n<=${md(cfg.season.snowTo)}?'on':'off'),h=document.documentElement;h.dataset.season=s;h.dataset.snow=w;document.addEventListener('DOMContentLoaded',function(){var t=(w==='on'&&document.querySelector('meta[name="aa:title-snow"]'))||document.querySelector('meta[name="aa:title-'+s+'"]');if(t&&!h.dataset.sells)document.title=t.content;if(q||qd)document.querySelectorAll('a[href^="/"]').forEach(function(a){var u=a.getAttribute('href');if(u.indexOf('season=')<0&&u.indexOf('date=')<0&&u.indexOf('#')!==0)a.href=u.replace(/(\\?|#|$)/,function(m){return '?'+(qd?'date='+qd:'season='+q)+(m==='?'?'&':m)})})})})()</script>`;

/** Campaign tags (for example ?utm_source=instagram on the link in the Instagram bio) are remembered for the visit and
 *  passed on to the booking site, so a booking that began on Instagram can be counted there. */
export const utmScript = () => `<script>(function(){var K='aa-utm',q=new URLSearchParams(location.search),u={};q.forEach(function(v,k){if(k.indexOf('utm_')===0)u[k]=v});try{if(Object.keys(u).length)sessionStorage.setItem(K,JSON.stringify(u));else u=JSON.parse(sessionStorage.getItem(K)||'{}')}catch(e){}if(!Object.keys(u).length)return;document.addEventListener('DOMContentLoaded',function(){document.querySelectorAll('a[href*="eviivo.com"]').forEach(function(a){try{var h=new URL(a.href);Object.keys(u).forEach(function(k){h.searchParams.set(k,u[k])});a.href=h.href}catch(e){}})})})()</script>`;

/** Share image: a 1200×630 JPEG made by tools/og.py from the graded photo of the same name. */
export const og = (name) => `${SITE}/img/og/${name}.jpg`;

/** Canonical, share tags, theme colour and the season switch. `titles` = [pool, cool] when the title is seasonal. */
// Google Analytics, only when config/property.json has analytics.ga4 (a G-XXXX id). No personal data is sent: the events are named in lib/tray-runtime.js.
const GA4 = cfg.analytics?.ga4 ? `<script async src="https://www.googletagmanager.com/gtag/js?id=${cfg.analytics.ga4}"></script><script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config','${cfg.analytics.ga4}');</script>\n` : '';
let CURRENT = '';
export function head({ path, title, description, image = 'houseDusk', type = 'website', dark = false, titles, snowTitle, noindex = !cfg.indexable }) {
  const url = SITE + path; CURRENT = path;
  // the three faces are fetched early so text is set in them from the first paint (no re-wrapping when they arrive)
  return `${GA4}${['fraunces-latin-full-normal', 'fraunces-latin-wght-italic', 'instrument-sans-latin-wght-normal'].map((f) => `<link rel="preload" href="/fonts/${f}.woff2" as="font" type="font/woff2" crossorigin>`).join('')}
<link rel="icon" href="/favicon.ico" sizes="32x32"><link rel="icon" href="/favicon.svg" type="image/svg+xml"><link rel="icon" href="/favicon-48.png" type="image/png" sizes="48x48"><link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="canonical" href="${url}">${noindex ? '\n<meta name="robots" content="noindex">' : ''}
<meta name="theme-color" content="${dark ? NIGHT : LINEN}">
<meta property="og:type" content="${type}"><meta property="og:site_name" content="${esc(cfg.brand)}"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}"><meta property="og:url" content="${url}"><meta property="og:image" content="${og(image)}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">${snowTitle ? `\n<meta name="aa:title-snow" content="${esc(snowTitle)}"><meta name="aa:title-pool" content="${esc(title)}"><meta name="aa:title-cool" content="${esc(title)}">` : ''}${titles ? `\n<meta name="aa:title-pool" content="${esc(titles[0])}"><meta name="aa:title-cool" content="${esc(titles[1])}">` : ''}
${seasonScript()}
${utmScript()}
${availScript()}
${motionScript()}`;
}

/** Motion is opt-out: this adds "mo" to <html> unless the visitor asked for reduced motion. If the script that does the
 *  revealing (motion.js) never runs, the class comes off again after 3 seconds, so nothing stays hidden. */
export const motionScript = ({ src = '/motion.js' } = {}) => `<script>(function(){var h=document.documentElement,c=h.classList;try{if(matchMedia('(prefers-reduced-motion: reduce)').matches)return}catch(e){return}c.add('mo');setTimeout(function(){if(!c.contains('mo-ok'))c.remove('mo');},3000)})()</script>${src ? `\n<script src="${src}" defer></script>` : ''}`;
/** "Last call" banner and waitlist (config/availability-banner.json). The script decides, from the visitor's date,
 *  what the strip says and where booking buttons go; see lib/avail-runtime.js. */
export const AVAIL = JSON.parse(readFileSync(ROOT + 'config/availability-banner.json', 'utf8'));
export const availScript = ({ home = '/' } = {}) => `<script>(${readFileSync(ROOT + 'lib/avail-runtime.js', 'utf8').replace(/^\/\/.*\n/gm, '').trim()})(${JSON.stringify({ active: !!AVAIL.active, openDates: AVAIL.openDates ?? [], midweekOpen: !!AVAIL.midweekOpen, midweekNights: AVAIL.midweekNights ?? [], noCheckIn: AVAIL.noCheckIn ?? [], nextYear: AVAIL.nextYear, nextYearOpens: AVAIL.nextYearOpens ?? null })},${JSON.stringify({ url: cfg.bookingUrl, start: cfg.booking.startParam, end: cfg.booking.endParam, extra: cfg.booking.extra })},${JSON.stringify({ home, book: cfg.labels.book, direct: '', wait: !!AVAIL.signup })})</script>`.replace(/<\/(?=script>.)/g, '<\\/');
/** The top strip. It says "Book direct and save" until the banner is active, then the script rewrites it.
 *  `only`: for pages that have no strip of their own, it shows only while the banner is active. */
const PAINT = '<script>try{AA_AVAIL.paint()}catch(e){}</script>';   // fills the banner as soon as it is read, before the first paint
export const strip = () => '';   // retired: the site makes no claim about saving money by booking direct
/** The waitlist card: one field, one button. `dates`: also the line of open dates above it ("full" = on a page with
 *  no strip, the line also says when nothing is left). Hidden until the script shows it. */
export const waitlist = ({ id = 'waitlist', dates = false, block = true, h = 'h2' } = {}) => { const Y = AVAIL.nextYear, tag = `waitlist-${Y}`;
  if (!AVAIL.signup) return dates ? `<div class="avail" data-avail-block hidden><p class="avail__dates" id="dates" data-avail-dates${dates === 'full' ? '="full"' : ''} hidden></p></div>${PAINT}` : '';   // no email form: only the line of open dates
  const opens = AVAIL.nextYearOpens ? `opens ${new Date(AVAIL.nextYearOpens + 'T12:00:00').toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}` : 'opens soon';
  return `<div class="avail"${block ? ' data-avail-block' : ''} hidden>${dates ? `<p class="avail__dates" id="dates" data-avail-dates${dates === 'full' ? '="full"' : ''} hidden></p>` : ''}
<div class="wl-card"><form class="wl" id="${id}" name="${esc(AVAIL.signup.form)}" method="POST" action="${esc(AVAIL.signup.endpoint)}" data-netlify="true" netlify-honeypot="company" data-waitlist novalidate>
<input type="hidden" name="form-name" value="${esc(AVAIL.signup.form)}"><input type="hidden" name="list" value="${tag}">
<p class="wl__sr" aria-hidden="true"><label>Leave this empty <input name="company" tabindex="-1" autocomplete="off"></label></p>
<${h} class="wl__h">Want first pick of ${Y}?</${h}>
<p class="wl__p">The calendar ${opens}, and the best weekends always go first: fall foliage, UVA game days and summer pool weekends. Leave your email and you’ll hear before anyone else.</p>
<div class="wl__row"><label class="wl__sr" for="${id}-email">Email address</label><input type="email" id="${id}-email" name="email" inputmode="email" autocomplete="email" autocapitalize="off" spellcheck="false" placeholder="you@example.com" required aria-describedby="${id}-msg ${id}-fine"><button type="submit">Put me on the list</button></div>
<p class="wl__err" id="${id}-msg" role="alert" hidden></p>
<p class="wl__fine" id="${id}-fine">One email when ${Y} opens. That’s it. We’ll only use this to tell you when ${Y} opens.</p>
</form><p class="wl__done" role="status" tabindex="-1" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><path pathLength="1" d="M4 12.5l5 5L20 6.5"/></svg>You’re on the list. You’ll hear from us the moment ${Y} opens.</p></div></div>${block ? PAINT : ''}`; };

const book = (cls = 'btn') => `<a class="${cls}" href="${esc(bookHref())}" target="_blank" rel="noopener" data-book>${esc(cfg.labels.book)}<span class="vh"> (opens in a new tab)</span></a>`;
const planA = (href, cls) => `<a class="${cls}" href="${esc(href)}">${esc(cfg.labels.plan)}</a>`;

/** The Instagram link: a small glyph in the text colour and the handle, both from config. Plain link, no embed. */
export const IG_ICON = '<svg class="ig" viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4.2"/><circle cx="17.4" cy="6.6" r="1" fill="currentColor" stroke="none"/></svg>';
export const insta = ({ cls = '', icon = true, text = `@${cfg.instagramHandle}` } = {}) =>
  `<a class="iglink ${cls}" href="${esc(cfg.instagramUrl)}" target="_blank" rel="noopener" aria-label="Afton Awaits on Instagram (opens in a new tab)">${icon ? IG_ICON : ''}<span>${esc(text)}</span></a>`;
/** "Staying with us? Tag @afton.awaits." for the end of trip pages. */
export const tagUs = () => `<p class="tagus">Staying with us? Tag ${insta({ icon: false })}. We share our favorite guest photos.</p>`;

/** The same header on every page, the house page included: the mark, then The house, Things to do, Plan your trip
 *  (outline) and Check dates and book (honey). On a phone the three links fold into a menu button; the booking button
 *  stays. `extra` is a page's own link (the planner's trip count, a trip page's "Switch trip"). */
const MENU_ICON = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>';
/** The site's links, in one order with one set of names: used by the header, its phone menu and the home page's menu. */
export const navLinks = () => [[cfg.labels.guide, '/whats-on/'], [cfg.labels.house, cfg.houseUrl]];
/** Desktop: the name, What's on, Places, The house, the "My weekend" pill once something is added, and the booking button.
 *  Phones: the name, What's on, and a menu that holds the other links and the booking button. */
export const header = ({ home = '/' } = {}) => { const [guide, house] = navLinks(), cur = (u) => (CURRENT === u ? ' aria-current="page"' : '');
  return `<a class="skip" href="#main">Skip to the page</a>
<header class="hd" data-mood="evening"><a class="mark" href="${home}"${cur('/')} aria-label="Afton Awaits, home"><picture><source media="(max-width: 374px)" srcset="${LOGO}afton-symbol-dark-v1.svg" width="40" height="40"><source media="(max-width: 520px)" srcset="${LOGO}afton-logo-dark-v1.svg" width="168" height="30"><img src="${LOGO}afton-logo-dark-v1.svg" width="224" height="40" alt=""></picture></a><nav aria-label="Site"><a class="hd__link hd__phone" href="${guide[1]}"${cur(guide[1])}>${esc(guide[0])}</a><a class="hd__link hd__nav" href="${house[1]}"${cur(house[1])}>${esc(house[0])}</a><a class="hd__tray" id="jump" href="/plan/" data-plan-link="header" hidden>${esc(cfg.labels.weekend)} · <b id="count"></b></a>${book('hd__book')}<details class="hd__menu"><summary aria-label="Menu">${MENU_ICON}</summary><ul><li><a href="${house[1]}"${cur(house[1])}>${esc(house[0])}</a></li><li>${book('btn')}</li></ul></details></nav></header>
<script src="/tray.js" defer></script>`; };

/* ---------------------------------------------------------------------------------------------------------------------
   The five page templates and the parts they share. Every page is one of these, loads shared.css plus its template's
   stylesheet, and is built from the parts below, so a heading, a card or a closing band is the same thing everywhere.

     template   used by                              hero                      strip
     landing    /                                    photo with headline       yes
     story      /farmhouse/                          pageHero with a photo     yes
     trip       /trips/*                             pageHero with a photo     yes
     guide      /explore/*, place and event pages    pageHero, compact, linen  no
     tool       /plan/                               pageHero, compact         no

   THE STRIP RULE: the "Book direct and save" strip shows on landing, story and trip pages (the pages that sell the
   house) and is left off guide and tool pages (the pages people use). Use topOf(template) so this does not drift.
   --------------------------------------------------------------------------------------------------------------------- */
export const TEMPLATES = { landing: { strip: false }, story: { strip: false }, trip: { strip: false }, guide: { strip: false }, tool: { strip: false } };
/** The top of every page: the strip where the template has one, then the header. */
export const topOf = (template, opts = {}) => { if (!TEMPLATES[template]) throw new Error(`Unknown template: ${template}`); return `${TEMPLATES[template].strip ? strip({ mood: 'evening' }) + '\n' : ''}${header(opts)}`; };
/** The stylesheets a template loads: shared.css and its own. Nothing else, and no <style> blocks in pages. */
const TEMPLATE_CSS = { landing: '/landing.css', story: '/story.css', trip: '/trips/trip.css', guide: '/explore/explore.css', tool: '/plan/plan.css' };
export const stylesOf = (template, extra = []) => ['/shared.css', ...extra, TEMPLATE_CSS[template]].map((h) => `<link rel="stylesheet" href="${h}">`).join('');
/** The page hero: a kicker in small caps, the H1 (one italic accent in <em>), a short lede, the two buttons and the
 *  rating line. `mood` evening or linen; `compact` for guide and tool pages; `figure` an <img> for trip and story pages;
 *  `crumbs` breadcrumb links; `extra` small links under the rating (for example "Other weekends"). */
/** Is the house open for a stay? true or false up to the last night availability-banner.json speaks for, otherwise null. */
const _nights = (() => { const n = new Set(), add = (d) => { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + 1); return x.toISOString().slice(0, 10); }, mark = (a, z) => { for (let x = a; x <= z; x = add(x)) n.add(x); };
  for (const o of AVAIL.openDates ?? []) { let x = o.from; while (x < o.to) { n.add(x); x = add(x); } } if (AVAIL.midweekOpen) for (const [a, z] of AVAIL.midweekNights ?? []) mark(a, z); return { n, add }; })();
const _listed = (from, to) => (AVAIL.openDates ?? []).some((o) => from >= o.from && to <= (o.christmas ? _nights.add(o.to) : o.to) && from <= (o.lastArrival ?? o.from) || (from >= o.from && to <= o.to));
export const openFor = (from, to) => { if ((AVAIL.noCheckIn ?? []).includes(from)) return false; if (_listed(from, to)) return true; if (!AVAIL.knownThrough || to > _nights.add(AVAIL.knownThrough)) return null; for (let x = from; x < to; x = _nights.add(x)) if (!_nights.n.has(x)) return false; return true; };
/** The stays the owners list as open, from a given day on (availability-banner.json openDates). */
export const openStays = (today) => (AVAIL.openDates ?? []).filter((o) => (o.lastArrival ?? o.from) >= today);
/** "Weekends from $X for six · 2-night minimum." Only when the owner has set a price (config pricing); never invented. */
export const priceOn = () => { const P = cfg.pricing ?? {}; return !!(P.show && P.low && P.high && (!P.hideAfter || (process.env.BUILD_DATE ?? new Date().toLocaleDateString('en-CA', { timeZone: 'America/New_York' })) <= P.hideAfter)); };
const usd = (n) => '$' + Number(n).toLocaleString('en-US');
export const priceText = () => { const P = cfg.pricing ?? {}; return priceOn() ? `${P.season ?? 'This season'}, a two-night weekend for six has run about ${usd(P.low)} to ${usd(P.high)} all in, including cleaning, taxes and fees. Midweek costs less. Two-night minimum on weekends.` : ''; };
export const priceLine = () => (priceOn() ? `<p class="price">${esc(priceText())}</p>` : '');
/** The eviivo link, with the head count always and the dates when the page knows them. A stay never starts on a no-check-in day. */
export const bookHref = (from = '', to = '') => { const u = new URL(cfg.bookingUrl); for (const [k, v] of Object.entries(cfg.booking.extra ?? {})) u.searchParams.set(k, v);
  if (from && to) { if ((AVAIL.noCheckIn ?? []).includes(from)) from = new Date(new Date(from + 'T12:00:00Z') - 864e5).toISOString().slice(0, 10); u.searchParams.set(cfg.booking.startParam, from); u.searchParams.set(cfg.booking.endParam, to); } return u.toString(); };
/** "Open this winter: Dec 18 to 20, Christmas, Jan 15 to 17 and Feb 12 to 14." Plain text, from the open dates the owners list. */
export const availabilityLine = (today) => { const w = openStays(today); if (!w.length) return '';
  const m = +w[0].from.slice(5, 7), season = m === 12 || m <= 2 ? 'this winter' : m <= 5 ? 'this spring' : m <= 8 ? 'this summer' : 'this fall', L = w.map((o) => o.label);
  return `<p class="avail">Open ${season}: ${esc(L.length > 1 ? L.slice(0, -1).join(', ') + ' and ' + L[L.length - 1] : L[0])}.</p>`; };
/** A way to reach the host, when the owner has given one (config contact). */
export const askHost = () => { const C = cfg.contact ?? {}, to = C.sms ? `sms:${C.sms}` : C.email ? `mailto:${C.email}` : ''; return to ? ` <a href="${esc(to)}" data-out="contact">${esc(C.sms ? `Text ${C.name ?? 'us'}` : `Email ${C.name ?? 'us'}`)}</a>` : ''; };
/** Everything that sits under a page's main booking button, once per page: the price, the rating line, the safe-booking line. */
export const trust = () => `<p class="proof"><b>${esc(cfg.proof.rating)}</b> from <a href="${esc(cfg.airbnbUrl)}" target="_blank" rel="noopener" data-out="airbnb">${cfg.proof.reviews} Airbnb reviews<span class="vh"> (opens in a new tab)</span></a> · Guest Favorite · Superhost · Jamie usually replies within the hour</p>`;
export const trustText = () => `${cfg.proof.rating} from ${cfg.proof.reviews} Airbnb reviews · Guest Favorite · Superhost`;
export const under = () => trust();
/** One guest quote (config guestQuotes: real, approved by the guest), with a link to the Airbnb listing so it can be checked.
 *  Nothing shows until the owner adds quotes. Never marked up as a rating. */
export const guestQuote = (pick = 0, cls = '') => { const Q = (cfg.guestQuotes ?? []).filter((x) => x?.text); if (!Q.length) return ''; const q = typeof pick === 'string' ? Q.find((x) => x.trip === pick && x !== Q[0]) ?? Q.find((x) => x.trip === pick) : Q[pick % Q.length]; if (!q) return '';
  return `<figure class="quote${cls ? ' ' + cls : ''}"><blockquote>“${esc(q.text)}”</blockquote><figcaption>${cfg.airbnbUrl ? `<a href="${esc(cfg.airbnbUrl)}" target="_blank" rel="noopener" data-out="airbnb">${esc([q.name, q.city].filter(Boolean).join(', '))} · ${esc(q.month)} · ${esc(q.source)}<span class="vh"> (opens in a new tab)</span></a>` : esc([q.name, q.city].filter(Boolean).join(', '))}</figcaption></figure>`; };
/** The open weekends from January to March that the owners have listed (availability-banner.json openDates), for the
 *  pages that sell winter. Nothing shows until those weekends are in the file. */
export const winterOpen = () => '';   // retired: the home hero's availability line carries the open dates
export const pageHero = ({ mood = 'evening', kicker = '', h1, lede = '', plan = '/plan/', buttons = true, planButton = false, trust = true, compact = false, figure = '', crumbs = '', extra = '', after = '', width = 'w-wide' }) =>
  `<section class="ph${compact ? ' ph--compact' : ''}${figure ? ' ph--fig' : ''}" data-mood="${mood}"><div class="ph__in ${width}">
  <div class="ph__copy">${crumbs}${kicker ? `\n    <p class="kicker">${kicker}</p>` : ''}
    <h1>${h1}</h1>${lede ? `\n    <p class="ph__lede">${lede}</p>` : ''}${after ? `\n    ${after}` : ''}${buttons ? `\n    <p class="cta">${book('btn')}${planButton ? planA(plan, 'btn btn--ghost') : ''}</p>` : ''}${trust ? `\n    ${under()}` : ''}${extra ? `\n    <p class="ph__extra">${extra}</p>` : ''}
  </div>${figure ? `\n  <figure class="ph__fig">${figure}</figure>` : ''}
</div></section>`;
/** A section heading: Fraunces regular with an italic accent, the same size and spacing on every page. */
export const sectionHead = (html, { id = '', tag = 'h2' } = {}) => `<${tag} class="sh"${id ? ` id="${id}"` : ''}>${html}</${tag}>`;
/** A card: one linen style for places, events and rooms. `kicker` small caps, `title` (may hold a link), `text`,
 *  `img` an <img>, `foot` small links or a button. */
export const card = ({ kicker = '', title, text = '', img = '', foot = '', tag = 'li', h = 'h3', attrs = '' }) =>
  `<${tag} class="tile"${attrs}>${img ? `<div class="tile__img">${img}</div>` : ''}<div class="tile__body">${kicker ? `<p class="tile__k">${kicker}</p>` : ''}<${h}>${title}</${h}>${text ? `<p>${text}</p>` : ''}${foot ? `<p class="tile__foot">${foot}</p>` : ''}</div></${tag}>`;
/** The closing band: one per page, at the end, with one wording everywhere. It carries the booking buttons and the
 *  rating, so the footer has neither. */
export const band = ({ book: withBridge = true } = {}) => (withBridge ? `<div class="w-content">${bridge()}</div>` : '');

/** The two standard buttons, with the rating beside them. */
export const cta = (plan = '/plan/', { proofLine = true } = {}) =>
  `<p class="cta">${book('btn')}${planA(plan, 'btn btn--ghost')}</p>${proofLine ? `\n${under()}` : ''}`;
export const proof = () => `${under()}`;
/** The one Save control, the same on every page: a bookmark and "Save", which tray.js turns into "Saved". It never navigates. */
export const save = (type, id, name, end = '') => `<button type="button" class="save" data-add="${type}" data-id="${esc(id)}"${end ? ` data-end="${end}"` : ''} aria-pressed="false" aria-label="Save ${esc(name)}"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M6 3h12v18l-6-4.5L6 21Z"/></svg><span>Save</span></button>`;
/** The one quiet line from guide, event, place and trip pages to the house. `minutes` is the real drive from that place. */
/** The one house link on a planner page, as a small card: the dusk photo of the house, one line, one link. */
/** The house line's words. Named "Afton Awaits", never "the farmhouse". `from` is the venue's short name and `minutes` the
 *  real drive from it; `open` only when the house is listed as open for that weekend; `game` for a UVA game. More than
 *  40 minutes away there is no line (''), because the drive argues against the house. With no venue it is the guide's line. */
export const stayText = ({ minutes = null, from = '', open = false, game = false } = {}) => { if (minutes != null && minutes > 40) return '';
  const m = `${minutes} ${minutes === 1 ? 'minute' : 'minutes'}`;
  if (minutes == null || !from) return 'Looking for a place to stay? Afton Awaits sleeps six on Route 151, close to all of this';
  if (game) return `Coming for the game? Afton Awaits sleeps six, ${m} from ${from}, with a hot tub for after`;
  return open ? `Looking for a place to stay? Afton Awaits is open that weekend, ${m} from ${from}. It sleeps six` : `Looking for a place to stay? Afton Awaits sleeps six, ${m} from ${from}`; };
/** The one house link on a planner page, as a small card: the dusk photo of the house, one line, one link. */
export const houseCard = (o = {}) => { const t = stayText(o); return t ? `<aside class="hc hc--sm" aria-label="Where to stay"><img src="/img/houseDusk-800.webp" width="800" height="534" alt="" loading="lazy" decoding="async"><p class="hc__body"><a href="${cfg.houseUrl}">${esc(t)} <span aria-hidden="true">→</span></a></p></aside>` : ''; };
export const bridge = (o = {}) => { const t = stayText(o); return t ? `<p class="bridge"><a href="${cfg.houseUrl}">${esc(t)} →</a></p>` : ''; };

/* Photos follow the season. Every photo is tagged in config/photo-tags.json (season: any | summer | winter; light: day |
   evening). While winter is on (the winter window in config/seasons.json, by the build date), landing, story and trip
   pages show only photos tagged any or winter: seasonPhoto() swaps a summer photo for the first of its winter
   stand-ins that is not already on the page. A page passes its own set of photos already used, so nothing repeats.
   `keep: true` is for the one place a summer photo belongs in winter: copy that is about the pool season itself. */
const _dir = readdirSync(ROOT + 'img');
export const PHOTO_TAGS = JSON.parse(readFileSync(ROOT + 'config/photo-tags.json', 'utf8'));
const _winter = JSON.parse(readFileSync(ROOT + 'config/seasons.json', 'utf8')).seasons.winter, _bd = process.env.BUILD_DATE ? new Date(process.env.BUILD_DATE + 'T12:00:00') : new Date(), _n = (_bd.getMonth() + 1) * 100 + _bd.getDate(), _f = +_winter.from.replace('-', ''), _t = +_winter.to.replace('-', '');
export const WINTER = process.env.WINTER ? process.env.WINTER === 'on' : (_f <= _t ? _n >= _f && _n <= _t : _n >= _f || _n <= _t);
export const photoExists = (name) => _dir.some((f) => f.startsWith(name + '-') && f.endsWith('.webp'));
/** The file (without .webp) for a photo name at about `want` pixels wide: the smallest file at least that wide, or the largest there is. */
export const photoFile = (name, want = 800) => { const ws = _dir.map((f) => f.match(new RegExp(`^${name}-(\\d+)\\.webp$`))).filter(Boolean).map((m) => +m[1]).sort((a, b) => a - b); if (!ws.length) throw new Error('No photo named ' + name); return `${name}-${ws.find((w) => w >= want) ?? ws.at(-1)}`; };
export function seasonPhoto(name, { taken = new Set(), keep = false } = {}) {
  const base = String(name).replace(/-\d+$/, ''), tag = PHOTO_TAGS[base]; if (!tag) throw new Error(`config/photo-tags.json has no entry for ${base}`);
  const ok = (n) => photoExists(n) && !taken.has(n) && (!WINTER || keep || PHOTO_TAGS[n]?.season !== 'summer');
  if (ok(base)) return base;
  return [...(PHOTO_TAGS._winterInstead[base] ?? []), ...PHOTO_TAGS._anyOrder].find((n) => ok(n) && PHOTO_TAGS[n]?.season !== 'summer') ?? null;
}

/* One entity for search engines: the house. It is described once, on /farmhouse/, as a VacationRental with the @id
   below; every other page points at it by that @id and never describes a second business. No rating or review markup:
   reviews a business publishes about itself are not eligible. The coordinates are the same rounded ones the map uses. */
export const HOUSE_ID = `${SITE}/#house`, SITE_ID = `${SITE}/#site`;
const ldScript = (o) => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`;
export const houseLd = ({ images = ['aerialDusk', 'houseDusk', 'poolLevel', 'living', 'kitchenIsland', 'king', 'hotTub', 'patioFire'] } = {}) => ldScript({
  '@context': 'https://schema.org', '@type': 'VacationRental', '@id': HOUSE_ID, additionalType: 'House', identifier: 'afton-awaits',
  name: cfg.brand, url: `${SITE}/farmhouse/`, mainEntityOfPage: `${SITE}/farmhouse/`,
  description: 'A three-bedroom farmhouse vacation rental for six in Afton, Virginia, just off Route 151 in Nelson County, with a private saltwater pool, a hot tub, a fire pit and Blue Ridge views.',
  image: images.map((k) => og(k)),
  address: { '@type': 'PostalAddress', addressLocality: 'Afton', addressRegion: 'VA', postalCode: '22920', addressCountry: 'US' },
  geo: { '@type': 'GeoCoordinates', latitude: cfg.origin.lat, longitude: cfg.origin.lng }, latitude: cfg.origin.lat, longitude: cfg.origin.lng,
  checkinTime: '16:00', checkoutTime: '11:00', petsAllowed: false, logo: `${SITE}${LOGO}afton-emblem-v1.png`, sameAs: [cfg.instagramUrl, cfg.airbnbUrl].filter(Boolean),
  containsPlace: { '@type': 'Accommodation', additionalType: 'EntirePlace', occupancy: { '@type': 'QuantitativeValue', value: 6 }, numberOfBedrooms: 3, numberOfBathroomsTotal: 2.5, numberOfRooms: 3,
    bed: [{ '@type': 'BedDetails', numberOfBeds: 1, typeOfBed: 'King' }, { '@type': 'BedDetails', numberOfBeds: 2, typeOfBed: 'Queen' }],
    amenityFeature: [['pool', true], ['hotTub', true], ['firePit', true], ['outdoorGrill', true], ['patio', true], ['kitchen', true], ['wifi', true], ['tv', true], ['fireplace', true], ['washerDryer', true], ['parkingType', 'Free'], ['selfCheckinCheckout', true], ['petsAllowed', false], ['smokingAllowed', false], ['childFriendly', true]].map(([name, value]) => ({ '@type': 'LocationFeatureSpecification', name, value })) },
});
/** For every page but /farmhouse/: this page, as a page about the house (by @id) on this site. */
export const houseRef = ({ name, path, type = 'WebPage' }) => ldScript({ '@context': 'https://schema.org', '@type': type, '@id': `${SITE}${path}#page`, url: `${SITE}${path}`, name, about: { '@id': HOUSE_ID }, isPartOf: { '@type': 'WebSite', '@id': SITE_ID, url: `${SITE}/`, name: cfg.brand } });

/** A page that has moved. GitHub Pages cannot send a real redirect, so the old address keeps a small page: it is kept
 *  out of search, names its new address as canonical (absolute), forwards at once, and says so in plain words for
 *  anyone whose browser does not. `to` is a path on this site. */
export const stub = (to, title = cfg.brand) => { const url = SITE + to;
  return `<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">\n<title>${esc(title)} | ${esc(cfg.brand)}</title>\n<meta name="robots" content="noindex">\n<link rel="canonical" href="${url}">\n<script>location.replace('${to}' + (location.hash && '${to}'.indexOf('#') < 0 ? location.hash : ''));</script>\n<meta http-equiv="refresh" content="0; url=${to}">\n<link rel="stylesheet" href="/shared.css">\n</head>\n<body>\n<p class="moved">This page moved → <a href="${to}">${esc(title)}</a></p>\n</body>\n</html>\n`; };

/** The same footer on every page: the name, where it is, the site's links and Instagram. No buttons and no rating line:
 *  the closing band above it carries those. `note` is a line specific to the page (when the listings were refreshed). */
export const footer = ({ note = '', weather = false } = {}) =>
  `<footer class="ft" data-mood="evening">
<p class="mark"><img src="${LOGO}afton-logo-dark-v1.svg" width="246" height="44" alt="Afton Awaits"></p>
<p class="ft__where">Afton, Nelson County, Virginia · ${esc(cfg.host)}</p>
<p class="ft__links"><a href="mailto:${esc(cfg.contact.email)}" data-out="contact">${esc(cfg.contact.email)}</a>${insta({ cls: 'ft__ig' })}<a href="/whats-on/submit/">Send us an event</a><a href="/privacy/">Privacy</a></p>${(note = [note, weather ? wxCredit() : ''].filter(Boolean).join(' ')) ? `\n<p class="ft__note">${note}</p>` : ''}
</footer>`;

// "Send this to the group": the phone's own share sheet where there is one, otherwise the link is copied.
export const SHARE_JS = `for (const b of document.querySelectorAll('[data-share]')) b.addEventListener('click', async () => { let url = location.origin + '/share/'; try { if (window.aaShare) url = await window.aaShare(); } catch (e) { /* the plain link */ } const title = 'A weekend at Afton Awaits';
  try { if (navigator.share) { await navigator.share({ title, url }); return; } await navigator.clipboard.writeText(url); b.textContent = 'Link copied'; } catch { /* closed the sheet */ }
  setTimeout(() => { b.textContent = 'Send this to the group'; }, 2400); });`;

/** The CSS for the header and footer, for pages that do not load shared.css (the Long Light). Kept beside the markup. */
export const CHROME_CSS = `
.skip { position: absolute; left: -999px; top: 0; z-index: 100; padding: .6rem 1rem; background: #f3eadb; color: #2a2019; } .skip:focus { left: .5rem; top: .5rem; } .vh { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
.strip { display: none; margin: 0; padding: .55rem 1rem; text-align: center; background: #1c1612; color: #f3eadb; text-decoration: none; font-family: var(--serif); font-style: italic; font-size: .9375rem; line-height: 1.35; border-block: 1px solid rgb(200 149 90 / .5); } .strip b { font-weight: 500; color: #f0b352; }
.hd .mark { flex: none; display: inline-flex; align-items: center; min-height: 44px; } .hd .mark img { display: block; width: 224px; height: 40px; }
.hd__menu { display: none; position: relative; } .hd__menu > summary { list-style: none; cursor: pointer; display: inline-grid; place-items: center; width: 2.75rem; height: 2.75rem; border-radius: 50%; border: 1px solid rgb(200 149 90 / .55); color: #f3eadb; } .hd__menu > summary::-webkit-details-marker { display: none; } .hd__menu[open] > summary { border-color: #d6a45e; background: rgb(200 149 90 / .16); }
.hd__menu ul { position: absolute; right: 0; top: calc(100% + .5rem); z-index: 40; list-style: none; margin: 0; padding: .4rem; min-width: 13.5rem; border-radius: 1rem; background: #1c1612; border: 1px solid rgb(200 149 90 / .45); box-shadow: 0 1.2rem 2.4rem -.8rem rgb(0 0 0 / .7); }
.hd nav .hd__menu li a { display: flex; align-items: center; gap: .5rem; min-height: 2.75rem; padding: .3rem .8rem; border-radius: .7rem; border: 0; color: #f3eadb; font-size: 1rem; font-weight: 500; text-decoration: none; white-space: nowrap; } .hd nav .hd__menu li a:hover { background: rgb(200 149 90 / .16); }
.hd nav a.hd__nav { text-decoration: none; padding-inline: .45rem; color: #d9cbb6; }
.hd__clock { margin: 0 .6rem 0 0; display: flex; gap: .7em; align-items: baseline; font-size: .75rem; letter-spacing: .06em; text-transform: uppercase; font-variant-numeric: tabular-nums; color: #b5a48f; white-space: nowrap; } .hd__clock i { font-style: normal; opacity: .8; }
@media (max-width: 899px) { .hd nav a.hd__nav, .hd nav a.hd__book, .hd__clock { display: none; } .hd__menu { display: block; } }
.hd { position: sticky; top: 0; z-index: 30; display: flex; justify-content: space-between; align-items: center; gap: .75rem; padding: .6rem max(var(--gutter, 1rem), calc((100% - var(--w-wide, 80rem)) / 2)); background: color-mix(in srgb, #1c1612 92%, transparent); -webkit-backdrop-filter: blur(10px); backdrop-filter: blur(10px); border-bottom: 1px solid rgb(200 149 90 / .28); color: #f3eadb; }
.hd nav { display: flex; align-items: center; gap: .5rem; font-family: var(--sans); font-size: .875rem; }
.hd nav a { white-space: nowrap; text-decoration: none; font-weight: 600; padding: .45rem .95rem; border-radius: 99px; border: 1px solid transparent; line-height: 1.2; }
.hd nav a.hd__link { font-weight: 500; color: #d9cbb6; padding: .45rem .6rem; min-height: 44px; display: inline-flex; align-items: center; text-decoration: none; } .hd nav a[aria-current] { color: #f3eadb; text-decoration: underline; text-underline-offset: .4em; text-decoration-color: #c8955a; }
.hd nav a.hd__link:hover { color: #f3eadb; }
.hd__plan { color: #f3eadb; border-color: #c8955a !important; } .hd__plan:hover { background: rgb(200 149 90 / .16); }
.hd__book { color: #2a2019; background: #d6a45e; border-color: #d6a45e !important; } .hd__book:hover { background: #e0b577; }
@media (max-width: 520px) { .hd { gap: .4rem; } .hd .mark img { width: 132px; height: 29px; } .hd nav { gap: .35rem; font-size: .75rem; } .hd nav a { padding: .4rem .6rem; } }
@media (max-width: 374px) { .hd .mark img { width: 40px; height: 40px; } }
/* the full logo is wider than the old text name: just above the menu breakpoint, with saved items showing, the row needs a little less air to fit */
@media (min-width: 900px) and (max-width: 979px) { .hd { padding-inline: 1.25rem; gap: .5rem; } .hd nav { gap: .25rem; } .hd nav a { padding-inline: .75rem; } }
.ft { display: grid; gap: .7rem; justify-items: start; padding: 2.6rem max(var(--gutter, 1rem), calc((100% - var(--w-wide, 80rem)) / 2)) calc(2.8rem + env(safe-area-inset-bottom)); background: #1c1612; color: #f3eadb; border-top: 1px solid rgb(200 149 90 / .28); font-family: var(--sans); font-size: .9375rem; }
.ft p { margin: 0; } .ft .mark img { display: block; width: 246px; height: 44px; }
.ft__where, .ft__note { color: #b5a48f; } .ft__note { font-size: .8125rem; max-width: 46rem; }
.ft__links { display: flex; flex-wrap: wrap; align-items: center; gap: .3rem 1.4rem; } .ft__links a { color: #f3eadb; text-underline-offset: .3em; text-decoration-color: #c8955a; padding: .35rem 0; }
.ft__links a:hover { color: #f0b352; }
.ft__book { margin-top: .5rem !important; }
.ft .btn { display: inline-flex; align-items: center; min-height: 3rem; padding: .55rem 1.4rem; border-radius: 99px; background: #d6a45e; border: 1px solid #d6a45e; color: #2a2019; font-weight: 600; text-decoration: none; }
.proof { margin: .7rem 0 0; font-family: var(--sans); font-size: .9375rem; line-height: 1.45; } .proof b { font-weight: 600; }
.proof a { color: inherit; text-underline-offset: .22em; } .bridge { margin: var(--s-7, 3rem) 0; font: 400 1.0625rem/1.5 var(--sans); } .bridge a { color: inherit; text-underline-offset: .3em; text-decoration-color: #c8955a; }
.price, .avail { margin: .9rem 0 0; font-family: var(--sans); font-size: .9375rem; line-height: 1.45; max-width: 38rem; } .price a { color: inherit; white-space: nowrap; }
[data-season='pool'] .s-cool, [data-season='cool'] .s-pool { display: none !important; }
[data-snow='on'] .w-off, [data-snow='off'] .w-on, html:not([data-snow]) .w-on { display: none !important; }
.iglink { display: inline-flex; align-items: center; gap: .4rem; min-height: 2.75rem; color: inherit; text-underline-offset: .3em; text-decoration-color: #c8955a; }
.iglink .ig { flex: none; } .iglink:hover { color: #f0b352; }
.ft__links a.ft__ig { padding: 0; color: #d6a45e; } .ft__links a.ft__ig span { color: #f3eadb; }
.ft__insta { white-space: nowrap; } .ft__insta .ft__ig { vertical-align: middle; margin-left: .25em; } .ft__insta .ft__ig { color: #d6a45e; } .ft__insta .ft__ig span { color: #f3eadb; }
.tagus { max-width: 44rem; margin: 2.2rem auto 0; padding: 0 var(--gutter, 1.1rem); text-align: center; font-family: var(--serif); font-style: italic; font-size: 1.0625rem; color: var(--ink-soft, inherit); }
.strip--avail { display: block; margin: 0; padding: .6rem 1rem; text-align: center; text-decoration: none; background: #1c1612 !important; color: #d6a45e !important; border-block: 1px solid rgb(200 149 90 / .5) !important; font-family: var(--serif); font-style: italic; font-size: .9375rem; line-height: 1.4; }
@keyframes strip-in { from { transform: translateY(-100%); } } @keyframes aa-fade { from { opacity: 0; } } @keyframes aa-draw { from { stroke-dashoffset: 1; } }
.mo .strip--avail, .mo[data-avail='off'] .strip { animation: strip-in var(--t-fast, 200ms) cubic-bezier(.2, .7, .1, 1) both; }
.mo .wl__done { animation: aa-fade var(--t-mid, 400ms) both; } .mo .wl__err { animation: aa-fade var(--t-fast, 200ms) both; }
.wl__done svg { width: 1.1em; height: 1.1em; margin-right: .35em; vertical-align: -.15em; fill: none; stroke: #8a5a22; stroke-width: 2.4; stroke-linecap: round; stroke-linejoin: round; } .wl__done path { stroke-dasharray: 1; } .mo .wl__done path { animation: aa-draw var(--t-mid, 400ms) cubic-bezier(.2, .7, .1, 1) var(--t-fast, 200ms) both; }
.strip--avail[hidden] { display: none; } .strip--pin { position: sticky; top: 0; z-index: 60; } .strip--avail b { font-weight: 500; color: #f3eadb !important; } .strip--avail u { text-underline-offset: .3em; white-space: nowrap; } .strip--avail:hover { background: #1c1612 !important; }
html:not([data-avail='off']) [data-avail-strip]:not(.strip--avail) { visibility: hidden; }
html:not([data-avail='off']) [data-moment] { display: none !important; }            /* one message at a time: the banner comes before a seasonal moment */
.avail { display: grid; gap: 1rem; } .avail[hidden] { display: none; }
.avail__dates { margin: 0; font-family: var(--serif); font-size: 1.125rem; line-height: 1.5; } .avail__dates small { display: block; margin-top: .15rem; font-size: .9375rem; font-style: italic; opacity: .85; } .avail__dates[hidden] { display: none; }
.avail__dates a { display: inline-block; padding: .5rem 0; color: #d6a45e; font-weight: 600; font-family: var(--sans); font-size: 1rem; text-underline-offset: .3em; white-space: nowrap; } .avail__dates a:hover { color: #f0b352; }
.wl-card { max-width: 34rem; padding: 1.2rem 1.25rem 1.1rem; border-radius: 1.1rem; background: #fffdf9; color: #2a2019; border: 1px solid rgb(42 32 25 / .14); text-align: left; }
.wl { display: grid; gap: .6rem; margin: 0; } .wl[hidden] { display: none; }
.wl__h { margin: 0; font-family: var(--serif); font-weight: 400; font-style: normal; font-size: 1.45rem; line-height: 1.15; letter-spacing: -.01em; color: #2a2019; }
.wl__p { margin: 0; font-family: var(--sans); font-size: 1rem; line-height: 1.5; color: #2a2019; max-width: none; }
.wl__row { display: flex; flex-wrap: wrap; gap: .5rem; margin-top: .2rem; }
.wl__row input { flex: 1 1 13rem; min-width: 0; min-height: 3rem; padding: .5rem .9rem; border-radius: .7rem; border: 1px solid #8a7460; background: #fffdf9; color: #2a2019; font: inherit; font-family: var(--sans); font-size: 1rem; }
.wl__row input:focus-visible { outline: 2px solid #2a2019; outline-offset: 2px; } .wl__row input[aria-invalid='true'] { border-color: #a3341f; box-shadow: 0 0 0 1px #a3341f; }
.wl__row button { flex: 0 0 auto; min-height: 3rem; padding: .5rem 1.2rem; border-radius: 99px; border: 1px solid #2a2019; background: #2a2019; color: #f3eadb; font: inherit; font-family: var(--sans); font-size: 1rem; font-weight: 600; cursor: pointer; white-space: nowrap; }
.wl__row button:hover { background: #3a2c22; } .wl__row button:disabled { opacity: .6; cursor: progress; }
.wl__err { margin: 0; font-family: var(--sans); font-size: .9375rem; font-weight: 600; color: #8f2c1a; } .wl__err[hidden], .wl__done[hidden] { display: none; }
.wl__fine { margin: 0; font-family: var(--sans); font-size: .875rem; line-height: 1.45; color: #6a5744; }
.wl__done { margin: 0; font-family: var(--serif); font-size: 1.25rem; line-height: 1.35; color: #2a2019; } .wl__done:focus { outline: none; }
.wl__sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
@media (max-width: 480px) { .wl__row button { flex: 1 1 100%; } }
.tagus .iglink { display: inline; min-height: 0; padding: .8rem 0; color: var(--brass-deep, inherit); font-style: normal; }
`;
