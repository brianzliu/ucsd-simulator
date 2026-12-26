import type { FacadeBuilder } from '../facadeKit';
import { Build, footprint, rect, type Ring } from './kit';

interface Garage { x: number; z: number; span: number; depth: number; yaw: number; deck: number; gate?: readonly [number, number]; stairs: ReadonlyArray<readonly [number, number]>;
  /** Light standards on the top deck, along and across it from the middle. */
  lamps: ReadonlyArray<readonly [number, number]>;
  /** Slots that let light down to the lower decks, and the ramp down from the top one, as x0, z0, x1, z1. */
  wells?: ReadonlyArray<readonly [number, number, number, number]>; ramp?: readonly [number, number, number, number];
}

/** Open parking decks behind concrete parapets. The top deck is walkable; `gate` leaves a gap in the road side. */
export function garage(b: Build, { x: cx, z: cz, span, depth, yaw, deck, gate, stairs, lamps, wells = [], ramp }: Garage) {
  const p = b.p, ring = rect(cx, cz, span, depth, yaw), foot = b.foot(ring);
  b.box(p.dark, cx, cz, foot, deck - 0.5, span - 7, depth - 7, yaw);
  for (let y = deck; y > foot + 2; y -= 3.1) b.box(p.concretePale, cx, cz, y - 0.42, y, span, depth, yaw);
  b.collide(cx, cz, foot, deck, span, depth, yaw, true);
  for (const e of b.edges(ring)) {
    const open = gate && e.normal[1] > 0.5 && e.normal[0] > 0 ? gate : undefined;
    for (let y = deck; y > foot + 1; y -= 3.1) for (const [u0, u1] of y === deck && open ? [[0, e.length * open[0]], [e.length * open[1], e.length]] : [[0, e.length]]) {
      b.on(p.concretePale, e, u0, u1, y - 0.5, y + 1.05, -0.16, 0.3);
      if (y === deck) b.block(e, y, y + 1.05, u0, u1);
    }
    b.uprights(p.concretePale, e, foot, deck, 8.6, 0.6, 0.45, -0.1);
  }
  for (const [u, v] of lamps) {
    const x = cx + u * Math.cos(yaw) + v * Math.sin(yaw), z = cz - u * Math.sin(yaw) + v * Math.cos(yaw);
    b.box(p.rail, x, z, deck, deck + 6.5, 0.16, 0.16);
    b.box(p.rail, x, z, deck + 6.4, deck + 6.55, 1.6, 0.35, yaw);
    b.collide(x, z, deck, deck + 3, 0.3, 0.3);
  }
  // The slots and the ramp are guarded by walls, so their floors only need to read as openings from above.
  for (const [[x0, z0, x1, z1], floor] of [...wells.map((well) => [well, p.dark] as const), ...ramp ? [[ramp, p.concreteDark] as const] : []]) {
    b.box(floor, (x0 + x1) / 2, (z0 + z1) / 2, deck, deck + 0.02, x1 - x0, z1 - z0);
    const down = floor !== p.dark;
    for (const [x, z, w, d] of [[(x0 + x1) / 2, z1, x1 - x0, 0.25], [x0, (z0 + z1) / 2, 0.25, z1 - z0], [x1, (z0 + z1) / 2, 0.25, z1 - z0], ...down ? [] : [[(x0 + x1) / 2, z0, x1 - x0, 0.25]]]) b.mass(p.concretePale, x, z, deck, deck + 1.05, w, d);
  }
  for (const [x, z] of stairs) b.mass(p.concrete, x, z, foot, deck + 3.4, 5, 5, yaw);
}

/** Campus Point Parking Structure, entered at roof level from the road. */
export const campusPointParking: FacadeBuilder = (context) => {
  const b = new Build(context);
  garage(b, { x: 1165.3, z: 100.9, span: 116.5, depth: 71, yaw: 0.607, deck: -9.1, gate: [0.36, 0.45], stairs: [[1137.6, 157.5], [1227.6, 97.6]], lamps: [-42, -14, 14, 42].flatMap((u) => [[u, -16], [u, 15.5]] as Array<[number, number]>) });
  return b.done();
};

/** VA patient garages, built after the LiDAR flight; their height comes from the mapped storeys. */
const vaGarage = (x: number, z: number, span: number, depth: number, levels: number, details: Pick<Garage, 'stairs' | 'lamps' | 'wells' | 'ramp'>): FacadeBuilder => (context) => {
  const b = new Build(context);
  garage(b, { x, z, span, depth, yaw: 0, deck: b.ground(x, z) + levels * 3.1, ...details });
  return b.done();
};

/** One Miramar Street garage; its split decks average 0.4 m in the LiDAR. */
const miramarGarage: FacadeBuilder = (context) => {
  const b = new Build(context);
  garage(b, { x: 1152.6, z: 828.6, span: 82, depth: 34, yaw: 0.055, deck: 0.4, stairs: [[1115, 829], [1190.4, 826.6]], lamps: [[-26, -3.4], [0, -3.4], [26, -3.4]] });
  return b.done();
};

export const garages = {
  osm_one_miramar_parking_structure_234850625: miramarGarage,
  osm_bldg_439620057: vaGarage(511.6, 795.2, 82.6, 87.6, 5, {
    stairs: [[473.4, 750.6], [515.6, 750.4]], lamps: [[-23.6, -33.5], [-23.6, 25.6], [20.7, -32.6], [20.7, 27.2]], wells: [[508.5, 767, 512, 821]], ramp: [470.2, 798.6, 488, 815.4],
  }),
  osm_bldg_1075921946: vaGarage(585.6, 794.7, 64, 87.4, 2, {
    stairs: [[588, 750.4]], lamps: [[-14.6, -31.6], [10.4, -31.6], [10.4, -4.6], [10.4, 27.2]], wells: [[572, 766, 575.8, 820]], ramp: [596.4, 791, 614.4, 815],
  }),
};

interface Shed { /** Defaults to the surveyed footprint. */ ring?: Ring; top: number; wall: 'precast' | 'concrete' | 'rib' | 'plaster' | 'orange'; rows?: Array<[number, number]>; door?: readonly [number, number]; plant?: Ring; roof?: 'roofWhite' | 'gravel' | 'rib' }

/** Service buildings with no reference photograph: measured masses in plain finishes. */
const SHEDS: Record<string, Shed> = {
  osm_east_campus_office_building_370126097: {
    ring: [[916.6, 528.1], [931.1, 549.5], [935.5, 546.5], [941.8, 555.8], [991.4, 522.3], [970.4, 491.6]], top: 2.4, wall: 'precast',
    rows: [[-9.6, -7.6], [-5.4, -3.4], [-1.2, 0.8]], door: [943.5, 509.8], plant: rect(954, 524, 26, 14, 0.59), roof: 'roofWhite',
  },
  osm_east_campus_utility_plant_455148510: {
    ring: [[1059.9, 523.1], [1144.4, 463.1], [1149.8, 470.8], [1159.7, 463.7], [1167, 474], [1156.8, 481.2], [1161.7, 488.1], [1081.8, 544.9], [1076.8, 537.8], [1075.4, 538.8], [1069.7, 530.7], [1066.8, 532.8]],
    top: -9.5, wall: 'concrete', door: [1102, 493], plant: rect(1118, 502, 46, 14, 0.61), roof: 'gravel',
  },
  osm_bldg_781452538: { ring: [[969, 333.8], [1005.1, 309], [1020.1, 330.6], [944.1, 382.8], [933.7, 367.7], [973.5, 340.2]], top: -3.7, wall: 'rib', roof: 'roofWhite' },
  osm_veterans_medical_research_foundation_733429712: {
    ring: [[660.5, 674.2], [705.1, 673.8], [705.3, 713.4], [690.3, 713.5], [690.1, 689.5], [660.6, 689.6]], top: 7.4, wall: 'orange',
    rows: [[-4.6, -2.8], [-0.4, 1.4], [3.6, 5.4]], door: [675, 689.6], roof: 'roofWhite',
  },
  osm_administration_building_770906387: {
    ring: [[639.5, 750.2], [689.3, 750], [692.9, 756.6], [692.9, 764.1], [689.6, 768.3], [639.7, 768.6], [636.4, 764.4], [636.4, 757.7]], top: 4.4, wall: 'plaster',
    rows: [[-5.8, -4], [-1.8, 0], [1.6, 3.2]], door: [664.6, 750.1], roof: 'roofWhite',
  },
  osm_street_corner_urban_market_765872086: {
    ring: [[1203.8, 637.2], [1218.9, 659.4], [1229.4, 659], [1224.9, 623.4], [1216.5, 628.8]], top: -4.4, wall: 'plaster', rows: [[-7.6, -5.4]], door: [1211.3, 648.3], roof: 'roofWhite',
  },
  osm_bldg_733429707: { ring: [[676.5, 583.4], [707, 583.1], [707.2, 600.2], [700.4, 600.3], [700.7, 645.7], [693.7, 651], [682, 651], [679.3, 640.3], [675.4, 640.3], [674.9, 601.2]], top: -6.9, wall: 'concrete', roof: 'gravel' },
  osm_bldg_733429708: { ring: [[735.1, 595.5], [748.9, 595.5], [748.9, 611.6], [735.1, 611.5]], top: -9.6, wall: 'rib', roof: 'rib' },
  osm_bldg_733429709: { ring: [[735, 659.9], [752, 660.1], [751.8, 675.9], [734.8, 675.7]], top: -7.4, wall: 'plaster', roof: 'roofWhite' },
  osm_bldg_781452539: { ring: [[965.9, 332], [970.4, 338.1], [955.6, 348.9], [951.2, 342.8]], top: -4.2, wall: 'rib', roof: 'rib' },
  osm_bldg_781452540: { ring: [[935, 354.3], [949.9, 344], [954.1, 350], [939.2, 360.3]], top: -4.2, wall: 'rib', roof: 'rib' },
  osm_bldg_725275224: { ring: [[1043.5, 296.3], [1033.7, 303.5], [1027.8, 295.2], [1038, 288.5]], top: -2.6, wall: 'precast', roof: 'roofWhite' },
  osm_bldg_725275251: { ring: [[1114.4, 410.7], [1120.6, 405.9], [1127.5, 416], [1121.6, 420.2]], top: -3, wall: 'precast', roof: 'roofWhite' },
};

// Temporary School of Medicine huts and the housing office.
for (const [id, top] of [['guava_964484490', -1.4], ['holly_964484491', -1.9], ['laurel_964484494', -2.6], ['jacaranda_964484492', -2.6], ['magnolia_964484493', -2.6], ['kalmia_964484495', -2], ['residential_services_building_234850953', -3.2]] as const) {
  SHEDS[`osm_${id}`] = { top, wall: 'precast', rows: [[top - 2.4, top - 1.1]], roof: 'roofWhite' };
}

const shed: FacadeBuilder = (context) => {
  const b = new Build(context), p = b.p, { ring = footprint(context), top, wall, rows = [], door, plant, roof = 'gravel' } = SHEDS[context.spec.id];
  const foot = b.body(rows.length ? p.glassDark : p[wall], ring, top, { roof: p[roof] });
  for (const e of b.edges(ring)) {
    if (rows.length) b.openings(p[wall], e, foot, top + 0.6, { rows, bay: 4.8, pier: 1.2, end: 1.6, frame: p.frame, lites: 3 });
    else {
      b.clad(p[wall], e, foot, top + 0.4, 0, e.length, 0.12);
      b.clad(p.concretePale, e, top + 0.1, top + 0.5, 0, e.length, 0.2);
      if (e.length > 25) for (let u = 5; u < e.length - 8; u += 11) b.courses(p.rail, e, top - 3.4, top - 1.2, 0.3, 0.12, 0.08, 0.12, u, u + 4.4);
    }
  }
  if (door) { const e = b.face(ring, ...door), [x, z] = b.at(e, e.length / 2, 1.2), g = b.ground(x, z), mid = e.length / 2; b.on(p[wall], e, mid - 2.4, mid + 2.4, g - 0.3, g + 3.1, 0.3, 0.05); b.doors(e, mid, g, 3, 2.4, 0.36); }
  if (plant) b.plant(p.rib, plant, top, 3);
  return b.done();
};

export const sheds = Object.fromEntries(Object.keys(SHEDS).map((id) => [id, shed]));
