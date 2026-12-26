import * as THREE from 'three';
import type { FacadeBuilder, PlanPoint } from '../facadeKit';
import { Build, footprint, rect } from '../health/kit';

/** San Diego California Temple: white stepped blocks between two spires of four-armed towers. */
export const temple: FacadeBuilder = (context) => {
  const b = new Build(context), ring = footprint(context), white = b.m.plain(0xf7f7f3, 0.62), pale = b.m.plain(0xe6e8e6, 0.7), glass = b.p.frit, gold = b.m.plain(0xd9a93a, 0.35, 0.6), yaw = 0.68;
  const foot = b.body(white, ring, -1.2, { roof: white });
  for (const e of b.edges(ring)) {
    b.clad(white, e, -1.6, -0.6, 0, e.length, 0.25);
    if (e.length > 5) b.uprights(pale, e, foot, -1.6, e.length / Math.max(1, Math.round(e.length / 5)), 0.35, 0.12);
  }
  // Four upper rooms: screened glass behind close-set fins.
  for (const [x, z, w, d] of [[827.5, 1628.5, 12.5, 11], [847, 1629.5, 12.5, 11], [825.5, 1646.5, 12.5, 11], [845.5, 1648, 12.5, 11]] as const) {
    const r = rect(x, z, w, d, yaw);
    b.prism(white, white, r, -1.4, 4);
    for (const e of b.edges(r)) {
      b.on(glass, e, 1, e.length - 1, -0.2, 3.1, 0, 0.06);
      b.uprights(white, e, -0.6, 3.4, 1.05, 0.34, 0.45, 0, 0.7, e.length - 0.7);
      b.clad(white, e, 3.2, 4.5, 0, e.length, 0.6);
    }
  }
  b.box(white, 837, 1639, -1.4, 2.4, 9, 9, yaw);
  tower(b, 818.4, 1637.2, false);
  tower(b, 856.6, 1639.4, true);
  function pinnacle(x: number, z: number, y0: number, shoulder: number, tip: number, w: number) {
    b.box(white, x, z, y0, shoulder, w, w, yaw);
    b.box(white, x, z, y0, shoulder - 2, w * 0.72, w * 1.24, yaw);
    b.box(white, x, z, y0, shoulder - 2, w * 1.24, w * 0.72, yaw);
    b.cylinder(white, x, z, shoulder, shoulder + 0.5, w * 0.8, w * 0.62, 4);
    b.cylinder(white, x, z, shoulder + 0.5, tip, w * 0.52, 0.04, 8);
    for (let i = 0; i < 4; i++) { const a = yaw + i * Math.PI / 2 + Math.PI / 4; b.cylinder(white, x + Math.cos(a) * w * 0.6, z - Math.sin(a) * w * 0.6, shoulder - 1.4, shoulder + (tip - shoulder) * 0.45, w * 0.13, 0.02, 4); }
  }
  function tower(b: Build, x: number, z: number, angel: boolean) {
    const g = foot, arm = (i: number, r: number): PlanPoint => { const a = yaw + i * Math.PI / 2; return [x + Math.cos(a) * r, z - Math.sin(a) * r]; };
    for (const [y0, y1, w] of [[g, 12, 11], [12, 18, 8.6], [18, 24, 6.2]] as const) {
      b.box(white, x, z, y0, y1, w, w * 0.62, yaw);
      b.box(white, x, z, y0, y1, w * 0.62, w, yaw);
      b.box(white, x, z, y0, y1 + 0.8, w * 0.72, w * 0.72, yaw + Math.PI / 4);
    }
    for (let i = 0; i < 4; i++) {
      const [px, pz] = arm(i, 10.6), [mx, mz] = arm(i, 7), out = yaw + i * Math.PI / 2;
      pinnacle(px, pz, g, 7, 14, 3.1);
      b.box(white, mx, mz, g, 5.6, 5, 2, out);
      const [qx, qz] = arm(i, 5.2), [tx, tz] = arm(i, 3.6);
      pinnacle(qx, qz, 8, 14.4, 20.5, 1.7);
      pinnacle(tx, tz, 16, 21, 27.5, 1.2);
      // Tall leaded windows on the outer faces of each stage.
      for (const [r, y0, y1, w] of [[5.55, 6.6, 11.4, 1.5], [4.35, 13, 17.4, 1.1], [3.15, 18.6, 23.4, 0.9]] as const) { const [gx, gz] = arm(i, r); b.box(glass, gx, gz, y0, y1, 0.08, w, out); b.box(white, gx, gz, y0, y1, 0.14, 0.12, out); }
    }
    b.cylinder(white, x, z, 24, 28, 2.6, 1.9, 8);
    b.cylinder(white, x, z, 28, 43.6, 1.75, 0.16, 8);
    for (const y of [28, 32, 36]) b.cylinder(white, x, z, y, y + 0.35, 1.95 - (y - 28) * 0.12, 1.9 - (y - 28) * 0.12, 8);
    if (!angel) return b.cylinder(gold, x, z, 43.5, 45.4, 0.09, 0.02, 6);
    b.cylinder(gold, x, z, 43.5, 44, 0.32, 0.32, 10);
    b.cylinder(gold, x, z, 44, 46.3, 0.42, 0.2, 10);
    b.box(gold, x, z, 46.3, 46.8, 0.3, 0.3, yaw);
    const d = new THREE.Vector3(1, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), 0.2);
    b.bar(gold, [x, 46.05, z], [x + d.x * 0.7, 46.5, z + d.z * 0.7], 0.12);
    b.bar(gold, [x + d.x * 0.3, 46.5, z + d.z * 0.3], [x + d.x * 1.35, 46.75, z + d.z * 1.35], 0.07);
  }
  const door = b.face(ring, 829, 1656), g = b.ground(...b.at(door, door.length / 2, 1.5) as [number, number]);
  b.doors(door, door.length / 2, g, Math.min(3, door.length - 1), 2.8, 0.05);
  return b.done();
};
