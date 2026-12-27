/** Every room with a door on the campus map, apart from LionTree Arena. The rooms themselves are loaded from `catalog.ts`. */
import type { InteriorSite } from './site';
import { SITE as price_center } from './price_center/site';
import { SITE as bookstore } from './bookstore/site';
import { SITE as price_center_east } from './price_center_east/site';
import { SITE as geisel } from './geisel/site';
import { SITE as center_hall } from './center_hall/site';
import { SITE as cse } from './cse/site';
import { SITE as data_science } from './data_science/site';
import { SITE as jacobs } from './jacobs/site';
import { SITE as fallen_star } from './fallen_star/site';
import { SITE as sixth_dining } from './sixth_dining/site';
import { SITE as oceanview } from './oceanview/site';

export const SITES: readonly InteriorSite[] = [
  price_center, bookstore, price_center_east, geisel, center_hall, cse, data_science, jacobs, fallen_star, sixth_dining, oceanview,
];

const byDoor = new Map(SITES.flatMap((site) => site.doors.map((door) => [door, site] as const)));
/** The room behind a campus door, if there is one. */
export const siteBehind = (door: string): InteriorSite | undefined => byDoor.get(door);
