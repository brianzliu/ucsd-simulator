import type * as THREE from 'three';
import type { DistrictMaterials, FacadeEdge, PlanPoint } from '../facadeKit';
import type { Build, Ring } from '../health/kit';
import { groveMirror } from './mirror';

const cache = new WeakMap<DistrictMaterials, ReturnType<typeof make>>();

/** Colours read from the Theatre District, Eighth College and support building photographs. */
function make(m: DistrictMaterials) {
  return {
    mirror: groveMirror(),
    precast: m.masonry(0xdccdc0), precastJoint: m.plain(0xf0ebe2, 0.8), redwood: m.plain(0xb58a62, 0.85), redwoodLine: m.plain(0x8a6547, 0.9), redwoodTrim: m.plain(0x8a6547, 0.85),
    forum: m.masonry(0x9b949b), forumJoint: m.plain(0x6d676d, 0.9), bronzeFrame: m.plain(0x4a4541, 0.5, 0.35), balcony: m.plain(0x9a8a7a, 0.42, 0.5), steelBlack: m.plain(0x2c2927, 0.55, 0.35),
    cube: m.masonry(0xb9bab7), danceJoint: m.plain(0x8d736e, 0.9), groove: m.plain(0x4c3d3b, 0.9), downlight: m.glass(0xf2ead6, 0xffe2ad), wovenShade: m.glass(0xcdb58c, 0xffcf8a),
    limeWall: m.masonry(0xbccb62), lawnRoof: m.plain(0x7d9152, 1), mainGreen: m.plain(0x2f9a68, 0.5, 0.1), siding: m.plain(0xa58d8f, 0.75, 0.1), sidingDark: m.plain(0x7a686b, 0.85), sandSoffit: m.masonry(0xd9a878), fascia: m.plain(0x9a948b, 0.7),
    mustard: m.masonry(0xc9b469), block: m.masonry(0xc6c4c0), blockPale: m.masonry(0xf2ede2), post: m.plain(0xb08a35, 0.6), mauve: m.masonry(0xc9b0aa),
    plaster: m.masonry(0xc6c2bc), plasterPale: m.masonry(0xdad6ce), boards: m.plain(0xc98f60, 0.85),
    dance: m.masonry(0xe3c2c2), zinc: m.plain(0x8d9698, 0.45, 0.45), rusted: m.plain(0xa89478, 0.4, 0.55), canopy: m.plain(0x2b2927, 0.6, 0.3),
    white: m.masonry(0xf9f8f4), whiteWarm: m.masonry(0xe2ddd2), joint: m.plain(0xb9b9b5, 0.8), bronze: m.masonry(0xb9b1a5), bronzeDark: m.plain(0x625d57, 0.6, 0.25),
    fin: m.plain(0xd2cbbf, 0.55, 0.2), gold: m.plain(0xd2a650, 0.65), amber: m.plain(0xcb8a50, 0.65), orange: m.plain(0xbf6c48, 0.65), crimson: m.plain(0xa85848, 0.65),
    darkRoof: m.masonry(0x5f656b), panel: m.plain(0x666d72, 0.6, 0.2), timber: m.plain(0xc89a5c, 0.7), timberDark: m.plain(0x8e6a45, 0.75),
    aggregate: m.masonry(0xb59d8c), tilePale: m.masonry(0xddd6c8), tileWarm: m.masonry(0xcdb798), mulch: m.masonry(0x7a5a44), gravel: m.masonry(0xa49784), asphalt: m.masonry(0x6b6c6d),
    navy: m.plain(0x24376b, 0.85), courtOrange: m.plain(0xd98a2b, 0.85), line: m.plain(0xf4f2ea, 0.8), turf: m.plain(0x3f6f45, 1), lawn: m.plain(0x6c8f49, 1),
    boulder: m.masonry(0xb9b3a8), maroon: m.plain(0x5b2a25, 0.7), signLime: m.plain(0xb9c43c, 0.65),
  };
}

export type Tones = ReturnType<typeof make>;

export function tones(b: Build): Tones {
  let found = cache.get(b.m);
  if (!found) cache.set(b.m, found = make(b.m));
  return found;
}

/** A plain block: solid walls, coping, and optional window rows on chosen walls. */
export function block(b: Build, wall: THREE.Material, ring: Ring, top: number, o: {
  rows?: ReadonlyArray<readonly [number, number]>; bay?: number; pier?: number; end?: number; lites?: number; glass?: THREE.Material;
  /** Points near the walls that have windows; every wall when omitted. */
  near?: readonly PlanPoint[]; coping?: THREE.Material; roof?: THREE.Material; parapet?: number;
} = {}) {
  const { rows = [], glass = b.p.glassDark, parapet = 0.5 } = o;
  const foot = b.body(rows.length ? glass : wall, ring, top - parapet, { roof: o.roof });
  const open = o.near?.map(([x, z]) => b.face(ring, x, z).index);
  for (const e of b.edges(ring)) {
    const windows = rows.length > 0 && (!open || open.includes(e.index));
    if (windows) b.openings(wall, e, foot, top, { rows, bay: o.bay ?? 3, pier: o.pier ?? 1.2, end: o.end, lites: o.lites ?? 2, frame: b.p.frame, depth: 0.24 });
    else b.clad(wall, e, foot, top, 0, e.length, 0.24);
    b.clad(o.coping ?? b.p.frame, e, top, top + 0.09, 0, e.length, 0.32, -0.06);
  }
  return foot;
}

/** Runs a callback at even steps along a polyline, for posts, slats and curved walls. */
export function along(points: Ring, step: number, put: (x: number, z: number, yaw: number, i: number, length: number) => void) {
  let i = 0;
  for (let k = 0; k + 1 < points.length; k++) {
    const [a, c] = [points[k], points[k + 1]], length = Math.hypot(c[0] - a[0], c[1] - a[1]), n = Math.max(1, Math.round(length / step));
    const yaw = -Math.atan2(c[1] - a[1], c[0] - a[0]);
    for (let j = 0; j < n; j++) put(a[0] + (c[0] - a[0]) * (j + 0.5) / n, a[1] + (c[1] - a[1]) * (j + 0.5) / n, yaw, i++, length / n);
  }
}

/** Free-standing wall along a polyline, with optional gaps given as distances from the start. */
export function freeWall(b: Build, mat: THREE.Material, points: Ring, top: number, depth: number, gaps: ReadonlyArray<readonly [from: number, to: number, head: number]> = []) {
  let run = 0;
  for (let k = 0; k + 1 < points.length; k++) {
    const e = b.run(points[k], points[k + 1]), foot = Math.min(b.ground(...e.a), b.ground(...e.b)) - 0.8;
    const cuts = gaps.map(([p, q, head]) => [Math.max(0, p - run), Math.min(e.length, q - run), head] as const).filter(([p, q]) => q > p + 0.01);
    let u = 0;
    for (const [p, q, head] of [...cuts, [e.length, e.length, top] as const]) {
      if (p > u) { b.on(mat, e, u, p, foot, top, -depth / 2, depth); const [x, z] = b.at(e, (u + p) / 2); b.collide(x, z, foot, top, p - u, depth, e.yaw); }
      if (q > p && head < top) b.on(mat, e, p, q, head, top, -depth / 2, depth);
      u = q;
    }
    run += e.length;
  }
}

/** Flat canopy on slim posts. */
export function canopy(b: Build, mat: THREE.Material, ring: Ring, top: number, thickness: number, posts: Ring = [], post: THREE.Material = mat, soffit = mat) {
  b.prism(mat, mat, ring, top - thickness, top);
  if (soffit !== mat) b.prism(soffit, soffit, ring, top - thickness - 0.05, top - thickness);
  for (const [x, z] of posts) { const g = b.ground(x, z); b.mass(post, x, z, g - 0.4, top - thickness, 0.2, 0.2); }
}

export function rail(b: Build, mat: THREE.Material, e: FacadeEdge, y: number, out = 0, u0 = 0, u1 = e.length) {
  b.on(mat, e, u0, u1, y + 1, y + 1.06, out, 0.06);
  b.uprights(mat, e, y, y + 1, 0.45, 0.03, 0.03, out, u0, u1);
}
