/** Who is in the library. Everybody upstairs is quiet. */
import type { Sitter } from '../../world/campusLife/pastimes';
import { SEAT } from '../furniture';
import type { Room } from '../room';
import type { Library } from './props';
import { EIGHT, FIVE, FOUR, on, SEVEN, SIDES, SIX } from './shell';

const sit = (u: number, v: number, heading: number, pose: Sitter['pose'] = 'laptop', more: Partial<Sitter> = {}): Sitter => ({ at: { u, v }, heading, kind: 'studying', pose, seat: SEAT, ...more });
const stand = (u: number, v: number, heading: number, more: Partial<Sitter> = {}): Sitter => ({ at: { u, v }, heading, kind: 'studying', ...more });
/** Seats of sofas and armchairs are deeper and lower. */
const LOW = 0.4;

export function populate(room: Room, f: Library, still: Library): void {
  room.people('main', [
    // Staff and readers at the hub.
    stand(9.8, 11.2, 0, { look: { top: 0x2f4d5c } }), stand(12.6, 11.15, 0.1, { chat: true, look: { top: 0x2f4d5c, mature: true } }), stand(12.6, 13.2, Math.PI, { chat: true, look: { bag: 0x2d3d57 } }), stand(5.6, 9.5, Math.PI, { pose: 'work', look: { bag: 0x7a3b36 } }),
    // Café.
    stand(26.6, 16.4, -Math.PI / 2, { pose: 'work', look: { top: 0x23302b } }),
    ...[14.2, 13.2].map((v, i) => stand(24.5 - i * 0.12, v + 2, i ? Math.PI * 0.96 : Math.PI / 2, { kind: 'queuing', pose: i === 1 ? 'phone' : 'stand', look: { bag: [0x23262c, null][i] } })),
    sit(19.4 - Math.sin(0.2) * 0.72, 12.4 - Math.cos(0.2) * 0.72, 0.2, 'sit', { chat: true }), sit(19.4 + Math.sin(0.2) * 0.72, 12.4 + Math.cos(0.2) * 0.72, 0.2 + Math.PI, 'sit', { chat: true }),
    // Commons.
    sit(20.34, 3 + 1.12, Math.PI - 0.3, 'work'), sit(26.5, 2.6 - 0.95, 0, 'sit', { chat: true }), sit(27.5, 2.6 + 0.75 + 0.1, Math.PI, 'sit', { chat: true }),
    sit(-23.05 + 0.05, -9.2 - 0.92, 0),
    sit(-18.3, 14.35, -Math.PI / 2, 'sitPhone', { seat: LOW }),
    // The meet spot.
    sit(-10.05, 12.9, Math.PI / 2, 'sitPhone', { seat: 0.42 }), sit(-8.9, 14.12, Math.PI, 'sit', { seat: 0.42, chat: true }),
  ]);
  const up = (side: number, out: number, along: number, pose: Sitter['pose'], seat = SEAT, turn = 0): Sitter => { const [u, v] = on(side, out, along); return sit(u, v, SIDES[side] + turn, pose, { seat }); };
  // At the glass, where they can be seen from below too.
  const gaze = (side: number, out: number, along: number, pose: Sitter['pose'], turn = 0): Sitter => { const [u, v] = on(side, out, along); return stand(u, v, SIDES[side] + turn, { pose }); };
  room.people('four', [up(0, 16.15, 4.116, 'laptop'), up(3, 16.15, -4.116, 'work'), up(1, 15.95, 1.372, 'sitPhone', LOW), up(2, 16.15, -4.116, 'laptop')], FOUR.y);
  room.people('five', [up(0, 18.45, -0.65, 'laptop'), up(0, 20.35, 8.05, 'laptop', SEAT, Math.PI), up(3, 22.65, 1.7, 'sitPhone', LOW), up(1, 23.05, -4.116, 'laptop'), up(2, 23.05, 6.86, 'work'), gaze(0, 23.7, 0, 'phone')], FIVE.y);
  room.people('six', [
    up(3, 28.95, -4.9, 'sitPhone', LOW), up(3, 24.65, 0.65 + 1.3, 'laptop'), up(0, 28.95, 4.9, 'sit', LOW), up(0, 24.65, -7.75, 'laptop'), up(1, 29.85, -6.86, 'laptop'), up(2, 29.85, 1.372, 'laptop'), gaze(0, 30.1, 0.1, 'phone', 0.5),
  ], SIX.y);
  room.people('seven', [up(0, 23.05, -4.116, 'laptop'), up(3, 23.05, 4.116, 'work'), up(1, 22.65, -1.7, 'sit', LOW), up(2, 18.45, 0.65, 'laptop'), gaze(1, 23.7, 0, 'think')], SEVEN.y);
  room.people('eight', [up(3, 16.2, 6.86, 'laptop'), up(0, 15.65, 1.1, 'sit', LOW), up(0, 16.2, -6.86, 'work'), up(1, 16.2, 1.372, 'laptop')], EIGHT.y);
  room.walkers('hall', [[-0.8, 19.5], [-0.6, 14.2], [4, 13.9], [15.6, 14.1], [16.2, 6.4]], 2);
  room.walkers('west', [[-1, 11], [-5.2, 9.9], [-13.2, 8.9], [-18.6, 7], [-18.7, -8]], 1);

  for (const [u, v, c] of [[19.9, 13.1, 0x7a3b36], [-22.1, -10.4, 0x3f5a4c], [-24.9, 4, 0x2d3d57], [-10.4, 13.9, 0x5b6470]] as const) f.backpack(u, v, u + v, c);
  for (const [side, out, along, c] of [[3, 28.7, -4.2, 0x2d3d57], [0, 24.5, -7.1, 0x7a3b36], [1, 29.8, -7.6, 0x3f5a4c], [2, 29.8, 2.1, 0x23262c]] as const) still.backpack(...on(side, out, along), SIDES[side], c, SIX.y);
  for (const [side, along] of [[3, 7.5], [1, 2.1], [2, -4.8]] as const) still.backpack(...on(side, 16.1, along), SIDES[side], 0x5b6470, EIGHT.y);
  const desk = (y: number, side: number, out: number, along: number): void => { const [x, z] = on(side, out, along), [bx, bz] = on(side, out, along + 0.42); still.laptop(x, y + 0.745, z, SIDES[side]); still.bottle(bx, y + 0.745, bz); };
  desk(SIX.y, 3, 25.25, 1.95); desk(SIX.y, 1, 30.4, -6.86); desk(SIX.y, 2, 30.4, 1.372); desk(SIX.y, 0, 25.25, -7.75); desk(EIGHT.y, 3, 16.75, 6.86); desk(EIGHT.y, 1, 16.75, 1.372);
  desk(FOUR.y, 0, 16.7, 4.116); desk(FOUR.y, 2, 16.7, -4.116); desk(FIVE.y, 0, 19.05, -0.65); desk(FIVE.y, 1, 23.6, -4.116); desk(SEVEN.y, 0, 23.6, -4.116); desk(SEVEN.y, 2, 19.05, 0.65);
}
