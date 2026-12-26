/** The entrance hall, open through four storeys behind the glass, and the lounge beside the terrace. */
import * as THREE from 'three';
import { board, Frame } from '../center_hall/frame';
import { boards, carpet, concrete, glass, lamp, metal, plain, poster, terrazzo, veneer } from '../finishes';
import { Furniture } from '../furniture';
import type { Room } from '../room';
import { PartKit } from '../../world/propKit';
import { plate, research, today, whiteboard } from './screens';
import { BAYS, STOREYS } from './site';

/** Half the width, the depth and the height of the hall, the heights of its galleries, and where the stairs run. */
export const WIDE = 7.2, DEEP = 15, ROOF = 16.45, LEVELS = [4.3, 8.55, 12.8] as const, STAIR = { x0: 4.6, x1: 7.2, z0: 4, z1: 11.25 } as const;

export class Kit {
  readonly f: Furniture;
  readonly white = plain(0xedeae2, 0.92); readonly concrete = concrete(0xb5b1a8, 0.2); readonly cherry = veneer(0x977257, 1.2); readonly steel = metal(0xb4b9bb, 0.4); readonly dark = plain(0x23282c, 0.85);
  readonly floor = terrazzo(0xb0b2ae, 1.5); readonly lamp = lamp(0xfff2dc, 2.4); readonly clear = glass(0xbfdcd6, 0.14); readonly teal = plain(0x3f6e6a, 0.85); readonly carpet = carpet(0x44525c, 0x5f8f88); readonly tread = boards(0x9c7a5c, 0.12);
  readonly office = plain(0x000000, 0.6, { emissive: 0xffe2b4, emissiveIntensity: 0.5 }); readonly door = plain(0x7c5f4a, 0.6);
  readonly exit = poster(256, 96, (ink, w, h) => { ink.fillStyle = '#0c2a1b'; ink.fillRect(0, 0, w, h); ink.fillStyle = '#7dffb4'; ink.font = '700 70px "Helvetica Neue", Arial'; ink.textAlign = 'center'; ink.textBaseline = 'middle'; ink.fillText('EXIT', w / 2, h / 2 + 4); }, 1.1);
  constructor(readonly room: Room) { this.f = new Furniture(room); }
  /** Shut wooden door against a wall that faces `yaw`. */
  shut(x: number, y: number, z: number, yaw: number): void { this.f.make('shut', (k) => k.box(1.06, 2.2, 0.06, 0, 1.1, 0, 0x5d6468).box(0.94, 2.12, 0.05, 0, 1.06, 0.02, 0x7a4f35).box(0.14, 0.9, 0.01, -0.28, 1.45, 0.05, 0x23282c).box(0.12, 0.02, 0.05, -0.36, 1.0, 0.07, 0xb4b9bb), x, y, z, yaw); }
}

export function atrium(room: Room, kit: Kit, outside: THREE.Material, above: THREE.Material): void {
  const { f } = kit, { x0, x1, z0, z1 } = STAIR;
  room.box(kit.floor, -WIDE, x0, -0.3, 0, 0, DEEP, 'walk'); room.box(kit.floor, x0, WIDE, -0.3, 0, 0, z0, 'walk'); room.box(kit.floor, x0, WIDE, -0.3, 0, z1, DEEP, 'walk');

  // Glass front, floor by floor, with doors in the middle.
  STOREYS.forEach(([y0, y1], i) => board(room, i ? above : outside, 0, (y0 + y1) / 2, 0.02, 0, 11.07, y1 - y0));
  for (let i = 0; i <= 8; i++) { const x = (i - 4) * 1.384; room.box(kit.steel, x - 0.04, x + 0.04, 0, ROOF, 0.03, 0.17); }
  for (const y of [...LEVELS, 16.6]) room.box(kit.concrete, -5.54, 5.54, y - 0.28, Math.min(ROOF, y + 0.28), 0.03, 0.4);
  room.solid(-WIDE, WIDE, 0, 4, -0.1, 0.08);
  room.box(kit.steel, -1.4, 1.4, 2.35, 2.45, 0.04, 0.2); for (const x of [-0.03, -1.36, 1.3]) room.box(kit.steel, x, x + 0.06, 0, 2.4, 0.04, 0.2); for (const x of [-0.7, 0.7]) room.box(kit.dark, x - 0.5, x + 0.5, 1.0, 1.05, 0.2, 0.25);
  room.box(kit.dark, -1.6, 1.6, 0, 0.012, 0.4, 2.4); room.board(kit.exit, 0, 2.7, 0.2, 0, 0.42, 0.16);
  room.box(kit.white, 5.5, WIDE, 0, ROOF, 0, 0.2); room.box(kit.white, -WIDE, -5.5, 3.5, ROOF, 0, 0.2);

  // North wall with the lift and the windows of offices, south wall over the way to the lounge.
  room.box(kit.white, WIDE, WIDE + 0.2, -4.5, ROOF, 0, DEEP, true); room.box(kit.white, -WIDE - 0.2, -WIDE, 3.5, ROOF, 0, DEEP, true); room.box(kit.white, -WIDE - 0.2, -WIDE, 0, 3.5, 5.5, DEEP, true);
  for (const y of LEVELS) for (const [side, from] of [[1, 1.4], [-1, 1.4]] as const) for (let i = 0; i < 3; i++) {
    const z = from + i * 3.2, x = side * WIDE, a = Math.min(x, x - side * 0.05), b = Math.max(x, x - side * 0.05);
    room.box(i === 1 && side > 0 ? kit.dark : kit.office, a, b, y + 0.9, y + 2.7, z, z + 2.4); for (const k of [0, 0.8, 1.6, 2.4]) room.box(kit.steel, a - 0.02, b + 0.02, y + 0.86, y + 2.74, z + k - 0.03, z + k + 0.03); for (const h of [0.86, 2.7]) room.box(kit.steel, a - 0.02, b + 0.02, y + h, y + h + 0.05, z, z + 2.4);
  }
  for (let i = 0; i < 34; i++) { const z = 5.7 + i * 0.17; room.box(kit.cherry, -WIDE, -WIDE + 0.09, 0, 3.75, z, z + 0.09); }

  // Back wall, galleries, and the ceiling with two long skylights.
  room.box(kit.white, -WIDE, WIDE, 0, ROOF, DEEP, DEEP + 0.2, true);
  LEVELS.forEach((y, i) => {
    room.box(kit.concrete, -WIDE, WIDE, y - 0.45, y, z1, DEEP, i === 0 ? 'walk' : false); room.box(kit.cherry, -WIDE, i ? WIDE : x0, y - 0.5, y + 0.06, z1 - 0.05, z1); room.sheet(kit.carpet, [[-WIDE, z1 + 0.1], [WIDE, z1 + 0.1], [WIDE, DEEP], [-WIDE, DEEP]], y + 0.004);
    f.rail([-WIDE, z1 + 0.06], [i ? WIDE : x0, z1 + 0.06], y, y, kit.clear, kit.steel);
    room.box(i === 1 ? kit.cherry : kit.teal, -2.6, 2.4, y, y + 3.6, DEEP - 0.04, DEEP);
    for (const x of [-5.6, -3.4, 3.4, 5.6]) kit.shut(x, y, DEEP - 0.03, Math.PI);
    f.sign(`${i + 2}`, 0, y + 1.9, DEEP - 0.06, Math.PI, 2, '#f0ece0');
    for (const x of [-4.8, 0, 4.8]) room.box(kit.lamp, x - 1.1, x + 1.1, y - 0.49, y - 0.45, 12.9, 13.1);
  });
  for (const x of [-WIDE + 0.35, 3.2]) room.round(kit.concrete, x, 0, z1 + 0.4, 0.5, ROOF, true, false);
  room.sheet(kit.white, [[-WIDE, 0], [WIDE, 0], [WIDE, DEEP], [-WIDE, DEEP]], ROOF, true);
  for (const x of [-3.4, 3.4]) { room.box(kit.lamp, x - 1.2, x + 1.2, ROOF - 0.04, ROOF - 0.02, 1.4, 10); for (let i = 0; i <= 6; i++) room.box(kit.cherry, x - 1.3, x + 1.3, ROOF - 0.35, ROOF, 1.35 + i * 1.44, 1.45 + i * 1.44); }

  // One flight up to the gallery over another down to the labs.
  room.stairs(kit.tread, (x0 + x1) / 2, 0, z0, 0, x1 - x0 - 0.1, LEVELS[0], 0.29, true); room.stairs(kit.tread, (x0 + x1) / 2, -4.2, z0, 0, x1 - x0 - 0.1, 4.2, 0.29, true);
  for (const y of [0, -4.2]) { const top = y ? 0 : LEVELS[0]; for (const x of [x0 + 0.03, x1 - 0.04]) room.bar(kit.steel, [x, y - 0.12, z0], [x, top - 0.12, z1], 0.24, true); }
  // Closed risers and a solid balustrade of cherry for the upper flight.
  for (let i = 0; i < 25; i++) room.box(kit.white, x0 + 0.06, x1 - 0.06, Math.max(0, i * LEVELS[0] / 25 - 0.05), (i + 1) * LEVELS[0] / 25 - 0.07, z0 + i * 0.29 + 0.02, z0 + i * 0.29 + 0.05);
  const run = z1 - z0, slope = Math.atan2(LEVELS[0], run), side = new THREE.Matrix4().compose(new THREE.Vector3(x0 + 0.08, LEVELS[0] / 2 + 0.42, (z0 + z1) / 2), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -slope), new THREE.Vector3(0.06, 0.95 * Math.cos(slope), Math.hypot(run, LEVELS[0])));
  room.put(new THREE.BoxGeometry(1, 1, 1), kit.cherry, side); room.bar(kit.steel, [x0 + 0.08, 1.02, z0], [x0 + 0.08, LEVELS[0] + 1.02, z1], 0.06);
  for (let i = 0; i < 6; i++) room.solid(x0 + 0.04, x0 + 0.12, LEVELS[0] * i / 6, LEVELS[0] * (i + 1) / 6 + 1, z0 + run * i / 6, z0 + run * (i + 1) / 6, { tag: 'rail' });
  f.rail([x0 + 0.1, z0], [x0 + 0.1, z1], 0, 0, kit.clear, kit.steel); room.bar(kit.steel, [x1 - 0.08, -3.2, z0], [x1 - 0.08, 0.98, z1], 0.05); room.bar(kit.steel, [x1 - 0.08, 1.05, z0], [x1 - 0.08, 5.3, z1], 0.05);
  room.board(poster(700, 256, (ink, w, h) => { ink.fillStyle = '#25414a'; ink.fillRect(0, 0, w, h); ink.fillStyle = '#f0ece0'; ink.font = '700 74px "Helvetica Neue", Arial'; ink.fillText('↙  Computer labs', 34, 108); ink.font = '50px "Helvetica Neue", Arial'; ink.fillStyle = '#b7cdc9'; ink.fillText('Basement, B220 to B270', 122, 190); }), 6.1, 2.6, DEEP - 0.05, Math.PI, 1.9, 0.7);

  // A round room of cherry wood under the gallery.
  const cx = -WIDE, cz = DEEP, r = 5.3, n = 40;
  for (let i = 0; i < n; i++) { const a = (i + 0.5) / n * Math.PI / 2, x = cx + Math.sin(a) * r, z = cz - Math.cos(a) * r; if (i > 17 && i < 23) continue; room.block(kit.cherry, x, 0, z, -a, 0.15, 3.3, 0.12, false); }
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(r - 0.06, r - 0.06, 3.3, 40, 1, false, Math.PI / 2, Math.PI / 2), kit.door); drum.position.set(cx, 1.65, cz); room.group.add(drum);
  for (let i = 0; i < 5; i++) { const a = (i + 0.5) / 5 * Math.PI / 2; room.solidAt(cx + Math.sin(a) * (r - 0.3), 0, cz - Math.cos(a) * (r - 0.3), -a, 1.75, 3.3, 0.6); }
  const mid = Math.PI / 4; kit.shut(cx + Math.sin(mid) * (r - 0.02), 0, cz - Math.cos(mid) * (r - 0.02), Math.PI - mid);
  board(room, plate('1202', 'Auditorium'), cx + Math.sin(mid + 0.17) * (r + 0.09), 1.6, cz - Math.cos(mid + 0.17) * (r + 0.09), Math.PI - mid - 0.17, 0.32, 0.25);
  board(room, today(), 2.6, 1.95, DEEP - 0.05, Math.PI, 2.5, 1.4); room.box(kit.dark, 1.3, 3.9, 1.2, 2.7, DEEP - 0.045, DEEP);

  tree(room, kit);

  // Furniture: a few places to wait, a long table and research posters on an easel wall.
  f.sofa(-1.6, 9.2, Math.PI, 3, 0x3f6e6a); f.sofa(-4.6, 7.4, Math.PI / 2, 2, 0x94664e); f.sofa(1.2, 7.4, -Math.PI / 2, 2, 0x94664e); f.roundTable(-1.7, 7.4, 1.1, 0x9c7a5c, 0, 0.4); f.books(-1.9, 0.4, 7.3, 0.5, 3); f.cup(-1.4, 0.4, 7.6);
  const rug = new THREE.Mesh(new THREE.CircleGeometry(3.2, 48).rotateX(-Math.PI / 2), kit.carpet); rug.position.set(-1.7, 0.006, 7.4); rug.receiveShadow = true; room.group.add(rug);
  for (const [x, z] of [[-6.6, 6.2], [6.6, 0.8], [3.6, 13.9]] as const) f.plant(x, z, 1.9);
  f.table(2.7, 4.2, Math.PI / 2, 2.4, 0.8, 0x9c7a5c, 0x23282c, 0, 1.0); for (const z of [3.4, 4.2, 5]) f.stool(2.05, z, Math.PI / 2, 0x9c7a5c); f.laptop(2.6, 1.0, 3.4, Math.PI / 2);
  f.bins(4.2, 13.9 + 0.8, Math.PI); board(room, research(), -WIDE + 0.12, 1.9, 8.1, Math.PI / 2, 3.4, 1.59);
  room.people('hall', [
    { at: { u: -2.3, v: 9.12 }, heading: Math.PI, kind: 'studying', seat: 0.42, pose: 'sitPhone' }, { at: { u: -4.52, v: 7.1 }, heading: Math.PI / 2, kind: 'studying', seat: 0.42, chat: true }, { at: { u: 1.12, v: 7.7 }, heading: -Math.PI / 2, kind: 'studying', seat: 0.42, chat: true },
    { at: { u: 2.05, v: 3.4 }, heading: Math.PI / 2, kind: 'studying', seat: 0.76, pose: 'laptop' }, { at: { u: 0.2, v: 12.6 }, heading: 0.9, kind: 'visitor', pose: 'crossed' },
  ]);
  room.seat(-0.95, 0, 9.12, Math.PI, [-0.9, 8.2], 0.42);

  // The gallery on the second floor looks out over the court.
  for (const x of [-4.4, -1.4, 2]) { f.table(x, 11.95, 0, 1.5, 0.55, 0x9c7a5c, 0x23282c, 4.3, 1.05); for (const k of [-0.4, 0.4]) f.stool(x + k, 12.5, Math.PI, 0x9c7a5c, 4.3); }
  f.laptop(-1.8, 5.35, 12, Math.PI); f.cup(-4.1, 5.35, 11.95); f.sofa(-5, 14.4, Math.PI, 2, 0x3f6e6a, 4.3);
  room.people('gallery', [{ at: { u: -1.8, v: 12.5 }, heading: Math.PI, kind: 'studying', seat: 0.76, pose: 'laptop' }, { at: { u: 2.4, v: 12.5 }, heading: Math.PI, kind: 'studying', seat: 0.76, pose: 'sitPhone' }], 4.3);
  room.people('third', [{ at: { u: -2.2, v: 12 }, heading: 2.6, kind: 'studying', chat: true }, { at: { u: -3.2, v: 12.2 }, heading: 1.9, kind: 'studying', pose: 'crossed', chat: true }], 8.55);
  room.seat(-1, 4.3, 12.5, Math.PI, [-1, 13.3], 0.76, 'Sit at the rail');
}

/** A search tree hung as a mobile: fifteen balls in four rows, turning slowly under the skylights. */
function tree(room: Room, kit: Kit): void {
  const k = new PartKit(), steel = 0xb4b9bb, row = (y: number, count: number, step: number): void => {
    for (let i = 0; i < count; i++) {
      const x = (i - (count - 1) / 2) * step, a = (3 - Math.log2(count)) * 0.5, at = (d: number): [number, number] => [(x + d) * Math.cos(a), (x + d) * Math.sin(a) * 0.55], [px, pz] = at(0);
      k.add(new THREE.SphereGeometry(count === 1 ? 0.34 : 0.25, 20, 14).translate(px, y, pz), [0x96603d, 0x3f6e6a, 0xc79a4e, 0xe6e1d5][Math.log2(count)]);
      if (count === 8) continue;
      const next = count * 2, b = (3 - Math.log2(next)) * 0.5, s = step / 2;
      for (const side of [-0.5, 0.5]) { const cx = x + side * s; k.tube([[px, y, pz], [cx * Math.cos(b), y - 1.75, cx * Math.sin(b) * 0.55]], 0.018, steel, 1, 6, true); }
    }
  };
  row(0, 1, 7.6); row(-1.75, 2, 3.8); row(-3.5, 4, 1.9); row(-5.25, 8, 0.95); k.tube([[0, 0, 0], [0, 3.2, 0]], 0.012, steel, 1, 5, true);
  const mesh = new THREE.Mesh(k.build(), kit.f.paint); mesh.position.set(-1.4, 13.2, 5.6); mesh.castShadow = true; room.group.add(mesh);
  // Too thin for the pictures in the windows, which would tear it apart.
  mesh.userData.unbaked = true;
  room.moving.push((_, time) => { mesh.rotation.y = Math.sin(time * 0.09) * 0.9 + 0.3; });
}

/** Tables and sofas behind the terrace windows. The frame has `u` along the glass, away from the entrance as it falls, and `v` inward. */
export function lounge(room: Room, kit: Kit, terrace: THREE.Material): void {
  const { f } = kit, g = new Frame(room, -5.536, 0, Math.atan2(-0.86721, 0.4979)), u0 = -14.9, deep = 6.2, high = 3.75, wide = 0.3;
  const ring = [[-5.55, 0.1], g.at(-0.05, 0.05), g.at(u0, 0.05), g.at(u0, deep), g.at(0, deep), [-11, 5.5], [-WIDE, 5.5], [-WIDE, 0]] as const;
  room.sheet(kit.carpet, ring, 0.004); room.sheet(kit.white, ring, high, true);
  const solid = g.at(u0 / 2, deep / 2); room.solidAt(solid[0], -0.3, solid[1], g.yaw, -u0 + 0.2, 0.3, deep + 0.2, { walkableTop: true }); room.solid(-11.2, -WIDE, -0.3, 0, 0, 5.7, { walkableTop: true });
  // Outer wall with its two bays of glass.
  g.wall(kit.white, u0, 0, 0, high, 0.02, wide, BAYS.map(([a, b]) => ({ a: -b, b: -a, y0: 0.25, y1: high - 0.02 }))); const wall = g.at(u0 / 2, 0); room.solidAt(wall[0], 0, wall[1], g.yaw, -u0, 3, 0.2);
  for (const [a, b] of BAYS) { g.board(terrace, -(a + b) / 2, 1.99, 0.03, 0, b - a, 3.5); for (let i = 0; i <= 5; i++) { const u = -a - (b - a) * i / 5; g.box(kit.steel, u - 0.035, u + 0.035, 0.25, high, 0.04, 0.12); } g.box(kit.cherry, -b, -a, 0.2, 0.26, 0.04, wide + 0.12); g.box(kit.steel, -b, -a, 2.92, 2.98, 0.04, 0.12); }
  g.box(kit.teal, u0 - 0.2, u0, 0, high, 0, deep, true); g.box(kit.white, u0 - 0.2, 0, 0, high, deep, deep + 0.2, true);
  const [ax, az] = g.at(0, deep); room.wall(kit.white, [ax, az], [-11, 5.6], 0, high, 0.2); room.box(kit.white, -11.1, -WIDE, 0, high, 5.5, 5.7, true);
  for (const u of [-2.4, -5, -7.6, -10.2, -12.8]) { g.box(kit.cherry, u - 0.05, u + 0.05, high - 0.3, high, 0.3, deep); g.box(kit.lamp, u - 1.36, u - 1.24, high - 0.12, high - 0.08, 0.9, 5.3); }

  const sit = (u: number, v: number, turn: number, pose: 'sit' | 'laptop' | 'sitPhone', chat = false, seat = 0.45) => { const [x, z] = g.at(u, v); return { at: { u: x, v: z }, heading: g.yaw + turn, kind: 'studying' as const, seat, pose, chat }; };
  for (const [u, v] of [[-3.6, 2.5], [-7.6, 2.5], [-11.6, 2.5]] as const) { const [x, z] = g.at(u, v); f.table(x, z, g.yaw, 1.8, 0.9, 0xe4e0d6, 0x23282c); for (const du of [-0.45, 0.45]) for (const k of [-1, 1]) { const [cx, cz] = g.at(u + du, v + k * 0.72); f.chair(cx, cz, g.yaw + (k > 0 ? Math.PI : 0), k > 0 ? 0x3f6e6a : 0xb07845); } }
  const lap = (u: number, v: number, turn: number): void => { const [x, z] = g.at(u, v); f.laptop(x, 0.74, z, g.yaw + turn, 0x3a3d42); };
  lap(-4.05, 2.76, Math.PI); lap(-7.15, 2.24, 0); lap(-12.05, 2.76, Math.PI); { const [x, z] = g.at(-11.2, 2.4); f.books(x, 0.74, z, 1, 2); } { const [x, z] = g.at(-7.9, 2.5); f.cup(x, 0.74, z); }
  room.people('lounge', [sit(-4.05, 3.22, Math.PI, 'laptop'), sit(-7.15, 1.78, 0, 'laptop'), sit(-8.05, 3.22, Math.PI, 'sit', true), sit(-7.15, 3.22, Math.PI, 'sit', true), sit(-12.05, 3.22, Math.PI, 'laptop')]);
  const chairAt = g.at(-3.15, 1.78); room.seat(chairAt[0], 0, chairAt[1], g.yaw, g.at(-3.15, 1.1), 0.45);
  g.box(kit.steel, -9.6, -4.4, 0.8, 2.55, deep - 0.03, deep); g.board(whiteboard('trees'), -7, 1.68, deep - 0.04, Math.PI, 5.1, 1.7);
  { const [x, z] = g.at(-12.6, 5.6); f.sofa(x, z, g.yaw + Math.PI, 3, 0x94664e); } { const [x, z] = g.at(-14.2, 4.6); f.plant(x, z, 1.7); } { const [x, z] = g.at(-2.2, 5.75); f.bins(x, z, g.yaw + Math.PI); }
}
