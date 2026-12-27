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
  room.door('oceanview_terrace_east', [-12.8, 0, 1.3], 0);
  await pause(); return room.open(from, { sunColor: 0xffdcae, sunIntensity: 3, ambientSkyColor: 0xf4f3ee, ambientGroundColor: 0xe2d8c6, ambientIntensity: 1.7, sunDirection: [-0.86, 0.43, 0.27] });
};
