/**
 * Inside Do Ho Suh's Fallen Star. The walls, the floor and the plumb line of the chandelier each follow an angle of their own
 * (`house.ts`). The arrangement and every picture on the walls are made up; the kinds of things are those of the real room.
 */
import { markRedrawn } from '../../engine/canvasRelease';
import { Field } from '../../world/campusLife/athlete';
import { Company } from '../../world/campusLife/pastimes';
import type { OpenRoom } from '../catalog';
import { canvas, glass, lamp, plain } from '../finishes';
import { Atlas } from '../jacobs/atlas';
import { Room } from '../room';
import { LIFT } from '../site';
import { Frame, KIT } from './frame';
import { furnishCottage } from './furnish';
import { FLOOR, HOUSE, LEAN } from './house';
import { buildWalls } from './walls';
import { SITE } from './site';

/** Height of the floor at a point, in the axes of the room. */
const GX = Math.tan(FLOOR.z) / Math.cos(FLOOR.x), GZ = -Math.tan(FLOOR.x);
export const floorAt = (x: number, z: number): number => x * GX + z * GZ;

export const open: OpenRoom = async ({ from, pause }) => {
  const place = { x: HOUSE.x, y: HOUSE.y + FLOOR.over, z: HOUSE.z, yaw: HOUSE.yaw }, room = new Room(SITE, place), paint = KIT(), paper = new Atlas(2048, 1536);
  const house = new Frame(room, -FLOOR.over, LEAN, paint), floor = new Frame(room, 0, FLOOR, paint), plumb = new Frame(room, 0, { x: 0, z: 0 }, paint);
  const shade = lamp(0xffd9a0, 0.9), bulb = lamp(0xffe6bd, 5), wool = plain(0xdfd6c2, 1);

  await pause(); buildWalls(room, house, floor);
  // One sloping plane to walk on, square to its own fall.
  const steep = Math.hypot(GX, GZ);
  room.solidAt(0, -1, 0, Math.atan2(GX, GZ), 9.5, 1, 9.5, { walkableTop: true, rampSlopeZ: steep });

  await pause(); const { screen } = furnishCottage(room, { house, floor, plumb }, paper, { shade, bulb, wool, glass: glass(0xdfe9ea, 0.12) }, floorAt);
  // An old film on the television: a small house drifts across the sky.
  const film = canvas(192, 144, () => {}), ink = (film.image as HTMLCanvasElement).getContext('2d')!;
  let last = -1;
  const paintFilm = (time: number): void => {
    const frame = Math.floor(time * 8); if (frame === last) return; last = frame;
    const g = ink.createLinearGradient(0, 0, 0, 144); g.addColorStop(0, '#5f8399'); g.addColorStop(1, '#cfc9ae'); ink.fillStyle = g; ink.fillRect(0, 0, 192, 144);
    ink.fillStyle = 'rgba(240,236,222,0.8)'; for (let i = 0; i < 5; i++) { const x = ((i * 61 - time * (9 + i * 3)) % 240 + 240) % 240 - 24, y = 26 + i * 21; for (let k = 0; k < 4; k++) { ink.beginPath(); ink.arc(x + k * 9, y - (k % 2) * 5, 9, 0, 7); ink.fill(); } }
    ink.save(); ink.translate(96 + Math.sin(time * 0.35) * 40, 70 + Math.sin(time * 0.8) * 9); ink.rotate(Math.sin(time * 0.6) * 0.25); ink.fillStyle = '#466f8d'; ink.fillRect(-17, -9, 34, 24); ink.fillStyle = '#35312e'; ink.beginPath(); ink.moveTo(-22, -8); ink.lineTo(0, -26); ink.lineTo(22, -8); ink.fill(); ink.fillStyle = '#f2dc9a'; ink.fillRect(-11, -2, 8, 8); ink.fillRect(4, -2, 8, 8); ink.restore();
    ink.fillStyle = 'rgba(10,14,18,0.16)'; for (let y = 0; y < 144; y += 3) ink.fillRect(0, y, 192, 1);
    film.needsUpdate = true;
  };
  await pause(); paintFilm(0); screen.material = plain(0x000000, 0.25, { emissive: 0xffffff, emissiveMap: film, emissiveIntensity: 0.9 });
  markRedrawn(film); room.moving.push((_, time) => paintFilm(time));

  // Three visitors, upright like the chandelier.
  const field = new Field(place.x, place.z, place.yaw, (wx, wz) => { const [x, z] = room.local(wx, wz); return place.y + LIFT + floorAt(x, z); });
  room.scene(new Company('fallen_star_visitors', field, [
    { at: { u: 0.35, v: -0.35 }, heading: 1.9, kind: 'visitor', pose: 'think' }, { at: { u: -2.05, v: 0.45 }, heading: 1.75, kind: 'visitor', pose: 'sit', seat: 0.4, chat: true }, { at: { u: 0.2, v: 2.45 }, heading: -2.4, kind: 'visitor', pose: 'lean', chat: true },
  ], 60));
  await pause(); house.finish(); await pause(); floor.finish(); plumb.finish();
  // Far enough in for the camera to stay inside.
  room.door('jacobs_hall_fallen_star', [-0.95, floorAt(-0.95, -1.75), -1.75], 0.25);
  await pause(); return room.open(from, { sunDirection: [-0.35, 0.86, 0.36], sunColor: 0xffecd0, sunIntensity: 1.25, ambientSkyColor: 0xf6eddd, ambientGroundColor: 0xdccdb6, ambientIntensity: 1.5 });
};
