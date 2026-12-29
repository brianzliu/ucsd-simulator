/** Levels 2 and 3: the plaza hall, the galleries, the ballroom, the lift, the lights that hang in the atrium. */
import * as THREE from 'three';
import { carpet, poster } from '../finishes';
import type { Sitter } from '../../world/campusLife/pastimes';
import { seededRandom } from '../../game/people/wardrobe';
import { bar, edge, F1, F2, F3, roof, type Build } from './kit';

export function buildUpper(b: Build): { second: Sitter[]; third: Sitter[] } {
  const second: Sitter[] = [], third: Sitter[] = [];
  mural(b); rings(b); hall(b, second); gallery(b, second); ballroom(b, second); lift(b); top(b, third);
  return { second, third };
}

/** Surf seen from above, in black, white and one blue: our own picture for the long wall over the west gallery. */
function mural({ room }: Build): void {
  room.board(poster(2048, 300, (c, w, h) => {
    const random = seededRandom('swell');
    c.fillStyle = '#17191c'; c.fillRect(0, 0, w, h);
    const line = (x: number, k: number): number => h * (0.12 + k * 0.085) + Math.sin(x / 190 + k * 0.55) * 34 + Math.sin(x / 71 + k * 1.7) * 9;
    for (let k = 0; k < 13; k++) for (let x = 0; x < w; x += 9) {
      const r = Math.max(0.6, 4.9 - Math.abs(k - 5 - Math.sin(x / 310) * 4) * 0.72);
      c.fillStyle = k === 4 && x > w * 0.42 && x < w * 0.78 ? '#4d9fb6' : '#e6e3da'; c.beginPath(); c.arc(x, line(x, k) + (random() - 0.5) * 2, r, 0, 7); c.fill();
    }
    c.fillStyle = '#e6e3da'; c.beginPath(); c.arc(w * 0.86, h * 0.4, h * 0.27, 0, 7); c.fill(); c.fillStyle = '#17191c'; for (let i = 0; i < 5; i++) c.fillRect(w * 0.8, h * (0.44 + i * 0.055), h, 3 + i * 1.7);
  }), 155.46, 8.35, 138.7, Math.PI / 2, 22.6, 3.3);
}

/** Rings of light at different heights, from the drive to the head of the stair. */
function rings({ room, m }: Build): void {
  const shapes = new Map<number, THREE.BufferGeometry>();
  for (const [x, z, y, d] of [[160.2, 129.4, 6.4, 2.6], [165.2, 131.6, 7.5, 1.7], [162.2, 134.4, 5.2, 1.4], [159.4, 137.8, 7.4, 2.1], [164.4, 138.6, 6.1, 2.6], [161.2, 142.4, 7.9, 1.5], [163.2, 146.6, 7, 2], [159.4, 156.6, 8.4, 2.6]] as const) {
    let ring = shapes.get(d);
    if (!ring) shapes.set(d, ring = new THREE.TorusGeometry(d / 2, 0.055, 8, 44).rotateX(Math.PI / 2));
    room.thing(ring, m.lamp, x, y, z, 0, 1, false);
    for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2 + x; room.bar(m.dark, [x + Math.sin(a) * d / 2, y, z + Math.cos(a) * d / 2], [x, Math.min(roof(z), y + 2.2), z], 0.012, false, false); }
    room.bar(m.dark, [x, y + 2.2, z], [x, roof(z), z], 0.016, false, false);
  }
}

function hall(b: Build, people: Sitter[]): void {
  const { room, m, f } = b, y = F2;
  // Lines of light across the high ceiling, and benches of timber under the scattered windows.
  for (let i = 0; i < 7; i++) room.box(m.slot, 139.4 + (i % 2) * 2.2, 150.4 + (i % 3) * 1.6, 9.77, 9.8, 153 + i * 2.5, 153.09 + i * 2.5);
  room.box(m.green, 137.72, 137.78, y, 9.8, 151.2, 170.4); room.box(m.trim, 137.78, 155, y, y + 0.12, 151.21, 151.24);
  for (const [z, label] of [[153.6, 'Restrooms'], [159, 'Price Center West  ›']] as const) { room.box(m.dark, 137.79, 137.83, y, y + 2.35, z, z + 1.9); f.sign(label, 137.84, y + 2.75, z + 0.95, Math.PI / 2, 0.36, '#f3f1e6'); }
  info(b, people);
  // Colour in the floor leads from the plaza doors to the galleries.
  for (const [x, z, w, d, yaw, c] of [[152.6, 165.2, 0.9, 7, 0.1, 0], [154.6, 158.4, 6.4, 0.9, 0.3, 1], [161, 154.4, 5, 0.8, 0.15, 0], [168.6, 157.8, 0.9, 5.4, 0.4, 1], [174.2, 150.6, 0.9, 6, -0.1, 0], [174, 138, 0.9, 5, 0.1, 1]] as const) room.block(c ? m.dark : m.teal, x, y, z, yaw, w, 0.006, d, false, false);
  for (const [x, z, yaw, c] of [[158.2, 166.8, Math.PI / 2, 0xa9685a], [161.4, 166.8, -Math.PI / 2, 0x56707c]] as const) f.sofa(x, z, yaw, 2, c, y); f.roundTable(159.8, 166.8, 0.8, 0xa08a6c, y, 0.42);
  people.push({ at: { u: 158.32, v: 166.5 }, heading: Math.PI / 2, kind: 'student', pose: 'sit', seat: 0.42, chat: true }, { at: { u: 161.28, v: 167.1 }, heading: -Math.PI / 2, kind: 'student', pose: 'sit', seat: 0.42, chat: true });
  for (const [x, z] of [[172.6, 158.2], [174.2, 165]] as const) b.cafe(x, z, y, 3, x);
  for (const [x, z, w, d] of [[142.4, 168.6, 5, 0.6], [142.6, 156.6, 0.7, 4.6]] as const) room.box(m.oak, x - w / 2, x + w / 2, y + 0.3, y + 0.45, z - d / 2, z + d / 2, true);
  for (const x of [140.6, 144.2]) room.box(m.dark, x, x + 0.1, y, y + 0.3, 168.4, 168.8);
  for (const [x, z] of [[139.2, 169.4], [146.6, 169.8], [139, 152.4]] as const) f.plant(x, z, 2.2, y, 0x3c4a50);
  people.push({ at: { u: 141.2, v: 168.5 }, heading: Math.PI, kind: 'student', pose: 'sitPhone', seat: 0.45 }, { at: { u: 143.4, v: 168.5 }, heading: Math.PI, kind: 'student', pose: 'sit', seat: 0.45 });
  // Wall of plain notices beside the Loft.
  const sheets = poster(1024, 512, (c, w, h) => {
    c.fillStyle = '#5a4a3a'; c.fillRect(0, 0, w, h);
    const random = seededRandom('notices'), words = ['Open mic', 'Chess night', 'Blood drive', 'Study jam', 'Hiking club', 'Film: 7 pm', 'Room wanted', 'Tutoring', 'Salsa class', 'Beach clean-up', 'Career fair', 'Choir'];
    words.forEach((word, i) => { const x = 24 + (i % 6) * 166, y0 = 26 + Math.floor(i / 6) * 240 + random() * 14; c.save(); c.translate(x + 70, y0 + 100); c.rotate((random() - 0.5) * 0.06); c.fillStyle = ['#ece7da', '#c9dbe0', '#e4c89a', '#d9a493', '#c4d0a4'][i % 5]; c.fillRect(-70, -100, 142, 200); c.fillStyle = '#26282b'; c.font = '700 23px Arial'; c.fillText(word, -60, -62); for (let k = 0; k < 6; k++) c.fillRect(-60, -40 + k * 17, 60 + random() * 58, 5); c.restore(); });
  });
  room.board(sheets, 161.9, y + 1.6, 170.58, Math.PI, 3.2, 1.6); room.box(m.dark, 160.24, 163.56, y + 0.74, y + 0.8, 170.52, 170.6);
}

/** The information desk, folded out of white panels, facing whoever comes in from the plaza. */
function info({ room, m, f }: Build, people: Sitter[]): void {
  const y = F2, [x, z] = [146.6, 160.6];
  for (const [u, v, yaw, w] of [[x, z + 1.6, 0, 5.2], [x + 2.6, z, Math.PI / 2, 3.4]] as const) { room.block(m.white, u, y, v, yaw, w, 1.08, 0.5, true); room.block(m.green, u, y + 1.08, v, yaw, w + 0.02, 0.05, 0.62); room.block(m.slot, u, y + 0.03, v, yaw, w - 0.1, 0.05, 0.54, false, false); }
  f.sign('ask here', x, y + 0.6, z + 1.86, 0, 0.8, '#8a9a5a', null, 0, 800);
  f.computer(x - 1.2, y + 0.98, z + 1.35, 0); f.computer(x + 0.7, y + 0.98, z + 1.35, 0); f.deskChair(x - 1.2, z + 0.5, 0, 0x2b2e33, y);
  people.push({ at: { u: x - 1.2, v: z + 0.52 }, heading: 0, kind: 'cafe', pose: 'laptop', seat: 0.45, look: { top: 0x6f8440, bag: null } }, { at: { u: x + 1, v: z + 0.6 }, heading: 0, kind: 'cafe', pose: 'talk', look: { top: 0x6f8440, bag: null }, chat: true }, { at: { u: x + 0.9, v: z + 2.7 }, heading: Math.PI, kind: 'visitor', pose: 'stand', look: { bag: 0x5b6470 }, chat: true });
  // A dropped green ceiling over the desk.
  room.box(m.green, x - 3.6, x + 3.8, 6.5, 6.7, z - 2.4, z + 2.8); for (let i = 0; i < 8; i++) room.round(m.lamp, x - 2.6 + (i % 4) * 1.8, 6.47, z - 1.2 + Math.floor(i / 4) * 2.6, 0.18, 0.04, false, false);
  for (const s of [-3, 3]) for (const v of [-2, 2.4]) room.bar(m.dark, [x + s, 6.7, z + v], [x + s, 9.8, z + v], 0.03, false, false);
}

function gallery(b: Build, people: Sitter[]): void {
  const { room, m, f } = b, y = F2;
  // Bar tables along the guard, looking into the atrium.
  for (const z of [130.6, 136, 141.4]) {
    const x = edge(z) + 1.5, yaw = Math.PI / 2 + 0.25; f.table(x - 0.6, z, yaw, 2.4, 0.5, 0xa08a6c, 0x2a2d31, y, 1.04);
    for (const k of [-0.7, 0, 0.7]) f.stool(x + 0.05 - k * 0.25, z + k * 0.97, 0, 0x3f6079, y);
  }
  people.push({ at: { u: edge(130.6) + 1.55, v: 130.6 }, heading: -Math.PI / 2, kind: 'studying', pose: 'laptop', seat: 0.76 }, { at: { u: edge(136) + 1.7, v: 135.3 }, heading: -Math.PI / 2, kind: 'student', pose: 'sit', seat: 0.76, chat: true }, { at: { u: edge(136) + 1.4, v: 136.7 }, heading: -Math.PI / 2, kind: 'student', pose: 'sit', seat: 0.76, chat: true });
  f.laptop(edge(130.6) + 0.95, y + 1.04, 130.6, -Math.PI / 2); room.seat(edge(141.4) + 1.55, y, 141.4, -Math.PI / 2, [edge(141.4) + 2.7, 141.4], 0.76, 'Sit over the atrium');
  // People at the guards read from the drive.
  people.push({ at: { u: 154.9, v: 129.2 }, heading: Math.PI / 2, kind: 'student', pose: 'talk', chat: true }, { at: { u: 154.5, v: 130.2 }, heading: 2.2, kind: 'student', pose: 'stand', chat: true, look: { bag: 0x3f5a4c } }, { at: { u: 156.4, v: 151.9 }, heading: Math.PI, kind: 'student', pose: 'stand' });
  // The centre behind the east gallery: a green wall with four glazed rooms.
  const front = 180.2;
  room.wall(m.green, [front, 129.4], [front, 157.9], 6.1, 7.3, 0.2, false); room.wall(m.white, [183.6, 129.4], [183.6, 158], y, 7.3); room.wall(m.white, [front, 129.4], [187.6, 129.4], y, 7.3); room.sheet(m.dark, [[front, 129.4], [183.6, 129.4], [183.6, 158], [front, 158]], y + 0.012);
  for (let i = 0; i < 5; i++) {
    const z = 129.4 + i * 5.7, solid = i === 4; if (!solid) room.wall(m.green, [front, z], [front, z + 1.1], y, 6.1);
    room.wall(m.white, [front, z], [183.6, z], y, 7.3, 0.14); room.wall(m.glass, [front, z + 1.1], [front, z + 5.7], y, 6.1, 0.02);
    for (const u of [1.1, 2.2, 4, 5.68]) room.bar(m.frame, [front, y, z + u], [front, 6.1, z + u], 0.06, true, false);
    f.table(182, z + 2.6, Math.PI / 2, 1.8, 0.8, 0xa08a6c, 0x9da2a5, y); f.computer(181.9, y + 0.74, z + 2.6, -Math.PI / 2); f.deskChair(182.9, z + 2.6, -Math.PI / 2, 0x2b2e33, y); f.bookcase(183.3, z + 4.4, -Math.PI / 2, 1.8, 2.1, false, y);
    room.box(m.cool, 181.4, 182.6, 7.24, 7.3, z + 2.5, z + 2.7);
    if (i % 3 === 0) people.push({ at: { u: 182.85, v: z + 2.6 }, heading: -Math.PI / 2, kind: 'studying', pose: 'laptop', seat: 0.45 });
  }
  f.sign('cross-cultural center', front - 0.12, 6.7, 143.6, -Math.PI / 2, 0.8, '#f4f5ea', null, 0, 800);
  for (const [z, c] of [[133.4, 0x94604d], [147.8, 0x4a6070]] as const) { f.sofa(178.9, z, -Math.PI / 2, 3, c, y); f.roundTable(177.4, z, 0.8, 0xa08a6c, y, 0.42); }
  people.push({ at: { u: 178.78, v: 148.4 }, heading: -Math.PI / 2, kind: 'student', pose: 'laptop', seat: 0.42 });
  // Corner by the glass over the drive.
  f.sofa(183.6, 125.2, 0, 3, 0x567378, y); f.sofa(180.6, 126.8, Math.PI / 2, 1, 0x94604d, y); f.roundTable(183.4, 126.9, 0.9, 0xa08a6c, y, 0.42); f.plant(186.6, 124.4, 1.8, y); f.plant(177.6, 124.2, 1.8, y);
  people.push({ at: { u: 184.1, v: 125.35 }, heading: 0, kind: 'student', pose: 'sitPhone', seat: 0.42 });
  for (const z of [128.6, 133.6, 138.6, 143.6, 148.6, 153.6]) for (const x of [174.6, 178.4]) if (z < 157) room.box(m.slot, x - 0.05, x + 0.05, z < 126.4 ? 5.74 : 7.27, 7.3, z - 1.1, z + 1.1);
  for (const [x, z] of [[164, 165.4], [168, 165.4], [172, 165.4], [164, 168.4], [168, 168.4], [172, 168.4], [153.8, 126], [153.8, 131], [153.8, 136], [153.8, 141], [153.8, 146]] as const) room.round(m.lamp, x, x < 155 ? 6.52 : 7.27, z, 0.24, 0.035, false, false);
}

function ballroom(b: Build, people: Sitter[]): void {
  const { room, m, f } = b, y = F2, seats = 0x3a4a5c;
  room.sheet(carpet(0x4a4650, 0xa88a55), [[137.6, 123.8], [152.1, 123.8], [152.1, 151], [137.6, 151]], y + 0.004);
  // A stage at the north end with a plain screen, and rows for a talk.
  room.box(m.stage, 139.4, 150.4, y, y + 0.5, 124, 128, 'walk'); room.box(m.black, 138.2, 151.6, y, 8.7, 123.84, 123.9); room.box(m.steel, 142, 147.8, y + 1.5, y + 4.8, 124.05, 124.12);
  room.board(poster(1024, 576, (c, w, h) => { c.fillStyle = '#1f3d52'; c.fillRect(0, 0, w, h); c.fillStyle = '#f0ece0'; c.font = `700 92px "Helvetica Neue", Arial`; c.fillText('Welcome back', 80, 250); c.font = `400 44px "Helvetica Neue", Arial`; c.fillText('Doors 6:30   Talk 7:00', 82, 330); c.fillStyle = '#4f9c90'; c.fillRect(82, 380, 300, 10); }, 0.85), 144.9, y + 3.15, 124.14, 0, 5.6, 3.15);
  f.make('lectern', (k) => k.box(0.6, 1.1, 0.45, 0, 0.55, 0, 0x6d4f35).box(0.68, 0.04, 0.5, 0, 1.13, 0, 0x54402c, 0.2), 140.6, y + 0.5, 126.4);
  for (let r = 0; r < 9; r++) for (let c = 0; c < 10; c++) if (c !== 4 && c !== 5 || r > 20) f.chair(139.6 + c * 1.02 + (c > 4 ? 0.8 : 0), 131.6 + r * 1.35, Math.PI, seats, y, 0x7c7f82);
  for (const x of [141.4, 145, 148.6]) for (const z of [130, 137, 144]) { room.box(m.oak, x - 1.4, x + 1.4, 8, 8.12, z - 2.4, z + 2.4); room.box(m.lamp, x - 1.2, x + 1.2, 7.96, 8, z - 0.06, z + 0.06); room.box(m.lamp, x - 0.06, x + 0.06, 7.96, 8, z - 2.2, z + 2.2); for (const s of [-1, 1]) room.bar(m.dark, [x + s, 8.1, z], [x + s, 8.8, z], 0.02, false, false); }
  for (let z = 131; z < 150; z += 3.4) room.box(m.oak, 137.72, 137.8, y + 0.9, y + 3.6, z, z + 2.8);
  for (const [z, w] of [[131, 2.4], [143, 2.4]] as const) { room.box(m.trim, 152.05, 152.36, y, y + 2.55, z - 0.08, z); room.box(m.trim, 152.05, 152.36, y, y + 2.55, z + w, z + w + 0.08); }
  f.sign('ballroom', 152.33, y + 1.7, 138.2, Math.PI / 2, 0.7, '#f4f5ea', null, 0, 800);
  people.push({ at: { u: 141.4, v: 127 }, heading: 0.3, kind: 'student', pose: 'talk', look: { mature: true } }, { at: { u: 147.96, v: 134.3 }, heading: Math.PI, kind: 'student', pose: 'sit', seat: 0.45 }, { at: { u: 141.64, v: 135.65 }, heading: Math.PI, kind: 'student', pose: 'laptop', seat: 0.45 });
  room.seat(148.5, y, 142.4, Math.PI, [152, 144.2], 0.45, 'Take a seat in the ballroom');
}

function lift({ room, m, f }: Build): void {
  const [x0, x1, z0, z1] = [166.6, 169.4, 160.7, 163.3], mid = 168;
  room.box(m.red, x0, x1, F1, 10.5, z0, z1, true);
  [F1, F2, F3].forEach((y, i) => {
    room.box(m.frame, mid - 0.75, mid + 0.75, y, y + 2.3, z1, z1 + 0.04); for (const s of [-1, 1]) room.box(m.steel, mid + s * 0.33 - 0.31, mid + s * 0.33 + 0.31, y + 0.02, y + 2.18, z1 + 0.03, z1 + 0.07);
    room.box(m.lamp, mid + 0.95, mid + 1.03, y + 1.1, y + 1.18, z1, z1 + 0.03); f.sign(`${i + 1}`, mid - 1.06, y + 1.75, z1 + 0.04, 0, 0.62, '#f3e6da', null, 0, 800);
    const next = [F2, F3, F1][i]; room.lift(`Take the lift to level ${[2, 3, 1][i]}`, [mid, y, z1 + 0.8], [mid, next, z1 + 1.4], 0);
  });
}

function top(b: Build, people: Sitter[]): void {
  const { room, m, f } = b, y = F3;
  // Offices behind the gallery: doors and frosted windows in the green wall.
  const lean = Math.atan2(-29.5, bar(163.5) - bar(134));
  for (let i = 0; i < 5; i++) { const z = 137.6 + i * 5.2, x = bar(z) + 3.04; room.block(m.dark, x, y, z, lean, 1, 2.2, 0.1, false, false); room.block(m.cool, x - 0.68, y + 0.95, z + 2.02, lean, 2, 1.2, 0.08, false, false); room.block(m.frame, x - 0.68, y + 0.9, z + 2.02, lean, 2.1, 0.05, 0.12, false, false); }
  for (let z = 137; z < 163; z += 4) room.round(m.lamp, bar(z) + 1.6, 10.47, z, 0.22, 0.035, false, false);
  for (const x of [163.6, 168, 172.4]) for (const z of [165.6, 168.8]) b.pendant(m.warm, x, 9.75, z, 10.5, 0.4, 0.26);
  // The quiet end: armchairs that look back down the length of the atrium, and south over the plaza.
  f.sofa(157.6, 165, Math.PI, 1, 0x4a6070, y); f.sofa(159.4, 165.2, Math.PI, 1, 0x94604d, y); f.sofa(157.4, 169.4, 0, 3, 0x70765c, y); f.roundTable(158.5, 166.6, 0.7, 0xa08a6c, y, 0.42); f.plant(155.9, 164.3, 1.6, y); f.bookcase(163.2, 170.4, Math.PI, 3.6, 2.1, false, y); f.bookcase(172, 170.4, Math.PI, 2.7, 1.42, false, y);
  f.table(171.6, 166.2, 0, 2.2, 1, 0xa08a6c, 0x2a2d31, y); for (const s of [-0.55, 0.55]) { f.chair(171.6 + s, 165.44, 0, 0xcfcfc9, y); f.chair(171.6 + s, 166.98, Math.PI, 0xcfcfc9, y); }
  f.laptop(171.05, y + 0.74, 165.95, 0); f.books(172.3, y + 0.74, 166.4, 0.4, 4);
  people.push({ at: { u: 171.05, v: 165.44 }, heading: 0, kind: 'studying', pose: 'laptop', seat: 0.45 }, { at: { u: 172.15, v: 166.98 }, heading: Math.PI, kind: 'studying', pose: 'sit', seat: 0.45 }, { at: { u: 159.4, v: 165.08 }, heading: Math.PI, kind: 'student', pose: 'sitPhone', seat: 0.42 }, { at: { u: bar(141) + 0.5, v: 141 }, heading: -Math.PI / 2, kind: 'student', pose: 'phone' }, { at: { u: bar(150) + 0.5, v: 150 }, heading: -Math.PI / 2, kind: 'student', pose: 'talk' });
  // Contours of the canyons north of the campus, drawn from sums of waves.
  room.board(poster(1024, 384, (c, w, h) => {
    c.fillStyle = '#d8cfba'; c.fillRect(0, 0, w, h);
    const ground = (x: number, v: number): number => Math.sin(x / 130) + Math.sin(v / 74 + x / 210) * 0.9 + Math.sin(x / 57 - v / 90) * 0.45;
    for (let x = 0; x < w; x += 2) for (let v = 0; v < h; v += 2) { const g = ground(x, v) * 5, near = Math.abs(g - Math.round(g)); if (near < 0.09) { c.fillStyle = Math.round(g) % 5 ? '#8b7a5e' : '#4a5a50'; c.fillRect(x, v, 2, 2); } else if (g < -6.4) { c.fillStyle = '#a9bdb6'; c.fillRect(x, v, 2, 2); } }
  }), 169.4, y + 1.45, 163.62, 0, 4.4, 1.65);
  room.seat(157.6, y, 165, Math.PI, [158.6, 164.1], 0.42, 'Look down the atrium');
}
