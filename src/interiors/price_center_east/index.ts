import type { OpenRoom } from '../catalog';
import { drawn } from '../../engine/quality';
import { Company, type Sitter } from '../../world/campusLife/pastimes';
import { Room } from '../room';
import { buildFood } from './food';
import { Build, DEN, F1, F2, F3, LOUNGE } from './kit';
import { buildLoft } from './loft';
import { buildDen, buildLounge, buildStudio } from './lounge';
import { buildShell, outside } from './shell';
import { pack } from './pack';
import { SITE } from './site';
import { buildUpper } from './upper';

/** Laid out in campus coordinates: x east, z south, y above the Geisel plaza. */
export const open: OpenRoom = async ({ from, pause }) => {
  const room = new Room(SITE, { x: 0, y: 0, z: 0, yaw: 0 }), build = new Build(room);
  // The origin is far off, so say how far the people reach from it.
  const people = (name: string, who: readonly Sitter[], floor: number): void => {
    const some = drawn.level === 'light' ? who.filter((_, i) => i % 3 !== 1) : who;
    room.scene(new Company(`price_center_east_${name}`, room.field(floor), some, 260));
  };
  await pause(); buildShell(build, outside(build));
  await pause(); people('court', buildFood(build), F1);
  await pause(); people('lounge', buildLounge(build), LOUNGE);
  await pause(); const den = buildDen(build), { second, third } = buildUpper(build);
  people('booths', den.filter(({ at }) => at.v < 180), F1); people('den', den.filter(({ at }) => at.v >= 180), DEN);
  await pause(); people('studio', buildStudio(build), F2); await pause(); people('loft', buildLoft(build), F2);
  people('top', third, F3); people('upper', second, F2);
  room.walkers('court', [[167.2, 129], [165.6, 139], [162.6, 141], [162.4, 152], [165, 159.6], [173, 162], [179.6, 168.4]], 3, F1);
  room.walkers('hall', [[153.4, 168.6], [153, 157], [161.4, 153.6], [168.4, 152], [172.6, 141], [173.6, 129]], 2, F2);
  await pause(); build.finish();
  room.door('price_center_east_drive', [167, F1, 128], 0);
  room.door('price_center_east_plaza', [151.6, F2, 169.3], Math.PI);
  await pause(); const cell = room.open(from, { sunIntensity: 0.75, ambientIntensity: 1.5, ambientSkyColor: 0xfdf3e6, ambientGroundColor: 0xcfc8be });
  await pause(); pack(room.group, build.f.paint);
  // Floors let the light of the room through, so what stands on one level must not throw a shadow on the next.
  for (const mesh of room.group.children) mesh.castShadow = false;
  return cell;
};
