/** Two kitchens under one low roof of walnut, with a tiled oven at the corner, and the coffee bar by the road. */
import * as THREE from 'three';
import type { Sitter } from '../../world/campusLife/pastimes';
import { poster } from '../finishes';
import { FOOD } from '../sixth_dining/cookware';
import { card, hearth, SERIF } from './graphics';
import { globe, TOP, type Fit } from './shell';
import { DINING as Y } from './site';

export function kitchens({ room, f, cook, m, say }: Fit): Sitter[] {
  // The wall behind, the roof, and a counter along two sides.
  room.box(m.cream, -13.7, -0.28, Y, TOP, 12.3, 12.5, true); room.box(m.pale, -13.7, -0.28, Y, Y + 2.6, 12.5, 12.52);
  room.box(m.white, -14.2, -0.28, Y + 2.95, TOP + 0.02, 12.3, 22.6);
  const slats = (ax: number, bx: number, az: number, bz: number): void => { const n = Math.round(Math.max(bx - ax, bz - az) / 0.16), along = bx - ax > bz - az; for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; room.box(m.walnut, along ? ax + (bx - ax) * t - 0.045 : ax, along ? ax + (bx - ax) * t + 0.045 : bx, Y + 2.8, Y + 3.55, along ? az : az + (bz - az) * t - 0.045, along ? bz : az + (bz - az) * t + 0.045); } };
  slats(-14.28, -14.2, 12.3, 22.68); slats(-14.2, -0.3, 22.6, 22.68);
  room.box(m.brass, -14.3, -0.28, Y + 2.77, Y + 2.8, 12.3, 22.7);
  const front = (ax: number, bx: number, az: number, bz: number): void => { room.box(m.dark, ax + 0.08, bx - 0.08, Y, Y + 0.1, az + 0.08, bz - 0.08); room.box(m.green, ax + 0.04, bx - 0.04, Y + 0.1, Y + 0.95, az + 0.04, bz - 0.04); room.box(m.stone, ax - 0.05, bx + 0.05, Y + 0.95, Y + 1, az - 0.05, bz + 0.05); room.solid(ax, bx, Y, Y + 1.35, az, bz); };
  front(-14, -13.3, 13.9, 22.4); front(-13.3, -1.9, 21.7, 22.4); room.box(m.walnut, -1.85, -0.32, Y + 0.15, Y + 1, 22, 22.06); room.solid(-1.9, -0.3, Y, Y + 1.1, 21.95, 22.1);
  room.box(m.walnut, -13.85, -13.3, Y + 0.15, Y + 1, 13.1, 13.16); room.solid(-14, -13.3, Y, Y + 1.1, 12.5, 13.9);
  for (const [x, z] of [[-13.65, 13.9], [-13.65, 22.05], [-7.6, 22.05], [-1.9, 22.05]] as const) room.round(m.brass, x, Y, z, 0.09, 2.95, false, false);
  for (let x = -13; x < -1; x += 1.5) room.round(m.lamp, x, Y + 2.935, 21.6, 0.16, 0.014, false, false);
  for (let z = 14.4; z < 21.6; z += 1.5) { room.round(m.lamp, -13.4, Y + 2.935, z, 0.16, 0.014, false, false); for (const x of [-9.5, -5, -2]) room.round(m.lamp, x, Y + 2.935, z, 0.16, 0.014, false, false); }
  const name = (text: string, x: number, z: number, yaw: number, w: number, y = Y + 3.17): void => { room.board(poster(1024, 160, (ink, pw, ph) => { ink.fillStyle = '#54402f'; ink.fillRect(0, 0, pw, ph); ink.fillStyle = '#ead9b4'; ink.font = `600 104px ${SERIF}`; ink.textAlign = 'center'; ink.textBaseline = 'middle'; ink.fillText(text, pw / 2, ph * 0.54); }, 0.55), x, y, z, yaw, w, w * 160 / 1024); };
  name('Third Kitchen', -14.3, 18, -Math.PI / 2, 3); name('Spice', -7.6, 22.7, 0, 3);

  // A round oven in green tiles. Its mouth looks at the queue.
  const ox = -10.9, oz = 15.1, dome = new THREE.Mesh(new THREE.LatheGeometry([[1.25, 0], [1.25, 1.25], [1.2, 1.55], [1.02, 1.85], [0.7, 2.08], [0.3, 2.18], [0, 2.2]].map(([r, y]) => new THREE.Vector2(r, y)), 40), m.green);
  dome.position.set(ox, Y, oz); dome.receiveShadow = true; room.group.add(dome); room.round(m.brass, ox, Y + 2.1, oz, 0.42, 1, false, false); room.round(m.brass, ox, Y + 0.98, oz, 2.54, 0.04, false, false); room.solidAt(ox, Y, oz, 0, 2.3, 2.2, 2.3);
  const fire = hearth(), mouth = new THREE.Shape();
  mouth.moveTo(-0.45, 0); mouth.lineTo(0.45, 0); mouth.lineTo(0.45, 0.16); mouth.absarc(0, 0.16, 0.45, 0, Math.PI, false);
  room.thing(new THREE.ShapeGeometry(mouth, 20), fire, ox - 1.29, Y + 1.05, oz, -Math.PI / 2, 1, false);
  room.thing(new THREE.TorusGeometry(0.5, 0.075, 8, 24, Math.PI), m.stone, ox - 1.29, Y + 1.21, oz, -Math.PI / 2, 1, false); for (const s of [-0.5, 0.5]) room.box(m.stone, ox - 1.36, ox - 1.2, Y + 1.05, Y + 1.21, oz + s - 0.075, oz + s + 0.075);
  room.box(m.stone, ox - 1.62, ox - 1.1, Y + 0.98, Y + 1.05, oz - 0.65, oz + 0.65);
  room.moving.push((_dt, time) => { fire.emissiveIntensity = 1.6 + 0.22 * Math.sin(time * 7.3) + 0.16 * Math.sin(time * 12.1 + 1); });
  // Pizza on the counter, dough on the bench.
  for (let i = 0; i < 4; i++) f.make('pizza', (k) => { k.post(0.2, 0.2, 0.012, 0, 0, 0, 0x9c7a50, 22).post(0.175, 0.18, 0.02, 0, 0.012, 0, 0xc08a4a, 20).post(0.15, 0.15, 0.006, 0, 0.032, 0, 0xb5503a, 18); for (let j = 0; j < 9; j++) k.post(0.022, 0.022, 0.006, Math.sin(j * 2.4) * (0.03 + j * 0.012), 0.037, Math.cos(j * 2.4) * (0.03 + j * 0.012), j % 3 ? 0xe5d3a4 : 0x55713c, 8); }, -13.62, Y + 1.02, 15 + i * 0.55);
  room.box(m.glass, -13.95, -13.35, Y + 1, Y + 1.42, 14.6, 17); cook.till(-13.6, Y + 1, 18.1, -Math.PI / 2); cook.pans(-13.62, 20.1, -Math.PI / 2, 2.4, 1, FOOD.grill, Y);
  cook.bench(-10.8, 18.1, Math.PI, 1.6, Y);

  // The grill, back to back with a worktop, under one hood.
  for (const [x, kind] of [[-7.6, 'range'], [-6.2, 'griddle'], [-4.8, 'range']] as const) cook[kind](x, 18.5, 0, Y);
  cook.bench(-7.3, 17.7, Math.PI, 1.6, Y); cook.bench(-5.6, 17.7, Math.PI, 1.6, Y); cook.hood(-6.2, 18.35, 0, 4.2, Y + 2.05, Y + 3);
  for (const x of [-8.6, -6.9, -5.2]) cook.bench(x, 12.95, 0, 1.6, Y); cook.ovens(-3.7, 12.98, 0, Y); cook.ovens(-2.6, 12.98, 0, Y);
  cook.pans(-9.6, 22.02, 0, 3.2, 1, FOOD.grill, Y); cook.pans(-5.6, 22.02, 0, 2.4, 1, FOOD.salad, Y); cook.till(-2.7, Y + 1, 22.05, 0); cook.trays(-12.6, Y + 1, 22.05, 0);
  const board = (title: string, lines: readonly (readonly [string, string])[], x: number, z: number, yaw: number): void => { room.board(card(title, lines), x, Y + 2.35, z, yaw, 0.98, 0.64); room.board(m.walnut, x - Math.sin(yaw) * 0.006, Y + 2.35, z - Math.cos(yaw) * 0.006, yaw + Math.PI, 0.98, 0.64); for (const s of [-0.4, 0.4]) room.box(m.brass, x + Math.cos(yaw) * s - 0.006, x + Math.cos(yaw) * s + 0.006, Y + 2.66, Y + 2.95, z - Math.sin(yaw) * s - 0.006, z - Math.sin(yaw) * s + 0.006); };
  board('From the oven', PIZZA, -14.05, 18.9, -Math.PI / 2); board('From the grill', SPICE, -11.6, 22.45, 0);
  room.spot('Read the oven menu', -14.9, Y, 17, () => say('Third Kitchen', PIZZA.map(([a, b]) => `${a} ${b}`).join(', '))); room.spot('Read the grill menu', -7.6, Y, 23.3, () => say('Spice', SPICE.map(([a, b]) => `${a} ${b}`).join(', ')));

  // Counter Culture: coffee, cake and ices, with the morning light behind it.
  const cx = -4.3;
  room.box(m.dark, cx - 0.3, cx + 0.3, Y, Y + 0.1, 28, 34.4); room.box(m.walnut, cx - 0.36, cx + 0.36, Y + 0.1, Y + 1, 27.9, 34.5); for (let z = 28; z < 34.5; z += 0.18) room.box(m.brass, cx - 0.375, cx - 0.36, Y + 0.14, Y + 0.96, z - 0.008, z + 0.008);
  room.box(m.stone, cx - 0.44, cx + 0.42, Y + 1, Y + 1.05, 27.82, 34.58); room.solid(cx - 0.44, cx + 0.42, Y, Y + 1.4, 27.82, 34.58);
  room.box(m.walnut, -1, -0.4, Y, Y + 0.72, 27.9, 34.5, true); room.box(m.stone, -1.04, -0.36, Y + 0.72, Y + 0.76, 27.86, 34.54);
  cook.espresso(cx, Y + 1.05, 32.4, -Math.PI / 2, 0x54695f); cook.till(cx - 0.05, Y + 1.05, 31, -Math.PI / 2);
  room.box(m.glass, cx - 0.38, cx + 0.34, Y + 1.05, Y + 1.5, 28.1, 30.2); room.box(m.brass, cx - 0.39, cx + 0.35, Y + 1.5, Y + 1.53, 28.08, 30.22);
  f.make('ices', (k) => { [0xe8dcc0, 0xb9694f, 0x7d9a5c, 0x5b3d2c, 0xd9a55a, 0xcf9aa0, 0xdfe0d2, 0x6b4a63].forEach((c, i) => k.box(0.22, 0.03, 0.46, -0.85 + i * 0.243, 0.02, 0, 0xaab0ae).add(new THREE.SphereGeometry(0.1, 10, 6).scale(1, 0.55, 2).translate(-0.85 + i * 0.243, 0.05, 0), c)); }, cx, Y + 1.05, 29.15, -Math.PI / 2);
  for (let i = 0; i < 6; i++) f.cup(cx + 0.2, Y + 1.05, 33.3 + (i % 3) * 0.11 + 0.1, 0xe9e4da);
  for (const z of [28.8, 30.6, 32.4, 34]) f.make('jars', (k) => { for (let i = 0; i < 5; i++) k.post(0.07, 0.07, 0.2, -0.36 + i * 0.18, 0, 0, [0x6b4a30, 0xd1bd8f, 0x7d9a5c, 0x9c5a30, 0xc9c2ae][i], 12).post(0.072, 0.072, 0.03, -0.36 + i * 0.18, 0.2, 0, 0x86664b, 12); }, -0.7, Y + 0.76, z, Math.PI / 2);
  room.box(m.walnut, cx - 0.12, cx + 0.12, Y + 2.35, Y + 2.8, 27.9, 34.5); for (const z of [28.3, 34.1]) room.box(m.brass, cx - 0.01, cx + 0.01, Y + 2.8, TOP, z - 0.01, z + 0.01);
  name('Counter Culture', cx - 0.13, 31.2, -Math.PI / 2, 2.8, Y + 2.575);
  for (const z of [28.9, 31.2, 33.5]) globe(room, m, cx - 0.9, 0.7, z, 0.34);
  room.spot('Look at the ices', cx - 1.1, Y, 29.2, () => say('Counter Culture', 'Vanilla, blood orange, pistachio, chocolate, honey, guava, coconut and blackberry.'));

  return [
    { at: { u: -12.6, v: 17 }, heading: -Math.PI / 2, kind: 'cafe', pose: 'work', look: { top: 0xe3ddcf, bottom: 0x2f3a3c, cap: 0x54695f } }, { at: { u: -6.4, v: 20.9 }, heading: 0, kind: 'cafe', pose: 'work', look: { top: 0xe3ddcf, bottom: 0x2f3a3c, cap: 0x54695f } },
    { at: { u: -3.3, v: 31.1 }, heading: -Math.PI / 2, kind: 'cafe', pose: 'stand', look: { top: 0x54695f, bottom: 0x2f3a3c } }, { at: { u: -5.5, v: 31 }, heading: Math.PI / 2, kind: 'queuing', chat: true },
    { at: { u: -14.9, v: 18.2 }, heading: Math.PI / 2, kind: 'queuing', pose: 'phone' }, { at: { u: -3, v: 23.1 }, heading: Math.PI, kind: 'queuing', chat: true },
  ];
}

const PIZZA = [['Margherita', '9.75'], ['Fennel and sausage', '10.95'], ['Artichoke, spinach', '10.50'], ['Garlic knots', '4.25'], ['Wings from the fire', '8.95']] as const;
const SPICE = [['Harissa chicken', '11.50'], ['Falafel, green herbs', '9.95'], ['Lemon couscous', '4.75'], ['Sweet potato, chickpea', '9.50'], ['Red potatoes', '3.95']] as const;
