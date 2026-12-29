/**
 * Fallen Star from outside: the cottage leaning over the corner of the roof, its garden, and the door of the lift that comes up
 * from the lobby. Everything is in the axes of Jacobs Hall, from the datum of the campus survey, so it can hang in that group.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { makeSurfaceProcedural, SURFACE_TEXTURE_MEAN } from '../../engine/proceduralSurface';
import { seededRandom } from '../../game/people/wardrobe';
import type { ColliderBox } from '../../types/world';
import { canvas, plain } from '../finishes';
import { DOOR, HALF, HOUSE, LEAN, OPENINGS, RIDGE, ROOF_Y, WALL, houseToWorld, onWall, type Opening } from './house';

type Span = readonly [x0: number, x1: number, y0: number, y1: number, z0: number, z1: number];
const DATUM = { x: 247.722, z: -37.706 }, EAVE = 3.3, OLD = HOUSE.yaw;
/** The garden inside its rails, in the axes of the building. */
const GARDEN = { x0: -34.4, x1: -23.1, z0: -2.45, z1: 11.75 } as const;
const PATH = [[-27, -2.4], [-26.6, -0.4], [-27.9, 1.3], [-30.3, 2.2], [-31.8, 3.6], [-32.25, 6.4]] as const;

/** Collects shapes by material, with the pattern laid in metres, and joins them. */
class Parts {
  private readonly held = new Map<THREE.Material, THREE.BufferGeometry[]>();
  constructor(readonly group: THREE.Group) {}
  add(material: THREE.Material, shape: THREE.BufferGeometry, tile = 1, place?: THREE.Matrix4): void {
    const g = shape.index ? shape.toNonIndexed() : shape, at = g.getAttribute('position'), n = g.getAttribute('normal'), uv = new Float32Array(at.count * 2);
    for (let i = 0; i < at.count; i++) {
      const x = at.getX(i), y = at.getY(i), z = at.getZ(i), up = Math.abs(n.getY(i)) > 0.7, side = Math.abs(n.getX(i)) > Math.abs(n.getZ(i));
      uv[i * 2] = (up || side ? z : x) / tile; uv[i * 2 + 1] = (up ? x : y) / tile;
    }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    if (place) g.applyMatrix4(place);
    const list = this.held.get(material); if (list) list.push(g); else this.held.set(material, [g]);
  }
  box(material: THREE.Material, [x0, x1, y0, y1, z0, z1]: Span, tile = 1, place?: THREE.Matrix4): void {
    this.add(material, new THREE.BoxGeometry(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0)).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), tile, place);
  }
  finish(): void {
    for (const [material, list] of this.held) { const mesh = new THREE.Mesh(mergeGeometries(list), material); mesh.castShadow = mesh.receiveShadow = true; this.group.add(mesh); }
  }
}

const grain = (w: number, h: number, draw: (ink: CanvasRenderingContext2D) => void): THREE.CanvasTexture => canvas(w, h, draw, true);
/** Eight clapboards to the metre-high tile, each with a shadow under its edge. */
const siding = () => grain(64, 256, (ink) => { for (let i = 0; i < 8; i++) { ink.fillStyle = `hsl(202 13% ${64 + (i * 5) % 4}%)`; ink.fillRect(0, i * 32, 64, 32); ink.fillStyle = 'rgba(24,38,50,0.5)'; ink.fillRect(0, i * 32 + 29, 64, 3); } });
const shingles = () => grain(256, 256, (ink) => { const r = seededRandom('fallen-star-roof'); for (let i = 0; i < 8; i++) for (let k = -1; k < 8; k++) { ink.fillStyle = `hsl(215 6% ${21 + r() * 9}%)`; ink.fillRect(i * 32, k * 32 + (i % 2) * 16, 31, 31); } });
const bricks = () => grain(256, 256, (ink) => { const r = seededRandom('fallen-star-brick'); ink.fillStyle = '#8c8177'; ink.fillRect(0, 0, 256, 256); for (let row = 0; row < 8; row++) for (let k = -1; k < 5; k++) { ink.fillStyle = `hsl(${10 + r() * 8} ${30 + r() * 10}% ${38 + r() * 11}%)`; ink.fillRect(k * 64 + (row % 2) * 32 + 1.5, row * 32 + 1.5, 61, 29); } });

/** A box on the wall beside an opening: along the wall, up, and out from the siding. */
function onto(o: Opening, u0: number, u1: number, y0: number, y1: number, out0: number, out1: number): Span {
  const a = onWall(o, u0, y0, out0), b = onWall(o, u1, y1, out1);
  return [Math.min(a[0], b[0]), Math.max(a[0], b[0]), y0, y1, Math.min(a[2], b[2]), Math.max(a[2], b[2])];
}

export function buildFallenStar(baseY: number): { group: THREE.Group; colliders: ColliderBox[]; emissiveMaterials: THREE.MeshStandardMaterial[] } {
  const group = new THREE.Group(), cottage = new THREE.Group(), garden = new THREE.Group(), roof = ROOF_Y - baseY, colliders: ColliderBox[] = [];
  group.name = 'fallen_star_roof'; cottage.name = 'stuart_fallen_star'; garden.name = 'jacobs_fallen_star_roof_garden'; group.add(cottage, garden); garden.position.y = roof;
  cottage.position.set(HOUSE.x - DATUM.x, HOUSE.y - baseY, HOUSE.z - DATUM.z); cottage.rotation.set(LEAN.x, HOUSE.yaw, LEAN.z, 'YXZ');
  const white = plain(0xe9e6dc, 0.65), blue = plain(0xffffff, 0.82, { map: siding() }), slate = plain(0xffffff, 0.92, { map: shingles() }), brick = plain(0xffffff, 0.9, { map: bricks() });
  const steel = plain(0x3a4146, 0.55, { metalness: 0.4 }), oxide = plain(0x74352f, 0.7), pane = plain(0x3f4d55, 0.12, { emissive: 0xffbe6a, emissiveIntensity: 0 });
  const solid = (id: string, x: number, z: number, y0: number, y1: number, halfW: number, halfD: number, walkableTop = false, rotY = 0): void => {
    colliders.push({ id: `fallen_star_${id}`, cx: DATUM.x + x, cy: ROOF_Y + (y0 + y1) / 2, cz: DATUM.z + z, halfW, halfH: (y1 - y0) / 2, halfD, rotY, walkableTop, tag: 'jacobs_hall' });
  };
  buildCottage(new Parts(cottage), { white, blue, slate, brick, pane });
  solid('house', HOUSE.x - DATUM.x, HOUSE.z - DATUM.z, -0.3, 6, HALF.w + 0.1, HALF.l + 0.05, false, OLD);

  // The stoop stands level and square to the door.
  const p = new Parts(garden), sill = houseToWorld(onWall(DOOR, DOOR.at, DOOR.y0, 0)), rise = sill[1] - ROOF_Y - 0.02, sx = sill[0] - DATUM.x, sz = sill[2] - DATUM.z;
  const turned = new THREE.Matrix4().makeRotationY(OLD).setPosition(sx, 0, sz), c = Math.cos(OLD), s = Math.sin(OLD), STEPS = 5, TREAD = 0.29, DECK = 1.05;
  for (let i = 0; i < STEPS; i++) {
    const z0 = i ? -DECK - TREAD * i : -DECK, z1 = i ? z0 + TREAD : 0.35, top = rise * (1 - i / STEPS), middle = (z0 + z1) / 2;
    p.box(brick, [-0.8, 0.8, 0, top, z0, z1], 1, turned); solid(`step_${i}`, sx + middle * s, sz + middle * c, 0, top, 0.8, (z1 - z0) / 2, true, OLD);
  }
  for (const side of [-0.74, 0.74]) {
    p.box(steel, [side - 0.02, side + 0.02, rise, rise + 0.95, -DECK, -DECK + 0.04], 1, turned); p.box(steel, [side - 0.02, side + 0.02, rise + 0.91, rise + 0.95, -DECK, 0], 1, turned);
    const foot = -DECK - TREAD * (STEPS - 1); p.box(steel, [side - 0.02, side + 0.02, 0, 1.05, foot, foot + 0.04], 1, turned);
    p.add(steel, bar([side, rise + 0.93, -DECK + 0.02], [side, 1.03, foot + 0.02], 0.02), 1, turned);
  }

  buildGarden(p, { brick, steel, white });
  liftDoor(p, { steel, oxide, pane });
  p.finish();
  const { x0, x1, z0, z1 } = GARDEN, midX = (x0 + x1) / 2, midZ = (z0 + z1) / 2;
  solid('roof', midX, midZ, -1, 0.08, (x1 - x0) / 2 + 0.2, (z1 - z0) / 2 + 0.2, true);
  solid('tower', midX, z0 - 0.2, 0, 3.2, (x1 - x0) / 2 + 0.4, 0.2);
  solid('west_rail', x0, 3, 0, 1.3, 0.08, 5.6); solid('east_rail', x1, midZ, 0, 1.3, 0.08, (z1 - z0) / 2); solid('south_rail', -26.2, z1, 0, 1.3, 3.4, 0.08);
  return { group, colliders, emissiveMaterials: [pane] };
}

function bar(from: readonly [number, number, number], to: readonly [number, number, number], radius: number): THREE.BufferGeometry {
  const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to), way = b.clone().sub(a);
  return new THREE.CylinderGeometry(radius, radius, way.length(), 6).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.normalize())).translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
}

function buildCottage(p: Parts, m: Record<'white' | 'blue' | 'slate' | 'brick' | 'pane', THREE.MeshStandardMaterial>): void {
  const { w, l } = HALF, pitch = Math.atan2(RIDGE - WALL, EAVE), slope = Math.hypot(RIDGE - WALL, EAVE), high = (x: number) => RIDGE - Math.abs(x) * Math.tan(pitch);
  const gable = new THREE.Shape([[-w, 0], [w, 0], [w, high(w)], [0, RIDGE], [-w, high(w)]].map(([x, y]) => new THREE.Vector2(x, y)));
  p.add(m.blue, new THREE.ExtrudeGeometry(gable, { depth: l * 2, bevelEnabled: false }).translate(0, 0, -l));
  for (const side of [-1, 1]) {
    const place = new THREE.Matrix4().makeRotationZ(-side * pitch).setPosition(side * EAVE / 2, (WALL + RIDGE) / 2, 0);
    p.box(m.slate, [-slope / 2 - 0.03, slope / 2 + 0.05, 0, 0.12, -3.9, 3.9], 1.6, place);
    for (const z of [-3.92, 3.86]) p.box(m.white, [-slope / 2, slope / 2 + 0.05, -0.2, 0.06, z, z + 0.06], 1, place);
    p.box(m.white, [side * EAVE - 0.05, side * EAVE + 0.05, WALL - 0.14, WALL + 0.04, -3.88, 3.88]);
    for (const z of [-1, 1]) p.box(m.white, [side * w - 0.09 + side * 0.03, side * w + 0.09 + side * 0.03, -0.01, high(w), z * (l + 0.03) - 0.09, z * (l + 0.03) + 0.09]);
  }
  p.box(m.white, [-w - 0.03, w + 0.03, -0.02, 0.24, -l - 0.03, l + 0.03]);
  p.box(m.brick, [0.98, 1.82, 3.9, 6.45, -1.62, -0.78]); p.box(m.brick, [0.91, 1.89, 6.45, 6.62, -1.69, -0.71]);
  for (const o of OPENINGS) {
    const a = o.at - o.half, b = o.at + o.half, low = o.door ? o.y0 + 1.16 : o.y0, middle = (low + o.y1) / 2;
    p.box(m.pane, onto(o, a, b, low, o.y1, -0.02, 0.008));
    for (const [u0, u1] of [[a - 0.11, a], [b, b + 0.11]]) p.box(m.white, onto(o, u0, u1, o.y0 - 0.02, o.y1 + 0.02, 0, 0.055));
    p.box(m.white, onto(o, a - 0.15, b + 0.15, o.y1, o.y1 + 0.14, 0, 0.09)); p.box(m.white, onto(o, a - 0.15, b + 0.15, o.y0 - 0.07, o.y0, 0, 0.11));
    p.box(m.white, onto(o, o.at - 0.018, o.at + 0.018, low, o.y1, 0, 0.036)); p.box(m.white, onto(o, a, b, middle - 0.022, middle + 0.022, 0, 0.042));
    if (!o.door) continue;
    p.box(m.white, onto(o, a, b, o.y0, low, 0, 0.03));
    for (const [u0, u1] of [[a + 0.09, o.at - 0.05], [o.at + 0.05, b - 0.09]]) p.box(m.white, onto(o, u0, u1, o.y0 + 0.16, low - 0.14, 0.03, 0.045));
    p.box(m.slate, onto(o, b - 0.09, b - 0.04, o.y0 + 0.98, o.y0 + 1.03, 0.03, 0.09));
  }
  p.finish();
}

function buildGarden(p: Parts, { brick, steel, white }: Record<'brick' | 'steel' | 'white', THREE.MeshStandardMaterial>): void {
  const { x0, x1, z0, z1 } = GARDEN, lawn = makeSurfaceProcedural(plain(0xffffff, 0.95), 'lawn', SURFACE_TEXTURE_MEAN.campusGrass), soil = plain(0x5a4636, 1), wood = plain(0x9a7a58, 0.85), red = plain(0xa6352a, 0.5);
  // The south-west corner of the roof is cut away under the house.
  p.box(lawn, [x0, x1, 0, 0.07, z0 + 0.1, 10.2]); p.box(lawn, [-29.2, x1, 0, 0.07, 10.2, z1]);
  const way = new THREE.CatmullRomCurve3(PATH.map(([x, z]) => new THREE.Vector3(x, 0.095, z))).getSpacedPoints(36), at: number[] = [], up: number[] = [], index: number[] = [];
  way.forEach((q, i) => {
    const a = way[Math.max(0, i - 1)], b = way[Math.min(way.length - 1, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z), nx = -(b.z - a.z) / l * 0.62, nz = (b.x - a.x) / l * 0.62;
    at.push(q.x - nx, q.y, q.z - nz, q.x + nx, q.y, q.z + nz); up.push(0, 1, 0, 0, 1, 0);
    if (i) { const k = i * 2; index.push(k - 2, k - 1, k, k - 1, k + 1, k); }
  });
  const ribbon = new THREE.BufferGeometry(); ribbon.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); ribbon.setAttribute('normal', new THREE.Float32BufferAttribute(up, 3)); ribbon.setIndex(index); p.add(brick, ribbon);

  const beds: Span[] = [[x0 + 0.1, x0 + 1.15, 0, 0.26, -1.4, 5.6], [x1 - 1.35, x1 - 0.1, 0, 0.26, -1.9, 11.2], [-28.7, x1 - 1.6, 0, 0.26, z1 - 1.15, z1 - 0.1]];
  for (const [a, b, , h, c, d] of beds) { p.box(brick, [a, b, 0, h, c, d]); p.box(soil, [a + 0.1, b - 0.1, h, h + 0.02, c + 0.1, d - 0.1]); }
  // Green balls are exchanged for grown plants when the campus is finished.
  const r = seededRandom('fallen-star-garden'), ball = new THREE.IcosahedronGeometry(1, 1), leaf = [0x6d8a45, 0x55763c, 0x8a9a52].map((color) => new THREE.MeshStandardMaterial({ color, roughness: 0.95 }));
  const plant = (x: number, y: number, z: number, size: number, tall = size): void => { const mesh = new THREE.Mesh(ball, leaf[Math.floor(r() * 3)]); mesh.scale.set(size, tall, size); mesh.position.set(x, y + tall * 0.9, z); p.group.add(mesh); };
  for (let z = -1; z < 5.4; z += 0.8) plant(x0 + 0.62, 0.27, z, 0.34 + r() * 0.14, 0.3 + r() * 0.25);
  for (let z = 1.6; z < 11; z += 0.85) plant(x1 - 0.72, 0.27, z, 0.36 + r() * 0.16, 0.28 + r() * 0.3);
  for (let x = -28.2; x < x1 - 1.8; x += 0.85) plant(x, 0.27, z1 - 0.62, 0.34 + r() * 0.14, 0.26 + r() * 0.2);
  // Tomatoes on canes at the sunny end by the tower.
  for (let i = 0; i < 5; i++) {
    const z = -1.4 + i * 0.62, x = x1 - 0.72; p.add(wood, bar([x, 0.25, z], [x, 1.75, z], 0.014));
    plant(x, 0.27, z, 0.27, 0.6);
    for (let k = 0; k < 9; k++) { const turn = k * 2.4; p.add(red, new THREE.IcosahedronGeometry(0.038, 1).translate(x + Math.cos(turn) * 0.27, 0.55 + k * 0.085, z + Math.sin(turn) * 0.27)); }
  }
  // A trellis for the vine on the west rail, and a bench that looks at the house.
  for (let i = 0; i < 6; i++) p.box(wood, [x0 + 0.13, x0 + 0.17, 0.25, 2.1, -1.2 + i * 0.5, -1.16 + i * 0.5]);
  for (let i = 0; i < 4; i++) p.box(wood, [x0 + 0.1, x0 + 0.13, 0.6 + i * 0.45, 0.64 + i * 0.45, -1.3, 1.45]);
  for (let i = 0; i < 9; i++) plant(x0 + 0.24, 0.35 + (i % 3) * 0.55, -1 + Math.floor(i / 3) * 0.95 + (i % 3) * 0.2, 0.3, 0.3);
  for (let i = 0; i < 4; i++) p.box(white, [-26.25 + i * 0.12, -26.15 + i * 0.12, 0.44, 0.48, 5.4, 6.9]);
  for (let i = 0; i < 3; i++) p.box(white, [-25.75, -25.72, 0.58 + i * 0.15, 0.68 + i * 0.15, 5.4, 6.9]);
  for (const z of [5.5, 6.75]) { p.box(white, [-26.22, -26.16, 0.05, 0.44, z, z + 0.06]); p.box(white, [-25.78, -25.72, 0.05, 1, z, z + 0.06]); }

  const rail = (ax: number, az: number, bx: number, bz: number): void => {
    const l = Math.hypot(bx - ax, bz - az), posts = Math.round(l / 1.5), wires = [0.2, 0.38, 0.56, 0.74, 0.92];
    for (let i = 0; i <= posts; i++) { const x = ax + (bx - ax) * i / posts, z = az + (bz - az) * i / posts; p.box(steel, [x - 0.025, x + 0.025, 0, 1.1, z - 0.025, z + 0.025]); }
    for (const y of wires) p.add(steel, bar([ax, y, az], [bx, y, bz], 0.006));
    p.box(steel, [Math.min(ax, bx) - 0.03, Math.max(ax, bx) + 0.03, 1.08, 1.13, Math.min(az, bz) - 0.03, Math.max(az, bz) + 0.03]);
  };
  rail(x0, z0 + 0.1, x0, 8.2); rail(x1, z0 + 0.1, x1, z1); rail(-29.4, z1, x1, z1);
}

/** Glass doors in the foot of the tower, under a small canopy. */
function liftDoor(p: Parts, { steel, oxide, pane }: Record<'steel' | 'oxide' | 'pane', THREE.MeshStandardMaterial>): void {
  const x = -27, z = GARDEN.z0;
  p.box(pane, [x - 1, x + 1, 0.08, 2.35, z - 0.05, z + 0.03]);
  for (const u of [-1.08, -0.03, 1]) p.box(oxide, [x + u, x + u + (u === -0.03 ? 0.06 : 0.08), 0, 2.4, z - 0.05, z + 0.08]);
  p.box(oxide, [x - 1.08, x + 1.08, 2.35, 2.5, z - 0.05, z + 0.08]); p.box(steel, [x - 1.35, x + 1.35, 2.58, 2.68, z - 0.05, z + 1.1]);
  for (const u of [-0.12, 0.08]) p.box(steel, [x + u, x + u + 0.04, 0.85, 1.35, z + 0.03, z + 0.09]);
}
