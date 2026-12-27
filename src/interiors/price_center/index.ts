/**
 * Price Center West, level 1: the food court with its row of kitchens, Starbucks in the north tip and the passage to Price
 * Center East. Laid out from the University Centers floor plan and photographs of the 2023 renovation
 * (map-agents/areas/interiors/price_center/refs/SOURCES.md).
 */
import type { OpenRoom } from '../catalog';
import { buildCafe } from './cafe';
import { Hall, PaintedRoom } from './kit';
import { buildSeating } from './seating';
import { buildShell } from './shell';
import { buildStalls } from './stalls';
import { SITE } from './site';

export const open: OpenRoom = async ({ from, say, pause }) => {
  const room = new PaintedRoom(SITE, { x: 0, y: 0, z: 0, yaw: 0 });
  await pause();
  const hall = new Hall(room);
  await pause(); buildShell(hall);
  await pause(); buildStalls(hall);
  await pause(); buildCafe(hall, say);
  await pause(); buildSeating(hall);
  await pause(); hall.f.finish();
  await pause(); hall.gather();
  room.spot('Read the flyers', 100.3, 0, 162.9, () => say('Notice board', 'Surf club meets at six on the steps. Somebody has lost a cat called Riemann. The jazz night is free if you bring a chair.'));
  room.door('price_center_west_sun_court', [91.4, 0, 148.4], Math.PI / 2);
  room.door('price_center_west_food_court_north', [100, 0, 127.8], Math.PI / 4);
  room.door('price_center_west_starbucks', [116.05, 0, 116.6], -1.03);
  await pause(); return room.open(from, { ambientIntensity: 1.65, ambientGroundColor: 0xe2d8c8 });
};
