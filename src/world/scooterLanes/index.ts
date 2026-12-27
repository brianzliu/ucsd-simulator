import * as THREE from 'three';
import { makeSurfaceProcedural, type ProceduralSurfaceKind } from '../../engine/proceduralSurface';
import { Drape, type XZ } from '../drape';
import { roadNetwork } from '../roadNetwork';
import { sampleElevation } from '../terrain';
import { Paint } from './paint';
import { LANES, MUIR_CROSSING, type Lane } from './paths';

/**
 * The scooter and bicycle lanes along the east side of Ridge Walk: dark asphalt with a white line down the middle, the
 * plain concrete crossings that lead over them, and their paint. lanes.json holds the plan and is made from the campus
 * basemap (map-agents/areas/ridge_walk/trace/build_lanes.py). The beds between walk and lane belong to the land cover.
 */

/** Height of the lanes, and of Ridge Walk (`walkSurface` in buildings.ts), over the ground. */
const LANE_LIFT = 0.1, WALK_LIFT = 0.165;
const WHITE = 0xe4e4de, GREEN = 0x86bd5c, TACTILE = 0xd9a32c;
const NORTH: XZ = [0, -1], SOUTH: XZ = [0, 1];
/** Bars of a slow zone from its outer end inwards: where each begins, as a share of the zone, and how much it fills. */
const BARS = [[0, 0.04], [0.09, 0.045], [0.185, 0.055], [0.295, 0.07], [0.42, 0.085], [0.565, 0.08], [0.705, 0.065], [0.83, 0.05], [0.94, 0.04]];

/** The middle of a lane at this z. */
function middle({ line }: Lane, z: number): number {
  const i = Math.max(1, line.findIndex(([, end]) => end >= z)), [ax, az] = line[i - 1], [bx, bz] = line[i];
  return ax + (bx - ax) * (z - az) / (bz - az);
}

/** A stretch of the middle, with every corner in between. */
const stretch = (lane: Lane, from: number, to: number): XZ[] => [[middle(lane, from), from], ...lane.line.filter(([, z]) => z > from + 0.05 && z < to - 0.05).map(([x, z]): XZ => [x, z]), [middle(lane, to), to]];

/** The stretches of asphalt between the crossings. */
function asphalt({ line, crossings }: Lane): Array<[number, number]> {
  const stops = [line[0][1], ...crossings.flat(), line[line.length - 1][1]];
  return Array.from({ length: stops.length / 2 }, (_, i) => [stops[2 * i], stops[2 * i + 1]]);
}

const drift = (hex: number, amount: number) => {
  const color = new THREE.Color(hex);
  return (x: number, z: number, out: THREE.Color) => out.copy(color).multiplyScalar(1 + amount * Math.sin(x * 0.37 + z * 0.23) * Math.sin(z * 0.41 - x * 0.17));
};

/** 1 on a carriageway, 0 beside it. */
const onRoad = (x: number, z: number) => 1 - THREE.MathUtils.smoothstep(roadNetwork()?.edgeAt(x, z) ?? 9, -0.15, 0.2);

function ground(): THREE.Group {
  const group = new THREE.Group(), lanes = new Drape(), paving = new Drape(), grey = drift(0x55565a, 0.04), concrete = drift(0xb9b0a6, 0.03);
  group.name = 'scooter_lane_ground';
  for (const lane of LANES) {
    for (const [from, to] of asphalt(lane)) {
      const run = stretch(lane, from, to), side = (s: number) => run.map(([x, z]): XZ => [x + s * lane.width / 2, z]);
      lanes.add([...side(-1), ...side(1).reverse()], { cell: 1.5, color: grey, height: (x, z) => sampleElevation(x, z) + LANE_LIFT });
    }
    // Crossings leave Ridge Walk at its own height and come down to the lane.
    for (const [from, to] of lane.crossings) {
      const edge = middle(lane, (from + to) / 2) - lane.width / 2;
      paving.add([[lane.walk - 0.15, from], [lane.east, from], [lane.east, to], [lane.walk - 0.15, to]], { cell: 1, color: concrete,
        height: (x, z) => sampleElevation(x, z) + THREE.MathUtils.lerp(WALK_LIFT - 0.012, LANE_LIFT, THREE.MathUtils.clamp((x - lane.walk) / Math.max(0.3, edge - lane.walk), 0, 1)) });
    }
  }
  // The open paving at both ends of the Marshall lane, between Ridge Walk and the plazas.
  const down = (x: number, z: number, walk: number) => sampleElevation(x, z) + THREE.MathUtils.lerp(WALK_LIFT - 0.012, LANE_LIFT, THREE.MathUtils.clamp((x - walk) / 2, 0, 1));
  paving.add([[-282.3, -145.5], [-280.4, -145.5], [-280.4, -126.3], [-285, -126.3], [-284.4, -133]], { cell: 1, color: concrete, height: (x, z) => down(x, z, -284) });
  paving.add([[-284.7, -33.4], [-280, -33.4], [-279.9, -30.6], [-284.5, -30.6]], { cell: 1, color: concrete, height: (x, z) => down(x, z, -284.5) });
  // Both sides of Muir Lane, where the lane crosses it. The pavement slips under the road.
  const [[ax, az], , [bx]] = MUIR_CROSSING;
  paving.add([[ax - 1.7, az], [ax + 1.7, az], [bx + 1.7, 164.2], [bx - 1.7, 164.2]], { cell: 0.75, color: concrete,
    height: (x, z) => sampleElevation(x, z) + THREE.MathUtils.lerp(LANE_LIFT, -0.06, onRoad(x, z)) });
  const add = (name: string, drape: Drape, kind: ProceduralSurfaceKind) => {
    const mesh = new THREE.Mesh(drape.skirt(0.3).geometry(), makeSurfaceProcedural(new THREE.MeshStandardMaterial({ name: name.replaceAll('_', ' '), vertexColors: true, roughness: 0.93 }), kind));
    mesh.name = name;
    mesh.receiveShadow = true;
    group.add(mesh);
  };
  add('scooter_lanes', lanes, 'asphalt');
  add('scooter_lane_crossings', paving, 'hard');
  return group;
}

function markings(): THREE.Mesh {
  const paint = new Paint((x, z) => sampleElevation(x, z) + THREE.MathUtils.lerp(LANE_LIFT + 0.012, 0.05, onRoad(x, z))).use(WHITE);
  for (const lane of LANES) {
    const inside = lane.width / 2 - 0.12;
    for (const [outer, inner] of lane.bars) {
      for (const [at, share] of BARS) {
        const a = outer + (inner - outer) * at, b = outer + (inner - outer) * (at + share), mid = (a + b) / 2, x = middle(lane, mid);
        paint.band([x - inside, mid], [x + inside, mid], Math.abs(b - a));
      }
    }
    // The middle line stops at the crossings and at the bars.
    const breaks = lane.bars.map(([a, b]) => [Math.min(a, b), Math.max(a, b)]);
    for (let [from, to] of asphalt(lane)) {
      for (const [a, b] of breaks) { if (a < from + 3) from = Math.max(from, b); if (b > to - 3) to = Math.min(to, a); }
      if (to - from > 1) paint.line(stretch(lane, from + 0.25, to - 0.25), 0.1);
    }
    // Riders keep right, so those going north are on the east half. Before a crossing they give way; after it come a cyclist and an arrow.
    const half = lane.width / 4;
    for (const [from, to] of lane.crossings) {
      const place = (z: number, side: number): XZ => [middle(lane, z) + side * half, z];
      paint.yield(place(from - 1.1, -1), SOUTH).cyclist(place(from - 1.6, 1), NORTH).arrow(place(from - 4.3, 1), NORTH);
      paint.yield(place(to + 1.1, 1), NORTH).cyclist(place(to + 1.6, -1), SOUTH).arrow(place(to + 4.3, -1), SOUTH);
    }
  }
  // Over Muir Lane: green blocks between broken white edges, and a strip of bumps before each side of the road.
  const [[ax, az], , [bx, bz]] = MUIR_CROSSING, x = (z: number) => ax + (bx - ax) * (z - az) / (bz - az), edge = 1.42;
  paint.use(GREEN);
  for (let z = az + 0.2; z < 164.4; z += 1.95) paint.band([x(z), z], [x(z + 1.4), z + 1.4], edge * 2 - 0.3, 0.35);
  paint.use(TACTILE);
  for (const z of [154.05, 161.05]) paint.band([x(z), z], [x(z + 0.9), z + 0.9], edge * 2 + 0.3, 0.3);
  paint.use(WHITE);
  for (const side of [-edge, edge]) paint.line([[ax + side, az], [x(164.8) + side, 164.8]], 0.1, [0.6, 0.6]);
  for (const [at, share] of BARS) paint.band([x(165) - 1.3, 165.1 + at * 4.6], [x(165) + 1.3, 165.1 + at * 4.6], share * 5);
  return paint.mesh('scooter_lane_paint');
}

/** `ground` is what people walk and ride on. */
export function buildScooterLanes(): { group: THREE.Group; ground: THREE.Group } {
  const group = new THREE.Group(), surface = ground();
  group.name = 'scooter_lane_site';
  group.userData.source = 'scooterLanes/lanes.json';
  group.add(surface, markings());
  return { group, ground: surface };
}
