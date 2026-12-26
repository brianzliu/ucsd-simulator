/**
 * The room of LionTree Arena in its own axes: x across the court, z along it towards the video board, y up from the hardwood.
 * Shapes and colours follow photographs (map-agents/areas/rimac/refs/SOURCES.md). Depths, heights and row counts are inferred from them.
 */
import * as THREE from 'three';
import type { ColliderBox } from '../../types/world';
import { APRON_U, APRON_V, HALF_L, RIM, ShotClock, championBanner, flag, paintCourt, sign, tridentPanel } from './graphics';

export const ROWS = 17, RISE = 0.36, TREAD = 0.82, FRONT = 11.4, STAND = 21.4, AISLE = 1.2, CONCOURSE = 6.48;
const BACK = FRONT + ROWS * TREAD, WALL_U = BACK + 5.6, INNER_V = 28, WALL_V = 33.6, ROOF = 15.2;
const SECTIONS = 5, SECTION = (STAND * 2 - AISLE * (SECTIONS + 1)) / SECTIONS, PITCH = 0.545;
/** The lower bleachers at the lobby end. */
const LOW_ROWS = 8, LOW_FRONT = -20.4, LOW_HALF = 9;
/** The low bleachers behind the basket nearest the lobby. */
export const STUDENT_SECTION = SECTIONS * 2;
const STUDENT_STAIR_X = -10.2, STUDENT_STAIR_WIDTH = 1.65;

/** One seat: hips here, looking along `yaw`, with the feet on `y`. */
export interface Seat { x: number; y: number; z: number; yaw: number; section: number; row: number; /** Next to an aisle, with the place to stand up on. */ aisle?: { x: number; z: number } }

/** Unit shapes placed many times over, one draw for each material. */
class Kit {
  private readonly parts = new Map<string, { geometry: THREE.BufferGeometry; material: THREE.Material; at: THREE.Matrix4[] }>();
  private static readonly cube = new THREE.BoxGeometry(1, 1, 1);
  private static readonly tube = new THREE.CylinderGeometry(0.5, 0.5, 1, 10);
  put(geometry: THREE.BufferGeometry, material: THREE.Material, matrix: THREE.Matrix4): void {
    const key = geometry.uuid + material.uuid;
    let part = this.parts.get(key);
    if (!part) this.parts.set(key, part = { geometry, material, at: [] });
    part.at.push(matrix.clone());
  }
  private readonly m = new THREE.Matrix4(); private readonly p = new THREE.Vector3(); private readonly q = new THREE.Quaternion(); private readonly s = new THREE.Vector3(); private readonly a = new THREE.Vector3(); private readonly up = new THREE.Vector3(0, 1, 0);
  /** A box from its lowest corner to its highest. */
  box(material: THREE.Material, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): void {
    this.put(Kit.cube, material, this.m.compose(this.p.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), this.q.identity(), this.s.set(x1 - x0, y1 - y0, z1 - z0)));
  }
  /** A round bar between two points. */
  bar(material: THREE.Material, a: readonly [number, number, number], b: readonly [number, number, number], thick: number, square = false): void {
    this.a.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const l = this.a.length();
    this.q.setFromUnitVectors(this.up, this.a.divideScalar(l));
    this.put(square ? Kit.cube : Kit.tube, material, this.m.compose(this.p.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), this.q, this.s.set(thick, l, thick)));
  }
  place(geometry: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number, yaw: number): void {
    this.put(geometry, material, this.m.compose(this.p.set(x, y, z), this.q.setFromAxisAngle(this.up, yaw), this.s.set(1, 1, 1)));
  }
  finish(group: THREE.Group, shadows: (material: THREE.Material) => boolean): void {
    for (const { geometry, material, at } of this.parts.values()) {
      const mesh = new THREE.InstancedMesh(geometry, material, at.length);
      at.forEach((m, i) => mesh.setMatrixAt(i, m));
      mesh.castShadow = shadows(material); mesh.receiveShadow = true;
      mesh.computeBoundingSphere();
      group.add(mesh);
    }
  }
}

export interface Hall {
  group: THREE.Group;
  seats: Seat[];
  /** Chairs on the floor: team benches, the table and the front row. */
  chairs: { x: number; z: number; yaw: number; use: 'triton' | 'trojan' | 'table' | 'guest' }[];
  /** The video board, without its picture. */
  screen: THREE.MeshBasicMaterial; clocks: ShotClock[];
  /** Nets that jump when the ball drops through, at -z and +z. */
  nets: THREE.Object3D[];
  dispose(): void;
}

export function buildHall(solid: (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, options?: Partial<ColliderBox>) => void): Hall {
  const group = new THREE.Group(), kit = new Kit(), seats: Seat[] = [], chairs: Hall['chairs'] = [];
  const m = (color: number, roughness = 0.85, extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });
  const wood = m(0xcfa872, 0.42), riser = m(0x8e959d), navy = m(0x1a3157, 0.6), deepNavy = m(0x12233f, 0.8), cream = m(0xdfe0dd), white = m(0xeff0ee, 0.6), gold = m(0xf2c21a, 0.7), grey = m(0x6f767d, 0.8), carpet = m(0x4b5563, 0.95), rail = m(0xc9ced3, 0.35, { metalness: 0.5 }), dark = m(0x15171b, 0.7), rig = m(0x15171b, 0.7), steel = m(0xeef0ef, 0.55, { emissive: 0x8d9296, emissiveIntensity: 0.3 }), ceiling = m(0x8c9196, 0.95), duct = m(0xc2c4c0, 0.4, { metalness: 0.35 });
  const lamp = m(0xffffff, 0.4, { emissive: 0xfff3da, emissiveIntensity: 5 }), glass = m(0xbcd6e4, 0.08, { transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide }), smoked = m(0x22384c, 0.12, { transparent: true, opacity: 0.7 });
  const day = m(0x9fb9c9, 0.3, { emissive: 0x9fc3dc, emissiveIntensity: 0.55 });
  const own = [day, wood, riser, navy, deepNavy, cream, white, gold, grey, carpet, rail, dark, rig, steel, ceiling, duct, lamp, glass, smoked];

  // ---- Floor ----
  const court = new THREE.Mesh(new THREE.PlaneGeometry(APRON_V * 2, APRON_U * 2), new THREE.MeshStandardMaterial({ map: paintCourt(), roughness: 0.36 }));
  // Seen from the +x side, the lettering reads from left to right along -z.
  court.rotation.set(-Math.PI / 2, 0, Math.PI / 2); court.position.y = 0.012; court.receiveShadow = true;
  group.add(court);
  kit.box(wood, -WALL_U, WALL_U, -0.3, 0, -WALL_V, WALL_V);
  solid(-WALL_U, WALL_U, -2, 0, -WALL_V, WALL_V, { walkableTop: true });

  // ---- Seats, a moulded pan and back on a post ----
  const pan = new THREE.BoxGeometry(0.47, 0.06, 0.42).translate(0, 0.42, 0.04), back = new THREE.BoxGeometry(0.47, 0.44, 0.05).rotateX(-0.16).translate(0, 0.7, -0.2), post = new THREE.BoxGeometry(0.06, 0.4, 0.2).translate(0, 0.2, 0);
  const chair = mergeBoxes([pan, back, post]), seatBlue = m(0x1f4372, 0.5), chairBlack = m(0x1a1c20, 0.6);
  own.push(seatBlue, chairBlack);

  const row = (side: 1 | -1, i: number): number => side * (FRONT + i * TREAD);
  for (const side of [-1, 1] as const) for (let i = 0; i < ROWS; i++) {
    const top = (i + 1) * RISE, x0 = row(side, i), x1 = side * (BACK + 0.01), lo = Math.min(x0, x1), hi = Math.max(x0, x1);
    solid(lo, hi, 0, top, -STAND, STAND, { walkableTop: true });
    const back = side * (FRONT + (i + 1) * TREAD);
    kit.box(riser, Math.min(x0, back), Math.max(x0, back), 0, top, -STAND, STAND);
    for (let s = 0; s < SECTIONS; s++) {
      const z0 = -STAND + AISLE + s * (SECTION + AISLE), count = Math.floor(SECTION / PITCH), at = side * (FRONT + i * TREAD + 0.5);
      // Whoever walks down an aisle cannot cut through the rows.
      solid(at - 0.24, at + 0.24, top, top + 0.62, z0, z0 + SECTION, { tag: 'seats' });
      for (let k = 0; k < count; k++) {
        const z = z0 + (k + 0.5) * SECTION / count;
        kit.place(chair, seatBlue, at, top, z, -side * Math.PI / 2);
        seats.push({ x: at, y: top, z, yaw: -side * Math.PI / 2, section: (side > 0 ? 0 : SECTIONS) + s, row: i, ...k === 0 ? { aisle: { x: side * (FRONT + i * TREAD + 0.4), z: z0 - AISLE / 2 } } : {} });
      }
    }
  }
  // Rails in front of the first row and at the ends of the stands.
  const fence = (ax: number, az: number, bx: number, bz: number, y: number, h = 1.05, pane = false, thin = false): void => {
    const l = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(l / 1.6));
    for (const at of pane ? [h] : [h, h * 0.55]) kit.bar(rail, [ax, y + at, az], [bx, y + at, bz], 0.05);
    for (let i = 0; i <= n; i++) { const x = ax + (bx - ax) * i / n, z = az + (bz - az) * i / n; kit.bar(rail, [x, y, z], [x, y + h, z], 0.045); }
    if (!pane && !thin) for (let i = 0; i < l / 0.14; i++) { const t = i * 0.14 / l, x = ax + (bx - ax) * t, z = az + (bz - az) * t; kit.bar(rail, [x, y + 0.08, z], [x, y + h * 0.98, z], 0.014, true); }
    if (pane) kit.box(glass, Math.min(ax, bx) - 0.01, Math.max(ax, bx) + 0.01, y + 0.08, y + h - 0.05, Math.min(az, bz) - 0.01, Math.max(az, bz) + 0.01);
    solid(Math.min(ax, bx) - 0.05, Math.max(ax, bx) + 0.05, y, y + h, Math.min(az, bz) - 0.05, Math.max(az, bz) + 0.05, { tag: 'rail' });
  };
  for (const side of [-1, 1]) {
    for (let s = 0; s < SECTIONS; s++) { const z0 = -STAND + AISLE + s * (SECTION + AISLE); fence(side * (FRONT + 0.03), z0, side * (FRONT + 0.03), z0 + SECTION, RISE, 0.75); fence(side * (BACK + 0.1), z0, side * (BACK + 0.1), z0 + SECTION, CONCOURSE, 1.05, true); }
    // The sloping rails along the ends.
    for (const end of [-1, 1]) for (let i = 0; i < ROWS; i += 1) { const x = side * (FRONT + i * TREAD), z = end * (STAND + 0.04); if (i < ROWS - 1) kit.bar(rail, [x, (i + 1) * RISE + 1, z], [x + side * TREAD, (i + 2) * RISE + 1, z], 0.05); if (i % 2 === 0) kit.bar(rail, [x, (i + 1) * RISE, z], [x, (i + 1) * RISE + 1, z], 0.045); solid(Math.min(x, x + side * TREAD), Math.max(x, x + side * TREAD), (i + 1) * RISE, (i + 1) * RISE + 1, z - 0.05, z + 0.05, { tag: 'rail' }); }
    for (const end of [-1, 1]) fence(side * (BACK + 0.05), end * STAND, side * (BACK + 0.05), end * INNER_V, CONCOURSE, 1.05, true);
  }

  // ---- The low bleachers at the lobby end ----
  for (let i = 0; i < LOW_ROWS; i++) {
    const z1 = LOW_FRONT - i * TREAD, top = (i + 1) * RISE;
    kit.box(riser, -LOW_HALF, LOW_HALF, 0, top, z1 - TREAD, z1);
    solid(-LOW_HALF, LOW_HALF, 0, top, LOW_FRONT - LOW_ROWS * TREAD, z1, { walkableTop: true });
    for (const s of [-1, 1]) {
      const from = s * 0.6, to = s * (LOW_HALF - 0.1), z = z1 - 0.5, count = 15;
      solid(Math.min(from, to), Math.max(from, to), top, top + 0.62, z - 0.24, z + 0.24, { tag: 'seats' });
      for (let k = 0; k < count; k++) { const x = from + (to - from) * (k + 0.5) / count; kit.place(chair, seatBlue, x, top, z, 0); seats.push({ x, y: top, z, yaw: 0, section: STUDENT_SECTION, row: i, ...k === 0 ? { aisle: { x: 0, z: z + 0.1 } } : {} }); }
    }
  }

  // ---- Concourse, a gallery all the way round ----
  const slab = (x0: number, x1: number, z0: number, z1: number, face: THREE.Material): void => { kit.box(face, x0, x1, 0, CONCOURSE - 0.02, z0, z1); kit.box(carpet, x0, x1, CONCOURSE - 0.02, CONCOURSE, z0, z1); solid(x0, x1, 0, CONCOURSE, z0, z1, { walkableTop: true }); };
  slab(BACK, WALL_U, -WALL_V, WALL_V, cream); slab(-WALL_U, -BACK, -WALL_V, WALL_V, cream);
  slab(-BACK, BACK, -WALL_V, -INNER_V, navy); slab(-BACK, BACK, INNER_V, WALL_V, navy);
  const stairLeft = STUDENT_STAIR_X - STUDENT_STAIR_WIDTH / 2;
  const stairRight = STUDENT_STAIR_X + STUDENT_STAIR_WIDTH / 2;
  fence(-BACK, -INNER_V, stairLeft, -INNER_V, CONCOURSE, 1.05, true);
  fence(stairRight, -INNER_V, BACK, -INNER_V, CONCOURSE, 1.05, true);
  fence(-BACK, INNER_V, BACK, INNER_V, CONCOURSE, 1.05, true);

  // The lobby staircase runs beside the low bleachers and lands on the court-level cross aisle.
  const stairRise = RISE / 2, stairRun = 0.22, stairSteps = Math.round(CONCOURSE / stairRise);
  for (let i = 0; i < stairSteps - 1; i++) {
    const z0 = -INNER_V + i * stairRun, z1 = z0 + stairRun;
    const top = CONCOURSE - (i + 1) * stairRise;
    kit.box(riser, stairLeft, stairRight, 0, top, z0, z1);
    solid(stairLeft, stairRight, 0, top, z0, z1, { walkableTop: true });
    for (const x of [stairLeft, stairRight]) {
      kit.bar(rail, [x, top + 1.05, z0], [x, top + 1.05 - stairRise, z1], 0.05);
      if (i % 4 === 0 || i === stairSteps - 2) kit.bar(rail, [x, top, z0], [x, top + 1.05, z0], 0.045);
      solid(x - 0.03, x + 0.03, top, top + 1.05, z0, z1, { tag: 'rail' });
    }
  }

  // ---- Walls ----
  const wall = (x0: number, x1: number, z0: number, z1: number): void => {
    const nx = x1 - x0 < 1 ? -Math.sign(x0 + x1) : 0, nz = nx ? 0 : -Math.sign(z0 + z1);
    kit.box(cream, x0, x1, 0, ROOF, z0, z1); solid(x0, x1, 0, ROOF, z0, z1);
    const strip = (material: THREE.Material, y0: number, y1: number, out: number): void => kit.box(material, x0 + (nx > 0 ? 0 : nx * out), x1 + (nx > 0 ? out : 0), y0, y1, z0 + (nz > 0 ? 0 : nz * out), z1 + (nz > 0 ? out : 0));
    strip(navy, CONCOURSE, CONCOURSE + 1.05, 0.03); strip(gold, CONCOURSE + 1.15, CONCOURSE + 1.23, 0.03); strip(navy, CONCOURSE + 1.33, CONCOURSE + 1.41, 0.03);
  };
  wall(-WALL_U - 0.4, -WALL_U, -WALL_V, WALL_V); wall(WALL_U, WALL_U + 0.4, -WALL_V, WALL_V);
  wall(-WALL_U, WALL_U, WALL_V, WALL_V + 0.4); wall(-WALL_U, WALL_U, -WALL_V - 0.4, -WALL_V);

  const hang = (material: THREE.Material, w: number, h: number, x: number, y: number, z: number, yaw: number): void => { const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material); mesh.position.set(x, y, z); mesh.rotation.y = yaw; mesh.receiveShadow = true; group.add(mesh); };
  // Video board between flags and gold championship banners.
  const screen = new THREE.MeshBasicMaterial();
  const face = WALL_V - 0.06;
  kit.box(dark, -7.35, 7.35, 8.55, 13.0, WALL_V - 0.28, WALL_V); hang(screen, 14.4, 4.3, 0, 10.78, WALL_V - 0.3, Math.PI);
  const panel = tridentPanel(); hang(panel, 3.6, 2.25, 22.6, 10.7, face, Math.PI); hang(panel, 3.6, 2.25, -22.6, 10.7, face, Math.PI);
  for (let i = 0; i < 12; i++) { const s = i < 6 ? -1 : 1, x = s * (10.9 + (i % 6) * 1.35); hang(championBanner(i % 6 === 5 ? 0 : i + 1), 1.15, 2.3, x, 10.7, face, Math.PI); }
  hang(flag('us'), 2.1, 1.1, 19.2, 11.2, face - 0.02, Math.PI); hang(flag('california'), 2.1, 1.1, -19.2, 11.2, face - 0.02, Math.PI);
  hang(sign('UC SAN DIEGO', '#ffffff', '#1a3157', 1024, 110), 24, 2.4, 0, 3.4, INNER_V - 0.02, Math.PI);
  hang(sign('LIONTREE ARENA', '#1a3157', '#dfe0dd', 1024, 128), 14, 1.75, 0, 11.4, -face, 0);
  const studentSign = sign('STUDENT SECTION', '#f2c21a', '#1a3157', 512, 96);
  const signY = CONCOURSE + 2.6;
  kit.box(navy, stairLeft, stairRight, signY - 0.2, signY + 0.2, -INNER_V - 0.06, -INNER_V + 0.06);
  for (const x of [stairLeft, stairRight]) {
    kit.bar(rail, [x, CONCOURSE, -INNER_V], [x, signY + 0.2, -INNER_V], 0.06);
  }
  hang(studentSign, STUDENT_STAIR_WIDTH, 0.4, STUDENT_STAIR_X, signY, -INNER_V - 0.061, Math.PI);
  hang(panel, 3.6, 2.25, 14, 11.4, -face, 0); hang(panel, 3.6, 2.25, -14, 11.4, -face, 0);
  hang(sign('HOME OF THE TRITONS', '#f2c21a', '#1a3157', 1024, 96), 20, 1.6, WALL_U - 0.05, 11, -6, -Math.PI / 2);

  // Doors to the changing rooms, to the right of the lettering.
  for (const [x, name] of [[14.4, 'VISITORS'], [18.6, 'TRITONS']] as const) { kit.box(dark, x - 1.2, x + 1.2, 0, 2.5, INNER_V - 0.03, INNER_V); kit.box(steel, x - 1.32, x + 1.32, 2.5, 2.62, INNER_V - 0.06, INNER_V); for (const e of [-1.26, 1.26]) kit.box(steel, x + e - 0.06, x + e + 0.06, 0, 2.5, INNER_V - 0.06, INNER_V); hang(sign(name, '#ffffff', '#1a3157', 512, 96), 2.2, 0.41, x, 2.95, INNER_V - 0.04, Math.PI); }

  // Glazed boxes over the stand on the right as you come in.
  const suite = -(WALL_U - 3.4);
  kit.box(cream, -WALL_U, suite, 9.1, 9.5, -3, 23); kit.box(smoked, suite - 0.06, suite, 9.9, 12, -2.9, 22.9); kit.box(cream, -WALL_U, suite + 0.1, 12, 12.7, -3, 23); kit.box(navy, suite - 0.1, suite + 0.05, 8.8, 10, -3, 23); kit.box(day, suite - 3, suite - 2.95, 10, 12, -2.9, 22.9);
  for (let z = -3; z <= 23; z += 2.6) kit.box(dark, suite - 0.08, suite + 0.03, 9.9, 12, z - 0.04, z + 0.04);
  hang(sign('TRITONS', '#f2c21a', '#1a3157', 700, 90), 9, 1.15, suite + 0.12, 9.5, 6, Math.PI / 2);
  solid(-WALL_U, suite, 9.1, 12.7, -3, 23);

  // Lobby doors behind the entrance, glowing a little from outside.
  for (let i = 0; i < 6; i++) { const x = -4.5 + i * 1.5; kit.box(day, x + 0.05, x + 1.45, CONCOURSE + 0.05, CONCOURSE + 2.5, -WALL_V, -WALL_V + 0.05); kit.box(dark, x - 0.05, x + 0.05, CONCOURSE, CONCOURSE + 2.6, -WALL_V, -WALL_V + 0.1); }
  kit.box(dark, 4.45, 4.55, CONCOURSE, CONCOURSE + 2.6, -WALL_V, -WALL_V + 0.1); kit.box(dark, -4.55, 4.55, CONCOURSE + 2.5, CONCOURSE + 2.62, -WALL_V, -WALL_V + 0.1);
  hang(sign('EXIT', '#ffffff', '#2f8f4f', 256, 96, 1), 0.8, 0.3, 0, CONCOURSE + 2.9, -WALL_V + 0.12, 0);
  // Stands selling food along the lobby side.
  for (const s of [-1, 1]) { const x = s * 15; kit.box(navy, x - 3.2, x + 3.2, CONCOURSE, CONCOURSE + 1.05, -WALL_V + 1.3, -WALL_V + 1.9); kit.box(white, x - 3.3, x + 3.3, CONCOURSE + 1.05, CONCOURSE + 1.1, -WALL_V + 1.2, -WALL_V + 2); hang(sign(s < 0 ? 'SNACKS  AND  DRINKS' : 'TRITON  GEAR', '#1a3157', '#f2c21a', 768, 96, 0.4), 5.6, 0.7, x, CONCOURSE + 2.7, -WALL_V + 0.08, 0); solid(x - 3.3, x + 3.3, CONCOURSE, CONCOURSE + 1.1, -WALL_V + 1.2, -WALL_V + 2); }

  // ---- Roof: white open trusses, ducts, catwalks and lamps ----
  kit.box(ceiling, -WALL_U, WALL_U, ROOF, ROOF + 0.2, -WALL_V, WALL_V);
  for (let z = -WALL_V + 2.8; z < WALL_V; z += 5.6) {
    const y0 = 13.0, y1 = 14.85, n = 20, w = WALL_U * 2 / n;
    kit.bar(steel, [-WALL_U, y0, z], [WALL_U, y0, z], 0.24, true); kit.bar(steel, [-WALL_U, y1, z], [WALL_U, y1, z], 0.24, true);
    for (let i = 0; i < n; i++) { const x = -WALL_U + i * w; kit.bar(steel, [x, i % 2 ? y1 : y0, z], [x + w, i % 2 ? y0 : y1, z], 0.13, true); kit.bar(steel, [x, y0, z], [x, y1, z], 0.1, true); }
  }
  for (let x = -WALL_U + 1.5; x < WALL_U; x += 3) kit.bar(steel, [x, ROOF - 0.12, -WALL_V], [x, ROOF - 0.12, WALL_V], 0.14, true);
  for (const x of [-15.5, 15.5]) for (let z = -WALL_V + 1; z < WALL_V - 1; z += 3.4) kit.bar(duct, [x, 13.6, z], [x, 13.6, z + 3.34], 0.95);
  for (const x of [-8.6, 8.6]) {
    kit.box(steel, x - 0.45, x + 0.45, 12.28, 12.36, -25, 25);
    for (const s of [-0.45, 0.45]) kit.bar(steel, [x + s, 13.2, -25], [x + s, 13.2, 25], 0.05);
    for (let z = -23.4; z <= 23.4; z += 2.6) { kit.bar(rig, [x, 12.28, z], [x, 11.86, z], 0.46); kit.bar(lamp, [x, 11.87, z], [x, 11.83, z], 0.4); }
  }
  for (const x of [-21, 21, 0]) for (let z = -28; z <= 28; z += 5.6) { kit.bar(rig, [x, 12.4, z], [x, 12.1, z], 0.34); kit.bar(lamp, [x, 12.11, z], [x, 12.07, z], 0.28); }
  // Speakers hang over the middle.
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) kit.box(rig, s * 5 - 0.4, s * 5 + 0.4, 12.0 - i * 0.34, 12.3 - i * 0.34, -0.35 - i * 0.05, 0.35 - i * 0.05);

  // ---- Baskets on their wheeled stands ----
  const clocks: ShotClock[] = [], nets: THREE.Object3D[] = [];
  for (const s of [-1, 1]) {
    const at = (d: number): number => s * (HALF_L + d), board = s * (HALF_L - 1.22), z = (a: number, b: number): [number, number] => (a < b ? [a, b] : [b, a]);
    kit.box(dark, -0.62, 0.62, 0.05, 1.15, ...z(at(2.2), at(4.6))); kit.box(navy, -0.64, 0.64, 1.15, 1.35, ...z(at(2.2), at(4.6)));
    solid(-0.7, 0.7, 0, 1.35, ...z(at(2.1), at(4.7)));
    for (const x of [-0.24, 0.24]) { kit.bar(white, [x, 1.3, at(3.9)], [x, 3.15, at(1.5)], 0.13, true); kit.bar(white, [x, 3.15, at(1.5)], [x * 0.7, 3.42, board + s * 0.12], 0.11, true); kit.bar(white, [x, 1.3, at(2.7)], [x, 3.05, at(1.62)], 0.09, true); }
    // Padding and the glass board with its frame and square.
    kit.box(glass, -0.915, 0.915, 2.9, 3.97, ...z(board, board + s * 0.04));
    for (const y of [2.9, 3.94]) kit.box(white, -0.94, 0.94, y, y + 0.05, ...z(board - s * 0.01, board + s * 0.05));
    for (const x of [-0.94, 0.89]) kit.box(white, x, x + 0.05, 2.9, 3.98, ...z(board - s * 0.01, board + s * 0.05));
    kit.box(navy, -0.96, 0.96, 2.82, 2.93, ...z(board - s * 0.02, board + s * 0.08));
    for (const x of [-0.305, 0.255]) kit.box(white, x, x + 0.05, 3.05, 3.5, ...z(board - s * 0.012, board - s * 0.004)); for (const y of [3.05, 3.46]) kit.box(white, -0.305, 0.305, y, y + 0.05, ...z(board - s * 0.012, board - s * 0.004));
    const orange = m(0xe0531f, 0.5); own.push(orange);
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.2286, 0.012, 8, 28).rotateX(Math.PI / 2), orange); hoop.position.set(0, 3.05, s * RIM); hoop.castShadow = true; group.add(hoop);
    kit.box(orange, -0.09, 0.09, 2.98, 3.05, ...z(s * (RIM + 0.23), board));
    const net = new THREE.LineSegments(netGeometry(), new THREE.LineBasicMaterial({ color: 0xf4f2ea })); net.position.set(0, 3.04, s * RIM); group.add(net); nets.push(net);
    const clock = new ShotClock(); clocks.push(clock);
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.62, 0.16), [dark, dark, dark, dark, new THREE.MeshBasicMaterial({ map: clock.texture }), new THREE.MeshBasicMaterial({ map: clock.texture })]); box.position.set(0, 4.42, board + s * 0.1); group.add(box);
  }

  // ---- The table, benches and chairs on the floor ----
  const sign1 = sign('UC SAN DIEGO      LIONTREE ARENA      GO TRITONS', '#ffffff', '#14294b', 2048, 128, 0.7);
  kit.box(navy, 9.35, 9.95, 0, 0.78, -5.5, 5.5); kit.box(dark, 9.3, 10, 0.78, 0.82, -5.55, 5.55); hang(sign1, 11, 0.7, 9.33, 0.39, 0, -Math.PI / 2);
  solid(9.3, 10, 0, 0.82, -5.55, 5.55);
  for (const z of [-3.6, -1.2, 1.2, 3.6]) { kit.box(dark, 9.55, 9.6, 0.82, 1.06, z - 0.22, z + 0.22); }
  const seat = (x: number, z: number, yaw: number, use: Hall['chairs'][number]['use']): void => { chairs.push({ x, z, yaw, use }); kit.place(chair, chairBlack, x, 0, z, yaw); };
  for (const z of [-3.6, -1.2, 1.2, 3.6]) seat(10.55, z, -Math.PI / 2, 'table');
  for (let i = 0; i < 9; i++) { seat(9.9, -(7 + i * 0.72), -Math.PI / 2, 'triton'); seat(9.9, 7 + i * 0.72, -Math.PI / 2, 'trojan'); }
  for (let i = 0; i < 24; i++) seat(-10.1, -10.4 + i * 0.9, Math.PI / 2, 'guest');
  for (const z of [[-13.2, -6.6], [6.6, 13.2]] as const) solid(9.7, 10.15, 0, 0.6, z[0], z[1], { tag: 'seats' });
  solid(-10.3, -9.85, 0, 0.6, -10.8, 10.8, { tag: 'seats' });

  kit.finish(group, (material) => ![ceiling, rig, steel, lamp, duct, glass, wood, cream, day].includes(material as THREE.MeshStandardMaterial));
  return {
    group, seats, chairs, screen, clocks, nets,
    dispose: () => {
      const seen = new Set<THREE.Material>(own);
      group.traverse((o) => { const { geometry, material } = o as THREE.Mesh; geometry?.dispose(); for (const one of Array.isArray(material) ? material : material ? [material] : []) seen.add(one); if (o instanceof THREE.InstancedMesh) o.dispose(); });
      for (const one of seen) { (one as THREE.MeshStandardMaterial).map?.dispose(); one.dispose(); }
    },
  };
}

function mergeBoxes(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const position: number[] = [], normal: number[] = [], index: number[] = [];
  for (const part of parts) {
    const from = position.length / 3;
    position.push(...part.getAttribute('position').array as Float32Array); normal.push(...part.getAttribute('normal').array as Float32Array);
    for (const i of part.getIndex()!.array) index.push(from + i);
    part.dispose();
  }
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(position, 3)).setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  g.setIndex(index);
  return g;
}
/** Cords crossing down from the rim. */
function netGeometry(): THREE.BufferGeometry {
  const at: number[] = [], N = 12, levels = 5, p = (i: number, j: number): number[] => { const a = (i + j * 0.5) / N * Math.PI * 2, r = 0.225 - j / levels * 0.085; return [Math.sin(a) * r, -j / levels * 0.42, Math.cos(a) * r]; };
  for (let j = 0; j < levels; j++) for (let i = 0; i < N; i++) at.push(...p(i, j), ...p(i, j + 1), ...p(i, j), ...p(i - 1, j + 1));
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
}
