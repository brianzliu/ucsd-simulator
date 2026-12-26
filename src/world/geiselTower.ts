import * as THREE from 'three';
import type { ColliderBox } from '../types/world';
import { boardConcrete, geiselGlass, GLASS_KIND } from './geiselMaterials';
import { GEISEL_CENTER, GEISEL_FORUM_Y } from './geiselSite';
import { geoToWorld } from './projection';

/**
 * The tower of Geisel Library above the forum, drawn from the 1987 sections and site plan of the library
 * addition (map-agents/areas/geisel_site/refs) and the photographs listed beside them.
 *
 * Plan distances are metres from the centre of the tower. Heights are metres above the forum deck. The plan is
 * the same on all four sides and about its diagonals, so a floor is given by the corners between the end of one
 * long face and the diagonal.
 */
type Plan = readonly (readonly [number, number])[];

const F6_PLAN: Plan = [[32.4, 13.25], [25.8, 13.25], [25.8, 19], [21.6, 19], [21.6, 21.6]];
const F57_PLAN: Plan = [[25.33, 13.25], [19, 13.25], [19, 19]];
const F48_PLAN: Plan = [[18.44, 13.25], [16, 13.25], [16, 16]];

/** `blade` is how far the thin edge reaches past the beam behind it, `glass` how far past the glazing. */
const FLOORS = [
  { id: 'f4', y: 9, plan: F48_PLAN, blade: 1, glass: 0.89, joistsTo: 10.5 },
  { id: 'f5', y: 13.1, plan: F57_PLAN, blade: 1, glass: 0.88, joistsTo: 17.55 },
  { id: 'f6', y: 17.24, plan: F6_PLAN, blade: 1.3, glass: 1.2, joistsTo: 24.45 },
] as const;
/** Each roof is also the floor of the storey above it. */
const ROOFS = [
  { id: 'f6', y: 21.25, plan: F6_PLAN, glass: 1.2 },
  { id: 'f7', y: 25.2, plan: F57_PLAN, glass: 0.88 },
  { id: 'f8', y: 29.4, plan: F48_PLAN, glass: 0.89 },
] as const;
const HEAD = 0.9;
const BEAM_DEPTH = 0.85;
const CORE = 8.14;
const PENTHOUSE_TOP = 31.96;
const PANE = 1.372;
/** Four piers a side, 22 ft 6 in apart. */
const PIERS = [-10.3, -3.43, 3.43, 10.3];
const PIER_WIDTH = 1.02;


/** Triangles with their own normals, gathered per material. */
export class Surface {
  private readonly position: number[] = [];
  private readonly normal: number[] = [];
  private readonly uv: number[] = [];
  private readonly extra: number[] = [];

  constructor(private readonly withGlass = false) {}

  vertex(p: THREE.Vector3, n: THREE.Vector3, u = 0, v = 0, glass?: readonly [number, number, number, number]) {
    this.position.push(p.x, p.y, p.z);
    this.normal.push(n.x, n.y, n.z);
    if (this.withGlass) {
      this.uv.push(u, v);
      this.extra.push(...glass!);
    }
  }

  /** Four corners in order round the face. Normals may differ along it, for curved edges. */
  quad(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3, normals?: THREE.Vector3[]) {
    const flat = new THREE.Vector3().crossVectors(b.clone().sub(a), d.clone().sub(a));
    if (flat.lengthSq() < 1e-10) flat.crossVectors(c.clone().sub(b), d.clone().sub(b));
    flat.normalize();
    const n = normals ?? [flat, flat, flat, flat];
    // Keep the winding on the side the normals face.
    const order = flat.dot(n[0]) >= 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
    const points = [a, b, c, d];
    for (const i of order) this.vertex(points[i], n[i]);
  }

  box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) {
    this.add(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2));
  }

  add(geometry: THREE.BufferGeometry, matrix?: THREE.Matrix4) {
    const flat = geometry.index ? geometry.toNonIndexed() : geometry;
    if (matrix) flat.applyMatrix4(matrix);
    this.position.push(...flat.getAttribute('position').array);
    this.normal.push(...flat.getAttribute('normal').array);
  }

  mesh(material: THREE.Material, name: string, shadows = true): THREE.Mesh {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.position, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(this.normal, 3));
    if (this.withGlass) {
      geometry.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
      geometry.setAttribute('aGlass', new THREE.Float32BufferAttribute(this.extra, 4));
    }
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = name;
    mesh.castShadow = shadows;
    mesh.receiveShadow = shadows;
    mesh.userData.source = `geiselTower.ts#${name}`;
    return mesh;
  }
}

/** The whole outline, in order round the building. */
function outline(plan: Plan): THREE.Vector2[] {
  const eighth = plan.map(([x, z]) => new THREE.Vector2(x, z));
  const quarter = [...eighth, ...[...eighth].reverse().filter(({ x, y }) => x !== y).map(({ x, y }) => new THREE.Vector2(y, x))];
  return [0, 1, 2, 3].flatMap((turn) => quarter.map(({ x, y }) => {
    const c = [1, 0, -1, 0][turn], s = [0, 1, 0, -1][turn];
    return new THREE.Vector2(x * c - y * s, x * s + y * c);
  }));
}

/** One corner of an outline: where it goes when the outline is drawn in by a metre, and the way each side faces. */
interface Station { at: THREE.Vector2; inward: THREE.Vector2; before: THREE.Vector2; after: THREE.Vector2 }

/** Outline stations, with the inner corners rounded as they were cast. */
function stations(plan: Plan, radius: number): Station[] {
  const ring = outline(plan), result: Station[] = [];
  ring.forEach((point, i) => {
    const from = ring[(i + ring.length - 1) % ring.length], to = ring[(i + 1) % ring.length];
    const d0 = point.clone().sub(from).normalize(), d1 = to.clone().sub(point).normalize();
    const out0 = new THREE.Vector2(d0.y, -d0.x), out1 = new THREE.Vector2(d1.y, -d1.x);
    const convex = d0.x * d1.y - d0.y * d1.x > 0;
    if (convex || radius <= 0) {
      result.push({ at: point, inward: out0.clone().add(out1).negate(), before: out0, after: out1 });
      return;
    }
    const centre = point.clone().addScaledVector(out0, radius).addScaledVector(out1, radius), steps = 7;
    for (let k = 0; k <= steps; k++) {
      const angle = k / steps * Math.PI / 2;
      const out = out0.clone().multiplyScalar(Math.cos(angle)).addScaledVector(out1, Math.sin(angle));
      result.push({ at: centre.clone().addScaledVector(out, -radius), inward: out.clone().negate(), before: out, after: out });
    }
  });
  return result;
}

const drawIn = ({ at, inward }: Station, distance: number) => at.clone().addScaledVector(inward, distance);
const raise = ({ x, y: z }: THREE.Vector2, y: number) => new THREE.Vector3(x, y, z);

/** Runs a cross-section, given as distance in from the outline and height, all the way round it. */
function sweep(surface: Surface, ring: Station[], section: ReadonlyArray<readonly [number, number]>) {
  for (let s = 1; s < section.length; s++) {
    const [d0, y0] = section[s - 1], [d1, y1] = section[s];
    const length = Math.hypot(d1 - d0, y1 - y0);
    // The section runs over the top, round the outside and back underneath.
    const outward = (y0 - y1) / length, up = (d0 - d1) / length;
    const face = (out: THREE.Vector2) => new THREE.Vector3(out.x * outward, up, out.y * outward);
    ring.forEach((station, i) => {
      const next = ring[(i + 1) % ring.length];
      const na = face(station.after), nb = face(next.before);
      surface.quad(raise(drawIn(station, d0), y0), raise(drawIn(next, d0), y0), raise(drawIn(next, d1), y1), raise(drawIn(station, d1), y1),
        [na, nb, nb, na]);
    });
  }
}

/** A level surface over a whole outline. */
function plate(surface: Surface, ring: Station[], inset: number, y: number, up: boolean, hole = 0) {
  const shape = new THREE.Shape(ring.map((station) => { const { x, y: z } = drawIn(station, inset); return new THREE.Vector2(x, -z); }));
  if (hole) shape.holes.push(new THREE.Path([[-hole, -hole], [hole, -hole], [hole, hole], [-hole, hole]].map(([x, z]) => new THREE.Vector2(x, z))));
  const geometry = new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2).toNonIndexed();
  const p = geometry.getAttribute('position'), n = new THREE.Vector3(0, up ? 1 : -1, 0);
  for (let i = 0; i < p.count; i += 3) {
    for (const k of up ? [0, 1, 2] : [0, 2, 1]) surface.vertex(new THREE.Vector3(p.getX(i + k), y, p.getZ(i + k)), n);
  }
}

/** Half the length of the run along x = d that stays inside a plan drawn in by `inset`. */
function halfRun(plan: Plan, d: number, inset: number): number {
  const steps = [...plan, ...plan.map(([x, z]) => [z, x] as const)];
  return Math.max(0, ...steps.filter(([x]) => x - inset >= d).map(([, z]) => z - inset));
}

/** The four quarter turns. */
const turns = [0, 1, 2, 3].map((k) => new THREE.Matrix4().makeRotationY(k * Math.PI / 2));

/** Face of one pier: its arm with the two openings that the floors leave in it. x runs out from the centre. */
function pierPlate(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(15.6, 5.7);
  shape.lineTo(15.62, 6.0);
  shape.quadraticCurveTo(15.6, 6.55, 15.0, 6.55);
  shape.lineTo(10.4, 6.55);
  shape.lineTo(10.4, 8.9);
  shape.lineTo(17.2, 8.9);
  // Over the fourth floor, up to the beams of the fifth.
  shape.lineTo(17.2, 9.4);
  shape.lineTo(18.75, 9.4);
  shape.quadraticCurveTo(19.3, 9.42, 19.75, 9.75);
  shape.lineTo(22.4, 11.62);
  shape.quadraticCurveTo(22.85, 11.95, 22.6, 12.24);
  shape.lineTo(17.2, 12.24);
  shape.lineTo(17.2, 13.0);
  shape.lineTo(24.1, 13.0);
  // Over the fifth floor, up to the beams of the sixth.
  shape.lineTo(24.1, 13.5);
  shape.lineTo(25.5, 13.5);
  shape.quadraticCurveTo(26.0, 13.52, 26.45, 13.82);
  shape.lineTo(29.45, 15.83);
  shape.quadraticCurveTo(29.95, 16.15, 29.6, 16.4);
  shape.lineTo(24.1, 16.4);
  shape.lineTo(24.1, 17.1);
  shape.lineTo(31.6, 17.1);
  shape.lineTo(31.6, 17.66);
  shape.lineTo(33.02, 17.66);
  shape.quadraticCurveTo(33.2, 17.64, 33.2, 17.46);
  shape.lineTo(33.2, 16.52);
  shape.quadraticCurveTo(33.18, 16.38, 33.0, 16.26);
  shape.lineTo(19.15, 7.13);
  shape.quadraticCurveTo(18.4, 6.6, 18.38, 5.7);
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: PIER_WIDTH, bevelEnabled: false, curveSegments: 6 });
  return geometry.translate(0, 0, -PIER_WIDTH / 2);
}

/** The leg below it: a six-sided shaft that spreads towards the forum. */
function pierLeg(surface: Surface, matrix: THREE.Matrix4) {
  const section = (y: number, inner: number, outer: number, nose: number, waist: number) => {
    const middle = (inner + outer) / 2;
    return ([[outer, -nose], [outer, nose], [middle, waist], [inner, nose], [inner, -nose], [middle, -waist]] as const)
      .map(([x, z]) => new THREE.Vector3(x, y, z / 2).applyMatrix4(matrix));
  };
  const half = PIER_WIDTH;
  const rings = [section(-0.3, 15.43, 18.7, 0.72, 1.42), section(5.75, 15.6, 18.38, 0.9, half + 0.12), section(6.9, 15.7, 18.6, half - 0.02, half - 0.02)];
  for (let r = 1; r < rings.length; r++) {
    for (let i = 0; i < 6; i++) {
      const j = (i + 1) % 6;
      surface.quad(rings[r - 1][j], rings[r - 1][i], rings[r][i], rings[r][j]);
    }
  }
}

function glaze(glass: Surface, frame: Surface, plan: Plan, inset: number, y0: number, y1: number, reach: number, soffit: number, deck: number) {
  const ring = stations(plan, 0);
  const middle = new THREE.Vector3();
  ring.forEach((station, i) => {
    const next = ring[(i + 1) % ring.length];
    const a = drawIn(station, inset), b = drawIn(next, inset), length = a.distanceTo(b);
    const n = new THREE.Vector3(station.after.x, 0, station.after.y);
    const panes = Math.max(1, Math.round(length / PANE));
    const data = [reach, deck + soffit, deck + y1, GLASS_KIND.tower] as const;
    const corners: Array<[THREE.Vector2, number, number]> = [[a, y0, 0], [b, y0, panes], [b, y1, panes], [a, y1, 0]];
    const facing = new THREE.Vector3(b.x - a.x, 0, b.y - a.y).cross(new THREE.Vector3(0, 1, 0)).dot(n) > 0;
    for (const k of facing ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) {
      const [p, y, u] = corners[k];
      glass.vertex(raise(p, y), n, u, y - y0, data);
    }
    // Sill and head frames stand a little proud, and a heavier post turns each corner.
    const yaw = Math.atan2(-(b.y - a.y), b.x - a.x);
    for (const [y, height, depth] of [[y0 + 0.06, 0.12, 0.16], [y1 - 0.09, 0.18, 0.2]] as const) {
      middle.set((a.x + b.x) / 2, y, (a.y + b.y) / 2);
      frame.add(new THREE.BoxGeometry(length + 0.1, height, depth), new THREE.Matrix4().makeRotationY(yaw).setPosition(middle));
    }
    frame.box(a.x - 0.1, y0, a.y - 0.1, a.x + 0.1, y1, a.y + 0.1);
  });
}

function letteringPanel(lines: readonly string[], width: number, height: number, colour: string): THREE.Mesh | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = Math.round(256 * height / width);
  const context = canvas.getContext('2d');
  if (!context) return null;
  context.fillStyle = colour;
  const size = canvas.height / lines.length;
  context.font = `600 ${size * 0.8}px Helvetica, Arial, sans-serif`;
  context.textBaseline = 'middle';
  lines.forEach((line, i) => context.fillText(line, 4, (i + 0.5) * size));
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return new THREE.Mesh(new THREE.PlaneGeometry(width, height),
    new THREE.MeshStandardMaterial({ map, transparent: true, depthWrite: false, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
}

export function buildGeiselTower(baseY: number): { group: THREE.Group; colliders: ColliderBox[] } {
  const { x: cx, z: cz } = geoToWorld(GEISEL_CENTER);
  const deck = baseY + GEISEL_FORUM_Y;
  const concrete = new Surface(), roofing = new Surface(), frame = new Surface(), glass = new Surface(true);
  const colliders: ColliderBox[] = [];
  const solid = (id: string, half: readonly [number, number], y0: number, y1: number, x = 0, z = 0, walkableTop = true, rotY = 0) => colliders.push({
    id: `geisel_tower_${id}`, cx: cx + x, cy: deck + (y0 + y1) / 2, cz: cz + z, halfW: half[0], halfH: (y1 - y0) / 2, halfD: half[1],
    rotY, walkableTop, tag: 'geisel', source: `geiselTower.ts#${id}`,
  });
  const solidPlan = (id: string, plan: Plan, inset: number, y0: number, y1: number) => {
    const corners = plan.filter(([x, z], i) => i % 2 === 0 || x === z);
    corners.forEach(([x, z], i) => {
      solid(`${id}_${i}a`, [x - inset, z - inset], y0, y1);
      if (x !== z) solid(`${id}_${i}b`, [z - inset, x - inset], y0, y1);
    });
  };

  // Floors that hang between the piers: a thin blade, the curved haunch and beam behind it, and the joists.
  FLOORS.forEach(({ id, y, plan, blade, joistsTo }, i) => {
    const ring = stations(plan, 1), under = y - BEAM_DEPTH;
    sweep(concrete, ring, [[blade + 0.6, y], [0, y], [0, y - 0.13], [blade * 0.62, y - 0.17], [blade * 0.84, y - 0.25],
      [blade * 0.96, y - 0.39], [blade, y - 0.55], [blade, under], [blade + 0.5, under], [blade + 0.5, y - 0.2]]);
    plate(concrete, ring, blade + 0.45, y - 0.2, false);
    const beams = new Surface();
    for (let d = plan[0][0] - blade - 0.25 - PANE; d > joistsTo - 0.2; d -= PANE) {
      const run = Math.min(halfRun(plan, d, blade + 0.3), d);
      beams.box(d - 0.12, under + 0.04, -run, d + 0.12, y - 0.15, run);
    }
    const joists = beams.mesh(new THREE.MeshBasicMaterial(), '').geometry;
    for (const turn of turns) concrete.add(joists.clone(), turn);
    solidPlan(`${id}_slab`, plan, 0.1, y - 0.55, y);

    const above = FLOORS[i + 1];
    const top = above ? above.y - HEAD : ROOFS[0].y - HEAD;
    const ledge = above ? above.plan[0][0] - (plan[0][0] - FLOORS[i].glass) : ROOFS[0].glass;
    glaze(glass, frame, plan, FLOORS[i].glass, y, top, ledge, above ? above.y - BEAM_DEPTH : top, deck);
    solidPlan(`${id}_rooms`, plan, FLOORS[i].glass, y, above ? above.y - 0.3 : ROOFS[0].y - 0.3);
  });

  ROOFS.forEach(({ id, y, plan, glass: line }, i) => {
    const ring = stations(plan, 1);
    sweep(concrete, ring, [[1.75, y - 0.04], [1.62, y], [1.36, y], [1.24, y - 0.2], [1.02, y - 0.46], [0.66, y - 0.65], [0.3, y - 0.72],
      [0, y - 0.74], [0, y - 0.87], [line + 0.3, y - HEAD]]);
    plate(roofing, ring, 1.7, y - 0.04, true);
    solidPlan(`${id}_roof`, plan, 0.1, y - 0.8, y);
    const above = ROOFS[i + 1];
    if (!above) return;
    glaze(glass, frame, above.plan, above.glass, y, above.y - HEAD, above.glass, above.y - HEAD, deck);
    solidPlan(`${above.id}_rooms`, above.plan, above.glass, y, above.y - 0.3);
  });

  // Piers.
  const arm = pierPlate();
  for (const [t, turn] of turns.entries()) {
    PIERS.forEach((offset, k) => {
      const matrix = turn.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0, offset));
      concrete.add(arm.clone(), matrix);
      pierLeg(concrete, matrix);
      const at = (x: number) => new THREE.Vector3(x, 0, offset).applyMatrix4(turn), yaw = t * Math.PI / 2;
      const leg = at(17.05);
      solid(`pier_${t}_${k}_leg`, [1.6, 0.62], -0.3, 6.6, leg.x, leg.z, false, yaw);
      for (const [n, x0, x1, y0, y1] of [[0, 18, 22.7, 6.6, 12.2], [1, 22.7, 28, 9.6, 14.6], [2, 28, 33.2, 13.1, 17.66]] as const) {
        const p = at((x0 + x1) / 2);
        solid(`pier_${t}_${k}_arm_${n}`, [(x1 - x0) / 2, PIER_WIDTH / 2], y0, y1, p.x, p.z, n === 2, yaw);
      }
    });
    // Ring beam that ties the heads of the piers together.
    concrete.add(new THREE.BoxGeometry(0.65, 2.4, 21).translate(10.175, 7.75, 0), turn);
  }

  // Core: four rounded corners with a deep recess in the middle of each side, and the service doors in it.
  const half = 8.45, notch = 3.2, recess = 1.4, round = 0.9;
  const corner: Array<readonly [number, number]> = [[half, notch], [half, half - round],
    ...[1, 2, 3, 4].map((k) => [half - round + round * Math.cos(k * Math.PI / 10), half - round + round * Math.sin(k * Math.PI / 10)] as const),
    [half - round, half], [notch, half], [notch, half - recess]];
  const plan = turns.flatMap((_, k) => corner.map(([x, z]) => {
    const c = [1, 0, -1, 0][k], s = [0, 1, 0, -1][k];
    return new THREE.Vector2(x * c - z * s, x * s + z * c);
  }));
  const core = new Surface();
  plan.forEach((a, i) => {
    const b = plan[(i + 1) % plan.length];
    const out = new THREE.Vector3(b.y - a.y, 0, a.x - b.x).normalize();
    core.quad(raise(a, -0.2), raise(b, -0.2), raise(b, 8.9), raise(a, 8.9), [out, out, out, out]);
  });
  for (const turn of turns) {
    for (const side of [-0.98, 0.98]) frame.add(new THREE.BoxGeometry(0.06, 2.25, 1.86).translate(half - recess + 0.03, 1.12, side), turn);
  }
  solid('core', [half, half], -0.2, 8.9, 0, 0, false);

  // Lift and plant room on the roof.
  concrete.box(-CORE, ROOFS[2].y - 0.1, -CORE, CORE, PENTHOUSE_TOP, CORE);
  for (const turn of turns) {
    for (const z of [-4.6, 0, 4.6]) frame.add(new THREE.BoxGeometry(0.05, 1.3, 2.6).translate(CORE + 0.02, ROOFS[2].y + 1.35, z), turn);
  }
  solid('penthouse', [CORE, CORE], ROOFS[2].y, PENTHOUSE_TOP);

  const group = new THREE.Group();
  group.name = 'landmark_geisel';
  const paint = new THREE.MeshStandardMaterial({ color: 0x1b1b1b, roughness: 0.45, metalness: 0.4, name: 'geisel-frames' });
  const roof = new THREE.MeshStandardMaterial({ color: 0xa9a397, roughness: 0.95, name: 'geisel-roofing' });
  group.add(
    concrete.mesh(boardConcrete(0xcfc2a9, 'geisel-tower-concrete'), 'geisel_tower_concrete'),
    core.mesh(boardConcrete(0xb5a890, 'geisel-core-concrete', 0.6), 'geisel_tower_core'),
    roofing.mesh(roof, 'geisel_tower_roofs'),
    frame.mesh(paint, 'geisel_tower_frames'),
    glass.mesh(geiselGlass(), 'geisel_tower_glass', false),
  );
  // Finished geometry sits in world coordinates, which lets the static batches take it.
  for (const child of group.children as THREE.Mesh[]) child.geometry.translate(cx, deck, cz);

  // The sign on the northernmost west pier that sends people round to the south door.
  const sign = letteringPanel(['Library', 'Entrance ↘'], 1.5, 0.62, '#1c1a17');
  if (sign) {
    sign.name = 'geisel_pier_sign';
    sign.position.set(cx - 16.55, deck + 2.35, cz + PIERS[0] - 0.69);
    sign.rotation.y = Math.PI;
    group.add(sign);
  }
  return { group, colliders };
}
