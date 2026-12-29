import * as THREE from 'three';
import type { XZ } from '../drape';

const ASPHALT = new THREE.Color(0x4b4c4d);

export type Height = (x: number, z: number) => number;

/** Paint on the ground as flat shapes, so every edge stays sharp. All shapes share one mesh. */
export class Paint {
  private readonly position: number[] = [];
  private readonly tint: number[] = [];
  private readonly color = new THREE.Color();
  private wear = 0;

  constructor(private readonly height: Height) {}

  /** `wear` is how far the paint may fade into the asphalt, in patches. */
  use(hex: number, wear = 0): this { this.color.setHex(hex); this.wear = wear; return this; }

  private corner([x, z]: XZ): void {
    this.position.push(x, this.height(x, z), z);
    const { r, g, b } = this.color, fade = this.wear * (0.5 + 0.5 * Math.sin(x * 2.1 + z * 0.31) * Math.sin(z * 0.23 - x * 0.7));
    this.tint.push(r + (ASPHALT.r - r) * fade, g + (ASPHALT.g - g) * fade, b + (ASPHALT.b - b) * fade);
  }

  /** A convex outline small enough to lie flat, in either direction. */
  shape(ring: readonly XZ[]): this {
    const area = ring.reduce((sum, [x, z], i) => { const [nx, nz] = ring[(i + 1) % ring.length]; return sum + x * nz - nx * z; }, 0);
    const up = area < 0 ? ring : [...ring].reverse();
    for (let i = 1; i + 1 < up.length; i++) { this.corner(up[0]); this.corner(up[i]); this.corner(up[i + 1]); }
    return this;
  }

  /** A straight band from a to b, in pieces that follow the ground. */
  band(a: XZ, b: XZ, width: number, step = 0.8): this {
    const dx = b[0] - a[0], dz = b[1] - a[1], length = Math.hypot(dx, dz) || 1, nx = -dz / length * width / 2, nz = dx / length * width / 2;
    const pieces = Math.max(1, Math.ceil(length / step)), at = (k: number, s: number): XZ => [a[0] + dx * k / pieces + nx * s, a[1] + dz * k / pieces + nz * s];
    for (let k = 0; k < pieces; k++) this.shape([at(k, -1), at(k, 1), at(k + 1, 1), at(k + 1, -1)]);
    return this;
  }

  line(points: readonly XZ[], width: number, dash?: readonly [mark: number, gap: number]): this {
    let at = 0;
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1], b = points[i], length = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const on = (t: number): XZ => [a[0] + (b[0] - a[0]) * t / length, a[1] + (b[1] - a[1]) * t / length];
      if (!dash) this.band(a, b, width);
      else for (let s = -(at % (dash[0] + dash[1])); s < length; s += dash[0] + dash[1]) {
        const from = Math.max(0, s), to = Math.min(length, s + dash[0]);
        if (to - from > 0.05) this.band(on(from), on(to), width);
      }
      at += length;
    }
    return this;
  }

  /** A band between two offsets from a line, in one piece along bends. `at` gives the point at a distance and offset. */
  ribbon(at: (along: number, aside: number) => XZ, from: number, to: number, a: number, b: number, step = 2.3): this {
    const pieces = Math.max(1, Math.ceil((to - from) / step)), s = (k: number) => from + (to - from) * k / pieces;
    for (let k = 0; k < pieces; k++) this.shape([at(s(k), a), at(s(k), b), at(s(k + 1), b), at(s(k + 1), a)]);
    return this;
  }

  /** Two nested angles that point along the way of traffic, before and after a speed table. */
  chevron(at: XZ, heading: XZ): this {
    const angle = (half: number, tip: number, foot: number, w: number): XZ[][] => [-1, 1].map((s): XZ[] => [[0, tip], [s * half, foot], [s * (half - w), foot], [0, tip - w * 2]]);
    return this.symbol(at, heading, [...angle(0.85, 0.9, -0.9, 0.3), ...angle(0.32, -0.2, -0.9, 0.3)]);
  }

  /** Puts a symbol drawn in metres (u right, v ahead) at a point, seen upright by someone who travels along `heading`. */
  private symbol(at: XZ, heading: XZ, rings: ReadonlyArray<readonly XZ[]>): this {
    const [hx, hz] = heading;
    for (const ring of rings) this.shape(ring.map(([u, v]): XZ => [at[0] - hz * u + hx * v, at[1] + hx * u + hz * v]));
    return this;
  }

  arrow(at: XZ, heading: XZ): this {
    return this.symbol(at, heading, [[[-0.07, -0.85], [0.07, -0.85], [0.07, 0.25], [-0.07, 0.25]], [[-0.27, 0.2], [0.27, 0.2], [0, 0.9]]]);
  }

  /** A row of teeth that point at whoever has to give way. */
  yield(at: XZ, heading: XZ): this {
    return this.symbol(at, heading, [-0.4, 0, 0.4].map((u): XZ[] => [[u - 0.15, 0.24], [u + 0.15, 0.24], [u, -0.24]]));
  }

  cyclist(at: XZ, heading: XZ): this { return this.symbol(at, heading, CYCLIST); }

  mesh(name: string, material?: THREE.Material): THREE.Mesh {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.position, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.tint, 3));
    geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(geometry, material ?? new THREE.MeshStandardMaterial({ name: 'lane paint', vertexColors: true, roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
    mesh.name = name;
    mesh.receiveShadow = true;
    return mesh;
  }
}

/** Bicycle and rider from the side, stretched along the lane like other road symbols. */
const CYCLIST: XZ[][] = (() => {
  const rings: XZ[][] = [], TALL = 1.5;
  const bar = (ax: number, ay: number, bx: number, by: number, width: number) => {
    const length = Math.hypot(bx - ax, by - ay), nx = -(by - ay) / length * width / 2, ny = (bx - ax) / length * width / 2;
    rings.push([[ax + nx, ay + ny], [bx + nx, by + ny], [bx - nx, by - ny], [ax - nx, ay - ny]]);
  };
  const round = (x: number, y: number, outer: number, inner: number, sides: number) => {
    const p = (r: number, i: number): XZ => [x + r * Math.cos(i * 2 * Math.PI / sides), y + r * Math.sin(i * 2 * Math.PI / sides)];
    if (!inner) rings.push(Array.from({ length: sides }, (_, i) => p(outer, i)));
    else for (let i = 0; i < sides; i++) rings.push([p(inner, i), p(outer, i), p(outer, i + 1), p(inner, i + 1)]);
  };
  for (const x of [-0.29, 0.29]) round(x, 0.2, 0.2, 0.14, 16);
  bar(-0.29, 0.2, -0.05, 0.2, 0.05); bar(-0.05, 0.2, 0.2, 0.47, 0.05); bar(-0.29, 0.2, -0.13, 0.47, 0.05); bar(-0.13, 0.47, 0.2, 0.47, 0.05);
  bar(-0.05, 0.2, -0.15, 0.52, 0.05); bar(0.29, 0.2, 0.18, 0.56, 0.05); bar(0.18, 0.56, 0.29, 0.58, 0.05);
  bar(-0.16, 0.6, 0.03, 0.92, 0.12); bar(0.03, 0.88, 0.2, 0.62, 0.07); bar(-0.14, 0.57, 0.06, 0.45, 0.08); bar(0.06, 0.46, 0, 0.2, 0.07);
  round(0.12, 1.04, 0.09, 0, 12);
  return rings.map((ring) => ring.map(([u, v]): XZ => [u, (v - 0.56) * TALL]));
})();
