import * as THREE from 'three';
import type { ColliderBox } from '../types/world';
import { sampleElevation } from './terrain';
import stairData from './marshallStairs.json';

/**
 * Marshall College stairs. Every flight is described in marshallStairs.json by
 * its centreline nodes (world x, z and a design elevation y), and a leg list
 * (`walk`, `landing`, `stairs` with a riser count). The data comes from
 * map-agents/areas/marshall/trace/gen_marshall_stairs.mjs, which also writes the
 * matching `marshall-stair-*` corridor features into terrainSculpt.json so the
 * ground under each flight meets the upper and lower surfaces at the measured
 * elevations. Treads are walkable collider boxes, stair rails are tube + post
 * pairs on both flanks, and no tread floats: each box runs down into the graded
 * ground.
 */

export interface MarshallFlight {
  id: string;
  label: string;
  confidence: string;
  evidence: string;
  width: number;
  rails: 'both' | 'none';
  risers: number;
  riserHeight: number;
  osmPath?: string;
  nodes: Array<{ x: number; z: number; y: number }>;
  legs: Array<{ kind: 'walk' | 'landing' | 'stairs'; risers?: number }>;
}

export const MARSHALL_FLIGHTS = (stairData as { flights: unknown }).flights as MarshallFlight[];

/** OSM stair ways that these flights replace (so buildMappedStairs does not stack its own treads on them). */
export const MARSHALL_REPLACED_STAIR_PATHS = new Set(
  MARSHALL_FLIGHTS.flatMap((flight) => (flight.osmPath ? [flight.osmPath] : [])),
);

export interface MarshallStairsResult {
  group: THREE.Group;
  colliders: ColliderBox[];
  /** Centre polyline of each flight, for prop placement clearance. */
  centerlines: Array<{ id: string; points: Array<[number, number]> }>;
}

const DECK = 0.1;
/**
 * Every flight surface (treads, landings, walk decks, rails) sits this far above its design elevation.
 * The traced plazas under a flight are drawn at ground + 0.055 and walk ribbons at ground + 0.105, so a
 * deck at +0.08 stays 2.5 cm clear of both instead of z-fighting with them.
 */
const LIFT = 0.08;
/** A walk deck edge whose ground falls more than this gets a rail. */
const RAIL_DROP = 0.45;

/** True where (x, z) lies on another flight, as at a corner where two flights meet. */
function onOtherFlight(own: MarshallFlight, x: number, z: number): boolean {
  return MARSHALL_FLIGHTS.some((flight) => flight !== own && flight.nodes.slice(1).some((b, i) => {
    const a = flight.nodes[i];
    const len = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    const ux = (b.x - a.x) / len, uz = (b.z - a.z) / len;
    const along = (x - a.x) * ux + (z - a.z) * uz;
    return along >= -0.5 && along <= len + 0.5 && Math.abs((x - a.x) * uz - (z - a.z) * ux) <= flight.width / 2 + 0.5;
  }));
}

export function buildMarshallStairs(): MarshallStairsResult {
  const group = new THREE.Group();
  group.name = 'marshall_stairs';
  const colliders: ColliderBox[] = [];
  const centerlines: MarshallStairsResult['centerlines'] = [];

  const treadMat = new THREE.MeshStandardMaterial({ color: 0xc4bcab, roughness: 0.92 });
  const cheekMat = new THREE.MeshStandardMaterial({ color: 0xa9a291, roughness: 0.95 });
  const deckMat = new THREE.MeshStandardMaterial({ color: 0xcdc6b7, roughness: 0.9 });
  const railMat = new THREE.MeshStandardMaterial({ color: 0x4b5058, roughness: 0.42, metalness: 0.7 });

  const treads: THREE.Matrix4[] = [];
  const treadSources: string[] = [];
  const cheeks: THREE.Matrix4[] = [];
  const decks: THREE.Matrix4[] = [];
  const rails: THREE.Matrix4[] = [];
  const posts: THREE.Matrix4[] = [];
  const box = (list: THREE.Matrix4[], cx: number, cy: number, cz: number, sx: number, sy: number, sz: number, yaw: number, pitch = 0) =>
    list.push(new THREE.Matrix4().compose(new THREE.Vector3(cx, cy, cz),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(-pitch, yaw, 0, 'YXZ')), new THREE.Vector3(sx, sy, sz)));

  const addRail = (ax: number, az: number, ay: number, bx: number, bz: number, by: number, id: string) => {
    const run = Math.hypot(bx - ax, bz - az);
    if (run < 0.2) return;
    // Guard collider: the rail stops the player at the flight edge, in pieces short enough to follow the pitch.
    const pieces = Math.max(1, Math.ceil(run / 1.2));
    for (let k = 0; k < pieces; k++) {
      const t0 = k / pieces, t1 = (k + 1) / pieces;
      const y0 = ay + (by - ay) * t0, y1 = ay + (by - ay) * t1;
      const bottom = Math.min(y0, y1) + 0.05, top = Math.max(y0, y1) + 1.0;
      const mx = ax + (bx - ax) * (t0 + t1) / 2, mz = az + (bz - az) * (t0 + t1) / 2;
      // Where two flights meet at a dogleg the inner rail runs over the next flight's deck: no guard there.
      const own = MARSHALL_FLIGHTS.find((flight) => flight.id === id);
      if (own && onOtherFlight(own, mx, mz)) continue;
      colliders.push({ id: `${id}_rail_${colliders.length}`, cx: ax + (bx - ax) * (t0 + t1) / 2, cy: (bottom + top) / 2,
        cz: az + (bz - az) * (t0 + t1) / 2, halfW: 0.04, halfH: (top - bottom) / 2, halfD: run / pieces / 2,
        rotY: Math.atan2(bx - ax, bz - az), walkableTop: false });
    }
    const pitch = Math.atan2(by - ay, run);
    const yaw = Math.atan2(bx - ax, bz - az);
    for (const lift of [0.95, 0.5]) {
      box(rails, (ax + bx) / 2, (ay + by) / 2 + lift, (az + bz) / 2, lift > 0.9 ? 0.055 : 0.035, lift > 0.9 ? 0.055 : 0.035,
        Math.hypot(run, by - ay), yaw, pitch);
    }
    const count = Math.max(1, Math.ceil(run / 1.3));
    for (let k = 0; k <= count; k++) {
      const t = k / count;
      const x = ax + (bx - ax) * t, z = az + (bz - az) * t;
      const top = ay + (by - ay) * t + 0.95;
      const base = Math.min(sampleElevation(x, z), top - 0.4) - 0.05;
      posts.push(new THREE.Matrix4().compose(new THREE.Vector3(x, (base + top) / 2, z), new THREE.Quaternion(),
        new THREE.Vector3(0.045, top - base, 0.045)));
    }
  };

  for (const flight of MARSHALL_FLIGHTS) {
    centerlines.push({ id: flight.id, points: flight.nodes.map(({ x, z }) => [x, z] as [number, number]) });
    const half = flight.width / 2;
    flight.legs.forEach((leg, i) => {
      const a = flight.nodes[i];
      const b = flight.nodes[i + 1];
      const dx = b.x - a.x, dz = b.z - a.z;
      const len = Math.hypot(dx, dz);
      if (len < 0.05) return;
      const ux = dx / len, uz = dz / len;
      const yaw = Math.atan2(dx, dz);
      const nx = uz, nz = -ux; // left-hand normal in the xz plane
      if (leg.kind === 'stairs') {
        const risers = leg.risers ?? 2;
        const steps = Math.max(1, risers - 1);
        const depth = len / steps;
        const rise = (a.y - b.y) / risers;
        for (let k = 1; k <= steps; k++) {
          const s = (k - 0.5) * depth;
          const cx = a.x + ux * s, cz = a.z + uz * s;
          const top = a.y - rise * k + LIFT;
          const floor = Math.min(sampleElevation(cx, cz), top - 0.12) - 0.1;
          const h = top - floor;
          colliders.push({ id: `${flight.id}_tread_${i}_${k}`, cx, cy: top - h / 2, cz, halfW: half, halfH: h / 2, halfD: depth / 2,
            rotY: yaw, walkableTop: true });
          box(treads, cx, top - h / 2, cz, flight.width, h, depth + 0.006, yaw);
          treadSources.push(`${flight.id}/tread-${i}-${k}`);
          for (const side of [-1, 1]) box(cheeks, cx + nx * side * (half + 0.09), top - h / 2 + 0.09, cz + nz * side * (half + 0.09), 0.18, h + 0.18, depth + 0.006, yaw);
        }
        if (flight.rails === 'both') {
          for (const side of [-1, 1]) {
            const o = side * (half + 0.12);
            // Rail is level with the top landing at the first tread and with the bottom landing at the last.
            addRail(a.x + nx * o - ux * 0.3, a.z + nz * o - uz * 0.3, a.y + LIFT, b.x + nx * o + ux * 0.3, b.z + nz * o + uz * 0.3, b.y + LIFT, flight.id);
          }
        }
        return;
      }
      // walk / landing: a level slab, or a gently pitched ramp when the nodes differ in height.
      const slope = (b.y - a.y) / len;
      const midTop = (a.y + b.y) / 2 + LIFT;
      colliders.push({ id: `${flight.id}_${leg.kind}_${i}`, cx: (a.x + b.x) / 2, cy: midTop - DECK, cz: (a.z + b.z) / 2, halfW: half, halfH: DECK, halfD: len / 2,
        rotY: yaw, walkableTop: true, ...(Math.abs(slope) > 0.002 ? { rampSlopeZ: slope } : {}) });
      box(decks, (a.x + b.x) / 2, midTop - DECK, (a.z + b.z) / 2, flight.width, DECK * 2, len + 0.004, yaw, Math.atan(slope));
      if (leg.kind === 'landing' && flight.rails === 'both') {
        for (const side of [-1, 1]) {
          const o = side * (half + 0.12);
          addRail(a.x + nx * o, a.z + nz * o, a.y + LIFT, b.x + nx * o, b.z + nz * o, b.y + LIFT, flight.id);
        }
      } else if (leg.kind === 'walk') {
        // A walk deck on a bank: rail each side where the ground just beyond the edge falls more
        // than RAIL_DROP below the deck (the top decks at OceanView sit up to 1.3 m above the slope).
        const steps = Math.max(2, Math.ceil(len / 0.5));
        for (const side of [-1, 1]) {
          const o = side * (half + 0.12);
          let start = -1;
          for (let k = 0; k <= steps + 1; k++) {
            const t = k / steps;
            const deckY = a.y + (b.y - a.y) * t + LIFT;
            const sx = a.x + ux * len * t + nx * side * (half + 0.6), sz = a.z + uz * len * t + nz * side * (half + 0.6);
            const drop = k <= steps && deckY - sampleElevation(sx, sz) > RAIL_DROP && !onOtherFlight(flight, sx, sz);
            if (drop && start < 0) start = k;
            if (!drop && start >= 0) {
              const t0 = Math.max(0, (start - 1) / steps), t1 = Math.min(1, k / steps);
              addRail(a.x + ux * len * t0 + nx * o, a.z + uz * len * t0 + nz * o, a.y + (b.y - a.y) * t0 + LIFT,
                a.x + ux * len * t1 + nx * o, a.z + uz * len * t1 + nz * o, a.y + (b.y - a.y) * t1 + LIFT, flight.id);
              start = -1;
            }
          }
        }
      }
    });
  }

  const unit = new THREE.BoxGeometry(1, 1, 1);
  const cyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 6);
  const emit = (name: string, geo: THREE.BufferGeometry, mat: THREE.Material, list: THREE.Matrix4[], cast = true) => {
    if (!list.length) return;
    const mesh = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((m, i) => mesh.setMatrixAt(i, m));
    mesh.name = name;
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    group.add(mesh);
  };
  emit('marshall_stair_treads', unit, treadMat, treads);
  // Provenance: `marshallStairs.json#<flight>/tread-<leg>-<step>` per tread instance and collider.
  group.traverse((object) => { object.userData.source = 'marshallStairs.json'; });
  const treadMesh = group.getObjectByName('marshall_stair_treads');
  if (treadMesh) treadMesh.userData.instanceSources = treadSources;
  for (const collider of colliders) {
    const flight = MARSHALL_FLIGHTS.find(({ id }) => collider.id.startsWith(`${id}_`));
    collider.source = `marshallStairs.json#${flight ? `${flight.id}/${collider.id.slice(flight.id.length + 1)}` : collider.id}`;
  }
  emit('marshall_stair_cheeks', unit, cheekMat, cheeks);
  emit('marshall_stair_decks', unit, deckMat, decks, false);
  emit('marshall_stair_rails', unit, railMat, rails);
  emit('marshall_stair_rail_posts', cyl, railMat, posts);
  return { group, colliders, centerlines };
}

type ClipPlane = { nx: number; nz: number; k: number }; // inside where nx * x + nz * z + k <= 0
const FLIGHT_CLIP = MARSHALL_FLIGHTS.flatMap(({ nodes, width, legs }) => nodes.slice(1).map((b, i) => {
  const a = nodes[i];
  const len = Math.hypot(b.x - a.x, b.z - a.z) || 1;
  // Stair legs: out to the cheek faces (half + 0.18). Walk and landing decks: just inside the deck
  // edge, so the surface tucks under the deck instead of leaving a strip of bare ground beside it.
  const ux = (b.x - a.x) / len, uz = (b.z - a.z) / len, half = width / 2 + (legs[i]?.kind === 'stairs' ? 0.15 : -0.03);
  const along = a.x * ux + a.z * uz, across = a.x * uz - a.z * ux;
  const planes: ClipPlane[] = [
    { nx: -ux, nz: -uz, k: along - 0.05 }, { nx: ux, nz: uz, k: -(along + len + 0.05) },
    { nx: -uz, nz: ux, k: across - half }, { nx: uz, nz: -ux, k: -(across + half) },
  ];
  return { cx: (a.x + b.x) / 2, cz: (a.z + b.z) / 2, r: len / 2 + half + 0.1, planes };
}));

/**
 * Removes the parts of a ground-draped surface (walk ribbon, traced plaza) that lie on a Marshall
 * flight, out to the stair cheeks. The flight's own decks and treads are the surface there; a second
 * surface on the graded corridor z-fought with the decks or cut through the treads. Returns a
 * non-indexed geometry; position and uv are interpolated on the cut edges. Geometry that does not
 * touch a flight is returned unchanged.
 */
export function clipOutsideMarshallFlights(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  geometry.computeBoundingBox();
  const box = geometry.boundingBox;
  if (!box || !FLIGHT_CLIP.some(({ cx, cz, r }) => cx + r > box.min.x && cx - r < box.max.x && cz + r > box.min.z && cz - r < box.max.z)) {
    return geometry;
  }
  const source = geometry.index ? geometry.toNonIndexed() : geometry;
  // Every per-vertex attribute except normals is interpolated along cut edges; normals are recomputed.
  const names = Object.keys(source.attributes).filter((name) => name !== 'normal');
  const attributes = names.map((name) => source.getAttribute(name));
  const position = source.getAttribute('position');
  const output = attributes.map(() => [] as number[]);
  type V = number[][]; // one value array per attribute; V[0] is position
  const lerpV = (p: V, q: V, t: number): V => p.map((values, a) => values.map((value, c) => value + (q[a][c] - value) * t));
  const clip = (poly: V[], { nx, nz, k }: ClipPlane, keepInside: boolean): V[] => {
    const out: V[] = [];
    const side = (p: V) => (nx * p[0][0] + nz * p[0][2] + k) * (keepInside ? 1 : -1);
    poly.forEach((p, i) => {
      const q = poly[(i + 1) % poly.length];
      const sp = side(p), sq = side(q);
      if (sp <= 0) out.push(p);
      if ((sp < 0 && sq > 0) || (sp > 0 && sq < 0)) out.push(lerpV(p, q, sp / (sp - sq)));
    });
    return out;
  };
  const positionIndex = names.indexOf('position');
  for (let i = 0; i + 2 < position.count; i += 3) {
    const tri: V[] = [0, 1, 2].map((j) => {
      const values = attributes.map((attribute) => Array.from({ length: attribute.itemSize }, (_, c) => attribute.getComponent(i + j, c)));
      return [values[positionIndex], ...values.filter((_, a) => a !== positionIndex)];
    });
    let pieces = [tri];
    for (const leg of FLIGHT_CLIP) {
      if (!tri.some((p) => Math.hypot(p[0][0] - leg.cx, p[0][2] - leg.cz) < leg.r + 1.5)) continue;
      pieces = pieces.flatMap((poly) => leg.planes.map((plane, n) => {
        let piece = clip(poly, plane, false);
        for (let j = 0; j < n && piece.length >= 3; j++) piece = clip(piece, leg.planes[j], true);
        return piece;
      }).filter((piece) => piece.length >= 3));
    }
    for (const piece of pieces) {
      for (let j = 1; j + 1 < piece.length; j++) {
        for (const p of [piece[0], piece[j], piece[j + 1]]) {
          const ordered = [...p.slice(1)];
          ordered.splice(positionIndex, 0, p[0]);
          ordered.forEach((values, a) => output[a].push(...values));
        }
      }
    }
  }
  const result = new THREE.BufferGeometry();
  names.forEach((name, a) => result.setAttribute(name, new THREE.Float32BufferAttribute(output[a], attributes[a].itemSize)));
  result.computeVertexNormals();
  return result;
}
