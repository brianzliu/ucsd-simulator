import * as THREE from 'three';
import type { FacadeBuilder, FacadeEdge, PlanPoint } from '../facadeKit';
import type { AuthoredTree } from '../../foliage';
import { edgeNear, pane } from '../north/kit';
import { rect, Site, type Opening } from '../sio/kit';
import { cut, doors, ground, lowWall, onLine, rooftopUnit, slabAlongZ, spread, up, vent, volume } from './labKit';

/*
 * Warren Lecture Hall: grey concrete block, pale cast bands and orange-red steel. The mall front is an open
 * frame. Behind it a covered way and an upper gallery run round a light court that is open to the sky.
 * Outline from the campus survey, roof steps from the 2014 lidar, front from photographs (see SOURCES.md).
 */
const L2 = 0.05, FRAME_TOP = 3.3;

/** Small trees in the court, as in the aerial. Their species is not known. */
export const LECTURE_HALL_TREES: AuthoredTree[] = [{ x: 327.2, z: 37, species: 'chinese_elm', heightM: 6.5 }, { x: 326.2, z: 43.4, species: 'chinese_elm', heightM: 5.5 }];

export const lectureHall: FacadeBuilder = (context) => {
  const s = Site.facade(context), { m } = s;
  const block = s.pattern('block', 0xb7b1a3, 0.93), cast = s.tone(0xc9c4b6), steel = m.plain(0xb0432c, 0.55, 0.15), dark = m.plain(0x25282a, 0.7);
  const glass = pane(s, 0x43555f, 0x9a8a6c), look = { wall: block, roof: s.tone(0xa6a194, 0.96), coping: m.plain(0xdcd8cc, 0.7) };
  const metal = m.plain(0xb9bdba, 0.5, 0.35), floor = s.tone(0xaaa598), soffit = m.plain(0xc8bfae, 0.95), lamp = m.glass(0xe9e2cf, 0xffd9a0);
  const red = { frame: steel, fill: undefined };

  // --- Blocks, each with its own roof level -----------------------------------------------------------------
  // North-west theatre: blank walls over the entrance recess.
  volume(s, look, [[276.7, 28.2], [290.2, 28.2], [290.2, 29.5], [296, 29.5], [296, 49.9], [276.7, 49.9]], 4, 0.35);
  volume(s, look, [[296, 31], [301.3, 31], [301.3, 29.5], [308.6, 29.5], [308.6, 33.1], [311.7, 33.1], [311.7, 47.2], [296, 47.2]], 3, 0.3,
    (e) => onLine(e, 'e', 308.6) ? [cut(e, 30.4, 32.4, L2, L2 + 2.2, { ...red, cols: 2, door: true })] : onLine(e, 'n', 33.1) ? [cut(e, 309.2, 311.2, -4.5, -2.1, { ...red, cols: 2, door: true })] : [], { core: true, glass });
  // Rooms west of the covered way.
  const roomDoors = (e: FacadeEdge): Opening[] => [36, 41, 46].flatMap((z) => [L2, -4.55].flatMap((y) => [
    cut(e, z - 0.95, z + 0.95, y, y + 2.2, { ...red, cols: 2, door: true }), cut(e, z + 1.5, z + 3, y + 0.9, y + 2.2, { ...red, cols: 1 })]));
  s.walls([[311.7, 33.1], [316.9, 33.1], [316.9, 49.6], [311.7, 49.6]], up(2.6), block, (e) => onLine(e, 'e', 316.9) ? roomDoors(e) : [], { glass });
  // North-east block, whose east wall carries the mural.
  volume(s, look, [[331, 26.9], [342, 26.9], [342, 44.8], [335.8, 44.8], [335.8, 50.2], [331, 50.2]], 2.85, 0.35, (e) => onLine(e, 'w', 331)
    ? [35, 42].flatMap((z) => [cut(e, z - 0.95, z + 0.95, -4.6, -2.4, { ...red, cols: 2, door: true }), ...spread(e, z + 1.2, z + 5.2, 2, 1.5, L2 + 0.9, L2 + 2.2, red)])
    : onLine(e, 's', 44.8) ? [cut(e, 337.4, 338.5, -4.5, -2.3, { fill: steel, door: true })] : [], { core: true, glass });
  volume(s, look, [[278.3, 49.9], [293.6, 49.9], [294.2, 47.2], [311.7, 47.2], [311.7, 49.6], [314.7, 49.6], [314.7, 61], [278.3, 61]], 3.8, 0.3,
    (e) => onLine(e, 'w', 278.3) ? [cut(e, 50.2, 52, L2, L2 + 2.2, { fill: steel, door: true }), ...spread(e, 54, 60, 2, 1.8, -2.4, -1.1, red)] : [], { core: true, glass });
  volume(s, look, [[314.7, 49.5], [335.8, 49.5], [335.8, 52.4], [337.3, 52.4], [337.3, 61], [314.7, 61]], 2.85, 0.35, (e) => onLine(e, 'n', 49.5)
    ? [L2, -4.6].flatMap((y) => [cut(e, 318.6, 320.6, y, y + 2.2, { ...red, cols: 2, door: true }), cut(e, 324.4, 329.8, y + 0.9, y + 2.2, { ...red, cols: 4 })])
    : onLine(e, 'e', 337.3) ? [cut(e, 55.6, 57.4, -4.5, -2.3, { ...red, cols: 2, door: true }), cut(e, 54.6, 59, 0.9, 2.1, { ...red, cols: 3 })] : [], { core: true, glass });
  // West classrooms behind their gallery.
  const classrooms = (e: FacadeEdge): Opening[] => [63.9, 71.1, 78.3].flatMap((z) => [
    cut(e, z + 0.4, z + 2.2, L2, L2 + 2.2, { ...red, cols: 2, door: true }), cut(e, z + 2.8, z + 6.4, L2 + 1, L2 + 2.3, { ...red, cols: 3 }),
    cut(e, z + 0.4, z + 1.5, -3.45, -1.25, { fill: steel, door: true }), cut(e, z + 2.4, z + 6.4, -2.5, -1.15, { ...red, cols: 3 })]);
  volume(s, look, [[278.3, 59], [300.6, 59], [300.6, 100.9], [278.3, 100.9]], 3.9, 0.35, (e) => onLine(e, 'w', 278.3) ? classrooms(e)
    : onLine(e, 's', 100.9) ? [cut(e, 285.2, 288.8, -3.9, -0.7, { fill: metal, door: true }), cut(e, 291, 292.1, -3.9, -1.7, { fill: steel, door: true }), ...spread(e, 280, 298, 4, 1.6, 0.9, 2.1, red)] : [], { core: true, glass });
  // Three tall theatre roofs and the one-storey south-east wing.
  volume(s, look, rect(300.6, 61, 319.3, 79), 5.7, 0.4, undefined, { y0: 2 });
  volume(s, look, [[319.3, 61], [331.8, 61], [331.8, 80.2], [331.8, 82], [319.3, 82]], 4.2, 0.35, (e) => onLine(e, 'e', 331.8) ? [cut(e, 63.4, 65.2, -4.3, -2.1, { fill: steel, door: true }), cut(e, 75, 76.8, -4.3, -2.1, { fill: steel, door: true })] : []);
  volume(s, look, rect(300.6, 79, 316.2, 94.2), 4.6, 0.35, undefined, { y0: -0.5 });
  volume(s, look, [[300.6, 82], [334.1, 82], [334.1, 85.9], [324.5, 85.9], [324.5, 91], [338.8, 91], [338.8, 100], [340.3, 100], [340.3, 105.9], [316, 105.9], [316, 103.8], [300.6, 103.8]], 0.2, 0.5,
    (e) => onLine(e, 's', 105.9) ? [cut(e, 336.4, 338, -2.6, -1, red), cut(e, 326.4, 328.2, -4.2, -2, { ...red, cols: 2, door: true })] : onLine(e, 's', 103.8) ? spread(e, 303, 315, 3, 1.6, -2.4, -0.9, red) : [], { core: true, glass });

  // --- Mall front ------------------------------------------------------------------------------------------
  // Cast fascia and gallery band of the open frame, in two planes that step back at x = 316.7.
  const beam = (x0: number, x1: number, z: number, y0: number, y1: number, d = 0.4) => s.box(cast, (x0 + x1) / 2, z + d / 2, up(y0), up(y1), x1 - x0, d);
  beam(316.7, 331, 26.9, 2.02, FRAME_TOP); beam(308.6, 316.7, 29.5, 2.02, FRAME_TOP);
  beam(316.7, 331, 26.9, -0.8, 0.95); beam(312.2, 316.7, 29.5, -0.8, 0.95);
  s.box(look.coping, 336.5, 27.1, up(3.2), up(3.3), 11.1, 0.5);
  for (const x of [316.62, 330.95]) s.box(dark, x, 27.08, up(-0.8), up(FRAME_TOP), 0.05, 0.4);
  s.collide(323.85, 27.1, up(-0.8), up(0.95), 14.3, 0.4); s.collide(314.4, 29.7, up(-0.8), up(0.95), 4.6, 0.4);
  // Roof over the covered way, folded round the court.
  const cover: PlanPoint[] = [[308.6, 29.5], [316.7, 29.5], [316.7, 26.9], [331, 26.9], [331, 29.6], [322.6, 29.6], [322.6, 49.5], [311.7, 49.5], [311.7, 33.1], [308.6, 33.1]];
  s.prism(look.roof, cover, up(2.6), up(2.85)); s.prism(soffit, cover, up(2.52), up(2.6));
  s.box(cast, 326.8, 29.77, up(2.1), up(3.15), 8.4, 0.34); s.box(cast, 322.47, 39.6, up(2.1), up(3.15), 0.34, 19.9);
  // Upper gallery.
  const deck = (x0: number, z0: number, x1: number, z1: number) => {
    s.box(floor, (x0 + x1) / 2, (z0 + z1) / 2, up(L2 - 0.12), up(L2), x1 - x0, z1 - z0, 0, true, true);
    s.box(cast, (x0 + x1) / 2, (z0 + z1) / 2, up(L2 - 0.42), up(L2 - 0.12), x1 - x0, z1 - z0);
  };
  deck(308.6, 27.7, 312.2, 33.1); deck(312.2, 29.9, 316.9, 33.1); deck(316.9, 27.3, 331, 29.6); deck(316.9, 29.6, 322.6, 49.5);
  const at = (x: number, z: number, y = L2) => [x, up(y), z] as const;
  const rail = { height: 1, rails: 4, size: 0.055, spacing: 1.9 };
  s.rail([at(330.9, 29.6), at(322.6, 29.6), at(322.6, 46.5)], steel, rail); s.rail([at(322.6, 48.5), at(322.6, 49.5)], steel, rail);
  for (const [x, z] of [[316.9, 30.2], [322.45, 29.8], [326.8, 29.8], [322.45, 36.4], [322.45, 43], [322.45, 49.2], [316.7, 27.6], [312.4, 30.2]] as const) s.column(steel, x, z, up(ground(x, z) - 0.3), up(2.55), 0.2, true);
  // Stair in the court, rising west to the gallery.
  const courtFloor = ground(329.6, 47.5);
  s.stairs(floor, [329.6, up(courtFloor), 47.5], [322.6, up(L2), 47.5], 1.7);
  for (const z of [46.6, 48.4]) s.rail([[329.5, up(courtFloor), z], [322.6, up(L2), z]], steel, rail);
  // Front stair beside the lecture theatre door.
  const foot = ground(301.4, 28.6);
  s.stairs(floor, [301.6, up(foot), 28.6], [308.7, up(L2), 28.6], 1.7);
  s.slabWall(block, [[301.8, up(foot - 0.8)], [312.2, up(foot - 0.8)], [312.2, up(0.95)], [308.2, up(0.95)], [301.8, up(foot + 1)]], 27.35, 27.65);
  s.collide(307, 27.5, up(foot - 0.8), up(0.95), 10.4, 0.3);
  s.slabWall(look.coping, [[301.75, up(foot + 1)], [308.2, up(0.95)], [312.25, up(0.95)], [312.25, up(1.01)], [308.17, up(1.01)], [301.75, up(foot + 1.07)]], 27.32, 27.68);
  s.box(cast, 312.05, 28.6, up(-0.8), up(0.95), 0.3, 1.9, 0, true);
  s.rail([[301.8, up(foot), 29.35], [308.6, up(L2), 29.35]], steel, { ...rail, rails: 1, collide: false });
  // Block planters under the frame.
  const raised = (x0: number, z0: number, x1: number, z1: number, top: number) => {
    s.box(block, (x0 + x1) / 2, (z0 + z1) / 2, up(-5.4), up(top), x1 - x0, z1 - z0, 0, true);
    s.box(s.ground('mulch', 0x6b4a34), (x0 + x1) / 2, (z0 + z1) / 2, up(top), up(top + 0.03), x1 - x0 - 0.5, z1 - z0 - 0.5);
  };
  raised(306, 25, 312.4, 27.35, -2.75); raised(308.4, 26.1, 312.2, 27.35, -0.7);
  // Entrance recess with the two red pairs of lecture theatre 2005 and its deep cast canopy.
  s.box(block, 285.1, 27.1, up(-5), up(-0.95), 16.6, 2.6, 0, true);
  s.box(cast, 288.3, 27.4, up(-0.95), up(0.3), 23.2, 4.2);
  s.box(soffit, 296.6, 27.5, up(-0.99), up(-0.95), 6.2, 3.8);
  s.box(block, 293.1, 25.6, up(-5), up(-0.95), 0.8, 0.9, 0, true);
  s.box(block, 300.1, 30.2, up(-5), up(-0.95), 1.2, 1.4, 0, true);
  const door = edgeNear([[293.4, 29.5], [299.6, 29.5], [299.6, 31], [293.4, 31]], 296.5, 29.5), step = ground(297, 28.4);
  s.box(block, 296.5, 30.2, up(-5), up(-0.95), 6.4, 1.4, 0, true);
  doors(s, steel, glass, door, 294, 295.9, step); doors(s, steel, glass, door, 296.2, 298.1, step);
  s.onEdge(glass, door, 0.05, 1.35, up(step), up(step + 2.3), 0, 0.04);
  s.text('Lecture\nHall\n2005', 298.95, up(step + 1.75), 29.44, Math.PI, 0.2, '#e8e2d4');
  for (const x of [294.6, 297.2]) s.box(lamp, x, 27.6, up(-1.03), up(-0.99), 1.1, 0.3);
  s.text('Warren College\nLecture Hall', 339, up(2.05), 26.86, Math.PI, 0.45, '#2e2d2a', '600 100px Helvetica, Arial, sans-serif');

  // --- West gallery and its two stairs ------------------------------------------------------------------------
  s.box(floor, 276.65, 76.9, up(L2 - 0.12), up(L2), 3.3, 26.6, 0, true, true);
  s.box(cast, 276.65, 76.9, up(L2 - 0.5), up(L2 - 0.12), 3.3, 26.6);
  s.box(block, 275.12, 76.9, up(L2 - 0.46), up(1), 0.3, 26.62, 0, true); s.box(look.coping, 275.15, 76.9, up(1), up(1.06), 0.38, 26.6);
  s.box(block, 276.65, 63.45, up(-4.2), up(1), 3.3, 0.3, 0, true);
  for (const z of [70.6, 77.8, 85, 90]) s.box(block, 275.2, z, up(-4.4), up(-0.5), 0.4, 0.8, 0, true);
  const south = ground(276.9, 98.5);
  s.stairs(floor, [276.9, up(south), 97.4], [276.9, up(L2), 90.2], 1.9);
  slabAlongZ(s, block, [[90, -4.4], [97.6, -4.4], [97.6, south + 1], [90.2, 1], [90, 1]], 275.6, 275.9);
  s.collide(275.75, 93.8, up(-4.4), up(0.4), 0.3, 7.6);
  const north = ground(276, 58);
  s.stairs(floor, [276, up(north), 57.4], [276, up(L2), 51.4], 2.6);
  s.box(floor, 276.4, 50.7, up(-4), up(L2), 3.8, 1.6, 0, true, true);
  s.box(block, 274.4, 54, up(-4.2), up(-0.9), 0.3, 7.2, 0, true); s.box(block, 274.4, 51, up(-4.2), up(1), 0.3, 2.4, 0, true);
  for (const x of [274.75, 277.3]) s.rail([[x, up(north), 57.4], [x, up(L2), 51.4]], steel, { ...rail, rails: 1 });
  lowWall(s, block, look.coping, [[272.2, 49.9], [272.2, 57.4]], -2.6);

  // --- Roof plant, from the aerial --------------------------------------------------------------------------------
  for (const [x, z, w, d, h, y] of [[298, 53.4, 1.4, 2.4, 1.5, 3.8], [304.8, 53, 1.4, 2.2, 1.4, 3.8], [282, 57, 1.8, 1.9, 1.2, 3.8], [308.2, 48.8, 1, 2, 1.4, 3.8], [316.8, 50.5, 1.2, 1.2, 0.9, 2.85], [288.8, 58, 2, 0.8, 1, 3.8],
    [281.8, 66.6, 1, 2.6, 1.2, 3.9], [281.8, 73.4, 1, 2.6, 1.2, 3.9], [281.8, 81, 1, 2.6, 1.2, 3.9], [281.8, 88.4, 1, 2.4, 1.2, 3.9], [297, 71.4, 3.6, 1, 1.3, 3.9], [298.6, 75.2, 1, 3, 1.1, 3.9], [298.6, 87, 1, 3, 1.3, 3.9], [296.4, 91, 3.4, 1, 1.4, 3.9]] as const) rooftopUnit(s, metal, dark, x, z, y, w, d, h);
  for (const [x, z, y] of [[313.8, 33.6, 2.85], [284, 55.8, 3.8], [285.4, 57.2, 3.8], [312.6, 38, 2.85], [327, 84, 0.2], [317, 76, 5.7], [325, 71, 4.2], [328, 98, 0.2]] as const) vent(s, metal, x, z, y, 0.7, 0.36);
  for (let z = 61; z < 96; z += 1.5) s.box(metal, 280.6, z, up(3.9), up(4.05), 0.45, 1);
  for (let i = 0; i < 9; i++) s.box(metal, 281.2 + i * 0.8, 64.4 - i * 0.62, up(3.9), up(4.05), 0.7, 0.4, 0.66);

  mural(context.batch.group, [342.03 - context.origin.x, -0.45 - context.baseY, 35.85 - context.origin.z]);
  s.box(m.plain(0x24262a, 0.7), 342.02, 35.85, up(2.95), up(3.05), 0.08, 17.7);
  return s.finish();
};

/**
 * The wall facing the Data Science walk carries a large black-and-white mural with three patchwork columns. This is
 * an original pattern in the same spirit, not a copy of the artwork.
 */
function mural(group: THREE.Group, [x, y, z]: [number, number, number]) {
  if (typeof document === 'undefined') return;
  const canvas = document.createElement('canvas'), W = canvas.width = 1408, H = canvas.height = 512, pen = canvas.getContext('2d');
  if (!pen) return;
  let seed = 7;
  const next = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  pen.fillStyle = '#efeff4'; pen.fillRect(0, 0, W, H);
  pen.strokeStyle = pen.fillStyle = '#14131a'; pen.lineWidth = 9; pen.lineCap = 'square';
  // Bundles of strokes that change direction from tile to tile.
  const cell = 64;
  for (let i = 0; i < W / cell; i++) for (let j = 0; j < H / cell; j++) {
    const cx = (i + 0.5) * cell, cy = (j + 0.5) * cell, turn = Math.floor(next() * 4) * Math.PI / 4 + ((i + j) % 2) * Math.PI / 2;
    pen.save(); pen.beginPath(); pen.rect(i * cell, j * cell, cell, cell); pen.clip(); pen.translate(cx, cy); pen.rotate(turn);
    for (let k = -2; k <= 2; k++) { const bend = (next() - 0.5) * 22; pen.beginPath(); pen.moveTo(-48, k * 19); pen.quadraticCurveTo(0, k * 19 + bend, 48, k * 19); pen.stroke(); }
    pen.restore();
  }
  const colours = ['#d8322c', '#f0b32a', '#2f9a4c', '#3f7fc4', '#f4efe2', '#e4722a', '#1f1e24'];
  for (const [index, middle] of [330, 700, 1080].entries()) {
    let top = 70 + index * 14;
    for (let piece = 0; piece < 4; piece++) {
      const w = 74 + next() * 60, h = 74 + next() * 36, a = colours[(piece * 2 + index) % 6], b = piece % 2 ? '#f6f2ea' : colours[(piece + index * 3 + 3) % 7];
      pen.save(); pen.translate(middle + (next() - 0.5) * 26, top + h / 2); pen.rotate((next() - 0.5) * 0.3);
      pen.fillStyle = b; pen.fillRect(-w / 2, -h / 2, w, h); pen.fillStyle = a;
      for (let i = 0; i * 14 < w; i++) for (let j = 0; j * 14 < h; j++) {
        const px = -w / 2 + i * 14, py = -h / 2 + j * 14;
        if ((piece + index) % 3 === 0) { pen.fillStyle = colours[(i * 3 + j * 5) % 6]; pen.beginPath(); pen.arc(px + 7, py + 7, 5.5, 0, 7); pen.fill(); }
        else if ((i + j) % 2) pen.fillRect(px, py, Math.min(14, w / 2 - px), Math.min(14, h / 2 - py));
      }
      pen.restore(); top += h - 6;
    }
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(17.6, 6.8), new THREE.MeshStandardMaterial({ map, roughness: 0.85 }));
  mesh.position.set(x, y, z); mesh.rotation.y = Math.PI / 2; mesh.name = 'warren_lecture_hall_mural';
  group.add(mesh);
}
