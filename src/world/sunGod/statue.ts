import * as THREE from 'three';
import type { ColliderBox } from '../../types/world';
import { handheld } from '../../engine/device';
import { mulberry32 } from '../vegetation/atlas';
import { blob, egg, type Field, melt, rod } from './blob';

/**
 * Sun God (Niki de Saint Phalle, 1983): a 4.3 m fibreglass bird on a rough concrete arch grown over with ivy. Modelled
 * after the photographs listed in map-agents/areas/muir/refs/SOURCES.md. It looks towards local +z.
 */
const ARCH = 4.55;
const RED = 0xd3202a, BLUE = 0x1c55b8, NAVY = 0x15306f, YELLOW = 0xf2c722, ORANGE = 0xe9741f, GREEN = 0x1f8a48, WHITE = 0xeeeae0, BLACK = 0x17181c, GOLD = 0xd9a63a;

/** Bands of paint from the middle of a motif outwards. */
const bands = (q: number, list: ReadonlyArray<readonly [number, number]>, rest: number): number => list.find(([limit]) => q < limit)?.[1] ?? rest;

function birdField(): Field {
  const parts: Array<[Field, number]> = [
    [egg(0, 1.62, 0, 0.66, 0.74, 0.46), 0.2],
    // Legs astride, with a high arch between them.
    [rod(-0.36, 1.2, 0, 0.36, -0.74, 0.16, 0.04, 0.3), 0.16], [rod(0.36, 1.2, 0, 0.36, 0.74, 0.16, 0.04, 0.3), 0.16],
    [rod(0, 2, 0, 0.34, 0, 2.66, 0.04, 0.36), 0.18],
    [egg(0, 2.86, 0.06, 0.47, 0.5, 0.46), 0.12],
    // Hooked parrot beak.
    [rod(0, 2.86, 0.42, 0.25, 0, 2.68, 0.7, 0.2), 0.06], [rod(0, 2.68, 0.7, 0.18, 0, 2.44, 0.7, 0.07), 0.08],
  ];
  for (const s of [-1, 1]) {
    // Wings: broad, blunt and slightly raised.
    parts.push([rod(s * 0.5, 1.84, 0.02, 0.44, s * 1.5, 2.16, 0.12, 0.52, 0.45), 0.2], [rod(s * 1.5, 2.16, 0.12, 0.52, s * 2.2, 2.5, 0.26, 0.25, 0.5), 0.1]);
    for (const [x, z, out] of [[0.5, 0.5, 0.42], [0.76, 0.58, 0.78], [1.02, 0.46, 1.16]]) parts.push([rod(s * (0.66 + (x - 0.66) * 0.5), 0.14, 0.12, 0.17, s * out, 0.09, z, 0.12), 0.05]);
  }
  return (x, y, z) => {
    let d = parts[0][0](x, y, z);
    for (let i = 1; i < parts.length; i++) d = melt(d, parts[i][0](x, y, z), parts[i][1]);
    return d;
  };
}

function birdPaint(x: number, y: number, z: number, nz: number): number {
  const front = nz > -0.15, side = Math.sign(x) || 1, out = Math.abs(x);
  if (y < 0.3 && z > 0.2 || y < 0.12) {
    // Claws, each in its own colour.
    const toe = Math.min(2, Math.max(0, Math.round((out - 0.45) / 0.36 - (z - 0.3) * (out - 0.78))));
    return side < 0 ? [BLUE, RED, NAVY][toe] : [GREEN, RED, BLUE][toe];
  }
  if (z > 0.44 && y > 2.3 && y < 3.12 && out < 0.3) return RED; // beak
  if (y > 2.52) {
    if (!front && z < 0) return y > 3.1 ? RED : BLUE;
    const eye = Math.hypot((out - 0.27) / 0.15, (y - 3) / 0.085);
    if (z > 0.15 && eye < 1.35) return bands(eye, [[0.45, BLACK], [0.72, GREEN], [1, WHITE]], BLACK);
    const crest = Math.hypot(x, y - 2.72);
    if (y > 2.86 || out > 0.34) return bands(crest, [[0.4, y > 3.02 ? BLUE : YELLOW], [0.47, RED], [0.52, YELLOW], [0.58, BLUE]], RED);
    return YELLOW;
  }
  if (y > 2.22 && out < 0.48) return y > 2.42 ? YELLOW : y > 2.31 ? BLUE : GREEN; // collar
  if (out > (y > 1.5 ? 0.64 : 0.86) && y > 1.25) {
    // Wing: an oval target, then blue, green or red, and a white rim.
    const along = (out - 1.46) * 0.93 + (y - 2.16) * 0.37, across = -(out - 1.46) * 0.37 + (y - 2.16) * 0.93, q = Math.hypot(along / 0.72, across / 0.37);
    if (!front) return side < 0 ? bands(q, [[0.55, ORANGE], [0.9, GREEN], [1.15, YELLOW]], out > 1.8 ? WHITE : RED) : bands(q, [[0.5, NAVY], [0.8, YELLOW], [1.1, BLUE]], RED);
    if (across < -0.37 || along > 0.86) return Math.abs(Math.sin(along * 11) * 0.05 + across + 0.45) < 0.022 ? BLUE : WHITE;
    return side < 0 ? bands(q, [[0.36, BLUE], [0.44, YELLOW], [0.66, ORANGE], [0.9, GREEN], [1.12, RED], [1.24, YELLOW]], BLUE)
      : bands(q, [[0.36, ORANGE], [0.62, BLUE], [0.74, YELLOW], [1.02, ORANGE], [1.2, RED]], across > 0 ? GREEN : RED);
  }
  if (!front) return out < 0.17 + 0.05 * Math.sin(y * 9) ? WHITE : out < 0.23 + 0.05 * Math.sin(y * 9) ? BLACK : side < 0 ? RED : BLUE;
  // Chest: a gold sun on a blue ring.
  const r = Math.hypot(x, y - 1.56), ray = 0.27 + 0.035 * Math.abs(Math.sin(Math.atan2(y - 1.56, x) * 6));
  if (r < 0.62) return bands(r, [[ray - 0.03, GOLD], [ray, BLACK], [0.42, BLUE], [0.47, YELLOW], [0.55, RED]], ORANGE);
  // Long stripes that run from the shoulders down each leg.
  const middle = 0.36 + 0.38 * THREE.MathUtils.clamp((1.2 - y) / 1.04, 0, 1), u = (out - middle) / 0.36;
  if (side < 0) return u > 0.62 ? (Math.abs(u - 0.78) < 0.05 ? BLUE : WHITE) : u > 0.26 ? GREEN : u > -0.45 ? RED : Math.sin(y * 34) > 0.35 ? BLACK : WHITE;
  return u > 0.72 ? WHITE : u > 0.5 ? RED : u > -0.42 ? YELLOW : u > -0.66 ? RED : BLUE;
}

/** Thick, blunt rays of the crown, as one gilt piece. */
function crown(): THREE.BufferGeometry {
  const rays = [-100, -74, -50, -25, 0, 25, 50, 74, 100].map((deg, i) => {
    const a = THREE.MathUtils.degToRad(deg), length = 1.42 - 0.12 * (i % 2) - 0.22 * Math.abs(deg) / 100;
    return rod(Math.sin(a) * 0.3, 2.86 + Math.cos(a) * 0.3, -0.12, 0.185, Math.sin(a) * length, 2.86 + Math.cos(a) * length, -0.16 + 0.1 * Math.cos(a), 0.07, 0.8);
  });
  const back = egg(0, 2.9, -0.16, 0.6, 0.62, 0.24);
  return blob((x, y, z) => rays.reduce((d, ray) => melt(d, ray(x, y, z), 0.1), back(x, y, z)), [-1.6, 2, -0.6, 1.6, 4.5, 0.4], handheld ? 0.075 : 0.055, (_x, _y, _z, _n, c) => c.setHex(0xe2ac3c));
}

/** The arch of sprayed concrete, wide at the feet. Knobbly, as if it were rock. */
function archField(): Field {
  const legs = [-1, 1].flatMap((s) => [rod(s * 2.25, -0.5, 0, 0.95, s * 1.5, 2.7, 0, 0.66, 1.05), rod(s * 1.5, 2.7, 0, 0.66, s * 0.5, 3.8, 0, 0.72, 1.2)]);
  const cap = egg(0, 3.92, 0, 1.4, 0.78, 1.1);
  return (x, y, z) => {
    let d = cap(x, y, z);
    for (const leg of legs) d = melt(d, leg(x, y, z), 0.45);
    const bump = 0.09 * Math.sin(x * 2.3 + Math.sin(z * 2.9) * 1.4) * Math.sin(y * 2.1 + z * 1.7) + 0.035 * Math.sin(x * 6.1 + y * 5.3) * Math.sin(z * 6.7 - y * 3.1);
    return Math.max(d - bump, y - ARCH);
  };
}

const LEAF = [0x55662f, 0x65763a, 0x768646, 0x475728, 0x879355];

/** Ivy as a coat of leaves over the arch, thin at the feet and on the back of the crown where the concrete shows. */
function ivy(field: Field): THREE.BufferGeometry {
  const rng = mulberry32(1983), position: number[] = [], normal: number[] = [], tint: number[] = [], color = new THREE.Color();
  const wanted = handheld ? 7000 : 17000;
  const slope = (x: number, y: number, z: number) => new THREE.Vector3(field(x + 0.04, y, z) - field(x - 0.04, y, z), field(x, y + 0.04, z) - field(x, y - 0.04, z), field(x, y, z + 0.04) - field(x, y, z - 0.04)).normalize();
  const side = new THREE.Vector3(), down = new THREE.Vector3();
  for (let tries = 0, made = 0; made < wanted && tries < wanted * 40; tries++) {
    let x = (rng() - 0.5) * 7.6, y = rng() * 4.6 - 0.1, z = (rng() - 0.5) * 2.9;
    const d = field(x, y, z);
    if (Math.abs(d) > 0.3) continue;
    const n = slope(x, y, z);
    // Bare: patches low on both legs, most of the back near the top, and the flat top below the claws.
    const patch = Math.sin(x * 1.7 + 0.6) + Math.sin(y * 1.9 + z * 1.3 + 1.1);
    if ((y < 1.9 && patch > 0.75) || (z < -0.35 && y > 2.6 && patch > -0.7) || (y > ARCH - 0.12 && Math.abs(z) < 0.75 && z > -0.8)) continue;
    const thick = rng() ** 2 * 0.26 * (z > 0 || y < 3 ? 1 : 0.4);
    x += n.x * (thick - d); y += n.y * (thick - d); z += n.z * (thick - d);
    if (y < -0.05) continue;
    made++;
    const size = 0.055 + rng() * 0.065, turn = (rng() - 0.5) * 2.4;
    n.x += (rng() - 0.5) * 1.1; n.y += rng() * 0.8; n.z += (rng() - 0.5) * 1.1; n.normalize();
    side.set(Math.cos(turn), Math.sin(turn) * 0.4, Math.sin(turn)).cross(n).normalize();
    down.crossVectors(n, side).multiplyScalar(size * 1.25);
    side.multiplyScalar(size);
    color.setHex(LEAF[Math.floor(rng() * LEAF.length)]).multiplyScalar(0.72 + 0.5 * thick / 0.26 + 0.16 * rng());
    // A leaf is a kite: tip, two shoulders, stalk.
    const tip = [x + down.x, y + down.y, z + down.z], stalk = [x - down.x * 0.6, y - down.y * 0.6, z - down.z * 0.6], a = [x + side.x, y + side.y, z + side.z], b = [x - side.x, y - side.y, z - side.z];
    position.push(...tip, ...a, ...stalk, ...tip, ...stalk, ...b);
    for (let i = 0; i < 6; i++) { normal.push(n.x, n.y, n.z); tint.push(color.r, color.g, color.b); }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(tint, 3));
  return geometry;
}

export function buildSunGodStatue(group: THREE.Group, colliders: ColliderBox[]): void {
  group.rotation.y = -Math.PI / 2; // Looks west over the lawn.
  const put = (name: string, geometry: THREE.BufferGeometry, material: THREE.MeshStandardMaterial, y = 0) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = name;
    mesh.position.y = y;
    group.add(mesh);
  };
  const arch = archField(), stone = new THREE.Color(0xbdb7aa);
  put('sun_god_arch', blob(arch, [-3.9, -0.7, -1.6, 3.9, ARCH + 0.2, 1.6], 0.16, (x, y, z, _n, c) => c.copy(stone).multiplyScalar(0.92 + 0.1 * Math.sin(x * 2.1 + y) * Math.sin(y * 1.3 + z * 2.2) - (y < 0.4 ? 0.08 : 0))),
    new THREE.MeshStandardMaterial({ name: 'sun god concrete', vertexColors: true, roughness: 0.95 }));
  put('sun_god_ivy', ivy(arch), new THREE.MeshStandardMaterial({ name: 'sun god ivy', vertexColors: true, roughness: 0.72, side: THREE.DoubleSide }));
  put('sun_god_bird', blob(birdField(), [-2.6, -0.15, -0.7, 2.6, 3.6, 1.1], handheld ? 0.055 : 0.032, (x, y, z, nz, c) => c.setHex(birdPaint(x, y, z, nz))),
    new THREE.MeshStandardMaterial({ name: 'sun god paint', vertexColors: true, roughness: 0.22, metalness: 0 }), ARCH - 0.04);
  put('sun_god_crown', crown(), new THREE.MeshStandardMaterial({ name: 'sun god gilt', vertexColors: true, roughness: 0.34, metalness: 0.55 }), ARCH - 0.04);

  const { x, y, z } = group.position;
  for (const s of [-1, 1]) colliders.push({ id: `sun_god_leg_${s > 0 ? 'south' : 'north'}`, cx: x, cy: y + 1.5, cz: z + s * 2.05, halfW: 1.05, halfH: 1.5, halfD: 0.95, rotY: 0, walkableTop: false, tag: 'artwork' });
}
