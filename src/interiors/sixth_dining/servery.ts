/** Four open kitchens around a bar of drinks. Each has its own front, colours and food. */
import * as THREE from 'three';
import type { Sitter } from '../../world/campusLife/pastimes';
import { seededRandom } from '../../game/people/wardrobe';
import { plain, tiles, veneer } from '../finishes';
import { SEAT } from '../furniture';
import { FOOD } from './cookware';
import { BASKETS, encaustic, fascia, mural, SANS } from './graphics';
import { POT } from './lobby';
import { CLOTH, wave, type Fit } from './shell';

interface Kitchen { name: string; x: number; z: number; yaw: number; w: number; front: THREE.Material; back: THREE.Material; sign: THREE.Material; rug: THREE.Material; apron: number }

export function servery(fit: Fit): Sitter[] {
  const { room, f, cook, m, say } = fit, people: Sitter[] = [], stone = plain(0xd8d2c4, 0.3);
  /** The front of a kitchen is at v = 0 and guests stand at v > 0. */
  const kitchen = ({ name, x, z, yaw, w, front, back, sign, rug, apron }: Kitchen) => {
    const c = Math.cos(yaw), s = Math.sin(yaw), at = (u: number, v: number): [number, number] => [x + u * c + v * s, z - u * s + v * c];
    const block = (material: THREE.Material, u: number, v: number, y: number, bw: number, h: number, d: number, solid = false): void => { const [px, pz] = at(u, v); room.block(material, px, y, pz, yaw, bw, h, d, solid, false); };
    block(rug, 0, 1.15, 0, w, 0.008, 1.5);
    block(m.dark, 0, 0, 0, w - 0.1, 0.1, 0.62); block(front, 0, 0, 0.1, w, 0.86, 0.7); block(stone, 0, 0.02, 0.96, w + 0.06, 0.05, 0.84);
    { const [px, pz] = at(0, 0); room.solidAt(px, 0, pz, yaw, w, 1.4, 0.8); }
    block(m.frame, 0, 0.56, 0.86, w, 0.03, 0.26);
    // Splash of tiles behind the cooks, a frame of timber over the counter, and the front hung on it.
    block(back, 0, -2.62, 0, w, 1.58, 0.06);
    for (const u of [-w / 2 + 0.07, w / 2 - 0.07]) { block(m.oak, u, 0.3, 0, 0.14, 3.42, 0.14, true); block(m.oak, u, -1.05, 3.28, 0.14, 0.14, 2.8); }
    block(m.oak, 0, 0.3, 2.42, w, 0.09, 0.2); block(m.oak, 0, 0.3, 3.33, w, 0.09, 0.2);
    for (let u = -w / 2 + 0.6; u < w / 2 - 0.3; u += 0.5) block(m.oak, u, -1.05, 3.3, 0.05, 0.1, 2.7);
    const [sx, sz] = at(0, 0.41); room.board(sign, sx, 2.92, sz, yaw, w - 0.3, 0.82);
    for (let u = -w / 2 + 0.5; u < w / 2; u += 0.75) { const [px, pz] = at(u, 0.24); room.round(m.lamp, px, 2.405, pz, 0.11, 0.014, false, false); }
    { const [px, pz] = at(w / 2 - 0.45, 0.02); cook.till(px, 1.01, pz, yaw); }
    { const [px, pz] = at(-w / 2 + 0.42, 0.1); f.make('plates', (k) => { for (let i = 0; i < 8; i++) k.post(0.13, 0.1, 0.014, 0, i * 0.018, 0, 0xe9e5da, 18); }, px, 1.01, pz, yaw); }
    const person = (u: number, v: number, heading: number, extra: Partial<Sitter>): void => { const [px, pz] = at(u, v); people.push({ at: { u: px, v: pz }, heading: heading + yaw, kind: 'queuing', ...extra }); };
    person(-w * 0.18, -0.85, 0, { kind: 'cafe', pose: 'work', look: { top: apron, cap: 0x2d2c2b, bottom: 0x23262c } });
    person(w / 2 - 0.55, 1.05, Math.PI, name.length % 2 ? { pose: 'phone' } : { chat: true });
    room.spot(`Read the board at ${name}`, ...((([px, pz]) => [px, 0, pz])(at(-w * 0.2, 1.6)) as [number, number, number]), () => say(name, MENUS[name as keyof typeof MENUS].map(([dish, price]) => `${dish} ${price}`).join(', ')));
    return { at, block, person };
  };
  const script = '"Snell Roundhand", "Brush Script MT", "Segoe Script", cursive';

  // Noodles: dark tiles, a red neon name, tall pots.
  const noodles = kitchen({ name: 'Noodles', x: -14.55, z: -38.55, yaw: 0, w: 5.5, front: tiles(0x33393c, 0.1, 0x575d5f, true), back: tiles(0x3b4245, 0.1, 0x6a6f70, true), sign: fascia('Noodles', MENUS.Noodles, { back: 0x23262a, ink: '#e8503a', font: `italic 700 170px ${script}`, neon: true }), rug: encaustic(0x4a4d4d, 0xc4b79c, 0x9e4634, 2), apron: 0x2f3437 });
  for (const [u, kind] of [[-2.1, 'range'], [-0.85, 'range'], [0.6, 'bench'], [2, 'ovens']] as const) { const [x, z] = noodles.at(u, -2.15); if (kind === 'bench') cook.bench(x, z, 0, 1.6); else cook[kind](x, z, 0); }
  cook.hood(-16.03, -40.75, 0, 2.7, 2.05, 5.3);
  { const [x, z] = noodles.at(-0.6, 0); cook.pans(x, z, 0, 2.6, 1.01, FOOD.noodles); }

  // Wolftown: a painted front and a flat grill.
  const wolf = kitchen({ name: 'Wolftown', x: -8.75, z: -38.55, yaw: 0, w: 5.5, front: mural(), back: tiles(0xb98a4c, 0.15, 0x8a6a40), sign: fascia('WOLFTOWN', MENUS.Wolftown, { back: 0x8c4236, ink: '#efd9a8', font: `900 108px "Arial Black", "Helvetica Neue", sans-serif` }), rug: encaustic(0xcdbb95, 0xa8583f, 0x3d5166, 1), apron: 0x8c4236 });
  for (const [u, kind] of [[-1.9, 'bench'], [-0.35, 'griddle'], [0.98, 'range'], [2.1, 'ovens']] as const) { const [x, z] = wolf.at(u, -2.15); if (kind === 'bench') cook.bench(x, z, 0, 1.6); else cook[kind](x, z, 0); }
  cook.hood(-8.55, -40.75, 0, 2.8, 2.05, 5.3);
  { const [x, z] = wolf.at(-0.6, 0); cook.pans(x, z, 0, 2.6, 1.01, FOOD.grill); }

  // Makai: sea colours and fish on ice.
  const makai = kitchen({ name: 'Makai', x: -17.35, z: -34.6, yaw: Math.PI / 2, w: 5.4, front: encaustic(0xd6cfbd, 0x3a7479, 0xb8674f, 2), back: tiles(0x4b8386, 0.12, 0xcfd2c8, true), sign: fascia('Makai', MENUS.Makai, { back: 0x2c5f66, ink: '#f0d9a2', font: `800 150px ${SANS}` }), rug: encaustic(0xcfc7b3, 0x3a7479, 0xc08a48, 0), apron: 0x3d6a70 });
  for (const [u, w] of [[-1.7, 1.6], [0, 1.6], [1.7, 1.6]] as const) { const [x, z] = makai.at(u, -2.15); cook.bench(x, z, Math.PI / 2, w); }
  { const [x, z] = makai.at(-0.5, 0); cook.pans(x, z, Math.PI / 2, 2.6, 1.01, FOOD.poke); }

  // Crave: greens, under a wall of moss.
  const crave = kitchen({ name: 'Crave', x: -3.05, z: -36.4, yaw: -Math.PI / 2, w: 7.2, front: veneer(0xc0a274, 0.6), back: tiles(0xd9d7c8, 0.12, 0xb3b1a4, true), sign: fascia('crave', MENUS.Crave, { back: 0x37482f, ink: '#e9ecd4', font: `300 170px ${SANS}` }), rug: encaustic(0xd3ccb6, 0x6d8156, 0xb98e45, 1), apron: 0x55664a });
  for (const u of [-2.6, -0.95, 0.7, 2.35]) { const [x, z] = crave.at(u, -2.15); cook.bench(x, z, -Math.PI / 2, 1.6); }
  for (const u of [-1.9, 1]) { const [x, z] = crave.at(u, 0); cook.pans(x, z, -Math.PI / 2, 2.6, 1.01, FOOD.salad); }
  const tuft = new THREE.IcosahedronGeometry(0.13, 0), greens = [0x54703a, 0x788c4c].map((c) => plain(c, 1)), random = seededRandom('moss');
  crave.block(plain(0x35452c, 1), 3.75, -0.95, 0, 0.12, 3.42, 2.6, true);
  for (let i = 0; i < 620; i++) { const end = i < 330, [x, z] = end ? crave.at(3.84, -2.2 + random() * 2.5) : crave.at(-3.4 + random() * 6.8, 0.36), y = end ? 0.1 + random() * 3.25 : 3.38 + random() * 0.22; room.thing(tuft, greens[Math.floor(random() * 2)], x, y, z, random() * 6, 0.6 + random() * 0.8, false); }

  // Crates of greens under the north windows, and a gate to the kitchens.
  for (const x of [-5, -3.3]) cook.bench(x, -40.95, 0, 1.6);
  room.box(m.oak, -5.9, -5.15, 0.2, 1, -38.6, -38.55); room.box(m.oak, -5.05, -3.5, 0.2, 1, -38.6, -38.55); room.solid(-5.95, -3.4, 0, 1.1, -38.65, -38.5);
  const crate = (k: Parameters<Parameters<typeof f.make>[1]>[0]): void => { for (const s of [-1, 1]) for (const h of [0.06, 0.17]) k.box(0.56, 0.08, 0.015, 0, h, s * 0.18, 0xb08d5c).box(0.015, 0.08, 0.36, s * 0.28, h, 0, 0xb08d5c); for (let i = 0; i < 12; i++) k.add(new THREE.IcosahedronGeometry(0.075, 0).translate(-0.2 + (i % 4) * 0.133, 0.16 + (i % 3) * 0.02, -0.11 + Math.floor(i / 4) * 0.11), [0x6d8a43, 0xb5652f, 0x7c2f3c, 0xc79a3f][(i * 3) % 4]); };
  for (const [x, z, y] of [[-5.35, -39.4, 0], [-5.35, -39.4, 0.24], [-1.95, -39.2, 0], [-1.95, -39.2, 0.24], [-1.95, -39.7, 0]]) f.make('crate', crate, x, y, z, x < -5 ? 0 : Math.PI / 2);

  // Drinks, trays and cutlery in the middle, under a ring of baskets.
  const bar = m.clay, ix = -10.1, iz = -33.4;
  room.box(encaustic(0xd7cdb8, 0x8c4a3e, 0x3c5f63, 0), ix - 3, ix + 3, 0, 0.008, iz - 1.7, iz + 1.7);
  room.box(m.dark, ix - 2, ix + 2, 0, 0.1, iz - 0.6, iz + 0.6); room.box(bar, ix - 2.05, ix + 2.05, 0.1, 0.92, iz - 0.66, iz + 0.66); room.box(stone, ix - 2.1, ix + 2.1, 0.92, 0.97, iz - 0.72, iz + 0.72); room.solid(ix - 2.1, ix + 2.1, 0, 1, iz - 0.72, iz + 0.72);
  room.box(m.oak, ix - 2.1, ix + 2.1, 0.97, 1.35, iz - 0.03, iz + 0.03);
  for (const s of [-1, 1]) { const yaw = s > 0 ? 0 : Math.PI; cook.fountain(ix - s * 1.2, 0.97, iz + s * 0.34, yaw); cook.trays(ix + s * 0.1, 0.97, iz + s * 0.38, yaw); for (let i = 0; i < 6; i++) f.cup(ix + s * (0.95 + (i % 3) * 0.1), 0.97 + (i > 2 ? 0.115 : 0), iz + s * 0.34, 0xe9e4da); f.plant(ix + s * 1.75, iz + s * 0.1, 0.8, 0.97, POT); }
  for (let i = 0; i < 7; i++) {
    const a = i / 7 * Math.PI * 2, x = ix + Math.sin(a) * 1.35, z = iz + Math.cos(a) * 1.1, y = 2.55 + (i % 3) * 0.32, shape = (['bell', 'bowl', 'drop'] as const)[i % 3];
    room.thing(BASKETS[shape], m.weave, x, y, z, a, 0.95, false); room.round(m.lamp, x, y + 0.1, z, 0.12, 0.13, false, false); room.box(m.dark, x - 0.008, x + 0.008, y + 0.45, wave(x, z) + 0.2, z - 0.008, z + 0.008);
  }
  people.push({ at: { u: ix + 1.2, v: iz - 1.2 }, heading: 0, kind: 'student', pose: 'phone' });

  // Trays come back beside the way out.
  f.bins(-0.75, -30.1, -Math.PI / 2); f.bins(-0.75, -31.7, -Math.PI / 2);
  room.box(m.oak, -0.95, -0.3, 1.1, 1.5, -32.5, -29.3); f.sign('Trays and scraps', -0.96, 1.3, -30.9, -Math.PI / 2, 0.24, '#f3ead6', null, 0, 600);

  // Round tables by the glass to the courtyard.
  for (const [i, [x, z]] of ([[-18.2, -29.3], [-15.6, -29.6], [-12.9, -29.7]] as const).entries()) {
    f.roundTable(x, z, 1, 0xb1895a);
    for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + 0.5 + i * 0.3, u = x + Math.sin(a) * 0.82, v = z + Math.cos(a) * 0.82; f.chair(u, v, a + Math.PI, Object.values(CLOTH)[(i * 2 + k) % 5], 0, 0x3b3f40); if (i < 2 && k === i) { people.push({ at: { u, v }, heading: a + Math.PI, kind: 'student', pose: 'sit', seat: SEAT, chat: true }); f.tray(x + Math.sin(a) * 0.27, 0.74, z + Math.cos(a) * 0.27, a, 0x9c5a30); } }
    room.thing(BASKETS.bowl, m.weave, x, 2.5, z, i, 1.3, false); room.round(m.lamp, x, 2.62, z, 0.16, 0.16, false, false); room.box(m.dark, x - 0.008, x + 0.008, 3.1, wave(x, z) + 0.2, z - 0.008, z + 0.008);
  }
  room.seat(-18.2 + Math.sin(2.07) * 0.82, 0, -29.3 + Math.cos(2.07) * 0.82, 2.07 + Math.PI, [-17, -30.6]);
  return people;
}

const MENUS = {
  Noodles: [['Shoyu ramen', '10.75'], ['Spicy miso', '11.25'], ['Mushroom udon', '10.25'], ['Pork belly', '3.00'], ['Soft egg', '1.75'], ['Cold sesame', '9.95']],
  Wolftown: [['Carnitas burrito', '10.95'], ['Pollo asado bowl', '10.50'], ['Bean and squash', '9.25'], ['Chips, three salsas', '5.50'], ['Breakfast burrito', '8.95'], ['Agua fresca', '3.75']],
  Makai: [['Ahi poke bowl', '13.50'], ['Salmon bowl', '12.95'], ['Tofu and seaweed', '10.75'], ['Musubi', '3.95'], ['Crab salad', '4.50'], ['Pineapple', '3.25']],
  Crave: [['Build a salad', '9.95'], ['Grain bowl', '10.50'], ['Tomato soup', '5.75'], ['Citrus and beet', '9.25'], ['Flatbread', '6.95'], ['Fruit cup', '4.95']],
} as const;
