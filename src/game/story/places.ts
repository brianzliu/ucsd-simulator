import type { DoorPortalWorld, WorldCoord } from '../../types/world';
import { STUART_ARTWORKS } from '../../world/campusData';
import { PIER_DECK_Y, PIER_LINE } from '../../world/districts/sio/pierLine';
import libraryWalk from '../../world/libraryWalkStones.json';
import { geoToWorld } from '../../world/projection';

/** A point on the map. `y` is only given off the ground, and `exact` keeps a subject where it is. */
export interface Anchor {
  x: number;
  z: number;
  y?: number;
  exact?: boolean;
}

type Portals = readonly DoorPortalWorld[];
type Source = Anchor | ((portals: Portals) => Anchor);

/** In front of a building entrance: `out` metres from the door and `side` metres to its right. */
const door = (id: string, out = 4, side = 0): Source => (portals) => {
  const portal = portals.find(({ spec }) => spec.id === id);
  if (!portal) throw new Error(`The story uses the entrance ${id}, which is not on the map.`);
  const { worldPos: { x, y, z }, worldYawRad: yaw } = portal;
  return { x: x + Math.sin(yaw) * out + Math.cos(yaw) * side, y, z: z + Math.cos(yaw) * out - Math.sin(yaw) * side };
};

/** Beside a Stuart Collection work, offset east and south in metres. */
const art = (id: string, east = 0, south = 0): Source => {
  const work = STUART_ARTWORKS.find((item) => item.id === id);
  if (!work) throw new Error(`The story uses the artwork ${id}, which is not on the map.`);
  const { x, z } = geoToWorld(work.coord, 0);
  return { x: x + east, z: z + south, exact: east === 0 && south === 0 };
};

const at = (x: number, z: number, y?: number): Source => ({ x, z, y });

/** On the promenade side of a class-year stone. */
const stone = (year: number): Source => {
  const [x, z] = libraryWalk.pads[year - libraryWalk.firstClassYear];
  return { x: x + 1.9, z };
};

/** On the Scripps Pier deck, measured from the gate. */
const pier = (along: number): Source => ({
  x: PIER_LINE.x + PIER_LINE.dx * along, y: PIER_DECK_Y, z: PIER_LINE.z + PIER_LINE.dz * along,
});

export const PLACES = {
  // Library Walk
  walk_north: at(9.5, 60),
  tour_start: at(8, 95),
  walk_middle: at(9, 270),
  tour_1: at(8, 150),
  tour_2: at(8, 205),
  tour_3: at(8, 250),
  stone_1994: stone(1994),
  stone_2030: stone(2030),
  stone_2031: stone(2031),
  geisel_front: door('geisel_south_forum', 9),

  // Price Center
  price_board: door('price_center_west_library_walk', 6),
  price_plaza: door('price_center_west_sun_court', 6),

  // Tioga Hall and the way down to Sun God Lawn
  tioga_door: door('tioga_hall_south', 6),
  tioga_curb: at(-560, 268),
  tioga_path: door('tioga_hall_south', 14, 8),
  muir_1: at(-440, 262),
  muir_2: at(-350, 262),
  muir_3: at(-270, 270),
  boba_1: at(-90, 230),
  boba_2: at(-330, 262),

  // Stuart Collection
  sun_god: art('sun_god'),
  sungod_edge: art('sun_god', -9, 7),
  sungod_side: art('sun_god', -14, -7),
  sungod_lawn: art('sun_god', -27, -5),
  violet_v: art('violet_v'),
  v_aligned: art('violet_v', 26, 17),
  v_path: art('violet_v', 30, 26),
  lead_trees: art('lead_trees', 2, 3),
  tree_song: art('lead_trees', 6, -4),
  tree_talk: art('lead_trees', 0, 2),
  tree_quiet: art('lead_trees', -7, 7),
  grove: at(-132, 183),
  bear: art('bear'),
  bear_front: art('bear', 0, 13),
  bear_side: art('bear', 9, 13),
  bear_photo: art('bear', 2, 22),
  bear_box: art('bear', 13, 17),
  fallen_star: art('fallen_star'),
  jacobs_south: art('fallen_star', 6, 26),
  house_photo: art('fallen_star', 6, 48),

  // Student Center
  student_center: door('osm_student_center_139958506_main', 6),
  student_center_side: door('osm_student_center_139958506_main', 7, 3.5),
  student_center_back: door('osm_student_center_139958506_main', 6, -4),

  // Warren Mall
  mall_top: at(70, -20),
  mall_west: at(200, 20),
  line_1: at(130, 6),
  line_2: at(200, 10),
  line_3: at(270, 0),

  // Peterson Hall and the walk after the midterm
  dash_1: at(-60, 90),
  dash_2: at(-160, 110),
  peterson_door: door('peterson_hall_east', 5),
  noor_1: at(-202, 177),
  noor_2: at(-140, 210),
  noor_3: at(-110, 240),
  noor_end: art('violet_v', 24, 22),

  // Gilman garage
  gilman_corner: at(300, 440),
  gilman_beat_1: at(330, 420),
  gilman_beat_2: at(330, 455),
  gilman_grate: door('gilman_parking_west', 3),
  gilman_grate_side: door('gilman_parking_west', 5, 2),

  // Blue Line
  station_plaza: door('trolley_station_north_platform', 24),
  platform: at(538, 300),
  platform_end: at(538, 306),
  station_walk_1: door('trolley_station_north_platform', 14),
  station_walk_2: at(500, 250),
  station_walk_3: at(470, 240),
  amphitheater: door('epstein_amphitheater_east_stage', 6),

  // Scripps
  pier_gate: door('scripps_pier_east_gate', 5),
  pier_locker: door('scripps_pier_east_gate', 3, 5),
  pier_deck: pier(120),
  coast_1: at(-1480, 1576),
  coast_2: at(-1480, 1610),
  coast_3: at(-1504, 1633),

  // Officer Dunleavy on foot
  marge_1: door('price_center_west_library_walk', 12),
  marge_2: at(-37, 140),
  marge_3: at(-90, 120),
  marge_4: at(-88, 112),
  rounds_1: at(-130, 130),
  rounds_2: at(-157, 180),
  rounds_3: at(-136, 224),
  mics_1: at(254, 427),
  mics_2: at(150, 420),
  mics_3: at(39, 433),
  mics_4: at(20, 400),
  mics_5: at(-80, 420),
  mics_6: at(-160, 430),
  hopkins_door: door('hopkins_parking_west_stair', 5),
  fix_1: at(-180, -250),
  fix_2: at(-200, -330),
  fix_3: at(-100, -350),

  // Raccoons
  raccoon_1: door('price_center_west_target', 8, 7),
  raccoon_2: door('center_hall_north_arcade', 8),
  raccoon_3: at(120, 230),

  revelle_plaza: at(-314, 705),
  theatre: door('eighth_theatre_tower_north', 14),
} satisfies Record<string, Source>;

export type PlaceId = keyof typeof PLACES;

export function anchorOf(id: PlaceId, portals: Portals): Anchor {
  const source: Source = PLACES[id];
  return typeof source === 'function' ? source(portals) : source;
}

/** Turns anchors into standing positions once the world is built. */
export class PlaceBook {
  private readonly settled = new Map<PlaceId, WorldCoord>();

  constructor(private readonly portals: Portals, private readonly settle: (anchor: Anchor) => WorldCoord) {}

  get(id: PlaceId): WorldCoord {
    let coord = this.settled.get(id);
    if (!coord) {
      coord = this.settle(anchorOf(id, this.portals));
      this.settled.set(id, coord);
    }
    return coord;
  }
}
