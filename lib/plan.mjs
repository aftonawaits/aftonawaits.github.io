// The floor plan (config/house-plan.svg), ready to put on a page.
//   planSvg({ id, numbers, on })
//     id       makes the drawing's internal names unique when a page carries it (default 'plan')
//     numbers  false leaves the numbered dots off (the small versions on the home and trip pages)
//     on       numbers to highlight from the start, e.g. [11, 12] for the bedrooms
// The numbers match PLAN_KEY below, which is also the list beside the plan on /farmhouse/ and in the PDF.
import { readFileSync } from 'node:fs';
const ROOT = new URL('..', import.meta.url).pathname;
const SRC = readFileSync(ROOT + 'config/house-plan.svg', 'utf8').replace(/<g class="hs" data-n="(\d+)"/g, '<g class="hs" data-n="$1" aria-hidden="true"');

/** [name, line, photo or null, photo caption]. Facts only: nothing here that is not true of the house. */
export const PLAN_KEY = [
  ['The pool', 'Saltwater, private, open May to September. Steps at one end and a round ledge on the long side.', 'poolHouse'],
  ['The hot tub', 'In the corner of the pool deck, facing the lawn and the ridge. Open all year.', 'hotTub'],
  ['The pool house', 'The small hip-roofed building at the head of the pool.', 'aerialPool'],
  ['Loungers and the red umbrella', 'The one red thing in every pool photograph.', 'poolLevel'],
  ['The fire pit', 'A round stone patio with chairs around it. Most people watch the sunset from here.', 'patioFire'],
  ['The outdoor kitchen', 'Gas grill and sink, built in stone at the edge of the patio, beside the carport.', 'outdoorKitchen'],
  ['The covered porch', 'Under its own roof at the back of the house, outside the kitchen and the dining table.', 'porchView'],
  ['The living room', 'Straight in from the front doors. Two sofas, a gas fireplace and the television.', 'living'],
  ['The kitchen', 'Open to the living room, with an island that seats three.', 'kitchenIsland'],
  ['The table', 'Seats six. The glass door beside it opens onto the covered porch.', 'dining'],
  ['The king suite', 'At the quiet end of the house. A king bed, an electric fireplace, a walk-in closet, and an en-suite bath with a soaking tub, a double vanity and a walk-in shower.', 'king'],
  ['The two queen bedrooms', 'At the other end, either side of the hall bath. A queen bed in each.', 'queenIron'],
  ['The hall bath', 'Between the queen bedrooms, with a tub and shower.', null],
  ['Laundry and the half bath', 'Washer and dryer, and a half bath, off the hall by the back door.', null],
  ['The front porch', 'Runs along the front of the house. A swing and rocking chairs.', 'porchFront'],
  ['The carport', 'Covered parking at the back door.', null],
];
export const BEDROOMS = [11, 12];

export function planSvg({ id = 'plan', numbers = true, on = [], title = true } = {}) {
  let s = SRC.trim().replace(/id="(water|stone|mulch|plan-t)"/g, `id="${id}-$1"`).replace(/url\(#(water|stone|mulch)\)/g, `url(#${id}-$1)`).replace('aria-labelledby="plan-t"', `aria-labelledby="${id}-plan-t"`);
  if (!numbers) s = s.replace(/<g class="nums"[\s\S]*?<\/g>\n<\/svg>/, '</svg>');
  if (!title) s = s.replace(/<title[\s\S]*?<\/title>/, '').replace(/ role="img" aria-labelledby="[^"]*"/, ' aria-hidden="true"');
  for (const n of on) s = s.replace(new RegExp(`<g class="hs" data-n="${n}"`, 'g'), `<g class="hs is-on" data-n="${n}"`);
  return s;
}
