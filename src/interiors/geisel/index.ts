import type { Mesh, Material } from 'three';
import type { OpenRoom } from '../catalog';
import { SEAT, SOFA } from '../furniture';
import { Room, type At } from '../room';
import { populate } from './company';
import { buildMain, DOOR_FRAME } from './main';
import { Library } from './props';
import { CENTRE, CORE, EIGHT, ENTRY, FIVE, FORUM_Y, FOUR, on, SEVEN, SIDES, SIX, TOWER, UPPER_CORE } from './shell';
import { Signs } from './signs';
import { SITE } from './site';
import { Stacks } from './stacks';
import { buildTower } from './tower';

export const open: OpenRoom = async ({ from, pause }) => {
  const room = new Room(SITE, { x: CENTRE.x, y: 0, z: CENTRE.z, yaw: 0 }), signs = new Signs(room), f = new Library(room), still = new Library(room, false), stacks = new Stacks(room, still, signs);
  await pause(); await buildMain(room, f, stacks, signs, pause);
  await pause(); buildTower(room, still, stacks, signs);
  await pause(); populate(room, f, still);
  await pause(); for (const one of [f, still, stacks, signs]) { one.finish(); await pause(); }
  await pause(); things(room);
  room.door('geisel_south_forum', [(ENTRY.x0 + ENTRY.x1) / 2, 0, ENTRY.z - 1.3], Math.PI);
  room.door('geisel_east_entrance', [5.9, FORUM_Y, 0], -Math.PI / 2);
  await pause(); const cell = room.open(from, { sunColor: 0xfff3e2, ambientSkyColor: 0xf4f1ea, ambientGroundColor: 0xd6ccbc, ambientIntensity: 1.72, sunIntensity: 1.35 });
  cell.group.traverse((o) => { if (((o as Mesh).material as Material | undefined)?.name === DOOR_FRAME) o.userData.unbaked = true; });
  // Storeys are 4 m apart, too close for the game to tell their lifts and chairs apart, so it gets those of one storey at a time.
  const all = cell.exitPortals, tower = room.world(0, FOUR.y - 1, 0).y;
  const storey = (y: number): typeof all => all.filter(({ worldPos }) => y < tower ? worldPos.y < tower : Math.abs(worldPos.y - y) < 2);
  let here = storey(cell.spawnCoord.y);
  return { ...cell, get exitPortals() { return here; }, interact: (portal, player) => { const used = cell.interact!(portal, player); here = storey(player.getState().position.y); return used; } };
};

/** Lifts, and places to sit. */
function things(room: Room): void {
  const main = (x: number): At => [x, 0, CORE + 1.1], tower = (y: number, z: number): At => [-UPPER_CORE - 1.1, y, z], out = -Math.PI / 2;
  const shift = ([x, y, z]: At, dx: number, dz: number): At => [x + dx, y, z + dz];
  room.lift('Lift to floor 4', main(-6.9), shift(tower(FOUR.y, 4.4), -0.7, 0), out); room.lift('Lift to floor 8', main(-4.4), shift(tower(EIGHT.y, 6.9), -0.7, 0), out);
  // One lift goes up a floor and the other down. At either end that one runs to the main floor instead.
  TOWER.forEach(({ y }, i) => {
    const up = TOWER[i + 1], down = TOWER[i - 1];
    if (up) room.lift(`Lift up to floor ${up.number}`, tower(y, 4.4), shift(tower(up.y, 4.4), -0.7, 0), out); else room.lift('Lift to the main floor', tower(y, 4.4), shift(main(-4.4), 0, 0.7), 0);
    if (down) room.lift(`Lift down to floor ${down.number}`, tower(y, 6.9), shift(tower(down.y, 6.9), -0.7, 0), out); else room.lift('Lift to the main floor', tower(y, 6.9), shift(main(-6.9), 0, 0.7), 0);
  });

  const window = (side: number, y: number, at: number, along: number, back: number, height: number, action: string): void => { const [x, z] = on(side, at, along); room.seat(x, y, z, SIDES[side], on(side, at - back, along), height, action); };
  window(3, SIX.y, 28.95, 1.5, 1.2, 0.4, 'Sit and look out west'); window(3, SIX.y, 28.95, 7.9, 1.2, 0.4, 'Sit and look out west');
  window(0, SIX.y, 28.95, -1.5, 1.2, 0.4, 'Sit and look down Library Walk'); window(1, SIX.y, 29.85, 1.372, 1.1, SEAT, 'Take this desk'); window(2, SIX.y, 29.85, -4.116, 1.1, SEAT, 'Take this desk');
  window(3, EIGHT.y, 15.65, 1.1, 1.2, 0.4, 'Sit and look out west'); window(0, EIGHT.y, 15.65, -1.1, 1.2, 0.4, 'Sit and look down Library Walk'); window(1, EIGHT.y, 16.2, -4.116, 1.1, SEAT, 'Take this desk');
  window(3, FIVE.y, 22.65, -1.7, 1.2, 0.4, 'Sit and look out west'); window(0, SEVEN.y, 23.05, 9.604, 1.1, SEAT, 'Take this desk'); window(1, FOUR.y, 15.95, -1.372, 1.2, 0.4, 'Sit back and look east');
  room.seat(-8.6, 0, 11.25, 0, [-8.6, 10.4], SOFA); room.seat(-18.3, 0, 12.6, -Math.PI / 2, [-17.3, 12.6], 0.4, 'Sit by the court');
  room.seat(-22.95, 0, 3.72, Math.PI, [-22.95, 4.6], SEAT, 'Sit down to read'); room.seat(22.4 + Math.sin(0.3) * 0.72, 0, 15.1 + Math.cos(0.3) * 0.72, 0.3 + Math.PI, [23.3, 16.4], SEAT, 'Take a table');
}
