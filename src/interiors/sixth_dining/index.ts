import type { OpenRoom } from '../catalog';
import { Room } from '../room';
import { Cookware } from './cookware';
import { Fittings } from './fittings';
import { hall } from './hall';
import { lobby } from './lobby';
import { servery } from './servery';
import { materials, shell, type Fit } from './shell';
import { LOBBY, PLACE, SITE } from './site';

/** Kaleidoscope: a lobby at the level of the walk, and a hall four feet below it under a wave of timber. */
export const open: OpenRoom = async ({ from, say, pause }) => {
  const room = new Room(SITE, PLACE), f = new Fittings(room), fit: Fit = { room, f, cook: new Cookware(f), m: materials(), say };
  await pause(); shell(fit); await pause(); lobby(fit);
  await pause(); room.people('hall', [...hall(fit), ...servery(fit)]);
  room.people('lobby', [
    { at: { u: -12.4, v: -4.3 }, heading: Math.PI / 2, kind: 'cafe', pose: 'work', look: { top: 0x8c4236, cap: 0x2d2c2b } },
    { at: { u: -10.3, v: -3.3 }, heading: -Math.PI / 2, kind: 'queuing', chat: true }, { at: { u: -9.25, v: -3.35 }, heading: Math.PI / 2, kind: 'student', pose: 'sit', seat: 0.42, chat: true }, { at: { u: -3.6, v: -6.9 }, heading: Math.PI, kind: 'visitor', pose: 'lean' },
  ], LOBBY);
  room.walkers('aisle', [[-6.4, -11.4], [-6.6, -27], [-7, -31.2]], 1);
  await pause(); f.settle();
  room.door('sixth_kaleidoscope_east', [-1.15, LOBBY, -2.1], -Math.PI / 2);
  await pause(); return room.open(from, { sunColor: 0xffeedb, sunIntensity: 1.35, ambientSkyColor: 0xf8f3ea, ambientGroundColor: 0xcdb79c, ambientIntensity: 1.62 });
};
