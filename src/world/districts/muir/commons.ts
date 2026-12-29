import * as THREE from 'three';
import { sampleElevation } from '../../terrain';
import type { FacadeContext, FacadeResult } from '../facadeKit';
import { type Face, insetRing, MuirSite, type Range, type Ring, type Side } from './kit';

const palette = (site: MuirSite) => ({
  ...site.pal,
  white: site.materials.masonry(0xf6f1e6),
  fascia: site.materials.plain(0x35322f, 0.8),
  slate: site.materials.plain(0x87695a, 0.95),
  canvas: site.materials.plain(0x2d7772, 0.8),
});
type Palette = ReturnType<typeof palette>;

const groundBeside = ({ side, at }: Face, u: number) => side === 'n' || side === 's'
  ? sampleElevation(u, at + (side === 's' ? 1 : -1)) : sampleElevation(at + (side === 'e' ? 1 : -1), u);

/** Glazed dining bay between concrete columns. Where the ground is a storey down it gains a balcony. */
function bay(face: Face, p: Palette, u: Range, floor: number, soffit: number) {
  const ground = groundBeside(face, (u[0] + u[1]) / 2);
  const lights = Math.max(2, Math.round((u[1] - u[0]) / 1.5));
  const glaze = (y: Range) => {
    face.box(p.glass, u, y, [0, 0.06]);
    face.box(p.fascia, u, [y[1] - 0.12, y[1]], [0, 0.12]);
    for (let i = 0; i <= lights; i++) {
      const at = u[0] + (u[1] - u[0]) * i / lights;
      face.box(p.fascia, [at - 0.05, at + 0.05], y, [0, 0.12]);
    }
  };
  if (ground < floor - 2) {
    glaze([ground + 0.05, floor - 0.5]);
    glaze([floor + 0.1, soffit]);
    face.box(p.board, [u[0] - 0.3, u[1] + 0.3], [floor - 0.4, floor], [0, 1.9]);
    face.box(p.fascia, [u[0] - 0.3, u[1] + 0.3], [floor + 0.92, floor + 1.02], [1.78, 1.9]);
    face.repeat([u[0] - 0.3, u[1] + 0.3], Math.round((u[1] - u[0]) / 0.3), (c) => face.box(p.fascia, [c - 0.05, c + 0.05], [floor - 0.1, floor + 0.92], [1.8, 1.88]));
  } else glaze([ground + 0.05, soffit]);
  for (const at of u) face.box(p.board, [at - 0.3, at + 0.3], [ground - 0.6, soffit + 0.05], [1.2, 1.85]);
}

/** Stewart Commons: white block walls and dining bays under one broad flat roof with a deep dark fascia. */
export function stewartCommons(context: FacadeContext): FacadeResult {
  const site = MuirSite.forBuilding(context), p = palette(site), roofY = 18;
  const roof: Ring = [[-444.1, 274.6], [-444.1, 270.6], [-441.9, 270.6], [-441.9, 251.8], [-448.5, 251.8], [-448.5, 219], [-469.4, 219], [-469.4, 230.1], [-477.2, 230.1], [-477.2, 253.2], [-466.2, 253.2], [-466.2, 262.3], [-476.1, 262.3], [-476.1, 271.8], [-465.2, 271.8], [-465.2, 277.9], [-453.6, 277.9], [-453.6, 274.6]];
  site.prism(p.fascia, roof, [17.15, roofY]);
  site.prism(p.slate, insetRing(roof, 0.25), [roofY, roofY + 0.04]);
  site.walls(p.white, insetRing(roof, 1.9), [9.8, 17.2], (face, u, length) => {
    // Dining bays look west and south over the Lower Quad. Service sides stay mostly solid.
    const signWall = face.side === 'w' && u[0] > 269;
    if (length < 4.5 || signWall) return;
    const share = face.side === 'e' || face.side === 'n' ? 0.4 : 0.62;
    const bays = Math.max(1, Math.round(length / 12));
    face.repeat(u, bays, (c, width) => bay(face, p, [c - width * share / 2, c + width * share / 2], 14.1, 17));
  });
  // Glazed pyramid over the dining room, on a pale kerb.
  site.box(p.white, [-462.2, -455.8], [roofY, 18.6], [262.3, 268.7]);
  const pyramid = new THREE.ConeGeometry(3.1 * Math.SQRT2, 3, 4, 1).rotateY(Math.PI / 4).translate(-459, 20.1, 265.5);
  site.geometry(p.glass, pyramid);
  for (const [dx, dz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    const rib = new THREE.BoxGeometry(0.12, Math.hypot(3.1 * Math.SQRT2, 3), 0.12);
    rib.rotateX(-Math.atan2(3.1 * Math.SQRT2, 3) * 1).rotateY(Math.atan2(dx, dz)).translate(-459 + dx * 1.55, 20.12, 265.5 + dz * 1.55);
    site.geometry(p.fascia, rib);
  }
  // Screened plant well.
  for (const [wx, wz] of [[[-462.2, -454.8], [234, 234.3]], [[-462.2, -454.8], [241.7, 242]], [[-462.2, -461.9], [234, 242]], [[-455.1, -454.8], [234, 242]]] as [Range, Range][]) site.box(p.fascia, wx, [roofY, 19.3], wz);
  site.face('w', -463.3).sign(['Stewart', 'Commons'], 273.4, 15.6, 0.62, 0.05);
  return site.finish();
}

export function stewartAnnex(context: FacadeContext): FacadeResult {
  const site = MuirSite.forBuilding(context), p = palette(site);
  const ring: Ring = [[-457, 187], [-464.6, 187], [-464.6, 189], [-469.6, 189], [-469.6, 200.6], [-457, 200.6]];
  site.prism(p.fascia, ring, [14.75, 15.35]);
  site.walls(p.white, insetRing(ring, 0.7), [9.8, 14.8], (face, u, length) => {
    if (length > 5) bay(face, p, [u[0] + length * 0.2, u[1] - length * 0.2], 12.6, 14.7);
  });
  // Teal canvas over the terrace between the annex and the commons.
  const posts: Range = [204.3, 216.7];
  for (const x of [-468, -461.6]) for (const z of posts) {
    const y = sampleElevation(x, z);
    site.mass(p.fascia, [x - 0.06, x + 0.06], [y - 0.5, 17.4], [z - 0.06, z + 0.06]);
  }
  site.profile(p.canvas, 's', posts[0], [[-468.4, 17.2], [-461.2, 18.6], [-461.2, 18.68], [-468.4, 17.28]], 0, posts[1] - posts[0]);
  return site.finish();
}

/** Main Gym: twelve concrete folds spanning the hall, carried on forked fins with brown aggregate panels between. */
export function mainGym(context: FacadeContext): FacadeResult {
  const site = MuirSite.forBuilding(context), p = palette(site);
  const shell = site.materials.plain(0xd8cfb9, 0.85), gravel = site.materials.masonry(0xc4ab8c);
  const pitch = 4.86, first = 416.6, ridge = 24.35, valley = 22.55;
  const crest = (z: number) => {
    const phase = Math.abs(((z - first) / pitch % 1 + 1.5) % 1 - 0.5) * 2;
    return valley + (ridge - valley) * Math.min(1, Math.max(0, (0.72 - phase) / 0.44));
  };
  const fold = (x: Range, z: Range) => {
    const at: number[] = [z[0]];
    for (let k = -1; k < 14; k++) for (const f of [-0.36, -0.14, 0.14, 0.36]) {
      const v = first + pitch * (k + f);
      if (v > z[0] + 0.05 && v < z[1] - 0.05) at.push(v);
    }
    at.push(z[1]);
    const upper = at.map((v): [number, number] => [v, crest(v)]), lower = at.map((v): [number, number] => [v, crest(v) - 0.42]).reverse();
    site.profile(shell, 'e', x[0], [...upper, ...lower], 0, x[1] - x[0]);
  };
  fold([-360.4, -316.1], [415.7, 470.9]);
  fold([-365, -360.4], [425.6, 461.3]);
  fold([-316.1, -311.1], [425.3, 460.7]);

  const wall: Ring = [[-318, 417], [-359, 417], [-359, 427], [-362.6, 427], [-362.6, 460], [-359, 460], [-359, 469.6], [-318, 469.6], [-318, 460], [-314.6, 460], [-314.6, 427], [-318, 427]];
  site.walls(gravel, wall, [8, 21.6], (face, u, length) => {
    if (length < 5) return;
    const main = length > 30 && (face.side === 'e' || face.side === 'w');
    const floor = face.side === 'e' && main ? 12.7 : groundBeside(face, (u[0] + u[1]) / 2);
    face.box(p.dark, u, [floor, floor + 2.7], [0, 0.03]);
    const bays = Math.round(length / pitch);
    face.repeat(u, bays, (c, width) => {
      const half = width / 2 - 0.35;
      for (const k of [-1, 0, 1]) face.box(p.glass, [c + k * half * 0.66 - half * 0.31, c + k * half * 0.66 + half * 0.31], [floor + 0.1, floor + 2.55], [0, 0.06]);
    });
    face.box(p.board, u, [floor + 2.7, floor + 3], [0, 0.12]);
    // Aggregate panels: a joint at mid height and one over every column line.
    face.box(p.joint, u, [16.95, 17.01], [0, 0.012]);
    if (face.side === 'n' || face.side === 's') {
      // The end walls are divided by plain columns under the edge of the folded roof.
      for (let i = 0; i <= bays; i++) {
        const c = Math.min(u[1] - 0.25, Math.max(u[0] + 0.25, u[0] + length * i / bays));
        face.box(shell, [c - 0.22, c + 0.22], [7.6, 21.8], [0, 0.45]);
      }
      face.box(shell, u, [21.3, 22], [0, 0.5]);
      return;
    }
    // Glazed trapezoids fill each fold, over the panels. Forked fins rise to the valleys.
    const zs: number[] = [];
    for (let k = -1; k < 14; k++) { const v = first + pitch * (k + 0.5); if (v > u[0] - 0.4 && v < u[1] + 0.4) zs.push(v); }
    for (let k = -1; k < 14; k++) {
      const c = first + pitch * k;
      if (c - 1.6 < u[0] || c + 1.6 > u[1]) continue;
      site.profile(p.dark, face.side, face.at, [[c - 1.75, 21.4], [c + 1.75, 21.4], [c + 0.75, 23.85], [c - 0.75, 23.85]], -0.4, 0.03);
    }
    for (const v of zs) {
      const depth = main ? 1.3 : 0.6;
      site.profile(shell, face.side, face.at, [[v - 0.2, 8], [v + 0.2, 8], [v + 0.2, 19.2], [v + 1.25, 22.3], [v - 1.25, 22.3], [v - 0.2, 19.2]], 0, depth);
      const out = face.side === 'e' ? 1 : -1, x: Range = [Math.min(face.at, face.at + out * depth), Math.max(face.at, face.at + out * depth)];
      site.block(x, [8, 22], [v - 0.2, v + 0.2]);
    }
  });
  site.block([-362.6, -314.6], [21.6, 23], [417, 469.6]);

  // Entrance terrace with a full-width flight down to the walk.
  site.box(p.board, [-315, -311.4], [10.6, 12.7], [425.6, 460.6]);
  site.block([-315, -311.4], [12.45, 12.7], [425.6, 460.6], true);
  site.steps(p.board, 'x', [425.6, 460.6], [-308, 11.45], [-311.4, 12.7]);
  const front = site.face('e', -314.6);
  natatorium(site, p);
  // The northern bay is closed by board-marked concrete with the name on it.
  front.box(p.board, [428.9, 433.5], [12.7, 15.75], [0, 0.16]);
  front.sign('GYMNASIUM', 431.2, 14.9, 0.4, 0.2);
  for (const u of [449.6, 454.4]) for (const d of [-1.05, 0, 1.05]) front.box(p.frame, [u + d - 0.05, u + d + 0.05], [12.7, 15.35], [0, 0.12]);
  front.box(p.glass, [440.4, 445.2], [12.75, 15.3], [0, 0.1]);
  for (const u of [440.4, 441.6, 442.8, 444, 445.2]) front.box(p.frame, [u - 0.05, u + 0.05], [12.7, 15.35], [0, 0.16]);
  return site.finish();
}

const clear = new WeakMap<object, { wall: THREE.MeshStandardMaterial; roof: THREE.MeshStandardMaterial }>();

/**
 * Natatorium (Liebhardt & Weston, 1968): an indoor pool behind glass walls, under seven glazed ridges. The outline and
 * the 14 ft height are the campus survey, the skylights and the pool are read off the aerial, and the posts, timber beams,
 * lanes and glazing bars come from the photograph on the recreation page.
 */
function natatorium(site: MuirSite, p: Palette) {
  const m = site.materials, floor = 8.9, top = 13.05, under = 12.6;
  let glass = clear.get(m);
  if (!glass) {
    const pane = (color: number, opacity: number) => new THREE.MeshStandardMaterial({ color, opacity, transparent: true, depthWrite: false, side: THREE.DoubleSide, roughness: 0.12, metalness: 0.1 });
    clear.set(m, glass = { wall: pane(0x3b423f, 0.34), roof: pane(0xc4d8dc, 0.36) });
  }
  const timber = m.plain(0xa98457, 0.85), deck = m.plain(0xa59a8c, 0.95), coping = m.plain(0x6d6254, 0.9), felt = m.plain(0x8b9088, 0.95);
  const roofX: Range = [-410.5, -372.7], roofZ: Range = [427.6, 460], wellX: Range = [-404.7, -377.7], wellZ: Range = [433, 454.2];
  const wallX: Range = [-409.7, -373.5], wallZ: Range = [428.4, 459.2];
  site.block(wallX, [8, top], wallZ);

  // Pool: six lanes of 7 ft by 25 yd, running east to west.
  const poolX: Range = [-404.6, -381.7], poolZ: Range = [436.5, 449.3], foot = floor - 1.2;
  site.box(m.plain(0x35b3c4, 0.08, 0.05), poolX, [foot, floor - 0.06], poolZ);
  site.box(deck, wallX, [foot, floor], [wallZ[0], poolZ[0]]);
  site.box(deck, wallX, [foot, floor], [poolZ[1], wallZ[1]]);
  site.box(deck, [wallX[0], poolX[0]], [foot, floor], poolZ);
  site.box(deck, [poolX[1], wallX[1]], [foot, floor], poolZ);
  for (const z of [poolZ[0] - 0.2, poolZ[1] + 0.2]) site.box(coping, [poolX[0] - 0.4, poolX[1] + 0.4], [floor, floor + 0.02], [z - 0.2, z + 0.2]);
  for (const x of [poolX[0] - 0.2, poolX[1] + 0.2]) site.box(coping, [x - 0.2, x + 0.2], [floor, floor + 0.02], poolZ);
  const lane = (poolZ[1] - poolZ[0]) / 6, rope = m.plain(0xd9b64a, 0.6), mark = m.plain(0x1c5261, 0.3);
  for (let i = 0; i < 6; i++) {
    const z = poolZ[0] + lane * (i + 0.5);
    site.box(mark, [poolX[0] + 1.6, poolX[1] - 1.6], [floor - 0.06, floor - 0.055], [z - 0.13, z + 0.13]);
    if (i) site.box(rope, poolX, [floor - 0.08, floor], [z - lane / 2 - 0.05, z - lane / 2 + 0.05]);
  }

  // Flat roof round the well, and timber beams under the valleys between the ridges.
  for (const [x, z] of [[roofX, [roofZ[0], wellZ[0]]], [roofX, [wellZ[1], roofZ[1]]], [[roofX[0], wellX[0]], wellZ], [[wellX[1], roofX[1]], wellZ]] as [Range, Range][]) {
    site.box(felt, x, [under + 0.1, top], z);
    site.box(p.soffit, x, [under, under + 0.1], z);
  }
  const pitch = (wellX[1] - wellX[0]) / 7, rise = 1.25, hip = 1.5, slopes: number[] = [];
  const bar = (a: readonly [number, number, number], b: readonly [number, number, number], size: number) => {
    const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b), length = from.distanceTo(to);
    const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), to.clone().sub(from).normalize());
    site.geometry(p.frame, new THREE.BoxGeometry(length, size, size).applyQuaternion(turn).translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2));
  };
  for (let i = 0; i <= 7; i++) {
    const width: Range = [wellX[0] + pitch * i - 0.16, wellX[0] + pitch * i + 0.16];
    site.box(timber, width, [11.95, under], wallZ);
    site.box(timber, width, [under, top + 0.12], wellZ);
  }
  for (let i = 0; i < 7; i++) {
    const x0 = wellX[0] + pitch * i + 0.16, x1 = x0 + pitch - 0.32, c = (x0 + x1) / 2, y = top + 0.12, [z0, z1] = wellZ;
    const north = [c, y + rise, z0 + hip] as const, south = [c, y + rise, z1 - hip] as const;
    const corners = [[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]] as const;
    for (const [a, b, d, e] of [[corners[3], corners[0], north, south], [corners[1], corners[2], south, north]] as const) slopes.push(...a, ...d, ...b, ...a, ...e, ...d);
    slopes.push(...corners[0], ...north, ...corners[1], ...corners[2], ...south, ...corners[3]);
    bar(north, south, 0.12);
    for (const [corner, tip] of [[corners[0], north], [corners[1], north], [corners[2], south], [corners[3], south]] as const) bar(corner, tip, 0.07);
    for (let k = 0; k <= 8; k++) {
      const z = z0 + hip + (z1 - z0 - 2 * hip) * k / 8;
      bar([x0, y, z], [c, y + rise, z], 0.06);
      bar([x1, y, z], [c, y + rise, z], 0.06);
    }
  }
  const skylight = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(slopes, 3));
  skylight.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(slopes.length / 3 * 2).fill(0), 2));
  skylight.computeVertexNormals();
  site.geometry(glass.roof, skylight);

  // Glass on concrete posts to the west, north and south. The changing rooms close the east side.
  for (const [side, at, u] of [['w', wallX[0], wallZ], ['n', wallZ[0], wallX], ['s', wallZ[1], wallX]] as [Side, number, Range][]) {
    const face = site.face(side, at), bays = Math.round((u[1] - u[0]) / pitch), width = (u[1] - u[0]) / bays;
    face.box(glass.wall, u, [floor, under], [-0.03, 0]);
    face.box(p.board, u, [foot, floor + 0.12], [-0.1, 0.12]);
    for (const y of [floor + 0.85, floor + 2.3]) face.box(p.frame, u, [y - 0.035, y + 0.035], [-0.06, 0.05]);
    for (let i = 0; i <= bays; i++) {
      const c = Math.min(u[1] - 0.17, Math.max(u[0] + 0.17, u[0] + width * i));
      face.box(p.board, [c - 0.17, c + 0.17], [foot, under], [-0.34, 0.06]);
      if (i < bays) for (const k of [1 / 3, 2 / 3]) face.box(p.frame, [c + width * k - 0.035, c + width * k + 0.035], [floor, under], [-0.06, 0.05]);
    }
  }
  site.box(p.board, [wallX[1] - 0.3, wallX[1]], [foot, under], wallZ);

  // Patio and spa to the south.
  site.box(m.plain(0xb9a78f, 0.95), [-406.2, -370.4], [foot, floor - 0.04], [wallZ[1], 466.6]);
  site.block([-406.2, -370.4], [foot, floor - 0.04], [wallZ[1], 466.6], true);
  site.geometry(coping, new THREE.CylinderGeometry(1.95, 1.95, 0.4, 24).scale(1, 1, 0.68).rotateY(-0.75).translate(-383.2, floor + 0.1, 462.9));
  site.geometry(m.plain(0x4fc0c4, 0.1), new THREE.CylinderGeometry(1.65, 1.65, 0.02, 24).scale(1, 1, 0.62).rotateY(-0.75).translate(-383.2, floor + 0.31, 462.9));
  site.block([-384.8, -381.6], [floor, floor + 0.3], [461.6, 464.2], true);
}
