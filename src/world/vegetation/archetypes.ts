import * as THREE from 'three';
import { ATLAS_CELLS, BARK_METERS, BARKS, cellUv, mulberry32, type AtlasCell, type BarkKind } from './atlas';

/**
 * Tree and shrub shapes in metres at a nominal size. Instances scale them to the surveyed height and
 * crown. The near and far versions grow from the same skeleton, so the switch keeps the silhouette.
 */
export interface PlantArchetype {
  height: number;
  crown: number;
  trunkRadius: number;
  near: THREE.BufferGeometry;
  far: THREE.BufferGeometry;
}

type V = THREE.Vector3;
const vec = (x: number, y: number, z: number): V => new THREE.Vector3(x, y, z);
const UP = vec(0, 1, 0);

interface Clump { at: V; radius: number; flat: number }
interface Limb { points: V[]; radii: number[]; major: boolean }
interface Skeleton { limbs: Limb[]; clumps: Clump[]; crownCentre: V }

class PlantBuilder {
  private position: number[] = [];
  private normal: number[] = [];
  private uv: number[] = [];
  private color: number[] = [];
  private tint: number[] = [];
  private bark: number[] = [];
  private index: number[] = [];

  private vertex(p: V, n: V, uv: [number, number], color: THREE.Color, tint: number, bark = [0, 0, 0]): number {
    this.position.push(p.x, p.y, p.z);
    this.normal.push(n.x, n.y, n.z);
    this.uv.push(...uv);
    this.color.push(color.r, color.g, color.b);
    this.tint.push(tint);
    this.bark.push(...bark);
    return this.tint.length - 1;
  }

  /** Tapered limb wrapped in a bark scan at its true scale, repeated a whole number of times round the limb. */
  tube(points: V[], radii: number[], sides: number, color: THREE.Color, bark: BarkKind): void {
    const girth = Math.PI * 2 * radii.reduce((sum, r) => sum + r, 0) / radii.length;
    const turns = Math.max(1, Math.round(girth / BARK_METERS[bark]));
    let length = points[0].x * 0.37 + points[0].z * 0.61;
    const rings: number[][] = [];
    for (let i = 0; i < points.length; i++) {
      const axis = points[Math.min(i + 1, points.length - 1)].clone().sub(points[Math.max(i - 1, 0)]).normalize();
      const side = Math.abs(axis.y) > 0.95 ? vec(1, 0, 0) : axis.clone().cross(UP).normalize();
      const a = side.clone().addScaledVector(axis, -side.dot(axis)).normalize();
      const b = axis.clone().cross(a);
      const ring: number[] = [];
      if (i > 0) length += points[i].distanceTo(points[i - 1]);
      for (let j = 0; j <= sides; j++) {
        const t = (j / sides) * Math.PI * 2;
        const n = a.clone().multiplyScalar(Math.cos(t)).addScaledVector(b, Math.sin(t));
        ring.push(this.vertex(points[i].clone().addScaledVector(n, radii[i]), n,
          [0, 0], color, 0, [turns * j / sides, -length * turns / girth * (bark === 'gum' ? 0.55 : 1), BARKS[bark] + 1]));
      }
      rings.push(ring);
    }
    for (let i = 0; i < rings.length - 1; i++) {
      for (let j = 0; j < sides; j++) {
        const [a, b, c, d] = [rings[i][j], rings[i][j + 1], rings[i + 1][j], rings[i + 1][j + 1]];
        this.index.push(a, b, c, b, d, c);
      }
    }
  }

  /** Leaf card. `normalAt` bends the lighting normal so a clump shades as a volume. */
  card(centre: V, right: V, up: V, cell: AtlasCell, normalAt: (p: V) => V, color: THREE.Color, tint = 1): void {
    const corner = (s: number, t: number): number => {
      const p = centre.clone().addScaledVector(right, s * 2 - 1).addScaledVector(up, t * 2 - 1);
      return this.vertex(p, normalAt(p), cellUv(cell, 0.01 + 0.98 * s, 0.01 + 0.98 * t), color, tint);
    };
    const [a, b, c, d] = [corner(0, 0), corner(1, 0), corner(0, 1), corner(1, 1)];
    this.index.push(a, b, c, b, d, c);
  }

  /** Solid pointed blade for agaves. */
  spike(base: V, tip: V, halfWidth: number, color: THREE.Color): void {
    const side = tip.clone().sub(base).cross(UP).normalize().multiplyScalar(halfWidth);
    const mid = base.clone().lerp(tip, 0.45).add(vec(0, -0.03, 0));
    const n = side.clone().cross(tip.clone().sub(base)).normalize();
    if (n.y < 0) n.negate();
    const at: Array<[V, number, number]> = [[base.clone().sub(side), 0.02, 0.02], [base.clone().add(side), 0.98, 0.02],
      [mid.clone().addScaledVector(side, -1.25), 0.02, 0.45], [mid.clone().addScaledVector(side, 1.25), 0.98, 0.45], [tip, 0.5, 0.98]];
    const v = at.map(([p, s, t]) => this.vertex(p, n, cellUv('flesh', s, t), color, 1));
    this.index.push(v[0], v[1], v[2], v[1], v[3], v[2], v[2], v[3], v[4]);
  }

  build(): THREE.BufferGeometry {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.position, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(this.normal, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.color, 3));
    geometry.setAttribute('aTint', new THREE.Float32BufferAttribute(this.tint, 1));
    geometry.setAttribute('aBark', new THREE.Float32BufferAttribute(this.bark, 3));
    geometry.setIndex(this.index);
    return geometry;
  }
}

interface Foliage {
  cell: AtlasCell;
  /** Card half-size in metres and cards per clump, near and far. */
  half: number;
  near: number;
  far: number;
  bark: BarkKind;
  barkTint?: number;
}

/** Turns a skeleton into near and far geometry. */
function grow(skeleton: Skeleton, leaf: Foliage, seed: number): { near: THREE.BufferGeometry; far: THREE.BufferGeometry } {
  const bark = new THREE.Color(leaf.barkTint ?? 0xffffff);
  const make = (far: boolean): THREE.BufferGeometry => {
    const builder = new PlantBuilder();
    const rng = mulberry32(seed);
    for (const limb of skeleton.limbs) {
      if (far && !limb.major) continue;
      const keep = limb.points.map((_, i) => i).filter((i) => !far || limb.points.length < 4 || i % 2 === 0 || i === limb.points.length - 1);
      builder.tube(keep.map((i) => limb.points[i]), keep.map((i) => limb.radii[i]), far ? 4 : limb.major ? 9 : 5, bark, leaf.bark);
    }
    const lowest = Math.min(...skeleton.clumps.map((c) => c.at.y));
    const highest = Math.max(...skeleton.clumps.map((c) => c.at.y));
    for (const clump of skeleton.clumps) {
      const count = far ? leaf.far : leaf.near;
      const half = leaf.half * (far ? 1.5 : 1);
      for (let i = 0; i < count; i++) {
        const angle = rng() * Math.PI * 2;
        const lift = rng() * 2 - 1;
        const reach = clump.radius * (far ? 0.35 : 0.42 + 0.5 * rng());
        const flat = Math.sqrt(1 - lift * lift);
        const at = clump.at.clone().add(vec(Math.cos(angle) * flat * reach, lift * reach * clump.flat, Math.sin(angle) * flat * reach));
        // Mostly upright sprays; every third card lies back so the crown also reads from above.
        const yaw = rng() * Math.PI * 2;
        const tilt = i % 3 === 2 ? 1 + 0.4 * rng() : (rng() - 0.5) * 0.9;
        const size = half * (0.8 + 0.4 * rng());
        const right = vec(Math.cos(yaw), 0, Math.sin(yaw)).multiplyScalar(size);
        const up = vec(-Math.sin(yaw) * Math.sin(tilt), Math.cos(tilt), Math.cos(yaw) * Math.sin(tilt)).multiplyScalar(size);
        // Leaves inside and under the crown are darker.
        const height = (clump.at.y - lowest) / Math.max(1, highest - lowest);
        const shade = THREE.MathUtils.clamp(0.8 + 0.13 * height + 0.13 * lift + (rng() - 0.5) * 0.14, 0.62, 1);
        builder.card(at, right, up, leaf.cell, (p) => p.clone().sub(clump.at).multiplyScalar(0.7 / clump.radius)
          .add(p.clone().sub(skeleton.crownCentre).normalize().multiplyScalar(0.6)).addScaledVector(UP, 0.55).normalize(),
        new THREE.Color(shade, shade, shade));
      }
    }
    return builder.build();
  };
  return { near: make(false), far: make(true) };
}

function bent(from: V, to: V, sag: number, steps: number): V[] {
  const mid = from.clone().lerp(to, 0.5).addScaledVector(UP, sag);
  return new THREE.QuadraticBezierCurve3(from, mid, to).getPoints(steps);
}

const taper = (from: number, to: number, count: number): number[] =>
  Array.from({ length: count }, (_, i) => from + (to - from) * (i / (count - 1)));

/**
 * Eucalyptus: a pale trunk bare for almost half its height, leaders that climb steeply, and separate
 * clumps of hanging leaves at the branch ends with sky between them.
 */
function gum(seed: number, crownBase: number, clumpScale: number, bark: number): PlantArchetype {
  const rng = mulberry32(seed);
  const height = 17;
  const crown = 4.4;
  const trunkRadius = 0.27;
  const limbs: Limb[] = [];
  const clumps: Clump[] = [];
  const fork = height * (crownBase + 0.06);
  const swing = rng() * Math.PI * 2;
  const trunk = [0, 0.22, 0.48, 0.76, 1].map((t) => vec(
    Math.cos(swing) * 0.5 * Math.sin(t * 2.6), fork * t - (t === 0 ? 0.5 : 0), Math.sin(swing) * 0.5 * Math.sin(t * 2.2)));
  limbs.push({ points: trunk, radii: [trunkRadius * 1.3, trunkRadius, trunkRadius * 0.9, trunkRadius * 0.8, trunkRadius * 0.7], major: true });
  const leaders = 3;
  for (let i = 0; i < leaders; i++) {
    const angle = swing + (i / leaders) * Math.PI * 2 + (rng() - 0.5) * 0.7;
    const reach = crown * (0.3 + 0.22 * rng());
    const top = vec(Math.cos(angle) * reach, height * (0.97 - 0.09 * i), Math.sin(angle) * reach);
    // Leaders leave the trunk at different heights, so the crown is deep instead of a flat umbrella.
    const start = trunk[trunk.length - 1].clone().lerp(trunk[3], i * 0.4);
    const leader = bent(start, top, -height * 0.05, 5);
    limbs.push({ points: leader, radii: taper(trunkRadius * 0.55, 0.05, leader.length), major: true });
    clumps.push({ at: top.clone().add(vec(0, -0.7, 0)), radius: 1.45 * clumpScale, flat: 1.05 });
    for (let k = 0; k < 4; k++) {
      const from = leader[1 + Math.min(k, 3)];
      const side = angle + (k % 2 ? 1 : -1) * (0.55 + 0.7 * rng());
      const out = crown * (0.9 - 0.13 * k) * (0.82 + 0.24 * rng());
      const end = vec(Math.cos(side) * out, Math.min(height * 0.95, from.y + 0.2 + 2.1 * rng()), Math.sin(side) * out);
      const branch = bent(from, end, 0.35, 3);
      limbs.push({ points: branch, radii: taper(0.085, 0.025, branch.length), major: false });
      clumps.push({ at: end.clone().add(vec(0, -0.7, 0)), radius: (1.1 + 0.4 * rng()) * clumpScale, flat: 1.15 });
    }
  }
  const { near, far } = grow({ limbs, clumps, crownCentre: vec(0, height * 0.72, 0) },
    { cell: 'gum', half: 1.12, near: 9, far: 3, bark: 'gum', barkTint: bark }, seed + 1);
  return { height, crown, trunkRadius, near, far };
}

/** Torrey pine: crooked trunk, long rising limbs and flat plates of needles in an open, broad crown. */
function torreyPine(seed: number): PlantArchetype {
  const rng = mulberry32(seed);
  const height = 12;
  const crown = 4.1;
  const trunkRadius = 0.26;
  const swing = rng() * Math.PI * 2;
  const lean = vec(Math.cos(swing), 0, Math.sin(swing));
  const trunk = [0, 0.2, 0.42, 0.66, 0.9].map((t, i) => vec(0, height * t - (i === 0 ? 0.5 : 0), 0)
    .addScaledVector(lean, 0.9 * Math.sin(t * 3)));
  const limbs: Limb[] = [{ points: trunk, radii: [trunkRadius * 1.25, trunkRadius, 0.22, 0.16, 0.07], major: true }];
  const clumps: Clump[] = [{ at: trunk[4].clone().add(vec(0, 0.35, 0)), radius: 1.6, flat: 0.45 }];
  for (let i = 0; i < 11; i++) {
    const t = 0.36 + 0.5 * (i / 10);
    const from = trunk[2].clone().lerp(i < 5 ? trunk[3] : trunk[4], i < 5 ? i / 5 : (i - 4) / 7);
    const angle = swing + i * 2.4 + (rng() - 0.5) * 0.5;
    const out = crown * (1.02 - 0.55 * (t - 0.36) / 0.5) * (0.72 + 0.34 * rng());
    const end = from.clone().add(vec(Math.cos(angle) * out, 0.6 + 1.5 * rng(), Math.sin(angle) * out));
    const branch = bent(from, end, -0.35, 3);
    limbs.push({ points: branch, radii: taper(0.1, 0.03, branch.length), major: i % 3 === 0 });
    clumps.push({ at: end, radius: 1.15 + 0.45 * rng(), flat: 0.38 });
    if (i % 2 === 0) clumps.push({ at: from.clone().lerp(end, 0.6).add(vec(0, 0.35, 0)), radius: 0.95, flat: 0.4 });
  }
  const { near, far } = grow({ limbs, clumps, crownCentre: vec(0, height * 0.6, 0) },
    { cell: 'needle', half: 0.95, near: 8, far: 3, bark: 'pine' }, seed + 1);
  return { height, crown, trunkRadius, near, far };
}

/** Dense broadleaf crown. `oval` stretches it upright (sycamore, Brisbane box); 0 spreads it (elm, wattle). */
function broadleaf(seed: number, oval: number): PlantArchetype {
  const rng = mulberry32(seed);
  const height = 10;
  const crown = 4;
  const trunkRadius = 0.19;
  const base = height * (0.27 - 0.05 * oval);
  const fork = vec(0.1, base, 0);
  const limbs: Limb[] = [{ points: [vec(0, -0.5, 0), vec(0.05, base * 0.5, 0.04), fork],
    radii: [trunkRadius * 1.35, trunkRadius, trunkRadius * 0.92], major: true }];
  const clumps: Clump[] = [];
  const middle = base + (height - base) * 0.52;
  const count = 19;
  for (let i = 0; i < count; i++) {
    const lift = 1 - 1.8 * ((i + 0.5) / count);
    const angle = i * 2.4 + rng() * 0.4;
    const ring = Math.sqrt(Math.max(0, 1 - lift * lift));
    const taperTop = oval && lift > 0 ? 1 - 0.35 * lift : 1;
    const out = (crown - 1) * ring * taperTop * (0.86 + 0.2 * rng());
    const at = vec(Math.cos(angle) * out, middle + lift * ((height - base) * 0.5 - 0.8) + (rng() - 0.5) * 0.4, Math.sin(angle) * out);
    clumps.push({ at, radius: 1.35 + 0.3 * rng(), flat: 0.8 });
    if (i % 2 === 0) {
      const branch = bent(fork, at, 0.4, 3);
      limbs.push({ points: branch, radii: taper(0.12, 0.03, branch.length), major: i % 6 === 0 });
    }
  }
  clumps.push({ at: vec(0, middle, 0), radius: 1.9, flat: 1 });
  const { near, far } = grow({ limbs, clumps, crownCentre: vec(0, middle - 0.6, 0) },
    { cell: 'leaf', half: 0.98, near: 8, far: 3, bark: 'broadleaf' }, seed + 1);
  return { height, crown, trunkRadius, near, far };
}

/** Mexican fan palm: thin tall trunk, a short skirt of dead fronds and a tight ball of fans. */
function fanPalm(): PlantArchetype {
  const height = 13;
  const crown = 2.4;
  const trunkRadius = 0.19;
  const bark = new THREE.Color(0xffffff);
  const make = (far: boolean): THREE.BufferGeometry => {
    const rng = mulberry32(1911);
    const builder = new PlantBuilder();
    const top = height - 1.5;
    builder.tube([vec(0, -0.4, 0), vec(0, 0.7, 0), vec(0.06, height * 0.45, 0), vec(0, top, 0)], [0.32, 0.21, 0.17, 0.15], far ? 4 : 9, bark, 'palm');
    const fans = far ? 14 : 34;
    for (let i = 0; i < fans; i++) {
      const t = i / (fans - 1);
      const dead = t > 0.84;
      const pitch = dead ? -1.25 : 1.35 - 2 * (t / 0.84);
      const yaw = i * 2.4;
      const direction = vec(Math.cos(yaw) * Math.cos(pitch), Math.sin(pitch), Math.sin(yaw) * Math.cos(pitch));
      const stalk = dead ? 0.35 : 0.75;
      const half = (far ? 0.95 : 0.74) * (0.9 + rng() * 0.2);
      const start = vec(0, top + (dead ? -0.1 : 0.15), 0);
      const across = direction.clone().cross(UP).normalize();
      const reach = direction.clone().addScaledVector(UP, -0.16).normalize();
      const color = dead ? new THREE.Color(0xa98a5c) : new THREE.Color().setScalar(0.72 + 0.28 * (1 - t));
      builder.card(start.addScaledVector(direction, stalk + half * 0.72), across.multiplyScalar(half), reach.multiplyScalar(half), 'fan',
        () => direction.clone().multiplyScalar(0.6).addScaledVector(UP, 0.8).normalize(), color, dead ? 0 : 1);
      if (!far && !dead) builder.tube([vec(0, top, 0), vec(0, top, 0).addScaledVector(direction, stalk)], [0.03, 0.02], 3, new THREE.Color(0xd0dc98), 'palm');
    }
    return builder.build();
  };
  return { height, crown, trunkRadius, near: make(false), far: make(true) };
}

/** Sparse flower clusters laid over a spreading broadleaf crown (coral tree, jacaranda, wattle). */
function blossom(): PlantArchetype {
  const rng = mulberry32(1938);
  const builder = new PlantBuilder();
  const centre = vec(0, 6.2, 0);
  for (let i = 0; i < 26; i++) {
    const lift = 0.95 - 1.25 * (i / 25);
    const ring = Math.sqrt(Math.max(0, 1 - lift * lift));
    const angle = i * 2.4;
    const at = centre.clone().add(vec(Math.cos(angle) * ring * 3.6, lift * 3.5, Math.sin(angle) * ring * 3.6));
    const yaw = rng() * Math.PI;
    const tilt = rng() * 1.2;
    const half = 0.5 + 0.3 * rng();
    builder.card(at, vec(Math.cos(yaw), 0, Math.sin(yaw)).multiplyScalar(half),
      vec(-Math.sin(yaw) * Math.sin(tilt), Math.cos(tilt), Math.cos(yaw) * Math.sin(tilt)).multiplyScalar(half), 'blossom',
      (p) => p.clone().sub(centre).normalize().addScaledVector(UP, 0.4).normalize(), new THREE.Color(1, 1, 1));
  }
  const geometry = builder.build();
  return { height: 10, crown: 4, trunkRadius: 0, near: geometry, far: geometry };
}

interface Mound { cell: AtlasCell; seed: number; radius: number; height: number; half: number; near: number; far: number; bouquet?: boolean; flowers?: { count: number; color: number; half: number } }

/** Shrub: leaf cards set over a dome and leaning outwards, shaded dark towards the ground. */
function mound({ cell, seed, radius, height, half, near, far, bouquet, flowers }: Mound): PlantArchetype {
  const make = (cards: number, size: number): THREE.BufferGeometry => {
    const rng = mulberry32(seed);
    const builder = new PlantBuilder();
    const centre = vec(0, height * 0.35, 0);
    const outward = (p: V) => vec(p.x / radius, (p.y - centre.y) / height + 0.45, p.z / radius).normalize();
    const place = (lift: number, angle: number, inset: number) => {
      const ring = Math.sqrt(Math.max(0, 1 - lift * lift));
      return vec(Math.cos(angle) * ring * (radius - half * inset), Math.max(half * 0.62, lift * (height - half * inset)), Math.sin(angle) * ring * (radius - half * inset));
    };
    // Wiry shrubs send all their stems out of one root.
    for (let i = 0; bouquet && i < cards; i++) {
      const lift = 0.3 + 0.7 * ((i + 0.5) / cards) ** 0.6, angle = i * 2.4 + rng() * 0.6, ring = Math.sqrt(1 - lift * lift);
      const tip = vec(Math.cos(angle) * ring * radius, lift * height, Math.sin(angle) * ring * radius).multiplyScalar(0.86 + 0.24 * rng());
      const root = tip.clone().multiplyScalar(0.12).add(vec(0, -0.06, 0)), up = tip.clone().sub(root).multiplyScalar(0.5);
      const side = up.clone().cross(vec(Math.cos(angle + 1.3 + rng()), 0.2, Math.sin(angle + 1.3 + rng()))).normalize().multiplyScalar(size * (0.85 + 0.3 * rng()));
      builder.card(root.clone().add(up), side, up, cell, outward, new THREE.Color().setScalar(0.74 + 0.26 * lift - 0.1 * rng()));
    }
    for (let i = 0; !bouquet && i < cards; i++) {
      const lift = ((i + 0.5) / cards) ** 0.8, angle = i * 2.4 + rng() * 0.6;
      const at = place(lift, angle, 0.72);
      const s = size * (0.85 + 0.3 * rng()), lean = 0.05 + lift * 1.1 + (rng() - 0.5) * 1.1, yaw = angle + (rng() - 0.5) * 1.5;
      const right = vec(-Math.sin(yaw), 0, Math.cos(yaw)).multiplyScalar(s);
      const up = vec(-Math.cos(yaw) * Math.sin(lean), Math.cos(lean), -Math.sin(yaw) * Math.sin(lean)).multiplyScalar(s);
      builder.card(at, right, up, cell, outward, new THREE.Color().setScalar(THREE.MathUtils.clamp(0.62 + 0.4 * at.y / height + (rng() - 0.5) * 0.12, 0.5, 1)));
    }
    // Upright leaves through the middle carry the crown down to the soil, so no gap shows below the outer cards.
    for (let i = 0; !bouquet && i < 3; i++) {
      const yaw = i / 3 * Math.PI + 0.3, wide = radius * 0.86, tall = height * 0.5;
      builder.card(vec(0, tall * 0.86, 0), vec(Math.cos(yaw) * wide, 0, Math.sin(yaw) * wide), vec(0, tall, 0), cell,
        (p) => vec(p.x / radius, 0.5, p.z / radius).normalize(), new THREE.Color().setScalar(0.56));
    }
    if (flowers) {
      const color = new THREE.Color(flowers.color), count = Math.ceil(flowers.count * Math.min(1, cards / near));
      for (let i = 0; i < count; i++) {
        const at = place(0.35 + 0.65 * rng(), rng() * Math.PI * 2, 0.1), yaw = rng() * Math.PI, s = flowers.half * (0.8 + 0.5 * rng()) * (cards < near ? 1.5 : 1);
        builder.card(at, vec(Math.cos(yaw), 0, Math.sin(yaw)).multiplyScalar(s), vec(-Math.sin(yaw) * 0.75, 0.66, Math.cos(yaw) * 0.75).multiplyScalar(s),
          'blossom', outward, color, 0);
      }
    }
    return builder.build();
  };
  return { height, crown: radius, trunkRadius: 0, near: make(near, half), far: make(far, half * 1.45) };
}

/** Upright cards crossed at the root, for strap leaves and bunch grasses. */
function clump(cell: AtlasCell, cards: number, half: number, lift: number): PlantArchetype {
  const rng = mulberry32(77 + cards);
  const builder = new PlantBuilder();
  for (let i = 0; i < cards; i++) {
    const yaw = (i / cards) * Math.PI + (rng() - 0.5) * 0.3, size = half * (0.85 + 0.3 * rng());
    const at = vec((rng() - 0.5) * half * 0.35, size * lift, (rng() - 0.5) * half * 0.35);
    const tip = vec(-Math.sin(yaw) * (rng() - 0.5) * 0.7, lift, Math.cos(yaw) * (rng() - 0.5) * 0.7).multiplyScalar(size);
    builder.card(at, vec(Math.cos(yaw), 0, Math.sin(yaw)).multiplyScalar(size), tip, cell,
      (p) => vec(p.x, 0.9, p.z).normalize(), new THREE.Color().setScalar(0.82 + 0.18 * rng()));
  }
  const geometry = builder.build();
  return { height: half * 2 * lift, crown: half, trunkRadius: 0, near: geometry, far: geometry };
}

/** Clipped hedge: 0.9 m of a run, drawn along local x. */
function hedge(): PlantArchetype {
  const make = (rows: number): THREE.BufferGeometry => {
    const rng = mulberry32(1955), builder = new PlantBuilder(), [w, h, d] = [0.5, 0.95, 0.34];
    const shade = (y: number) => new THREE.Color().setScalar(0.6 + 0.4 * y / h);
    for (const side of [-1, 1]) for (let i = 0; i < rows; i++) for (let j = 0; j < rows; j++) {
      const y = h * (j + 0.5) / rows, half = Math.max(w * 2, h) / rows * 0.78;
      builder.card(vec(w * (2 * (i + 0.5) / rows - 1), y, side * d), vec(half, 0, side * 0.05 * (rng() - 0.5)), vec(0, half, -side * 0.12 * half), 'dense',
        () => vec(0, 0.45, side).normalize(), shade(y));
    }
    for (const x of [-1, 1]) builder.card(vec(x * w, h * 0.5, 0), vec(0, 0, 0.5), vec(0, 0.55, 0), 'dense', () => vec(x, 0.4, 0).normalize(), shade(h * 0.5));
    for (let i = 0; i < rows; i++) builder.card(vec(w * (2 * (i + 0.5) / rows - 1), h, 0), vec(w * 1.5 / rows, 0.03 * (rng() - 0.5), 0), vec(0, 0.02, -d * 1.25), 'dense', () => UP, shade(h));
    return builder.build();
  };
  return { height: 0.95, crown: 0.5, trunkRadius: 0, near: make(2), far: make(1) };
}

/** Spreading mat: overlapping leaf cards that lie almost flat. */
function mat(cell: AtlasCell, height: number, tint: number): PlantArchetype {
  const rng = mulberry32(31 + ATLAS_CELLS.indexOf(cell)), builder = new PlantBuilder(), white = new THREE.Color(1, 1, 1);
  builder.card(vec(0, height, 0), vec(0.62, 0, 0), vec(0, 0, -0.62), cell, () => UP, white, tint);
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * Math.PI * 2 + rng() * 0.4, c = Math.cos(a), s = Math.sin(a);
    builder.card(vec(c * 0.46, height * 0.5, s * 0.46), vec(-s * 0.5, 0, c * 0.5), vec(-c * 0.42, height * 0.75, -s * 0.42), cell,
      () => vec(c * 0.35, 1, s * 0.35).normalize(), white.clone().multiplyScalar(0.86), tint);
  }
  const geometry = builder.build();
  return { height, crown: 0.95, trunkRadius: 0, near: geometry, far: geometry };
}

/** Rosette of solid blades. An aloe is smaller and greener, with torch-shaped flower spikes. */
function agave(aloe = false): PlantArchetype {
  const builder = new PlantBuilder();
  for (let i = 0; i < 15; i++) {
    const t = i / 14;
    const angle = i * 2.4;
    const pitch = 0.35 + 0.95 * t;
    const length = 0.62 - 0.14 * t;
    const tip = vec(Math.cos(angle) * Math.cos(pitch) * length, 0.06 + Math.sin(pitch) * length, Math.sin(angle) * Math.cos(pitch) * length);
    builder.spike(vec(Math.cos(angle) * 0.06, 0.03, Math.sin(angle) * 0.06), tip, 0.06, new THREE.Color().setScalar(0.78 + 0.22 * t));
  }
  if (aloe) {
    for (const [x, z, h] of [[0.05, 0.03, 0.95], [-0.08, 0.05, 0.8], [0.02, -0.09, 0.72]]) {
      for (const [c, s] of [[1, 0], [0, 1]]) {
        builder.card(vec(x, h - 0.16, z), vec(0.055 * c, 0, 0.055 * s), vec(0, 0.17, 0), 'blossom', () => UP, new THREE.Color(0xe2582c), 0);
        builder.card(vec(x * 0.6, h * 0.42, z * 0.6), vec(0.012 * c, 0, 0.012 * s), vec(x * 0.4, h * 0.42, z * 0.4), 'flesh', () => UP, new THREE.Color(0xb08a64), 0);
      }
    }
  }
  const geometry = builder.build();
  return { height: 0.65, crown: 0.62, trunkRadius: 0, near: geometry, far: geometry };
}

export function createArchetypes() {
  return {
    gumTall: gum(1960, 0.38, 1, 0xf2ebdd),
    gumForked: gum(1978, 0.3, 1.06, 0xe6dccb),
    gumLemon: gum(1995, 0.44, 0.9, 0xfffaf0),
    pineBroad: torreyPine(1972),
    pineLeaning: torreyPine(1889),
    broadSpreading: broadleaf(1967, 0),
    broadUpright: broadleaf(1971, 1),
    fanPalm: fanPalm(),
    blossom: blossom(),
    shrub: mound({ cell: 'leaf', seed: 81, radius: 0.72, height: 0.95, half: 0.36, near: 18, far: 6 }),
    evergreen: mound({ cell: 'dense', seed: 82, radius: 1.2, height: 1.75, half: 0.46, near: 34, far: 9 }),
    sage: mound({ cell: 'sage', seed: 83, radius: 0.78, height: 0.9, half: 0.42, near: 15, far: 6, bouquet: true }),
    buckwheat: mound({ cell: 'sage', seed: 84, radius: 0.62, height: 0.6, half: 0.33, near: 12, far: 5, bouquet: true, flowers: { count: 9, color: 0xb98362, half: 0.13 } }),
    bloom: mound({ cell: 'leaf', seed: 85, radius: 0.74, height: 0.92, half: 0.36, near: 16, far: 6, flowers: { count: 14, color: 0xc93f86, half: 0.14 } }),
    // White rhaphiolepis and rockrose.
    paleBloom: mound({ cell: 'leaf', seed: 86, radius: 0.74, height: 0.92, half: 0.36, near: 16, far: 6, flowers: { count: 14, color: 0xf6efe4, half: 0.12 } }),
    hedge: hedge(),
    strap: clump('strap', 5, 0.52, 0.9),
    grass: clump('plume', 5, 0.52, 0.92),
    meadow: clump('plume', 4, 0.46, 0.6),
    agave: agave(),
    aloe: agave(true),
    iceplant: mat('succulent', 0.17, 1),
    mat: mat('cover', 0.26, 1),
  };
}
export type ArchetypeId = keyof ReturnType<typeof createArchetypes>;
