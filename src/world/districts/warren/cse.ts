import * as THREE from 'three';
import { edgesOf, type FacadeBuilder, type PlanPoint } from '../facadeKit';
import { Site } from './kit';

/** Four-storey body: courtyard corner chamfered for the entry curtain wall, sawtooth offices to the west. */
const BODY: PlanPoint[] = [
  [359.3, -127.4], [350.5, -118.2], [342, -109.8], [362.3, -89.6], [365.5, -79], [345.4, -57.7], [344.8, -58.3],
  [339.6, -54.9], [340.7, -53.3], [337.5, -51.2], [339.1, -48.2], [340.2, -48.8], [340.7, -47.7], [337.3, -45.4],
  [339.2, -42.5], [340.3, -43.1], [340.8, -42.1], [337.6, -39.7], [340, -36.6], [341.2, -37.6], [341.8, -36.9],
  [339.1, -34.3], [341.9, -30.4], [343.4, -30.4], [343.4, -23.6], [348.4, -21.6], [354.4, -23.7], [361.9, -33],
  [360, -34.8], [382.6, -59.1], [383.3, -58.1], [394, -70.8], [405.6, -81.8], [397.8, -89.5], [399.9, -91.6],
  [394.6, -97], [392.5, -94.9],
];
const LECTURE_HALL: PlanPoint[] = [[342.2, -110.6], [331.1, -108.2], [345.7, -91.7], [354.3, -87.8], [357.6, -94.2]];
const TOP = 17.07;
const ROWS = [[5.0, 7.95], [9.25, 12.2], [13.5, 16.35]] as const;

export const cse: FacadeBuilder = (c) => {
  const s = new Site(c);
  const { b, m } = s;
  const concrete = m.masonry(0xf3ecdc);
  const cream = m.masonry(0xf7ecd0);
  const tan = m.masonry(0xcfb893);
  const glass = m.glass(0x4a6f73);
  const metal = m.plain(0x8f989b, 0.5, 0.4);
  const white = m.plain(0xe9e8e2, 0.7);
  const roof = m.masonry(0xe0ddd5);
  const green = new THREE.MeshStandardMaterial({
    color: 0x66b79d, roughness: 0.3, metalness: 0.1, transparent: true, opacity: 0.82, side: THREE.DoubleSide,
  });

  const body = s.ring(BODY);
  const foot = s.foot(body);
  b.prism([roof, glass], body, foot, TOP - 0.35);
  s.walls(body, foot, TOP);

  for (const e of edgesOf(body)) {
    const x = (e.a[0] + e.b[0]) / 2 + c.origin.x;
    const z = (e.a[1] + e.b[1]) / 2 + c.origin.z;
    const street = e.normal[0] > 0.3; // Voigt Drive and Matthews Lane sides stand on a tan panel base.
    const entry = Math.hypot(x - 363.9, z + 84.3) < 1;
    const tower = z > -34 && x > 342.5;
    const sawtooth = x < 344.5 && z > -59;
    if (entry) {
      s.curtain(e, 0, TOP, [4.3, 8.55, 12.8, 16.8], 1.35, concrete, metal, 0.55);
      continue;
    }
    if (tower) {
      // Glazed south stair tower wrapped in horizontal louvres.
      s.curtain(e, foot, TOP, [0.2, 4.3, 8.55, 12.8, 16.8], 1.6, concrete, metal, 0.6);
      for (let y = 5; y < 16.5; y += 0.55) b.onEdge(metal, e, 0.1, e.length - 0.1, y, y + 0.07, 0.35, 0.16);
      continue;
    }
    if (sawtooth) {
      if (e.length > 2.9) {
        s.curtain(e, foot, TOP, [4.3, 8.55, 12.8], 0.95, concrete, metal, 0.7);
        for (const y of [6.8, 11.1, 15.4]) b.onEdge(metal, e, 0, e.length, y, y + 0.06, 0.3, 0.45);
        s.solid(concrete, e, TOP - 0.6, TOP + 0.25);
      } else s.solid(concrete, e, foot, TOP + 0.25);
      continue;
    }
    s.windowWall(e, {
      y0: foot, y1: TOP + 0.25, wall: concrete, frame: metal, bay: 7.3, pier: 0.62, lites: 5,
      rows: street ? ROWS : [[0.25, 3.7], ...ROWS],
    });
    if (street) s.solid(tan, e, foot, 4.35, 0, e.length, 0.4);
    if (e.length > 9) for (const [, head] of ROWS) for (const k of [0, 1, 2]) {
      b.onEdge(metal, e, 0.7, e.length - 0.7, head - 0.1 - k * 0.05, head - 0.04 - k * 0.05, 0.42 + k * 0.34, 0.11);
    }
  }

  // One-storey lecture hall on the Bear lawn: ribbed metal west wall under a thin white roof edge.
  const hall = s.ring(LECTURE_HALL);
  const hallFoot = s.foot(hall);
  b.prism([roof, cream], hall, hallFoot, 4.5);
  s.walls(hall, hallFoot, 4.6);
  for (const e of edgesOf(hall)) {
    s.solid(white, e, 4.35, 4.72, 0, e.length, 0.7);
    if (e.normal[0] > -0.5 || e.length < 12) continue;
    const ribs = Math.floor((e.length - 5) / 0.32);
    b.onEdge(metal, e, 0.2, e.length - 4.6, 0.55, 4.35, 0, 0.08);
    for (let i = 0; i < ribs; i++) b.onEdge(metal, e, 0.3 + i * 0.32, 0.42 + i * 0.32, 0.55, 4.35, 0.08, 0.07);
    b.onEdge(m.plain(0x20282b), e, e.length - 4.5, e.length - 3.1, 0.1, 2.9, 0, 0.1);
  }

  // Entrance canopy with the department name, and the white pergola along the cafe terrace.
  const canopy = s.ring([[354.6, -88], [361.8, -90.6], [363.6, -82.4], [357, -79.2]]);
  b.prism(white, canopy, 3.75, 4.3);
  const front = s.face(canopy, 355.8, -83.6);
  s.sign('COMPUTER SCIENCE & ENGINEERING', front, front.length / 2, 4.02, 0.55, '#3c3d3c', 0.06, '500 92px Arial, sans-serif');
  for (const [x, z, w, d] of [[355.2, -87.2, 0.5, 2.6], [357.3, -80, 0.6, 0.6]] as const) {
    s.box(cream, x, z, -0.5, 3.8, w, d, 0.3);
    const [px, pz] = s.at(x, z);
    s.collide(px, pz, -0.5, 3.8, w, d, 0.3);
  }
  const along: PlanPoint = [-0.687, 0.727];
  const across: PlanPoint = [-0.727, -0.687];
  const spot = (a: number, o: number, y: number) =>
    [361.4 + along[0] * a + across[0] * o, y, -76.6 + along[1] * a + across[1] * o] as const;
  for (const o of [0.2, 4.2]) s.bar(white, spot(0, o, 3.9), spot(17.5, o, 3.9), 0.16, 0.3);
  for (let i = 0; i <= 25; i++) s.bar(white, spot(i * 0.7, -0.1, 4.02), spot(i * 0.7, 4.6, 4.02), 0.09, 0.2);
  for (let i = 0; i < 4; i++) s.bar(metal, spot(1 + i * 5.1, 4.2, -0.4), spot(1 + i * 5.1, 4.2, 3.8), 0.16);

  // Tilted green glass disc above the entry, carried on splayed columns.
  const n = new THREE.Vector3(-Math.SQRT1_2, 0, Math.SQRT1_2); // Rises toward the courtyard.
  const lift = (x: number, z: number) => 21.2 + ((x - 368) * n.x + (z + 80.2) * n.z) * Math.tan(0.42);
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(6.3, 6.3, 0.1, 40), green);
  const [dx, dz] = s.at(368, -80.2);
  disc.position.set(dx, 21.2, dz);
  disc.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0),
    new THREE.Vector3(-n.x * Math.sin(0.42), Math.cos(0.42), -n.z * Math.sin(0.42)));
  b.add(disc);
  for (let k = -5; k <= 5; k++) {
    const o = k * 1.1;
    const half = Math.sqrt(6.3 ** 2 - o * o);
    const p = (t: number) => {
      const x = 368 + Math.SQRT1_2 * o + n.x * t * Math.cos(0.42);
      const z = -80.2 + Math.SQRT1_2 * o + n.z * t * Math.cos(0.42);
      return [x, lift(x, z) - 0.14, z] as const;
    };
    s.bar(k ? metal : m.plain(0x8b4a3b), p(-half), p(half), k ? 0.1 : 0.22, k ? 0.16 : 0.3);
  }
  for (const [gx, gz, tx, tz] of [[359.4, -85, 364.6, -81.5], [360.9, -80.2, 366.4, -77], [362, -86.4, 367, -83.6]] as const) {
    s.bar(metal, [gx, -0.3, gz], [tx, lift(tx, tz) - 0.2, tz], 0.26);
  }
  // Roof-level glass canopy at the north end, on V struts.
  const flap = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.1, 8.4), green);
  const [fx, fz] = s.at(345, -118.4);
  flap.position.set(fx, 17.1, fz);
  flap.rotation.y = Math.PI / 4;
  b.add(flap);
  for (const [x, z] of [[343.6, -116.5], [347.2, -119.9]] as const) {
    s.bar(white, [349, 13.6, -116.2], [x, 17, z], 0.14);
    s.bar(white, [345.6, 13.6, -113], [x, 17, z], 0.14);
  }

  // Roof plant: round screen, light wells behind the Voigt frame, long vents.
  const screen = new THREE.Mesh(new THREE.CylinderGeometry(7, 7, 2.6, 36), metal);
  const [sx, sz] = s.at(386, -71);
  screen.position.set(sx, TOP + 0.9, sz);
  b.add(screen);
  for (const [x, z] of [[367.4, -114.2], [380.3, -101.6]] as const) {
    s.box(white, x, z, TOP - 0.4, TOP + 0.1, 9.2, 5, -Math.PI / 4);
    s.box(m.plain(0x23292b), x, z, TOP - 0.4, TOP + 0.14, 8.3, 4.2, -Math.PI / 4);
  }
  for (const [x, z] of [[375, -96.4], [370.8, -92]] as const) s.box(roof, x, z, TOP - 0.4, TOP + 0.8, 9.5, 1.1, -Math.PI / 4);
  return s.done();
};
