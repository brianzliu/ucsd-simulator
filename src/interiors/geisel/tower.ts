/** The five floors of the tower: the fabric they share, and what hangs on the core. `floors.ts` furnishes them. */
import * as THREE from 'three';
import { carpet, ceilingTiles, lamp, plain } from '../finishes';
import type { Room } from '../room';
import { furnish } from './floors';
import { courses, type Library } from './props';
import { CENTRE, EIGHT, FIVE, FOUR, glazing, on, outline, PIERS, SEVEN, SIDES, SIX, TOWER, UPPER_CORE, type Floor } from './shell';
import type { Signs } from './signs';
import type { Stacks } from './stacks';

/** Distance at which the scenery is taken to stand: up here most of it is a few hundred metres off. */
const FAR = 220;
/** One picture of the campus from each side of floor 6, used for the other floors as well. */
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
  const carpets = new Map([[FOUR, carpet(0x6b5a50, 0x9c8468)], [FIVE, carpet(0x566059, 0x8d8a68)], [SIX, carpet(0x55616a, 0x857b62)], [SEVEN, carpet(0x5c5a5e, 0x8b8272)], [EIGHT, carpet(0x6c6a5e, 0x9aa08a)]]);
  for (const floor of TOWER) { shell(room, floor, look, { cast, dark, light, ceiling, floor: carpets.get(floor)! }); coreWalls(f, signs, floor); }
  furnish(f, stacks, signs);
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
  // Up to floor 5 the piers come 35 cm in through the glass.
  if (floor.y < SIX.y) for (const side of [0, 1, 2, 3]) for (const along of PIERS) { const [x, z] = on(side, plan[0][0] - 0.17, along); room.block(cast, x, y, z, SIDES[side], 1.02, high, 0.36, true, false); }
}

/** What hangs on the core: lifts to the west, the stair and water to the south, washrooms to the east. */
function coreWalls(f: Library, signs: Signs, floor: Floor): void {
  const { y, number, paint, title, rule } = floor, c = UPPER_CORE, west = -Math.PI / 2;
  for (const z of [4.4, 6.9]) f.liftDoors(-c - 0.02, z, west, y);
  signs.text(number === 8 ? 'Main floor' : 'Up', -c - 0.012, y + 2.68, 4.4, west, 0.17, { ink: '#2a2521' }); signs.text(number === 4 ? 'Main floor' : 'Down', -c - 0.012, y + 2.68, 6.9, west, 0.17, { ink: '#2a2521' });
  signs.text(String(number), -c - 0.012, y + 1.65, -1.2, west, 2.5, { ink: paint, weight: 800 });
  signs.text(title, -c - 0.012, y + 1.9, -4.7, west, number === 4 ? 0.34 : 0.42, { ink: paint, weight: 700 }); signs.text(rule, -c - 0.012, y + 1.5, -4.7, west, 0.18, { ink: '#2a2521' });
  signs.text(String(number), c + 0.012, y + 1.65, 2, -west, 2.5, { ink: paint, weight: 800 });
  f.door(-2.6, c + 0.03, 0, y, 0x7a3b2c); signs.text('Stairs', -2.6, y + 2.45, c + 0.012, 0, 0.18, { ink: '#2a2521' }); f.water(0.4, c + 0.01, 0, y);
  for (const z of [-3.2, -5.2]) f.door(c + 0.03, z, -west, y); signs.text('Restrooms', c + 0.012, y + 2.45, -4.2, -west, 0.18, { ink: '#2a2521' });
  signs.picture(`map ${number}`, 4, y + 1.6, c + 0.014, 0, 1.3, 1.3, 150, (ink, w) => {
    ink.fillStyle = '#efeadd'; ink.fillRect(0, 0, w, w); ink.translate(w / 2, w / 2); ink.fillStyle = '#c9c0a8';
    const s = w / (floor.plan[0][0] * 2.4);
    ink.beginPath(); outline(floor).forEach(([x, z], i) => { if (i) ink.lineTo(x * s, z * s); else ink.moveTo(x * s, z * s); }); ink.closePath(); ink.fill();
    ink.fillStyle = paint; ink.fillRect(-c * s, -c * s, 2 * c * s, 2 * c * s); ink.fillStyle = '#b0402c'; ink.beginPath(); ink.arc(4 * s, (c + 1.6) * s, 6, 0, 7); ink.fill();
    ink.fillStyle = '#ffffff'; ink.font = '700 24px Helvetica, Arial'; ink.textAlign = 'center'; ink.textBaseline = 'middle'; ink.fillText(String(number), 0, 0); ink.fillStyle = '#26313a'; ink.font = '600 11px Helvetica, Arial'; ink.fillText('You are here', 4 * s, (c + 1.6) * s + 13);
  });
}
