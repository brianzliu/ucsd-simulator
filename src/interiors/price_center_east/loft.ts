/** The Loft: a small club for music and talks, black overhead and warm below, with a glazed corner over the seating steps. */
import * as THREE from 'three';
import { Company, type Sitter } from '../../world/campusLife/pastimes';
import { poster } from '../finishes';
import { F2, type Build, type P } from './kit';
import { slant } from './shell';

const HIGH = 7.9;
export function buildLoft(b: Build): Sitter[] {
  const { room, m, f } = b, y = F2, people: Sitter[] = [], wood = 0x8a623f;
  const wall = (a: P, c: P, y0 = y, y1 = HIGH, material: THREE.Material = m.dark): void => room.wall(material, a, c, y0, y1);
  room.sheet(m.oak, [[159.6, 170.6], [slant(170.6), 170.6], [slant(198.4), 198.4], [155.4, 198.4], [155.4, 180.3], [156.3, 180.3]], y);
  room.sheet(m.black, [[159.6, 170.6], [slant(170.6), 170.6], [slant(198.4), 198.4], [155.4, 198.4], [155.4, 180.3], [156.3, 180.3]], HIGH, true);
  room.solid(150, 182, y - 0.4, y, 170.9, 200, { walkableTop: true });
  wall([159.6, 170.6], [156.3, 180.4], y, HIGH, m.red); wall([156.4, 180.3], [155.3, 180.3]); wall([slant(170.6), 170.6], [slant(198.4), 198.4], y, HIGH, m.red); wall([161.9, 198.4], [slant(198.4), 198.4]);
  wall([155.45, 180.3], [155.45, 198.4], 6.4, HIGH, m.black); wall([155.4, 198.35], [161.9, 198.35], 6.4, HIGH, m.black); wall([159.6, 170.95], [165.4, 170.95]); wall([168.2, 170.95], [slant(170.9), 170.95]); room.wall(m.dark, [165.4, 170.95], [168.2, 170.95], 6.1, HIGH, 0.2, false);
  // Entrance: a dark frame with lit letters, seen from the hall.
  for (const x of [165.35, 168.25]) room.box(m.black, x - 0.09, x + 0.09, y, 6.15, 170.5, 171.1); room.box(m.black, 165.2, 168.4, 6.05, 6.2, 170.5, 171.1);
  f.sign('the loft', 166.8, 6.68, 170.57, Math.PI, 0.82, '#ffcf96', null, 1.3, 800);

  // Stage across the narrow south-east corner, with curtain, speakers, piano and microphones.
  const [sx, sz, turn] = [165.4, 194.6, Math.PI + 0.12];
  room.box(m.stage, 162, 169.6, y, y + 0.36, 191.8, 198.2, 'walk');
  const drape = m.red.clone(); drape.color.setHex(0x5c1f24);
  for (let x = 162.2; x < 169; x += 0.34) room.round(drape, x, y + 0.36, 197.9, 0.3, 3.8, false, false);
  f.make('piano', (k) => k.box(1.5, 1.2, 0.55, 0, 0.6, -0.25, 0x1a1512).box(1.4, 0.06, 0.32, 0, 0.74, 0.15, 0x1a1512).box(1.3, 0.02, 0.2, 0, 0.775, 0.18, 0xeae6da).box(0.9, 0.05, 0.35, 0, 0.47, 0.75, 0x1a1512).box(0.05, 0.47, 0.05, -0.38, 0.235, 0.75, 0x1a1512).box(0.05, 0.47, 0.05, 0.38, 0.235, 0.75, 0x1a1512), 168, y + 0.36, 196, -Math.PI / 2 + 0.3);
  for (const x of [162.6, 168.4]) { f.make('speaker', (k) => k.box(0.5, 1.4, 0.45, 0, 0.7, 0, 0x141517).post(0.17, 0.17, 0.02, 0, 0, 0, 0x2b2d30), x, y + 0.36, 192.4, Math.PI); f.make('monitor', (k) => k.box(0.6, 0.32, 0.4, 0, 0.16, 0, 0x141517, -0.3), x + (x < 165 ? 1.4 : -1.4), y + 0.36, 192.2); }
  const stand = (x: number, z: number): void => f.make('microphone', (k) => k.post(0.12, 0.13, 0.02, 0, 0, 0, 0x202225, 14).post(0.012, 0.012, 1.36, 0, 0, 0, 0x202225).tube([[0, 1.36, 0], [0, 1.44, 0.16]], 0.022, 0x2f3236, 2, 6, true), x, y + 0.36, z, 0);
  stand(sx, sz - 0.5); stand(sx + 1.6, sz + 0.2);
  room.round(m.dark, sx - 1.3, y + 0.36, sz + 0.5, 0.36, 0.62, true); f.make('guitar', (k) => k.box(0.34, 0.12, 0.44, 0, 0, 0, 0xa8713c).box(0.05, 0.05, 0.72, 0, 0.03, 0.55, 0x4a3122).post(0.05, 0.05, 0.01, 0, 0.06, 0.02, 0x201510, 12), sx - 1.3, y + 1.32, sz + 0.14, Math.PI / 2 + 0.35);
  room.scene(new Company('loft_players', room.field(y + 0.36), [
    { at: { u: sx, v: sz }, heading: turn, kind: 'cafe', pose: 'talk', look: { top: 0x7d2f35, bag: null } }, { at: { u: sx - 1.3, v: sz + 0.5 }, heading: turn - 0.2, kind: 'cafe', pose: 'laptop', seat: 0.62, look: { top: 0x2b2c30, bag: null } }, { at: { u: 167.35, v: 196.2 }, heading: Math.PI / 2 + 0.3, kind: 'cafe', pose: 'laptop', seat: 0.5, look: { top: 0xe8e4da, bag: null } },
  ], 260));
  // Lamps on two trusses.
  for (const z of [186, 191]) {
    for (const [dy, dz] of [[0, -0.15], [0, 0.15], [0.28, 0]]) room.bar(m.steel, [156, 7.1 + dy, z + dz], [slant(z) - 0.2, 7.1 + dy, z + dz], 0.04, false, false);
    for (let x = 156.6; x < slant(z) - 0.8; x += 1.3) { room.bar(m.steel, [x, 7.1, z - 0.15], [x + 0.65, 7.38, z], 0.02, false, false); room.bar(m.steel, [x + 0.65, 7.38, z], [x + 1.3, 7.1, z + 0.15], 0.02, false, false); }
    for (let i = 0; i < 6; i++) { const x = 158.6 + i * 1.9; if (x > slant(z) - 0.6) break; f.make('spotlight', (k) => k.add(new THREE.CylinderGeometry(0.1, 0.13, 0.32, 12).rotateX(0.8), 0x141517).box(0.03, 0.2, 0.03, 0, 0.2, 0, 0x141517), x, 6.8, z, 0); room.round(i % 2 ? m.warm : m.lamp, x, 6.66, z + 0.11, 0.14, 0.03, false, false); }
  }
  // Bar along the west wall by the entrance: bottles against copper light, taps, stools.
  f.counter(171.6, 176, Math.PI + 1.24, 6.4, 0x3a2a20, 0x9c8a6c, y, 1.08, 0.75);
  const across = (k: number, out: number): P => [171.6 + Math.cos(1.24) * k * -1 - Math.sin(1.24) * -out, 176 + Math.sin(1.24) * k + Math.cos(1.24) * out];
  for (let k = -2.6; k <= 2.7; k += 0.87) { const [x, z] = [171.6 - 0.82 * Math.sin(1.24) + k * -0.32, 176 - 0.27 + k * 0.945]; f.stool(x - 0.1, z, 0, wood, y); }
  const shelf = slant(176) - 0.36, lean = Math.atan2(-27.1, -9.1);
  for (const h of [1.15, 1.6, 2.05]) { room.block(m.oak, shelf - 0.02, y + h, 176, lean, 5.6, 0.04, 0.32, false, false); room.block(m.warm, shelf + 0.14, y + h + 0.04, 176, lean, 5.5, 0.03, 0.02, false, false); for (let k = 0; k < 22; k++) { const t = -2.6 + k * 0.247; f.make(`bottle${(k * 7 + h * 20 | 0) % 5}`, (kit) => kit.post(0.035, 0.035, 0.2, 0, 0, 0, [0x3f6b4a, 0x9c6a2f, 0xc9c4b2, 0x5c2a2a, 0x3c5a78][(k * 7 + h * 20 | 0) % 5], 8).post(0.012, 0.026, 0.09, 0, 0.2, 0, 0x1e1e20, 8), shelf - 0.02 - t * 0.318, y + h + 0.04, 176 + t * 0.948); } }
  room.solidAt(shelf, y, 176, lean, 5.8, 2.3, 0.4); f.sign('coffee   wine   small plates', shelf + 0.2, y + 2.62, 176, -Math.PI / 2 - 0.324, 0.34, '#e9d9be');
  { const [x, z] = across(0, 0); people.push({ at: { u: x + 1.1, v: z + 0.4 }, heading: -Math.PI / 2, kind: 'cafe', pose: 'work', look: { top: 0x24262a, bag: null } }); }
  people.push({ at: { u: 170.82, v: 175.75 }, heading: Math.PI / 2, kind: 'student', pose: 'sit', seat: 0.76, chat: true }, { at: { u: 170.52, v: 176.55 }, heading: Math.PI / 2, kind: 'student', pose: 'sit', seat: 0.76, chat: true });
  for (let k = -1; k <= 1; k++) b.pendant(m.warm, 171.2 - k * 0.65, y + 2.1, 176 + k * 1.9, HIGH, 0.34, 0.3);

  // Small round tables with a lamp on each, facing the stage, and high ones at the glass.
  const tables = [[158.6, 184.2], [161.9, 183.4], [165.2, 184], [168.4, 182.8], [160.2, 187.4], [163.6, 187.8], [166.8, 187], [158.2, 194.6], [163.2, 180.2], [160.2, 180], [166.6, 180.4], [157.9, 190.8]] as const;
  tables.forEach(([x, z], i) => {
    f.roundTable(x, z, 0.75, 0x4a3426, y); f.make('candle', (k) => k.post(0.05, 0.045, 0.09, 0, 0, 0, 0xf0c48a, 10), x + 0.15, y + 0.74, z); room.round(m.warm, x + 0.15, y + 0.79, z, 0.06, 0.06, false, false); f.cup(x - 0.15, y + 0.74, z + 0.08);
    for (const s of [-1, 1]) f.chair(x + s * 0.62, z - 0.22, s * -0.5, 0x5d2b2a, y, 0x2a2d31);
    if (i % 3 === 0) people.push({ at: { u: x - 0.62, v: z - 0.22 }, heading: 0.5, kind: 'student', pose: i % 3 === 1 ? 'sitPhone' : 'sit', seat: 0.45, chat: i % 2 === 0 });
    if (i % 3 === 0 || i === 4) people.push({ at: { u: x + 0.62, v: z - 0.22 }, heading: -0.5, kind: 'student', pose: 'sit', seat: 0.45, chat: i % 2 === 0 });
    b.pendant(m.warm, x, y + 2.5, z, HIGH, 0.3, 0.24);
  });
  room.seat(168.4 - 0.62, y, 182.58, 0.5, [166.8, 181.6], 0.45, 'Sit down for the music');
  // A dark rug joins the tables.
  room.sheet(new THREE.MeshStandardMaterial({ color: 0x4a3230, roughness: 1 }), [[157.6, 181.4], [171.2, 181.4], [169.6, 189.4], [157.6, 189.4]], y + 0.012);
  // Benches along the red wall, with records above.
  f.sofa(159.5, 173.4, Math.PI / 2 - 0.325, 3, 0x6b4a38, y); f.sofa(158.4, 176.8, Math.PI / 2 - 0.325, 2, 0x6b4a38, y);
  for (let i = 0; i < 6; i++) { const z = 172.4 + i * 1.15; room.block(i % 3 === 1 ? m.ochre : i % 3 ? m.teal : m.white, 159.72 - (z - 170.6) * 0.336, y + 1.7 + (i % 2) * 0.5, z, Math.PI / 2 - 0.325, 0.5, 0.5, 0.03, false, false); }
  // Bills for past nights, between the bar and the stage.
  room.board(poster(1024, 384, (c, w, h) => {
    const nights = [['Tide Pool', 'surf rock', '#c9b48a', '#23404c'], ['Late Lab', 'electronic', '#2b2c3d', '#d98f6a'], ['Mesa Trio', 'jazz', '#8c3f35', '#f0e2c4'], ['Open Mic', 'every Tuesday', '#d9d2c0', '#33423a'], ['Fog Signal', 'folk', '#4c6a62', '#efe6cf']];
    nights.forEach(([name, kind, back, ink], i) => {
      const x = i * w / 5 + 8, pw = w / 5 - 16;
      c.fillStyle = back; c.fillRect(x, 0, pw, h); c.fillStyle = ink; c.font = '800 34px "Helvetica Neue", Arial'; c.fillText(name, x + 14, 52); c.font = '400 20px "Helvetica Neue", Arial'; c.fillText(kind, x + 14, 82);
      for (let k = 0; k < 9; k++) { c.beginPath(); if (i % 2) c.arc(x + pw / 2, h * 0.62, 12 + k * 9, 0, Math.PI * (0.6 + i * 0.3)); else c.rect(x + 16 + k * 17, h * 0.9 - (k * 53 % 7 + 2) * 20, 10, (k * 53 % 7 + 2) * 20); c.lineWidth = 4; c.strokeStyle = ink; if (i % 2) c.stroke(); else c.fill(); }
    });
  }), slant(185.6) - 0.13, y + 2, 185.6, -Math.PI / 2 - 0.324, 5, 1.88);
  for (const [x, z] of [[163.2, 172.2], [156.6, 197]] as const) f.plant(x, z, 1.8, y, 0x2a2d31);
  return people;
}
