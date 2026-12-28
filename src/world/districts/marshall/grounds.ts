import * as THREE from 'three';
import type { DistrictMaterials, PlanPoint } from '../facadeKit';
import type { DistrictLandscape } from '../index';
import { groundAsl, Site } from '../sio/kit';
import { COGNITIVE_SCIENCE, COMMUNICATION } from './grid';
import { asl, laceStucco, Plan } from './plan';
import { extensionGrounds } from './extension';
import { hallGrounds } from './hallGrounds';
import { oceanviewBridge } from './oceanviewBridge';
import { solisGrounds } from './solisGrounds';

const FLOOR = 14.5;

/** Paving outside the two buildings. It is a landscape rather than part of a facade, so surveyed plants keep off it. */
export function marshallGrounds(materials: DistrictMaterials): DistrictLandscape {
  const site = Site.ground('marshall_grounds', materials), cog = new Plan(site, COGNITIVE_SCIENCE), concrete = site.tone(0xb9b3a5);
  // Cognitive Science: up to the entrance recess, and along the classroom doors under the trellis.
  site.drape(concrete, cog.ring([[-12.1, 22.65], [-10.4, 24.85], [-7, 28.35], [-9.4, 29.6], [-16.8, 22.3]]), 0.09, 1);
  site.drape(concrete, cog.ring([[9, 31.8], [42, 31.8], [42, 35.6], [9, 35.6]]), 0.1);
  site.drape(concrete, cog.ring([[38.6, 3], [42.4, 3], [42.4, 31.8], [38.6, 31.8]]), 0.1);
  patio(site);
  solisGrounds(site);
  hallGrounds(site);
  oceanviewBridge(site);
  extensionGrounds(site, materials);
  const { colliders = [] } = site.finish();
  return { group: site.batch.finish(), colliders };
}

/** Brick patio with a canted garden wall, two shaded tables and the steps up from the south-west. */
function patio(site: Site) {
  const p = new Plan(site, COMMUNICATION), { m } = site;
  const mat = {
    stucco: laceStucco(m, 0xdccdb3), coping: m.plain(0xe0dccf, 0.6, 0.1), brick: site.pattern('block', 0x9a6756, 0.94), concrete: site.tone(0xb9b3a5),
    wood: m.plain(0x7d3a2c, 0.8), cloth: m.plain(0xd9cdb4, 0.95), pipe: m.plain(0x26282a, 0.5, 0.4),
  };
  site.drape(mat.brick, p.ring([[-19.4, 22.4], [-13.1, 22.4], [-13.1, 15.4], [-10.4, 15.4], [-9.7, 16.3], [-7.6, 16.3], [2.4, 18.8], [2.4, 21.6],
    [-3, 22.6], [-3, 25.4], [-6.2, 28.8], [-10.6, 28.4], [-10.6, 30.6], [-15.6, 30.6], [-19.4, 27.2]]), 0.09, 1.5);
  const wall: PlanPoint[] = [[-10.5, 28.4], [-6.2, 28.9], [-3, 25.4], [-3.2, 22.6]];
  for (let i = 0; i + 1 < wall.length; i++) {
    const [ax, az] = p.at(...wall[i]), [bx, bz] = p.at(...wall[i + 1]), length = Math.hypot(bx - ax, bz - az), yaw = Math.atan2(-(bz - az), bx - ax);
    site.box(mat.stucco, (ax + bx) / 2, (az + bz) / 2, asl(13.8), asl(16.55), length + 0.25, 0.3, yaw, true);
    site.box(mat.coping, (ax + bx) / 2, (az + bz) / 2, asl(16.55), asl(16.6), length + 0.3, 0.36, yaw);
  }
  // Low wall behind the lawn, where the steps come up from the south-west walk.
  const low: PlanPoint[] = [[-23.2, 29.6], [-21.4, 28], [-18.4, 28]];
  for (let i = 0; i + 1 < low.length; i++) {
    const [ax, az] = p.at(...low[i]), [bx, bz] = p.at(...low[i + 1]), length = Math.hypot(bx - ax, bz - az), yaw = Math.atan2(-(bz - az), bx - ax);
    site.box(mat.stucco, (ax + bx) / 2, (az + bz) / 2, asl(13.6), asl(16.5), length + 0.25, 0.28, yaw, true);
  }
  p.stairs(mat.concrete, [-19.4, FLOOR, 25.4], [-22, 15.55, 25.4], 3.6);
  p.rail([[-19.3, FLOOR, 27.1], [-22, 15.5, 27.1]], mat.pipe);
  p.rail([[-19.3, FLOOR, 23.7], [-22, 15.5, 23.7]], mat.pipe);
  for (const [u, v, shade] of [[-7.8, 25.8, mat.cloth], [-5.5, 23.8, mat.wood]] as const) {
    const [x, z] = p.at(u, v), g = groundAsl(x, z);
    site.column(mat.concrete, x, z, g + 0.7, g + 0.78, 1.2, true);
    site.column(mat.concrete, x, z, g - 0.2, g + 0.72, 0.4);
    site.column(mat.pipe, x, z, g + 0.7, g + 2.5, 0.05);
    site.solid(shade, new THREE.ConeGeometry(1.25, 0.45, 6).translate(x, g + 2.5, z));
    for (let i = 0; i < 3; i++) {
      const a = i * Math.PI * 2 / 3 + 0.4;
      site.column(mat.concrete, x + Math.cos(a) * 1.15, z + Math.sin(a) * 1.15, g - 0.2, g + 0.45, 0.42, true);
    }
  }
}
