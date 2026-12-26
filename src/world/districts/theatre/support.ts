import type { FacadeContext, FacadeResult, PlanPoint } from '../facadeKit';
import { box, Build, footprint, offsetRing, rect, type Ring } from '../health/kit';
import { block, canopy, rail, tones } from './kit';

/** Extended Studies: stone-framed glass volumes stacked over a louvred parking podium. */
export function extendedStudies(context: FacadeContext): FacadeResult {
  const b = new Build(context), p = b.p;
  const base: Ring = [[277.6, 1073.8], [336.4, 1076], [334.6, 1120.8], [276.6, 1119]], deck = -22.6;
  b.body(p.charcoal, base, deck);
  for (const e of b.edges(base)) {
    const low = Math.min(b.ground(...e.a), b.ground(...e.b)) - 0.6;
    b.courses(p.slate, e, low, deck, 0.42, 0.24, 0.16, 0.06);
    b.uprights(p.slate, e, low, deck + 0.2, 4.2, 0.2, 0.3, 0.04);
  }
  const volumes = [
    { ring: [[278.4, 1074.6], [335.2, 1076.8], [333.8, 1119.6], [278, 1117.8]] as Ring, y0: deck, top: -10.1, floors: 3 },
    { ring: [[280.2, 1076.6], [335.8, 1078.8], [334, 1120.2], [279.2, 1118]] as Ring, y0: -10.1, top: -1.2, floors: 2 },
  ];
  for (const { ring, y0, top, floors } of volumes) {
    b.body(p.glassGreen, ring, top - 0.5, { foot: y0, roof: p.roofWhite });
    const north = b.face(ring, 306, 1076), east = b.face(ring, 335, 1098), storey = (top - y0) / floors;
    for (const e of b.edges(ring)) {
      b.clad(p.limestone, e, y0 - 0.1, y0 + 0.75, 0, e.length, 0.7);
      b.clad(p.limestone, e, top - 0.8, top, 0, e.length, 0.7);
      if (e.index === north.index) {
        // Curtain wall between stone cheeks, with a dark recessed bay at the corner.
        for (const [a, c] of [[0, 1], [e.length * 0.72, e.length * 0.72 + 0.8], [e.length - 1, e.length]] as const) b.clad(p.limestone, e, y0, top, a, c, 0.7);
        b.uprights(p.frame, e, y0 + 0.75, top - 0.8, 1.6, 0.07, 0.16, 0, 1, e.length * 0.72);
        for (let i = 1; i < floors; i++) b.on(p.glassPale, e, 1, e.length * 0.72, y0 + i * storey - 0.5, y0 + i * storey + 0.5, 0, 0.08);
        b.on(p.charcoal, e, e.length * 0.72 + 0.8, e.length - 1, y0 + 0.75, top - 0.8, 0, 0.1);
        b.uprights(p.dark, e, y0 + 0.75, top - 0.8, 0.8, 0.09, 0.3, 0.1, e.length * 0.72 + 0.8, e.length - 1);
      } else {
        const rows = Array.from({ length: floors }, (_, i): [number, number] => [y0 + i * storey + 0.75, y0 + (i + 1) * storey - 0.55]);
        b.openings(p.limestone, e, y0 + 0.7, top - 0.75, { rows, bay: e.index === east.index ? 2.4 : 3, pier: e.index === east.index ? 1.35 : 1.7, end: 2, depth: 0.5, lites: 1 });
      }
    }
  }
  b.plant(p.panel, [[283.6, 1090.4], [320.6, 1091.6], [320.2, 1101.4], [283.2, 1100.2]], -1.7, 2.7);
  const north = b.face(base, 306, 1075), g = b.ground(284, 1072);
  b.doors(north, north.length - 6, g, 3.4, 2.6, 0.3);
  b.sign('UC San Diego', north, 12, deck - 2.4, 1.7, '#f2f2ee', 0.34, '600 90px Georgia, serif');
  b.sign('EXTENDED STUDIES', north, north.length - 6, g + 3.5, 0.5, '#f2f2ee', 0.34);
  return b.done();
}

/** Central Utilities: the 1960s boiler hall, its low plant decks, stacks and roof ducts. */
export function centralUtilities(context: FacadeContext): FacadeResult {
  const b = new Build(context), p = b.p;
  const hall: Ring = [[-173, 761], [-114, 761], [-114, 795], [-137, 795], [-137, 781], [-173, 781]];
  block(b, p.concrete, hall, 18.4, { roof: p.roofBrown, rows: [[13.6, 16.8]], near: [[-155, 781], [-173, 771], [-137, 788]], bay: 4.6, pier: 1, lites: 4, end: 1.4 });
  const south = b.face(hall, -155, 781), y = b.ground(-155, 783);
  for (const [u, w] of [[6, 4], [14, 4], [23, 4]] as const) { b.on(p.copperDark, south, u, u + w, y, y + 4, 0.28, 0.08); b.courses(p.rail, south, y + 0.5, y + 4, 0.55, 0.05, 0.03, 0.36, u, u + w); }
  b.doors(south, 31, y, 2, 2.4, 0.28);
  b.uprights(p.concretePale, south, y, 18.4, 6, 0.5, 0.35, 0.24);
  const deck: Ring = [[-173.4, 731], [-142.6, 731], [-142.6, 750], [-122.6, 750], [-122.6, 761], [-173, 761], [-173, 746], [-175.4, 745]];
  block(b, p.concreteDark, deck, 14.7, { roof: p.roofBrown });
  block(b, p.concreteDark, [[-175, 719], [-159, 719], [-159, 731], [-175, 731]], 14.7);
  block(b, p.concrete, [[-147.4, 715.4], [-116.4, 715.4], [-116.4, 730.8], [-147.4, 730.8]], 15.2, { rows: [[8.6, 11.4]], near: [[-131, 730.8], [-131, 715.4]], bay: 5, pier: 1.8, lites: 3 });
  block(b, p.concreteDark, [[-114, 764], [-107, 764], [-107, 784], [-114, 784]], 7.9);
  block(b, p.concreteDark, [[-150, 752], [-122.4, 752], [-122.4, 761], [-150, 761]], 15.7);
  for (const z of [719.4, 727.2]) { const g = b.ground(-155.8, z); b.cylinder(p.aluminium, -155.8, z, g - 0.5, 18.6, 1.7, 1.7, 18); b.cylinder(p.dark, -155.8, z, 18.6, 18.9, 1.5, 1.5, 18); b.collide(-155.8, z, g, 18.6, 3, 3); }
  b.solar(-147, 772, 18, 26, 14); b.solar(-127, 774, 18, 9, 8);
  b.plant(p.unit, [[-166, 748.6], [-158, 748.6], [-158, 757], [-166, 757]], 14.3, 2);
  // Insulated mains run across the deck roof.
  for (const [x0, z0, x1, z1] of [[-151, 732, -151, 758], [-148, 720, -148, 750], [-172, 750, -124, 750], [-168, 738, -151, 738]] as const) {
    b.bar(p.aluminium, [x0, 15.6, z0], [x1, 15.6, z1], 0.7);
    b.box(p.rail, x0, z0, 14.4, 15.6, 0.2, 0.2); b.box(p.rail, x1, z1, 14.4, 15.6, 0.2, 0.2);
  }
  b.cylinder(p.steel, -161, 744, 14.4, 15.8, 0.2); b.cylinder(p.steel, -161, 744, 15.8, 16.3, 0.4, 1.7, 14);
  b.sign('CENTRAL UTILITIES PLANT', south, 25, 12.6, 0.6, '#3d3b38', 0.62);
  return b.done();
}

/** Cooling tower bank: louvred casing with a fan ring over each cell. */
function coolingTowers(b: Build, ring: Ring, fans: readonly PlanPoint[], top: number) {
  const p = b.p, foot = b.body(p.rib, ring, top - 0.2, { roof: p.steel });
  for (const e of b.edges(ring)) {
    b.courses(p.aluminium, e, foot + 1.4, top, 0.5, 0.36, 0.12);
    b.uprights(p.rail, e, foot, top + 0.9, 3.4, 0.14, 0.2, 0.04);
    b.on(p.rail, e, 0, e.length, top + 0.85, top + 0.92, 0, 0.06);
  }
  for (const [x, z] of fans) {
    b.cylinder(p.aluminium, x, z, top - 0.2, top + 1.3, 4.9, 4.7, 24);
    b.cylinder(p.black, x, z, top + 1.3, top + 1.33, 4.45, 4.45, 24);
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 4; b.box(p.white, x, z, top + 1.36, top + 1.42, 8.6, 0.7, a); }
    b.cylinder(p.steel, x, z, top + 1.4, top + 1.6, 0.9);
  }
}

export function towersNorth(context: FacadeContext): FacadeResult {
  const b = new Build(context);
  coolingTowers(b, box(-176.6, -165, 795.4, 817), [[-170.8, 801], [-170.8, 811.4]], 14.6);
  return b.done();
}

export function towersSouth(context: FacadeContext): FacadeResult {
  const b = new Build(context);
  coolingTowers(b, box(-176.8, -165, 823.8, 880), [0, 1, 2, 3, 4].map((i): PlanPoint => [-170.9, 829.6 + i * 11.2]), 14.6);
  return b.done();
}

/** Thermal storage tank. */
export function storageTank(context: FacadeContext): FacadeResult {
  const b = new Build(context), p = b.p, [x, z] = [-136, 835.2], g = b.ground(x, z);
  b.cylinder(p.panel, x, z, g - 1, 32.2, 13.4, 13.4, 48);
  b.cylinder(p.white, x, z, 32.2, 33.1, 13.6, 0.4, 48);
  for (let i = 0; i < 48; i++) { const a = i * Math.PI / 24; b.box(p.aluminium, x + Math.cos(a) * 13.42, z + Math.sin(a) * 13.42, g - 0.5, 32.2, 0.1, 0.12, Math.PI / 2 - a); }
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 8; b.collide(x, z, g - 1, 32.4, 26.4, 5.2, a); }
  return b.done();
}

/** Switchgear house and satellite plant: plain block sheds with louvred doors. */
function shed(top: number, ring?: Ring) {
  return (context: FacadeContext): FacadeResult => {
    const b = new Build(context), p = b.p, t = tones(b), plan = ring ?? footprint(context);
    block(b, t.blockPale, plan, top, { roof: p.roofWhite });
    for (const e of b.edges(plan)) {
      const g = Math.min(b.ground(...b.at(e, 0, 1)), b.ground(...b.at(e, e.length, 1))) + 0.1;
      for (let u = 3; u < e.length - 3.4 && e.length > 14; u += 6.5) { b.on(p.slate, e, u, u + 3, g, g + 3, 0.26, 0.06); b.courses(p.rib, e, g + 0.3, g + 3, 0.3, 0.14, 0.08, 0.3, u + 0.1, u + 2.9); }
    }
    return b.done();
  };
}
export const switchingStation = shed(5.9);
export const satellitePlant = shed(-5.2, [[71.8, 854], [98.8, 854], [98.8, 896], [83.4, 896], [83.4, 869.6], [71.8, 869.6]]);

/** Rec Gym: a tall concrete-block hall with a lower wing of offices and lockers. */
export function recGym(context: FacadeContext): FacadeResult {
  const b = new Build(context), p = b.p;
  const hall: Ring = [[-349.6, 474.4], [-319.6, 474.4], [-319.6, 508.4], [-346, 508.4], [-346, 502], [-349.6, 502]];
  const wing: Ring = [[-373.4, 476.8], [-349.6, 476.8], [-349.6, 494.6], [-373.4, 494.6]];
  block(b, p.concretePale, hall, 17.6, { roof: p.roof, coping: p.concreteDark });
  for (const e of b.edges(hall)) {
    b.uprights(p.concrete, e, 9, 17.2, 5.6, 0.45, 0.3, 0.22);
    if (e.length > 20) { b.on(p.glassDark, e, 1, e.length - 1, 15.2, 16.4, 0.24, 0.03); b.uprights(p.frame, e, 15.2, 16.4, 1.4, 0.06, 0.05, 0.26, 1, e.length - 1); }
  }
  block(b, p.concretePale, wing, 13.7, { roof: p.roof, coping: p.concreteDark, rows: [[10.9, 12.5]], near: [[-373.4, 486], [-361, 494.6]], bay: 3, pier: 1.2 });
  const north = b.face(wing, -361, 476.8), g = b.ground(-361, 475.4);
  b.doors(north, 11, g, 3.4, 2.5, 0.26);
  canopy(b, p.concreteDark, [[-368, 473.8], [-356.4, 473.8], [-356.4, 476.8], [-368, 476.8]], g + 3.1, 0.3, [[-367.4, 474.2], [-357, 474.2]], p.concretePale);
  b.sign('RECREATION GYM', b.face(hall, -334, 474.4), 15, 13.6, 0.8, '#3c4043', 0.56);
  rail(b, p.rail, b.run([-374.6, 495], [-374.6, 478]), b.ground(-374.6, 487));
  return b.done();
}

/** Hipped roof block over a rectangle: a ridge along its longer side. */
function hip(b: Build, x: number, z: number, w: number, d: number, yaw: number, eave: number, ridge: number, ends = true) {
  const p = b.p, long = w > d, run = Math.min(w, d) / 2 - 0.05, inset = ends ? run : 0.1;
  const top = long ? rect(x, z, w - inset * 2, 0.1, yaw) : rect(x, z, 0.1, d - inset * 2, yaw);
  b.skirt(p.shingle, rect(x, z, w, d, yaw), top, eave, ridge);
}

/** 409 University Center: brown shingle hips and exposed timber corner frames. */
export function university409(context: FacadeContext): FacadeResult {
  const b = new Build(context), p = b.p, t = tones(b), yaw = 0.16;
  const main: Ring = [[249.4, 219], [287, 212.8], [290.4, 234.6], [255.2, 240.4]], south: Ring = [[258.6, 241], [284.6, 236.8], [287, 252.6], [261.2, 256.8]];
  const g = b.ground(268, 214);
  for (const [ring, near] of [[main, undefined], [south, [[274, 254.7], [285.8, 244.7], [260, 249]]]] as ReadonlyArray<readonly [Ring, Ring | undefined]>) {
    block(b, t.timberDark, ring, -0.5, { rows: [[g + 0.9, g + 3]], near, bay: 3.2, pier: 1, lites: 2, coping: t.timberDark, roof: p.shingle });
  }
  hip(b, 255.6, 227.6, 13.4, 26, yaw, -0.6, 2.5);
  hip(b, 283.6, 223, 13.4, 26, yaw, -0.6, 2.5);
  hip(b, 269.6, 224.6, 24, 11, yaw, 0.2, 2.3, false);
  hip(b, 272.8, 247, 29, 16.6, yaw, -0.6, 2.8);
  b.plant(p.unit, rect(270.8, 234.4, 11, 4.4, yaw), -0.6, 0.9);
  for (const [x, z] of [[252, 222], [285, 217], [257, 237], [287.6, 231], [265, 246], [280, 243]] as const) b.box(p.shingle, x, z, 0.4, 2.2, 1.6, 1.6, yaw);
  // Open timber porch frames at the corners.
  for (const [x, z] of [[248.6, 217.6], [262.6, 214.4], [274.6, 212.4], [288, 210.8], [291.8, 235.4], [253.4, 242.6], [259.6, 257.8], [288.4, 253.4]] as const) {
    const y = b.ground(x, z), size = 1.7;
    for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) b.box(t.timberDark, x + sx * size / 2, z + sz * size / 2, y - 0.5, -0.4, 0.24, 0.24, yaw);
    b.box(t.timberDark, x, z, -0.7, -0.4, size + 0.6, size + 0.6, yaw);
    b.collide(x, z, y, -0.4, size, size, yaw);
  }
  const north = b.face(main, 268, 216);
  b.doors(north, north.length * 0.5, g, 2.4, 2.5, 0.26);
  b.sign('409 UNIVERSITY CENTER', north, north.length * 0.5, g + 3.35, 0.36, '#e8dcc6', 0.3);
  return b.done();
}

/** 965 University Center: a flat white pavilion with two shingled pyramid lanterns. */
export function university965(context: FacadeContext): FacadeResult {
  const b = new Build(context), p = b.p, yaw = 0.12;
  const ring: Ring = [[263, 427.6], [281, 424.8], [280.4, 417.4], [295.6, 414.8], [298, 435.6], [284.6, 437.4], [284, 435], [264, 437.6]];
  const g = b.ground(272, 440);
  block(b, p.plaster, ring, -3.1, { rows: [[g + 0.9, g + 2.5]], bay: 3, pier: 1.3, lites: 2, roof: p.roofWhite });
  const eave = offsetRing(ring, 0.9);
  b.prism(p.roofWhite, p.white, eave, -3.35, -3.05);
  b.skirt(p.shingle, rect(288.6, 430.4, 8, 8, yaw), rect(288.6, 430.4, 0.3, 0.3, yaw), -3, -0.4);
  b.skirt(p.shingle, rect(269.4, 433, 4.2, 4.2, yaw), rect(269.4, 433, 0.2, 0.2, yaw), -3, -1.3);
  const south = b.face(ring, 291, 436.5);
  b.doors(south, south.length / 2, b.ground(...b.at(south, south.length / 2, 1.4)), 2.4, 2.4, 0.26);
  b.sign('965', south, 2, -4, 0.6, '#46494b', 0.3);
  return b.done();
}
