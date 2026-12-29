/** The lower corridor below the breezeway, the discussion classroom of the north wing, and the round south lobby. */
import * as THREE from 'three';
import { canvas, plain, poster, tiles } from '../finishes';
import type { Room } from '../room';
import { board, type Frame } from './frame';
import { HIGH, IN } from './lobby';
import { LOW, type Kit } from './parts';

type Spot = readonly [x: number, z: number];

/** From the front of hall 101, below the open breezeway, to a stair in the north wing. */
export function lowerCorridor(room: Room, kit: Kit, north: Frame): void {
  const foot = 12.85, a = 1.0, b = 4.2, top = LOW + 2.86, blue = plain(0x4d6a72, 0.9), lino = tiles(0x9aa39e, 0.6, 0x858e89, false, 0.4);
  const left: Spot[] = [[18.6, 3.75], [18.6, -3], north.at(a, foot)], right: Spot[] = [[22, 3.75], [22, -3], north.at(b, foot)];
  room.sheet(lino, [...left, ...[...right].reverse()], LOW); room.sheet(kit.white, [...left, ...[...right].reverse()], top, true);
  const line = ([[x0, z0], [x1, z1]]: readonly [Spot, Spot], w: number): void => { const l = Math.hypot(x1 - x0, z1 - z0); room.solidAt((x0 + x1) / 2, LOW - 0.3, (z0 + z1) / 2, Math.atan2(x1 - x0, z1 - z0), w, 0.3, l + 1.2, { walkableTop: true }); };
  line([[20.3, 4], [20.3, -3]], 3.6); line([[20.3, -3], north.at(2.6, foot)], 4);
  for (const side of [left, right]) for (let i = 0; i < 2; i++) { room.wall(kit.white, side[i], side[i + 1], LOW - 0.3, top, 0.12); room.wall(blue, side[i], side[i + 1], LOW, LOW + 1.3, 0.14, false); room.wall(kit.maroon, side[i], side[i + 1], LOW + 1.3, LOW + 1.35, 0.17, false); }
  for (const [x, z] of [left[1], right[1]]) { room.round(kit.white, x, LOW, z, 0.14, 2.86, false, false); room.round(blue, x, LOW, z, 0.155, 1.3, false, false); }
  // Pipes and lights below the ceiling.
  const run = (dx: number, y: number, m: THREE.Material, w: number): void => { const p: Spot[] = [[20.3 + dx, 3.7], [20.3 + dx, -3], north.at(2.6 + dx * 0.9, foot)]; for (let i = 0; i < 2; i++) room.bar(m, [p[i][0], y, p[i][1]], [p[i + 1][0], y, p[i + 1][1]], w, false, false); };
  run(-1.45, top - 0.12, kit.steel, 0.12); run(-1.28, top - 0.1, kit.maroon, 0.08); run(1.45, top - 0.1, kit.sage, 0.1);
  for (const [x, z, yaw] of [[20.3, 1.6, 0], [20.3, -1.6, 0], [21.8, -5.8, 0.51], [23.2, -8.8, 0.51]] as const) { room.block(kit.white, x, top - 0.07, z, yaw, 0.32, 0.07, 1.3, false, false); room.block(kit.lamp, x, top - 0.085, z, yaw, 0.26, 0.02, 1.22, false, false); }

  // Lockers on one side, prints on the other.
  for (let i = 0; i < 9; i++) kit.f.make('locker', (k) => { k.box(0.6, 1.85, 0.42, 0, 0.98, 0, 0x7d4a3a).box(0.6, 0.06, 0.38, 0, 0.03, 0, 0x24272b); for (const s of [-1, 1]) { k.box(0.285, 1.78, 0.012, s * 0.147, 0.98, 0.216, 0x8f5c4a).box(0.02, 0.1, 0.02, s * 0.04, 1.02, 0.23, 0xb9bfc2); for (const y of [1.66, 1.7, 1.74]) k.box(0.16, 0.012, 0.004, s * 0.147, y, 0.224, 0x24272b); } }, 18.88, LOW, 2.4 - i * 0.602, Math.PI / 2);
  room.solid(18.6, 19.1, LOW, LOW + 1.9, -2.75, 2.75);
  const waves = poster(1536, 384, (ink, w, h) => { for (let i = 0; i < 3; i++) { ink.fillStyle = ['#33504c', '#6a2f34', '#24405f'][i]; ink.fillRect(i * w / 3, 0, w / 3 - 24, h); ink.strokeStyle = '#efe4cf'; ink.lineWidth = 5; for (let k = 0; k < 9; k++) { ink.beginPath(); for (let x = 0; x <= 100; x++) { const u = x / 100, y = h / 2 + (k - 4) * 24 + Math.sin(u * Math.PI * 2 * (i + 1) + k * 0.35) * 34 * Math.sin(u * Math.PI); if (x) ink.lineTo(i * w / 3 + 40 + u * (w / 3 - 104), y); else ink.moveTo(i * w / 3 + 40, y); } ink.stroke(); } } });
  const [r0, r1] = [right[1], right[2]], lean = Math.atan2(-(r1[1] - r0[1]), r1[0] - r0[0]);
  room.board(waves, (r0[0] + r1[0]) / 2 - Math.sin(lean) * 0.12, LOW + 1.95, (r0[1] + r1[1]) / 2 - Math.cos(lean) * 0.12, lean + Math.PI, 4.2, 1.05);

  // Stair of the north wing, with a landing at the level of the lobby.
  const [sx, sz] = north.at(2.6, foot - 0.02), run2 = room.stairs(kit.floor, sx, LOW, sz, north.yaw + Math.PI, b - a, -LOW), head = foot - 0.02 - run2;
  north.floor(kit.floor, a, b, IN, head);
  for (const u of [a, b]) {
    north.cross(kit.sand, u, LOW, HIGH, IN + 0.1, foot + 0.06);
    const k = u === a ? 1 : -1, [x0, z0] = north.at(u + k * 0.18, foot), [x1, z1] = north.at(u + k * 0.18, head);
    room.bar(kit.steel, [x0, LOW + 0.95, z0], [x1, 0.95, z1], 0.05);
    for (const t of [0.04, 0.5, 0.96]) { const [x, z] = north.at(u + k * 0.18, foot + (head - foot) * t), [wx, wz] = north.at(u, foot + (head - foot) * t), y = LOW + 0.95 - LOW * t; room.bar(kit.steel, [x, y, z], [wx, y, wz], 0.025); }
  }
  north.box(kit.sand, a - 0.1, b + 0.1, top, HIGH, foot - 0.02, foot + 0.16, true);
  north.sheet(kit.white, a, b, IN, foot, HIGH, true);
  north.box(kit.lamp, 1.7, 3.5, HIGH - 0.05, HIGH - 0.02, 9.8, 10.1);
  const wall = poster(1024, 512, (ink, w, h) => {
    ink.fillStyle = '#5e2a2f'; ink.fillRect(0, 0, w, h); ink.fillStyle = '#e9dcc6'; ink.font = '700 128px "Helvetica Neue", Arial'; ink.fillText('101', 60, 190); ink.font = '56px "Helvetica Neue", Arial';
    ink.fillText('Lecture hall, front rows', 60, 280); ink.fillText('Lower level   ↓', 60, 360); ink.fillRect(60, 410, w - 120, 5);
  });
  north.board(wall, 2.6, 1.55, foot - 0.03, Math.PI, 2.2, 1.1);
}

/** Room 109: a discussion section of a dozen, seen from the lobby through a pane beside the door. */
export function classroom(room: Room, kit: Kit, north: Frame): void {
  const { f } = kit, u0 = 8, u1 = 18.4, v0 = IN + 0.2, v1 = 13.2, high = 3.1, blue = plain(0x4d6a72, 0.9);
  north.floor(kit.carpet, u0, u1, v0 - 0.2, v1); north.sheet(kit.grid, u0, u1, v0, v1, high, true);
  north.cross(kit.white, u0 - 0.1, 0, high, v0 - 0.1, v1); north.cross(blue, u1 + 0.1, 0, high, v0 - 0.1, v1);
  north.box(kit.white, u0 - 0.2, u1 + 0.2, 0, high, v1, v1 + 0.2, true); north.box(kit.white, u0 - 0.2, u1 + 0.2, high, HIGH, v0 - 0.02, v0, false);
  for (const v of [7.6, 9.6, 11.6]) for (const u of [10.6, 13.2, 15.8]) north.box(kit.lamp, u - 0.6, u + 0.6, high - 0.02, high - 0.005, v - 0.3, v + 0.3);

  // The front is the west wall: a whiteboard with a little working.
  const working = poster(1536, 512, (ink, w, h) => {
    ink.fillStyle = '#f5f6f4'; ink.fillRect(0, 0, w, h);
    const say = (text: string, x: number, y: number, color = '#24405f', size = 40): void => { ink.fillStyle = color; ink.font = `${size}px "Chalkboard SE", "Bradley Hand", "Comic Sans MS", cursive`; ink.fillText(text, x, y); };
    say('Section 4: Bayes’ rule', 40, 66, '#a8322c', 46); say('P(D) = 0.01', 40, 140); say('P(+|D) = 0.95', 40, 200); say('P(+|not D) = 0.05', 40, 260);
    say('P(+) = 0.95·0.01 + 0.05·0.99', 500, 140); say('= 0.0095 + 0.0495 = 0.059', 590, 200); say('P(D|+) = 0.0095 / 0.059', 500, 290); say('≈ 0.16', 640, 356, '#a8322c', 54); say('Why so small?', 1120, 300, '#2f6b45'); say('Most people do not', 1120, 370, '#2f6b45', 32); say('have D to begin with', 1120, 412, '#2f6b45', 32);
    ink.strokeStyle = '#a8322c'; ink.lineWidth = 4; ink.strokeRect(490, 312, 320, 62);
  });
  north.box(kit.steel, u0 - 0.01, u0 + 0.03, 0.85, 2.35, 7.2, 11.8); north.board(working, u0 + 0.04, 1.6, 9.5, Math.PI / 2, 4.5, 1.42); north.box(kit.steel, u0, u0 + 0.1, 0.84, 0.87, 7.2, 11.8);
  const facing = north.yaw - Math.PI / 2, people = [], picks = new Set([1, 2, 4, 7, 8, 10, 13]);
  for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) {
    const u = 11.4 + r * 1.62, v = 6.9 + k * 1.46, [x, z] = north.at(u, v), [cx, cz] = north.at(u + 0.62, v), i = r * 4 + k;
    f.table(x, z, facing, 1.3, 0.55, 0xc9b48c, 0x3a3f45); f.chair(cx, cz, facing, i % 3 ? 0x2f5a5e : 0x7d4a3a);
    if (!picks.has(i)) continue;
    people.push({ at: { u: cx, v: cz }, heading: facing, kind: 'studying' as const, seat: 0.45, pose: i % 2 ? 'laptop' as const : 'sit' as const });
    if (i % 2) f.laptop(...at3(north, u + 0.05, 0.745, v), facing); else f.books(...at3(north, u, 0.745, v + 0.3), facing, 2);
    if (i % 4 === 1) kit.bag(...north.at(u + 0.6, v + 0.45), facing);
  }
  room.people('section', people);
  const [tx, tz] = north.at(9.1, 8.3); room.people('assistant', [{ at: { u: tx, v: tz }, heading: north.yaw + Math.PI / 2 - 0.2, kind: 'studying', pose: 'point', look: { masculine: true, top: 0x8f5c4a } }]);
  const [dx, dz] = north.at(9.6, 12.2); f.table(dx, dz, north.yaw, 1.4, 0.65, 0xc9b48c, 0x3a3f45); f.laptop(dx, 0.74, dz, north.yaw + Math.PI);
  const seatAt = north.at(11.4 + 0.62, 6.9 + 1.46 * 3);
  room.seat(seatAt[0], 0, seatAt[1], facing, north.at(11.4 + 0.62, 6.9 + 1.46 * 3 + 1), 0.45, 'Join the section');
  for (const [v, c] of [[7.4, 0x7a3b36], [11.2, 0x33584a]] as const) north.board(poster(256, 360, (ink, w, h) => { ink.fillStyle = `#${c.toString(16)}`; ink.fillRect(0, 0, w, h); ink.fillStyle = '#efe4cf'; for (let i = 0; i < 9; i++) { ink.beginPath(); ink.arc(w / 2, h * 0.42, 14 + i * 12, i * 0.7, i * 0.7 + 4.2); ink.lineWidth = 5; ink.strokeStyle = '#efe4cf'; ink.stroke(); } ink.font = '700 30px "Helvetica Neue", Arial'; ink.textAlign = 'center'; ink.fillText(v < 9 ? 'Mathematics' : 'Statistics', w / 2, h - 40); }), u1 - 0.01, 1.75, v, -Math.PI / 2, 0.8, 1.12);
}
const at3 = (frame: Frame, u: number, y: number, v: number): [number, number, number] => { const [x, z] = frame.at(u, v); return [x, y, z]; };

/** Middle of the curved wall, its inner radius and the bearing of the door in it, in the room's axes. */
export const ROUND = { x: 23.5, z: 57.7, r: 14.62, from: Math.PI * 0.51, to: Math.PI * 0.98, door: Math.PI * 0.5805 } as const;
const HEAD = 4.3;

/** Quarter-round lobby behind the south door. A curved wall of oak leads round to the lecture halls. */
export function southLobby(room: Room, kit: Kit, seen: THREE.Material): void {
  const { f } = kit, { x, z, r, from, to, door } = ROUND, n = 10, west = 8.95, east = 22.9, top = 51.6;
  const on = (angle: number, radius: number): [number, number] => [x + Math.cos(angle) * radius, z + Math.sin(angle) * radius];
  const arc = Array.from({ length: n + 1 }, (_, i) => on(from + (to - from) * i / n, r));
  const ring: Spot[] = [[13.2, 45.3], [13.2, top], [east, top], [east, arc[0][1]], ...arc, [west, 45.3]];
  room.sheet(kit.floor, ring, 0); room.sheet(kit.white, ring, HEAD, true);
  room.solid(west - 0.6, east + 0.3, -0.3, 0, 45.2, 73, { walkableTop: true });
  for (const [a, b] of [[[13.2, 45.5], [13.2, top]], [[13.1, top], [east, top]], [[east, top], [east, 72.4]], [[west, 45.5], [west, 59]]] as const) { room.wall(kit.sand, a, b, 0, HEAD, 0.2); room.wall(kit.skirting, a, b, 0, 0.12, 0.23, false); }
  // Curved wall: plaster above, upright oak ribs below. The second piece holds the door.
  for (let i = 0; i < n; i++) {
    const a = arc[i], b = arc[i + 1], yaw = Math.atan2(-(b[1] - a[1]), b[0] - a[0]), l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (i !== 1) { room.wall(kit.sand, a, b, 0, HEAD, 0.2); for (let k = 0; k < 9; k++) { const t = (k + 0.5) / 9; room.block(kit.oak, a[0] + (b[0] - a[0]) * t, 0.1, a[1] + (b[1] - a[1]) * t, yaw, l / 9 * 0.55, 3.1, 0.3, false, false); } continue; }
    const mix = (t: number): Spot => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], edge = (l - 1.9) / 2 / l;
    room.wall(kit.sand, a, mix(edge), 0, HEAD, 0.2); room.wall(kit.sand, mix(1 - edge), b, 0, HEAD, 0.2); room.wall(kit.sand, mix(edge), mix(1 - edge), 2.4, HEAD, 0.2);
    room.wall(kit.maroon, mix(edge), mix(1 - edge), 2.3, 2.4, 0.24, false); for (const t of [edge, 0.5, 1 - edge]) { const p = mix(t); room.block(kit.maroon, p[0], 0, p[1], yaw, 0.09, 2.32, 0.24, false, false); }
    for (const t of [0.29, 0.71]) { const p = mix(t); board(room, seen, p[0], 1.2, p[1], Math.atan2(-Math.cos(door), -Math.sin(door)), 0.86, 2.2); room.block(kit.steel, p[0] - Math.cos(door) * 0.1, 1, p[1] - Math.sin(door) * 0.1, yaw, 0.7, 0.05, 0.03, false, false); }
    const p = mix(0.5); room.solidAt(p[0], 0, p[1], yaw, 2, 2.4, 0.2);
  }
  const inside = on(door, r - 0.14); board(room, kit.exit, inside[0], 2.6, inside[1], Math.atan2(-Math.cos(door), -Math.sin(door)), 0.42, 0.16);

  // Ceiling: rings of light round the middle, dropped below the plaster.
  const cx = 16.6, cz = 60.6;
  for (const [radius, y, m] of [[3.4, HEAD - 0.32, kit.oak], [3.28, HEAD - 0.34, kit.lamp], [2.1, HEAD - 0.55, kit.oak], [1.98, HEAD - 0.57, kit.lamp]] as const) {
    const ring3 = new THREE.Mesh(new THREE.TorusGeometry(radius, m === kit.lamp ? 0.05 : 0.09, 8, 56).rotateX(Math.PI / 2), m); ring3.position.set(cx, y, cz); room.group.add(ring3);
  }
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; room.bar(kit.steel, [cx + Math.cos(a) * 3.4, HEAD - 0.3, cz + Math.sin(a) * 3.4], [cx + Math.cos(a) * 3.4, HEAD, cz + Math.sin(a) * 3.4], 0.02, false, false); }
  for (const [px, pz] of [[11, 48], [11, 54], [20.5, 54.4], [20.8, 68.6]] as const) { room.round(kit.steel, px, HEAD - 0.05, pz, 0.44, 0.05, false, false); room.round(kit.lamp, px, HEAD - 0.07, pz, 0.36, 0.02, false, false); }

  // A round seat with a tree in the middle, set in a darker disc of floor.
  const disc = new THREE.Mesh(new THREE.CircleGeometry(4.1, 56).rotateX(-Math.PI / 2), kit.block); disc.position.set(cx, 0.006, cz); disc.receiveShadow = true; room.group.add(disc);
  f.make('island', (k) => { k.post(1.55, 1.5, 0.36, 0, 0, 0, 0x6b3a38, 40).post(1.62, 1.62, 0.08, 0, 0.36, 0, 0xa67c4e, 40).post(0.85, 0.75, 0.42, 0, 0.44, 0, 0x57483f, 32).post(0.78, 0.78, 0.02, 0, 0.84, 0, 0x33261b, 24); }, cx, 0, cz);
  room.solidAt(cx, 0, cz, 0, 2.6, 0.44, 2.6); f.plant(cx, cz, 2.6, 0.7, 0x57483f);
  const round = (a: number): Spot => [cx + Math.sin(a) * 1.3, cz + Math.cos(a) * 1.3];
  room.people('island', [0.5, 1.15, 3.6].map((a, i) => ({ at: { u: round(a)[0], v: round(a)[1] }, heading: a, kind: 'studying' as const, seat: 0.44, pose: (['sit', 'sitPhone', 'laptop'] as const)[i], chat: i < 2 })));
  const [mx, mz] = round(-1.4); room.seat(mx, 0, mz, -1.4, [cx - 2.2, cz + 0.4], 0.44);

  // Sofas follow the curve, each with a low table.
  for (const [i, turn] of [0.66, 0.76, 0.86].entries()) {
    const a = Math.PI * turn, [px, pz] = on(a, r - 0.85), yaw = Math.atan2(-Math.cos(a), -Math.sin(a)), [qx, qz] = on(a, r - 2);
    f.sofa(px, pz, yaw, 3, i === 1 ? 0x7d4a3a : 0x3f6466); f.roundTable(qx, qz, 0.7, 0xa67c4e, 0, 0.4);
    if (i === 1) { f.books(qx, 0.4, qz, 0.4, 2); room.seat(px, 0, pz, yaw, on(Math.PI * 0.79, r - 1.9), 0.42); continue; }
    room.people(`sofa_${i}`, [{ at: { u: px + Math.sin(yaw) * 0.08, v: pz + Math.cos(yaw) * 0.08 }, heading: yaw, kind: 'studying', seat: 0.42, pose: i ? 'laptop' : 'sitPhone' }]);
  }
  aboutPanel(room, 18.4, top + 0.12);

  machines(room, kit, east - 0.1, 60);
  f.bins(east - 0.42, 65.3, -Math.PI / 2);
  for (const [px, pz] of [[19.6, 56.2], [19.4, 65.2]] as const) { f.roundTable(px, pz, 0.8, 0xd8cdb8, 0, 1.05); for (const k of [-1, 1]) f.stool(px, pz + k * 0.72, 0, 0xa67c4e); }
  room.people('counter', [{ at: { u: 19.6, v: 55.48 }, heading: 0, kind: 'studying', seat: 0.76, pose: 'sitPhone' }]);
  // Building directory.
  room.board(poster(768, 1024, (ink, w, h) => {
    ink.fillStyle = '#24272b'; ink.fillRect(0, 0, w, h); ink.fillStyle = '#efe4cf'; ink.font = '700 84px "Helvetica Neue", Arial'; ink.fillText('Center Hall', 50, 120); ink.fillStyle = '#a8564f'; ink.fillRect(50, 160, w - 100, 8);
    [['101', 'Lecture hall'], ['105', 'Classroom'], ['109', 'Classroom'], ['113', 'Classroom'], ['115', 'Lecture hall'], ['119', 'Classroom'], ['212 214 216', 'Upstairs']].forEach(([a, b], i) => { ink.fillStyle = '#efe4cf'; ink.font = '700 50px "Helvetica Neue", Arial'; ink.fillText(a, 50, 260 + i * 96); ink.font = '44px "Helvetica Neue", Arial'; ink.fillStyle = '#b9b2a4'; ink.fillText(b, 400, 260 + i * 96); });
  }), 13.2 + 2.2, 1.75, top + 0.12, 0, 1.2, 1.6);
}

/** A long printed panel about the building, with its plan. */
function aboutPanel(room: Room, x: number, z: number): void {
  room.board(poster(1800, 700, (ink, w, h) => {
    ink.fillStyle = '#33504c'; ink.fillRect(0, 0, w, h);
    // North is up: one wing lies along Library Walk, the other runs east from the drum.
    ink.save(); ink.translate(1330, 130); ink.scale(5.4, 5.4); ink.fillStyle = '#8fa9a0'; ink.fillRect(-14, -14, 7, 112); ink.fillStyle = '#c9b48c';
    ink.fillRect(0, 21, 25, 46); ink.beginPath(); ink.arc(22, 7, 14, 0, 7); ink.arc(24, 78, 15, 0, 7); ink.fill(); ink.translate(19, -13); ink.rotate(-0.16); ink.fillRect(4, 0, 44, 22); ink.restore();
    ink.save(); ink.translate(1292, 560); ink.rotate(-Math.PI / 2); ink.fillStyle = '#1d2f2c'; ink.font = '700 28px "Helvetica Neue", Arial'; ink.fillText('Library Walk', 0, 0); ink.restore();
    ink.fillStyle = '#efe4cf'; ink.font = '700 96px "Helvetica Neue", Arial'; ink.fillText('Two wings and a drum', 70, 150);
    ink.font = '46px "Helvetica Neue", Arial';
    ['Lecture rooms fill both wings of the building.', 'They meet at a drum raised on columns.', 'Walk under it to get from Library Walk', 'to the courtyard at the back.'].forEach((line, i) => ink.fillText(line, 70, 270 + i * 72));
  }), x + 1.2, 1.75, z, 0, 4.1, 1.6);
}

/** Two vending machines side by side, facing west. */
function machines(room: Room, kit: Kit, x: number, z: number): void {
  const front = (title: string, base: string, cans: boolean): THREE.MeshStandardMaterial => plain(0x000000, 0.4, { emissive: 0xffffff, emissiveIntensity: 0.7, emissiveMap: canvas(384, 768, (ink, w, h) => {
    ink.fillStyle = base; ink.fillRect(0, 0, w, h); ink.fillStyle = '#10161c'; ink.fillRect(24, 96, 262, 560);
    for (let r = 0; r < 6; r++) { ink.fillStyle = '#e8edf0'; ink.fillRect(24, 96 + r * 93 + 84, 262, 5); for (let c = 0; c < 5; c++) { ink.fillStyle = ['#b8433a', '#d8a63a', '#3f7a56', '#2f5f97', '#d8d3c6', '#7d4a86'][(r * 3 + c * 2 + (cans ? 1 : 0)) % 6]; if (cans) ink.fillRect(38 + c * 50, 118 + r * 93, 30, 62); else ink.fillRect(32 + c * 50, 124 + r * 93, 42, 56); } }
    ink.fillStyle = '#ffffff'; ink.font = '700 54px "Helvetica Neue", Arial'; ink.fillText(title, 24, 70); ink.fillStyle = '#1a2026'; ink.fillRect(306, 230, 56, 90); ink.fillStyle = '#7fe0a4'; ink.fillRect(312, 240, 44, 22); ink.fillStyle = '#0c0f12'; ink.fillRect(24, 680, 262, 60);
  }) });
  for (const [k, title, base, cans] of [[-0.52, 'Snacks', '#6a2f34', false], [0.52, 'Drinks', '#2d5560', true]] as const) {
    kit.f.make('machine', (m) => m.box(0.98, 1.86, 0.82, 0, 0.96, 0, 0x24272b).box(0.9, 0.06, 0.7, 0, 0.03, 0, 0x17181b), x - 0.42, 0, z + k, -Math.PI / 2);
    room.board(front(title, base, cans), x - 0.835, 0.98, z + k, -Math.PI / 2, 0.9, 1.8); room.solid(x - 0.84, x, 0, 1.9, z + k - 0.5, z + k + 0.5);
  }
}
