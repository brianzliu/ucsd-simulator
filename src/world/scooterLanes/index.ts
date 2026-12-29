import * as THREE from 'three';
import type { ColliderBox, PathSpec } from '../../types/world';
import { makeSurfaceProcedural, type ProceduralSurfaceKind } from '../../engine/proceduralSurface';
import { Drape, type XZ } from '../drape';
import { roadNetwork } from '../roadNetwork';
import { sampleElevation } from '../terrain';
import { mulberry32 } from '../vegetation/atlas';
import type { AuthoredKind } from '../vegetation/authoredPlants';
import type { PlantInstance } from '../vegetation/field';
import { Paint } from './paint';
import { paintRoadLanes } from './roadLanes';
import { paintStreets } from './streets';
import { LANES, MUIR_CROSSING, type Lane } from './paths';

/**
 * The scooter and bicycle lanes along the east side of Ridge Walk: dark asphalt with a white line down the middle, the
 * plain concrete crossings that lead over them, and the planted strip that parts them from the walk. `streets.ts` adds the
 * bicycle paint elsewhere on campus. lanes.json holds the plan and is made from the campus
 * basemap (map-agents/areas/ridge_walk/trace/build_lanes.py).
 */

/** Height of the lanes, and of Ridge Walk (`walkSurface` in buildings.ts), over the ground. */
const LANE_LIFT = 0.1, WALK_LIFT = 0.165;
const BED_LIFT = 0.07;
/** An open end of a lane sinks over this length until it is flush with the paving there. */
const SINK = 4, FLUSH = 0.03, FAN = 9;
/** South of the Revelle lane the plaza begins at once, across its whole width. */
const PLAZA = 15;
/** Beds along the far side of a lane, as wide as this, that part it from the terraces. */
const FAR_STRIP: Record<string, number> = { marshall: 1.6 };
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

/** Height over the ground of something that lies `lift` high along the middle of a lane. */
function sunk({ id, line }: Lane, z: number, lift: number): number {
  if (id === 'marshall') return lift; // Joins the paving below at both ends.
  const end = Math.min(z - line[0][1], id === 'sixth' ? SINK : line[line.length - 1][1] - z);
  return THREE.MathUtils.lerp(FLUSH, lift, THREE.MathUtils.smoothstep(end, 0, SINK));
}

const drift = (hex: number, amount: number) => {
  const color = new THREE.Color(hex);
  return (x: number, z: number, out: THREE.Color) => out.copy(color).multiplyScalar(1 + amount * Math.sin(x * 0.37 + z * 0.23) * Math.sin(z * 0.41 - x * 0.17));
};

/** 1 on a carriageway, 0 beside it. */
const onRoad = (x: number, z: number) => 1 - THREE.MathUtils.smoothstep(roadNetwork()?.edgeAt(x, z) ?? 9, -0.15, 0.2);

function ground(): THREE.Group {
  const group = new THREE.Group(), lanes = new Drape(), paving = new Drape(), beds = new Drape(), grey = drift(0x55565a, 0.04), concrete = drift(0xbab7ac, 0.03), mulch = drift(0x7d5c42, 0.06);
  group.name = 'scooter_lane_ground';
  for (const lane of LANES) {
    for (const [from, to] of asphalt(lane)) {
      const run = stretch(lane, from, to), side = (s: number) => run.map(([x, z]): XZ => [x + s * lane.width / 2, z]);
      lanes.add([...side(-1), ...side(1).reverse()], { cell: 1.5, color: grey, height: (x, z) => sampleElevation(x, z) + sunk(lane, z, LANE_LIFT) });
    }
    // Crossings leave Ridge Walk at its own height and come down to the lane.
    for (const [from, to] of lane.crossings) {
      const edge = middle(lane, (from + to) / 2) - lane.width / 2;
      paving.add([[lane.walk - 0.15, from], [lane.east, from], [lane.east, to], [lane.walk - 0.15, to]], { cell: 1, color: concrete,
        height: (x, z) => sampleElevation(x, z) + THREE.MathUtils.lerp(WALK_LIFT - 0.012, LANE_LIFT, THREE.MathUtils.clamp((x - lane.walk) / Math.max(0.3, edge - lane.walk), 0, 1)) });
    }
  }
  for (const lane of LANES) {
    for (const [from, to] of lane.beds) {
      const edge = stretch(lane, from, to).map(([x, z]): XZ => [x - lane.width / 2 + 0.02, z]);
      beds.add([[lane.walk - 0.1, from], ...edge, [lane.walk - 0.1, to]], { cell: 1, color: mulch, height: (x, z) => sampleElevation(x, z) + sunk(lane, z, BED_LIFT) });
    }
    const strip = FAR_STRIP[lane.id];
    if (strip) for (const [from, to] of asphalt(lane)) {
      const run = stretch(lane, from, to), side = (s: number) => run.map(([x, z]): XZ => [x + s, z]);
      beds.add([...side(lane.width / 2 - 0.02), ...side(lane.width / 2 + strip).reverse()], { cell: 1, color: mulch, height: (x, z) => sampleElevation(x, z) + LANE_LIFT + 0.005 });
    }
    // Paving that leads from Ridge Walk down to an open end, so nobody drops off the edge of the walk. It starts under the walk.
    const [[, first], [, last]] = [lane.line[0], lane.line[lane.line.length - 1]];
    for (const [z, way] of [[first, -1], [last, 1]]) {
      if (lane.id === 'marshall' || way > 0 && (lane.id === 'sixth' || lane.id === 'theatre')) continue;
      const x = middle(lane, z), far = x + lane.width / 2, plaza = lane.id === 'revelle' && way > 0, reach = way * (plaza ? PLAZA : FAN);
      paving.add([[lane.walk - 1.5, z], [far, z], [plaza ? far : x, z + reach], [lane.walk - 1.5, z + reach]], { cell: 0.75, color: concrete, height: (px, pz) =>
        sampleElevation(px, pz) + THREE.MathUtils.lerp(WALK_LIFT - 0.02, FLUSH, THREE.MathUtils.clamp(Math.hypot(Math.max(0, px - lane.walk) / (x - lane.width / 2 - lane.walk), Math.max(0, Math.abs(pz - z) / Math.abs(reach) - 0.6) / 0.4), 0, 1)) });
    }
  }
  // The open paving at both ends of the Marshall lane, between Ridge Walk and the plazas.
  const down = (x: number, z: number, walk: number) => sampleElevation(x, z) + THREE.MathUtils.lerp(WALK_LIFT - 0.012, LANE_LIFT, THREE.MathUtils.clamp((x - walk) / 2, 0, 1));
  paving.add([[-282.3, -145.5], [-280.4, -145.5], [-280.4, -126.3], [-285, -126.3], [-284.4, -133]], { cell: 1, color: concrete, height: (x, z) => down(x, z, -284) });
  paving.add([[-284.7, -33.4], [-280, -33.4], [-279.9, -30.6], [-284.5, -30.6]], { cell: 1, color: concrete, height: (x, z) => down(x, z, -284.5) });
  // Both sides of Muir Lane, where the lane crosses it. The pavement slips under the road.
  const [[ax, az]] = MUIR_CROSSING;
  const kerbside = [[[-281.3, az], [ax + 4.5, az], [ax + 4.5, 157], [-281.3, 157]], [[-284.5, 157], [-268, 157], [-268, 164.2], [-284.5, 164.2]]] as const;
  for (const ring of kerbside) paving.add(ring, { cell: 0.75, color: concrete,
    height: (x, z) => sampleElevation(x, z) + THREE.MathUtils.lerp(LANE_LIFT, -0.06, onRoad(x, z)) });
  const add = (name: string, drape: Drape, kind: ProceduralSurfaceKind) => {
    const mesh = new THREE.Mesh(drape.skirt(0.3).geometry(), makeSurfaceProcedural(new THREE.MeshStandardMaterial({ name: name.replaceAll('_', ' '), vertexColors: true, roughness: 0.93 }), kind));
    mesh.name = name;
    mesh.receiveShadow = true;
    group.add(mesh);
  };
  add('scooter_lanes', lanes, 'asphalt');
  add('scooter_lane_crossings', paving, 'hard');
  add('scooter_lane_beds', beds, 'mulch');
  return group;
}

function markings(paths: readonly PathSpec[]): THREE.Mesh[] {
  // Lanes lie highest, other paths at 0.06 and roads just over the ground.
  const lift = (x: number, z: number) => {
    const lane = LANES.find((lane) => z > lane.line[0][1] - 1 && z < lane.line[lane.line.length - 1][1] + 1 && Math.abs(x - middle(lane, z)) < lane.width / 2 + 0.2);
    return 0.012 + (lane ? sunk(lane, z, LANE_LIFT) : x < -270 && z < 170 && z > 140 ? LANE_LIFT : 0.06);
  };
  const paint = new Paint((x, z) => sampleElevation(x, z) + THREE.MathUtils.lerp(lift(x, z), 0.05, onRoad(x, z))).use(WHITE);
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
  paintStreets(paint, paths);
  // The coloured lanes of the streets lie just over the road and under the white.
  const fields = new Paint((x, z) => sampleElevation(x, z) + 0.038);
  paintRoadLanes(fields, paint, paths);
  const surface = makeSurfaceProcedural(new THREE.MeshStandardMaterial({ name: 'painted asphalt', vertexColors: true, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 'asphalt');
  return [paint.mesh('scooter_lane_paint'), fields.mesh('bicycle_lane_fields', surface)];
}

/** `ground` is what people walk and ride on. */
export function buildScooterLanes(paths: readonly PathSpec[]): { group: THREE.Group; ground: THREE.Group } {
  const group = new THREE.Group(), surface = ground();
  group.name = 'scooter_lane_site';
  group.userData.source = 'scooterLanes/lanes.json';
  group.add(surface, ...markings(paths));
  return { group, ground: surface };
}

/** Beds on the far side of a lane that the aerial shows full of shrubs, as z, and how wide they are. */
const FAR_BEDS: Record<string, { rows: number[][]; width: number }> = { marshall: { rows: [[-125.5, -112.3], [-107, -92.5], [-88.6, -63.7], [-61, -34]], width: 1.4 }, revelle: { rows: [[486.5, 508.5], [528, 576]], width: 3.2 } };

/** Whether a point lies in a solid or within `room` of it. */
function touches({ cx, cz, halfW, halfD, rotY }: ColliderBox, x: number, z: number, room: number): boolean {
  const dx = x - cx, dz = z - cz, cos = Math.cos(rotY), sin = Math.sin(rotY);
  return Math.abs(dx * cos - dz * sin) < halfW + room && Math.abs(dx * sin + dz * cos) < halfD + room;
}

/** Low grasses and agaves in the strips beside the lanes, set back from both edges. */
export function plantScooterLanes(solids: readonly ColliderBox[]): Partial<Record<AuthoredKind, PlantInstance[]>> {
  const rng = mulberry32(2019), plants: Record<'grass' | 'strap' | 'sage' | 'agave', PlantInstance[]> = { grass: [], strap: [], sage: [], agave: [] };
  const tints = { grass: [0x94966a, 0x87905e], strap: [0x76914e, 0x82985a], sage: [0x9aa483, 0x8d9a78], agave: [0xa3b8a8, 0x93ad9c] };
  for (const lane of LANES) {
    const near = solids.filter((box) => touches(box, THREE.MathUtils.clamp(box.cx, lane.line[0][0] - 12, lane.line[0][0] + 12), THREE.MathUtils.clamp(box.cz, lane.line[0][1], lane.line[lane.line.length - 1][1]), 1));
    const plant = (x: number, z: number, size: number) => {
      if (near.some((box) => touches(box, x, z, 0.4))) return;
      const pick = rng(), run = Math.sin(z * 0.17 + lane.walk), kind = pick < 0.08 ? 'agave' : run > 0.35 ? 'strap' : run > -0.5 ? 'grass' : 'sage';
      plants[kind].push({ x, y: sampleElevation(x, z) + 0.04, z, yaw: rng() * 7, scaleXZ: size, scaleY: size * (0.85 + 0.3 * rng()), color: new THREE.Color(tints[kind][Math.floor(rng() * 2)]) });
    };
    for (const [from, to] of lane.beds) {
      for (let z = from + 0.7; z < to - 0.5; z += 1.05 + rng() * 0.5) {
        const west = lane.walk + 0.55, east = middle(lane, z) - lane.width / 2 - 0.5;
        if (east > west - 0.4) plant(east > west ? west + rng() * (east - west) : (west + east) / 2, z, 0.4 + 0.22 * rng());
      }
    }
    const far = FAR_BEDS[lane.id];
    for (const [from, to] of far?.rows ?? []) for (let z = from; z < to; z += 0.75 + rng() * 0.4) {
      plant(middle(lane, z) + lane.width / 2 + 0.7 + rng() * (far.width - 0.7), z, 0.55 + 0.35 * rng());
    }
  }
  return plants;
}
