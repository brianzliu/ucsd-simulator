import type * as THREE from 'three';
import type { DistrictMaterials, PlanPoint } from '../districts/facadeKit';
import { groundAsl, Site, type Vec3 } from '../districts/sio/kit';
import { board } from './gliderport';
import { ACCESS_ROAD, TRAIL } from './routes';

/** Low timber posts with a cable, along the rim and down the edge of the lots. The run at z = -849 is visible on the NAIP aerial, which shows no second fence inside it. */
const FENCES: { line: PlanPoint[]; spacing: number }[] = [
  { line: [[-1333, -952], [-1322, -935], [-1313, -918], [-1309, -903], [-1314, -886], [-1309, -868], [-1311, -856], [-1309, -849.4], [-1291, -849.4], [-1273.5, -849.2], [-1267, -842.5], [-1261, -835], [-1254.5, -828.5]], spacing: 2.6 },
  { line: [[-1246, -827], [-1238, -830], [-1231, -839], [-1222, -852], [-1214, -866]], spacing: 2.6 },
  { line: [[-1251, -953.5], [-1246, -938], [-1239, -921], [-1232, -907]], spacing: 2.4 },
];
/** Bench of the lookout, facing La Jolla down the coast. */
export const LOOKOUT = { x: -1270.5, z: -861, yaw: -0.35 };

const DANGER = 'DANGER\nUNSTABLE CLIFFS\nSTAY BACK';

export function buildRim(materials: DistrictMaterials): Site {
  const site = Site.ground('coast_rim', materials), m = site.m;
  const post = m.plain(0xa0937e, 0.95), cap = m.plain(0xb3a893, 0.95), cable = m.plain(0x5e6264, 0.5, 0.6), plank = m.plain(0x8f877a, 0.95), rail = m.plain(0x77604a, 0.95), steel = m.plain(0x8f9598, 0.5, 0.5);
  let signs = 0;
  for (const { line, spacing } of FENCES) {
    let last: Vec3 | null = null, carry = 0, count = 0;
    for (let i = 0; i + 1 < line.length; i++) {
      const [a, b] = [line[i], line[i + 1]], length = Math.hypot(b[0] - a[0], b[1] - a[1]), yaw = Math.atan2(-(b[1] - a[1]), b[0] - a[0]);
      for (; carry <= length; carry += spacing, count++) {
        const x = a[0] + (b[0] - a[0]) * carry / length, z = a[1] + (b[1] - a[1]) * carry / length, y = groundAsl(x, z);
        // No two posts lean or weather alike.
        const h = 0.78 + 0.12 * Math.sin(count * 2.7), lean = 0.05 * Math.sin(count * 4.1);
        site.beam(post, [x, y - 0.4, z], [x + lean, y + h, z + lean * 0.7], 0.17, 0.17);
        site.beam(cap, [x + lean, y + h - 0.01, z + lean * 0.7], [x + lean, y + h + 0.03, z + lean * 0.7], 0.15, 0.15);
        const now: Vec3 = [x + lean * 0.8, y + h - 0.16, z + lean * 0.5];
        if (last) {
          const mid: Vec3 = [(last[0] + now[0]) / 2, (last[1] + now[1]) / 2 - 0.09, (last[2] + now[2]) / 2];
          site.beam(cable, last, mid, 0.018, 0.018, 'cylinder');
          site.beam(cable, mid, now, 0.018, 0.018, 'cylinder');
          site.collide((last[0] + now[0]) / 2, (last[2] + now[2]) / 2, Math.min(last[1], now[1]) - 0.9, Math.max(last[1], now[1]) + 0.1, spacing, 0.14, yaw);
        }
        last = now;
        // Small white notices fixed to every sixth post, as on the overlook.
        if (count % 6 === 3) { signs++; notice(site, x + lean, y + h, z + lean * 0.7, yaw, signs % 2 ? DANGER : 'NO ACCESS\nBEYOND FENCE'); }
      }
      carry -= length;
    }
  }

  // Weathered plank bench with a slatted back, on a trodden pad.
  const { x, z, yaw } = LOOKOUT, floor = groundAsl(x, z), c = Math.cos(yaw), s = Math.sin(yaw);
  const local = (u: number, v: number): PlanPoint => [x + u * c + v * s, z - u * s + v * c];
  for (const u of [-0.85, 0.85]) {
    site.box(post, ...local(u, 0), floor - 0.3, floor + 0.4, 0.14, 0.42, yaw);
    site.box(post, ...local(u, -0.25), floor - 0.3, floor + 0.92, 0.14, 0.1, yaw);
  }
  for (const v of [-0.13, 0.02, 0.17]) site.box(plank, ...local(0, v), floor + 0.4, floor + 0.45, 2.1, 0.135, yaw);
  for (const y of [0.56, 0.74]) site.box(plank, ...local(0, -0.18), floor + y, floor + y + 0.14, 2.1, 0.045, yaw);
  site.collide(x, z, floor, floor + 0.45, 2.1, 0.5, yaw, true);
  site.collide(...local(0, -0.22), floor + 0.45, floor + 0.92, 2.1, 0.1, yaw);

  board(site, -1257.5, -838, 0.25, "BLACK'S BEACH TRAIL\nSteep unimproved trail\nUse at your own risk", '#f2f0e8', '#3a2c20', 0.17);
  board(site, -1242, -834, 0.1, DANGER, '#f2f0e8', '#b3201c', 0.2);
  descend(site, rail, post);
  accessRoad(site, steel, post);
  return site;
}

function notice(site: Site, x: number, y: number, z: number, yaw: number, text: string): void {
  site.box(site.m.plain(0xf0eee6, 0.6), x, z, y + 0.02, y + 0.42, 0.32, 0.025, yaw);
  site.beam(site.m.plain(0x6a6e70, 0.5, 0.4), [x, y - 0.3, z], [x, y + 0.1, z], 0.04);
  for (const turn of [0, Math.PI]) site.text(text, x + Math.sin(yaw + turn) * 0.018, y + 0.22, z + Math.cos(yaw + turn) * 0.018, yaw + turn, 0.055, '#a81f1b', '700 90px Helvetica, Arial, sans-serif', '#f0eee6');
}

/** Log risers where the trail is steep, and a handrail on its open side. */
function descend(site: Site, rail: THREE.Material, post: THREE.Material): void {
  let rails: Vec3[] = [];
  const flush = (): void => {
    for (let i = 0; i + 1 < rails.length; i++) {
      const [a, b] = [rails[i], rails[i + 1]];
      site.beam(rail, [a[0], a[1] + 0.98, a[2]], [b[0], b[1] + 0.98, b[2]], 0.09, 0.09, 'cylinder');
      site.beam(rail, [a[0], a[1] + 0.5, a[2]], [b[0], b[1] + 0.5, b[2]], 0.07, 0.07, 'cylinder');
    }
    if (rails.length > 1) for (const [x, y, z] of rails) site.beam(post, [x, y - 0.4, z], [x, y + 1.06, z], 0.12, 0.12, 'cylinder');
    rails = [];
  };
  for (let i = 0; i + 1 < TRAIL.length; i++) {
    const [a, b] = [TRAIL[i], TRAIL[i + 1]], run = Math.hypot(b[0] - a[0], b[1] - a[1]), ya = groundAsl(...a), yb = groundAsl(...b), drop = ya - yb;
    if (drop / run < 0.26) { if (rails.length) flush(); continue; }
    const yaw = Math.atan2(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(drop / 0.24)), nx = Math.cos(yaw), nz = -Math.sin(yaw);
    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) / n, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t, y = groundAsl(x, z);
      site.beam(rail, [x - nx * 0.72, y + 0.01, z - nz * 0.72], [x + nx * 0.72, y + 0.01, z + nz * 0.72], 0.17, 0.17, 'cylinder');
    }
    // The open side is the lower one.
    const low = groundAsl(a[0] + nx * 2, a[1] + nz * 2) < groundAsl(a[0] - nx * 2, a[1] - nz * 2) ? 1 : -1;
    for (const [x, z] of rails.length ? [b] : [a, b]) { const px = x + nx * low * 0.95, pz = z + nz * low * 0.95; rails.push([px, groundAsl(px, pz), pz]); }
  }
  flush();
}

/** Worn concrete ribbon to the sand, with a barrier at the houses that leaves room to walk round. */
function accessRoad(site: Site, steel: THREE.Material, post: THREE.Material): void {
  site.path(site.ground('hard', 0xb3a68f), ACCESS_ROAD.slice(0, -2), 4.1, 0.07);
  const [gate, next] = [ACCESS_ROAD[5], ACCESS_ROAD[6]], yaw = Math.atan2(next[0] - gate[0], next[1] - gate[1]), nx = Math.cos(yaw), nz = -Math.sin(yaw), y = groundAsl(...gate);
  const at = (u: number): PlanPoint => [gate[0] + nx * u, gate[1] + nz * u];
  for (const u of [-2.3, 0.9]) site.column(post, ...at(u), y - 0.4, y + 1.1, 0.16, true);
  for (const h of [0.5, 0.95]) site.beam(steel, [at(-2.3)[0], y + h, at(-2.3)[1]], [at(0.9)[0], y + h, at(0.9)[1]], 0.06, 0.06, 'cylinder');
  site.collide(...at(-0.7), y, y + 1, 3.2, 0.1, yaw);
  board(site, ...at(-3.6), yaw + Math.PI, "BLACK'S BEACH\nPEDESTRIAN ACCESS\nNo vehicles", '#f2f0e8', '#23435f', 0.16);
}
