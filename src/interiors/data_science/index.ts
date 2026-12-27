/** The Data Science Building: a two-storey hall, the commons, seminar rooms, the tutors' room and a gallery above. */
import type { OpenRoom } from '../catalog';
import { Room } from '../room';
import { hall, ways } from './hall';
import { Kit } from './kit';
import { lobby, shell } from './lobby';
import { loft } from './loft';
import { notebook, whiteboard, type Boards } from './screens';
import { GLASS, PLACE, SITE, Z } from './site';
import { gardenRoom, seminar, tutors } from './study';

export const open: OpenRoom = async ({ from, pause }) => {
  const room = new Room(SITE, PLACE), kit = new Kit(room), garden = room.outlook(374.8, PLACE.y + 1.7, 66);
  await pause(); shell(room, kit, room.outlook(349.4, PLACE.y + 1.8, 49), room.outlook(349.4, PLACE.y + 5.6, 49), room.outlook(367.4, PLACE.y + 1.8, 44));
  await pause(); await lobby(room, kit, pause);
  await pause(); ways(room, kit, garden);
  await pause(); await hall(room, kit, garden, pause);
  const boards: Boards = { bayes: whiteboard('bayes'), tree: whiteboard('tree'), pages: notebook() };
  await pause(); seminar(room, kit, boards);
  await pause(); gardenRoom(room, kit, garden); tutors(room, kit, garden, boards);
  await pause(); loft(room, kit, boards);
  room.walkers('hall', [[1.6, 20.7], [9.5, 20.4], [11.6, 23.4], [11.6, 31]], 1);
  room.door('osm_literature_31842826_main', [1.5, 0, Z((GLASS.door.a + GLASS.door.b) / 2)], Math.PI / 2);
  await pause(); return room.open(from, { sunIntensity: 1.3, ambientSkyColor: 0xf3f4f2, ambientGroundColor: 0xc8c2b8, ambientIntensity: 1.65 });
};
