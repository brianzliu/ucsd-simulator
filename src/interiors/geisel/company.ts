/** Who is in the library. Everybody upstairs is quiet. */
import type { Sitter } from '../../world/campusLife/pastimes';
import { SEAT } from '../furniture';
import type { Room } from '../room';
import type { Library } from './props';
import { EIGHT, on, SIDES, SIX } from './shell';

const sit = (u: number, v: number, heading: number, pose: Sitter['pose'] = 'laptop', more: Partial<Sitter> = {}): Sitter => ({ at: { u, v }, heading, kind: 'studying', pose, seat: SEAT, ...more });
const stand = (u: number, v: number, heading: number, more: Partial<Sitter> = {}): Sitter => ({ at: { u, v }, heading, kind: 'studying', ...more });
/** Seats of sofas and armchairs are deeper and lower. */
const LOW = 0.4;

export function populate(room: Room, f: Library, still: Library): void {
  room.people('main', [
    // Staff and readers at the hub.
    stand(9.8, 11.2, 0, { look: { top: 0x2f4d5c } }), stand(12.6, 11.15, 0.1, { chat: true, look: { top: 0x2f4d5c, mature: true } }), stand(12.6, 13.2, Math.PI, { chat: true, look: { bag: 0x2d3d57 } }), stand(5.6, 9.5, Math.PI, { pose: 'work', look: { bag: 0x7a3b36 } }),
    // Café.
    stand(26.6, 16.4, -Math.PI / 2, { pose: 'work', look: { top: 0x23302b } }), stand(26.6, 13.6, -Math.PI / 2, { look: { top: 0x23302b } }),
    ...[14.2, 13.2, 12.1].map((v, i) => stand(24.5 - i * 0.12, v + 2, i ? Math.PI * 0.96 : Math.PI / 2, { kind: 'queuing', pose: i === 1 ? 'phone' : 'stand', look: { bag: [0x23262c, null, 0x3f5a4c][i] } })),
    sit(19.4 - Math.sin(0.2) * 0.72, 12.4 - Math.cos(0.2) * 0.72, 0.2, 'sit', { chat: true }), sit(19.4 + Math.sin(0.2) * 0.72, 12.4 + Math.cos(0.2) * 0.72, 0.2 + Math.PI, 'sit', { chat: true }), sit(22.4 - Math.sin(0.3) * 0.72, 15.1 - Math.cos(0.3) * 0.72, 0.3),
    // Commons.
    sit(20.34, 3 + 1.12, Math.PI - 0.3, 'work'), sit(23.26, -1.2 + 1.12, Math.PI + 0.3, 'work'), sit(21.8, -5.4 - 1.12, 0, 'work'), sit(26.5, 2.6 - 0.95, 0, 'sit', { chat: true }), sit(27.5, 2.6 + 0.75 + 0.1, Math.PI, 'sit', { chat: true }),
    sit(-23.05 + 0.05, -9.2 - 0.92, 0), sit(-21.7, -1.2 + 0.92, Math.PI), sit(-24.3, 2.8 + 0.92, Math.PI, 'sit'),
    sit(-18.3, 14.35, -Math.PI / 2, 'sitPhone', { seat: LOW }),
    // The meet spot.
    sit(-10.05, 12.9, Math.PI / 2, 'sitPhone', { seat: 0.42 }), sit(-8.9, 14.12, Math.PI, 'sit', { seat: 0.42, chat: true }),
  ]);
  const up = (side: number, out: number, along: number, pose: Sitter['pose'], seat = SEAT, turn = 0): Sitter => { const [u, v] = on(side, out, along); return sit(u, v, SIDES[side] + turn, pose, { seat }); };
  room.people('six', [
    up(3, 28.95, -4.9, 'sitPhone', LOW), up(3, 23.45, 0.65 + 1.3, 'laptop'), up(3, 21.35, -8.4 - 0.65, 'laptop', SEAT, Math.PI), up(0, 28.95, 4.9, 'sit', LOW), up(0, 23.45, -7.75, 'laptop'), up(1, 29.85, -6.86, 'laptop'), up(1, 29.85, 4.116, 'work'), up(2, 29.85, 1.372, 'laptop'),
    (() => { const [u, v] = on(1, 18, 3.5); return stand(u, v, 0.2, { pose: 'think' }); })(),
  ], SIX.y);
  room.people('eight', [up(3, 16.2, 6.86, 'laptop'), up(3, 16.2, -9.6, 'laptop'), up(0, 15.65, 1.1, 'sit', LOW), up(0, 16.2, -6.86, 'work'), up(1, 16.2, 1.372, 'laptop'), up(2, 16.2, -4.116, 'laptop')], EIGHT.y);
  room.walkers('hall', [[-0.8, 19.5], [-0.6, 14.2], [4, 13.9], [15.6, 14.1], [16.2, 6.4]], 2);
  room.walkers('west', [[-1, 11], [-5.2, 9.9], [-13.2, 8.9], [-18.6, 7], [-18.7, -8]], 1);

  for (const [u, v, c] of [[19.9, 13.1, 0x7a3b36], [-22.1, -10.4, 0x3f5a4c], [-24.9, 4, 0x2d3d57], [21, 4.6, 0x23262c], [-10.4, 13.9, 0x5b6470]] as const) f.backpack(u, v, u + v, c);
  for (const [side, out, along, c] of [[3, 28.7, -4.2, 0x2d3d57], [0, 23.3, -7.1, 0x7a3b36], [1, 29.8, -7.6, 0x3f5a4c], [2, 29.8, 2.1, 0x23262c]] as const) still.backpack(...on(side, out, along), SIDES[side], c, SIX.y);
  for (const [side, along] of [[3, 7.5], [1, 2.1], [2, -4.8]] as const) still.backpack(...on(side, 16.1, along), SIDES[side], 0x5b6470, EIGHT.y);
  const desk = (y: number, side: number, out: number, along: number): void => { const [x, z] = on(side, out, along), [bx, bz] = on(side, out, along + 0.42); still.laptop(x, y + 0.745, z, SIDES[side]); still.bottle(bx, y + 0.745, bz); };
  desk(SIX.y, 3, 24.05, 1.95); desk(SIX.y, 1, 30.4, -6.86); desk(SIX.y, 2, 30.4, 1.372); desk(SIX.y, 0, 24.05, -7.75); desk(EIGHT.y, 3, 16.75, 6.86); desk(EIGHT.y, 3, 16.75, -9.6); desk(EIGHT.y, 1, 16.75, 1.372); desk(EIGHT.y, 2, 16.75, -4.116);
}
