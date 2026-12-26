/** The lobby at the level of the walk: market counter, a place to wait, and the view over the hall. */
import { plain, poster } from '../finishes';
import { encaustic, notices, SANS, weaving } from './graphics';
import { CLOTH, type Fit } from './shell';
import { LOBBY as Y } from './site';

export const POT = 0xb98a70;

export function lobby({ room, f, cook, m, say }: Fit): void {
  room.box(plain(0x3a3d3e, 0.98), -2.7, -0.35, Y, Y + 0.012, -3.7, -0.45);
  // Tiles laid like a rug under the seats.
  const rug = encaustic(0xd7cdb8, 0x3f6d73, 0xb7684f, 0);
  room.box(rug, -10, -5.6, Y, Y + 0.008, -4.6, -0.7);
  f.sofa(-7.8, -1.15, 0, 3, CLOTH.teal, Y); f.sofa(-9.35, -3, Math.PI / 2, 2, CLOTH.coral, Y); f.sofa(-6.1, -3.1, -Math.PI / 2, 1, CLOTH.mustard, Y);
  f.roundTable(-7.7, -2.9, 1, 0xb08a58, Y, 0.4);
  f.books(-7.55, Y + 0.4, -3.05, 0.4, 2); f.cup(-7.95, Y + 0.4, -2.7, 0xb96450);
  room.seat(-6.1, Y, -3.1, -Math.PI / 2, [-6.1, -4.4], 0.42);
  f.plant(-5.2, -0.8, 1.7, Y, POT); f.plant(-9.85, -0.75, 1.7, Y, POT); f.plant(-0.85, -4.3, 1.7, Y, POT);

  // Sixth Market: coffee and things to take away.
  const x = -11.35, tile = encaustic(0xd9cfbb, 0xb3684c, 0x3c5f63, 1);
  room.box(tile, x - 0.36, x + 0.36, Y, Y + 0.98, -6.4, -1.9); room.box(m.oak, x - 0.42, x + 0.44, Y + 0.98, Y + 1.04, -6.45, -1.85);
  room.solid(x - 0.42, x + 0.44, Y, Y + 1.04, -6.45, -1.85);
  cook.espresso(x, Y + 1.04, -4.9, Math.PI / 2); cook.till(x + 0.05, Y + 1.04, -3.3, Math.PI / 2);
  room.box(m.steel, x - 0.3, x + 0.3, Y + 1.04, Y + 1.06, -2.9, -2); room.box(m.glass, x - 0.3, x + 0.32, Y + 1.06, Y + 1.42, -2.9, -2);
  for (let i = 0; i < 8; i++) f.make('bun', (k) => k.post(0.05, 0.062, 0.05, 0, 0, 0, 0xa8703c, 10).post(0.03, 0.05, 0.02, 0, 0.05, 0, 0xbd8a4e, 10), x - 0.12 + (i % 2) * 0.24, Y + 1.06, -2.12 - Math.floor(i / 2) * 0.2);
  for (let i = 0; i < 5; i++) f.cup(x + 0.24, Y + 1.04, -4.05 - i * 0.1, 0xb96450);
  cook.cooler(-10.95, -0.8, Math.PI, Y); cook.cooler(-12.6, -0.8, Math.PI, Y);
  // A shelf over the counter carries the name and the lamps.
  room.box(m.oak, x - 0.2, x + 0.2, Y + 2.15, Y + 2.65, -6.5, -1.8);
  for (const z of [-6.4, -1.9]) room.box(m.frame, x - 0.03, x + 0.03, Y + 2.65, 5.6, z - 0.03, z + 0.03);
  f.sign('Sixth Market', x + 0.205, Y + 2.42, -3.3, Math.PI / 2, 0.42, '#f6ead2', null, 1.1, 600);
  room.board(poster(1024, 200, (ink, w, h) => {
    ink.fillStyle = '#2d2c2b'; ink.fillRect(0, 0, w, h); ink.fillStyle = '#efe4cd'; ink.textBaseline = 'middle';
    [['Drip coffee', '2.75'], ['Latte', '4.50'], ['Horchata', '4.25'], ['Matcha', '4.95'], ['Pan dulce', '3.25'], ['Bagel', '3.50']].forEach(([a, b], i) => { const px = 24 + Math.floor(i / 2) * 338, py = 60 + (i % 2) * 82; ink.font = `600 40px ${SANS}`; ink.textAlign = 'left'; ink.fillText(a, px, py); ink.textAlign = 'right'; ink.fillText(b, px + 300, py); });
  }, 0.8), x + 0.21, Y + 2.4, -5.35, Math.PI / 2, 1.9, 0.37);
  for (let z = -6; z < -2; z += 0.98) room.round(m.lamp, x, Y + 2.14, z, 0.12, 0.012, false, false);
  room.spot('Read the market board', x + 0.9, Y, -4.2, () => say('Sixth Market', 'Coffee, bread and groceries. Hot food is down the steps.'));

  // Cloth and paper on the walls.
  room.board(weaving(2048, 460, [CLOTH.sand, CLOTH.coral, CLOTH.teal, CLOTH.mustard, 0x473a3c], 'lobby'), -7.1, 3.05, -0.44, Math.PI, 5.6, 1.25);
  room.box(m.oak, -9.95, -4.25, 3.67, 3.72, -0.5, -0.43);
  room.box(m.oak, -0.36, -0.3, 2.45, 3.75, -7.35, -4.95);
  room.board(notices(2.3, 1.2, ['Late kitchen|Noodles until 23:00|Sunday to Thursday', 'Craft night|Clay and weaving|Craft Center, 19:00', 'Bring a mug|50 cents off|every coffee', 'Found|One blue scarf|Ask at the market', 'Open rehearsal|Courtyard steps|Friday 17:30', 'Compost|Food goes in green|Forks do not']), -0.37, 3.1, -6.15, -Math.PI / 2, 2.3, 1.2);
  room.spot('Read the notices', -1, Y, -6.15, () => say('Notice board', 'Noodles stays open until 23:00 from Sunday to Thursday.'));

  // Names of the kitchens over the way down.
  const board = poster(2048, 230, (ink, w, h) => {
    ink.fillStyle = '#e4dac4'; ink.fillRect(0, 0, w, h); ink.textBaseline = 'middle'; ink.textAlign = 'center'; ink.font = `600 88px ${SANS}`;
    [['Makai', '#2f6b70'], ['Noodles', '#a1402f'], ['Wolftown', '#8a5a2a'], ['Crave', '#4c6b34']].forEach(([name, colour], i) => { ink.fillStyle = colour; ink.fillText(name, w * (0.13 + i * 0.247), h * 0.5); if (i) ink.fillRect(w * (0.005 + i * 0.247), h * 0.28, 5, h * 0.44); });
  });
  room.box(m.oak, -9.7, -3.1, 4.38, 5.02, -7.86, -7.78);
  for (const s of [-9.2, -3.6]) room.box(m.frame, s - 0.02, s + 0.02, 5, 5.15, -7.84, -7.8);
  room.board(board, -6.4, 4.7, -7.77, 0, 6.4, 0.6);

  // At the drop: a rail to lean on, and the platform lift down.
  f.rail([-4.82, -7.62], [-2.5, -7.62], Y, Y, m.glass); f.rail([-0.75, -7.62], [-0.3, -7.62], Y, Y, m.glass);
  room.box(m.steel, -2.45, -0.75, 0, 0.06, -9.4, -7.85, 'walk');
  for (const sx of [-2.45, -0.75]) for (const sz of [-9.4, -7.85]) room.box(m.steel, sx - 0.03, sx + 0.03, 0, Y + 1.1, sz - 0.03, sz + 0.03);
  for (const sx of [-2.45, -0.75]) room.box(m.glass, sx - 0.01, sx + 0.01, 0.1, Y + 1.05, -9.4, -7.85, true);
  room.box(m.glass, -2.45, -0.75, Y + 0.05, Y + 1.05, -9.41, -9.39, true); room.solid(-2.45, -0.75, Y, Y + 1.05, -7.66, -7.6);
  room.lift('Take the platform lift down', [-1.6, Y, -6.9], [-1.6, 0, -10], Math.PI); room.lift('Take the platform lift up', [-1.6, 0, -9.9], [-1.6, Y, -6.7], 0);
}
