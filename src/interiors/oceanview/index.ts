import type { OpenRoom } from '../catalog';
import { Room } from '../room';
import { Cookware } from '../sixth_dining/cookware';
import { Fittings } from '../sixth_dining/fittings';
import { dining } from './dining';
import { foyer, readers } from './foyer';
import { kitchens } from './kitchens';
import { materials, shell, type Fit } from './shell';
import { DINING, PLACE, SITE, STUDY } from './site';

/** OceanView Terrace: up through a tall stair hall to a dining room with glass on every side and a round bay towards the sea. */
export const open: OpenRoom = async ({ from, say, pause }) => {
  const room = new Room(SITE, PLACE), f = new Fittings(room), fit: Fit = { room, f, cook: new Cookware(f), m: materials(), say };
  await pause(); shell(fit); await pause(); foyer(fit);
  await pause(); room.people('dining', [...dining(fit), ...kitchens(fit)], DINING);
  await pause(); room.people('study', readers, STUDY);
  room.people('entrance', [{ at: { u: -16, v: 1.3 }, heading: 0.6, kind: 'visitor', chat: true }, { at: { u: -15.3, v: 2.3 }, heading: 0.6 + Math.PI, kind: 'student', chat: true }]);
  room.walkers('round', [[-18.4, 10.6], [-19.2, 19.4], [-17.8, 23.4], [-12, 24]], 1, DINING);
  await pause(); f.settle();
  // Doors to the footbridge, in the first window from the east on the south side.
  const x = -6.75, z = 36.86;
  for (const off of [-0.8, 0, 0.8]) room.box(fit.m.dark, x + off - 0.05, x + off + 0.05, DINING, DINING + 2.4, z - 0.1, z);
  for (const [y0, y1] of [[0, 0.14], [2.28, 2.4]]) room.box(fit.m.dark, x - 0.85, x + 0.85, DINING + y0, DINING + y1, z - 0.1, z);
  for (const off of [-0.13, 0.13]) room.bar(fit.m.brass, [x + off, DINING + 0.75, z - 0.16], [x + off, DINING + 1.35, z - 0.16], 0.03);
  room.door('oceanview_terrace_east', [-12.8, 0, 1.3], 0);
  room.door('oceanview_terrace_bridge', [x, DINING, 35.3], Math.PI);
  // Doors to the passage under the study, which leads to the footbridge of the residence halls.
  room.box(fit.m.dark, -17.6, -17.56, 0, 2.3, 6.95, 8.65);
  for (const z of [7.02, 7.84]) { room.box(fit.m.walnut, -17.56, -17.53, 0.03, 2.2, z, z + 0.76); room.box(fit.m.brass, -17.53, -17.5, 0.85, 1.35, z === 7.02 ? 7.64 : 7.94, z === 7.02 ? 7.68 : 7.98); }
  room.door('oceanview_terrace_north_bridge', [-16.2, 0, 7.8], Math.PI / 2);
  await pause(); return room.open(from, { sunColor: 0xffdcae, sunIntensity: 3, ambientSkyColor: 0xf4f3ee, ambientGroundColor: 0xe2d8c6, ambientIntensity: 1.7, sunDirection: [-0.86, 0.43, 0.27] });
};
