import * as THREE from 'three';
import type { FacadeContext, FacadeResult, PlanPoint } from '../facadeKit';
import { Build, type Ring } from '../health/kit';
import { block, tones } from './kit';
import { downlights, joints } from './parts';

/** Centre line of the curved wall, from the drive at its north end to the third studio. */
const LINE: readonly PlanPoint[] = [[-223.4, 978.8], [-221, 984.4], [-219.6, 990.4], [-219.1, 996.6], [-219.5, 1003], [-220.6, 1009.4], [-222.2, 1015.8], [-224.4, 1022], [-227, 1028.2], [-229.8, 1033.6]];
const TOP = 21.75, FOOT = 13, THICK = 0.8;

/** Openings through the wall as [from, to, sill, head], measured from the north end, up to where the studios stand behind it. */
const HOLES: ReadonlyArray<readonly [number, number, number, number]> = [
  [3.9, 4.9, 1.1, 2.1], [6, 8.2, -1, 4.1], [9.2, 9.9, -1, 4.2], [9.9, 12.6, -1, 0.75], [13, 13.6, -1, 3.2],
];

/** Even points along the wall, each with the direction that faces the grove. */
function sampled(step: number) {
  const curve = new THREE.CatmullRomCurve3(LINE.map(([x, z]) => new THREE.Vector3(x, 0, z))), n = Math.round(curve.getLength() / step);
  return { length: curve.getLength(), at: (u: number) => {
    const k = Math.min(1, Math.max(0, u / curve.getLength())), q = curve.getPointAt(k), d = curve.getTangentAt(k);
    return { x: q.x, z: q.z, out: [-d.z, d.x] as PlanPoint };
  }, n };
}

/** Molli and Arthur Wagner Dance Building: three studios strung along a tall curved wall, in rose plaster. */
export function wagnerDance(context: FacadeContext): FacadeResult {
  const b = new Build(context), t = tones(b);
  curvedWall(b, context);
  studios(b);
  lobby(b);
  const office: Ring = [[-248.5, 1010.5], [-236.5, 1012], [-235, 1028.6], [-237, 1031.4], [-250, 1030.5]];
  block(b, t.dance, office, 18.3, { roof: b.p.roofWhite, coping: t.danceJoint });
  for (const e of b.edges(office)) if (e.length > 5) joints(b, t.danceJoint, e, 14.2, 18.2, 5.6, [15.2]);
  b.plant(t.dance, [[-246.4, 1015.4], [-239.4, 1016.2], [-240, 1025], [-247, 1024.4]], 17.8, 1.3);
  const south = b.face(office, -243, 1031), g = b.ground(...b.at(south, 3, 1.2));
  b.doors(south, south.length - 2.4, g, 1, 2.2, 0.26);
  return b.done();
}

function curvedWall(b: Build, c: FacadeContext) {
  const t = tones(b), { length, at } = sampled(1);
  // The west face leans: the wall is half a metre thicker at its foot.
  const lean = (y: number) => 0.5 * (TOP - y) / (TOP - FOOT);
  const ring = (u0: number, u1: number, y: number): PlanPoint[] => {
    const [p, q] = [at(u0), at(u1)], k = THICK / 2;
    return [[p.x + p.out[0] * (k + lean(y)), p.z + p.out[1] * (k + lean(y))], [q.x + q.out[0] * (k + lean(y)), q.z + q.out[1] * (k + lean(y))], [q.x - q.out[0] * k, q.z - q.out[1] * k], [p.x - p.out[0] * k, p.z - p.out[1] * k]];
  };
  const piece = (u0: number, u1: number, y0: number, y1: number, ends: readonly [boolean, boolean] = [false, false]) => {
    const [low, high] = [ring(u0, u1, y0), ring(u0, u1, y1)], pos: number[] = [];
    const quad = (...points: ReadonlyArray<readonly [PlanPoint, number]>) => { for (const i of [0, 1, 2, 0, 2, 3]) pos.push(points[i][0][0], points[i][1], points[i][0][1]); };
    for (let i = 0; i < 4; i++) {
      // Ends are drawn only where the wall stops or an opening shows them.
      if (i === 1 && !ends[1] || i === 3 && !ends[0]) continue;
      const j = (i + 1) % 4;
      quad([low[i], y0], [low[j], y0], [high[j], y1], [high[i], y1]);
    }
    quad([high[0], y1], [high[1], y1], [high[2], y1], [high[3], y1]);
    if (y0 > FOOT) quad([low[3], y0], [low[2], y0], [low[1], y0], [low[0], y0]);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2));
    geometry.computeVertexNormals();
    geometry.translate(-c.origin.x, -c.baseY, -c.origin.z);
    c.batch.add(new THREE.Mesh(geometry, t.dance));
    const m = at((u0 + u1) / 2);
    b.collide(m.x, m.z, y0, y1, u1 - u0 + 0.05, THICK + 0.3, Math.atan2(m.out[0], m.out[1]));
  };
  const cuts = [...new Set([0, ...HOLES.flatMap(([a, c]) => [a, c]), length])].sort((a, c) => a - c);
  for (let i = 0; i + 1 < cuts.length; i++) {
    const n = Math.max(1, Math.round((cuts[i + 1] - cuts[i]) / 1.5));
    for (let k = 0; k < n; k++) {
      const [u0, u1] = [0, 1].map((j) => cuts[i] + (cuts[i + 1] - cuts[i]) * (k + j) / n), mid = (u0 + u1) / 2, m = at(mid), g = b.ground(m.x, m.z);
      const hole = HOLES.find(([a, c]) => mid > a && mid < c);
      if (!hole) piece(u0, u1, FOOT, TOP, [k === 0, k === n - 1]);
      else { if (hole[2] > 0) piece(u0, u1, FOOT, g + hole[2]); piece(u0, u1, g + hole[3], TOP); }
      // One level joint, and coping in the same plaster.
      const [a, c] = [at(u0), at(u1)], y = 18.85, off = THICK / 2 + lean(y) + 0.004;
      b.bar(t.groove, [a.x + a.out[0] * off, y, a.z + a.out[1] * off], [c.x + c.out[0] * off, y, c.z + c.out[1] * off], 0.02, 0.035);
    }
  }
  for (const u of [14.6, 21.8, 29, 36.2, 43.4, 50.6]) { if (u > length) continue; const m = at(u), y0 = u < 22 ? 14 : 18.6, k = THICK / 2 + 0.004; b.bar(t.danceJoint, [m.x + m.out[0] * (k + lean(y0)), y0, m.z + m.out[1] * (k + lean(y0))], [m.x + m.out[0] * k, TOP - 0.05, m.z + m.out[1] * k], 0.03, 0.02); }
  // The name follows the curve word by word. It starts near the north end.
  let u = 1.4;
  for (const word of ['Molli', 'and', 'Arthur', 'Wagner', 'Dance', 'Building']) {
    const wide = word.length * 0.19, s = at(u + wide / 2), k = THICK / 2 + 0.09;
    b.label(word, s.x + s.out[0] * k, 20.9, s.z + s.out[1] * k, Math.atan2(s.out[0], s.out[1]), 0.4, '#f6f3ee', '700 90px Georgia, serif');
    u += wide + 0.14;
  }
  // Uplights in the path at the foot of the wall.
  for (const u of [2, 5.4, 8.7, 11.4, 14.6, 18, 21.4]) { const m = at(u), x = m.x + m.out[0] * 1.5, z = m.z + m.out[1] * 1.5; b.cylinder(t.downlight, x, z, b.ground(x, z) + 0.1, b.ground(x, z) + 0.17, 0.13, 0.13, 10); }
}

function studios(b: Build) {
  const p = b.p, t = tones(b);
  const rooms: ReadonlyArray<readonly [Ring, number, PlanPoint]> = [
    [[[-218.8, 994.8], [-205, 995.6], [-206.4, 1015.4], [-212.9, 1015], [-213.4, 1016.2], [-219.9, 1013.4]], 21.7, [-205.6, 1005]],
    [[[-221.6, 1017.4], [-208.8, 1023.2], [-216, 1041], [-223.2, 1038.4], [-226.8, 1031]], 21.7, [-212.4, 1032]],
    [[[-227, 1042.6], [-223.8, 1048.2], [-243, 1058.4], [-250.4, 1044.4], [-238, 1037.6], [-231, 1034.4]], 22.35, [-233, 1053.2]],
  ];
  for (const [ring, top, view] of rooms) {
    block(b, t.dance, ring, top, { roof: p.roofWhite, coping: t.danceJoint });
    const band = top - 2.35;
    for (const e of b.edges(ring)) {
      if (e.length < 5) continue;
      // The upper part stands proud above a deep shadow line, with a slot down the wall near one corner.
      b.on(t.groove, e, 0, e.length, band - 0.14, band, 0.24, 0.02);
      b.on(t.dance, e, -0.3, e.length + 0.3, band, top, 0.24, 0.07);
      b.on(t.groove, e, e.length - 1.5, e.length - 1.38, b.foot([e.a, e.b, e.a], 0), band, 0.24, 0.02);
      joints(b, t.danceJoint, e, band, top, 5.6, [], 0.31);
    }
    // Tall studio window towards the grove.
    const e = b.face(ring, view[0], view[1]), g = b.ground(...b.at(e, e.length / 2, 1)), u0 = e.length / 2 - 3, u1 = u0 + 6;
    b.on(p.glassDark, e, u0, u1, g + 1, band - 0.2, 0.26, 0.04);
    b.uprights(p.dark, e, g + 1, band - 0.2, 1.5, 0.08, 0.12, 0.26, u0, u1);
    b.courses(p.dark, e, g + 1, band - 0.2, 1.9, 0.08, 0.12, 0.26, u0, u1);
    const [cx, cz] = ring.reduce((s, q) => [s[0] + q[0] / ring.length, s[1] + q[1] / ring.length], [0, 0]), long = b.face(ring, view[0], view[1]), c = Math.cos(long.yaw), s = Math.sin(long.yaw);
    const spot = (x: number, z: number): PlanPoint => [cx + x * c + z * s, cz - x * s + z * c];
    b.plant(t.dance, [spot(-4.6, -3.6), spot(4.6, -3.6), spot(4.6, 3.6), spot(-4.6, 3.6)], top - 0.5, 1.75);
    for (const [x, z, w, d] of [[-2.6, -1.2, 2.2, 2.6], [1.8, 1, 2.6, 2], [2.4, -1.8, 1.4, 1.6]] as const) { const [px, pz] = spot(x, z); b.box(p.aluminium, px, pz, top - 0.5, top + 0.9, w, d, long.yaw); }
  }
  // Ribbon window over the lawn, on the third studio.
  const third = rooms[2][0], lawn = b.face(third, -244.2, 1041), high = 20;
  const from = Math.hypot(lawn.a[0] + 250.4, lawn.a[1] - 1044.4) < 1 ? 0.8 : lawn.length - 8.4;
  b.on(p.glass, lawn, from, from + 7.6, high - 1.15, high - 0.14, 0.25, 0.04);
  b.uprights(p.frame, lawn, high - 1.15, high - 0.14, 1.5, 0.06, 0.1, 0.25, from, from + 7.6);
  // Concrete box over the west door, with the building's name above it.
  const front = b.face(third, -246.7, 1051.4), start = Math.hypot(front.a[0] + 250.4, front.a[1] - 1044.4) < 1, at = (u: number) => start ? u : front.length - u;
  const [x, z] = b.at(front, at(2.4), 1.7), g = b.ground(x, z);
  b.mass(t.cube, x, z, g + 2.45, 20.1, 4.2, 3.5, front.yaw);
  for (const v of [-0.33, 0.33]) b.on(t.danceJoint, front, at(2.4) + v * 4.2 - 0.02, at(2.4) + v * 4.2 + 0.02, g + 2.5, 20.05, 3.45, 0.012);
  b.on(t.cube, front, Math.min(at(4.5), at(5.4)), Math.max(at(4.5), at(5.4)), g - 0.5, 20.1, 0.24, 0.12);
  b.on(p.dark, front, Math.min(at(0.4), at(4.4)), Math.max(at(0.4), at(4.4)), g, g + 2.45, 0.24, 0.05);
  b.doors(front, at(2.4), g, 2, 2.35, 0.3);
  downlights(b, t.downlight, [b.at(front, at(1.5), 1.7), b.at(front, at(3.3), 1.7)], g + 2.45, 0.2);
  b.sign('Molli and Arthur Wagner Dance Building', front, start ? 4.2 : front.length - 4.2, 21.55, 0.42, '#f6f3ee', 0.36, '700 90px Georgia, serif');
}

/** Glass lobby along the inside of the curve, under a black roof that tapers to nothing at its north end. */
function lobby(b: Build) {
  const p = b.p, t = tones(b), { at } = sampled(1), hug = [24.6, 30, 35.6, 41.4, 47, 52].map((u) => { const m = at(u); return [m.x + m.out[0] * 0.2, m.z + m.out[1] * 0.2] as PlanPoint; });
  const eave: PlanPoint[] = [[-226.4, 1014.8], [-229.9, 1024], [-231.6, 1028.6]], glass: PlanPoint[] = [[-221.9, 1007], [-225.1, 1015.4], [-228.6, 1024.4], [-230.3, 1029.2]];
  b.prism(p.roofWhite, t.steelBlack, [[-220.4, 1003], ...eave, ...hug.slice().reverse()], 18.25, 18.7);
  b.prism(t.steelBlack, t.steelBlack, [[-220.4, 1003], ...eave, ...hug.slice().reverse()], 18.19, 18.25);
  for (let i = 0; i + 1 < glass.length; i++) {
    const e = b.run(glass[i + 1], glass[i]), f = e.normal[0] < 0 ? e : b.run(glass[i], glass[i + 1]), g = Math.min(b.ground(...f.a), b.ground(...f.b));
    b.wall(p.glassDark, f, () => g - 0.6, () => 18.25, -0.08, 0.08, 1);
    b.uprights(t.bronzeFrame, f, g, 18.2, 1.55, 0.07, 0.13);
    for (const y of [g + 0.04, 16.95]) b.on(t.bronzeFrame, f, 0, f.length, y, y + 0.08, 0, 0.11);
    b.block(f, g - 0.6, 18.2);
  }
  // Link between the offices and the third studio, with the doors on both sides of it.
  const link: Ring = [[-235, 1027.6], [-230.3, 1029.2], [-228.6, 1034], [-231, 1034.6], [-238, 1037.6], [-240.6, 1035], [-242.4, 1031.2], [-237, 1031.4]];
  b.body(p.glassDark, link, 17.75, { roof: p.roofWhite });
  b.prism(p.roofWhite, t.steelBlack, [[-235.6, 1026.6], [-229.6, 1028.2], [-228.4, 1034], [-231, 1034.6], [-238.2, 1037.6], [-242.4, 1035.4], [-244, 1031], [-237, 1031]], 17.7, 18.15);
  const north = b.face(link, -232.6, 1028.4), south = b.face(link, -241.5, 1033.1), low = b.face(link, -239.3, 1036.3), g = b.ground(-233, 1026.6);
  b.doors(north, north.length / 2, g, 2.4, 2.4, 0.06);
  for (const e of [north, south, low]) b.uprights(t.bronzeFrame, e, g, 17.7, 1.5, 0.07, 0.12);
  b.doors(south, south.length / 2, b.ground(-243.4, 1034), 1.9, 2.3, 0.06);
  b.body(t.dance, [[-219.2, 1012.8], [-213.4, 1016.2], [-215.6, 1020.6], [-221.2, 1017.6]], 18.05, { roof: p.roofWhite });
  b.body(t.dance, [[-223.4, 1038.2], [-226.8, 1031.4], [-230, 1034], [-226.6, 1042.8]], 18.05, { roof: p.roofWhite });
  // Steel trellis over the corner of the court.
  const beams: ReadonlyArray<readonly [PlanPoint, PlanPoint]> = [[[-235, 1018.6], [-235, 1027.4]], [[-235, 1018.6], [-230, 1028]]];
  for (const [q, r] of beams) b.bar(t.steelBlack, [q[0], 17.3, q[1]], [r[0], 17.3, r[1]], 0.1, 0.2);
  for (let i = 1; i < 18; i++) { const k = i / 18, z = 1018.6 + 8.8 * k; b.bar(p.rail, [-235, 17.45, z], [-235 + 5 * k, 17.45, z + 0.5 * k], 0.06, 0.1); }
  downlights(b, t.downlight, [[-224.6, 1011.4], [-227.4, 1018.6], [-230, 1025.4], [-241.6, 1034.4]], (x) => x < -240 ? 17.7 : 18.19, 0.2);
}
