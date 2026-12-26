/** The Blue Line viaduct as built: box girder, rails on concrete plinths, guard rails, wires and piers. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { makeSurfaceProcedural } from '../engine/proceduralSurface';
import type { ColliderBox } from '../types/world';
import {
  alongBlueLine, BLUE_LINE_TRACK_CENTER_M, BLUE_LINE_TRACK_OFFSETS_M, blueLineTrack, sampleBlueLine, TROLLEY_STATIONS, type TrackPoint,
} from './blueLineAlignment';
import { geoToWorld } from './projection';
import { roadNetwork } from './roadNetwork';
import { sampleElevation } from './terrain';

/** Contact wire above the rail. The pantographs reach to here. */
export const WIRE_M = 5.0;
const CHUNK = 96;
/** Deck surface below the rail tops. */
export const DECK_M = -0.42;
const HALF = 4.95;

type Section = ReadonlyArray<readonly [side: number, up: number]>;
/** Outlines run clockwise as seen looking towards UTC, so faces point outwards. */
const box = (u: number, v: number, w: number, h: number): Section => [[u - w / 2, v + h], [u + w / 2, v + h], [u + w / 2, v], [u - w / 2, v]];
const GIRDER: Section = [
  [-HALF, 0.16], [-HALF + 0.24, 0.16], [-HALF + 0.27, DECK_M], [HALF - 0.27, DECK_M], [HALF - 0.24, 0.16], [HALF, 0.16],
  [HALF, -0.72], [2.5, -1.02], [2.05, -2.05], [-2.05, -2.05], [-2.5, -1.02], [-HALF, -0.72],
];
/** Between the platforms the deck stops short of their edges. */
const STATION_GIRDER: Section = [[-3.56, DECK_M], [3.56, DECK_M], [3.56, -0.8], [2.5, -1.02], [2.05, -2.05], [-2.05, -2.05], [-2.5, -1.02], [-3.56, -0.8]];

/** Fewer cuts on straight track, and none longer than 12 m. */
function cuts(from: number, to: number): number[] {
  const out = [from];
  let turn = 0, last = sampleBlueLine(from);
  for (let s = from + 3; s < to - 1; s += 3) {
    const p = sampleBlueLine(s);
    turn += Math.abs(p.tx * last.tz - p.tz * last.tx) + Math.abs((p.y - last.y) / 3 - (sampleBlueLine(s + 3).y - p.y) / 3);
    last = p;
    if (turn > 0.03 || s - out[out.length - 1] >= 12) { out.push(s); turn = 0; }
  }
  return [...out, to];
}

class Sweep {
  private readonly positions: number[] = [];
  private readonly normals: number[] = [];

  add(section: Section, points: readonly TrackPoint[], lift: (i: number) => number = () => 0, closed = true): void {
    const at = (p: TrackPoint, i: number, [u, v]: readonly [number, number]) => [p.x - p.tz * u, p.y + v + lift(i), p.z + p.tx * u];
    const last = closed ? section.length : section.length - 1;
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1], b = points[i];
      for (let e = 0; e < last; e++) {
        const m = section[e], n = section[(e + 1) % section.length];
        const du = n[0] - m[0], dv = n[1] - m[1], length = Math.hypot(du, dv);
        // Outward of a clockwise outline.
        const nu = -dv / length, nv = du / length;
        const normal = (p: TrackPoint) => [-p.tz * nu, nv, p.tx * nu];
        const A = at(a, i - 1, m), B = at(a, i - 1, n), C = at(b, i, n), D = at(b, i, m), na = normal(a), nb = normal(b);
        this.positions.push(...A, ...B, ...C, ...A, ...C, ...D);
        this.normals.push(...na, ...na, ...nb, ...na, ...nb, ...nb);
      }
    }
  }

  build(): THREE.BufferGeometry {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(this.normals, 3));
    return geometry;
  }
}

function plain(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  flat.deleteAttribute('uv');
  return flat;
}

export function buildGuideway(): { group: THREE.Group; colliders: ColliderBox[] } {
  const group = new THREE.Group(), colliders: ColliderBox[] = [];
  group.name = 'blue_line_guideway';
  const concrete = makeSurfaceProcedural(new THREE.MeshStandardMaterial({ color: 0xbdb8ac, roughness: 0.9 }), 'hard');
  const plinth = makeSurfaceProcedural(new THREE.MeshStandardMaterial({ color: 0xa9a498, roughness: 0.92 }), 'hard');
  const rust = new THREE.MeshStandardMaterial({ color: 0x4c3429, roughness: 0.75, metalness: 0.3 });
  const worn = new THREE.MeshStandardMaterial({ color: 0xb4afa8, roughness: 0.28, metalness: 0.85 });
  const galvanised = new THREE.MeshStandardMaterial({ color: 0x99a0a3, roughness: 0.48, metalness: 0.55 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x24262a, roughness: 0.6, metalness: 0.4 });

  const track = blueLineTrack(), length = track[track.length - 1].s;
  const stations = TROLLEY_STATIONS.map(({ coord, platformHalfLength }) => {
    const at = geoToWorld(coord), s = alongBlueLine(at.x, at.z);
    return { from: s - platformHalfLength, to: s + platformHalfLength };
  });
  const inStation = (s: number, room = 0) => stations.some(({ from, to }) => s > from - room && s < to + room);
  const breaks = [...new Set([0, length, ...stations.flatMap(({ from, to }) => [from, to]),
    ...Array.from({ length: Math.floor(length / CHUNK) }, (_, i) => (i + 1) * CHUNK)])].sort((a, b) => a - b);

  // Poles stand between the tracks. The first ones frame each station.
  const poles: number[] = [];
  const anchors = [0, ...stations.flatMap(({ from, to }) => [from - 3.5, (from + to) / 2 - 12, (from + to) / 2 + 12, to + 3.5]), length].sort((a, b) => a - b);
  for (let i = 1; i < anchors.length; i++) {
    const a = anchors[i - 1], b = anchors[i], n = Math.max(1, Math.round((b - a) / 42));
    for (let k = 0; k < n; k++) poles.push(a + (b - a) * (k + 0.5 * Number(a === 0)) / n);
  }

  const add = (geometry: THREE.BufferGeometry, material: THREE.Material, name: string, shadow = true) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = name;
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    group.add(mesh);
  };

  const clipGeometry = mergeGeometries([plain(new THREE.BoxGeometry(0.34, 0.03, 0.2).translate(0, -0.165, 0)),
    ...[-0.11, 0.11].map((x) => plain(new THREE.BoxGeometry(0.075, 0.05, 0.1).translate(x, -0.135, 0)))])!;
  const placed = new THREE.Object3D();
  placed.rotation.order = 'YXZ';

  for (let c = 1; c < breaks.length; c++) {
    const from = breaks[c - 1], to = breaks[c];
    if (to - from < 0.5) continue;
    const station = inStation((from + to) / 2), points = cuts(from, to).map((s) => sampleBlueLine(s));
    const deck = new Sweep(), beds = new Sweep(), rails = new Sweep(), heads = new Sweep(), guard = new Sweep(), wires = new Sweep();
    deck.add(station ? STATION_GIRDER : GIRDER, points);
    for (const u of BLUE_LINE_TRACK_OFFSETS_M) {
      beds.add([[u - 0.27, DECK_M], [u - 0.23, -0.18], [u + 0.23, -0.18], [u + 0.27, DECK_M]], points, undefined, false);
      rails.add([[u - 0.075, -0.18], [u - 0.02, -0.12], [u - 0.036, -0.012], [u + 0.036, -0.012], [u + 0.02, -0.12], [u + 0.075, -0.18]], points, undefined, false);
      heads.add([[u - 0.032, 0], [u + 0.032, 0]], points, undefined, false);
    }
    if (!station) {
      for (const side of [-1, 1]) for (const [v, r] of [[0.42, 0.035], [0.7, 0.035], [1.02, 0.06]]) guard.add(box(side * (HALF - 0.12), v, r, r), points);
      const posts: THREE.BufferGeometry[] = [];
      for (let s = from + 1.2; s < to; s += 2.4) {
        const p = sampleBlueLine(s), yaw = Math.atan2(p.tx, p.tz);
        for (const side of [-1, 1]) posts.push(plain(new THREE.BoxGeometry(0.06, 0.9, 0.08).rotateY(yaw).translate(p.x - p.tz * side * (HALF - 0.12), p.y + 0.6, p.z + p.tx * side * (HALF - 0.12))));
      }
      add(mergeGeometries([guard.build(), ...posts])!, galvanised, 'guideway_guard');
    }
    // The carrying wire sags between poles and holds the contact wire level.
    const hang = cuts(from, to).flatMap((s, i, all) => i ? [(s + all[i - 1]) / 2, s] : [s]);
    const hung = hang.map((s) => sampleBlueLine(s));
    const sag = (i: number) => {
      const k = poles.findIndex((p) => p > hang[i]);
      if (k <= 0) return 0.45;
      const t = (hang[i] - poles[k - 1]) / (poles[k] - poles[k - 1]);
      return 0.95 - 3 * t * (1 - t) * Math.min(1, (poles[k] - poles[k - 1]) / 42) * 0.85;
    };
    for (const u of [-BLUE_LINE_TRACK_CENTER_M, BLUE_LINE_TRACK_CENTER_M]) {
      wires.add([[u - 0.011, WIRE_M], [u, WIRE_M + 0.02], [u + 0.011, WIRE_M]], hung);
      wires.add([[u - 0.011, WIRE_M], [u, WIRE_M + 0.02], [u + 0.011, WIRE_M]], hung, sag);
    }
    add(deck.build(), concrete, 'guideway_deck');
    add(beds.build(), plinth, 'guideway_plinths', false);
    add(rails.build(), rust, 'guideway_rails', false);
    add(heads.build(), worn, 'guideway_railheads', false);
    add(wires.build(), dark, 'guideway_wires', false);

    // Rail clips show from the platforms and from a passing train, and nowhere else.
    const clips: THREE.Matrix4[] = [], middle = sampleBlueLine((from + to) / 2);
    for (let s = from + 0.36; s < to; s += 0.72) {
      const p = sampleBlueLine(s);
      for (const u of BLUE_LINE_TRACK_OFFSETS_M) {
        placed.position.set(p.x - p.tz * u - middle.x, p.y - middle.y, p.z + p.tx * u - middle.z);
        placed.rotation.y = Math.atan2(p.tx, p.tz);
        placed.updateMatrix();
        clips.push(placed.matrix.clone());
      }
    }
    const near = new THREE.InstancedMesh(clipGeometry, dark, clips.length);
    clips.forEach((matrix, i) => near.setMatrixAt(i, matrix));
    near.receiveShadow = true;
    const detail = new THREE.LOD();
    detail.name = 'guideway_clips';
    detail.position.set(middle.x, middle.y, middle.z);
    detail.addLevel(near, 0).addLevel(new THREE.Object3D(), 100);
    detail.userData.moves = true;
    group.add(detail);
  }

  const tubes = new Map<number, THREE.BufferGeometry[]>();
  for (const s of poles) {
    const p = sampleBlueLine(s), yaw = Math.atan2(p.tx, p.tz), parts: THREE.BufferGeometry[] = [
      new THREE.CylinderGeometry(0.1, 0.15, 7.1, 8).translate(0, 3.2, 0),
      new THREE.CylinderGeometry(0.24, 0.24, 0.05, 8).translate(0, -0.05, 0),
    ];
    for (const side of [-1, 1]) {
      const bar = (a: [number, number], b: [number, number], r: number) => {
        const run = side * (b[0] - a[0]), rise = b[1] - a[1];
        parts.push(new THREE.CylinderGeometry(r, r, Math.hypot(run, rise), 5).rotateZ(-Math.atan2(run, rise)).translate(side * (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0));
      };
      bar([0, WIRE_M + 0.95], [BLUE_LINE_TRACK_CENTER_M + 0.5, WIRE_M + 0.95], 0.035);
      bar([0, WIRE_M + 1.75], [BLUE_LINE_TRACK_CENTER_M, WIRE_M + 0.98], 0.025);
      bar([0, WIRE_M + 0.42], [BLUE_LINE_TRACK_CENTER_M + 0.45, WIRE_M + 0.3], 0.028);
      bar([BLUE_LINE_TRACK_CENTER_M + 0.45, WIRE_M + 0.3], [BLUE_LINE_TRACK_CENTER_M, WIRE_M + 0.03], 0.018);
      for (const x of [0.32, BLUE_LINE_TRACK_CENTER_M]) parts.push(new THREE.CylinderGeometry(0.06, 0.06, 0.2, 6).rotateZ(Math.PI / 2).translate(side * x, WIRE_M + 0.95, 0));
    }
    // A plinth between the tracks, except where the platform fence has its own kerb.
    parts.push(new THREE.BoxGeometry(0.7, 0.5, 0.9).translate(0, DECK_M + 0.22, 0));
    const key = Math.floor(s / CHUNK), list = tubes.get(key) ?? [];
    tubes.set(key, list);
    for (const part of parts) list.push(plain(part.rotateY(yaw).translate(p.x, p.y, p.z)));
  }
  for (const list of tubes.values()) add(mergeGeometries(list)!, galvanised, 'guideway_poles');

  // Piers keep out of the streets they cross.
  const roads = roadNetwork(), piers: THREE.BufferGeometry[] = [];
  const clear = (s: number) => {
    const p = sampleBlueLine(s);
    return !roads?.near(p.x, p.z, 16).some(({ road, distance }) => distance < road.half + 1.7);
  };
  for (let s = 16; s < length - 8; s += 31) {
    if (inStation(s, 4)) continue;
    const shift = [0, 3, -3, 6, -6, 9, -9, 12, -12, 15, -15].find((d) => clear(s + d) && !inStation(s + d, 3));
    if (shift === undefined) continue;
    const p = sampleBlueLine(s + shift), ground = sampleElevation(p.x, p.z), top = p.y - 2.04, foot = ground - 1.2, yaw = Math.atan2(p.tx, p.tz);
    if (top - ground < 0.5) continue;
    const cap = Math.min(1.7, top - ground);
    // Rounded column that flares to the width of the girder.
    piers.push(plain(new THREE.CylinderGeometry(0.98, 0.98, top - cap - foot, 14, 1, true).scale(1.05, 1, 0.8).rotateY(yaw).translate(p.x, (foot + top - cap) / 2, p.z)));
    piers.push(plain(new THREE.CylinderGeometry(2.02, 1.03, cap, 14, 3, true).scale(1, 1, 0.76).rotateY(yaw).translate(p.x, top - cap / 2, p.z)));
    colliders.push({ id: `viaduct_pier_${Math.round(s)}`, cx: p.x, cy: (foot + top) / 2, cz: p.z, halfW: 1, halfH: (top - foot) / 2, halfD: 0.8, rotY: yaw, walkableTop: false, tag: 'trolley_viaduct_pier' });
  }
  for (let i = 0; i < piers.length; i += 8) add(mergeGeometries(piers.slice(i, i + 8))!, concrete, 'guideway_piers');
  return { group, colliders };
}
