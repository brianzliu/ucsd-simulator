/** The kitchens on the east side of the hall. Each is one run of counter, laid out from left to right as its customers see it. */
import * as THREE from 'three';
import type { Look } from '../../game/people/wardrobe';
import { plain, tiles, veneer } from '../finishes';
import { SLAB, type Hall, type P } from './kit';
import { kiosk, menuBoard, type Menu } from './pictures';

interface Stall {
  a: P; b: P; name: string;
  /** Lettering, the band behind it and how strongly it shines. */
  sign: { ink: string; band: number; height: number; at?: number };
  front: THREE.Material; top: number; back: THREE.Material;
  menu: Menu;
  /** Colours of the food in the wells, from left to right. */
  wells: readonly number[];
  uniform: Look; staff: readonly (readonly [u: number, d: number, turn: number])[];
  /** What stands on the shelf at the back. */
  gear: readonly ('oven' | 'soda' | 'wok' | 'fridge' | 'shelf' | 'bread' | 'steamer')[];
}
const DEPTH = 3;

const dishes = (ground: string, ink: string, accent: string, ...panels: Menu['panels']): Menu => ({ ground, ink, accent, panels });

const STALLS = (): Stall[] => [
  { a: [104.5, 132.75], b: [104.5, 138.5], name: 'SUBWAY', sign: { ink: '#f2c93e', band: 0x1f4a35, height: 0.62 }, front: veneer(0xb39a75, 0.9), top: 0xd9d6cc, back: tiles(0xcfd3c6, 0.12, 0xa7ab9f, true),
    menu: dishes('#f1efe6', '#26302a', '#2f7a4c', { title: 'FOOTLONGS', dish: '#c99a55', items: [['Turkey', '10.49'], ['Veggie', '8.99'], ['Meatball', '9.79'], ['Tuna, toasted', '10.49'], ['Six-inch, any of the above', '6.99']] }, { title: 'BOWLS', dish: '#8bab4e', items: [['Chicken', '10.99'], ['Falafel', '9.99'], ['Steak', '11.99'], ['Extra avocado', '1.75'], ['Cookies, three for', '2.75']] }, { title: 'COMBO', dish: '#d9b25a', items: [['Chips', '1.89'], ['Drink', '2.69'], ['Both', '3.99'], ['Soup of the day', '4.49'], ['Breakfast until eleven', '5.29']] }),
    wells: [0x6d9a3e, 0xb8432f, 0xd8c48a, 0x4b7a34, 0xc9812f, 0x7f5a86, 0xe0d9b8, 0x39502c], uniform: { top: 0x2f6a46, cap: 0x1f2a24 }, staff: [[1.5, -1.15, 0], [4.6, -1.15, 0.2]], gear: ['bread', 'oven', 'shelf', 'soda'] },
  { a: [104.5, 138.75], b: [104.5, 144.6], name: 'TACO BELL', sign: { ink: '#efe6f6', band: 0x54307a, height: 0.52 }, front: plain(0x3b3a3e, 0.5), top: 0x8e7ba0, back: tiles(0x6a4a86, 0.15, 0x4b3262, true),
    menu: dishes('#2a1e36', '#f3ecf7', '#8a4fb0', { title: 'TACOS', dish: '#d9a24a', items: [['Crunchy', '1.99'], ['Soft', '1.99'], ['Spicy potato', '1.79'], ['Taco box, a dozen to share', '21.99'], ['Hot sauce', 'free']] }, { title: 'BURRITOS', dish: '#c48a4e', items: [['Bean', '2.19'], ['Beefy', '3.99'], ['Black bean', '3.49'], ['Grilled, stuffed and folded', '5.79'], ['Add rice', '0.80']] }, { title: 'AND ALSO', dish: '#e0b84f', items: [['Nachos', '4.99'], ['Quesadilla', '5.49'], ['Twists', '1.49'], ['Frozen drink, large', '3.39'], ['Two in the morning is fine', '']] }),
    wells: [], uniform: { top: 0x2b2433, cap: 0x5b3a7c }, staff: [[4.3, -1.15, 0]], gear: ['fridge', 'steamer', 'shelf', 'soda'] },
  { a: [104.5, 144.85], b: [104.5, 150.85], name: 'LEMONGRASS', sign: { ink: '#f4f0df', band: 0x5e7f3a, height: 0.52 }, front: veneer(0x8c6a45, 0.9), top: 0xdcd8cb, back: tiles(0xe0dccb, 0.1, 0xb9b59f, true),
    menu: dishes('#22301f', '#f0f0df', '#6f9a42', { title: 'PLATES', dish: '#d8a04a', items: [['Lemongrass', '12.49'], ['Teriyaki', '11.99'], ['Tofu', '10.99'], ['Two scoops, brown rice or white', ''], ['Extra vegetables', '2.00']] }, { title: 'BOWLS', dish: '#8bb04f', items: [['Curry', '11.49'], ['Noodle', '11.49'], ['Salmon', '13.99'], ['Kale and peanut slaw', '4.49'], ['Iced tea', '2.99']] }),
    wells: [0xc98a3a, 0x7fa045, 0xe8e2cc, 0xb8562f, 0xd9b254], uniform: { top: 0x23262b, cap: 0x5e7f3a }, staff: [[2, -1.15, 0]], gear: ['wok', 'steamer', 'shelf', 'fridge'] },
  { a: [105.35, 155.05], b: [100.75, 161.2], name: 'PANDA EXPRESS', sign: { ink: '#e8543f', band: 0x2a201d, height: 0.56, at: 5 }, front: veneer(0x4d3226, 1.1), top: 0x6f665c, back: tiles(0x4c4038, 0.2, 0x352c27),
    menu: dishes('#231a18', '#f4ebe0', '#b5352b', { title: 'PICK A PLATE', dish: '#c4602c', items: [['Bowl', '9.90'], ['Plate', '11.60'], ['Big plate', '13.30'], ['One side and one, two or three', ''], ['Spring rolls', '2.30']] }, { title: 'ENTREES', dish: '#d07a2f', items: [['Orange', ''], ['Broccoli beef', ''], ['Kung pao', ''], ['Mushroom chicken', ''], ['Walnut shrimp', '+1.50']] }, { title: 'SIDES', dish: '#dcc37c', items: [['Chow mein', ''], ['Fried rice', ''], ['Super greens', ''], ['Half and half, just ask', ''], ['Fortune cookie', 'free']] }),
    wells: [0xc2622a, 0x4c6a2e, 0xa93f22, 0x8a5a34, 0xd9a552, 0xcdb27a, 0xd8b45a, 0x55803a, 0xb8532b, 0x7a3d22], uniform: { top: 0x8f2a24, cap: 0x1c1b1d }, staff: [[2.6, -1.15, 0.15], [6.4, -1.15, 0]], gear: ['fridge', 'wok', 'wok', 'steamer', 'soda'] },
];

export function buildStalls(h: Hall): void {
  const { room, m, f } = h, inner = plain(0xb9b6ae, 0.95), well = plain(0x2a2c2f, 0.5), shine = m.steel, touch = kiosk();
  for (const s of STALLS()) {
    const run = h.run(s.a, s.b), L = run.length, band = plain(s.sign.band, 0.75), top = plain(s.top, 0.35), hot = s.wells.length;
    const glassEnd = hot ? Math.min(L - 2.1, 0.5 + hot * 0.46) : 0;
    // Box of the kitchen: side walls, back, ceiling and floor mat.
    for (const u of [0, L]) run.box(m.white, u - 0.12, u + 0.12, 0, SLAB, -DEPTH, 0.06, true);
    run.box(s.back, 0, L, 0, 2.95, -DEPTH - 0.1, -DEPTH, true); run.box(inner, 0, L, 2.78, 2.86, -DEPTH, -0.5); run.box(m.ink, 0.1, L - 0.1, 0.002, 0.012, -DEPTH, -0.7);
    for (const d of [-1, -2]) run.box(m.line, 0.7, L - 0.7, 2.765, 2.785, d - 0.05, d + 0.05);
    // Fascia with the name, and wall up to the slab.
    run.box(band, 0.12, L - 0.12, 2.42, 3.3, -0.5, 0.02); run.box(m.white, 0.12, L - 0.12, 3.3, SLAB, -0.12, 0); run.box(m.line, 0.2, L - 0.2, 2.4, 2.425, -0.12, -0.06);
    run.sign(s.name, s.sign.at ?? L / 2, 2.86, 0.045, s.sign.height, s.sign.ink, null, 1.25, 800);
    // Counter.
    run.box(m.black, 0.12, L - 0.12, 0, 0.1, -0.7, -0.08); run.box(s.front, 0.12, L - 0.12, 0.1, 0.9, -0.75, 0, true, true); run.box(top, 0.12, L - 0.12, 0.9, 0.94, -0.78, 0.05, false, true);
    for (const y of [0.36, 0.63]) run.box(shine, 0.12, L - 0.12, y - 0.006, y + 0.006, 0, 0.004);
    run.box(top, 0.4, L - 0.3, 0.84, 0.865, 0.05, 0.32); for (let u = 0.6; u < L - 0.3; u += 1.1) run.box(shine, u - 0.015, u + 0.015, 0.7, 0.84, 0.0, 0.26);
    run.solid(0.12, L - 0.12, 0, 0.95, 0, 0.3);
    if (hot) {
      run.box(well, 0.42, glassEnd + 0.04, 0.942, 0.95, -0.66, -0.12);
      s.wells.forEach((color, i) => {
        const u = 0.5 + i * (glassEnd - 0.5) / hot + 0.22, [x, z] = run.at(u, -0.4);
        f.make(`well${color}`, (k) => { k.box(0.4, 0.02, 0.46, 0, 0.005, 0, 0xa9adb0).box(0.35, 0.03, 0.41, 0, 0.018, 0, color); for (let n = 0; n < 22; n++) k.box(0.07, 0.03, 0.05, ((n * 37) % 29) / 29 * 0.29 - 0.145, 0.036 + (n % 3) * 0.006, ((n * 53) % 31) / 31 * 0.34 - 0.17, new THREE.Color(color).multiplyScalar(0.75 + (n % 5) * 0.13).getHex(), n); k.box(0.03, 0.02, 0.26, 0.12, 0.075, -0.14, 0xc9ccce, 0.3); }, x, 0.95, z, run.yaw);
      });
      // Sneeze guard with a warm light under its shelf.
      run.box(m.glass, 0.4, glassEnd + 0.06, 0.95, 1.36, -0.09, -0.075); run.box(m.glass, 0.4, glassEnd + 0.06, 1.36, 1.372, -0.6, -0.07); run.box(m.warm, 0.5, glassEnd, 1.335, 1.355, -0.36, -0.32);
      for (const u of [0.4, (glassEnd + 0.46) / 2, glassEnd + 0.06]) run.box(shine, u - 0.012, u + 0.012, 0.94, 1.37, -0.1, -0.075);
    } else {
      // Order screens in place of the wells.
      for (const u of [0.9, 1.9, 2.9]) { run.box(m.ink, u - 0.24, u + 0.24, 1.0, 1.72, -0.34, -0.3); run.box(m.black, u - 0.04, u + 0.04, 0.94, 1.1, -0.36, -0.3); run.board(touch, u, 1.37, -0.292, 0.42, 0.62); }
    }
    // Till, card reader, straws, trays and a tip jar.
    const till = run.at(L - 1.35, -0.42), side = run.at(L - 0.6, -0.35), stack = run.at(L - 0.6, 0.16);
    f.make('till', (k) => k.box(0.36, 0.05, 0.3, 0, 0.025, -0.02, 0x23262b).box(0.34, 0.27, 0.025, 0, 0.21, -0.05, 0x23262b, 0.3).box(0.31, 0.23, 0.004, 0, 0.214, -0.068, 0x7fa9c4, 0.3).box(0.08, 0.02, 0.15, 0.3, 0.05, 0.14, 0x3b3f45, 0.35).box(0.05, 0.08, 0.05, 0.3, 0.02, 0.12, 0x23262b), till[0], 0.94, till[1], run.yaw);
    f.make('straws', (k) => { k.box(0.34, 0.2, 0.2, 0, 0.1, 0, 0x2c2e31).post(0.055, 0.05, 0.15, -0.36, 0, 0.02, 0xb9d3da, 12).post(0.045, 0.045, 0.07, -0.36, 0.005, 0.02, 0x7a8f56, 8); for (let i = 0; i < 9; i++) k.box(0.012, 0.16, 0.012, -0.12 + (i % 5) * 0.06, 0.25, -0.05 + (i % 2) * 0.09, i % 3 ? 0xe8e4da : 0x5d8a4e, 0.1 * (i % 3 - 1)); }, side[0], 0.94, side[1], run.yaw);
    f.make('trays', (k) => { for (let i = 0; i < 9; i++) k.box(0.42, 0.012, 0.3, (i % 3 - 1) * 0.004, 0.006 + i * 0.016, 0, i % 2 ? 0x5a4632 : 0x4b3a29); }, stack[0], 0.865, stack[1], run.yaw);
    // Menu boards hang over the servers; machines stand along the back.
    const w = Math.min(L - 0.7, s.menu.panels.length * 1.42);
    run.box(m.ink, L / 2 - w / 2 - 0.03, L / 2 + w / 2 + 0.03, 1.72, 2.34, -1.98, -1.93); run.board(menuBoard(s.menu, w / s.menu.panels.length / 0.57), L / 2, 2.03, -1.922, w, 0.57);
    for (const u of [L / 2 - w / 2 + 0.2, L / 2 + w / 2 - 0.2]) run.box(m.black, u - 0.015, u + 0.015, 2.34, 2.8, -1.97, -1.94);
    run.box(shine, 0.2, L - 0.2, 0, 0.88, -DEPTH, -DEPTH + 0.7, true); run.box(well, 0.2, L - 0.2, 0.88, 0.91, -DEPTH, -DEPTH + 0.72);
    s.gear.forEach((kind, i) => { const [x, z] = run.at((i + 0.5) * L / s.gear.length, -DEPTH + 0.36); gear(h, kind, x, z, run.yaw); });
    for (const [u, d, turn] of s.staff) { const [x, z] = run.at(u, d); h.person(x, z, run.yaw + turn, { kind: 'cafe', pose: u % 1 > 0.55 ? 'stand' : 'laptop', look: { ...s.uniform, bag: null, headphones: null, glasses: false } }); }
  }
  room.solid(108, 112, 0, SLAB, 130, 151);
}

function gear(h: Hall, kind: Stall['gear'][number], x: number, z: number, yaw: number): void {
  const steel = 0xb4b9bc, dark = 0x26282c;
  h.f.make(`gear_${kind}`, (k) => {
    if (kind === 'oven') k.box(0.9, 0.62, 0.6, 0, 0.31, 0, steel).box(0.6, 0.34, 0.01, -0.1, 0.34, 0.304, 0x1a1512).box(0.5, 0.03, 0.03, -0.1, 0.56, 0.33, dark).box(0.52, 0.02, 0.01, -0.1, 0.26, 0.312, 0xe08a3c).box(0.14, 0.4, 0.012, 0.34, 0.32, 0.304, dark).box(0.8, 0.3, 0.5, 0, 0.79, -0.02, steel);
    else if (kind === 'soda') { k.box(1, 0.82, 0.55, 0, 0.41, 0, dark).box(0.94, 0.26, 0.02, 0, 0.67, 0.28, 0x8fb8c9); for (let i = 0; i < 6; i++) k.box(0.1, 0.14, 0.06, -0.38 + i * 0.152, 0.46, 0.29, [0x9b2d26, 0x3b7a4a, 0xd98a2f, 0x2f5f8a, 0xd8c04a, 0x8a4f8f][i]); k.box(0.9, 0.03, 0.2, 0, 0.12, 0.34, steel).post(0.05, 0.04, 0.3, 0.62, 0, 0.1, 0xe9e6de, 12); }
    else if (kind === 'wok') { k.box(1.1, 0.12, 0.62, 0, 0.06, 0, steel); for (const s of [-0.28, 0.28]) k.post(0.25, 0.12, 0.13, s, 0.14, 0.02, 0x1d1e20, 18).post(0.2, 0.2, 0.01, s, 0.255, 0.02, s < 0 ? 0xc2702c : 0x5d7d36, 14).tube([[s, 0.26, 0.24], [s + 0.03, 0.34, 0.5]], 0.015, 0x6b4a2e, 1, 5, true); k.box(1.3, 0.36, 0.85, 0, 1.34, 0.08, steel).box(1.26, 0.02, 0.8, 0, 1.15, 0.08, 0xf0d9a8); }
    else if (kind === 'fridge') { k.box(1, 1.15, 0.6, 0, 0.575, -0.02, dark).box(0.88, 0.95, 0.01, 0, 0.6, 0.285, 0x9cc4d2); for (let r = 0; r < 3; r++) for (let i = 0; i < 9; i++) k.post(0.034, 0.034, 0.2, -0.38 + i * 0.095, 0.2 + r * 0.31, 0.31, [0xb5342b, 0x3f8a58, 0xe0a83a, 0x2f6fa8, 0xe8e4da][(i + r * 2) % 5], 8); }
    else if (kind === 'bread') { k.box(0.95, 1.2, 0.5, 0, 0.6, -0.06, steel); for (let r = 0; r < 4; r++) { k.box(0.86, 0.23, 0.01, 0, 0.18 + r * 0.28, 0.196, 0x2a2019); for (let i = 0; i < 5; i++) k.box(0.13, 0.08, 0.14, -0.34 + i * 0.17, 0.13 + r * 0.28, 0.23, r % 2 ? 0xb98548 : 0x9c6a38); } }
    else if (kind === 'steamer') for (let i = 0; i < 3; i++) for (let r = 0; r < 2 + i % 2; r++) k.post(0.17, 0.17, 0.15, -0.38 + i * 0.38, r * 0.16, 0, r % 2 ? 0xb58d55 : 0xa27a45, 18);
    else { for (const y of [0.42, 0.8]) k.box(1.2, 0.025, 0.34, 0, y, -0.12, steel); for (let i = 0; i < 9; i++) k.post(0.055, 0.045, 0.16 + (i % 3) * 0.05, -0.52 + i * 0.13, i % 2 ? 0.44 : 0.82, -0.1, [0xe9e6de, 0xb5342b, 0xd9b04a, 0x7d8f5b][i % 4], 10); k.box(0.42, 0.2, 0.3, -0.3, 0.1, 0, 0xc9a873).box(0.4, 0.24, 0.3, 0.25, 0.12, 0, 0xd9d6cc); }
  }, x, 0.91, z, yaw);
}
