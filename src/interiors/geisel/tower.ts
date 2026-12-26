/** The two floors of the tower: six, the widest, with the stacks and the west reading room, and eight, for silent study. */
import * as THREE from 'three';
import { carpet, ceilingTiles, lamp, plain } from '../finishes';
import type { Room } from '../room';
import { courses, type Library } from './props';
import { CENTRE, EIGHT, glazing, on, outline, SIDES, SIX, UPPER_CORE, type Floor } from './shell';
import type { Signs } from './signs';
import type { Stacks } from './stacks';

/** Distance at which the scenery is taken to stand: up here most of it is a few hundred metres off. */
const FAR = 220;
/** One picture of the campus from each side of floor 6, used for floor 8 as well. */
function outlooks(room: Room): (floor: Floor, side: number) => THREE.ShaderMaterial {
  const taken = SIDES.map((_, side) => { const [x, z] = on(side, SIX.plan[0][0] + 2.4, 0), y = SIX.y + 1.9; return { at: new THREE.Vector3(...Object.values(room.world(x, y, z)) as [number, number, number]), base: room.outlook(CENTRE.x + x, y, CENTRE.z + z) }; });
  return (floor, side) => {
    const { at, base } = taken[side];
    return new THREE.ShaderMaterial({
      name: 'outlook', side: THREE.DoubleSide,
      uniforms: { uSeen: base.uniforms.uSeen, uReady: base.uniforms.uReady, uAt: { value: at.clone().setY(at.y + floor.y - SIX.y) } },
      vertexShader: 'varying vec3 vAt; void main() { vec4 at = modelMatrix * vec4(position, 1.0); vAt = at.xyz; gl_Position = projectionMatrix * viewMatrix * at; }',
      fragmentShader: /* glsl */ `uniform samplerCube uSeen; uniform float uReady; uniform vec3 uAt; varying vec3 vAt;
        void main() {
          vec3 ray = normalize(vAt - cameraPosition), q = vAt - uAt;
          float b = dot(q, ray), t = -b + sqrt(max(b * b - dot(q, q) + ${(FAR * FAR).toFixed(1)}, 0.0));
          vec3 sky = mix(vec3(0.75, 0.86, 0.98), vec3(0.32, 0.52, 0.86), smoothstep(0.0, 0.7, ray.y));
          vec3 c = uReady > 0.5 ? textureCube(uSeen, q + ray * t).rgb : mix(vec3(0.20, 0.23, 0.15), sky, smoothstep(-0.03, 0.03, ray.y));
          gl_FragColor = vec4(min(c, vec3(6.0)) * vec3(0.93, 0.98, 0.96), 1.0);
          #include <colorspace_fragment>
        }`,
    });
  };
}

export function buildTower(room: Room, f: Library, stacks: Stacks, signs: Signs): void {
  const look = outlooks(room), cast = courses(0xada495), dark = plain(0x1b1b1b, 0.5, { metalness: 0.3 }), light = lamp(0xffdca4, 2), ceiling = ceilingTiles(0xbda67f, 0.686);
  shell(room, SIX, look, { cast, dark, light, ceiling, floor: carpet(0x55616a, 0x857b62) });
  shell(room, EIGHT, look, { cast, dark, light, ceiling, floor: carpet(0x6c6a5e, 0x9aa08a) });
  for (const floor of [SIX, EIGHT]) coreWalls(f, signs, floor);
  six(f, stacks, signs); eight(f, stacks, signs);
}

/** Dark glass right behind the view. Only the pictures for the windows show it: without it they have no far side to end at. */
const NIGHT = new THREE.MeshBasicMaterial({ color: 0x0c1120, side: THREE.DoubleSide });
function shell(room: Room, floor: Floor, look: (floor: Floor, side: number) => THREE.ShaderMaterial, { cast, dark, light, ceiling, floor: covering }: Record<string, THREE.Material>): void {
  const { y, high, plan } = floor, ring = outline(floor), walls = glazing(floor), top = y + high;
  room.sheet(covering, ring, y);
  // Laid tiles in the middle, and the bare slab over the windows.
  room.sheet(cast, ring, top + 0.02, true);
  for (const [p, q] of plan.filter(([a, b], i) => i % 2 === 0 || a === b)) {
    for (const [a, b] of p === q ? [[p, q]] : [[p, q], [q, p]]) { room.box(ceiling, -a + 1.4, a - 1.4, top - 0.06, top + 0.01, -b + 1.4, b - 1.4); room.solid(-a, a, y - 0.4, y, -b, b, { walkableTop: true }); }
  }
  const spread = plan[0][0] - 1.6, inside = (x: number, z: number): boolean => plan.some(([p, q]) => (Math.abs(x) < p - 1.6 && Math.abs(z) < q - 1.5) || (Math.abs(z) < p - 1.6 && Math.abs(x) < q - 1.5));
  for (let i = -11; i < 11; i++) for (let j = -15; j < 15; j++) {
    const x = (i + 0.5) * 2.744, z = (j + 0.5) * 2.058;
    if (Math.abs(x) > spread || Math.abs(z) > spread || !inside(x, z) || Math.abs(x) < UPPER_CORE + 0.5 && Math.abs(z) < UPPER_CORE + 0.3) continue;
    // Along the glass on every side, as the floors in between have them.
    if (Math.abs(x) > Math.abs(z)) room.box(light, x - 0.16, x + 0.16, top - 0.075, top - 0.06, z - 0.6, z + 0.6); else room.box(light, x - 0.6, x + 0.6, top - 0.075, top - 0.06, z - 0.16, z + 0.16);
  }
  // Glass, uprights where the outside has them, sill and head.
  const panes = SIDES.map(() => [] as number[]);
  for (const { a, b, side, panes: count } of walls) {
    const [nx, nz] = on(side, 1, 0), l = Math.hypot(b[0] - a[0], b[1] - a[1]), yaw = SIDES[side], mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
    const out = 0.02;
    panes[side].push(...[[a, y], [b, y], [b, top], [a, y], [b, top], [a, top]].flatMap(([p, h]) => [(p as readonly number[])[0] + nx * out, h as number, (p as readonly number[])[1] + nz * out]));
    room.block(dark, mx, y, mz, yaw, l, 0.12, 0.16, false, false); room.block(dark, mx, top - 0.18, mz, yaw, l, 0.18, 0.2, false, false);
    for (let i = 1; i < count; i++) room.block(dark, a[0] + (b[0] - a[0]) * i / count - nx * 0.05, y, a[1] + (b[1] - a[1]) * i / count - nz * 0.05, yaw, 0.066, high, 0.1, false, false);
    room.box(dark, a[0] - 0.1, a[0] + 0.1, y, top, a[1] - 0.1, a[1] + 0.1); room.box(dark, b[0] - 0.1, b[0] + 0.1, y, top, b[1] - 0.1, b[1] + 0.1);
    room.solidAt(mx + nx * 0.1, y, mz + nz * 0.1, yaw, l + 0.3, high, 0.3);
  }
  panes.forEach((at, side) => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
    const mesh = new THREE.Mesh(geometry, look(floor, side)), back = new THREE.Mesh(geometry, NIGHT), [dx, dz] = on(side, 0.05, 0);
    back.position.set(dx, 0, dz); mesh.add(back); room.group.add(mesh);
  });
  room.box(cast, -UPPER_CORE, UPPER_CORE, y, top, -UPPER_CORE, UPPER_CORE, true);
}

/** What hangs on the core: lifts to the west, the stair and water to the south, washrooms to the east. */
function coreWalls(f: Library, signs: Signs, { y, number }: Floor): void {
  const c = UPPER_CORE, paint = number === 6 ? '#7c4a2a' : '#20384a', west = -Math.PI / 2;
  for (const z of [4.4, 6.9]) f.liftDoors(-c - 0.02, z, west, y);
  signs.text('Main floor', -c - 0.012, y + 2.68, 4.4, west, 0.17, { ink: '#2a2521' }); signs.text(number === 6 ? 'Floor 8' : 'Floor 6', -c - 0.012, y + 2.68, 6.9, west, 0.17, { ink: '#2a2521' });
  signs.text(String(number), -c - 0.012, y + 1.65, -1.2, west, 2.5, { ink: paint, weight: 800 });
  signs.text(number === 6 ? 'Quiet study' : 'Silent study', -c - 0.012, y + 1.9, -4.6, west, 0.42, { ink: paint, weight: 700 }); signs.text(number === 6 ? 'Low voices. No calls.' : 'No talking. Phones away.', -c - 0.012, y + 1.5, -4.6, west, 0.18, { ink: '#2a2521' });
  signs.text(String(number), c + 0.012, y + 1.65, 2, -west, 2.5, { ink: paint, weight: 800 });
  f.door(-2.6, c + 0.03, 0, y, 0x7a3b2c); signs.text('Stairs', -2.6, y + 2.45, c + 0.012, 0, 0.18, { ink: '#2a2521' }); f.water(0.4, c + 0.01, 0, y);
  for (const z of [-3.2, -5.2]) f.door(c + 0.03, z, -west, y); signs.text('Restrooms', c + 0.012, y + 2.45, -4.2, -west, 0.18, { ink: '#2a2521' });
  signs.picture(`map ${number}`, 4, y + 1.6, c + 0.014, 0, 1.3, 1.3, 260, (ink, w) => {
    ink.fillStyle = '#efeadd'; ink.fillRect(0, 0, w, w); ink.translate(w / 2, w / 2); ink.fillStyle = '#c9c0a8';
    const s = w / (number === 6 ? 74 : 44), floor = number === 6 ? SIX : EIGHT;
    ink.beginPath(); outline(floor).forEach(([x, z], i) => { if (i) ink.lineTo(x * s, z * s); else ink.moveTo(x * s, z * s); }); ink.closePath(); ink.fill();
    ink.fillStyle = paint; ink.fillRect(-c * s, -c * s, 2 * c * s, 2 * c * s); ink.fillStyle = '#b0402c'; ink.beginPath(); ink.arc(4 * s, (c + 1.6) * s, 6, 0, 7); ink.fill();
    ink.fillStyle = '#ffffff'; ink.font = '700 40px Helvetica, Arial'; ink.textAlign = 'center'; ink.textBaseline = 'middle'; ink.fillText(String(number), 0, 0); ink.fillStyle = '#26313a'; ink.font = '600 17px Helvetica, Arial'; ink.fillText('You are here', 4 * s, (c + 1.6) * s + 20);
  });
}

function six(f: Library, stacks: Stacks, signs: Signs): void {
  const { y } = SIX, at = (side: number, out: number, along: number): [number, number] => on(side, out, along) as [number, number];
  // Ranges run from the core towards the glass, so every aisle ends in a view.
  const shelves = [['BF 1', 'BF 721', 'BJ 1', 'BL 80', 'BQ 40', 'BX 9', 'CB 3', 'CC 72', 'D 16', 'D 810'], ['E 98', 'E 184', 'F 861', 'F 1219', 'G 70', 'GB 5', 'GC 11', 'GN 33', 'GR 1', 'GV 7'], ['H 61', 'HB 71', 'HC 79', 'HD 30', 'HF 54', 'HM 24', 'HN 59', 'HQ 10', 'HT 1', 'HV 6'], ['JA 7', 'JC 11', 'JF 20', 'JK 1', 'JX 19', 'K 23', 'KF 45', 'L 7', 'LB 10', 'LC 19']];
  for (let side = 0; side < 4; side++) for (let i = 0; i < 10; i++) {
    const along = (i - 4.5) * 2.36, yaw = SIDES[side] + Math.PI / 2;
    stacks.range(...at(side, 14.7, along), yaw, 5, y, shelves[side][i]);
    if (side === 1 || side === 2) stacks.range(...at(side, 21.4, along), yaw, 5, y, shelves[side][i]);
  }
  // East and north: study desks at the glass, a window bay each.
  for (const side of [1, 2]) for (let i = 0; i < 8; i++) {
    const along = (i - 3.5) * 2.744, turn = ((i * 5 + side) % 7 - 3) * 0.07;
    f.carrel(...at(side, 30.5, along), SIDES[side], y); f.deskChair(...at(side, 29.85, along), SIDES[side] + turn, 0x4c4238, y);
    if (i % 3 === 1) { const [x, z] = at(side, 30.45, along - 0.2); f.books(x, y + 0.745, z, i, 2 + i % 3); }
  }
  for (const side of [1, 2]) for (const along of [-7, 0, 7]) table(f, at(side, 26.8, along), SIDES[side], y, 4);
  // South and west: long tables, then armchairs at the glass.
  for (const side of [0, 3]) {
    for (const along of [-8.4, 0, 8.4]) for (const out of [20.4, 24.4]) table(f, at(side, out, along), SIDES[side], y, 5.2);
    for (let i = 0; i < 6; i++) {
      const along = [-10.6, -7.6, -4.2, -1.2, 2.2, 5.2][i] + 2.7, color = side === 3 ? 0x8a5a34 : 0x4f6b70;
      f.lounge(...at(side, 28.9, along), SIDES[side] + (i % 2 ? -0.12 : 0.12), color, y);
      if (i % 2) f.roundTable(...at(side, 29.2, along - 1.5), 0.5, 0xa98455, y, 0.45);
      if (i % 3 === 0) f.footstool(...at(side, 29.85, along), SIDES[side], color, y);
    }
    f.plant(...at(side, 29.6, -11), 1.8, y); f.plant(...at(side, 29.6, 11.2), 2.1, y);
  }
  // The four corners step back between the wings.
  for (const [i, [sx, sz]] of [[1, 1], [1, -1], [-1, -1], [-1, 1]].entries()) {
    f.sofa(sx * 14.4, sz * 19.5, sz > 0 ? 0 : Math.PI, 3, [0x5d6f64, 0x4f6b70, 0x6b5a48, 0x8a5a34][i], y); f.sofa(sx * 19.4, sz * 14.6, sx * Math.PI / 2, 2, [0x5d6f64, 0x4f6b70, 0x6b5a48, 0x8a5a34][i], y);
    f.roundTable(sx * 16.4, sz * 16.4, 1.2, 0xa98455, y);
    for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + 0.6 + i; f.chair(sx * 16.4 - Math.sin(a) * 0.95, sz * 16.4 - Math.cos(a) * 0.95, a, 0x7a5638, y, 0x5a4330); }
    f.carrel(sx * 14.6, sz * 23.8, sz > 0 ? 0 : Math.PI, y); f.deskChair(sx * 14.6, sz * 23.15, sz > 0 ? 0 : Math.PI, 0x4c4238, y); f.carrel(sx * 23.8, sz * 14.6, sx * Math.PI / 2, y); f.deskChair(sx * 23.15, sz * 14.6, sx * Math.PI / 2, 0x4c4238, y);
    f.plant(sx * 19.4, sz * 19.4, 1.9, y);
  }
  f.printer(-UPPER_CORE - 0.42, -7.2, -Math.PI / 2, y); f.bins(6.8, UPPER_CORE + 0.3, 0, y);
  f.cart(...at(1, 18, 5.9), 0.3, y); f.cart(...at(2, 18, -3.5), 1.4, y); f.cart(...at(0, 11.2, -9.4), 0.2, y);
  signs.text('West windows →', -UPPER_CORE - 0.012, y + 1.05, -4.6, -Math.PI / 2, 0.2, { ink: '#7c4a2a' });
}

function table(f: Library, [x, z]: [number, number], yaw: number, y: number, w: number): void {
  f.reading(x, z, yaw, w, y);
  const c = Math.cos(yaw), s = Math.sin(yaw), n = Math.round(w / 1.3);
  for (let i = 0; i < n; i++) for (const side of [-1, 1]) {
    const a = (i + 0.5) * w / n - w / 2, b = side * (0.9 + (i * 3 + side + 4) % 3 * 0.05);
    f.chair(x + a * c + b * s, z - a * s + b * c, yaw + (side > 0 ? Math.PI : 0), 0x7a5638, y, 0x5a4330);
    if ((i * 2 + side + Math.round(x + z)) % 3 === 0) { const d = side * 0.36; f.notes(x + (a + 0.1) * c + d * s, y + 0.75, z - (a + 0.1) * s + d * c, yaw + (side > 0 ? Math.PI : 0)); }
  }
}

function eight(f: Library, stacks: Stacks, signs: Signs): void {
  const { y } = EIGHT, calls = [['Z 4', 'Z 116', 'Z 232', 'Z 253'], ['Z 473', 'Z 551', 'Z 665', 'Z 674'], ['Z 695', 'Z 711', 'Z 718', 'Z 731'], ['Z 1003', 'Z 1037', 'Z 2010', 'Z 6621']];
  for (let side = 0; side < 4; side++) {
    const yaw = SIDES[side], put = (out: number, along: number): [number, number] => on(side, out, along) as [number, number];
    [-6.6, -4.2, 4.2, 6.6].forEach((along, i) => { stacks.range(...put(12.3, along), yaw + Math.PI / 2, 3, y, calls[side][i], 3, false, 0x9b8a6c); });
    for (let i = 0; i < 8; i++) {
      const along = (i - 3.5) * 2.744;
      // The middle of the west and south sides is for sitting back.
      if ((side === 3 || side === 0) && (i === 3 || i === 4)) { f.lounge(...put(15.6, along * 0.8), yaw + (i === 3 ? 0.14 : -0.14), 0x8a5a34, y); f.footstool(...put(16.5, along * 0.8), yaw, 0x8a5a34, y); continue; }
      f.carrel(...put(16.85, along), yaw, y); f.deskChair(...put(16.2, along), yaw + ((i * 3 + side) % 5 - 2) * 0.08, 0x3d4a50, y);
    }
    if (side === 3 || side === 0) f.roundTable(...put(15.9, 0), 0.5, 0xa98455, y, 0.45);
  }
  for (const [i, [sx, sz]] of [[1, 1], [1, -1], [-1, -1], [-1, 1]].entries()) {
    const out = Math.atan2(sx, sz);
    f.pod(sx * 13.6, sz * 11.2, sx * Math.PI / 2, y); f.pod(sx * 11.2, sz * 13.6, sz > 0 ? 0 : Math.PI, y);
    f.plant(sx * 14.4, sz * 14.4, 1.7 + i * 0.12, y); f.roundTable(sx * 9.9, sz * 9.9, 0.9, 0xa98455, y); for (const a of [out, out + Math.PI]) f.chair(sx * 9.9 - Math.sin(a) * 0.78, sz * 9.9 - Math.cos(a) * 0.78, a, 0x7a5638, y, 0x5a4330);
  }
  f.bins(6.8, UPPER_CORE + 0.3, 0, y);
  signs.text('Shh', UPPER_CORE + 0.012, y + 1.5, 5.8, Math.PI / 2, 0.7, { ink: '#20384a', weight: 800 });
}
