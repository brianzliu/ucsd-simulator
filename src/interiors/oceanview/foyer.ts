/** The way in: a tall hall with a turning stair and glass floats, and the study on the half landing. */
import * as THREE from 'three';
import type { Sitter } from '../../world/campusLife/pastimes';
import { seededRandom } from '../../game/people/wardrobe';
import { plain, poster } from '../finishes';
import { notices } from '../sixth_dining/graphics';
import { chart, SERIF } from './graphics';
import { NAVY, OCHRE, SAGE, TOP, WELL, type Fit } from './shell';
import { DINING as UP, STUDY } from './site';

export const POT = 0x8b8f84;

export function foyer(fit: Fit): void {
  const { room, f, m, say } = fit;
  room.box(plain(0x4a4f4c, 0.98), -14.6, -11, 0, 0.012, 0.5, 2.3);
  // Up to the study to the west, then back over it to the dining room.
  const { x0, x1, z1 } = WELL, edge = -14.7;
  room.stairs(m.walnut, -9.19, 0, 5.9, -Math.PI / 2, 2, STUDY); room.stairs(m.walnut, edge, STUDY, 8.2, Math.PI / 2, 2.1, UP - STUDY);
  room.box(m.walnut, x0, edge, STUDY - 0.26, STUDY, 4.8, z1, 'walk'); room.box(m.walnut, x1 - 0.02, x1 + 0.2, UP - 0.3, UP + 0.003, 7.1, z1);
  const rail = (a: readonly [number, number], b: readonly [number, number], y: number, y1 = y): void => f.rail(a, b, y, y1, Math.abs(y1 - y) < 0.01 ? m.glass : null, m.brass);
  rail([-9.19, 4.86], [edge, 4.86], 0, STUDY); rail([-9.19, 6.94], [edge, 6.94], 0, STUDY); rail([edge, 4.86], [x0 + 0.05, 4.86], STUDY); rail([edge, 7.12], [x1, 7.12], STUDY, UP);
  rail([x0 - 0.06, 0.3], [x0 - 0.06, z1 + 0.06], UP); rail([x0 - 0.06, z1 + 0.06], [x1, z1 + 0.06], UP); rail([x1 + 0.04, 0.3], [x1 + 0.04, 7.12], UP);

  // Glass floats, as from fishing nets, hang down the stairwell.
  const random = seededRandom('floats'), ball = new THREE.SphereGeometry(0.5, 20, 14), kinds = [0x8fb3a4, 0x6f9a98, 0xa9bf9c].map((c) => plain(c, 0.12, { transparent: true, opacity: 0.78, emissive: c, emissiveIntensity: 0.32 }));
  for (let i = 0; i < 26; i++) {
    const a = i * 2.4, r = 0.28 + Math.sqrt(i / 26) * 1.75, x = -12.4 + Math.cos(a) * r * 1.35, z = 2.55 + Math.sin(a) * r, across = 0.24 + random() * 0.26, y = 4.3 + random() * 4.9;
    room.thing(ball, kinds[i % 3], x, y, z, 0, across, false); room.box(m.dark, x - 0.004, x + 0.004, y + across / 2, TOP, z - 0.004, z + 0.004);
    if (i % 2) room.thing(ball, m.lamp, x, y, z, 0, across * 0.3, false);
  }

  const w = 5.2, h = w * 1000 / 2048;
  room.board(chart(), -14.3, 6, z1 - 0.012, Math.PI, w, h); room.box(m.walnut, -14.3 - w / 2 - 0.05, -14.3 + w / 2 + 0.05, 6 - h / 2 - 0.05, 6 + h / 2 + 0.05, z1 - 0.01, z1);
  room.spot('Look at the chart', -14.6, STUDY, 7.8, () => say('The canyon off La Jolla', 'Two arms of a canyon in the sea floor come almost up to the beach.'));

  // Lift, doors at the entrance and at the top.
  for (const y of [0, UP]) {
    room.box(m.brass, -5.26, -5.2, y, y + 2.3, 2.3, 4); room.box(m.steel, -5.29, -5.24, y, y + 2.18, 2.42, 3.145); room.box(m.steel, -5.29, -5.24, y, y + 2.18, 3.155, 3.88); room.box(m.dark, -5.24, -5.22, y + 1, y + 1.3, 4.12, 4.24);
  }
  room.box(m.cream, -5.2, -3.2, UP, TOP, 2.1, 4.2, true);
  room.lift('Take the lift to the dining room', [-6, 0, 3.15], [-6.3, UP, 3.15], -Math.PI / 2); room.lift('Take the lift to the entrance', [-6, UP, 3.15], [-6.4, 0, 3.15], -Math.PI / 2);

  // A long bench, notices and the name of the house.
  room.box(m.walnut, -17.5, -16.95, 0.3, 0.42, 0.7, 4.3); for (const z of [1, 2.5, 4]) room.box(m.dark, -17.4, -17.05, 0, 0.3, z - 0.03, z + 0.03); room.box(m.sage, -17.5, -16.97, 0.42, 0.48, 0.72, 4.28); room.solid(-17.6, -16.95, 0, 0.48, 0.7, 4.3, { tag: 'furniture' });
  room.box(m.walnut, -17.6, -17.55, 1.35, 2.65, 1.25, 3.75);
  room.board(notices(2.4, 1.2, ['Quiet hours|The study is silent|after 21:00', 'Kitchen garden|Saturday 9:00|Bring gloves', 'Jazz supper|Round room, Thursday', 'Lost|A green umbrella', 'Read aloud|Tuesdays by the window', 'Tides|Low 16:12|High 22:40'], 0x8f9b88), -17.54, 2, 2.5, Math.PI / 2, 2.4, 1.2);
  room.spot('Read the notices', -16.4, 0, 2.5, () => say('Notice board', 'Tide table: low water at 16:12, high water at 22:40.'));
  f.plant(-8.2, 0.9, 2, 0, POT); f.plant(-13.9, 8.7, 2, 0, POT); f.plant(-6, 8.6, 2, 0, POT); f.plant(-6, 6.4, 2, 0, POT);
  f.sofa(-7.2, 8.7, Math.PI, 1, OCHRE); f.sofa(-9, 8.7, Math.PI, 2, SAGE);
  room.board(poster(1400, 300, (ink, pw, ph) => {
    ink.fillStyle = '#5a4433'; ink.fillRect(0, 0, pw, ph); ink.fillStyle = '#e9dcc0'; ink.textBaseline = 'middle'; ink.font = `600 104px ${SERIF}`; ink.fillText('OceanView Terrace', 60, 112);
    ink.font = `500 48px ${SERIF}`; ink.fillText('Study, first landing     Dining room, top of the stairs', 62, 220);
  }), -15.95, 1.95, z1 - 0.012, Math.PI, 2.8, 0.6);

  study(fit);
}

function study({ room, f, m }: Fit): void {
  const y = STUDY;
  for (const [i, x] of [-20.6, -24.2, -27.8].entries()) {
    f.table(x, 2.6, Math.PI / 2, 2.4, 1.05, 0x86664b, 0x3b4142, y);
    for (const s of [-1, 1]) for (const z of [1.95, 3.2]) chair(f, x + s * 0.82, z, -s * Math.PI / 2, i % 2 ? SAGE : NAVY, y);
    for (const z of [1.9, 3.3]) { room.round(m.brass, x, y + 0.75, z, 0.14, 0.015); room.round(m.brass, x, y + 0.76, z, 0.02, 0.36); f.make('lampshade', (k) => k.post(0.07, 0.15, 0.13, 0, 0, 0, 0x5f7d72, 16), x, y + 1.1, z); room.round(m.lamp, x, y + 1.095, z, 0.2, 0.012, false, false); }
    f.laptop(x + 0.28, y + 0.74, 1.95, -Math.PI / 2); f.books(x - 0.3, y + 0.74, 3.2, 0.2, 3);
  }
  for (const x of [-20.6, -23.6, -26.6, -29.6]) f.bookcase(x, 9.2, Math.PI, 2.7, 2.1, false, y, 0x86664b);
  f.sofa(-35.6, 2.6, Math.PI / 2, 3, SAGE, y); f.sofa(-33.2, 1.2, 0.3, 1, OCHRE, y); f.sofa(-33.1, 4.4, Math.PI - 0.3, 1, OCHRE, y); f.roundTable(-33.6, 2.8, 0.9, 0x86664b, y, 0.42); f.books(-33.5, y + 0.42, 2.8, 1, 2);
  f.plant(-36.2, 5.4, 2, y, POT); f.plant(-31.4, 0.9, 2, y, POT);
  room.seat(-33.2, y, 1.2, 0.3, [-32.2, 2.4], 0.42, 'Sit by the window');
  for (const x of [-20.6, -24.2, -27.8, -33.4]) { room.box(m.glow, x - 1.2, x + 1.2, 6.88, 6.93, 2.45, 2.75); room.box(m.glow, x - 1.2, x + 1.2, 6.88, 6.93, 6.6, 6.75); }
}
/** A dining chair of walnut with an upholstered seat and back. */
export function chair(f: Fit['f'], x: number, z: number, yaw: number, cloth = SAGE, y = UP): void {
  f.make(`captain${cloth}`, (k) => {
    k.box(0.46, 0.06, 0.45, 0, 0.42, 0, cloth).box(0.47, 0.03, 0.46, 0, 0.385, 0, 0x765940).box(0.42, 0.24, 0.045, 0, 0.72, -0.235, cloth, -0.13).box(0.48, 0.045, 0.05, 0, 0.86, -0.262, 0x765940, -0.13);
    for (const s of [-1, 1]) k.tube([[s * 0.21, 0, -0.27], [s * 0.215, 0.42, -0.2], [s * 0.225, 0.87, -0.27]], 0.018, 0x765940, 4, 5).tube([[s * 0.21, 0.39, 0.19], [s * 0.215, 0, 0.23]], 0.018, 0x765940, 1, 5, true);
  }, x, y, z, yaw);
  f.room.ground(x, y, z, 0.42, 0.42, yaw);
}

export const readers: Sitter[] = [
  { at: { u: -19.78, v: 1.95 }, heading: -Math.PI / 2, kind: 'studying', pose: 'laptop', seat: 0.45 }, { at: { u: -25.02, v: 3.2 }, heading: Math.PI / 2, kind: 'studying', pose: 'sit', seat: 0.45 },
  { at: { u: -35.5, v: 3.2 }, heading: Math.PI / 2, kind: 'studying', pose: 'sitPhone', seat: 0.42 },
];
