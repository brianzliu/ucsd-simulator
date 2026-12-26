import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PartKit } from '../propKit';
import type { Flight } from './flights';

/** Morph slots of a canopy: lying on the grass, and the trailing edge pulled down on either side. */
export const LIMP = 0, BRAKE_LEFT = 1, BRAKE_RIGHT = 2;

type Colors = Flight['colors'];
type Pattern = Flight['pattern'];
type Point = [x: number, y: number, z: number];

const SOLO = { span: 11.2, chord: 2.75, cells: 33, height: 7 };
const TANDEM = { span: 13.6, chord: 3.15, cells: 39, height: 7.9 };
/** Half the angle of the arc the canopy bends through. */
const ARC = 1.02;

/** Which of the three colours a cell takes. `u` runs from -1 at one tip to 1 at the other, `c` from nose to tail. */
function paint(pattern: Pattern, u: number, c: number, top: boolean): number {
  const a = Math.abs(u);
  if (!top) return pattern === 'bars' ? (Math.floor(a * 6.5) % 2 ? 1 : 0) : a > 0.72 ? 2 : pattern === 'tips' ? 0 : 1;
  switch (pattern) {
    case 'chevron': return c > 0.28 + a * 0.55 && c < 0.52 + a * 0.62 ? 1 : a > 0.8 ? 2 : 0;
    case 'tips': return a > 0.78 ? 1 : a > 0.62 ? 2 : c < 0.16 ? 1 : 0;
    case 'bars': return a > 0.86 ? 2 : Math.floor(a * 6.5) % 2 ? 1 : 0;
    case 'sweep': return u + c * 0.45 > 0.42 ? 1 : u + c * 0.45 > 0.26 ? 2 : 0;
    case 'panel': return a < 0.2 ? 1 : a > 0.68 && c > 0.45 ? 2 : 0;
  }
}

/** Ram-air wing with open cells at the nose, in the frame of its hang point: +Y to the canopy, +Z ahead, +X to the left. */
function canopyGeometry(size: typeof SOLO, colors: Colors, pattern: Pattern): THREE.BufferGeometry {
  const { span, chord, cells, height } = size, SUB = 3, radius = span / 2 / ARC;
  // Down the nose and back along the underside, so one strip closes the whole section.
  const TOP = [0, 0.02, 0.07, 0.16, 0.3, 0.48, 0.68, 0.86, 1], profile = [...TOP.map((c) => [c, 1]), ...TOP.map((c) => [1 - c, 0])];
  const camber = (c: number): number => 0.60 * (0.2969 * Math.sqrt(c) - 0.126 * c - 0.3516 * c * c + 0.2843 * c ** 3 - 0.1036 * c ** 4) / 0.2 * 0.17;
  const columns = cells * SUB + 1, rows = profile.length;
  const flown: number[] = [], limp: number[] = [], left: number[] = [], right: number[] = [], index: number[] = [];
  const palette = [...colors, 0x15171b].map((hex) => new THREE.Color(hex));
  for (let i = 0; i < columns; i++) {
    const u = i / (columns - 1) * 2 - 1, angle = u * ARC, wide = chord * Math.sqrt(1 - (0.9 * u) ** 2) * 1.0;
    // Fabric bulges between the ribs.
    const puff = Math.sin(i % SUB / SUB * Math.PI) * 0.075 * (1 - 0.4 * Math.abs(u));
    for (const [c, top] of profile) {
      const body = wide * camber(c), lift = top ? body + puff * Math.sin(Math.min(1, c * 5) * Math.PI / 2) * (1 - c * 0.6) : -body * 0.32 - puff * 0.5 * (1 - c);
      const r = radius + lift, z = wide * (0.36 - c) - 0.25 * u * u;
      const p: Point = [Math.sin(angle) * r, height + (Math.cos(angle) * r - radius), z];
      flown.push(...p);
      // On the grass the canopy lies on its back: noses far from the pilot, folds running with the chord.
      const fold = Math.sin(i * 0.9 + Math.sin(c * 5 + i * 0.21) * 1.7) * 0.5 + 0.5, ruck = Math.sin(i * 0.37 + c * 7.3) * 0.5 + 0.5;
      const flat: Point = [u * span * 0.46 + Math.sin(c * 6 + i) * 0.05, height - 0.7 + wide * (0.5 - c) * 0.92 + Math.sin(i * 0.23) * 0.22 - u * u * 0.9,
        -1.06 + (top ? 0.03 : 0.07) + 0.13 * fold * (1 - Math.abs(c - 0.5)) + 0.10 * ruck];
      limp.push(flat[0] - p[0], flat[1] - p[1], flat[2] - p[2]);
      const pull = -0.55 * Math.max(0, (c - 0.62) / 0.38) ** 1.4 * wide / chord;
      left.push(0, u > 0 ? pull * Math.sin(Math.min(1, u * 2.2) * Math.PI / 2) : 0, 0);
      right.push(0, u < 0 ? pull * Math.sin(Math.min(1, -u * 2.2) * Math.PI / 2) : 0, 0);
    }
  }
  // Corners are shared by every face of one colour around them, so a canopy keeps about a fifth of its loose corners.
  const corners: number[] = [], tones: number[] = [], painted: number[] = [], seen = new Map<number, number>();
  for (let i = 0; i + 1 < columns; i++) for (let j = 0; j + 1 < rows; j++) {
    const a = i * rows + j, b = a + rows;
    index.push(a, a + 1, b, b, a + 1, b + 1);
    const cell = (Math.floor(i / SUB) + 0.5) / cells * 2 - 1, c = (profile[j][0] + profile[j + 1][0]) / 2, top = profile[j][1] === 1 && profile[j + 1][1] === 1;
    // Cell mouths gape on the underside of the nose, except in the closed tips.
    const color = !top && c < 0.05 && Math.abs(cell) < 0.9 ? 3 : paint(pattern, cell, c, top);
    for (let k = index.length - 6; k < index.length; k++) {
      const key = index[k] * palette.length + color;
      let corner = seen.get(key);
      if (corner === undefined) { seen.set(key, (corner = corners.length)); corners.push(index[k]); tones.push(color); }
      painted.push(corner);
    }
  }
  const shape = (delta?: number[]): { position: ArrayLike<number>; normal: ArrayLike<number> } => {
    const whole = new THREE.BufferGeometry();
    whole.setAttribute('position', new THREE.Float32BufferAttribute(delta ? flown.map((v, i) => v + delta[i]) : flown, 3));
    whole.setIndex(index);
    whole.computeVertexNormals();
    return { position: whole.getAttribute('position').array, normal: whole.getAttribute('normal').array };
  };
  const pick = (from: ArrayLike<number>, less?: ArrayLike<number>): THREE.BufferAttribute => {
    const out = new Float32Array(corners.length * 3);
    corners.forEach((v, i) => { for (let k = 0; k < 3; k++) out[i * 3 + k] = from[v * 3 + k] - (less ? less[v * 3 + k] : 0); });
    return new THREE.BufferAttribute(out, 3);
  };
  const base = shape(), targets = [limp, left, right].map((delta) => shape(delta)), geometry = new THREE.BufferGeometry();
  geometry.setIndex(painted);
  geometry.setAttribute('position', pick(base.position));
  geometry.setAttribute('normal', pick(base.normal));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(tones.flatMap((k) => palette[k].toArray()), 3));
  geometry.morphAttributes.position = targets.map(({ position }) => pick(position, base.position));
  geometry.morphAttributes.normal = targets.map(({ normal }) => pick(normal, base.normal));
  geometry.morphTargetsRelative = true;
  // Large enough for the canopy lying downwind as well as overhead.
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 4.5, 0), 10);
  return geometry;
}

/** Suspension lines from two risers, splitting on the way up. */
function lineGeometry({ span, chord, height }: typeof SOLO): THREE.BufferGeometry {
  const radius = span / 2 / ARC, flown: number[] = [], limp: number[] = [];
  const add = (a: Point, b: Point, la: Point, lb: Point): void => {
    flown.push(...a, ...b);
    limp.push(la[0] - a[0], la[1] - a[1], la[2] - a[2], lb[0] - b[0], lb[1] - b[1], lb[2] - b[2]);
  };
  for (const side of [1, -1]) for (const [row, c] of [0.12, 0.4, 0.68].entries()) for (let k = 0; k < 4; k++) {
    const riser: Point = [side * 0.23, 0.42, 0.05 - row * 0.05], u = side * (0.1 + k * 0.25);
    const hook = (v: number): Point => { const w = chord * Math.sqrt(1 - (0.9 * v) ** 2); return [Math.sin(v * ARC) * radius, height + (Math.cos(v * ARC) - 1) * radius - 0.06, w * (0.36 - c) - 0.25 * v * v]; };
    const lying = (v: number): Point => [v * span * 0.46, height - 0.7 + chord * (0.5 - c) * 0.8 - v * v * 0.9, -0.98];
    const h = hook(u), l = lying(u), at = 0.62;
    const fork: Point = [riser[0] + (h[0] - riser[0]) * at, riser[1] + (h[1] - riser[1]) * at, riser[2] + (h[2] - riser[2]) * at];
    const lyingFork: Point = [riser[0] + (l[0] - riser[0]) * at, 4.3, -1.03];
    add(riser, fork, riser, lyingFork);
    for (const v of [u - 0.075, u + 0.075]) add(fork, hook(v), lyingFork, lying(v));
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(flown, 3));
  geometry.morphAttributes.position = [new THREE.Float32BufferAttribute(limp, 3)];
  geometry.morphTargetsRelative = true;
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 4.5, 0), 10);
  return geometry;
}

/** Delta wing with its control frame, king post and prone pilot, hung from the same kind of point. */
function deltaGeometry([main, second, accent]: Colors): THREE.BufferGeometry {
  const sail: number[] = [], tone: number[] = [], NOSE: Point = [0, 1.15, 1.9], STATIONS = 9;
  const palette = [main, second, accent].map((hex) => new THREE.Color(hex));
  const edge = (u: number): [Point, Point] => {
    const a = Math.abs(u), x = u * 4.9, front: Point = [x, NOSE[1] + a * 0.42, NOSE[2] - a * 2.9];
    // Washout lifts the trailing edge towards the tips, and battens scallop it.
    return [front, [x * 0.985, NOSE[1] + 0.05 + a * a * 0.75, NOSE[2] - 2.25 - a * 1.25 - 0.5 * a * (1 - a)]];
  };
  for (const way of [1, -1]) for (let i = 0; i < STATIONS; i++) for (let j = 0; j < 4; j++) {
    const corner = (s: number, c: number): Point => {
      const [f, b] = edge(way * s / STATIONS), billow = 0.2 * Math.sin(c / 4 * Math.PI) * (0.4 + s / STATIONS * 0.6);
      return [f[0] + (b[0] - f[0]) * c / 4, f[1] + (b[1] - f[1]) * c / 4 + billow, f[2] + (b[2] - f[2]) * c / 4];
    };
    const quad = [corner(i, j), corner(i + 1, j), corner(i + 1, j + 1), corner(i, j + 1)];
    const color = palette[j === 0 ? 2 : i >= 5 ? 1 : 0];
    for (const k of [0, 1, 2, 0, 2, 3]) { sail.push(...quad[k]); tone.push(color.r, color.g, color.b); }
  }
  const wing = new THREE.BufferGeometry();
  wing.setAttribute('position', new THREE.Float32BufferAttribute(sail, 3));
  wing.setAttribute('color', new THREE.Float32BufferAttribute(tone, 3));
  wing.computeVertexNormals();
  const TUBE = 0x9aa0a5, DARK = 0x23262c, bar = -0.55, keel = 1.2, apex: Point = [0, keel, 0.35], king: Point = [0, keel + 1.0, 0.25];
  const kit = new PartKit().tube([[0, NOSE[1], NOSE[2]], [0, keel + 0.05, -1.7]], 0.025, TUBE, 1, 5, true)
    .tube([apex, [0.72, bar, 0.55]], 0.02, TUBE, 1, 5, true).tube([apex, [-0.72, bar, 0.55]], 0.02, TUBE, 1, 5, true)
    .tube([[0.72, bar, 0.55], [-0.72, bar, 0.55]], 0.02, DARK, 1, 5, true).tube([[0, keel, 0.25], king], 0.018, TUBE, 1, 5, true);
  for (const s of [1, -1]) {
    kit.tube([[s * 4.8, 1.55, -0.95], [0, NOSE[1], NOSE[2]]], 0.028, TUBE, 1, 5, true).tube([king, [s * 3, 1.42, 0.1]], 0.006, DARK, 1, 3, true)
      .tube([[s * 0.72, bar, 0.55], [s * 3, 1.38, 0.1]], 0.006, DARK, 1, 3, true)
      .tube([[s * 0.2, -0.05, 0.45], [s * 0.3, -0.35, 0.62], [s * 0.26, bar, 0.56]], 0.045, 0x2c3a52, 6, 6);
  }
  // Cocoon, shoulders and helmet of a pilot lying prone.
  const pod = new THREE.CapsuleGeometry(0.2, 1.25, 4, 12).rotateX(Math.PI / 2).scale(1.05, 0.9, 1).translate(0, -0.12, -0.42);
  kit.add(pod, accent).add(new THREE.SphereGeometry(0.21, 12, 8).scale(1.15, 0.8, 1.2).translate(0, -0.06, 0.36), 0x2c3a52)
    .add(new THREE.SphereGeometry(0.13, 12, 9).scale(0.95, 1, 1.15).translate(0, 0.07, 0.66), 0xf2f2ee)
    .tube([[0, 0.05, 0], [0, keel, 0.1]], 0.012, DARK, 1, 4, true);
  const merged = mergeGeometries([wing, kit.build()]);
  merged.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.6, 0), 6);
  return merged;
}

/** Seat, back protector and shoulder straps, about the sitter's hip joint with +Z ahead. */
export function harnessGeometry(color: number, trim: number): THREE.BufferGeometry {
  const shell = new THREE.SphereGeometry(0.5, 14, 10).scale(0.48, 0.74, 0.36).rotateX(-0.12).translate(0, 0.17, -0.2);
  const seat = new THREE.SphereGeometry(0.5, 14, 8).scale(0.46, 0.2, 0.62).translate(0, -0.13, 0.06);
  const kit = new PartKit().add(shell, color).add(seat, trim).box(0.3, 0.05, 0.02, 0, 0.3, -0.385, trim);
  for (const s of [1, -1]) kit.box(0.045, 0.05, 0.5, s * 0.2, -0.03, 0.12, trim).tube([[s * 0.15, 0.48, -0.1], [s * 0.17, 0.52, 0.02], [s * 0.2, 0.3, 0.16], [s * 0.21, 0.0, 0.12]], 0.02, trim, 10, 4);
  return kit.build();
}

/** Ripstop lets the sun through: a wing between the eye and the light glows in its own colour. */
export function createFabricMaterial(): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, side: THREE.DoubleSide });
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      #if NUM_DIR_LIGHTS > 0
        reflectedLight.directDiffuse += directionalLights[0].color * diffuseColor.rgb * max(0.0, -dot(normal, directionalLights[0].direction)) * 0.55 * RECIPROCAL_PI;
      #endif`);
  };
  material.customProgramCacheKey = () => 'coast_ripstop';
  return material;
}

export interface WingParts { wing: THREE.Mesh; lines?: THREE.LineSegments }

/** Meshes for one aircraft, sharing materials and line sets between them. */
export function createWing(flight: Pick<Flight, 'wing' | 'colors' | 'pattern'>, fabric: THREE.Material, cord: THREE.Material): WingParts {
  if (flight.wing === 'hang') return { wing: new THREE.Mesh(deltaGeometry(flight.colors), fabric) };
  const size = flight.wing === 'tandem' ? TANDEM : SOLO;
  const lines = new THREE.LineSegments(lineGeometry(size), cord);
  return { wing: new THREE.Mesh(canopyGeometry(size, flight.colors, flight.pattern), fabric), lines };
}
