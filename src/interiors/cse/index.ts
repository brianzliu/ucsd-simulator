/** Computer Science and Engineering: a tall hall behind the glass corner, a lounge on the terrace and the labs below. */
import type { OpenRoom } from '../catalog';
import { Room } from '../room';
import { atrium, Kit, lounge } from './atrium';
import { labs } from './labs';
import { PLACE, SITE } from './site';

export const open: OpenRoom = async ({ from, pause }) => {
  const room = new Room(SITE, PLACE), kit = new Kit(room);
  await pause(); atrium(room, kit, room.outlook(361.4, PLACE.y + 1.8, -83.6), room.outlook(361, PLACE.y + 7.5, -83.4));
  await pause(); lounge(room, kit, room.outlook(359.6, PLACE.y + 1.8, -74.4));
  await pause(); labs(room, kit);
  room.walkers('hall', [[-0.6, 2.6], [-0.4, 5.2], [2.8, 8.6], [3.4, 12.6]], 1);
  room.door('cse_ebu3b_courtyard', [0, 0, 1.5], 0);
  await pause(); return room.open(from, { sunIntensity: 1.35, ambientSkyColor: 0xf4f4f0, ambientGroundColor: 0xc4beb4, ambientIntensity: 1.7 });
};
