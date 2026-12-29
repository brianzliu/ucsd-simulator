/**
 * Center Hall. Two lobbies lie behind the arcades: the long one along Library Walk opens into lecture hall 101, which steps down
 * towards the courtyard, and bends round to the south door. A corridor under the breezeway joins the hall to the north wing.
 */
import * as THREE from 'three';
import type { OpenRoom } from '../catalog';
import { Room } from '../room';
import { Frame, type Hole } from './frame';
import { AISLES, buildHall } from './hall';
import { noticeBoards, noticeShape } from './lesson';
import { fountain, HIGH, IN, lobby } from './lobby';
import { Kit } from './parts';
import { classroom, lowerCorridor, ROUND, southLobby } from './rooms';
import { SITE } from './site';

const NOTICES = [
  ['Ballroom club|Mondays 7 pm|No partner needed', 'Tutoring|Maths 10 and 20|Free, drop in', 'Room to rent|10 min by bus|from June', 'Blood drive|Library Walk|Thursday', 'Surf trip|Sunrise, Saturday'],
  ['Found|Blue bottle, 101|Ask at the desk', 'Film night|Friday 8 pm', 'Chess|Tuesdays at noon|All levels', 'Bike for sale|21 gears, runs well', 'Choir|Auditions|this week', 'Study group|Physics 2B'],
  ['Research study|Sleep and memory|Paid', 'Undie run|Finals week', 'Garden day|Bring gloves', 'Used books|Chem 6, Bio 1', 'Ride share|Bay Area, Sunday'],
] as const;

export const open: OpenRoom = async ({ from, pause }) => {
  const room = new Room(SITE, { x: 19.9, y: 3.25, z: 358.7, yaw: 0 }), kit = new Kit(room), { f } = kit, scrap: { dispose(): void }[] = [];
  const west = new Frame(room, 0, 45.6, Math.PI / 2), north = new Frame(room, 19.6, -23.4, 0.1605);
  const westView = room.outlook(20.7, 4.95, 381.5), [nx, nz] = north.at(13.3, 0.6), northView = room.outlook(19.9 + nx, 4.95, 358.7 + nz), southView = room.outlook(39.2, 5, 432.4);

  // The lobby along Library Walk, with the two doors of the hall and the way round to the south.
  const door = (z: number): Hole => ({ a: 45.6 - z - 0.95, b: 45.6 - z + 0.95, y0: 0, y1: 2.35 }), bend: Hole = { a: 0.5, b: 4.2, y0: 0, y1: 2.9 };
  lobby(room, kit, west, 45.6, 9, 1, [...AISLES.map(door), bend], westView);
  for (const z of AISLES) { kit.openDoors(west, 45.6 - z, IN, IN + 0.2, 1.9, -1); kit.plate(west, '101', 'Lecture hall', 45.6 - z + 2.25, IN - 0.07, Math.PI, 1.65); }
  await pause(); buildHall(room, kit, scrap);
  kit.doors(west, 14.6, IN - 0.05, -1); kit.plate(west, '105', 'Classroom', 15.9, IN - 0.07, Math.PI, 1.65);

  await pause(); const cork = noticeBoards(NOTICES), notice = (frame: Frame, row: number, u: number, w = 3.2): void => {
    const [x, z] = frame.at(u, IN - 0.075), mesh = new THREE.Mesh(noticeShape(row, NOTICES.length, w, 1.2), cork); mesh.position.set(x, 1.95, z); mesh.rotation.y = frame.yaw + Math.PI; room.group.add(mesh);
    frame.box(kit.oak, u - w / 2 - 0.05, u + w / 2 + 0.05, 1.3, 2.6, IN - 0.07, IN);
  };
  notice(west, 0, 30.1); notice(west, 1, 19.4); notice(west, 2, 9.4); notice(north, 1, 6.05, 2.6); notice(north, 0, 23.5);
  for (const u of [30.1, 19.4, 9.4]) kit.bench(IN - 0.42, 45.6 - u, -Math.PI / 2, 2.4);
  // Low seats at the windows, where people wait for the next class.
  for (const u of [22.8, 12.67, 32.93]) kit.bench(1.9, 45.6 - u, Math.PI / 2, 2.4);
  fountain(kit, west, 11.9, IN - 0.05, Math.PI); f.bins(IN - 0.36, 45.6 - 38.9, -Math.PI / 2); f.plant(2.1, 1.1, 1.8); f.plant(5, 45.6 - 5.2, 1.7); kit.extinguisher(west, 33.4, IN - 0.14);
  await pause(); room.people('waiting', [
    { at: { u: IN - 0.46, v: 45.6 - 30.6 }, heading: -Math.PI / 2, kind: 'studying', seat: 0.45, pose: 'laptop' }, { at: { u: IN - 0.46, v: 45.6 - 29.6 }, heading: -Math.PI / 2, kind: 'studying', seat: 0.45, pose: 'sitPhone' },
    { at: { u: 1.94, v: 45.6 - 22.3 }, heading: Math.PI / 2, kind: 'studying', seat: 0.45, pose: 'sit' }, { at: { u: 3.2, v: 27.4 }, heading: 0.6, kind: 'queuing', pose: 'crossed', chat: true }, { at: { u: 3.9, v: 28.3 }, heading: -2.4, kind: 'queuing', chat: true },
  ]);
  f.laptop(IN - 0.86, 0.6, 45.6 - 30.6, -Math.PI / 2);
  room.walkers('west', [[3.3, 3], [3.4, 40]], 2);
  room.seat(1.94, 0, 45.6 - 12.4, Math.PI / 2, [2.7, 45.6 - 12.4], 0.45);

  // Round the corner, past more doors, to the south lobby.
  room.box(kit.floor, IN, 13.2, -0.3, 0.001, 41.3, 45.5, 'walk'); room.sheet(kit.white, [[IN, 41.3], [13.3, 41.3], [13.3, 45.5], [IN, 45.5]], HIGH, true);
  room.box(kit.sand, IN + 0.2, 13.4, 0, HIGH, 41.2, 41.4, true); room.box(kit.sand, 13.2, 13.4, 0, HIGH, 41.2, 45.6, true); room.box(kit.sand, IN + 0.2, 8.95, 0, HIGH, 45.3, 45.5, true); room.box(kit.sand, 8.9, 13.3, 2.9, 4.35, 45.3, 45.5);
  room.box(kit.skirting, IN + 0.2, 13.2, 0, 0.12, 41.4, 41.43); room.box(kit.block, IN + 0.2, 8.9, 0.12, 1.15, 45.26, 45.3);
  for (const x of [7.4, 11]) room.box(kit.lamp, x - 0.9, x + 0.9, HIGH - 0.05, HIGH - 0.03, 43.2, 43.45);
  const back = new Frame(room, 0, 41.4, 0); kit.doors(back, 9.2, 0, 1); kit.plate(back, '113', 'Classroom', 10.5, 0.02, 0);
  await pause(); southLobby(room, kit, southView);
  const east = new Frame(room, 22.8, 51.6, -Math.PI / 2); kit.doors(east, 5.2, 0, 1); kit.plate(east, '115', 'Lecture hall', 6.5, 0.02, 0); kit.doors(east, 17.4, 0, 1); kit.plate(east, '119', 'Classroom', 18.7, 0.02, 0);

  // North wing.
  await pause();
  const stair: Hole = { a: 1.1, b: 4.1, y0: 0, y1: 2.9 }, class109: Hole = { a: 8.5, b: 9.8, y0: 0, y1: 2.3 }, pane: Hole = { a: 11.1, b: 15.5, y0: 1.0, y1: 2.6 };
  lobby(room, kit, north, 31.9, 6, 0, [stair, class109, pane], northView);
  north.box(kit.clear, pane.a, pane.b, pane.y0, pane.y1, IN + 0.09, IN + 0.11, true); for (let i = 0; i <= 4; i++) { const u = pane.a + (pane.b - pane.a) * i / 4; north.box(kit.maroon, u - 0.04, u + 0.04, pane.y0, pane.y1, IN + 0.02, IN + 0.18); }
  north.box(kit.maroon, pane.a, pane.b, 0.94, 1.0, IN - 0.03, IN + 0.23); north.box(kit.maroon, pane.a, pane.b, 2.6, 2.66, IN - 0.03, IN + 0.23); north.box(kit.block, pane.a, pane.b, 0, 0.94, IN - 0.04, IN);
  kit.openDoors(north, 9.15, IN, IN + 0.2, 1.3, 1); kit.plate(north, '109', 'Classroom', 7.95, IN - 0.07, Math.PI, 1.65);
  f.sign('Lecture hall 101, lower level', ...lift(north.at(2.6, IN - 0.03), 3.3), north.yaw + Math.PI, 0.3, '#5e2a2f');
  await pause(); lowerCorridor(room, kit, north); await pause(); classroom(room, kit, north);
  kit.doors(north, 27.6, IN - 0.05, -1); kit.plate(north, '119A', 'Projection', 28.9, IN - 0.07, Math.PI, 1.65);
  for (const u of [23.5]) kit.bench(...north.at(u, IN - 0.42), north.yaw + Math.PI, 2.4);
  for (const u of [7.98, 18.6, 29.2]) kit.bench(...north.at(u, 1.9), north.yaw, 2.4);
  f.bins(...north.at(20.4, IN - 0.36), north.yaw + Math.PI); fountain(kit, north, 18.6, IN - 0.05, Math.PI); f.plant(...north.at(30.8, 4.6), 1.8); f.plant(...north.at(0.9, 2.1), 1.6);
  const sits = (u: number, v: number, turn: number, pose: 'sit' | 'laptop' | 'sitPhone') => { const [a, b] = north.at(u, v); return { at: { u: a, v: b }, heading: north.yaw + turn, kind: 'studying' as const, seat: 0.45, pose }; };
  room.people('north', [sits(8.5, 1.94, 0, 'sitPhone'), sits(24, IN - 0.46, Math.PI, 'laptop')]);
  const [sx, sz] = north.at(18.2, 1.94); room.seat(sx, 0, sz, north.yaw, north.at(18.2, 2.7), 0.45);

  room.door('center_hall_north_arcade', lift(north.at(2.7, 2.6), 0), north.yaw);
  const [dx, dz] = [ROUND.x + Math.cos(ROUND.door) * (ROUND.r - 1.3), ROUND.z + Math.sin(ROUND.door) * (ROUND.r - 1.3)];
  room.door('center_hall_south_plaza', [dx, 0, dz], Math.atan2(-Math.cos(ROUND.door), -Math.sin(ROUND.door)));
  await pause(); return room.open(from, { sunIntensity: 1.35, ambientSkyColor: 0xf8f3ea, ambientGroundColor: 0xcfc2b0, ambientIntensity: 1.75 }, () => scrap.forEach((one) => one.dispose()));
};
const lift = ([x, z]: [number, number], y: number): [number, number, number] => [x, y, z];
