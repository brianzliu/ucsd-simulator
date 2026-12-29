/** Main floor, under the forum: the lobby, the service hub, the commons on both sides, Audrey's Café and the stair up to the forum. */
import * as THREE from 'three';
import { boards, carpet, glass, lamp, metal, plain, poster, terrazzo, veneer } from '../finishes';
import type { Room } from '../room';
import { courses, type Library } from './props';
import { CORE, ENTRY, FORUM_Y, PIER_LINE, PIERS, type Spot } from './shell';
import { section, type Signs } from './signs';
import type { Stacks } from './stacks';

/** Outer walls. The south one is the line of the doors. */
export const HALL = { x0: -27.4, x1: 28.6, z0: -12.6, z1: ENTRY.z };
const SLAB = 4.5, RIB = 4.08;
type Area = readonly [x0: number, x1: number, z0: number, z1: number];
/** Open courts that bring daylight down through the forum. They stand where the outside has them. */
const COURT: Area = [-24.52, -19.44, 11.28, 17.59], WELL_WEST: Area = [-14.27, -11.29, 19.44, HALL.z1], WELL_EAST: Area = [11.29, 14.22, 19.44, HALL.z1];
const HEART: Area = [-CORE, CORE, -CORE, CORE];
/** The stair in the core. */
const STAIR = { x0: 1.25, x1: 4.35, foot: 7.6 };

/** What is left of a rectangle around some holes, as rectangles. */
export function cut([x0, x1, z0, z1]: Area, holes: readonly Area[]): Area[] {
  const zs = [...new Set([z0, z1, ...holes.flatMap(([, , a, b]) => [a, b])])].filter((z) => z >= z0 && z <= z1).sort((a, b) => a - b), rest: Area[] = [];
  for (let i = 1; i < zs.length; i++) {
    let x = x0;
    const row = holes.filter(([a, b, c, d]) => c < zs[i] - 1e-6 && d > zs[i - 1] + 1e-6 && b > x0 && a < x1).sort((a, b) => a[0] - b[0]);
    for (const [a, b] of row) { if (a > x + 1e-6) rest.push([x, a, zs[i - 1], zs[i]]); x = Math.max(x, b); }
    if (x1 > x + 1e-6) rest.push([x, x1, zs[i - 1], zs[i]]);
  }
  return rest;
}

export async function buildMain(room: Room, f: Library, stacks: Stacks, signs: Signs, pause: () => Promise<void>): Promise<void> {
  const cast = courses(0xada99f), stone = terrazzo(0xbdb6a8, 1.372), west = carpet(0x4d5a62, 0x7f7a62), east = carpet(0x41595f, 0x5f8280), deck = boards(0x9c7650, 0.16);
  const white = plain(0xe4e2dc, 0.9), oak = veneer(0xa57f52, 1.2), dark = plain(0x24282c, 0.55), light = lamp(0xfff0d6, 2.6), sky = lamp(0xd9e9f7, 2.2), clear = glass(0xc9dde2, 0.07), steel = metal(0xb9bec1), soil = plain(0x3b2d22, 1), slat = plain(0x8c6a43, 0.7);
  const { x0, x1, z0, z1 } = HALL, courts = [COURT, WELL_WEST, WELL_EAST], holes = [...courts, HEART];

  // ---- Floors ----
  const floor = (material: THREE.Material, area: Area): void => { for (const [a, b, c, d] of cut(area, holes)) room.box(material, a, b, -0.3, 0, c, d, 'walk'); };
  floor(stone, [-11.29, 14.6, CORE, z1]); floor(west, [x0, -11.29, CORE, z1]); floor(west, [x0, -CORE, z0, CORE]);
  floor(stone, [-CORE, CORE, z0, -CORE]); floor(east, [CORE, x1, z0, CORE]); floor(deck, [14.6, x1, CORE, z1]);
  room.box(dark, -5.4, 3.8, 0, 0.012, z1 - 3.1, z1 - 0.35);

  // ---- Ceiling: the ribs of the forum deck, left bare ----
  for (const [a, b, c, d] of cut([x0, x1, z0, z1], holes)) room.box(cast, a, b, SLAB, SLAB + 0.2, c, d);
  for (let i = -8; i <= 8; i++) { const x = i * 3.43; if (x > x0 && x < x1) for (const [a, b, c, d] of cut([x - 0.17, x + 0.17, z0, z1], holes)) room.box(cast, a, b, RIB, SLAB, c, d); }
  for (let i = -3; i <= 6; i++) { const z = i * 3.43; for (const [a, b, c, d] of cut([x0, x1, z - 0.15, z + 0.15], holes)) room.box(cast, a, b, RIB + 0.06, SLAB, c, d); }
  // Strip lights hang in the coffers, and a duct and a tray of cables run past them.
  for (let i = -8; i < 8; i++) for (let j = -4; j < 7; j++) {
    const x = (i + 0.5) * 3.43, z = (j + 0.5) * 3.43;
    if (x < x0 + 1 || x > x1 - 1 || z < z0 + 0.6 || z > z1 - 0.6 || holes.some(([a, b, c, d]) => x > a - 1 && x < b + 1 && z > c - 0.6 && z < d + 0.6)) continue;
    room.box(light, x - 0.95, x + 0.95, 3.93, 3.96, z - 0.06, z + 0.06); room.box(dark, x - 0.98, x + 0.98, 3.96, 4.03, z - 0.08, z + 0.08);
    for (const s of [-0.8, 0.8]) room.bar(dark, [x + s, 4.03, z], [x + s, SLAB, z], 0.012, false, false);
  }
  for (const z of [-11.4, 19]) room.bar(steel, [x0, 4.2, z], [z > 0 ? -15 : x1, 4.2, z], 0.36, false, false);

  // ---- Outer walls ----
  await pause();
  room.box(white, x0 - 0.3, x0, 0, SLAB, z0, z1, true); room.box(white, x1, x1 + 0.3, 0, SLAB, z0, z1, true); room.box(cast, x0 - 0.3, x1 + 0.3, 0, SLAB, z0 - 0.3, z0, true);
  for (const [a, b] of [[x0, WELL_WEST[0]], [WELL_WEST[1], ENTRY.x0], [ENTRY.x1, WELL_EAST[0]], [WELL_EAST[1], x1]]) { room.box(cast, a, b, 0, SLAB, z1, z1 + 0.3, true); room.box(dark, a, b, 0, 0.1, z1 - 0.015, z1); }
  room.box(dark, x0, x0 + 0.015, 0, 0.1, z0, z1); room.box(dark, x1 - 0.015, x1, 0, 0.1, z0, z1); room.box(dark, x0, x1, 0, 0.1, z0, z0 + 0.015);
  entrance(room, signs, dark, cast, steel);
  for (const area of courts) court(room, f, area, { cast, clear, dark, sky, soil });

  // ---- The piers of the tower ----
  const leg = new THREE.ExtrudeGeometry(new THREE.Shape([[1.62, -0.36], [1.62, 0.36], [0, 0.71], [-1.62, 0.36], [-1.62, -0.36], [0, -0.71]].map(([a, b]) => new THREE.Vector2(a, b))), { depth: SLAB, bevelEnabled: false }).rotateX(-Math.PI / 2);
  for (const along of PIERS) for (const [x, z, yaw] of [[PIER_LINE, along, 0], [-PIER_LINE, along, 0], [along, PIER_LINE, Math.PI / 2]] as const) {
    room.thing(leg, cast, x, 0, z, yaw, 1, false); room.solidAt(x, 0, z, yaw, 3.1, SLAB, 1.15); room.ground(x, 0, z, 3.3, 1.4, yaw);
  }

  await pause(); core(room, f, signs, { cast, dark, light, oak, steel, stone, white, clear });
  await pause(); hub(room, f, signs, { dark, light, oak, slat, white });
  await pause(); cafe(room, f, signs, { dark, light, oak, slat, white, clear });
  await pause(); eastCommons(room, f, signs, { clear, dark, light, white, oak });
  await pause(); westCommons(room, f, stacks, signs, { oak });
  await pause(); gallery(room, f, signs, { white, oak, clear, dark, light });
}

type Kit = Record<string, THREE.Material>;

/** The building outside draws the frame of the doors already, so the picture for the windows leaves this one out, and the gates, which would blur. */
export const DOOR_FRAME = 'door-frame';
function entrance(room: Room, signs: Signs, dark: THREE.Material, cast: THREE.Material, steel: THREE.Material): void {
  const { x0, x1, z, head, panes } = ENTRY, outside = room.outlook(5.7, 1.8, 28.6), middle = (x0 + x1) / 2, half = 2.45, frame = dark.clone();
  const gate = steel.clone();
  frame.name = gate.name = DOOR_FRAME;
  const view = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, head).rotateY(Math.PI), outside);
  view.position.set(middle, head / 2, z + 0.02); room.group.add(view);
  room.box(cast, x0, x1, head, SLAB, z - 0.1, z + 0.3); room.box(frame, x0, x1, head - 0.08, head + 0.08, z - 0.14, z);
  room.solid(x0, x1, 0, SLAB, z - 0.05, z + 0.3);
  for (let i = 0; i <= panes; i++) { const x = x0 + (x1 - x0) * i / panes; if (Math.abs(x - middle) > half) room.box(frame, x - 0.03, x + 0.03, 0, head, z - 0.09, z); }
  room.box(frame, x0, x1, 2.42, 2.52, z - 0.09, z); room.box(frame, x0, x1, 0, 0.1, z - 0.09, z);
  room.box(frame, middle - half, middle + half, 2.5, 3.1, z - 0.2, z);
  for (const s of [-half, half]) room.box(frame, middle + s - 0.07, middle + s + 0.07, 0, head, z - 0.18, z);
  for (let i = 0; i < 4; i++) { const a = middle - half + i * half / 2, b = a + half / 2; room.box(frame, a + 0.02, a + 0.08, 0, 2.45, z - 0.13, z); room.box(frame, b - 0.08, b - 0.02, 0, 2.45, z - 0.13, z); room.box(frame, a + 0.06, b - 0.06, 1.0, 1.05, z - 0.17, z - 0.13); }
  // Gates that notice a book which has not been borrowed.
  for (const x of [-3.6, -1.75, 0.1, 1.95]) { room.box(gate, x - 0.03, x + 0.03, 0.08, 1.62, z - 4.1, z - 3.5, true, true); room.box(frame, x - 0.06, x + 0.06, 0, 0.08, z - 4.15, z - 3.45, false, true); }
  signs.text('Exit to Library Walk', middle, 2.8, z - 0.21, Math.PI, 0.3, { ink: '#e3c47a' });
}

/** A planted court, glazed towards the rooms and open to the sky through the forum. */
function court(room: Room, f: Library, [x0, x1, z0, z1]: Area, { cast, clear, dark, sky, soil }: Kit): void {
  const wall = z1 >= HALL.z1, top = FORUM_Y + 1.05;
  room.box(soil, x0, x1, 0, 0.32, z0, z1);
  for (const [a, b, c, d] of [[x0 - 0.12, x0 + 0.05, z0, z1], [x1 - 0.05, x1 + 0.12, z0, z1], [x0, x1, z0 - 0.12, z0 + 0.05], [x0, x1, z1 - 0.05, z1 + 0.12]]) { room.box(cast, a, b, RIB - 0.1, top, c, d); if (!wall || c !== z1 - 0.05) room.box(cast, a, b, 0, 0.42, c, d); }
  room.box(sky, x0, x1, top, top + 0.05, z0, z1);
  if (wall) room.box(cast, x0, x1, 0, RIB, z1 - 0.05, z1 + 0.3);
  const sides: [Spot, Spot][] = [[[x0, z0], [x0, z1]], [[x1, z0], [x1, z1]], [[x0, z0], [x1, z0]], ...wall ? [] : [[[x0, z1], [x1, z1]] as [Spot, Spot]]];
  for (const [a, b] of sides) {
    room.wall(clear, a, b, 0.42, RIB - 0.1, 0.03, false);
    const n = Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 1.4);
    for (let i = 0; i <= n; i++) { const x = a[0] + (b[0] - a[0]) * i / n, z = a[1] + (b[1] - a[1]) * i / n; room.box(dark, x - 0.03, x + 0.03, 0.42, RIB - 0.1, z - 0.03, z + 0.03); }
  }
  room.solid(x0 - 0.12, x1 + 0.12, 0, SLAB, z0 - 0.12, z1 + 0.12);
  const rocks = new THREE.DodecahedronGeometry(0.42, 0).scale(1.2, 0.7, 1), grey = plain(0x8b857a, 0.95), n = wall ? 3 : 6;
  for (let i = 0; i < n; i++) {
    const u = (i * 0.618 + 0.23) % 1, v = (i + 0.6) / n, x = x0 + 0.7 + u * (x1 - x0 - 1.4), z = z0 + 0.7 + v * (z1 - z0 - 1.4);
    f.make(`fern${i % 3}`, (k) => {
      const tall = [2.7, 1.1, 3.2][i % 3], leaves = i % 3 === 1 ? 26 : 20;
      for (let j = 0; j < leaves; j++) {
        const a = j * 2.4, up = tall * (i % 3 === 1 ? 0.1 + (j % 7) * 0.05 : 0.62 + 0.38 * (j / leaves)), reach = tall * 0.12 + 0.55 + (j % 4) * 0.12;
        // Arching blades: two flat halves, the outer one hanging.
        const blade = (l: number, w: number, pitch: number): THREE.BufferGeometry => new THREE.SphereGeometry(0.5, 7, 4).scale(w, 0.014, l).translate(0, 0, l * 0.42).rotateX(pitch);
        const pitch = -0.75 + (j % 5) * 0.2, green = [0x4d8045, 0x5f9150, 0x447a45, 0x7a9f55][j % 4];
        k.add(blade(reach, 0.3, pitch).rotateY(a).translate(0, up, 0), green);
        const out = Math.cos(pitch) * reach * 0.8;
        k.add(blade(reach * 0.7, 0.24, pitch + 0.75).rotateY(a).translate(Math.sin(a) * out, up - Math.sin(pitch) * reach * 0.8, Math.cos(a) * out), green);
      }
      if (i % 3 !== 1) for (const [a, b] of [[0, 0], [0.1, 0.07]]) k.tube([[a * 3, 0, b * 3], [a * 2, tall * 0.5, b * 2], [0, tall * 0.98, 0]], 0.055, 0x6d5b42, 6, 7);
    }, x, 0.3, z, i * 1.7);
    room.thing(rocks, grey, x + 0.7 * (u > 0.5 ? -1 : 1), 0.38, z + 0.35, i, 0.6 + v * 0.7);
  }
}

/** The concrete core with its lifts, and the stair that climbs through it to the doors on the forum. */
function core(room: Room, f: Library, signs: Signs, { cast, dark, light, oak, steel, stone, white, clear }: Kit): void {
  const { x0, x1, foot } = STAIR, C = CORE, roof = FORUM_Y + 3.3;
  for (const [a, b, c, d] of [[-C, x0, C - 0.4, C], [x1, C, C - 0.4, C], [-C, C, -C, -C + 0.4], [-C, -C + 0.4, -C, C], [C - 0.4, C, -C, C]]) room.box(cast, a, b, 0, SLAB, c, d, true);
  room.box(cast, x0, x1, SLAB - 0.4, FORUM_Y + 0.2, C - 0.4, C); room.solid(x0, x1, SLAB - 0.4, roof, C - 0.4, C);
  for (const x of [-6.9, -4.4]) f.liftDoors(x, C + 0.02, 0);
  signs.text('Lifts', -5.65, 3.05, C + 0.012, 0, 0.42, { ink: '#2a2521', weight: 700 });
  signs.text('Floor 4|East Asia', -5.65, 2.02, C + 0.012, 0, 0.16, { ink: '#f4f1ea', back: '#20384a' }); signs.text('Floor 8|Silent study', -5.65, 1.6, C + 0.012, 0, 0.16, { ink: '#f4f1ea', back: '#7c4a2a' });
  // Directory.
  signs.picture('directory', -1.35, 1.75, C + 0.014, 0, 1.7, 2.3, 230, (ink, w, h) => {
    ink.fillStyle = '#1d2f3b'; ink.fillRect(0, 0, w, h); ink.textBaseline = 'middle';
    ink.fillStyle = '#e3b95c'; ink.font = '700 34px Helvetica, Arial'; ink.fillText('You are on 2', 24, 40);
    [['8', 'Silent study'], ['7', 'Quiet study'], ['6', 'Quiet study, west windows'], ['5', 'Quiet study'], ['4', 'East Asia Collection'], ['', 'Forum (outdoors)'], ['2', 'Service Hub, commons, café'], ['1', 'Media desk, group study']].forEach(([n, what], i) => {
      const y = 100 + i * 52;
      if (n === '2') { ink.fillStyle = '#2f4b5c'; ink.fillRect(0, y - 26, w, 52); }
      ink.fillStyle = '#e3b95c'; ink.font = '700 38px Helvetica, Arial'; ink.fillText(n, 24, y); ink.fillStyle = '#efeadd'; ink.font = '500 23px Helvetica, Arial'; ink.fillText(what, 72, y + 2);
    });
  });
  // Oak lines the way up.
  for (const [a, b] of [[x0 - 0.14, x0], [x1, x1 + 0.14]]) { room.box(oak, a, b, 0, FORUM_Y - 0.31, -3.18, C + 0.06, true); }
  room.box(oak, x0, x1, 4.02, 4.1, C - 0.4, C + 0.06);
  const x = (x0 + x1) / 2, wide = x1 - x0, half = FORUM_Y / 2;
  room.box(stone, x0, x1, -0.3, 0, foot, C, 'walk');
  const run = room.stairs(stone, x, 0, foot, Math.PI, wide, half), rest = foot - run;
  room.box(stone, x0, x1, half - 0.25, half, rest - 1.5, rest, 'walk');
  room.stairs(stone, x, half, rest - 1.5, Math.PI, wide, half);
  for (const s of [x0 + 0.09, x1 - 0.09]) { room.bar(steel, [s, 0.95, foot], [s, half + 0.95, rest], 0.045); room.bar(steel, [s, half + 0.95, rest], [s, half + 0.95, rest - 1.5], 0.045); room.bar(steel, [s, half + 0.95, rest - 1.5], [s, FORUM_Y + 0.95, rest - 1.5 - run], 0.045); }
  for (const s of [x0 + 0.012, x1 - 0.022]) for (const [y, z] of [[0.35, foot - 0.5], [1.4, foot - 2.4], [2.9, rest - 0.7], [3.9, rest - 3.2]]) room.box(light, s, s + 0.01, y, y + 0.07, z - 0.3, z);
  signs.text('Forum ↑', x, 4.3, C + 0.012, 0, 0.3, { ink: '#2a2521', weight: 700 });

  // ---- The landing behind the forum doors ----
  const [a, b, c, d] = [-3.4, 7.05, -8.05, C - 0.4], y = FORUM_Y;
  for (const [p, q, r, s] of cut([a, b, c, d], [[x0, x1, rest - 1.5 - run, d]])) room.box(stone, p, q, y - 0.3, y, r, s, 'walk');
  room.box(cast, a - 0.3, a, y, roof, c, d, true); room.box(cast, b, b + 0.3, y, roof, c, d, true); room.box(cast, a, b, y, roof, c - 0.3, c, true); room.box(cast, a, b, y, roof, d, d + 0.3, true);
  room.box(white, a, b, roof, roof + 0.1, c, d);
  for (const z of [-6, -2, 2, 6]) room.box(light, x0, x1, roof - 0.04, roof - 0.01, z - 0.12, z + 0.12);
  f.rail([x0 - 0.07, -3.18], [x0 - 0.07, d], y, y, clear); f.rail([x1 + 0.07, -3.18], [x1 + 0.07, d], y, y, clear);
  for (const z of [-0.98, 0.98]) { room.box(dark, b - 0.08, b, y, y + 2.25, z - 0.93, z + 0.93); room.box(steel, b - 0.13, b - 0.09, y + 1, y + 1.05, z - 0.7, z + 0.7); room.box(steel, b - 0.09, b - 0.08, y, y + 0.28, z - 0.9, z + 0.9); }
  signs.text('To the forum and east bridge', b - 0.012, y + 2.55, 0, -Math.PI / 2, 0.22, { ink: '#2a2521' });
  signs.text('Why there is no third floor|The tower stands on an open terrace.|Floors are numbered 1, 2, then 4 to 8,|and this landing is all there is of 3.', (x0 + x1) / 2, y + 2.3, c + 0.012, 0, 0.27, { ink: '#efeadd', back: '#20384a', align: 'left' });
  f.sofa(4.6, -7.5, 0, 3, 0x6b4a34, y); f.plant(6.3, -7.3, 1.7, y); f.bins(-1.2, 7.4, Math.PI, y);
  for (const [i, at] of [-6, 0, 6].entries()) { hanging(signs, at, 2.1, HALL.z0 + 0.014, 0, i); f.make('bench', (k) => { k.box(1.8, 0.06, 0.42, 0, 0.43, 0, 0xa98455); for (const s of [-1, 1]) k.box(0.06, 0.4, 0.38, s * 0.75, 0.2, 0, 0x23262b); }, at + 3, 0, HALL.z0 + 0.35); room.solidAt(at + 3, 0, HALL.z0 + 0.35, 0, 1.8, 0.45, 0.42); }
  // Service doors round the back, with notices between them.
  for (const at of [-5.6, -2.6, 4.6]) f.door(at, -C - 0.03, Math.PI);
  f.water(1.2, -C - 0.01, Math.PI);
  signs.text('Restrooms', -4.1, 2.62, -C - 0.012, Math.PI, 0.2, { ink: '#2a2521' }); signs.text('Staff only', 4.6, 2.62, -C - 0.012, Math.PI, 0.16, { ink: '#2a2521' });
  for (const [i, words] of ['Citation help|Tuesdays at 3|East Commons', 'Writing hour|Bring a draft|Room 2', 'Zine table|Take one, leave one', 'Lost a charger?|Ask at the hub'].entries()) signs.text(words, -7.2 + (i % 2) * 0.85 + (i > 1 ? 14 : 0) - (i > 1 ? 0.6 : 0), 1.7, -C - 0.012, Math.PI, 0.16, { ink: '#26313a', back: ['#e6d9b8', '#c9dcd8', '#e7c9b4', '#dfe3e6'][i] }, 0.75);
}

/** Service Hub: one counter for loans, questions and laptops, under a cloud of oak slats. */
function hub(room: Room, f: Library, signs: Signs, { dark, light, oak, slat }: Kit): void {
  f.counter(11.2, 12.2, 0, 5.6, 0x2f4d5c, 0xd9d2c4, 0, 1.05, 0.8); f.counter(8.05, 10.85, -Math.PI / 2, 3.2, 0x2f4d5c, 0xd9d2c4, 0, 1.05, 0.8);
  room.box(oak, CORE, 14.5, 0, 3.1, CORE + 0.02, CORE + 0.16, true); room.box(oak, 14.36, 14.5, 0, 3.1, CORE, 12.6, true);
  for (let i = 0; i < 19; i++) room.box(slat, 7.2 + i * 0.42, 7.26 + i * 0.42, 3.25, 3.5, 8.7, 13.3);
  room.box(dark, 7.1, 14.9, 3.5, 3.54, 9.4, 9.5); room.box(dark, 7.1, 14.9, 3.5, 3.54, 12.4, 12.5);
  for (const z of [9.9, 12.3]) for (const x of [8.4, 10.2, 12, 13.8]) room.round(light, x, 3.18, z, 0.2, 0.06, false, false);
  signs.text('Service Hub', 11.6, 2.72, CORE + 0.172, 0, 0.44, { ink: '#f6f1e4', weight: 700 }); signs.text('Borrow  Return  Ask  Print', 11.2, 0.62, 12.612, 0, 0.17, { ink: '#e9dfc7' });
  // Holds waiting for their readers.
  f.bookcase(10.1, CORE + 0.32, 0, 1.8, 1.9, false, 0, 0xa98455, 0.5); f.bookcase(12.9, CORE + 0.32, 0, 1.8, 1.9, false, 0, 0xa98455, 0.4);
  for (const x of [9.8, 12.4]) f.computer(x, 1.05, 12.1, 0);
  f.books(11.1, 1.05, 12.3, 0.3, 4); f.books(8.05, 1.05, 10.2, 1.2, 3); f.cup(13.4, 1.05, 12.0); f.cart(13.7, 10.2, 0.2); f.deskChair(12.4, 11.1, 0.2);
  // Self-service on the way out.
  for (const x of [5.6, 6.9]) f.kiosk(x, CORE + 0.32, 0);
  signs.text('Self-checkout', 6.25, 2.1, CORE + 0.012, 0, 0.24, { ink: '#2a2521', weight: 700 });
}

function cafe(room: Room, f: Library, signs: Signs, { dark, light, oak, slat, white, clear }: Kit): void {
  const yellow = 0xc9a04a, x = HALL.x1;
  // Counter on the east wall, facing west.
  f.counter(25.6, 15.2, -Math.PI / 2, 6.6, 0x4f6f63, 0xd8cdb8, 0, 1.05, 0.85); room.box(oak, x - 0.06, x, 0, SLAB - 0.1, 10.6, 20.4); room.box(dark, x - 0.62, x - 0.06, 0, 0.92, 11, 19.8, true, true); room.box(white, x - 0.65, x - 0.06, 0.92, 0.96, 11, 19.8);
  for (const y of [1.55, 1.95]) { room.box(slat, x - 0.36, x - 0.06, y, y + 0.035, 11.2, 14.2); for (let i = 0; i < 9; i++) f.cup(x - 0.2, y + 0.035, 11.4 + i * 0.32, [0xe9e4da, 0x4f6f63, 0xc9a04a][i % 3]); }
  f.make('espresso', (k) => { k.box(0.95, 0.46, 0.52, 0, 0.29, 0, 0xb4b9bc).box(0.95, 0.08, 0.4, 0, 0.56, 0, 0x2a2d31).box(0.9, 0.04, 0.3, 0, 0.05, 0.12, 0x3a3e42); for (const s of [-0.25, 0.25]) k.box(0.05, 0.05, 0.22, s, 0.3, 0.33, 0x2a2d31).post(0.045, 0.05, 0.05, s, 0.24, 0.26, 0x9ca2a6, 10); }, x - 0.36, 0.96, 16, -Math.PI / 2);
  f.make('grinder', (k) => k.box(0.2, 0.36, 0.26, 0, 0.18, 0, 0x2a2d31).post(0.11, 0.06, 0.22, 0, 0.36, 0, 0x6a5140, 12), x - 0.36, 0.96, 17, -Math.PI / 2);
  f.make('pastry', (k) => { k.box(1.3, 0.03, 0.5, 0, 0.02, 0, 0x8d6d44).box(1.3, 0.03, 0.4, 0, 0.42, 0, 0x2a2d31); for (const s of [-1, 1]) k.box(0.02, 0.42, 0.5, s * 0.65, 0.21, 0, 0x9fb5bb); for (let i = 0; i < 14; i++) k.post(0.06, 0.07, 0.05, -0.52 + (i % 7) * 0.17, 0.04, i < 7 ? -0.1 : 0.12, [0xb9783a, 0x9a5b2c, 0xd2a45c][i % 3], 9); }, 25.65, 1.05, 13.2, -Math.PI / 2);
  f.computer(25.55, 1.05, 16.4, -Math.PI / 2);
  signs.picture('menu', x - 0.075, 2.75, 15.4, -Math.PI / 2, 4.6, 0.95, 190, (ink, w, h) => {
    ink.fillStyle = '#23302b'; ink.fillRect(0, 0, w, h); ink.textBaseline = 'middle'; ink.fillStyle = '#e8c56d'; ink.font = '700 40px Georgia, serif'; ink.fillText('Audrey’s Café', 24, 36);
    ink.font = '500 23px Helvetica, Arial'; ink.fillStyle = '#efeadd';
    [['Drip coffee', '3'], ['Latte', '5'], ['Cold brew', '5'], ['Chai', '5'], ['Bagel', '4'], ['Muffin', '4'], ['Fruit cup', '6'], ['Panini', '10'], ['Soup of the day', '7']].forEach(([a, p], i) => { const cx = 24 + Math.floor(i / 3) * w / 3, y = 84 + (i % 3) * 32; ink.fillText(a, cx, y); ink.fillText(p, cx + w / 3 - 70, y); });
  });
  for (let i = 0; i < 6; i++) { const z = 12.2 + i * 1.25; room.bar(dark, [25.3, 3.3, z], [25.3, SLAB, z], 0.012, false, false); f.make('shade', (k) => k.post(0.05, 0.19, 0.2, 0, 0, 0, 0x4f6f63, 18).post(0.16, 0.16, 0.01, 0, -0.005, 0, 0xffe6b8, 16), 25.3, 3.1, z); }
  // Tables, and a banquette against the light well.
  const table = (tx: number, tz: number, color: number, turn = 0): void => { f.roundTable(tx, tz, 0.85, 0xd8cdb8); for (const s of [0, 1]) { const a = turn + s * Math.PI; f.chair(tx - Math.sin(a) * 0.72, tz - Math.cos(a) * 0.72, a, color); } };
  for (const [tx, tz, turn] of [[19.4, 12.4, 0.2], [22.2, 11.6, 1.4], [19.2, 16.3, 1.7], [22.4, 15.1, 0.3], [20.2, 20, 1.1], [23.2, 19, 0.5], [22.4, 22.2, 1.5]] as const) table(tx, tz, turn > 1 ? 0x4f6f63 : yellow, turn);
  f.sofa(15.15, 21.6, Math.PI / 2, 5, 0x6d4a35); for (const z of [20.5, 22.4]) { f.roundTable(16.35, z, 0.7, 0xd8cdb8); f.chair(17.05, z, -Math.PI / 2, yellow); }
  f.bins(26.9, 23.5, Math.PI); f.plant(25.2, 23.1, 2.2); f.plant(15.2, 18.9, 1.8);
  // A planted shelf keeps the talk of the café out of the commons.
  room.box(oak, 21.2, x, 0, 1.1, CORE - 0.02, CORE + 0.38, true, true);
  for (let i = 0; i < 6; i++) f.plant(21.9 + i * 1.2, CORE + 0.18, 0.8 + (i % 3) * 0.16, 1.05, 0x6f5a42);
  room.wall(clear, [21.2, CORE + 0.18], [x, CORE + 0.18], 1.1, 2.2, 0.02, false);
  room.box(light, 14.56, 14.6, 3.3, 3.34, CORE + 0.2, 19.2); signs.text('Audrey’s Café', 21.4, 3.3, z1Sign, Math.PI, 0.5, { ink: '#2f4a40', weight: 700 });
}
const z1Sign = HALL.z1 - 0.012;

function eastCommons(room: Room, f: Library, signs: Signs, { clear, dark, light, white, oak }: Kit): void {
  // Rows of computers, back to back.
  for (const z of [-9.6, -5.4, -1.2, 3]) {
    room.box(oak, 19.7, 23.9, 0.71, 0.75, z - 0.75, z + 0.75); room.box(dark, 19.7, 23.9, 0.75, 1.12, z - 0.012, z + 0.012);
    for (const x of [19.85, 21.8, 23.75]) room.box(dark, x - 0.03, x + 0.03, 0, 0.71, z - 0.65, z + 0.65);
    room.solid(19.7, 23.9, 0, 0.75, z - 0.75, z + 0.75); room.ground(21.8, 0, z, 4.2, 1.5);
    for (let i = 0; i < 3; i++) for (const s of [-1, 1]) { const x = 20.4 + i * 1.4; f.computer(x, 0.75, z + s * 0.32, s > 0 ? Math.PI : 0); f.deskChair(x + (i - 1) * 0.06, z + s * 1.12, s > 0 ? Math.PI + (i - 1) * 0.3 : (1 - i) * 0.25, 0x36474d); }
  }
  // Group rooms behind glass.
  const from = -12.6, deep = 4.4, x0 = 25.2, x1 = HALL.x1;
  for (let i = 0; i < 4; i++) {
    const a = from + i * deep, b = a + deep, z = (a + b) / 2, door = b - 1.3;
    room.wall(clear, [x0, a], [x0, door], 0.1, 2.75, 0.03); room.box(dark, x0 - 0.05, x0 + 0.05, 2.75, 2.85, a, b); room.box(dark, x0 - 0.04, x0 + 0.04, 0, 0.1, a, door);
    for (const at of [a + 0.03, door, b - 0.03]) room.box(dark, x0 - 0.05, x0 + 0.05, 0, 2.75, at - 0.03, at + 0.03);
    room.box(white, x0, x1, 0, 2.85, b - 0.06, b + 0.06, true); room.box(white, x0, x1, 2.85, 2.92, a, b); room.box(light, x0 + 0.6, x1 - 0.6, 2.82, 2.85, z - 0.1, z + 0.1);
    f.table(27, z - 0.1, 0, 1.9, 0.95, 0xd9d5ca); for (const [cx, cz, yaw] of [[26.5, z - 0.95, 0], [27.5, z - 0.95, 0], [26.5, z + 0.75, Math.PI], [27.5, z + 0.75, Math.PI]]) f.chair(cx, cz, yaw, i % 2 ? 0xb9803c : 0x3d6a72);
    room.box(dark, x1 - 0.06, x1 - 0.02, 1.1, 1.9, z - 0.8, z + 0.6); f.notes(26.7, 0.74, z - 0.2, 0.3); if (i % 2) f.laptop(27.4, 0.74, z + 0.05, 0);
    signs.text(`Group study ${i + 1}`, x0 - 0.03, 2.2, a + 1.3, -Math.PI / 2, 0.2, { ink: '#22303a' });
  }
  // Against the core: printing, and a machine that lends textbooks.
  for (const z of [-6.4, -5.2]) f.printer(CORE + 0.36, z, Math.PI / 2);
  signs.text('Print and scan', CORE + 0.012, 2.3, -5.8, Math.PI / 2, 0.24, { ink: '#2a2521', weight: 700 });
  f.make('lender', (k) => { k.box(2.4, 2.1, 0.8, 0, 1.05, 0, 0x2f4d5c).box(1.7, 1.5, 0.02, -0.22, 1.2, 0.405, 0x10181d).box(0.32, 0.5, 0.02, 0.92, 1.35, 0.405, 0x4f7ea6); for (let r = 0; r < 4; r++) for (let c = 0; c < 9; c++) k.box(0.1, 0.24, 0.02, -0.96 + c * 0.18, 0.66 + r * 0.36, 0.42, [0xb5653c, 0x3f6f86, 0xc3a14a, 0x6c7f58][(r * 3 + c) % 4]); }, CORE + 0.42, 0, -1.6, Math.PI / 2);
  room.solid(CORE, CORE + 0.85, 0, 2.1, -2.8, -0.4); signs.text('Borrow a textbook, day or night', CORE + 0.012, 2.32, -1.6, Math.PI / 2, 0.2, { ink: '#2a2521', weight: 700 });
  // Places to wait between the core and the piers.
  f.sofa(12.2, 2.2, Math.PI, 3, 0x3f6a72); f.sofa(12.2, -0.6, 0, 3, 0x3f6a72); f.table(12.2, 0.8, 0, 1.2, 0.6, 0xa98455, 0x23262b, 0, 0.4); f.books(12.4, 0.4, 0.8, 0.4, 3); f.cup(11.9, 0.4, 0.7);
  f.whiteboard(12.4, -8.6, 0.25); f.roundTable(12, -6.2, 1.2, 0xa98455); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.4; f.chair(12 - Math.sin(a) * 0.95, -6.2 - Math.cos(a) * 0.95, a, 0x3d6a72); }
  signs.text('East Commons', 21.6, 3.3, HALL.z0 + 0.012, 0, 0.5, { ink: '#2f4f57', weight: 700 }); f.plant(24.4, 7.4, 2); f.bins(20.6, HALL.z0 + 0.3, 0);
}

function westCommons(room: Room, f: Library, stacks: Stacks, signs: Signs, { oak }: Kit): void {
  // A wall of reference books behind the long tables.
  for (const z of [-9.4, -3.9, 1.6]) stacks.range(HALL.x0 + 0.18, z, Math.PI / 2, 6, 0, undefined, 6, true, 0x9b7a50);
  room.box(oak, HALL.x0, HALL.x0 + 0.5, 2.25, 3.2, -12.2, 4.4); signs.text('Reference', HALL.x0 + 0.512, 2.72, -3.9, Math.PI / 2, 0.44, { ink: '#f6f1e4', weight: 700 });
  for (const z of [-9.2, -5.2, -1.2, 2.8]) {
    f.reading(-22.4, z, 0, 5.2);
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) f.chair(-24.35 + i * 1.3 + ((i * 7 + s) % 3) * 0.05, z + s * 0.92, s > 0 ? Math.PI : 0, 0x7a5638, 0, 0x5a4330);
  }
  for (const [x, z] of [[-23.2, -9.5], [-21.2, -4.9], [-24, -1.5], [-20.6, 3.1]]) { f.notes(x, 0.75, z, 0.2 + x); f.books(x + 0.5, 0.75, z + 0.1, z, 2); }
  // Soft seats beside the core.
  f.sofa(-12.2, -5.6, 0, 3, 0x8a5a34); f.sofa(-12.2, -2.8, Math.PI, 3, 0x8a5a34); f.table(-12.2, -4.2, 0, 1.2, 0.6, 0xa98455, 0x23262b, 0, 0.4); f.cup(-12.5, 0.4, -4.1, 0x4f6f63);
  f.lounge(-13.4, 2.2, 0.9, 0x5d6f64); f.lounge(-11.2, 2, -0.8, 0x5d6f64); f.roundTable(-12.3, 3.2, 0.6, 0xa98455, 0, 0.45); f.plant(-9.6, 5.6, 2.1); f.plant(-9.6, -7.2, 1.7);
  signs.text('West Commons', -CORE - 0.012, 2.9, -2, -Math.PI / 2, 0.5, { ink: '#2a2521', weight: 700 }); signs.text('Open day and night on weekdays', -CORE - 0.012, 2.45, -2, -Math.PI / 2, 0.18, { ink: '#2a2521' });
}

/** An exhibition on how the building came about, round the planted court. */
function gallery(room: Room, f: Library, signs: Signs, { white, oak, clear, dark, light }: Kit): void {
  const south = HALL.z1 - 0.06;
  room.box(white, -26.9, -15, 0.5, 3.7, south, HALL.z1);
  const drawing = poster(2000, 940, section); drawing.emissive.setHex(0xffffff); drawing.emissiveMap = drawing.map; drawing.emissiveIntensity = 0.12;
  room.board(drawing, -20.4, 2.15, south - 0.012, Math.PI, 5.75, 2.7);
  for (const [i, words] of ['1968|Ground is broken on the mesa|above the canyon.', '1970|The tower opens as|the Central Library.', '1993|Two floors are added under|the forum, round open courts.', '1995|The library takes the name|of Audrey and Theodor Geisel.'].entries()) signs.text(words, [-25.4, -16.2][i % 2], i < 2 ? 2.75 : 1.75, south - 0.012, Math.PI, 0.21, { ink: '#22303a', align: 'left' }, 2.35);
  // The tower as a model, floor by floor.
  const [mx, mz] = [-17, 9.9];
  room.box(white, mx - 0.85, mx + 0.85, 0, 0.86, mz - 0.85, mz + 0.85, true, true);
  f.make('tower model', (k) => {
    const s = 1 / 46;
    k.box(1.5, 0.02, 1.5, 0, 0.01, 0, 0x6f7f5a).box(76 * s, 0.035, 60 * s, 0.05, 0.035, 0, 0xd8cfbd);
    for (const [y, half, tall] of [[9, 16.7, 3.2], [13.1, 23.6, 3.2], [17.24, 30.4, 3], [21.25, 23.6, 3], [25.2, 16.7, 3.2]]) for (const [a, b] of [[half + 0.9, 12.6], [12.6, half + 0.9], [half * 0.78, half * 0.78]]) k.box(a * 2 * s, tall * s, b * 2 * s, 0, (y + 2 + tall / 2) * s, 0, 0x33434c).box((a + 0.9) * 2 * s, 0.8 * s, (b + 0.9) * 2 * s, 0, (y + 1.6) * s, 0, 0xd8cfbd).box((a + 0.9) * 2 * s, 0.7 * s, (b + 0.9) * 2 * s, 0, (y + 2 + tall + 0.35) * s, 0, 0xd8cfbd);
    k.box(17 * s, 33 * s, 17 * s, 0, 17.5 * s, 0, 0xcfc5b2);
    for (let side = 0; side < 4; side++) for (const at of PIERS) for (const [y, out, tall, lean] of [[4.5, 17, 7, 0], [13, 25.6, 17, 0.95]]) k.add(new THREE.BoxGeometry(1.1 * s, tall * s, 1.7 * s).rotateX(lean).translate(at * s, y * s + 0.02, out * s).rotateY(side * Math.PI / 2), 0xd8cfbd);
  }, mx, 0.86, mz);
  for (const [a, b] of [[[-0.8, -0.8], [0.8, -0.8]], [[0.8, -0.8], [0.8, 0.8]], [[0.8, 0.8], [-0.8, 0.8]], [[-0.8, 0.8], [-0.8, -0.8]]] as [Spot, Spot][]) room.wall(clear, [mx + a[0], mz + a[1]], [mx + b[0], mz + b[1]], 0.86, 1.95, 0.012, false);
  room.box(clear, mx - 0.8, mx + 0.8, 1.94, 1.95, mz - 0.8, mz + 0.8); signs.text('The tower, one to forty-six', mx + 0.86, 0.66, mz, Math.PI / 2, 0.1, { ink: '#22303a' });
  // Cases with open books.
  for (const x of [-17.2, -15.4]) for (const z of [16]) {
    room.box(oak, x - 0.32, x + 0.32, 0, 0.84, z - 0.9, z + 0.9, true, true); room.box(clear, x - 0.32, x + 0.32, 0.84, 1.16, z - 0.9, z + 0.9);
    for (const at of [-0.55, 0.05, 0.6]) { f.notes(x, 0.85, z + at, 1.57); f.books(x - 0.12, 0.85, z + at + 0.24, 0.2, 1); }
  }
  for (const [x, z] of [[-22.8, 22.4], [-20.4, 22.4], [-18, 22.4], [-17, 9.9], [-16.3, 16]]) { room.box(dark, x - 0.05, x + 0.05, 3.72, 3.92, z - 0.05, z + 0.05); room.round(light, x, 3.69, z, 0.09, 0.03, false, false); }
  // Felt panels in the outline of the tower, which also take the echo out of the room.
  for (const [i, z] of [6.8, 10.6, 14.4, 18.2, 22].entries()) hanging(signs, HALL.x0 + 0.014, 2.1, z, Math.PI / 2, i);
  for (const [i, z] of [6.6, 22.2].entries()) hanging(signs, HALL.x1 - 0.014, 2.3, z, -Math.PI / 2, i + 1);
  // Seats facing the court.
  for (const z of [12.6, 14.4, 16.2]) f.lounge(-18.3 + 0, z, -Math.PI / 2, 0x8a5a34);
  for (const x of [-23.4, -20.6]) f.lounge(x, 9.7, 0, 0x5d6f64);
  signs.text('Gallery', -16.4, 3.9, HALL.z1 - 0.012, Math.PI, 0.44, { ink: '#2a2521', weight: 700 });
  // The meet spot, as drawn on the plans of 1970.
  f.ring(-8.6, 12.7, 1.75, 0xa3552f); f.make('planter', (k) => k.post(0.5, 0.42, 0.55, 0, 0, 0, 0xb5ad9f, 24), -8.6, 0, 12.7); f.plant(-8.6, 12.7, 2.7, 0.2, 0x3b2d22);
  room.solidAt(-8.6, 0, 12.7, 0, 0.9, 0.6, 0.9);
  for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2; room.block(light, -8.6 + Math.sin(a) * 1.7, 3.3, 12.7 + Math.cos(a) * 1.7, a, 0.46, 0.05, 0.06, false, false); room.block(dark, -8.6 + Math.sin(a) * 1.7, 3.35, 12.7 + Math.cos(a) * 1.7, a, 0.46, 0.05, 0.1, false, false); }
  for (const a of [0.5, 2.6, 4.7]) room.bar(dark, [-8.6 + Math.sin(a) * 1.7, 3.4, 12.7 + Math.cos(a) * 1.7], [-8.6 + Math.sin(a) * 1.7, SLAB, 12.7 + Math.cos(a) * 1.7], 0.014, false, false);
  signs.text('Meet here', -8.6, 3.65, CORE + 0.012, 0, 0.3, { ink: '#2a2521' });
}

function hanging(signs: Signs, x: number, y: number, z: number, yaw: number, kind: number): void {
  const [ground, near, far] = [['#c98a4b', '#7c3f28', '#e9d3a8'], ['#4d7076', '#223c46', '#c7d3cc'], ['#a7a78a', '#51604b', '#e6e0c6']][kind % 3];
  signs.picture(`hanging ${kind % 3}`, x, y, z, yaw, 2.6, 2.4, 110, (ink, w, h) => {
    ink.fillStyle = ground; ink.fillRect(0, 0, w, h);
    ink.fillStyle = far; ink.beginPath(); ink.arc(w * [0.72, 0.3, 0.5][kind % 3], h * 0.3, h * 0.17, 0, 7); ink.fill();
    ink.fillStyle = near;
    for (const [i, half] of [0.2, 0.29, 0.4, 0.4, 0.29, 0.2].entries()) ink.fillRect(w * (0.5 - half), h * (0.26 + i * 0.085), w * half * 2, h * 0.055);
    ink.fillRect(w * 0.39, h * 0.76, w * 0.22, h * 0.24);
  });
}
