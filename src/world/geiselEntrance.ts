import * as THREE from 'three';
import type { ColliderBox } from '../types/world';
import type { BuildingRecipe } from './buildingPipeline/recipe';
import { boardConcrete, geiselGlass, GLASS_KIND } from './geiselMaterials';
import { GEISEL_CENTER, GEISEL_ENTRANCE_COURT_EDGES, GEISEL_FORUM_Y, GEISEL_LIBRARY_WALK_STAIRS } from './geiselSite';
import { Surface } from './geiselTower';
import { geoToWorld } from './projection';
import { sampleElevation } from './terrain';

type Plan = readonly [x: number, z: number];

/** The passage between the ivy banks, from the retaining wall faces in geiselForumDetails.ts. */
const PASSAGE = { minX: 0.675, maxX: 10.725, front: 29.41, doors: 26.3 };
const FASCIA = { bottom: 4.12, top: GEISEL_FORUM_Y + 1.07 };

/** Black mirror glass of the sunken courts, in place of the plain boxes the recipes describe. */
export function buildCourtGlass(recipes: readonly BuildingRecipe[], baseY: number): THREE.Mesh {
  const { x: cx, z: cz } = geoToWorld(GEISEL_CENTER), surface = new Surface(true);
  for (const part of recipes.flatMap(({ parts }) => parts)) {
    if (part.material !== 'geisel-court-glass' || !part.position) continue;
    const [length, height, depth] = part.size, yaw = THREE.MathUtils.degToRad(part.yaw ?? 0);
    const x = cx + part.position[0], y = baseY + part.position[1], z = cz + part.position[2];
    const along = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw)), n = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
    // The light courts face the tower. The entrance court faces the walk between its two walls.
    const target = part.id.startsWith('entrance') ? new THREE.Vector3(5.7, 0, z) : new THREE.Vector3(cx, 0, cz);
    if (n.dot(target.sub(new THREE.Vector3(x, 0, z))) < 0) n.negate();
    const panes = Math.max(1, Math.round(length / 1.45)), data = [0, 0, y + height - 0.25, GLASS_KIND.court] as const;
    const corner = (u: number, v: number) => new THREE.Vector3(x, y + v * height, z).addScaledVector(along, (u - 0.5) * length).addScaledVector(n, depth / 2);
    const order = along.clone().cross(new THREE.Vector3(0, 1, 0)).dot(n) > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
    for (const k of order) {
      const u = k === 1 || k === 2 ? 1 : 0, v = k > 1 ? 1 : 0;
      surface.vertex(corner(u, v), n, u * panes, v * height, data);
    }
  }
  return surface.mesh(geiselGlass(), 'geisel_court_glass', false);
}

function textPanel(text: string, width: number, height: number, paint: (context: CanvasRenderingContext2D, w: number, h: number) => void, glow = 0): THREE.Mesh | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = Math.round(1024 * height / width);
  const context = canvas.getContext('2d');
  if (!context) return null;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  paint(context, canvas.width, canvas.height);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const material = new THREE.MeshStandardMaterial({ map, transparent: true, depthWrite: false, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  if (glow) Object.assign(material, { emissiveMap: map, emissive: new THREE.Color(0xffffff), emissiveIntensity: glow });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), material);
  mesh.name = `geisel_sign_${text.toLowerCase().replace(/\W+/g, '_')}`;
  return mesh;
}

/** South entrance under the forum: the concrete fascia with the library's name, and the black storefront behind it. */
export function buildSouthEntrance(baseY: number): { group: THREE.Group; colliders: ColliderBox[] } {
  const group = new THREE.Group(), colliders: ColliderBox[] = [];
  group.name = 'geisel_south_entrance';
  const { minX, maxX, front, doors } = PASSAGE, middle = (minX + maxX) / 2, floor = sampleElevation(middle, doors + 1);
  const solid = (id: string, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, walkableTop = false) => colliders.push({
    id: `geisel_entrance_${id}`, cx: (x0 + x1) / 2, cy: baseY + (y0 + y1) / 2, cz: (z0 + z1) / 2, halfW: (x1 - x0) / 2, halfH: (y1 - y0) / 2, halfD: (z1 - z0) / 2,
    rotY: 0, walkableTop, tag: 'geisel', source: `geiselEntrance.ts#${id}`,
  });

  const concrete = new Surface();
  // Cast in three panels with a lift line half way up, as the 2019 photograph shows it.
  const joints = [minX - 0.2, minX + 1.35, maxX - 1.35, maxX + 0.2], split = 5.36;
  for (let i = 1; i < joints.length; i++) {
    for (const [y0, y1] of [[FASCIA.bottom, split - 0.012], [split + 0.012, FASCIA.top]]) {
      concrete.box(joints[i - 1] + 0.01, y0, front - 0.05, joints[i] - 0.01, y1, front + 0.24);
    }
  }
  concrete.box(joints[0], FASCIA.bottom + 0.02, front - 0.06, joints[3], FASCIA.top - 0.02, front + 0.2);
  for (const [x0, x1] of [[minX - 0.5, minX], [maxX, maxX + 0.5]]) {
    concrete.box(x0, floor - 0.5, doors - 0.5, x1, 4.7, front + 0.05);
    solid(`wall_${x0 < middle ? 'w' : 'e'}`, x0, x1, floor - 0.5, 4.7, doors - 0.5, front + 0.05);
  }

  const glass = new Surface(true), frame = new Surface(), panes = 9, head = 4.05, n = new THREE.Vector3(0, 0, 1);
  const data = [front - doors, FASCIA.bottom, head - 0.35, GLASS_KIND.tower] as const;
  const corners = [[minX, floor, 0], [maxX, floor, panes], [maxX, head, panes], [minX, head, 0]] as const;
  for (const k of [0, 1, 2, 0, 2, 3]) glass.vertex(new THREE.Vector3(corners[k][0], corners[k][1], doors), n, corners[k][2], corners[k][1] - floor, data);
  const bar = (x0: number, x1: number, y0: number, y1: number, depth = 0.12) => frame.box(x0, y0, doors - 0.05, x1, y1, doors + depth);
  bar(minX, maxX, head - 0.02, 4.75);
  bar(minX, maxX, floor - 0.05, floor + 0.1);
  bar(minX, maxX, 2.42, 2.52);
  // The lit sign band over the doors, and four sliding leaves with a push rail each.
  const doorHalf = 2.45;
  bar(middle - doorHalf - 0.05, middle + doorHalf + 0.05, 2.5, 3.1, 0.2);
  for (const side of [-doorHalf, doorHalf]) bar(middle + side - 0.07, middle + side + 0.07, floor, head, 0.18);
  for (let i = 0; i < 4; i++) {
    const x0 = middle - doorHalf + i * doorHalf / 2, x1 = x0 + doorHalf / 2;
    bar(x0 + 0.02, x0 + 0.08, floor, 2.45, 0.15);
    bar(x1 - 0.08, x1 - 0.02, floor, 2.45, 0.15);
    bar(x0 + 0.05, x1 - 0.05, 1.0, 1.07, 0.15);
  }
  solid('storefront', minX, maxX, floor - 0.3, 4.7, doors - 0.4, doors + 0.12);

  group.add(
    concrete.mesh(boardConcrete(0xc4b9a6, 'geisel-fascia-concrete', 0.45), 'geisel_entrance_fascia'),
    glass.mesh(geiselGlass(), 'geisel_entrance_glass', false),
    frame.mesh(new THREE.MeshStandardMaterial({ color: 0x1d1c1b, roughness: 0.45, metalness: 0.4 }), 'geisel_entrance_frames'),
  );

  const name = textPanel('Geisel Library', 3.9, 0.62, (context, w, h) => {
    context.font = `700 ${h * 0.86}px Helvetica, Arial, sans-serif`;
    // The letters stand off the wall, so each carries a thin shadow.
    context.fillStyle = 'rgba(40, 32, 24, 0.45)';
    context.fillText('Geisel Library', w / 2 + 5, h * 0.53 + 7, w * 0.97);
    context.fillStyle = '#5a4736';
    context.fillText('Geisel Library', w / 2, h * 0.53, w * 0.97);
  });
  if (name) {
    name.position.set(middle, split + 0.12, front + 0.25);
    group.add(name);
  }
  const words = textPanel('Read Write Think Dream', doorHalf * 2, 0.5, (context, w, h) => {
    context.fillStyle = '#c9a94e';
    context.font = `500 ${h * 0.62}px Helvetica, Arial, sans-serif`;
    ['READ', 'WRITE', 'THINK', 'DREAM'].forEach((word, i) => context.fillText(word, w * (i + 0.5) / 4, h / 2));
  }, 0.5);
  if (words) {
    words.position.set(middle, 2.8, doors + 0.21);
    group.add(words);
  }
  return { group, colliders };
}

/** A wall whose top follows a slope, from its two ends and the heights there. */
function slopedWall(surface: Surface, a: Plan, b: Plan, thickness: number, topA: number, topB: number, footA: number, footB: number) {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / length * thickness / 2, nz = (b[0] - a[0]) / length * thickness / 2;
  const at = ([x, z]: Plan, side: number, y: number) => new THREE.Vector3(x + nx * side, y, z + nz * side);
  for (const side of [-1, 1]) {
    const face = new THREE.Vector3(nx * side, 0, nz * side).normalize();
    surface.quad(at(a, side, footA), at(b, side, footB), at(b, side, topB), at(a, side, topA), [face, face, face, face]);
  }
  const up = new THREE.Vector3(0, length, topA - topB).normalize(), top = new THREE.Vector3((b[0] - a[0]) / length * up.z, up.y, (b[1] - a[1]) / length * up.z);
  surface.quad(at(a, -1, topA), at(b, -1, topB), at(b, 1, topB), at(a, 1, topA), [top, top, top, top]);
  for (const [end, topY, footY, sign] of [[a, topA, footA, -1], [b, topB, footB, 1]] as const) {
    const out = new THREE.Vector3((b[0] - a[0]) * sign, 0, (b[1] - a[1]) * sign).normalize();
    surface.quad(at(end, -1, footY), at(end, 1, footY), at(end, 1, topY), at(end, -1, topY), [out, out, out, out]);
  }
}

/**
 * Where the entrance court opens on to Library Walk (2016 photograph): each glass wall runs on beside its garden
 * stair and comes down with it, under a slope of ground cover. Solid concrete walls with a handrail flank the stairs.
 */
export function buildCourtMouth(baseY: number, ivy: IvyRun[]): { group: THREE.Group; colliders: ColliderBox[] } {
  const group = new THREE.Group(), colliders: ColliderBox[] = [];
  group.name = 'geisel_court_mouth';
  const concrete = new Surface(), glass = new Surface(true), steel = new Surface();
  for (const [name, inner] of [['west', 1], ['east', -1]] as const) {
    const { top, foot, highY, lowY } = GEISEL_LIBRARY_WALK_STAIRS[name];
    const run = Math.hypot(foot[0] - top[0], foot[1] - top[1]), dir: Plan = [(foot[0] - top[0]) / run, (foot[1] - top[1]) / run];
    const side: Plan = [dir[1] * inner, -dir[0] * inner];
    const beside = (along: number, across: number): Plan => [top[0] + dir[0] * along + side[0] * across, top[1] + dir[1] * along + side[1] * across];
    const stairY = (along: number) => highY + (lowY - highY) * along / run;

    for (const across of [-1.55, 1.55]) {
      const a = beside(-0.2, across), b = beside(run + 0.35, across), height = 0.92;
      slopedWall(concrete, a, b, 0.3, highY + height, lowY + 0.62, highY - 2.2, lowY - 0.9);
      const rail = across - Math.sign(across) * 0.24;
      for (const [y, radius] of [[0.86, 0.024]]) {
        const p = beside(0.2, rail), q = beside(run - 0.1, rail);
        const from = new THREE.Vector3(p[0], highY + y, p[1]), to = new THREE.Vector3(q[0], lowY + y, q[1]), axis = to.clone().sub(from);
        steel.add(new THREE.CylinderGeometry(radius, radius, axis.length(), 8), new THREE.Matrix4().compose(from.clone().add(to).multiplyScalar(0.5),
          new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis.normalize()), new THREE.Vector3(1, 1, 1)));
      }
      const pieces = 4;
      for (let i = 0; i < pieces; i++) {
        const t0 = i / pieces, t1 = (i + 1) / pieces, x = a[0] + (b[0] - a[0]) * (t0 + t1) / 2, z = a[1] + (b[1] - a[1]) * (t0 + t1) / 2;
        const high = highY + height + (lowY + 0.62 - highY - height) * (t0 + t1) / 2, low = high - 2.4;
        colliders.push({
          id: `geisel_stair_wall_${name}_${across > 0 ? 'inner' : 'outer'}_${i}`, cx: x, cy: baseY + (high + low) / 2, cz: z,
          halfW: (run + 0.55) / pieces / 2, halfH: (high - low) / 2, halfD: 0.15, rotY: Math.atan2(-dir[1], dir[0]), walkableTop: false, tag: 'geisel',
        });
      }
    }

    // The glass starts at the last pane of the court wall and ends in a concrete wedge at the foot of the stairs.
    const end = GEISEL_ENTRANCE_COURT_EDGES[name].at(-1)!, line: Array<{ at: Plan; top: number }> = [
      { at: [end[0], end[1]], top: 6.5 }, { at: beside(0.3, 3.05), top: 6.45 }, { at: beside(run * 0.82, 3.05), top: stairY(run * 0.82) + 0.1 },
    ];
    let panes = 0;
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1], b = line[i], length = Math.hypot(b.at[0] - a.at[0], b.at[1] - a.at[1]);
      const n = new THREE.Vector3(-(b.at[1] - a.at[1]) / length, 0, (b.at[0] - a.at[0]) / length);
      if (n.x * inner < 0) n.negate();
      const count = Math.max(1, Math.round(length / 1.45)), data = [0, 0, 5.9, GLASS_KIND.court] as const;
      const low = (at: Plan) => sampleElevation(at[0] + n.x * 0.8, at[1] + n.z * 0.8) - 0.5;
      const p = [[a.at, low(a.at), panes], [b.at, low(b.at), panes + count], [b.at, b.top, panes + count], [a.at, a.top, panes]] as const;
      const along = new THREE.Vector3(b.at[0] - a.at[0], 0, b.at[1] - a.at[1]);
      const order = along.cross(new THREE.Vector3(0, 1, 0)).dot(n) > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
      for (const k of order) glass.vertex(new THREE.Vector3(p[k][0][0] + n.x * 0.12, p[k][1], p[k][0][1] + n.z * 0.12), n, p[k][2], p[k][1] - 0.4, data);
      panes += count;
      slopedWall(concrete, a.at, b.at, 0.2, a.top + 0.02, b.top + 0.02, a.top - 0.12, b.top - 0.12);
      const steps = Math.ceil(length / 2);
      for (let s = 0; s < steps; s++) {
        const t = (s + 0.5) / steps, x = a.at[0] + (b.at[0] - a.at[0]) * t, z = a.at[1] + (b.at[1] - a.at[1]) * t, high = a.top + (b.top - a.top) * t, bottom = low([x, z]);
        colliders.push({
          id: `geisel_mouth_glass_${name}_${i}_${s}`, cx: x, cy: baseY + (high + bottom) / 2, cz: z, halfW: length / steps / 2, halfH: Math.max(0.3, (high - bottom) / 2), halfD: 0.15,
          rotY: Math.atan2(-(b.at[1] - a.at[1]), b.at[0] - a.at[0]), walkableTop: false, tag: 'geisel',
        });
      }
      const over = i === 1 ? 0 : 0.35 / length;
      ivy.push({ a: [a.at[0] - (b.at[0] - a.at[0]) * over, a.at[1] - (b.at[1] - a.at[1]) * over], b: b.at, out: [n.x, n.z], top: a.top + 0.05, topB: b.top + 0.05, foot: 1.5, fullness: i === 1 ? 0.3 : 0.36, thickness: 0.6, back: i === 1 ? 1.1 : 1.35, sink: 0.1 });
    }
    // The plants run out into the ground beside the wedge.
    ivy.push({ a: line[2].at, b: beside(run, 3.05), out: side, top: line[2].top + 0.05, topB: lowY - 0.35, foot: 1.5, fullness: 0.6, thickness: 0.6, back: 1.35, sink: 0.1 });
    const from = line[2].at, to = beside(run - 0.1, 2.5);
    slopedWall(concrete, from, to, 0.9, line[2].top + 0.12, lowY + 0.32, 1.2, 1.2);
    colliders.push({
      id: `geisel_mouth_wedge_${name}`, cx: (from[0] + to[0]) / 2, cy: baseY + 2.4, cz: (from[1] + to[1]) / 2, halfW: Math.hypot(to[0] - from[0], to[1] - from[1]) / 2,
      halfH: 0.8, halfD: 0.45, rotY: Math.atan2(-(to[1] - from[1]), to[0] - from[0]), walkableTop: false, tag: 'geisel',
    });

    const rules = textPanel(`Rules ${name}`, 0.9, 0.62, (context, w, h) => {
      context.fillStyle = '#e8e8e4';
      context.textAlign = 'left';
      context.font = `600 ${h * 0.2}px Helvetica, Arial, sans-serif`;
      ['•NO SKATEBOARDS', '•NO BICYCLES', '•NO SMOKING'].forEach((text, i) => context.fillText(text, w * 0.03, h * (0.2 + i * 0.27), w * 0.94));
    });
    if (rules) {
      const a = line[1].at, b = line[2].at, t = 0.22, yaw = Math.atan2(side[0], side[1]);
      rules.position.set(a[0] + (b[0] - a[0]) * t + side[0] * 0.14, sampleElevation(a[0] + side[0], a[1] + 2) + 1.4, a[1] + (b[1] - a[1]) * t + side[1] * 0.14);
      rules.rotation.y = yaw;
      group.add(rules);
    }
  }

  // Low concrete drums to sit on, in a loose row across the mouth of the court.
  const drums = new Surface();
  for (const [x, z] of [[1.6, 71.6], [2.4, 74.4], [1.4, 77.2], [12.9, 71.2], [12.2, 74], [13.5, 76.6]]) {
    const y = sampleElevation(x, z);
    drums.add(new THREE.CylinderGeometry(0.52, 0.52, 0.66, 28).translate(x, y + 0.13, z));
    colliders.push({ id: `geisel_drum_seat_${x}`, cx: x, cy: y + 0.13, cz: z, halfW: 0.44, halfH: 0.33, halfD: 0.44, rotY: 0, walkableTop: true, tag: 'geisel' });
  }
  group.add(
    concrete.mesh(boardConcrete(0xc4bba9, 'geisel-stair-concrete', 0.7), 'geisel_stair_walls'),
    drums.mesh(new THREE.MeshStandardMaterial({ color: 0x9d988e, roughness: 0.9 }), 'geisel_drum_seats'),
    steel.mesh(new THREE.MeshStandardMaterial({ color: 0xc9cbc8, roughness: 0.4, metalness: 0.2 }), 'geisel_stair_handrails'),
    glass.mesh(geiselGlass(), 'geisel_mouth_glass', false),
  );
  return { group, colliders };
}

/** Rows of cast concrete planters and benches down both sides of the way in, inside a steel rail. */
export function buildEntranceFurniture(rail: (a: [number, number, number], b: [number, number, number]) => void, plants: THREE.Matrix4[]):
{ group: THREE.Group; colliders: ColliderBox[] } {
  const surface = new Surface(), soil = new Surface(), colliders: ColliderBox[] = [];
  const y = (x: number, z: number) => sampleElevation(x, z);
  const box = (into: Surface, x: number, z: number, w: number, d: number, y0: number, y1: number) => into.box(x - w / 2, y0, z - d / 2, x + w / 2, y1, z + d / 2);
  for (const side of [-1, 1]) {
    const x = 5.7 + side * 4.35, edge = 5.7 + side * 5.02;
    const heads = [43.4, 47, 50.6, 54.2];
    heads.forEach((z, i) => {
      const ground = Math.min(y(x, z - 0.8), y(x, z + 0.8));
      const planter = i % 2 === (side > 0 ? 0 : 1);
      if (planter) {
        for (const at of [-1.02, 0.42]) {
          const cz = z + at + 0.3, half = 0.68;
          box(surface, x, cz, 0.98, half * 2, ground - 0.1, ground + 0.62);
          box(surface, x, cz, 1.08, half * 2 + 0.1, ground + 0.5, ground + 0.66);
          box(soil, x, cz, 0.84, half * 2 - 0.16, ground + 0.6, ground + 0.675);
          for (const [dx, dz, size] of [[-0.12, -0.3, 0.44], [0.14, 0.26, 0.5]]) {
            plants.push(new THREE.Matrix4().compose(new THREE.Vector3(x + dx, ground + 0.66 + size * 0.8, cz + dz), new THREE.Quaternion(), new THREE.Vector3(size, size * 0.9, size)));
          }
        }
        colliders.push({ id: `geisel_entrance_planter_${side}_${i}`, cx: x, cy: ground + 0.5, cz: z, halfW: 0.54, halfH: 0.6, halfD: 1.45, rotY: 0, walkableTop: false, tag: 'geisel' });
      } else {
        box(surface, x, z, 0.5, 2, ground + 0.36, ground + 0.47);
        for (const at of [-0.72, 0.72]) box(surface, x, z + at, 0.42, 0.2, ground - 0.1, ground + 0.37);
        colliders.push({ id: `geisel_entrance_bench_${side}_${i}`, cx: x, cy: ground + 0.2, cz: z, halfW: 0.25, halfH: 0.27, halfD: 1, rotY: 0, walkableTop: true, tag: 'geisel' });
      }
    });
    for (let z = 42.4; z < 56; z += 4.6) rail([edge, y(edge, z), z], [edge, y(edge, z + 4.6), z + 4.6]);
  }
  const group = new THREE.Group();
  group.name = 'geisel_entrance_furniture';
  group.add(
    surface.mesh(boardConcrete(0xc2bbad, 'geisel-precast', 0.35), 'geisel_entrance_planters'),
    soil.mesh(new THREE.MeshStandardMaterial({ color: 0x46362a, roughness: 1 }), 'geisel_entrance_soil'),
  );
  return { group, colliders };
}

/** `topB` is the height at `b` where the wall slopes. `back` is how far the plants reach behind the wall, `sink` how far the face lies behind the line. */
export interface IvyRun { a: Plan; b: Plan; out: Plan; top: number; topB?: number; foot: number; fullness: number; thickness?: number; back?: number; sink?: number }

function noise(x: number, y: number): number {
  const at = (i: number, j: number) => { const n = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return n - Math.floor(n); };
  const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v);
  return (at(i, j) * (1 - su) + at(i + 1, j) * su) * (1 - sv) + (at(i, j + 1) * (1 - su) + at(i + 1, j + 1) * su) * sv;
}

/**
 * Creeping fig over the retaining walls. It spills over the top in deep, rounded cushions and hangs down the
 * face in uneven curtains. A dark lumpy body carries it, and folded leaves cover the body.
 */
export function buildIvy(runs: readonly IvyRun[]): THREE.Group {
  const body: number[] = [], leaves: THREE.Matrix4[] = [], tones: THREE.Color[] = [];
  const up = new THREE.Vector3(0, 0, 1), quaternion = new THREE.Quaternion(), spin = new THREE.Quaternion();
  let seed = 1;
  const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (const { a, b, out, top: topA, topB = topA, foot, fullness, thickness = 1, back = 0.62, sink = 0.12 } of runs) {
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]), columns = Math.max(2, Math.ceil(length / 0.45)), step = 0.45;
    const rows = 4 + Math.ceil((Math.max(topA, topB) - foot) / step);
    const grid: THREE.Vector3[][] = [];
    for (let i = 0; i <= columns; i++) {
      const s = i / columns * length, wx = a[0] + (b[0] - a[0]) * i / columns, wz = a[1] + (b[1] - a[1]) * i / columns;
      const swell = noise(wx * 0.55 + 11, wz * 0.55), curtain = noise(wx * 0.42 + 40, wz * 0.42 + 7);
      const top = topA + (topB - topA) * i / columns;
      const drop = THREE.MathUtils.clamp(fullness * 1.25 - 0.55 + curtain * 1.1, 0.10, 1) * Math.max(0.4, top - foot);
      const line: THREE.Vector3[] = [];
      for (let k = 0; k <= rows; k++) {
        const lift = 0.14 + 0.3 * swell * thickness;
        // Over the top from the back, then down the face.
        const over = [[-back, -0.12], [-back + 0.12, lift * 0.75], [-0.12, lift], [0.22, lift * 0.8]][k];
        const down = (k - 3) * step;
        const end = THREE.MathUtils.smoothstep(drop - down, -0.35, 0.8);
        const lump = noise(s * 0.9 + wx, down * 0.8 + wz) * 0.6 + noise(s * 2.1 + wx * 2, down * 2.0) * 0.4;
        const depth = over ? over[0] * (over[0] > 0 ? 0.7 + 0.8 * swell * thickness : 1) : -sink + end * (sink + 0.12 + 0.55 * lump * thickness);
        const height = over ? top + over[1] : Math.max(Math.min(foot, top - 0.3), top - down);
        line.push(new THREE.Vector3(wx + out[0] * depth, height, wz + out[1] * depth));
      }
      grid.push(line);
    }
    for (let i = 0; i < columns; i++) for (let k = 0; k < rows; k++) {
      const p = [grid[i][k], grid[i + 1][k], grid[i + 1][k + 1], grid[i][k + 1]];
      const wallward = p.every((v) => (v.x - a[0]) * out[0] + (v.z - a[1]) * out[1] < 0.02 - sink) && k > 2;
      if (wallward) continue;
      const n = new THREE.Vector3().crossVectors(p[2].clone().sub(p[0]), p[3].clone().sub(p[1]));
      const area = n.length() / 2;
      if (area < 1e-4) continue;
      n.normalize();
      const flip = n.x * out[0] + n.z * out[1] + n.y < 0;
      if (flip) n.negate();
      for (const m of flip ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]) body.push(p[m].x, p[m].y, p[m].z);
      const count = area * 62;
      for (let c = 0; c < count - random(); c++) {
        const u = random(), v = random();
        const at = p[0].clone().lerp(p[1], u).lerp(p[3].clone().lerp(p[2], u), v).addScaledVector(n, 0.02 + random() * 0.07);
        if ((at.x - a[0]) * out[0] + (at.z - a[1]) * out[1] < 0.15 - sink && k > 2) continue;
        // Leaves lie like shingles, tipped outwards at the bottom.
        const facing = n.clone().add(new THREE.Vector3((random() - 0.5) * 0.9, 0.35 + random() * 0.5, (random() - 0.5) * 0.9)).normalize();
        quaternion.setFromUnitVectors(up, facing).multiply(spin.setFromAxisAngle(up, random() * Math.PI * 2));
        const size = 0.10 + random() * 0.07;
        leaves.push(new THREE.Matrix4().compose(at, quaternion, new THREE.Vector3(size, size, size)));
        const young = THREE.MathUtils.clamp(noise(at.x * 0.8, at.z * 0.8 + at.y) * 0.8 + random() * 0.45 - 0.15 + (n.y > 0.4 ? 0.15 : 0), 0, 1);
        tones.push(new THREE.Color().setHSL(0.255 - 0.055 * young, 0.50, 0.16 + 0.09 * young + random() * 0.03));
      }
    }
  }
  const group = new THREE.Group();
  group.name = 'geisel_ivy';
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(body, 3));
  geometry.computeVertexNormals();
  const dark = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color: 0x5c7a30, roughness: 1, side: THREE.DoubleSide }));
  dark.name = 'geisel_ivy_body';
  dark.castShadow = dark.receiveShadow = true;
  // One leaf: a pointed oval creased down its middle.
  const leaf = new THREE.BufferGeometry();
  leaf.setAttribute('position', new THREE.Float32BufferAttribute([0, -0.6, 0, 0.42, -0.05, 0.1, 0, 0.62, 0, -0.42, -0.05, 0.1], 3));
  leaf.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0.45, 0, 0.9, 0, 0, 1, -0.45, 0, 0.9], 3));
  leaf.setIndex([0, 1, 2, 0, 2, 3]);
  const cover = new THREE.InstancedMesh(leaf, new THREE.MeshStandardMaterial({ roughness: 0.72, side: THREE.DoubleSide }), leaves.length);
  cover.name = 'geisel_ivy_leaves';
  leaves.forEach((matrix, i) => { cover.setMatrixAt(i, matrix); cover.setColorAt(i, tones[i]); });
  cover.receiveShadow = true;
  cover.computeBoundingSphere();
  group.add(dark, cover);
  return group;
}
