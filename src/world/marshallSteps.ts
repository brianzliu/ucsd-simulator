import * as THREE from 'three';
import type { ColliderBox } from '../types/world';
import { convexHole, type ConvexHole, type XZ } from './drape';
import site from './marshallSite.json';
import { sampleElevation } from './terrain';

/**
 * Stairs, seating terraces and stair decks of the Ridge Walk North site. A flight is ruled between its top and
 * bottom edge (`marshallSite.json#flights`), so skewed, widening and corner-turning steps keep their measured plan.
 */

/** Finished surfaces lie this far over the ground patch, level with the paving in marshallSite.ts. */
export const SITE_LIFT = 0.06;
const CHEEK = 0.2, RAIL_HEIGHT = 0.92, NOSING = 0.06;

interface Flight { id: string; top: number[][]; low: number[][]; y: number[]; risers: number; rails: string; cheeks: string; mid?: number }
/** The door of OceanView stands 3 m over the walk, west of what the site scan covers. The stairs down the bank are made up. */
const OCEANVIEW: { flights: Flight[]; decks: Deck[] } = {
  flights: [
    { id: 'oceanview_door_upper', top: [[-470.6, -240.7], [-466, -240.7]], low: [[-470.6, -243.6], [-466, -243.6]], y: [13.49, 11.81], risers: 10, rails: 'both', cheeks: 'both', mid: 1 },
    { id: 'oceanview_door_lower', top: [[-470.6, -245], [-466, -245]], low: [[-470.6, -247.6], [-466, -247.6]], y: [11.81, 10.26], risers: 9, rails: 'both', cheeks: 'both', mid: 1 },
  ],
  decks: [
    { id: 'oceanview_door_top', ring: [[-470.8, -238.4], [-465.8, -238.4], [-465.8, -240.7], [-470.8, -240.7]], y: 13.49, solid: 12.4, guards: [[[-470.7, -238.6], [-470.7, -240.7]], [[-465.9, -238.6], [-465.9, -240.7]]] },
    { id: 'oceanview_door_landing', ring: [[-470.8, -243.6], [-465.8, -243.6], [-465.8, -245], [-470.8, -245]], y: 11.81, solid: 10.3, guards: [[[-470.7, -243.6], [-470.7, -245]], [[-465.9, -243.6], [-465.9, -245]]] },
  ],
};
const FLIGHTS: Flight[] = [...site.flights as Flight[], ...OCEANVIEW.flights];
/** `solid` is the underside; a thin deck leaves the ground below it open. `guards` replaces the rails found from the drop. */
interface Deck { id: string; ring: number[][]; y: number; solid: number; guards?: number[][][] }
const DECKS: Deck[] = [...site.decks as Deck[], ...OCEANVIEW.decks];
export type Point3 = readonly [number, number, number];

/** Collects boxes for one InstancedMesh per material. */
export class Bars {
  private readonly items: THREE.Matrix4[] = [];
  /** A square bar between two points. */
  between(a: Point3, b: Point3, width: number, height = width): void {
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), length = d.length();
    if (length < 0.01) return;
    const flat = Math.hypot(d.x, d.z), yaw = flat > 1e-4 ? Math.atan2(d.x, d.z) : 0;
    this.items.push(new THREE.Matrix4().compose(new THREE.Vector3((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.atan2(d.y, flat), yaw, 0, 'YXZ')), new THREE.Vector3(width, height, length)));
  }
  mesh(name: string, material: THREE.Material): THREE.InstancedMesh {
    const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(), material, this.items.length);
    this.items.forEach((m, i) => mesh.setMatrixAt(i, m));
    mesh.name = name;
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  }
}

/** Flat-shaded quads with a colour each, merged into one geometry. */
export class Faces {
  private readonly position: number[] = [];
  private readonly tint: number[] = [];
  private readonly index: number[] = [];
  /** Corners in order; `toward` is a point on the outside, which settles the winding. */
  quad(a: Point3, b: Point3, c: Point3, d: Point3, color: THREE.Color, toward: Point3): void {
    const first = this.position.length / 3, u = new THREE.Vector3(c[0] - a[0], c[1] - a[1], c[2] - a[2]);
    const normal = new THREE.Vector3(d[0] - b[0], d[1] - b[1], d[2] - b[2]).cross(u).negate();
    const out = normal.dot(new THREE.Vector3(toward[0] - a[0], toward[1] - a[1], toward[2] - a[2])) > 0;
    for (const p of [a, b, c, d]) { this.position.push(...p); this.tint.push(color.r, color.g, color.b); }
    this.index.push(...(out ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]).map((i) => first + i));
  }
  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.position, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.tint, 3));
    g.setIndex(this.index);
    const flat = g.toNonIndexed();
    flat.computeVertexNormals();
    return flat;
  }
}

const mix = (a: readonly number[], b: readonly number[], t: number): XZ => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const at = ([x, z]: XZ, y: number): Point3 => [x, y, z];

/** Convex plan pieces of a flight. */
const quads = (flight: Flight): XZ[][] => flight.top.slice(1).map((_, k) =>
  [flight.top[k], flight.top[k + 1], flight.low[k + 1], flight.low[k]].map(([x, z]): XZ => [x, z]));

/** Where stairs and decks replace the paving. */
export const STEP_HOLES: readonly ConvexHole[] = [
  ...FLIGHTS.flatMap((flight) => quads(flight).map((q) => convexHole(q, 0.01))),
  ...DECKS.filter((deck) => deck.y - deck.solid > 1).map(({ ring }) => convexHole(ring.map(([x, z]): XZ => [x, z]), 0.01)),
];
/** Level edges of the stairs and decks, which the paving has to meet. */
export const STEP_EDGES: ReadonlyArray<{ a: XZ; b: XZ; y: number }> = [
  ...FLIGHTS.flatMap(({ top, low, y }) => [top, low].flatMap((line, end) => line.slice(1).map((q, i) => ({ a: [line[i][0], line[i][1]] as XZ, b: [q[0], q[1]] as XZ, y: y[end] })))),
  ...DECKS.flatMap(({ ring, y }) => ring.map((q, i) => ({ a: [q[0], q[1]] as XZ, b: [ring[(i + 1) % ring.length][0], ring[(i + 1) % ring.length][1]] as XZ, y }))),
];
/** Centre lines of the flights, for keeping furniture and trees off them. */
export const STEP_LINES = FLIGHTS.map((flight) => ({ id: flight.id, points: [mix(flight.top[0], flight.top[flight.top.length - 1], 0.5), mix(flight.low[0], flight.low[flight.low.length - 1], 0.5)],
  half: Math.hypot(flight.top[0][0] - flight.top[flight.top.length - 1][0], flight.top[0][1] - flight.top[flight.top.length - 1][1]) / 2 }));

/** Collider for a plan quad p0-p1 (one end) to p3-p2 (the other). */
function slab(id: string, [p0, p1, p2, p3]: readonly XZ[], bottom: number, top: number): ColliderBox {
  const a = mix(p0, p3, 0.5), b = mix(p1, p2, 0.5), length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 0.01;
  const ux = (b[0] - a[0]) / length, uz = (b[1] - a[1]) / length;
  const depth = (Math.abs((p3[0] - p0[0]) * uz - (p3[1] - p0[1]) * ux) + Math.abs((p2[0] - p1[0]) * uz - (p2[1] - p1[1]) * ux)) / 2;
  return { id, cx: (a[0] + b[0]) / 2, cy: (bottom + top) / 2, cz: (a[1] + b[1]) / 2, halfW: length / 2, halfH: (top - bottom) / 2,
    halfD: depth / 2, rotY: Math.atan2(-uz, ux), walkableTop: true, source: `marshallSite.json#${id}` };
}

/** A thin upright barrier along a sloping line, in pieces short enough to follow it. */
export function barrier(id: string, a: Point3, b: Point3, height: number, colliders: ColliderBox[]): void {
  const run = Math.hypot(b[0] - a[0], b[2] - a[2]), pieces = Math.max(1, Math.ceil(run / 1.2));
  for (let k = 0; k < pieces; k++) {
    const y0 = a[1] + (b[1] - a[1]) * k / pieces, y1 = a[1] + (b[1] - a[1]) * (k + 1) / pieces, t = (k + 0.5) / pieces;
    const bottom = Math.min(y0, y1), top = Math.max(y0, y1) + height;
    colliders.push({ id: `${id}_${k}`, cx: a[0] + (b[0] - a[0]) * t, cy: (bottom + top) / 2, cz: a[2] + (b[2] - a[2]) * t, halfW: 0.05,
      halfH: (top - bottom) / 2, halfD: run / pieces / 2, rotY: Math.atan2(b[0] - a[0], b[2] - a[2]), walkableTop: false, source: `marshallSite.json#${id}` });
  }
}

export interface StepMaterials { concrete: THREE.Material; rail: THREE.Material }

export function buildMarshallSteps(materials: StepMaterials, inBuilding: (x: number, z: number) => boolean): { group: THREE.Group; colliders: ColliderBox[] } {
  const group = new THREE.Group();
  group.name = 'marshall_steps';
  const colliders: ColliderBox[] = [];
  const faces = new Faces(), rails = new Bars();
  const tread = new THREE.Color(0xcdbfa8), riser = new THREE.Color(0xb3a48c), nosing = new THREE.Color(0x5b554c), cheek = new THREE.Color(0xc0ae93);

  const handrail = (id: string, a: Point3, b: Point3, extend: number) => {
    const run = Math.hypot(b[0] - a[0], b[2] - a[2]), ux = (b[0] - a[0]) / run, uz = (b[2] - a[2]) / run;
    const up = (p: Point3, h: number): Point3 => [p[0], p[1] + h, p[2]];
    for (const h of [RAIL_HEIGHT, 0.5]) rails.between(up(a, h), up(b, h), 0.045);
    if (extend) {
      rails.between([a[0] - ux * extend, a[1] + RAIL_HEIGHT, a[2] - uz * extend], up(a, RAIL_HEIGHT), 0.045);
      rails.between(up(b, RAIL_HEIGHT), [b[0] + ux * extend, b[1] + RAIL_HEIGHT, b[2] + uz * extend], 0.045);
    }
    const posts = Math.max(1, Math.ceil(run / 1.4));
    for (let k = 0; k <= posts; k++) {
      const t = k / posts, p: Point3 = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
      rails.between(up(p, -0.2), up(p, RAIL_HEIGHT), 0.045);
    }
    barrier(id, a, b, 1, colliders);
  };

  for (const flight of FLIGHTS) {
    const { id, top, low, risers } = flight, y0 = flight.y[0] + SITE_LIFT, y1 = flight.y[1] + SITE_LIFT;
    const treads = risers - 1, last = top.length - 1, rise = (y0 - y1) / risers;
    const down: Point3 = [low[0][0] * 100 - top[0][0] * 99, y0, low[0][1] * 100 - top[0][1] * 99];
    const edge = (k: number, t: number) => mix(top[k], low[k], t);
    const foot = (p: XZ) => Math.min(y1, sampleElevation(p[0], p[1])) - 0.35;
    for (let j = 0; j <= treads; j++) {
      const y = y0 - rise * j, t0 = Math.max(0, (j - 1) / treads), t1 = j / treads;
      for (let k = 0; k < last; k++) {
        const a = edge(k, t0), b = edge(k + 1, t0), c = edge(k + 1, t1), d = edge(k, t1);
        const under = j === treads ? y1 - 0.12 : y - rise;
        faces.quad(at(d, y), at(c, y), at(c, under), at(d, under), riser, down);
        if (!j) continue;
        const lip = Math.min(0.5, NOSING / Math.max(0.1, Math.hypot(d[0] - a[0], d[1] - a[1])));
        const e = mix(d, a, lip), f = mix(c, b, lip), sky: Point3 = [a[0], y + 50, a[1]];
        faces.quad(at(a, y), at(b, y), at(f, y), at(e, y), tread, sky);
        faces.quad(at(e, y), at(f, y), at(c, y), at(d, y), nosing, sky);
        colliders.push(slab(`${id}_tread_${j}_${k}`, [a, b, c, d], Math.min(foot(a), foot(b), foot(c), foot(d)), y));
      }
      if (!j) continue;
      for (const k of [0, last]) {
        const a = edge(k, t0), d = edge(k, t1), o = edge(k ? 0 : last, t0), floor = Math.min(foot(a), foot(d));
        faces.quad(at(a, y), at(d, y), at(d, floor), at(a, floor), riser, [2 * a[0] - o[0], y, 2 * a[1] - o[1]]);
      }
    }
    // Sloping side walls, just outside the steps.
    for (const k of [0, last]) {
      const inner = k ? last - 1 : 1, ex = top[k][0] - top[inner][0], ez = top[k][1] - top[inner][1], length = Math.hypot(ex, ez) || 1;
      const ox = ex / length * CHEEK, oz = ez / length * CHEEK;
      const a: XZ = [top[k][0], top[k][1]], b: XZ = [low[k][0], low[k][1]], ao: XZ = [a[0] + ox, a[1] + oz], bo: XZ = [b[0] + ox, b[1] + oz];
      if (flight.cheeks === 'both') {
        const cap = 0.13, fa = foot(ao), fb = foot(bo), far: Point3 = [a[0] + ox * 99, y0, a[1] + oz * 99], near: Point3 = [a[0] - ox * 99, y0, a[1] - oz * 99];
        faces.quad(at(a, y0 + cap), at(b, y1 + cap), at(bo, y1 + cap), at(ao, y0 + cap), cheek, [a[0], 99, a[1]]);
        faces.quad(at(ao, y0 + cap), at(bo, y1 + cap), at(bo, fb), at(ao, fa), cheek, far);
        faces.quad(at(a, y0 + cap), at(b, y1 + cap), at(b, fb), at(a, fa), cheek, near);
        faces.quad(at(b, y1 + cap), at(bo, y1 + cap), at(bo, fb), at(b, fb), cheek, down);
        faces.quad(at(a, y0 + cap), at(ao, y0 + cap), at(ao, fa), at(a, fa), cheek, [2 * a[0] - down[0], y0, 2 * a[1] - down[2]]);
      }
      if (flight.rails === 'both') {
        const p: XZ = [a[0] + ox / 2, a[1] + oz / 2], q: XZ = [b[0] + ox / 2, b[1] + oz / 2];
        handrail(`${id}_rail_${k}`, at(p, y0), at(q, y1), 0.28);
      }
    }
    for (let m = 1; m <= (flight.mid ?? 0); m++) {
      const t = m / ((flight.mid ?? 0) + 1);
      handrail(`${id}_midrail_${m}`, at(mix(top[0], top[last], t), y0), at(mix(low[0], low[last], t), y1), 0.28);
    }
  }

  const edges = [...FLIGHTS.flatMap(quads), ...DECKS.map(({ ring }) => ring.map(([x, z]): XZ => [x, z]))].map((ring) => convexHole(ring, 0.35));
  const onStep = (x: number, z: number, own: number) => edges.some((hole, i) => i !== own && hole.planes.every((p) => p.nx * x + p.nz * z + p.k <= 0));
  DECKS.forEach((deck, n) => {
    const ring = deck.ring.map(([x, z]): XZ => [x, z]), y = deck.y + SITE_LIFT;
    const middle: XZ = [ring.reduce((s, p) => s + p[0], 0) / 4, ring.reduce((s, p) => s + p[1], 0) / 4];
    faces.quad(at(ring[0], y), at(ring[1], y), at(ring[2], y), at(ring[3], y), tread, at(middle, 99));
    colliders.push(slab(deck.id, ring, deck.solid, y));
    deck.guards?.forEach(([a, b], i) => handrail(`${deck.id}_guard_${i}`, [a[0], y, a[1]], [b[0], y, b[1]], 0));
    if (deck.y - deck.solid < 1) faces.quad(at(ring[0], deck.solid), at(ring[1], deck.solid), at(ring[2], deck.solid), at(ring[3], deck.solid), cheek, at(middle, -999));
    ring.forEach((a, i) => {
      const b = ring[(i + 1) % 4], m = mix(a, b, 0.5), ox = m[0] - middle[0], oz = m[1] - middle[1], reach = Math.hypot(ox, oz);
      faces.quad(at(a, y), at(b, y), at(b, deck.solid), at(a, deck.solid), cheek, at([m[0] + ox, m[1] + oz], y));
      if (deck.guards) return;
      const x = m[0] + ox / reach * 0.4, z = m[1] + oz / reach * 0.4;
      if (onStep(x, z, FLIGHTS.flatMap(quads).length + n) || inBuilding(x, z) || y - sampleElevation(x, z) < 0.5) return;
      handrail(`${deck.id}_edge_${i}`, at(a, y), at(b, y), 0);
    });
  });

  const mesh = new THREE.Mesh(faces.geometry(), materials.concrete);
  mesh.name = 'marshall_steps_concrete';
  mesh.castShadow = mesh.receiveShadow = true;
  group.add(mesh, rails.mesh('marshall_step_rails', materials.rail));
  return { group, colliders };
}
