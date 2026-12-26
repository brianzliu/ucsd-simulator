import type { FacadeContext, FacadeResult } from '../facadeKit';
import { box, Build, type Ring } from '../health/kit';
import { block, canopy, tones } from './kit';
import { groundFloor, overrun, podium, upper, type Skin } from './residence';

/*
 * Eighth College (Theatre District Living and Learning Neighborhood). Plans and levels are 2024 USGS
 * LiDAR; each building has its own accent colour between white panels, and the two towers are bronze.
 */

function lowRise(b: Build, accents: Skin['accents'], sparse = false): Skin {
  return { wall: tones(b).white, accents, bay: 3.2, slot: 1.35, band: 3, shift: 0.9, jamb: 0.08, sparse };
}

function tower(b: Build): Skin {
  const t = tones(b);
  return { wall: t.bronze, accents: [t.bronzeDark], bay: 3.15, slot: 1.35, band: 4, shift: 0.7, jamb: 0.3, jambMat: t.fin, line: t.fin };
}

/** Plain plant dotted over a roof. */
function units(b: Build, y: number, points: Ring, yaw = 0) {
  points.forEach(([x, z], i) => b.box(i % 3 ? b.p.unit : b.p.white, x, z, y, y + 1 + (i % 2) * 0.5, 2.6 + (i % 3), 1.8, yaw));
}

function door(b: Build, a: readonly [number, number], c: readonly [number, number], u: number, name?: string) {
  const e = b.run(a, c), g = b.ground(...b.at(e, u, 1));
  b.doors(e, u, g, 3.2, 2.7, 0.24);
  b.on(tones(b).panel, e, u - 3, u + 3, g + 3.1, g + 3.35, 0.2, 1.6);
  if (name) b.sign(name, e, u, g + 3.7, 0.5, '#4a4d50', 0.3, '600 90px Arial, sans-serif');
}

export function pulse(context: FacadeContext): FacadeResult {
  const b = new Build(context), t = tones(b), skin = lowRise(b, [t.gold, t.amber, t.gold], true);
  const main: Ring = [[-528.3, 903.9], [-479.3, 903.9], [-446.6, 891.6], [-442, 903], [-444.6, 910.6], [-476.5, 922.4], [-483, 922.6], [-483, 916.4], [-531, 916.4], [-531, 905.6]];
  const outline: Ring = [[-528.3, 903.9], [-479.3, 903.9], [-446.6, 891.6], [-442, 903], [-444.6, 910.6], [-476.5, 922.4], [-483, 922.8], [-531, 922.8], [-531, 905.6]];
  groundFloor(b, outline, 18.6);
  upper(b, main, { y0: 18.8, top: 47.5, floors: 9, skin, curtain: [[-444.3, 897.3], [-443.3, 907]], hidden: [[-483, 919.5]] });
  upper(b, box(-509, -483, 916.4, 922.9), { y0: 18.8, top: 44.2, floors: 8, skin, hidden: [[-496, 916.4], [-483, 919.6]] });
  upper(b, box(-531, -509, 916.4, 922.9), { y0: 18.8, top: 33, floors: 4, skin, hidden: [[-520, 916.4], [-509, 919.6]] });
  overrun(b, t.white, box(-478, -470, 902, 911), 46, 50.7);
  overrun(b, t.white, [[-453, 895.4], [-447.4, 893.3], [-444.2, 901.4], [-450, 903.6]], 46, 50.5);
  units(b, 46.7, [[-522, 910], [-512, 909], [-500, 911], [-490, 909], [-463, 906], [-457, 903]]);
  door(b, [-476.8, 920.4], [-446, 909], 16.4, 'PULSE');
  return b.done();
}

export function azad(context: FacadeContext): FacadeResult {
  const b = new Build(context), t = tones(b);
  const ring: Ring = [[-532.3, 957], [-480, 956.8], [-479.9, 972], [-488, 972.5], [-488.4, 975.8], [-526, 975.9], [-531.5, 972.2]];
  groundFloor(b, ring, 18);
  upper(b, ring, { y0: 18.2, top: 43.7, floors: 8, skin: lowRise(b, [t.amber, t.orange, t.crimson]), curtain: [[-484, 972.3], [-488.2, 974], [-528.8, 974]] });
  overrun(b, t.white, box(-500.4, -489.4, 957.4, 966), 42.4, 46.8);
  units(b, 42.9, [[-524, 963], [-514, 968], [-506, 964], [-484, 963]]);
  door(b, [-481.8, 970.2], [-481.8, 958.8], 5.7, 'AZAD');
  return b.done();
}

export function survivance(context: FacadeContext): FacadeResult {
  const b = new Build(context), p = b.p, t = tones(b);
  const slab: Ring = [[-531, 1009.5], [-481.7, 1007], [-442.4, 1021.5], [-449.9, 1041.3], [-465.3, 1035.4], [-490, 1029.4], [-531, 1030]];
  const hall: Ring = [[-493.5, 1004.4], [-464.8, 1004.4], [-441.8, 1012.4], [-431.4, 1020], [-412.4, 1023.2], [-421, 1031.6], [-426.8, 1046.6], [-444.7, 1056], [-481.6, 1028.4]];
  podium(b, hall, 20.8, { overhang: 1.1 });
  podium(b, [[-533, 983.5], [-507, 983.5], [-507, 1008.4], [-533, 1009.6]], 16.1, { overhang: 0, near: [[-520, 983.5]] });
  groundFloor(b, [[-531, 1009.6], [-492, 1007.6], [-489, 1029.4], [-531, 1030]], 18.4, 0.6, false);
  upper(b, slab, { y0: 20.9, top: 47.2, floors: 8, skin: lowRise(b, [t.gold, t.amber, t.gold], true), curtain: [[-446.1, 1031.4]] });
  // Recessed glazed top storey under a thin oversailing roof that drops towards the sea.
  const attic = slab.map(([x, z]): [number, number] => [x + (x < -500 ? 1.8 : -1.6), z + (z < 1015 ? 1.6 : x > -445 ? 1 : -1.7)]);
  b.prism(p.roofWhite, p.glass, attic, 46.6, 50.2);
  for (const e of b.edges(attic)) b.uprights(p.white, e, 46.8, 50, 3.3, 0.35, 0.16);
  const level = (x: number) => 50.2 + (-(x + 442) / 90) * 1.7;
  b.sheet(p.roofWhite, slab.map(([x, z]): [number, number] => [x + (x < -500 ? -1 : 0.8), z + (z < 1015 ? -1.2 : 1.1)]), 0.45, level);
  overrun(b, t.white, box(-492, -480.5, 1009.4, 1018.6), 50, 54.2);
  overrun(b, p.unit, [[-479.6, 1015.4], [-467, 1019.6], [-469.8, 1027.6], [-482, 1023.6]], 50, 53.3);
  // Kitchen plant screen on the market hall roof.
  b.plant(p.slate, [[-439.4, 1024.6], [-430, 1027.6], [-435.4, 1043], [-444.4, 1039.6]], 20.8, 2.6);
  for (let i = 0; i < 5; i++) b.bar(p.rail, [-440 + i * 1.5, 23.6, 1027 + i * 0.4], [-444 + i * 1.5, 23.6, 1039 + i * 0.3], 0.3);
  door(b, [-441.8, 1012.4], [-464.8, 1004.4], 9, 'SURVIVANCE');
  door(b, [-412.4, 1023.2], [-431.4, 1020], 9.6, 'THE MARKET');
  // Garage ramp mouth under the south front.
  const mouth = b.run([-515, 1030.2], [-498, 1029.6]), low = Math.min(b.ground(-506, 1031), 12);
  b.on(p.black, mouth, 0, mouth.length, low - 0.3, low + 3.4, 0.05, 0.1);
  for (const u of [0, 5.7, 11.3, mouth.length]) b.on(p.concretePale, mouth, u - 0.3, u + 0.3, low - 0.5, low + 4, 0, 0.7);
  b.on(p.concretePale, mouth, -0.3, mouth.length + 0.3, low + 3.4, low + 4.4, 0, 0.7);
  b.sign('SCHOLARS DRIVE PARKING', mouth, mouth.length / 2, low + 3.9, 0.45, '#454a4d', 0.75);
  return b.done();
}

export function sankofa(context: FacadeContext): FacadeResult {
  const b = new Build(context), t = tones(b);
  const high: Ring = [[-426.2, 958.7], [-382.9, 927], [-380.6, 927.5], [-373, 939.5], [-375.6, 945.2], [-412.3, 971.4]];
  const wing: Ring = [[-459.4, 956], [-424, 956], [-409.4, 968.8], [-419, 975.4], [-452.6, 975.6], [-455, 972.2], [-459, 971.3]];
  podium(b, [[-436, 975], [-419, 974.8], [-412, 970.8], [-376, 944.6], [-373.4, 946.6], [-409.8, 979.6], [-432.4, 981.6]], 20.1, { overhang: 1, near: [[-391.6, 963], [-421, 980.6]] });
  podium(b, [[-437.5, 948.6], [-420.2, 948.8], [-387.8, 925.6], [-384.6, 928.6], [-426, 959], [-437.5, 957]], 20, { overhang: 0.6 });
  groundFloor(b, [[-459.4, 956], [-424, 956], [-376, 928], [-374.6, 941], [-412.3, 971.4], [-419, 975.4], [-452.6, 975.6], [-459, 971.3]], 19.4, 1.4);
  upper(b, wing, { y0: 19.8, top: 45.1, floors: 8, skin: lowRise(b, [t.amber, t.orange, t.crimson]), curtain: [[-414.2, 972.1], [-457, 971.7], [-453.8, 973.9]], hidden: [[-416.7, 962.4]] });
  upper(b, high, { y0: 20.2, top: 82.1, floors: 20, skin: tower(b), curtain: [[-419.2, 965], [-376.8, 933.5]], balcony: [[-374.3, 942.3]] });
  overrun(b, t.bronze, [[-421.6, 958.8], [-411.4, 951.4], [-407, 957.4], [-417.4, 964.6]], 81, 85.5);
  overrun(b, t.bronze, [[-388.4, 939.6], [-381, 934.2], [-376.4, 940.4], [-384, 946]], 81, 85.5);
  units(b, 81.3, [[-404, 951], [-398, 945], [-394, 950], [-402, 958]], 0.63);
  units(b, 44.3, [[-452, 963], [-444, 968], [-436, 962], [-428, 968]]);
  door(b, [-409.8, 979.6], [-373.4, 946.6], 33, 'SANKOFA');
  return b.done();
}

export function podemos(context: FacadeContext): FacadeResult {
  const b = new Build(context), p = b.p, t = tones(b);
  const high: Ring = [[-418.7, 884.6], [-414, 878.8], [-395.4, 871.8], [-359.5, 871.5], [-359.2, 886.4], [-362.9, 891], [-392, 891.1], [-412.6, 898.8]];
  const north: Ring = [[-404.4, 849], [-357, 849], [-357, 872.6], [-395.4, 872.6], [-404.4, 876]];
  block(b, t.blockPale, north, 23, { roof: t.darkRoof, rows: [[17.6, 21.2]], near: [[-380, 849], [-357, 860]], bay: 6.6, pier: 2.6, lites: 4 });
  const south: Ring = [[-401.9, 893], [-392, 889.6], [-357.4, 889.6], [-357.4, 900.5], [-375.5, 900.2], [-383.5, 904], [-397.2, 904]];
  block(b, t.blockPale, south, 25.9, { roof: t.darkRoof, rows: [[17, 20.4], [22, 24.8]], near: [[-366, 900.3], [-390, 904], [-357.4, 895]], bay: 5, pier: 1.5, lites: 3 });
  block(b, t.blockPale, [[-359.6, 872], [-356.4, 872], [-356.4, 890], [-359.6, 890]], 23, { roof: t.darkRoof });
  groundFloor(b, high, 20.2);
  upper(b, high, { y0: 20.4, top: 69.3, floors: 16, skin: tower(b), curtain: [[-359.3, 879], [-416.4, 881.7]], balcony: [[-361, 888.7]] });
  overrun(b, t.bronze, box(-394, -384.5, 881.6, 890), 68, 72.7);
  overrun(b, t.bronze, box(-370, -365, 872.4, 882), 68, 72.5);
  units(b, 68.5, [[-406, 886], [-400, 880], [-378, 877], [-376, 885]]);
  door(b, [-397.2, 904], [-383.5, 904], 6.8, 'PODEMOS');
  // Wide steps lead down the slope beside the lecture rooms.
  const ridge = b.run([-375.5, 900.2], [-357.4, 900.5]);
  canopy(b, t.panel, [b.at(ridge, 1, 2.2), b.at(ridge, 17, 2.2), b.at(ridge, 17, 0), b.at(ridge, 1, 0)], 21.4, 0.3, [], p.rail);
  return b.done();
}

/** Meditation pavilion: a thin tiled roof floating over curved timber screens in the gravel court. */
export function pavilion(context: FacadeContext): FacadeResult {
  const b = new Build(context), p = b.p, t = tones(b), floor = 13.75;
  b.prism(p.concretePale, p.concreteDark, box(-513, -500, 936.4, 943), 12.6, floor);
  b.collide(-506.5, 939.7, 12.6, floor, 13, 6.6, 0, true);
  const roof = box(-514.4, -498.8, 935, 944.2);
  b.prism(t.darkRoof, t.canopy, roof, 16.45, 16.7);
  b.prism(p.plaster, p.plaster, box(-514.1, -499.1, 935.3, 943.9), 16.35, 16.46);
  for (const [cx, cz, r, a0, a1] of [[-510.4, 939.6, 1.7, 0.6, 5.7], [-505.8, 938.7, 1.8, 2.4, 7.3], [-502, 940, 1.6, -2.4, 2.6]] as const) {
    const n = 22;
    for (let i = 0; i < n; i++) {
      const a = a0 + (a1 - a0) * i / (n - 1);
      b.box(t.timber, cx + Math.cos(a) * r, cz + Math.sin(a) * r, floor, 16.4, r * (a1 - a0) / n * 0.92, 0.1, Math.PI / 2 - a);
    }
    b.collide(cx, cz, floor, 16.4, r * 1.4, r * 1.4);
  }
  b.cylinder(t.boulder, -508, 941.6, floor, floor + 1.3, 0.42, 0.2, 7);
  return b.done();
}
