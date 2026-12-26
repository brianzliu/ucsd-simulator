import type { FacadeContext, FacadeResult, PlanPoint } from '../facadeKit';
import { Build, type Ring } from '../health/kit';
import { along, block, canopy, freeWall, rail, tones } from './kit';

const DRUM: Ring = [
  [-324.8, 979.5], [-304.5, 1000], [-310, 1005.5], [-309.7, 1015.5], [-322, 1015.8], [-326.6, 1014.4], [-330.4, 1011.8], [-333.8, 1008.4], [-336.4, 1004.4],
  [-337.8, 1000], [-337.8, 996], [-336.6, 992.4], [-334, 989.4],
];
const MIRROR: Ring = [[-369.5, 992], [-359.5, 1003], [-309.8, 1049.5]];

/** Mandell Weiss Forum: a plaster drum behind Antoine Predock's mirrored wall, with the restaurant block beside it. */
export function forum(context: FacadeContext): FacadeResult {
  const b = new Build(context), p = b.p, t = tones(b);
  b.body(t.plaster, DRUM, 25.3, { roof: p.roof });
  for (const e of b.edges(DRUM)) { b.clad(t.plaster, e, 25, 25.9, 0, e.length, 0.2, -0.2); b.on(t.blockPale, e, 0, e.length, 21.4, 21.46, 0, 0.02); }
  b.box(p.unit, -326, 985.6, 25.3, 26.5, 1.5, 1.2);
  for (let i = 0; i < 5; i++) b.solar(-321.4, 1000.4 + i * 2.7, 25.4, i < 2 ? 20 : 14 + (i === 2 ? 3 : 0), 2.5);
  // Lower ring of lobbies wrapped around the drum's south and west.
  const ring: Ring = [[-338.6, 1004], [-334.6, 1012.6], [-329, 1018], [-320, 1021], [-309.8, 1021.2], [-309.7, 1015.5], [-322, 1015.8], [-330.4, 1011.8], [-336.4, 1004.4]];
  b.body(t.plaster, ring, 23.7);
  for (const u of [[-331.8, 1015.3], [-324.5, 1019.5], [-315, 1021.1]] as const) {
    const e = b.face(ring, u[0], u[1]), g = b.ground(...b.at(e, e.length / 2, 1)), w = Math.min(e.length - 0.8, 6.4);
    b.on(p.glassDark, e, e.length / 2 - w / 2, e.length / 2 + w / 2, g + 0.05, g + 3, 0, 0.08);
    b.uprights(p.dark, e, g, g + 3, 1.5, 0.08, 0.14, 0, e.length / 2 - w / 2, e.length / 2 + w / 2);
  }
  const entry = b.face(ring, -315, 1021.1);
  b.doors(entry, 4, b.ground(...b.at(entry, 4, 1)), 3.6, 2.6, 0.12);
  canopy(b, t.canopy, [[-321.4, 1020.8], [-309.8, 1021], [-309.4, 1025.6], [-321, 1025.4]], 19.2, 0.35, [[-320.8, 1025], [-315.2, 1025.1], [-310, 1025.2]]);

  // Mirror wall: tall reflective panels, a dark roof behind and the metal balcony that breaks through it.
  // The opening beside the balcony and the gap at the end of the walk let people through.
  const { mirror } = t;
  freeWall(b, t.panel, MIRROR.slice(0, 2), 19.4, 0.3);
  freeWall(b, mirror, MIRROR.slice(1), 20.4, 0.16, [[2.8, 6.2, 20.4], [42, 46.6, 19.1]]);
  const wall = b.run(MIRROR[1], MIRROR[2]);
  for (let u = 0; u <= wall.length; u += 1.55) {
    if ((u > 2.8 && u < 6.2) || (u > 42 && u < 46.6)) continue;
    const g = b.ground(...b.at(wall, u));
    b.on(p.rail, wall, Math.max(0, u - 0.015), u + 0.015, g, 20.4, 0.08, 0.02);
  }
  b.on(p.rail, wall, 6.2, 42, 18.15, 18.18, 0.08, 0.02);
  const deck = 17.35, [bu0, bu1] = [2.9, 6.1];
  b.on(t.rusted, wall, bu0, bu1, deck - 0.4, deck + 1.1, 1.7, 0.08);
  b.on(t.canopy, wall, bu0, bu1, deck - 0.4, deck - 0.05, -2.4, 4.1);
  for (const u of [bu0, bu1 - 0.08]) b.on(t.rusted, wall, u, u + 0.08, deck - 0.4, deck + 1.1, -0.4, 2.1);
  { const [x, z] = b.at(wall, (bu0 + bu1) / 2, 0.4); b.collide(x, z, deck - 1.4, deck + 1.1, bu1 - bu0, 2.8, wall.yaw); }
  const roof: Ring = [[-354, 998], [-358, 1003.5], [-333.5, 1026.5], [-329.4, 1021.4]];
  b.prism(p.roofWhite, t.canopy, roof, 21.55, 22.05);
  b.prism(t.canopy, t.canopy, roof, 21.45, 21.55);
  const back = b.run(roof[0], roof[3]);
  for (let i = 0; i <= 5; i++) for (const out of [0.8, 5]) {
    const [x, z] = b.at(back, 1 + (back.length - 2) * i / 5, out), g = b.ground(x, z);
    b.mass(t.canopy, x, z, g - 0.4, 21.5, 0.2, 0.2, back.yaw);
  }
  // Ticket kiosk and back wall under the dark roof.
  const kiosk: Ring = [[-347, 1006.5], [-343.8, 1009.6], [-341.4, 1007.2], [-344.6, 1004.1]];
  b.body(t.plaster, kiosk, 19.2);

  restaurant(b);
  b.sign('MANDELL WEISS FORUM', wall, 34, 18.7, 0.42, '#f1efe8', 0.12, '600 90px Arial, sans-serif');
  return b.done();
}

/** Restaurant and dressing-room block, with its patio roofs. */
function restaurant(b: Build) {
  const p = b.p, t = tones(b), ring: Ring = [[-309.4, 1007.5], [-297.2, 1007.5], [-297.2, 1041], [-309.4, 1041]];
  block(b, t.plaster, ring, 20.7, { roof: p.gravel });
  b.plant(p.unit, [[-308.6, 1009], [-298, 1009], [-298, 1019.6], [-308.6, 1019.6]], 20.2, 1.4);
  const west = b.face(ring, -309.4, 1024), south = b.face(ring, -303, 1041), east = b.face(ring, -297.2, 1024);
  const gw = b.ground(-311, 1034), ge = b.ground(-295, 1030);
  const wu = Math.abs(west.a[1] - 1033.5);
  b.on(p.glassDark, west, wu - 6, wu + 6, gw + 0.1, gw + 2.9, 0, 0.08);
  b.uprights(p.dark, west, gw, gw + 2.9, 1.5, 0.08, 0.14, 0, wu - 6, wu + 6);
  b.doors(west, wu, gw, 2.1, 2.5, 0.1);
  b.on(p.glassDark, south, 1.2, south.length - 1.2, b.ground(-303, 1042) + 0.6, b.ground(-303, 1042) + 2.8, 0, 0.08);
  b.uprights(p.dark, south, b.ground(-303, 1042) + 0.6, b.ground(-303, 1042) + 2.8, 1.6, 0.08, 0.14, 0, 1.2, south.length - 1.2);
  const eu = Math.abs(east.a[1] - 1027);
  b.on(p.glassDark, east, eu - 3, eu + 3, ge + 0.9, ge + 2.7, 0, 0.08);
  canopy(b, p.roofWhite, [[-317.5, 1033.4], [-309.5, 1026], [-309.5, 1040.6]], 19.2, 0.25, [[-316, 1033.4]], t.canopy, t.canopy);
  canopy(b, t.plasterPale, [[-309.4, 1041], [-297.4, 1041], [-303, 1047.4]], 19.2, 0.3, [[-303.1, 1046]], t.canopy, t.canopy);
  canopy(b, t.plasterPale, [[-297.1, 1023], [-293, 1023], [-293, 1031.2], [-297.1, 1031.2]], 19, 0.3, [[-293.4, 1023.6], [-293.4, 1030.6]], t.canopy);
  const n = b.ground(-303, 1046);
  b.sign("JAMES' PLACE", south, south.length / 2, n + 3.35, 0.45, '#e9e2d0', 0.3, '600 90px Georgia, serif');
}

/** Shank Theatre: plain plaster support wing with the black box rising at its east end. */
export function shank(context: FacadeContext): FacadeResult {
  const b = new Build(context), p = b.p, t = tones(b);
  const wing: Ring = [[-330, 970], [-278, 970], [-278, 990], [-296, 990], [-309.4, 978], [-313.6, 978], [-320.2, 983.8], [-325.2, 979], [-330, 984.2]];
  block(b, t.plaster, wing, 20.7, { roof: p.roof });
  const boxRing: Ring = [[-295.6, 972], [-280.4, 972], [-280.4, 989.8], [-295.6, 989.8]];
  b.prism(p.roof, t.plasterPale, boxRing, 20, 23.3);
  for (const e of b.edges(boxRing)) { b.clad(t.plasterPale, e, 20.2, 23.75, 0, e.length, 0.2, -0.2); }
  const annex: Ring = [[-291, 990], [-277.8, 990], [-277.4, 999.6], [-285, 999.6], [-291.5, 993]];
  block(b, t.plaster, annex, 18.2, { rows: [[14.4, 16.4]], near: [[-277.6, 995]], bay: 2.4, pier: 0.8 });
  const north = b.face(wing, -304, 970), yard = b.face(wing, -302.6, 984), g = b.ground(-304, 969);
  // Joints in the long north wall, as on the drum.
  for (const y of [16.6, 18.6]) b.on(t.blockPale, north, 0, north.length, y, y + 0.05, 0.24, 0.02);
  b.uprights(t.blockPale, north, g - 0.3, 20.7, 5.2, 0.05, 0.02, 0.24);
  b.doors(north, north.length * 0.55, g, 2.2, 2.5, 0.26);
  canopy(b, t.canopy, [[-311.2, 967.4], [-306, 967.4], [-306, 970], [-311.2, 970]], g + 3.1, 0.25);
  const low = b.ground(-304, 984.8);
  b.on(p.rib, yard, 4, 9, low, low + 4, 0.26, 0.08);
  b.doors(yard, 12.6, low, 2, 2.4, 0.26);
  b.sign('THEODORE & ADELE SHANK THEATRE', north, north.length * 0.55, g + 3.8, 0.42, '#ece8df', 0.3, '600 90px Arial, sans-serif');
  // Container dressing rooms parked in the yard.
  for (const [x, z, mat] of [[-314.5, 989.5, p.slate], [-310.5, 986.5, p.white], [-284, 1001, p.glassNavy]] as const) {
    const y = b.ground(x, z);
    b.mass(mat, x, z, y - 0.3, y + 2.7, 9, 2.4, x < -290 ? -0.75 : 0);
  }
  return b.done();
}

/** Molli and Arthur Wagner Dance Building: three studios strung along a tall curved wall. */
export function wagnerDance(context: FacadeContext): FacadeResult {
  const b = new Build(context), p = b.p, t = tones(b);
  const studios: ReadonlyArray<readonly [Ring, number, PlanPoint]> = [
    [[[-219, 994.6], [-205, 995.6], [-206, 1014.6], [-219.6, 1013.6]], 21.8, [-205.5, 1005]],
    [[[-222, 1018], [-208.5, 1023], [-215, 1041], [-228.5, 1034.6]], 21.8, [-211.7, 1032]],
    [[[-231, 1033], [-224, 1048], [-242.5, 1058], [-250, 1043.6]], 22.4, [-233, 1053]],
  ];
  for (const [ring, top, view] of studios) {
    const g = b.ground(...view);
    // Corner glazing towards the grove; the photographs only show the courtyard side.
    block(b, t.dance, ring, top, { rows: [[g + 1, g + 5.4]], near: [view], bay: 3.1, pier: 1.1, end: 2.2, lites: 2, roof: p.roofWhite });
    const [cx, cz] = ring.reduce((s, q) => [s[0] + q[0] / 4, s[1] + q[1] / 4], [0, 0]), long = b.edges(ring)[0];
    b.plant(t.dance, ring.map(([x, z]): PlanPoint => [cx + (x - cx) * 0.46, cz + (z - cz) * 0.46]), top - 0.5, 1.7);
    b.box(p.unit, cx, cz, top - 0.5, top + 0.9, 3, 2, long.yaw);
  }
  const office: Ring = [[-248.5, 1010.5], [-236.5, 1012], [-235, 1028.6], [-237, 1031.4], [-250, 1030.5]], y = b.ground(-250.5, 1020);
  block(b, t.dance, office, 18.3, { rows: [[y + 0.9, y + 2.3]], near: [[-249, 1020], [-242, 1011]], bay: 2.6, pier: 1, lites: 2 });
  b.plant(p.unit, [[-245.6, 1016.4], [-239.6, 1017], [-240.2, 1024], [-246.2, 1023.4]], 17.8, 1.5);
  // Low links and the glazed lobby gallery behind the curved wall.
  const links: Ring[] = [
    [[-235, 1027.6], [-229.6, 1029.6], [-227, 1034.6], [-233, 1040], [-240, 1036], [-243, 1030]],
    [[-221.4, 1012], [-212, 1013.4], [-210, 1023.4], [-222.6, 1019], [-226, 1026], [-227.6, 1025.4]],
  ];
  for (const ring of links) {
    b.body(p.glassDark, ring, 17.6, { roof: p.roofWhite });
    for (const e of b.edges(ring)) { b.clad(t.dance, e, 17, 18.2, 0, e.length, 0.2); b.uprights(p.rail, e, 13, 17, 1.8, 0.08, 0.1); }
  }
  const curve: Ring = [[-223.6, 978.6], [-221.4, 983], [-219.9, 988], [-219.4, 994], [-219.7, 1002], [-221, 1010], [-223, 1018], [-225.6, 1026], [-229, 1034]];
  freeWall(b, t.dance, curve, 21.6, 0.45, [[7, 8.6, 17.4], [12, 13, 17.4], [18.4, 19.4, 17.4], [24, 27, 16.8], [32, 33, 17.4], [38, 41.4, 16.9], [45, 46, 17.4], [50, 51, 17.4]]);
  // Fins of concrete stand at the door slots, and a zinc box shelters the main entrance.
  along([[-224.4, 1015.2], [-227.4, 1022.6]], 3.8, (x, z, yaw) => b.mass(t.blockPale, x, z, b.ground(x, z) - 0.4, b.ground(x, z) + 3.1, 0.3, 0.9, yaw));
  const g = b.ground(-233, 1026);
  b.box(t.zinc, -232, 1027.4, g + 3, g + 7, 4.4, 3.8, 0.42);
  b.mass(t.blockPale, -230.4, 1025.6, g - 0.5, g + 3.1, 0.5, 2.6, 0.42);
  const door = b.run([-229.7, 1029.7], [-235, 1027.7]);
  b.doors(door, door.length / 2, g, 2.4, 2.6, 0.12);
  rail(b, p.rail, b.run([-250.6, 1031.4], [-250.8, 1041]), b.ground(-250.8, 1036));
  b.sign('MOLLI AND ARTHUR WAGNER DANCE BUILDING', b.face(office, -242, 1011), 6, 17.4, 0.3, '#5a4a48', 0.3, '600 90px Arial, sans-serif');
  return b.done();
}
