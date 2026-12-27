/**
 * Jacobs Hall: a lobby four storeys high behind the tall south glass, a passage past the maker space to Warren Mall, and the hall
 * at the west door. The glass lift goes to the roof garden and Fallen Star.
 */
import type { OpenRoom } from '../catalog';
import { Furniture } from '../furniture';
import { Room } from '../room';
import { furnish } from './furnish';
import { buildMaker } from './maker';
import { PLACE } from './plan';
import { buildPrints } from './prints';
import { buildShell, finishes } from './shell';
import { SITE } from './site';

export const open: OpenRoom = async ({ from, pause }) => {
  const room = new Room(SITE, PLACE), m = finishes(), furniture = new Furniture(room);
  await pause();
  const prints = buildPrints();
  await pause(); buildShell(room, m);
  await pause(); furnish(room, furniture, m, prints);
  await pause(); buildMaker(room, furniture, m, prints);
  await pause(); prints.paper.finish(room.group); prints.screens.finish(room.group, 0.75);
  room.door('jacobs_hall_south_lobby', [-46.3, 0, 1.9], Math.PI);
  room.door('jacobs_hall_south_mall', [3.4, -0.854, -3.3], Math.PI);
  room.door('jacobs_hall_west_plaza', [-74, -1.305, -16.7], Math.PI / 2);
  room.door('jacobs_hall_roof_lift', [-42.6, 0, -8.2], Math.PI);
  await pause(); const cell = room.open(from, { sunIntensity: 1.5, ambientSkyColor: 0xf6f3ee, ambientGroundColor: 0xd8ccbc, ambientIntensity: 1.75 });
  // The glass lift is a way out like the doors, onto the roof.
  const lift = cell.exitPortals.find(({ spec }) => spec.id === 'jacobs_hall_roof_lift')!;
  lift.spec.action = lift.spec.label = 'Take the lift to the roof garden';
  return cell;
};
