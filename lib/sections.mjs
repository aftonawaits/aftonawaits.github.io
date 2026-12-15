// The sections of the planner's Places view (spec v1.3 section 4). One map: the jump chips, the section headings,
// the crumbs on place pages and the fallback tiles all take their wording, color and icon from here.
//   id      the section's anchor (#sec-<id>) and data-sec value
//   name    the chip and the crumb ("Wineries")
//   many    the words after "Show all 20 …"
//   kinds   the `kind` values in api/places.json that belong here
//   tint    the tile color when a place has no photo; icon is drawn in it
//   closed  true: the section opens collapsed
const icon = (d) => `<svg viewBox="0 0 24 24" width="40" height="40" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
export const SECTIONS = [
  { id: 'wineries', name: 'Wineries', many: 'wineries', kinds: ['winery'], tint: '#7b3b4b',
    icon: icon('<circle cx="9" cy="10" r="2.6"/><circle cx="15" cy="10" r="2.6"/><circle cx="12" cy="15" r="2.6"/><circle cx="12" cy="20" r="1.6"/><path d="M12 7V3M12 5c1.500-2 3.500-2 5-1"/>') },
  { id: 'breweries', name: 'Breweries, cideries & distilleries', many: 'breweries, cideries & distilleries', kinds: ['brewery', 'cidery', 'distillery'], tint: '#a8741f',
    icon: icon('<path d="M12 4c4 3 6 6.500 6 10a6 6 0 0 1-12 0c0-3.500 2-7 6-10Z"/><path d="M7 11.500c3 2 7 2 10 0M7 16c3 1.800 7 1.800 10 0M12 4V2"/>') },
  { id: 'restaurants', name: 'Restaurants', many: 'restaurants', kinds: ['restaurant', 'pizza', 'bbq', 'deli'], tint: '#a4532f',
    icon: icon('<path d="M7 3v7a2 2 0 0 0 4 0V3M9 3v18M16 3c-2.200 2-2.200 7 0 9v9"/>') },
  { id: 'coffee', name: 'Coffee & bakeries', many: 'coffee shops & bakeries', kinds: ['cafe', 'bakery', 'ice-cream'], tint: '#7a5a3c',
    icon: icon('<path d="M5 9h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5ZM16 10.500h2a2.200 2.200 0 0 1 0 4.500h-2M8.500 3v3M12.500 3v3"/>') },
  { id: 'trails', name: 'Trails & overlooks', many: 'trails & overlooks', kinds: ['trail', 'overlook', 'park'], tint: '#4f6b4a',
    icon: icon('<path d="m3 19 6-11 4 7 2-3 6 7Z"/>') },
  { id: 'music', name: 'Live music & venues', many: 'venues', kinds: ['venue', 'bar'], tint: '#4a5a7a',
    icon: icon('<path d="M9 18V5l10-2v13"/><circle cx="6.500" cy="18" r="2.500"/><circle cx="16.500" cy="16" r="2.500"/>') },
  { id: 'farms', name: 'Farms, markets & shops', many: 'farms, markets & shops', kinds: ['market', 'orchard', 'general-store', 'wine-shop', 'studio'], tint: '#857326',
    icon: icon('<path d="M4 10h16l-1.500 9h-13ZM8 10l3-6M16 10l-3-6M9 13.500v2.500M12 13.500v2.500M15 13.500v2.500"/>') },
  { id: 'resorts', name: 'Golf, spas & resorts', many: 'golf courses, spas & resorts', kinds: ['golf', 'spa', 'resort'], tint: '#2f7f84',
    icon: icon('<path d="M7 21V4l10 3.500L7 11M4 21h7"/>') },
  { id: 'towns', name: 'Towns & history', many: 'towns & historic sites', kinds: ['town', 'historic'], tint: '#6b5f52',
    icon: icon('<path d="M3 11.500 12 4l9 7.500M6 9.500V20h12V9.500M10 20v-6h4v6"/>') },
  { id: 'groceries', name: 'Groceries & essentials', many: 'groceries & essentials', kinds: ['grocery', 'essentials'], tint: '#5c6b73', closed: true,
    icon: icon('<path d="M3 4h3l2.500 11h9L20 7H7"/><circle cx="9.500" cy="19" r="1.500"/><circle cx="17" cy="19" r="1.500"/>') },
];
const BY_KIND = Object.fromEntries(SECTIONS.flatMap((s) => s.kinds.map((k) => [k, s])));
/** The section a place belongs to, or undefined when its kind is on no list (the build stops on that). */
export const sectionOf = (p) => BY_KIND[p.kind];
export const sectionHeading = (s) => `${s.name} near Afton`;
/** How many places to show before "Show all": six, or none for a section that opens collapsed. */
export const LIMIT = (s) => (s.closed ? 0 : 6);
