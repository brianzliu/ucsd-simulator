/** The dining floor: booths round the bay, a salad bar under the lantern, corners with a character each, and tables between. */
import * as THREE from 'three';
import type { Sitter } from '../../world/campusLife/pastimes';
import { seededRandom } from '../../game/people/wardrobe';
import { glass, plain } from '../finishes';
import { FOOD } from '../sixth_dining/cookware';
import { chair, POT } from './foyer';
import { dates } from './graphics';
import { globe, HUB, NAVY, OCHRE, SAGE, TOP, type Fit } from './shell';
import { DINING as Y, SIDES } from './site';

const WALNUT = 0x86664b, DISH = [0x9c5a30, 0x5f7c3e];

export function dining(fit: Fit): Sitter[] {
  const { room, f, m, say } = fit;
  const people: Sitter[] = [], sit = (x: number, z: number, heading: number, pose: Sitter['pose'] = 'sit', seat = 0.45): void => { people.push({ at: { u: x, v: z }, heading, kind: pose === 'laptop' ? 'studying' : 'student', pose, seat, chat: pose === 'sit' }); };
  const hood = new THREE.LatheGeometry([[0.24, 0], [0.235, 0.03], [0.16, 0.12], [0.05, 0.2], [0.03, 0.26]].map(([r, y]) => new THREE.Vector2(r, y)), 24), enamel = plain(0x54695f, 0.4, { side: THREE.DoubleSide });
  const shade = (x: number, z: number, y = Y + 1.72): void => { room.thing(hood, enamel, x, y, z, 0, 1, false); room.round(m.lamp, x, y + 0.03, z, 0.3, 0.02, false, false); room.box(m.brass, x - 0.007, x + 0.007, y + 0.25, TOP - 0.1, z - 0.007, z + 0.007); };

  // One booth in each face of the bay, its table end-on to the sea.
  for (let i = 1; i <= 6; i++) {
    const { a, b } = SIDES[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l, at = (t: number, n: number): [number, number] => [(a[0] + b[0]) / 2 + dx * t + dz * n, (a[1] + b[1]) / 2 + dz * t - dx * n], yaw = Math.atan2(dx, dz);
    for (const s of [-1, 1]) {
      const face = Math.atan2(-s * dx, -s * dz);
      const [x, z] = at(s * 1.02, 1.12), [bx, bz] = at(s * 1.3, 1.12), [px, pz] = at(s * 1.24, 1.12);
      room.block(m.walnut, x, Y, z, yaw, 1.5, 0.34, 0.44, false, false); room.block(m.sage, x, Y + 0.34, z, yaw, 1.5, 0.12, 0.52, false, false);
      room.block(m.walnut, bx, Y, bz, yaw, 1.58, 1.24, 0.06, false, false); room.block(m.sage, px, Y + 0.46, pz, yaw, 1.5, 0.7, 0.09, false, false); room.block(m.brass, bx, Y + 1.24, bz, yaw, 1.6, 0.025, 0.09, false, false);
      room.solidAt((x + bx) / 2, Y, (z + bz) / 2, yaw, 1.55, 1.1, 0.6, { tag: 'furniture' });
      if ((i === 2 && s > 0) || (i === 4) || (i === 5 && s < 0)) { const [u, v] = at(s * 0.98, i === 4 ? 1.35 : 1.1); sit(u, v, face, i === 5 ? 'laptop' : 'sit', 0.46); }
    }
    const [x, z] = at(0, 1.08);
    f.table(x, z, yaw, 1.4, 0.72, WALNUT, 0x3b4142, Y);
    shade(x, z);
    const [cx, cz] = at(0.2, 0.8), [ux, uz] = at(-0.18, 1.35);
    if (i === 5) { const [lx, lz] = at(-0.16, 1.1); f.laptop(lx, Y + 0.74, lz, Math.atan2(dx, dz)); } else if (i % 2 === 0) { f.tray(ux, Y + 0.74, uz, yaw + Math.PI / 2, DISH[i % 4 / 2]); f.tray(cx, Y + 0.74, cz, yaw - Math.PI / 2, DISH[1]); }
    f.cup(cx, Y + 0.74, cz + 0.2, 0xe9e4da);
    if (i === 3) { const [u, v] = at(-0.98, 1.1), [ox, oz] = at(-0.2, 2.5); room.seat(u, Y, v, Math.atan2(dx, dz), [ox, oz], 0.46, 'Take the booth by the sea'); }
  }

  saladBar(fit);
  people.push({ at: { u: HUB[0] + 2.35, v: HUB[1] + 0.5 }, heading: -Math.PI / 2, kind: 'queuing', pose: 'stand' }, { at: { u: HUB[0] - 1.2, v: HUB[1] + 2.05 }, heading: 2.6, kind: 'queuing', pose: 'think' });

  // Small round tables in a ring between the salad bar and the booths.
  for (const [i, a] of [0.95, 1.65, 2.35, 3.05, 3.75, 4.45, 5.15].entries()) {
    const x = HUB[0] - Math.sin(a) * 5.7, z = HUB[1] + Math.cos(a) * 5.7;
    f.roundTable(x, z, 0.85, WALNUT, Y);
    for (const s of [-1, 1]) { const t = a + s * 1.35, u = x + Math.sin(t) * 0.74, v = z + Math.cos(t) * 0.74; chair(f, u, v, t + Math.PI, i % 3 ? SAGE : OCHRE); if (i === 1 || (i === 4 && s > 0)) sit(u, v, t + Math.PI); if (i % 3 !== 2) f.tray(x + Math.sin(t) * 0.24, Y + 0.74, z + Math.cos(t) * 0.24, t, DISH[(i + (s > 0 ? 1 : 0)) % 2]); }
  }

  // Western corner: a place to read. Next to it a table for a whole floor of friends, then one for games.
  room.box(m.carpet, -36.5, -31.3, Y, Y + 0.012, 20.6, 24.3);
  f.sofa(-35.2, 21.6, 0.5, 1, NAVY, Y); f.sofa(-32.4, 21.7, -0.5, 1, NAVY, Y); f.roundTable(-33.8, 22.6, 0.7, WALNUT, Y, 0.45); f.books(-33.75, Y + 0.45, 22.6, 0.4, 3);
  f.plant(-36.3, 24, 2, Y, POT); f.plant(-31.5, 24, 2, Y, POT);
  room.seat(-35.2, Y, 21.6, 0.5, [-34.2, 21.2], 0.42, 'Sink into the armchair'); sit(-32.45, 21.75, -0.5, 'sit', 0.42);
  for (const [k, [x, z]] of ([[-27.8, 28], [-21.2, 34]] as const).entries()) {
    room.box(m.carpet, x - 2.5, x + 2.5, Y, Y + 0.012, z - 2.3, z + 2.3); f.roundTable(x, z, 1.7, WALNUT, Y);
    for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2 + 0.3, u = x + Math.sin(a) * 1.16, v = z + Math.cos(a) * 1.16; chair(f, u, v, a + Math.PI, [SAGE, OCHRE, NAVY][i % 3]); if (k ? i === 5 : i === 1 || i === 2 || i === 4) { sit(u, v, a + Math.PI); f.tray(x + Math.sin(a) * 0.55, Y + 0.74, z + Math.cos(a) * 0.55, a, DISH[i % 2]); } }
    for (let i = 0; i < 3; i++) globe(room, m, x + Math.sin(i * 2.1) * 0.5, 0.35 + i * 0.3, z + Math.cos(i * 2.1) * 0.5, 0.42);
    if (k) f.make('chess', (p) => { for (let i = 0; i < 16; i++) p.box(0.06, 0.012, 0.06, -0.09 + (i % 4) * 0.06, 0.006, -0.09 + Math.floor(i / 4) * 0.06, (i + Math.floor(i / 4)) % 2 ? 0xd9cba9 : 0x59422f); for (const [u, v, c] of [[-0.09, -0.09, 0xe6dcc4], [0.03, -0.03, 0xe6dcc4], [0.09, 0.03, 0x34291f], [-0.03, 0.09, 0x34291f]] as const) p.post(0.008, 0.016, 0.05, u, 0.012, v, c, 8); }, x, Y + 0.74, z, 0.4);
    else f.plant(x, z, 0.55, Y + 0.74, POT);
  }

  // Tables for four stand under the middle of each recess in the ceiling.
  let n = 0;
  for (const [x, z] of [[-22.4, 16.5], [-17.8, 16.5], [-22.4, 21.1], [-17.8, 21.1], [-22.4, 25.7], [-17.8, 25.7], [-13.05, 25.7], [-8.35, 25.7], [-17.8, 30.3], [-13.05, 30.3], [-20.9, 4.8]]) {
    const i = n++;
    f.table(x, z, 0, 1.25, 0.85, WALNUT, 0x3b4142, Y);
    for (const s of [-1, 1]) for (const t of [-1, 1]) { chair(f, x + s * 0.32, z + t * 0.72, t > 0 ? Math.PI : 0, i % 2 ? SAGE : OCHRE); if ([1, 4, 7].includes(i) && s === t) { sit(x + s * 0.32, z + t * 0.72, t > 0 ? Math.PI : 0, i === 4 && s > 0 ? 'sitPhone' : 'sit'); f.tray(x + s * 0.32, Y + 0.74, z + t * 0.22, t > 0 ? 0 : Math.PI, DISH[(i + s + 1) % 2]); } }
    if (i % 3 === 0) f.cup(x + 0.2, Y + 0.74, z, 0xe9e4da);
    f.make('posy', (k) => { k.post(0.035, 0.045, 0.1, 0, 0, 0, 0x8fa69a, 10); for (let j = 0; j < 6; j++) k.tube([[0, 0.08, 0], [Math.sin(j) * 0.05, 0.2 + (j % 3) * 0.03, Math.cos(j) * 0.05]], 0.004, 0x5d7347, 1, 4, true).add(new THREE.IcosahedronGeometry(0.022, 0).translate(Math.sin(j) * 0.05, 0.21 + (j % 3) * 0.03, Math.cos(j) * 0.05), j % 2 ? 0xc79a4c : 0xd9d2bd); }, x - 0.1, Y + 0.74, z);
  }
  for (const [x, z] of [[-20.1, 14.2], [-20.1, 23.4], [-15.4, 28], [-10.7, 28], [-20.1, 28]] as const) { room.round(m.cream, x, Y, z, 0.46, TOP - Y, true, false); room.round(m.walnut, x, Y, z, 0.52, 1, false, false); room.round(m.brass, x, Y + 1, z, 0.53, 0.03, false, false); }

  // A bar along the south glass.
  room.box(m.walnut, -16.6, -8.4, Y + 1, Y + 1.06, 35.9, 36.5); for (const x of [-16.3, -13.8, -11.2, -8.7]) room.box(m.dark, x - 0.03, x + 0.03, Y, Y + 1, 36.1, 36.35); room.solid(-16.6, -8.4, Y, Y + 1.06, 35.9, 36.5, { tag: 'furniture' });
  for (let i = 0; i < 8; i++) f.stool(-16 + i, 35.5, 0, WALNUT, Y);
  for (const x of [-15, -12.5, -10]) shade(x, 36.2, Y + 1.95);
  f.laptop(-14, Y + 1.06, 36.2, 0); f.cup(-13.4, Y + 1.06, 36.15, 0xe9e4da); room.seat(-12, Y, 35.5, 0, [-12, 34.6], 0.76, 'Take a stool at the window');

  // Wall of dates, facing whoever comes up the stairs.
  room.board(dates(), -8.6, Y + 1.78, 12.28, Math.PI, 8.4, 2.1); room.box(m.walnut, -13.5, -0.3, Y, Y + 0.62, 12.24, 12.3); room.box(m.brass, -13.5, -0.3, Y + 0.62, Y + 0.64, 12.23, 12.3);
  room.spot('Read the wall', -8.6, Y, 11.2, () => say('Thurgood Marshall', 'Lawyer, then justice of the Supreme Court from 1967. This college has carried his name since 1993.'));

  privateRoom(fit); music(fit);
  f.plant(-0.9, 11.8, 2, Y, POT); f.plant(-18.3, 10.4, 2, Y, POT); f.plant(-24.3, 24, 2, Y, POT);
  room.box(m.walnut, -4.4, -1.6, Y, Y + 0.4, 9.65, 10.15); room.box(m.navy, -4.4, -1.6, Y + 0.4, Y + 0.47, 9.65, 10.15); room.solid(-4.4, -1.6, Y, Y + 0.47, 9.65, 10.15, { tag: 'furniture' });
  // Planted dividers mark the edge of the round room, with ways through.
  for (const a of [-0.62, -0.28, 0.62, 0.96]) { const x = HUB[0] + Math.cos(a) * 8.9, z = HUB[1] + Math.sin(a) * 8.9; room.block(m.walnut, x, Y, z, -a, 0.42, 0.7, 2.5, true, false); for (const s of [-0.8, 0, 0.8]) f.plant(x - Math.sin(a) * s, z + Math.cos(a) * s, 1, Y + 0.5, POT); }
  return people;
}

/** A round counter with twelve wedges of salad and a glass guard. */
function saladBar({ room, f, m, say }: Fit): void {
  const [x, z] = HUB, add = (material: THREE.Material, profile: readonly (readonly [number, number])[], y: number): void => { const mesh = new THREE.Mesh(new THREE.LatheGeometry(profile.map(([r, h]) => new THREE.Vector2(r, h)), 60), material); mesh.position.set(x, y, z); mesh.receiveShadow = true; room.group.add(mesh); };
  add(m.dark, [[1.42, 0], [1.42, 0.86]], Y); add(m.stone, [[1.4, 0.84], [1.72, 0.84], [1.76, 0.86], [1.76, 0.88], [1.72, 0.9], [0, 0.9]], Y);
  for (let i = 0; i < 52; i++) { const a = i / 52 * Math.PI * 2; room.block(m.walnut, x + Math.cos(a) * 1.5, Y + 0.08, z + Math.sin(a) * 1.5, -a, 0.08, 0.77, 0.15, false, false); }
  f.make('salads', (k) => {
    const random = seededRandom('salads');
    k.add(new THREE.RingGeometry(0.62, 1.32, 60).rotateX(-Math.PI / 2).translate(0, 0.905, 0), 0x6d7573);
    for (let i = 0; i < 12; i++) {
      const a = (i + 0.5) / 12 * Math.PI * 2, colour = FOOD.salad[i % 8];
      k.add(new THREE.RingGeometry(0.66, 1.28, 6, 1, i / 12 * Math.PI * 2 + 0.05, Math.PI / 6 - 0.1).rotateX(-Math.PI / 2).translate(0, 0.915, 0), 0x3f4644);
      for (let j = 0; j < 22; j++) { const r = 0.72 + random() * 0.5, t = -a + (random() - 0.5) * 0.36; k.add(new THREE.IcosahedronGeometry(0.035 + random() * 0.03, 0).scale(1.2, 0.7, 1).translate(Math.cos(t) * r, 0.93 + random() * 0.03, Math.sin(t) * r), colour); }
    }
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; k.post(0.12, 0.09, 0.02, Math.cos(a) * 1.55, 0.905, Math.sin(a) * 1.55, 0xe9e5da, 16); }
  }, x, Y, z);
  add(glass(0xc9dcd8, 0.2), [[1.36, 0.95], [1.4, 1.28], [1.24, 1.42]], Y); add(m.brass, [[1.22, 1.41], [1.26, 1.41], [1.26, 1.44], [1.22, 1.44], [1.22, 1.41]], Y);
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; room.box(m.brass, x + Math.cos(a) * 1.38 - 0.012, x + Math.cos(a) * 1.38 + 0.012, Y + 0.9, Y + 1.42, z + Math.sin(a) * 1.38 - 0.012, z + Math.sin(a) * 1.38 + 0.012); }
  room.round(m.walnut, x, Y + 0.9, z, 1.1, 0.12); f.plant(x, z, 1.35, Y + 1, POT);
  room.solidAt(x, Y, z, 0, 2.9, 1.4, 2.9); room.solidAt(x, Y, z, Math.PI / 4, 2.9, 1.4, 2.9);
  room.spot('Fill a bowl', x + 2.2, Y, z, () => say('Salad bar', 'Two fifths greens, two fifths vegetables and grains, one fifth protein and dressing.'));
}

/** An upright piano by the north windows, chairs to listen from, and the hatch for used trays. */
function music({ room, f, m }: Fit): void {
  f.make('piano', (k) => {
    k.box(1.48, 1.2, 0.34, 0, 0.6, -0.16, 0x4a372b).box(1.52, 0.03, 0.4, 0, 1.215, -0.15, 0x5b4536).box(1.46, 0.1, 0.32, 0, 0.66, 0.16, 0x4a372b).box(1.24, 0.02, 0.15, 0, 0.72, 0.21, 0xe9e4d6).box(1.4, 0.05, 0.02, 0, 0.735, 0.31, 0x5b4536);
    for (let i = 0; i < 36; i++) if (![2, 6].includes(i % 7)) k.box(0.014, 0.014, 0.09, -0.6 + i * 0.0344, 0.735, 0.17, 0x23201d);
    for (const s of [-1, 1]) k.box(0.07, 0.62, 0.07, s * 0.68, 0.31, 0.26, 0x4a372b).box(0.03, 0.03, 0.12, s * 0.06, 0.05, 0.06, 0xa88b5c);
    k.box(0.5, 0.27, 0.012, 0, 0.92, 0.05, 0x5b4536, -0.2).box(0.19, 0.24, 0.006, -0.1, 0.93, 0.065, 0xe9e4d6, -0.2).box(0.19, 0.24, 0.006, 0.1, 0.93, 0.065, 0xe9e4d6, -0.2);
  }, -22.4, Y, 0.72);
  room.solid(-23.2, -21.6, Y, Y + 1.2, 0.3, 1.1, { tag: 'furniture' }); room.ground(-22.4, Y, 0.7, 1.6, 0.8);
  room.box(m.walnut, -22.85, -21.95, Y, Y + 0.42, 1.36, 1.7); room.box(m.navy, -22.85, -21.95, Y + 0.42, Y + 0.48, 1.36, 1.7);
  room.seat(-22.4, Y, 1.53, Math.PI, [-22.4, 2.4], 0.48, 'Sit at the piano');
  room.box(m.carpet, -28.4, -23.9, Y, Y + 0.012, 1.2, 4.6);
  f.sofa(-27.4, 2.6, Math.PI / 2 - 0.2, 2, SAGE, Y); f.sofa(-25, 3.8, Math.PI + 0.5, 1, OCHRE, Y); f.roundTable(-25.9, 2.5, 0.7, WALNUT, Y, 0.45); f.books(-25.9, Y + 0.45, 2.5, 0.8, 2);
  f.plant(-23.75, 0.7, 2, Y, POT);

  room.box(m.walnut, -36.6, -33.8, Y, Y + 0.95, 0.3, 1.1, true); room.box(m.stone, -36.65, -33.75, Y + 0.95, Y + 0.99, 0.28, 1.15);
  for (const x of [-36, -35.2, -34.4]) f.tray(x, Y + 0.99, 0.72, 0);
}

/** A room for one long table, behind glass. */
function privateRoom({ room, f, m }: Fit): void {
  for (const [a, b] of [[[-5.15, 4.2], [-5.15, 7.4]], [[-5.15, 8.7], [-5.15, 9.4]], [[-5.15, 9.4], [-0.3, 9.4]]] as const) room.wall(m.glass, a, b, Y, Y + 2.7, 0.03);
  room.box(m.walnut, -5.24, -5.06, Y + 2.7, TOP, 4.2, 9.48); room.box(m.walnut, -5.24, -0.28, Y + 2.7, TOP, 9.32, 9.48);
  for (const [x, z] of [[-5.15, 7.4], [-5.15, 8.7], [-5.15, 9.4], [-2.7, 9.4]] as const) room.box(m.walnut, x - 0.05, x + 0.05, Y, Y + 2.7, z - 0.05, z + 0.05);
  room.box(m.carpet, -5, -0.3, Y, Y + 0.012, 4.3, 9.3);
  f.table(-2.5, 6.6, Math.PI / 2, 3.4, 1.05, WALNUT, 0x3b4142, Y);
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) chair(f, -2.5 + s * 0.84, 5.4 + i * 0.8, -s * Math.PI / 2, NAVY);
  for (const z of [5.7, 6.6, 7.5]) globe(room, m, -2.5, 0.75, z, 0.32);
  f.plant(-0.9, 1.1, 2, Y, POT); room.box(m.walnut, -2.9, -0.5, Y, Y + 0.85, 2.6, 3.05, true); f.make('jugs', (k) => { for (let i = 0; i < 4; i++) k.post(0.05, 0.07, 0.2, -0.3 + i * 0.2, 0, 0, i % 2 ? 0x8fa69a : 0xd9d2bd, 12); }, -1.7, Y + 0.85, 2.8);
}
